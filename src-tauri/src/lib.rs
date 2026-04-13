use serde::Serialize;
use std::{fs, path::PathBuf};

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

#[tauri::command]
fn read_dir_tree(root_path: Option<String>, max_depth: Option<u8>) -> Result<DirTreeNode, String> {
    let depth = max_depth.unwrap_or(4);
    let root = if let Some(path) = root_path {
        PathBuf::from(path)
    } else {
        std::env::current_dir().map_err(|e| format!("Failed to resolve current directory: {e}"))?
    };

    build_tree(&root, depth)
}

#[tauri::command]
fn list_directory(path: String) -> Result<DirectoryListing, String> {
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

#[tauri::command]
fn get_home_directory() -> Result<String, String> {
    dirs::home_dir()
        .ok_or_else(|| "Unable to determine home directory".to_string())
        .map(|path| path.display().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            read_dir_tree,
            list_directory,
            get_home_directory
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
