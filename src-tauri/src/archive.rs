use serde::{Deserialize, Serialize};
use std::{
    collections::{hash_map::RandomState, BTreeMap, HashMap, HashSet},
    fs,
    hash::BuildHasher,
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
        #[serde(flatten)]
        conflicts: ExtractionOptions,
    },
    ExtractToFolder {
        archive_path: String,
    },
    ExtractToDirectory {
        archive_path: String,
        destination_directory: String,
        #[serde(flatten)]
        conflicts: ExtractionOptions,
    },
    CompressToZip {
        source_paths: Vec<String>,
        destination_directory: String,
    },
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ArchiveConflictPolicy {
    KeepBoth,
    Replace,
    Skip,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractionOptions {
    conflict_policy: ArchiveConflictPolicy,
    inspection_id: Option<String>,
    decisions: Option<Vec<ArchiveConflictDecision>>,
}

impl From<ArchiveConflictPolicy> for ExtractionOptions {
    fn from(conflict_policy: ArchiveConflictPolicy) -> Self {
        Self {
            conflict_policy,
            inspection_id: None,
            decisions: None,
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ArchiveConflictDecision {
    relative_path: String,
    policy: ArchiveConflictPolicy,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveConflictInspection {
    pub conflict_names: Vec<String>,
    inspection_id: String,
    conflicts: Vec<ArchiveConflict>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ArchiveConflict {
    relative_path: String,
    source_path: String,
    target_path: String,
    source_size: Option<u64>,
    target_size: Option<u64>,
    source_modified: Option<u64>,
    target_modified: Option<u64>,
    source_is_dir: bool,
    target_is_dir: bool,
    same_file: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveOperationResponse {
    pub operation: String,
    pub target_path: String,
    pub entry_count: usize,
    pub changed: bool,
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
    let (path, destination, mut archive) = open_archive(archive_path, destination_directory)?;
    let plan = inspect_entries(&path, &destination, &mut archive)?;
    let mut conflict_names = Vec::new();
    let mut conflicts = Vec::new();
    for (relative, incoming) in &plan.entries {
        let Some(existing) = &incoming.expected else {
            continue;
        };
        let relative_path = entry_key(relative);
        if relative.components().count() == 1 {
            conflict_names.push(relative_path.clone());
        }
        conflicts.push(ArchiveConflict {
            source_path: display_path(&path.join(relative)),
            target_path: display_path(&destination.join(relative)),
            relative_path,
            source_size: incoming.size,
            target_size: (!existing.is_dir).then_some(existing.size),
            source_modified: incoming.modified,
            target_modified: existing
                .modified
                .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
                .map(|duration| duration.as_secs()),
            source_is_dir: incoming.is_dir,
            target_is_dir: existing.is_dir,
            same_file: plan.source.identity == existing.identity,
        });
    }
    conflict_names.sort_by_key(|name| name.to_lowercase());
    Ok(ArchiveConflictInspection {
        conflict_names,
        inspection_id: plan.inspection_id(),
        conflicts,
    })
}

fn display_path(path: &Path) -> String {
    crate::external_drag::strip_verbatim_prefix(path)
        .display()
        .to_string()
}

fn entry_key(relative: &Path) -> String {
    relative
        .to_string_lossy()
        .replace(std::path::MAIN_SEPARATOR, "/")
}

fn open_archive(
    archive_path: &str,
    destination_directory: Option<&str>,
) -> Result<(PathBuf, PathBuf, zip::ZipArchive<fs::File>), String> {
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
    let archive =
        zip::ZipArchive::new(file).map_err(|error| format!("Not a valid ZIP archive: {error}"))?;
    if archive.len() > MAX_ENTRIES {
        return Err(format!(
            "Archive declares too many entries ({}).",
            archive.len()
        ));
    }

    Ok((archive_path, destination, archive))
}

#[derive(Hash, PartialEq, Eq)]
struct ItemStamp {
    identity: String,
    is_dir: bool,
    size: u64,
    modified: Option<SystemTime>,
    #[cfg(unix)]
    changed: (i64, i64),
}

fn item_stamp(path: &Path) -> Result<Option<ItemStamp>, String> {
    let metadata = match fs::symlink_metadata(path) {
        Ok(metadata) => metadata,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(format!("Cannot inspect '{}': {error}", path.display())),
    };
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        use windows::Win32::Storage::FileSystem::FILE_ATTRIBUTE_REPARSE_POINT;
        if metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0 {
            return Err(format!(
                "Cannot extract through a reparse point: {}",
                path.display()
            ));
        }
    }
    if !metadata.is_file() && !metadata.is_dir() {
        return Err(format!("Unsafe extraction destination: {}", path.display()));
    }
    Ok(Some(ItemStamp {
        identity: crate::file_identity(path)?,
        is_dir: metadata.is_dir(),
        size: metadata.len(),
        modified: metadata.modified().ok(),
        #[cfg(unix)]
        changed: {
            use std::os::unix::fs::MetadataExt;
            (metadata.ctime(), metadata.ctime_nsec())
        },
    }))
}

#[derive(Hash)]
struct IncomingEntry {
    expected: Option<ItemStamp>,
    is_dir: bool,
    size: Option<u64>,
    modified: Option<u64>,
    files: usize,
}

#[derive(Hash)]
struct ArchivePlan {
    archive: PathBuf,
    source: ItemStamp,
    destination: PathBuf,
    destination_id: String,
    entries: BTreeMap<PathBuf, IncomingEntry>,
}

const CHANGED: &str = "Archive or extraction destination changed. Review conflicts again.";

impl ArchivePlan {
    // A process-local revision, not a client-provided list of paths or metadata.
    // Rebuild the entire plan from the ZIP and filesystem at execution time.
    fn inspection_id(&self) -> String {
        static STATE: OnceLock<RandomState> = OnceLock::new();
        format!(
            "{:016x}",
            STATE.get_or_init(RandomState::new).hash_one(self)
        )
    }

    fn resolve(
        &self,
        options: ExtractionOptions,
    ) -> Result<Vec<(&Path, ArchiveConflictPolicy)>, String> {
        use ArchiveConflictPolicy::{KeepBoth, Replace, Skip};
        let mut choices = HashMap::new();
        let fallback = match (
            options.inspection_id,
            options.decisions,
            options.conflict_policy,
        ) {
            (None, None, policy @ (KeepBoth | Skip)) => Some(policy),
            (Some(id), Some(decisions), KeepBoth) if id == self.inspection_id() => {
                for decision in decisions {
                    if choices
                        .insert(decision.relative_path, decision.policy)
                        .is_some()
                    {
                        return Err("Duplicate archive conflict decision.".into());
                    }
                }
                None
            }
            _ => return Err(CHANGED.into()),
        };
        let mut moves = Vec::new();
        let mut keep_both = Vec::new();
        let mut handled_folder: Option<&Path> = None;
        for (path, entry) in &self.entries {
            if handled_folder.is_some_and(|folder| path.starts_with(folder)) {
                continue;
            }
            let policy = if let Some(existing) = &entry.expected {
                let policy = choices
                    .remove(&entry_key(path))
                    .or(fallback)
                    .ok_or("Missing archive conflict decision.")?;
                if policy == Replace {
                    if entry.is_dir && existing.is_dir {
                        continue; // Merge: each descendant needs its own decision.
                    }
                    if entry.is_dir != existing.is_dir || existing.identity == self.source.identity
                    {
                        return Err(format!("Cannot replace '{}'.", path.display()));
                    }
                }
                policy
            } else {
                KeepBoth
            };
            if entry.is_dir {
                handled_folder = Some(path);
            }
            if entry.expected.is_some() && policy == KeepBoth {
                keep_both.push((path.as_path(), policy));
            } else if policy != Skip {
                moves.push((path.as_path(), policy));
            }
        }
        if !choices.is_empty() {
            return Err("Unexpected archive conflict decision.".into());
        }
        // Claim exact names first so a generated Keep Both name cannot consume
        // another incoming item's intended destination.
        moves.extend(keep_both);
        Ok(moves)
    }

    fn finalize(
        &self,
        staging: &Path,
        moves: &[(&Path, ArchiveConflictPolicy)],
    ) -> Result<usize, String> {
        if item_stamp(&self.archive)?.as_ref() != Some(&self.source)
            || crate::file_identity(&self.destination)? != self.destination_id
        {
            return Err(CHANGED.into());
        }
        // Validate the whole batch after decompression, before exposing any output.
        for (relative, entry) in &self.entries {
            if item_stamp(&self.destination.join(relative))? != entry.expected {
                return Err(CHANGED.into());
            }
        }
        let mut written = 0;
        for &(relative, policy) in moves {
            let entry = self.entries.get(relative).ok_or(CHANGED)?;
            let mut target = self.destination.join(relative);
            let parent = target.parent().ok_or(CHANGED)?;
            let expected_parent = match relative.parent().and_then(|p| self.entries.get(p)) {
                Some(folder) => &folder.expected.as_ref().ok_or(CHANGED)?.identity,
                None => &self.destination_id,
            };
            if &crate::file_identity(parent)? != expected_parent
                || item_stamp(&target)? != entry.expected
            {
                return Err(CHANGED.into());
            }
            if entry.expected.is_some() && policy == ArchiveConflictPolicy::KeepBoth {
                target = unique_sibling_path(&target, entry.is_dir);
                if crate::transfer::occupied(&target)? {
                    return Err(CHANGED.into());
                }
            }
            fs::rename(staging.join(relative), target)
                .map_err(|error| format!("Could not finalize extraction: {error}"))?;
            written += entry.files;
        }
        Ok(written)
    }
}

fn inspect_entries(
    archive_path: &Path,
    destination: &Path,
    archive: &mut zip::ZipArchive<fs::File>,
) -> Result<ArchivePlan, String> {
    let mut plan = ArchivePlan {
        archive: archive_path.to_owned(),
        source: item_stamp(archive_path)?.ok_or(CHANGED)?,
        destination: destination.to_owned(),
        destination_id: crate::file_identity(destination)?,
        entries: BTreeMap::new(),
    };
    let mut seen = HashSet::new();
    for index in 0..archive.len() {
        let entry = archive
            .by_index(index)
            .map_err(|error| format!("Could not read archive entry {index}: {error}"))?;
        if is_symlink(entry.unix_mode()) {
            return Err("Archive contains a symlink entry.".to_string());
        }
        let relative = archive_relative_path(entry.name())?;
        if !seen.insert(relative.clone()) {
            return Err(format!(
                "Archive contains duplicate path '{}'.",
                relative.display()
            ));
        }
        // Implicit directories also collide. Descend only through real directories
        // that would be merged, never through a file or link in the destination.
        let mut prefix = PathBuf::new();
        for component in relative.components() {
            prefix.push(component);
            let is_dir = prefix != relative || entry.is_dir();
            use std::collections::btree_map::Entry;
            let count = plan.entries.len();
            let incoming = match plan.entries.entry(prefix.clone()) {
                Entry::Occupied(item) => item.into_mut(),
                Entry::Vacant(_) if count >= MAX_ENTRIES => {
                    return Err("Archive contains too many extraction targets.".into());
                }
                Entry::Vacant(item) => item.insert(IncomingEntry {
                    expected: item_stamp(&destination.join(&prefix))?,
                    is_dir,
                    size: (!is_dir).then(|| entry.size()),
                    modified: None,
                    files: 0,
                }),
            };
            if incoming.is_dir != is_dir {
                return Err(format!("Conflicting ZIP paths at '{}'.", prefix.display()));
            }
            if prefix == relative {
                // ZIP's DOS date is local time without a zone. Only advertise a
                // Unix timestamp when the archive actually provides one.
                incoming.modified = entry.extra_data_fields().find_map(|field| match field {
                    zip::extra_fields::ExtraField::ExtendedTimestamp(time) => {
                        time.mod_time().map(u64::from)
                    }
                    _ => None,
                });
            }
            incoming.files += usize::from(!entry.is_dir());
            if !incoming.expected.as_ref().is_some_and(|item| item.is_dir) {
                break;
            }
        }
    }
    Ok(plan)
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
            conflicts,
        } => extract(&archive_path, false, None, conflicts, &mut control),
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
            conflicts,
        } => extract(
            &archive_path,
            false,
            Some(&destination_directory),
            conflicts,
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
            changed: false,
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
    if name.contains('\0') || (cfg!(windows) && name.contains(':')) {
        return Err(format!("Archive entry has an unsafe path: {name}"));
    }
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
    conflicts: impl Into<ExtractionOptions>,
    control: &mut ArchiveControl<'_>,
) -> Result<ArchiveOperationResponse, String> {
    control.check_cancelled()?;
    let (archive_path, destination, mut archive) =
        open_archive(archive_path, destination_override)?;
    let archive_entry_count = archive.len();
    let plan = (!into_folder)
        .then(|| inspect_entries(&archive_path, &destination, &mut archive))
        .transpose()?;
    let moves = plan
        .as_ref()
        .map(|p| p.resolve(conflicts.into()))
        .transpose()?;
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
    let result = (|| {
        if folder_target.is_some() {
            fs::create_dir(staging.join("contents"))
                .map_err(|error| format!("Could not prepare extraction destination: {error}"))?;
        }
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
            let mut output = fs::File::create_new(&target)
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

        let _guard = crate::file_transfer_lock()
            .lock()
            .map_err(|_| "Could not lock archive destination.")?;
        control.check_cancelled()?;
        if let Some(target) = &folder_target {
            if crate::transfer::occupied(target)? {
                return Err(CHANGED.into());
            }
            fs::rename(staging.join("contents"), target)
                .map_err(|error| format!("Could not finalize extraction: {error}"))?;
            return Ok(ArchiveOperationResponse {
                operation: "extractToFolder".to_string(),
                target_path: display_path(target),
                entry_count: written,
                changed: true,
                cancelled: false,
            });
        }

        let moves = moves.ok_or(CHANGED)?;
        let written = plan.as_ref().ok_or(CHANGED)?.finalize(&staging, &moves)?;
        Ok(ArchiveOperationResponse {
            operation: if destination_override.is_some() {
                "extractToDirectory".to_string()
            } else {
                "extractHere".to_string()
            },
            target_path: display_path(&destination),
            entry_count: written,
            changed: !moves.is_empty(),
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
            changed: true,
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

    fn reviewed(
        inspection: &ArchiveConflictInspection,
        choices: &[(&str, ArchiveConflictPolicy)],
    ) -> ExtractionOptions {
        ExtractionOptions {
            conflict_policy: ArchiveConflictPolicy::KeepBoth,
            inspection_id: Some(inspection.inspection_id.clone()),
            decisions: Some(
                choices
                    .iter()
                    .map(|(path, policy)| ArchiveConflictDecision {
                        relative_path: (*path).into(),
                        policy: *policy,
                    })
                    .collect(),
            ),
        }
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
                conflicts: ExtractionOptions { conflict_policy: ArchiveConflictPolicy::Replace, .. }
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
    fn reviewed_merge_applies_only_the_selected_entry_decisions() {
        let temp = TempDir::new();
        let archive = temp.0.join("multiple.zip");
        let destination = temp.0.join("out");
        let folder = destination.join("docs");
        fs::create_dir_all(&folder).unwrap();
        for name in ["a.txt", "b.txt", "c.txt"] {
            fs::write(folder.join(name), b"old").unwrap();
        }
        write_zip(
            &archive,
            &[
                ("docs/a.txt", b"new a"),
                ("docs/b.txt", b"new b"),
                ("docs/b (1).txt", b"reserved"),
                ("docs/c.txt", b"new c"),
            ],
        );
        let inspection = inspect_conflicts(
            archive.to_str().unwrap(),
            Some(destination.to_str().unwrap()),
        )
        .unwrap();
        assert_eq!(inspection.conflicts.len(), 4);
        assert_eq!(inspection.conflicts[0].relative_path, "docs");
        assert_eq!(inspection.conflicts[1].relative_path, "docs/a.txt");
        assert_eq!(inspection.conflicts[1].source_size, Some(5));
        assert_eq!(inspection.conflicts[1].target_size, Some(3));
        let request = serde_json::from_value(serde_json::json!({
            "kind": "extractToDirectory",
            "archivePath": archive,
            "destinationDirectory": destination,
            "conflictPolicy": "keepBoth",
            "inspectionId": inspection.inspection_id,
            "decisions": [
                { "relativePath": "docs", "policy": "replace" },
                { "relativePath": "docs/a.txt", "policy": "replace" },
                { "relativePath": "docs/b.txt", "policy": "keepBoth" },
                { "relativePath": "docs/c.txt", "policy": "skip" }
            ]
        }))
        .unwrap();
        let response = execute(request, "mixed-archive".into(), |_| {}).unwrap();
        assert_eq!(response.entry_count, 3);
        assert_eq!(fs::read(folder.join("a.txt")).unwrap(), b"new a");
        assert_eq!(fs::read(folder.join("b.txt")).unwrap(), b"old");
        assert_eq!(fs::read(folder.join("b (1).txt")).unwrap(), b"reserved");
        assert_eq!(fs::read(folder.join("b (2).txt")).unwrap(), b"new b");
        assert_eq!(fs::read(folder.join("c.txt")).unwrap(), b"old");
    }

    #[test]
    fn rejects_blanket_duplicate_unrelated_and_incomplete_decisions_before_writes() {
        use ArchiveConflictPolicy::{KeepBoth, Replace, Skip};
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        let path = archive.to_str().unwrap();
        write_zip(&archive, &[("docs/a", b"new"), ("new", b"new")]);
        fs::create_dir(temp.0.join("docs")).unwrap();
        fs::write(temp.0.join("docs/a"), b"old").unwrap();
        let inspection = inspect_conflicts(path, None).unwrap();
        for options in [
            Replace.into(),
            reviewed(&inspection, &[("docs", Replace)]),
            reviewed(&inspection, &[("docs", Skip), ("docs", Replace)]),
            reviewed(&inspection, &[("docs", Skip), ("docs/a", Replace)]),
            reviewed(&inspection, &[("docs", Skip), ("../out", Replace)]),
        ] {
            assert!(with_control(|c| extract(path, false, None, options, c)).is_err());
            assert!(!temp.0.join("new").exists());
            assert_eq!(fs::read(temp.0.join("docs/a")).unwrap(), b"old");
        }
        let options = reviewed(&inspection, &[("docs", KeepBoth)]);
        with_control(|c| extract(path, false, None, options, c)).unwrap();
        assert_eq!(fs::read(temp.0.join("docs (1)/a")).unwrap(), b"new");
        assert_eq!(fs::read(temp.0.join("docs/a")).unwrap(), b"old");
    }

    #[test]
    fn rejects_a_new_collision_or_replaced_archive_since_inspection() {
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        let path = archive.to_str().unwrap();
        write_zip(&archive, &[("notes", b"new")]);
        let inspection = inspect_conflicts(path, None).unwrap();
        let target = temp.0.join("notes");
        fs::write(&target, b"unexpected").unwrap();
        let options = reviewed(&inspection, &[]);
        assert_eq!(
            with_control(|c| extract(path, false, None, options, c)).unwrap_err(),
            CHANGED
        );
        let inspection = inspect_conflicts(path, None).unwrap();
        fs::rename(&archive, temp.0.join("old.zip")).unwrap();
        write_zip(&archive, &[("notes", b"new")]);
        let options = reviewed(&inspection, &[("notes", ArchiveConflictPolicy::Replace)]);
        assert_eq!(
            with_control(|c| extract(path, false, None, options, c)).unwrap_err(),
            CHANGED
        );
        assert_eq!(fs::read(target).unwrap(), b"unexpected");
    }

    #[test]
    fn changed_destination_during_decompression_aborts_before_any_final_write() {
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        let target = temp.0.join("z.txt");
        write_zip(&archive, &[("a.txt", b"new"), ("z.txt", b"new")]);
        fs::write(&target, b"old").unwrap();
        let inspection = inspect_conflicts(archive.to_str().unwrap(), None).unwrap();
        let request = ArchiveOperationRequest::ExtractHere {
            archive_path: archive.display().to_string(),
            conflicts: reviewed(&inspection, &[("z.txt", ArchiveConflictPolicy::Replace)]),
        };
        let result = execute(request, "race-archive".into(), |progress| {
            if progress.completed_entries == 2 {
                fs::rename(&target, temp.0.join("old.txt")).unwrap();
                fs::write(&target, b"new").unwrap();
            }
        });
        assert_eq!(result.unwrap_err(), CHANGED);
        assert!(!temp.0.join("a.txt").exists());
        assert_eq!(fs::read(&target).unwrap(), b"new");
    }

    #[test]
    fn refuses_to_replace_the_archive_itself() {
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        let path = archive.to_str().unwrap();
        write_zip(&archive, &[("sample.zip", b"new")]);
        let inspection = inspect_conflicts(path, None).unwrap();
        assert!(inspection.conflicts[0].same_file);
        let options = reviewed(
            &inspection,
            &[("sample.zip", ArchiveConflictPolicy::Replace)],
        );
        assert!(with_control(|c| extract(path, false, None, options, c)).is_err());
        assert!(inspect_conflicts(path, None).is_ok());
    }

    #[test]
    fn a_type_mismatch_cannot_remove_a_file_or_a_directory_tree() {
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        let path = archive.to_str().unwrap();
        fs::create_dir(temp.0.join("docs")).unwrap();
        fs::write(temp.0.join("docs/precious"), b"keep").unwrap();
        fs::write(temp.0.join("notes"), b"keep").unwrap();
        for (entry, conflict) in [("docs", "docs"), ("notes/file", "notes")] {
            write_zip(&archive, &[(entry, b"new")]);
            let inspection = inspect_conflicts(path, None).unwrap();
            let options = reviewed(&inspection, &[(conflict, ArchiveConflictPolicy::Replace)]);
            assert!(with_control(|c| extract(path, false, None, options, c)).is_err());
        }
        assert_eq!(fs::read(temp.0.join("docs/precious")).unwrap(), b"keep");
        assert_eq!(fs::read(temp.0.join("notes")).unwrap(), b"keep");
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlinked_destination_subfolders_without_following_them() {
        let temp = TempDir::new();
        let archive = temp.0.join("sample.zip");
        write_zip(&archive, &[("docs/a", b"new")]);
        std::os::unix::fs::symlink(&temp.0, temp.0.join("docs")).unwrap();
        assert!(inspect_conflicts(archive.to_str().unwrap(), None).is_err());
        assert!(!temp.0.join("a").exists());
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

        let inspection = inspect_conflicts(archive.to_str().unwrap(), None).unwrap();
        let options = reviewed(
            &inspection,
            &[
                ("folder", ArchiveConflictPolicy::Replace),
                ("folder/replaced.txt", ArchiveConflictPolicy::Replace),
            ],
        );
        with_control(|control| extract(archive.to_str().unwrap(), false, None, options, control))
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
        assert!(response.changed);
        assert!(Path::new(&response.target_path).is_dir());
    }

    #[test]
    fn distinguishes_an_empty_directory_write_from_skipping_everything() {
        let temp = TempDir::new();
        let archive = temp.0.join("empty-folder.zip");
        let mut writer = zip::ZipWriter::new(fs::File::create(&archive).unwrap());
        writer
            .add_directory("empty/", SimpleFileOptions::default())
            .unwrap();
        writer.finish().unwrap();
        let path = archive.to_str().unwrap();
        let options = reviewed(&inspect_conflicts(path, None).unwrap(), &[]);
        let created = with_control(|c| extract(path, false, None, options, c)).unwrap();
        assert!(created.changed);
        assert_eq!(created.entry_count, 0);
        assert!(temp.0.join("empty").is_dir());
        let options = reviewed(
            &inspect_conflicts(path, None).unwrap(),
            &[("empty", ArchiveConflictPolicy::Skip)],
        );
        let skipped = with_control(|c| extract(path, false, None, options, c)).unwrap();
        assert!(!skipped.changed);
        assert_eq!(skipped.entry_count, 0);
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
                conflicts: ArchiveConflictPolicy::KeepBoth.into(),
            },
            request_id,
            move |_| cancel(&cancellation_id).unwrap(),
        )
        .unwrap();

        assert!(response.cancelled);
        assert!(!response.changed);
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
