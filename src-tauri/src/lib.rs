use base64::Engine;
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::ErrorKind,
    path::{Path, PathBuf},
};

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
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
    size: u64,
    modified: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DirectoryListing {
    path: String,
    entries: Vec<FileEntry>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum FileOperationRequest {
    Rename {
        path: String,
        #[serde(rename = "newName")]
        new_name: String,
    },
    Delete {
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
    },
    Cut {
        #[serde(rename = "sourcePath")]
        source_path: String,
        #[serde(rename = "targetDirectory")]
        target_directory: String,
    },
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileOperationResponse {
    success: bool,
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
        fs::copy(source, target)
            .map(|_| ())
            .map_err(|e| format!("Failed to copy file {}: {e}", source.display()))
    } else if source.is_dir() {
        fs::create_dir_all(target)
            .map_err(|e| format!("Failed to create directory {}: {e}", target.display()))?;

        for entry in fs::read_dir(source)
            .map_err(|e| format!("Failed to read directory {}: {e}", source.display()))?
        {
            let entry = entry
                .map_err(|e| format!("Failed to read directory entry in {}: {e}", source.display()))?;
            let src_path = entry.path();
            let dst_path = target.join(entry.file_name());
            copy_path_recursive(&src_path, &dst_path)?;
        }

        Ok(())
    } else {
        Err(format!("Source path is not a regular file or directory: {}", source.display()))
    }
}

fn remove_path(path: &Path) -> Result<(), String> {
    if path.is_dir() {
        fs::remove_dir_all(path)
            .map_err(|e| format!("Failed to remove directory {}: {e}", path.display()))
    } else {
        fs::remove_file(path)
            .map_err(|e| format!("Failed to remove file {}: {e}", path.display()))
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

fn resolve_unique_target_path(target_dir: &Path, source: &Path) -> Result<PathBuf, String> {
    let file_name = source
        .file_name()
        .ok_or_else(|| "Unable to determine source file name".to_string())?;

    let original_name = file_name.to_string_lossy().to_string();
    let is_dir = source.is_dir();
    let (base_name, extension) = split_name_for_conflict(&original_name, is_dir);

    let mut candidate = target_dir.join(&original_name);
    if !candidate.exists() {
        return Ok(candidate);
    }

    let mut counter: u32 = 1;
    loop {
        let candidate_name = format!("{base_name} ({counter}){extension}");
        candidate = target_dir.join(candidate_name);
        if !candidate.exists() {
            return Ok(candidate);
        }
        counter += 1;
    }
}

// Heavy/blocking filesystem work (recursive copy, delete, etc.) must not run
// directly on a Tauri command handler thread — see `read_dir_tree` for the
// full rationale. The `#[tauri::command] async fn` wrapper below offloads
// this to `spawn_blocking`; this impl stays a plain sync fn so unit tests
// can call it directly without needing an async runtime.
fn execute_file_operation_impl(operation: FileOperationRequest) -> FileOperationResponse {
    let (result, op_name, source_path, target_path) = match operation {
        FileOperationRequest::Rename { path, new_name } => {
            let source = PathBuf::from(&path);
            let next_name = match validate_leaf_name(&new_name) {
                Ok(name) => name,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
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
            )
        }
        FileOperationRequest::Delete { path } => {
            let source = PathBuf::from(&path);
            (
                remove_path(&source),
                "delete".to_string(),
                Some(source.display().to_string()),
                None,
            )
        }
        FileOperationRequest::NewFile { directory, name } => {
            let dir = PathBuf::from(&directory);
            let leaf = match validate_leaf_name(&name) {
                Ok(name) => name,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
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
            )
        }
        FileOperationRequest::NewFolder { directory, name } => {
            let dir = PathBuf::from(&directory);
            let leaf = match validate_leaf_name(&name) {
                Ok(name) => name,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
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
            )
        }
        FileOperationRequest::Copy {
            source_path,
            target_directory,
        } => {
            let source = PathBuf::from(&source_path);
            let target_dir = PathBuf::from(&target_directory);
            let target = match resolve_unique_target_path(&target_dir, &source) {
                Ok(path) => path,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
                        operation: "copy".to_string(),
                        source_path: Some(source_path),
                        target_path: Some(target_directory),
                        error: Some(err),
                    }
                }
            };
            (
                copy_path_recursive(&source, &target),
                "copy".to_string(),
                Some(source.display().to_string()),
                Some(target.display().to_string()),
            )
        }
        FileOperationRequest::Cut {
            source_path,
            target_directory,
        } => {
            let source = PathBuf::from(&source_path);
            let target_dir = PathBuf::from(&target_directory);
            let target = match resolve_unique_target_path(&target_dir, &source) {
                Ok(path) => path,
                Err(err) => {
                    return FileOperationResponse {
                        success: false,
                        operation: "cut".to_string(),
                        source_path: Some(source_path),
                        target_path: Some(target_directory),
                        error: Some(err),
                    }
                }
            };
            (
                move_path(&source, &target),
                "cut".to_string(),
                Some(source.display().to_string()),
                Some(target.display().to_string()),
            )
        }
    };

    match result {
        Ok(_) => FileOperationResponse {
            success: true,
            operation: op_name,
            source_path,
            target_path,
            error: None,
        },
        Err(error) => FileOperationResponse {
            success: false,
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
    match tauri::async_runtime::spawn_blocking(move || execute_file_operation_impl(operation))
        .await
    {
        Ok(response) => response,
        Err(join_error) => FileOperationResponse {
            success: false,
            operation: "unknown".to_string(),
            source_path: None,
            target_path: None,
            error: Some(format!("File operation task failed: {join_error}")),
        },
    }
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

    let mut children: Vec<PathBuf> = fs::read_dir(path)
        .map_err(|e| format!("Failed to read directory {}: {e}", path.display()))?
        .filter_map(|entry| entry.ok().map(|e| e.path()))
        .collect();

    // Keep folders first for explorer-style browsing, then sort by name.
    children.sort_by(|a, b| {
        let a_is_dir = a.is_dir();
        let b_is_dir = b.is_dir();
        if a_is_dir != b_is_dir {
            return b_is_dir.cmp(&a_is_dir);
        }

        let a_name = a
            .file_name()
            .map(|v| v.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        let b_name = b
            .file_name()
            .map(|v| v.to_string_lossy().to_lowercase())
            .unwrap_or_default();

        a_name.cmp(&b_name)
    });

    for child_path in children {
        if let Ok(child) = build_tree(&child_path, depth - 1) {
            node.children.push(child);
        }
    }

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

    let mut entries: Vec<FileEntry> = fs::read_dir(&dir_path)
        .map_err(|e| format!("Failed to read directory {}: {e}", path))?
        .filter_map(|entry| {
            entry
                .ok()
                .and_then(|e| {
                    let metadata = e.metadata().ok()?;
                    let modified = metadata
                        .modified()
                        .ok()
                        .and_then(|t| {
                            t.duration_since(std::time::UNIX_EPOCH)
                                .ok()
                        })
                        .map(|d| d.as_secs())
                        .unwrap_or(0);

                    Some(FileEntry {
                        name: e
                            .file_name()
                            .to_string_lossy()
                            .to_string(),
                        path: e.path().display().to_string(),
                        is_directory: metadata.is_dir(),
                        size: metadata.len(),
                        modified,
                    })
                })
        })
        .collect();

    // Sort: folders first, then by name
    entries.sort_by(|a, b| {
        if a.is_directory != b.is_directory {
            return b.is_directory.cmp(&a.is_directory);
        }

        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
    });

    Ok(DirectoryListing {
        path: dir_path.display().to_string(),
        entries,
    })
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

const PREVIEW_TEXT_MAX_BYTES: usize = 65_536; // 64 KB
const PREVIEW_IMAGE_MAX_BYTES: u64 = 8 * 1024 * 1024; // 8 MB

/// Result of a side-panel Preview-tab request: text content, an inline
/// base64 image data URL, or an "unsupported" reason shown as a placeholder.
/// Returning bytes directly (rather than relying on Tauri's asset protocol)
/// keeps preview support self-contained without touching capability scopes.
#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum FilePreview {
    Text {
        content: String,
        truncated: bool,
    },
    Image {
        #[serde(rename = "dataUrl")]
        data_url: String,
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

/// Heuristic text/binary sniff: a NUL byte in the sampled prefix almost
/// always indicates a binary file.
fn looks_like_text(bytes: &[u8]) -> bool {
    !bytes.contains(&0)
}

fn read_file_preview_impl(path: String) -> Result<FilePreview, String> {
    let file_path = Path::new(&path);
    let metadata = fs::metadata(file_path).map_err(|e| e.to_string())?;

    if metadata.is_dir() {
        return Ok(FilePreview::Unsupported {
            reason: "Directories don't have a preview.".to_string(),
        });
    }

    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_string();

    if let Some(mime) = guess_image_mime(&ext) {
        if metadata.len() > PREVIEW_IMAGE_MAX_BYTES {
            return Ok(FilePreview::Unsupported {
                reason: "Image is too large to preview.".to_string(),
            });
        }
        let bytes = fs::read(file_path).map_err(|e| e.to_string())?;
        let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
        return Ok(FilePreview::Image {
            data_url: format!("data:{};base64,{}", mime, encoded),
        });
    }

    let bytes = fs::read(file_path).map_err(|e| e.to_string())?;
    let truncated = bytes.len() > PREVIEW_TEXT_MAX_BYTES;
    let sample_len = bytes.len().min(PREVIEW_TEXT_MAX_BYTES);
    let sample = &bytes[..sample_len];

    if !looks_like_text(sample) {
        return Ok(FilePreview::Unsupported {
            reason: "Binary file — no text preview available.".to_string(),
        });
    }

    Ok(FilePreview::Text {
        content: String::from_utf8_lossy(sample).to_string(),
        truncated,
    })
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
fn get_home_directory() -> Result<String, String> {
    dirs::home_dir()
        .ok_or_else(|| "Unable to determine home directory".to_string())
        .map(|path| path.display().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    struct TempDirGuard {
        path: PathBuf,
    }

    impl TempDirGuard {
        fn new(prefix: &str) -> Self {
            let mut path = std::env::temp_dir();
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
    fn resolve_unique_target_path_returns_original_when_available() {
        let temp = TempDirGuard::new("resolve-target-original");
        let source_dir = temp.path().join("src");
        let target_dir = temp.path().join("dst");
        fs::create_dir_all(&source_dir).expect("failed to create source dir");
        fs::create_dir_all(&target_dir).expect("failed to create target dir");

        let source = source_dir.join("report.txt");
        fs::write(&source, "source").expect("failed to create source file");

        let target =
            resolve_unique_target_path(&target_dir, &source).expect("resolution failed");
        assert_eq!(target.file_name().and_then(|v| v.to_str()), Some("report.txt"));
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
        });

        assert!(response.success, "copy should succeed: {:?}", response.error);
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
        });

        assert!(response.success, "cut should succeed: {:?}", response.error);
        let target_path = response
            .target_path
            .expect("cut response should include target path");
        assert!(target_path.ends_with("notes (1).txt"));
        assert!(!source_file.exists(), "source should be moved away after cut");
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

        assert!(response.success, "rename should succeed: {:?}", response.error);
        assert!(!source.exists(), "old path should no longer exist");
        assert!(temp.path().join("new.txt").exists(), "new path should exist");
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
        assert!(source.exists(), "source must not be modified after failed rename");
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

        assert!(response.success, "delete should succeed: {:?}", response.error);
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

        assert!(response.success, "delete dir should succeed: {:?}", response.error);
        assert!(!dir.exists(), "directory should no longer exist after delete");
    }

    // UT-RUST-013
    #[test]
    fn execute_new_file_creates_empty_file() {
        let temp = TempDirGuard::new("execute-new-file");

        let response = execute_file_operation_impl(FileOperationRequest::NewFile {
            directory: temp.path().display().to_string(),
            name: "created.txt".to_string(),
        });

        assert!(response.success, "newFile should succeed: {:?}", response.error);
        let target = temp.path().join("created.txt");
        assert!(target.exists(), "file should exist after newFile");
        assert_eq!(fs::metadata(&target).unwrap().len(), 0, "new file should be empty");
    }

    // UT-RUST-014
    #[test]
    fn execute_new_folder_creates_directory() {
        let temp = TempDirGuard::new("execute-new-folder");

        let response = execute_file_operation_impl(FileOperationRequest::NewFolder {
            directory: temp.path().display().to_string(),
            name: "newdir".to_string(),
        });

        assert!(response.success, "newFolder should succeed: {:?}", response.error);
        let target = temp.path().join("newdir");
        assert!(target.exists() && target.is_dir(), "directory should exist after newFolder");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            read_dir_tree,
            list_directory,
            get_home_directory,
            execute_file_operation,
            read_file_preview
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
