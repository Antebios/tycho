use base64::Engine;
use regex::{escape, Regex, RegexBuilder};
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

struct SearchAccumulator {
    name_matches: Vec<SearchNameMatch>,
    content_matches: Vec<SearchContentMatch>,
    visited: usize,
    max_results: usize,
    truncated: bool,
}

impl SearchAccumulator {
    fn total(&self) -> usize {
        self.name_matches.len() + self.content_matches.len()
    }

    fn is_full(&self) -> bool {
        self.total() >= self.max_results
    }
}

/// Scans a single file's lines for regex matches, appending up to
/// `SEARCH_MAX_MATCHES_PER_FILE` content matches. Skips files that are too
/// large or that look binary (reusing the same heuristic as file preview).
fn search_file_contents(path: &Path, regex: &Regex, acc: &mut SearchAccumulator) {
    let metadata = match fs::metadata(path) {
        Ok(m) => m,
        Err(_) => return,
    };
    if metadata.len() > SEARCH_CONTENT_MAX_BYTES {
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
        if matches_in_file >= SEARCH_MAX_MATCHES_PER_FILE || acc.is_full() {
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
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry in entries.filter_map(|e| e.ok()) {
        if acc.is_full() || acc.visited >= SEARCH_MAX_VISITED_ENTRIES {
            acc.truncated = true;
            return;
        }
        acc.visited += 1;

        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let is_dir = entry.file_type().map(|t| t.is_dir()).unwrap_or(false);

        // Name-mode matches always need metadata for the size/modified
        // display fields; other modes only pay for the extra stat() when a
        // metadata filter actually requires it.
        let metadata = if filters.has_metadata_constraints() || mode == SearchMode::Name {
            entry.metadata().ok()
        } else {
            None
        };

        let qualifies = filters.matches_entry_type(is_dir)
            && (!filters.has_metadata_constraints()
                || metadata
                    .as_ref()
                    .map(|m| filters.matches_metadata(m, is_dir))
                    .unwrap_or(false));

        if qualifies {
            match mode {
                SearchMode::Name => {
                    if name_regex.map(|re| re.is_match(&name)).unwrap_or(false) {
                        acc.name_matches.push(SearchNameMatch {
                            name: name.clone(),
                            path: path.display().to_string(),
                            is_directory: is_dir,
                            size: metadata.as_ref().map(|m| m.len()).unwrap_or(0),
                            modified: metadata
                                .as_ref()
                                .and_then(|m| file_time_secs(m.modified()))
                                .unwrap_or(0),
                        });
                    }
                }
                SearchMode::Content => {
                    if !is_dir && !acc.is_full() {
                        if let Some(re) = content_regex {
                            search_file_contents(&path, re, acc);
                        }
                    }
                }
                SearchMode::Combined => {
                    // Filename narrows candidates first; only files that
                    // pass it get their content searched.
                    if !is_dir && !acc.is_full() {
                        let name_ok =
                            name_regex.map(|re| re.is_match(&name)).unwrap_or(true);
                        if name_ok {
                            if let Some(re) = content_regex {
                                search_file_contents(&path, re, acc);
                            }
                        }
                    }
                }
            }
        }

        if is_dir && recurse && !acc.is_full() {
            search_directory(&path, mode, name_regex, content_regex, recurse, filters, acc);
        }
    }
}

fn search_workspace_impl(request: SearchRequest) -> Result<SearchResponse, String> {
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
async fn search_workspace(request: SearchRequest) -> Result<SearchResponse, String> {
    tauri::async_runtime::spawn_blocking(move || search_workspace_impl(request))
        .await
        .map_err(|e| format!("Search task failed: {e}"))?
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

        let response = search_workspace_impl(search_request(
            temp.path(),
            "alpha",
            SearchMode::Name,
            true,
        ))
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
        assert!(response.name_matches.is_empty(), "case-sensitive search should not match");

        let request = search_request(temp.path(), "alpha", SearchMode::Name, false);
        let response = search_workspace_impl(request).expect("search should succeed");
        assert_eq!(response.name_matches.len(), 1, "case-insensitive search should match");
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

        let response = search_workspace_impl(search_request(
            temp.path(),
            "",
            SearchMode::Name,
            false,
        ))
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

        let names: Vec<_> = response.name_matches.iter().map(|m| m.name.as_str()).collect();
        assert!(names.contains(&"folder"), "directories should pass size filters unaffected");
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
        let file = fs::File::open(&old_path).expect("failed to open old file");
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
        let created = match metadata.created().ok().and_then(|t| {
            t.duration_since(UNIX_EPOCH).ok()
        }) {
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
            read_file_preview,
            search_workspace
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
