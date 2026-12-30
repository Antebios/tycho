use serde_json::json;
use std::{fs, path::Path, process::Command};
use tycho_tauri_lib::{
    lua_host::{LuaHostErrorCode, LuaHostState},
    plugin_contracts::{Capability, FocusedPane, PluginId, PredicateContext},
};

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
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
        )
        .expect("personal command callback should invoke");
}

#[cfg(unix)]
#[test]
fn supervisor_runs_a_granted_process_and_returns_captured_output() {
    let executable = Path::new(env!("CARGO_BIN_EXE_tycho-lua-host"));
    let supervisor = LuaHostState::with_executable(executable);
    let plugin_id = PluginId::parse("test.process").unwrap();
    let capabilities = [Capability::CommandsRegister, Capability::ProcessRun]
        .into_iter()
        .collect();
    let echo = fs::canonicalize("/bin/echo").expect("absolute echo executable");
    let script = format!(
        "tycho.commands.register({{ id = 'test.process.run', label = 'Run', run = function() local result = tycho.process.run({{ executable = '{}', args = {{'hello'}}, outputPolicy = 'capture' }}); assert(result.outcome == 'completed'); assert(result.stdout == 'hello\\n') end }})",
        echo.display()
    );
    let registrations = supervisor
        .load_plugin("load-process", &plugin_id, 1, &script, &capabilities)
        .expect("process command should load");
    let context = PredicateContext {
        revision: 1,
        selection_count: 0,
        focused_pane: FocusedPane::Primary,
        split_visible: false,
        workspace_name: "Default".to_string(),
        modifier_keys: vec![],
    };

    supervisor
        .invoke_plugin(
            "invoke-process",
            &plugin_id,
            1,
            &registrations[0].callback_id,
            Some(&context),
            &capabilities,
        )
        .expect("granted process should run");
}

#[cfg(unix)]
#[test]
fn supervisor_cancels_an_active_process_invocation() {
    let executable = Path::new(env!("CARGO_BIN_EXE_tycho-lua-host"));
    let supervisor = LuaHostState::with_executable(executable);
    let plugin_id = PluginId::parse("test.cancel").unwrap();
    let capabilities = [Capability::CommandsRegister, Capability::ProcessRun]
        .into_iter()
        .collect();
    let sleep = fs::canonicalize("/bin/sleep").expect("absolute sleep executable");
    let script = format!(
        "tycho.commands.register({{ id = 'test.cancel.run', label = 'Cancel', run = function() local result = tycho.process.run({{ executable = '{}', args = {{'30'}} }}); assert(result.outcome == 'cancelled') end }})",
        sleep.display()
    );
    let registrations = supervisor
        .load_plugin("load-cancel", &plugin_id, 1, &script, &capabilities)
        .expect("cancellable command should load");
    let callback_id = registrations[0].callback_id.clone();
    let invocation_supervisor = supervisor.clone();
    let invocation_plugin_id = plugin_id.clone();
    let invocation_capabilities = capabilities.clone();
    let invocation = std::thread::spawn(move || {
        invocation_supervisor.invoke_plugin(
            "invoke-cancel",
            &invocation_plugin_id,
            1,
            &callback_id,
            None,
            &invocation_capabilities,
        )
    });

    for _ in 0..100 {
        if supervisor.cancel_invocation("invoke-cancel").unwrap() {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(5));
    }
    assert!(invocation.join().unwrap().is_ok());
    assert_eq!(
        supervisor.evaluate("after-cancel", "return 42").unwrap(),
        json!(42)
    );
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
