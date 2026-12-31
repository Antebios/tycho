use crate::plugin_contracts::ContributionId;
use serde::{de::Error as _, Deserialize, Deserializer, Serialize};
use std::{collections::BTreeSet, fmt};

pub const TOOLBAR_SCHEMA_VERSION: u32 = 2;
pub const MAX_MENU_DEPTH: usize = 3;
pub const MAX_TOOLBAR_ITEMS: usize = 256;
const MAX_IDENTIFIER_BYTES: usize = 128;
const MAX_LABEL_BYTES: usize = 256;
const MAX_PATH_BYTES: usize = 32 * 1024;
pub(crate) const MAX_ARGUMENTS: usize = 128;
const MAX_TEMPLATE_BYTES: usize = 4 * 1024;

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolbarConfiguration {
    pub schema_version: u32,
    pub enabled: bool,
    pub display_mode: ToolbarDisplayMode,
    pub items: Vec<ToolbarItem>,
}

impl ToolbarConfiguration {
    pub fn validate(&self) -> Result<(), ToolbarContractError> {
        self.validate_with_limit(MAX_TOOLBAR_ITEMS)
    }

    pub(crate) fn validate_with_limit(&self, limit: usize) -> Result<(), ToolbarContractError> {
        if !matches!(self.schema_version, 1 | TOOLBAR_SCHEMA_VERSION) {
            return Err(ToolbarContractError::UnsupportedSchemaVersion);
        }
        validate_items(
            &self.items,
            0,
            &mut BTreeSet::new(),
            limit,
            self.schema_version,
        )
    }
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ToolbarDisplayMode {
    IconOnly,
    IconAndLabel,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ToolbarItem {
    Button {
        id: ToolbarItemId,
        label: String,
        icon: Option<String>,
        enabled: bool,
        action: ToolbarAction,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        shortcut: Option<String>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        bindings: Vec<ToolbarBinding>,
    },
    Menu {
        id: ToolbarItemId,
        label: String,
        icon: Option<String>,
        enabled: bool,
        children: Vec<ToolbarItem>,
    },
    Separator {
        id: ToolbarItemId,
    },
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct ToolbarBinding {
    pub slot: ToolbarSlot,
    pub action: ToolbarAction,
}

/// The same canonical wire value is used by profiles, invocations and local trust.
#[derive(Clone, Debug, Deserialize, Eq, Hash, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(try_from = "String")]
pub struct ToolbarSlot(String);

impl Default for ToolbarSlot {
    fn default() -> Self {
        Self("primary".to_string())
    }
}

impl ToolbarSlot {
    pub fn is_primary(&self) -> bool {
        self.0 == "primary"
    }
}

impl TryFrom<String> for ToolbarSlot {
    type Error = &'static str;

    fn try_from(value: String) -> Result<Self, Self::Error> {
        let mut parts = value.split('+');
        let mut modifiers = ["control", "alt", "shift", "meta"].into_iter();
        if !matches!(parts.next(), Some("primary" | "middle"))
            || !parts.all(|part| modifiers.any(|modifier| modifier == part))
        {
            return Err("invalid toolbar gesture slot");
        }
        Ok(Self(value))
    }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ToolbarAction {
    Folder {
        path: String,
    },
    Document {
        path: String,
    },
    TychoCommand {
        command_id: String,
    },
    Executable {
        executables: PlatformExecutables,
        arguments: Vec<String>,
        working_directory: Option<String>,
        /// ADR-027 Pane Action Bar amendment; absent in older configurations.
        #[serde(default)]
        launch: LaunchMode,
    },
    PluginCommand {
        command_id: ContributionId,
    },
}

/// How an executable action runs (ADR-027 Pane Action Bar amendment).
#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, Hash, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum LaunchMode {
    /// Waits for exit inside Tycho's job object or process group, with a timeout.
    #[default]
    Contained,
    /// Starts a tool that keeps running, such as Beyond Compare.
    Detached,
}

#[derive(Clone, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformExecutables {
    pub windows: Option<String>,
    pub linux: Option<String>,
    pub macos: Option<String>,
}

impl PlatformExecutables {
    fn validate(&self) -> Result<(), ToolbarContractError> {
        let paths = [
            self.windows.as_deref(),
            self.linux.as_deref(),
            self.macos.as_deref(),
        ];
        if paths.iter().all(|path| path.is_none()) {
            return Err(ToolbarContractError::MissingExecutable);
        }
        if paths.iter().flatten().any(|path| {
            path.is_empty() || path.len() > MAX_PATH_BYTES || path.chars().any(char::is_control)
        }) {
            return Err(ToolbarContractError::InvalidExecutable);
        }
        Ok(())
    }
}

#[derive(Clone, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(transparent)]
pub struct ToolbarItemId(String);

impl ToolbarItemId {
    pub fn parse(value: impl Into<String>) -> Result<Self, ToolbarContractError> {
        let value = value.into();
        if value.is_empty()
            || value.len() > MAX_IDENTIFIER_BYTES
            || !value
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
        {
            return Err(ToolbarContractError::InvalidIdentifier);
        }
        Ok(Self(value))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for ToolbarItemId {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        Self::parse(String::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum TemplateCardinality {
    Scalar,
    List,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum TemplateVariable {
    ActivePath,
    SourcePath,
    TargetPath,
    SelectedPath,
    SelectedPaths,
    SelectedName,
    SelectedNames,
    SelectionCount,
    WorkspaceName,
    ModifierKeys,
    LeftPath,
    RightPath,
    OtherSelectedPath,
    OtherSelectedPaths,
    LeftSelectedPaths,
    RightSelectedPaths,
}

impl TemplateVariable {
    pub fn cardinality(self) -> TemplateCardinality {
        match self {
            Self::SelectedPaths
            | Self::SelectedNames
            | Self::ModifierKeys
            | Self::OtherSelectedPaths
            | Self::LeftSelectedPaths
            | Self::RightSelectedPaths => TemplateCardinality::List,
            _ => TemplateCardinality::Scalar,
        }
    }

    fn parse(value: &str) -> Result<Self, TemplateError> {
        match value {
            "activePath" => Ok(Self::ActivePath),
            "sourcePath" => Ok(Self::SourcePath),
            "targetPath" => Ok(Self::TargetPath),
            "selectedPath" => Ok(Self::SelectedPath),
            "selectedPaths" => Ok(Self::SelectedPaths),
            "selectedName" => Ok(Self::SelectedName),
            "selectedNames" => Ok(Self::SelectedNames),
            "selectionCount" => Ok(Self::SelectionCount),
            "workspaceName" => Ok(Self::WorkspaceName),
            "modifierKeys" => Ok(Self::ModifierKeys),
            "leftPath" => Ok(Self::LeftPath),
            "rightPath" => Ok(Self::RightPath),
            "otherSelectedPath" => Ok(Self::OtherSelectedPath),
            "otherSelectedPaths" => Ok(Self::OtherSelectedPaths),
            "leftSelectedPaths" => Ok(Self::LeftSelectedPaths),
            "rightSelectedPaths" => Ok(Self::RightSelectedPaths),
            _ => Err(TemplateError::UnknownVariable),
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum TemplateSegment {
    Literal(String),
    Variable {
        variable: TemplateVariable,
        fallback: Option<String>,
    },
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ParsedTemplate {
    pub segments: Vec<TemplateSegment>,
    pub cardinality: TemplateCardinality,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolbarActionContext {
    pub active_path: String,
    pub source_path: String,
    pub target_path: Option<String>,
    pub selected_paths: Vec<String>,
    pub workspace_name: String,
    pub modifier_keys: Vec<String>,
    /// Both panes while the view is split; two-pane variables need it.
    #[serde(default)]
    pub split: Option<SplitPaneContext>,
}

/// Left (top) and right (bottom) panes by position (ADR-027 two-pane context).
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SplitPaneContext {
    pub left_path: String,
    pub right_path: String,
    pub left_selected_paths: Vec<String>,
    pub right_selected_paths: Vec<String>,
    /// The pane with focus; the other side supplies the `other…` variables.
    pub focused: PaneSide,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PaneSide {
    Left,
    Right,
}

impl SplitPaneContext {
    pub fn other_selected_paths(&self) -> &[String] {
        match self.focused {
            PaneSide::Left => &self.right_selected_paths,
            PaneSide::Right => &self.left_selected_paths,
        }
    }
}

impl ToolbarActionContext {
    fn scalar(&self, variable: TemplateVariable) -> Option<String> {
        let split = self.split.as_ref();
        match variable {
            TemplateVariable::ActivePath => Some(self.active_path.clone()),
            TemplateVariable::SourcePath => Some(self.source_path.clone()),
            TemplateVariable::TargetPath => self.target_path.clone(),
            TemplateVariable::SelectedPath => self.selected_paths.first().cloned(),
            TemplateVariable::SelectedName => self.selected_names().into_iter().next(),
            TemplateVariable::SelectionCount => Some(self.selected_paths.len().to_string()),
            TemplateVariable::WorkspaceName => Some(self.workspace_name.clone()),
            TemplateVariable::LeftPath => split.map(|split| split.left_path.clone()),
            TemplateVariable::RightPath => split.map(|split| split.right_path.clone()),
            TemplateVariable::OtherSelectedPath => {
                split.and_then(|split| split.other_selected_paths().first().cloned())
            }
            TemplateVariable::SelectedPaths
            | TemplateVariable::SelectedNames
            | TemplateVariable::ModifierKeys
            | TemplateVariable::OtherSelectedPaths
            | TemplateVariable::LeftSelectedPaths
            | TemplateVariable::RightSelectedPaths => None,
        }
    }

    /// `None` means unavailable: two-pane lists need a split view.
    fn list(&self, variable: TemplateVariable) -> Option<Vec<String>> {
        let split = self.split.as_ref();
        match variable {
            TemplateVariable::SelectedPaths => Some(self.selected_paths.clone()),
            TemplateVariable::SelectedNames => Some(self.selected_names()),
            TemplateVariable::ModifierKeys => Some(self.modifier_keys.clone()),
            TemplateVariable::OtherSelectedPaths => {
                split.map(|split| split.other_selected_paths().to_vec())
            }
            TemplateVariable::LeftSelectedPaths => {
                split.map(|split| split.left_selected_paths.clone())
            }
            TemplateVariable::RightSelectedPaths => {
                split.map(|split| split.right_selected_paths.clone())
            }
            _ => None,
        }
    }

    fn selected_names(&self) -> Vec<String> {
        self.selected_paths
            .iter()
            .filter_map(|path| {
                std::path::Path::new(path)
                    .file_name()
                    .map(|name| name.to_string_lossy().into_owned())
            })
            .collect()
    }
}

pub fn expand_argument_template(
    source: &str,
    context: &ToolbarActionContext,
) -> Result<Vec<String>, TemplateExpansionError> {
    let parsed = parse_template(source).map_err(TemplateExpansionError::InvalidTemplate)?;
    if parsed.cardinality == TemplateCardinality::List {
        let TemplateSegment::Variable { variable, .. } = parsed
            .segments
            .first()
            .expect("list templates contain one variable")
        else {
            unreachable!("list templates contain one variable");
        };
        return context
            .list(*variable)
            .ok_or(TemplateExpansionError::MissingValue(*variable));
    }
    Ok(vec![expand_scalar_segments(&parsed.segments, context)?])
}

pub fn expand_scalar_template(
    source: &str,
    context: &ToolbarActionContext,
) -> Result<String, TemplateExpansionError> {
    let parsed = parse_template(source).map_err(TemplateExpansionError::InvalidTemplate)?;
    if parsed.cardinality != TemplateCardinality::Scalar {
        return Err(TemplateExpansionError::ListInScalar);
    }
    expand_scalar_segments(&parsed.segments, context)
}

fn expand_scalar_segments(
    segments: &[TemplateSegment],
    context: &ToolbarActionContext,
) -> Result<String, TemplateExpansionError> {
    let mut expanded = String::new();
    for segment in segments {
        match segment {
            TemplateSegment::Literal(value) => expanded.push_str(value),
            TemplateSegment::Variable { variable, fallback } => {
                let value = context
                    .scalar(*variable)
                    .or_else(|| fallback.clone())
                    .ok_or(TemplateExpansionError::MissingValue(*variable))?;
                expanded.push_str(&value);
            }
        }
    }
    Ok(expanded)
}

pub fn parse_template(source: &str) -> Result<ParsedTemplate, TemplateError> {
    if source.len() > MAX_TEMPLATE_BYTES {
        return Err(TemplateError::TooLong);
    }

    let mut segments = Vec::new();
    let mut literal = String::new();
    let mut cursor = 0;
    while cursor < source.len() {
        let remaining = &source[cursor..];
        if remaining.starts_with("$${") {
            literal.push_str("${");
            cursor += 3;
            continue;
        }
        if let Some(expression_source) = remaining.strip_prefix("${") {
            push_literal(&mut segments, &mut literal);
            let closing = expression_source
                .find('}')
                .ok_or(TemplateError::UnclosedVariable)?;
            let expression = &expression_source[..closing];
            let (name, fallback) = match expression.split_once(":-") {
                Some((_name, "")) => return Err(TemplateError::EmptyFallback),
                Some((name, fallback)) => (name, Some(fallback.to_string())),
                None => (expression, None),
            };
            let variable = TemplateVariable::parse(name)?;
            if variable.cardinality() == TemplateCardinality::List && fallback.is_some() {
                return Err(TemplateError::ListFallback);
            }
            segments.push(TemplateSegment::Variable { variable, fallback });
            cursor += 2 + closing + 1;
            continue;
        }

        let character = remaining.chars().next().expect("cursor is in bounds");
        literal.push(character);
        cursor += character.len_utf8();
    }
    push_literal(&mut segments, &mut literal);

    let list_variable = segments.iter().any(|segment| {
        matches!(
            segment,
            TemplateSegment::Variable { variable, .. }
                if variable.cardinality() == TemplateCardinality::List
        )
    });
    if list_variable {
        if segments.len() != 1 {
            return Err(TemplateError::EmbeddedList);
        }
        Ok(ParsedTemplate {
            segments,
            cardinality: TemplateCardinality::List,
        })
    } else {
        Ok(ParsedTemplate {
            segments,
            cardinality: TemplateCardinality::Scalar,
        })
    }
}

fn push_literal(segments: &mut Vec<TemplateSegment>, literal: &mut String) {
    if !literal.is_empty() {
        segments.push(TemplateSegment::Literal(std::mem::take(literal)));
    }
}

fn validate_items(
    items: &[ToolbarItem],
    menu_depth: usize,
    item_ids: &mut BTreeSet<ToolbarItemId>,
    limit: usize,
    version: u32,
) -> Result<(), ToolbarContractError> {
    for item in items {
        if item_ids.len() >= limit {
            return Err(ToolbarContractError::TooManyItems);
        }
        let id = match item {
            ToolbarItem::Button { id, .. }
            | ToolbarItem::Menu { id, .. }
            | ToolbarItem::Separator { id } => id,
        };
        if !item_ids.insert(id.clone()) {
            return Err(ToolbarContractError::DuplicateItemId);
        }

        match item {
            ToolbarItem::Button {
                label,
                icon,
                action,
                bindings,
                ..
            } => {
                validate_label(label)?;
                validate_icon(icon.as_deref())?;
                validate_action(action, version)?;
                if version == 1 && !bindings.is_empty() {
                    return Err(ToolbarContractError::UnsupportedSchemaVersion);
                }
                let mut slots = BTreeSet::new();
                for binding in bindings {
                    if binding.slot.is_primary() || !slots.insert(&binding.slot) {
                        return Err(ToolbarContractError::DuplicateSlot);
                    }
                    validate_action(&binding.action, version)?;
                }
            }
            ToolbarItem::Menu {
                label,
                icon,
                children,
                ..
            } => {
                validate_label(label)?;
                validate_icon(icon.as_deref())?;
                let child_depth = menu_depth + 1;
                if child_depth > MAX_MENU_DEPTH {
                    return Err(ToolbarContractError::MenuTooDeep);
                }
                validate_items(children, child_depth, item_ids, limit, version)?;
            }
            ToolbarItem::Separator { .. } => {}
        }
    }
    Ok(())
}

fn validate_label(label: &str) -> Result<(), ToolbarContractError> {
    if label.is_empty() || label.len() > MAX_LABEL_BYTES || label.chars().any(char::is_control) {
        Err(ToolbarContractError::InvalidLabel)
    } else {
        Ok(())
    }
}

fn validate_icon(icon: Option<&str>) -> Result<(), ToolbarContractError> {
    if icon.is_some_and(|value| {
        value.is_empty()
            || value.len() > MAX_IDENTIFIER_BYTES
            || !value
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
    }) {
        Err(ToolbarContractError::InvalidIcon)
    } else {
        Ok(())
    }
}

/// Profiles may carry paths from another OS. Check the native path on use.
pub(crate) fn valid_target_path(path: &str) -> bool {
    let bytes = path.as_bytes();
    path.len() <= MAX_PATH_BYTES
        && !path.chars().any(char::is_control)
        && ((path.starts_with('/') && !path.starts_with("//"))
            || (matches!(bytes, [b'a'..=b'z' | b'A'..=b'Z', b':', b'/' | b'\\', ..])
                && !path[2..].contains(':')))
}

fn validate_action(action: &ToolbarAction, version: u32) -> Result<(), ToolbarContractError> {
    match action {
        ToolbarAction::Folder { path } | ToolbarAction::Document { path } => {
            if version == 1 {
                return Err(ToolbarContractError::UnsupportedSchemaVersion);
            }
            if !valid_target_path(path) {
                return Err(ToolbarContractError::InvalidTarget);
            }
        }
        ToolbarAction::TychoCommand { command_id } => {
            if command_id.is_empty()
                || command_id.len() > MAX_IDENTIFIER_BYTES
                || !command_id
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'))
            {
                return Err(ToolbarContractError::InvalidCommandId);
            }
        }
        ToolbarAction::Executable {
            executables,
            arguments,
            working_directory,
            ..
        } => {
            executables.validate()?;
            if arguments.len() > MAX_ARGUMENTS {
                return Err(ToolbarContractError::TooManyArguments);
            }
            for argument in arguments {
                parse_template(argument).map_err(ToolbarContractError::InvalidTemplate)?;
            }
            if let Some(working_directory) = working_directory {
                let parsed = parse_template(working_directory)
                    .map_err(ToolbarContractError::InvalidTemplate)?;
                if parsed.cardinality == TemplateCardinality::List {
                    return Err(ToolbarContractError::ListWorkingDirectory);
                }
            }
        }
        ToolbarAction::PluginCommand { .. } => {}
    }
    Ok(())
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum TemplateError {
    EmptyFallback,
    EmbeddedList,
    ListFallback,
    TooLong,
    UnclosedVariable,
    UnknownVariable,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum TemplateExpansionError {
    InvalidTemplate(TemplateError),
    ListInScalar,
    MissingValue(TemplateVariable),
}

impl fmt::Display for TemplateExpansionError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidTemplate(error) => error.fmt(formatter),
            Self::ListInScalar => formatter.write_str("list variables cannot be used here"),
            Self::MissingValue(_) => {
                formatter.write_str("a required template value is unavailable")
            }
        }
    }
}

impl fmt::Display for TemplateError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::EmptyFallback => "template fallback must not be empty",
            Self::EmbeddedList => "list variables must occupy a complete argument",
            Self::ListFallback => "list variables do not support scalar fallbacks",
            Self::TooLong => "template exceeds its length limit",
            Self::UnclosedVariable => "template variable is not closed",
            Self::UnknownVariable => "template variable is unknown",
        };
        formatter.write_str(message)
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ToolbarContractError {
    DuplicateItemId,
    DuplicateSlot,
    InvalidCommandId,
    InvalidExecutable,
    InvalidIcon,
    InvalidIdentifier,
    InvalidLabel,
    InvalidTarget,
    InvalidTemplate(TemplateError),
    ListWorkingDirectory,
    MenuTooDeep,
    MissingExecutable,
    TooManyArguments,
    TooManyItems,
    UnsupportedSchemaVersion,
}

impl fmt::Display for ToolbarContractError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::DuplicateItemId => "toolbar item IDs must be unique",
            Self::DuplicateSlot => "toolbar gesture slots must be unique; primary is reserved",
            Self::InvalidCommandId => "toolbar command ID is invalid",
            Self::InvalidExecutable => "toolbar executable path is invalid",
            Self::InvalidIcon => "toolbar icon ID is invalid",
            Self::InvalidIdentifier => "toolbar item ID is invalid",
            Self::InvalidLabel => "toolbar label is invalid",
            Self::InvalidTarget => "toolbar target must be an absolute local path",
            Self::InvalidTemplate(error) => return error.fmt(formatter),
            Self::ListWorkingDirectory => "working directory templates must be scalar",
            Self::MenuTooDeep => "toolbar menu exceeds the nesting limit",
            Self::MissingExecutable => "toolbar executable action has no platform target",
            Self::TooManyArguments => "toolbar executable action has too many arguments",
            Self::TooManyItems => "toolbar exceeds the item limit",
            Self::UnsupportedSchemaVersion => "toolbar schema version is unsupported",
        };
        formatter.write_str(message)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn id(value: &str) -> ToolbarItemId {
        ToolbarItemId::parse(value).unwrap()
    }

    fn command_button(value: &str) -> ToolbarItem {
        ToolbarItem::Button {
            id: id(value),
            label: "Copy".to_string(),
            shortcut: None,
            icon: Some("copy".to_string()),
            enabled: true,
            action: ToolbarAction::TychoCommand {
                command_id: "edit.copy".to_string(),
            },
            bindings: vec![],
        }
    }

    #[test]
    fn versioned_bindings_require_unique_canonical_non_primary_slots() {
        let mut config = serde_json::json!({
            "schemaVersion": 1, "enabled": true, "displayMode": "iconOnly",
            "items": [{"kind": "button", "id": "go", "label": "Go", "enabled": true,
                       "action": {"kind": "tychoCommand", "commandId": "edit.copy"}}]
        });
        let valid = |json: &serde_json::Value| {
            serde_json::from_value::<ToolbarConfiguration>(json.clone())
                .is_ok_and(|config| config.validate().is_ok())
        };
        assert!(valid(&config));
        config["items"][0]["bindings"] = serde_json::json!([
            {"slot":"middle", "action":{"kind":"folder", "path":"/home"}},
            {"slot":"primary+control+alt+shift+meta", "action":{"kind":"document", "path":"C:/Home/book.pdf"}}
        ]);
        assert!(!valid(&config));
        config["schemaVersion"] = 2.into();
        assert!(valid(&config));
        for slot in [
            "",
            "right",
            "primary",
            "middle",
            "middle+meta+alt",
            "primary+ctrl",
            "primary+shift+shift",
            "middle+",
        ] {
            config["items"][0]["bindings"][1]["slot"] = slot.into();
            assert!(!valid(&config), "{slot}");
        }
        config["items"][0]["bindings"][1]["slot"] = "middle+alt+meta".into();
        assert!(valid(&config));
        config["items"][0]["bindings"][1]["action"]["path"] = "relative".into();
        assert!(!valid(&config));
        config["items"][0]["bindings"][1]["action"] = serde_json::json!({
            "kind": "executable", "executables": {"linux": "/tool"}, "arguments": ["${bad}"]
        });
        assert!(!valid(&config));
    }

    #[test]
    fn validates_a_recursive_versioned_toolbar() {
        let config = ToolbarConfiguration {
            schema_version: TOOLBAR_SCHEMA_VERSION,
            enabled: true,
            display_mode: ToolbarDisplayMode::IconOnly,
            items: vec![ToolbarItem::Menu {
                id: id("files"),
                label: "Files".to_string(),
                icon: Some("files".to_string()),
                enabled: true,
                children: vec![command_button("copy")],
            }],
        };

        assert_eq!(config.validate(), Ok(()));
        assert_eq!(
            serde_json::to_value(config).unwrap()["items"][0]["kind"],
            "menu"
        );
    }

    #[test]
    fn rejects_duplicate_ids_and_excessive_menu_depth() {
        let duplicate = ToolbarConfiguration {
            schema_version: TOOLBAR_SCHEMA_VERSION,
            enabled: true,
            display_mode: ToolbarDisplayMode::IconOnly,
            items: vec![command_button("copy"), command_button("copy")],
        };
        assert_eq!(
            duplicate.validate(),
            Err(ToolbarContractError::DuplicateItemId)
        );

        let mut nested = command_button("leaf");
        for depth in (1..=MAX_MENU_DEPTH + 1).rev() {
            nested = ToolbarItem::Menu {
                id: id(&format!("menu-{depth}")),
                label: format!("Menu {depth}"),
                icon: None,
                enabled: true,
                children: vec![nested],
            };
        }
        let too_deep = ToolbarConfiguration {
            schema_version: TOOLBAR_SCHEMA_VERSION,
            enabled: true,
            display_mode: ToolbarDisplayMode::IconAndLabel,
            items: vec![nested],
        };
        assert_eq!(too_deep.validate(), Err(ToolbarContractError::MenuTooDeep));
    }

    #[test]
    fn parses_scalar_fallbacks_and_literal_delimiters() {
        let parsed = parse_template("open-$${literal}-${targetPath:-C:/}").unwrap();
        assert_eq!(parsed.cardinality, TemplateCardinality::Scalar);
        assert_eq!(
            parsed.segments,
            vec![
                TemplateSegment::Literal("open-${literal}-".to_string()),
                TemplateSegment::Variable {
                    variable: TemplateVariable::TargetPath,
                    fallback: Some("C:/".to_string()),
                },
            ]
        );
    }

    fn action_context() -> ToolbarActionContext {
        ToolbarActionContext {
            active_path: "C:/Work".to_string(),
            source_path: "C:/Work".to_string(),
            target_path: None,
            selected_paths: vec![
                "C:/Work/alpha one.txt".to_string(),
                "C:/Work/beta.txt".to_string(),
            ],
            workspace_name: "Default".to_string(),
            modifier_keys: vec!["shift".to_string()],
            split: None,
        }
    }

    #[test]
    fn expands_two_pane_variables_only_in_split_view() {
        let mut context = action_context();
        assert_eq!(
            expand_argument_template("${leftPath}", &context),
            Err(TemplateExpansionError::MissingValue(
                TemplateVariable::LeftPath
            ))
        );
        assert_eq!(
            expand_argument_template("${otherSelectedPaths}", &context),
            Err(TemplateExpansionError::MissingValue(
                TemplateVariable::OtherSelectedPaths
            ))
        );
        context.split = Some(SplitPaneContext {
            left_path: "C:/Work".to_string(),
            right_path: "D:/Backup".to_string(),
            left_selected_paths: vec!["C:/Work/a.txt".to_string()],
            right_selected_paths: vec![
                "D:/Backup/b.txt".to_string(),
                "D:/Backup/c.txt".to_string(),
            ],
            focused: PaneSide::Left,
        });
        let expand = |template: &str| expand_argument_template(template, &context).unwrap();
        assert_eq!(expand("${leftPath}"), vec!["C:/Work"]);
        assert_eq!(expand("${rightPath}"), vec!["D:/Backup"]);
        assert_eq!(expand("${otherSelectedPath}"), vec!["D:/Backup/b.txt"]);
        assert_eq!(expand("${otherSelectedPaths}").len(), 2);
        assert_eq!(expand("${leftSelectedPaths}"), vec!["C:/Work/a.txt"]);
        assert_eq!(expand("${rightSelectedPaths}").len(), 2);
    }

    #[test]
    fn executable_actions_default_to_contained_launch() {
        let contained: ToolbarAction = serde_json::from_str(
            r#"{"kind":"executable","executables":{"linux":"/usr/bin/meld"},"arguments":[],"workingDirectory":null}"#,
        )
        .unwrap();
        assert!(matches!(
            contained,
            ToolbarAction::Executable {
                launch: LaunchMode::Contained,
                ..
            }
        ));
        let detached: ToolbarAction = serde_json::from_str(
            r#"{"kind":"executable","executables":{"linux":"/usr/bin/meld"},"arguments":[],"workingDirectory":null,"launch":"detached"}"#,
        )
        .unwrap();
        assert!(matches!(
            detached,
            ToolbarAction::Executable {
                launch: LaunchMode::Detached,
                ..
            }
        ));
    }

    #[test]
    fn expands_scalar_fallbacks_names_and_literal_delimiters() {
        assert_eq!(
            expand_argument_template(
                "$${target}-${targetPath:-C:/Fallback}-${selectedName}-${selectionCount}",
                &action_context(),
            )
            .unwrap(),
            vec!["${target}-C:/Fallback-alpha one.txt-2"]
        );
    }

    #[test]
    fn expands_list_variables_to_distinct_arguments() {
        assert_eq!(
            expand_argument_template("${selectedPaths}", &action_context()).unwrap(),
            vec!["C:/Work/alpha one.txt", "C:/Work/beta.txt"]
        );
        assert_eq!(
            expand_argument_template("${selectedNames}", &action_context()).unwrap(),
            vec!["alpha one.txt", "beta.txt"]
        );
    }

    #[test]
    fn rejects_missing_required_values_and_lists_in_working_directories() {
        assert!(matches!(
            expand_argument_template("${targetPath}", &action_context()),
            Err(TemplateExpansionError::MissingValue(
                TemplateVariable::TargetPath
            ))
        ));
        assert_eq!(
            expand_scalar_template("${selectedPaths}", &action_context()),
            Err(TemplateExpansionError::ListInScalar)
        );
    }

    #[test]
    fn requires_list_variables_to_fill_one_argument() {
        let list = parse_template("${selectedPaths}").unwrap();
        assert_eq!(list.cardinality, TemplateCardinality::List);
        assert_eq!(
            parse_template("--input=${selectedPaths}"),
            Err(TemplateError::EmbeddedList)
        );
        assert_eq!(
            parse_template("${selectedPaths:-none}"),
            Err(TemplateError::ListFallback)
        );
    }

    #[test]
    fn rejects_unknown_and_unclosed_variables() {
        assert_eq!(
            parse_template("${unknown}"),
            Err(TemplateError::UnknownVariable)
        );
        assert_eq!(
            parse_template("${activePath"),
            Err(TemplateError::UnclosedVariable)
        );
    }

    #[test]
    fn validates_executable_templates_without_running_them() {
        let config = ToolbarConfiguration {
            schema_version: TOOLBAR_SCHEMA_VERSION,
            enabled: true,
            display_mode: ToolbarDisplayMode::IconAndLabel,
            items: vec![ToolbarItem::Button {
                id: id("open-selected"),
                label: "Open selected".to_string(),
                shortcut: None,
                icon: None,
                enabled: true,
                bindings: vec![],
                action: ToolbarAction::Executable {
                    executables: PlatformExecutables {
                        windows: Some("C:/Tools/example.exe".to_string()),
                        ..PlatformExecutables::default()
                    },
                    arguments: vec!["${selectedPaths}".to_string()],
                    working_directory: Some("${activePath}".to_string()),
                    launch: LaunchMode::Contained,
                },
            }],
        };

        assert_eq!(config.validate(), Ok(()));
    }
}
