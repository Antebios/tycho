//! Windows explorer sidebar catalog.
//!
//! Mirrors the shape of File Explorer's navigation pane without touching the
//! shell namespace: every entry resolves to a real filesystem path so the rest
//! of Tycho (lazy tree expansion, the file lister, watchers) keeps working
//! unchanged.
//!
//! Section order matches `docs/DECISIONS.md` ADR-016:
//! Places · Quick Access · This PC · Network · Cloud Storage · Libraries ·
//! Linux · Recent · Recycle Bin.
//!
//! Every discovery step is failure-isolated: a section that cannot be read
//! degrades to empty and contributes a warning string instead of failing the
//! whole snapshot.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

use windows::core::{PCWSTR, PWSTR};
use windows::Win32::Foundation::{ERROR_MORE_DATA, ERROR_SUCCESS, MAX_PATH};
use windows::Win32::NetworkManagement::WNet::WNetGetConnectionW;
use windows::Win32::Storage::FileSystem::{
    GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDrives, GetVolumeInformationW,
};
use windows::Win32::System::Registry::{
    RegCloseKey, RegEnumKeyExW, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_CURRENT_USER, KEY_READ,
    REG_SZ, REG_VALUE_TYPE,
};
use windows::Win32::System::WindowsProgramming::{
    DRIVE_CDROM, DRIVE_FIXED, DRIVE_RAMDISK, DRIVE_REMOTE, DRIVE_REMOVABLE,
};

use super::{
    common_user_directories, location, platform_section, workspace_section, SidebarLocation,
    SidebarLocationsSnapshot,
};

/// Registry path holding one subkey per installed WSL distribution.
const LXSS_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Lxss";

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

pub fn discover_snapshot() -> Result<SidebarLocationsSnapshot, String> {
    let home = dirs::home_dir().ok_or_else(|| "Home directory is unavailable".to_string())?;
    let mut warnings: Vec<String> = Vec::new();

    let places = discover_places(&home);
    let (drives, network) = discover_drives(&mut warnings);
    let cloud = discover_cloud(&home);
    let libraries = discover_libraries(&mut warnings);
    let wsl = discover_wsl(&mut warnings);

    let warning = if warnings.is_empty() {
        None
    } else {
        Some(warnings.join(" "))
    };

    Ok(SidebarLocationsSnapshot {
        platform: "windows".to_string(),
        sections: vec![
            platform_section("places", "Places", places, false),
            workspace_section("favorites", "Quick Access"),
            platform_section("this-pc", "This PC", drives, false),
            platform_section("network", "Network", network, false),
            platform_section("cloud", "Cloud Storage", cloud, true),
            platform_section("libraries", "Libraries", libraries, true),
            platform_section("wsl", "Linux", wsl, true),
            workspace_section("recent", "Recent"),
            workspace_section("trash", "Recycle Bin"),
        ],
        warning,
    })
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

fn discover_places(home: &Path) -> Vec<SidebarLocation> {
    let mut places = vec![location("place:home", "Home", home, "home", "place")];
    let mut seen: HashSet<PathBuf> = HashSet::from([home.to_path_buf()]);

    for (id, label, icon, path) in common_user_directories() {
        let Some(path) = path else { continue };
        if !seen.insert(path.clone()) {
            continue;
        }
        if !path.is_dir() {
            continue;
        }
        places.push(location(id, label, &path, icon, "place"));
    }

    places
}

// ---------------------------------------------------------------------------
// This PC + Network (logical drives)
// ---------------------------------------------------------------------------

/// Drive classes Tycho surfaces. Anything else (`DRIVE_UNKNOWN`,
/// `DRIVE_NO_ROOT_DIR`) is skipped entirely.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum DriveKind {
    Fixed,
    Removable,
    Cdrom,
    RamDisk,
    Remote,
}

impl DriveKind {
    /// Label Explorer shows when a volume has no user-assigned label.
    pub(crate) fn default_label(self) -> &'static str {
        match self {
            DriveKind::Fixed => "Local Disk",
            DriveKind::Removable => "Removable Disk",
            DriveKind::Cdrom => "DVD Drive",
            DriveKind::RamDisk => "RAM Disk",
            DriveKind::Remote => "Network Drive",
        }
    }

    pub(crate) fn icon(self) -> &'static str {
        match self {
            DriveKind::Fixed => "hard_drive",
            DriveKind::Removable => "usb",
            DriveKind::Cdrom => "disc",
            DriveKind::RamDisk => "memory",
            DriveKind::Remote => "lan",
        }
    }

    pub(crate) fn is_removable(self) -> bool {
        matches!(self, DriveKind::Removable | DriveKind::Cdrom)
    }
}

pub(crate) fn classify_drive(raw: u32) -> Option<DriveKind> {
    match raw {
        v if v == DRIVE_FIXED => Some(DriveKind::Fixed),
        v if v == DRIVE_REMOVABLE => Some(DriveKind::Removable),
        v if v == DRIVE_CDROM => Some(DriveKind::Cdrom),
        v if v == DRIVE_RAMDISK => Some(DriveKind::RamDisk),
        v if v == DRIVE_REMOTE => Some(DriveKind::Remote),
        _ => None,
    }
}

/// Explorer's `Label (C:)` presentation. Falls back to the drive-class default
/// when the volume reports no label (or reporting failed, e.g. an empty optical
/// drive).
pub(crate) fn format_drive_label(volume_label: &str, letter: char, kind: DriveKind) -> String {
    let trimmed = volume_label.trim();
    let name = if trimmed.is_empty() {
        kind.default_label()
    } else {
        trimmed
    };
    format!("{name} ({letter}:)")
}

/// Bit `n` of `GetLogicalDrives()` means drive letter `A + n` is present.
pub(crate) fn drive_letters(bitmask: u32) -> Vec<char> {
    (0u32..26)
        .filter(|index| bitmask & (1 << index) != 0)
        .map(|index| (b'A' + index as u8) as char)
        .collect()
}

fn discover_drives(warnings: &mut Vec<String>) -> (Vec<SidebarLocation>, Vec<SidebarLocation>) {
    // SAFETY: `GetLogicalDrives` takes no arguments and only reads process-wide
    // volume state. It returns 0 on failure, which we treat as "no drives".
    let bitmask = unsafe { GetLogicalDrives() };
    if bitmask == 0 {
        warnings.push("Drive letters could not be enumerated.".to_string());
        return (Vec::new(), Vec::new());
    }

    let mut drives = Vec::new();
    let mut network = Vec::new();

    for letter in drive_letters(bitmask) {
        let root = format!("{letter}:\\");
        let root_wide = wide(&root);

        // SAFETY: `root_wide` is a NUL-terminated UTF-16 buffer that outlives
        // the call; `GetDriveTypeW` only reads it.
        let raw_kind = unsafe { GetDriveTypeW(PCWSTR(root_wide.as_ptr())) };
        let Some(kind) = classify_drive(raw_kind) else {
            continue;
        };

        if kind == DriveKind::Remote {
            network.push(network_drive(letter, &root));
            continue;
        }

        let volume_label = read_volume_label(&root_wide).unwrap_or_default();
        let mut entry = location(
            format!("device:{letter}"),
            format_drive_label(&volume_label, letter, kind),
            Path::new(&root),
            kind.icon(),
            "device",
        );
        entry.removable = kind.is_removable();
        if let Some((total, free)) = read_disk_space(&root_wide) {
            entry.total_bytes = Some(total);
            entry.free_bytes = Some(free);
        }
        drives.push(entry);
    }

    (drives, network)
}

fn network_drive(letter: char, root: &str) -> SidebarLocation {
    let unc = read_unc_target(letter);
    let share = unc
        .as_deref()
        .and_then(|value| value.rsplit('\\').next())
        .filter(|value| !value.is_empty())
        .unwrap_or("Network Drive");
    let mut entry = location(
        format!("network:{letter}"),
        format!("{share} ({letter}:)"),
        Path::new(root),
        DriveKind::Remote.icon(),
        "network",
    );
    entry.removable = true;
    entry.target = unc;
    entry
}

fn read_volume_label(root_wide: &[u16]) -> Option<String> {
    let mut buffer = [0u16; MAX_PATH as usize + 1];
    // SAFETY: `root_wide` is NUL-terminated; `buffer` is a live, correctly
    // sized slice the call writes at most `buffer.len()` UTF-16 units into.
    // Failure (e.g. an optical drive with no media) yields `Err`, not UB.
    let result = unsafe {
        GetVolumeInformationW(
            PCWSTR(root_wide.as_ptr()),
            Some(&mut buffer),
            None,
            None,
            None,
            None,
        )
    };
    result.ok()?;
    Some(from_wide(&buffer))
}

fn read_disk_space(root_wide: &[u16]) -> Option<(u64, u64)> {
    let mut free_to_caller = 0u64;
    let mut total = 0u64;
    // SAFETY: `root_wide` is NUL-terminated and the two out-params are live
    // stack slots for the duration of the call.
    let result = unsafe {
        GetDiskFreeSpaceExW(
            PCWSTR(root_wide.as_ptr()),
            Some(&mut free_to_caller),
            Some(&mut total),
            None,
        )
    };
    result.ok()?;
    if total == 0 {
        return None;
    }
    Some((total, free_to_caller))
}

fn read_unc_target(letter: char) -> Option<String> {
    let local = wide(&format!("{letter}:"));
    let mut length = MAX_PATH * 2;
    let mut buffer = vec![0u16; length as usize];
    // SAFETY: `local` is NUL-terminated; `buffer` has `length` writable UTF-16
    // units and `length` is passed by pointer so the API can shrink/grow it.
    let status = unsafe {
        WNetGetConnectionW(
            PCWSTR(local.as_ptr()),
            Some(PWSTR(buffer.as_mut_ptr())),
            &mut length,
        )
    };
    if status == ERROR_MORE_DATA {
        buffer = vec![0u16; length as usize];
        // SAFETY: same contract, now with the size the API asked for.
        let status = unsafe {
            WNetGetConnectionW(
                PCWSTR(local.as_ptr()),
                Some(PWSTR(buffer.as_mut_ptr())),
                &mut length,
            )
        };
        if status != ERROR_SUCCESS {
            return None;
        }
    } else if status != ERROR_SUCCESS {
        return None;
    }
    let value = from_wide(&buffer);
    if value.is_empty() {
        None
    } else {
        Some(value)
    }
}

// ---------------------------------------------------------------------------
// Cloud Storage (OneDrive)
// ---------------------------------------------------------------------------

/// OneDrive sets these environment variables for the signed-in account(s).
const ONEDRIVE_VARS: [(&str, &str); 3] = [
    ("cloud:onedrive-commercial", "OneDriveCommercial"),
    ("cloud:onedrive-consumer", "OneDriveConsumer"),
    ("cloud:onedrive", "OneDrive"),
];

fn discover_cloud(home: &Path) -> Vec<SidebarLocation> {
    let mut seen: HashSet<PathBuf> = HashSet::new();
    let mut items = Vec::new();

    for (id, var) in ONEDRIVE_VARS {
        let Some(raw) = std::env::var_os(var) else {
            continue;
        };
        let path = PathBuf::from(raw);
        if path.as_os_str().is_empty() || !path.is_dir() {
            continue;
        }
        let canonical = std::fs::canonicalize(&path).unwrap_or_else(|_| path.clone());
        if !seen.insert(canonical) {
            continue;
        }
        let label = onedrive_label(&path, home);
        items.push(location(id, label, &path, "cloud", "cloud"));
    }

    items
}

/// `%OneDriveCommercial%` is typically `C:\Users\me\OneDrive - Contoso`; the
/// folder name already reads well in the sidebar.
fn onedrive_label(path: &Path, home: &Path) -> String {
    if path == home {
        return "OneDrive".to_string();
    }
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| "OneDrive".to_string())
}

// ---------------------------------------------------------------------------
// Libraries (*.library-ms)
// ---------------------------------------------------------------------------

fn discover_libraries(warnings: &mut Vec<String>) -> Vec<SidebarLocation> {
    let Some(appdata) = dirs::config_dir() else {
        return Vec::new();
    };
    let dir = appdata.join("Microsoft").join("Windows").join("Libraries");
    let Ok(entries) = std::fs::read_dir(&dir) else {
        return Vec::new();
    };

    let mut items = Vec::new();
    let mut failed = false;

    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("library-ms") {
            continue;
        }
        let Some(stem) = path.file_stem().map(|s| s.to_string_lossy().into_owned()) else {
            continue;
        };
        let Ok(xml) = std::fs::read_to_string(&path) else {
            failed = true;
            continue;
        };
        let Some(url) = parse_library_ms(&xml) else {
            continue;
        };
        let Some(target) = resolve_library_url(&url) else {
            continue;
        };
        if !target.is_dir() {
            continue;
        }
        let mut item = location(
            format!("library:{stem}"),
            stem,
            &target,
            "library_books",
            "library",
        );
        item.target = Some(target.to_string_lossy().into_owned());
        items.push(item);
    }

    if failed && items.is_empty() {
        warnings.push("Libraries could not be read.".to_string());
    }

    items.sort_by(|a, b| a.label.cmp(&b.label));
    items
}

/// Extracts the library's default save location from its XML descriptor.
///
/// `.library-ms` files are small, fixed-shape XML documents; the first
/// `<url>` element inside `<simpleLocation>` is the default save location.
/// Pulling it out with a scan avoids adding an XML parser dependency.
pub(crate) fn parse_library_ms(xml: &str) -> Option<String> {
    let start = xml.find("<url>")? + "<url>".len();
    let rest = &xml[start..];
    let end = rest.find("</url>")?;
    let value = rest[..end].trim();
    if value.is_empty() {
        None
    } else {
        Some(value.to_string())
    }
}

/// Known folder GUIDs referenced by the stock Windows libraries, mapped onto
/// the cross-platform `dirs` lookups. Unrecognized GUIDs are skipped rather
/// than guessed at.
pub(crate) fn known_folder_guid(url: &str) -> Option<String> {
    let token = url.strip_prefix("knownfolder:")?;
    let guid = token
        .trim_matches(|c| c == '{' || c == '}')
        .to_ascii_uppercase();
    Some(guid)
}

fn resolve_library_url(url: &str) -> Option<PathBuf> {
    if let Some(guid) = known_folder_guid(url) {
        return match guid.as_str() {
            "FDD39AD0-238F-46AF-ADB4-6C85480369C7" => dirs::document_dir(),
            "4BD8D571-6D19-48D3-BE97-422220080E43" => dirs::audio_dir(),
            "33E28130-4E1E-4676-835A-98395C3BC3BB" => dirs::picture_dir(),
            "18989B1D-99B5-455B-841C-AB7C74E4DDFC" => dirs::video_dir(),
            "374DE290-123F-4565-9164-39C4925E467B" => dirs::download_dir(),
            "B4BFCC3A-DB2C-424C-B029-7FE99A87C641" => dirs::desktop_dir(),
            _ => None,
        };
    }

    if let Some(rest) = url.strip_prefix("file:///") {
        return Some(PathBuf::from(rest.replace('/', "\\")));
    }

    if url.contains(':') || url.starts_with("\\\\") {
        return Some(PathBuf::from(url));
    }

    None
}

// ---------------------------------------------------------------------------
// Linux (WSL distributions)
// ---------------------------------------------------------------------------

fn discover_wsl(warnings: &mut Vec<String>) -> Vec<SidebarLocation> {
    let names = match wsl_distribution_names() {
        Ok(names) => names,
        Err(message) => {
            warnings.push(message);
            return Vec::new();
        }
    };

    names
        .into_iter()
        .map(|name| {
            // Deliberately *not* stat-ed: `\\wsl.localhost\<distro>` blocks for
            // seconds when the WSL service is stopped. The entry is listed
            // optimistically and resolved lazily on expand.
            let path = format!(r"\\wsl.localhost\{name}");
            location(
                format!("wsl:{name}"),
                name,
                Path::new(&path),
                "terminal",
                "wsl",
            )
        })
        .collect()
}

fn wsl_distribution_names() -> Result<Vec<String>, String> {
    let Some(lxss) = open_key(HKEY_CURRENT_USER, LXSS_KEY) else {
        // No key simply means WSL is not installed.
        return Ok(Vec::new());
    };
    let guard = KeyGuard(lxss);

    let mut names = Vec::new();
    for subkey in enum_subkeys(guard.0) {
        let Some(child) = open_key(guard.0, &subkey) else {
            continue;
        };
        let child_guard = KeyGuard(child);
        if let Some(name) = read_string_value(child_guard.0, "DistributionName") {
            if !name.is_empty() {
                names.push(name);
            }
        }
    }

    names.sort();
    Ok(names)
}

/// Closes an `HKEY` on drop so early returns cannot leak the handle.
struct KeyGuard(HKEY);

impl Drop for KeyGuard {
    fn drop(&mut self) {
        // SAFETY: `self.0` came from a successful `RegOpenKeyExW` and is closed
        // exactly once, here.
        unsafe {
            let _ = RegCloseKey(self.0);
        }
    }
}

fn open_key(parent: HKEY, path: &str) -> Option<HKEY> {
    let wide_path = wide(path);
    let mut handle = HKEY::default();
    // SAFETY: `wide_path` is NUL-terminated and outlives the call; `handle` is
    // a live stack slot the API writes the opened key into on success.
    let status = unsafe {
        RegOpenKeyExW(
            parent,
            PCWSTR(wide_path.as_ptr()),
            Some(0),
            KEY_READ,
            &mut handle,
        )
    };
    if status == ERROR_SUCCESS {
        Some(handle)
    } else {
        None
    }
}

fn enum_subkeys(key: HKEY) -> Vec<String> {
    let mut names = Vec::new();
    let mut index = 0u32;
    loop {
        // Registry key names are capped at 255 characters.
        let mut buffer = [0u16; 256];
        let mut length = buffer.len() as u32;
        // SAFETY: `buffer` is a live stack array of `length` UTF-16 units for
        // the duration of the call; all optional out-params are null.
        let status = unsafe {
            RegEnumKeyExW(
                key,
                index,
                Some(PWSTR(buffer.as_mut_ptr())),
                &mut length,
                None,
                None,
                None,
                None,
            )
        };
        if status != ERROR_SUCCESS {
            break;
        }
        names.push(from_wide(&buffer));
        index += 1;
    }
    names
}

fn read_string_value(key: HKEY, name: &str) -> Option<String> {
    let wide_name = wide(name);
    let mut kind = REG_VALUE_TYPE::default();
    let mut size = 0u32;
    // SAFETY: query with a null data pointer to learn the required byte size.
    let status = unsafe {
        RegQueryValueExW(
            key,
            PCWSTR(wide_name.as_ptr()),
            None,
            Some(&mut kind),
            None,
            Some(&mut size),
        )
    };
    if status != ERROR_SUCCESS || kind != REG_SZ || size == 0 {
        return None;
    }

    let mut bytes = vec![0u8; size as usize];
    // SAFETY: `bytes` has exactly `size` writable bytes, which is what the
    // previous call reported as required.
    let status = unsafe {
        RegQueryValueExW(
            key,
            PCWSTR(wide_name.as_ptr()),
            None,
            Some(&mut kind),
            Some(bytes.as_mut_ptr()),
            Some(&mut size),
        )
    };
    if status != ERROR_SUCCESS {
        return None;
    }

    let units: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
        .collect();
    Some(from_wide(&units))
}

// ---------------------------------------------------------------------------
// Change detection
// ---------------------------------------------------------------------------

/// Cheap signature of the current drive topology, polled by the observer.
///
/// Combines the logical-drive bitmask (covers insert/eject/mount/unmount) with
/// a hash of every mapped drive's UNC target (covers remapping `Z:` from one
/// share to another without changing the bitmask).
pub(crate) fn drive_fingerprint() -> (u32, u64) {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    // SAFETY: `GetLogicalDrives` takes no arguments and only reads volume state.
    let bitmask = unsafe { GetLogicalDrives() };

    let mut hasher = DefaultHasher::new();
    for letter in drive_letters(bitmask) {
        let root_wide = wide(&format!("{letter}:\\"));
        // SAFETY: `root_wide` is NUL-terminated and outlives the call.
        let raw_kind = unsafe { GetDriveTypeW(PCWSTR(root_wide.as_ptr())) };
        if classify_drive(raw_kind) != Some(DriveKind::Remote) {
            continue;
        }
        letter.hash(&mut hasher);
        read_unc_target(letter).hash(&mut hasher);
    }

    (bitmask, hasher.finish())
}

// ---------------------------------------------------------------------------
// UTF-16 helpers
// ---------------------------------------------------------------------------

/// Builds a NUL-terminated UTF-16 buffer for a `PCWSTR` argument.
fn wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Reads a UTF-16 buffer up to its first NUL. Win32 fills the tail with zeros
/// and does not always report the written length, so truncating here is the
/// only reliable option.
fn from_wide(buffer: &[u16]) -> String {
    let end = buffer
        .iter()
        .position(|unit| *unit == 0)
        .unwrap_or(buffer.len());
    String::from_utf16_lossy(&buffer[..end])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_drive_labels_like_explorer() {
        assert_eq!(
            format_drive_label("Windows", 'C', DriveKind::Fixed),
            "Windows (C:)"
        );
        assert_eq!(
            format_drive_label("  ", 'D', DriveKind::Fixed),
            "Local Disk (D:)"
        );
        assert_eq!(
            format_drive_label("", 'E', DriveKind::Removable),
            "Removable Disk (E:)"
        );
        assert_eq!(
            format_drive_label("", 'F', DriveKind::Cdrom),
            "DVD Drive (F:)"
        );
    }

    #[test]
    fn expands_logical_drive_bitmask() {
        // Bits 0, 2 and 25 -> A, C, Z.
        let bitmask = 1 | (1 << 2) | (1 << 25);
        assert_eq!(drive_letters(bitmask), vec!['A', 'C', 'Z']);
        assert!(drive_letters(0).is_empty());
    }

    #[test]
    fn classifies_only_supported_drive_types() {
        assert_eq!(classify_drive(DRIVE_FIXED), Some(DriveKind::Fixed));
        assert_eq!(classify_drive(DRIVE_REMOTE), Some(DriveKind::Remote));
        assert_eq!(classify_drive(DRIVE_CDROM), Some(DriveKind::Cdrom));
        // DRIVE_UNKNOWN (0) and DRIVE_NO_ROOT_DIR (1) are skipped.
        assert_eq!(classify_drive(0), None);
        assert_eq!(classify_drive(1), None);
    }

    #[test]
    fn parses_library_default_save_location() {
        let xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<libraryDescription xmlns="http://schemas.microsoft.com/windows/2009/library">
  <isLibraryPinned>true</isLibraryPinned>
  <searchConnectorDescriptionList>
    <searchConnectorDescription>
      <simpleLocation>
        <url>knownfolder:{FDD39AD0-238F-46AF-ADB4-6C85480369C7}</url>
      </simpleLocation>
    </searchConnectorDescription>
  </searchConnectorDescriptionList>
</libraryDescription>"#;
        assert_eq!(
            parse_library_ms(xml).as_deref(),
            Some("knownfolder:{FDD39AD0-238F-46AF-ADB4-6C85480369C7}")
        );
    }

    #[test]
    fn ignores_library_descriptors_without_a_url() {
        assert_eq!(parse_library_ms("<libraryDescription/>"), None);
        assert_eq!(parse_library_ms("<url></url>"), None);
        assert_eq!(parse_library_ms("<url>unterminated"), None);
    }

    #[test]
    fn normalizes_known_folder_tokens() {
        assert_eq!(
            known_folder_guid("knownfolder:{fdd39ad0-238f-46af-adb4-6c85480369c7}").as_deref(),
            Some("FDD39AD0-238F-46AF-ADB4-6C85480369C7")
        );
        assert_eq!(known_folder_guid(r"D:\Shared\Reports"), None);
    }

    #[test]
    fn resolves_literal_library_targets() {
        assert_eq!(
            resolve_library_url(r"D:\Shared\Reports"),
            Some(PathBuf::from(r"D:\Shared\Reports"))
        );
        assert_eq!(
            resolve_library_url("file:///D:/Shared/Reports"),
            Some(PathBuf::from(r"D:\Shared\Reports"))
        );
        assert_eq!(resolve_library_url("Reports"), None);
    }

    #[test]
    fn truncates_utf16_buffers_at_the_first_nul() {
        let mut buffer = [0u16; 8];
        for (slot, unit) in buffer.iter_mut().zip("Data".encode_utf16()) {
            *slot = unit;
        }
        assert_eq!(from_wide(&buffer), "Data");
        assert_eq!(from_wide(&[]), "");
    }
}
