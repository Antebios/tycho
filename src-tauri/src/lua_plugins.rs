use crate::{
    contribution_broker::{CommandContributionDescriptor, ContributionBrokerState},
    lua_capability_approvals,
    lua_host::LuaHostState,
    plugin_contracts::{
        Capability, CapabilityGrant, CapabilityRequest, ContributionId, ContributionKind, PluginId,
        PLUGIN_API_VERSION,
    },
};
use serde::Deserialize;
use serde::Serialize;
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::{Component, Path, PathBuf},
    sync::{Arc, Mutex},
};

const PLUGINS_DIRECTORY: &str = "lua-plugins";
const MANIFEST_FILE: &str = "tycho-plugin.json";
const SETTINGS_FILE: &str = "settings.json";
const MAX_MANIFEST_BYTES: u64 = 64 * 1024;
const MAX_ENTRY_BYTES: u64 = 256 * 1024;
const MAX_PREDICATE_COMMANDS: usize = 256;

#[derive(Clone, Debug, Deserialize, Eq, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct LuaPluginManifest {
    pub api_version: u32,
    pub id: PluginId,
    pub entry: String,
    pub capabilities: BTreeSet<Capability>,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PackagedLuaPlugin {
    pub manifest: LuaPluginManifest,
    pub script: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PackagedLuaPluginStatus {
    pub id: String,
    pub enabled: bool,
    pub loaded: bool,
    pub command_count: usize,
    pub requested_capabilities: BTreeSet<Capability>,
    pub approved_capabilities: BTreeSet<Capability>,
    pub approval_required: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PackagedLuaPluginPredicateState {
    pub id: String,
    pub visible: bool,
    pub enabled: bool,
}

#[derive(Default)]
struct RuntimeState {
    plugins: BTreeMap<PluginId, LoadedPlugin>,
    latest_generations: BTreeMap<PluginId, u64>,
}

struct LoadedPlugin {
    helper_session_id: String,
    command_count: usize,
    capabilities: BTreeSet<Capability>,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct PluginSettings {
    #[serde(default)]
    enabled: BTreeSet<PluginId>,
}

#[derive(Default)]
pub struct PackagedLuaPluginState {
    runtime: Arc<Mutex<RuntimeState>>,
}

impl Clone for PackagedLuaPluginState {
    fn clone(&self) -> Self {
        Self {
            runtime: self.runtime.clone(),
        }
    }
}

impl PackagedLuaPluginState {
    pub fn restore_enabled(
        &self,
        app_config_dir: &Path,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<Vec<PackagedLuaPluginStatus>, String> {
        let enabled = read_settings(app_config_dir)?.enabled;
        for plugin_id in enabled {
            if self
                .set_enabled(app_config_dir, plugin_id.clone(), true, host, broker)
                .is_err()
            {
                broker.revoke_plugin(&plugin_id);
                self.runtime
                    .lock()
                    .ok()
                    .map(|mut runtime| runtime.plugins.remove(&plugin_id));
            }
        }
        self.list(app_config_dir)
    }

    pub fn list(&self, app_config_dir: &Path) -> Result<Vec<PackagedLuaPluginStatus>, String> {
        let settings = read_settings(app_config_dir)?;
        let runtime = self
            .runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?;
        let root = app_config_dir.join(PLUGINS_DIRECTORY);
        let entries = match fs::read_dir(root) {
            Ok(entries) => entries,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(_) => return Err("Lua plugin directory is unavailable.".to_string()),
        };
        let mut plugins = Vec::new();
        for entry in entries.flatten() {
            let file_type = entry.file_type().ok();
            if !file_type.is_some_and(|kind| kind.is_dir() && !kind.is_symlink()) {
                continue;
            }
            let Ok(plugin_id) = PluginId::parse(entry.file_name().to_string_lossy()) else {
                continue;
            };
            let Ok(plugin) = load_plugin(app_config_dir, &plugin_id) else {
                continue;
            };
            let approval = lua_capability_approvals::status(
                app_config_dir,
                &plugin_id,
                &plugin.manifest.capabilities,
            )?;
            let loaded = runtime.plugins.get(&plugin_id);
            plugins.push(PackagedLuaPluginStatus {
                id: plugin_id.as_str().to_string(),
                enabled: settings.enabled.contains(&plugin_id),
                loaded: loaded.is_some(),
                command_count: loaded.map_or(0, |plugin| plugin.command_count),
                requested_capabilities: approval.requested_capabilities,
                approved_capabilities: approval.approved_capabilities,
                approval_required: approval.approval_required,
            });
        }
        Ok(plugins)
    }

    pub fn status(
        &self,
        app_config_dir: &Path,
        plugin_id: &PluginId,
    ) -> Result<PackagedLuaPluginStatus, String> {
        let settings = read_settings(app_config_dir)?;
        let runtime = self
            .runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?;
        let loaded = runtime.plugins.get(plugin_id);
        let plugin = load_plugin(app_config_dir, plugin_id)?;
        let approval = lua_capability_approvals::status(
            app_config_dir,
            plugin_id,
            &plugin.manifest.capabilities,
        )?;
        Ok(PackagedLuaPluginStatus {
            id: plugin_id.as_str().to_string(),
            enabled: settings.enabled.contains(plugin_id),
            loaded: loaded.is_some(),
            command_count: loaded.map_or(0, |plugin| plugin.command_count),
            requested_capabilities: approval.requested_capabilities,
            approved_capabilities: approval.approved_capabilities,
            approval_required: approval.approval_required,
        })
    }

    pub fn set_enabled(
        &self,
        app_config_dir: &Path,
        plugin_id: PluginId,
        enabled: bool,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<PackagedLuaPluginStatus, String> {
        let mut settings = read_settings(app_config_dir)?;
        if !enabled {
            broker.revoke_plugin(&plugin_id);
            self.runtime
                .lock()
                .map_err(|_| "Lua plugin state is unavailable.".to_string())?
                .plugins
                .remove(&plugin_id);
            settings.enabled.remove(&plugin_id);
            write_settings(app_config_dir, &settings)?;
            return self.status(app_config_dir, &plugin_id);
        }

        let plugin = load_plugin(app_config_dir, &plugin_id)?;
        lua_capability_approvals::require_approval(
            app_config_dir,
            &plugin_id,
            &plugin.manifest.capabilities,
        )?;
        let generation = self.next_generation(&plugin_id)?;
        let request_id = format!("plugin-load-{}", uuid::Uuid::new_v4());
        let registrations = host
            .load_plugin(
                &request_id,
                &plugin_id,
                generation,
                &plugin.script,
                &plugin.manifest.capabilities,
            )
            .map_err(|_| "Lua plugin could not be loaded.".to_string())?;
        let grant = CapabilityGrant {
            api_version: PLUGIN_API_VERSION,
            plugin_id: plugin_id.clone(),
            capabilities: plugin.manifest.capabilities,
        };
        if !registrations.is_empty() {
            broker
                .register_generation(&grant, registrations.clone())
                .map_err(|_| "Lua plugin contributions could not be registered.".to_string())?;
        } else {
            broker.revoke_plugin(&plugin_id);
        }
        let helper_session_id = host
            .session_id()
            .map_err(|_| "Lua plugin could not be loaded.".to_string())?;
        let command_count = registrations
            .iter()
            .filter(|item| item.kind == ContributionKind::Command)
            .count();
        self.runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?
            .plugins
            .insert(
                plugin_id.clone(),
                LoadedPlugin {
                    helper_session_id,
                    command_count,
                    capabilities: grant.capabilities,
                },
            );
        settings.enabled.insert(plugin_id.clone());
        write_settings(app_config_dir, &settings)?;
        self.status(app_config_dir, &plugin_id)
    }

    pub fn remove(
        &self,
        app_config_dir: &Path,
        plugin_id: &PluginId,
        broker: &ContributionBrokerState,
    ) -> Result<(), String> {
        let directory = plugin_directory(app_config_dir, plugin_id);
        let metadata = fs::symlink_metadata(&directory)
            .map_err(|_| "Lua plugin is unavailable.".to_string())?;
        if !metadata.is_dir() || metadata.file_type().is_symlink() {
            return Err("Lua plugin is unavailable.".to_string());
        }
        broker.revoke_plugin(plugin_id);
        self.runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?
            .plugins
            .remove(plugin_id);
        let mut settings = read_settings(app_config_dir)?;
        settings.enabled.remove(plugin_id);
        write_settings(app_config_dir, &settings)?;
        lua_capability_approvals::revoke(app_config_dir, plugin_id)?;
        fs::remove_dir_all(directory).map_err(|_| "Could not remove Lua plugin.".to_string())
    }

    pub fn approve_capabilities(
        &self,
        app_config_dir: &Path,
        plugin_id: &PluginId,
    ) -> Result<PackagedLuaPluginStatus, String> {
        let plugin = load_plugin(app_config_dir, plugin_id)?;
        lua_capability_approvals::approve(
            app_config_dir,
            plugin_id.clone(),
            plugin.manifest.capabilities,
        )?;
        self.status(app_config_dir, plugin_id)
    }

    pub fn revoke_capabilities(
        &self,
        app_config_dir: &Path,
        plugin_id: &PluginId,
        broker: &ContributionBrokerState,
    ) -> Result<PackagedLuaPluginStatus, String> {
        lua_capability_approvals::revoke(app_config_dir, plugin_id)?;
        broker.revoke_plugin(plugin_id);
        self.runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?
            .plugins
            .remove(plugin_id);
        self.status(app_config_dir, plugin_id)
    }

    pub fn commands(
        &self,
        plugin_id: &PluginId,
        broker: &ContributionBrokerState,
    ) -> Vec<CommandContributionDescriptor> {
        broker.command_descriptors_for(plugin_id)
    }

    pub fn refresh_health(
        &self,
        app_config_dir: &Path,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<Vec<PackagedLuaPluginStatus>, String> {
        let active_session_id = host.active_session_id().ok().flatten();
        let stale_plugins = self
            .runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?
            .plugins
            .iter()
            .filter(|(_, plugin)| {
                active_session_id.as_deref() != Some(plugin.helper_session_id.as_str())
            })
            .map(|(plugin_id, _)| plugin_id.clone())
            .collect::<Vec<_>>();
        if !stale_plugins.is_empty() {
            let mut runtime = self
                .runtime
                .lock()
                .map_err(|_| "Lua plugin state is unavailable.".to_string())?;
            for plugin_id in &stale_plugins {
                broker.revoke_plugin(plugin_id);
                runtime.plugins.remove(plugin_id);
            }
        }
        self.list(app_config_dir)
    }

    pub fn invoke(
        &self,
        invocation_id: &str,
        plugin_id: &PluginId,
        contribution_id: &str,
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<Vec<crate::plugin_contracts::UiNotification>, String> {
        let contribution_id = ContributionId::parse(contribution_id)
            .map_err(|_| "Lua plugin command is unavailable.".to_string())?;
        let registration = broker
            .command(&contribution_id)
            .filter(|item| item.owner.plugin_id == *plugin_id)
            .ok_or_else(|| "Lua plugin command is unavailable.".to_string())?;
        let (expected_session_id, capabilities) = self
            .runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?
            .plugins
            .get(plugin_id)
            .map(|plugin| {
                (
                    plugin.helper_session_id.clone(),
                    plugin.capabilities.clone(),
                )
            })
            .ok_or_else(|| "Lua plugin command is unavailable.".to_string())?;
        if host.session_id().ok().as_deref() != Some(expected_session_id.as_str()) {
            broker.revoke_plugin(plugin_id);
            self.runtime
                .lock()
                .ok()
                .map(|mut runtime| runtime.plugins.remove(plugin_id));
            return Err("Lua plugin command is unavailable.".to_string());
        }
        let result = host.invoke_plugin(
            invocation_id,
            plugin_id,
            registration.owner.generation,
            &registration.callback_id,
            None,
            &capabilities,
        );
        if result.is_err() {
            broker.revoke_plugin(plugin_id);
            self.runtime
                .lock()
                .ok()
                .map(|mut runtime| runtime.plugins.remove(plugin_id));
        }
        result.map_err(|_| "Lua plugin command failed.".to_string())
    }

    pub fn evaluate_predicates(
        &self,
        plugin_id: &PluginId,
        context: crate::plugin_contracts::PredicateContext,
        contribution_ids: &[String],
        host: &LuaHostState,
        broker: &ContributionBrokerState,
    ) -> Result<Vec<PackagedLuaPluginPredicateState>, String> {
        if contribution_ids.len() > MAX_PREDICATE_COMMANDS {
            return Err("Lua plugin predicate batch is too large.".to_string());
        }
        let registrations = contribution_ids
            .iter()
            .filter_map(|id| ContributionId::parse(id).ok())
            .filter_map(|id| broker.command(&id))
            .filter(|item| item.owner.plugin_id == *plugin_id)
            .collect::<Vec<_>>();
        let expected_session_id = self
            .runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?
            .plugins
            .get(plugin_id)
            .map(|plugin| plugin.helper_session_id.clone())
            .ok_or_else(|| "Lua plugin commands are unavailable.".to_string())?;
        if host.session_id().ok().as_deref() != Some(expected_session_id.as_str()) {
            broker.revoke_plugin(plugin_id);
            self.runtime
                .lock()
                .ok()
                .map(|mut runtime| runtime.plugins.remove(plugin_id));
            return Err("Lua plugin commands are unavailable.".to_string());
        }
        let generation = registrations
            .first()
            .map(|item| item.owner.generation)
            .ok_or_else(|| "Lua plugin commands are unavailable.".to_string())?;
        host.evaluate_plugin_predicates(
            &format!("plugin-predicates-{}", uuid::Uuid::new_v4()),
            plugin_id,
            generation,
            &context,
            &registrations,
        )
        .map_err(|_| "Lua plugin predicates are unavailable.".to_string())
        .map(|states| {
            states
                .into_iter()
                .map(|state| PackagedLuaPluginPredicateState {
                    id: state.contribution_id.as_str().to_string(),
                    visible: state.visible,
                    enabled: state.enabled,
                })
                .collect()
        })
    }

    fn next_generation(&self, plugin_id: &PluginId) -> Result<u64, String> {
        let mut runtime = self
            .runtime
            .lock()
            .map_err(|_| "Lua plugin state is unavailable.".to_string())?;
        let generation = runtime
            .latest_generations
            .get(plugin_id)
            .copied()
            .unwrap_or(0)
            .checked_add(1)
            .ok_or_else(|| "Lua plugin generation counter is unavailable.".to_string())?;
        runtime
            .latest_generations
            .insert(plugin_id.clone(), generation);
        Ok(generation)
    }
}

pub fn plugin_directory(app_config_dir: &Path, plugin_id: &PluginId) -> PathBuf {
    app_config_dir
        .join(PLUGINS_DIRECTORY)
        .join(plugin_id.as_str())
}

pub fn install_plugin_from_folder(
    app_config_dir: &Path,
    source: &Path,
) -> Result<PluginId, String> {
    let metadata = fs::symlink_metadata(source)
        .map_err(|_| "Lua plugin folder is unavailable.".to_string())?;
    if !metadata.is_dir() || metadata.file_type().is_symlink() {
        return Err("Lua plugin source is not a directory.".to_string());
    }
    let manifest_bytes = read_bounded(&source.join(MANIFEST_FILE), MAX_MANIFEST_BYTES, "manifest")?;
    let manifest: LuaPluginManifest = serde_json::from_slice(&manifest_bytes)
        .map_err(|_| "Lua plugin manifest is invalid.".to_string())?;
    validate_manifest(&manifest, &manifest.id)?;
    let entry = source.join(&manifest.entry);
    let entry_metadata = fs::symlink_metadata(&entry)
        .map_err(|_| "Lua plugin entrypoint is unavailable.".to_string())?;
    if !entry_metadata.is_file()
        || entry_metadata.file_type().is_symlink()
        || entry_metadata.len() > MAX_ENTRY_BYTES
    {
        return Err("Lua plugin entrypoint is invalid.".to_string());
    }

    let root = app_config_dir.join(PLUGINS_DIRECTORY);
    fs::create_dir_all(&root).map_err(|_| "Could not create Lua plugin directory.".to_string())?;
    let root = root
        .canonicalize()
        .map_err(|_| "Lua plugin directory is unavailable.".to_string())?;
    let staging = root.join(format!(".staging-{}.tmp", uuid::Uuid::new_v4()));
    fs::create_dir(&staging).map_err(|_| "Could not stage Lua plugin.".to_string())?;
    let result = (|| {
        fs::write(staging.join(MANIFEST_FILE), manifest_bytes)
            .map_err(|_| "Could not stage Lua plugin manifest.".to_string())?;
        let staged_entry = staging.join(&manifest.entry);
        if let Some(parent) = staged_entry.parent() {
            fs::create_dir_all(parent)
                .map_err(|_| "Could not stage Lua plugin entrypoint.".to_string())?;
        }
        fs::copy(entry, staged_entry)
            .map_err(|_| "Could not stage Lua plugin entrypoint.".to_string())?;
        let destination = root.join(manifest.id.as_str());
        if destination.exists() {
            return Err("Lua plugin is already installed.".to_string());
        }
        fs::rename(&staging, destination)
            .map_err(|_| "Could not install Lua plugin.".to_string())?;
        Ok(manifest.id)
    })();
    if result.is_err() {
        let _ = fs::remove_dir_all(staging);
    }
    result
}

fn settings_path(app_config_dir: &Path) -> PathBuf {
    app_config_dir.join(PLUGINS_DIRECTORY).join(SETTINGS_FILE)
}

fn read_settings(app_config_dir: &Path) -> Result<PluginSettings, String> {
    match fs::read_to_string(settings_path(app_config_dir)) {
        Ok(contents) => serde_json::from_str(&contents)
            .map_err(|_| "Lua plugin settings are invalid.".to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(PluginSettings::default()),
        Err(_) => Err("Lua plugin settings are unavailable.".to_string()),
    }
}

fn write_settings(app_config_dir: &Path, settings: &PluginSettings) -> Result<(), String> {
    let path = settings_path(app_config_dir);
    let directory = path
        .parent()
        .ok_or_else(|| "Lua plugin settings are unavailable.".to_string())?;
    fs::create_dir_all(directory)
        .map_err(|_| "Could not create Lua plugin settings.".to_string())?;
    let temporary = path.with_extension("tmp");
    fs::write(
        &temporary,
        serde_json::to_string(settings)
            .map_err(|_| "Could not write Lua plugin settings.".to_string())?,
    )
    .map_err(|_| "Could not write Lua plugin settings.".to_string())?;
    if path.exists() {
        fs::remove_file(&path).map_err(|_| "Could not replace Lua plugin settings.".to_string())?;
    }
    fs::rename(&temporary, path).map_err(|_| "Could not write Lua plugin settings.".to_string())
}

pub fn load_plugin(
    app_config_dir: &Path,
    plugin_id: &PluginId,
) -> Result<PackagedLuaPlugin, String> {
    let directory = plugin_directory(app_config_dir, plugin_id);
    let manifest_path = directory.join(MANIFEST_FILE);
    let manifest_bytes = read_bounded(&manifest_path, MAX_MANIFEST_BYTES, "manifest")?;
    let manifest: LuaPluginManifest = serde_json::from_slice(&manifest_bytes)
        .map_err(|_| "Lua plugin manifest is invalid.".to_string())?;
    validate_manifest(&manifest, plugin_id)?;
    let entry_path = directory.join(&manifest.entry);
    let script = String::from_utf8(read_bounded(&entry_path, MAX_ENTRY_BYTES, "entrypoint")?)
        .map_err(|_| "Lua plugin entrypoint is not UTF-8.".to_string())?;
    Ok(PackagedLuaPlugin { manifest, script })
}

fn validate_manifest(manifest: &LuaPluginManifest, expected_id: &PluginId) -> Result<(), String> {
    CapabilityRequest {
        api_version: manifest.api_version,
        plugin_id: manifest.id.clone(),
        capabilities: manifest.capabilities.clone(),
    }
    .validate()
    .map_err(|_| "Lua plugin API version is unsupported.".to_string())?;
    if manifest.id != *expected_id {
        return Err("Lua plugin manifest ID does not match its directory.".to_string());
    }
    if !is_safe_relative(&manifest.entry) || !manifest.entry.ends_with(".lua") {
        return Err("Lua plugin entrypoint is invalid.".to_string());
    }
    let allowed = BTreeSet::from([
        Capability::CommandsRegister,
        Capability::ProcessRun,
        Capability::ToolbarRegister,
    ]);
    if !manifest.capabilities.is_subset(&allowed) {
        return Err("Lua plugin requests unsupported capabilities.".to_string());
    }
    Ok(())
}

fn read_bounded(path: &Path, maximum: u64, label: &str) -> Result<Vec<u8>, String> {
    let metadata =
        fs::symlink_metadata(path).map_err(|_| format!("Lua plugin {label} is unavailable."))?;
    if !metadata.is_file() || metadata.file_type().is_symlink() || metadata.len() > maximum {
        return Err(format!("Lua plugin {label} is invalid."));
    }
    fs::read(path).map_err(|_| format!("Lua plugin {label} is unavailable."))
}

fn is_safe_relative(value: &str) -> bool {
    !value.is_empty()
        && !value.contains('\\')
        && Path::new(value)
            .components()
            .all(|component| matches!(component, Component::Normal(_)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::plugin_contracts::PLUGIN_API_VERSION;

    fn fixture_directory() -> PathBuf {
        std::env::temp_dir().join(format!("tycho-lua-plugin-{}", uuid::Uuid::new_v4()))
    }

    #[test]
    fn loads_a_strict_local_plugin_manifest_and_entrypoint() {
        let directory = fixture_directory();
        let plugin_id = PluginId::parse("com.tycho.sample").unwrap();
        let plugin_directory = plugin_directory(&directory, &plugin_id);
        fs::create_dir_all(&plugin_directory).unwrap();
        fs::write(
            plugin_directory.join(MANIFEST_FILE),
            r#"{"apiVersion":1,"id":"com.tycho.sample","entry":"init.lua","capabilities":["commandsRegister"]}"#,
        ).unwrap();
        fs::write(plugin_directory.join("init.lua"), "return nil").unwrap();

        let plugin = load_plugin(&directory, &plugin_id).unwrap();
        assert_eq!(plugin.manifest.id, plugin_id);
        assert_eq!(plugin.script, "return nil");
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn rejects_manifest_identity_traversal_and_unsupported_capabilities() {
        let plugin_id = PluginId::parse("com.tycho.sample").unwrap();
        let base = LuaPluginManifest {
            api_version: PLUGIN_API_VERSION,
            id: plugin_id.clone(),
            entry: "../init.lua".to_string(),
            capabilities: BTreeSet::from([Capability::CommandsRegister]),
        };
        assert!(validate_manifest(&base, &plugin_id).is_err());

        let privileged = LuaPluginManifest {
            entry: "init.lua".to_string(),
            capabilities: BTreeSet::from([Capability::FilesystemRead]),
            ..base
        };
        assert!(validate_manifest(&privileged, &plugin_id).is_err());
    }

    #[test]
    fn plugin_generations_remain_monotonic_after_a_reload() {
        let state = PackagedLuaPluginState::default();
        let plugin_id = PluginId::parse("com.tycho.sample").unwrap();
        assert_eq!(state.next_generation(&plugin_id).unwrap(), 1);
        assert_eq!(state.next_generation(&plugin_id).unwrap(), 2);
    }

    #[test]
    fn installs_only_the_validated_manifest_and_entrypoint() {
        let source = fixture_directory();
        let config = fixture_directory();
        fs::create_dir_all(&source).unwrap();
        fs::write(
            source.join(MANIFEST_FILE),
            r#"{"apiVersion":1,"id":"com.tycho.install","entry":"scripts/init.lua","capabilities":["commandsRegister"]}"#,
        ).unwrap();
        fs::create_dir_all(source.join("scripts")).unwrap();
        fs::write(source.join("scripts/init.lua"), "return nil").unwrap();
        fs::write(source.join("ignored.txt"), "do not copy").unwrap();

        let id = install_plugin_from_folder(&config, &source).unwrap();
        let destination = plugin_directory(&config, &id);
        assert!(destination.join(MANIFEST_FILE).is_file());
        assert!(destination.join("scripts/init.lua").is_file());
        assert!(!destination.join("ignored.txt").exists());
        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(config).unwrap();
    }

    #[test]
    fn removal_clears_persisted_enablement() {
        let directory = fixture_directory();
        let plugin_id = PluginId::parse("com.tycho.remove").unwrap();
        fs::create_dir_all(plugin_directory(&directory, &plugin_id)).unwrap();
        write_settings(
            &directory,
            &PluginSettings {
                enabled: BTreeSet::from([plugin_id.clone()]),
            },
        )
        .unwrap();
        let state = PackagedLuaPluginState::default();
        state
            .remove(&directory, &plugin_id, &ContributionBrokerState::default())
            .unwrap();
        assert!(
            !settings_path(&directory).exists()
                || !read_settings(&directory)
                    .unwrap()
                    .enabled
                    .contains(&plugin_id)
        );
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn settings_write_replaces_existing_file_without_a_temporary_artifact() {
        let directory = fixture_directory();
        let plugin_id = PluginId::parse("com.tycho.settings").unwrap();
        write_settings(
            &directory,
            &PluginSettings {
                enabled: BTreeSet::from([plugin_id.clone()]),
            },
        )
        .unwrap();
        write_settings(&directory, &PluginSettings::default()).unwrap();
        assert!(read_settings(&directory).unwrap().enabled.is_empty());
        assert!(!settings_path(&directory).with_extension("tmp").exists());
        fs::remove_dir_all(directory).unwrap();
    }
}
