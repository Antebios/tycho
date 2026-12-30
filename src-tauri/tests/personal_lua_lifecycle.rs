use std::fs;
use std::{path::Path, process::Command};
use tycho_tauri_lib::{
    contribution_broker::ContributionBrokerState,
    lua_host::LuaHostState,
    personal_lua::{init_lua_path, PersonalLuaState},
    plugin_contracts::{
        ContributionId, FocusedPane, NotificationLevel, PredicateContext, UiNotification,
    },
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

fn approve_process_access(state: &PersonalLuaState, directory: &Path) {
    let status = state
        .approve_capabilities(directory)
        .expect("personal Lua capabilities should be approved");
    assert!(!status.approval_required);
}

#[test]
fn personal_lua_requires_process_approval_before_loading() {
    let directory =
        std::env::temp_dir().join(format!("tycho-personal-approval-{}", uuid::Uuid::new_v4()));
    let script_path = init_lua_path(&directory);
    fs::create_dir_all(script_path.parent().unwrap()).unwrap();
    fs::write(&script_path, "").unwrap();
    let state = PersonalLuaState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));

    assert!(state.set_enabled(&directory, true, &host, &broker).is_err());
    let status = state.status(&directory).unwrap();
    assert!(status.approval_required);
    assert!(!status.loaded);
    fs::remove_dir_all(directory).unwrap();
}

#[test]
fn personal_lua_enable_invoke_and_disable_revokes_commands() {
    let directory =
        std::env::temp_dir().join(format!("tycho-personal-lifecycle-{}", uuid::Uuid::new_v4()));
    let script_path = init_lua_path(&directory);
    fs::create_dir_all(script_path.parent().expect("init.lua parent"))
        .expect("Lua directory should exist");
    fs::write(
        &script_path,
        "tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end }); tycho.toolbar.register({ id = 'personal.hello-toolbar', commandId = 'personal.hello', label = 'Hello toolbar item' })",
    )
    .expect("init.lua should be written");

    let state = PersonalLuaState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    approve_process_access(&state, &directory);

    let enabled = state
        .set_enabled(&directory, true, &host, &broker)
        .expect("personal Lua should enable");
    assert!(enabled.enabled);
    assert!(enabled.loaded);
    assert_eq!(enabled.command_count, 1);
    assert!(broker
        .command(&ContributionId::parse("personal.hello").unwrap())
        .is_some());

    state
        .invoke(
            "invoke-personal-hello",
            "personal.hello",
            PredicateContext {
                revision: 1,
                selection_count: 0,
                focused_pane: FocusedPane::Primary,
                split_visible: false,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
            &host,
            &broker,
        )
        .expect("registered command should invoke");

    let disabled = state
        .set_enabled(&directory, false, &host, &broker)
        .expect("personal Lua should disable");
    assert!(!disabled.enabled);
    assert!(broker
        .command(&ContributionId::parse("personal.hello").unwrap())
        .is_none());

    fs::remove_dir_all(directory).expect("fixture directory should be removed");
}

#[test]
fn personal_lua_command_returns_a_validated_notification_effect() {
    let directory = std::env::temp_dir().join(format!(
        "tycho-personal-notification-{}",
        uuid::Uuid::new_v4()
    ));
    let script_path = init_lua_path(&directory);
    fs::create_dir_all(script_path.parent().expect("init.lua parent"))
        .expect("Lua directory should exist");
    fs::write(
        &script_path,
        "tycho.commands.register({ id = 'personal.notify', label = 'Notify', run = function() tycho.ui.notify('Completed.', 'success') end })",
    )
    .expect("init.lua should be written");

    let state = PersonalLuaState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    approve_process_access(&state, &directory);
    state.set_enabled(&directory, true, &host, &broker).unwrap();

    assert_eq!(
        state
            .invoke(
                "invoke-personal-notify",
                "personal.notify",
                PredicateContext {
                    revision: 1,
                    selection_count: 0,
                    focused_pane: FocusedPane::Primary,
                    split_visible: false,
                    workspace_name: "Default".to_string(),
                    modifier_keys: vec![],
                },
                &host,
                &broker
            )
            .unwrap(),
        vec![UiNotification {
            message: "Completed.".to_string(),
            level: NotificationLevel::Success,
        }]
    );

    fs::remove_dir_all(directory).expect("fixture directory should be removed");
}

#[test]
fn personal_lua_reload_replaces_the_live_command_generation() {
    let directory =
        std::env::temp_dir().join(format!("tycho-personal-reload-{}", uuid::Uuid::new_v4()));
    let script_path = init_lua_path(&directory);
    fs::create_dir_all(script_path.parent().expect("init.lua parent")).unwrap();
    fs::write(
        &script_path,
        "tycho.commands.register({ id = 'personal.before', label = 'Before', run = function() end })",
    )
    .unwrap();
    let state = PersonalLuaState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    approve_process_access(&state, &directory);
    state.set_enabled(&directory, true, &host, &broker).unwrap();

    fs::write(
        &script_path,
        "tycho.commands.register({ id = 'personal.after', label = 'After', run = function() end })",
    )
    .unwrap();
    let status = state.reload(&directory, &host, &broker).unwrap();

    assert!(status.loaded);
    assert!(broker
        .command(&ContributionId::parse("personal.before").unwrap())
        .is_none());
    assert!(broker
        .command(&ContributionId::parse("personal.after").unwrap())
        .is_some());
    fs::remove_dir_all(directory).unwrap();
}

#[test]
fn personal_lua_revokes_commands_after_helper_restart() {
    let directory =
        std::env::temp_dir().join(format!("tycho-personal-restart-{}", uuid::Uuid::new_v4()));
    let script_path = init_lua_path(&directory);
    fs::create_dir_all(script_path.parent().expect("init.lua parent"))
        .expect("Lua directory should exist");
    fs::write(
        &script_path,
        "tycho.commands.register({ id = 'personal.hello', label = 'Hello', run = function() end })",
    )
    .expect("init.lua should be written");

    let state = PersonalLuaState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    approve_process_access(&state, &directory);

    state
        .set_enabled(&directory, true, &host, &broker)
        .expect("personal Lua should enable");
    terminate_process(host.process_id().expect("helper process ID"));

    assert!(state
        .invoke(
            "invoke-stale-personal",
            "personal.hello",
            PredicateContext {
                revision: 1,
                selection_count: 0,
                focused_pane: FocusedPane::Primary,
                split_visible: false,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
            &host,
            &broker
        )
        .is_err());
    assert!(broker
        .command(&ContributionId::parse("personal.hello").unwrap())
        .is_none());
    assert!(!state.status(&directory).expect("status should load").loaded);

    fs::remove_dir_all(directory).expect("fixture directory should be removed");
}

#[test]
fn personal_lua_health_check_revokes_commands_after_helper_termination() {
    let directory =
        std::env::temp_dir().join(format!("tycho-personal-health-{}", uuid::Uuid::new_v4()));
    let script_path = init_lua_path(&directory);
    fs::create_dir_all(script_path.parent().unwrap()).unwrap();
    fs::write(
        &script_path,
        "tycho.commands.register({ id = 'personal.health', label = 'Health', run = function() end })",
    ).unwrap();
    let state = PersonalLuaState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    approve_process_access(&state, &directory);
    state.set_enabled(&directory, true, &host, &broker).unwrap();
    terminate_process(host.process_id().unwrap());

    let status = state.refresh_health(&directory, &host, &broker).unwrap();

    assert!(!status.loaded);
    assert!(broker
        .command(&ContributionId::parse("personal.health").unwrap())
        .is_none());
    fs::remove_dir_all(directory).unwrap();
}

#[test]
fn personal_lua_evaluates_predicates_through_the_live_helper_session() {
    let directory = std::env::temp_dir().join(format!(
        "tycho-personal-predicates-{}",
        uuid::Uuid::new_v4()
    ));
    let script_path = init_lua_path(&directory);
    fs::create_dir_all(script_path.parent().expect("init.lua parent"))
        .expect("Lua directory should exist");
    fs::write(
        &script_path,
        "tycho.commands.register({ id = 'personal.selected', label = 'Selected', run = function() end, visible = function(context) return context.selectionCount > 0 end, enabled = function(context) return context.focusedPane == 'primary' end })",
    )
    .expect("init.lua should be written");

    let state = PersonalLuaState::default();
    let broker = ContributionBrokerState::default();
    let host = LuaHostState::with_executable(Path::new(env!("CARGO_BIN_EXE_tycho-lua-host")));
    approve_process_access(&state, &directory);
    state
        .set_enabled(&directory, true, &host, &broker)
        .expect("personal Lua should enable");

    let states = state
        .evaluate_predicates(
            PredicateContext {
                revision: 1,
                selection_count: 1,
                focused_pane: FocusedPane::Primary,
                split_visible: false,
                workspace_name: "Default".to_string(),
                modifier_keys: vec![],
            },
            &["personal.selected".to_string()],
            &host,
            &broker,
        )
        .expect("predicates should evaluate");

    assert_eq!(states.len(), 1);
    assert!(states[0].visible);
    assert!(states[0].enabled);
    fs::remove_dir_all(directory).expect("fixture directory should be removed");
}
