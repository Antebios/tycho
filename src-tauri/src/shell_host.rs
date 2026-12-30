use serde::{Deserialize, Serialize};

#[cfg(any(windows, test))]
use std::{
    collections::HashMap,
    time::{Duration, Instant},
};

#[cfg(windows)]
const PROTOCOL_VERSION: u32 = 1;
#[cfg(any(windows, test))]
const INVOCATION_TOKEN_TTL: Duration = Duration::from_secs(30);

pub fn validate_trace_id(trace_id: Option<String>) -> Result<Option<String>, String> {
    match trace_id {
        Some(trace_id) if uuid::Uuid::parse_str(&trace_id).is_err() => {
            Err("Windows Shell trace ID is invalid.".to_string())
        }
        Some(trace_id) => Ok(Some(trace_id)),
        None => Ok(None),
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ShellHostDiagnosticCode {
    #[cfg(not(windows))]
    UnsupportedPlatform,
    #[cfg(windows)]
    StateUnavailable,
    #[cfg(windows)]
    CircuitOpen,
    #[cfg(any(windows, test))]
    Startup,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellHostDiagnostic {
    pub code: ShellHostDiagnosticCode,
    pub message: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellHostStatus {
    pub available: bool,
    pub message: Option<String>,
    pub diagnostic: Option<ShellHostDiagnostic>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellMenuResult {
    pub outcome: ShellMenuOutcome,
    pub message: Option<String>,
    pub tycho_command_id: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellMenuItemDescriptor {
    pub title: String,
    pub enabled: bool,
    pub checked: bool,
    pub invocation_token: Option<String>,
}

#[cfg(any(windows, test))]
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct HelperMenuItemDescriptor {
    command_offset: u32,
    title: String,
    enabled: bool,
    checked: bool,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellMenuDescription {
    pub items: Vec<ShellMenuItemDescriptor>,
    pub requires_native_fallback: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ShellMenuOutcome {
    Invoked,
    Cancelled,
    TychoCommand,
    Unavailable,
}

#[cfg(any(windows, test))]
#[derive(Clone, Debug, PartialEq, Eq)]
struct ShellMenuInvocation {
    paths: Vec<String>,
    extended: bool,
    command_offset: u32,
    title: String,
    enabled: bool,
    checked: bool,
}

#[cfg(any(windows, test))]
#[derive(Default)]
struct InvocationTokenStore {
    entries: HashMap<String, (Instant, ShellMenuInvocation)>,
    generation: u64,
}

#[cfg(any(windows, test))]
impl InvocationTokenStore {
    fn begin_session(&mut self) -> u64 {
        self.entries.clear();
        self.generation = self.generation.wrapping_add(1);
        self.generation
    }

    fn issue(&mut self, invocation: ShellMenuInvocation, now: Instant) -> String {
        self.entries.retain(|_, (expires_at, _)| *expires_at > now);
        let token = uuid::Uuid::new_v4().to_string();
        self.entries
            .insert(token.clone(), (now + INVOCATION_TOKEN_TTL, invocation));
        token
    }

    fn take(&mut self, token: &str, now: Instant) -> Result<ShellMenuInvocation, String> {
        self.entries.retain(|_, (expires_at, _)| *expires_at > now);
        self.entries
            .remove(token)
            .map(|(_, invocation)| invocation)
            .ok_or_else(|| "This Windows Shell action is no longer available.".to_string())
    }

    fn clear_generation(&mut self, generation: u64) -> bool {
        if self.generation != generation {
            return false;
        }
        self.entries.clear();
        true
    }
}

impl ShellHostStatus {
    #[cfg(windows)]
    fn available() -> Self {
        Self {
            available: true,
            message: None,
            diagnostic: None,
        }
    }

    fn unavailable(code: ShellHostDiagnosticCode, message: impl Into<String>) -> Self {
        let diagnostic = ShellHostDiagnostic {
            code,
            message: message.into(),
        };
        Self {
            available: false,
            message: Some(diagnostic.message.clone()),
            diagnostic: Some(diagnostic),
        }
    }
}

#[derive(Clone, Default)]
pub struct ShellHostState {
    #[cfg(windows)]
    inner: std::sync::Arc<ShellHostInner>,
}

impl ShellHostState {
    /// Starts the isolated Windows Shell host on first use and verifies its
    /// versioned protocol before any native action is requested.
    pub fn probe(&self) -> ShellHostStatus {
        #[cfg(windows)]
        {
            self.inner.probe()
        }

        #[cfg(not(windows))]
        {
            ShellHostStatus::unavailable(
                ShellHostDiagnosticCode::UnsupportedPlatform,
                "Windows Shell actions are unavailable on this platform.",
            )
        }
    }

    /// Displays the Windows-owned menu only after an explicit renderer
    /// request. The helper revalidates the canonical selection before it
    /// touches Shell COM objects.
    pub fn show_menu(
        &self,
        paths: Vec<String>,
        x: i32,
        y: i32,
        tycho_commands: Vec<String>,
        extended: bool,
        trace_id: Option<String>,
    ) -> Result<ShellMenuResult, String> {
        #[cfg(windows)]
        {
            self.inner
                .show_menu(paths, x, y, tycho_commands, extended, trace_id)
        }

        #[cfg(not(windows))]
        {
            let _ = (paths, x, y, tycho_commands, extended, trace_id);
            Err("Windows Shell actions are unavailable on this platform.".to_string())
        }
    }

    /// Returns a read-only snapshot of simple Windows Shell menu entries.
    /// The snapshot does not include a Shell command ID or execution capability.
    pub fn describe_menu(
        &self,
        paths: Vec<String>,
        extended: bool,
        trace_id: Option<String>,
    ) -> Result<ShellMenuDescription, String> {
        #[cfg(windows)]
        {
            self.inner.describe_menu(paths, extended, trace_id)
        }

        #[cfg(not(windows))]
        {
            let _ = (paths, extended, trace_id);
            Err("Windows Shell actions are unavailable on this platform.".to_string())
        }
    }

    /// Consumes a one-time descriptor token after checking the active
    /// selection against the session-bound descriptor.
    pub fn invoke_described_menu_item(
        &self,
        invocation_token: String,
        paths: Vec<String>,
        trace_id: Option<String>,
    ) -> Result<ShellMenuResult, String> {
        #[cfg(windows)]
        {
            self.inner
                .invoke_described_menu_item(invocation_token, paths, trace_id)
        }

        #[cfg(not(windows))]
        {
            let _ = (invocation_token, paths, trace_id);
            Err("Windows Shell actions are unavailable on this platform.".to_string())
        }
    }
}

#[cfg(windows)]
use std::{
    io::{BufRead, BufReader, Write},
    os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle},
    os::windows::process::CommandExt,
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
    sync::{mpsc, Mutex},
};
#[cfg(windows)]
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::{CloseHandle, HANDLE},
        System::JobObjects::{
            AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
            SetInformationJobObject, TerminateJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
            JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
        },
        System::Threading::CREATE_NO_WINDOW,
        UI::WindowsAndMessaging::AllowSetForegroundWindow,
    },
};

#[cfg(windows)]
const RESPONSE_TIMEOUT: Duration = Duration::from_millis(1500);
#[cfg(windows)]
const MENU_RESPONSE_TIMEOUT: Duration = Duration::from_secs(5 * 60);
#[cfg(windows)]
const SHUTDOWN_TIMEOUT: Duration = Duration::from_millis(250);
#[cfg(any(windows, test))]
const MAX_CONSECUTIVE_FAILURES: u8 = 3;
#[cfg(any(windows, test))]
const RESTART_COOLDOWN: Duration = Duration::from_secs(10);

#[cfg(any(windows, test))]
#[derive(Default)]
struct RestartCircuit {
    consecutive_failures: u8,
    retry_at: Option<std::time::Instant>,
}

#[cfg(any(windows, test))]
impl RestartCircuit {
    fn allow_start(&mut self, now: std::time::Instant) -> Result<(), String> {
        if let Some(retry_at) = self.retry_at {
            if now < retry_at {
                let remaining = retry_at.duration_since(now).as_secs().max(1);
                return Err(format!(
                    "Windows Shell actions are temporarily unavailable after repeated helper failures. Retrying in {remaining} seconds."
                ));
            }
            self.consecutive_failures = 0;
            self.retry_at = None;
        }
        Ok(())
    }

    fn record_failure(&mut self, now: std::time::Instant) {
        self.consecutive_failures = self.consecutive_failures.saturating_add(1);
        if self.consecutive_failures >= MAX_CONSECUTIVE_FAILURES {
            self.retry_at = Some(now + RESTART_COOLDOWN);
        }
    }

    #[cfg(windows)]
    fn record_success(&mut self) {
        self.consecutive_failures = 0;
        self.retry_at = None;
    }
}

#[cfg(windows)]
#[derive(Default)]
struct ShellHostInner {
    client: Mutex<Option<ShellHostClient>>,
    circuit: Mutex<RestartCircuit>,
    tokens: Mutex<InvocationTokenStore>,
}

#[cfg(windows)]
impl ShellHostInner {
    fn probe(&self) -> ShellHostStatus {
        let mut client = match self.client.try_lock() {
            Ok(client) => client,
            Err(std::sync::TryLockError::WouldBlock) => {
                return ShellHostStatus::unavailable(
                    ShellHostDiagnosticCode::StateUnavailable,
                    "Windows Shell actions are busy with another menu.",
                )
            }
            Err(std::sync::TryLockError::Poisoned(_)) => {
                return ShellHostStatus::unavailable(
                    ShellHostDiagnosticCode::StateUnavailable,
                    "Windows Shell host state is unavailable.",
                )
            }
        };

        if let Some(host) = client.as_mut() {
            match host.child.try_wait() {
                Ok(None) => return ShellHostStatus::available(),
                Ok(Some(_)) | Err(_) => stop_client(&mut client),
            }
        }

        if let Err(error) = self.allow_start() {
            return ShellHostStatus::unavailable(ShellHostDiagnosticCode::CircuitOpen, error);
        }

        match ShellHostClient::start() {
            Ok(host) => {
                *client = Some(host);
                self.record_success();
                ShellHostStatus::available()
            }
            Err(error) => {
                self.record_failure();
                ShellHostStatus::unavailable(ShellHostDiagnosticCode::Startup, error)
            }
        }
    }

    fn show_menu(
        &self,
        paths: Vec<String>,
        x: i32,
        y: i32,
        tycho_commands: Vec<String>,
        extended: bool,
        trace_id: Option<String>,
    ) -> Result<ShellMenuResult, String> {
        let mut client = self
            .client
            .lock()
            .map_err(|_| "Windows Shell host state is unavailable.".to_string())?;
        // A descriptor session retains third-party COM menu state. Full native
        // presentation starts from a new containment boundary instead.
        stop_client(&mut client);
        self.clear_tokens();
        let needs_start = match client.as_mut() {
            Some(host) => host
                .child
                .try_wait()
                .map_or(true, |status| status.is_some()),
            None => true,
        };
        if needs_start {
            stop_client(&mut client);
            self.allow_start()?;
            match ShellHostClient::start() {
                Ok(host) => {
                    *client = Some(host);
                    self.record_success();
                }
                Err(error) => {
                    self.record_failure();
                    return Err(error);
                }
            }
        }

        let host = client
            .as_mut()
            .ok_or_else(|| "Windows Shell host did not start.".to_string())?;
        if let Err(error) = host.allow_foreground() {
            stop_client(&mut client);
            self.record_failure();
            return Err(error);
        }
        let request_id = uuid::Uuid::new_v4().to_string();
        if let Some(trace_id) = &trace_id {
            eprintln!(
                "[WindowsShellTrace] supervisor traceId={trace_id} requestId={request_id} extended={extended} selectionCount={}",
                paths.len()
            );
        }
        let response = host.request_with_timeout(
            serde_json::json!({
                "type": "showMenu",
                "sessionId": host.session_id,
                "requestId": request_id,
                "paths": paths,
                "x": x,
                "y": y,
                "tychoCommands": tycho_commands,
                "extended": extended,
                "traceId": trace_id,
            }),
            MENU_RESPONSE_TIMEOUT,
        );
        match response {
            Ok(response) => match parse_menu_response(&response, &request_id) {
                Ok(ParsedMenuResponse::Result(result)) => {
                    // Some Shell verbs, including Properties, create modeless UI tied to
                    // the helper's process and owner window. Keep that containment scope
                    // alive after a successful command, then recycle it before the next
                    // native menu request or when Tycho exits.
                    if result.outcome != ShellMenuOutcome::Invoked {
                        stop_client(&mut client);
                    }
                    self.record_success();
                    Ok(result)
                }
                Ok(ParsedMenuResponse::RequestError(error)) => {
                    stop_client(&mut client);
                    self.record_success();
                    Err(error)
                }
                Err(error) => {
                    stop_client(&mut client);
                    self.record_failure();
                    Err(error)
                }
            },
            Err(error) => {
                stop_client(&mut client);
                self.record_failure();
                Err(error)
            }
        }
    }

    fn describe_menu(
        self: &std::sync::Arc<Self>,
        paths: Vec<String>,
        extended: bool,
        trace_id: Option<String>,
    ) -> Result<ShellMenuDescription, String> {
        let mut client = self
            .client
            .lock()
            .map_err(|_| "Windows Shell host state is unavailable.".to_string())?;
        // Descriptions retain third-party COM state until their token is
        // consumed. A new description always replaces that containment scope.
        stop_client(&mut client);
        self.clear_tokens();
        self.allow_start()?;
        match ShellHostClient::start() {
            Ok(host) => {
                *client = Some(host);
                self.record_success();
            }
            Err(error) => {
                self.record_failure();
                return Err(error);
            }
        }

        let host = client
            .as_mut()
            .ok_or_else(|| "Windows Shell host did not start.".to_string())?;
        let request_id = uuid::Uuid::new_v4().to_string();
        let response = host.request(serde_json::json!({
            "type": "describeMenu",
            "sessionId": host.session_id,
            "requestId": request_id,
            "paths": paths,
            "extended": extended,
            "traceId": trace_id,
        }));
        match response {
            Ok(response) => match parse_menu_description_response(&response, &request_id) {
                Ok(ParsedMenuDescriptionResponse::Result(description)) => {
                    let now = Instant::now();
                    let mut tokens = self
                        .tokens
                        .lock()
                        .map_err(|_| "Windows Shell action tokens are unavailable.".to_string())?;
                    let token_generation = tokens.begin_session();
                    let items = description
                        .items
                        .into_iter()
                        .map(|item| ShellMenuItemDescriptor {
                            invocation_token: item.enabled.then(|| {
                                tokens.issue(
                                    ShellMenuInvocation {
                                        paths: paths.clone(),
                                        extended,
                                        command_offset: item.command_offset,
                                        title: item.title.clone(),
                                        enabled: item.enabled,
                                        checked: item.checked,
                                    },
                                    now,
                                )
                            }),
                            title: item.title,
                            enabled: item.enabled,
                            checked: item.checked,
                        })
                        .collect();
                    drop(tokens);
                    self.schedule_descriptor_expiry(token_generation);
                    self.record_success();
                    Ok(ShellMenuDescription {
                        items,
                        requires_native_fallback: description.requires_native_fallback,
                    })
                }
                Ok(ParsedMenuDescriptionResponse::RequestError(error)) => {
                    stop_client(&mut client);
                    self.clear_tokens();
                    Err(error)
                }
                Err(error) => {
                    stop_client(&mut client);
                    self.clear_tokens();
                    self.record_failure();
                    Err(error)
                }
            },
            Err(error) => {
                stop_client(&mut client);
                self.clear_tokens();
                self.record_failure();
                Err(error)
            }
        }
    }

    fn invoke_described_menu_item(
        &self,
        invocation_token: String,
        paths: Vec<String>,
        trace_id: Option<String>,
    ) -> Result<ShellMenuResult, String> {
        let invocation = match self
            .tokens
            .lock()
            .map_err(|_| "Windows Shell action tokens are unavailable.".to_string())?
            .take(&invocation_token, Instant::now())
        {
            Ok(invocation) => invocation,
            Err(message) => {
                return Ok(ShellMenuResult {
                    outcome: ShellMenuOutcome::Unavailable,
                    message: Some(message),
                    tycho_command_id: None,
                });
            }
        };
        let mut client = self
            .client
            .lock()
            .map_err(|_| "Windows Shell host state is unavailable.".to_string())?;
        let host = client
            .as_mut()
            .ok_or_else(|| "This Windows Shell action is no longer available.".to_string())?;
        if let Err(error) = host.allow_foreground() {
            stop_client(&mut client);
            self.clear_tokens();
            self.record_failure();
            return Err(error);
        }
        let request_id = uuid::Uuid::new_v4().to_string();
        let response = host.request_with_timeout(
            serde_json::json!({
                "type": "invokeDescribedCommand",
                "sessionId": host.session_id,
                "requestId": request_id,
                "paths": paths,
                "commandOffset": invocation.command_offset,
                "traceId": trace_id,
            }),
            MENU_RESPONSE_TIMEOUT,
        );
        self.clear_tokens();
        let result =
            response.and_then(
                |response| match parse_menu_response(&response, &request_id)? {
                    ParsedMenuResponse::Result(result)
                        if result.outcome == ShellMenuOutcome::Invoked =>
                    {
                        Ok(result)
                    }
                    ParsedMenuResponse::Result(_) => Err(
                        "Windows Shell host returned an invalid described command result."
                            .to_string(),
                    ),
                    ParsedMenuResponse::RequestError(error) => Err(error),
                },
            );
        stop_client(&mut client);
        if result.is_ok() {
            self.record_success();
        } else {
            self.record_failure();
        }
        result
    }

    fn clear_tokens(&self) {
        if let Ok(mut tokens) = self.tokens.lock() {
            tokens.begin_session();
        }
    }

    fn schedule_descriptor_expiry(self: &std::sync::Arc<Self>, generation: u64) {
        let weak = std::sync::Arc::downgrade(self);
        std::thread::spawn(move || {
            std::thread::sleep(INVOCATION_TOKEN_TTL);
            let Some(inner) = weak.upgrade() else {
                return;
            };
            let should_reap = inner
                .tokens
                .lock()
                .map(|mut tokens| tokens.clear_generation(generation))
                .unwrap_or(false);
            if should_reap {
                if let Ok(mut client) = inner.client.lock() {
                    stop_client(&mut client);
                }
            }
        });
    }

    fn allow_start(&self) -> Result<(), String> {
        self.circuit
            .lock()
            .map_err(|_| "Windows Shell host circuit state is unavailable.".to_string())?
            .allow_start(Instant::now())
    }

    fn record_failure(&self) {
        if let Ok(mut circuit) = self.circuit.lock() {
            circuit.record_failure(Instant::now());
        }
    }

    fn record_success(&self) {
        if let Ok(mut circuit) = self.circuit.lock() {
            circuit.record_success();
        }
    }
}

#[cfg(windows)]
impl Drop for ShellHostInner {
    fn drop(&mut self) {
        if let Ok(mut client) = self.client.lock() {
            stop_client(&mut client);
        }
    }
}

#[cfg(windows)]
fn stop_client(client: &mut Option<ShellHostClient>) {
    if let Some(mut host) = client.take() {
        if host.shutdown().is_err() {
            host.job.terminate();
        }
        let _ = host.child.wait();
    }
}

#[cfg(windows)]
struct ShellHostJob(OwnedHandle);

#[cfg(windows)]
impl ShellHostJob {
    fn attach(child: &Child) -> Result<Self, String> {
        let job = unsafe { CreateJobObjectW(None, PCWSTR::null()) }
            .map_err(|error| format!("Could not create Windows Shell host job: {error}"))?;
        let limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
            BasicLimitInformation:
                windows::Win32::System::JobObjects::JOBOBJECT_BASIC_LIMIT_INFORMATION {
                    LimitFlags: JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
                    ..Default::default()
                },
            ..Default::default()
        };
        let setup = unsafe {
            SetInformationJobObject(
                job,
                JobObjectExtendedLimitInformation,
                (&limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
                std::mem::size_of_val(&limits) as u32,
            )
        }
        .map_err(|error| format!("Could not configure Windows Shell host job: {error}"));
        if let Err(error) = setup {
            let _ = unsafe { CloseHandle(job) };
            return Err(error);
        }

        let process = HANDLE(child.as_raw_handle());
        if let Err(error) = unsafe { AssignProcessToJobObject(job, process) } {
            let _ = unsafe { CloseHandle(job) };
            return Err(format!(
                "Could not contain Windows Shell host process: {error}"
            ));
        }
        Ok(Self(unsafe { OwnedHandle::from_raw_handle(job.0) }))
    }

    fn terminate(&self) {
        let _ = unsafe { TerminateJobObject(HANDLE(self.0.as_raw_handle()), 1) };
    }
}

#[cfg(windows)]
struct ShellHostClient {
    child: Child,
    job: ShellHostJob,
    stdin: ChildStdin,
    stdout: Option<BufReader<ChildStdout>>,
    session_id: String,
}

#[cfg(windows)]
impl ShellHostClient {
    fn start() -> Result<Self, String> {
        let sidecar = shell_host_path()?;
        let mut child = Command::new(&sidecar)
            // The helper is a console-subsystem executable, but its JSON-lines
            // protocol is fully piped. Never create a visible console for it.
            .creation_flags(CREATE_NO_WINDOW.0)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .spawn()
            .map_err(|error| format!("Could not start Windows Shell host {sidecar:?}: {error}"))?;
        let job = match ShellHostJob::attach(&child) {
            Ok(job) => job,
            Err(error) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(error);
            }
        };
        let stdin = child
            .stdin
            .take()
            .ok_or_else(|| "Windows Shell host did not expose stdin.".to_string())?;
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| "Windows Shell host did not expose stdout.".to_string())?;
        let mut client = Self {
            child,
            job,
            stdin,
            stdout: Some(BufReader::new(stdout)),
            session_id: String::new(),
        };

        let response = client.request(serde_json::json!({
            "type": "handshake",
            "protocolVersion": PROTOCOL_VERSION,
        }))?;
        let handshake: HandshakeResponse = serde_json::from_str(&response).map_err(|error| {
            format!("Windows Shell host returned an invalid handshake: {error}")
        })?;
        if handshake.protocol_version != PROTOCOL_VERSION || !handshake.compatible {
            return Err("Windows Shell host uses an incompatible protocol version.".to_string());
        }
        if handshake.platform != "windows" {
            return Err("Windows Shell host did not report the Windows platform.".to_string());
        }
        client.session_id = handshake
            .session_id
            .filter(|session_id| !session_id.is_empty())
            .ok_or_else(|| "Windows Shell host did not issue a session ID.".to_string())?;
        Ok(client)
    }

    fn allow_foreground(&self) -> Result<(), String> {
        unsafe { AllowSetForegroundWindow(self.child.id()) }
            .map_err(|error| format!("Could not foreground Windows Shell actions: {error}"))
    }

    fn request(&mut self, request: serde_json::Value) -> Result<String, String> {
        self.request_with_timeout(request, RESPONSE_TIMEOUT)
    }

    fn request_with_timeout(
        &mut self,
        request: serde_json::Value,
        response_timeout: Duration,
    ) -> Result<String, String> {
        serde_json::to_writer(&mut self.stdin, &request)
            .map_err(|error| format!("Could not serialize Windows Shell host request: {error}"))?;
        self.stdin
            .write_all(b"\n")
            .and_then(|()| self.stdin.flush())
            .map_err(|error| format!("Could not send Windows Shell host request: {error}"))?;

        let stdout = self
            .stdout
            .take()
            .ok_or_else(|| "Windows Shell host response reader is unavailable.".to_string())?;
        let (sender, receiver) = mpsc::sync_channel(1);
        std::thread::spawn(move || {
            let mut stdout = stdout;
            let mut response = String::new();
            let result = stdout
                .read_line(&mut response)
                .map_err(|error| format!("Could not read Windows Shell host response: {error}"))
                .and_then(|read| {
                    if read == 0 {
                        Err("Windows Shell host closed its response stream.".to_string())
                    } else {
                        Ok(response)
                    }
                });
            let _ = sender.send((result, stdout));
        });

        match receiver.recv_timeout(response_timeout) {
            Ok((response, stdout)) => {
                self.stdout = Some(stdout);
                response
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {
                let _ = self.child.kill();
                let _ = self.child.wait();
                Err(format!(
                    "Windows Shell host did not respond before the {} second deadline.",
                    response_timeout.as_secs()
                ))
            }
            Err(mpsc::RecvTimeoutError::Disconnected) => {
                let _ = self.child.kill();
                let _ = self.child.wait();
                Err("Windows Shell host response channel closed unexpectedly.".to_string())
            }
        }
    }

    fn shutdown(&mut self) -> Result<(), String> {
        let response = self.request(serde_json::json!({ "type": "shutdown" }))?;
        parse_shutdown_response(&response)?;

        let deadline = Instant::now() + SHUTDOWN_TIMEOUT;
        loop {
            match self.child.try_wait() {
                Ok(Some(_)) => return Ok(()),
                Ok(None) if Instant::now() < deadline => {
                    std::thread::sleep(Duration::from_millis(10))
                }
                Ok(None) => {
                    return Err("Windows Shell host did not exit after shutdown.".to_string())
                }
                Err(error) => {
                    return Err(format!(
                        "Could not observe Windows Shell host shutdown: {error}"
                    ))
                }
            }
        }
    }
}

#[cfg(windows)]
fn shell_host_path() -> Result<std::path::PathBuf, String> {
    let executable = std::env::current_exe()
        .map_err(|error| format!("Could not resolve the Tycho executable path: {error}"))?;
    let directory = executable
        .parent()
        .ok_or_else(|| "Tycho executable has no containing directory.".to_string())?;
    let sidecar = directory.join("tycho-shell-host.exe");
    if !sidecar.is_file() {
        return Err(format!("Windows Shell host is missing from {sidecar:?}."));
    }
    Ok(sidecar)
}

#[cfg(windows)]
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct HandshakeResponse {
    protocol_version: u32,
    compatible: bool,
    platform: String,
    session_id: Option<String>,
}

#[cfg(any(windows, test))]
#[derive(Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum MenuResponse {
    MenuResult {
        request_id: String,
        outcome: ShellMenuOutcome,
        message: Option<String>,
        tycho_command_id: Option<String>,
    },
    MenuDescription {
        request_id: String,
        items: Vec<HelperMenuItemDescriptor>,
        requires_native_fallback: bool,
    },
    Error {
        request_id: Option<String>,
        message: String,
    },
}

#[cfg(any(windows, test))]
#[derive(Debug)]
enum ParsedMenuResponse {
    Result(ShellMenuResult),
    RequestError(String),
}

#[cfg(any(windows, test))]
#[derive(Debug)]
enum ParsedMenuDescriptionResponse {
    Result(HelperMenuDescription),
    RequestError(String),
}

#[cfg(any(windows, test))]
#[derive(Debug)]
struct HelperMenuDescription {
    items: Vec<HelperMenuItemDescriptor>,
    requires_native_fallback: bool,
}

#[cfg(any(windows, test))]
fn parse_menu_response(
    response: &str,
    expected_request_id: &str,
) -> Result<ParsedMenuResponse, String> {
    match serde_json::from_str::<MenuResponse>(response)
        .map_err(|error| format!("Windows Shell host returned an invalid menu response: {error}"))?
    {
        MenuResponse::MenuResult {
            request_id,
            outcome,
            message,
            tycho_command_id,
        } if request_id == expected_request_id => {
            let command_shape_is_valid = matches!(
                (&outcome, tycho_command_id.as_deref()),
                (ShellMenuOutcome::TychoCommand, Some(_))
                    | (
                        ShellMenuOutcome::Invoked
                            | ShellMenuOutcome::Cancelled
                            | ShellMenuOutcome::Unavailable,
                        None,
                    )
            );
            if !command_shape_is_valid {
                return Err(
                    "Windows Shell host returned a malformed Tycho command result.".to_string(),
                );
            }
            Ok(ParsedMenuResponse::Result(ShellMenuResult {
                outcome,
                message,
                tycho_command_id,
            }))
        }
        MenuResponse::MenuResult { .. } => {
            Err("Windows Shell host returned a stale menu response.".to_string())
        }
        MenuResponse::MenuDescription { .. } => Err(
            "Windows Shell host returned a menu description where a popup result was expected."
                .to_string(),
        ),
        MenuResponse::Error {
            request_id: Some(request_id),
            message,
        } if request_id == expected_request_id => Ok(ParsedMenuResponse::RequestError(message)),
        MenuResponse::Error { .. } => {
            Err("Windows Shell host returned a stale or malformed error response.".to_string())
        }
    }
}

#[cfg(any(windows, test))]
fn parse_menu_description_response(
    response: &str,
    expected_request_id: &str,
) -> Result<ParsedMenuDescriptionResponse, String> {
    match serde_json::from_str::<MenuResponse>(response).map_err(|error| {
        format!("Windows Shell host returned an invalid menu description: {error}")
    })? {
        MenuResponse::MenuDescription {
            request_id,
            items,
            requires_native_fallback,
        } if request_id == expected_request_id => {
            if items.len() > 100
                || items.iter().any(|item| {
                    item.command_offset > 0x7ffe
                        || item.title.is_empty()
                        || item.title.len() > 512
                        || item.title.chars().any(char::is_control)
                })
            {
                return Err("Windows Shell host returned an unsafe menu descriptor.".to_string());
            }
            Ok(ParsedMenuDescriptionResponse::Result(
                HelperMenuDescription {
                    items,
                    requires_native_fallback,
                },
            ))
        }
        MenuResponse::MenuDescription { .. } => {
            Err("Windows Shell host returned a stale menu description.".to_string())
        }
        MenuResponse::Error {
            request_id: Some(request_id),
            message,
        } if request_id == expected_request_id => {
            Ok(ParsedMenuDescriptionResponse::RequestError(message))
        }
        MenuResponse::Error { .. } => {
            Err("Windows Shell host returned a stale or malformed description error.".to_string())
        }
        MenuResponse::MenuResult { .. } => Err(
            "Windows Shell host returned a menu result where a description was expected."
                .to_string(),
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unavailable_status_keeps_its_reason() {
        let status = ShellHostStatus::unavailable(ShellHostDiagnosticCode::Startup, "host missing");
        assert!(!status.available);
        assert_eq!(status.message.as_deref(), Some("host missing"));
        assert!(matches!(
            status.diagnostic,
            Some(ShellHostDiagnostic {
                code: ShellHostDiagnosticCode::Startup,
                message,
            }) if message == "host missing"
        ));
    }

    #[test]
    fn trace_ids_must_be_uuids() {
        let trace_id = uuid::Uuid::new_v4().to_string();
        assert_eq!(
            validate_trace_id(Some(trace_id.clone())).unwrap(),
            Some(trace_id)
        );
        assert!(validate_trace_id(Some("not-a-uuid".to_string())).is_err());
    }

    #[test]
    fn invocation_tokens_can_only_be_consumed_once() {
        let invocation = ShellMenuInvocation {
            paths: vec!["C:\\example\\item.txt".to_string()],
            extended: true,
            command_offset: 7,
            title: "Open".to_string(),
            enabled: true,
            checked: false,
        };
        let now = Instant::now();
        let mut store = InvocationTokenStore::default();
        let token = store.issue(invocation.clone(), now);

        assert_eq!(store.take(&token, now).unwrap(), invocation);
        assert!(store.take(&token, now).is_err());
    }

    #[test]
    fn expired_invocation_tokens_are_rejected() {
        let invocation = ShellMenuInvocation {
            paths: vec!["C:\\example\\item.txt".to_string()],
            extended: false,
            command_offset: 3,
            title: "Properties".to_string(),
            enabled: true,
            checked: false,
        };
        let now = Instant::now();
        let mut store = InvocationTokenStore::default();
        let token = store.issue(invocation, now);

        assert!(store.take(&token, now + INVOCATION_TOKEN_TTL).is_err());
    }

    #[test]
    fn starting_a_native_menu_session_invalidates_descriptor_tokens() {
        let invocation = ShellMenuInvocation {
            paths: vec!["C:\\example\\item.txt".to_string()],
            extended: false,
            command_offset: 3,
            title: "Properties".to_string(),
            enabled: true,
            checked: false,
        };
        let now = Instant::now();
        let mut store = InvocationTokenStore::default();
        let token = store.issue(invocation, now);

        let generation = store.begin_session();
        assert!(store.clear_generation(generation));

        assert!(store.take(&token, now).is_err());
    }

    #[test]
    fn menu_response_rejects_a_stale_request_id() {
        let response = r#"{"type":"menuResult","requestId":"old","outcome":"cancelled","message":null,"tychoCommandId":null}"#;
        let error = parse_menu_response(response, "current").unwrap_err();
        assert!(error.contains("stale"), "{error}");
    }

    #[test]
    fn menu_response_keeps_matching_request_errors_nonfatal() {
        let response =
            r#"{"type":"error","requestId":"current","message":"selected path is unavailable"}"#;
        let parsed = parse_menu_response(response, "current").expect("matching response");
        assert!(matches!(
            parsed,
            ParsedMenuResponse::RequestError(message) if message.contains("unavailable")
        ));
    }

    #[test]
    fn menu_response_keeps_a_matching_unavailable_result() {
        let response = r#"{"type":"menuResult","requestId":"current","outcome":"unavailable","message":"This Windows Shell action is no longer available.","tychoCommandId":null}"#;
        let parsed = parse_menu_response(response, "current").expect("matching response");
        assert!(matches!(
            parsed,
            ParsedMenuResponse::Result(ShellMenuResult {
                outcome: ShellMenuOutcome::Unavailable,
                tycho_command_id: None,
                ..
            })
        ));
    }

    #[test]
    fn menu_response_keeps_a_matching_tycho_command_id() {
        let response = r#"{"type":"menuResult","requestId":"current","outcome":"tychoCommand","message":null,"tychoCommandId":"tycho.open"}"#;
        let parsed = parse_menu_response(response, "current").expect("matching response");
        assert!(matches!(
            parsed,
            ParsedMenuResponse::Result(ShellMenuResult {
                outcome: ShellMenuOutcome::TychoCommand,
                tycho_command_id: Some(command_id),
                ..
            }) if command_id == "tycho.open"
        ));
    }

    #[test]
    fn menu_response_rejects_tycho_command_without_an_id() {
        let response = r#"{"type":"menuResult","requestId":"current","outcome":"tychoCommand","message":null,"tychoCommandId":null}"#;
        let error = parse_menu_response(response, "current").unwrap_err();
        assert!(error.contains("malformed Tycho command"), "{error}");
    }

    #[test]
    fn menu_description_rejects_a_stale_request_id() {
        let response = r#"{"type":"menuDescription","requestId":"old","items":[],"requiresNativeFallback":true}"#;
        let error = parse_menu_description_response(response, "current").unwrap_err();
        assert!(error.contains("stale"), "{error}");
    }

    #[test]
    fn menu_description_keeps_matching_request_errors_nonfatal() {
        let response =
            r#"{"type":"error","requestId":"current","message":"selected path is unavailable"}"#;
        let parsed =
            parse_menu_description_response(response, "current").expect("matching response");
        assert!(matches!(
            parsed,
            ParsedMenuDescriptionResponse::RequestError(message) if message.contains("unavailable")
        ));
    }

    #[test]
    fn menu_description_rejects_control_characters() {
        let response = r#"{"type":"menuDescription","requestId":"current","items":[{"commandOffset":0,"title":"Open\nNow","enabled":true,"checked":false}],"requiresNativeFallback":true}"#;
        let error = parse_menu_description_response(response, "current").unwrap_err();
        assert!(error.contains("unsafe"), "{error}");
    }

    #[test]
    fn menu_description_keeps_a_matching_safe_item() {
        let response = r#"{"type":"menuDescription","requestId":"current","items":[{"commandOffset":7,"title":"Open","enabled":true,"checked":false}],"requiresNativeFallback":true}"#;
        let parsed =
            parse_menu_description_response(response, "current").expect("matching description");
        assert!(matches!(
            parsed,
            ParsedMenuDescriptionResponse::Result(HelperMenuDescription {
                items,
                requires_native_fallback: true,
            }) if matches!(items.as_slice(), [HelperMenuItemDescriptor {
                command_offset: 7,
                title,
                enabled: true,
                checked: false,
            }] if title == "Open")
        ));
    }

    #[cfg(windows)]
    #[test]
    fn shutdown_response_requires_an_acknowledgement() {
        parse_shutdown_response(r#"{"type":"shutdown"}"#).expect("shutdown acknowledgement");
        let error = parse_shutdown_response(r#"{"type":"error"}"#).unwrap_err();
        assert!(error.contains("invalid shutdown response"), "{error}");
    }

    #[test]
    fn restart_circuit_pauses_after_repeated_failures() {
        let now = std::time::Instant::now();
        let mut circuit = RestartCircuit::default();
        for _ in 0..MAX_CONSECUTIVE_FAILURES {
            assert!(circuit.allow_start(now).is_ok());
            circuit.record_failure(now);
        }

        let error = circuit.allow_start(now).unwrap_err();
        assert!(error.contains("temporarily unavailable"), "{error}");
        assert!(circuit.allow_start(now + RESTART_COOLDOWN).is_ok());
    }

    #[cfg(windows)]
    #[test]
    fn probe_reports_busy_without_waiting_for_an_active_menu() {
        let inner = std::sync::Arc::new(ShellHostInner::default());
        let _active_menu = inner.client.lock().expect("lock helper state");
        let (sender, receiver) = std::sync::mpsc::channel();
        let probe_target = inner.clone();
        std::thread::spawn(move || {
            let _ = sender.send(probe_target.probe());
        });

        let status = receiver
            .recv_timeout(Duration::from_millis(100))
            .expect("probe should not wait for the active menu");
        assert!(!status.available);
        assert!(matches!(
            status.diagnostic,
            Some(ShellHostDiagnostic {
                code: ShellHostDiagnosticCode::StateUnavailable,
                message,
            }) if message.contains("busy")
        ));
    }

    #[cfg(not(windows))]
    #[test]
    fn probe_is_unavailable_outside_windows() {
        let status = ShellHostState::default().probe();
        assert!(!status.available);
        assert!(status.message.unwrap().contains("unavailable"));
    }
}

#[cfg(windows)]
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum ShutdownResponse {
    Shutdown,
}

#[cfg(windows)]
fn parse_shutdown_response(response: &str) -> Result<(), String> {
    serde_json::from_str::<ShutdownResponse>(response)
        .map(|ShutdownResponse::Shutdown| ())
        .map_err(|error| {
            format!("Windows Shell host returned an invalid shutdown response: {error}")
        })
}
