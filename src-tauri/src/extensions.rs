//! Offline extension store for declarative theme contributions.
//!
//! Extensions are installed on disk under `<app_config>/extensions/<id>/` in the
//! standard VS Code *installed* layout (`package.json` at the root), so MVP3 can
//! later hand the same directory to `@codingame/monaco-vscode-api` per ADR-012.
//! Two acquisition paths converge on that layout:
//!
//! * `install_extension_from_vsix` — hardened ZIP extraction (`vsix.rs`).
//! * `install_extension_from_folder` — a copy of an already-unpacked extension.
//!
//! Both stage into a temp directory, sanitise every kept file, and only then
//! atomically rename into place — mirroring `platform_theme::install_theme_pack`.
//!
//! Only **declarative** contributions are surfaced (`iconThemes`,
//! `productIconThemes`, and color `themes`). `main` / `activationEvents` are
//! parsed and reported but never executed — running extension code is MVP3.

use serde::Serialize;
use serde_json::Value as JsonValue;
use std::{
    fs,
    path::{Component, Path, PathBuf},
    sync::OnceLock,
};
use uuid::Uuid;

use crate::vsix::{self, ExtractLimits};

/// Cap on `package.json` size. Real manifests are a few KB; this is only a
/// guard against a pathological manifest exhausting the JSON parser.
const MAX_MANIFEST_BYTES: u64 = 1024 * 1024;

/// Cap on a single file returned by `read_extension_file`. Theme JSON documents
/// are a few KB; this only guards against reading a pathologically large file
/// into a string for the webview.
const MAX_READ_FILE_BYTES: u64 = 4 * 1024 * 1024;

/// A single contributed icon or product-icon theme.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContributedIconTheme {
    id: String,
    label: String,
    /// Path to the `*icon-theme.json`, relative to the extension directory.
    path: String,
}

/// A single contributed color theme.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContributedColorTheme {
    label: String,
    ui_theme: String,
    path: String,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionContributions {
    icon_themes: Vec<ContributedIconTheme>,
    product_icon_themes: Vec<ContributedIconTheme>,
    themes: Vec<ContributedColorTheme>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledExtension {
    /// `<publisher>.<name>-<version>`; also the on-disk directory name.
    id: String,
    publisher: String,
    name: String,
    version: String,
    display_name: Option<String>,
    description: Option<String>,
    /// Absolute path to the installed extension directory (for asset URLs).
    location: String,
    /// True when the manifest declares a `main` entry point. Never executed
    /// here — surfaced so the UI can flag "contains code" extensions.
    has_main: bool,
    contributes: ExtensionContributions,
}

/// Parsed manifest fields, before an install location is known.
struct ManifestInfo {
    publisher: String,
    name: String,
    version: String,
    display_name: Option<String>,
    description: Option<String>,
    has_main: bool,
    contributes: ExtensionContributions,
}

fn extensions_dir(app_config_dir: &Path) -> PathBuf {
    app_config_dir.join("extensions")
}

/// Validate a single manifest identity segment (publisher / name / version).
/// Kept strict because these compose the on-disk directory name.
fn valid_identity_segment(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 128
        && value
            .chars()
            .next()
            .is_some_and(|first| first.is_ascii_alphanumeric())
        && value
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        && !value.contains("..")
}

/// True when a manifest-declared relative path stays inside the extension dir.
fn is_safe_relative(path: &str) -> bool {
    if path.is_empty() || path.contains('\\') {
        return false;
    }
    let candidate = Path::new(path);
    candidate.components().all(|component| {
        matches!(component, Component::Normal(_) | Component::CurDir)
    }) && candidate
        .components()
        .any(|component| matches!(component, Component::Normal(_)))
}

fn optional_string(value: &JsonValue, key: &str) -> Option<String> {
    value
        .get(key)
        .and_then(JsonValue::as_str)
        .map(str::to_string)
        .filter(|s| !s.is_empty())
}

fn parse_icon_theme_contributions(list: Option<&JsonValue>) -> Vec<ContributedIconTheme> {
    let Some(items) = list.and_then(JsonValue::as_array) else {
        return Vec::new();
    };
    items
        .iter()
        .filter_map(|item| {
            let id = item.get("id").and_then(JsonValue::as_str)?;
            let path = item.get("path").and_then(JsonValue::as_str)?;
            if !is_safe_relative(path) {
                return None;
            }
            let label = item
                .get("label")
                .and_then(JsonValue::as_str)
                .unwrap_or(id);
            Some(ContributedIconTheme {
                id: id.to_string(),
                label: label.to_string(),
                path: path.to_string(),
            })
        })
        .collect()
}

fn parse_color_theme_contributions(list: Option<&JsonValue>) -> Vec<ContributedColorTheme> {
    let Some(items) = list.and_then(JsonValue::as_array) else {
        return Vec::new();
    };
    items
        .iter()
        .filter_map(|item| {
            let path = item.get("path").and_then(JsonValue::as_str)?;
            if !is_safe_relative(path) {
                return None;
            }
            let label = item
                .get("label")
                .and_then(JsonValue::as_str)
                .unwrap_or("Theme");
            let ui_theme = item
                .get("uiTheme")
                .and_then(JsonValue::as_str)
                .unwrap_or("vs-dark");
            Some(ContributedColorTheme {
                label: label.to_string(),
                ui_theme: ui_theme.to_string(),
                path: path.to_string(),
            })
        })
        .collect()
}

fn parse_manifest(value: &JsonValue) -> Result<ManifestInfo, String> {
    let object = value
        .as_object()
        .ok_or_else(|| "package.json is not a JSON object.".to_string())?;

    let publisher = object
        .get("publisher")
        .and_then(JsonValue::as_str)
        .ok_or_else(|| "package.json is missing a 'publisher'.".to_string())?
        .to_string();
    let name = object
        .get("name")
        .and_then(JsonValue::as_str)
        .ok_or_else(|| "package.json is missing a 'name'.".to_string())?
        .to_string();
    let version = object
        .get("version")
        .and_then(JsonValue::as_str)
        .ok_or_else(|| "package.json is missing a 'version'.".to_string())?
        .to_string();

    for (field, segment) in [
        ("publisher", &publisher),
        ("name", &name),
        ("version", &version),
    ] {
        if !valid_identity_segment(segment) {
            return Err(format!("package.json has an unsafe '{field}'."));
        }
    }

    let contributes_value = object.get("contributes");
    let contributes = ExtensionContributions {
        icon_themes: parse_icon_theme_contributions(
            contributes_value.and_then(|c| c.get("iconThemes")),
        ),
        product_icon_themes: parse_icon_theme_contributions(
            contributes_value.and_then(|c| c.get("productIconThemes")),
        ),
        themes: parse_color_theme_contributions(
            contributes_value.and_then(|c| c.get("themes")),
        ),
    };

    Ok(ManifestInfo {
        publisher,
        name,
        version,
        display_name: optional_string(value, "displayName"),
        description: optional_string(value, "description"),
        has_main: object.get("main").and_then(JsonValue::as_str).is_some(),
        contributes,
    })
}

fn read_manifest(dir: &Path) -> Result<ManifestInfo, String> {
    let manifest_path = dir.join("package.json");
    let metadata = fs::metadata(&manifest_path)
        .map_err(|_| "Extension is missing package.json.".to_string())?;
    if metadata.len() > MAX_MANIFEST_BYTES {
        return Err("package.json exceeds the size limit.".to_string());
    }
    let content = fs::read_to_string(&manifest_path)
        .map_err(|error| format!("Could not read package.json: {error}"))?;
    let value: JsonValue = serde_json::from_str(&content)
        .map_err(|error| format!("Invalid package.json: {error}"))?;
    parse_manifest(&value)
}

fn build_installed(info: ManifestInfo, location: &Path) -> InstalledExtension {
    let id = format!("{}.{}-{}", info.publisher, info.name, info.version);
    InstalledExtension {
        id,
        publisher: info.publisher,
        name: info.name,
        version: info.version,
        display_name: info.display_name,
        description: info.description,
        location: location.to_string_lossy().to_string(),
        has_main: info.has_main,
        contributes: info.contributes,
    }
}

// ---------------------------------------------------------------------------
// Content sanitisation (security-critical)
// ---------------------------------------------------------------------------

fn event_handler_regex() -> &'static regex::Regex {
    static RE: OnceLock<regex::Regex> = OnceLock::new();
    // ` on<name>=` inline event handlers, e.g. `onload=`, `onclick =`.
    RE.get_or_init(|| regex::Regex::new(r"(?i)\son[a-z]+\s*=").unwrap())
}

fn href_regex() -> &'static regex::Regex {
    static RE: OnceLock<regex::Regex> = OnceLock::new();
    RE.get_or_init(|| {
        regex::Regex::new(r#"(?i)(?:xlink:href|href)\s*=\s*["']([^"']*)["']"#).unwrap()
    })
}

fn svg_doctype_regex() -> &'static regex::Regex {
    static RE: OnceLock<regex::Regex> = OnceLock::new();
    RE.get_or_init(|| {
        regex::Regex::new(
            r#"(?is)<!doctype\s+svg(?:\s+public\s+["'][^"']*["']\s+["'][^"']*["']|\s+system\s+["'][^"']*["'])?\s*>"#,
        )
        .unwrap()
    })
}

/// Reject SVGs carrying active content or external references. Coarse by
/// design — the frontend re-sanitises every pack SVG with DOMPurify — but it
/// keeps the most dangerous constructs from ever touching disk.
fn sanitize_svg(bytes: &[u8]) -> Result<(), String> {
    let text = std::str::from_utf8(bytes).map_err(|_| "SVG is not valid UTF-8.".to_string())?;
    let lower = text.to_ascii_lowercase();

    const FORBIDDEN: [&str; 5] = [
        "<script",
        "<foreignobject",
        "<!entity",
        "javascript:",
        "<iframe",
    ];
    for needle in FORBIDDEN {
        if lower.contains(needle) {
            return Err(format!("SVG contains a forbidden construct ({needle})."));
        }
    }

    let doctype_count = lower.match_indices("<!doctype").count();
    if doctype_count > 1
        || (doctype_count == 1 && !svg_doctype_regex().is_match(text))
    {
        return Err("SVG contains an unsafe DOCTYPE declaration.".to_string());
    }

    if event_handler_regex().is_match(&lower) {
        return Err("SVG contains an inline event handler.".to_string());
    }

    for capture in href_regex().captures_iter(text) {
        let value = capture[1].trim().to_ascii_lowercase();
        // Internal fragment references (`#id`) and empty values are fine.
        let external = value.starts_with("http:")
            || value.starts_with("https:")
            || value.starts_with("//")
            || value.starts_with("data:")
            || value.starts_with("file:")
            || value.starts_with("javascript:");
        if external {
            return Err("SVG references an external resource.".to_string());
        }
    }

    Ok(())
}

/// Validate WOFF/WOFF2 magic bytes. Font parsers are a real attack surface, so
/// at minimum the file must actually be the font format its name claims.
fn sanitize_font(bytes: &[u8], is_woff2: bool) -> Result<(), String> {
    let expected: &[u8] = if is_woff2 { b"wOF2" } else { b"wOFF" };
    if bytes.len() < 4 || &bytes[..4] != expected {
        return Err("Font file has invalid magic bytes.".to_string());
    }
    Ok(())
}

/// Validate PNG magic bytes.
fn sanitize_png(bytes: &[u8]) -> Result<(), String> {
    const PNG_MAGIC: [u8; 8] = [0x89, b'P', b'N', b'G', b'\r', b'\n', 0x1a, b'\n'];
    if bytes.len() < 8 || bytes[..8] != PNG_MAGIC {
        return Err("PNG file has invalid magic bytes.".to_string());
    }
    Ok(())
}

/// Sanitise a single file by its extension. JSON is validated as parseable.
fn sanitize_file(path: &Path) -> Result<(), String> {
    let extension = path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_ascii_lowercase())
        .unwrap_or_default();
    let bytes = fs::read(path)
        .map_err(|error| format!("Could not read '{}': {error}", path.display()))?;
    match extension.as_str() {
        "svg" => sanitize_svg(&bytes),
        "woff" => sanitize_font(&bytes, false),
        "woff2" => sanitize_font(&bytes, true),
        "png" => sanitize_png(&bytes),
        "json" => serde_json::from_slice::<JsonValue>(&bytes)
            .map(|_| ())
            .map_err(|error| format!("Invalid JSON in '{}': {error}", path.display())),
        _ => Ok(()),
    }
}

/// Sanitise the given relative files under `root`. Any failure aborts install.
fn sanitize_all(root: &Path, relatives: &[PathBuf]) -> Result<(), String> {
    for relative in relatives {
        sanitize_file(&root.join(relative))?;
    }
    Ok(())
}

/// Recursively copy the allow-listed files from `src` into `staging`, applying
/// the same size caps and sanitisation as the `.vsix` path. Returns the
/// relative paths written. Symlinks and disallowed extensions are skipped.
fn copy_tree_filtered(
    src: &Path,
    staging: &Path,
    limits: &ExtractLimits,
) -> Result<Vec<PathBuf>, String> {
    let mut written = Vec::new();
    let mut total: u64 = 0;
    let mut stack = vec![PathBuf::new()];

    while let Some(relative_dir) = stack.pop() {
        let absolute_dir = src.join(&relative_dir);
        let entries = fs::read_dir(&absolute_dir)
            .map_err(|error| format!("Could not read '{}': {error}", absolute_dir.display()))?;
        for entry in entries {
            let entry = entry.map_err(|error| format!("Could not read entry: {error}"))?;
            let file_type = entry
                .file_type()
                .map_err(|error| format!("Could not inspect entry: {error}"))?;
            if file_type.is_symlink() {
                continue;
            }
            let name = entry.file_name();
            let relative = relative_dir.join(&name);
            if file_type.is_dir() {
                stack.push(relative);
                continue;
            }
            if !vsix::has_allowed_extension(&relative) {
                continue;
            }
            if written.len() >= limits.max_entries {
                return Err("Folder contains too many files.".to_string());
            }
            let source_path = entry.path();
            let size = fs::metadata(&source_path)
                .map_err(|error| format!("Could not stat '{}': {error}", source_path.display()))?
                .len();
            if size > limits.max_entry_bytes {
                return Err(format!(
                    "File '{}' is too large.",
                    relative.display()
                ));
            }
            total = total.saturating_add(size);
            if total > limits.max_total_bytes {
                return Err("Folder exceeds the total size limit.".to_string());
            }
            let destination = staging.join(&relative);
            if let Some(parent) = destination.parent() {
                fs::create_dir_all(parent)
                    .map_err(|error| format!("Could not create staging dir: {error}"))?;
            }
            fs::copy(&source_path, &destination)
                .map_err(|error| format!("Could not copy '{}': {error}", relative.display()))?;
            written.push(relative);
        }
    }

    Ok(written)
}

/// Stage → sanitise → atomically install a directory prepared by `stage_fn`.
fn install_staged<F>(
    app_config_dir: &Path,
    stage_fn: F,
) -> Result<InstalledExtension, String>
where
    F: FnOnce(&Path) -> Result<Vec<PathBuf>, String>,
{
    let root = extensions_dir(app_config_dir);
    fs::create_dir_all(&root)
        .map_err(|error| format!("Could not create extensions directory: {error}"))?;
    let root = root
        .canonicalize()
        .map_err(|error| format!("Could not resolve extensions directory: {error}"))?;

    let staging = root.join(format!(".staging-{}.tmp", Uuid::new_v4()));
    fs::create_dir(&staging)
        .map_err(|error| format!("Could not create staging directory: {error}"))?;

    let result = (|| {
        let written = stage_fn(&staging)?;
        let info = read_manifest(&staging)?;
        sanitize_all(&staging, &written)?;

        let id = format!("{}.{}-{}", info.publisher, info.name, info.version);
        let destination = root.join(&id);
        if destination.exists() {
            return Err(format!("Extension '{id}' is already installed."));
        }
        fs::rename(&staging, &destination)
            .map_err(|error| format!("Could not install extension atomically: {error}"))?;
        Ok(build_installed(info, &destination))
    })();

    if result.is_err() {
        let _ = fs::remove_dir_all(&staging);
    }
    result
}

pub fn install_extension_from_vsix(
    app_config_dir: &Path,
    vsix_path: &Path,
) -> Result<InstalledExtension, String> {
    let metadata = fs::symlink_metadata(vsix_path)
        .map_err(|_| "The .vsix file does not exist.".to_string())?;
    if !metadata.is_file() {
        return Err("The .vsix path is not a file.".to_string());
    }
    install_staged(app_config_dir, |staging| {
        vsix::extract_vsix(vsix_path, staging)
    })
}

pub fn install_extension_from_folder(
    app_config_dir: &Path,
    folder_path: &Path,
) -> Result<InstalledExtension, String> {
    let metadata = fs::symlink_metadata(folder_path)
        .map_err(|_| "The folder does not exist.".to_string())?;
    if !metadata.is_dir() || metadata.file_type().is_symlink() {
        return Err("The extension path is not a directory.".to_string());
    }
    let limits = ExtractLimits::default();
    install_staged(app_config_dir, move |staging| {
        copy_tree_filtered(folder_path, staging, &limits)
    })
}

pub fn list_extensions(app_config_dir: &Path) -> Result<Vec<InstalledExtension>, String> {
    let root = extensions_dir(app_config_dir);
    if !root.exists() {
        return Ok(Vec::new());
    }
    let mut extensions = Vec::new();
    for entry in fs::read_dir(&root)
        .map_err(|error| format!("Could not list extensions: {error}"))?
    {
        let entry = entry.map_err(|error| format!("Could not read extension entry: {error}"))?;
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Could not inspect extension entry: {error}"))?;
        if !file_type.is_dir() || file_type.is_symlink() {
            continue;
        }
        let dir = entry.path();
        // Skip abandoned staging dirs and any entry with an unreadable manifest.
        let Ok(info) = read_manifest(&dir) else {
            continue;
        };
        extensions.push(build_installed(info, &dir));
    }
    extensions.sort_by(|left, right| left.id.cmp(&right.id));
    Ok(extensions)
}

/// Resolve and return the UTF-8 text of a file inside an installed extension.
///
/// Both the extension `id` and the `relative` path are attacker-controlled
/// (they originate from manifest contributions), so each is validated and the
/// resolved path is canonicalised back under the extension directory before any
/// read. Used by the frontend to load theme JSON documents.
pub fn read_extension_file(
    app_config_dir: &Path,
    id: &str,
    relative: &str,
) -> Result<String, String> {
    if !valid_extension_id(id) {
        return Err("This extension ID cannot be read.".to_string());
    }
    if !is_safe_relative(relative) {
        return Err("Refusing to read an unsafe extension file path.".to_string());
    }
    let root = extensions_dir(app_config_dir)
        .canonicalize()
        .map_err(|_| "No installed extensions directory exists.".to_string())?;
    let extension_dir = root.join(id);
    let dir_metadata = fs::symlink_metadata(&extension_dir)
        .map_err(|_| format!("Extension '{id}' is not installed."))?;
    if !dir_metadata.is_dir() || dir_metadata.file_type().is_symlink() {
        return Err("Refusing to read an unsafe extension path.".to_string());
    }
    let canonical_dir = extension_dir
        .canonicalize()
        .map_err(|error| format!("Could not resolve extension directory: {error}"))?;
    let target = canonical_dir
        .join(relative)
        .canonicalize()
        .map_err(|_| "Extension file does not exist.".to_string())?;
    if !target.starts_with(&canonical_dir) {
        return Err("Refusing to read a file outside the extension.".to_string());
    }
    let metadata = fs::symlink_metadata(&target)
        .map_err(|error| format!("Could not stat extension file: {error}"))?;
    if !metadata.is_file() || metadata.file_type().is_symlink() {
        return Err("Extension file is not a regular file.".to_string());
    }
    if metadata.len() > MAX_READ_FILE_BYTES {
        return Err("Extension file exceeds the size limit.".to_string());
    }
    fs::read_to_string(&target)
        .map_err(|error| format!("Could not read extension file: {error}"))
}

pub fn remove_extension(app_config_dir: &Path, id: &str) -> Result<(), String> {
    if !valid_extension_id(id) {
        return Err("This extension ID cannot be removed.".to_string());
    }
    let root = extensions_dir(app_config_dir);
    let canonical_root = root
        .canonicalize()
        .map_err(|_| "No installed extensions directory exists.".to_string())?;
    let destination = canonical_root.join(id);
    let metadata = fs::symlink_metadata(&destination)
        .map_err(|_| format!("Extension '{id}' is not installed."))?;
    if !metadata.is_dir() || metadata.file_type().is_symlink() {
        return Err("Refusing to remove an unsafe extension path.".to_string());
    }
    let canonical_destination = destination
        .canonicalize()
        .map_err(|error| format!("Could not resolve installed extension: {error}"))?;
    if canonical_destination.parent() != Some(canonical_root.as_path()) {
        return Err("Refusing to remove an extension outside the store.".to_string());
    }
    fs::remove_dir_all(canonical_destination)
        .map_err(|error| format!("Could not remove extension: {error}"))
}

/// Directory-name validation for `remove_extension`: the id must be a single
/// safe path segment (no separators, traversal, or drive prefixes).
fn valid_extension_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 400
        && !id.contains('/')
        && !id.contains('\\')
        && !id.contains("..")
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        && id
            .chars()
            .next()
            .is_some_and(|first| first.is_ascii_alphanumeric())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    struct TempDir {
        path: PathBuf,
    }

    impl TempDir {
        fn new() -> Self {
            static COUNTER: AtomicU64 = AtomicU64::new(0);
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let unique = COUNTER.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!("tycho-ext-{nanos}-{unique}"));
            fs::create_dir_all(&path).unwrap();
            Self { path }
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.path);
        }
    }

    fn write_extension_folder(root: &Path, manifest: &str) -> PathBuf {
        let folder = root.join("ext-src");
        fs::create_dir_all(folder.join("icons")).unwrap();
        fs::write(folder.join("package.json"), manifest).unwrap();
        fs::write(
            folder.join("icons/theme.json"),
            r#"{"iconDefinitions":{}}"#,
        )
        .unwrap();
        fs::write(folder.join("icons/file.svg"), "<svg></svg>").unwrap();
        folder
    }

    const GOOD_MANIFEST: &str = r#"{
        "publisher": "acme",
        "name": "cool-icons",
        "version": "1.2.3",
        "displayName": "Cool Icons",
        "contributes": {
            "iconThemes": [
                { "id": "cool", "label": "Cool", "path": "./icons/theme.json" }
            ]
        }
    }"#;

    #[test]
    fn installs_lists_and_removes_from_folder() {
        let config = TempDir::new();
        let src = write_extension_folder(&config.path, GOOD_MANIFEST);

        let installed =
            install_extension_from_folder(&config.path, &src).unwrap();
        assert_eq!(installed.id, "acme.cool-icons-1.2.3");
        assert_eq!(installed.contributes.icon_themes.len(), 1);
        assert!(!installed.has_main);

        let listed = list_extensions(&config.path).unwrap();
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].id, "acme.cool-icons-1.2.3");

        remove_extension(&config.path, "acme.cool-icons-1.2.3").unwrap();
        assert!(list_extensions(&config.path).unwrap().is_empty());
    }

    #[test]
    fn reads_extension_file_within_bounds() {
        let config = TempDir::new();
        let src = write_extension_folder(&config.path, GOOD_MANIFEST);
        install_extension_from_folder(&config.path, &src).unwrap();

        let contents =
            read_extension_file(&config.path, "acme.cool-icons-1.2.3", "icons/theme.json")
                .unwrap();
        assert!(contents.contains("iconDefinitions"));
    }

    #[test]
    fn read_extension_file_rejects_traversal_and_bad_ids() {
        let config = TempDir::new();
        let src = write_extension_folder(&config.path, GOOD_MANIFEST);
        install_extension_from_folder(&config.path, &src).unwrap();

        assert!(read_extension_file(
            &config.path,
            "acme.cool-icons-1.2.3",
            "../../etc/passwd"
        )
        .is_err());
        assert!(read_extension_file(&config.path, "../escape", "icons/theme.json").is_err());
        assert!(
            read_extension_file(&config.path, "acme.cool-icons-1.2.3", "missing.json").is_err()
        );
    }

    #[test]
    fn rejects_duplicate_install() {
        let config = TempDir::new();
        let src = write_extension_folder(&config.path, GOOD_MANIFEST);
        install_extension_from_folder(&config.path, &src).unwrap();
        let error = install_extension_from_folder(&config.path, &src).unwrap_err();
        assert!(error.contains("already installed"));
    }

    #[test]
    fn rejects_manifest_with_unsafe_identity() {
        let config = TempDir::new();
        let manifest = r#"{ "publisher": "../evil", "name": "x", "version": "1.0.0" }"#;
        let src = write_extension_folder(&config.path, manifest);
        let error = install_extension_from_folder(&config.path, &src).unwrap_err();
        assert!(error.contains("unsafe"));
    }

    #[test]
    fn drops_contribution_with_traversal_path() {
        let manifest = serde_json::json!({
            "publisher": "acme",
            "name": "x",
            "version": "1.0.0",
            "contributes": {
                "iconThemes": [
                    { "id": "a", "path": "../../etc/passwd" },
                    { "id": "b", "path": "./ok.json" }
                ]
            }
        });
        let info = parse_manifest(&manifest).unwrap();
        assert_eq!(info.contributes.icon_themes.len(), 1);
        assert_eq!(info.contributes.icon_themes[0].id, "b");
    }

    #[test]
    fn sanitizer_rejects_script_svg() {
        assert!(sanitize_svg(b"<svg><script>alert(1)</script></svg>").is_err());
    }

    #[test]
    fn sanitizer_rejects_event_handler_svg() {
        assert!(sanitize_svg(br#"<svg onload="x()"></svg>"#).is_err());
    }

    #[test]
    fn sanitizer_rejects_external_href_svg() {
        assert!(sanitize_svg(br#"<svg><use href="https://evil/x"/></svg>"#).is_err());
    }

    #[test]
    fn sanitizer_allows_a_standard_svg_doctype() {
        assert!(sanitize_svg(b"<!DOCTYPE svg><svg></svg>").is_ok());
    }

    #[test]
    fn sanitizer_rejects_doctype_internal_subsets() {
        assert!(sanitize_svg(b"<!DOCTYPE svg [<!ENTITY x 'y'>]><svg></svg>").is_err());
    }

    #[test]
    fn sanitizer_allows_internal_reference_svg() {
        assert!(sanitize_svg(br##"<svg><use href="#glyph"/></svg>"##).is_ok());
    }

    #[test]
    fn sanitizer_checks_font_and_png_magic() {
        assert!(sanitize_font(b"wOFF____", false).is_ok());
        assert!(sanitize_font(b"wOF2____", true).is_ok());
        assert!(sanitize_font(b"junk", false).is_err());
        assert!(sanitize_png(&[0x89, b'P', b'N', b'G', b'\r', b'\n', 0x1a, b'\n']).is_ok());
        assert!(sanitize_png(b"notpng!!").is_err());
    }

    #[test]
    fn install_rejects_folder_with_malicious_svg() {
        let config = TempDir::new();
        let folder = config.path.join("bad");
        fs::create_dir_all(&folder).unwrap();
        fs::write(folder.join("package.json"), GOOD_MANIFEST).unwrap();
        fs::write(
            folder.join("evil.svg"),
            "<svg><script>alert(1)</script></svg>",
        )
        .unwrap();
        let error = install_extension_from_folder(&config.path, &folder).unwrap_err();
        assert!(error.contains("forbidden"));
        // Staging must be cleaned up on failure.
        let staging: Vec<_> = fs::read_dir(config.path.join("extensions"))
            .unwrap()
            .collect();
        assert!(staging.is_empty());
    }

    #[test]
    fn remove_rejects_unsafe_ids() {
        let config = TempDir::new();
        assert!(remove_extension(&config.path, "../escape").is_err());
        assert!(remove_extension(&config.path, "a/b").is_err());
        assert!(remove_extension(&config.path, "").is_err());
    }

    #[test]
    fn is_safe_relative_matches_expectations() {
        assert!(is_safe_relative("icons/theme.json"));
        assert!(is_safe_relative("./theme.json"));
        assert!(!is_safe_relative("../theme.json"));
        assert!(!is_safe_relative("/abs/theme.json"));
        assert!(!is_safe_relative("a\\b.json"));
        assert!(!is_safe_relative(""));
    }
}
