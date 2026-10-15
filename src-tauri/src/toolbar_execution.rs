use crate::process_execution::{
    canonical_directory, canonical_executable, canonical_existing_path, run_process,
    ProcessEnvironment, ProcessExecutionResult, ProcessOutputPolicy, DEFAULT_TIMEOUT_MS,
    MAX_TIMEOUT_MS, MIN_TIMEOUT_MS,
};
use crate::toolbar_contracts::{
    expand_argument_template, expand_scalar_template, ToolbarAction, ToolbarActionContext,
    ToolbarConfiguration, ToolbarItem,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};
use tauri::Manager;

const TRUST_FILE_NAME: &str = "toolbar-executable-approvals.json";

#[derive(Clone, Default)]
pub struct ToolbarExecutionState {
    invocations: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
    approvals: Arc<Mutex<()>>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApproveToolbarExecutableRequest {
    profile_name: String,
    item_id: String,
    executable_path: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvokeToolbarExecutableRequest {
    invocation_id: String,
    profile_name: String,
    item_id: String,
    configuration: ToolbarConfiguration,
    context: ToolbarActionContext,
    output_policy: ToolbarOutputPolicy,
    timeout_ms: Option<u64>,
}

pub type ToolbarOutputPolicy = ProcessOutputPolicy;
pub type ToolbarExecutionResult = ProcessExecutionResult;

#[derive(Clone, Debug, Deserialize, Eq, Hash, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct ExecutableApproval {
    profile_name: String,
    item_id: String,
    executable_path: String,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct ExecutableApprovalFile {
    approvals: Vec<ExecutableApproval>,
}

#[tauri::command]
pub fn approve_toolbar_executable(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    request: ApproveToolbarExecutableRequest,
) -> Result<(), String> {
    validate_profile_name(&request.profile_name)?;
    validate_identity(&request.item_id, "toolbar item")?;
    let executable = canonical_executable(Path::new(&request.executable_path))?;
    let approval = ExecutableApproval {
        profile_name: request.profile_name,
        item_id: request.item_id,
        executable_path: path_identity(&executable),
    };
    let _guard = state
        .approvals
        .lock()
        .map_err(|_| "Executable approval state is unavailable.".to_string())?;
    let path = approval_file_path(&app)?;
    let mut approvals = read_approvals(&path);
    approvals.retain(|candidate| {
        candidate.profile_name != approval.profile_name || candidate.item_id != approval.item_id
    });
    approvals.insert(approval);
    write_approvals(&path, approvals)
}

#[tauri::command]
pub fn revoke_toolbar_executable_approvals(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    profile_name: String,
) -> Result<(), String> {
    validate_profile_name(&profile_name)?;
    let _guard = state
        .approvals
        .lock()
        .map_err(|_| "Executable approval state is unavailable.".to_string())?;
    let path = approval_file_path(&app)?;
    let mut approvals = read_approvals(&path);
    approvals.retain(|candidate| candidate.profile_name != profile_name);
    write_approvals(&path, approvals)
}

#[tauri::command]
pub async fn invoke_toolbar_executable(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    request: InvokeToolbarExecutableRequest,
) -> Result<ToolbarExecutionResult, String> {
    validate_identity(&request.invocation_id, "invocation")?;
    validate_profile_name(&request.profile_name)?;
    validate_identity(&request.item_id, "toolbar item")?;
    request
        .configuration
        .validate()
        .map_err(|error| error.to_string())?;

    let action = find_enabled_executable(&request.configuration.items, &request.item_id)
        .ok_or_else(|| "The executable toolbar action is unavailable.".to_string())?;
    let executable = canonical_executable(Path::new(platform_executable(&action)?))?;
    ensure_approved(&app, &state, &request, &executable)?;
    let context = canonical_context(request.context)?;
    let (arguments, working_directory) = expand_action(&action, &context)?;
    let timeout = Duration::from_millis(
        request
            .timeout_ms
            .unwrap_or(DEFAULT_TIMEOUT_MS)
            .clamp(MIN_TIMEOUT_MS, MAX_TIMEOUT_MS),
    );

    let cancellation = Arc::new(AtomicBool::new(false));
    {
        let mut invocations = state
            .invocations
            .lock()
            .map_err(|_| "Toolbar invocation state is unavailable.".to_string())?;
        if invocations
            .insert(request.invocation_id.clone(), cancellation.clone())
            .is_some()
        {
            return Err("The toolbar invocation ID is already active.".to_string());
        }
    }

    let invocation_id = request.invocation_id.clone();
    let execution_state = state.inner().clone();
    let output_policy = request.output_policy;
    let result = tauri::async_runtime::spawn_blocking(move || {
        run_process(
            executable,
            arguments,
            working_directory,
            output_policy,
            ProcessEnvironment::Inherit,
            timeout,
            cancellation,
        )
    })
    .await
    .map_err(|_| "The executable action worker stopped unexpectedly.".to_string())?;
    if let Ok(mut invocations) = execution_state.invocations.lock() {
        invocations.remove(&invocation_id);
    }
    Ok(result)
}

#[tauri::command]
pub fn cancel_toolbar_executable(
    state: tauri::State<'_, ToolbarExecutionState>,
    invocation_id: String,
) -> Result<bool, String> {
    validate_identity(&invocation_id, "invocation")?;
    let invocations = state
        .invocations
        .lock()
        .map_err(|_| "Toolbar invocation state is unavailable.".to_string())?;
    let Some(cancellation) = invocations.get(&invocation_id) else {
        return Ok(false);
    };
    cancellation.store(true, Ordering::Release);
    Ok(true)
}

fn find_enabled_executable(items: &[ToolbarItem], item_id: &str) -> Option<ToolbarAction> {
    for item in items {
        match item {
            ToolbarItem::Button {
                id,
                enabled: true,
                action,
                ..
            } if id.as_str() == item_id && matches!(action, ToolbarAction::Executable { .. }) => {
                return Some(action.clone());
            }
            ToolbarItem::Menu {
                enabled: true,
                children,
                ..
            } => {
                if let Some(action) = find_enabled_executable(children, item_id) {
                    return Some(action);
                }
            }
            _ => {}
        }
    }
    None
}

fn platform_executable(action: &ToolbarAction) -> Result<&str, String> {
    let ToolbarAction::Executable { executables, .. } = action else {
        return Err("The toolbar action is not executable.".to_string());
    };
    #[cfg(target_os = "windows")]
    let executable = executables.windows.as_deref();
    #[cfg(target_os = "linux")]
    let executable = executables.linux.as_deref();
    #[cfg(target_os = "macos")]
    let executable = executables.macos.as_deref();
    executable.ok_or_else(|| "No executable is configured for this platform.".to_string())
}

fn canonical_context(mut context: ToolbarActionContext) -> Result<ToolbarActionContext, String> {
    context.active_path = canonical_directory(Path::new(&context.active_path))?
        .to_string_lossy()
        .into_owned();
    let source = canonical_directory(Path::new(&context.source_path))?;
    context.source_path = source.to_string_lossy().into_owned();
    context.target_path = context
        .target_path
        .as_deref()
        .map(Path::new)
        .map(canonical_directory)
        .transpose()?
        .map(|path| path.to_string_lossy().into_owned());
    context.selected_paths = context
        .selected_paths
        .iter()
        .map(|path| canonical_existing_path(Path::new(path)))
        .collect::<Result<Vec<_>, _>>()?
        .into_iter()
        .map(|path| path.to_string_lossy().into_owned())
        .collect();
    if context
        .selected_paths
        .iter()
        .any(|path| Path::new(path).parent() != Some(source.as_path()))
    {
        return Err("The selected items no longer belong to the source directory.".to_string());
    }
    Ok(context)
}

fn expand_action(
    action: &ToolbarAction,
    context: &ToolbarActionContext,
) -> Result<(Vec<String>, Option<PathBuf>), String> {
    let ToolbarAction::Executable {
        arguments,
        working_directory,
        ..
    } = action
    else {
        return Err("The toolbar action is not executable.".to_string());
    };
    let mut expanded_arguments = Vec::new();
    for argument in arguments {
        expanded_arguments.extend(
            expand_argument_template(argument, context).map_err(|error| error.to_string())?,
        );
    }
    let expanded_working_directory = working_directory
        .as_deref()
        .map(|template| expand_scalar_template(template, context))
        .transpose()
        .map_err(|error| error.to_string())?
        .map(PathBuf::from)
        .map(|path| canonical_directory(&path))
        .transpose()?;
    Ok((expanded_arguments, expanded_working_directory))
}

fn ensure_approved(
    app: &tauri::AppHandle,
    state: &ToolbarExecutionState,
    request: &InvokeToolbarExecutableRequest,
    executable: &Path,
) -> Result<(), String> {
    let _guard = state
        .approvals
        .lock()
        .map_err(|_| "Executable approval state is unavailable.".to_string())?;
    let approvals = read_approvals(&approval_file_path(app)?);
    let expected = ExecutableApproval {
        profile_name: request.profile_name.clone(),
        item_id: request.item_id.clone(),
        executable_path: path_identity(executable),
    };
    if approvals.contains(&expected) {
        Ok(())
    } else {
        Err("Approve this executable in Main Toolbar settings before running it.".to_string())
    }
}

/// Whether `executable` is approved for this profile and toolbar item, using
/// the same local trust store as executable toolbar actions.
pub(crate) fn is_executable_approved(
    app: &tauri::AppHandle,
    state: &ToolbarExecutionState,
    profile_name: &str,
    item_id: &str,
    executable: &Path,
) -> Result<bool, String> {
    validate_profile_name(profile_name)?;
    validate_identity(item_id, "toolbar item")?;
    let _guard = state
        .approvals
        .lock()
        .map_err(|_| "Executable approval state is unavailable.".to_string())?;
    let approvals = read_approvals(&approval_file_path(app)?);
    Ok(approvals.contains(&ExecutableApproval {
        profile_name: profile_name.to_string(),
        item_id: item_id.to_string(),
        executable_path: path_identity(executable),
    }))
}

fn approval_file_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map(|directory| directory.join(TRUST_FILE_NAME))
        .map_err(|_| "The executable approval store is unavailable.".to_string())
}

fn read_approvals(path: &Path) -> HashSet<ExecutableApproval> {
    fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<ExecutableApprovalFile>(&bytes).ok())
        .unwrap_or_default()
        .approvals
        .into_iter()
        .collect()
}

fn write_approvals(path: &Path, approvals: HashSet<ExecutableApproval>) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| "The executable approval store is unavailable.".to_string())?;
    fs::create_dir_all(parent)
        .map_err(|_| "The executable approval store could not be created.".to_string())?;
    let temporary = path.with_extension("tmp");
    let bytes = serde_json::to_vec(&ExecutableApprovalFile {
        approvals: approvals.into_iter().collect(),
    })
    .map_err(|_| "The executable approval store could not be encoded.".to_string())?;
    fs::write(&temporary, bytes)
        .map_err(|_| "The executable approval store could not be saved.".to_string())?;
    if path.exists() {
        fs::remove_file(path)
            .map_err(|_| "The executable approval store could not be replaced.".to_string())?;
    }
    fs::rename(&temporary, path)
        .map_err(|_| "The executable approval store could not be saved.".to_string())
}

fn validate_identity(value: &str, label: &str) -> Result<(), String> {
    if value.is_empty()
        || value.len() > 128
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
    {
        Err(format!("The {label} ID is invalid."))
    } else {
        Ok(())
    }
}

fn path_identity(path: &Path) -> String {
    let value = path.to_string_lossy().into_owned();
    #[cfg(windows)]
    return value.to_lowercase();
    #[cfg(not(windows))]
    value
}

fn validate_profile_name(value: &str) -> Result<(), String> {
    if value.trim().is_empty() || value.len() > 128 || value.chars().any(char::is_control) {
        Err("The profile name is invalid.".to_string())
    } else {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::toolbar_contracts::{PlatformExecutables, ToolbarItemId};

    #[test]
    fn resolves_only_enabled_executable_actions() {
        let action = ToolbarAction::Executable {
            executables: PlatformExecutables {
                windows: Some("C:/tool.exe".to_string()),
                linux: Some("/tool".to_string()),
                macos: Some("/tool".to_string()),
            },
            arguments: vec![],
            working_directory: None,
        };
        let items = vec![ToolbarItem::Button {
            id: ToolbarItemId::parse("run").unwrap(),
            label: "Run".to_string(),
            icon: None,
            enabled: true,
            action: action.clone(),
        }];
        assert_eq!(find_enabled_executable(&items, "run"), Some(action));
        assert_eq!(find_enabled_executable(&items, "missing"), None);
    }
}
