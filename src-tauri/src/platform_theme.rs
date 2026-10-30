use notify::RecommendedWatcher;
// `Config`, `RecursiveMode`, `Watcher`, `thread`, `Duration`, and `Emitter` are
// only referenced by the Linux-only Omarchy watcher below, so importing them
// unconditionally trips `unused_imports` on Windows and macOS builds.
#[cfg(target_os = "linux")]
use notify::{Config, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use serde_json::{Map as JsonMap, Value as JsonValue};
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
};
#[cfg(target_os = "linux")]
use std::{thread, time::Duration};
use tauri::AppHandle;
#[cfg(target_os = "linux")]
use tauri::Emitter;
use uuid::Uuid;

const SOURCE_OMARCHY: &str = "omarchy";
const THEME_SCHEMA_VERSION: u64 = 1;
const MAX_THEME_PACK_BYTES: usize = 1024 * 1024;
const BUILTIN_THEME_IDS: [&str; 3] = ["dense-power-user", "tycho-light", "matte-black"];

const COLOR_TOKEN_KEYS: [&str; 49] = [
    "appBackground",
    "surface",
    "surfaceMenu",
    "surfacePanel",
    "surfaceElevated",
    "surfaceInput",
    "surfaceTable",
    "surfaceTableAlternate",
    "surfaceHover",
    "surfaceSelected",
    "border",
    "borderSubtle",
    "text",
    "textMuted",
    "textFaint",
    "accent",
    "accentHover",
    "accentMuted",
    "selectionBackground",
    "selectionForeground",
    "focus",
    "success",
    "warning",
    "error",
    "info",
    "statusBackground",
    "statusBorder",
    "statusForeground",
    "overlay",
    "shadow",
    "terminalBackground",
    "terminalForeground",
    "terminalCursor",
    "terminalSelection",
    "terminalAnsiBlack",
    "terminalAnsiRed",
    "terminalAnsiGreen",
    "terminalAnsiYellow",
    "terminalAnsiBlue",
    "terminalAnsiMagenta",
    "terminalAnsiCyan",
    "terminalAnsiWhite",
    "terminalAnsiBrightBlack",
    "terminalAnsiBrightRed",
    "terminalAnsiBrightGreen",
    "terminalAnsiBrightYellow",
    "terminalAnsiBrightBlue",
    "terminalAnsiBrightMagenta",
    "terminalAnsiBrightCyan",
    // terminalAnsiBrightWhite is inserted separately to keep old compilers
    // from rejecting an accidental array-length mismatch during additions.
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformThemeSummary {
    source: &'static str,
    available: bool,
    active_theme_name: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformThemeResult {
    source: &'static str,
    active_theme_name: String,
    appearance: &'static str,
    colors: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)]
struct PlatformThemeChangedEvent {
    result: Option<PlatformThemeResult>,
    error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct InstalledThemePack {
    definition: JsonValue,
}

#[derive(Debug, Deserialize)]
#[allow(dead_code)]
struct OmarchyPalette {
    accent: String,
    cursor: String,
    foreground: String,
    background: String,
    selection_foreground: String,
    selection_background: String,
    color0: String,
    color1: String,
    color2: String,
    color3: String,
    color4: String,
    color5: String,
    color6: String,
    color7: String,
    color8: String,
    color9: String,
    color10: String,
    color11: String,
    color12: String,
    color13: String,
    color14: String,
    color15: String,
}

/// The named-color `colors.toml` schema used by current Omarchy releases
/// (`mode`, `selection`, `red`, `bright_red`, ...). Unlisted keys are ignored.
#[derive(Debug, Deserialize)]
#[allow(dead_code)]
struct OmarchyNamedPalette {
    accent: String,
    selection: String,
    muted: String,
    background: String,
    foreground: String,
    light_foreground: String,
    bright_foreground: String,
    red: String,
    yellow: String,
    green: String,
    cyan: String,
    blue: String,
    magenta: String,
    bright_red: String,
    bright_yellow: String,
    bright_green: String,
    bright_cyan: String,
    bright_blue: String,
    bright_magenta: String,
}

impl From<OmarchyNamedPalette> for OmarchyPalette {
    fn from(named: OmarchyNamedPalette) -> Self {
        Self {
            accent: named.accent,
            cursor: named.foreground.clone(),
            selection_foreground: named.foreground.clone(),
            selection_background: named.selection,
            color0: named.muted,
            color1: named.red,
            color2: named.green,
            color3: named.yellow,
            color4: named.blue,
            color5: named.magenta,
            color6: named.cyan,
            color7: named.foreground.clone(),
            color8: named.light_foreground,
            color9: named.bright_red,
            color10: named.bright_green,
            color11: named.bright_yellow,
            color12: named.bright_blue,
            color13: named.bright_magenta,
            color14: named.bright_cyan,
            color15: named.bright_foreground,
            foreground: named.foreground,
            background: named.background,
        }
    }
}

#[derive(Default)]
pub struct PlatformThemeWatcherState {
    watcher: Mutex<Option<RecommendedWatcher>>,
    generation: Arc<AtomicU64>,
}

#[allow(dead_code)]
fn omarchy_current_dir() -> Result<PathBuf, String> {
    let candidates = [
        dirs::state_dir().map(|path| path.join("omarchy").join("current")),
        dirs::config_dir().map(|path| path.join("omarchy").join("current")),
    ];
    select_omarchy_current_dir(candidates.into_iter().flatten())
        .ok_or_else(|| "The Omarchy current theme directory is unavailable.".to_string())
}

/// Omarchy keeps the active theme in `$XDG_STATE_HOME/omarchy/current`; releases before the
/// state-directory move used `~/.config/omarchy/current`. The first existing directory wins.
#[allow(dead_code)]
fn select_omarchy_current_dir(candidates: impl IntoIterator<Item = PathBuf>) -> Option<PathBuf> {
    candidates.into_iter().find(|path| path.is_dir())
}

fn normalize_hex(value: &str, field: &str) -> Result<String, String> {
    let value = value.trim();
    if value.len() != 7
        || !value.starts_with('#')
        || !value[1..]
            .chars()
            .all(|character| character.is_ascii_hexdigit())
    {
        return Err(format!(
            "Invalid Omarchy color in {field}: expected #RRGGBB."
        ));
    }
    Ok(value.to_ascii_lowercase())
}

#[allow(dead_code)]
fn parse_rgb(value: &str) -> (f64, f64, f64) {
    (
        u8::from_str_radix(&value[1..3], 16).unwrap_or(0) as f64,
        u8::from_str_radix(&value[3..5], 16).unwrap_or(0) as f64,
        u8::from_str_radix(&value[5..7], 16).unwrap_or(0) as f64,
    )
}

#[allow(dead_code)]
fn blend(first: &str, second: &str, second_weight: f64) -> String {
    let first_rgb = parse_rgb(first);
    let second_rgb = parse_rgb(second);
    let weight = second_weight.clamp(0.0, 1.0);
    format!(
        "#{:02x}{:02x}{:02x}",
        (first_rgb.0 * (1.0 - weight) + second_rgb.0 * weight).round() as u8,
        (first_rgb.1 * (1.0 - weight) + second_rgb.1 * weight).round() as u8,
        (first_rgb.2 * (1.0 - weight) + second_rgb.2 * weight).round() as u8,
    )
}

#[allow(dead_code)]
fn luminance(value: &str) -> f64 {
    let (red, green, blue) = parse_rgb(value);
    let linear = |channel: f64| {
        let channel = channel / 255.0;
        if channel <= 0.04045 {
            channel / 12.92
        } else {
            ((channel + 0.055) / 1.055).powf(2.4)
        }
    };
    linear(red) * 0.2126 + linear(green) * 0.7152 + linear(blue) * 0.0722
}

#[allow(dead_code)]
fn parse_omarchy_palette(content: &str) -> Result<OmarchyPalette, String> {
    let palette: OmarchyPalette = match toml::from_str::<OmarchyPalette>(content) {
        Ok(palette) => palette,
        Err(_) => toml::from_str::<OmarchyNamedPalette>(content)
            .map(OmarchyPalette::from)
            .map_err(|error| format!("Invalid Omarchy colors.toml: {error}"))?,
    };
    for (field, value) in [
        ("accent", palette.accent.as_str()),
        ("cursor", palette.cursor.as_str()),
        ("foreground", palette.foreground.as_str()),
        ("background", palette.background.as_str()),
        (
            "selection_foreground",
            palette.selection_foreground.as_str(),
        ),
        (
            "selection_background",
            palette.selection_background.as_str(),
        ),
        ("color0", palette.color0.as_str()),
        ("color1", palette.color1.as_str()),
        ("color2", palette.color2.as_str()),
        ("color3", palette.color3.as_str()),
        ("color4", palette.color4.as_str()),
        ("color5", palette.color5.as_str()),
        ("color6", palette.color6.as_str()),
        ("color7", palette.color7.as_str()),
        ("color8", palette.color8.as_str()),
        ("color9", palette.color9.as_str()),
        ("color10", palette.color10.as_str()),
        ("color11", palette.color11.as_str()),
        ("color12", palette.color12.as_str()),
        ("color13", palette.color13.as_str()),
        ("color14", palette.color14.as_str()),
        ("color15", palette.color15.as_str()),
    ] {
        normalize_hex(value, field)?;
    }
    Ok(palette)
}

#[allow(dead_code)]
fn map_omarchy_palette(
    palette: &OmarchyPalette,
) -> Result<(String, HashMap<String, String>), String> {
    let color = |value: &str, field: &str| normalize_hex(value, field);
    let accent = color(&palette.accent, "accent")?;
    let background = color(&palette.background, "background")?;
    let foreground = color(&palette.foreground, "foreground")?;
    let cursor = color(&palette.cursor, "cursor")?;
    let selection_foreground = color(&palette.selection_foreground, "selection_foreground")?;
    let selection_background = color(&palette.selection_background, "selection_background")?;
    let ansi = [
        color(&palette.color0, "color0")?,
        color(&palette.color1, "color1")?,
        color(&palette.color2, "color2")?,
        color(&palette.color3, "color3")?,
        color(&palette.color4, "color4")?,
        color(&palette.color5, "color5")?,
        color(&palette.color6, "color6")?,
        color(&palette.color7, "color7")?,
        color(&palette.color8, "color8")?,
        color(&palette.color9, "color9")?,
        color(&palette.color10, "color10")?,
        color(&palette.color11, "color11")?,
        color(&palette.color12, "color12")?,
        color(&palette.color13, "color13")?,
        color(&palette.color14, "color14")?,
        color(&palette.color15, "color15")?,
    ];
    let appearance = if luminance(&background) > 0.35 {
        "light"
    } else {
        "dark"
    };
    let anchor = if appearance == "dark" {
        "#ffffff"
    } else {
        "#000000"
    };
    let surface_panel = blend(
        &background,
        anchor,
        if appearance == "dark" { 0.06 } else { 0.035 },
    );
    let surface_elevated = blend(
        &background,
        anchor,
        if appearance == "dark" { 0.10 } else { 0.06 },
    );
    let border = blend(
        &background,
        anchor,
        if appearance == "dark" { 0.16 } else { 0.22 },
    );
    let accent_muted = blend(&surface_panel, &accent, 0.22);

    let mut colors = HashMap::new();
    let mut put = |key: &str, value: String| {
        colors.insert(key.to_string(), value);
    };
    put("appBackground", background.clone());
    put("surface", background.clone());
    put("surfaceMenu", blend(&background, anchor, 0.03));
    put("surfacePanel", surface_panel.clone());
    put("surfaceElevated", surface_elevated.clone());
    put("surfaceInput", surface_panel.clone());
    put("surfaceTable", blend(&background, anchor, 0.025));
    put("surfaceTableAlternate", blend(&background, anchor, 0.055));
    put("surfaceHover", blend(&surface_panel, &accent, 0.08));
    put("surfaceSelected", blend(&surface_panel, &accent, 0.18));
    put("border", border);
    put("borderSubtle", blend(&background, anchor, 0.11));
    put("text", foreground.clone());
    put("textMuted", blend(&foreground, &background, 0.28));
    put("textFaint", blend(&foreground, &background, 0.46));
    put("accent", accent.clone());
    put("accentHover", blend(&accent, anchor, 0.12));
    put("accentMuted", accent_muted.clone());
    put("selectionBackground", selection_background.clone());
    put("selectionForeground", selection_foreground.clone());
    put("focus", accent.clone());
    put("success", ansi[2].clone());
    put("warning", ansi[3].clone());
    put("error", ansi[1].clone());
    put("info", ansi[4].clone());
    put("statusBackground", blend(&background, &accent, 0.38));
    put("statusBorder", blend(&background, &accent, 0.58));
    put("statusForeground", foreground.clone());
    put("overlay", "#00000059".to_string());
    put("shadow", "#00000073".to_string());
    put("terminalBackground", background);
    put("terminalForeground", foreground);
    put("terminalCursor", cursor);
    put("terminalSelection", selection_background);
    for (key, value) in [
        ("terminalAnsiBlack", &ansi[0]),
        ("terminalAnsiRed", &ansi[1]),
        ("terminalAnsiGreen", &ansi[2]),
        ("terminalAnsiYellow", &ansi[3]),
        ("terminalAnsiBlue", &ansi[4]),
        ("terminalAnsiMagenta", &ansi[5]),
        ("terminalAnsiCyan", &ansi[6]),
        ("terminalAnsiWhite", &ansi[7]),
        ("terminalAnsiBrightBlack", &ansi[8]),
        ("terminalAnsiBrightRed", &ansi[9]),
        ("terminalAnsiBrightGreen", &ansi[10]),
        ("terminalAnsiBrightYellow", &ansi[11]),
        ("terminalAnsiBrightBlue", &ansi[12]),
        ("terminalAnsiBrightMagenta", &ansi[13]),
        ("terminalAnsiBrightCyan", &ansi[14]),
        ("terminalAnsiBrightWhite", &ansi[15]),
    ] {
        put(key, value.clone());
    }
    Ok((appearance.to_string(), colors))
}

#[allow(dead_code)]
fn read_platform_theme_from_dir(current_dir: &Path) -> Result<PlatformThemeResult, String> {
    let name = fs::read_to_string(current_dir.join("theme.name"))
        .map_err(|error| format!("Could not read Omarchy theme.name: {error}"))?
        .trim()
        .to_string();
    if name.is_empty() {
        return Err("Omarchy theme.name is empty.".to_string());
    }
    let content = fs::read_to_string(current_dir.join("theme").join("colors.toml"))
        .map_err(|error| format!("Could not read Omarchy colors.toml: {error}"))?;
    let palette = parse_omarchy_palette(&content)?;
    let (appearance, colors) = map_omarchy_palette(&palette)?;
    Ok(PlatformThemeResult {
        source: SOURCE_OMARCHY,
        active_theme_name: name,
        appearance: if appearance == "light" {
            "light"
        } else {
            "dark"
        },
        colors,
    })
}

pub fn get_platform_theme_sources() -> Vec<PlatformThemeSummary> {
    #[cfg(target_os = "linux")]
    {
        let current = omarchy_current_dir();
        let result = current
            .as_ref()
            .ok()
            .and_then(|path| read_platform_theme_from_dir(path).ok());
        vec![PlatformThemeSummary {
            source: SOURCE_OMARCHY,
            available: result.is_some(),
            active_theme_name: result.map(|theme| theme.active_theme_name),
        }]
    }
    #[cfg(not(target_os = "linux"))]
    {
        Vec::new()
    }
}

pub fn read_platform_theme(source: &str) -> Result<PlatformThemeResult, String> {
    if source != SOURCE_OMARCHY {
        return Err(format!("Unsupported platform theme source: {source}"));
    }
    #[cfg(target_os = "linux")]
    {
        read_platform_theme_from_dir(&omarchy_current_dir()?)
    }
    #[cfg(not(target_os = "linux"))]
    {
        Err("Omarchy themes are available only on Linux.".to_string())
    }
}

pub fn start_platform_theme_watcher(
    state: &PlatformThemeWatcherState,
    app: AppHandle,
    source: &str,
) -> Result<(), String> {
    if source != SOURCE_OMARCHY {
        return Err(format!("Unsupported platform theme source: {source}"));
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (state, app);
        Err("Omarchy themes are available only on Linux.".to_string())
    }
    #[cfg(target_os = "linux")]
    {
        let current_dir = omarchy_current_dir()?;
        if !current_dir.is_dir() {
            return Err("Omarchy current theme directory is unavailable.".to_string());
        }
        let watch_dir = current_dir
            .parent()
            .ok_or_else(|| "Omarchy configuration directory is unavailable.".to_string())?
            .to_path_buf();
        let mut slot = state
            .watcher
            .lock()
            .map_err(|_| "Platform theme watcher lock is poisoned.".to_string())?;
        if slot.is_some() {
            return Ok(());
        }
        let generation = state.generation.clone();
        let callback_app = app.clone();
        let mut watcher = RecommendedWatcher::new(
            move |event: notify::Result<notify::Event>| {
                if event.is_err() {
                    return;
                }
                let expected = generation.fetch_add(1, Ordering::SeqCst) + 1;
                let generation = generation.clone();
                let app = callback_app.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_millis(250));
                    if generation.load(Ordering::SeqCst) != expected {
                        return;
                    }
                    let payload = match omarchy_current_dir()
                        .and_then(|current_dir| read_platform_theme_from_dir(&current_dir))
                    {
                        Ok(result) => PlatformThemeChangedEvent {
                            result: Some(result),
                            error: None,
                        },
                        Err(error) => PlatformThemeChangedEvent {
                            result: None,
                            error: Some(error),
                        },
                    };
                    let _ = app.emit("platform-theme-changed", payload);
                });
            },
            Config::default(),
        )
        .map_err(|error| format!("Could not create platform theme watcher: {error}"))?;
        watcher
            .watch(&watch_dir, RecursiveMode::Recursive)
            .map_err(|error| {
                format!("Could not watch the Omarchy configuration directory: {error}")
            })?;
        *slot = Some(watcher);
        Ok(())
    }
}

pub fn stop_platform_theme_watcher(state: &PlatformThemeWatcherState) -> Result<(), String> {
    state.generation.fetch_add(1, Ordering::SeqCst);
    let mut slot = state
        .watcher
        .lock()
        .map_err(|_| "Platform theme watcher lock is poisoned.".to_string())?;
    *slot = None;
    Ok(())
}

fn validate_theme_id(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 80
        && value.split('-').all(|part| {
            !part.is_empty()
                && part
                    .chars()
                    .all(|character| character.is_ascii_lowercase() || character.is_ascii_digit())
        })
}

fn validate_theme_definition(value: &JsonValue) -> Result<&JsonMap<String, JsonValue>, String> {
    let object = value
        .as_object()
        .ok_or_else(|| "Theme pack must contain one JSON object.".to_string())?;
    let allowed = [
        "schemaVersion",
        "id",
        "name",
        "author",
        "sourceUrl",
        "license",
        "appearance",
        "colors",
        "style",
    ];
    if let Some(key) = object.keys().find(|key| !allowed.contains(&key.as_str())) {
        return Err(format!("Unsupported theme field: {key}"));
    }
    if object.get("schemaVersion").and_then(JsonValue::as_u64) != Some(THEME_SCHEMA_VERSION) {
        return Err("Unsupported theme schema version.".to_string());
    }
    let id = object
        .get("id")
        .and_then(JsonValue::as_str)
        .ok_or_else(|| "Theme id is required.".to_string())?;
    if !validate_theme_id(id) {
        return Err("Theme id must use lowercase letters, digits, and single hyphens.".to_string());
    }
    if BUILTIN_THEME_IDS.contains(&id) {
        return Err("Bundled theme IDs cannot be installed or overwritten.".to_string());
    }
    if object
        .get("name")
        .and_then(JsonValue::as_str)
        .is_none_or(|name| name.trim().is_empty())
    {
        return Err("Theme name is required.".to_string());
    }
    if !matches!(
        object.get("appearance").and_then(JsonValue::as_str),
        Some("dark" | "light")
    ) {
        return Err("Theme appearance must be dark or light.".to_string());
    }
    let colors = object
        .get("colors")
        .and_then(JsonValue::as_object)
        .ok_or_else(|| "Theme colors must be an object.".to_string())?;
    for (key, value) in colors {
        if !COLOR_TOKEN_KEYS.contains(&key.as_str()) && key != "terminalAnsiBrightWhite" {
            return Err(format!("Unsupported color token: {key}"));
        }
        normalize_hex(value.as_str().unwrap_or_default(), key)?;
    }
    if let Some(style) = object.get("style") {
        let style = style
            .as_object()
            .ok_or_else(|| "Theme style must be an object.".to_string())?;
        let allowed_style = ["uiFontFamily", "monospaceFontFamily", "radiusPreset"];
        if let Some(key) = style
            .keys()
            .find(|key| !allowed_style.contains(&key.as_str()))
        {
            return Err(format!("Unsupported style field: {key}"));
        }
        for font_key in ["uiFontFamily", "monospaceFontFamily"] {
            if style
                .get(font_key)
                .is_some_and(|value| value.as_str().is_none_or(|font| font.trim().is_empty()))
            {
                return Err(format!("Theme {font_key} must be a non-empty string."));
            }
        }
        if style
            .get("radiusPreset")
            .is_some_and(|value| !matches!(value.as_str(), Some("square" | "subtle" | "rounded")))
        {
            return Err("Theme radiusPreset must be square, subtle, or rounded.".to_string());
        }
    }
    Ok(object)
}

fn theme_packs_dir(app_config_dir: &Path) -> PathBuf {
    app_config_dir.join("themes")
}

pub fn list_theme_packs(app_config_dir: &Path) -> Result<Vec<InstalledThemePack>, String> {
    let root = theme_packs_dir(app_config_dir);
    if !root.exists() {
        return Ok(Vec::new());
    }
    let mut packs = Vec::new();
    for entry in fs::read_dir(&root).map_err(|error| format!("Could not list themes: {error}"))? {
        let entry = entry.map_err(|error| format!("Could not read theme entry: {error}"))?;
        let metadata = entry
            .file_type()
            .map_err(|error| format!("Could not inspect theme entry: {error}"))?;
        if !metadata.is_dir() || metadata.is_symlink() {
            continue;
        }
        let manifest = entry.path().join("theme.json");
        let Ok(content) = fs::read_to_string(manifest) else {
            continue;
        };
        let Ok(value) = serde_json::from_str::<JsonValue>(&content) else {
            continue;
        };
        if validate_theme_definition(&value).is_ok() {
            packs.push(InstalledThemePack { definition: value });
        }
    }
    packs.sort_by(|left, right| {
        left.definition["name"]
            .as_str()
            .unwrap_or_default()
            .cmp(right.definition["name"].as_str().unwrap_or_default())
    });
    Ok(packs)
}

pub fn install_theme_pack(app_config_dir: &Path, json: &str) -> Result<(), String> {
    if json.len() > MAX_THEME_PACK_BYTES {
        return Err("Theme pack exceeds the 1 MiB limit.".to_string());
    }
    let value: JsonValue =
        serde_json::from_str(json).map_err(|error| format!("Invalid theme JSON: {error}"))?;
    let object = validate_theme_definition(&value)?;
    let id = object["id"].as_str().unwrap_or_default();
    let root = theme_packs_dir(app_config_dir);
    fs::create_dir_all(&root)
        .map_err(|error| format!("Could not create themes directory: {error}"))?;
    let root = root
        .canonicalize()
        .map_err(|error| format!("Could not resolve themes directory: {error}"))?;
    let destination = root.join(id);
    if destination.exists() {
        return Err(format!("A theme named '{id}' is already installed."));
    }
    let staging = root.join(format!(".{id}-{}.tmp", Uuid::new_v4()));
    fs::create_dir(&staging).map_err(|error| format!("Could not stage theme: {error}"))?;
    let result = (|| {
        let normalized = serde_json::to_string_pretty(&value)
            .map_err(|error| format!("Could not serialize theme: {error}"))?;
        fs::write(staging.join("theme.json"), normalized)
            .map_err(|error| format!("Could not write theme: {error}"))?;
        fs::rename(&staging, &destination)
            .map_err(|error| format!("Could not install theme atomically: {error}"))
    })();
    if result.is_err() {
        let _ = fs::remove_dir_all(&staging);
    }
    result
}

pub fn remove_theme_pack(app_config_dir: &Path, id: &str) -> Result<(), String> {
    if !validate_theme_id(id) || BUILTIN_THEME_IDS.contains(&id) {
        return Err("This theme ID cannot be removed.".to_string());
    }
    let root = theme_packs_dir(app_config_dir);
    let canonical_root = root
        .canonicalize()
        .map_err(|_| "No installed themes directory exists.".to_string())?;
    let destination = canonical_root.join(id);
    let metadata = fs::symlink_metadata(&destination)
        .map_err(|_| format!("Theme '{id}' is not installed."))?;
    if !metadata.is_dir() || metadata.file_type().is_symlink() {
        return Err("Refusing to remove an unsafe theme-pack path.".to_string());
    }
    let canonical_destination = destination
        .canonicalize()
        .map_err(|error| format!("Could not resolve installed theme: {error}"))?;
    if canonical_destination.parent() != Some(canonical_root.as_path()) {
        return Err("Refusing to remove a theme outside the themes directory.".to_string());
    }
    fs::remove_dir_all(canonical_destination)
        .map_err(|error| format!("Could not remove theme: {error}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const MATTE_BLACK: &str = r##"
accent = "#e68e0d"
cursor = "#eaeaea"
foreground = "#bebebe"
background = "#121212"
selection_foreground = "#bebebe"
selection_background = "#515151"
color0 = "#333333"
color1 = "#D35F5F"
color2 = "#FFC107"
color3 = "#b91c1c"
color4 = "#e68e0d"
color5 = "#D35F5F"
color6 = "#bebebe"
color7 = "#bebebe"
color8 = "#8a8a8d"
color9 = "#B91C1C"
color10 = "#FFC107"
color11 = "#b90a0a"
color12 = "#f59e0b"
color13 = "#B91C1C"
color14 = "#eaeaea"
color15 = "#ffffff"
"##;

    #[test]
    fn prefers_the_state_directory_and_falls_back_to_the_legacy_config_path() {
        let root = std::env::temp_dir().join(format!("tycho-omarchy-dirs-{}", std::process::id()));
        let state = root.join("state").join("omarchy").join("current");
        let legacy = root.join("config").join("omarchy").join("current");
        fs::create_dir_all(&legacy).expect("legacy directory should be created");

        assert_eq!(
            select_omarchy_current_dir([state.clone(), legacy.clone()]),
            Some(legacy.clone())
        );
        fs::create_dir_all(&state).expect("state directory should be created");
        assert_eq!(
            select_omarchy_current_dir([state.clone(), legacy.clone()]),
            Some(state)
        );
        fs::remove_dir_all(&root).expect("test directories should be removed");
        assert_eq!(select_omarchy_current_dir([legacy]), None);
    }

    #[test]
    fn parses_and_maps_matte_black_palette() {
        let palette = parse_omarchy_palette(MATTE_BLACK).expect("palette should parse");
        let (appearance, colors) = map_omarchy_palette(&palette).expect("palette should map");
        assert_eq!(appearance, "dark");
        assert_eq!(colors["appBackground"], "#121212");
        assert_eq!(colors["accent"], "#e68e0d");
        assert_eq!(colors["terminalAnsiBrightWhite"], "#ffffff");
    }

    #[test]
    fn rejects_missing_and_invalid_colors() {
        assert!(parse_omarchy_palette("accent = '#fff'").is_err());
        let invalid = MATTE_BLACK.replace("#e68e0d", "orange");
        assert!(parse_omarchy_palette(&invalid).is_err());
    }

    #[test]
    fn parses_the_named_color_schema_from_current_omarchy() {
        let named = r##"
mode = "dark"
accent = "#e68e0d"
selection = "#2a2a2a"
muted = "#333333"
background = "#121212"
dark_background = "#0d0d0d"
foreground = "#bebebe"
light_foreground = "#8a8a8d"
bright_foreground = "#bebebe"
red = "#D35F5F"
yellow = "#b91c1c"
orange = "#c63d3d"
green = "#FFC107"
cyan = "#bebebe"
blue = "#e68e0d"
magenta = "#D35F5F"
bright_red = "#B91C1C"
bright_yellow = "#b90a0a"
bright_green = "#FFC107"
bright_cyan = "#eaeaea"
bright_blue = "#f59e0b"
bright_magenta = "#B91C1C"
"##;
        let palette = parse_omarchy_palette(named).expect("named palette should parse");
        assert_eq!(palette.selection_background, "#2a2a2a");
        assert_eq!(palette.color0, "#333333");
        assert_eq!(palette.color3, "#b91c1c");
        assert_eq!(palette.color12, "#f59e0b");
        assert_eq!(map_omarchy_palette(&palette).unwrap().0, "dark");

        let light = named
            .replace("background = \"#121212\"", "background = \"#eff1f5\"")
            .replace("foreground = \"#bebebe\"", "foreground = \"#4c4f69\"");
        let palette = parse_omarchy_palette(&light).expect("light palette should parse");
        assert_eq!(map_omarchy_palette(&palette).unwrap().0, "light");
        assert!(parse_omarchy_palette("mode = \"dark\"").is_err());
    }

    #[test]
    fn classifies_a_light_palette() {
        let content = MATTE_BLACK
            .replace("background = \"#121212\"", "background = \"#f5f5f5\"")
            .replace("foreground = \"#bebebe\"", "foreground = \"#202020\"");
        let palette = parse_omarchy_palette(&content).expect("palette should parse");
        assert_eq!(map_omarchy_palette(&palette).unwrap().0, "light");
    }

    #[test]
    fn validates_data_only_theme_contract() {
        let valid = serde_json::json!({
            "schemaVersion": 1,
            "id": "custom-dark",
            "name": "Custom Dark",
            "appearance": "dark",
            "colors": { "accent": "#abcdef" }
        });
        assert!(validate_theme_definition(&valid).is_ok());

        let executable = serde_json::json!({
            "schemaVersion": 1,
            "id": "unsafe",
            "name": "Unsafe",
            "appearance": "dark",
            "colors": {},
            "css": "body { display: none }"
        });
        assert!(validate_theme_definition(&executable).is_err());

        let invalid_style = serde_json::json!({
            "schemaVersion": 1,
            "id": "bad-style",
            "name": "Bad Style",
            "appearance": "dark",
            "colors": {},
            "style": { "radiusPreset": "pill" }
        });
        assert!(validate_theme_definition(&invalid_style).is_err());
    }
}
