use base64::Engine;
use regex::{escape, Regex, RegexBuilder};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{ErrorKind, Read},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};
use tauri::{Emitter, Manager};

mod archive;
mod compare_window;
pub mod contribution_broker;
mod developer_tools;
mod diagnostics;
mod directory_watcher;
mod extensions;
mod external_drag;
mod file_compare;
mod folder_compare;
#[cfg_attr(not(target_os = "linux"), allow(dead_code, unused_imports))]
mod kde_service;
#[cfg_attr(not(target_os = "linux"), allow(dead_code, unused_imports))]
mod linux_actions;
mod lua_capability_approvals;
pub mod lua_host;
pub mod lua_plugins;
mod open_with;
mod openvsx;
pub mod personal_lua;
mod platform_theme;
pub mod plugin_contracts;
mod process_execution;
mod selection;
mod shell_host;
mod sidebar_locations;
mod terminal;
mod thumbnails;
pub mod toolbar_contracts;
mod toolbar_execution;
mod toolbar_paths;
mod transfer;
mod vsix;
mod volume_space;
mod window_geometry;
mod window_platform;
use directory_watcher::DirectoryWatcherState;
use platform_theme::PlatformThemeWatcherState;
use terminal::{
    terminal_close, terminal_resize, terminal_snapshot, terminal_spawn, terminal_write,
    TerminalState,
};

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn get_window_platform_info() -> window_platform::WindowPlatformInfo {
    window_platform::current_window_platform_info()
}

/// Starts a native OS file drag from the current Tauri process. The command
/// canonicalizes every path before handing it to the platform implementation.
///
/// Native drag initiation MUST run on the main thread. Windows' `DoDragDrop`
/// is modal, GTK binds the Wayland data source to its owning widget, and AppKit
/// requires the content view plus the live left-button event. The blocking
/// result wait runs separately so the IPC runtime remains responsive.
#[tauri::command]
async fn start_external_file_drag(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    paths: Vec<String>,
) -> Result<external_drag::ExternalFileDragResult, String> {
    let (sender, receiver) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        // Windows starts the drag from the process-wide OLE context, so only
        // the GTK and AppKit paths need the window handle. Keep the parameter
        // unconditionally so the command signature stays identical across
        // platforms, and discard it explicitly where it is not used.
        #[cfg(not(any(target_os = "linux", target_os = "macos")))]
        let _ = &window;

        #[cfg(target_os = "linux")]
        let result = window
            .gtk_window()
            .map_err(|error| format!("Could not access the Linux native window: {error}"))
            .and_then(|gtk_window| external_drag::start_linux(&gtk_window, paths));

        #[cfg(target_os = "macos")]
        let result = window
            .ns_view()
            .map_err(|error| format!("Could not access the macOS native view: {error}"))
            .and_then(|ns_view| external_drag::start_macos(ns_view, paths));

        #[cfg(not(any(target_os = "linux", target_os = "macos")))]
        let result = external_drag::start(paths);

        let _ = sender.send(result);
    })
    .map_err(|error| format!("Could not schedule the native file drag: {error}"))?;

    tauri::async_runtime::spawn_blocking(move || receiver.recv())
        .await
        .map_err(|error| format!("Native file drag task failed: {error}"))?
        .map_err(|error| format!("Native file drag ended unexpectedly: {error}"))?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DirTreeNode {
    name: String,
    path: String,
    is_directory: bool,
    children: Vec<DirTreeNode>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileEntry {
    name: String,
    path: String,
    is_directory: bool,
    /// True when this entry is hidden by the platform's lister policy. Unix
    /// uses dot-prefixed names; Windows uses either dot-prefixed names or the
    /// native Hidden attribute. Virtual entries use a conservative false
    /// fallback because they do not have a native path.
    hidden: bool,
    size: u64,
    modified: u64,
    /// Unix timestamp (seconds); 0 when the filesystem/platform can't report it.
    created: u64,
    /// Unix timestamp (seconds); 0 when the filesystem/platform can't report it.
    accessed: u64,
    /// True when the OS reports the entry as read-only. Owner/group
    /// resolution is intentionally deferred (see docs/MVP2/README.md §19) —
    /// it needs platform-specific work (uid->username on Unix, SID lookup on
    /// Windows) beyond what `std::fs::Metadata` exposes portably.
    readonly: bool,
    /// Native display attributes. Unix entries use the POSIX file-type and
    /// permission string (for example, `-rw-r--r--`); other platforms retain
    /// the portable read-only indication when available.
    attributes: String,
    /// The original absolute path for an item presented by the virtual Trash
    /// listing. Normal filesystem entries leave this unset.
    original_path: Option<String>,
    /// Stable OS trash identifier used to restore exactly one item. This is
    /// intentionally opaque to the frontend.
    trash_id: Option<String>,
    /// Distinguishes virtual Trash entries from regular filesystem entries.
    is_trashed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DirectoryListing {
    path: String,
    entries: Vec<FileEntry>,
}

fn has_dot_prefixed_file_name(path: &Path) -> bool {
    path.file_name()
        .is_some_and(|name| name.to_string_lossy().starts_with('.'))
}

#[cfg(unix)]
fn is_hidden_path(path: &Path) -> bool {
    has_dot_prefixed_file_name(path)
}

#[cfg(windows)]
fn is_hidden_path(path: &Path) -> bool {
    use std::os::windows::ffi::OsStrExt;
    use windows::{
        core::PCWSTR,
        Win32::Storage::FileSystem::{
            GetFileAttributesW, FILE_ATTRIBUTE_HIDDEN, INVALID_FILE_ATTRIBUTES,
        },
    };

    if has_dot_prefixed_file_name(path) {
        return true;
    }

    let mut wide_path = path.as_os_str().encode_wide().collect::<Vec<_>>();
    wide_path.push(0);
    let attributes = unsafe { GetFileAttributesW(PCWSTR(wide_path.as_ptr())) };
    attributes != INVALID_FILE_ATTRIBUTES && attributes & FILE_ATTRIBUTE_HIDDEN.0 != 0
}

#[cfg(not(any(unix, windows)))]
fn is_hidden_path(_path: &Path) -> bool {
    false
}

#[cfg(unix)]
fn display_attributes(metadata: &fs::Metadata) -> String {
    use std::os::unix::fs::PermissionsExt;

    let mode = metadata.permissions().mode();
    let mut attributes = String::with_capacity(10);
    attributes.push(if metadata.is_dir() { 'd' } else { '-' });

    for (bit, marker) in [
        (0o400, 'r'),
        (0o200, 'w'),
        (0o100, 'x'),
        (0o040, 'r'),
        (0o020, 'w'),
        (0o010, 'x'),
        (0o004, 'r'),
        (0o002, 'w'),
        (0o001, 'x'),
    ] {
        attributes.push(if mode & bit != 0 { marker } else { '-' });
    }

    attributes
}

#[cfg(not(unix))]
fn display_attributes(metadata: &fs::Metadata) -> String {
    if metadata.permissions().readonly() {
        "Read-only".to_string()
    } else {
        "—".to_string()
    }
}

/// Stable across renames and aliases. Keep file numbers out of JS numbers,
/// and include birth time where available to distinguish recycled IDs.
pub(crate) fn file_identity(path: &Path) -> Result<String, String> {
    let metadata = fs::metadata(path).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    let id = {
        use std::os::unix::fs::MetadataExt;
        format!("{}:{}", metadata.dev(), metadata.ino())
    };
    #[cfg(windows)]
    let id = {
        use std::os::windows::{fs::OpenOptionsExt, io::AsRawHandle};
        use windows::Win32::{
            Foundation::HANDLE,
            Storage::FileSystem::{
                GetFileInformationByHandle, BY_HANDLE_FILE_INFORMATION, FILE_FLAG_BACKUP_SEMANTICS,
            },
        };
        let file = fs::File::options()
            .access_mode(0)
            .custom_flags(FILE_FLAG_BACKUP_SEMANTICS.0)
            .open(path)
            .map_err(|e| e.to_string())?;
        let mut info = BY_HANDLE_FILE_INFORMATION::default();
        // SAFETY: `file` owns this live handle and `info` is writable.
        unsafe { GetFileInformationByHandle(HANDLE(file.as_raw_handle()), &mut info) }
            .map_err(|e| e.to_string())?;
        format!(
            "{}:{}:{}",
            info.dwVolumeSerialNumber, info.nFileIndexHigh, info.nFileIndexLow
        )
    };
    Ok(format!("{id}:{:?}", metadata.created().ok()))
}

/// The default remains Keep Both. Overwrite requires the inspected pair.
#[derive(Deserialize, Clone, Copy, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
enum ConflictPolicy {
    #[default]
    AutoRename,
    Overwrite,
    Skip,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum FileOperationRequest {
    Rename {
        path: String,
        #[serde(rename = "newName")]
        new_name: String,
    },
    /// Moves the path to the OS trash/recycle bin (reversible via
    /// `restore_from_trash` where the platform supports it).
    Delete {
        path: String,
    },
    /// Bypasses the trash entirely — irreversible. Used for explicit
    /// "Delete Permanently" actions and to clean up undo/redo artifacts
    /// (e.g. undoing a "New File").
    PermanentDelete {
        path: String,
    },
    NewFile {
        directory: String,
        name: String,
    },
    NewFolder {
        directory: String,
        name: String,
    },
    Copy {
        #[serde(rename = "sourcePath")]
        source_path: String,
        #[serde(rename = "targetDirectory")]
        target_directory: String,
        #[serde(rename = "conflictPolicy", default)]
        conflict_policy: ConflictPolicy,
        expected: Option<transfer::ExpectedTransfer>,
    },
    Cut {
        #[serde(rename = "sourcePath")]
        source_path: String,
        #[serde(rename = "targetDirectory")]
        target_directory: String,
        #[serde(rename = "conflictPolicy", default)]
        conflict_policy: ConflictPolicy,
        expected: Option<transfer::ExpectedTransfer>,
    },
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileOperationResponse {
    success: bool,
    /// True when a `Skip` conflict policy caused the operation to be a
    /// deliberate no-op rather than a failure — `success` is still `true`
    /// in this case (nothing went wrong), but callers should not treat the
    /// item as copied/moved (e.g. for undo bookkeeping or "N items copied"
    /// messaging).
    #[serde(default)]
    skipped: bool,
    operation: String,
    source_path: Option<String>,
    target_path: Option<String>,
    error: Option<String>,
}

fn validate_leaf_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("Name cannot be empty".to_string());
    }

    if trimmed.contains('/') || trimmed.contains('\\') {
        return Err("Name cannot contain path separators".to_string());
    }

    Ok(trimmed.to_string())
}

fn copy_path_recursive(source: &Path, target: &Path) -> Result<(), String> {
    if source.is_file() {
        // Do not truncate a file created between name allocation and open.
        let copy = || -> std::io::Result<()> {
            let mut input = fs::File::open(source)?;
            let mut output = fs::File::create_new(target)?;
            std::io::copy(&mut input, &mut output)?;
            output.set_permissions(input.metadata()?.permissions())
        };
        copy()
            .map_err(|e| format!("Failed to copy file {}: {e}", source.display()))
    } else if source.is_dir() {
        fs::create_dir(target)
            .map_err(|e| format!("Failed to create directory {}: {e}", target.display()))?;

        for entry in fs::read_dir(source)
            .map_err(|e| format!("Failed to read directory {}: {e}", source.display()))?
        {
            let entry = entry.map_err(|e| {
                format!(
                    "Failed to read directory entry in {}: {e}",
                    source.display()
                )
            })?;
            let src_path = entry.path();
            let dst_path = target.join(entry.file_name());
            copy_path_recursive(&src_path, &dst_path)?;
        }

        Ok(())
    } else {
        Err(format!(
            "Source path is not a regular file or directory: {}",
            source.display()
        ))
    }
}

fn remove_path(path: &Path) -> Result<(), String> {
    if path.is_dir() {
        fs::remove_dir_all(path)
            .map_err(|e| format!("Failed to remove directory {}: {e}", path.display()))
    } else {
        fs::remove_file(path).map_err(|e| format!("Failed to remove file {}: {e}", path.display()))
    }
}

fn move_path(source: &Path, target: &Path) -> Result<(), String> {
    match fs::rename(source, target) {
        Ok(_) => Ok(()),
        Err(err) if err.kind() == ErrorKind::CrossesDevices => {
            copy_path_recursive(source, target)?;
            remove_path(source)
        }
        Err(err) => Err(format!(
            "Failed to move {} to {}: {err}",
            source.display(),
            target.display()
        )),
    }
}

fn split_name_for_conflict(name: &str, is_dir: bool) -> (String, String) {
    if is_dir {
        return (name.to_string(), String::new());
    }

    if let Some((base, ext)) = name.rsplit_once('.') {
        if !base.is_empty() {
            return (base.to_string(), format!(".{ext}"));
        }
    }

    (name.to_string(), String::new())
}

/// If a conflict-generated base already ends in ` (N)`, return the original
/// base and continue at `N + 1` instead of producing `name (N) (1)`.
/// Parentheses that do not contain a positive integer remain ordinary text.
fn split_conflict_counter(base_name: &str) -> (String, u32) {
    let Some(without_closing) = base_name.strip_suffix(')') else {
        return (base_name.to_string(), 1);
    };
    let Some((base, digits)) = without_closing.rsplit_once(" (") else {
        return (base_name.to_string(), 1);
    };
    let Ok(counter) = digits.parse::<u32>() else {
        return (base_name.to_string(), 1);
    };
    if base.is_empty() || counter == 0 {
        return (base_name.to_string(), 1);
    }
    (base.to_string(), counter.saturating_add(1))
}

fn resolve_unique_target_path(target_dir: &Path, source: &Path) -> Result<PathBuf, String> {
    let file_name = source
        .file_name()
        .ok_or_else(|| "Unable to determine source file name".to_string())?;

    let original_name = file_name.to_string_lossy().to_string();
    let is_dir = source.is_dir();
    let (numbered_base_name, extension) = split_name_for_conflict(&original_name, is_dir);
    let (base_name, mut counter) = split_conflict_counter(&numbered_base_name);

    let mut candidate = target_dir.join(&original_name);
    if !transfer::occupied(&candidate)? {
        return Ok(candidate);
    }

    loop {
        let candidate_name = format!("{base_name} ({counter}){extension}");
        candidate = target_dir.join(candidate_name);
        if !transfer::occupied(&candidate)? {
            return Ok(candidate);
        }
        counter = counter.checked_add(1).ok_or("No unique name available")?;
    }
}

#[tauri::command]
async fn inspect_file_transfers(
    source_paths: Vec<String>,
    target_directory: String,
) -> Result<Vec<transfer::Inspection>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        transfer::inspect(&source_paths, &target_directory)
    })
    .await
    .map_err(|e| format!("Transfer inspection failed: {e}"))
}

fn validate_transfer_paths(
    source_path: &str,
    target_directory: &str,
) -> Result<(PathBuf, PathBuf), String> {
    let source = Path::new(source_path)
        .canonicalize()
        .map_err(|error| format!("Cannot access source '{}': {error}", source_path))?;
    let target_dir = Path::new(target_directory)
        .canonicalize()
        .map_err(|error| format!("Cannot access destination '{}': {error}", target_directory))?;

    if !target_dir.is_dir() {
        return Err(format!(
            "Destination is not a directory: {}",
            target_dir.display()
        ));
    }
    if source.is_dir() && target_dir.starts_with(&source) {
        return Err(
            "Cannot copy or move a folder into itself or one of its descendants".to_string(),
        );
    }
    Ok((source, target_dir))
}

fn file_transfer_lock() -> &'static std::sync::Mutex<()> {
    static LOCK: std::sync::OnceLock<std::sync::Mutex<()>> = std::sync::OnceLock::new();
    LOCK.get_or_init(|| std::sync::Mutex::new(()))
}

// Heavy/blocking filesystem work (recursive copy, delete, etc.) must not run
// directly on a Tauri command handler thread — see `read_dir_tree` for the
// full rationale. The `#[tauri::command] async fn` wrapper below offloads
// this to `spawn_blocking`; this impl stays a plain sync fn so unit tests
// can call it directly without needing an async runtime.
fn execute_file_operation_impl(operation: FileOperationRequest) -> FileOperationResponse {
    let (result, op_name, source_path, target_path, skipped) = match operation {
        FileOperationRequest::Rename { path, new_name } => {
            let source = PathBuf::from(&path);
            let next_name = match validate_leaf_name(&new_name) {
                Ok(name) => name,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
                        skipped: false,
                        operation: "rename".to_string(),
                        source_path: Some(path),
                        target_path: None,
                        error: Some(err),
                    }
                }
            };

            let target = match source.parent() {
                Some(parent) => parent.join(next_name),
                None => {
                    return FileOperationResponse {
                        success: false,
                        skipped: false,
                        operation: "rename".to_string(),
                        source_path: Some(path),
                        target_path: None,
                        error: Some("Cannot rename path without parent directory".to_string()),
                    }
                }
            };

            (
                fs::rename(&source, &target)
                    .map_err(|e| format!("Failed to rename {}: {e}", source.display())),
                "rename".to_string(),
                Some(source.display().to_string()),
                Some(target.display().to_string()),
                false,
            )
        }
        FileOperationRequest::Delete { path } => {
            let source = PathBuf::from(&path);
            (
                trash::delete(&source)
                    .map_err(|e| format!("Failed to move {} to trash: {e}", source.display())),
                "delete".to_string(),
                Some(source.display().to_string()),
                None,
                false,
            )
        }
        FileOperationRequest::PermanentDelete { path } => {
            let source = PathBuf::from(&path);
            (
                remove_path(&source),
                "permanentDelete".to_string(),
                Some(source.display().to_string()),
                None,
                false,
            )
        }
        FileOperationRequest::NewFile { directory, name } => {
            let dir = PathBuf::from(&directory);
            let leaf = match validate_leaf_name(&name) {
                Ok(name) => name,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
                        skipped: false,
                        operation: "newFile".to_string(),
                        source_path: Some(directory),
                        target_path: None,
                        error: Some(err),
                    }
                }
            };
            let target = dir.join(leaf);
            (
                fs::OpenOptions::new()
                    .create_new(true)
                    .write(true)
                    .open(&target)
                    .map(|_| ())
                    .map_err(|e| format!("Failed to create file {}: {e}", target.display())),
                "newFile".to_string(),
                Some(dir.display().to_string()),
                Some(target.display().to_string()),
                false,
            )
        }
        FileOperationRequest::NewFolder { directory, name } => {
            let dir = PathBuf::from(&directory);
            let leaf = match validate_leaf_name(&name) {
                Ok(name) => name,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
                        skipped: false,
                        operation: "newFolder".to_string(),
                        source_path: Some(directory),
                        target_path: None,
                        error: Some(err),
                    }
                }
            };
            let target = dir.join(leaf);
            (
                fs::create_dir(&target)
                    .map_err(|e| format!("Failed to create folder {}: {e}", target.display())),
                "newFolder".to_string(),
                Some(dir.display().to_string()),
                Some(target.display().to_string()),
                false,
            )
        }
        FileOperationRequest::Copy {
            source_path,
            target_directory,
            conflict_policy,
            expected,
        } => {
            return transfer::execute(
                false,
                source_path,
                target_directory,
                conflict_policy,
                expected,
            )
        }
        FileOperationRequest::Cut {
            source_path,
            target_directory,
            conflict_policy,
            expected,
        } => {
            return transfer::execute(
                true,
                source_path,
                target_directory,
                conflict_policy,
                expected,
            )
        }
    };

    match result {
        Ok(_) => FileOperationResponse {
            success: true,
            skipped,
            operation: op_name,
            source_path,
            target_path,
            error: None,
        },
        Err(error) => FileOperationResponse {
            success: false,
            skipped: false,
            operation: op_name,
            source_path,
            target_path,
            error: Some(error),
        },
    }
}

// File operations (recursive copy/move/delete) can involve arbitrarily large
// directory trees. Run the blocking work on Tauri's blocking thread pool
// (`spawn_blocking`) instead of the command-dispatch thread so it can never
// stall other in-flight IPC calls or freeze the UI.
#[tauri::command]
async fn execute_file_operation(operation: FileOperationRequest) -> FileOperationResponse {
    match tauri::async_runtime::spawn_blocking(move || execute_file_operation_impl(operation)).await
    {
        Ok(response) => response,
        Err(join_error) => FileOperationResponse {
            success: false,
            skipped: false,
            operation: "unknown".to_string(),
            source_path: None,
            target_path: None,
            error: Some(format!("File operation task failed: {join_error}")),
        },
    }
}

#[tauri::command]
async fn execute_archive_operation(
    app: tauri::AppHandle,
    operation: archive::ArchiveOperationRequest,
    request_id: String,
) -> Result<archive::ArchiveOperationResponse, String> {
    tauri::async_runtime::spawn_blocking(move || {
        archive::execute(operation, request_id, |progress| {
            let _ = app.emit("archive-operation-progress", progress);
        })
    })
    .await
    .map_err(|error| format!("Archive operation task failed: {error}"))?
}

#[tauri::command]
async fn inspect_archive_conflicts(
    archive_path: String,
    destination_directory: Option<String>,
) -> Result<archive::ArchiveConflictInspection, String> {
    tauri::async_runtime::spawn_blocking(move || {
        archive::inspect_conflicts(&archive_path, destination_directory.as_deref())
    })
    .await
    .map_err(|error| format!("Archive inspection task failed: {error}"))?
}

#[tauri::command]
fn cancel_archive_operation(request_id: String) -> Result<(), String> {
    archive::cancel(&request_id)
}

// Restoring an item from the OS trash by its *original path* is only
// supported by the `trash` crate's `os_limited` module (Windows and
// Freedesktop-Trash-spec Linux) — macOS has no equivalent OS-level API.
// Rather than fail at compile time on macOS, this function is compiled on
// every platform and returns a clear "unsupported" error there, so the
// frontend's undo stack can degrade gracefully (disable the Undo action for
// a delete instead of crashing/erroring at build time).
fn restore_from_trash_impl(original_path: String) -> Result<(), String> {
    restore_from_trash_platform(original_path)
}

#[cfg(any(
    target_os = "windows",
    all(
        unix,
        not(target_os = "macos"),
        not(target_os = "ios"),
        not(target_os = "android")
    )
))]
mod trash_path {
    use std::path::{Path, PathBuf};

    /// Normalizes a path so it can be compared against the original paths
    /// recorded by the OS trash.
    ///
    /// The trash stores the *canonical* original path, but the path handed to
    /// us is often a different-yet-equivalent spelling of the same file — most
    /// commonly a Windows 8.3 short name (`C:\Users\RICHAR~1.NUN\...`, which is
    /// what `std::env::temp_dir()` yields when the account name is long), or a
    /// different letter case. Plain `PathBuf` equality misses those and the
    /// restore fails with a spurious "No trashed item found".
    ///
    /// The deleted leaf no longer exists, so it can't be canonicalized
    /// directly; canonicalize the parent directory (which does still exist) and
    /// rejoin the file name. If the parent is gone too, fall back to the path
    /// as given rather than failing outright.
    pub fn normalize(path: &Path) -> PathBuf {
        let (Some(parent), Some(name)) = (path.parent(), path.file_name()) else {
            return path.to_path_buf();
        };

        match std::fs::canonicalize(parent) {
            Ok(canonical_parent) => strip_verbatim_prefix(&canonical_parent).join(name),
            Err(_) => path.to_path_buf(),
        }
    }

    /// Compares two already-normalized paths using the host's filename
    /// case-sensitivity rules.
    pub fn matches(a: &Path, b: &Path) -> bool {
        #[cfg(windows)]
        {
            a.as_os_str()
                .to_string_lossy()
                .eq_ignore_ascii_case(&b.as_os_str().to_string_lossy())
        }
        #[cfg(not(windows))]
        {
            a == b
        }
    }

    /// `fs::canonicalize` hands back a `\\?\`-prefixed verbatim path on
    /// Windows, while the Recycle Bin records the plain form — strip the prefix
    /// so the two are comparable. UNC paths need the `UNC\` segment folded back
    /// into a leading `\\` rather than simply dropped.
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
}

#[cfg(any(
    target_os = "windows",
    all(
        unix,
        not(target_os = "macos"),
        not(target_os = "ios"),
        not(target_os = "android")
    )
))]
fn restore_from_trash_platform(original_path: String) -> Result<(), String> {
    let target = trash_path::normalize(Path::new(&original_path));
    let items =
        trash::os_limited::list().map_err(|e| format!("Failed to read trash contents: {e}"))?;

    // Multiple deletes of the same path can exist in the trash; restore the
    // most recently deleted match for `original_path`.
    let mut candidates: Vec<_> = items
        .into_iter()
        .filter(|item| trash_path::matches(&trash_path::normalize(&item.original_path()), &target))
        .collect();
    candidates.sort_by_key(|item| item.time_deleted);

    let item = candidates
        .pop()
        .ok_or_else(|| format!("No trashed item found for {}", target.display()))?;

    trash::os_limited::restore_all(vec![item])
        .map_err(|e| format!("Failed to restore {} from trash: {e}", target.display()))
}

#[cfg(any(
    target_os = "windows",
    all(
        unix,
        not(target_os = "macos"),
        not(target_os = "ios"),
        not(target_os = "android")
    )
))]
fn restore_trash_item_platform(trash_id: String) -> Result<(), String> {
    let item = trash::os_limited::list()
        .map_err(|error| format!("Failed to read trash contents: {error}"))?
        .into_iter()
        .find(|item| item.id.to_string_lossy() == trash_id)
        .ok_or_else(|| "The selected trash item is no longer available".to_string())?;

    trash::os_limited::restore_all(vec![item])
        .map_err(|error| format!("Failed to restore selected trash item: {error}"))
}

#[cfg(not(any(
    target_os = "windows",
    all(
        unix,
        not(target_os = "macos"),
        not(target_os = "ios"),
        not(target_os = "android")
    )
)))]
fn restore_trash_item_platform(_trash_id: String) -> Result<(), String> {
    Err("Restoring from trash is not supported on this platform".to_string())
}

#[cfg(not(any(
    target_os = "windows",
    all(
        unix,
        not(target_os = "macos"),
        not(target_os = "ios"),
        not(target_os = "android")
    )
)))]
fn restore_from_trash_platform(_original_path: String) -> Result<(), String> {
    Err("Restoring from trash is not supported on this platform".to_string())
}

#[tauri::command]
async fn restore_from_trash(original_path: String) -> Result<(), String> {
    match tauri::async_runtime::spawn_blocking(move || restore_from_trash_impl(original_path)).await
    {
        Ok(result) => result,
        Err(join_error) => Err(format!("Restore task failed: {join_error}")),
    }
}

#[tauri::command]
async fn restore_trash_item(trash_id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || restore_trash_item_platform(trash_id))
        .await
        .map_err(|error| format!("Restore task failed: {error}"))?
}

fn build_tree(path: &PathBuf, depth: u8) -> Result<DirTreeNode, String> {
    let metadata = fs::metadata(path)
        .map_err(|e| format!("Failed to read metadata for {}: {e}", path.display()))?;

    let is_directory = metadata.is_dir();
    let name = path
        .file_name()
        .map(|v| v.to_string_lossy().to_string())
        .unwrap_or_else(|| path.display().to_string());

    let mut node = DirTreeNode {
        name,
        path: path.display().to_string(),
        is_directory,
        children: Vec::new(),
    };

    if !is_directory || depth == 0 {
        return Ok(node);
    }

    let children = fs::read_dir(path)
        .map_err(|e| format!("Failed to read directory {}: {e}", path.display()))?
        .filter_map(|entry| entry.ok().map(|e| e.path()));

    for child_path in children {
        if let Ok(child) = build_tree(&child_path, depth - 1) {
            node.children.push(child);
        }
    }
    node.children
        .sort_by_cached_key(|child| (!child.is_directory, child.name.to_lowercase()));

    Ok(node)
}

fn read_dir_tree_impl(
    root_path: Option<String>,
    max_depth: Option<u8>,
) -> Result<DirTreeNode, String> {
    let depth = max_depth.unwrap_or(4);
    let root = if let Some(path) = root_path {
        PathBuf::from(path)
    } else {
        std::env::current_dir().map_err(|e| format!("Failed to resolve current directory: {e}"))?
    };

    build_tree(&root, depth)
}

// `read_dir_tree` recursively walks the directory tree up to `max_depth`
// levels deep, synchronously reading every entry in every subdirectory it
// encounters (e.g. large `node_modules`/`.cache`/`.git` trees can mean tens
// of thousands of filesystem calls). Tauri v2 does not run non-async command
// handlers on a background thread automatically — a slow synchronous command
// body blocks the same thread pool used to dispatch all other IPC calls,
// which freezes the entire UI (reported symptom: reopening the Explorer
// panel, or navigating via the breadcrumb — both of which re-trigger this
// command — would hang the whole app). Offload the blocking walk to
// `spawn_blocking` so it never stalls the UI or other pending IPC calls.
#[tauri::command]
async fn read_dir_tree(
    root_path: Option<String>,
    max_depth: Option<u8>,
) -> Result<DirTreeNode, String> {
    tauri::async_runtime::spawn_blocking(move || read_dir_tree_impl(root_path, max_depth))
        .await
        .map_err(|e| format!("Directory tree read task failed: {e}"))?
}

fn list_directory_impl(path: String) -> Result<DirectoryListing, String> {
    let dir_path = PathBuf::from(&path);

    if !dir_path.is_dir() {
        return Err(format!("Path is not a directory: {}", path));
    }

    let to_secs = |t: std::io::Result<std::time::SystemTime>| -> u64 {
        t.ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0)
    };

    let mut entries: Vec<FileEntry> = fs::read_dir(&dir_path)
        .map_err(|e| format!("Failed to read directory {}: {e}", path))?
        .filter_map(|entry| {
            entry.ok().and_then(|e| {
                let metadata = e.metadata().ok()?;

                Some(FileEntry {
                    name: e.file_name().to_string_lossy().to_string(),
                    path: e.path().display().to_string(),
                    is_directory: metadata.is_dir(),
                    hidden: is_hidden_path(&e.path()),
                    size: metadata.len(),
                    modified: to_secs(metadata.modified()),
                    created: to_secs(metadata.created()),
                    accessed: to_secs(metadata.accessed()),
                    readonly: metadata.permissions().readonly(),
                    attributes: display_attributes(&metadata),
                    original_path: None,
                    trash_id: None,
                    is_trashed: false,
                })
            })
        })
        .collect();

    sort_listing(&mut entries);

    Ok(DirectoryListing {
        path: dir_path.display().to_string(),
        entries,
    })
}

#[cfg(any(
    target_os = "windows",
    all(
        unix,
        not(target_os = "macos"),
        not(target_os = "ios"),
        not(target_os = "android")
    )
))]
fn list_trash_impl() -> Result<DirectoryListing, String> {
    use trash::TrashItemSize;

    let mut entries = trash::os_limited::list()
        .map_err(|error| format!("Failed to read trash contents: {error}"))?
        .into_iter()
        .filter_map(|item| {
            let trash_id = item.id.to_string_lossy().into_owned();
            if trash_id.is_empty() {
                return None;
            }
            let (is_directory, size) = match trash::os_limited::metadata(&item)
                .ok()
                .map(|metadata| metadata.size)
            {
                Some(TrashItemSize::Bytes(size)) => (false, size),
                Some(TrashItemSize::Entries(_)) => (true, 0),
                None => (false, 0),
            };
            Some(FileEntry {
                name: item.name.to_string_lossy().into_owned(),
                path: format!("tycho://trash-item/{trash_id}"),
                is_directory,
                hidden: false,
                size,
                modified: item.time_deleted.max(0) as u64,
                created: 0,
                accessed: 0,
                readonly: false,
                attributes: "—".to_string(),
                original_path: Some(item.original_path().to_string_lossy().into_owned()),
                trash_id: Some(trash_id),
                is_trashed: true,
            })
        })
        .collect::<Vec<_>>();
    entries.sort_by_key(|entry| std::cmp::Reverse(entry.modified));

    Ok(DirectoryListing {
        path: "tycho://trash".to_string(),
        entries,
    })
}

#[cfg(not(any(
    target_os = "windows",
    all(
        unix,
        not(target_os = "macos"),
        not(target_os = "ios"),
        not(target_os = "android")
    )
)))]
fn list_trash_impl() -> Result<DirectoryListing, String> {
    Err("Browsing trash is not supported on this platform".to_string())
}

#[tauri::command]
async fn list_trash() -> Result<DirectoryListing, String> {
    tauri::async_runtime::spawn_blocking(list_trash_impl)
        .await
        .map_err(|error| format!("Trash listing task failed: {error}"))?
}

// `list_directory` reads every entry (with metadata) in a single directory.
// This is normally fast, but can still stall on slow/network filesystems or
// very large directories — offload it the same way as `read_dir_tree` so a
// slow read never blocks other pending IPC calls.
#[tauri::command]
async fn list_directory(path: String) -> Result<DirectoryListing, String> {
    tauri::async_runtime::spawn_blocking(move || list_directory_impl(path))
        .await
        .map_err(|e| format!("Directory listing task failed: {e}"))?
}

/// Builds a `FileEntry` for one explicit path, or `None` when it no longer
/// exists / can't be stat'ed.
fn file_entry_for_path(path: &Path) -> Option<FileEntry> {
    let metadata = fs::metadata(path).ok()?;
    let to_secs = |t: std::io::Result<std::time::SystemTime>| -> u64 {
        t.ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0)
    };

    Some(FileEntry {
        name: path
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            // A drive root (`C:\`) or `/` has no file name; fall back to the
            // path itself so the row is never blank.
            .unwrap_or_else(|| path.display().to_string()),
        path: path.display().to_string(),
        is_directory: metadata.is_dir(),
        hidden: is_hidden_path(path),
        size: metadata.len(),
        modified: to_secs(metadata.modified()),
        created: to_secs(metadata.created()),
        accessed: to_secs(metadata.accessed()),
        readonly: metadata.permissions().readonly(),
        attributes: display_attributes(&metadata),
        original_path: None,
        trash_id: None,
        is_trashed: false,
    })
}

fn sort_listing(entries: &mut [FileEntry]) {
    entries.sort_by_cached_key(|entry| (!entry.is_directory, entry.name.to_lowercase()));
}

fn list_paths_impl(paths: Vec<String>) -> DirectoryListing {
    let mut entries: Vec<FileEntry> = paths
        .iter()
        .filter_map(|path| file_entry_for_path(Path::new(path)))
        .collect();

    sort_listing(&mut entries);

    DirectoryListing {
        path: String::new(),
        entries,
    }
}

/// Lists an explicit, unordered set of paths as if they were the contents of
/// one directory. Backs the editable Libraries section, whose members are
/// arbitrary files and folders from anywhere on disk.
///
/// Members that no longer exist are skipped rather than failing the call — a
/// library outliving one of its folders is expected, not an error.
#[tauri::command]
async fn list_paths(paths: Vec<String>) -> Result<DirectoryListing, String> {
    tauri::async_runtime::spawn_blocking(move || list_paths_impl(paths))
        .await
        .map_err(|e| format!("Path listing task failed: {e}"))
}

// -----------------------------------------------------------------------
// Metadata / Properties panel support (MVP2 §6): recursive folder size +
// item-count computation, cancellable via a request id so the frontend can
// abandon a slow walk on a huge tree without blocking anything else.
// -----------------------------------------------------------------------

fn cancellation_registry() -> &'static std::sync::Mutex<
    std::collections::HashMap<String, std::sync::Arc<std::sync::atomic::AtomicBool>>,
> {
    static REGISTRY: std::sync::OnceLock<
        std::sync::Mutex<
            std::collections::HashMap<String, std::sync::Arc<std::sync::atomic::AtomicBool>>,
        >,
    > = std::sync::OnceLock::new();
    REGISTRY.get_or_init(|| std::sync::Mutex::new(std::collections::HashMap::new()))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FolderSummary {
    total_size: u64,
    file_count: u64,
    dir_count: u64,
    cancelled: bool,
}

fn walk_folder_summary(
    dir: &Path,
    flag: &std::sync::atomic::AtomicBool,
    summary: &mut FolderSummary,
) {
    let Ok(read_dir) = fs::read_dir(dir) else {
        return;
    };
    for entry in read_dir.flatten() {
        if flag.load(std::sync::atomic::Ordering::Relaxed) {
            summary.cancelled = true;
            return;
        }
        let Ok(metadata) = entry.metadata() else {
            continue;
        };
        if metadata.is_dir() {
            summary.dir_count += 1;
            walk_folder_summary(&entry.path(), flag, summary);
            if summary.cancelled {
                return;
            }
        } else {
            summary.file_count += 1;
            summary.total_size += metadata.len();
        }
    }
}

fn compute_path_metadata_impl(path: String, request_id: String) -> Result<FolderSummary, String> {
    let target = PathBuf::from(&path);
    let flag = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    cancellation_registry()
        .lock()
        .map_err(|e| format!("Cancellation registry poisoned: {e}"))?
        .insert(request_id.clone(), flag.clone());

    let mut summary = FolderSummary {
        total_size: 0,
        file_count: 0,
        dir_count: 0,
        cancelled: false,
    };

    if target.is_dir() {
        walk_folder_summary(&target, &flag, &mut summary);
    } else if let Ok(metadata) = fs::metadata(&target) {
        summary.file_count = 1;
        summary.total_size = metadata.len();
    }

    cancellation_registry()
        .lock()
        .map_err(|e| format!("Cancellation registry poisoned: {e}"))?
        .remove(&request_id);

    Ok(summary)
}

/// Recursively computes a folder's total size and file/subfolder counts for
/// the Properties/Metadata panel (§6). Runs off the IPC thread pool (same
/// `spawn_blocking` pattern as `read_dir_tree`/`list_directory`) since large
/// trees can take a while; cancellable via `cancel_path_metadata` using the
/// same `request_id`.
#[tauri::command]
async fn compute_path_metadata(path: String, request_id: String) -> Result<FolderSummary, String> {
    tauri::async_runtime::spawn_blocking(move || compute_path_metadata_impl(path, request_id))
        .await
        .map_err(|e| format!("Metadata computation task failed: {e}"))?
}

/// Signals an in-progress `compute_path_metadata` call (matched by
/// `request_id`) to stop early. A no-op if the request already finished or
/// was never started (e.g. a race between completion and cancellation).
#[tauri::command]
fn cancel_path_metadata(request_id: String) -> Result<(), String> {
    if let Some(flag) = cancellation_registry()
        .lock()
        .map_err(|e| format!("Cancellation registry poisoned: {e}"))?
        .get(&request_id)
    {
        flag.store(true, std::sync::atomic::Ordering::Relaxed);
    }
    Ok(())
}

const PREVIEW_TEXT_MAX_BYTES: usize = 65_536; // 64 KB
const PREVIEW_IMAGE_MAX_BYTES: u64 = 8 * 1024 * 1024; // 8 MB
const PREVIEW_MEDIA_MAX_BYTES: u64 = 32 * 1024 * 1024; // 32 MB

/// Result of a side-panel Preview-tab request: text content, an inline
/// base64 image data URL, or an "unsupported" reason shown as a placeholder.
/// Returning bytes directly (rather than relying on Tauri's asset protocol)
/// keeps preview support self-contained without touching capability scopes.
#[derive(Serialize, Debug)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum FilePreview {
    Text {
        content: String,
        truncated: bool,
    },
    Markdown {
        content: String,
        truncated: bool,
    },
    Image {
        #[serde(rename = "dataUrl")]
        data_url: String,
    },
    Media {
        #[serde(rename = "dataUrl")]
        data_url: String,
        #[serde(rename = "mediaKind")]
        media_kind: &'static str,
    },
    Unsupported {
        reason: String,
    },
}

fn guess_image_mime(ext: &str) -> Option<&'static str> {
    match ext.to_lowercase().as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "gif" => Some("image/gif"),
        "webp" => Some("image/webp"),
        "bmp" => Some("image/bmp"),
        "svg" => Some("image/svg+xml"),
        "ico" => Some("image/x-icon"),
        _ => None,
    }
}

fn guess_media_mime(ext: &str) -> Option<(&'static str, &'static str)> {
    match ext.to_lowercase().as_str() {
        "mp3" => Some(("audio/mpeg", "audio")),
        "wav" => Some(("audio/wav", "audio")),
        "ogg" => Some(("audio/ogg", "audio")),
        "flac" => Some(("audio/flac", "audio")),
        "m4a" => Some(("audio/mp4", "audio")),
        "mp4" => Some(("video/mp4", "video")),
        "webm" => Some(("video/webm", "video")),
        "mov" => Some(("video/quicktime", "video")),
        _ => None,
    }
}

fn is_markdown_ext(ext: &str) -> bool {
    matches!(ext.to_lowercase().as_str(), "md" | "markdown")
}

/// Heuristic text/binary sniff: a NUL byte in the sampled prefix almost
/// always indicates a binary file.
fn looks_like_text(bytes: &[u8]) -> bool {
    !bytes.contains(&0)
}

fn read_file_preview_impl(path: String) -> Result<FilePreview, String> {
    let file_path = Path::new(&path);
    if !file_path.is_absolute() || path.contains('\0') {
        return Err("Preview requires an absolute file path.".into());
    }
    let metadata = fs::metadata(file_path).map_err(|e| {
        if e.kind() == std::io::ErrorKind::NotFound {
            "File is missing.".to_string()
        } else {
            e.to_string()
        }
    })?;

    if metadata.is_dir() {
        return Ok(FilePreview::Unsupported {
            reason: "Directories don't have a preview.".to_string(),
        });
    }
    if !metadata.is_file() {
        return Ok(FilePreview::Unsupported {
            reason: "Only regular files can be previewed.".to_string(),
        });
    }

    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_string();

    // Also bound the actual read in case the file grows after metadata().
    let read_bounded = |limit: u64| -> Result<Option<Vec<u8>>, String> {
        if metadata.len() > limit {
            return Ok(None);
        }
        let mut bytes = Vec::with_capacity(metadata.len() as usize);
        fs::File::open(file_path)
            .and_then(|file| file.take(limit + 1).read_to_end(&mut bytes))
            .map_err(|e| e.to_string())?;
        Ok((bytes.len() as u64 <= limit).then_some(bytes))
    };
    if let Some(mime) = guess_image_mime(&ext) {
        let Some(bytes) = read_bounded(PREVIEW_IMAGE_MAX_BYTES)? else {
            return Ok(FilePreview::Unsupported {
                reason: "Image is too large to preview.".to_string(),
            });
        };
        let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
        return Ok(FilePreview::Image {
            data_url: format!("data:{};base64,{}", mime, encoded),
        });
    }

    if let Some((mime, media_kind)) = guess_media_mime(&ext) {
        let Some(bytes) = read_bounded(PREVIEW_MEDIA_MAX_BYTES)? else {
            return Ok(FilePreview::Unsupported {
                reason: "Media file is too large to preview.".to_string(),
            });
        };
        let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
        return Ok(FilePreview::Media {
            data_url: format!("data:{};base64,{}", mime, encoded),
            media_kind,
        });
    }

    // Text/markdown fallback: only read up to PREVIEW_TEXT_MAX_BYTES rather
    // than the whole file. Previously this called `fs::read(file_path)`
    // unconditionally, loading the *entire* file into memory before
    // truncating the sample — for a large file (multi-hundred-MB+ log,
    // dump, etc.) that full synchronous read/allocation could take long
    // enough to make the whole app appear to hang, especially when a rapid
    // sequence of selections (e.g. hover type-ahead cycling through several
    // entries in quick succession) queues up multiple such reads at once.
    let mut file = fs::File::open(file_path).map_err(|e| e.to_string())?;
    let sample_len = (metadata.len() as usize).min(PREVIEW_TEXT_MAX_BYTES);
    let mut sample = Vec::with_capacity(sample_len);
    file.by_ref()
        .take(PREVIEW_TEXT_MAX_BYTES as u64)
        .read_to_end(&mut sample)
        .map_err(|e| e.to_string())?;
    let truncated = metadata.len() > PREVIEW_TEXT_MAX_BYTES as u64;

    if !looks_like_text(&sample) {
        return Ok(FilePreview::Unsupported {
            reason: "Binary file — no text preview available.".to_string(),
        });
    }

    let content = String::from_utf8_lossy(&sample).to_string();
    if is_markdown_ext(&ext) {
        return Ok(FilePreview::Markdown { content, truncated });
    }

    Ok(FilePreview::Text { content, truncated })
}

// Preview reads can touch large files (bounded by PREVIEW_*_MAX_BYTES, but
// still real disk I/O, plus base64 encoding for images) — offload to
// `spawn_blocking` for the same reason as the other filesystem commands.
#[tauri::command]
async fn read_file_preview(path: String) -> Result<FilePreview, String> {
    tauri::async_runtime::spawn_blocking(move || read_file_preview_impl(path))
        .await
        .map_err(|e| format!("File preview task failed: {e}"))?
}

#[tauri::command]
async fn get_thumbnail(
    state: tauri::State<'_, thumbnails::ThumbnailState>,
    path: String,
) -> Result<thumbnails::ThumbnailResult, String> {
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || state.get_or_generate(&path))
        .await
        .map_err(|e| format!("Thumbnail task failed: {e}"))?
}

#[tauri::command]
fn get_home_directory() -> Result<String, String> {
    dirs::home_dir()
        .ok_or_else(|| "Unable to determine home directory".to_string())
        .map(|path| path.display().to_string())
}

// -----------------------------------------------------------------------
// Search: powers the Search side panel's advanced (recursive filename +
// file-content) search, in addition to the client-side quick filter that
// operates on an already-loaded directory listing.
// -----------------------------------------------------------------------

const SEARCH_CONTENT_MAX_BYTES: u64 = 2 * 1024 * 1024; // 2 MB
const SEARCH_MAX_MATCHES_PER_FILE: usize = 5;
const SEARCH_MAX_VISITED_ENTRIES: usize = 20_000;
const SEARCH_DEFAULT_MAX_RESULTS: usize = 500;

#[derive(Deserialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "lowercase")]
enum SearchMode {
    Name,
    Content,
    /// Filters by filename (`name_pattern`) first, then searches the
    /// content of only the files that passed that filter — e.g. "search
    /// for `TODO` only inside `*.rs` files".
    Combined,
}

/// Which kinds of entries an advanced search should consider — an
/// independent filter from `SearchMode` (which governs *how* a match is
/// found: by name vs. by content), letting a "content" search still be
/// scoped to files only (the common case) while a "name" search can be
/// narrowed to just directories.
#[derive(Deserialize, Clone, Copy, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
enum SearchEntryType {
    #[default]
    Any,
    Files,
    Directories,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SearchRequest {
    root_path: String,
    query: String,
    mode: SearchMode,
    use_regex: bool,
    case_sensitive: bool,
    whole_word: bool,
    include_subdirectories: bool,
    max_results: Option<usize>,
    /// Filename pattern used only in `SearchMode::Combined` to narrow which
    /// files get content-searched. Ignored in `Name`/`Content` modes.
    name_pattern: Option<String>,
    #[serde(default)]
    entry_type: SearchEntryType,
    min_size: Option<u64>,
    max_size: Option<u64>,
    /// Unix timestamps (seconds) — inclusive bounds on last-modified time.
    modified_after: Option<u64>,
    modified_before: Option<u64>,
    /// Unix timestamps (seconds) — inclusive bounds on file creation
    /// ("birth") time. Not all filesystems report this; entries whose
    /// creation time can't be read are excluded whenever either bound is
    /// set (see `SearchFilters::matches_metadata`).
    created_after: Option<u64>,
    created_before: Option<u64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SearchNameMatch {
    name: String,
    path: String,
    is_directory: bool,
    size: u64,
    modified: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SearchContentMatch {
    path: String,
    name: String,
    line_number: usize,
    line_text: String,
    match_start: usize,
    match_end: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SearchResponse {
    name_matches: Vec<SearchNameMatch>,
    content_matches: Vec<SearchContentMatch>,
    truncated: bool,
}

/// Builds the compiled matcher for a search request. Plain-text queries are
/// escaped before compiling so special regex characters are treated
/// literally; `whole_word` wraps the resulting pattern in `\b...\b`
/// boundaries regardless of whether the query is a raw regex or literal
/// text, since "whole word" is a reasonable independent modifier layered on
/// top of either.
fn build_search_regex(
    query: &str,
    use_regex: bool,
    case_sensitive: bool,
    whole_word: bool,
) -> Result<Regex, String> {
    let base_pattern = if use_regex {
        query.to_string()
    } else {
        escape(query)
    };

    let pattern = if whole_word {
        format!(r"\b(?:{})\b", base_pattern)
    } else {
        base_pattern
    };

    RegexBuilder::new(&pattern)
        .case_insensitive(!case_sensitive)
        .build()
        .map_err(|e| format!("Invalid search pattern: {e}"))
}

/// Converts a filesystem timestamp (`Metadata::modified()`/`created()`,
/// which return `io::Result<SystemTime>`) into Unix seconds, or `None` if
/// unsupported/unavailable on this platform or filesystem.
fn file_time_secs(time: std::io::Result<std::time::SystemTime>) -> Option<u64> {
    time.ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
}

/// File-metadata search constraints, independent of the name/content text
/// match: entry type (files/directories/any), size range, and
/// last-modified/created date ranges. Bundled separately from
/// `SearchRequest` so `search_directory` doesn't need to know about every
/// request field, and so `has_metadata_constraints()` can gate an extra
/// `metadata()` syscall per visited entry only when it's actually needed.
struct SearchFilters {
    entry_type: SearchEntryType,
    min_size: Option<u64>,
    max_size: Option<u64>,
    modified_after: Option<u64>,
    modified_before: Option<u64>,
    created_after: Option<u64>,
    created_before: Option<u64>,
}

impl SearchFilters {
    fn from_request(request: &SearchRequest) -> Self {
        Self {
            entry_type: request.entry_type,
            min_size: request.min_size,
            max_size: request.max_size,
            modified_after: request.modified_after,
            modified_before: request.modified_before,
            created_after: request.created_after,
            created_before: request.created_before,
        }
    }

    fn has_metadata_constraints(&self) -> bool {
        self.min_size.is_some()
            || self.max_size.is_some()
            || self.modified_after.is_some()
            || self.modified_before.is_some()
            || self.created_after.is_some()
            || self.created_before.is_some()
    }

    fn has_any_constraints(&self) -> bool {
        self.entry_type != SearchEntryType::Any || self.has_metadata_constraints()
    }

    fn matches_entry_type(&self, is_dir: bool) -> bool {
        match self.entry_type {
            SearchEntryType::Any => true,
            SearchEntryType::Files => !is_dir,
            SearchEntryType::Directories => is_dir,
        }
    }

    /// Size filters only apply to files — directory "size" as reported by
    /// the filesystem (e.g. a fixed 4KB inode block) isn't meaningful to a
    /// user filtering by file size, so directories always pass this part
    /// of the check regardless of the requested range.
    fn matches_metadata(&self, metadata: &fs::Metadata, is_dir: bool) -> bool {
        if !is_dir {
            if let Some(min) = self.min_size {
                if metadata.len() < min {
                    return false;
                }
            }
            if let Some(max) = self.max_size {
                if metadata.len() > max {
                    return false;
                }
            }
        }

        if self.modified_after.is_some() || self.modified_before.is_some() {
            match file_time_secs(metadata.modified()) {
                Some(secs) => {
                    if let Some(after) = self.modified_after {
                        if secs < after {
                            return false;
                        }
                    }
                    if let Some(before) = self.modified_before {
                        if secs > before {
                            return false;
                        }
                    }
                }
                // Filter requested but the filesystem/platform can't report
                // it for this entry — exclude rather than guess.
                None => return false,
            }
        }

        if self.created_after.is_some() || self.created_before.is_some() {
            match file_time_secs(metadata.created()) {
                Some(secs) => {
                    if let Some(after) = self.created_after {
                        if secs < after {
                            return false;
                        }
                    }
                    if let Some(before) = self.created_before {
                        if secs > before {
                            return false;
                        }
                    }
                }
                None => return false,
            }
        }

        true
    }
}

#[derive(Default)]
struct WorkspaceSearchState(Mutex<std::collections::HashMap<String, Arc<AtomicBool>>>);

struct SearchAccumulator<'a> {
    cancelled: &'a AtomicBool,
    name_matches: Vec<SearchNameMatch>,
    content_matches: Vec<SearchContentMatch>,
    visited: usize,
    max_results: usize,
    truncated: bool,
}

impl SearchAccumulator<'_> {
    fn total(&self) -> usize {
        self.name_matches.len() + self.content_matches.len()
    }

    fn is_full(&self) -> bool {
        self.total() >= self.max_results
    }

    fn cancelled(&self) -> bool {
        self.cancelled.load(Ordering::Relaxed)
    }
}

/// Scans a single file's lines for regex matches, appending up to
/// `SEARCH_MAX_MATCHES_PER_FILE` content matches. Skips files that are too
/// large or that look binary (reusing the same heuristic as file preview).
fn search_file_contents(path: &Path, regex: &Regex, acc: &mut SearchAccumulator) {
    if acc.cancelled() {
        return;
    }
    let metadata = match fs::metadata(path) {
        Ok(m) => m,
        Err(_) => return,
    };
    if metadata.len() > SEARCH_CONTENT_MAX_BYTES || acc.cancelled() {
        return;
    }

    let bytes = match fs::read(path) {
        Ok(b) => b,
        Err(_) => return,
    };
    if !looks_like_text(&bytes[..bytes.len().min(4096)]) {
        return;
    }

    let text = String::from_utf8_lossy(&bytes);
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();

    let mut matches_in_file = 0;
    for (idx, line) in text.lines().enumerate() {
        if acc.cancelled() || matches_in_file >= SEARCH_MAX_MATCHES_PER_FILE || acc.is_full() {
            break;
        }
        if let Some(m) = regex.find(line) {
            acc.content_matches.push(SearchContentMatch {
                path: path.display().to_string(),
                name: name.clone(),
                line_number: idx + 1,
                line_text: line.trim().chars().take(300).collect(),
                match_start: m.start(),
                match_end: m.end(),
            });
            matches_in_file += 1;
        }
    }
}

/// Walks a directory (optionally recursing into subdirectories), testing
/// filenames and/or file contents against `name_regex`/`content_regex`
/// depending on `mode`, and narrowing candidates by `filters` (entry type /
/// size / date ranges) first. Bounded by `acc.max_results` and
/// `SEARCH_MAX_VISITED_ENTRIES` so a huge tree can't make a single search
/// request run unbounded.
fn search_directory(
    dir: &Path,
    mode: SearchMode,
    name_regex: Option<&Regex>,
    content_regex: Option<&Regex>,
    recurse: bool,
    filters: &SearchFilters,
    acc: &mut SearchAccumulator,
) {
    if acc.cancelled() {
        return;
    }
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry in entries.filter_map(|e| e.ok()) {
        if acc.cancelled() {
            return;
        }
        if acc.is_full() || acc.visited >= SEARCH_MAX_VISITED_ENTRIES {
            acc.truncated = true;
            return;
        }
        acc.visited += 1;

        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let is_dir = entry.file_type().map(|t| t.is_dir()).unwrap_or(false);

        // Reject non-matches before stat, but still descend into unmatched directories.
        let candidate = filters.matches_entry_type(is_dir)
            && (mode == SearchMode::Name || !is_dir)
            && name_regex.map(|re| re.is_match(&name)).unwrap_or(true);
        let metadata =
            if candidate && (filters.has_metadata_constraints() || mode == SearchMode::Name) {
                entry.metadata().ok()
            } else {
                None
            };

        let qualifies = candidate
            && (!filters.has_metadata_constraints()
                || metadata
                    .as_ref()
                    .map(|m| filters.matches_metadata(m, is_dir))
                    .unwrap_or(false));

        if qualifies {
            match mode {
                SearchMode::Name => {
                    acc.name_matches.push(SearchNameMatch {
                        name,
                        path: path.display().to_string(),
                        is_directory: is_dir,
                        size: metadata.as_ref().map(|m| m.len()).unwrap_or(0),
                        modified: metadata
                            .as_ref()
                            .and_then(|m| file_time_secs(m.modified()))
                            .unwrap_or(0),
                    });
                }
                SearchMode::Content | SearchMode::Combined => {
                    if let Some(re) = content_regex {
                        search_file_contents(&path, re, acc);
                    }
                }
            }
        }

        if is_dir && recurse && !acc.is_full() {
            search_directory(
                &path,
                mode,
                name_regex,
                content_regex,
                recurse,
                filters,
                acc,
            );
        }
    }
}

#[cfg(test)]
fn search_workspace_impl(request: SearchRequest) -> Result<SearchResponse, String> {
    search_workspace_cancellable(request, &AtomicBool::new(false))
}

fn search_workspace_cancellable(
    request: SearchRequest,
    cancelled: &AtomicBool,
) -> Result<SearchResponse, String> {
    let root = PathBuf::from(&request.root_path);
    if !root.is_dir() {
        return Err(format!("Path is not a directory: {}", request.root_path));
    }

    let filters = SearchFilters::from_request(&request);
    let query_is_blank = request.query.trim().is_empty();
    let name_pattern_is_blank = request
        .name_pattern
        .as_deref()
        .map(|s| s.trim().is_empty())
        .unwrap_or(true);

    // A blank query (and, in Combined mode, a blank filename pattern too)
    // with no metadata/entry-type filters means "nothing to search for" —
    // keep the historical behavior of returning no results rather than
    // dumping the whole tree. But filters set alongside a blank query is a
    // deliberate "browse by metadata only" search (e.g. "show me everything
    // modified today"), so fall back to match-everything patterns instead
    // of short-circuiting.
    let effectively_blank = match request.mode {
        SearchMode::Combined => query_is_blank && name_pattern_is_blank,
        SearchMode::Name | SearchMode::Content => query_is_blank,
    };
    if effectively_blank && !filters.has_any_constraints() {
        return Ok(SearchResponse {
            name_matches: Vec::new(),
            content_matches: Vec::new(),
            truncated: false,
        });
    }

    let match_all = || Regex::new(".*").expect("static match-all pattern is always valid");

    let (name_regex, content_regex): (Option<Regex>, Option<Regex>) = match request.mode {
        SearchMode::Name => {
            let re = if query_is_blank {
                match_all()
            } else {
                build_search_regex(
                    &request.query,
                    request.use_regex,
                    request.case_sensitive,
                    request.whole_word,
                )?
            };
            (Some(re), None)
        }
        SearchMode::Content => {
            let re = if query_is_blank {
                match_all()
            } else {
                build_search_regex(
                    &request.query,
                    request.use_regex,
                    request.case_sensitive,
                    request.whole_word,
                )?
            };
            (None, Some(re))
        }
        SearchMode::Combined => {
            let name_re = if name_pattern_is_blank {
                match_all()
            } else {
                build_search_regex(
                    request.name_pattern.as_deref().unwrap_or(""),
                    request.use_regex,
                    request.case_sensitive,
                    request.whole_word,
                )?
            };
            let content_re = if query_is_blank {
                match_all()
            } else {
                build_search_regex(
                    &request.query,
                    request.use_regex,
                    request.case_sensitive,
                    request.whole_word,
                )?
            };
            (Some(name_re), Some(content_re))
        }
    };

    let mut acc = SearchAccumulator {
        cancelled,
        name_matches: Vec::new(),
        content_matches: Vec::new(),
        visited: 0,
        max_results: request.max_results.unwrap_or(SEARCH_DEFAULT_MAX_RESULTS),
        truncated: false,
    };

    search_directory(
        &root,
        request.mode,
        name_regex.as_ref(),
        content_regex.as_ref(),
        request.include_subdirectories,
        &filters,
        &mut acc,
    );

    if acc.cancelled() {
        return Err("Search cancelled.".to_string());
    }
    Ok(SearchResponse {
        name_matches: acc.name_matches,
        content_matches: acc.content_matches,
        truncated: acc.truncated,
    })
}

// Directory walks and file reads here are genuine blocking I/O — same
// rationale as `read_dir_tree`/`list_directory` — so this is offloaded to
// `spawn_blocking` to avoid stalling the IPC thread pool.
#[tauri::command]
async fn search_workspace(
    state: tauri::State<'_, WorkspaceSearchState>,
    request_id: String,
    request: SearchRequest,
) -> Result<SearchResponse, String> {
    if request_id.is_empty() || request_id.len() > 128 {
        return Err("Invalid search request ID.".to_string());
    }
    let cancelled = Arc::new(AtomicBool::new(false));
    {
        let mut active = state.0.lock().map_err(|_| "Search state unavailable.")?;
        if active.contains_key(&request_id) {
            return Err("Search ID is already in use.".to_string());
        }
        active.insert(request_id.clone(), cancelled.clone());
    }
    let result = tauri::async_runtime::spawn_blocking(move || {
        search_workspace_cancellable(request, &cancelled)
    })
    .await;
    state
        .0
        .lock()
        .map_err(|_| "Search state unavailable.")?
        .remove(&request_id);
    result.map_err(|e| format!("Search task failed: {e}"))?
}

#[tauri::command]
fn cancel_workspace_search(
    state: tauri::State<'_, WorkspaceSearchState>,
    request_id: String,
) -> Result<bool, String> {
    let active = state.0.lock().map_err(|_| "Search state unavailable.")?;
    if let Some(cancelled) = active.get(&request_id) {
        cancelled.store(true, Ordering::Relaxed);
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
async fn get_platform_theme_sources() -> Result<Vec<platform_theme::PlatformThemeSummary>, String> {
    tauri::async_runtime::spawn_blocking(platform_theme::get_platform_theme_sources)
        .await
        .map_err(|error| format!("Platform theme detection task failed: {error}"))
}

#[tauri::command]
async fn read_platform_theme(
    source: String,
) -> Result<platform_theme::PlatformThemeResult, String> {
    tauri::async_runtime::spawn_blocking(move || platform_theme::read_platform_theme(&source))
        .await
        .map_err(|error| format!("Platform theme read task failed: {error}"))?
}

#[tauri::command]
fn start_platform_theme_watcher(
    source: String,
    app: tauri::AppHandle,
    state: tauri::State<'_, PlatformThemeWatcherState>,
) -> Result<(), String> {
    platform_theme::start_platform_theme_watcher(&state, app, &source)
}

#[tauri::command]
fn stop_platform_theme_watcher(
    state: tauri::State<'_, PlatformThemeWatcherState>,
) -> Result<(), String> {
    platform_theme::stop_platform_theme_watcher(&state)
}

#[tauri::command]
fn sync_directory_watches(
    paths: Vec<String>,
    app: tauri::AppHandle,
    state: tauri::State<'_, DirectoryWatcherState>,
) -> Result<directory_watcher::DirectoryWatchSyncResult, String> {
    directory_watcher::sync_directory_watches(&state, app, paths)
}

#[tauri::command]
fn get_personal_lua_status(
    app: tauri::AppHandle,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
) -> Result<personal_lua::PersonalLuaStatus, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.status(&config_dir)
}

#[tauri::command]
fn approve_personal_lua_capabilities(
    app: tauri::AppHandle,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
) -> Result<personal_lua::PersonalLuaStatus, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.approve_capabilities(&config_dir)
}

#[tauri::command]
fn revoke_personal_lua_capabilities(
    app: tauri::AppHandle,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<personal_lua::PersonalLuaStatus, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.revoke_capabilities(&config_dir, &broker)
}

#[tauri::command]
fn refresh_personal_lua_health(
    app: tauri::AppHandle,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<personal_lua::PersonalLuaStatus, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.refresh_health(&config_dir, &host, &broker)
}

#[tauri::command]
fn read_personal_lua_script(app: tauri::AppHandle) -> Result<String, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    personal_lua::read_script(&config_dir)
}

#[tauri::command]
fn write_personal_lua_script(app: tauri::AppHandle, script: String) -> Result<(), String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    personal_lua::write_script(&config_dir, &script)
}

#[tauri::command]
fn read_toolbar_lua_action(app: tauri::AppHandle, item_id: String) -> Result<String, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    personal_lua::read_toolbar_action_script(&config_dir, &item_id)
}

#[tauri::command]
fn write_toolbar_lua_action(
    app: tauri::AppHandle,
    item_id: String,
    script: String,
) -> Result<(), String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    personal_lua::write_toolbar_action_script(&config_dir, &item_id, &script)
}

#[tauri::command]
async fn reload_personal_lua(
    app: tauri::AppHandle,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<personal_lua::PersonalLuaStatus, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    let result =
        tauri::async_runtime::spawn_blocking(move || state.reload(&config_dir, &host, &broker))
            .await
            .map_err(|_| "Personal Lua reload task failed.".to_string())?;
    if result.is_err() {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::PersonalLuaLoadFailure,
        );
    }
    result
}

#[tauri::command]
fn get_packaged_lua_plugin_status(
    plugin_id: String,
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
) -> Result<lua_plugins::PackagedLuaPluginStatus, String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.status(&config_dir, &plugin_id)
}

#[tauri::command]
fn approve_packaged_lua_plugin_capabilities(
    plugin_id: String,
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
) -> Result<lua_plugins::PackagedLuaPluginStatus, String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.approve_capabilities(&config_dir, &plugin_id)
}

#[tauri::command]
fn revoke_packaged_lua_plugin_capabilities(
    plugin_id: String,
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<lua_plugins::PackagedLuaPluginStatus, String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.revoke_capabilities(&config_dir, &plugin_id, &broker)
}

#[tauri::command]
fn list_packaged_lua_plugins(
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
) -> Result<Vec<lua_plugins::PackagedLuaPluginStatus>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.list(&config_dir)
}

#[tauri::command]
fn refresh_packaged_lua_plugin_health(
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<Vec<lua_plugins::PackagedLuaPluginStatus>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    state.refresh_health(&config_dir, &host, &broker)
}

#[tauri::command]
async fn restore_enabled_packaged_lua_plugins(
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<Vec<lua_plugins::PackagedLuaPluginStatus>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    tauri::async_runtime::spawn_blocking(move || state.restore_enabled(&config_dir, &host, &broker))
        .await
        .map_err(|_| "Lua plugin restoration task failed.".to_string())?
}

#[tauri::command]
async fn install_packaged_lua_plugin(
    source_path: String,
    app: tauri::AppHandle,
) -> Result<String, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        lua_plugins::install_plugin_from_folder(&config_dir, Path::new(&source_path))
            .map(|plugin_id| plugin_id.as_str().to_string())
    })
    .await
    .map_err(|_| "Lua plugin installation task failed.".to_string())?
}

#[tauri::command]
async fn remove_packaged_lua_plugin(
    plugin_id: String,
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<(), String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    let state = state.inner().clone();
    let broker = broker.inner().clone();
    tauri::async_runtime::spawn_blocking(move || state.remove(&config_dir, &plugin_id, &broker))
        .await
        .map_err(|_| "Lua plugin removal task failed.".to_string())?
}

#[tauri::command]
async fn set_packaged_lua_plugin_enabled(
    plugin_id: String,
    enabled: bool,
    app: tauri::AppHandle,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<lua_plugins::PackagedLuaPluginStatus, String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        state.set_enabled(&config_dir, plugin_id, enabled, &host, &broker)
    })
    .await
    .map_err(|_| "Lua plugin lifecycle task failed.".to_string())?
}

#[tauri::command]
fn list_packaged_lua_plugin_commands(
    plugin_id: String,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<Vec<contribution_broker::CommandContributionDescriptor>, String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    Ok(state.commands(&plugin_id, &broker))
}

#[tauri::command]
async fn invoke_packaged_lua_plugin_command(
    invocation_id: String,
    plugin_id: String,
    contribution_id: String,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<(), String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        state.invoke(&invocation_id, &plugin_id, &contribution_id, &host, &broker)
    })
    .await
    .map_err(|_| "Lua plugin invocation task failed.".to_string())
    .map(|_| ())
}

#[tauri::command]
async fn evaluate_packaged_lua_plugin_command_predicates(
    plugin_id: String,
    context: plugin_contracts::PredicateContext,
    contribution_ids: Vec<String>,
    state: tauri::State<'_, lua_plugins::PackagedLuaPluginState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<Vec<lua_plugins::PackagedLuaPluginPredicateState>, String> {
    let plugin_id = plugin_contracts::PluginId::parse(plugin_id)
        .map_err(|_| "Lua plugin ID is invalid.".to_string())?;
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        state.evaluate_predicates(&plugin_id, context, &contribution_ids, &host, &broker)
    })
    .await
    .map_err(|_| "Lua plugin predicate task failed.".to_string())?
}

#[tauri::command]
async fn set_personal_lua_enabled(
    enabled: bool,
    app: tauri::AppHandle,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<personal_lua::PersonalLuaStatus, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|_| "App configuration directory is unavailable.".to_string())?;
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        state.set_enabled(&config_dir, enabled, &host, &broker)
    })
    .await
    .map_err(|_| "Personal Lua lifecycle task failed.".to_string())?;
    if result.is_err() {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::PersonalLuaLoadFailure,
        );
    }
    result
}

#[tauri::command]
fn list_personal_lua_commands(
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<Vec<contribution_broker::CommandContributionDescriptor>, String> {
    state.commands(&broker)
}

#[tauri::command]
async fn invoke_personal_lua_command(
    invocation_id: String,
    contribution_id: String,
    context: plugin_contracts::PredicateContext,
    app: tauri::AppHandle,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<(), String> {
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        state.invoke(&invocation_id, &contribution_id, context, &host, &broker)
    })
    .await
    .map_err(|_| "Personal Lua invocation task failed.".to_string())?;
    if result.is_err() {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::PersonalLuaInvocationFailure,
        );
    }
    let notifications = result?;
    for notification in notifications {
        app.emit("personal-lua-notification", notification)
            .map_err(|_| "Personal Lua notification could not be delivered.".to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn cancel_lua_process_invocation(
    invocation_id: String,
    host: tauri::State<'_, lua_host::LuaHostState>,
) -> Result<bool, String> {
    host.cancel_invocation(&invocation_id)
        .map_err(|_| "Lua process invocation could not be cancelled.".to_string())
}

#[tauri::command]
async fn evaluate_personal_lua_command_predicates(
    context: plugin_contracts::PredicateContext,
    contribution_ids: Vec<String>,
    state: tauri::State<'_, personal_lua::PersonalLuaState>,
    host: tauri::State<'_, lua_host::LuaHostState>,
    broker: tauri::State<'_, contribution_broker::ContributionBrokerState>,
) -> Result<Vec<personal_lua::PersonalLuaPredicateState>, String> {
    let state = state.inner().clone();
    let host = host.inner().clone();
    let broker = broker.inner().clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        state.evaluate_predicates(context, &contribution_ids, &host, &broker)
    })
    .await
    .map_err(|_| "Personal Lua predicate task failed.".to_string())?;
    if result.is_err() {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::PersonalLuaInvocationFailure,
        );
    }
    result
}

#[tauri::command]
async fn list_theme_packs(
    app: tauri::AppHandle,
) -> Result<Vec<platform_theme::InstalledThemePack>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || platform_theme::list_theme_packs(&config_dir))
        .await
        .map_err(|error| format!("Theme listing task failed: {error}"))?
}

#[tauri::command]
async fn install_theme_pack(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || {
        platform_theme::install_theme_pack(&config_dir, &json)
    })
    .await
    .map_err(|error| format!("Theme installation task failed: {error}"))?
}

#[tauri::command]
async fn remove_theme_pack(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || {
        platform_theme::remove_theme_pack(&config_dir, &id)
    })
    .await
    .map_err(|error| format!("Theme removal task failed: {error}"))?
}

#[tauri::command]
async fn list_extensions(
    app: tauri::AppHandle,
) -> Result<Vec<extensions::InstalledExtension>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || extensions::list_extensions(&config_dir))
        .await
        .map_err(|error| format!("Extension listing task failed: {error}"))?
}

#[tauri::command]
async fn install_extension_from_vsix(
    app: tauri::AppHandle,
    content_base64: String,
) -> Result<extensions::InstalledExtension, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || {
        // The webview file picker hands us bytes, not a trustworthy path, so
        // stage them to a temp file the hardened extractor can open.
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(content_base64.as_bytes())
            .map_err(|error| format!("The extension upload was not valid base64: {error}"))?;
        let temp_path =
            std::env::temp_dir().join(format!("tycho-vsix-{}.vsix", uuid::Uuid::new_v4()));
        std::fs::write(&temp_path, &bytes)
            .map_err(|error| format!("Could not stage the extension upload: {error}"))?;
        let result = extensions::install_extension_from_vsix(&config_dir, &temp_path);
        let _ = std::fs::remove_file(&temp_path);
        result
    })
    .await
    .map_err(|error| format!("Extension install task failed: {error}"))?
}

#[tauri::command]
async fn install_extension_from_folder(
    app: tauri::AppHandle,
    path: String,
) -> Result<extensions::InstalledExtension, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || {
        extensions::install_extension_from_folder(&config_dir, Path::new(&path))
    })
    .await
    .map_err(|error| format!("Extension install task failed: {error}"))?
}

#[tauri::command]
async fn read_extension_file(
    app: tauri::AppHandle,
    id: String,
    path: String,
) -> Result<String, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || {
        extensions::read_extension_file(&config_dir, &id, &path)
    })
    .await
    .map_err(|error| format!("Extension read task failed: {error}"))?
}

#[tauri::command]
async fn remove_extension(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || extensions::remove_extension(&config_dir, &id))
        .await
        .map_err(|error| format!("Extension removal task failed: {error}"))?
}

#[tauri::command]
async fn search_open_vsx(
    registry_url: String,
    query: String,
    category: String,
) -> Result<openvsx::OpenVsxSearchPage, String> {
    tauri::async_runtime::spawn_blocking(move || {
        openvsx::OpenVsxClient::new(&registry_url)?.search(&query, &category)
    })
    .await
    .map_err(|error| format!("Open VSX search task failed: {error}"))?
}

#[tauri::command]
async fn install_extension_from_open_vsx(
    app: tauri::AppHandle,
    registry_url: String,
    namespace: String,
    name: String,
    version: String,
) -> Result<extensions::InstalledExtension, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("App configuration directory is unavailable: {error}"))?;
    tauri::async_runtime::spawn_blocking(move || {
        openvsx::OpenVsxClient::new(&registry_url)?.install(
            &config_dir,
            &namespace,
            &name,
            &version,
        )
    })
    .await
    .map_err(|error| format!("Open VSX installation task failed: {error}"))?
}

#[tauri::command]
async fn get_sidebar_locations(
    app: tauri::AppHandle,
) -> Result<sidebar_locations::SidebarLocationsSnapshot, String> {
    sidebar_locations::get_sidebar_locations(app).await
}

#[tauri::command]
async fn get_open_with_options(path: String) -> Result<open_with::OpenWithOptions, String> {
    tauri::async_runtime::spawn_blocking(move || open_with::available_applications(&path))
        .await
        .map_err(|error| format!("Open With discovery task failed: {error}"))?
}

#[tauri::command]
async fn open_with_application(path: String, application_id: Option<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        open_with::open_with_application(&path, application_id.as_deref())
    })
    .await
    .map_err(|error| format!("Open With launch task failed: {error}"))?
}

#[tauri::command]
async fn get_gnome_gio_provider_status() -> Result<linux_actions::LinuxActionProviderStatus, String>
{
    Ok(linux_actions::gnome_gio_status())
}

#[tauri::command]
async fn describe_gnome_gio_actions(
    linux_actions: tauri::State<'_, linux_actions::LinuxActionState>,
    paths: Vec<String>,
) -> Result<linux_actions::LinuxActionDescription, String> {
    let linux_actions = (*linux_actions).clone();
    tauri::async_runtime::spawn_blocking(move || {
        linux_actions::describe_gnome_gio_actions(&linux_actions, &paths)
    })
    .await
    .map_err(|error| format!("GIO action discovery task failed: {error}"))?
}

#[tauri::command]
async fn invoke_gnome_gio_action(
    linux_actions: tauri::State<'_, linux_actions::LinuxActionState>,
    invocation_token: String,
    paths: Vec<String>,
) -> Result<linux_actions::LinuxActionInvocationResult, String> {
    let linux_actions = (*linux_actions).clone();
    tauri::async_runtime::spawn_blocking(move || {
        linux_actions::invoke_gnome_gio_action(&linux_actions, &invocation_token, &paths)
    })
    .await
    .map_err(|error| format!("GIO action invocation task failed: {error}"))
}

#[tauri::command]
async fn get_kde_service_provider_status(
) -> Result<linux_actions::LinuxActionProviderStatus, String> {
    Ok(linux_actions::kde_service_status())
}

#[tauri::command]
async fn get_kde_service_menu_inventory() -> Result<linux_actions::KdeServiceMenuInventory, String>
{
    tauri::async_runtime::spawn_blocking(linux_actions::kde_service_inventory)
        .await
        .map_err(|error| format!("KDE service inventory task failed: {error}"))
}

#[tauri::command]
async fn describe_kde_service_actions(
    linux_actions: tauri::State<'_, linux_actions::LinuxActionState>,
    paths: Vec<String>,
) -> Result<linux_actions::LinuxActionDescription, String> {
    let linux_actions = (*linux_actions).clone();
    tauri::async_runtime::spawn_blocking(move || {
        linux_actions::describe_kde_service_actions(&linux_actions, &paths)
    })
    .await
    .map_err(|error| format!("KDE service discovery task failed: {error}"))?
}

#[tauri::command]
async fn invoke_kde_service_action(
    linux_actions: tauri::State<'_, linux_actions::LinuxActionState>,
    invocation_token: String,
    paths: Vec<String>,
) -> Result<linux_actions::LinuxActionInvocationResult, String> {
    let linux_actions = (*linux_actions).clone();
    tauri::async_runtime::spawn_blocking(move || {
        linux_actions::invoke_kde_service_action(&linux_actions, &invocation_token, &paths)
    })
    .await
    .map_err(|error| format!("KDE service invocation task failed: {error}"))
}

#[tauri::command]
async fn get_windows_shell_provider_status(
    shell_host: tauri::State<'_, shell_host::ShellHostState>,
) -> Result<shell_host::ShellHostStatus, String> {
    let shell_host = (*shell_host).clone();
    let status = tauri::async_runtime::spawn_blocking(move || shell_host.probe())
        .await
        .map_err(|error| format!("Windows Shell host check failed: {error}"))?;
    #[cfg(windows)]
    if !status.available {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::WindowsShellProbeFailure,
        );
    }
    Ok(status)
}

fn physical_client_coordinate(client_coordinate: i32, scale_factor: f64) -> Result<i32, String> {
    if !scale_factor.is_finite() || scale_factor <= 0.0 {
        return Err("Window scale factor is invalid.".to_string());
    }

    let physical_coordinate = (f64::from(client_coordinate) * scale_factor).round();
    if physical_coordinate < f64::from(i32::MIN) || physical_coordinate > f64::from(i32::MAX) {
        return Err("Windows Shell menu position is outside the supported range.".to_string());
    }

    Ok(physical_coordinate as i32)
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
async fn show_windows_shell_menu(
    shell_host: tauri::State<'_, shell_host::ShellHostState>,
    window: tauri::WebviewWindow,
    paths: Vec<String>,
    x: i32,
    y: i32,
    tycho_commands: Option<Vec<String>>,
    extended: bool,
    trace_id: Option<String>,
) -> Result<shell_host::ShellMenuResult, String> {
    let trace_id = shell_host::validate_trace_id(trace_id)?;
    let client_origin = window
        .inner_position()
        .map_err(|error| format!("Could not locate the app client area: {error}"))?;
    let scale_factor = window
        .scale_factor()
        .map_err(|error| format!("Could not determine the app display scale: {error}"))?;
    let x = client_origin
        .x
        .checked_add(physical_client_coordinate(x, scale_factor)?)
        .ok_or_else(|| "Windows Shell menu position is outside the supported range.".to_string())?;
    let y = client_origin
        .y
        .checked_add(physical_client_coordinate(y, scale_factor)?)
        .ok_or_else(|| "Windows Shell menu position is outside the supported range.".to_string())?;
    if let Some(trace_id) = &trace_id {
        eprintln!(
            "[WindowsShellTrace] tauri traceId={trace_id} extended={extended} selectionCount={}",
            paths.len()
        );
    }
    let shell_host = (*shell_host).clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        shell_host.show_menu(
            paths,
            x,
            y,
            tycho_commands.unwrap_or_default(),
            extended,
            trace_id,
        )
    })
    .await
    .map_err(|error| format!("Windows Shell menu task failed: {error}"))?;
    if result.is_err() {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::WindowsShellMenuFailure,
        );
    }
    result
}

#[tauri::command]
async fn describe_windows_shell_menu(
    shell_host: tauri::State<'_, shell_host::ShellHostState>,
    paths: Vec<String>,
    extended: bool,
    trace_id: Option<String>,
) -> Result<shell_host::ShellMenuDescription, String> {
    let trace_id = shell_host::validate_trace_id(trace_id)?;
    let shell_host = (*shell_host).clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        shell_host.describe_menu(paths, extended, trace_id)
    })
    .await
    .map_err(|error| format!("Windows Shell menu description task failed: {error}"))?;
    if result.is_err() {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::WindowsShellDescriptionFailure,
        );
    }
    result
}

#[tauri::command]
async fn invoke_windows_shell_menu_action(
    shell_host: tauri::State<'_, shell_host::ShellHostState>,
    invocation_token: String,
    paths: Vec<String>,
    trace_id: Option<String>,
) -> Result<shell_host::ShellMenuResult, String> {
    let trace_id = shell_host::validate_trace_id(trace_id)?;
    let shell_host = (*shell_host).clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        shell_host.invoke_described_menu_item(invocation_token, paths, trace_id)
    })
    .await
    .map_err(|error| format!("Windows Shell action task failed: {error}"))?;
    if result.is_err() {
        diagnostics::report_native_warning(
            diagnostics::NativeDiagnosticEvent::WindowsShellActionFailure,
        );
    }
    result
}

/// Reveals the application after the renderer has committed its first frame.
/// The splash window is optional here because a late duplicate notification is
/// harmless after the first call has already closed it.
#[tauri::command]
fn finish_startup_splash(app: tauri::AppHandle) -> Result<(), String> {
    let main_window = app
        .get_webview_window("main")
        .ok_or_else(|| "Could not find the main application window".to_string())?;

    main_window
        .show()
        .map_err(|error| format!("Could not show the main application window: {error}"))?;
    window_geometry::apply_pending_maximize(&main_window.as_ref().window());

    if let Some(splash_window) = app.get_webview_window("splashscreen") {
        splash_window
            .close()
            .map_err(|error| format!("Could not close the startup splash screen: {error}"))?;
    }

    main_window
        .set_focus()
        .map_err(|error| format!("Could not focus the main application window: {error}"))
}

fn schedule_startup_splash_failsafe(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(8));
        let callback_app = app.clone();
        let _ = app.run_on_main_thread(move || {
            if callback_app.get_webview_window("splashscreen").is_some() {
                diagnostics::report_native_warning(
                    diagnostics::NativeDiagnosticEvent::StartupSplashFailsafe,
                );
            }
            let _ = finish_startup_splash(callback_app);
        });
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(diagnostics::plugin())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(TerminalState::default())
        .manage(PlatformThemeWatcherState::default())
        .manage(DirectoryWatcherState::default())
        .manage(WorkspaceSearchState::default())
        .manage(shell_host::ShellHostState::default())
        .manage(lua_host::LuaHostState::default())
        .manage(contribution_broker::ContributionBrokerState::default())
        .manage(personal_lua::PersonalLuaState::default())
        .manage(lua_plugins::PackagedLuaPluginState::default())
        .manage(toolbar_execution::ToolbarExecutionState::default())
        .manage(folder_compare::FolderCompareState::default())
        .manage(file_compare::VisualCompareState::default())
        .manage(linux_actions::LinuxActionState::default())
        .manage(thumbnails::ThumbnailState::default())
        .manage(window_geometry::WindowGeometryState::default())
        .manage(compare_window::CompareWindowState::default())
        .on_window_event(compare_window::handle_window_event)
        .setup(|app| {
            diagnostics::install_panic_hook();
            if let Some(main_window) = app.get_webview_window(window_geometry::MAIN_WINDOW_LABEL) {
                window_geometry::restore(&main_window.as_ref().window());
            }
            sidebar_locations::initialize_observer(app.handle());
            schedule_startup_splash_failsafe(app.handle().clone());
            Ok(())
        })
        .invoke_handler(compare_window::restrict(tauri::generate_handler![
            compare_window::present_comparison_window,
            compare_window::control_comparison_window,
            compare_window::comparison_window_snapshot,
            compare_window::comparison_window_action,
            greet,
            read_dir_tree,
            list_directory,
            list_paths,
            selection::selection_identities,
            list_trash,
            get_home_directory,
            get_window_platform_info,
            volume_space::get_volume_space,
            execute_file_operation,
            inspect_file_transfers,
            execute_archive_operation,
            inspect_archive_conflicts,
            cancel_archive_operation,
            restore_from_trash,
            restore_trash_item,
            read_file_preview,
            get_thumbnail,
            search_workspace,
            cancel_workspace_search,
            compute_path_metadata,
            cancel_path_metadata,
            terminal_spawn,
            terminal_write,
            terminal_resize,
            terminal_close,
            terminal_snapshot,
            get_platform_theme_sources,
            read_platform_theme,
            start_platform_theme_watcher,
            stop_platform_theme_watcher,
            sync_directory_watches,
            get_personal_lua_status,
            approve_personal_lua_capabilities,
            revoke_personal_lua_capabilities,
            refresh_personal_lua_health,
            reload_personal_lua,
            read_personal_lua_script,
            write_personal_lua_script,
            read_toolbar_lua_action,
            write_toolbar_lua_action,
            get_packaged_lua_plugin_status,
            approve_packaged_lua_plugin_capabilities,
            revoke_packaged_lua_plugin_capabilities,
            list_packaged_lua_plugins,
            refresh_packaged_lua_plugin_health,
            restore_enabled_packaged_lua_plugins,
            install_packaged_lua_plugin,
            remove_packaged_lua_plugin,
            set_personal_lua_enabled,
            set_packaged_lua_plugin_enabled,
            list_personal_lua_commands,
            list_packaged_lua_plugin_commands,
            invoke_personal_lua_command,
            invoke_packaged_lua_plugin_command,
            cancel_lua_process_invocation,
            evaluate_packaged_lua_plugin_command_predicates,
            evaluate_personal_lua_command_predicates,
            list_theme_packs,
            install_theme_pack,
            remove_theme_pack,
            list_extensions,
            install_extension_from_vsix,
            install_extension_from_folder,
            read_extension_file,
            remove_extension,
            search_open_vsx,
            install_extension_from_open_vsx,
            get_sidebar_locations,
            get_open_with_options,
            open_with_application,
            get_gnome_gio_provider_status,
            describe_gnome_gio_actions,
            invoke_gnome_gio_action,
            get_kde_service_provider_status,
            get_kde_service_menu_inventory,
            describe_kde_service_actions,
            invoke_kde_service_action,
            get_windows_shell_provider_status,
            show_windows_shell_menu,
            describe_windows_shell_menu,
            invoke_windows_shell_menu_action,
            start_external_file_drag,
            toolbar_execution::approve_toolbar_executable,
            toolbar_execution::toolbar_executable_approved,
            toolbar_execution::revoke_toolbar_action_approvals,
            toolbar_execution::revoke_toolbar_executable_approvals,
            toolbar_execution::preview_toolbar_executable,
            toolbar_execution::invoke_toolbar_executable,
            toolbar_execution::cancel_toolbar_executable,
            toolbar_paths::inspect_toolbar_path,
            toolbar_paths::open_toolbar_document,
            developer_tools::vscode_status,
            developer_tools::open_in_vscode,
            folder_compare::compare_directories,
            folder_compare::cancel_directory_comparison,
            folder_compare::compare_files,
            folder_compare::find_comparison_counterpart,
            folder_compare::prepare_comparison_folders,
            file_compare::compare_visual_files,
            file_compare::view_patch_file,
            file_compare::exports::inspect_comparison_snapshot,
            file_compare::exports::print_comparison_report,
            file_compare::desktop::comparison_desktop_view,
            file_compare::desktop::comparison_desktop_report,
            file_compare::desktop::comparison_output_path,
            file_compare::desktop::save_comparison_text,
            file_compare::exports::export_comparison,
            file_compare::cancel_visual_comparison,
            finish_startup_splash,
            diagnostics::report_frontend_diagnostic,
            diagnostics::get_diagnostics_info,
            diagnostics::open_logs_folder
        ]))
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // A system Quit can arrive before a window close. Let the main
            // window review edits; its destruction already closes the child.
            if let tauri::RunEvent::ExitRequested { code: None, api, .. } = event {
                if let Some(main) = app.get_webview_window(window_geometry::MAIN_WINDOW_LABEL) {
                    api.prevent_exit();
                    if let Err(error) = main.close() {
                        log::error!("Could not request main window close: {error}");
                    }
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn converts_css_client_coordinates_to_physical_coordinates() {
        assert_eq!(physical_client_coordinate(120, 1.0).unwrap(), 120);
        assert_eq!(physical_client_coordinate(120, 1.5).unwrap(), 180);
        assert_eq!(physical_client_coordinate(101, 1.25).unwrap(), 126);
        assert!(physical_client_coordinate(120, 0.0).is_err());
    }

    struct TempDirGuard {
        path: PathBuf,
    }

    impl TempDirGuard {
        fn new(prefix: &str) -> Self {
            let path = std::env::temp_dir();
            Self::create(path, prefix)
        }

        // Windows services commonly map TEMP to SystemTemp, where shell
        // deletes are not reliably visible to the Recycle Bin enumerator.
        // Keep the restore round-trip fixture on a normal filesystem path.
        #[cfg(windows)]
        fn new_for_trash(prefix: &str) -> Self {
            let path =
                std::env::current_dir().expect("failed to determine the test working directory");
            Self::create(path, prefix)
        }

        fn create(mut path: PathBuf, prefix: &str) -> Self {
            let millis = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis())
                .unwrap_or(0);
            let unique = format!("{prefix}-{}-{millis}", std::process::id());
            path.push(unique);
            fs::create_dir_all(&path).expect("failed to create temp test directory");
            Self { path }
        }

        fn path(&self) -> &Path {
            &self.path
        }
    }

    impl Drop for TempDirGuard {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.path);
        }
    }

    #[test]
    fn validate_leaf_name_trims_valid_input() {
        let value = validate_leaf_name("  hello.txt  ").expect("expected valid name");
        assert_eq!(value, "hello.txt");
    }

    #[test]
    fn validate_leaf_name_rejects_invalid_names() {
        assert!(validate_leaf_name("   ").is_err());
        assert!(validate_leaf_name("a/b").is_err());
        assert!(validate_leaf_name("a\\b").is_err());
    }

    #[test]
    fn split_name_for_conflict_preserves_extension_for_files() {
        let (base, ext) = split_name_for_conflict("notes.md", false);
        assert_eq!(base, "notes");
        assert_eq!(ext, ".md");
    }

    #[test]
    fn split_name_for_conflict_keeps_directories_without_extension() {
        let (base, ext) = split_name_for_conflict("Project.v1", true);
        assert_eq!(base, "Project.v1");
        assert_eq!(ext, "");
    }

    #[test]
    fn split_conflict_counter_continues_existing_suffix() {
        assert_eq!(
            split_conflict_counter("notes (1)"),
            ("notes".to_string(), 2)
        );
        assert_eq!(
            split_conflict_counter("notes (27)"),
            ("notes".to_string(), 28)
        );
        assert_eq!(
            split_conflict_counter("notes (draft)"),
            ("notes (draft)".to_string(), 1)
        );
    }

    #[test]
    fn resolve_unique_target_path_returns_original_when_available() {
        let temp = TempDirGuard::new("resolve-target-original");
        let source_dir = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        fs::create_dir_all(&source_dir).expect("failed to create source dir");
        fs::create_dir_all(&target_dir).expect("failed to create target dir");

        let source = source_dir.join("report.txt");
        fs::write(&source, "source").expect("failed to create source file");

        let target = resolve_unique_target_path(&target_dir, &source).expect("resolution failed");
        assert_eq!(
            target.file_name().and_then(|v| v.to_str()),
            Some("report.txt")
        );
    }

    #[test]
    fn resolve_unique_target_path_increments_when_conflict_exists() {
        let temp = TempDirGuard::new("resolve-target-conflict");
        let source = temp.path().join("report.txt");
        fs::write(&source, "source").expect("failed to create source file");

        fs::write(temp.path().join("report.txt"), "existing").expect("failed to seed conflict");
        fs::write(temp.path().join("report (1).txt"), "existing").expect("failed to seed conflict");

        let target = resolve_unique_target_path(temp.path(), &source).expect("resolution failed");
        assert_eq!(
            target.file_name().and_then(|v| v.to_str()),
            Some("report (2).txt")
        );
    }

    #[test]
    fn resolve_unique_target_path_increments_numbered_source_file() {
        let temp = TempDirGuard::new("resolve-target-numbered-file");
        let source_dir = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        fs::create_dir_all(&source_dir).expect("failed to create source dir");
        fs::create_dir_all(&target_dir).expect("failed to create target dir");

        let source = source_dir.join("report (1).txt");
        fs::write(&source, "source").expect("failed to create source file");
        fs::write(target_dir.join("report (1).txt"), "existing").expect("failed to seed conflict");

        let target = resolve_unique_target_path(&target_dir, &source).expect("resolution failed");
        assert_eq!(
            target.file_name().and_then(|value| value.to_str()),
            Some("report (2).txt")
        );
    }

    #[test]
    fn resolve_unique_target_path_increments_numbered_source_directory() {
        let temp = TempDirGuard::new("resolve-target-numbered-directory");
        let source_parent = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        let source = source_parent.join("Project (1)");
        fs::create_dir_all(&source).expect("failed to create source directory");
        fs::create_dir_all(target_dir.join("Project (1)"))
            .expect("failed to seed directory conflict");

        let target = resolve_unique_target_path(&target_dir, &source).expect("resolution failed");
        assert_eq!(
            target.file_name().and_then(|value| value.to_str()),
            Some("Project (2)")
        );
    }

    #[test]
    fn execute_copy_auto_renames_on_conflict() {
        let temp = TempDirGuard::new("execute-copy");
        let source_dir = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        fs::create_dir_all(&source_dir).expect("failed to create source dir");
        fs::create_dir_all(&target_dir).expect("failed to create target dir");

        let source_file = source_dir.join("notes.txt");
        fs::write(&source_file, "fresh-copy").expect("failed to write source file");
        fs::write(target_dir.join("notes.txt"), "existing-copy").expect("failed to seed target");

        let response = execute_file_operation_impl(FileOperationRequest::Copy {
            source_path: source_file.display().to_string(),
            target_directory: target_dir.display().to_string(),
            conflict_policy: ConflictPolicy::AutoRename,
            expected: None,
        });

        assert!(
            response.success,
            "copy should succeed: {:?}",
            response.error
        );
        let target_path = response
            .target_path
            .expect("copy response should include target path");
        assert!(target_path.ends_with("notes (1).txt"));

        let copied = fs::read_to_string(PathBuf::from(target_path)).expect("missing copied file");
        assert_eq!(copied, "fresh-copy");
    }

    #[test]
    fn execute_cut_auto_renames_on_conflict_and_removes_source() {
        let temp = TempDirGuard::new("execute-cut");
        let source_dir = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        fs::create_dir_all(&source_dir).expect("failed to create source dir");
        fs::create_dir_all(&target_dir).expect("failed to create target dir");

        let source_file = source_dir.join("notes.txt");
        fs::write(&source_file, "move-me").expect("failed to write source file");
        fs::write(target_dir.join("notes.txt"), "existing").expect("failed to seed target");

        let response = execute_file_operation_impl(FileOperationRequest::Cut {
            source_path: source_file.display().to_string(),
            target_directory: target_dir.display().to_string(),
            conflict_policy: ConflictPolicy::AutoRename,
            expected: None,
        });

        assert!(response.success, "cut should succeed: {:?}", response.error);
        let target_path = response
            .target_path
            .expect("cut response should include target path");
        assert!(target_path.ends_with("notes (1).txt"));
        assert!(
            !source_file.exists(),
            "source should be moved away after cut"
        );
    }

    #[test]
    fn execute_cut_to_same_directory_is_safe_no_op() {
        let temp = TempDirGuard::new("execute-cut-same-dir");
        let source_file = temp.path().join("notes.txt");
        fs::write(&source_file, "keep-me").expect("failed to write source file");

        let response = execute_file_operation_impl(FileOperationRequest::Cut {
            source_path: source_file.display().to_string(),
            target_directory: temp.path().display().to_string(),
            conflict_policy: ConflictPolicy::AutoRename,
            expected: None,
        });

        assert!(response.success);
        assert!(response.skipped);
        assert_eq!(fs::read_to_string(&source_file).unwrap(), "keep-me");
        assert!(!temp.path().join("notes (1).txt").exists());
    }

    #[test]
    fn execute_copy_overwrite_to_same_directory_preserves_source() {
        let temp = TempDirGuard::new("execute-copy-overwrite-self");
        let source_file = temp.path().join("notes.txt");
        fs::write(&source_file, "keep-me").expect("failed to write source file");

        let response = execute_file_operation_impl(FileOperationRequest::Copy {
            source_path: source_file.display().to_string(),
            target_directory: temp.path().display().to_string(),
            conflict_policy: ConflictPolicy::Overwrite,
            expected: None,
        });

        assert!(!response.success);
        assert_eq!(fs::read_to_string(&source_file).unwrap(), "keep-me");
    }

    #[test]
    fn execute_directory_transfer_into_descendant_is_rejected() {
        let temp = TempDirGuard::new("execute-copy-descendant");
        let source_dir = temp.path().join("source");
        let child_dir = source_dir.join("child");
        fs::create_dir_all(&child_dir).expect("failed to create nested source");
        fs::write(source_dir.join("keep.txt"), "keep-me").expect("failed to seed source");

        let response = execute_file_operation_impl(FileOperationRequest::Copy {
            source_path: source_dir.display().to_string(),
            target_directory: child_dir.display().to_string(),
            conflict_policy: ConflictPolicy::AutoRename,
            expected: None,
        });

        assert!(!response.success);
        assert!(source_dir.join("keep.txt").exists());
    }

    // UT-RUST-009
    #[test]
    fn execute_rename_renames_file_on_disk() {
        let temp = TempDirGuard::new("execute-rename");
        let source = temp.path().join("old.txt");
        fs::write(&source, "content").expect("failed to create source");

        let response = execute_file_operation_impl(FileOperationRequest::Rename {
            path: source.display().to_string(),
            new_name: "new.txt".to_string(),
        });

        assert!(
            response.success,
            "rename should succeed: {:?}",
            response.error
        );
        assert!(!source.exists(), "old path should no longer exist");
        assert!(
            temp.path().join("new.txt").exists(),
            "new path should exist"
        );
    }

    // UT-RUST-010
    #[test]
    fn execute_rename_rejects_invalid_name() {
        let temp = TempDirGuard::new("execute-rename-invalid");
        let source = temp.path().join("file.txt");
        fs::write(&source, "x").expect("failed to create source");

        let response = execute_file_operation_impl(FileOperationRequest::Rename {
            path: source.display().to_string(),
            new_name: "bad/name".to_string(),
        });

        assert!(!response.success, "rename with path separator should fail");
        assert!(response.error.is_some());
        // Original file must be untouched
        assert!(
            source.exists(),
            "source must not be modified after failed rename"
        );
    }

    // UT-RUST-011
    #[test]
    fn execute_delete_removes_a_file() {
        let temp = TempDirGuard::new("execute-delete-file");
        let file = temp.path().join("bye.txt");
        fs::write(&file, "gone").expect("failed to create file");

        let response = execute_file_operation_impl(FileOperationRequest::Delete {
            path: file.display().to_string(),
        });

        assert!(
            response.success,
            "delete should succeed: {:?}",
            response.error
        );
        assert!(!file.exists(), "file should no longer exist after delete");
    }

    // UT-RUST-012
    #[test]
    fn execute_delete_removes_a_directory() {
        let temp = TempDirGuard::new("execute-delete-dir");
        let dir = temp.path().join("subdir");
        fs::create_dir(&dir).expect("failed to create directory");
        fs::write(dir.join("child.txt"), "x").expect("failed to write child");

        let response = execute_file_operation_impl(FileOperationRequest::Delete {
            path: dir.display().to_string(),
        });

        assert!(
            response.success,
            "delete dir should succeed: {:?}",
            response.error
        );
        assert!(
            !dir.exists(),
            "directory should no longer exist after delete"
        );
    }

    // MVP2 Phase 4: delete moves to trash and can be restored.
    #[test]
    fn execute_delete_can_be_restored_from_trash() {
        #[cfg(windows)]
        let temp = TempDirGuard::new_for_trash("execute-delete-restore");
        #[cfg(not(windows))]
        let temp = TempDirGuard::new("execute-delete-restore");
        let file = temp.path().join("restorable.txt");
        fs::write(&file, "keep-me").expect("failed to create file");

        let delete_response = execute_file_operation_impl(FileOperationRequest::Delete {
            path: file.display().to_string(),
        });
        assert!(
            delete_response.success,
            "delete should succeed: {:?}",
            delete_response.error
        );
        assert!(
            !file.exists(),
            "file should be gone from its original path after delete"
        );

        // Windows Recycle Bin contents belong to the interactive account. A
        // GitLab shell runner commonly runs as LocalSystem, whose shell delete
        // can succeed without exposing an item through the user's Recycle Bin
        // enumeration. Do not turn that host limitation into a product-test
        // failure; interactive Windows runs still exercise the full round trip.
        #[cfg(windows)]
        if !trash::os_limited::list()
            .expect("failed to inspect the Windows Recycle Bin")
            .iter()
            .any(|item| {
                trash_path::matches(
                    &trash_path::normalize(&item.original_path()),
                    &trash_path::normalize(&file),
                )
            })
        {
            eprintln!(
                "skipping Windows trash restore assertion: Recycle Bin item is not visible to the runner account"
            );
            return;
        }

        let restore_result = restore_from_trash_impl(file.display().to_string());
        assert!(
            restore_result.is_ok(),
            "restore should succeed: {:?}",
            restore_result.err()
        );
        assert!(
            file.exists(),
            "file should be back at its original path after restore"
        );
        assert_eq!(fs::read_to_string(&file).unwrap(), "keep-me");
    }

    // MVP2 Phase 4: permanent delete bypasses the trash entirely.
    #[test]
    fn execute_permanent_delete_removes_file_without_trash() {
        let temp = TempDirGuard::new("execute-permanent-delete");
        let file = temp.path().join("gone-forever.txt");
        fs::write(&file, "x").expect("failed to create file");

        let response = execute_file_operation_impl(FileOperationRequest::PermanentDelete {
            path: file.display().to_string(),
        });

        assert!(
            response.success,
            "permanent delete should succeed: {:?}",
            response.error
        );
        assert!(!file.exists());
        // Not recoverable from trash — restoring the same original path must fail.
        let restore_result = restore_from_trash_impl(file.display().to_string());
        assert!(
            restore_result.is_err(),
            "permanently deleted file must not be restorable"
        );
    }

    // MVP2 Phase 4: conflict resolution — overwrite policy.
    #[test]
    fn execute_copy_overwrite_policy_replaces_existing_target() {
        let temp = TempDirGuard::new("execute-copy-overwrite");
        let source_dir = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        fs::create_dir_all(&source_dir).expect("failed to create source dir");
        fs::create_dir_all(&target_dir).expect("failed to create target dir");

        let source_file = source_dir.join("notes.txt");
        fs::write(&source_file, "fresh").expect("failed to write source file");
        fs::write(target_dir.join("notes.txt"), "stale").expect("failed to seed target");

        let response = execute_file_operation_impl(FileOperationRequest::Copy {
            source_path: source_file.display().to_string(),
            target_directory: target_dir.display().to_string(),
            conflict_policy: ConflictPolicy::Overwrite,
            expected: Some(review_transfer(&source_file, &target_dir)),
        });

        assert!(
            response.success,
            "overwrite copy should succeed: {:?}",
            response.error
        );
        assert!(!response.skipped);
        let target_path = response.target_path.expect("should include target path");
        assert!(target_path.ends_with("notes.txt") && !target_path.contains("(1)"));
        assert_eq!(
            fs::read_to_string(PathBuf::from(target_path)).unwrap(),
            "fresh"
        );
    }

    fn review_transfer(source: &Path, directory: &Path) -> transfer::ExpectedTransfer {
        let mut items = transfer::inspect(&[source.display().to_string()], &directory.to_string_lossy());
        match items.remove(0) {
            transfer::Inspection::Ready { expected, .. } => expected,
            transfer::Inspection::Failed { error } => panic!("Inspection failed: {error}"),
        }
    }

    #[test]
    fn transfer_reviews_two_incoming_items_with_the_same_name_before_writing() {
        let temp = TempDirGuard::new("transfer-equal-leaves");
        let directory = temp.path().join("target");
        fs::create_dir(&directory).unwrap();
        let sources = ["one", "two"].map(|name| {
            let folder = temp.path().join(name);
            fs::create_dir(&folder).unwrap();
            let source = folder.join("notes.txt");
            fs::write(&source, name).unwrap();
            source.display().to_string()
        });
        let items = transfer::inspect(&sources, &directory.to_string_lossy());
        let json = serde_json::to_value(items).unwrap();
        assert!(json[0]["conflict"].is_null());
        assert_eq!(json[1]["conflict"]["overwriteBlocked"], true);
        assert!(json[1]["conflict"]["otherSourcePath"].is_string());
        assert!(!directory.join("notes.txt").exists());
    }

    #[test]
    fn transfer_overwrite_rejects_missing_review_and_changed_or_new_targets() {
        let temp = TempDirGuard::new("transfer-changed");
        let directory = temp.path().join("target");
        let source = temp.path().join("item");
        let target = directory.join("item");
        fs::create_dir(&directory).unwrap();
        fs::write(&source, "new").unwrap();
        let overwrite = |expected| {
            execute_file_operation_impl(FileOperationRequest::Cut {
                source_path: source.display().to_string(),
                target_directory: directory.display().to_string(),
                conflict_policy: ConflictPolicy::Overwrite,
                expected,
            })
        };
        let initially_free = review_transfer(&source, &directory);
        fs::write(&target, "original").unwrap();
        assert!(!overwrite(None).success);
        assert!(!overwrite(Some(initially_free)).success);
        let reviewed = review_transfer(&source, &directory);
        fs::write(&target, "revised").unwrap();
        assert!(!overwrite(Some(reviewed)).success);
        let reviewed = review_transfer(&source, &directory);
        fs::rename(&target, directory.join("old")).unwrap();
        fs::write(&target, "another").unwrap();
        assert!(!overwrite(Some(reviewed)).success);
        assert_eq!(fs::read_to_string(&target).unwrap(), "another");
        assert_eq!(fs::read_to_string(&source).unwrap(), "new");
    }

    #[test]
    fn transfer_identifies_hard_links_and_rejects_same_file_overwrite() {
        let temp = TempDirGuard::new("transfer-link");
        let directory = temp.path().join("target");
        let source = temp.path().join("item");
        let target = directory.join("item");
        fs::create_dir(&directory).unwrap();
        fs::write(&source, "keep").unwrap();
        fs::hard_link(&source, &target).unwrap();
        let inspection = transfer::inspect(&[source.display().to_string()], &directory.to_string_lossy())
            .remove(0);
        let json = serde_json::to_value(inspection).unwrap();
        assert_eq!(json["conflict"]["sameFile"], true);
        let request = serde_json::from_value(serde_json::json!({
            "kind": "copy", "sourcePath": source, "targetDirectory": directory,
            "conflictPolicy": "overwrite", "expected": json["expected"]
        })).unwrap();
        assert!(!execute_file_operation_impl(request).success);
        assert_eq!(file_identity(&source).unwrap(), file_identity(&target).unwrap());
        assert_eq!(fs::read_to_string(&target).unwrap(), "keep");
    }

    #[test]
    fn transfer_folder_review_detects_edits_inside_destination() {
        let temp = TempDirGuard::new("transfer-nested");
        let directory = temp.path().join("target");
        let source = temp.path().join("folder");
        let existing = directory.join("folder").join("child");
        fs::create_dir_all(existing.parent().unwrap()).unwrap();
        fs::create_dir(&source).unwrap();
        fs::write(&existing, "before").unwrap();
        let reviewed = review_transfer(&source, &directory);
        fs::write(&existing, "after").unwrap();
        let response = execute_file_operation_impl(FileOperationRequest::Copy {
            source_path: source.display().to_string(),
            target_directory: directory.display().to_string(),
            conflict_policy: ConflictPolicy::Overwrite,
            expected: Some(reviewed),
        });
        assert!(!response.success);
        assert_eq!(fs::read_to_string(existing).unwrap(), "after");
    }

    // MVP2 Phase 4: conflict resolution — skip policy.
    #[test]
    fn execute_copy_skip_policy_leaves_target_untouched() {
        let temp = TempDirGuard::new("execute-copy-skip");
        let source_dir = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        fs::create_dir_all(&source_dir).expect("failed to create source dir");
        fs::create_dir_all(&target_dir).expect("failed to create target dir");

        let source_file = source_dir.join("notes.txt");
        fs::write(&source_file, "fresh").expect("failed to write source file");
        fs::write(target_dir.join("notes.txt"), "stale").expect("failed to seed target");

        let response = execute_file_operation_impl(FileOperationRequest::Copy {
            source_path: source_file.display().to_string(),
            target_directory: target_dir.display().to_string(),
            conflict_policy: ConflictPolicy::Skip,
            expected: None,
        });

        assert!(
            response.success,
            "skip should report success (deliberate no-op)"
        );
        assert!(response.skipped, "skip should be flagged in the response");
        assert_eq!(
            fs::read_to_string(target_dir.join("notes.txt")).unwrap(),
            "stale",
            "existing target must be untouched when skipped"
        );
    }

    // UT-RUST-013
    #[test]
    fn execute_new_file_creates_empty_file() {
        let temp = TempDirGuard::new("execute-new-file");

        let response = execute_file_operation_impl(FileOperationRequest::NewFile {
            directory: temp.path().display().to_string(),
            name: "created.txt".to_string(),
        });

        assert!(
            response.success,
            "newFile should succeed: {:?}",
            response.error
        );
        let target = temp.path().join("created.txt");
        assert!(target.exists(), "file should exist after newFile");
        assert_eq!(
            fs::metadata(&target).unwrap().len(),
            0,
            "new file should be empty"
        );
    }

    // UT-RUST-014
    #[test]
    fn execute_new_folder_creates_directory() {
        let temp = TempDirGuard::new("execute-new-folder");

        let response = execute_file_operation_impl(FileOperationRequest::NewFolder {
            directory: temp.path().display().to_string(),
            name: "newdir".to_string(),
        });

        assert!(
            response.success,
            "newFolder should succeed: {:?}",
            response.error
        );
        let target = temp.path().join("newdir");
        assert!(
            target.exists() && target.is_dir(),
            "directory should exist after newFolder"
        );
    }

    fn search_request(
        root: &Path,
        query: &str,
        mode: SearchMode,
        include_subdirectories: bool,
    ) -> SearchRequest {
        SearchRequest {
            root_path: root.display().to_string(),
            query: query.to_string(),
            mode,
            use_regex: false,
            case_sensitive: false,
            whole_word: false,
            include_subdirectories,
            max_results: None,
            name_pattern: None,
            entry_type: SearchEntryType::Any,
            min_size: None,
            max_size: None,
            modified_after: None,
            modified_before: None,
            created_after: None,
            created_before: None,
        }
    }

    #[test]
    fn search_workspace_cancellation_stops_walk_and_content_reads() {
        let temp = TempDirGuard::new("search-cancel");
        let file = temp.path().join("match.txt");
        fs::write(&file, "match").unwrap();
        let stop = AtomicBool::new(true);
        let request = search_request(temp.path(), "match", SearchMode::Content, true);
        let filters = SearchFilters::from_request(&request);
        let pattern = Regex::new("match").unwrap();
        let mut acc = SearchAccumulator {
            cancelled: &stop,
            name_matches: Vec::new(),
            content_matches: Vec::new(),
            visited: 0,
            max_results: 10,
            truncated: false,
        };
        search_directory(
            temp.path(),
            SearchMode::Content,
            None,
            Some(&pattern),
            true,
            &filters,
            &mut acc,
        );
        assert_eq!(acc.visited, 0);
        search_file_contents(&file, &pattern, &mut acc);
        assert!(acc.content_matches.is_empty());
        assert!(search_workspace_cancellable(request, &stop).is_err());
        stop.store(false, Ordering::Relaxed);
        search_file_contents(&file, &pattern, &mut acc);
        assert_eq!(acc.content_matches.len(), 1);
    }

    #[test]
    fn search_workspace_finds_name_matches_in_current_directory_only() {
        let temp = TempDirGuard::new("search-name-current");
        fs::write(temp.path().join("alpha.txt"), "hello").unwrap();
        fs::write(temp.path().join("beta.txt"), "world").unwrap();
        fs::create_dir_all(temp.path().join("sub")).unwrap();
        fs::write(temp.path().join("sub").join("alpha-nested.txt"), "hi").unwrap();

        let response = search_workspace_impl(search_request(
            temp.path(),
            "alpha",
            SearchMode::Name,
            false,
        ))
        .expect("search should succeed");

        assert_eq!(response.name_matches.len(), 1);
        assert_eq!(response.name_matches[0].name, "alpha.txt");
        assert!(response.content_matches.is_empty());
    }

    #[test]
    fn search_workspace_name_matches_recurse_when_requested() {
        let temp = TempDirGuard::new("search-name-recursive");
        fs::create_dir_all(temp.path().join("sub")).unwrap();
        fs::write(temp.path().join("sub").join("alpha-nested.txt"), "hi").unwrap();

        let response =
            search_workspace_impl(search_request(temp.path(), "alpha", SearchMode::Name, true))
                .expect("search should succeed");

        assert_eq!(response.name_matches.len(), 1);
        assert_eq!(response.name_matches[0].name, "alpha-nested.txt");
    }

    #[test]
    fn search_workspace_content_mode_finds_matching_lines() {
        let temp = TempDirGuard::new("search-content");
        fs::write(
            temp.path().join("notes.txt"),
            "first line\nsecond line has needle\nthird line",
        )
        .unwrap();

        let response = search_workspace_impl(search_request(
            temp.path(),
            "needle",
            SearchMode::Content,
            false,
        ))
        .expect("search should succeed");

        assert!(response.name_matches.is_empty());
        assert_eq!(response.content_matches.len(), 1);
        let hit = &response.content_matches[0];
        assert_eq!(hit.line_number, 2);
        assert!(hit.line_text.contains("needle"));
    }

    #[test]
    fn search_workspace_case_sensitivity_is_respected() {
        let temp = TempDirGuard::new("search-case");
        fs::write(temp.path().join("Alpha.txt"), "x").unwrap();

        let mut request = search_request(temp.path(), "alpha", SearchMode::Name, false);
        request.case_sensitive = true;
        let response = search_workspace_impl(request).expect("search should succeed");
        assert!(
            response.name_matches.is_empty(),
            "case-sensitive search should not match"
        );

        let request = search_request(temp.path(), "alpha", SearchMode::Name, false);
        let response = search_workspace_impl(request).expect("search should succeed");
        assert_eq!(
            response.name_matches.len(),
            1,
            "case-insensitive search should match"
        );
    }

    #[test]
    fn search_workspace_whole_word_only_matches_full_tokens() {
        let temp = TempDirGuard::new("search-whole-word");
        fs::write(
            temp.path().join("notes.txt"),
            "catalog contains cat and category",
        )
        .unwrap();

        let mut request = search_request(temp.path(), "cat", SearchMode::Content, false);
        request.whole_word = true;
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.content_matches.len(), 1);
        let hit = &response.content_matches[0];
        assert_eq!(&hit.line_text[hit.match_start..hit.match_end], "cat");
    }

    #[test]
    fn search_workspace_truncates_when_max_results_exceeded() {
        let temp = TempDirGuard::new("search-truncate");
        for i in 0..5 {
            fs::write(temp.path().join(format!("match-{i}.txt")), "x").unwrap();
        }

        let mut request = search_request(temp.path(), "match", SearchMode::Name, false);
        request.max_results = Some(2);
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.name_matches.len(), 2);
        assert!(response.truncated);
    }

    #[test]
    fn search_workspace_rejects_non_directory_root() {
        let temp = TempDirGuard::new("search-invalid-root");
        let file_path = temp.path().join("not-a-dir.txt");
        fs::write(&file_path, "x").unwrap();

        let response = search_workspace_impl(search_request(
            &file_path,
            "anything",
            SearchMode::Name,
            false,
        ));

        assert!(response.is_err());
    }

    #[test]
    fn search_workspace_returns_empty_for_blank_query_without_metadata_filters() {
        let temp = TempDirGuard::new("search-blank-query");
        fs::write(temp.path().join("file.txt"), "x").unwrap();

        let response =
            search_workspace_impl(search_request(temp.path(), "", SearchMode::Name, false))
                .expect("search should succeed");

        assert!(response.name_matches.is_empty());
        assert!(response.content_matches.is_empty());
    }

    #[test]
    fn search_workspace_filters_by_size_range() {
        let temp = TempDirGuard::new("search-size-range");
        fs::write(temp.path().join("small.txt"), "hi").unwrap();
        fs::write(temp.path().join("big.txt"), "x".repeat(1000)).unwrap();

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.min_size = Some(500);
        let response = search_workspace_impl(request).expect("search should succeed");
        assert_eq!(response.name_matches.len(), 1);
        assert_eq!(response.name_matches[0].name, "big.txt");
        assert_eq!(response.name_matches[0].size, 1000);

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.max_size = Some(10);
        let response = search_workspace_impl(request).expect("search should succeed");
        assert_eq!(response.name_matches.len(), 1);
        assert_eq!(response.name_matches[0].name, "small.txt");
    }

    #[test]
    fn search_workspace_size_filter_ignores_directories() {
        let temp = TempDirGuard::new("search-size-ignores-dirs");
        fs::create_dir_all(temp.path().join("folder")).unwrap();
        fs::write(temp.path().join("big.txt"), "x".repeat(1000)).unwrap();

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.min_size = Some(500);
        let response = search_workspace_impl(request).expect("search should succeed");

        let names: Vec<_> = response
            .name_matches
            .iter()
            .map(|m| m.name.as_str())
            .collect();
        assert!(
            names.contains(&"folder"),
            "directories should pass size filters unaffected"
        );
        assert!(names.contains(&"big.txt"));
    }

    #[test]
    fn search_workspace_filters_by_entry_type() {
        let temp = TempDirGuard::new("search-entry-type");
        fs::write(temp.path().join("file.txt"), "x").unwrap();
        fs::create_dir_all(temp.path().join("folder")).unwrap();

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.entry_type = SearchEntryType::Files;
        let response = search_workspace_impl(request).expect("search should succeed");
        assert_eq!(response.name_matches.len(), 1);
        assert!(!response.name_matches[0].is_directory);

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.entry_type = SearchEntryType::Directories;
        let response = search_workspace_impl(request).expect("search should succeed");
        assert_eq!(response.name_matches.len(), 1);
        assert!(response.name_matches[0].is_directory);
    }

    #[test]
    fn search_workspace_filters_by_modified_date_range() {
        let temp = TempDirGuard::new("search-modified-range");
        let old_path = temp.path().join("old.txt");
        let new_path = temp.path().join("new.txt");
        fs::write(&old_path, "x").unwrap();
        fs::write(&new_path, "x").unwrap();

        let old_time = SystemTime::now() - std::time::Duration::from_secs(365 * 24 * 3600);
        // Windows' `SetFileTime` needs a handle with write access, so a plain
        // `File::open` (read-only) fails with "Access is denied" there even
        // though the equivalent call succeeds on Unix.
        let file = fs::OpenOptions::new()
            .write(true)
            .open(&old_path)
            .expect("failed to open old file");
        file.set_modified(old_time).expect("failed to set mtime");

        let cutoff = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_secs()
            .saturating_sub(3600);

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.modified_after = Some(cutoff);
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.name_matches.len(), 1);
        assert_eq!(response.name_matches[0].name, "new.txt");
    }

    #[test]
    fn search_workspace_filters_by_created_date_range() {
        let temp = TempDirGuard::new("search-created-range");
        let file_path = temp.path().join("recent.txt");
        fs::write(&file_path, "x").unwrap();

        let metadata = fs::metadata(&file_path).unwrap();
        let created = match metadata
            .created()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        {
            Some(d) => d.as_secs(),
            None => {
                eprintln!(
                    "skipping search_workspace_filters_by_created_date_range: \
                     this filesystem doesn't report file creation time"
                );
                return;
            }
        };

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.created_after = Some(created.saturating_sub(60));
        request.created_before = Some(created + 60);
        let response = search_workspace_impl(request).expect("search should succeed");
        assert_eq!(response.name_matches.len(), 1);

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.created_after = Some(created + 3600);
        let response = search_workspace_impl(request).expect("search should succeed");
        assert!(response.name_matches.is_empty());
    }

    #[test]
    fn search_workspace_allows_metadata_only_search_with_blank_query() {
        let temp = TempDirGuard::new("search-metadata-only");
        fs::write(temp.path().join("small.txt"), "hi").unwrap();
        fs::write(temp.path().join("big.txt"), "x".repeat(1000)).unwrap();

        let mut request = search_request(temp.path(), "", SearchMode::Name, false);
        request.min_size = Some(500);
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.name_matches.len(), 1);
        assert_eq!(response.name_matches[0].name, "big.txt");
    }

    #[test]
    fn search_workspace_combined_mode_filters_content_by_filename_pattern() {
        let temp = TempDirGuard::new("search-combined");
        fs::write(temp.path().join("notes.rs"), "// TODO fix this\n").unwrap();
        fs::write(temp.path().join("notes.txt"), "// TODO fix this too\n").unwrap();
        fs::write(temp.path().join("lib.rs"), "fn main() {}\n").unwrap();

        let mut request = search_request(temp.path(), "TODO", SearchMode::Combined, false);
        request.name_pattern = Some(r"\.rs$".to_string());
        request.use_regex = true;
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.content_matches.len(), 1);
        assert_eq!(response.content_matches[0].path, notes_rs_path(&temp));
    }

    #[test]
    fn search_workspace_combined_mode_with_blank_name_pattern_searches_all_files() {
        let temp = TempDirGuard::new("search-combined-blank-name");
        fs::write(temp.path().join("a.rs"), "needle\n").unwrap();
        fs::write(temp.path().join("b.txt"), "needle\n").unwrap();
        fs::write(temp.path().join("c.txt"), "no match\n").unwrap();

        let request = search_request(temp.path(), "needle", SearchMode::Combined, false);
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.content_matches.len(), 2);
    }

    #[test]
    fn search_workspace_combined_mode_with_blank_query_lists_matching_filenames_with_no_content_matches(
    ) {
        let temp = TempDirGuard::new("search-combined-blank-query");
        fs::write(temp.path().join("a.rs"), "hello\n").unwrap();
        fs::write(temp.path().join("b.txt"), "hello\n").unwrap();

        // Blank content query defaults to match-all, so every filename that
        // passes the name pattern still gets a content match (the same
        // "browse" semantics as Name mode's blank-query behavior) — this
        // just confirms it doesn't error out and still filters by name.
        let mut request = search_request(temp.path(), "", SearchMode::Combined, false);
        request.name_pattern = Some(r"\.rs$".to_string());
        request.use_regex = true;
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.content_matches.len(), 1);
        assert!(response.content_matches[0].path.ends_with("a.rs"));
    }

    #[test]
    fn search_workspace_combined_mode_recurses_into_subdirectories() {
        let temp = TempDirGuard::new("search-combined-recurse");
        let nested = temp.path().join("nested");
        fs::create_dir(&nested).unwrap();
        fs::write(nested.join("deep.rs"), "needle\n").unwrap();
        fs::write(temp.path().join("shallow.txt"), "needle\n").unwrap();

        let mut request = search_request(temp.path(), "needle", SearchMode::Combined, true);
        request.name_pattern = Some(r"\.rs$".to_string());
        request.use_regex = true;
        let response = search_workspace_impl(request).expect("search should succeed");

        assert_eq!(response.content_matches.len(), 1);
        assert!(response.content_matches[0].path.ends_with("deep.rs"));
    }

    fn notes_rs_path(temp: &TempDirGuard) -> String {
        temp.path().join("notes.rs").display().to_string()
    }

    #[test]
    fn compute_path_metadata_sums_nested_files_and_counts() {
        let temp = TempDirGuard::new("metadata-nested");
        let nested = temp.path().join("nested");
        fs::create_dir(&nested).unwrap();
        fs::write(temp.path().join("a.txt"), "12345").unwrap(); // 5 bytes
        fs::write(nested.join("b.txt"), "1234567890").unwrap(); // 10 bytes

        let summary = compute_path_metadata_impl(
            temp.path().display().to_string(),
            "test-request-1".to_string(),
        )
        .expect("metadata computation should succeed");

        assert_eq!(summary.total_size, 15);
        assert_eq!(summary.file_count, 2);
        assert_eq!(summary.dir_count, 1);
        assert!(!summary.cancelled);
    }

    #[test]
    fn compute_path_metadata_handles_a_single_file() {
        let temp = TempDirGuard::new("metadata-single-file");
        let file_path = temp.path().join("solo.txt");
        fs::write(&file_path, "hello").unwrap();

        let summary = compute_path_metadata_impl(
            file_path.display().to_string(),
            "test-request-2".to_string(),
        )
        .expect("metadata computation should succeed");

        assert_eq!(summary.total_size, 5);
        assert_eq!(summary.file_count, 1);
        assert_eq!(summary.dir_count, 0);
    }

    #[test]
    fn cancel_path_metadata_flags_an_in_progress_request() {
        let request_id = "test-request-cancel".to_string();
        let flag = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
        cancellation_registry()
            .lock()
            .unwrap()
            .insert(request_id.clone(), flag.clone());

        cancel_path_metadata(request_id.clone()).expect("cancel should succeed");
        assert!(flag.load(std::sync::atomic::Ordering::Relaxed));

        cancellation_registry().lock().unwrap().remove(&request_id);
    }

    #[test]
    fn cancel_path_metadata_is_a_no_op_for_unknown_request_id() {
        // Should not error even if the request already finished or never
        // existed (e.g. a race between completion and cancellation).
        assert!(cancel_path_metadata("never-existed".to_string()).is_ok());
    }

    #[test]
    fn list_directory_reports_readonly_flag() {
        let temp = TempDirGuard::new("list-directory-readonly");
        let file_path = temp.path().join("locked.txt");
        fs::write(&file_path, "x").unwrap();
        let mut perms = fs::metadata(&file_path).unwrap().permissions();
        perms.set_readonly(true);
        fs::set_permissions(&file_path, perms).unwrap();

        let listing =
            list_directory_impl(temp.path().display().to_string()).expect("listing should succeed");
        let entry = listing
            .entries
            .iter()
            .find(|e| e.name == "locked.txt")
            .expect("entry should be present");
        assert!(entry.readonly);

        // Restore write permission so TempDirGuard's cleanup can remove it.
        // `set_readonly(false)` on Unix makes the file world-writable, which
        // clippy warns about; use PermissionsExt to set an explicit safe mode
        // instead (this is test-only cleanup, not production code).
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            fs::set_permissions(&file_path, fs::Permissions::from_mode(0o644)).unwrap();
        }
        #[cfg(not(unix))]
        {
            let mut perms = fs::metadata(&file_path).unwrap().permissions();
            // Safe here: this arm is Windows-only, where clearing the readonly
            // flag does not grant world-write access.
            #[allow(clippy::permissions_set_readonly_false)]
            perms.set_readonly(false);
            fs::set_permissions(&file_path, perms).unwrap();
        }
    }

    #[cfg(unix)]
    #[test]
    fn list_directory_reports_posix_file_and_directory_attributes() {
        use std::os::unix::fs::PermissionsExt;

        let temp = TempDirGuard::new("list-directory-posix-attributes");
        let file_path = temp.path().join("private.txt");
        let directory_path = temp.path().join("restricted");
        fs::write(&file_path, "x").unwrap();
        fs::create_dir(&directory_path).unwrap();
        fs::set_permissions(&file_path, fs::Permissions::from_mode(0o640)).unwrap();
        fs::set_permissions(&directory_path, fs::Permissions::from_mode(0o750)).unwrap();

        let listing =
            list_directory_impl(temp.path().display().to_string()).expect("listing should succeed");
        let file = listing
            .entries
            .iter()
            .find(|entry| entry.name == "private.txt")
            .expect("file entry should be present");
        let directory = listing
            .entries
            .iter()
            .find(|entry| entry.name == "restricted")
            .expect("directory entry should be present");

        assert_eq!(file.attributes, "-rw-r-----");
        assert_eq!(directory.attributes, "drwxr-x---");
    }

    #[cfg(unix)]
    #[test]
    fn list_directory_reports_dot_hidden_entries() {
        let temp = TempDirGuard::new("list-directory-hidden");
        fs::write(temp.path().join(".hidden.txt"), "hidden").unwrap();
        fs::write(temp.path().join("visible.txt"), "visible").unwrap();

        let listing =
            list_directory_impl(temp.path().display().to_string()).expect("listing should succeed");
        let hidden = listing
            .entries
            .iter()
            .find(|entry| entry.name == ".hidden.txt")
            .expect("hidden entry should be present");
        let visible = listing
            .entries
            .iter()
            .find(|entry| entry.name == "visible.txt")
            .expect("visible entry should be present");

        assert!(hidden.hidden);
        assert!(!visible.hidden);
    }

    #[test]
    fn dot_prefixed_file_names_are_hidden_by_lister_policy() {
        assert!(has_dot_prefixed_file_name(Path::new(".gitignore")));
        assert!(has_dot_prefixed_file_name(Path::new(".config")));
        assert!(!has_dot_prefixed_file_name(Path::new("visible.txt")));
    }

    #[test]
    fn read_file_preview_renders_plain_text() {
        let temp = TempDirGuard::new("preview-text");
        let file_path = temp.path().join("notes.txt");
        fs::write(&file_path, "hello world").unwrap();

        let preview =
            read_file_preview_impl(file_path.display().to_string()).expect("preview should work");
        match preview {
            FilePreview::Text { content, truncated } => {
                assert_eq!(content, "hello world");
                assert!(!truncated);
            }
            other => panic!("expected Text preview, got {other:?}"),
        }
    }

    /// Regression test: previously `fs::read`'d the *entire* file before
    /// truncating to `PREVIEW_TEXT_MAX_BYTES`, so a large file (a big log,
    /// dump, etc. — exactly the kind of thing hover type-ahead can
    /// transiently select while cycling through matches) could take a long
    /// time and a lot of memory to preview even though only the first 64 KB
    /// is ever shown. Verifies the returned content is bounded to
    /// PREVIEW_TEXT_MAX_BYTES regardless of the file's actual size.
    #[test]
    fn read_file_preview_only_reads_up_to_the_text_preview_cap_for_large_files() {
        let temp = TempDirGuard::new("preview-large-text");
        let file_path = temp.path().join("big.log");
        // 3x the 64 KB cap.
        let contents = "a".repeat(PREVIEW_TEXT_MAX_BYTES * 3);
        fs::write(&file_path, &contents).unwrap();

        let preview =
            read_file_preview_impl(file_path.display().to_string()).expect("preview should work");
        match preview {
            FilePreview::Text { content, truncated } => {
                assert_eq!(content.len(), PREVIEW_TEXT_MAX_BYTES);
                assert!(truncated);
            }
            other => panic!("expected Text preview, got {other:?}"),
        }
    }

    #[test]
    fn read_file_preview_renders_markdown_kind_for_md_extension() {
        let temp = TempDirGuard::new("preview-markdown");
        let file_path = temp.path().join("readme.md");
        fs::write(&file_path, "# Title\n\nSome **bold** text.").unwrap();

        let preview =
            read_file_preview_impl(file_path.display().to_string()).expect("preview should work");
        match preview {
            FilePreview::Markdown { content, truncated } => {
                assert!(content.contains("# Title"));
                assert!(!truncated);
            }
            other => panic!("expected Markdown preview, got {other:?}"),
        }
    }

    #[test]
    fn read_file_preview_renders_image_data_url() {
        let temp = TempDirGuard::new("preview-image");
        let file_path = temp.path().join("pixel.png");
        // Not a real PNG, but guess_image_mime only inspects the extension.
        fs::write(&file_path, [0u8, 1, 2, 3]).unwrap();

        let preview =
            read_file_preview_impl(file_path.display().to_string()).expect("preview should work");
        match preview {
            FilePreview::Image { data_url } => {
                assert!(data_url.starts_with("data:image/png;base64,"));
            }
            other => panic!("expected Image preview, got {other:?}"),
        }
    }

    #[test]
    fn read_file_preview_renders_media_data_url_for_audio_and_video() {
        let temp = TempDirGuard::new("preview-media");

        let audio_path = temp.path().join("clip.mp3");
        fs::write(&audio_path, [0u8, 1, 2, 3]).unwrap();
        let audio_preview =
            read_file_preview_impl(audio_path.display().to_string()).expect("preview should work");
        match audio_preview {
            FilePreview::Media {
                data_url,
                media_kind,
            } => {
                assert!(data_url.starts_with("data:audio/mpeg;base64,"));
                assert_eq!(media_kind, "audio");
            }
            other => panic!("expected Media preview, got {other:?}"),
        }

        let video_path = temp.path().join("clip.mp4");
        fs::write(&video_path, [0u8, 1, 2, 3]).unwrap();
        let video_preview =
            read_file_preview_impl(video_path.display().to_string()).expect("preview should work");
        match video_preview {
            FilePreview::Media {
                data_url,
                media_kind,
            } => {
                assert!(data_url.starts_with("data:video/mp4;base64,"));
                assert_eq!(media_kind, "video");
            }
            other => panic!("expected Media preview, got {other:?}"),
        }
    }

    #[test]
    fn read_file_preview_reports_unsupported_for_binary_file() {
        let temp = TempDirGuard::new("preview-binary");
        let file_path = temp.path().join("data.bin");
        fs::write(&file_path, [0u8, 1, 2, 0, 3]).unwrap();

        let preview =
            read_file_preview_impl(file_path.display().to_string()).expect("preview should work");
        assert!(matches!(preview, FilePreview::Unsupported { .. }));
    }

    #[test]
    fn read_file_preview_reports_unsupported_for_directory() {
        let temp = TempDirGuard::new("preview-directory");

        let preview =
            read_file_preview_impl(temp.path().display().to_string()).expect("preview should work");
        assert!(matches!(preview, FilePreview::Unsupported { .. }));
    }

    // Editable Libraries: a library is an explicit set of paths gathered from
    // anywhere, so the listing is built from the members rather than a parent.
    #[test]
    fn list_paths_preserves_unicode_case_ties_and_tree_order() {
        let temp = TempDirGuard::new("sort-cached");
        let folder = temp.path().join("z");
        fs::create_dir(&folder).unwrap();
        let first = folder.join("Ωmega");
        let second = temp.path().join("ωmega");
        let alpha = temp.path().join("Alpha");
        for path in [&first, &second, &alpha] {
            fs::write(path, "data").unwrap();
        }
        let listed = list_paths_impl(
            [&first, &second, &alpha, &folder]
                .into_iter()
                .map(|path| path.display().to_string())
                .collect(),
        );
        let names: Vec<_> = listed.entries.iter().map(|e| e.name.as_str()).collect();
        assert_eq!(names, ["z", "Alpha", "Ωmega", "ωmega"]);
        let tree = build_tree(&temp.path().to_path_buf(), 1).unwrap();
        let children: Vec<_> = tree.children.iter().map(|e| e.name.as_str()).collect();
        assert_eq!(children, ["z", "Alpha", "ωmega"]);
    }

    #[test]
    fn list_paths_lists_members_with_directories_first() {
        let temp = TempDirGuard::new("list-paths-order");
        let dir = temp.path().join("zeta-dir");
        fs::create_dir(&dir).unwrap();
        let file_a = temp.path().join("alpha.txt");
        fs::write(&file_a, "a").unwrap();
        let file_b = temp.path().join("Beta.txt");
        fs::write(&file_b, "bb").unwrap();

        let listing = list_paths_impl(vec![
            file_b.display().to_string(),
            file_a.display().to_string(),
            dir.display().to_string(),
        ]);

        let names: Vec<&str> = listing.entries.iter().map(|e| e.name.as_str()).collect();
        assert_eq!(names, vec!["zeta-dir", "alpha.txt", "Beta.txt"]);
        assert!(listing.entries[0].is_directory);
        assert_eq!(listing.entries[2].size, 2);
    }

    #[cfg(unix)]
    #[test]
    fn list_paths_reports_dot_hidden_members() {
        let temp = TempDirGuard::new("list-paths-hidden");
        let hidden = temp.path().join(".hidden.txt");
        let visible = temp.path().join("visible.txt");
        fs::write(&hidden, "hidden").unwrap();
        fs::write(&visible, "visible").unwrap();

        let listing = list_paths_impl(vec![
            hidden.display().to_string(),
            visible.display().to_string(),
        ]);

        assert!(listing
            .entries
            .iter()
            .find(|entry| entry.name == ".hidden.txt")
            .is_some_and(|entry| entry.hidden));
        assert!(listing
            .entries
            .iter()
            .find(|entry| entry.name == "visible.txt")
            .is_some_and(|entry| !entry.hidden));
    }

    #[test]
    fn list_paths_skips_members_that_no_longer_exist() {
        let temp = TempDirGuard::new("list-paths-missing");
        let kept = temp.path().join("kept.txt");
        fs::write(&kept, "x").unwrap();
        let gone = temp.path().join("gone.txt");

        let listing = list_paths_impl(vec![gone.display().to_string(), kept.display().to_string()]);

        assert_eq!(listing.entries.len(), 1);
        assert_eq!(listing.entries[0].name, "kept.txt");
    }

    #[test]
    fn list_paths_returns_an_empty_listing_for_an_empty_library() {
        let listing = list_paths_impl(Vec::new());
        assert!(listing.entries.is_empty());
        assert_eq!(listing.path, "");
    }
}
