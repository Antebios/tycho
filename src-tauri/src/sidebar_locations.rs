use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter};

#[cfg(windows)]
#[path = "sidebar_locations_windows.rs"]
mod windows_locations;

#[cfg(target_os = "linux")]
thread_local! {
    static VOLUME_MONITOR: std::cell::RefCell<Option<gio::VolumeMonitor>> = const {
        std::cell::RefCell::new(None)
    };
    static USER_DIRS_MONITOR: std::cell::RefCell<Option<gio::FileMonitor>> = const {
        std::cell::RefCell::new(None)
    };
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SidebarLocation {
    pub id: String,
    pub label: String,
    pub path: String,
    pub uri: Option<String>,
    pub icon: String,
    pub kind: String,
    pub removable: bool,
    pub read_only: bool,
    /// Total capacity in bytes, when the platform can report it cheaply.
    pub total_bytes: Option<u64>,
    /// Free capacity in bytes, when the platform can report it cheaply.
    pub free_bytes: Option<u64>,
    /// Resolved backing target (UNC path for a mapped drive, source folder for
    /// a Windows library). Informational only; `path` stays authoritative.
    pub target: Option<String>,
}

/// Who supplies a section's `items`.
///
/// `Platform` sections are filled by this module. `Workspace` sections are
/// declared here purely so the platform owns their label and position in the
/// catalog; the frontend fills their items from workspace state (Favorites,
/// Recent) or from its virtual-location constants (Trash).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SectionSource {
    Platform,
    Workspace,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SidebarSection {
    pub id: String,
    pub label: String,
    pub source: SectionSource,
    /// When true the section is dropped entirely instead of rendering an
    /// empty-state row (Windows Cloud Storage / Libraries / Linux).
    pub hide_when_empty: bool,
    pub items: Vec<SidebarLocation>,
}

/// Platform-owned explorer sidebar catalog.
///
/// The section list — which sections exist, their labels, and their order — is
/// decided per platform here. The frontend renders whatever it is given and
/// never assumes a particular section is present.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SidebarLocationsSnapshot {
    pub platform: String,
    pub sections: Vec<SidebarSection>,
    pub warning: Option<String>,
}

fn platform_section(
    id: &str,
    label: &str,
    items: Vec<SidebarLocation>,
    hide_when_empty: bool,
) -> SidebarSection {
    SidebarSection {
        id: id.to_string(),
        label: label.to_string(),
        source: SectionSource::Platform,
        hide_when_empty,
        items,
    }
}

fn workspace_section(id: &str, label: &str) -> SidebarSection {
    SidebarSection {
        id: id.to_string(),
        label: label.to_string(),
        source: SectionSource::Workspace,
        hide_when_empty: false,
        items: Vec::new(),
    }
}

fn location(
    id: impl Into<String>,
    label: impl Into<String>,
    path: &Path,
    icon: impl Into<String>,
    kind: impl Into<String>,
) -> SidebarLocation {
    SidebarLocation {
        id: id.into(),
        label: label.into(),
        path: path.to_string_lossy().into_owned(),
        uri: None,
        icon: icon.into(),
        kind: kind.into(),
        removable: false,
        read_only: false,
        total_bytes: None,
        free_bytes: None,
        target: None,
    }
}

#[cfg(target_os = "linux")]
fn user_dirs_config_path(home: &Path) -> PathBuf {
    std::env::var_os("XDG_CONFIG_HOME")
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| home.join(".config"))
        .join("user-dirs.dirs")
}

#[cfg(any(target_os = "linux", test))]
fn unescape_quoted_value(value: &str) -> Option<String> {
    let value = value.trim();
    if value.len() < 2 || !value.starts_with('"') || !value.ends_with('"') {
        return None;
    }

    let mut result = String::new();
    let mut escaped = false;
    for character in value[1..value.len() - 1].chars() {
        if escaped {
            result.push(character);
            escaped = false;
        } else if character == '\\' {
            escaped = true;
        } else {
            result.push(character);
        }
    }
    if escaped {
        result.push('\\');
    }
    Some(result)
}

#[cfg(any(target_os = "linux", test))]
fn expand_user_dir_value(value: &str, home: &Path) -> Option<PathBuf> {
    let value = unescape_quoted_value(value)?;
    if value == "$HOME" || value == "${HOME}" {
        return Some(home.to_path_buf());
    }
    if let Some(suffix) = value
        .strip_prefix("$HOME/")
        .or_else(|| value.strip_prefix("${HOME}/"))
    {
        // `Path::join` would splice in the *host* separator, so build the
        // POSIX path explicitly.
        return Some(PathBuf::from(format!(
            "{}/{suffix}",
            home.to_string_lossy().trim_end_matches('/')
        )));
    }
    // `user-dirs.dirs` is a POSIX config file, so "absolute" always means a
    // leading slash. `Path::is_absolute` would answer that question using the
    // *host* rules instead, which silently drops every entry when these
    // parsing tests are compiled on Windows.
    value.starts_with('/').then(|| PathBuf::from(value))
}

#[cfg(any(target_os = "linux", test))]
const USER_DIRS: [(&str, &str, &str); 8] = [
    ("DESKTOP", "Desktop", "desktop_windows"),
    ("DOCUMENTS", "Documents", "description"),
    ("DOWNLOAD", "Downloads", "download"),
    ("MUSIC", "Music", "music_note"),
    ("PICTURES", "Pictures", "photo_library"),
    ("PUBLICSHARE", "Public", "folder_shared"),
    ("TEMPLATES", "Templates", "file_copy"),
    ("VIDEOS", "Videos", "movie"),
];

#[cfg(any(target_os = "linux", test))]
fn parse_user_dirs(contents: &str, home: &Path, require_existing: bool) -> Vec<SidebarLocation> {
    let mut values = std::collections::HashMap::new();
    for line in contents.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        let Some(name) = key
            .trim()
            .strip_prefix("XDG_")
            .and_then(|key| key.strip_suffix("_DIR"))
        else {
            continue;
        };
        if let Some(path) = expand_user_dir_value(value, home) {
            values.insert(name.to_string(), path);
        }
    }

    let mut seen = std::collections::HashSet::from([home.to_path_buf()]);
    USER_DIRS
        .iter()
        .filter_map(|(key, label, icon)| {
            let path = values.get(*key)?;
            if !seen.insert(path.clone()) || (require_existing && !path.is_dir()) {
                return None;
            }
            Some(location(
                format!("place:{}", key.to_ascii_lowercase()),
                *label,
                path,
                *icon,
                "place",
            ))
        })
        .collect()
}

#[cfg(target_os = "linux")]
fn discover_places(home: &Path) -> (Vec<SidebarLocation>, Option<String>) {
    let mut places = vec![location("place:home", "Home", home, "home", "place")];
    let config_path = user_dirs_config_path(home);
    match std::fs::read_to_string(&config_path) {
        Ok(contents) => places.extend(parse_user_dirs(&contents, home, true)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => {
            return (
                places,
                Some(format!("Could not read {}: {error}", config_path.display())),
            )
        }
    }
    (places, None)
}

#[cfg(target_os = "linux")]
fn filesystem_types_by_mountpoint() -> std::collections::HashMap<PathBuf, String> {
    let Ok(contents) = std::fs::read_to_string("/proc/self/mountinfo") else {
        return std::collections::HashMap::new();
    };
    contents
        .lines()
        .filter_map(|line| {
            let (left, right) = line.split_once(" - ")?;
            let mountpoint = left.split_whitespace().nth(4)?;
            let fs_type = right.split_whitespace().next()?;
            Some((
                PathBuf::from(mountpoint.replace("\\040", " ")),
                fs_type.to_string(),
            ))
        })
        .collect()
}

#[cfg(target_os = "linux")]
fn is_system_mount(path: &Path, fs_type: Option<&str>) -> bool {
    const SYSTEM_PREFIXES: [&str; 8] = [
        "/boot",
        "/dev",
        "/proc",
        "/sys",
        "/run/credentials",
        "/run/lock",
        "/snap",
        "/var/lib",
    ];
    const PSEUDO_TYPES: [&str; 15] = [
        "autofs",
        "bpf",
        "cgroup",
        "cgroup2",
        "configfs",
        "debugfs",
        "devpts",
        "devtmpfs",
        "efivarfs",
        "fusectl",
        "hugetlbfs",
        "mqueue",
        "proc",
        "securityfs",
        "sysfs",
    ];
    path != Path::new("/")
        && (SYSTEM_PREFIXES
            .iter()
            .any(|prefix| path.starts_with(prefix))
            || fs_type.is_some_and(|kind| PSEUDO_TYPES.contains(&kind)))
}

#[cfg(target_os = "linux")]
fn is_network_filesystem(fs_type: Option<&str>, uri: &str) -> bool {
    const NETWORK_TYPES: [&str; 10] = [
        "9p",
        "afs",
        "cifs",
        "davfs",
        "fuse.sshfs",
        "nfs",
        "nfs4",
        "smb3",
        "sshfs",
        "ceph",
    ];
    fs_type.is_some_and(|kind| NETWORK_TYPES.contains(&kind))
        || ["smb://", "sftp://", "afp://", "dav://", "davs://"]
            .iter()
            .any(|scheme| uri.starts_with(scheme))
}

#[cfg(target_os = "linux")]
fn discover_linux_mounts() -> (Vec<SidebarLocation>, Vec<SidebarLocation>) {
    use gio::prelude::{DriveExt, FileExt, MountExt, VolumeMonitorExt};

    let monitor = gio::VolumeMonitor::get();
    let filesystem_types = filesystem_types_by_mountpoint();
    let mut devices = vec![location(
        "device:root",
        "Root",
        Path::new("/"),
        "computer",
        "device",
    )];
    let mut network = Vec::new();
    let mut seen = std::collections::HashSet::from([PathBuf::from("/")]);

    for mount in monitor.mounts() {
        let root = mount.root();
        let Some(path) = root.path() else {
            continue;
        };
        if !seen.insert(path.clone()) {
            continue;
        }
        let fs_type = filesystem_types.get(&path).map(String::as_str);
        if is_system_mount(&path, fs_type) {
            continue;
        }
        let uri = root.uri().to_string();
        let is_network = is_network_filesystem(fs_type, &uri);
        let stable_key = mount
            .uuid()
            .map(|uuid| uuid.to_string())
            .unwrap_or_else(|| uri.clone());
        let removable = mount.drive().is_some_and(|drive| drive.is_removable());
        let mut item = location(
            format!(
                "{}:{stable_key}",
                if is_network { "network" } else { "device" }
            ),
            mount.name().to_string(),
            &path,
            if is_network {
                "lan"
            } else if removable {
                "usb"
            } else {
                "hard_drive"
            },
            if is_network { "network" } else { "device" },
        );
        item.uri = Some(uri);
        item.removable = removable;
        item.read_only = std::fs::metadata(&path)
            .map(|metadata| metadata.permissions().readonly())
            .unwrap_or(false);
        if is_network {
            network.push(item);
        } else {
            devices.push(item);
        }
    }
    devices[1..].sort_by_key(|item| item.label.to_lowercase());
    network.sort_by_key(|item| item.label.to_lowercase());
    (devices, network)
}

/// Linux catalog: Places (XDG) · Favorites · Devices (GIO) · Network (GIO) ·
/// Recent · Trash · Libraries (user collections from the workspace overlay).
#[cfg(target_os = "linux")]
fn discover_snapshot() -> Result<SidebarLocationsSnapshot, String> {
    let home = dirs::home_dir().ok_or_else(|| "Home directory is unavailable".to_string())?;
    let (places, warning) = discover_places(&home);
    let (devices, network) = discover_linux_mounts();
    Ok(SidebarLocationsSnapshot {
        platform: "linux".to_string(),
        sections: vec![
            platform_section("places", "Places", places, false),
            workspace_section("favorites", "Favorites"),
            platform_section("devices", "Devices", devices, false),
            platform_section("network", "Network", network, false),
            workspace_section("recent", "Recent"),
            workspace_section("trash", "Trash"),
            platform_section("libraries", "Libraries", Vec::new(), true),
        ],
        warning,
    })
}

/// Windows catalog: Places · Quick Access · This PC · Network · Cloud Storage ·
/// Libraries · Linux (WSL) · Recent · Recycle Bin.
#[cfg(windows)]
fn discover_snapshot() -> Result<SidebarLocationsSnapshot, String> {
    windows_locations::discover_snapshot()
}

/// Fallback catalog for platforms without a dedicated implementation (macOS
/// today). Places come from the cross-platform `dirs` known-folder lookups.
#[cfg(not(any(target_os = "linux", windows)))]
fn discover_snapshot() -> Result<SidebarLocationsSnapshot, String> {
    let home = dirs::home_dir().ok_or_else(|| "Home directory is unavailable".to_string())?;
    let mut places = vec![location("place:home", "Home", &home, "home", "place")];
    let mut seen = std::collections::HashSet::from([home.clone()]);
    for (id, label, icon, path) in common_user_directories() {
        let Some(path) = path else { continue };
        if !seen.insert(path.clone()) || !path.is_dir() {
            continue;
        }
        places.push(location(id, label, &path, icon, "place"));
    }
    Ok(SidebarLocationsSnapshot {
        platform: std::env::consts::OS.to_string(),
        sections: vec![
            platform_section("places", "Places", places, false),
            workspace_section("favorites", "Favorites"),
            workspace_section("recent", "Recent"),
            workspace_section("trash", "Trash"),
            platform_section("libraries", "Libraries", Vec::new(), true),
        ],
        warning: None,
    })
}

/// Cross-platform known-folder lookups in the canonical explorer order. Used by
/// the Windows catalog and the generic fallback; Linux uses XDG parsing instead
/// so it can honor a user-edited `user-dirs.dirs`.
#[cfg(not(target_os = "linux"))]
fn common_user_directories() -> Vec<(&'static str, &'static str, &'static str, Option<PathBuf>)> {
    vec![
        (
            "place:desktop",
            "Desktop",
            "desktop_windows",
            dirs::desktop_dir(),
        ),
        (
            "place:download",
            "Downloads",
            "download",
            dirs::download_dir(),
        ),
        (
            "place:documents",
            "Documents",
            "description",
            dirs::document_dir(),
        ),
        (
            "place:pictures",
            "Pictures",
            "photo_library",
            dirs::picture_dir(),
        ),
        ("place:music", "Music", "music_note", dirs::audio_dir()),
        ("place:videos", "Videos", "movie", dirs::video_dir()),
    ]
}

pub async fn get_sidebar_locations(app: AppHandle) -> Result<SidebarLocationsSnapshot, String> {
    let (sender, receiver) = std::sync::mpsc::sync_channel(1);
    app.run_on_main_thread(move || {
        let _ = sender.send(discover_snapshot());
    })
    .map_err(|error| format!("Could not schedule location discovery: {error}"))?;

    tauri::async_runtime::spawn_blocking(move || {
        receiver
            .recv_timeout(std::time::Duration::from_secs(5))
            .map_err(|error| format!("Location discovery did not complete: {error}"))?
    })
    .await
    .map_err(|error| format!("Location discovery task failed: {error}"))?
}

#[cfg(target_os = "linux")]
fn install_user_dirs_monitor(home: PathBuf, emit_change: std::rc::Rc<dyn Fn()>) {
    use gio::prelude::{FileExt, FileMonitorExt};

    let config_path = user_dirs_config_path(&home);
    let config_dir = config_path
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_else(|| home.clone());
    let watched_dir = if config_dir.is_dir() {
        config_dir.clone()
    } else {
        home.clone()
    };
    let directory = gio::File::for_path(&watched_dir);

    let Ok(file_monitor) =
        directory.monitor_directory(gio::FileMonitorFlags::WATCH_MOVES, gio::Cancellable::NONE)
    else {
        return;
    };

    file_monitor.connect_changed(move |_, changed, other, _| {
        let paths = [changed.path(), other.and_then(|file| file.path())];
        let user_dirs_changed = paths.iter().flatten().any(|path| path == &config_path);
        let config_dir_created = watched_dir != config_dir
            && paths.iter().flatten().any(|path| path == &config_dir)
            && config_dir.is_dir();

        if config_dir_created {
            install_user_dirs_monitor(home.clone(), emit_change.clone());
        }
        if user_dirs_changed || config_dir_created {
            emit_change();
        }
    });

    USER_DIRS_MONITOR.with(|slot| *slot.borrow_mut() = Some(file_monitor));
}

#[cfg(target_os = "linux")]
pub fn initialize_observer(app: &AppHandle) {
    use gio::prelude::VolumeMonitorExt;
    use std::cell::Cell;
    use std::rc::Rc;

    let monitor = gio::VolumeMonitor::get();
    let generation = Rc::new(Cell::new(0_u64));
    let app_handle = app.clone();
    let emit_change: std::rc::Rc<dyn Fn()> = std::rc::Rc::new(move || {
        let next = generation.get().wrapping_add(1);
        generation.set(next);
        let generation = generation.clone();
        let app = app_handle.clone();
        gtk::glib::timeout_add_local_once(std::time::Duration::from_millis(180), move || {
            if generation.get() == next {
                let _ = app.emit("sidebar-locations-changed", ());
            }
        });
    });

    macro_rules! connect_change {
        ($method:ident) => {{
            let emit = emit_change.clone();
            monitor.$method(move |_, _| emit());
        }};
    }
    connect_change!(connect_drive_connected);
    connect_change!(connect_drive_disconnected);
    connect_change!(connect_drive_changed);
    connect_change!(connect_volume_added);
    connect_change!(connect_volume_removed);
    connect_change!(connect_volume_changed);
    connect_change!(connect_mount_added);
    connect_change!(connect_mount_removed);
    connect_change!(connect_mount_changed);
    VOLUME_MONITOR.with(|slot| *slot.borrow_mut() = Some(monitor));

    if let Some(home) = dirs::home_dir() {
        install_user_dirs_monitor(home, emit_change);
    }
}

/// Windows has no cheap, wndproc-free push notification for drive changes:
/// `WM_DEVICECHANGE` would require subclassing Tauri's window. Polling the
/// logical-drive bitmask (plus mapped-drive UNC targets) on a detached thread
/// is a few microseconds per tick and keeps the window procedure untouched.
#[cfg(windows)]
pub fn initialize_observer(app: &AppHandle) {
    use std::sync::atomic::{AtomicBool, Ordering};

    static INSTALLED: AtomicBool = AtomicBool::new(false);
    if INSTALLED.swap(true, Ordering::SeqCst) {
        return;
    }

    let app = app.clone();
    std::thread::spawn(move || {
        let mut previous = windows_locations::drive_fingerprint();
        loop {
            std::thread::sleep(std::time::Duration::from_millis(1500));
            let current = windows_locations::drive_fingerprint();
            if current != previous {
                previous = current;
                let _ = app.emit("sidebar-locations-changed", ());
            }
        }
    });
}

#[cfg(not(any(target_os = "linux", windows)))]
pub fn initialize_observer(_app: &AppHandle) {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_user_dirs_in_canonical_order_and_expands_home() {
        let home = Path::new("/home/tester");
        let parsed = parse_user_dirs(
            r#"
XDG_VIDEOS_DIR="$HOME/Videos"
XDG_DESKTOP_DIR="${HOME}/Desk"
XDG_DOCUMENTS_DIR="/data/Documents"
XDG_DOWNLOAD_DIR="$HOME/Downloads"
"#,
            home,
            false,
        );
        let labels: Vec<_> = parsed.iter().map(|item| item.label.as_str()).collect();
        assert_eq!(labels, vec!["Desktop", "Documents", "Downloads", "Videos"]);
        assert_eq!(parsed[0].path, "/home/tester/Desk");
        assert_eq!(parsed[1].path, "/data/Documents");
    }

    #[test]
    fn omits_disabled_duplicate_and_malformed_user_dirs() {
        let home = Path::new("/home/tester");
        let parsed = parse_user_dirs(
            r#"
XDG_DESKTOP_DIR="$HOME"
XDG_DOCUMENTS_DIR="$HOME/Shared"
XDG_DOWNLOAD_DIR="$HOME/Shared"
XDG_MUSIC_DIR=relative/path
"#,
            home,
            false,
        );
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].label, "Documents");
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn classifies_network_and_system_filesystems() {
        assert!(is_network_filesystem(Some("nfs4"), "file:///mnt/share"));
        assert!(is_network_filesystem(None, "smb://server/share"));
        assert!(!is_network_filesystem(Some("ext4"), "file:///home"));
        assert!(is_system_mount(Path::new("/proc"), Some("proc")));
        assert!(!is_system_mount(Path::new("/"), Some("btrfs")));
    }
}
