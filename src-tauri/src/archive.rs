use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::{Read, Write},
    path::{Component, Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, Mutex, OnceLock,
    },
    time::{SystemTime, UNIX_EPOCH},
};
use zip::write::SimpleFileOptions;

const MAX_ENTRIES: usize = 10_000;
const MAX_ENTRY_BYTES: u64 = 512 * 1024 * 1024;
const MAX_TOTAL_BYTES: u64 = 2 * 1024 * 1024 * 1024;
const MAX_COMPRESSION_RATIO: u64 = 200;
const RATIO_CHECK_MIN_COMPRESSED: u64 = 512;
const COPY_BUFFER_BYTES: usize = 64 * 1024;
const PROGRESS_INTERVAL_BYTES: u64 = 1024 * 1024;
const CANCELLED_ERROR: &str = "Archive operation cancelled.";

#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ArchiveOperationRequest {
    ExtractHere {
        archive_path: String,
        conflict_policy: ArchiveConflictPolicy,
    },
    ExtractToFolder {
        archive_path: String,
    },
    ExtractToDirectory {
        archive_path: String,
        destination_directory: String,
        conflict_policy: ArchiveConflictPolicy,
    },
    CompressToZip {
        source_paths: Vec<String>,
        destination_directory: String,
    },
}

#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ArchiveConflictPolicy {
    KeepBoth,
    Replace,
    Skip,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveConflictInspection {
    pub conflict_names: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveOperationResponse {
    pub operation: String,
    pub target_path: String,
    pub entry_count: usize,
    pub cancelled: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveOperationProgress {
    pub request_id: String,
    pub operation: String,
    pub completed_entries: usize,
    pub total_entries: Option<usize>,
    pub processed_bytes: u64,
}

fn cancellation_registry() -> &'static Mutex<HashMap<String, Arc<AtomicBool>>> {
    static REGISTRY: OnceLock<Mutex<HashMap<String, Arc<AtomicBool>>>> = OnceLock::new();
    REGISTRY.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn cancel(request_id: &str) -> Result<(), String> {
    if let Some(flag) = cancellation_registry()
        .lock()
        .map_err(|error| format!("Archive cancellation registry poisoned: {error}"))?
        .get(request_id)
    {
        flag.store(true, Ordering::Relaxed);
    }
    Ok(())
}

pub fn inspect_conflicts(
    archive_path: &str,
    destination_directory: Option<&str>,
) -> Result<ArchiveConflictInspection, String> {
    let archive_path = canonical_file(archive_path)?;
    let destination = match destination_directory {
        Some(path) => canonical_directory(path)?,
        None => archive_path
            .parent()
            .ok_or_else(|| "Archive has no parent directory".to_string())?
            .to_path_buf(),
    };
    let file = fs::File::open(&archive_path).map_err(|error| {
        format!(
            "Could not open archive '{}': {error}",
            archive_path.display()
        )
    })?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|error| format!("Not a valid ZIP archive: {error}"))?;
    if archive.len() > MAX_ENTRIES {
        return Err(format!(
            "Archive declares too many entries ({}).",
            archive.len()
        ));
    }

    let mut root_names = HashSet::new();
    for index in 0..archive.len() {
        let entry = archive
            .by_index(index)
            .map_err(|error| format!("Could not read archive entry {index}: {error}"))?;
        if is_symlink(entry.unix_mode()) {
            return Err("Archive contains a symlink entry.".to_string());
        }
        let relative = archive_relative_path(entry.name())?;
        if let Some(root_name) = relative.components().next() {
            root_names.insert(root_name.as_os_str().to_os_string());
        }
    }

    let mut conflict_names = root_names
        .into_iter()
        .filter(|name| destination.join(name).exists())
        .map(|name| name.to_string_lossy().into_owned())
        .collect::<Vec<_>>();
    conflict_names.sort_by_key(|name| name.to_lowercase());
    Ok(ArchiveConflictInspection { conflict_names })
}

struct ArchiveControl<'a> {
    request_id: &'a str,
    operation: &'a str,
    cancelled: &'a AtomicBool,
    report: &'a mut dyn FnMut(ArchiveOperationProgress),
    completed_entries: usize,
    processed_bytes: u64,
    last_reported_bytes: u64,
}

impl ArchiveControl<'_> {
    fn check_cancelled(&self) -> Result<(), String> {
        if self.cancelled.load(Ordering::Relaxed) {
            Err(CANCELLED_ERROR.to_string())
        } else {
            Ok(())
        }
    }

    fn emit(&mut self, total_entries: Option<usize>, force: bool) {
        if force
            || self
                .processed_bytes
                .saturating_sub(self.last_reported_bytes)
                >= PROGRESS_INTERVAL_BYTES
        {
            (self.report)(ArchiveOperationProgress {
                request_id: self.request_id.to_string(),
                operation: self.operation.to_string(),
                completed_entries: self.completed_entries,
                total_entries,
                processed_bytes: self.processed_bytes,
            });
            self.last_reported_bytes = self.processed_bytes;
        }
    }
}

pub fn execute(
    operation: ArchiveOperationRequest,
    request_id: String,
    mut report: impl FnMut(ArchiveOperationProgress),
) -> Result<ArchiveOperationResponse, String> {
    let operation_name = match &operation {
        ArchiveOperationRequest::ExtractHere { .. } => "extractHere",
        ArchiveOperationRequest::ExtractToFolder { .. } => "extractToFolder",
        ArchiveOperationRequest::ExtractToDirectory { .. } => "extractToDirectory",
        ArchiveOperationRequest::CompressToZip { .. } => "compressToZip",
    };
    let flag = Arc::new(AtomicBool::new(false));
    {
        let mut registry = cancellation_registry()
            .lock()
            .map_err(|error| format!("Archive cancellation registry poisoned: {error}"))?;
        if registry.contains_key(&request_id) {
            return Err("Archive request ID is already active.".to_string());
        }
        registry.insert(request_id.clone(), flag.clone());
    }
    let mut control = ArchiveControl {
        request_id: &request_id,
        operation: operation_name,
        cancelled: &flag,
        report: &mut report,
        completed_entries: 0,
        processed_bytes: 0,
        last_reported_bytes: 0,
    };
    control.emit(None, true);
    let result = match operation {
        ArchiveOperationRequest::ExtractHere {
            archive_path,
            conflict_policy,
        } => extract(&archive_path, false, None, conflict_policy, &mut control),
        ArchiveOperationRequest::ExtractToFolder { archive_path } => extract(
            &archive_path,
            true,
            None,
            ArchiveConflictPolicy::KeepBoth,
            &mut control,
        ),
        ArchiveOperationRequest::ExtractToDirectory {
            archive_path,
            destination_directory,
            conflict_policy,
        } => extract(
            &archive_path,
            false,
            Some(&destination_directory),
            conflict_policy,
            &mut control,
        ),
        ArchiveOperationRequest::CompressToZip {
            source_paths,
            destination_directory,
        } => compress(&source_paths, &destination_directory, &mut control),
    };
    cancellation_registry()
        .lock()
        .map_err(|error| format!("Archive cancellation registry poisoned: {error}"))?
        .remove(&request_id);
    if matches!(&result, Err(error) if error == CANCELLED_ERROR) {
        return Ok(ArchiveOperationResponse {
            operation: operation_name.to_string(),
            target_path: String::new(),
            entry_count: control.completed_entries,
            cancelled: true,
        });
    }
    result
}

fn canonical_file(path: &str) -> Result<PathBuf, String> {
    let path = Path::new(path)
        .canonicalize()
        .map_err(|error| format!("Cannot access archive '{path}': {error}"))?;
    if !path.is_file() {
        return Err(format!("Archive is not a regular file: {}", path.display()));
    }
    Ok(path)
}

fn canonical_directory(path: &str) -> Result<PathBuf, String> {
    let path = Path::new(path)
        .canonicalize()
        .map_err(|error| format!("Cannot access destination '{path}': {error}"))?;
    if !path.is_dir() {
        return Err(format!(
            "Destination is not a directory: {}",
            path.display()
        ));
    }
    Ok(path)
}

fn archive_relative_path(name: &str) -> Result<PathBuf, String> {
    let path = Path::new(name);
    let mut result = PathBuf::new();
    for component in path.components() {
        match component {
            Component::Normal(part) => result.push(part),
            Component::ParentDir
            | Component::RootDir
            | Component::Prefix(_)
            | Component::CurDir => {
                return Err(format!("Archive entry has an unsafe path: {name}"));
            }
        }
    }
    if result.as_os_str().is_empty() {
        return Err("Archive entry has an empty path".to_string());
    }
    Ok(result)
}

fn is_symlink(mode: Option<u32>) -> bool {
    const S_IFMT: u32 = 0o170000;
    const S_IFLNK: u32 = 0o120000;
    mode.is_some_and(|value| value & S_IFMT == S_IFLNK)
}

fn unique_path(parent: &Path, base: &str, extension: &str) -> PathBuf {
    let mut candidate = parent.join(format!("{base}{extension}"));
    let mut suffix = 1;
    while candidate.exists() {
        candidate = parent.join(format!("{base} ({suffix}){extension}"));
        suffix += 1;
    }
    candidate
}

fn unique_sibling_path(path: &Path, is_directory: bool) -> PathBuf {
    let parent = path.parent().unwrap_or_else(|| Path::new(""));
    let name = path
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("Extracted item");
    if is_directory {
        return unique_path(parent, name, "");
    }
    let stem = path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or(name);
    let extension = path
        .extension()
        .and_then(|value| value.to_str())
        .map(|value| format!(".{value}"))
        .unwrap_or_default();
    unique_path(parent, stem, &extension)
}

fn remove_existing(path: &Path) -> Result<(), String> {
    if path.is_dir() {
        fs::remove_dir_all(path)
    } else {
        fs::remove_file(path)
    }
    .map_err(|error| format!("Could not replace '{}': {error}", path.display()))
}

fn merge_replace(source: &Path, target: &Path) -> Result<(), String> {
    if source.is_dir() && target.is_dir() {
        for entry in fs::read_dir(source)
            .map_err(|error| format!("Could not read '{}': {error}", source.display()))?
        {
            let entry = entry.map_err(|error| format!("Could not read staged item: {error}"))?;
            merge_replace(&entry.path(), &target.join(entry.file_name()))?;
        }
        fs::remove_dir(source)
            .map_err(|error| format!("Could not finalize '{}': {error}", source.display()))?;
        return Ok(());
    }
    if target.exists() {
        remove_existing(target)?;
    }
    fs::rename(source, target).map_err(|error| format!("Could not finalize extraction: {error}"))
}

fn staging_directory(parent: &Path) -> Result<PathBuf, String> {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| format!("Could not create extraction staging directory: {error}"))?
        .as_nanos();
    let number = COUNTER.fetch_add(1, Ordering::Relaxed);
    let path = parent.join(format!(".tycho-extract-{nanos}-{number}"));
    fs::create_dir(&path)
        .map_err(|error| format!("Could not create extraction staging directory: {error}"))?;
    Ok(path)
}

fn copy_with_control(
    input: &mut dyn Read,
    output: &mut dyn Write,
    control: &mut ArchiveControl<'_>,
    total_entries: Option<usize>,
    max_bytes: u64,
) -> Result<u64, String> {
    let mut buffer = [0u8; COPY_BUFFER_BYTES];
    let mut copied = 0u64;
    loop {
        control.check_cancelled()?;
        let read = input
            .read(&mut buffer)
            .map_err(|error| format!("Could not read archive data: {error}"))?;
        if read == 0 {
            break;
        }
        copied = copied.saturating_add(read as u64);
        if copied > max_bytes {
            return Err("Archive entry exceeded its size limit.".to_string());
        }
        output
            .write_all(&buffer[..read])
            .map_err(|error| format!("Could not write archive data: {error}"))?;
        control.processed_bytes = control.processed_bytes.saturating_add(read as u64);
        control.emit(total_entries, false);
    }
    Ok(copied)
}

fn extract(
    archive_path: &str,
    into_folder: bool,
    destination_override: Option<&str>,
    conflict_policy: ArchiveConflictPolicy,
    control: &mut ArchiveControl<'_>,
) -> Result<ArchiveOperationResponse, String> {
    control.check_cancelled()?;
    let archive_path = canonical_file(archive_path)?;
    let destination = match destination_override {
        Some(path) => canonical_directory(path)?,
        None => archive_path
            .parent()
            .ok_or_else(|| "Archive has no parent directory".to_string())?
            .to_path_buf(),
    };
    let file = fs::File::open(&archive_path).map_err(|error| {
        format!(
            "Could not open archive '{}': {error}",
            archive_path.display()
        )
    })?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|error| format!("Not a valid ZIP archive: {error}"))?;
    let archive_entry_count = archive.len();
    if archive_entry_count > MAX_ENTRIES {
        return Err(format!(
            "Archive declares too many entries ({archive_entry_count})."
        ));
    }

    let folder_target = if into_folder {
        let name = archive_path
            .file_stem()
            .and_then(|name| name.to_str())
            .filter(|name| !name.is_empty())
            .unwrap_or("Extracted files");
        Some(unique_path(&destination, name, ""))
    } else {
        None
    };
    let staging = staging_directory(&destination)?;
    if folder_target.is_some() {
        fs::create_dir(staging.join("contents"))
            .map_err(|error| format!("Could not prepare extraction destination: {error}"))?;
    }
    let result = (|| {
        let mut total_bytes = 0u64;
        let mut targets = HashSet::new();
        let mut written = 0usize;

        for index in 0..archive.len() {
            control.check_cancelled()?;
            let mut entry = archive
                .by_index(index)
                .map_err(|error| format!("Could not read archive entry {index}: {error}"))?;
            if is_symlink(entry.unix_mode()) {
                return Err("Archive contains a symlink entry.".to_string());
            }
            let relative = archive_relative_path(entry.name())?;
            let declared = entry.size();
            if declared > MAX_ENTRY_BYTES {
                return Err(format!(
                    "Archive entry '{}' is too large.",
                    relative.display()
                ));
            }
            let compressed = entry.compressed_size();
            if compressed >= RATIO_CHECK_MIN_COMPRESSED
                && declared / compressed.max(1) > MAX_COMPRESSION_RATIO
            {
                return Err(format!(
                    "Archive entry '{}' has a suspicious compression ratio.",
                    relative.display()
                ));
            }

            let target_relative = folder_target
                .as_ref()
                .map(|_| PathBuf::from("contents").join(&relative))
                .unwrap_or_else(|| relative.clone());
            if !targets.insert(target_relative.clone()) {
                return Err(format!(
                    "Archive contains duplicate path '{}'.",
                    relative.display()
                ));
            }
            let target = staging.join(&target_relative);
            if !target.starts_with(&staging) {
                return Err(format!(
                    "Refusing to write outside destination: {}",
                    relative.display()
                ));
            }

            if entry.is_dir() {
                fs::create_dir_all(&target).map_err(|error| {
                    format!("Could not create '{}': {error}", relative.display())
                })?;
                continue;
            }
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent)
                    .map_err(|error| format!("Could not create '{}': {error}", parent.display()))?;
            }
            let mut output = fs::File::create(&target)
                .map_err(|error| format!("Could not write '{}': {error}", relative.display()))?;
            let bytes = copy_with_control(
                &mut entry,
                &mut output,
                control,
                Some(archive_entry_count),
                MAX_ENTRY_BYTES,
            )?;
            if bytes > MAX_ENTRY_BYTES {
                return Err(format!(
                    "Archive entry '{}' exceeded its size limit.",
                    relative.display()
                ));
            }
            total_bytes = total_bytes.saturating_add(bytes);
            if total_bytes > MAX_TOTAL_BYTES {
                return Err("Archive exceeds the total size limit.".to_string());
            }
            written += 1;
            control.completed_entries = index + 1;
            control.emit(Some(archive_entry_count), true);
        }

        control.check_cancelled()?;
        if let Some(target) = &folder_target {
            fs::rename(staging.join("contents"), target)
                .map_err(|error| format!("Could not finalize extraction: {error}"))?;
            return Ok(ArchiveOperationResponse {
                operation: "extractToFolder".to_string(),
                target_path: target.display().to_string(),
                entry_count: written,
                cancelled: false,
            });
        }

        let staged_entries = fs::read_dir(&staging)
            .map_err(|error| format!("Could not finalize extraction: {error}"))?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|error| format!("Could not finalize extraction: {error}"))?;
        for entry in staged_entries {
            let source = entry.path();
            let target = destination.join(entry.file_name());
            if !target.exists() {
                fs::rename(source, target)
                    .map_err(|error| format!("Could not finalize extraction: {error}"))?;
                continue;
            }
            match conflict_policy {
                ArchiveConflictPolicy::KeepBoth => {
                    let unique_target = unique_sibling_path(&target, source.is_dir());
                    fs::rename(source, unique_target)
                        .map_err(|error| format!("Could not finalize extraction: {error}"))?;
                }
                ArchiveConflictPolicy::Replace => merge_replace(&source, &target)?,
                ArchiveConflictPolicy::Skip => {}
            }
        }
        Ok(ArchiveOperationResponse {
            operation: if destination_override.is_some() {
                "extractToDirectory".to_string()
            } else {
                "extractHere".to_string()
            },
            target_path: destination.display().to_string(),
            entry_count: written,
            cancelled: false,
        })
    })();
    let _ = fs::remove_dir_all(&staging);
    result
}

fn add_path_to_zip(
    writer: &mut zip::ZipWriter<fs::File>,
    source: &Path,
    archive_path: &Path,
    count: &mut usize,
    total_bytes: &mut u64,
    control: &mut ArchiveControl<'_>,
) -> Result<(), String> {
    control.check_cancelled()?;
    if *count >= MAX_ENTRIES {
        return Err("Too many files selected for ZIP compression.".to_string());
    }
    let metadata = fs::symlink_metadata(source)
        .map_err(|error| format!("Could not read '{}': {error}", source.display()))?;
    if metadata.file_type().is_symlink() {
        return Err(format!(
            "Refusing to compress symlink '{}'.",
            source.display()
        ));
    }
    let archive_name = archive_path.to_string_lossy().replace('\\', "/");
    if metadata.is_dir() {
        writer
            .add_directory(format!("{archive_name}/"), SimpleFileOptions::default())
            .map_err(|error| format!("Could not add '{}': {error}", source.display()))?;
        *count += 1;
        for entry in fs::read_dir(source)
            .map_err(|error| format!("Could not read '{}': {error}", source.display()))?
        {
            let entry =
                entry.map_err(|error| format!("Could not read directory entry: {error}"))?;
            add_path_to_zip(
                writer,
                &entry.path(),
                &archive_path.join(entry.file_name()),
                count,
                total_bytes,
                control,
            )?;
        }
        control.completed_entries = *count;
        control.emit(None, true);
        return Ok(());
    }
    if !metadata.is_file() {
        return Err(format!(
            "Cannot compress unsupported path '{}'.",
            source.display()
        ));
    }
    let size = metadata.len();
    if size > MAX_ENTRY_BYTES || total_bytes.saturating_add(size) > MAX_TOTAL_BYTES {
        return Err("Selected files exceed ZIP compression limits.".to_string());
    }
    writer
        .start_file(
            archive_name,
            SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated),
        )
        .map_err(|error| format!("Could not add '{}': {error}", source.display()))?;
    let mut input = fs::File::open(source)
        .map_err(|error| format!("Could not read '{}': {error}", source.display()))?;
    copy_with_control(&mut input, writer, control, None, MAX_ENTRY_BYTES)?;
    *total_bytes += size;
    *count += 1;
    control.completed_entries = *count;
    control.emit(None, true);
    Ok(())
}

fn compress(
    source_paths: &[String],
    destination_directory: &str,
    control: &mut ArchiveControl<'_>,
) -> Result<ArchiveOperationResponse, String> {
    control.check_cancelled()?;
    if source_paths.is_empty() {
        return Err("Select at least one file or folder to compress.".to_string());
    }
    let destination = canonical_directory(destination_directory)?;
    let mut sources = Vec::with_capacity(source_paths.len());
    let mut root_names = HashSet::new();
    for path in source_paths {
        let selected = Path::new(path);
        let metadata = fs::symlink_metadata(selected)
            .map_err(|error| format!("Cannot access selected path '{path}': {error}"))?;
        if metadata.file_type().is_symlink() {
            return Err(format!("Refusing to compress symlink '{path}'."));
        }
        let source = selected
            .canonicalize()
            .map_err(|error| format!("Cannot access selected path '{path}': {error}"))?;
        let name = source
            .file_name()
            .ok_or_else(|| format!("Selected path has no file name: {}", source.display()))?
            .to_os_string();
        if !root_names.insert(name.clone()) {
            return Err("Selected paths contain duplicate file names.".to_string());
        }
        sources.push((source, PathBuf::from(name)));
    }
    let base = if sources.len() == 1 {
        sources[0]
            .0
            .file_stem()
            .and_then(|value| value.to_str())
            .filter(|value| !value.is_empty())
            .unwrap_or("Archive")
    } else {
        "Archive"
    };
    let target = unique_path(&destination, base, ".zip");
    let file = fs::File::create(&target)
        .map_err(|error| format!("Could not create '{}': {error}", target.display()))?;
    let result = (|| {
        let mut writer = zip::ZipWriter::new(file);
        let mut count = 0;
        let mut total_bytes = 0;
        for (source, archive_path) in &sources {
            add_path_to_zip(
                &mut writer,
                source,
                archive_path,
                &mut count,
                &mut total_bytes,
                control,
            )?;
        }
        control.check_cancelled()?;
        writer
            .finish()
            .map_err(|error| format!("Could not finish ZIP archive: {error}"))?;
        Ok(ArchiveOperationResponse {
            operation: "compressToZip".to_string(),
            target_path: target.display().to_string(),
            entry_count: count,
            cancelled: false,
        })
    })();
    if result.is_err() {
        let _ = fs::remove_file(&target);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    struct TempDir(PathBuf);
    impl TempDir {
        fn new() -> Self {
            let path = std::env::temp_dir().join(format!(
                "tycho-archive-{}",
                SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }
    }
    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn write_zip(path: &Path, entries: &[(&str, &[u8])]) {
        let mut writer = zip::ZipWriter::new(fs::File::create(path).unwrap());
        for (name, content) in entries {
            writer
                .start_file(*name, SimpleFileOptions::default())
                .unwrap();
            writer.write_all(content).unwrap();
        }
        writer.finish().unwrap();
    }

    #[test]
    fn deserializes_frontend_camel_case_requests() {
        let extract: ArchiveOperationRequest = serde_json::from_value(serde_json::json!({
            "kind": "extractHere",
            "archivePath": "C:/Temp/sample.zip",
            "conflictPolicy": "keepBoth"
        }))
        .unwrap();
        assert!(matches!(
            extract,
            ArchiveOperationRequest::ExtractHere { archive_path, .. }
                if archive_path == "C:/Temp/sample.zip"
        ));

        let extract_to: ArchiveOperationRequest = serde_json::from_value(serde_json::json!({
            "kind": "extractToFolder",
            "archivePath": "C:/Temp/sample.zip"
        }))
        .unwrap();
        assert!(matches!(
            extract_to,
            ArchiveOperationRequest::ExtractToFolder { archive_path }
                if archive_path == "C:/Temp/sample.zip"
        ));

        let extract_to_directory: ArchiveOperationRequest =
            serde_json::from_value(serde_json::json!({
                "kind": "extractToDirectory",
                "archivePath": "C:/Temp/sample.zip",
                "destinationDirectory": "C:/Output",
                "conflictPolicy": "replace"
            }))
            .unwrap();
        assert!(matches!(
            extract_to_directory,
            ArchiveOperationRequest::ExtractToDirectory {
                archive_path,
                destination_directory,
                conflict_policy: ArchiveConflictPolicy::Replace
            } if archive_path == "C:/Temp/sample.zip"
                && destination_directory == "C:/Output"
        ));

        let compress: ArchiveOperationRequest = serde_json::from_value(serde_json::json!({
            "kind": "compressToZip",
            "sourcePaths": ["C:/Temp/one.txt", "C:/Temp/two.txt"],
            "destinationDirectory": "C:/Temp"
        }))
        .unwrap();
        assert!(matches!(
            compress,
            ArchiveOperationRequest::CompressToZip {
                source_paths,
                destination_directory
            } if source_paths.len() == 2 && destination_directory == "C:/Temp"
        ));
    }

    fn with_control<T>(run: impl FnOnce(&mut ArchiveControl<'_>) -> T) -> T {
        let cancelled = AtomicBool::new(false);
        let mut report = |_progress: ArchiveOperationProgress| {};
        let mut control = ArchiveControl {
            request_id: "test-request",
            operation: "test",
            cancelled: &cancelled,
            report: &mut report,
            completed_entries: 0,
            processed_bytes: 0,
            last_reported_bytes: 0,
        };
        run(&mut control)
    }

    #[test]
    fn extracts_into_a_collision_safe_folder() {
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        write_zip(&archive, &[("notes/readme.txt", b"hello")]);
        let response = with_control(|control| {
            extract(
                archive.to_str().unwrap(),
                true,
                None,
                ArchiveConflictPolicy::KeepBoth,
                control,
            )
        })
        .unwrap();
        assert_eq!(response.operation, "extractToFolder");
        assert_eq!(
            fs::read(temp.0.join("sample/notes/readme.txt")).unwrap(),
            b"hello"
        );
    }

    #[test]
    fn rejects_zip_slip_before_writing() {
        let temp = TempDir::new();
        let archive = temp.0.join("unsafe.zip");
        write_zip(&archive, &[("../escape.txt", b"no")]);
        assert!(with_control(|control| {
            extract(
                archive.to_str().unwrap(),
                false,
                None,
                ArchiveConflictPolicy::KeepBoth,
                control,
            )
        })
        .unwrap_err()
        .contains("unsafe path"));
        assert!(!temp.0.parent().unwrap().join("escape.txt").exists());
    }

    #[test]
    fn inspect_conflicts_reports_colliding_top_level_names() {
        let temp = TempDir::new();
        let archive = temp.0.join("multiple.zip");
        write_zip(
            &archive,
            &[("first/one.txt", b"one"), ("second/two.txt", b"two")],
        );
        fs::create_dir(temp.0.join("second")).unwrap();

        let inspection = inspect_conflicts(archive.to_str().unwrap(), None).unwrap();
        assert_eq!(inspection.conflict_names, ["second"]);
    }

    #[test]
    fn inspect_conflicts_uses_the_selected_destination() {
        let temp = TempDir::new();
        let archive = temp.0.join("multiple.zip");
        let destination = temp.0.join("chosen");
        fs::create_dir(&destination).unwrap();
        write_zip(&archive, &[("notes.txt", b"incoming")]);
        fs::write(destination.join("notes.txt"), b"existing").unwrap();

        let inspection = inspect_conflicts(
            archive.to_str().unwrap(),
            Some(destination.to_str().unwrap()),
        )
        .unwrap();
        assert_eq!(inspection.conflict_names, ["notes.txt"]);
    }

    #[test]
    fn extract_here_keep_both_renames_colliding_roots() {
        let temp = TempDir::new();
        let archive = temp.0.join("multiple.zip");
        write_zip(&archive, &[("notes.txt", b"incoming")]);
        fs::write(temp.0.join("notes.txt"), b"existing").unwrap();

        with_control(|control| {
            extract(
                archive.to_str().unwrap(),
                false,
                None,
                ArchiveConflictPolicy::KeepBoth,
                control,
            )
        })
        .unwrap();
        assert_eq!(fs::read(temp.0.join("notes.txt")).unwrap(), b"existing");
        assert_eq!(fs::read(temp.0.join("notes (1).txt")).unwrap(), b"incoming");
    }

    #[test]
    fn extract_here_skip_keeps_existing_roots() {
        let temp = TempDir::new();
        let archive = temp.0.join("multiple.zip");
        write_zip(&archive, &[("notes.txt", b"incoming"), ("new.txt", b"new")]);
        fs::write(temp.0.join("notes.txt"), b"existing").unwrap();

        with_control(|control| {
            extract(
                archive.to_str().unwrap(),
                false,
                None,
                ArchiveConflictPolicy::Skip,
                control,
            )
        })
        .unwrap();
        assert_eq!(fs::read(temp.0.join("notes.txt")).unwrap(), b"existing");
        assert_eq!(fs::read(temp.0.join("new.txt")).unwrap(), b"new");
    }

    #[test]
    fn extract_here_replace_merges_directories_and_replaces_files() {
        let temp = TempDir::new();
        let archive = temp.0.join("multiple.zip");
        write_zip(
            &archive,
            &[
                ("folder/replaced.txt", b"incoming"),
                ("folder/new.txt", b"new"),
            ],
        );
        fs::create_dir(temp.0.join("folder")).unwrap();
        fs::write(temp.0.join("folder/replaced.txt"), b"existing").unwrap();
        fs::write(temp.0.join("folder/kept.txt"), b"kept").unwrap();

        with_control(|control| {
            extract(
                archive.to_str().unwrap(),
                false,
                None,
                ArchiveConflictPolicy::Replace,
                control,
            )
        })
        .unwrap();
        assert_eq!(
            fs::read(temp.0.join("folder/replaced.txt")).unwrap(),
            b"incoming"
        );
        assert_eq!(fs::read(temp.0.join("folder/new.txt")).unwrap(), b"new");
        assert_eq!(fs::read(temp.0.join("folder/kept.txt")).unwrap(), b"kept");
    }

    #[test]
    fn extracts_an_empty_archive_to_an_empty_destination_folder() {
        let temp = TempDir::new();
        let archive = temp.0.join("empty.zip");
        write_zip(&archive, &[]);

        let response = with_control(|control| {
            extract(
                archive.to_str().unwrap(),
                true,
                None,
                ArchiveConflictPolicy::KeepBoth,
                control,
            )
        })
        .unwrap();
        assert_eq!(response.entry_count, 0);
        assert!(Path::new(&response.target_path).is_dir());
    }

    #[test]
    fn extracts_into_a_selected_destination_directory() {
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        let destination = temp.0.join("chosen");
        fs::create_dir(&destination).unwrap();
        write_zip(&archive, &[("notes/readme.txt", b"hello")]);

        let response = with_control(|control| {
            extract(
                archive.to_str().unwrap(),
                false,
                Some(destination.to_str().unwrap()),
                ArchiveConflictPolicy::KeepBoth,
                control,
            )
        })
        .unwrap();

        assert_eq!(response.operation, "extractToDirectory");
        assert_eq!(
            fs::read(destination.join("notes/readme.txt")).unwrap(),
            b"hello"
        );
    }

    #[test]
    fn compresses_directory_contents_without_following_links() {
        let temp = TempDir::new();
        let source = temp.0.join("folder");
        fs::create_dir(&source).unwrap();
        fs::write(source.join("notes.txt"), b"hello").unwrap();
        let response = with_control(|control| {
            compress(
                &[source.display().to_string()],
                temp.0.to_str().unwrap(),
                control,
            )
        })
        .unwrap();
        let mut archive =
            zip::ZipArchive::new(fs::File::open(response.target_path).unwrap()).unwrap();
        let mut contents = String::new();
        archive
            .by_name("folder/notes.txt")
            .unwrap()
            .read_to_string(&mut contents)
            .unwrap();
        assert_eq!(contents, "hello");
    }

    #[test]
    fn request_cancellation_returns_cancelled_without_extracted_output() {
        let temp = TempDir::new();
        let archive = temp.0.join("cancel.zip");
        write_zip(&archive, &[("cancelled.txt", b"not written")]);
        let request_id = "cancel-extract".to_string();
        let cancellation_id = request_id.clone();

        let response = execute(
            ArchiveOperationRequest::ExtractHere {
                archive_path: archive.display().to_string(),
                conflict_policy: ArchiveConflictPolicy::KeepBoth,
            },
            request_id,
            move |_| cancel(&cancellation_id).unwrap(),
        )
        .unwrap();

        assert!(response.cancelled);
        assert!(!temp.0.join("cancelled.txt").exists());
        assert!(!fs::read_dir(&temp.0).unwrap().flatten().any(|entry| entry
            .file_name()
            .to_string_lossy()
            .starts_with(".tycho-extract-")));
    }

    #[test]
    fn extraction_reports_completed_entry_progress() {
        let temp = TempDir::new();
        let archive = temp.0.join("progress.zip");
        write_zip(&archive, &[("one.txt", b"one"), ("two.txt", b"two")]);
        let mut updates = Vec::new();

        let response = execute(
            ArchiveOperationRequest::ExtractToFolder {
                archive_path: archive.display().to_string(),
            },
            "progress-extract".to_string(),
            |progress| updates.push(progress),
        )
        .unwrap();

        assert!(!response.cancelled);
        assert!(updates.iter().any(|progress| {
            progress.completed_entries == 2 && progress.total_entries == Some(2)
        }));
    }

    #[test]
    fn cancelled_compression_removes_partial_zip() {
        let temp = TempDir::new();
        let source = temp.0.join("large.bin");
        fs::write(&source, vec![7u8; (PROGRESS_INTERVAL_BYTES as usize) * 2]).unwrap();
        let cancelled = AtomicBool::new(false);
        let cancel_on_progress = &cancelled;
        let mut report = move |progress: ArchiveOperationProgress| {
            if progress.processed_bytes >= PROGRESS_INTERVAL_BYTES {
                cancel_on_progress.store(true, Ordering::Relaxed);
            }
        };
        let mut control = ArchiveControl {
            request_id: "cancel-compress",
            operation: "compressToZip",
            cancelled: &cancelled,
            report: &mut report,
            completed_entries: 0,
            processed_bytes: 0,
            last_reported_bytes: 0,
        };

        assert_eq!(
            compress(
                &[source.display().to_string()],
                temp.0.to_str().unwrap(),
                &mut control,
            )
            .unwrap_err(),
            CANCELLED_ERROR,
        );
        assert!(!temp.0.join("large.zip").exists());
    }
}
