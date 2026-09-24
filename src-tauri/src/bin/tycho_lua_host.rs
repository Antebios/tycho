use mlua::{Function, HookTriggers, Lua, LuaOptions, RegistryKey, StdLib, Table, Value, VmState};
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;
use std::{
    cell::Cell,
    collections::{BTreeMap, BTreeSet},
    io::{self, BufRead, Read, Write},
    rc::Rc,
};
use tycho_tauri_lib::plugin_contracts::{
    CallbackId, Capability, ContributionDescriptor, ContributionId, ContributionKind,
    ContributionOwner, ContributionRegistration, NotificationLevel, PluginId,
    PredicateContext, ProcessRunOutputPolicy, ProcessRunRequest, ProcessRunResult, UiNotification,
    LUA_SCRIPT_MAX_BYTES, PLUGIN_API_VERSION, PROCESS_RUN_MAX_CALLS,
};

const PROTOCOL_VERSION: u32 = 2;
const MAX_REQUEST_BYTES: usize = 512 * 1024;
const MEMORY_LIMIT_BYTES: usize = 8 * 1024 * 1024;
const INSTRUCTION_LIMIT: u64 = 100_000;
const HOOK_INTERVAL: u32 = 1_000;
const MAX_NOTIFICATIONS_PER_INVOCATION: usize = 8;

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
    Load {
        session_id: String,
        request_id: String,
        plugin_id: PluginId,
        generation: u64,
        script: String,
        capabilities: BTreeSet<Capability>,
    },
    Invoke {
        session_id: String,
        request_id: String,
        plugin_id: PluginId,
        generation: u64,
        callback_id: CallbackId,
        context: Option<PredicateContext>,
    },
    EvaluatePredicates {
        session_id: String,
        request_id: String,
        plugin_id: PluginId,
        generation: u64,
        context: PredicateContext,
        predicates: Vec<PredicateRequest>,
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
    Loaded {
        request_id: String,
        registrations: Vec<ContributionRegistration>,
    },
    Invoked {
        request_id: String,
        notifications: Vec<UiNotification>,
    },
    ProcessRun {
        request_id: String,
        process: ProcessRunRequest,
    },
    PredicatesEvaluated {
        request_id: String,
        states: Vec<PredicateState>,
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
    LoadFailed,
    InvocationFailed,
    UnsupportedResult,
}

#[derive(Default)]
struct ProtocolState {
    session_id: Option<String>,
    loaded_generations: BTreeMap<PluginId, LoadedGeneration>,
}

struct LoadedGeneration {
    generation: u64,
    lua: Lua,
    callbacks: BTreeMap<CallbackId, RegistryKey>,
    instruction_count: Rc<Cell<u64>>,
    allow_selection_read: bool,
    allow_process_run: bool,
    invocation_active: Rc<Cell<bool>>,
    notifications: Rc<std::cell::RefCell<Vec<UiNotification>>>,
    _registrations: Rc<std::cell::RefCell<Vec<RegisteredCallback>>>,
}

type RegisteredCallback = (ContributionRegistration, Vec<(CallbackId, RegistryKey)>);

#[derive(Debug, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
struct PredicateRequest {
    contribution_id: ContributionId,
    visible_callback_id: Option<CallbackId>,
    enabled_callback_id: Option<CallbackId>,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
struct PredicateState {
    contribution_id: ContributionId,
    visible: bool,
    enabled: bool,
}

#[derive(Debug, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum CapabilityResponse {
    ProcessRunResult {
        session_id: String,
        request_id: String,
        result: ProcessRunResult,
    },
}

struct ProcessBridge<'a, R: BufRead, W: Write> {
    reader: &'a mut R,
    writer: &'a mut W,
    session_id: &'a str,
    invocation_request_id: &'a str,
    next_request_id: u64,
}

impl<R: BufRead, W: Write> ProcessBridge<'_, R, W> {
    fn run(&mut self, mut request: ProcessRunRequest) -> Result<ProcessRunResult, String> {
        self.next_request_id = self
            .next_request_id
            .checked_add(1)
            .ok_or_else(|| "Process request limit exceeded.".to_string())?;
        if self.next_request_id as usize > PROCESS_RUN_MAX_CALLS {
            return Err("Process request limit exceeded.".to_string());
        }
        request.request_id = self.next_request_id;
        request
            .validate()
            .map_err(|_| "Process request is invalid.".to_string())?;
        serde_json::to_writer(
            &mut self.writer,
            &Response::ProcessRun {
                request_id: self.invocation_request_id.to_string(),
                process: request,
            },
        )
        .map_err(|_| "Process request could not be sent.".to_string())?;
        self.writer
            .write_all(b"\n")
            .and_then(|()| self.writer.flush())
            .map_err(|_| "Process request could not be sent.".to_string())?;
        let line = match read_request_line(self.reader)
            .map_err(|_| "Process response could not be read.".to_string())?
        {
            RequestLine::Line(line) => line,
            _ => return Err("Process response is invalid.".to_string()),
        };
        let CapabilityResponse::ProcessRunResult {
            session_id,
            request_id,
            result,
        } = serde_json::from_str(&line).map_err(|_| "Process response is invalid.".to_string())?;
        if session_id != self.session_id
            || request_id != self.invocation_request_id
            || result.request_id != self.next_request_id
            || result.validate().is_err()
        {
            return Err("Process response is mismatched.".to_string());
        }
        Ok(result)
    }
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

fn create_sandbox() -> Result<(Lua, Rc<Cell<u64>>), mlua::Error> {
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
    let hook_instruction_count = instruction_count.clone();
    lua.set_hook(
        HookTriggers::new().every_nth_instruction(HOOK_INTERVAL),
        move |_, _| {
            let next = hook_instruction_count.get() + u64::from(HOOK_INTERVAL);
            hook_instruction_count.set(next);
            if next > INSTRUCTION_LIMIT {
                return Err(mlua::Error::RuntimeError(
                    "Lua execution exceeded its instruction budget.".to_string(),
                ));
            }
            Ok(VmState::Continue)
        },
    )?;
    Ok((lua, instruction_count))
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
    if script.len() > LUA_SCRIPT_MAX_BYTES {
        return Err((
            ErrorCode::ScriptTooLarge,
            "Lua script exceeds the 256 KiB limit.".to_string(),
        ));
    }

    let (lua, _) = create_sandbox().map_err(|error| {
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

fn load_plugin_script(
    plugin_id: PluginId,
    generation: u64,
    script: &str,
    capabilities: BTreeSet<Capability>,
) -> Result<(Vec<ContributionRegistration>, LoadedGeneration), (ErrorCode, String)> {
    if generation == 0 || script.len() > LUA_SCRIPT_MAX_BYTES {
        return Err((
            ErrorCode::LoadFailed,
            "Lua contribution load request is invalid.".to_string(),
        ));
    }

    let (lua, instruction_count) = create_sandbox().map_err(|_| {
        (
            ErrorCode::LoadFailed,
            "The Lua sandbox could not be created.".to_string(),
        )
    })?;
    let callbacks = Rc::new(std::cell::RefCell::new(Vec::<RegisteredCallback>::new()));
    let invocation_active = Rc::new(Cell::new(false));
    let notifications = Rc::new(std::cell::RefCell::new(Vec::new()));
    install_plugin_api(
        &lua,
        plugin_id,
        generation,
        capabilities.contains(&Capability::UiNotify),
        callbacks.clone(),
        invocation_active.clone(),
        notifications.clone(),
    )
    .map_err(|_| {
        (
            ErrorCode::LoadFailed,
            "Lua contribution registration is invalid.".to_string(),
        )
    })?;
    lua.load(script)
        .set_name("personal-init.lua")
        .exec()
        .map_err(|_| {
            (
                ErrorCode::LoadFailed,
                "Lua contribution load failed.".to_string(),
            )
        })?;

    let registrations = callbacks
        .borrow()
        .iter()
        .map(|(registration, _)| registration.clone())
        .collect();
    let callback_keys: BTreeMap<CallbackId, RegistryKey> = callbacks
        .borrow_mut()
        .drain(..)
        .flat_map(|(_, callbacks)| callbacks)
        .collect();
    Ok((
        registrations,
        LoadedGeneration {
            generation,
            lua,
            callbacks: callback_keys,
            instruction_count,
            allow_selection_read: capabilities.contains(&Capability::SelectionRead),
            allow_process_run: capabilities.contains(&Capability::ProcessRun),
            invocation_active,
            notifications,
            _registrations: callbacks,
        },
    ))
}

#[cfg(test)]
fn load_personal_script(
    generation: u64,
    script: &str,
) -> Result<(Vec<ContributionRegistration>, LoadedGeneration), (ErrorCode, String)> {
    load_plugin_script(
        PluginId::parse("personal.init").expect("valid static plugin ID"),
        generation,
        script,
        BTreeSet::from([
            Capability::CommandsRegister,
            Capability::ProcessRun,
            Capability::SelectionRead,
            Capability::ToolbarRegister,
            Capability::UiNotify,
        ]),
    )
}

fn invoke_plugin_callback(
    state: &LoadedGeneration,
    generation: u64,
    callback_id: &CallbackId,
    context: Option<&PredicateContext>,
) -> Result<Vec<UiNotification>, (ErrorCode, String)> {
    invoke_plugin_callback_with_bridge::<io::Empty, Vec<u8>>(
        state,
        generation,
        callback_id,
        context,
        None,
    )
}

fn invoke_plugin_callback_with_bridge<R: BufRead, W: Write>(
    state: &LoadedGeneration,
    generation: u64,
    callback_id: &CallbackId,
    context: Option<&PredicateContext>,
    bridge: Option<&mut ProcessBridge<'_, R, W>>,
) -> Result<Vec<UiNotification>, (ErrorCode, String)> {
    if state.generation != generation {
        return Err((
            ErrorCode::InvocationFailed,
            "Lua contribution callback is unavailable.".to_string(),
        ));
    }
    let callback_key = state.callbacks.get(callback_id).ok_or_else(|| {
        (
            ErrorCode::InvocationFailed,
            "Lua contribution callback is unavailable.".to_string(),
        )
    })?;
    let callback: Function = state.lua.registry_value(callback_key).map_err(|_| {
        (
            ErrorCode::InvocationFailed,
            "Lua contribution callback is unavailable.".to_string(),
        )
    })?;
    state.notifications.borrow_mut().clear();
    state.instruction_count.set(0);
    state.invocation_active.set(true);
    let argument = match (state.allow_selection_read, context) {
        (true, Some(context)) => {
            let value = state.lua.create_table().map_err(|_| {
                (
                    ErrorCode::InvocationFailed,
                    "Lua contribution callback failed.".to_string(),
                )
            })?;
            value.set("revision", context.revision).map_err(|_| {
                (
                    ErrorCode::InvocationFailed,
                    "Lua contribution callback failed.".to_string(),
                )
            })?;
            value
                .set("selectionCount", context.selection_count)
                .map_err(|_| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callback failed.".to_string(),
                    )
                })?;
            value
                .set(
                    "focusedPane",
                    match context.focused_pane {
                        tycho_tauri_lib::plugin_contracts::FocusedPane::Primary => "primary",
                        tycho_tauri_lib::plugin_contracts::FocusedPane::Secondary => "secondary",
                    },
                )
                .map_err(|_| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callback failed.".to_string(),
                    )
                })?;
            value
                .set("splitVisible", context.split_visible)
                .map_err(|_| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callback failed.".to_string(),
                    )
                })?;
            value
                .set("hasSelection", context.selection_count > 0)
                .map_err(|_| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callback failed.".to_string(),
                    )
                })?;
            value
                .set("hasTargetPane", context.split_visible)
                .map_err(|_| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callback failed.".to_string(),
                    )
                })?;
            value
                .set("workspaceName", context.workspace_name.as_str())
                .map_err(|_| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callback failed.".to_string(),
                    )
                })?;
            let modifier_keys = state.lua.create_sequence_from(
                context.modifier_keys.iter().map(|key| match key {
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Control => "control",
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Alt => "alt",
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Shift => "shift",
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Meta => "meta",
                }),
            ).map_err(|_| {
                (
                    ErrorCode::InvocationFailed,
                    "Lua contribution callback failed.".to_string(),
                )
            })?;
            value.set("modifierKeys", modifier_keys).map_err(|_| {
                (
                    ErrorCode::InvocationFailed,
                    "Lua contribution callback failed.".to_string(),
                )
            })?;
            Value::Table(value)
        }
        _ => Value::Nil,
    };
    let result = if let (true, Some(bridge)) = (state.allow_process_run, bridge) {
        state.lua.scope(|scope| {
            let run = scope.create_function_mut(|lua, options: Table| {
                let output_policy = match options.get::<Option<String>>("outputPolicy")?.as_deref()
                {
                    None | Some("discard") => ProcessRunOutputPolicy::Discard,
                    Some("capture") => ProcessRunOutputPolicy::Capture,
                    Some(_) => {
                        return Err(mlua::Error::RuntimeError(
                            "invalid output policy".to_string(),
                        ))
                    }
                };
                let args = options
                    .get::<Option<Table>>("args")?
                    .map(|items| items.sequence_values::<String>().collect())
                    .transpose()?
                    .unwrap_or_default();
                let result = bridge
                    .run(ProcessRunRequest {
                        request_id: 0,
                        executable: options.get("executable")?,
                        args,
                        cwd: options.get("cwd")?,
                        output_policy,
                        timeout_ms: options.get("timeoutMs")?,
                    })
                    .map_err(mlua::Error::RuntimeError)?;
                let value = lua.create_table()?;
                value.set(
                    "outcome",
                    serde_json::to_value(result.outcome)
                        .unwrap()
                        .as_str()
                        .unwrap(),
                )?;
                value.set("exitCode", result.exit_code)?;
                value.set("stdout", result.stdout)?;
                value.set("stderr", result.stderr)?;
                value.set("stdoutTruncated", result.stdout_truncated)?;
                value.set("stderrTruncated", result.stderr_truncated)?;
                value.set("message", result.message)?;
                Ok(value)
            })?;
            let tycho: Table = state.lua.globals().get("tycho")?;
            let process = state.lua.create_table()?;
            process.set("run", run)?;
            tycho.set("process", process)?;
            let callback_result = callback.call::<()>(argument);
            tycho.set("process", Value::Nil)?;
            callback_result
        })
    } else {
        callback.call::<()>(argument)
    };
    state.invocation_active.set(false);
    result.map_err(|_| {
        state.notifications.borrow_mut().clear();
        (
            ErrorCode::InvocationFailed,
            "Lua contribution callback failed.".to_string(),
        )
    })?;
    Ok(state.notifications.borrow_mut().drain(..).collect())
}

struct InvokeRequest {
    session_id: String,
    request_id: String,
    plugin_id: PluginId,
    generation: u64,
    callback_id: CallbackId,
    context: Option<PredicateContext>,
}

fn process_invoke_request<R: BufRead, W: Write>(
    state: &mut ProtocolState,
    reader: &mut R,
    writer: &mut W,
    request: InvokeRequest,
) -> Response {
    let InvokeRequest {
        session_id,
        request_id,
        plugin_id,
        generation,
        callback_id,
        context,
    } = request;
    if state.session_id.as_deref() != Some(session_id.as_str()) {
        return Response::Error {
            request_id: Some(request_id),
            code: ErrorCode::StaleSession,
            message: "The Lua-host session is missing or stale.".to_string(),
        };
    }
    let mut bridge = ProcessBridge {
        reader,
        writer,
        session_id: &session_id,
        invocation_request_id: &request_id,
        next_request_id: 0,
    };
    state
        .loaded_generations
        .get(&plugin_id)
        .ok_or_else(|| {
            (
                ErrorCode::InvocationFailed,
                "Lua contribution callback is unavailable.".to_string(),
            )
        })
        .and_then(|loaded| {
            invoke_plugin_callback_with_bridge(
                loaded,
                generation,
                &callback_id,
                context.as_ref(),
                Some(&mut bridge),
            )
        })
        .map(|notifications| Response::Invoked {
            request_id: request_id.clone(),
            notifications,
        })
        .unwrap_or_else(|(code, message)| Response::Error {
            request_id: Some(request_id),
            code,
            message,
        })
}

fn evaluate_predicates(
    state: &LoadedGeneration,
    generation: u64,
    context: &PredicateContext,
    predicates: Vec<PredicateRequest>,
) -> Result<Vec<PredicateState>, (ErrorCode, String)> {
    if state.generation != generation {
        return Err((
            ErrorCode::InvocationFailed,
            "Lua contribution callbacks are unavailable.".to_string(),
        ));
    }
    Ok(predicates
        .into_iter()
        .map(|predicate| {
            let visible = predicate
                .visible_callback_id
                .as_ref()
                .is_none_or(|callback_id| evaluate_predicate(state, callback_id, context));
            let enabled = visible
                && predicate
                    .enabled_callback_id
                    .as_ref()
                    .is_none_or(|callback_id| evaluate_predicate(state, callback_id, context));
            PredicateState {
                contribution_id: predicate.contribution_id,
                visible,
                enabled,
            }
        })
        .collect())
}

fn evaluate_predicate(
    state: &LoadedGeneration,
    callback_id: &CallbackId,
    context: &PredicateContext,
) -> bool {
    let Some(callback_key) = state.callbacks.get(callback_id) else {
        return false;
    };
    state.instruction_count.set(0);
    let result = (|| -> mlua::Result<Value> {
        let callback: Function = state.lua.registry_value(callback_key)?;
        let value = state.lua.create_table()?;
        value.set("revision", context.revision)?;
        value.set("selectionCount", context.selection_count)?;
        value.set(
            "focusedPane",
            match context.focused_pane {
                tycho_tauri_lib::plugin_contracts::FocusedPane::Primary => "primary",
                tycho_tauri_lib::plugin_contracts::FocusedPane::Secondary => "secondary",
            },
        )?;
        value.set("splitVisible", context.split_visible)?;
        value.set("hasSelection", context.selection_count > 0)?;
        value.set("hasTargetPane", context.split_visible)?;
        value.set("workspaceName", context.workspace_name.as_str())?;
        value.set(
            "modifierKeys",
            state.lua.create_sequence_from(
                context.modifier_keys.iter().map(|key| match key {
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Control => "control",
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Alt => "alt",
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Shift => "shift",
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Meta => "meta",
                }),
            )?,
        )?;
        callback.call(value)
    })();
    matches!(result, Ok(Value::Boolean(true)))
}

fn install_plugin_api(
    lua: &Lua,
    plugin_id: PluginId,
    generation: u64,
    allow_ui_notify: bool,
    callbacks: Rc<std::cell::RefCell<Vec<RegisteredCallback>>>,
    invocation_active: Rc<Cell<bool>>,
    notifications: Rc<std::cell::RefCell<Vec<UiNotification>>>,
) -> mlua::Result<()> {
    let callback_counter = Rc::new(Cell::new(0_u64));
    let command_callbacks = callbacks.clone();
    let command_counter = callback_counter.clone();
    let command_plugin_id = plugin_id.clone();
    let command = lua.create_function(move |lua, definition: Table| {
        let contribution_id = ContributionId::parse(definition.get::<String>("id")?)
            .map_err(|_| mlua::Error::RuntimeError("invalid command ID".to_string()))?;
        let descriptor = ContributionDescriptor {
            label: definition.get("label")?,
            category: definition.get("category")?,
            icon: definition.get("icon")?,
        };
        descriptor
            .validate()
            .map_err(|_| mlua::Error::RuntimeError("invalid command descriptor".to_string()))?;
        let callback: Function = definition.get("run")?;
        let visible: Option<Function> = definition.get("visible")?;
        let enabled: Option<Function> = definition.get("enabled")?;
        let mut registrations = command_callbacks.borrow_mut();
        if registrations
            .iter()
            .any(|(registration, _)| registration.contribution_id == contribution_id)
        {
            return Err(mlua::Error::RuntimeError(
                "duplicate command ID".to_string(),
            ));
        }
        let next_callback = command_counter.get() + 1;
        command_counter.set(next_callback);
        let callback_id = CallbackId::parse(format!("callback.{generation}.{next_callback}"))
            .map_err(|_| mlua::Error::RuntimeError("invalid callback ID".to_string()))?;
        let callback_key = lua.create_registry_value(callback)?;
        let visible_callback_id = visible
            .map(|callback| {
                let next_callback = command_counter.get() + 1;
                command_counter.set(next_callback);
                let callback_id = CallbackId::parse(format!(
                    "callback.{generation}.{next_callback}"
                ))
                .map_err(|_| mlua::Error::RuntimeError("invalid callback ID".to_string()))?;
                let callback_key = lua.create_registry_value(callback)?;
                Ok::<_, mlua::Error>((callback_id, callback_key))
            })
            .transpose()?;
        let enabled_callback_id = enabled
            .map(|callback| {
                let next_callback = command_counter.get() + 1;
                command_counter.set(next_callback);
                let callback_id = CallbackId::parse(format!(
                    "callback.{generation}.{next_callback}"
                ))
                .map_err(|_| mlua::Error::RuntimeError("invalid callback ID".to_string()))?;
                let callback_key = lua.create_registry_value(callback)?;
                Ok::<_, mlua::Error>((callback_id, callback_key))
            })
            .transpose()?;
        registrations.push((
            ContributionRegistration {
                api_version: PLUGIN_API_VERSION,
                owner: ContributionOwner {
                    plugin_id: command_plugin_id.clone(),
                    generation,
                },
                contribution_id,
                kind: ContributionKind::Command,
                descriptor,
                command_id: None,
                callback_id: callback_id.clone(),
                visible_callback_id: visible_callback_id.as_ref().map(|(id, _)| id.clone()),
                enabled_callback_id: enabled_callback_id.as_ref().map(|(id, _)| id.clone()),
            },
            std::iter::once((callback_id, callback_key))
                .chain(visible_callback_id)
                .chain(enabled_callback_id)
                .collect(),
        ));
        Ok(())
    })?;
    let toolbar_callbacks = callbacks.clone();
    let toolbar_counter = callback_counter.clone();
    let toolbar_plugin_id = plugin_id;
    let toolbar = lua.create_function(move |lua, definition: Table| {
        let contribution_id = ContributionId::parse(definition.get::<String>("id")?)
            .map_err(|_| mlua::Error::RuntimeError("invalid toolbar ID".to_string()))?;
        let command_id = ContributionId::parse(definition.get::<String>("commandId")?)
            .map_err(|_| mlua::Error::RuntimeError("invalid toolbar command ID".to_string()))?;
        let descriptor = ContributionDescriptor {
            label: definition.get("label")?,
            category: definition.get("category")?,
            icon: definition.get("icon")?,
        };
        descriptor
            .validate()
            .map_err(|_| mlua::Error::RuntimeError("invalid toolbar descriptor".to_string()))?;
        let mut registrations = toolbar_callbacks.borrow_mut();
        if registrations
            .iter()
            .any(|(registration, _)| registration.contribution_id == contribution_id)
        {
            return Err(mlua::Error::RuntimeError(
                "duplicate contribution ID".to_string(),
            ));
        }
        if !registrations.iter().any(|(registration, _)| {
            registration.kind == ContributionKind::Command
                && registration.contribution_id == command_id
        }) {
            return Err(mlua::Error::RuntimeError(
                "toolbar command must be registered first".to_string(),
            ));
        }
        let next_callback = toolbar_counter.get() + 1;
        toolbar_counter.set(next_callback);
        let callback_id = CallbackId::parse(format!("callback.{generation}.{next_callback}"))
            .map_err(|_| mlua::Error::RuntimeError("invalid callback ID".to_string()))?;
        let callback_key = lua.create_registry_value(lua.create_function(|_, ()| Ok(()))?)?;
        registrations.push((
            ContributionRegistration {
                api_version: PLUGIN_API_VERSION,
                owner: ContributionOwner {
                    plugin_id: toolbar_plugin_id.clone(),
                    generation,
                },
                contribution_id,
                kind: ContributionKind::Toolbar,
                descriptor,
                command_id: Some(command_id),
                callback_id: callback_id.clone(),
                visible_callback_id: None,
                enabled_callback_id: None,
            },
            vec![(callback_id, callback_key)],
        ));
        Ok(())
    })?;
    let commands = lua.create_table()?;
    commands.set("register", command.clone())?;
    let toolbar_api = lua.create_table()?;
    toolbar_api.set("register", toolbar)?;
    let tycho = lua.create_table()?;
    tycho.set("apiVersion", PLUGIN_API_VERSION)?;
    tycho.set("commands", commands)?;
    tycho.set("toolbar", toolbar_api)?;
    if allow_ui_notify {
        let ui = lua.create_table()?;
        let notify =
            lua.create_function(move |_, (message, level): (String, Option<String>)| {
                if !invocation_active.get() {
                    return Err(mlua::Error::RuntimeError(
                        "notifications are available only while invoking a command".to_string(),
                    ));
                }
                let notification = UiNotification {
                    message,
                    level: match level.as_deref() {
                        None => NotificationLevel::Info,
                        Some(value) => NotificationLevel::parse(value).ok_or_else(|| {
                            mlua::Error::RuntimeError("invalid notification level".to_string())
                        })?,
                    },
                };
                notification
                    .validate()
                    .map_err(|_| mlua::Error::RuntimeError("invalid notification".to_string()))?;
                let mut pending = notifications.borrow_mut();
                if pending.len() >= MAX_NOTIFICATIONS_PER_INVOCATION {
                    return Err(mlua::Error::RuntimeError(
                        "too many notifications".to_string(),
                    ));
                }
                pending.push(notification);
                Ok(())
            })?;
        ui.set("notify", notify)?;
        tycho.set("ui", ui)?;
    }
    // The singular spelling was used by the first personal-script proof.
    // Keep it as an alias until the public API has a migration policy.
    tycho.set("command", command)?;
    lua.globals().set("tycho", tycho)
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
        Request::Load {
            session_id,
            request_id,
            plugin_id,
            generation,
            script,
            capabilities,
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
            let response = load_plugin_script(plugin_id.clone(), generation, &script, capabilities)
                .map(|(registrations, loaded_generation)| {
                    state
                        .loaded_generations
                        .insert(plugin_id, loaded_generation);
                    Response::Loaded {
                        request_id: request_id.clone(),
                        registrations,
                    }
                })
                .unwrap_or_else(|(code, message)| Response::Error {
                    request_id: Some(request_id),
                    code,
                    message,
                });
            (response, false)
        }
        Request::Invoke {
            session_id,
            request_id,
            plugin_id,
            generation,
            callback_id,
            context,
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
            let response = state
                .loaded_generations
                .get(&plugin_id)
                .ok_or_else(|| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callback is unavailable.".to_string(),
                    )
                })
                .and_then(|loaded| {
                    invoke_plugin_callback(loaded, generation, &callback_id, context.as_ref())
                })
                .map(|notifications| Response::Invoked {
                    request_id: request_id.clone(),
                    notifications,
                })
                .unwrap_or_else(|(code, message)| Response::Error {
                    request_id: Some(request_id),
                    code,
                    message,
                });
            (response, false)
        }
        Request::EvaluatePredicates {
            session_id,
            request_id,
            plugin_id,
            generation,
            context,
            predicates,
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
            let response = state
                .loaded_generations
                .get(&plugin_id)
                .ok_or_else(|| {
                    (
                        ErrorCode::InvocationFailed,
                        "Lua contribution callbacks are unavailable.".to_string(),
                    )
                })
                .and_then(|loaded| evaluate_predicates(loaded, generation, &context, predicates))
                .map(|states| Response::PredicatesEvaluated {
                    request_id: request_id.clone(),
                    states,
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
            Ok(Request::Invoke {
                session_id,
                request_id,
                plugin_id,
                generation,
                callback_id,
                context,
            }) => (
                process_invoke_request(
                    &mut state,
                    &mut reader,
                    &mut writer,
                    InvokeRequest {
                        session_id,
                        request_id,
                        plugin_id,
                        generation,
                        callback_id,
                        context,
                    },
                ),
                false,
            ),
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
        let script = " ".repeat(LUA_SCRIPT_MAX_BYTES + 1);
        let result = evaluate_script(&script);
        assert!(matches!(result, Err((ErrorCode::ScriptTooLarge, _))));
    }

    #[test]
    fn protocol_negotiates_and_rejects_stale_session() {
        let input = b"{\"type\":\"handshake\",\"protocolVersion\":2}\n{\"type\":\"evaluate\",\"sessionId\":\"stale\",\"requestId\":\"request-1\",\"script\":\"return 42\"}\n{\"type\":\"shutdown\"}\n";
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
            b"\n{\"type\":\"handshake\",\"protocolVersion\":2}\n{\"type\":\"shutdown\"}\n",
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

    #[test]
    fn load_retains_validated_personal_command_callbacks() {
        let (registrations, loaded) = load_personal_script(
            1,
            "tycho.commands.register({ id = 'personal.hello', label = 'Hello', category = 'Personal', run = function() return 1 end })",
        )
        .expect("personal command should load");

        assert_eq!(loaded.generation, 1);
        assert_eq!(registrations.len(), 1);
        assert_eq!(registrations[0].contribution_id.as_str(), "personal.hello");
        assert_eq!(registrations[0].callback_id.as_str(), "callback.1.1");
    }

    #[test]
    fn personal_api_exposes_versioned_command_namespace() {
        let (registrations, _) = load_personal_script(
            1,
            "assert(tycho.apiVersion == 1); assert(type(tycho.commands.register) == 'function'); tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end })",
        )
        .expect("versioned command API should load");

        assert_eq!(registrations.len(), 1);
    }

    #[test]
    fn personal_api_registers_toolbar_for_its_command() {
        let (registrations, _) = load_personal_script(
            1,
            "tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end }); tycho.toolbar.register({ id = 'personal.hello-toolbar', commandId = 'personal.hello', label = 'Hello toolbar item' })",
        )
        .expect("toolbar registration should load");

        assert_eq!(registrations.len(), 2);
        assert_eq!(registrations[1].kind, ContributionKind::Toolbar);
        assert_eq!(
            registrations[1].command_id.as_ref().unwrap().as_str(),
            "personal.hello"
        );
    }

    #[test]
    fn personal_api_rejects_toolbar_without_registered_command() {
        let result = load_personal_script(
            1,
            "tycho.toolbar.register({ id = 'personal.hello-toolbar', commandId = 'personal.hello', label = 'Hello toolbar item' })",
        );

        assert!(result.is_err());
    }

    #[test]
    fn load_rejects_invalid_personal_command_metadata() {
        let result = load_personal_script(
            1,
            "tycho.command({ id = 'personal.hello', label = 'Bad\\nlabel', run = function() end })",
        );

        assert!(matches!(result, Err((ErrorCode::LoadFailed, _))));
    }

    #[test]
    fn invokes_only_callbacks_owned_by_the_live_generation() {
        let (registrations, loaded) = load_personal_script(
            2,
            "tycho.command({ id = 'personal.hello', label = 'Hello', run = function() end })",
        )
        .expect("personal command should load");

        assert!(invoke_plugin_callback(&loaded, 2, &registrations[0].callback_id, None).is_ok());
        assert!(matches!(
            invoke_plugin_callback(&loaded, 1, &registrations[0].callback_id, None),
            Err((ErrorCode::InvocationFailed, _))
        ));
    }

    #[test]
    fn personal_command_returns_bounded_notification_effects() {
        let (registrations, loaded) = load_personal_script(
            1,
            "tycho.commands.register({ id = 'personal.notify', label = 'Notify', run = function() tycho.ui.notify('Completed.', 'success') end })",
        )
        .expect("personal command should load");

        assert_eq!(
            invoke_plugin_callback(&loaded, 1, &registrations[0].callback_id, None),
            Ok(vec![UiNotification {
                message: "Completed.".to_string(),
                level: NotificationLevel::Success,
            }])
        );
    }

    #[test]
    fn notification_api_is_unavailable_without_the_explicit_grant() {
        let (registrations, loaded) = load_plugin_script(
            PluginId::parse("com.tycho.untrusted").unwrap(),
            1,
            "tycho.commands.register({ id = 'command.notify', label = 'Notify', run = function() tycho.ui.notify('Nope.') end })",
            BTreeSet::from([Capability::CommandsRegister]),
        )
        .expect("untrusted command should load without a UI namespace");

        assert!(matches!(
            invoke_plugin_callback(&loaded, 1, &registrations[0].callback_id, None),
            Err((ErrorCode::InvocationFailed, _))
        ));
    }

    #[test]
    fn predicates_cannot_enqueue_notification_effects() {
        let (registrations, loaded) = load_personal_script(
            1,
            "tycho.commands.register({ id = 'personal.notify', label = 'Notify', run = function() end, visible = function() tycho.ui.notify('Nope.') return true end })",
        )
        .expect("personal command should load");
        let registration = &registrations[0];

        let states = evaluate_predicates(
            &loaded,
            1,
            &PredicateContext {
                revision: 1,
                selection_count: 0,
                focused_pane: tycho_tauri_lib::plugin_contracts::FocusedPane::Primary,
                split_visible: false,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
            vec![PredicateRequest {
                contribution_id: registration.contribution_id.clone(),
                visible_callback_id: registration.visible_callback_id.clone(),
                enabled_callback_id: None,
            }],
        )
        .expect("predicate response should be returned");

        assert!(!states[0].visible);
        assert!(loaded.notifications.borrow().is_empty());
    }

    #[test]
    fn loaded_plugins_keep_callback_generations_isolated() {
        let mut state = ProtocolState {
            session_id: Some("session".to_string()),
            ..ProtocolState::default()
        };
        let alpha = PluginId::parse("com.tycho.alpha").unwrap();
        let beta = PluginId::parse("com.tycho.beta").unwrap();
        for plugin_id in [&alpha, &beta] {
            let (response, _) = process_request(
                Request::Load {
                    session_id: "session".to_string(),
                    request_id: format!("load-{}", plugin_id.as_str()),
                    plugin_id: plugin_id.clone(),
                    generation: 1,
                    script: "tycho.command({ id = 'command.hello', label = 'Hello', run = function() end })".to_string(),
                    capabilities: BTreeSet::from([Capability::CommandsRegister]),
                },
                &mut state,
            );
            assert!(matches!(response, Response::Loaded { .. }));
        }

        let callback_id = CallbackId::parse("callback.1.1").unwrap();
        let (response, _) = process_request(
            Request::Invoke {
                session_id: "session".to_string(),
                request_id: "invoke-alpha".to_string(),
                plugin_id: alpha,
                generation: 1,
                callback_id,
                context: None,
            },
            &mut state,
        );
        assert!(matches!(response, Response::Invoked { .. }));
        assert_eq!(state.loaded_generations.len(), 2);
    }

    #[test]
    fn personal_commands_receive_only_the_selection_snapshot() {
        let (registrations, loaded) = load_personal_script(
            1,
            "tycho.commands.register({ id = 'personal.selection', label = 'Selection', run = function(context) assert(context.selectionCount == 2); assert(context.hasSelection); assert(context.focusedPane == 'secondary'); assert(context.splitVisible); assert(context.hasTargetPane); assert(context.revision == 8); assert(context.workspaceName == 'Development'); assert(#context.modifierKeys == 2); assert(context.modifierKeys[1] == 'control'); assert(context.modifierKeys[2] == 'shift') end })",
        )
        .expect("personal command should load");

        assert!(invoke_plugin_callback(
            &loaded,
            1,
            &registrations[0].callback_id,
            Some(&PredicateContext {
                revision: 8,
                selection_count: 2,
                focused_pane: tycho_tauri_lib::plugin_contracts::FocusedPane::Secondary,
                split_visible: true,
                workspace_name: "Development".to_string(),
                modifier_keys: vec![
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Control,
                    tycho_tauri_lib::plugin_contracts::ModifierKey::Shift,
                ],
            }),
        )
        .is_ok());
    }

    #[test]
    fn commands_without_selection_read_do_not_receive_invocation_context() {
        let (registrations, loaded) = load_plugin_script(
            PluginId::parse("com.tycho.untrusted").unwrap(),
            1,
            "tycho.commands.register({ id = 'command.selection', label = 'Selection', run = function(context) assert(context == nil) end })",
            BTreeSet::from([Capability::CommandsRegister]),
        )
        .expect("untrusted command should load");

        assert!(invoke_plugin_callback(
            &loaded,
            1,
            &registrations[0].callback_id,
            Some(&PredicateContext {
                revision: 8,
                selection_count: 2,
                focused_pane: tycho_tauri_lib::plugin_contracts::FocusedPane::Secondary,
                split_visible: true,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            }),
        )
        .is_ok());
    }

    #[test]
    fn evaluates_command_predicates_against_the_minimal_snapshot() {
        let (registrations, loaded) = load_personal_script(
            2,
            "tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end, visible = function(context) return context.selectionCount == 2 and context.focusedPane == 'secondary' and context.splitVisible and context.revision == 7 end, enabled = function(context) return context.selectionCount < 3 end })",
        )
        .expect("personal command should load");
        let registration = &registrations[0];

        let states = evaluate_predicates(
            &loaded,
            2,
            &PredicateContext {
                revision: 7,
                selection_count: 2,
                focused_pane: tycho_tauri_lib::plugin_contracts::FocusedPane::Secondary,
                split_visible: true,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
            vec![PredicateRequest {
                contribution_id: registration.contribution_id.clone(),
                visible_callback_id: registration.visible_callback_id.clone(),
                enabled_callback_id: registration.enabled_callback_id.clone(),
            }],
        )
        .expect("predicate callbacks should run");

        assert_eq!(
            states,
            vec![PredicateState {
                contribution_id: ContributionId::parse("personal.hello").unwrap(),
                visible: true,
                enabled: true,
            }]
        );
    }

    #[test]
    fn predicate_errors_and_non_boolean_results_fail_closed() {
        let (registrations, loaded) = load_personal_script(
            1,
            "tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end, visible = function() return 'yes' end, enabled = function() error('no') end })",
        )
        .expect("personal command should load");
        let registration = &registrations[0];

        let states = evaluate_predicates(
            &loaded,
            1,
            &PredicateContext {
                revision: 1,
                selection_count: 0,
                focused_pane: tycho_tauri_lib::plugin_contracts::FocusedPane::Primary,
                split_visible: false,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
            vec![PredicateRequest {
                contribution_id: registration.contribution_id.clone(),
                visible_callback_id: registration.visible_callback_id.clone(),
                enabled_callback_id: registration.enabled_callback_id.clone(),
            }],
        )
        .expect("predicate response should be returned");

        assert!(!states[0].visible);
        assert!(!states[0].enabled);
    }
}
