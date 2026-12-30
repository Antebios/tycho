use crate::plugin_contracts::{
    ProcessRunOutcome, ProcessRunOutputPolicy, ProcessRunRequest, ProcessRunResult,
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};

pub const OUTPUT_LIMIT_BYTES: usize = 64 * 1024;
pub const DEFAULT_TIMEOUT_MS: u64 = 30_000;
pub const MIN_TIMEOUT_MS: u64 = 100;
pub const MAX_TIMEOUT_MS: u64 = 5 * 60 * 1_000;

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum ProcessOutputPolicy {
    Discard,
    Capture,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ProcessEnvironment {
    Inherit,
    Minimal,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ProcessExecutionOutcome {
    Completed,
    Cancelled,
    Failed,
    TimedOut,
    /// A detached launch started; Tycho does not wait for the tool.
    Launched,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessExecutionResult {
    pub outcome: ProcessExecutionOutcome,
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
    pub stdout_truncated: bool,
    pub stderr_truncated: bool,
    pub message: String,
}

/// Starts a tool that outlives Tycho (ADR-027 detached launch): no shell,
/// null standard streams, its own process group, and no timeout or
/// cancellation. Only the launcher process is reaped.
pub fn spawn_detached<I, S>(
    executable: &Path,
    arguments: I,
    working_directory: Option<&Path>,
) -> Result<(), String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<std::ffi::OsStr>,
{
    let mut command = Command::new(executable);
    command
        .args(arguments)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    if let Some(directory) = working_directory {
        command.current_dir(directory);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
        command.creation_flags(CREATE_NEW_PROCESS_GROUP);
    }
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        command.process_group(0);
    }
    let mut child = command
        .spawn()
        .map_err(|_| "The executable could not be started.".to_string())?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

pub fn canonical_executable(path: &Path) -> Result<PathBuf, String> {
    let canonical = canonical_existing_path(path)
        .map_err(|_| "The configured executable is unavailable.".to_string())?;
    if !canonical.is_file() {
        return Err("The configured executable is not a file.".to_string());
    }
    Ok(canonical)
}

pub fn canonical_directory(path: &Path) -> Result<PathBuf, String> {
    let canonical = canonical_existing_path(path)?;
    if !canonical.is_dir() {
        return Err("A configured directory is unavailable.".to_string());
    }
    Ok(canonical)
}

pub(crate) fn local_absolute(path: &Path) -> bool {
    let Some(name) = path.to_str() else {
        return false;
    };
    path.is_absolute()
        && if cfg!(windows) {
            name.as_bytes().get(1) == Some(&b':')
        } else {
            !name.starts_with("//")
        }
}

pub fn canonical_existing_path(path: &Path) -> Result<PathBuf, String> {
    fs::canonicalize(path)
        .map(|canonical| strip_verbatim_prefix(&canonical))
        .map_err(|_| "An action path is unavailable.".to_string())
}

pub fn run_process(
    executable: PathBuf,
    arguments: Vec<String>,
    working_directory: Option<PathBuf>,
    output_policy: ProcessOutputPolicy,
    environment: ProcessEnvironment,
    timeout: Duration,
    cancellation: Arc<AtomicBool>,
) -> ProcessExecutionResult {
    let mut command = Command::new(executable);
    command.args(arguments).stdin(Stdio::null());
    if let Some(directory) = working_directory {
        command.current_dir(directory);
    }
    if environment == ProcessEnvironment::Minimal {
        command.env_clear();
        for (name, value) in minimal_environment() {
            command.env(name, value);
        }
    }
    match output_policy {
        ProcessOutputPolicy::Discard => {
            command.stdout(Stdio::null()).stderr(Stdio::null());
        }
        ProcessOutputPolicy::Capture => {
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
                ProcessExecutionOutcome::Cancelled,
                child.wait().ok(),
                "Executable action cancelled.".to_string(),
            );
        }
        if started.elapsed() >= timeout {
            containment.terminate(&mut child);
            break (
                ProcessExecutionOutcome::TimedOut,
                child.wait().ok(),
                "Executable action timed out.".to_string(),
            );
        }
        match child.try_wait() {
            Ok(Some(status)) => {
                let outcome = if status.success() {
                    ProcessExecutionOutcome::Completed
                } else {
                    ProcessExecutionOutcome::Failed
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
                    ProcessExecutionOutcome::Failed,
                    None,
                    "The executable action status could not be read.".to_string(),
                )
            }
        }
    };
    let (stdout, stdout_truncated) = join_reader(stdout_reader);
    let (stderr, stderr_truncated) = join_reader(stderr_reader);
    ProcessExecutionResult {
        outcome,
        exit_code: status.and_then(|value| value.code()),
        stdout,
        stderr,
        stdout_truncated,
        stderr_truncated,
        message,
    }
}

pub fn run_process_request(
    request: ProcessRunRequest,
    cancellation: Arc<AtomicBool>,
) -> Result<ProcessRunResult, String> {
    request
        .validate()
        .map_err(|_| "The process request is invalid.".to_string())?;
    let request_id = request.request_id;
    let resolved = canonical_executable(Path::new(&request.executable)).and_then(|executable| {
        request
            .cwd
            .as_deref()
            .map(Path::new)
            .map(canonical_directory)
            .transpose()
            .map(|working_directory| (executable, working_directory))
    });
    // An unavailable executable or working directory is a typed, generic failure for the
    // script rather than a protocol error, so the provider stays loaded.
    let (executable, working_directory) = match resolved {
        Ok(resolved) => resolved,
        Err(message) => {
            return Ok(ProcessRunResult {
                request_id,
                outcome: ProcessRunOutcome::Failed,
                exit_code: None,
                stdout: String::new(),
                stderr: String::new(),
                stdout_truncated: false,
                stderr_truncated: false,
                message,
            })
        }
    };
    let timeout = request.timeout();
    let output_policy = match request.output_policy {
        ProcessRunOutputPolicy::Discard => ProcessOutputPolicy::Discard,
        ProcessRunOutputPolicy::Capture => ProcessOutputPolicy::Capture,
    };
    let result = run_process(
        executable,
        request.args,
        working_directory,
        output_policy,
        ProcessEnvironment::Minimal,
        timeout,
        cancellation,
    );
    Ok(ProcessRunResult {
        request_id,
        outcome: match result.outcome {
            ProcessExecutionOutcome::Completed => ProcessRunOutcome::Completed,
            ProcessExecutionOutcome::Cancelled => ProcessRunOutcome::Cancelled,
            ProcessExecutionOutcome::Failed => ProcessRunOutcome::Failed,
            ProcessExecutionOutcome::TimedOut => ProcessRunOutcome::TimedOut,
            // `run_process` never detaches; Lua callers cannot request it (ADR-027).
            ProcessExecutionOutcome::Launched => ProcessRunOutcome::Failed,
        },
        exit_code: result.exit_code,
        stdout: result.stdout,
        stderr: result.stderr,
        stdout_truncated: result.stdout_truncated,
        stderr_truncated: result.stderr_truncated,
        message: result.message,
    })
}

fn minimal_environment() -> Vec<(String, String)> {
    #[cfg(windows)]
    const ALLOWED: &[&str] = &["SystemRoot", "WINDIR", "TEMP", "TMP"];
    #[cfg(not(windows))]
    const ALLOWED: &[&str] = &["TMPDIR", "LANG", "LC_ALL", "LC_CTYPE"];
    ALLOWED
        .iter()
        .filter_map(|name| {
            std::env::var(name)
                .ok()
                .map(|value| ((*name).to_string(), value))
        })
        .collect()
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

fn failure_result(message: &str) -> ProcessExecutionResult {
    ProcessExecutionResult {
        outcome: ProcessExecutionOutcome::Failed,
        exit_code: None,
        stdout: String::new(),
        stderr: String::new(),
        stdout_truncated: false,
        stderr_truncated: false,
        message: message.to_string(),
    }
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::{Cursor, Read},
        process::Command,
        sync::OnceLock,
    };

    #[derive(Debug, Eq, PartialEq)]
    struct ProcessObservation {
        arguments: Vec<String>,
        working_directory: String,
    }

    fn process_probe() -> &'static Path {
        static EXECUTABLE: OnceLock<PathBuf> = OnceLock::new();
        EXECUTABLE.get_or_init(|| {
            let directory = std::env::temp_dir().join(format!(
                "tycho production process probe ünicode {}",
                std::process::id()
            ));
            fs::create_dir_all(&directory).expect("process probe directory should be created");
            let executable = directory.join(if cfg!(windows) {
                "toolbar-process-probe.exe"
            } else {
                "toolbar-process-probe"
            });
            let source = Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("tests/fixtures/toolbar_process_probe.rs");
            let output = Command::new("rustc")
                .arg("--edition=2021")
                .arg(source)
                .arg("-o")
                .arg(&executable)
                .output()
                .expect("rustc should compile the process probe fixture");
            assert!(
                output.status.success(),
                "process probe fixture should compile: {}",
                String::from_utf8_lossy(&output.stderr)
            );
            executable
        })
    }

    fn run_probe(
        arguments: Vec<String>,
        working_directory: Option<PathBuf>,
        environment: ProcessEnvironment,
        timeout: Duration,
        cancellation: Arc<AtomicBool>,
    ) -> ProcessExecutionResult {
        run_process(
            process_probe().to_path_buf(),
            arguments,
            working_directory,
            ProcessOutputPolicy::Capture,
            environment,
            timeout,
            cancellation,
        )
    }

    fn read_probe_value(cursor: &mut Cursor<&[u8]>) -> String {
        let mut length = [0_u8; 8];
        cursor
            .read_exact(&mut length)
            .expect("process probe value should include its length");
        let mut value = vec![0_u8; u64::from_le_bytes(length) as usize];
        cursor
            .read_exact(&mut value)
            .expect("process probe value should include its bytes");
        String::from_utf8(value).expect("process probe values should be UTF-8")
    }

    fn decode_probe_observation(output: &[u8]) -> ProcessObservation {
        let mut cursor = Cursor::new(output);
        let working_directory = read_probe_value(&mut cursor);
        let mut count = [0_u8; 8];
        cursor
            .read_exact(&mut count)
            .expect("process probe should include its argument count");
        let arguments = (0..u64::from_le_bytes(count))
            .map(|_| read_probe_value(&mut cursor))
            .collect();
        assert_eq!(cursor.position() as usize, output.len());
        ProcessObservation {
            arguments,
            working_directory,
        }
    }

    fn descendant_id(output: &str) -> u32 {
        output
            .trim()
            .strip_prefix("descendant=")
            .and_then(|value| value.parse().ok())
            .expect("process probe should report its descendant process ID")
    }

    fn assert_process_stops(process_id: u32) {
        let deadline = Instant::now() + Duration::from_secs(2);
        while process_is_running(process_id) && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(10));
        }
        assert!(
            !process_is_running(process_id),
            "contained descendant {process_id} should be terminated"
        );
    }

    #[cfg(windows)]
    fn process_is_running(process_id: u32) -> bool {
        use windows::Win32::{
            Foundation::CloseHandle,
            System::Threading::{
                GetExitCodeProcess, OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION,
            },
        };
        let Ok(process) =
            (unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process_id) })
        else {
            return false;
        };
        let mut exit_code = 0;
        let result = unsafe { GetExitCodeProcess(process, &mut exit_code) };
        let _ = unsafe { CloseHandle(process) };
        result.is_ok() && exit_code == 259
    }

    #[cfg(unix)]
    fn process_is_running(process_id: u32) -> bool {
        unsafe { libc::kill(process_id as i32, 0) == 0 }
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

    #[test]
    fn production_runner_preserves_arguments_and_canonical_working_directory() {
        let working_directory = process_probe()
            .parent()
            .expect("process probe should have a parent directory")
            .to_path_buf();
        let expected_arguments = vec![
            "".to_string(),
            "two words".to_string(),
            "embedded\"quote".to_string(),
            "trailing-backslash\\".to_string(),
            "路径-Δ".to_string(),
        ];
        let mut arguments = vec!["capture".to_string()];
        arguments.extend(expected_arguments.clone());

        let result = run_probe(
            arguments,
            Some(working_directory.clone()),
            ProcessEnvironment::Minimal,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );

        assert_eq!(result.outcome, ProcessExecutionOutcome::Completed);
        let observation = decode_probe_observation(result.stdout.as_bytes());
        assert_eq!(observation.arguments, expected_arguments);
        assert_eq!(
            canonical_existing_path(Path::new(&observation.working_directory)).unwrap(),
            canonical_existing_path(&working_directory).unwrap()
        );
    }

    #[test]
    fn production_runner_separates_and_bounds_output() {
        let requested_bytes = (OUTPUT_LIMIT_BYTES + 100).to_string();
        let result = run_probe(
            vec![
                "output".to_string(),
                requested_bytes.clone(),
                requested_bytes,
            ],
            None,
            ProcessEnvironment::Minimal,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );

        assert_eq!(result.outcome, ProcessExecutionOutcome::Completed);
        assert_eq!(result.stdout.len(), OUTPUT_LIMIT_BYTES);
        assert!(result.stdout.bytes().all(|byte| byte == b'o'));
        assert!(result.stdout_truncated);
        assert_eq!(result.stderr.len(), OUTPUT_LIMIT_BYTES);
        assert!(result.stderr.bytes().all(|byte| byte == b'e'));
        assert!(result.stderr_truncated);
    }

    #[test]
    fn production_runner_reports_probe_non_zero_exit() {
        let result = run_probe(
            vec!["exit".to_string(), "7".to_string()],
            None,
            ProcessEnvironment::Minimal,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );

        assert_eq!(result.outcome, ProcessExecutionOutcome::Failed);
        assert_eq!(result.exit_code, Some(7));
    }

    fn lua_process_request(executable: &Path, cwd: Option<PathBuf>) -> ProcessRunRequest {
        ProcessRunRequest {
            request_id: 1,
            executable: executable.to_string_lossy().into_owned(),
            args: vec!["exit".to_string(), "0".to_string()],
            cwd: cwd.map(|path| path.to_string_lossy().into_owned()),
            output_policy: ProcessRunOutputPolicy::Discard,
            timeout_ms: Some(5_000),
        }
    }

    #[test]
    fn lua_process_request_reports_missing_executable_as_typed_failure() {
        let missing =
            std::env::temp_dir().join(format!("tycho-missing-executable-{}", std::process::id()));
        let result = run_process_request(
            lua_process_request(&missing, None),
            Arc::new(AtomicBool::new(false)),
        )
        .expect("an unavailable executable should be a typed result");

        assert_eq!(result.request_id, 1);
        assert_eq!(result.outcome, ProcessRunOutcome::Failed);
        assert_eq!(result.exit_code, None);
        assert!(!result.message.contains(&*missing.to_string_lossy()));
    }

    #[test]
    fn lua_process_request_reports_invalid_working_directory_as_typed_failure() {
        let missing = std::env::temp_dir().join(format!(
            "tycho-missing-working-directory-{}",
            std::process::id()
        ));
        let result = run_process_request(
            lua_process_request(process_probe(), Some(missing.clone())),
            Arc::new(AtomicBool::new(false)),
        )
        .expect("an unavailable working directory should be a typed result");

        assert_eq!(result.outcome, ProcessRunOutcome::Failed);
        assert_eq!(result.exit_code, None);
        assert!(!result.message.contains(&*missing.to_string_lossy()));
    }

    #[test]
    fn production_runner_cancels_probe_and_its_descendant() {
        let ready_path = std::env::temp_dir().join(format!(
            "tycho-process-descendant-ready-{}",
            std::process::id()
        ));
        let _ = fs::remove_file(&ready_path);
        let cancellation = Arc::new(AtomicBool::new(false));
        let cancellation_signal = Arc::clone(&cancellation);
        let ready_path_for_thread = ready_path.clone();
        let cancellation_thread = std::thread::spawn(move || {
            let deadline = Instant::now() + Duration::from_secs(2);
            while !ready_path_for_thread.exists() && Instant::now() < deadline {
                std::thread::sleep(Duration::from_millis(10));
            }
            assert!(
                ready_path_for_thread.exists(),
                "process probe should signal descendant readiness"
            );
            cancellation_signal.store(true, Ordering::Release);
        });
        let started = Instant::now();

        let result = run_probe(
            vec![
                "descendant".to_string(),
                ready_path.to_string_lossy().into_owned(),
            ],
            None,
            ProcessEnvironment::Minimal,
            Duration::from_secs(5),
            cancellation,
        );
        cancellation_thread.join().unwrap();

        assert_eq!(result.outcome, ProcessExecutionOutcome::Cancelled);
        assert!(started.elapsed() < Duration::from_secs(2));
        assert_process_stops(descendant_id(&result.stdout));
        let _ = fs::remove_file(ready_path);
    }

    #[test]
    fn production_runner_times_out_waiting_probe() {
        let result = run_probe(
            vec!["wait".to_string()],
            None,
            ProcessEnvironment::Minimal,
            Duration::from_millis(500),
            Arc::new(AtomicBool::new(false)),
        );

        assert_eq!(result.outcome, ProcessExecutionOutcome::TimedOut);
        assert_eq!(result.stdout.trim(), "ready");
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
            ProcessOutputPolicy::Capture,
            ProcessEnvironment::Inherit,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );
        assert_eq!(result.outcome, ProcessExecutionOutcome::Completed);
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
            ProcessOutputPolicy::Discard,
            ProcessEnvironment::Inherit,
            Duration::from_secs(5),
            cancellation,
        );
        assert_eq!(result.outcome, ProcessExecutionOutcome::Cancelled);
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
            ProcessOutputPolicy::Discard,
            ProcessEnvironment::Inherit,
            Duration::from_millis(100),
            Arc::new(AtomicBool::new(false)),
        );
        assert_eq!(result.outcome, ProcessExecutionOutcome::TimedOut);
    }

    #[test]
    fn minimal_environment_excludes_user_and_path_variables() {
        let result = run_probe(
            vec!["environment".to_string()],
            None,
            ProcessEnvironment::Minimal,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );
        assert_eq!(result.outcome, ProcessExecutionOutcome::Completed);
        let variable_names = result
            .stdout
            .lines()
            .filter_map(|line| {
                line.split_once('=')
                    .map(|(name, _)| name.to_ascii_uppercase())
            })
            .collect::<Vec<_>>();
        assert!(!variable_names.iter().any(|name| name == "PATH"));
        assert!(!variable_names.iter().any(|name| name == "HOME"));
        assert!(!variable_names.iter().any(|name| name == "USERPROFILE"));
    }

    #[test]
    fn production_runner_reports_non_zero_exit_and_working_directory() {
        let directory = std::env::temp_dir();
        #[cfg(windows)]
        let script = "cd & exit /b 7";
        #[cfg(unix)]
        let script = "pwd; exit 7";
        let (executable, arguments) = test_command(script);
        let result = run_process(
            executable,
            arguments,
            Some(directory.clone()),
            ProcessOutputPolicy::Capture,
            ProcessEnvironment::Minimal,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );
        assert_eq!(result.outcome, ProcessExecutionOutcome::Failed);
        assert_eq!(result.exit_code, Some(7));
        assert_eq!(
            canonical_existing_path(Path::new(result.stdout.trim())).unwrap(),
            canonical_existing_path(&directory).unwrap()
        );
    }

    #[cfg(unix)]
    #[test]
    fn production_runner_lossily_decodes_invalid_utf8() {
        let (executable, arguments) = test_command("printf '\\377'");
        let result = run_process(
            executable,
            arguments,
            None,
            ProcessOutputPolicy::Capture,
            ProcessEnvironment::Minimal,
            Duration::from_secs(5),
            Arc::new(AtomicBool::new(false)),
        );
        assert_eq!(result.outcome, ProcessExecutionOutcome::Completed);
        assert_eq!(result.stdout, "�");
    }
}
