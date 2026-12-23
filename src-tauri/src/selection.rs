use std::{fs, path::Path};

/// Preserve input positions, including unreadable paths. A link to the same
/// target is not evidence that a selected directory entry still exists.
fn identity(path: &Path) -> Option<String> {
    if !path.is_absolute()
        || path
            .components()
            .any(|c| c == std::path::Component::ParentDir)
    {
        return None;
    }
    let metadata = fs::symlink_metadata(path).ok()?;
    if !metadata.is_file() && !metadata.is_dir() {
        return None;
    }
    let id = crate::file_identity(path).ok()?;
    if metadata.created().is_ok() {
        return Some(id);
    }
    // Without birth time, a recycled inode alone is ambiguous. Fail closed
    // on any intervening change, including an unverifiable rename.
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        Some(format!(
            "{id}:{}:{}",
            metadata.ctime(),
            metadata.ctime_nsec()
        ))
    }
    #[cfg(not(unix))]
    None
}

#[tauri::command]
pub(crate) async fn selection_identities(
    paths: Vec<String>,
) -> Result<Vec<Option<String>>, String> {
    if paths.len() > 1024 {
        return Err("Too many paths in one selection identity request.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        paths.iter().map(|path| identity(Path::new(path))).collect()
    })
    .await
    .map_err(|err| format!("Selection identity lookup failed: {err}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn selection_identity_rejects_replacement_and_invalid_paths() {
        let folder = std::env::current_dir().unwrap();
        let original = folder.join(format!("selection-{}", uuid::Uuid::new_v4()));
        let renamed = original.with_extension("renamed");
        fs::write(&original, b"item").unwrap();
        let before = identity(&original).unwrap();
        fs::rename(&original, &renamed).unwrap();
        fs::write(&original, b"item").unwrap();
        let replacement = identity(&original);
        let moved = identity(&renamed);
        let has_birth_time = fs::metadata(&renamed).unwrap().created().is_ok();
        fs::remove_file(&original).unwrap();
        fs::remove_file(&renamed).unwrap();
        assert_ne!(replacement.as_ref(), Some(&before));
        if has_birth_time {
            assert_eq!(moved.as_ref(), Some(&before));
        }
        assert_eq!(identity(&original), None);
        assert_eq!(identity(Path::new("Cargo.toml")), None);
    }
}
