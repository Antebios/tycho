use crate::plugin_contracts::{
    personal_init_capabilities, CallbackId, Capability, ContributionId, ContributionRegistration,
    PluginId, PredicateContext, ProcessRunRequest, ProcessRunResult, UiNotification,
    PROCESS_RUN_MAX_CALLS, PROCESS_RUN_MAX_WALL_TIME_MS,
};
use crate::process_execution::run_process_request;
use serde::Deserialize;
use serde_json::{json, Value};
#[cfg(windows)]
use std::os::windows::process::CommandExt;
use std::{
    collections::{BTreeSet, HashMap},
    io::{BufRead, BufReader, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    time::{Duration, Instant},
};
#[cfg(windows)]
use windows::Win32::System::Threading::CREATE_NO_WINDOW;

const PROTOCOL_VERSION: u32 = 2;
const RESPONSE_TIMEOUT: Duration = Duration::from_secs(2);
const INVOCATION_RESPONSE_TIMEOUT: Duration =
    Duration::from_millis(PROCESS_RUN_MAX_WALL_TIME_MS + 2_000);
const SHUTDOWN_TIMEOUT: Duration = Duration::from_millis(250);

#[derive(Clone)]
pub struct LuaHostState {
    inner: Arc<LuaHostInner>,
}

impl Default for LuaHostState {
    fn default() -> Self {
        Self {
            inner: Arc::new(LuaHostInner {
                executable: resolve_lua_host_path(),
                client: Mutex::new(None),
                invocations: Mutex::new(HashMap::new()),
            }),
        }
    }
}

impl LuaHostState {
    pub fn with_executable(executable: impl Into<PathBuf>) -> Self {
        Self {
            inner: Arc::new(LuaHostInner {
                executable: Ok(executable.into()),
                client: Mutex::new(None),
                invocations: Mutex::new(HashMap::new()),
            }),
        }
    }

    pub fn evaluate(&self, request_id: &str, script: &str) -> Result<Value, LuaHostError> {
        let mut client = self.inner.lock_client()?;
        self.inner.ensure_started(&mut client)?;
        let host = client.as_mut().ok_or_else(LuaHostError::unavailable)?;
        let response = host.request(json!({
            "type": "evaluate",
            "sessionId": host.session_id,
            "requestId": request_id,
            "script": script,
        }));
        match response {
            Ok(response) => parse_evaluation_response(&response, request_id),
            Err(error) => {
                stop_client(&mut client);
                Err(error)
            }
        }
    }

    pub fn load_personal(
        &self,
        request_id: &str,
        generation: u64,
        script: &str,
    ) -> Result<Vec<ContributionRegistration>, LuaHostError> {
        let plugin_id =
            PluginId::parse("personal.init").expect("personal Lua plugin ID must be valid");
        self.load_plugin(
            request_id,
            &plugin_id,
            generation,
            script,
            &personal_init_capabilities(),
        )
    }

    pub fn load_plugin(
        &self,
        request_id: &str,
        plugin_id: &PluginId,
        generation: u64,
        script: &str,
        capabilities: &BTreeSet<Capability>,
    ) -> Result<Vec<ContributionRegistration>, LuaHostError> {
        let mut client = self.inner.lock_client()?;
        self.inner.ensure_started(&mut client)?;
        let host = client.as_mut().ok_or_else(LuaHostError::unavailable)?;
        let response = host.request(json!({
            "type": "load",
            "sessionId": host.session_id,
            "requestId": request_id,
            "pluginId": plugin_id,
            "generation": generation,
            "script": script,
            "capabilities": capabilities,
        }));
        match response {
            Ok(response) => parse_load_response(&response, request_id),
            Err(error) => {
                stop_client(&mut client);
                Err(error)
            }
        }
    }

    pub fn invoke_personal(
        &self,
        request_id: &str,
        generation: u64,
        callback_id: &CallbackId,
        context: &PredicateContext,
    ) -> Result<Vec<UiNotification>, LuaHostError> {
        let plugin_id =
            PluginId::parse("personal.init").expect("personal Lua plugin ID must be valid");
        self.invoke_plugin(
            request_id,
            &plugin_id,
            generation,
            callback_id,
            Some(context),
            &personal_init_capabilities(),
        )
    }

    pub fn invoke_plugin(
        &self,
        request_id: &str,
        plugin_id: &PluginId,
        generation: u64,
        callback_id: &CallbackId,
        context: Option<&PredicateContext>,
        capabilities: &BTreeSet<Capability>,
    ) -> Result<Vec<UiNotification>, LuaHostError> {
        validate_invocation_id(request_id)?;
        let cancellation = Arc::new(AtomicBool::new(false));
        {
            let mut invocations = self.inner.invocations.lock().map_err(|_| LuaHostError {
                code: LuaHostErrorCode::StateUnavailable,
                message: "Lua invocation state is unavailable.".to_string(),
            })?;
            if invocations
                .insert(request_id.to_string(), cancellation.clone())
                .is_some()
            {
                return Err(LuaHostError::protocol(
                    "Lua invocation ID is already active.",
                ));
            }
        }
        let mut client = self.inner.lock_client()?;
        let response = (|| {
            self.inner.ensure_started(&mut client)?;
            let host = client.as_mut().ok_or_else(LuaHostError::unavailable)?;
            let allow_process_run = capabilities.contains(&Capability::ProcessRun);
            host.request_with_process_handler(
                json!({
                    "type": "invoke",
                    "sessionId": host.session_id,
                    "requestId": request_id,
                    "pluginId": plugin_id,
                    "generation": generation,
                    "callbackId": callback_id,
                    "context": context,
                }),
                request_id,
                allow_process_run,
                INVOCATION_RESPONSE_TIMEOUT,
                |request| {
                    run_process_request(request, cancellation.clone()).map_err(|_| {
                        LuaHostError::protocol("Lua host requested an invalid process.")
                    })
                },
            )
        })();
        if let Ok(mut invocations) = self.inner.invocations.lock() {
            invocations.remove(request_id);
        }
        match response {
            Ok(response) => parse_invocation_response(&response, request_id),
            Err(error) => {
                stop_client(&mut client);
                Err(error)
            }
        }
    }

    pub fn cancel_invocation(&self, invocation_id: &str) -> Result<bool, LuaHostError> {
        validate_invocation_id(invocation_id)?;
        let invocations = self.inner.invocations.lock().map_err(|_| LuaHostError {
            code: LuaHostErrorCode::StateUnavailable,
            message: "Lua invocation state is unavailable.".to_string(),
        })?;
        let Some(cancellation) = invocations.get(invocation_id) else {
            return Ok(false);
        };
        cancellation.store(true, Ordering::Release);
        Ok(true)
    }

    pub fn evaluate_personal_predicates(
        &self,
        request_id: &str,
        generation: u64,
        context: &PredicateContext,
        registrations: &[ContributionRegistration],
    ) -> Result<Vec<PersonalLuaPredicateState>, LuaHostError> {
        let plugin_id =
            PluginId::parse("personal.init").expect("personal Lua plugin ID must be valid");
        self.evaluate_plugin_predicates(request_id, &plugin_id, generation, context, registrations)
    }

    pub fn evaluate_plugin_predicates(
        &self,
        request_id: &str,
        plugin_id: &PluginId,
        generation: u64,
        context: &PredicateContext,
        registrations: &[ContributionRegistration],
    ) -> Result<Vec<PersonalLuaPredicateState>, LuaHostError> {
        let mut client = self.inner.lock_client()?;
        self.inner.ensure_started(&mut client)?;
        let host = client.as_mut().ok_or_else(LuaHostError::unavailable)?;
        let predicates: Vec<_> = registrations
            .iter()
            .map(|registration| {
                json!({
                    "contributionId": registration.contribution_id,
                    "visibleCallbackId": registration.visible_callback_id,
                    "enabledCallbackId": registration.enabled_callback_id,
                })
            })
            .collect();
        let response = host.request(json!({
            "type": "evaluatePredicates",
            "sessionId": host.session_id,
            "requestId": request_id,
            "pluginId": plugin_id,
            "generation": generation,
            "context": context,
            "predicates": predicates,
        }));
        match response {
            Ok(response) => parse_predicate_response(&response, request_id),
            Err(error) => {
                stop_client(&mut client);
                Err(error)
            }
        }
    }

    pub fn session_id(&self) -> Result<String, LuaHostError> {
        let mut client = self.inner.lock_client()?;
        self.inner.ensure_started(&mut client)?;
        client
            .as_ref()
            .map(|host| host.session_id.clone())
            .ok_or_else(LuaHostError::unavailable)
    }

    pub fn active_session_id(&self) -> Result<Option<String>, LuaHostError> {
        let mut client = self.inner.lock_client()?;
        let Some(host) = client.as_mut() else {
            return Ok(None);
        };
        match host.child.try_wait() {
            Ok(None) => Ok(Some(host.session_id.clone())),
            Ok(Some(_)) | Err(_) => {
                stop_client(&mut client);
                Ok(None)
            }
        }
    }

    pub fn process_id(&self) -> Result<u32, LuaHostError> {
        let mut client = self.inner.lock_client()?;
        self.inner.ensure_started(&mut client)?;
        client
            .as_ref()
            .map(|host| host.child.id())
            .ok_or_else(LuaHostError::unavailable)
    }

    pub fn shutdown(&self) {
        if let Ok(mut client) = self.inner.lock_client() {
            stop_client(&mut client);
        }
    }
}

struct LuaHostInner {
    executable: Result<PathBuf, LuaHostError>,
    client: Mutex<Option<LuaHostClient>>,
    invocations: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl LuaHostInner {
    fn lock_client(
        &self,
    ) -> Result<std::sync::MutexGuard<'_, Option<LuaHostClient>>, LuaHostError> {
        self.client.lock().map_err(|_| LuaHostError {
            code: LuaHostErrorCode::StateUnavailable,
            message: "Lua host state is unavailable.".to_string(),
        })
    }

    fn ensure_started(&self, client: &mut Option<LuaHostClient>) -> Result<(), LuaHostError> {
        if let Some(host) = client.as_mut() {
            match host.child.try_wait() {
                Ok(None) => return Ok(()),
                Ok(Some(_)) | Err(_) => stop_client(client),
            }
        }
        let executable = self.executable.as_ref().map_err(Clone::clone)?;
        *client = Some(LuaHostClient::start(executable)?);
        Ok(())
    }
}

impl Drop for LuaHostInner {
    fn drop(&mut self) {
        if let Ok(mut client) = self.client.lock() {
            stop_client(&mut client);
        }
    }
}

struct LuaHostClient {
    child: Child,
    stdin: ChildStdin,
    stdout: Option<BufReader<ChildStdout>>,
    session_id: String,
}

impl LuaHostClient {
    fn start(executable: &Path) -> Result<Self, LuaHostError> {
        let mut command = Command::new(executable);
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        #[cfg(windows)]
        command.creation_flags(CREATE_NO_WINDOW.0);

        let mut child = command.spawn().map_err(|_| LuaHostError {
            code: LuaHostErrorCode::Startup,
            message: "Could not start the Lua host.".to_string(),
        })?;
        let stdin = child.stdin.take().ok_or_else(|| LuaHostError {
            code: LuaHostErrorCode::Startup,
            message: "Lua host input is unavailable.".to_string(),
        })?;
        let stdout = child.stdout.take().ok_or_else(|| LuaHostError {
            code: LuaHostErrorCode::Startup,
            message: "Lua host output is unavailable.".to_string(),
        })?;
        let mut client = Self {
            child,
            stdin,
            stdout: Some(BufReader::new(stdout)),
            session_id: String::new(),
        };
        let negotiated_session = (|| {
            let response = client.request(json!({
                "type": "handshake",
                "protocolVersion": PROTOCOL_VERSION,
            }))?;
            let handshake: HandshakeResponse = serde_json::from_str(&response)
                .map_err(|_| LuaHostError::protocol("Lua host returned an invalid handshake."))?;
            if handshake.protocol_version != PROTOCOL_VERSION || !handshake.compatible {
                return Err(LuaHostError::protocol(
                    "Lua host uses an incompatible protocol version.",
                ));
            }
            handshake
                .session_id
                .filter(|session_id| !session_id.is_empty())
                .ok_or_else(|| LuaHostError::protocol("Lua host did not issue a session ID."))
        })();
        match negotiated_session {
            Ok(session_id) => {
                client.session_id = session_id;
                Ok(client)
            }
            Err(error) => {
                let _ = client.child.kill();
                let _ = client.child.wait();
                Err(error)
            }
        }
    }

    fn request(&mut self, request: Value) -> Result<String, LuaHostError> {
        self.request_with_process_handler(request, "", false, RESPONSE_TIMEOUT, |_| {
            unreachable!("process requests are denied before dispatch")
        })
    }

    fn request_with_process_handler<F>(
        &mut self,
        request: Value,
        expected_request_id: &str,
        allow_process_run: bool,
        timeout: Duration,
        mut handler: F,
    ) -> Result<String, LuaHostError>
    where
        F: FnMut(ProcessRunRequest) -> Result<ProcessRunResult, LuaHostError>,
    {
        serde_json::to_writer(&mut self.stdin, &request)
            .map_err(|_| LuaHostError::transport("Could not serialize a Lua host request."))?;
        self.stdin
            .write_all(b"\n")
            .and_then(|()| self.stdin.flush())
            .map_err(|_| LuaHostError::transport("Could not send a Lua host request."))?;

        let deadline = Instant::now() + timeout;
        let mut process_call_count = 0;
        loop {
            let remaining = deadline.saturating_duration_since(Instant::now());
            if remaining.is_zero() {
                let _ = self.child.kill();
                let _ = self.child.wait();
                return Err(LuaHostError {
                    code: LuaHostErrorCode::Timeout,
                    message: "Lua host did not respond before its deadline.".to_string(),
                });
            }
            let response = self.read_response(remaining)?;
            let value: Value = serde_json::from_str(&response)
                .map_err(|_| LuaHostError::protocol("Lua host returned invalid JSON."))?;
            if value.get("type").and_then(Value::as_str) != Some("processRun") {
                return Ok(response);
            }
            let message: ProcessRunMessage = serde_json::from_value(value).map_err(|_| {
                LuaHostError::protocol("Lua host returned an invalid process request.")
            })?;
            if !allow_process_run
                || message.request_id != expected_request_id
                || process_call_count >= PROCESS_RUN_MAX_CALLS
            {
                return Err(LuaHostError::protocol(
                    "Lua host requested unauthorized process access.",
                ));
            }
            process_call_count += 1;
            message.process.validate().map_err(|_| {
                LuaHostError::protocol("Lua host returned an invalid process request.")
            })?;
            let mut process = message.process;
            let process_request_id = process.request_id;
            let remaining_ms = deadline
                .saturating_duration_since(Instant::now())
                .as_millis()
                .min(u64::MAX as u128) as u64;
            process.timeout_ms =
                Some(process.timeout().as_millis().min(remaining_ms as u128) as u64);
            let result = handler(process)?;
            if result.request_id != process_request_id || result.validate().is_err() {
                return Err(LuaHostError::protocol("Process response is invalid."));
            }
            serde_json::to_writer(
                &mut self.stdin,
                &json!({
                    "type": "processRunResult",
                    "sessionId": self.session_id,
                    "requestId": message.request_id,
                    "result": result,
                }),
            )
            .map_err(|_| LuaHostError::transport("Could not serialize a process response."))?;
            self.stdin
                .write_all(b"\n")
                .and_then(|()| self.stdin.flush())
                .map_err(|_| LuaHostError::transport("Could not send a process response."))?;
        }
    }

    fn read_response(&mut self, timeout: Duration) -> Result<String, LuaHostError> {
        let stdout = self
            .stdout
            .take()
            .ok_or_else(|| LuaHostError::transport("Lua host response reader is unavailable."))?;
        let (sender, receiver) = mpsc::sync_channel(1);
        std::thread::spawn(move || {
            let mut stdout = stdout;
            let mut response = String::new();
            let result =
                stdout.read_line(&mut response).map(
                    |read| {
                        if read == 0 {
                            None
                        } else {
                            Some(response)
                        }
                    },
                );
            let _ = sender.send((result, stdout));
        });

        match receiver.recv_timeout(timeout) {
            Ok((Ok(Some(response)), stdout)) => {
                self.stdout = Some(stdout);
                Ok(response)
            }
            Ok((Ok(None), stdout)) => {
                self.stdout = Some(stdout);
                Err(LuaHostError::transport(
                    "Lua host closed its response stream.",
                ))
            }
            Ok((Err(_), stdout)) => {
                self.stdout = Some(stdout);
                Err(LuaHostError::transport(
                    "Could not read the Lua host response.",
                ))
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {
                let _ = self.child.kill();
                let _ = self.child.wait();
                Err(LuaHostError {
                    code: LuaHostErrorCode::Timeout,
                    message: "Lua host did not respond before its deadline.".to_string(),
                })
            }
            Err(mpsc::RecvTimeoutError::Disconnected) => Err(LuaHostError::transport(
                "Lua host response channel closed unexpectedly.",
            )),
        }
    }

    fn shutdown(&mut self) -> Result<(), LuaHostError> {
        let response = self.request(json!({ "type": "shutdown" }))?;
        let response: ShutdownResponse = serde_json::from_str(&response).map_err(|_| {
            LuaHostError::protocol("Lua host returned an invalid shutdown response.")
        })?;
        if !matches!(response, ShutdownResponse::Shutdown) {
            return Err(LuaHostError::protocol(
                "Lua host did not acknowledge shutdown.",
            ));
        }
        let deadline = Instant::now() + SHUTDOWN_TIMEOUT;
        loop {
            match self.child.try_wait() {
                Ok(Some(_)) => return Ok(()),
                Ok(None) if Instant::now() < deadline => {
                    std::thread::sleep(Duration::from_millis(10));
                }
                Ok(None) => {
                    return Err(LuaHostError::transport(
                        "Lua host did not exit after shutdown.",
                    ));
                }
                Err(_) => {
                    return Err(LuaHostError::transport(
                        "Could not observe Lua host shutdown.",
                    ));
                }
            }
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProcessRunMessage {
    request_id: String,
    process: ProcessRunRequest,
}

fn validate_invocation_id(invocation_id: &str) -> Result<(), LuaHostError> {
    if invocation_id.is_empty()
        || invocation_id.len() > 128
        || !invocation_id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'))
    {
        return Err(LuaHostError::protocol("Lua invocation ID is invalid."));
    }
    Ok(())
}

fn stop_client(client: &mut Option<LuaHostClient>) {
    if let Some(mut host) = client.take() {
        if host.shutdown().is_err() {
            let _ = host.child.kill();
        }
        let _ = host.child.wait();
    }
}

fn resolve_lua_host_path() -> Result<PathBuf, LuaHostError> {
    let executable = std::env::current_exe().map_err(|_| LuaHostError {
        code: LuaHostErrorCode::Startup,
        message: "Could not resolve the Tycho executable path.".to_string(),
    })?;
    let directory = executable.parent().ok_or_else(|| LuaHostError {
        code: LuaHostErrorCode::Startup,
        message: "Tycho executable has no containing directory.".to_string(),
    })?;
    let filename = if cfg!(windows) {
        "tycho-lua-host.exe"
    } else {
        "tycho-lua-host"
    };
    let helper = directory.join(filename);
    if helper.is_file() {
        Ok(helper)
    } else {
        Err(LuaHostError {
            code: LuaHostErrorCode::Startup,
            message: "Lua host executable is unavailable.".to_string(),
        })
    }
}

fn parse_evaluation_response(response: &str, request_id: &str) -> Result<Value, LuaHostError> {
    let response: EvaluationResponse = serde_json::from_str(response)
        .map_err(|_| LuaHostError::protocol("Lua host returned an invalid response."))?;
    match response {
        EvaluationResponse::Evaluation {
            request_id: response_id,
            value,
        } if response_id == request_id => Ok(value),
        EvaluationResponse::Error {
            request_id: response_id,
            code,
            message,
        } if response_id.as_deref() == Some(request_id) => Err(LuaHostError {
            code: LuaHostErrorCode::Evaluation,
            message: format!("{code}: {message}"),
        }),
        _ => Err(LuaHostError::protocol(
            "Lua host returned a mismatched response.",
        )),
    }
}

fn parse_load_response(
    response: &str,
    request_id: &str,
) -> Result<Vec<ContributionRegistration>, LuaHostError> {
    let response: LoadResponse = serde_json::from_str(response)
        .map_err(|_| LuaHostError::protocol("Lua host returned an invalid load response."))?;
    match response {
        LoadResponse::Loaded {
            request_id: response_id,
            registrations,
        } if response_id == request_id => {
            for registration in &registrations {
                registration.validate().map_err(|_| {
                    LuaHostError::protocol(
                        "Lua host returned an invalid contribution registration.",
                    )
                })?;
            }
            Ok(registrations)
        }
        LoadResponse::Error {
            request_id: response_id,
            code,
            message,
        } if response_id.as_deref() == Some(request_id) => Err(LuaHostError {
            code: LuaHostErrorCode::Evaluation,
            message: format!("{code}: {message}"),
        }),
        _ => Err(LuaHostError::protocol(
            "Lua host returned a mismatched load response.",
        )),
    }
}

fn parse_invocation_response(
    response: &str,
    request_id: &str,
) -> Result<Vec<UiNotification>, LuaHostError> {
    let response: InvocationResponse = serde_json::from_str(response)
        .map_err(|_| LuaHostError::protocol("Lua host returned an invalid invocation response."))?;
    match response {
        InvocationResponse::Invoked {
            request_id: response_id,
            notifications,
        } if response_id == request_id => {
            for notification in &notifications {
                notification.validate().map_err(|_| {
                    LuaHostError::protocol("Lua host returned an invalid notification.")
                })?;
            }
            Ok(notifications)
        }
        InvocationResponse::Error {
            request_id: response_id,
            code,
            message,
        } if response_id.as_deref() == Some(request_id) => Err(LuaHostError {
            code: LuaHostErrorCode::Evaluation,
            message: format!("{code}: {message}"),
        }),
        _ => Err(LuaHostError::protocol(
            "Lua host returned a mismatched invocation response.",
        )),
    }
}

fn parse_predicate_response(
    response: &str,
    request_id: &str,
) -> Result<Vec<PersonalLuaPredicateState>, LuaHostError> {
    let response: PredicateResponse = serde_json::from_str(response)
        .map_err(|_| LuaHostError::protocol("Lua host returned an invalid predicate response."))?;
    match response {
        PredicateResponse::PredicatesEvaluated {
            request_id: response_id,
            states,
        } if response_id == request_id => Ok(states),
        PredicateResponse::Error {
            request_id: response_id,
            code,
            message,
        } if response_id.as_deref() == Some(request_id) => Err(LuaHostError {
            code: LuaHostErrorCode::Evaluation,
            message: format!("{code}: {message}"),
        }),
        _ => Err(LuaHostError::protocol(
            "Lua host returned a mismatched predicate response.",
        )),
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct HandshakeResponse {
    protocol_version: u32,
    compatible: bool,
    session_id: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum EvaluationResponse {
    Evaluation {
        request_id: String,
        value: Value,
    },
    Error {
        request_id: Option<String>,
        code: String,
        message: String,
    },
}

#[derive(Debug, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum LoadResponse {
    Loaded {
        request_id: String,
        registrations: Vec<ContributionRegistration>,
    },
    Error {
        request_id: Option<String>,
        code: String,
        message: String,
    },
}

#[derive(Debug, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum InvocationResponse {
    Invoked {
        request_id: String,
        notifications: Vec<UiNotification>,
    },
    Error {
        request_id: Option<String>,
        code: String,
        message: String,
    },
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalLuaPredicateState {
    pub contribution_id: ContributionId,
    pub visible: bool,
    pub enabled: bool,
}

#[derive(Debug, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum PredicateResponse {
    PredicatesEvaluated {
        request_id: String,
        states: Vec<PersonalLuaPredicateState>,
    },
    Error {
        request_id: Option<String>,
        code: String,
        message: String,
    },
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum ShutdownResponse {
    Shutdown,
    Error,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum LuaHostErrorCode {
    Evaluation,
    Protocol,
    Startup,
    StateUnavailable,
    Timeout,
    Transport,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LuaHostError {
    pub code: LuaHostErrorCode,
    pub message: String,
}

impl LuaHostError {
    fn unavailable() -> Self {
        Self {
            code: LuaHostErrorCode::StateUnavailable,
            message: "Lua host is unavailable.".to_string(),
        }
    }

    fn protocol(message: &str) -> Self {
        Self {
            code: LuaHostErrorCode::Protocol,
            message: message.to_string(),
        }
    }

    fn transport(message: &str) -> Self {
        Self {
            code: LuaHostErrorCode::Transport,
            message: message.to_string(),
        }
    }
}
