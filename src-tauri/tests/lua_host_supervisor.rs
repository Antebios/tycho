use serde_json::json;
use std::{fs, path::Path, process::Command};
use tycho_tauri_lib::lua_host::{LuaHostErrorCode, LuaHostState};

fn terminate_process(process_id: u32) {
    #[cfg(windows)]
    let status = Command::new("taskkill")
        .args(["/PID", &process_id.to_string(), "/F"])
        .status()
        .expect("taskkill should run");

    #[cfg(unix)]
    let status = Command::new("kill")
        .args(["-KILL", &process_id.to_string()])
        .status()
        .expect("kill should run");

    assert!(status.success(), "helper termination should succeed");
    std::thread::sleep(std::time::Duration::from_millis(50));
}

#[test]
fn supervisor_restarts_a_terminated_helper_with_a_fresh_session() {
    let executable = Path::new(env!("CARGO_BIN_EXE_tycho-lua-host"));
    let supervisor = LuaHostState::with_executable(executable);

    let first_session = supervisor.session_id().expect("first session");
    assert_eq!(
        supervisor.evaluate("first", "return 21 * 2").unwrap(),
        json!(42)
    );

    terminate_process(supervisor.process_id().expect("helper process ID"));

    let second_session = supervisor.session_id().expect("restarted session");
    assert_ne!(first_session, second_session);
    assert_eq!(
        supervisor
            .evaluate("after-restart", "return string.upper('tycho')")
            .unwrap(),
        json!("TYCHO")
    );
}

#[test]
fn supervisor_loads_personal_command_registrations() {
    let executable = Path::new(env!("CARGO_BIN_EXE_tycho-lua-host"));
    let supervisor = LuaHostState::with_executable(executable);

    let registrations = supervisor
        .load_personal(
            "load-personal",
            1,
            "tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end })",
        )
        .expect("personal command should load");

    assert_eq!(registrations.len(), 1);
    assert_eq!(registrations[0].contribution_id.as_str(), "personal.hello");
    assert_eq!(registrations[0].descriptor.label, "Hello");
    supervisor
        .invoke_personal(
            "invoke-personal",
            1,
            &registrations[0].callback_id,
            &tycho_tauri_lib::plugin_contracts::PredicateContext {
                revision: 1,
                selection_count: 0,
                focused_pane: tycho_tauri_lib::plugin_contracts::FocusedPane::Primary,
                split_visible: false,
            },
        )
        .expect("personal command callback should invoke");
}

#[test]
fn supervisor_rejects_an_incompatible_helper() {
    let fixture_directory = std::env::temp_dir().join(format!(
        "tycho-lua-supervisor-{}-{}",
        std::process::id(),
        uuid::Uuid::new_v4()
    ));
    fs::create_dir_all(&fixture_directory).expect("fixture directory");

    #[cfg(windows)]
    let fixture = fixture_directory.join("incompatible-host.cmd");
    #[cfg(windows)]
    fs::write(
        &fixture,
        "@echo off\r\nset /p request=\r\necho {\"type\":\"handshake\",\"protocolVersion\":2,\"compatible\":false,\"sessionId\":null}\r\nping -n 30 127.0.0.1 >nul\r\n",
    )
    .expect("fixture helper");

    #[cfg(unix)]
    let fixture = fixture_directory.join("incompatible-host.sh");
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::write(
            &fixture,
            "#!/bin/sh\nread request\nprintf '%s\\n' '{\"type\":\"handshake\",\"protocolVersion\":2,\"compatible\":false,\"sessionId\":null}'\nsleep 30\n",
        )
        .expect("fixture helper");
        fs::set_permissions(&fixture, fs::Permissions::from_mode(0o700))
            .expect("fixture permissions");
    }

    let supervisor = LuaHostState::with_executable(&fixture);
    let error = supervisor.session_id().expect_err("incompatible protocol");
    // Hardened Linux environments may mount the temporary directory noexec,
    // which rejects this disposable script before it can negotiate.
    assert!(matches!(
        error.code,
        LuaHostErrorCode::Protocol | LuaHostErrorCode::Startup
    ));

    drop(supervisor);
    fs::remove_dir_all(fixture_directory).expect("fixture should not remain in use");
}
