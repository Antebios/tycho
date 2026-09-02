#![cfg(windows)]

use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
};

struct ShellHost {
    child: Child,
    stdin: ChildStdin,
    stdout: BufReader<ChildStdout>,
}

impl ShellHost {
    fn spawn() -> Self {
        let mut child = Command::new(env!("CARGO_BIN_EXE_tycho-shell-host"))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .expect("shell host should start");
        let stdin = child.stdin.take().expect("shell host stdin");
        let stdout = BufReader::new(child.stdout.take().expect("shell host stdout"));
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
            "protocolVersion": 1
        }))
    }

    fn shutdown(mut self) {
        let response = self.request(json!({ "type": "shutdown" }));
        assert_eq!(response["type"], "shutdown");
        assert!(self.child.wait().expect("shell host should exit").success());
    }
}

impl Drop for ShellHost {
    fn drop(&mut self) {
        if self.child.try_wait().ok().flatten().is_none() {
            let _ = self.child.kill();
            let _ = self.child.wait();
        }
    }
}

#[test]
fn real_process_negotiates_and_rejects_stale_sessions() {
    let mut host = ShellHost::spawn();
    let handshake = host.handshake();
    assert_eq!(handshake["type"], "handshake");
    assert_eq!(handshake["compatible"], true);
    assert_eq!(handshake["platform"], std::env::consts::OS);
    assert!(handshake["sessionId"].as_str().is_some());

    let stale = host.request(json!({
        "type": "showMenu",
        "sessionId": "stale-session",
        "requestId": "stale-request",
        "paths": [],
        "x": 0,
        "y": 0,
        "traceId": "a90e1cce-21dd-4ce4-a0d7-b3e69d7acec3"
    }));
    assert_eq!(stale["type"], "error");
    assert_eq!(stale["requestId"], "stale-request");
    assert!(stale["message"]
        .as_str()
        .expect("error message")
        .contains("missing or stale"));
    host.shutdown();
}

#[test]
fn helper_can_be_terminated_and_restarted() {
    let mut first = ShellHost::spawn();
    assert_eq!(first.handshake()["compatible"], true);
    first
        .child
        .kill()
        .expect("watchdog should terminate helper");
    first.child.wait().expect("terminated helper should reap");
    drop(first);

    let mut restarted = ShellHost::spawn();
    let handshake = restarted.handshake();
    assert_eq!(handshake["compatible"], true);
    assert!(handshake["sessionId"].as_str().is_some());
    restarted.shutdown();
}
