use crate::toolbar_contracts::{
    expand_argument_template, expand_scalar_template, ToolbarAction, ToolbarActionContext,
    ToolbarConfiguration, ToolbarItem,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::Read,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tauri::Manager;

const OUTPUT_LIMIT_BYTES: usize = 64 * 1024;
const DEFAULT_TIMEOUT_MS: u64 = 30_000;
const MIN_TIMEOUT_MS: u64 = 100;
const MAX_TIMEOUT_MS: u64 = 5 * 60 * 1_000;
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

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum ToolbarOutputPolicy {
    Discard,
    Capture,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ToolbarExecutionOutcome {
    Completed,
    Cancelled,
    Failed,
    TimedOut,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolbarExecutionResult {
    pub outcome: ToolbarExecutionOutcome,
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
    pub stdout_truncated: bool,
    pub stderr_truncated: bool,
    pub message: String,
}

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

fn run_process(
    executable: PathBuf,
    arguments: Vec<String>,
    working_directory: Option<PathBuf>,
    output_policy: ToolbarOutputPolicy,
    timeout: Duration,
    cancellation: Arc<AtomicBool>,
) -> ToolbarExecutionResult {
    let mut command = Command::new(executable);
    command.args(arguments).stdin(Stdio::null());
    if let Some(directory) = working_directory {
        command.current_dir(directory);
    }
    match output_policy {
        ToolbarOutputPolicy::Discard => {
            command.stdout(Stdio::null()).stderr(Stdio::null());
        }
        ToolbarOutputPolicy::Capture => {
            command.stdout(Stdio::piped()).stderr(Stdio::piped());
        }
    }
    configure_process_group(&mut command);
    let mut child = match command.spawn() {
        Ok(child) => child,
        Err(_) => return failure_result("The executable could not be started."),
    };
    let containment = match ProcessContainment::attach(&child) {
        Ok(containment) => containment,
        Err(_) => {
            let _ = child.kill();
            let _ = child.wait();
            return failure_result("The executable could not be safely contained.");
        }
    };
    let stdout_reader = child.stdout.take().map(spawn_bounded_reader);
    let stderr_reader = child.stderr.take().map(spawn_bounded_reader);
    let started = Instant::now();
    let (outcome, status, message) = loop {
        if cancellation.load(Ordering::Acquire) {
            containment.terminate(&mut child);
            break (
                ToolbarExecutionOutcome::Cancelled,
                child.wait().ok(),
                "Executable action cancelled.".to_string(),
            );
        }
        if started.elapsed() >= timeout {
            containment.terminate(&mut child);
            break (
                ToolbarExecutionOutcome::TimedOut,
                child.wait().ok(),
                "Executable action timed out.".to_string(),
            );
        }
        match child.try_wait() {
            Ok(Some(status)) => {
                let outcome = if status.success() {
                    ToolbarExecutionOutcome::Completed
                } else {
                    ToolbarExecutionOutcome::Failed
                };
                let message = if status.success() {
                    "Executable action completed.".to_string()
                } else {
                    "Executable action exited with an error.".to_string()
                };
                break (outcome, Some(status), message);
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(10)),
            Err(_) => {
                break (
                    ToolbarExecutionOutcome::Failed,
                    None,
                    "The executable action status could not be read.".to_string(),
                )
            }
        }
    };
    let (stdout, stdout_truncated) = join_reader(stdout_reader);
    let (stderr, stderr_truncated) = join_reader(stderr_reader);
    ToolbarExecutionResult {
        outcome,
        exit_code: status.and_then(|value| value.code()),
        stdout,
        stderr,
        stdout_truncated,
        stderr_truncated,
        message,
    }
}

fn spawn_bounded_reader<R: Read + Send + 'static>(
    mut reader: R,
) -> std::thread::JoinHandle<(String, bool)> {
    std::thread::spawn(move || {
        let mut captured = Vec::new();
        let mut truncated = false;
        let mut buffer = [0_u8; 8 * 1024];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) | Err(_) => break,
                Ok(count) => {
                    let remaining = OUTPUT_LIMIT_BYTES.saturating_sub(captured.len());
                    captured.extend_from_slice(&buffer[..count.min(remaining)]);
                    truncated |= count > remaining;
                }
            }
        }
        (String::from_utf8_lossy(&captured).into_owned(), truncated)
    })
}

fn join_reader(reader: Option<std::thread::JoinHandle<(String, bool)>>) -> (String, bool) {
    reader
        .and_then(|handle| handle.join().ok())
        .unwrap_or_else(|| (String::new(), false))
}

fn failure_result(message: &str) -> ToolbarExecutionResult {
    ToolbarExecutionResult {
        outcome: ToolbarExecutionOutcome::Failed,
        exit_code: None,
        stdout: String::new(),
        stderr: String::new(),
        stdout_truncated: false,
        stderr_truncated: false,
        message: message.to_string(),
    }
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

fn canonical_executable(path: &Path) -> Result<PathBuf, String> {
    let canonical = canonical_existing_path(path)
        .map_err(|_| "The configured executable is unavailable.".to_string())?;
    if !canonical.is_file() {
        return Err("The configured executable is not a file.".to_string());
    }
    Ok(canonical)
}

fn canonical_directory(path: &Path) -> Result<PathBuf, String> {
    let canonical = canonical_existing_path(path)?;
    if !canonical.is_dir() {
        return Err("A configured directory is unavailable.".to_string());
    }
    Ok(canonical)
}

fn canonical_existing_path(path: &Path) -> Result<PathBuf, String> {
    fs::canonicalize(path)
        .map(|canonical| strip_verbatim_prefix(&canonical))
        .map_err(|_| "A toolbar action path is unavailable.".to_string())
}

#[cfg(windows)]
fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    use std::path::{Component, Prefix};
    let mut components = path.components();
    match components.next() {
        Some(Component::Prefix(prefix)) => match prefix.kind() {
            Prefix::VerbatimDisk(letter) => {
                let mut normal = PathBuf::from(format!("{}:\\", letter as char));
                normal.extend(components);
                normal
            }
            Prefix::VerbatimUNC(server, share) => {
                let mut normal = PathBuf::from(r"\\");
                normal.push(server);
                normal.push(share);
                normal.extend(components);
                normal
            }
            _ => path.to_path_buf(),
        },
        _ => path.to_path_buf(),
    }
}

#[cfg(not(windows))]
fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    path.to_path_buf()
}

fn path_identity(path: &Path) -> String {
    let value = path.to_string_lossy().into_owned();
    #[cfg(windows)]
    return value.to_lowercase();
    #[cfg(not(windows))]
    value
}

#[cfg(unix)]
fn configure_process_group(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    command.process_group(0);
}

#[cfg(windows)]
fn configure_process_group(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    use windows::Win32::System::Threading::CREATE_NO_WINDOW;
    command.creation_flags(CREATE_NO_WINDOW.0);
}

#[cfg(unix)]
struct ProcessContainment {
    process_group_id: i32,
}

#[cfg(unix)]
impl ProcessContainment {
    fn attach(child: &std::process::Child) -> Result<Self, String> {
        Ok(Self {
            process_group_id: child.id() as i32,
        })
    }

    fn terminate(&self, child: &mut std::process::Child) {
        unsafe {
            libc::kill(-self.process_group_id, libc::SIGKILL);
        }
        let _ = child.kill();
    }
}

#[cfg(windows)]
struct ProcessContainment(std::os::windows::io::OwnedHandle);

#[cfg(windows)]
impl ProcessContainment {
    fn attach(child: &std::process::Child) -> Result<Self, String> {
        use std::os::windows::io::{AsRawHandle, FromRawHandle};
        use windows::{
            core::PCWSTR,
            Win32::{
                Foundation::{CloseHandle, HANDLE},
                System::JobObjects::{
                    AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
                    SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
                    JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
                },
            },
        };
        let job = unsafe { CreateJobObjectW(None, PCWSTR::null()) }
            .map_err(|_| "Could not create executable containment.".to_string())?;
        let limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
            BasicLimitInformation:
                windows::Win32::System::JobObjects::JOBOBJECT_BASIC_LIMIT_INFORMATION {
                    LimitFlags: JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
                    ..Default::default()
                },
            ..Default::default()
        };
        let configured = unsafe {
            SetInformationJobObject(
                job,
                JobObjectExtendedLimitInformation,
                (&limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
                std::mem::size_of_val(&limits) as u32,
            )
        };
        if configured.is_err() {
            let _ = unsafe { CloseHandle(job) };
            return Err("Could not configure executable containment.".to_string());
        }
        if unsafe { AssignProcessToJobObject(job, HANDLE(child.as_raw_handle())) }.is_err() {
            let _ = unsafe { CloseHandle(job) };
            return Err("Could not attach executable containment.".to_string());
        }
        Ok(Self(unsafe {
            std::os::windows::io::OwnedHandle::from_raw_handle(job.0)
        }))
    }

    fn terminate(&self, child: &mut std::process::Child) {
        use std::os::windows::io::AsRawHandle;
        use windows::Win32::{Foundation::HANDLE, System::JobObjects::TerminateJobObject};
        let _ = unsafe { TerminateJobObject(HANDLE(self.0.as_raw_handle()), 1) };
        let _ = child.kill();
    }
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

    #[test]
    fn output_capture_is_bounded() {
        let input = vec![b'x'; OUTPUT_LIMIT_BYTES + 100];
        let (captured, truncated) = spawn_bounded_reader(std::io::Cursor::new(input))
            .join()
            .unwrap();
        assert_eq!(captured.len(), OUTPUT_LIMIT_BYTES);
        assert!(truncated);
    }

    #[cfg(windows)]
    fn test_command(script: &str) -> (PathBuf, Vec<String>) {
        (
            PathBuf::from(std::env::var("COMSPEC").unwrap()),
            vec![
                "/D".to_string(),
                "/S".to_string(),
                "/C".to_string(),
                script.to_string(),
            ],
        )
    }

    #[cfg(unix)]
    fn test_command(script: &str) -> (PathBuf, Vec<String>) {
        (
            PathBuf::from("/bin/sh"),
            vec!["-c".to_string(), script.to_string()],
        )
    }

    #[test]
    fn production_runner_captures_completion() {
        #[cfg(windows)]
        let script = "echo toolbar-output";
        #[cfg(unix)]
        let script = "printf toolbar-output";
        let (executable, arguments) = test_command(script);
        let result = run_process(
            executable,
            arguments,
            None,
            ToolbarOutputPolicy::Capture,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );
        assert_eq!(result.outcome, ToolbarExecutionOutcome::Completed);
        assert_eq!(result.stdout.trim(), "toolbar-output");
        assert!(!result.stdout_truncated);
    }

    #[test]
    fn production_runner_honors_cancellation() {
        #[cfg(windows)]
        let script = "ping -n 6 127.0.0.1 > nul";
        #[cfg(unix)]
        let script = "sleep 5";
        let (executable, arguments) = test_command(script);
        let cancellation = Arc::new(AtomicBool::new(true));
        let result = run_process(
            executable,
            arguments,
            None,
            ToolbarOutputPolicy::Discard,
            Duration::from_secs(5),
            cancellation,
        );
        assert_eq!(result.outcome, ToolbarExecutionOutcome::Cancelled);
    }

    #[test]
    fn production_runner_enforces_timeout() {
        #[cfg(windows)]
        let script = "ping -n 6 127.0.0.1 > nul";
        #[cfg(unix)]
        let script = "sleep 5";
        let (executable, arguments) = test_command(script);
        let result = run_process(
            executable,
            arguments,
            None,
            ToolbarOutputPolicy::Discard,
            Duration::from_millis(100),
            Arc::new(AtomicBool::new(false)),
        );
        assert_eq!(result.outcome, ToolbarExecutionOutcome::TimedOut);
    }
}
