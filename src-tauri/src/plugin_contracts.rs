use serde::{de::Error as _, Deserialize, Deserializer, Serialize};
use std::{collections::BTreeSet, fmt, path::Path, time::Duration};

pub const PLUGIN_API_VERSION: u32 = 1;
pub const LUA_SCRIPT_MAX_BYTES: usize = 256 * 1024;
pub const PROCESS_RUN_MAX_ARGUMENTS: usize = 256;
pub const PROCESS_RUN_MAX_ARGUMENT_BYTES: usize = 16 * 1024;
pub const PROCESS_RUN_MAX_ARGUMENTS_BYTES: usize = 128 * 1024;
pub const PROCESS_RUN_DEFAULT_TIMEOUT_MS: u64 = 30_000;
pub const PROCESS_RUN_MIN_TIMEOUT_MS: u64 = 100;
pub const PROCESS_RUN_MAX_TIMEOUT_MS: u64 = 5 * 60 * 1_000;
pub const PROCESS_RUN_MAX_CALLS: usize = 8;
pub const PROCESS_RUN_MAX_WALL_TIME_MS: u64 = 5 * 60 * 1_000;
const MAX_IDENTIFIER_BYTES: usize = 128;
const MAX_LABEL_BYTES: usize = 256;
const MAX_NOTIFICATION_MESSAGE_BYTES: usize = 512;

#[derive(Clone, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(transparent)]
pub struct PluginId(String);

impl PluginId {
    pub fn parse(value: impl Into<String>) -> Result<Self, ContractError> {
        parse_identifier(value.into(), "plugin ID").map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for PluginId {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        Self::parse(String::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

#[derive(Clone, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(transparent)]
pub struct ContributionId(String);

impl ContributionId {
    pub fn parse(value: impl Into<String>) -> Result<Self, ContractError> {
        parse_identifier(value.into(), "contribution ID").map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for ContributionId {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        Self::parse(String::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

#[derive(Clone, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(transparent)]
pub struct CallbackId(String);

impl CallbackId {
    pub fn parse(value: impl Into<String>) -> Result<Self, ContractError> {
        parse_identifier(value.into(), "callback ID").map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for CallbackId {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        Self::parse(String::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Capability {
    CommandsRegister,
    EventsSubscribe,
    FilesystemRead,
    FilesystemWrite,
    GitRead,
    ProcessRun,
    SelectionRead,
    ToolbarRegister,
    UiNotify,
    WorkspaceRead,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum NotificationLevel {
    Info,
    Success,
    Warning,
    Error,
}

impl NotificationLevel {
    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "info" => Some(Self::Info),
            "success" => Some(Self::Success),
            "warning" => Some(Self::Warning),
            "error" => Some(Self::Error),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UiNotification {
    pub message: String,
    pub level: NotificationLevel,
}

impl UiNotification {
    pub fn validate(&self) -> Result<(), ContractError> {
        if self.message.is_empty()
            || self.message.len() > MAX_NOTIFICATION_MESSAGE_BYTES
            || self.message.chars().any(char::is_control)
        {
            return Err(ContractError::InvalidNotification);
        }
        Ok(())
    }
}

pub fn personal_init_capabilities() -> BTreeSet<Capability> {
    BTreeSet::from([
        Capability::CommandsRegister,
        Capability::ProcessRun,
        Capability::SelectionRead,
        Capability::ToolbarRegister,
        Capability::UiNotify,
    ])
}

pub fn validate_personal_init_grant(grant: &CapabilityGrant) -> Result<(), ContractError> {
    grant.validate()?;
    if grant.plugin_id.as_str() != "personal.init"
        || grant.capabilities != personal_init_capabilities()
    {
        return Err(ContractError::UnsupportedPersonalCapability);
    }
    Ok(())
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityRequest {
    pub api_version: u32,
    pub plugin_id: PluginId,
    pub capabilities: BTreeSet<Capability>,
}

impl CapabilityRequest {
    pub fn validate(&self) -> Result<(), ContractError> {
        validate_api_version(self.api_version)
    }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityGrant {
    pub api_version: u32,
    pub plugin_id: PluginId,
    pub capabilities: BTreeSet<Capability>,
}

impl CapabilityGrant {
    pub fn validate(&self) -> Result<(), ContractError> {
        validate_api_version(self.api_version)
    }

    pub fn permits(&self, capability: Capability) -> bool {
        self.capabilities.contains(&capability)
    }
}

#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ProcessRunOutputPolicy {
    #[default]
    Discard,
    Capture,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ProcessRunOutcome {
    Completed,
    Cancelled,
    Failed,
    TimedOut,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProcessRunRequest {
    pub request_id: u64,
    pub executable: String,
    #[serde(default)]
    pub args: Vec<String>,
    #[serde(default)]
    pub cwd: Option<String>,
    #[serde(default)]
    pub output_policy: ProcessRunOutputPolicy,
    #[serde(default)]
    pub timeout_ms: Option<u64>,
}

impl ProcessRunRequest {
    pub fn validate(&self) -> Result<(), ContractError> {
        if self.request_id == 0 {
            return Err(ContractError::InvalidCapabilityRequestId);
        }
        if self.executable.is_empty()
            || self.executable.contains('\0')
            || !Path::new(&self.executable).is_absolute()
            || self
                .cwd
                .as_ref()
                .is_some_and(|cwd| cwd.contains('\0') || !Path::new(cwd).is_absolute())
        {
            return Err(ContractError::InvalidProcessPath);
        }
        if self.args.len() > PROCESS_RUN_MAX_ARGUMENTS
            || self.args.iter().any(|argument| {
                argument.len() > PROCESS_RUN_MAX_ARGUMENT_BYTES || argument.contains('\0')
            })
            || self.args.iter().map(String::len).sum::<usize>() > PROCESS_RUN_MAX_ARGUMENTS_BYTES
        {
            return Err(ContractError::InvalidProcessArguments);
        }
        Ok(())
    }

    pub fn timeout(&self) -> Duration {
        Duration::from_millis(
            self.timeout_ms
                .unwrap_or(PROCESS_RUN_DEFAULT_TIMEOUT_MS)
                .clamp(PROCESS_RUN_MIN_TIMEOUT_MS, PROCESS_RUN_MAX_TIMEOUT_MS),
        )
    }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProcessRunResult {
    pub request_id: u64,
    pub outcome: ProcessRunOutcome,
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
    pub stdout_truncated: bool,
    pub stderr_truncated: bool,
    pub message: String,
}

impl ProcessRunResult {
    pub fn validate(&self) -> Result<(), ContractError> {
        if self.request_id == 0 {
            return Err(ContractError::InvalidCapabilityRequestId);
        }
        Ok(())
    }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContributionOwner {
    pub plugin_id: PluginId,
    pub generation: u64,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ContributionKind {
    Command,
    Toolbar,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PredicateContext {
    pub revision: u64,
    pub selection_count: usize,
    pub focused_pane: FocusedPane,
    pub split_visible: bool,
    pub workspace_name: String,
    pub modifier_keys: Vec<ModifierKey>,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum FocusedPane {
    Primary,
    Secondary,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ModifierKey {
    Control,
    Alt,
    Shift,
    Meta,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContributionDescriptor {
    pub label: String,
    pub category: Option<String>,
    pub icon: Option<String>,
}

impl ContributionDescriptor {
    pub fn validate(&self) -> Result<(), ContractError> {
        validate_display_text(&self.label)?;
        if let Some(category) = &self.category {
            validate_display_text(category)?;
        }
        if let Some(icon) = &self.icon {
            validate_icon(icon)?;
        }
        Ok(())
    }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContributionRegistration {
    pub api_version: u32,
    pub owner: ContributionOwner,
    pub contribution_id: ContributionId,
    pub kind: ContributionKind,
    pub descriptor: ContributionDescriptor,
    pub command_id: Option<ContributionId>,
    pub callback_id: CallbackId,
    #[serde(default)]
    pub visible_callback_id: Option<CallbackId>,
    #[serde(default)]
    pub enabled_callback_id: Option<CallbackId>,
}

impl ContributionRegistration {
    pub fn validate(&self) -> Result<(), ContractError> {
        validate_api_version(self.api_version)?;
        if self.owner.generation == 0 {
            return Err(ContractError::InvalidGeneration);
        }
        self.descriptor.validate()?;
        match self.kind {
            ContributionKind::Command if self.command_id.is_none() => Ok(()),
            ContributionKind::Toolbar
                if self.command_id.is_some()
                    && self.visible_callback_id.is_none()
                    && self.enabled_callback_id.is_none() =>
            {
                Ok(())
            }
            _ => Err(ContractError::InvalidContributionTarget),
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ContractError {
    EmptyIdentifier,
    InvalidIdentifier,
    IdentifierTooLong,
    InvalidDisplayText,
    InvalidNotification,
    InvalidIcon,
    InvalidContributionTarget,
    InvalidGeneration,
    InvalidCapabilityRequestId,
    InvalidProcessArguments,
    InvalidProcessPath,
    UnsupportedApiVersion,
    UnsupportedPersonalCapability,
}

impl fmt::Display for ContractError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::EmptyIdentifier => "identifier must not be empty",
            Self::InvalidIdentifier => "identifier contains unsupported characters",
            Self::IdentifierTooLong => "identifier exceeds its length limit",
            Self::InvalidDisplayText => "contribution display text is invalid",
            Self::InvalidNotification => "notification is invalid",
            Self::InvalidIcon => "contribution icon is invalid",
            Self::InvalidContributionTarget => "contribution target is invalid",
            Self::InvalidGeneration => "contribution generation must be greater than zero",
            Self::InvalidCapabilityRequestId => "capability request ID must be greater than zero",
            Self::InvalidProcessArguments => "process arguments are invalid",
            Self::InvalidProcessPath => "process paths must be absolute and valid",
            Self::UnsupportedApiVersion => "plugin API version is unsupported",
            Self::UnsupportedPersonalCapability => {
                "the personal Lua runtime requested an unsupported capability"
            }
        };
        formatter.write_str(message)
    }
}

fn validate_display_text(value: &str) -> Result<(), ContractError> {
    if value.is_empty() || value.len() > MAX_LABEL_BYTES || value.chars().any(char::is_control) {
        return Err(ContractError::InvalidDisplayText);
    }
    Ok(())
}

fn validate_icon(value: &str) -> Result<(), ContractError> {
    if value.is_empty()
        || value.len() > MAX_IDENTIFIER_BYTES
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
    {
        return Err(ContractError::InvalidIcon);
    }
    Ok(())
}

fn validate_api_version(api_version: u32) -> Result<(), ContractError> {
    if api_version == PLUGIN_API_VERSION {
        Ok(())
    } else {
        Err(ContractError::UnsupportedApiVersion)
    }
}

fn parse_identifier(value: String, _kind: &str) -> Result<String, ContractError> {
    if value.is_empty() {
        return Err(ContractError::EmptyIdentifier);
    }
    if value.len() > MAX_IDENTIFIER_BYTES {
        return Err(ContractError::IdentifierTooLong);
    }
    if !value
        .bytes()
        .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
    {
        return Err(ContractError::InvalidIdentifier);
    }
    Ok(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identifiers_are_bounded_and_portable() {
        assert_eq!(
            PluginId::parse("com.example.tools").unwrap().as_str(),
            "com.example.tools"
        );
        assert_eq!(
            PluginId::parse("../escape"),
            Err(ContractError::InvalidIdentifier)
        );
        assert_eq!(
            ContributionId::parse(""),
            Err(ContractError::EmptyIdentifier)
        );
        assert!(serde_json::from_str::<PluginId>(r#""../escape""#).is_err());
    }

    #[test]
    fn grants_are_explicit_and_versioned() {
        let grant = CapabilityGrant {
            api_version: PLUGIN_API_VERSION,
            plugin_id: PluginId::parse("com.example.tools").unwrap(),
            capabilities: BTreeSet::from([Capability::ToolbarRegister]),
        };
        assert!(grant.validate().is_ok());
        assert!(grant.permits(Capability::ToolbarRegister));
        assert!(!grant.permits(Capability::ProcessRun));
    }

    #[test]
    fn contribution_ownership_requires_a_live_generation() {
        let registration = ContributionRegistration {
            api_version: PLUGIN_API_VERSION,
            owner: ContributionOwner {
                plugin_id: PluginId::parse("com.example.tools").unwrap(),
                generation: 0,
            },
            contribution_id: ContributionId::parse("tools.open").unwrap(),
            kind: ContributionKind::Command,
            descriptor: ContributionDescriptor {
                label: "Open tools".to_string(),
                category: Some("Tools".to_string()),
                icon: Some("tools".to_string()),
            },
            command_id: None,
            callback_id: CallbackId::parse("callback.open").unwrap(),
            visible_callback_id: None,
            enabled_callback_id: None,
        };
        assert_eq!(
            registration.validate(),
            Err(ContractError::InvalidGeneration)
        );
    }

    #[test]
    fn contribution_descriptors_reject_unsafe_display_metadata() {
        let descriptor = ContributionDescriptor {
            label: "Unsafe\nlabel".to_string(),
            category: None,
            icon: Some("../icon".to_string()),
        };

        assert_eq!(
            descriptor.validate(),
            Err(ContractError::InvalidDisplayText)
        );
    }

    #[test]
    fn personal_init_grant_has_a_fixed_capability_set() {
        let grant = CapabilityGrant {
            api_version: PLUGIN_API_VERSION,
            plugin_id: PluginId::parse("personal.init").unwrap(),
            capabilities: personal_init_capabilities(),
        };
        assert!(validate_personal_init_grant(&grant).is_ok());

        let mut unsupported = grant.clone();
        unsupported.capabilities.insert(Capability::FilesystemRead);
        assert_eq!(
            validate_personal_init_grant(&unsupported),
            Err(ContractError::UnsupportedPersonalCapability)
        );
    }

    #[test]
    fn process_run_requests_require_bounded_direct_argv_and_absolute_paths() {
        let request = ProcessRunRequest {
            request_id: 1,
            executable: std::env::current_exe()
                .unwrap()
                .to_string_lossy()
                .into_owned(),
            args: vec!["--version".to_string()],
            cwd: Some(std::env::temp_dir().to_string_lossy().into_owned()),
            output_policy: ProcessRunOutputPolicy::Capture,
            timeout_ms: Some(1),
        };
        assert!(request.validate().is_ok());
        assert_eq!(
            request.timeout(),
            Duration::from_millis(PROCESS_RUN_MIN_TIMEOUT_MS)
        );

        let mut relative = request.clone();
        relative.executable = "tool".to_string();
        assert_eq!(relative.validate(), Err(ContractError::InvalidProcessPath));

        let mut too_many = request;
        too_many.args = vec![String::new(); PROCESS_RUN_MAX_ARGUMENTS + 1];
        assert_eq!(
            too_many.validate(),
            Err(ContractError::InvalidProcessArguments)
        );
    }

    #[test]
    fn process_run_results_require_correlated_request_ids() {
        let result = ProcessRunResult {
            request_id: 0,
            outcome: ProcessRunOutcome::Failed,
            exit_code: None,
            stdout: String::new(),
            stderr: String::new(),
            stdout_truncated: false,
            stderr_truncated: false,
            message: "Process failed.".to_string(),
        };
        assert_eq!(
            result.validate(),
            Err(ContractError::InvalidCapabilityRequestId)
        );
    }

    #[test]
    fn notifications_are_bounded_and_use_a_closed_level_set() {
        assert!(UiNotification {
            message: "Lua action completed.".to_string(),
            level: NotificationLevel::Success,
        }
        .validate()
        .is_ok());
        assert_eq!(NotificationLevel::parse("unexpected"), None);
        assert_eq!(
            UiNotification {
                message: "Bad\nmessage".to_string(),
                level: NotificationLevel::Info,
            }
            .validate(),
            Err(ContractError::InvalidNotification)
        );
    }
}
