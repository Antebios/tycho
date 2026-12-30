//! Compare Folders and Compare Files for the Pane Action Bar (Alpha UX R22).
//!
//! Folders are compared one level deep by name, type, size, and modified
//! time, optionally confirming equal-size files by streaming their bytes.
//! Comparisons are bounded, cancellable, and read-only.

use crate::process_execution::{canonical_directory, canonical_existing_path, local_absolute};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, HashMap},
    fs::{self, File},
    io::Read,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};

/// Entries read from each side before the result is marked truncated.
pub const MAX_COMPARED_ENTRIES: usize = 50_000;
const CHUNK_BYTES: usize = 64 * 1024;
/// FAT and exFAT store modified times in two-second steps.
const MODIFIED_TOLERANCE_SECS: u64 = 2;

#[derive(Clone, Default)]
pub struct FolderCompareState {
    cancellations: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareDirectoriesRequest {
    comparison_id: String,
    left_path: String,
    right_path: String,
    /// Also compare the bytes of equal-size files instead of their dates.
    #[serde(default)]
    content: bool,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum EntryComparison {
    Identical,
    Different,
    LeftOnly,
    RightOnly,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum NewerSide {
    Left,
    Right,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ComparedEntry {
    pub name: String,
    pub status: EntryComparison,
    pub is_directory: bool,
    /// For different files, the side with the later modified time.
    pub newer: Option<NewerSide>,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryComparison {
    pub left_path: String,
    pub right_path: String,
    pub entries: Vec<ComparedEntry>,
    pub truncated: bool,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FileDifference {
    Size,
    Content,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileComparison {
    pub identical: bool,
    pub difference: Option<FileDifference>,
}

struct Listed {
    name: String,
    is_directory: bool,
    size: u64,
    modified: Option<u64>,
    path: PathBuf,
}

#[tauri::command]
pub async fn compare_directories(
    state: tauri::State<'_, FolderCompareState>,
    request: CompareDirectoriesRequest,
) -> Result<DirectoryComparison, String> {
    validate_comparison_id(&request.comparison_id)?;
    let left = canonical_directory(Path::new(&request.left_path))?;
    let right = canonical_directory(Path::new(&request.right_path))?;
    let cancellation = Arc::new(AtomicBool::new(false));
    {
        let mut cancellations = state
            .cancellations
            .lock()
            .map_err(|_| "Folder comparison state is unavailable.".to_string())?;
        if cancellations
            .insert(request.comparison_id.clone(), cancellation.clone())
            .is_some()
        {
            return Err("The comparison ID is already active.".to_string());
        }
    }
    let content = request.content;
    let worker_cancellation = cancellation.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        compare_directories_blocking(&left, &right, content, &worker_cancellation)
    })
    .await
    .map_err(|_| "The folder comparison stopped unexpectedly.".to_string());
    if let Ok(mut cancellations) = state.cancellations.lock() {
        cancellations.remove(&request.comparison_id);
    }
    result?
}

#[tauri::command]
pub fn cancel_directory_comparison(
    state: tauri::State<'_, FolderCompareState>,
    comparison_id: String,
) -> Result<bool, String> {
    validate_comparison_id(&comparison_id)?;
    let cancellations = state
        .cancellations
        .lock()
        .map_err(|_| "Folder comparison state is unavailable.".to_string())?;
    let Some(cancellation) = cancellations.get(&comparison_id) else {
        return Ok(false);
    };
    cancellation.store(true, Ordering::Release);
    Ok(true)
}

#[tauri::command]
pub async fn compare_files(left_path: String, right_path: String) -> Result<FileComparison, String> {
    let left = canonical_file(&left_path)?;
    let right = canonical_file(&right_path)?;
    tauri::async_runtime::spawn_blocking(move || compare_files_blocking(&left, &right))
        .await
        .map_err(|_| "The file comparison stopped unexpectedly.".to_string())?
}

pub fn compare_directories_blocking(
    left: &Path,
    right: &Path,
    content: bool,
    cancellation: &AtomicBool,
) -> Result<DirectoryComparison, String> {
    let (left_entries, left_truncated) = list(left)?;
    let (right_entries, right_truncated) = list(right)?;
    let mut right_by_key: HashMap<String, Listed> = right_entries
        .into_iter()
        .map(|entry| (name_key(&entry.name), entry))
        .collect();

    let mut compared = BTreeMap::new();
    for left_entry in left_entries {
        if cancellation.load(Ordering::Acquire) {
            return Err("The comparison was cancelled.".to_string());
        }
        let key = name_key(&left_entry.name);
        let entry = match right_by_key.remove(&key) {
            None => ComparedEntry {
                name: left_entry.name,
                status: EntryComparison::LeftOnly,
                is_directory: left_entry.is_directory,
                newer: None,
            },
            Some(right_entry) => compare_pair(&left_entry, &right_entry, content, cancellation)?,
        };
        compared.insert(key, entry);
    }
    for (key, right_entry) in right_by_key {
        compared.insert(
            key,
            ComparedEntry {
                name: right_entry.name,
                status: EntryComparison::RightOnly,
                is_directory: right_entry.is_directory,
                newer: None,
            },
        );
    }
    Ok(DirectoryComparison {
        left_path: left.to_string_lossy().into_owned(),
        right_path: right.to_string_lossy().into_owned(),
        entries: compared.into_values().collect(),
        truncated: left_truncated || right_truncated,
    })
}

fn compare_pair(
    left: &Listed,
    right: &Listed,
    content: bool,
    cancellation: &AtomicBool,
) -> Result<ComparedEntry, String> {
    let newer = match (left.modified, right.modified) {
        (Some(l), Some(r)) if l > r + MODIFIED_TOLERANCE_SECS => Some(NewerSide::Left),
        (Some(l), Some(r)) if r > l + MODIFIED_TOLERANCE_SECS => Some(NewerSide::Right),
        _ => None,
    };
    let status = if left.is_directory != right.is_directory {
        EntryComparison::Different
    } else if left.is_directory {
        // One level in v1: a folder on both sides counts as matching.
        EntryComparison::Identical
    } else if left.size != right.size {
        EntryComparison::Different
    } else if content {
        match same_content(&left.path, &right.path, cancellation)? {
            Some(true) => EntryComparison::Identical,
            Some(false) => EntryComparison::Different,
            None => return Err("The comparison was cancelled.".to_string()),
        }
    } else if newer.is_some() {
        EntryComparison::Different
    } else {
        EntryComparison::Identical
    };
    Ok(ComparedEntry {
        name: left.name.clone(),
        status,
        is_directory: left.is_directory && right.is_directory,
        newer: if status == EntryComparison::Different { newer } else { None },
    })
}

pub fn compare_files_blocking(left: &Path, right: &Path) -> Result<FileComparison, String> {
    let left_size = fs::metadata(left).map_err(|_| "A compared file is unavailable.".to_string())?;
    let right_size = fs::metadata(right).map_err(|_| "A compared file is unavailable.".to_string())?;
    if left_size.len() != right_size.len() {
        return Ok(FileComparison {
            identical: false,
            difference: Some(FileDifference::Size),
        });
    }
    let identical = same_content(left, right, &AtomicBool::new(false))?.unwrap_or(false);
    Ok(FileComparison {
        identical,
        difference: (!identical).then_some(FileDifference::Content),
    })
}

/// Streams both files; `None` means the comparison was cancelled.
fn same_content(left: &Path, right: &Path, cancellation: &AtomicBool) -> Result<Option<bool>, String> {
    let open = |path: &Path| File::open(path).map_err(|_| "A compared file could not be read.".to_string());
    let mut left_file = open(left)?;
    let mut right_file = open(right)?;
    let mut left_buffer = vec![0u8; CHUNK_BYTES];
    let mut right_buffer = vec![0u8; CHUNK_BYTES];
    loop {
        if cancellation.load(Ordering::Acquire) {
            return Ok(None);
        }
        let left_read = read_full(&mut left_file, &mut left_buffer)?;
        let right_read = read_full(&mut right_file, &mut right_buffer)?;
        if left_read != right_read || left_buffer[..left_read] != right_buffer[..right_read] {
            return Ok(Some(false));
        }
        if left_read == 0 {
            return Ok(Some(true));
        }
    }
}

fn read_full(file: &mut File, buffer: &mut [u8]) -> Result<usize, String> {
    let mut filled = 0;
    while filled < buffer.len() {
        match file.read(&mut buffer[filled..]) {
            Ok(0) => break,
            Ok(read) => filled += read,
            Err(error) if error.kind() == std::io::ErrorKind::Interrupted => {}
            Err(_) => return Err("A compared file could not be read.".to_string()),
        }
    }
    Ok(filled)
}

fn list(directory: &Path) -> Result<(Vec<Listed>, bool), String> {
    let reader = fs::read_dir(directory).map_err(|_| "A compared folder could not be read.".to_string())?;
    let mut entries = Vec::new();
    for entry in reader {
        if entries.len() >= MAX_COMPARED_ENTRIES {
            return Ok((entries, true));
        }
        let Ok(entry) = entry else { continue };
        let Ok(metadata) = entry.metadata() else { continue };
        entries.push(Listed {
            name: entry.file_name().to_string_lossy().into_owned(),
            is_directory: metadata.is_dir(),
            size: metadata.len(),
            modified: metadata
                .modified()
                .ok()
                .and_then(|time: SystemTime| time.duration_since(UNIX_EPOCH).ok())
                .map(|duration| duration.as_secs()),
            path: entry.path(),
        });
    }
    Ok((entries, false))
}

/// Names match case-insensitively where the platform's file systems do.
fn name_key(name: &str) -> String {
    if cfg!(any(windows, target_os = "macos")) {
        name.to_lowercase()
    } else {
        name.to_string()
    }
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Counterpart {
    Match { path: String },
    Missing,
    Ambiguous,
}

fn counterpart(source: &str, directory: &str) -> Result<Counterpart, String> {
    for path in [Path::new(source), Path::new(directory)] {
        if !local_absolute(path) || path.components().any(|part| part == std::path::Component::ParentDir) {
            return Err("Choose a local file and folder.".into());
        }
    }
    let name = Path::new(source).file_name().and_then(|s| s.to_str())
        .ok_or("The selected file has no name.")?;
    let root = canonical_directory(Path::new(directory))?;
    if !local_absolute(&root) || !local_absolute(&canonical_file(source)?) {
        return Err("Choose a local file and folder.".into());
    }
    let unavailable = "The opposite folder could not be read.";
    let entries = fs::read_dir(&root).map_err(|_| unavailable)?;
    let key = name_key(name);
    let mut result = Counterpart::Missing;
    for (index, entry) in entries.enumerate() {
        if index >= MAX_COMPARED_ENTRIES {
            return Err("Too many items to identify a unique match. Choose the other file.".into());
        }
        let entry = entry.map_err(|_| unavailable)?;
        let filename = entry.file_name();
        let Some(candidate) = filename.to_str() else { continue };
        if name_key(candidate) != key {
            continue;
        }
        let path = entry.path();
        if !fs::metadata(&path).map_err(|_| unavailable)?.is_file() {
            continue;
        }
        if result != Counterpart::Missing {
            return Ok(Counterpart::Ambiguous);
        }
        if !local_absolute(&canonical_existing_path(&path)?) {
            return Err("The matching file is not local.".into());
        }
        result = Counterpart::Match {
            path: path.into_os_string().into_string().map_err(|_| unavailable)?,
        };
    }
    Ok(result)
}

#[tauri::command]
pub async fn prepare_comparison_folders(left_path: String, right_path: String) -> Result<[String; 2], String> {
    tauri::async_runtime::spawn_blocking(move || {
        let prepare = |input: &str| -> Result<String, String> {
            let path = Path::new(input);
            if !local_absolute(path) || path.components().any(|part| part == std::path::Component::ParentDir) {
                return Err("Choose two local folders.".into());
            }
            let folder = canonical_directory(path)?;
            if !local_absolute(&folder) {
                return Err("Choose two local folders.".into());
            }
            fs::read_dir(&folder).map_err(|_| "A comparison folder cannot be read.")?;
            folder.into_os_string().into_string().map_err(|_| "Unsupported folder name.".into())
        };
        Ok([prepare(&left_path)?, prepare(&right_path)?])
    })
    .await
    .map_err(|_| "Folder validation stopped unexpectedly.".to_string())?
}

#[tauri::command]
pub async fn find_comparison_counterpart(source: String, directory: String) -> Result<Counterpart, String> {
    tauri::async_runtime::spawn_blocking(move || counterpart(&source, &directory))
        .await
        .map_err(|_| "The file lookup stopped unexpectedly.".to_string())?
}

pub(crate) fn canonical_file(path: &str) -> Result<PathBuf, String> {
    let canonical = canonical_existing_path(Path::new(path))?;
    if !canonical.is_file() {
        return Err("Compare Files needs a file in each pane.".to_string());
    }
    Ok(canonical)
}

pub(crate) fn validate_comparison_id(value: &str) -> Result<(), String> {
    if value.is_empty()
        || value.len() > 128
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'))
    {
        Err("The comparison ID is invalid.".to_string())
    } else {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    fn temp_root(name: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!("tycho-compare-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(root.join("left")).unwrap();
        fs::create_dir_all(root.join("right")).unwrap();
        root
    }

    fn write(path: PathBuf, bytes: &[u8]) -> PathBuf {
        fs::write(&path, bytes).unwrap();
        path
    }

    fn age(path: &Path, seconds: u64) {
        let time = SystemTime::now() - Duration::from_secs(seconds);
        File::options().write(true).open(path).unwrap().set_modified(time).unwrap();
    }

    fn status_of(comparison: &DirectoryComparison, name: &str) -> (EntryComparison, Option<NewerSide>) {
        let entry = comparison.entries.iter().find(|entry| entry.name == name).unwrap();
        (entry.status, entry.newer)
    }

    #[test]
    fn matches_only_regular_files_directly_in_the_opposite_folder() {
        let root = temp_root("counterpart");
        let source = write(root.join("left/example.txt"), b"first");
        let right = root.join("right");
        let lookup = || counterpart(source.to_str().unwrap(), right.to_str().unwrap()).unwrap();
        fs::create_dir(right.join("example.txt")).unwrap();
        write(right.join("example.txt/example.txt"), b"nested");
        assert_eq!(lookup(), Counterpart::Missing);
        fs::rename(right.join("example.txt"), right.join("nested")).unwrap();
        let target = write(right.join("example.txt"), b"second");
        assert_eq!(lookup(), Counterpart::Match {
            path: canonical_existing_path(&target).unwrap().to_str().unwrap().into(),
        });
        assert!(counterpart("example.txt", right.to_str().unwrap()).is_err());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn classifies_one_level_by_name_type_size_and_date() {
        let root = temp_root("dates");
        let (left, right) = (root.join("left"), root.join("right"));
        write(left.join("same.txt"), b"same");
        write(right.join("same.txt"), b"same");
        write(left.join("size.txt"), b"short");
        write(right.join("size.txt"), b"longer text");
        write(left.join("date.txt"), b"date");
        age(&write(right.join("date.txt"), b"date"), 3600);
        write(left.join("left-only.txt"), b"l");
        write(right.join("right-only.txt"), b"r");
        fs::create_dir(left.join("folder")).unwrap();
        fs::create_dir(right.join("folder")).unwrap();
        fs::create_dir(left.join("kind")).unwrap();
        write(right.join("kind"), b"file");

        let comparison = compare_directories_blocking(&left, &right, false, &AtomicBool::new(false)).unwrap();
        assert_eq!(status_of(&comparison, "same.txt"), (EntryComparison::Identical, None));
        assert_eq!(status_of(&comparison, "size.txt").0, EntryComparison::Different);
        assert_eq!(
            status_of(&comparison, "date.txt"),
            (EntryComparison::Different, Some(NewerSide::Left))
        );
        assert_eq!(status_of(&comparison, "left-only.txt").0, EntryComparison::LeftOnly);
        assert_eq!(status_of(&comparison, "right-only.txt").0, EntryComparison::RightOnly);
        assert_eq!(status_of(&comparison, "folder").0, EntryComparison::Identical);
        assert_eq!(status_of(&comparison, "kind").0, EntryComparison::Different);
        assert!(!comparison.truncated);
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn content_mode_ignores_dates_and_compares_bytes() {
        let root = temp_root("content");
        let (left, right) = (root.join("left"), root.join("right"));
        write(left.join("copy.bin"), b"identical bytes");
        age(&write(right.join("copy.bin"), b"identical bytes"), 3600);
        write(left.join("edit.bin"), b"abcdef");
        write(right.join("edit.bin"), b"abcxef");

        let comparison = compare_directories_blocking(&left, &right, true, &AtomicBool::new(false)).unwrap();
        assert_eq!(status_of(&comparison, "copy.bin").0, EntryComparison::Identical);
        assert_eq!(status_of(&comparison, "edit.bin").0, EntryComparison::Different);
        assert!(compare_directories_blocking(&left, &right, true, &AtomicBool::new(true)).is_err());
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn compares_two_files_by_size_then_content() {
        let root = temp_root("files");
        let a = write(root.join("left").join("a.txt"), b"hello");
        let b = write(root.join("right").join("b.txt"), b"hello");
        let c = write(root.join("right").join("c.txt"), b"hullo");
        let d = write(root.join("right").join("d.txt"), b"hello!");
        assert_eq!(compare_files_blocking(&a, &b).unwrap(), FileComparison { identical: true, difference: None });
        assert_eq!(compare_files_blocking(&a, &c).unwrap().difference, Some(FileDifference::Content));
        assert_eq!(compare_files_blocking(&a, &d).unwrap().difference, Some(FileDifference::Size));
        fs::remove_dir_all(&root).unwrap();
    }
}
