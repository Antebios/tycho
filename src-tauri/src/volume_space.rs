//! Free and total space of a folder's volume, for the pane footers
//! (Alpha UX R9). Results are cached briefly per volume so footers in both
//! panes and quick navigation do not re-query the file system.

use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

const CACHE_TTL: Duration = Duration::from_secs(5);

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VolumeSpace {
    pub total_bytes: u64,
    pub free_bytes: u64,
}

fn cache() -> &'static Mutex<HashMap<String, (Instant, VolumeSpace)>> {
    static CACHE: OnceLock<Mutex<HashMap<String, (Instant, VolumeSpace)>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Rejects empty, relative, and non-directory input; returns the canonical
/// directory without a Windows `\\?\` verbatim prefix.
fn validate_directory(path: &str) -> Result<PathBuf, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("A folder path is required.".to_string());
    }
    let candidate = Path::new(trimmed);
    if !candidate.is_absolute() {
        return Err(format!("Path must be absolute: {trimmed}"));
    }
    let canonical = candidate
        .canonicalize()
        .map_err(|e| format!("Folder is unavailable: {trimmed}: {e}"))?;
    if !canonical.is_dir() {
        return Err(format!("Path is not a folder: {trimmed}"));
    }
    Ok(strip_verbatim_prefix(&canonical))
}

#[cfg(windows)]
fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    let text = path.to_string_lossy();
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        return PathBuf::from(format!(r"\\{rest}"));
    }
    if let Some(rest) = text.strip_prefix(r"\\?\") {
        return PathBuf::from(rest);
    }
    path.to_path_buf()
}

#[cfg(not(windows))]
fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    path.to_path_buf()
}

#[cfg(windows)]
fn wide(path: &Path) -> Vec<u16> {
    use std::os::windows::ffi::OsStrExt;
    path.as_os_str().encode_wide().chain(std::iter::once(0)).collect()
}

#[cfg(windows)]
fn volume_key(path: &Path) -> String {
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::GetVolumePathNameW;
    let input = wide(path);
    let mut buffer = [0u16; 1024];
    // SAFETY: `input` is NUL-terminated and `buffer` is a writable slice.
    let ok = unsafe { GetVolumePathNameW(PCWSTR(input.as_ptr()), &mut buffer) };
    if ok.is_ok() {
        let len = buffer.iter().position(|&c| c == 0).unwrap_or(buffer.len());
        return String::from_utf16_lossy(&buffer[..len]).to_lowercase();
    }
    path.to_string_lossy().to_lowercase()
}

#[cfg(unix)]
fn volume_key(path: &Path) -> String {
    use std::os::unix::fs::MetadataExt;
    std::fs::metadata(path)
        .map(|metadata| format!("dev:{}", metadata.dev()))
        .unwrap_or_else(|_| path.to_string_lossy().into_owned())
}

#[cfg(windows)]
fn query_space(path: &Path) -> Result<VolumeSpace, String> {
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
    let input = wide(path);
    let mut free_to_caller = 0u64;
    let mut total = 0u64;
    // SAFETY: `input` is NUL-terminated; the out pointers are valid u64s.
    unsafe {
        GetDiskFreeSpaceExW(
            PCWSTR(input.as_ptr()),
            Some(&mut free_to_caller),
            Some(&mut total),
            None,
        )
    }
    .map_err(|e| format!("Couldn't read free space: {e}"))?;
    Ok(VolumeSpace {
        total_bytes: total,
        free_bytes: free_to_caller,
    })
}

#[cfg(unix)]
fn query_space(path: &Path) -> Result<VolumeSpace, String> {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    let c_path = CString::new(path.as_os_str().as_bytes())
        .map_err(|_| "Path contains a NUL byte.".to_string())?;
    let mut stats: libc::statvfs = unsafe { std::mem::zeroed() };
    // SAFETY: `c_path` is NUL-terminated and `stats` is a valid out pointer.
    if unsafe { libc::statvfs(c_path.as_ptr(), &mut stats) } != 0 {
        return Err(format!(
            "Couldn't read free space: {}",
            std::io::Error::last_os_error()
        ));
    }
    let block = stats.f_frsize as u64;
    Ok(VolumeSpace {
        total_bytes: (stats.f_blocks as u64).saturating_mul(block),
        free_bytes: (stats.f_bavail as u64).saturating_mul(block),
    })
}

pub fn volume_space(path: &str) -> Result<VolumeSpace, String> {
    let directory = validate_directory(path)?;
    let key = volume_key(&directory);
    let now = Instant::now();
    if let Ok(entries) = cache().lock() {
        if let Some((stamp, space)) = entries.get(&key) {
            if now.duration_since(*stamp) < CACHE_TTL {
                return Ok(*space);
            }
        }
    }
    let space = query_space(&directory)?;
    if let Ok(mut entries) = cache().lock() {
        entries.retain(|_, (stamp, _)| now.duration_since(*stamp) < CACHE_TTL);
        entries.insert(key, (now, space));
    }
    Ok(space)
}

#[tauri::command]
pub async fn get_volume_space(path: String) -> Result<VolumeSpace, String> {
    tauri::async_runtime::spawn_blocking(move || volume_space(&path))
        .await
        .map_err(|e| format!("Free-space task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_space_for_the_temp_folder() {
        let temp = std::env::temp_dir();
        let space = volume_space(&temp.to_string_lossy()).expect("temp volume space");
        assert!(space.total_bytes > 0);
        assert!(space.free_bytes <= space.total_bytes);
        assert_eq!(volume_space(&temp.to_string_lossy()).unwrap(), space);
    }

    #[test]
    fn rejects_empty_relative_and_file_paths() {
        assert!(volume_space("").is_err());
        assert!(volume_space("relative/folder").is_err());
        let file = std::env::temp_dir().join(format!("tycho-volume-{}.txt", std::process::id()));
        std::fs::write(&file, b"x").unwrap();
        let result = volume_space(&file.to_string_lossy());
        std::fs::remove_file(&file).ok();
        assert!(result.is_err());
    }

    #[test]
    fn rejects_missing_folders() {
        let missing = std::env::temp_dir().join("tycho-volume-missing-folder-xyz");
        assert!(volume_space(&missing.to_string_lossy()).is_err());
    }

    #[cfg(windows)]
    #[test]
    fn strips_verbatim_prefixes() {
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\C:\Users")),
            PathBuf::from(r"C:\Users")
        );
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\UNC\server\share")),
            PathBuf::from(r"\\server\share")
        );
    }
}
