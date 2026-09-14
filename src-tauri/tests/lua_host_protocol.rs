use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
};

struct LuaHost {
    child: Child,
    stdin: ChildStdin,
    stdout: BufReader<ChildStdout>,
}

impl LuaHost {
    fn spawn() -> Self {
        let mut child = Command::new(env!("CARGO_BIN_EXE_tycho-lua-host"))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .expect("Lua host should start");
        let stdin = child.stdin.take().expect("Lua host stdin");
        let stdout = BufReader::new(child.stdout.take().expect("Lua host stdout"));
        Self {
            child,
            stdin,
            stdout,
        }
    }

    fn request(&mut self, request: Value) -> Value {
        serde_json::to_writer(&mut self.stdin, &request).expect("request should serialize");
        self.stdin.write_all(b"\n").expect("request newline");
        self.stdin.flush().expect("request should flush");

        let mut response = String::new();
        self.stdout
            .read_line(&mut response)
            .expect("response should be readable");
        serde_json::from_str(&response).expect("response should be JSON")
    }

    fn handshake(&mut self) -> Value {
        self.request(json!({
            "type": "handshake",
            "protocolVersion": 2
        }))
    }

    fn shutdown(mut self) {
        let response = self.request(json!({ "type": "shutdown" }));
        assert_eq!(response["type"], "shutdown");
        assert!(self.child.wait().expect("Lua host should exit").success());
    }
}

impl Drop for LuaHost {
    fn drop(&mut self) {
        if self.child.try_wait().ok().flatten().is_none() {
            let _ = self.child.kill();
            let _ = self.child.wait();
        }
    }
}

#[test]
fn real_process_negotiates_and_evaluates_safe_lua() {
    let mut host = LuaHost::spawn();
    let handshake = host.handshake();
    assert_eq!(handshake["type"], "handshake");
    assert_eq!(handshake["compatible"], true);
    let session_id = handshake["sessionId"]
        .as_str()
        .expect("handshake should return a session ID");

    let response = host.request(json!({
        "type": "evaluate",
        "sessionId": session_id,
        "requestId": "safe-evaluation",
        "script": "return string.upper('tycho')"
    }));
    assert_eq!(response["type"], "evaluation");
    assert_eq!(response["requestId"], "safe-evaluation");
    assert_eq!(response["value"], "TYCHO");
    host.shutdown();
}

#[test]
fn real_process_blocks_dangerous_libraries_and_bounds_execution() {
    let mut host = LuaHost::spawn();
    let handshake = host.handshake();
    let session_id = handshake["sessionId"]
        .as_str()
        .expect("handshake should return a session ID");

    let libraries = host.request(json!({
        "type": "evaluate",
        "sessionId": session_id,
        "requestId": "library-check",
        "script": "return io == nil and os == nil and package == nil and require == nil and load == nil and loadfile == nil and dofile == nil and debug == nil and print == nil and warn == nil and collectgarbage == nil"
    }));
    assert_eq!(libraries["value"], true);

    let loop_result = host.request(json!({
        "type": "evaluate",
        "sessionId": session_id,
        "requestId": "loop-check",
        "script": "while true do end"
    }));
    assert_eq!(loop_result["type"], "error");
    assert_eq!(loop_result["code"], "executionLimit");

    let memory_result = host.request(json!({
        "type": "evaluate",
        "sessionId": session_id,
        "requestId": "memory-check",
        "script": "return string.rep('x', 16 * 1024 * 1024)"
    }));
    assert_eq!(memory_result["type"], "error");
    assert_eq!(memory_result["code"], "memoryLimit");
    assert_eq!(
        memory_result["message"],
        "Lua execution exceeded its memory limit."
    );

    let recovery = host.request(json!({
        "type": "evaluate",
        "sessionId": session_id,
        "requestId": "recovery-check",
        "script": "return 42"
    }));
    assert_eq!(recovery["value"], 42);
    host.shutdown();
}

#[test]
fn real_process_loads_validated_personal_commands() {
    let mut host = LuaHost::spawn();
    let handshake = host.handshake();
    let session_id = handshake["sessionId"]
        .as_str()
        .expect("handshake should return a session ID");

    let response = host.request(json!({
        "type": "load",
        "sessionId": session_id,
        "requestId": "load-personal",
        "pluginId": "personal.init",
        "generation": 1,
        "script": "tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end })",
        "capabilities": ["commandsRegister", "processRun", "selectionRead", "toolbarRegister", "uiNotify"]
    }));
    assert_eq!(response["type"], "loaded");
    assert_eq!(response["requestId"], "load-personal");
    assert_eq!(
        response["registrations"][0]["contributionId"],
        "personal.hello"
    );
    assert_eq!(response["registrations"][0]["callbackId"], "callback.1.1");
    host.shutdown();
}

#[test]
fn real_process_bridges_a_correlated_process_run() {
    let mut host = LuaHost::spawn();
    let handshake = host.handshake();
    let session_id = handshake["sessionId"].as_str().unwrap().to_string();
    let load = host.request(json!({
        "type": "load",
        "sessionId": session_id,
        "requestId": "load-process",
        "pluginId": "personal.init",
        "generation": 1,
        "script": "tycho.commands.register({ id = 'personal.process', label = 'Process', run = function() local result = tycho.process.run({ executable = '/bin/echo', args = {'hello'}, outputPolicy = 'capture' }); assert(result.outcome == 'completed'); assert(result.stdout == 'hello\\n') end })",
        "capabilities": ["commandsRegister", "processRun"]
    }));
    let callback_id = load["registrations"][0]["callbackId"].as_str().unwrap();
    serde_json::to_writer(
        &mut host.stdin,
        &json!({
            "type": "invoke",
            "sessionId": session_id,
            "requestId": "invoke-process",
            "pluginId": "personal.init",
            "generation": 1,
            "callbackId": callback_id,
            "context": null
        }),
    )
    .unwrap();
    host.stdin.write_all(b"\n").unwrap();
    host.stdin.flush().unwrap();

    let mut line = String::new();
    host.stdout.read_line(&mut line).unwrap();
    let process_request: Value = serde_json::from_str(&line).unwrap();
    assert_eq!(process_request["type"], "processRun");
    assert_eq!(process_request["requestId"], "invoke-process");
    let process_id = process_request["process"]["requestId"].as_u64().unwrap();
    let invoked = host.request(json!({
        "type": "processRunResult",
        "sessionId": session_id,
        "requestId": "invoke-process",
        "result": {
            "requestId": process_id,
            "outcome": "completed",
            "exitCode": 0,
            "stdout": "hello\n",
            "stderr": "",
            "stdoutTruncated": false,
            "stderrTruncated": false,
            "message": "Executable action completed."
        }
    }));
    assert_eq!(invoked["type"], "invoked");
    host.shutdown();
}
