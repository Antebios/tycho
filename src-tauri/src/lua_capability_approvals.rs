use crate::plugin_contracts::{Capability, PluginId, PLUGIN_API_VERSION};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::{Path, PathBuf},
};

const APPROVALS_FILE: &str = "lua-capability-approvals.json";

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct CapabilityApprovalFile {
    #[serde(default = "current_api_version")]
    api_version: u32,
    #[serde(default)]
    approvals: BTreeMap<PluginId, BTreeSet<Capability>>,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityApprovalStatus {
    pub requested_capabilities: BTreeSet<Capability>,
    pub approved_capabilities: BTreeSet<Capability>,
    pub approval_required: bool,
}

pub fn status(
    app_config_dir: &Path,
    plugin_id: &PluginId,
    requested: &BTreeSet<Capability>,
) -> Result<CapabilityApprovalStatus, String> {
    let approvals = read_approvals(app_config_dir)?;
    let approved = approvals
        .approvals
        .get(plugin_id)
        .cloned()
        .unwrap_or_default();
    let approval_required = requested.contains(&Capability::ProcessRun) && approved != *requested;
    Ok(CapabilityApprovalStatus {
        requested_capabilities: requested.clone(),
        approved_capabilities: approved,
        approval_required,
    })
}

pub fn require_approval(
    app_config_dir: &Path,
    plugin_id: &PluginId,
    requested: &BTreeSet<Capability>,
) -> Result<(), String> {
    if status(app_config_dir, plugin_id, requested)?.approval_required {
        Err("Lua process access requires approval.".to_string())
    } else {
        Ok(())
    }
}

pub fn approve(
    app_config_dir: &Path,
    plugin_id: PluginId,
    requested: BTreeSet<Capability>,
) -> Result<CapabilityApprovalStatus, String> {
    if !requested.contains(&Capability::ProcessRun) {
        return Err("Lua plugin does not request process access.".to_string());
    }
    let mut approvals = read_approvals(app_config_dir)?;
    approvals
        .approvals
        .insert(plugin_id.clone(), requested.clone());
    write_approvals(app_config_dir, &approvals)?;
    status(app_config_dir, &plugin_id, &requested)
}

pub fn revoke(app_config_dir: &Path, plugin_id: &PluginId) -> Result<(), String> {
    let mut approvals = read_approvals(app_config_dir)?;
    approvals.approvals.remove(plugin_id);
    write_approvals(app_config_dir, &approvals)
}

fn current_api_version() -> u32 {
    PLUGIN_API_VERSION
}

fn approvals_path(app_config_dir: &Path) -> PathBuf {
    app_config_dir.join(APPROVALS_FILE)
}

fn read_approvals(app_config_dir: &Path) -> Result<CapabilityApprovalFile, String> {
    match fs::read(approvals_path(app_config_dir)) {
        Ok(bytes) => {
            let approvals: CapabilityApprovalFile = serde_json::from_slice(&bytes)
                .map_err(|_| "Lua capability approvals are invalid.".to_string())?;
            if approvals.api_version != PLUGIN_API_VERSION {
                return Err("Lua capability approvals use an unsupported API version.".to_string());
            }
            Ok(approvals)
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(CapabilityApprovalFile {
            api_version: PLUGIN_API_VERSION,
            approvals: BTreeMap::new(),
        }),
        Err(_) => Err("Lua capability approvals are unavailable.".to_string()),
    }
}

fn write_approvals(
    app_config_dir: &Path,
    approvals: &CapabilityApprovalFile,
) -> Result<(), String> {
    fs::create_dir_all(app_config_dir)
        .map_err(|_| "Could not create the app configuration directory.".to_string())?;
    let path = approvals_path(app_config_dir);
    let temporary = path.with_extension("json.tmp");
    let bytes = serde_json::to_vec_pretty(approvals)
        .map_err(|_| "Lua capability approvals could not be encoded.".to_string())?;
    fs::write(&temporary, bytes)
        .map_err(|_| "Lua capability approvals could not be saved.".to_string())?;
    if path.exists() {
        fs::remove_file(&path)
            .map_err(|_| "Lua capability approvals could not be replaced.".to_string())?;
    }
    fs::rename(&temporary, path)
        .map_err(|_| "Lua capability approvals could not be saved.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_directory() -> PathBuf {
        std::env::temp_dir().join(format!("tycho-lua-approvals-{}", uuid::Uuid::new_v4()))
    }

    #[test]
    fn approval_requires_an_exact_capability_set() {
        let directory = test_directory();
        let plugin_id = PluginId::parse("com.tycho.test").unwrap();
        let requested = BTreeSet::from([Capability::CommandsRegister, Capability::ProcessRun]);
        assert!(
            status(&directory, &plugin_id, &requested)
                .unwrap()
                .approval_required
        );
        approve(&directory, plugin_id.clone(), requested.clone()).unwrap();
        assert!(
            !status(&directory, &plugin_id, &requested)
                .unwrap()
                .approval_required
        );

        let changed = BTreeSet::from([
            Capability::CommandsRegister,
            Capability::ProcessRun,
            Capability::ToolbarRegister,
        ]);
        assert!(
            status(&directory, &plugin_id, &changed)
                .unwrap()
                .approval_required
        );
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn revocation_preserves_no_stale_grant() {
        let directory = test_directory();
        let plugin_id = PluginId::parse("personal.init").unwrap();
        let requested = BTreeSet::from([Capability::ProcessRun]);
        approve(&directory, plugin_id.clone(), requested.clone()).unwrap();
        revoke(&directory, &plugin_id).unwrap();
        assert!(
            status(&directory, &plugin_id, &requested)
                .unwrap()
                .approval_required
        );
        let _ = fs::remove_dir_all(directory);
    }
}
