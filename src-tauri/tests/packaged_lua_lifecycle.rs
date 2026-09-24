use std::{fs, path::Path};
use tycho_tauri_lib::{
    contribution_broker::ContributionBrokerState,
    lua_host::LuaHostState,
    lua_plugins::{plugin_directory, PackagedLuaPluginState},
    plugin_contracts::{ContributionId, FocusedPane, PluginId, PredicateContext},
};

fn terminate_process(process_id: u32) {
    #[cfg(windows)]
    let status = std::process::Command::new("taskkill")
        .args(["/PID", &process_id.to_string(), "/F"])
        .status()
        .unwrap();
    #[cfg(unix)]
    let status = std::process::Command::new("kill")
        .args(["-KILL", &process_id.to_string()])
        .status()
        .unwrap();
    assert!(status.success());
    std::thread::sleep(std::time::Duration::from_millis(50));
}

#[test]
fn packaged_lua_enable_invoke_and_disable_revokes_commands() {
    let directory =
        std::env::temp_dir().join(format!("tycho-packaged-lua-{}", uuid::Uuid::new_v4()));
    let plugin_id = PluginId::parse("com.tycho.sample").unwrap();
    let package_directory = plugin_directory(&directory, &plugin_id);
    fs::create_dir_all(&package_directory).expect("package directory should exist");
    fs::write(
        package_directory.join("tycho-plugin.json"),
        r#"{"apiVersion":1,"id":"com.tycho.sample","entry":"init.lua","capabilities":["commandsRegister"]}"#,
    )
    .expect("manifest should be written");
    fs::write(
        package_directory.join("init.lua"),
        "tycho.commands.register({ id = 'sample.hello', label = 'Hello', run = function() end, visible = function(context) return context.selectionCount == 1 end })",
    )
    .expect("entrypoint should be written");

    let state = PackagedLuaPluginState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    let enabled = state
        .set_enabled(&directory, plugin_id.clone(), true, &host, &broker)
        .expect("package should explicitly enable");
    assert!(enabled.enabled);
    assert!(enabled.loaded);
    assert_eq!(enabled.command_count, 1);
    assert!(broker
        .command(&ContributionId::parse("sample.hello").unwrap())
        .is_some());
    let predicates = state
        .evaluate_predicates(
            &plugin_id,
            PredicateContext {
                revision: 1,
                selection_count: 1,
                focused_pane: FocusedPane::Primary,
                split_visible: false,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
            &["sample.hello".to_string()],
            &host,
            &broker,
        )
        .expect("package predicates should evaluate");
    assert!(predicates[0].visible);
    assert!(predicates[0].enabled);

    state
        .invoke(
            "invoke-sample-hello",
            &plugin_id,
            "sample.hello",
            &host,
            &broker,
        )
        .expect("package command should invoke");
    let disabled = state
        .set_enabled(&directory, plugin_id, false, &host, &broker)
        .expect("package should disable");
    assert!(!disabled.enabled);
    assert!(!disabled.loaded);
    assert!(broker
        .command(&ContributionId::parse("sample.hello").unwrap())
        .is_none());
    fs::remove_dir_all(directory).expect("fixture directory should be removed");
}

#[test]
fn packaged_lua_restores_explicitly_enabled_plugin_in_a_fresh_runtime() {
    let directory =
        std::env::temp_dir().join(format!("tycho-packaged-restore-{}", uuid::Uuid::new_v4()));
    let plugin_id = PluginId::parse("com.tycho.restore").unwrap();
    let package_directory = plugin_directory(&directory, &plugin_id);
    fs::create_dir_all(&package_directory).unwrap();
    fs::write(
        package_directory.join("tycho-plugin.json"),
        r#"{"apiVersion":1,"id":"com.tycho.restore","entry":"init.lua","capabilities":["commandsRegister"]}"#,
    ).unwrap();
    fs::write(
        package_directory.join("init.lua"),
        "tycho.commands.register({ id = 'restore.hello', label = 'Hello', run = function() end })",
    )
    .unwrap();

    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    PackagedLuaPluginState::default()
        .set_enabled(
            &directory,
            plugin_id.clone(),
            true,
            &host,
            &ContributionBrokerState::default(),
        )
        .unwrap();

    let restored_state = PackagedLuaPluginState::default();
    let restored_broker = ContributionBrokerState::default();
    let statuses = restored_state
        .restore_enabled(&directory, &host, &restored_broker)
        .expect("trusted plugin should restore");
    assert_eq!(statuses.len(), 1);
    assert!(statuses[0].loaded);
    assert!(restored_broker
        .command(&ContributionId::parse("restore.hello").unwrap())
        .is_some());
    fs::remove_dir_all(directory).unwrap();
}

#[test]
fn packaged_lua_restoration_keeps_healthy_packages_when_one_is_invalid() {
    let directory =
        std::env::temp_dir().join(format!("tycho-packaged-isolation-{}", uuid::Uuid::new_v4()));
    let healthy_id = PluginId::parse("com.tycho.healthy").unwrap();
    let invalid_id = PluginId::parse("com.tycho.invalid").unwrap();
    for (plugin_id, command_id) in [
        (&healthy_id, "healthy.hello"),
        (&invalid_id, "invalid.hello"),
    ] {
        let package_directory = plugin_directory(&directory, plugin_id);
        fs::create_dir_all(&package_directory).unwrap();
        fs::write(
            package_directory.join("tycho-plugin.json"),
            format!(r#"{{"apiVersion":1,"id":"{}","entry":"init.lua","capabilities":["commandsRegister"]}}"#, plugin_id.as_str()),
        ).unwrap();
        fs::write(
            package_directory.join("init.lua"),
            format!("tycho.commands.register({{ id = '{command_id}', label = 'Hello', run = function() end }})"),
        ).unwrap();
    }
    let initial_state = PackagedLuaPluginState::default();
    let initial_broker = ContributionBrokerState::default();
    let initial_host =
        LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    initial_state
        .set_enabled(
            &directory,
            healthy_id.clone(),
            true,
            &initial_host,
            &initial_broker,
        )
        .unwrap();
    initial_state
        .set_enabled(
            &directory,
            invalid_id.clone(),
            true,
            &initial_host,
            &initial_broker,
        )
        .unwrap();
    fs::write(
        plugin_directory(&directory, &invalid_id).join("init.lua"),
        "error('invalid')",
    )
    .unwrap();

    let restored_state = PackagedLuaPluginState::default();
    let restored_broker = ContributionBrokerState::default();
    let restored_host =
        LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    let statuses = restored_state
        .restore_enabled(&directory, &restored_host, &restored_broker)
        .unwrap();

    assert_eq!(statuses.len(), 2);
    assert!(statuses
        .iter()
        .any(|status| status.id == healthy_id.as_str() && status.loaded));
    assert!(statuses
        .iter()
        .any(|status| status.id == invalid_id.as_str() && !status.loaded));
    assert!(restored_broker
        .command(&ContributionId::parse("healthy.hello").unwrap())
        .is_some());
    assert!(restored_broker
        .command(&ContributionId::parse("invalid.hello").unwrap())
        .is_none());
    fs::remove_dir_all(directory).unwrap();
}

#[test]
fn packaged_lua_health_check_revokes_commands_after_helper_termination() {
    let directory =
        std::env::temp_dir().join(format!("tycho-packaged-health-{}", uuid::Uuid::new_v4()));
    let plugin_id = PluginId::parse("com.tycho.health").unwrap();
    let package_directory = plugin_directory(&directory, &plugin_id);
    fs::create_dir_all(&package_directory).unwrap();
    fs::write(package_directory.join("tycho-plugin.json"), r#"{"apiVersion":1,"id":"com.tycho.health","entry":"init.lua","capabilities":["commandsRegister"]}"#).unwrap();
    fs::write(
        package_directory.join("init.lua"),
        "tycho.commands.register({ id = 'health.hello', label = 'Health', run = function() end })",
    )
    .unwrap();
    let state = PackagedLuaPluginState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    state
        .set_enabled(&directory, plugin_id, true, &host, &broker)
        .unwrap();
    terminate_process(host.process_id().unwrap());

    let statuses = state.refresh_health(&directory, &host, &broker).unwrap();

    assert!(!statuses[0].loaded);
    assert!(broker
        .command(&ContributionId::parse("health.hello").unwrap())
        .is_none());
    fs::remove_dir_all(directory).unwrap();
}

#[test]
fn packaged_lua_process_access_requires_local_approval_and_revokes_immediately() {
    let directory =
        std::env::temp_dir().join(format!("tycho-packaged-process-{}", uuid::Uuid::new_v4()));
    let plugin_id = PluginId::parse("com.tycho.process").unwrap();
    let package_directory = plugin_directory(&directory, &plugin_id);
    fs::create_dir_all(&package_directory).unwrap();
    let manifest = r#"{"apiVersion":1,"id":"com.tycho.process","entry":"init.lua","capabilities":["commandsRegister","processRun"]}"#;
    fs::write(package_directory.join("tycho-plugin.json"), manifest).unwrap();
    fs::write(
        package_directory.join("init.lua"),
        "tycho.commands.register({ id = 'process.run', label = 'Run', run = function() end })",
    )
    .unwrap();
    let state = PackagedLuaPluginState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));

    assert!(state
        .set_enabled(&directory, plugin_id.clone(), true, &host, &broker)
        .is_err());
    assert!(
        state
            .status(&directory, &plugin_id)
            .unwrap()
            .approval_required
    );
    state.approve_capabilities(&directory, &plugin_id).unwrap();
    let enabled = state
        .set_enabled(&directory, plugin_id.clone(), true, &host, &broker)
        .unwrap();
    assert!(enabled.loaded);

    let revoked = state
        .revoke_capabilities(&directory, &plugin_id, &broker)
        .unwrap();
    assert!(revoked.enabled);
    assert!(!revoked.loaded);
    assert!(revoked.approval_required);
    assert!(broker
        .command(&ContributionId::parse("process.run").unwrap())
        .is_none());

    state.remove(&directory, &plugin_id, &broker).unwrap();
    let reinstalled = plugin_directory(&directory, &plugin_id);
    fs::create_dir_all(&reinstalled).unwrap();
    fs::write(reinstalled.join("tycho-plugin.json"), manifest).unwrap();
    fs::write(reinstalled.join("init.lua"), "").unwrap();
    assert!(
        state
            .status(&directory, &plugin_id)
            .unwrap()
            .approval_required
    );
    fs::remove_dir_all(directory).unwrap();
}
