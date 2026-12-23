use super::{
    copy_path_recursive, external_drag::strip_verbatim_prefix, file_identity, file_transfer_lock,
    move_path, remove_path, resolve_unique_target_path, validate_transfer_paths, ConflictPolicy,
    FileOperationResponse,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    fs,
    hash::{BuildHasher, Hash, Hasher, RandomState},
    io::ErrorKind,
    path::{Path, PathBuf},
    sync::OnceLock,
    time::UNIX_EPOCH,
};

#[derive(Serialize, Deserialize)]
pub(super) struct ExpectedTransfer {
    source: String,
    directory: String,
    target: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Conflict {
    source_path: String,
    target_path: String,
    source_size: Option<u64>,
    target_size: Option<u64>,
    source_modified: Option<u64>,
    target_modified: Option<u64>,
    source_is_dir: bool,
    target_is_dir: bool,
    same_file: bool,
    overwrite_blocked: bool,
    other_source_path: Option<String>,
}

#[derive(Serialize)]
#[serde(untagged)]
pub(super) enum Inspection {
    Ready {
        expected: ExpectedTransfer,
        conflict: Option<Conflict>,
    },
    Failed {
        error: String,
    },
}

pub(super) fn occupied(path: &Path) -> Result<bool, String> {
    match fs::symlink_metadata(path) {
        Ok(_) => Ok(true),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(false),
        Err(e) => Err(format!("Cannot inspect {}: {e}", path.display())),
    }
}

fn exact_target(source: &Path, directory: &Path) -> Result<PathBuf, String> {
    Ok(directory.join(source.file_name().ok_or("Missing source file name")?))
}

// A folder overwrite replaces the whole tree, so comparing just the root's
// mtime would miss edits to a file inside it. Never follow a link while walking.
fn version(path: &Path, recursive: bool) -> Result<String, String> {
    static STATE: OnceLock<RandomState> = OnceLock::new();
    let mut hash = STATE.get_or_init(RandomState::new).build_hasher();
    let mut pending = vec![path.to_owned()];
    while let Some(item) = pending.pop() {
        let metadata = fs::symlink_metadata(&item).map_err(|e| e.to_string())?;
        item.hash(&mut hash);
        metadata.len().hash(&mut hash);
        metadata.modified().ok().hash(&mut hash);
        #[cfg(unix)]
        {
            use std::os::unix::fs::MetadataExt;
            (metadata.ctime(), metadata.ctime_nsec()).hash(&mut hash);
        }
        if metadata.is_symlink() {
            fs::read_link(&item)
                .map_err(|e| e.to_string())?
                .hash(&mut hash);
        } else {
            file_identity(&item)?.hash(&mut hash);
            if recursive && metadata.is_dir() {
                let mut children = fs::read_dir(item)
                    .and_then(|entries| {
                        entries
                            .map(|e| e.map(|e| e.path()))
                            .collect::<Result<Vec<_>, _>>()
                    })
                    .map_err(|e| e.to_string())?;
                children.sort();
                pending.extend(children);
            }
        }
    }
    Ok(format!("{:x}", hash.finish()))
}

fn modified(metadata: &fs::Metadata) -> Option<u64> {
    Some(
        metadata
            .modified()
            .ok()?
            .duration_since(UNIX_EPOCH)
            .ok()?
            .as_secs(),
    )
}

fn inspect_pair(
    source: PathBuf,
    directory: PathBuf,
    protected: &HashSet<PathBuf>,
    claims: &mut HashMap<PathBuf, PathBuf>,
) -> Result<Inspection, String> {
    let target = exact_target(&source, &directory)?;
    let mut expected = ExpectedTransfer {
        source: version(&source, false)?,
        directory: file_identity(&directory)?,
        target: None,
    };
    // A gathered selection can contain equal names from several folders.
    // Compare the second with the first even when neither has been written.
    let exists = occupied(&target)?;
    let planned = claims.get(&target).filter(|_| !exists);
    let conflict = if exists || planned.is_some() {
        let existing = planned.unwrap_or(&target);
        let from = fs::metadata(&source).map_err(|e| e.to_string())?;
        let to = fs::symlink_metadata(existing).map_err(|e| e.to_string())?;
        let same_file = file_identity(existing).ok().as_ref() == Some(&file_identity(&source)?);
        let blocked = planned.is_some()
            || same_file
            || (!to.is_file() && !to.is_dir())
            || protected.contains(&target);
        // A staged Skip must stay skipped even if the earlier copy fails.
        // "protected" is never a valid on-disk version for replacement.
        expected.target = Some(if blocked {
            "protected".into()
        } else {
            version(&target, true)?
        });
        Some(Conflict {
            source_path: strip_verbatim_prefix(&source).display().to_string(),
            target_path: strip_verbatim_prefix(&target).display().to_string(),
            source_size: from.is_file().then_some(from.len()),
            target_size: to.is_file().then_some(to.len()),
            source_modified: modified(&from),
            target_modified: modified(&to),
            source_is_dir: from.is_dir(),
            target_is_dir: to.is_dir(),
            same_file,
            overwrite_blocked: blocked,
            other_source_path: planned
                .map(|path| strip_verbatim_prefix(path).display().to_string()),
        })
    } else {
        None
    };
    claims.entry(target).or_insert(source);
    Ok(Inspection::Ready { expected, conflict })
}

pub(super) fn inspect(sources: &[String], directory: &str) -> Vec<Inspection> {
    let paths: Vec<_> = sources
        .iter()
        .map(|source| validate_transfer_paths(source, directory))
        .collect();
    let protected = paths
        .iter()
        .flatten()
        .filter_map(|(source, directory)| {
            // Never overwrite another selected source or a folder containing it.
            let relative = source.strip_prefix(directory).ok()?;
            Some(directory.join(relative.components().next()?))
        })
        .collect();
    let mut claims = HashMap::new();
    paths
        .into_iter()
        .map(|paths| {
            paths
                .and_then(|(source, directory)| {
                    inspect_pair(source, directory, &protected, &mut claims)
                })
                .unwrap_or_else(|error| Inspection::Failed { error })
        })
        .collect()
}

fn apply(
    cut: bool,
    source_path: &str,
    target_directory: &str,
    policy: ConflictPolicy,
    reviewed: Option<ExpectedTransfer>,
) -> Result<Option<PathBuf>, String> {
    let (source, directory) = validate_transfer_paths(source_path, target_directory)?;
    if cut && source.parent() == Some(directory.as_path()) {
        return Ok(None);
    }
    let target = exact_target(&source, &directory)?;
    let replacing = policy == ConflictPolicy::Overwrite;
    if replacing && reviewed.is_none() {
        return Err("Overwrite requires a reviewed destination".into());
    }
    if let Some(reviewed) = &reviewed {
        if reviewed.directory != file_identity(&directory)?
            || reviewed.source != version(&source, false)?
        {
            return Err("Source or destination folder changed since inspection".into());
        }
        if replacing {
            if source.starts_with(&target)
                || file_identity(&target).ok().as_ref() == Some(&file_identity(&source)?)
            {
                return Err("Cannot overwrite the source or its containing folder".into());
            }
            if reviewed.target.is_none()
                || !occupied(&target)?
                || fs::symlink_metadata(&target)
                    .map_err(|e| e.to_string())?
                    .is_symlink()
                || reviewed.target.as_ref() != Some(&version(&target, true)?)
            {
                return Err("Destination changed since inspection; review it again".into());
            }
        }
    }
    if policy == ConflictPolicy::Skip
        && (reviewed.is_some_and(|r| r.target.is_some()) || occupied(&target)?)
    {
        return Ok(None);
    }
    let target = if policy == ConflictPolicy::AutoRename {
        resolve_unique_target_path(&directory, &source)?
    } else {
        target
    };
    // Keep the old item until the transfer succeeds, including for folders.
    let backup = directory.join(format!(".tycho-replaced-{}", uuid::Uuid::new_v4()));
    if replacing {
        fs::rename(&target, &backup).map_err(|e| e.to_string())?;
    }
    let result = if cut {
        move_path(&source, &target)
    } else {
        copy_path_recursive(&source, &target)
    };
    if replacing {
        if let Err(error) = result {
            if occupied(&target)? || fs::rename(&backup, &target).is_err() {
                return Err(format!(
                    "{error}. Previous item retained at {}",
                    backup.display()
                ));
            }
            return Err(error);
        }
        remove_path(&backup)?;
    } else {
        result?;
    }
    Ok(Some(target))
}

pub(super) fn execute(
    cut: bool,
    source_path: String,
    target_directory: String,
    policy: ConflictPolicy,
    reviewed: Option<ExpectedTransfer>,
) -> FileOperationResponse {
    // Allocate Keep Both names and recheck each reviewed item under the same
    // process-local lock as the actual mutation.
    let _guard = file_transfer_lock()
        .lock()
        .unwrap_or_else(|p| p.into_inner());
    let result = apply(cut, &source_path, &target_directory, policy, reviewed);
    FileOperationResponse {
        success: result.is_ok(),
        skipped: matches!(result, Ok(None)),
        operation: if cut { "cut" } else { "copy" }.into(),
        source_path: Some(source_path),
        target_path: result
            .as_ref()
            .ok()
            .and_then(|path| path.as_ref())
            .map(|path| strip_verbatim_prefix(path).display().to_string()),
        error: result.err(),
    }
}
