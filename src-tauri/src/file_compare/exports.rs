use super::{CompareError, Source};
use crate::process_execution::{canonical_directory, local_absolute};
use comparecraft_lib::snapshot;
use serde::{Deserialize, Serialize};
use std::{
    collections::HashSet,
    io::Write,
    path::{Component, Path, PathBuf},
    sync::atomic::AtomicBool,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const MAX_REPORT: usize = 512 * 1024;
const MAX_SNAPSHOT: usize = 1024 * 1024;
const INVALID: &str = "Expected a valid CompareCraft v1 folder snapshot.";
const TOO_LARGE: &str = "Snapshot exceeds 1 MiB or 10,000 entries.";

#[derive(Serialize)]
pub struct Inventory {
    files: usize,
    folders: usize,
    // Keep the canonical JSON as text: JavaScript numbers cannot round-trip every u64.
    document: String,
}

fn inventory(bytes: &[u8]) -> Result<Inventory, &'static str> {
    if bytes.len() > MAX_SNAPSHOT {
        return Err(TOO_LARGE);
    }
    // The engine supplies defaults for missing fields. Require a complete inventory
    // before normalizing it; a missing list must not look like an empty folder.
    let raw: serde_json::Value = serde_json::from_slice(bytes).map_err(|_| INVALID)?;
    let entries = raw["entries"].as_array().ok_or(INVALID)?;
    if entries.len() > 10_000 {
        return Err(TOO_LARGE);
    }
    if !raw["created"].is_i64()
        || entries
            .iter()
            .any(|entry| !entry["dir"].is_boolean() || !entry["size"].is_u64())
    {
        return Err(INVALID);
    }
    let data: snapshot::SnapshotFile = serde_json::from_value(raw).map_err(|_| INVALID)?;
    if data.format != snapshot::FORMAT
        || data.version != 1
        || data.root.is_empty()
        || data.root.len() > 4096
        || data.root.contains('\0')
    {
        return Err(INVALID);
    }
    let mut seen = HashSet::new();
    let mut folders = 0;
    for entry in &data.entries {
        let name = entry.rel.replace('\\', "/");
        if name.len() > 4096
            || name.contains('\0')
            || name.as_bytes().get(1) == Some(&b':')
            || name
                .split('/')
                .any(|segment| matches!(segment, "" | "." | ".."))
            || !seen.insert(name)
        {
            return Err(INVALID);
        }
        folders += usize::from(entry.dir);
    }
    // One entry per line in the preview, without expanding each field into a separate row.
    let document = serde_json::to_string(&data)
        .map_err(|_| INVALID)?
        .replace("\"entries\":[", "\"entries\":[\n")
        .replace("},{\"rel\":", "},\n{\"rel\":");
    if document.len() > MAX_SNAPSHOT {
        return Err(TOO_LARGE);
    }
    Ok(Inventory {
        files: data.entries.len() - folders,
        folders,
        document,
    })
}

fn has_extension(path: &Path, extension: &str) -> bool {
    path.extension()
        .and_then(|s| s.to_str())
        .is_some_and(|s| s.eq_ignore_ascii_case(extension))
}

fn inspect(path: &str) -> Result<Inventory, &'static str> {
    if !has_extension(Path::new(path), snapshot::EXTENSION) {
        return Err("Select a .ccsnap file.");
    }
    let source = Source::open_bounded(path, MAX_SNAPSHOT).map_err(|error| match error {
        CompareError::TooLarge => TOO_LARGE,
        _ => "Select an available local snapshot file.",
    })?;
    let bytes = source
        .read_checked(&AtomicBool::new(false), false)
        .map_err(|_| "Could not read the snapshot.")?;
    source
        .verify()
        .map_err(|_| "The snapshot changed. Open it again.")?;
    inventory(&bytes)
}

#[tauri::command]
pub async fn inspect_comparison_snapshot(path: String) -> Result<Inventory, &'static str> {
    tauri::async_runtime::spawn_blocking(move || inspect(&path))
        .await
        .map_err(|_| "Could not inspect the snapshot.")?
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Format {
    Text,
    Html,
    Snapshot,
}

fn encode(format: Format, body: &str) -> Result<String, &'static str> {
    if matches!(format, Format::Snapshot) {
        return inventory(body.as_bytes()).map(|preview| preview.document);
    }
    if body.len() > MAX_REPORT || !body.starts_with("CompareCraft · ") || body.contains('\0') {
        return Err("Invalid or oversized report. Try Summary.");
    }
    if matches!(format, Format::Text) {
        return Ok(body.to_owned());
    }
    let escaped = body
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    Ok(format!(
        "<!doctype html><html><head><meta charset=\"utf-8\">\
         <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">\
         <title>CompareCraft report</title><style>pre{{white-space:pre-wrap;overflow-wrap:anywhere}}</style>\
         </head><body><pre>{escaped}</pre></body></html>"
    ))
}

fn target(path: &Path, extension: &str) -> Result<PathBuf, &'static str> {
    let leaf = path
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or("Choose a file name.")?;
    if !local_absolute(path)
        || path.components().any(|c| c == Component::ParentDir)
        || leaf.contains([':', '\\'])
        || leaf.chars().any(char::is_control)
        || !has_extension(path, extension)
    {
        return Err("Choose a new local file with the requested extension.");
    }
    let parent = canonical_directory(path.parent().ok_or("Choose a local folder.")?)
        .map_err(|_| "The export folder is unavailable.")?;
    if !local_absolute(&parent) {
        return Err("Choose a local export folder.");
    }
    let path = parent.join(leaf);
    if path.symlink_metadata().is_ok() {
        return Err("That file already exists. Choose a new name.");
    }
    Ok(path)
}

pub(super) fn write_new(path: &Path, content: &[u8]) -> Result<(), &'static str> {
    let mut file = tempfile::NamedTempFile::new_in(path.parent().ok_or("Choose a folder.")?)
        .map_err(|_| "Could not create a file in the chosen folder.")?;
    file.write_all(content)
        .and_then(|()| file.as_file().sync_all())
        .map_err(|_| "Could not finish writing the export.")?;
    file.persist_noclobber(path)
        .map_err(|_| "Could not create the export. Choose a new name.")?;
    Ok(())
}

// WebKitGTK can silently ignore JavaScript window.print(). Wry uses its native print operation.
#[tauri::command]
pub fn print_comparison_report(window: tauri::WebviewWindow) -> Result<(), &'static str> {
    window
        .print()
        .map_err(|_| "Could not open the system print dialog.")
}

#[tauri::command]
pub async fn export_comparison(
    window: tauri::WebviewWindow,
    format: Format,
    body: String,
) -> Result<bool, &'static str> {
    tauri::async_runtime::spawn_blocking(move || {
        let content = encode(format, &body)?;
        let (label, extension) = match format {
            Format::Text => ("Text report", "txt"),
            Format::Html => ("HTML report", "html"),
            Format::Snapshot => ("Folder snapshot", snapshot::EXTENSION),
        };
        save_export(&window, label, extension, &content)
    })
    .await
    .map_err(|_| "Could not complete the export.")?
}

pub(super) fn save_export(
    window: &tauri::WebviewWindow,
    label: &str,
    extension: &str,
    content: &str,
) -> Result<bool, &'static str> {
    // Only the trusted native dialog selects a destination; no IPC path is accepted.
    let Some(file) = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Export from CompareCraft")
        .add_filter(label, &[extension])
        .set_file_name(format!("comparison.{extension}"))
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = target(
        &file.into_path().map_err(|_| "Choose a local file.")?,
        extension,
    )?;
    let confirmed = window.dialog().message(format!(
            "Create a new file with this export?\n\n{}\n\nIt may contain private paths or file contents.",
            path.display()
        )).title(label).parent(&window).buttons(MessageDialogButtons::OkCancel).blocking_show();
    if confirmed {
        write_new(&path, content.as_bytes())?;
    }
    Ok(confirmed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snapshot_roundtrip_preserves_large_integers_and_never_resolves_recorded_paths() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("input.ccsnap");
        let data = r#"{"format":"comparecraft-snapshot","version":1,"root":"mem:/missing","created":123,"entries":[{"rel":"old/sub/<name>","dir":false,"size":9007199254740993,"modified":null,"crc":4294967295}]}"#;
        std::fs::write(&path, data).unwrap();
        let preview = inspect(path.to_str().unwrap()).unwrap();
        assert_eq!(preview.files, 1);
        let output = encode(Format::Snapshot, &preview.document).unwrap();
        let parsed: snapshot::SnapshotFile = serde_json::from_str(&output).unwrap();
        assert_eq!(parsed.entries[0].size, 9007199254740993);
        assert_eq!(parsed.entries[0].crc, Some(u32::MAX));
        for invalid in [
            data.replace("old/sub", "../sub"),
            data.replace("old/sub", "C:/sub"),
            data.replace("old/sub", "/abs"),
            data.replace("comparecraft-snapshot", "other"),
            data.replace("version\":1", "version\":2"),
            data.replace("\"dir\":false,", ""),
            data.replace(
                "\"entries\":[",
                "\"entries\":[{\"rel\":\"old/sub/<name>\",\"dir\":true,\"size\":0},",
            ),
        ] {
            assert!(encode(Format::Snapshot, &invalid).is_err());
        }
        std::fs::write(&path, vec![b' '; MAX_SNAPSHOT + 1]).unwrap();
        assert!(inspect(path.to_str().unwrap()).is_err());
    }

    #[test]
    fn only_creates_a_new_export_and_escapes_untrusted_text() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("report.html");
        let report = "CompareCraft · Test\n</pre><script>alert('x')</script>&";
        let html = encode(Format::Html, report).unwrap();
        assert!(html.contains("&lt;/pre&gt;&lt;script&gt;"));
        assert!(!html.contains("<script>"));
        assert!(html.contains("default-src 'none'"));
        assert!(encode(Format::Text, &"a".repeat(MAX_REPORT + 1)).is_err());
        assert!(target(&path, "txt").is_err());
        assert!(target(Path::new("../report.html"), "html").is_err());
        let output = target(&path, "html").unwrap();
        write_new(&output, html.as_bytes()).unwrap();
        assert!(write_new(&output, b"replacement").is_err());
        assert_eq!(std::fs::read_to_string(path).unwrap(), html);
    }
}
