use crate::{
    contribution_broker::ContributionBrokerState,
    lua_capability_approvals,
    lua_host::LuaHostState,
    plugin_contracts::{
        personal_init_capabilities, validate_personal_init_grant, Capability, CapabilityGrant,
        ContributionId, ContributionKind, PluginId, PredicateContext, LUA_SCRIPT_MAX_BYTES,
        PLUGIN_API_VERSION,
    },
};
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeSet,
    fs,
    path::Path,
    sync::{Arc, Mutex},
};

const PERSONAL_PLUGIN_ID: &str = "personal.init";
const SETTINGS_FILE: &str = "personal.json";
const TOOLBAR_ACTIONS_DIRECTORY: &str = "actions";
const TOOLBAR_COMMAND_PREFIX: &str = "personal.toolbar.";
const MAX_PREDICATE_COMMANDS: usize = 256;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct PersonalLuaSettings {
    enabled: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalLuaStatus {
    pub enabled: bool,
    pub loaded: bool,
    pub command_count: usize,
    pub requested_capabilities: BTreeSet<Capability>,
    pub approved_capabilities: BTreeSet<Capability>,
    pub approval_required: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalLuaPredicateState {
    pub id: String,
    pub visible: bool,
    pub enabled: bool,
}

#[derive(Default)]
struct RuntimeState {
    generation: u64,
    loaded: bool,
    command_count: usize,
    helper_session_id: Option<String>,
}

#[derive(Default)]
pub struct PersonalLuaState {
    runtime: Arc<Mutex<RuntimeState>>,
}

impl Clone for PersonalLuaState {
    fn clone(&self) -> Self {
        Self {
            runtime: self.runtime.clone(),
        }
    }
}

impl PersonalLuaState {
    pub fn status(&self, app_config_dir: &Path) -> Result<PersonalLuaStatus, String> {
        let runtime = self
            .runtime
            .lock()
            .map_err(|_| "Personal Lua state is unavailable.".to_string())?;
        let approval = lua_capability_approvals::status(
            app_config_dir,
            &personal_plugin_id()?,
            &personal_init_capabilities(),
        )?;
        Ok(PersonalLuaStatus {
            enabled: read_settings(app_config_dir)?.enabled,
            loaded: runtime.loaded,
            command_count: runtime.command_count,
            requested_capabilities: approval.requested_capabilities,
            approved_capabilities: approval.approved_capabilities,
            approval_required: approval.approval_required,
        })
    }

    pub fn set_enabled(
        &self,
        app_config_dir: &Path,
        enabled: bool,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<PersonalLuaStatus, String> {
        let plugin_id = personal_plugin_id()?;
        let mut runtime = self
            .runtime
            .lock()
            .map_err(|_| "Personal Lua state is unavailable.".to_string())?;

        if !enabled {
            broker.revoke_plugin(&plugin_id);
            runtime.loaded = false;
            runtime.command_count = 0;
            runtime.helper_session_id = None;
            write_settings(app_config_dir, false)?;
            drop(runtime);
            return self.status(app_config_dir);
        }

        lua_capability_approvals::require_approval(
            app_config_dir,
            &plugin_id,
            &personal_init_capabilities(),
        )?;
        let script = read_personal_generation(app_config_dir)?;
        let generation = runtime
            .generation
            .checked_add(1)
            .ok_or_else(|| "Personal Lua generation counter is unavailable.".to_string())?;
        let request_id = format!("personal-load-{}", uuid::Uuid::new_v4());
        let registrations = host
            .load_personal(&request_id, generation, &script)
            .map_err(|_| "Personal init.lua could not be loaded.".to_string())?;
        let helper_session_id = host
            .session_id()
            .map_err(|_| "Personal init.lua could not be loaded.".to_string())?;
        let command_count = registrations
            .iter()
            .filter(|registration| registration.kind == ContributionKind::Command)
            .count();
        let grant = personal_grant(plugin_id.clone());
        validate_personal_init_grant(&grant)
            .map_err(|_| "Personal Lua capabilities are unavailable.".to_string())?;
        if !registrations.is_empty() {
            broker
                .register_generation(&grant, registrations.clone())
                .map_err(|_| "Personal Lua contributions could not be registered.".to_string())?;
        } else {
            broker.revoke_plugin(&plugin_id);
        }
        runtime.generation = generation;
        runtime.loaded = true;
        runtime.command_count = command_count;
        runtime.helper_session_id = Some(helper_session_id);
        write_settings(app_config_dir, true)?;
        drop(runtime);
        self.status(app_config_dir)
    }

    pub fn approve_capabilities(&self, app_config_dir: &Path) -> Result<PersonalLuaStatus, String> {
        lua_capability_approvals::approve(
            app_config_dir,
            personal_plugin_id()?,
            personal_init_capabilities(),
        )?;
        self.status(app_config_dir)
    }

    pub fn revoke_capabilities(
        &self,
        app_config_dir: &Path,
        broker: &ContributionBrokerState,
    ) -> Result<PersonalLuaStatus, String> {
        let plugin_id = personal_plugin_id()?;
        lua_capability_approvals::revoke(app_config_dir, &plugin_id)?;
        self.revoke_unavailable_commands(broker);
        self.status(app_config_dir)
    }

    pub fn reload(
        &self,
        app_config_dir: &Path,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<PersonalLuaStatus, String> {
        if !read_settings(app_config_dir)?.enabled {
            return Err("Personal Lua is disabled.".to_string());
        }
        self.set_enabled(app_config_dir, true, host, broker)
    }

    pub fn invoke(
        &self,
        invocation_id: &str,
        contribution_id: &str,
        context: PredicateContext,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<Vec<crate::plugin_contracts::UiNotification>, String> {
        let contribution_id = ContributionId::parse(contribution_id)
            .map_err(|_| "Personal Lua command is unavailable.".to_string())?;
        let registration = broker
            .command(&contribution_id)
            .filter(|registration| registration.owner.plugin_id.as_str() == PERSONAL_PLUGIN_ID)
            .ok_or_else(|| "Personal Lua command is unavailable.".to_string())?;
        let expected_session_id = self
            .runtime
            .lock()
            .map_err(|_| "Personal Lua state is unavailable.".to_string())?
            .helper_session_id
            .clone()
            .ok_or_else(|| "Personal Lua command is unavailable.".to_string())?;
        let current_session_id = match host.session_id() {
            Ok(session_id) => session_id,
            Err(_) => {
                self.revoke_unavailable_commands(broker);
                return Err("Personal Lua command is unavailable.".to_string());
            }
        };
        if current_session_id != expected_session_id {
            self.revoke_unavailable_commands(broker);
            return Err("Personal Lua command is unavailable.".to_string());
        }
        let result = host.invoke_personal(
            invocation_id,
            registration.owner.generation,
            &registration.callback_id,
            &context,
        );
        if result.is_err() {
            self.revoke_unavailable_commands(broker);
        }
        result.map_err(|_| "Personal Lua command failed.".to_string())
    }

    pub fn refresh_health(
        &self,
        app_config_dir: &Path,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<PersonalLuaStatus, String> {
        let expected_session_id = self
            .runtime
            .lock()
            .map_err(|_| "Personal Lua state is unavailable.".to_string())?
            .helper_session_id
            .clone();
        if expected_session_id.is_some()
            && host.active_session_id().ok().as_ref() != Some(&expected_session_id)
        {
            self.revoke_unavailable_commands(broker);
        }
        self.status(app_config_dir)
    }

    pub fn evaluate_predicates(
        &self,
        context: PredicateContext,
        contribution_ids: &[String],
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<Vec<PersonalLuaPredicateState>, String> {
        if contribution_ids.len() > MAX_PREDICATE_COMMANDS {
            return Err("Personal Lua predicate batch is too large.".to_string());
        }
        let registrations = contribution_ids
            .iter()
            .filter_map(|id| ContributionId::parse(id).ok())
            .filter_map(|id| broker.command(&id))
            .filter(|registration| registration.owner.plugin_id.as_str() == PERSONAL_PLUGIN_ID)
            .collect::<Vec<_>>();
        let expected_session_id = self
            .runtime
            .lock()
            .map_err(|_| "Personal Lua state is unavailable.".to_string())?
            .helper_session_id
            .clone()
            .ok_or_else(|| "Personal Lua commands are unavailable.".to_string())?;
        let current_session_id = match host.session_id() {
            Ok(session_id) => session_id,
            Err(_) => {
                self.revoke_unavailable_commands(broker);
                return Err("Personal Lua commands are unavailable.".to_string());
            }
        };
        if current_session_id != expected_session_id {
            self.revoke_unavailable_commands(broker);
            return Err("Personal Lua commands are unavailable.".to_string());
        }
        let generation = registrations
            .first()
            .map(|registration| registration.owner.generation)
            .ok_or_else(|| "Personal Lua commands are unavailable.".to_string())?;
        let request_id = format!("personal-predicates-{}", uuid::Uuid::new_v4());
        host.evaluate_personal_predicates(&request_id, generation, &context, &registrations)
            .map_err(|_| "Personal Lua predicates are unavailable.".to_string())
            .map(|states| {
                states
                    .into_iter()
                    .map(|state| PersonalLuaPredicateState {
                        id: state.contribution_id.as_str().to_string(),
                        visible: state.visible,
                        enabled: state.enabled,
                    })
                    .collect()
            })
    }

    fn revoke_unavailable_commands(&self, broker: &ContributionBrokerState) {
        if let Ok(plugin_id) = personal_plugin_id() {
            broker.revoke_plugin(&plugin_id);
        }
        if let Ok(mut runtime) = self.runtime.lock() {
            runtime.loaded = false;
            runtime.command_count = 0;
            runtime.helper_session_id = None;
        }
    }

    pub fn commands(
        &self,
        broker: &ContributionBrokerState,
    ) -> Result<Vec<crate::contribution_broker::CommandContributionDescriptor>, String> {
        let plugin_id = personal_plugin_id()?;
        Ok(broker.command_descriptors_for(&plugin_id))
    }
}

pub fn init_lua_path(app_config_dir: &Path) -> std::path::PathBuf {
    app_config_dir.join("lua").join("init.lua")
}

fn toolbar_actions_path(app_config_dir: &Path) -> std::path::PathBuf {
    app_config_dir.join("lua").join(TOOLBAR_ACTIONS_DIRECTORY)
}

fn validate_toolbar_item_id(item_id: &str) -> Result<(), String> {
    let command_id = format!("{TOOLBAR_COMMAND_PREFIX}{item_id}");
    ContributionId::parse(command_id)
        .map(|_| ())
        .map_err(|_| "Toolbar Lua action ID is invalid.".to_string())
}

fn toolbar_action_path(app_config_dir: &Path, item_id: &str) -> Result<std::path::PathBuf, String> {
    validate_toolbar_item_id(item_id)?;
    Ok(toolbar_actions_path(app_config_dir).join(format!("{item_id}.lua")))
}

fn read_personal_generation(app_config_dir: &Path) -> Result<String, String> {
    let mut script = read_script(app_config_dir)?;
    let actions_directory = toolbar_actions_path(app_config_dir);
    let entries = match fs::read_dir(&actions_directory) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(script),
        Err(_) => return Err("Could not read toolbar Lua actions.".to_string()),
    };
    let mut action_paths = entries
        .filter_map(Result::ok)
        .filter_map(|entry| {
            let file_type = entry.file_type().ok()?;
            let path = entry.path();
            (file_type.is_file() && path.extension().and_then(|value| value.to_str()) == Some("lua"))
                .then_some(path)
        })
        .collect::<Vec<_>>();
    action_paths.sort();

    for path in action_paths {
        let item_id = path
            .file_stem()
            .and_then(|value| value.to_str())
            .ok_or_else(|| "Toolbar Lua action ID is invalid.".to_string())?;
        validate_toolbar_item_id(item_id)?;
        let body = fs::read_to_string(&path)
            .map_err(|_| "Could not read toolbar Lua action.".to_string())?;
        let wrapper = format!(
            "\ntycho.commands.register({{ id = \"{TOOLBAR_COMMAND_PREFIX}{item_id}\", label = \"Toolbar action\", run = function(context)\n{body}\nend }})\n"
        );
        if script.len() + wrapper.len() > LUA_SCRIPT_MAX_BYTES {
            return Err("Personal Lua scripts exceed the combined size limit.".to_string());
        }
        script.push_str(&wrapper);
    }
    Ok(script)
}

/// Reads the personal script text for an inline Settings editor. Missing file
/// reads as empty rather than an error, since "not created yet" is the normal
/// first-run state.
pub fn read_script(app_config_dir: &Path) -> Result<String, String> {
    match fs::read(init_lua_path(app_config_dir)) {
        Ok(bytes) if bytes.len() > LUA_SCRIPT_MAX_BYTES => {
            Err("Personal init.lua exceeds the script size limit.".to_string())
        }
        Ok(bytes) => String::from_utf8(bytes)
            .map_err(|_| "Personal init.lua is not valid UTF-8.".to_string()),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
        Err(_) => Err("Could not read personal init.lua.".to_string()),
    }
}

/// Saves inline-editor text without loading or reloading it, so a syntax
/// error while typing never touches the live generation.
pub fn write_script(app_config_dir: &Path, script: &str) -> Result<(), String> {
    if script.len() > LUA_SCRIPT_MAX_BYTES {
        return Err("Personal init.lua exceeds the script size limit.".to_string());
    }
    let path = init_lua_path(app_config_dir);
    let parent = path
        .parent()
        .ok_or_else(|| "Could not prepare the Lua script folder.".to_string())?;
    fs::create_dir_all(parent)
        .map_err(|_| "Could not prepare the Lua script folder.".to_string())?;
    let temporary = path.with_extension("tmp");
    fs::write(&temporary, script).map_err(|_| "Could not save personal init.lua.".to_string())?;
    if path.exists() {
        fs::remove_file(&path).map_err(|_| {
            let _ = fs::remove_file(&temporary);
            "Could not replace personal init.lua.".to_string()
        })?;
    }
    fs::rename(&temporary, path).map_err(|_| {
        let _ = fs::remove_file(&temporary);
        "Could not save personal init.lua.".to_string()
    })
}

pub fn read_toolbar_action_script(app_config_dir: &Path, item_id: &str) -> Result<String, String> {
    let path = toolbar_action_path(app_config_dir, item_id)?;
    match fs::read(path) {
        Ok(bytes) if bytes.len() > LUA_SCRIPT_MAX_BYTES => {
            Err("Toolbar Lua action exceeds the script size limit.".to_string())
        }
        Ok(bytes) => String::from_utf8(bytes)
            .map_err(|_| "Toolbar Lua action is not valid UTF-8.".to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
        Err(_) => Err("Could not read toolbar Lua action.".to_string()),
    }
}

pub fn write_toolbar_action_script(
    app_config_dir: &Path,
    item_id: &str,
    script: &str,
) -> Result<(), String> {
    if script.len() > LUA_SCRIPT_MAX_BYTES {
        return Err("Toolbar Lua action exceeds the script size limit.".to_string());
    }
    let path = toolbar_action_path(app_config_dir, item_id)?;
    let directory = path
        .parent()
        .ok_or_else(|| "Could not prepare the toolbar Lua action folder.".to_string())?;
    fs::create_dir_all(directory)
        .map_err(|_| "Could not prepare the toolbar Lua action folder.".to_string())?;
    let temporary = path.with_extension("tmp");
    fs::write(&temporary, script)
        .map_err(|_| "Could not save toolbar Lua action.".to_string())?;
    if path.exists() {
        fs::remove_file(&path).map_err(|_| {
            let _ = fs::remove_file(&temporary);
            "Could not replace toolbar Lua action.".to_string()
        })?;
    }
    fs::rename(&temporary, path).map_err(|_| {
        let _ = fs::remove_file(&temporary);
        "Could not save toolbar Lua action.".to_string()
    })
}

fn settings_path(app_config_dir: &Path) -> std::path::PathBuf {
    app_config_dir.join("lua").join(SETTINGS_FILE)
}

fn personal_plugin_id() -> Result<PluginId, String> {
    PluginId::parse(PERSONAL_PLUGIN_ID).map_err(|_| "Personal Lua ID is unavailable.".to_string())
}

fn personal_grant(plugin_id: PluginId) -> CapabilityGrant {
    CapabilityGrant {
        api_version: PLUGIN_API_VERSION,
        plugin_id,
        capabilities: personal_init_capabilities(),
    }
}

fn read_settings(app_config_dir: &Path) -> Result<PersonalLuaSettings, String> {
    let path = settings_path(app_config_dir);
    match fs::read_to_string(path) {
        Ok(contents) => serde_json::from_str(&contents)
            .map_err(|_| "Personal Lua settings are invalid.".to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            Ok(PersonalLuaSettings { enabled: false })
        }
        Err(_) => Err("Personal Lua settings are unavailable.".to_string()),
    }
}

fn write_settings(app_config_dir: &Path, enabled: bool) -> Result<(), String> {
    let path = settings_path(app_config_dir);
    let directory = path
        .parent()
        .ok_or_else(|| "Personal Lua settings are unavailable.".to_string())?;
    fs::create_dir_all(directory)
        .map_err(|_| "Could not create personal Lua settings.".to_string())?;
    let contents = serde_json::to_string(&PersonalLuaSettings { enabled })
        .map_err(|_| "Could not write personal Lua settings.".to_string())?;
    let temporary = path.with_extension("tmp");
    fs::write(&temporary, contents)
        .map_err(|_| "Could not write personal Lua settings.".to_string())?;
    if path.exists() {
        fs::remove_file(&path)
            .map_err(|_| "Could not replace personal Lua settings.".to_string())?;
    }
    fs::rename(&temporary, path).map_err(|_| "Could not write personal Lua settings.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_directory() -> std::path::PathBuf {
        std::env::temp_dir().join(format!("tycho-personal-lua-{}", uuid::Uuid::new_v4()))
    }

    #[test]
    fn personal_lua_settings_default_to_disabled_and_stay_outside_profiles() {
        let directory = test_directory();
        assert!(!read_settings(&directory).unwrap().enabled);
        write_settings(&directory, true).unwrap();
        assert!(read_settings(&directory).unwrap().enabled);
        assert_eq!(
            init_lua_path(&directory),
            directory.join("lua").join("init.lua")
        );
        assert!(!settings_path(&directory).with_extension("tmp").exists());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn inline_script_missing_file_reads_empty_and_saved_text_round_trips() {
        let directory = test_directory();

        assert_eq!(read_script(&directory).unwrap(), "");
        write_script(&directory, "return 'first'").unwrap();
        write_script(&directory, "return 'replacement'").unwrap();

        assert_eq!(read_script(&directory).unwrap(), "return 'replacement'");
        assert!(!init_lua_path(&directory).with_extension("tmp").exists());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn inline_script_rejects_oversized_content_without_replacing_existing_text() {
        let directory = test_directory();
        write_script(&directory, "return 'kept'").unwrap();

        let oversized = "x".repeat(LUA_SCRIPT_MAX_BYTES + 1);
        assert_eq!(
            write_script(&directory, &oversized).unwrap_err(),
            "Personal init.lua exceeds the script size limit."
        );
        assert_eq!(read_script(&directory).unwrap(), "return 'kept'");
        assert!(!init_lua_path(&directory).with_extension("tmp").exists());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn toolbar_action_scripts_are_isolated_and_join_the_personal_generation() {
        let directory = test_directory();
        write_script(&directory, "local shared = 'ready'").unwrap();
        write_toolbar_action_script(
            &directory,
            "custom.button.2",
            "tycho.ui.notify(shared, 'info')",
        )
        .unwrap();

        assert_eq!(
            read_toolbar_action_script(&directory, "custom.button.2").unwrap(),
            "tycho.ui.notify(shared, 'info')"
        );
        let generation = read_personal_generation(&directory).unwrap();
        assert!(generation.starts_with("local shared = 'ready'"));
        assert!(generation.contains("id = \"personal.toolbar.custom.button.2\""));
        assert!(generation.contains("run = function(context)"));
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn toolbar_action_scripts_reject_unsafe_ids() {
        let directory = test_directory();

        assert_eq!(
            write_toolbar_action_script(&directory, "../escape", "return nil").unwrap_err(),
            "Toolbar Lua action ID is invalid."
        );
        assert!(!directory.join("escape.lua").exists());
    }
}
