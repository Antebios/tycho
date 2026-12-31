use crate::process_execution::{
    canonical_directory, canonical_existing_path, run_process, spawn_detached, ProcessEnvironment,
    ProcessExecutionOutcome, ProcessExecutionResult, ProcessOutputPolicy, DEFAULT_TIMEOUT_MS,
    MAX_TIMEOUT_MS, MIN_TIMEOUT_MS,
};
use crate::toolbar_contracts::{
    expand_argument_template, expand_scalar_template, LaunchMode, SplitPaneContext, ToolbarAction,
    ToolbarActionContext, ToolbarConfiguration, ToolbarContractError, ToolbarItem, ToolbarItemId,
    ToolbarSlot, MAX_ARGUMENTS, MAX_TOOLBAR_ITEMS,
};
use crate::toolbar_paths::toolbar_executable;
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
const MAX_SECONDARY_ITEMS: usize = 64;

/// The toolbar an action belongs to; approvals are kept per surface.
#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, Hash, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ToolbarSurface {
    #[default]
    MainToolbar,
    PaneActionBar,
    WorkspaceToolbar,
}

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
    #[serde(default)]
    surface: ToolbarSurface,
    #[serde(default)]
    launch: LaunchMode,
    #[serde(default)]
    slot: ToolbarSlot,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolbarApprovalTarget {
    surface: ToolbarSurface,
    item_id: ToolbarItemId,
    slot: ToolbarSlot,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvokeToolbarExecutableRequest {
    invocation_id: String,
    shortcut: Option<String>,
    profile_name: String,
    item_id: String,
    #[serde(default)]
    surface: ToolbarSurface,
    #[serde(default)]
    slot: ToolbarSlot,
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
    // Legacy records never imply approval for a gesture binding.
    #[serde(default)]
    surface: ToolbarSurface,
    #[serde(default)]
    launch: LaunchMode,
    #[serde(default)]
    slot: ToolbarSlot,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct ExecutableApprovalFile {
    approvals: Vec<ExecutableApproval>,
}

fn requested_approval(
    request: ApproveToolbarExecutableRequest,
) -> Result<ExecutableApproval, String> {
    validate_profile_name(&request.profile_name)?;
    validate_identity(&request.item_id, "toolbar item")?;
    let executable = toolbar_executable(&request.executable_path)?;
    Ok(ExecutableApproval {
        profile_name: request.profile_name,
        item_id: request.item_id,
        executable_path: path_identity(&executable),
        surface: request.surface,
        launch: request.launch,
        slot: request.slot,
    })
}

#[tauri::command]
pub fn toolbar_executable_approved(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    request: ApproveToolbarExecutableRequest,
) -> Result<bool, String> {
    has_approval(&app, &state, &requested_approval(request)?)
}

fn update_approvals(
    app: &tauri::AppHandle,
    state: &ToolbarExecutionState,
    update: impl FnOnce(&mut HashSet<ExecutableApproval>),
) -> Result<(), String> {
    let _guard = state
        .approvals
        .lock()
        .map_err(|_| "Executable approval state is unavailable.".to_string())?;
    let path = approval_file_path(app)?;
    let mut approvals = read_approvals(&path)?;
    update(&mut approvals);
    write_approvals(&path, approvals)
}

fn replace_approval(approvals: &mut HashSet<ExecutableApproval>, approval: ExecutableApproval) {
    approvals.retain(|candidate| {
        candidate.profile_name != approval.profile_name
            || candidate.surface != approval.surface
            || candidate.item_id != approval.item_id
            || candidate.slot != approval.slot
    });
    approvals.insert(approval);
}

#[tauri::command]
pub fn approve_toolbar_executable(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    request: ApproveToolbarExecutableRequest,
) -> Result<(), String> {
    let approval = requested_approval(request)?;
    update_approvals(&app, &state, |approvals| {
        replace_approval(approvals, approval)
    })
}

fn remove_approvals(
    approvals: &mut HashSet<ExecutableApproval>,
    profile_name: &str,
    targets: &[ToolbarApprovalTarget],
) {
    let targets: HashSet<_> = targets
        .iter()
        .map(|target| (target.surface, target.item_id.as_str(), &target.slot))
        .collect();
    approvals.retain(|candidate| {
        candidate.profile_name != profile_name
            || !targets.contains(&(
                candidate.surface,
                candidate.item_id.as_str(),
                &candidate.slot,
            ))
    });
}

#[tauri::command]
pub fn revoke_toolbar_action_approvals(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    profile_name: String,
    targets: Vec<ToolbarApprovalTarget>,
) -> Result<(), String> {
    validate_profile_name(&profile_name)?;
    update_approvals(&app, &state, |approvals| {
        remove_approvals(approvals, &profile_name, &targets)
    })
}

#[tauri::command]
pub fn revoke_toolbar_executable_approvals(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    profile_name: String,
) -> Result<(), String> {
    validate_profile_name(&profile_name)?;
    update_approvals(&app, &state, |approvals| {
        approvals.retain(|candidate| candidate.profile_name != profile_name)
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolbarExecutablePreview {
    executable: Option<PathBuf>,
    program_error: Option<String>,
    arguments: Vec<String>,
    working_directory: Option<PathBuf>,
}

/// Expand just the draft gesture. No saved configuration, trust or process is needed.
#[tauri::command(async)]
pub fn preview_toolbar_executable(
    action: ToolbarAction,
    context: ToolbarActionContext,
) -> Result<ToolbarExecutablePreview, String> {
    let context = canonical_context(context)?;
    let (arguments, working_directory) = expand_action(&action, &context)?;
    // A draft without a local program can still preview its arguments.
    let (executable, program_error) =
        match platform_executable(&action).and_then(toolbar_executable) {
            Ok(path) => (Some(path), None),
            Err(error) => (None, Some(error)),
        };
    Ok(ToolbarExecutablePreview {
        executable,
        program_error,
        arguments,
        working_directory,
    })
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
    let action = resolve_executable(
        &request.configuration,
        request.surface,
        &request.item_id,
        &request.slot,
        request.shortcut.as_deref(),
    )?;
    let executable = toolbar_executable(platform_executable(action)?)?;
    ensure_approved(&app, &state, &request, action, &executable)?;
    let context = canonical_context(request.context)?;
    let (arguments, working_directory) = expand_action(action, &context)?;
    if matches!(
        action,
        ToolbarAction::Executable {
            launch: LaunchMode::Detached,
            ..
        }
    ) {
        spawn_detached(&executable, &arguments, working_directory.as_deref())?;
        return Ok(ToolbarExecutionResult {
            outcome: ProcessExecutionOutcome::Launched,
            exit_code: None,
            stdout: String::new(),
            stderr: String::new(),
            stdout_truncated: false,
            stderr_truncated: false,
            message: "Started.".to_string(),
        });
    }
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

fn resolve_executable<'a>(
    configuration: &'a ToolbarConfiguration,
    surface: ToolbarSurface,
    item_id: &str,
    slot: &ToolbarSlot,
    shortcut: Option<&str>,
) -> Result<&'a ToolbarAction, String> {
    let limit = match surface {
        ToolbarSurface::MainToolbar => MAX_TOOLBAR_ITEMS,
        ToolbarSurface::PaneActionBar | ToolbarSurface::WorkspaceToolbar => MAX_SECONDARY_ITEMS,
    };
    configuration
        .validate_with_limit(limit)
        .map_err(|error| error.to_string())?;
    if !configuration.enabled && shortcut.is_none() {
        return Err("The toolbar is disabled.".to_string());
    }
    if let Some(chord) = shortcut {
        if configuration.schema_version < 2
            || !slot.is_primary()
            || chord.trim().is_empty()
            || chord.len() > 64
        {
            return Err("Invalid toolbar shortcut.".to_string());
        }
    }
    find_enabled_executable(&configuration.items, item_id, slot, shortcut)
        .ok_or_else(|| "The executable toolbar action is unavailable.".to_string())
}

fn find_enabled_executable<'a>(
    items: &'a [ToolbarItem],
    item_id: &str,
    slot: &ToolbarSlot,
    shortcut: Option<&str>,
) -> Option<&'a ToolbarAction> {
    for item in items {
        match item {
            ToolbarItem::Button {
                id,
                enabled: true,
                action,
                bindings,
                shortcut: assigned,
                ..
            } if id.as_str() == item_id
                && (shortcut.is_none() || assigned.as_deref() == shortcut) =>
            {
                let selected = if slot.is_primary() {
                    action
                } else {
                    &bindings
                        .iter()
                        .find(|binding| &binding.slot == slot)?
                        .action
                };
                return matches!(selected, ToolbarAction::Executable { .. }).then_some(selected);
            }
            ToolbarItem::Menu {
                enabled: true,
                children,
                ..
            } => {
                if let Some(action) = find_enabled_executable(children, item_id, slot, shortcut) {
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
    context.split = context.split.map(canonical_split).transpose()?;
    Ok(context)
}

/// Revalidates both panes: each folder exists and each selection belongs to
/// its own pane's folder.
fn canonical_split(mut split: SplitPaneContext) -> Result<SplitPaneContext, String> {
    let left = canonical_directory(Path::new(&split.left_path))?;
    let right = canonical_directory(Path::new(&split.right_path))?;
    split.left_selected_paths = canonical_selection(&split.left_selected_paths, &left)?;
    split.right_selected_paths = canonical_selection(&split.right_selected_paths, &right)?;
    split.left_path = left.to_string_lossy().into_owned();
    split.right_path = right.to_string_lossy().into_owned();
    Ok(split)
}

fn canonical_selection(paths: &[String], folder: &Path) -> Result<Vec<String>, String> {
    paths
        .iter()
        .map(|path| {
            let canonical = canonical_existing_path(Path::new(path))?;
            if canonical.parent() != Some(folder) {
                return Err("A pane's selection no longer belongs to its folder.".to_string());
            }
            Ok(canonical.to_string_lossy().into_owned())
        })
        .collect()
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
    if arguments.len() > MAX_ARGUMENTS {
        return Err(ToolbarContractError::TooManyArguments.to_string());
    }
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

fn has_approval(
    app: &tauri::AppHandle,
    state: &ToolbarExecutionState,
    approval: &ExecutableApproval,
) -> Result<bool, String> {
    let _guard = state
        .approvals
        .lock()
        .map_err(|_| "Executable approval state is unavailable.".to_string())?;
    Ok(read_approvals(&approval_file_path(app)?)?.contains(approval))
}

fn ensure_approved(
    app: &tauri::AppHandle,
    state: &ToolbarExecutionState,
    request: &InvokeToolbarExecutableRequest,
    action: &ToolbarAction,
    executable: &Path,
) -> Result<(), String> {
    if has_approval(app, state, &expected_approval(request, action, executable))? {
        Ok(())
    } else {
        Err(match request.surface {
            ToolbarSurface::MainToolbar => {
                "Approve this executable in Settings > Toolbars > Main before running it."
            }
            ToolbarSurface::PaneActionBar => {
                "Approve this executable in Settings > Toolbars > Pane before running it."
            }
            ToolbarSurface::WorkspaceToolbar => {
                "Approve this executable in Settings > Toolbars > Workspace before running it."
            }
        }
        .to_string())
    }
}

/// Trust is attached to this exact action slot, not the entire button.
fn expected_approval(
    request: &InvokeToolbarExecutableRequest,
    action: &ToolbarAction,
    executable: &Path,
) -> ExecutableApproval {
    let launch = match action {
        ToolbarAction::Executable { launch, .. } => *launch,
        _ => LaunchMode::Contained,
    };
    ExecutableApproval {
        profile_name: request.profile_name.clone(),
        item_id: request.item_id.clone(),
        executable_path: path_identity(executable),
        surface: request.surface,
        launch,
        slot: request.slot.clone(),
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
    // Suggested tools (Open in VS Code) keep the main-toolbar approval key
    // they were first approved under.
    has_approval(
        app,
        state,
        &ExecutableApproval {
            profile_name: profile_name.to_string(),
            item_id: item_id.to_string(),
            executable_path: path_identity(executable),
            surface: ToolbarSurface::MainToolbar,
            launch: LaunchMode::Contained,
            slot: ToolbarSlot::default(),
        },
    )
}

fn approval_file_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map(|directory| directory.join(TRUST_FILE_NAME))
        .map_err(|_| "The executable approval store is unavailable.".to_string())
}

fn read_approvals(path: &Path) -> Result<HashSet<ExecutableApproval>, String> {
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(HashSet::new()),
        Err(_) => return Err("The executable approval store could not be read.".to_string()),
    };
    let file: ExecutableApprovalFile = serde_json::from_slice(&bytes)
        .map_err(|_| "The executable approval store is invalid.".to_string())?;
    Ok(file.approvals.into_iter().collect())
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
    use crate::toolbar_contracts::PlatformExecutables;

    #[test]
    fn preview_expands_real_selection_gesture_and_cwd_without_approval() {
        let program = canonical_existing_path(&std::env::current_exe().unwrap()).unwrap();
        let folder = program.parent().unwrap();
        let action = serde_json::from_value(serde_json::json!({
            "kind": "executable",
            "executables": {"linux": program, "windows": program, "macos": program},
            "arguments": ["${selectedPaths}", "${modifierKeys}", "two words", "${workspaceName}"],
            "workingDirectory": "${activePath}"
        }))
        .unwrap();
        let context = serde_json::from_value(serde_json::json!({
            "activePath": folder, "sourcePath": folder, "selectedPaths": [program],
            "workspaceName": "Default", "modifierKeys": ["control", "shift"]
        }))
        .unwrap();
        let preview = preview_toolbar_executable(action, context).unwrap();
        assert_eq!(preview.executable.as_ref(), Some(&program));
        assert!(preview.program_error.is_none());
        assert_eq!(preview.working_directory.as_deref(), Some(folder));
        assert_eq!(
            preview.arguments,
            [
                program.to_str().unwrap(),
                "control",
                "shift",
                "two words",
                "Default"
            ]
        );
    }

    #[test]
    fn preview_allows_unmapped_drafts_but_rejects_invalid_expansions() {
        let folder = std::env::current_dir().unwrap();
        let context: ToolbarActionContext = serde_json::from_value(serde_json::json!({
            "activePath": folder, "sourcePath": folder, "selectedPaths": [],
            "workspaceName": "Default", "modifierKeys": []
        }))
        .unwrap();
        let preview = |arguments| {
            preview_toolbar_executable(
                ToolbarAction::Executable {
                    executables: PlatformExecutables::default(),
                    arguments,
                    working_directory: None,
                    launch: LaunchMode::Contained,
                },
                context.clone(),
            )
        };
        let result = preview(vec!["${selectedName:-untitled}".into()]).unwrap();
        assert_eq!(result.arguments, ["untitled"]);
        assert!(result.executable.is_none() && result.program_error.is_some());
        assert!(preview(vec!["${selectedName}".into()]).is_err());
        assert!(preview(vec!["prefix${selectedPaths}".into()]).is_err());
        assert!(preview(vec![String::new(); MAX_ARGUMENTS + 1]).is_err());
    }

    #[test]
    fn approvals_from_before_the_amendment_load_as_main_toolbar_contained() {
        let file: ExecutableApprovalFile = serde_json::from_str(
            r#"{"approvals":[{"profileName":"Default","itemId":"run","executablePath":"/tool"}]}"#,
        )
        .unwrap();
        assert_eq!(file.approvals[0].surface, ToolbarSurface::MainToolbar);
        assert_eq!(file.approvals[0].launch, LaunchMode::Contained);
        assert!(file.approvals[0].slot.is_primary());
    }

    #[test]
    fn replacing_and_revoking_approval_only_affect_the_exact_profile_surface_item_and_slot() {
        let primary: ExecutableApproval = serde_json::from_str(
            r#"{"profileName":"Default","itemId":"run","executablePath":"/tool"}"#,
        )
        .unwrap();
        let alternate = ExecutableApproval {
            slot: ToolbarSlot::try_from("middle+shift".to_string()).unwrap(),
            ..primary.clone()
        };
        let unaffected = HashSet::from([
            primary,
            ExecutableApproval {
                surface: ToolbarSurface::WorkspaceToolbar,
                ..alternate.clone()
            },
            ExecutableApproval {
                item_id: "other".to_string(),
                ..alternate.clone()
            },
            ExecutableApproval {
                profile_name: "Other".to_string(),
                ..alternate.clone()
            },
        ]);
        let mut approvals = unaffected.clone();
        approvals.insert(alternate.clone());
        let replacement = ExecutableApproval {
            launch: LaunchMode::Detached,
            executable_path: "/other".to_string(),
            ..alternate.clone()
        };
        replace_approval(&mut approvals, replacement.clone());
        assert!(!approvals.contains(&alternate));
        assert!(approvals.contains(&replacement));
        let targets = serde_json::from_str::<Vec<ToolbarApprovalTarget>>(
            r#"[{"surface":"mainToolbar","itemId":"run","slot":"middle+shift"}]"#,
        )
        .unwrap();
        remove_approvals(&mut approvals, "Default", &targets);
        assert_eq!(approvals, unaffected);
    }

    #[test]
    fn approval_status_matches_saved_identity_and_fails_closed_on_invalid_store() {
        let directory = tempfile::tempdir().unwrap();
        let file = directory.path().join(TRUST_FILE_NAME);
        let mut request: ApproveToolbarExecutableRequest =
            serde_json::from_value(serde_json::json!({
                "profileName": "Default", "itemId": "run", "surface": "workspaceToolbar",
                "executablePath": std::env::current_exe().unwrap(), "slot": "middle+meta"
            }))
            .unwrap();
        let approved = requested_approval(request.clone()).unwrap();
        assert!(read_approvals(&file).unwrap().is_empty());
        write_approvals(&file, HashSet::from([approved.clone()])).unwrap();
        let saved = read_approvals(&file).unwrap();
        assert!(saved.contains(&approved));
        request.slot = ToolbarSlot::default();
        assert!(!saved.contains(&requested_approval(request.clone()).unwrap()));
        request.executable_path = "relative".into();
        assert!(requested_approval(request).is_err());
        fs::write(&file, b"not an approval store").unwrap();
        assert!(read_approvals(&file).is_err());
    }

    #[test]
    fn surface_and_launch_mode_are_part_of_the_approval() {
        let request: InvokeToolbarExecutableRequest = serde_json::from_value(serde_json::json!({
            "invocationId": "invocation-1",
            "profileName": "Default",
            "itemId": "run",
            "surface": "paneActionBar",
            "configuration": {
                "schemaVersion": 1, "enabled": true, "displayMode": "iconOnly", "items": []
            },
            "context": {
                "activePath": "/", "sourcePath": "/", "targetPath": null,
                "selectedPaths": [], "workspaceName": "Default", "modifierKeys": []
            },
            "outputPolicy": "discard",
            "timeoutMs": null
        }))
        .unwrap();
        let detached = ToolbarAction::Executable {
            executables: PlatformExecutables {
                linux: Some("/tool".to_string()),
                ..Default::default()
            },
            arguments: vec![],
            working_directory: None,
            launch: LaunchMode::Detached,
        };
        let approval = expected_approval(&request, &detached, Path::new("/tool"));
        assert_eq!(approval.surface, ToolbarSurface::PaneActionBar);
        assert_eq!(approval.launch, LaunchMode::Detached);
        let main_toolbar = ExecutableApproval {
            surface: ToolbarSurface::MainToolbar,
            ..approval.clone()
        };
        assert_ne!(main_toolbar, approval);
    }

    #[test]
    fn split_selections_must_belong_to_their_own_pane() {
        let root = std::env::temp_dir().join(format!("tycho-split-{}", std::process::id()));
        let left = root.join("left");
        let right = root.join("right");
        fs::create_dir_all(&left).unwrap();
        fs::create_dir_all(&right).unwrap();
        fs::write(left.join("a.txt"), b"a").unwrap();
        let split = |right_selection: Vec<String>| SplitPaneContext {
            left_path: left.to_string_lossy().into_owned(),
            right_path: right.to_string_lossy().into_owned(),
            left_selected_paths: vec![left.join("a.txt").to_string_lossy().into_owned()],
            right_selected_paths: right_selection,
            focused: crate::toolbar_contracts::PaneSide::Left,
        };
        assert!(canonical_split(split(vec![])).is_ok());
        let wrong_pane = vec![left.join("a.txt").to_string_lossy().into_owned()];
        assert!(canonical_split(split(wrong_pane)).is_err());
        fs::remove_dir_all(&root).unwrap();
    }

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
            launch: crate::toolbar_contracts::LaunchMode::Contained,
        };
        let primary = ToolbarSlot::default();
        let items = vec![ToolbarItem::Button {
            id: ToolbarItemId::parse("run").unwrap(),
            label: "Run".to_string(),
            shortcut: Some("Ctrl+Shift+K".to_string()),
            icon: None,
            enabled: true,
            action: action.clone(),
            bindings: vec![],
        }];
        assert_eq!(
            find_enabled_executable(&items, "run", &primary, None),
            Some(&action)
        );
        assert_eq!(
            find_enabled_executable(&items, "missing", &primary, None),
            None
        );
        let mut hidden = ToolbarConfiguration {
            schema_version: 2,
            enabled: false,
            display_mode: crate::toolbar_contracts::ToolbarDisplayMode::IconOnly,
            items,
        };
        let resolve = |config: &ToolbarConfiguration, chord: Option<&str>| {
            resolve_executable(config, ToolbarSurface::MainToolbar, "run", &primary, chord).is_ok()
        };
        assert!(!resolve(&hidden, None));
        assert!(!resolve(&hidden, Some("Ctrl+K")));
        assert!(resolve(&hidden, Some("Ctrl+Shift+K")));
        if let ToolbarItem::Button { enabled, .. } = &mut hidden.items[0] {
            *enabled = false;
        }
        assert!(!resolve(&hidden, Some("Ctrl+Shift+K")));
    }

    #[test]
    fn resolves_the_exact_enabled_binding_and_limits_each_surface_recursively() {
        let mut config: ToolbarConfiguration = serde_json::from_value(serde_json::json!({
            "schemaVersion": 2, "enabled": true, "displayMode": "iconOnly",
            "items": [{"kind": "menu", "id": "tools", "label": "Tools", "enabled": true,
                       "children": [{"kind": "button", "id": "go", "label": "Go", "enabled": true,
                        "action": {"kind": "folder", "path": "/home"},
                        "bindings": [{"slot": "middle+shift", "action": {"kind": "executable",
                            "executables": {"linux": "/tool"}, "arguments": []}}]}]}]
        }))
        .unwrap();
        let slot = ToolbarSlot::try_from("middle+shift".to_string()).unwrap();
        let resolve =
            |config: &ToolbarConfiguration, surface: ToolbarSurface, slot: &ToolbarSlot| {
                resolve_executable(config, surface, "go", slot, None).is_ok()
            };
        let workspace = ToolbarSurface::WorkspaceToolbar;
        assert!(resolve(&config, workspace, &slot));
        assert!(!resolve(&config, workspace, &ToolbarSlot::default()));
        assert!(!resolve(
            &config,
            workspace,
            &ToolbarSlot::try_from("middle".to_string()).unwrap()
        ));
        config.enabled = false;
        assert!(!resolve(&config, workspace, &slot));
        config.enabled = true;
        if let ToolbarItem::Menu { enabled, .. } = &mut config.items[0] {
            *enabled = false;
        }
        assert!(!resolve(&config, workspace, &slot));
        if let ToolbarItem::Menu { enabled, .. } = &mut config.items[0] {
            *enabled = true;
        }
        for count in 3..=257 {
            config.items.push(ToolbarItem::Separator {
                id: ToolbarItemId::parse(format!("sep-{count}")).unwrap(),
            });
            if matches!(count, 64 | 65 | 256 | 257) {
                for surface in [
                    workspace,
                    ToolbarSurface::PaneActionBar,
                    ToolbarSurface::MainToolbar,
                ] {
                    let limit = if surface == ToolbarSurface::MainToolbar {
                        256
                    } else {
                        64
                    };
                    assert_eq!(resolve(&config, surface, &slot), count <= limit);
                }
            }
        }
    }
}
