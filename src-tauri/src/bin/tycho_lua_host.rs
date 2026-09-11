use mlua::{HookTriggers, Lua, LuaOptions, StdLib, Value, VmState};
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;
use std::{
    cell::Cell,
    io::{self, BufRead, Read, Write},
    rc::Rc,
};

const PROTOCOL_VERSION: u32 = 1;
const MAX_REQUEST_BYTES: usize = 512 * 1024;
const MAX_SCRIPT_BYTES: usize = 256 * 1024;
const MEMORY_LIMIT_BYTES: usize = 8 * 1024 * 1024;
const INSTRUCTION_LIMIT: u64 = 100_000;
const HOOK_INTERVAL: u32 = 1_000;

#[derive(Debug, Deserialize, PartialEq)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum Request {
    Handshake {
        protocol_version: u32,
    },
    Evaluate {
        session_id: String,
        request_id: String,
        script: String,
    },
    Shutdown,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum Response {
    Handshake {
        protocol_version: u32,
        compatible: bool,
        session_id: Option<String>,
    },
    Evaluation {
        request_id: String,
        value: JsonValue,
    },
    Error {
        request_id: Option<String>,
        code: ErrorCode,
        message: String,
    },
    Shutdown,
}

#[derive(Clone, Copy, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
enum ErrorCode {
    InvalidRequest,
    RequestTooLarge,
    StaleSession,
    ScriptTooLarge,
    ExecutionLimit,
    MemoryLimit,
    EvaluationFailed,
    UnsupportedResult,
}

#[derive(Default)]
struct ProtocolState {
    session_id: Option<String>,
}

enum RequestLine {
    Eof,
    Line(String),
    TooLarge,
}

fn read_request_line<R: BufRead>(reader: &mut R) -> io::Result<RequestLine> {
    let mut bytes = Vec::new();
    let read = (&mut *reader)
        .take((MAX_REQUEST_BYTES + 1) as u64)
        .read_until(b'\n', &mut bytes)?;
    if read == 0 {
        return Ok(RequestLine::Eof);
    }
    if bytes.len() > MAX_REQUEST_BYTES {
        if !bytes.ends_with(b"\n") {
            loop {
                let available = reader.fill_buf()?;
                if available.is_empty() {
                    break;
                }
                if let Some(newline) = available.iter().position(|byte| *byte == b'\n') {
                    reader.consume(newline + 1);
                    break;
                }
                let length = available.len();
                reader.consume(length);
            }
        }
        return Ok(RequestLine::TooLarge);
    }

    if bytes.ends_with(b"\n") {
        bytes.pop();
        if bytes.ends_with(b"\r") {
            bytes.pop();
        }
    }
    String::from_utf8(bytes)
        .map(RequestLine::Line)
        .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))
}

fn create_sandbox() -> Result<Lua, mlua::Error> {
    let libraries = StdLib::TABLE | StdLib::STRING | StdLib::MATH | StdLib::UTF8;
    let lua = Lua::new_with(libraries, LuaOptions::default())?;
    let globals = lua.globals();
    for name in [
        "io",
        "os",
        "package",
        "require",
        "load",
        "loadfile",
        "dofile",
        "debug",
        "print",
        "warn",
        "collectgarbage",
    ] {
        globals.set(name, Value::Nil)?;
    }
    lua.set_memory_limit(MEMORY_LIMIT_BYTES)?;

    let instruction_count = Rc::new(Cell::new(0_u64));
    lua.set_hook(
        HookTriggers::new().every_nth_instruction(HOOK_INTERVAL),
        move |_, _| {
            let next = instruction_count.get() + u64::from(HOOK_INTERVAL);
            instruction_count.set(next);
            if next > INSTRUCTION_LIMIT {
                return Err(mlua::Error::RuntimeError(
                    "Lua execution exceeded its instruction budget.".to_string(),
                ));
            }
            Ok(VmState::Continue)
        },
    )?;
    Ok(lua)
}

fn value_to_json(value: Value) -> Result<JsonValue, ErrorCode> {
    match value {
        Value::Nil => Ok(JsonValue::Null),
        Value::Boolean(value) => Ok(JsonValue::Bool(value)),
        Value::Integer(value) => Ok(JsonValue::from(value)),
        Value::Number(value) if value.is_finite() => serde_json::Number::from_f64(value)
            .map(JsonValue::Number)
            .ok_or(ErrorCode::UnsupportedResult),
        Value::String(value) => value
            .to_str()
            .map(|value| JsonValue::String(value.to_string()))
            .map_err(|_| ErrorCode::UnsupportedResult),
        _ => Err(ErrorCode::UnsupportedResult),
    }
}

fn classify_lua_error(error: &mlua::Error) -> ErrorCode {
    match error {
        mlua::Error::MemoryError(_) => ErrorCode::MemoryLimit,
        mlua::Error::RuntimeError(message) if message.contains("instruction budget") => {
            ErrorCode::ExecutionLimit
        }
        _ => ErrorCode::EvaluationFailed,
    }
}

fn evaluate_script(script: &str) -> Result<JsonValue, (ErrorCode, String)> {
    if script.len() > MAX_SCRIPT_BYTES {
        return Err((
            ErrorCode::ScriptTooLarge,
            "Lua script exceeds the 256 KiB limit.".to_string(),
        ));
    }

    let lua = create_sandbox().map_err(|error| {
        (
            classify_lua_error(&error),
            "The Lua sandbox could not be created.".to_string(),
        )
    })?;
    let value = lua
        .load(script)
        .set_name("tycho-plugin")
        .eval::<Value>()
        .map_err(|error| {
            let code = classify_lua_error(&error);
            let message = match code {
                ErrorCode::ExecutionLimit => {
                    "Lua execution exceeded its instruction budget.".to_string()
                }
                ErrorCode::MemoryLimit => "Lua execution exceeded its memory limit.".to_string(),
                _ => "Lua evaluation failed.".to_string(),
            };
            (code, message)
        })?;
    value_to_json(value).map_err(|code| {
        (
            code,
            "Lua spike results must be nil, boolean, number, or string.".to_string(),
        )
    })
}

fn process_request(request: Request, state: &mut ProtocolState) -> (Response, bool) {
    match request {
        Request::Handshake { protocol_version } => {
            let compatible = protocol_version == PROTOCOL_VERSION;
            state.session_id = compatible.then(|| uuid::Uuid::new_v4().to_string());
            (
                Response::Handshake {
                    protocol_version: PROTOCOL_VERSION,
                    compatible,
                    session_id: state.session_id.clone(),
                },
                false,
            )
        }
        Request::Evaluate {
            session_id,
            request_id,
            script,
        } => {
            if state.session_id.as_deref() != Some(session_id.as_str()) {
                return (
                    Response::Error {
                        request_id: Some(request_id),
                        code: ErrorCode::StaleSession,
                        message: "The Lua-host session is missing or stale.".to_string(),
                    },
                    false,
                );
            }

            let response = evaluate_script(&script)
                .map(|value| Response::Evaluation {
                    request_id: request_id.clone(),
                    value,
                })
                .unwrap_or_else(|(code, message)| Response::Error {
                    request_id: Some(request_id),
                    code,
                    message,
                });
            (response, false)
        }
        Request::Shutdown => (Response::Shutdown, true),
    }
}

fn run_protocol<R: BufRead, W: Write>(mut reader: R, mut writer: W) -> io::Result<()> {
    let mut state = ProtocolState::default();
    loop {
        let line = match read_request_line(&mut reader)? {
            RequestLine::Eof => break,
            RequestLine::Line(line) => line,
            RequestLine::TooLarge => {
                serde_json::to_writer(
                    &mut writer,
                    &Response::Error {
                        request_id: None,
                        code: ErrorCode::RequestTooLarge,
                        message: "Request exceeds the 512 KiB protocol limit.".to_string(),
                    },
                )?;
                writer.write_all(b"\n")?;
                writer.flush()?;
                continue;
            }
        };

        let (response, should_stop) = match serde_json::from_str::<Request>(&line) {
            Ok(request) => process_request(request, &mut state),
            Err(_) => (
                Response::Error {
                    request_id: None,
                    code: ErrorCode::InvalidRequest,
                    message: "Invalid Lua-host request.".to_string(),
                },
                false,
            ),
        };
        serde_json::to_writer(&mut writer, &response)?;
        writer.write_all(b"\n")?;
        writer.flush()?;
        if should_stop {
            break;
        }
    }
    Ok(())
}

fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    if let Err(error) = run_protocol(stdin.lock(), stdout.lock()) {
        eprintln!("tycho-lua-host protocol failed: {error}");
        std::process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn sandbox_exposes_safe_libraries_only() {
        let result = evaluate_script(
            "return type(string) == 'table' and type(math) == 'table' and io == nil and os == nil and package == nil and require == nil and load == nil and loadfile == nil and dofile == nil and debug == nil and print == nil and warn == nil and collectgarbage == nil",
        );
        assert_eq!(result, Ok(JsonValue::Bool(true)));
    }

    #[test]
    fn instruction_budget_interrupts_infinite_loop() {
        let result = evaluate_script("while true do end");
        assert!(matches!(result, Err((ErrorCode::ExecutionLimit, _))));
    }

    #[test]
    fn oversized_script_is_rejected_before_evaluation() {
        let script = " ".repeat(MAX_SCRIPT_BYTES + 1);
        let result = evaluate_script(&script);
        assert!(matches!(result, Err((ErrorCode::ScriptTooLarge, _))));
    }

    #[test]
    fn protocol_negotiates_and_rejects_stale_session() {
        let input = b"{\"type\":\"handshake\",\"protocolVersion\":1}\n{\"type\":\"evaluate\",\"sessionId\":\"stale\",\"requestId\":\"request-1\",\"script\":\"return 42\"}\n{\"type\":\"shutdown\"}\n";
        let mut output = Vec::new();
        run_protocol(Cursor::new(input), &mut output).expect("protocol should run");
        let responses = String::from_utf8(output).expect("responses should be UTF-8");
        assert!(responses.contains("\"compatible\":true"));
        assert!(responses.contains("\"code\":\"staleSession\""));
        assert!(responses.contains("\"type\":\"shutdown\""));
    }

    #[test]
    fn protocol_recovers_after_malformed_and_oversized_requests() {
        let mut input = b"not-json\n".to_vec();
        input.extend(std::iter::repeat_n(b'x', MAX_REQUEST_BYTES + 1));
        input.extend_from_slice(
            b"\n{\"type\":\"handshake\",\"protocolVersion\":1}\n{\"type\":\"shutdown\"}\n",
        );
        let mut output = Vec::new();
        run_protocol(Cursor::new(input), &mut output).expect("protocol should recover");
        let responses = String::from_utf8(output).expect("responses should be UTF-8");
        assert!(responses.contains("\"code\":\"invalidRequest\""));
        assert!(responses.contains("\"code\":\"requestTooLarge\""));
        assert!(responses.contains("\"compatible\":true"));
        assert!(responses.contains("\"type\":\"shutdown\""));
    }

    #[test]
    fn incompatible_protocol_does_not_create_a_session() {
        let (response, _) = process_request(
            Request::Handshake {
                protocol_version: PROTOCOL_VERSION + 1,
            },
            &mut ProtocolState::default(),
        );
        assert_eq!(
            response,
            Response::Handshake {
                protocol_version: PROTOCOL_VERSION,
                compatible: false,
                session_id: None,
            }
        );
    }

    #[test]
    fn compound_results_are_rejected() {
        let result = evaluate_script("return { value = 42 }");
        assert!(matches!(result, Err((ErrorCode::UnsupportedResult, _))));
    }
}
