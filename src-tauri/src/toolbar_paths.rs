use crate::process_execution::{canonical_existing_path, local_absolute};
use crate::toolbar_contracts::valid_target_path;
use serde::Serialize;
use std::{
    fs,
    io::Read,
    path::{Component, Path, PathBuf},
};

// Unknown file associations, scripts, installers and shortcuts must never
// use the document route, even if the OS has a default handler for them.
const DOCUMENT_EXTENSIONS: &[&str] = &[
    "txt", "md", "log", "csv", "tsv", "rtf", "pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp",
    "png", "jpg", "jpeg", "webp", "gif", "bmp", "tif", "tiff", "mp3", "wav", "flac", "ogg", "mp4",
    "mkv", "webm", "mov",
];

#[derive(Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ToolbarPathKind {
    Executable,
    Folder,
    Document,
}

#[tauri::command]
pub async fn inspect_toolbar_path(path: String) -> Result<ToolbarPathKind, String> {
    tauri::async_runtime::spawn_blocking(move || inspect(&path).map(|(_, kind)| kind))
        .await
        .map_err(|error| format!("Toolbar path inspection failed: {error}"))?
}

#[tauri::command]
pub async fn open_toolbar_document(path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let document = require_kind(&path, ToolbarPathKind::Document)?;
        crate::open_with::open_default(&document)
    })
    .await
    .map_err(|error| format!("Toolbar document launch failed: {error}"))?
}

pub(crate) fn toolbar_executable(path: &str) -> Result<PathBuf, String> {
    require_kind(path, ToolbarPathKind::Executable)
}

fn require_kind(path: &str, expected: ToolbarPathKind) -> Result<PathBuf, String> {
    let (canonical, kind) = inspect(path)?;
    if kind != expected {
        return Err(match expected {
            ToolbarPathKind::Document => "The toolbar target is not an ordinary document.",
            _ => "The configured path is not an executable program.",
        }
        .to_string());
    }
    Ok(canonical)
}

fn validate_local(path: &Path) -> Result<(), String> {
    if !local_absolute(path)
        || !path.to_str().is_some_and(valid_target_path)
        || path.components().any(|part| part == Component::ParentDir)
    {
        return Err("Choose an absolute local toolbar path without parent traversal.".to_string());
    }
    Ok(())
}

fn extension(path: &Path) -> String {
    path.extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
}

fn inspect(path: &str) -> Result<(PathBuf, ToolbarPathKind), String> {
    let original = Path::new(path);
    validate_local(original)?;
    let canonical = canonical_existing_path(original)?;
    validate_local(&canonical)?;
    let metadata = fs::symlink_metadata(&canonical)
        .map_err(|_| "The toolbar path is unavailable.".to_string())?;
    let ext = extension(&canonical);
    if matches!(
        ext.as_str(),
        "app" | "desktop" | "lnk" | "url" | "webloc" | "alias"
    ) {
        return Err("Choose the target directly, not a launcher or shortcut.".to_string());
    }
    if metadata.is_dir() {
        return Ok((canonical, ToolbarPathKind::Folder));
    }
    if !metadata.is_file() {
        return Err("Choose a regular file or folder.".to_string());
    }
    #[cfg(unix)]
    let executable = {
        use std::os::unix::fs::PermissionsExt;
        metadata.permissions().mode() & 0o111 != 0
    };
    #[cfg(windows)]
    let executable = matches!(ext.as_str(), "exe" | "com");
    if executable {
        return Ok((canonical, ToolbarPathKind::Executable));
    }

    if !DOCUMENT_EXTENSIONS.contains(&ext.as_str())
        || extension(original) != ext
        || fs::symlink_metadata(original).map_or(true, |meta| !meta.is_file())
    {
        return Err("Choose a supported ordinary document, folder or executable.".to_string());
    }
    check_document_header(&canonical)?;
    Ok((canonical, ToolbarPathKind::Document))
}

fn check_document_header(path: &Path) -> Result<(), String> {
    let mut options = fs::OpenOptions::new();
    options.read(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.custom_flags(libc::O_NOFOLLOW | libc::O_NONBLOCK);
    }
    let mut header = Vec::new();
    options
        .open(path)
        .and_then(|file| file.take(4096).read_to_end(&mut header))
        .map_err(|_| "The toolbar document cannot be read.".to_string())?;
    let text = String::from_utf8_lossy(&header).to_ascii_lowercase();
    // Renaming a program or shortcut must not make it an ordinary document.
    let magic: &[&[u8]] = &[
        b"MZ",
        b"\x7fELF",
        b"\xfe\xed\xfa\xce",
        b"\xce\xfa\xed\xfe",
        b"\xfe\xed\xfa\xcf",
        b"\xcf\xfa\xed\xfe",
        b"\xca\xfe\xba\xbe",
        b"\xbe\xba\xfe\xca",
        b"\xca\xfe\xba\xbf",
        b"\xbf\xba\xfe\xca",
        b"L\0\0\0\x01\x14\x02\0",
    ];
    if magic.iter().any(|prefix| header.starts_with(prefix))
        || text
            .trim_start_matches('\u{feff}')
            .trim_start()
            .starts_with("#!")
        || text.contains("[desktop entry]")
        || text.contains("[internetshortcut]")
    {
        return Err("Programs and launchers cannot be opened as toolbar documents.".to_string());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rechecks_documents_and_rejects_ambiguous_or_nonlocal_paths() {
        let dir = tempfile::tempdir().unwrap();
        let folder = dir.path().to_str().unwrap();
        assert_eq!(inspect(folder).unwrap().1, ToolbarPathKind::Folder);
        for invalid in [
            "relative.txt",
            "//server/share/file.txt",
            "file:///local.txt",
            "",
        ] {
            assert!(inspect(invalid).is_err());
        }
        for name in [
            "a.desktop",
            "a.lnk",
            "a.SH",
            "a.cmd",
            "a.url",
            "a.unknown",
            "noextension",
        ] {
            let file = dir.path().join(name);
            fs::write(&file, b"data").unwrap();
            assert!(inspect(file.to_str().unwrap()).is_err(), "{name}");
        }
        let document = dir.path().join("Notes ü.TXT");
        let path = document.to_str().unwrap();
        assert!(inspect(path).is_err());
        fs::write(path, b"notes").unwrap();
        assert_eq!(inspect(path).unwrap().1, ToolbarPathKind::Document);
        assert!(toolbar_executable(path).is_err());
        for header in [
            "#! /bin/sh",
            "MZ",
            "\x7fELF",
            "[Desktop Entry]",
            "[InternetShortcut]",
        ] {
            fs::write(path, header).unwrap();
            assert!(require_kind(path, ToolbarPathKind::Document).is_err());
        }
        fs::remove_file(path).unwrap();
        fs::create_dir(path).unwrap();
        assert!(require_kind(path, ToolbarPathKind::Document).is_err());
    }

    #[cfg(unix)]
    #[test]
    fn executable_bits_and_symlinks_cannot_route_a_program_through_default_open() {
        use std::os::unix::fs::{symlink, PermissionsExt};
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("notes.txt");
        let link = dir.path().join("link.txt");
        fs::write(&file, "notes").unwrap();
        symlink(&file, &link).unwrap();
        assert!(inspect(link.to_str().unwrap()).is_err());
        fs::set_permissions(&file, fs::Permissions::from_mode(0o755)).unwrap();
        for path in [file, link] {
            let path = path.to_str().unwrap();
            assert!(toolbar_executable(path).is_ok());
            assert!(require_kind(path, ToolbarPathKind::Document).is_err());
        }
    }
}
