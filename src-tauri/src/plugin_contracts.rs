use serde::{de::Error as _, Deserialize, Deserializer, Serialize};
use std::{collections::BTreeSet, fmt};

pub const PLUGIN_API_VERSION: u32 = 1;
const MAX_IDENTIFIER_BYTES: usize = 128;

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
pub struct ContributionRegistration {
    pub api_version: u32,
    pub owner: ContributionOwner,
    pub contribution_id: ContributionId,
    pub kind: ContributionKind,
}

impl ContributionRegistration {
    pub fn validate(&self) -> Result<(), ContractError> {
        validate_api_version(self.api_version)?;
        if self.owner.generation == 0 {
            return Err(ContractError::InvalidGeneration);
        }
        Ok(())
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ContractError {
    EmptyIdentifier,
    InvalidIdentifier,
    IdentifierTooLong,
    InvalidGeneration,
    UnsupportedApiVersion,
}

impl fmt::Display for ContractError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::EmptyIdentifier => "identifier must not be empty",
            Self::InvalidIdentifier => "identifier contains unsupported characters",
            Self::IdentifierTooLong => "identifier exceeds its length limit",
            Self::InvalidGeneration => "contribution generation must be greater than zero",
            Self::UnsupportedApiVersion => "plugin API version is unsupported",
        };
        formatter.write_str(message)
    }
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
        };
        assert_eq!(
            registration.validate(),
            Err(ContractError::InvalidGeneration)
        );
    }
}
