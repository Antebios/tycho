use super::{
    decode_bounded, exports, fileio, inspect_table, pictures, Source, BASE64, MAX_BYTES,
    MAX_LINE_BYTES,
};
use crate::process_execution::{canonical_directory, local_absolute};
use base64::Engine;
use comparecraft_lib::{diff, hex, merge, pix, report, table};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Write,
    path::{Component, Path, PathBuf},
    sync::{atomic::AtomicBool, Mutex},
};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const STALE: &str = "The original changed outside this tab. Save As to a new file or reload.";
const LIMIT: &str = "This comparison exceeds Tycho's local file or output limits.";
const UNAVAILABLE: &str = "Choose an available local file.";
static SAVE: Mutex<()> = Mutex::new(());

#[derive(Clone, Copy, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TextLimits {
    #[serde(rename = "fileKiB")]
    file_kib: usize,
    lines: usize,
}

impl TextLimits {
    const MAX: Self = Self {
        file_kib: 8192,
        lines: 100_000,
    };

    fn bytes(self) -> Result<usize, String> {
        if !(1..=Self::MAX.file_kib).contains(&self.file_kib)
            || !(1..=Self::MAX.lines).contains(&self.lines)
        {
            return Err("Invalid Full text limits.".into());
        }
        Ok(self.file_kib * 1024)
    }

    fn decode(self, bytes: &[u8]) -> Result<super::TextSide, String> {
        let max = self.bytes()?;
        if bytes.len() > max {
            return Err(self.size_error());
        }
        decode_bounded(bytes, max, self.lines).map_err(|error| match error {
            super::CompareError::TooLarge => format!(
                "Full text limit: {} lines per file and {MAX_LINE_BYTES} decoded bytes per line.",
                self.lines
            ),
            _ => "Not a supported text file. Try Hex or Quick Compare.".into(),
        })
    }

    fn size_error(self) -> String {
        format!("Full text limit: {} KiB per file.", self.file_kib)
    }

    fn read(self, path: &str) -> Result<(Source, Vec<u8>), String> {
        let source = Source::open_bounded(path, self.bytes()?).map_err(|error| match error {
            super::CompareError::TooLarge => self.size_error(),
            _ => UNAVAILABLE.into(),
        })?;
        let bytes = source
            .read_checked(&AtomicBool::new(false), false)
            .map_err(|_| STALE)?;
        source.verify().map_err(|_| STALE)?;
        Ok((source, bytes))
    }
}

fn probe(path: &str) -> Result<(super::ViewMode, u64), String> {
    let source = Source::open_bounded(path, usize::MAX).map_err(|_| UNAVAILABLE)?;
    Ok((source.probe().map_err(|_| STALE)?, source.size))
}

fn read(path: &str, picture: bool) -> Result<(Source, Vec<u8>), String> {
    let limit = if picture {
        pictures::MAX_SOURCE
    } else {
        MAX_BYTES
    };
    let source = Source::open_bounded(path, limit).map_err(|e| match e {
        super::CompareError::TooLarge => LIMIT,
        _ => UNAVAILABLE,
    })?;
    let bytes = source
        .read(&AtomicBool::new(false))
        .map_err(|_| UNAVAILABLE)?;
    source.verify().map_err(|_| STALE)?;
    Ok((source, bytes))
}

fn validate_lines(lines: &[String], limits: TextLimits) -> Result<(), String> {
    let max = limits.bytes()?;
    if lines.len() > limits.lines
        || lines
            .iter()
            .any(|s| s.len() > MAX_LINE_BYTES || s.contains('\0'))
        || lines.iter().map(String::len).sum::<usize>() > max * 3
    {
        return Err(format!("Full text limit: {} KiB, {} lines per file and {MAX_LINE_BYTES} decoded bytes per line.", limits.file_kib, limits.lines));
    }
    Ok(())
}

#[derive(Serialize)]
struct Loaded {
    #[serde(flatten)]
    file: fileio::TextFile,
    version: String,
}

fn version(source: &Source, bytes: &[u8]) -> String {
    let mut hash = Sha256::new();
    hash.update(source.path.as_os_str().as_encoded_bytes());
    hash.update(source.identity.as_bytes());
    hash.update(format!("{:?}", source.modified));
    hash.update(bytes);
    format!("{:x}", hash.finalize())
}

fn load_text(path: &str) -> Result<Loaded, String> {
    load_with_limits(path, TextLimits::MAX)
}

fn load_with_limits(path: &str, limits: TextLimits) -> Result<Loaded, String> {
    let (source, bytes) = limits.read(path)?;
    let decoded = limits.decode(&bytes)?;
    let meta = fs::metadata(&source.path).map_err(|_| UNAVAILABLE)?;
    let file = fileio::TextFile {
        path: path.into(),
        lines: decoded.lines,
        encoding: decoded.encoding,
        bom: decoded.bom,
        read_only: decoded.lossy || meta.permissions().readonly() || decoded.eol == "Mixed",
        eol: decoded.eol,
        final_newline: decoded.final_newline,
        binary: false,
        size: source.size,
        modified: fileio::modified_ms(&meta),
    };
    Ok(Loaded {
        file,
        version: version(&source, &bytes),
    })
}

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Edit {
    path: String,
    version: Option<String>,
    lines: Vec<String>,
    encoding: String,
    bom: bool,
    eol: String,
    final_newline: bool,
}

#[derive(Serialize)]
pub struct Saved {
    version: String,
    backup: Option<PathBuf>,
}

fn destination(path: &str) -> Result<PathBuf, String> {
    let path = Path::new(path);
    let leaf = path
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or(UNAVAILABLE)?;
    if !local_absolute(path)
        || path.components().any(|c| c == Component::ParentDir)
        || leaf.contains([':', '\\'])
        || path.to_string_lossy().chars().any(char::is_control)
    {
        return Err(UNAVAILABLE.into());
    }
    let parent = canonical_directory(path.parent().ok_or(UNAVAILABLE)?)?;
    if !local_absolute(&parent) {
        return Err(UNAVAILABLE.into());
    }
    Ok(parent.join(leaf))
}

fn save(edit: Edit, confirm: impl FnOnce(String) -> bool) -> Result<Saved, String> {
    let _lock = SAVE.lock().map_err(|_| "The save worker is unavailable.")?;
    // Lowering the profile's opening limits must not strand already-open edits.
    validate_lines(&edit.lines, TextLimits::MAX)?;
    let target = destination(&edit.path)?;
    let mut backup = None;
    let (encoding, bom, eol, newline) = if let Some(expected) = &edit.version {
        let loaded = load_text(&edit.path).map_err(|_| STALE)?;
        if &loaded.version != expected {
            return Err(STALE.into());
        }
        if loaded.file.read_only || target.is_symlink() {
            return Err("Read-only, linked, mixed-ending or lossy input. Use Save As.".into());
        }
        let name = target.file_name().ok_or(UNAVAILABLE)?.to_string_lossy();
        backup = Some(target.with_file_name(format!("{name}.{}.bak", uuid::Uuid::new_v4())));
        (
            loaded.file.encoding,
            loaded.file.bom,
            loaded.file.eol,
            loaded.file.final_newline,
        )
    } else {
        if target.symlink_metadata().is_ok() {
            return Err("Save As and merge require a new output file.".into());
        }
        (edit.encoding, edit.bom, edit.eol, edit.final_newline)
    };
    if !matches!(
        encoding.as_str(),
        "UTF-8" | "UTF-16LE" | "UTF-16BE" | "Windows-1252"
    ) || !matches!(eol.as_str(), "LF" | "CRLF" | "CR")
    {
        return Err("Unsupported text format.".into());
    }
    let text = fileio::join_lines(&edit.lines, &eol, newline);
    let bytes = fileio::encode(&text, &encoding, bom);
    if bytes.len() > TextLimits::MAX.bytes()? {
        return Err(LIMIT.into());
    }
    if fileio::decode(&bytes).0 != text || TextLimits::MAX.decode(&bytes).is_err() {
        return Err("The text cannot be saved losslessly in this format.".into());
    }
    let question = match &backup {
        Some(path) => format!(
            "Replace this file?\n{}\n\nBackup:\n{}",
            target.display(),
            path.display()
        ),
        None => format!("Create this new text file?\n{}", target.display()),
    };
    if !confirm(question) {
        return Err("Save cancelled. Changes retained.".into());
    }
    if let (Some(path), Some(expected)) = (&backup, &edit.version) {
        let (source, original) = TextLimits::MAX.read(&edit.path).map_err(|_| STALE)?;
        if version(&source, &original) != *expected || source.path != target || target.is_symlink()
        {
            return Err(STALE.into());
        }
        let meta = fs::metadata(&target).map_err(|_| STALE)?;
        if meta.permissions().readonly() {
            return Err("The file is read-only.".into());
        }
        #[cfg(unix)]
        {
            use std::os::unix::fs::MetadataExt;
            if meta.nlink() != 1
                || meta.uid() != unsafe { libc::geteuid() }
                || meta.mode() & 0o7000 != 0
            {
                return Err("Linked or specially protected file. Use Save As.".into());
            }
        }
        let mut temp = tempfile::NamedTempFile::new_in(target.parent().ok_or(UNAVAILABLE)?)
            .map_err(|_| UNAVAILABLE)?;
        temp.write_all(&bytes)
            .and_then(|_| temp.as_file().set_permissions(meta.permissions()))
            .and_then(|_| temp.as_file().sync_all())
            .map_err(|_| "Could not prepare replacement.")?;
        exports::write_new(path, &original)
            .map_err(|_| "Could not create a backup. Original unchanged.")?;
        source.verify().map_err(|_| STALE)?;
        if target.is_symlink() || load_text(&edit.path)?.version != *expected {
            return Err(STALE.into());
        }
        temp.persist(&target)
            .map_err(|_| "Could not replace the original. Backup retained.")?;
    } else {
        exports::write_new(&target, &bytes)?;
    }
    let (source, written) = TextLimits::MAX.read(&edit.path)?;
    if written != bytes {
        return Err(STALE.into());
    }
    Ok(Saved {
        version: version(&source, &written),
        backup,
    })
}

#[tauri::command]
pub async fn save_comparison_text(
    window: tauri::WebviewWindow,
    edit: Edit,
) -> Result<Saved, String> {
    tauri::async_runtime::spawn_blocking(move || {
        save(edit, |question| {
            window
                .dialog()
                .message(question)
                .title("Save CompareCraft changes")
                .parent(&window)
                .buttons(MessageDialogButtons::OkCancel)
                .blocking_show()
        })
    })
    .await
    .map_err(|_| "Could not save the changes.")?
}

#[tauri::command]
pub async fn comparison_output_path(
    window: tauri::WebviewWindow,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file) = window
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("Choose a new output file")
            .blocking_save_file()
        else {
            return Ok(None);
        };
        let path = file.into_path().map_err(|_| UNAVAILABLE)?;
        let path = destination(path.to_str().ok_or(UNAVAILABLE)?)?;
        if path.symlink_metadata().is_ok() {
            return Err("Choose a new file. Use Save to update an opened original.".into());
        }
        Ok(Some(path.to_str().ok_or(UNAVAILABLE)?.to_owned()))
    })
    .await
    .map_err(|_| "Could not choose an output file.")?
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Operation {
    Detect {
        left: String,
        right: String,
    },
    Text {
        path: String,
    },
    Info {
        path: String,
    },
    Diff {
        left: Vec<String>,
        right: Vec<String>,
        rules: diff::Rules,
    },
    Validate {
        rules: diff::Rules,
    },
    Merge {
        base: Vec<String>,
        left: Vec<String>,
        right: Vec<String>,
        rules: diff::Rules,
    },
    Hex {
        left: String,
        right: String,
        align: hex::HexAlign,
    },
    Bytes {
        path: String,
        offset: usize,
        len: usize,
    },
    Table {
        left: String,
        right: String,
        options: table::TableOptions,
    },
    Image {
        path: String,
    },
    Picture {
        left: String,
        right: String,
        options: pix::PixOptions,
    },
}

fn check_rules(rules: &diff::Rules) -> Result<(), String> {
    if serde_json::to_vec(rules).map_err(|_| LIMIT)?.len() > 32768 || rules.skew_tolerance > 10000 {
        return Err(LIMIT.into());
    }
    diff::validate_rules(rules)
}

fn image_size(bytes: &[u8]) -> Result<(u32, u32), String> {
    let (_, info) = pictures::decoder(bytes).map_err(|_| "Unsupported or oversized image.")?;
    if u64::from(info.width) * u64::from(info.height) > 8_388_608 {
        return Err(LIMIT.into());
    }
    Ok((info.width, info.height))
}

fn canvas(a: &[u8], b: &[u8], opts: &pix::PixOptions) -> Result<(), String> {
    let rotate = |(x, y), r: u8| if r % 2 == 1 { (y, x) } else { (x, y) };
    let (w, h) = rotate(image_size(a)?, opts.rotate[0]);
    let (x, y) = rotate(image_size(b)?, opts.rotate[1]);
    if opts.blend_pct > 100
        || opts.offset_x.unsigned_abs() > 4096
        || opts.offset_y.unsigned_abs() > 4096
        || u64::from(w.max(x) + opts.offset_x.unsigned_abs())
            * u64::from(h.max(y) + opts.offset_y.unsigned_abs())
            > 8_388_608
    {
        return Err(LIMIT.into());
    }
    Ok(())
}

fn check_table(
    left: &str,
    a: &[u8],
    right: &str,
    b: &[u8],
    opts: &table::TableOptions,
) -> Result<(), String> {
    if opts.keys.len() > 64
        || opts.unimportant.len() > 64
        || opts.keys.iter().chain(&opts.unimportant).any(|i| *i >= 64)
        || opts.delimiter.chars().count() > 1
    {
        return Err("Invalid table options.".into());
    }
    inspect_table(left, a, opts)
        .and_then(|_| inspect_table(right, b, opts))
        .map_err(|_| LIMIT)?;
    Ok(())
}

fn response(data: &impl Serialize) -> Result<tauri::ipc::Response, String> {
    let json = serde_json::to_string(data).map_err(|_| LIMIT)?;
    if json.len() > 8 * 1024 * 1024 {
        return Err(LIMIT.into());
    }
    Ok(tauri::ipc::Response::new(json))
}

fn compute(op: Operation, limits: TextLimits) -> Result<tauri::ipc::Response, String> {
    match op {
        Operation::Detect { left, right } => {
            response(&super::common_mode(probe(&left)?.0, probe(&right)?.0))
        }
        Operation::Text { path } => {
            let file = load_with_limits(&path, limits)?;
            // A Windows-1252 source can expand threefold in UTF-8, plus JSON escaping.
            let json = serde_json::to_string(&file).map_err(|_| LIMIT)?;
            if json.len() > 32 * 1024 * 1024 {
                return Err("Decoded text exceeds the 32 MiB transfer limit.".into());
            }
            Ok(tauri::ipc::Response::new(json))
        }
        Operation::Info { path } => {
            let (kind, size) = probe(&path)?;
            response(
                &serde_json::json!({"path":path,"exists":true,"isDir":false,"size":size,"modified":null,"kind":kind}),
            )
        }
        Operation::Diff { left, right, rules } => {
            validate_lines(&left, limits)?;
            validate_lines(&right, limits)?;
            check_rules(&rules)?;
            response(&diff::diff_lines(&left, &right, &rules)?)
        }
        Operation::Validate { rules } => {
            check_rules(&rules)?;
            response(&())
        }
        Operation::Merge {
            base,
            left,
            right,
            rules,
        } => {
            for lines in [&base, &left, &right] {
                validate_lines(lines, limits)?;
            }
            check_rules(&rules)?;
            response(&merge::merge3(&base, &left, &right, &rules))
        }
        Operation::Hex { left, right, align } => response(&hex::align_data(
            &read(&left, false)?.1,
            &read(&right, false)?.1,
            align,
        )),
        Operation::Bytes { path, offset, len } => {
            let (_, bytes) = read(&path, false)?;
            if offset > bytes.len() || len > 65536 {
                return Err(LIMIT.into());
            }
            response(&BASE64.encode(&bytes[offset..bytes.len().min(offset + len)]))
        }
        Operation::Table {
            left,
            right,
            options,
        } => {
            let (_, a) = read(&left, false)?;
            let (_, b) = read(&right, false)?;
            check_table(&left, &a, &right, &b, &options)?;
            response(&table::compare_table_data(&left, &a, &right, &b, &options))
        }
        Operation::Image { path } => {
            let (_, bytes) = read(&path, true)?;
            image_size(&bytes)?;
            response(
                &serde_json::json!({"size":bytes.len(),"url":pix::pix_image_data(&path,&bytes)?}),
            )
        }
        Operation::Picture {
            left,
            right,
            options,
        } => {
            let (_, a) = read(&left, true)?;
            let (_, b) = read(&right, true)?;
            canvas(&a, &b, &options)?;
            response(&pix::pix_compare_data(
                pix::PictureInput {
                    name: &left,
                    bytes: &a,
                    data: None,
                },
                pix::PictureInput {
                    name: &right,
                    bytes: &b,
                    data: None,
                },
                &options,
            )?)
        }
    }
}

static WORKER: Mutex<()> = Mutex::new(());

#[tauri::command]
pub async fn comparison_desktop_view(
    operation: Operation,
    text_limits: TextLimits,
) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _worker = WORKER
            .lock()
            .map_err(|_| "Comparison worker unavailable.")?;
        compute(operation, text_limits)
    })
    .await
    .map_err(|_| "Could not run the comparison.")?
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PairReport {
    kind: String,
    left: String,
    right: String,
    #[serde(default)]
    view: report::ViewState,
}

fn render_report(
    mut pair: PairReport,
    spec: report::DialogSpec,
    limits: TextLimits,
) -> Result<(String, &'static str), String> {
    let mut spec = spec.into_spec();
    let html = spec.html();
    let valid_layout = match spec.layout.as_str() {
        "side-by-side" | "summary" => true,
        "interleaved" => pair.kind != "picture",
        "patch" | "statistics" | "xml" => pair.kind == "text" && !html,
        _ => false,
    };
    if !valid_layout
        || spec.css.is_some()
        || spec
            .title
            .as_ref()
            .is_some_and(|s| s.len() > 512 || s.chars().any(char::is_control))
        || spec.output_options.len() > 2
        || spec.output_options.iter().any(|s| {
            !matches!(
                s.as_str(),
                "html-color" | "html-mono" | "wrap-word" | "wrap-character" | "wrap-none"
            )
        })
        || spec.options.len() > 10
        || spec.options.iter().any(|s| {
            !matches!(
                s.as_str(),
                "display-context"
                    | "display-all"
                    | "display-matches"
                    | "display-mismatches"
                    | "display-none"
                    | "ignore-unimportant"
                    | "line-numbers"
                    | "strikeout-left-diffs"
                    | "strikeout-right-diffs"
                    | "patch-context"
                    | "patch-unified"
            )
        })
    {
        return Err("Unsupported desktop report options.".into());
    }
    let input = |path: &str| {
        if pair.kind == "text" {
            limits.read(path)
        } else {
            read(path, pair.kind == "picture")
        }
    };
    let (l, a) = input(&pair.left)?;
    let (r, b) = input(&pair.right)?;
    match pair.kind.as_str() {
        "text" => {
            for bytes in [&a, &b] {
                limits.decode(bytes)?;
            }
            if let Some(rules) = &pair.view.rules {
                check_rules(rules)?;
            }
            pair.view.left = None;
            pair.view.right = None;
        }
        "table" => check_table(
            &pair.left,
            &a,
            &pair.right,
            &b,
            pair.view.table.get_or_insert_default(),
        )?,
        "picture" => canvas(&a, &b, &pix::PixOptions::default())?,
        "hex" => {}
        _ => return Err("Only file-pair reports are supported.".into()),
    }
    let supplied = |source: Source, data| report::SuppliedFile {
        data,
        modified: source
            .modified
            .duration_since(std::time::UNIX_EPOCH)
            .ok()
            .map(|v| v.as_millis() as i64),
    };
    let files = [
        (pair.left.clone(), supplied(l, a)),
        (pair.right.clone(), supplied(r, b)),
    ]
    .into_iter()
    .collect();
    let request = report::Request::Pair {
        kind: pair.kind,
        left: pair.left,
        right: pair.right,
        view: pair.view,
    };
    // CompareCraft inserts the document title verbatim in its HTML head.
    if html {
        spec.title = spec.title.map(|s| {
            s.replace('&', "&amp;")
                .replace('<', "&lt;")
                .replace('>', "&gt;")
        });
    }
    let output = report::with_files(files, || report::make(request, &spec))?;
    let (content, ext) = if html {
        let content = report::inline_files(&output);
        if !content.contains("<head>") {
            return Err("Unexpected report document.".into());
        }
        let head = r#"<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">"#;
        (content.replacen("<head>", head, 1), "html")
    } else {
        (
            output.content,
            match spec.layout.as_str() {
                "patch" => "diff",
                "xml" => "xml",
                _ => "txt",
            },
        )
    };
    if content.len() > 8 * 1024 * 1024 {
        return Err("Desktop report exceeds 8 MiB. Try Summary.".into());
    }
    Ok((content, ext))
}

#[tauri::command]
pub async fn comparison_desktop_report(
    window: tauri::WebviewWindow,
    pair: PairReport,
    spec: report::DialogSpec,
    save: bool,
    text_limits: TextLimits,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (content, ext) = {
            let _worker = WORKER.lock().map_err(|_| "Report worker unavailable.")?;
            render_report(pair, spec, text_limits)?
        };
        if save {
            let saved = exports::save_export(&window, "CompareCraft report", ext, &content)?;
            Ok(saved.then(String::new))
        } else {
            Ok(Some(content))
        }
    })
    .await
    .map_err(|_| "Could not generate the report.")?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desktop_text_does_not_require_a_simplified_snapshot() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("large.txt");
        let name = path.to_str().unwrap();
        let data: String = (0..5000)
            .map(|i| format!("Line {i}: a fairly ordinary comparison record for this test\n"))
            .collect();
        fs::write(&path, &data).unwrap();
        let limits = TextLimits {
            file_kib: 2048,
            lines: 25000,
        };
        assert!(matches!(
            Source::open(name),
            Err(super::super::CompareError::TooLarge)
        ));
        assert!(matches!(
            probe(name).unwrap().0,
            super::super::ViewMode::Text
        ));
        let loaded = load_with_limits(name, limits).unwrap();
        assert_eq!(loaded.file.lines.len(), 5000);
        assert!(loaded.file.lines.last().unwrap().starts_with("Line 4999:"));
        let mut changed = loaded.file.lines.clone();
        changed[4999] = "Last line changed".into();
        assert!(compute(
            Operation::Diff {
                left: loaded.file.lines,
                right: changed.clone(),
                rules: diff::Rules::default()
            },
            limits
        )
        .is_ok());
        assert!(load_with_limits(
            name,
            TextLimits {
                lines: 4999,
                ..limits
            }
        )
        .err()
        .unwrap()
        .contains("4999 lines"));
        assert!(load_with_limits(
            name,
            TextLimits {
                file_kib: 128,
                ..limits
            }
        )
        .err()
        .unwrap()
        .contains("128 KiB"));
        let edit = Edit {
            path: name.into(),
            version: Some(loaded.version),
            lines: changed,
            encoding: "UTF-8".into(),
            bom: false,
            eol: "LF".into(),
            final_newline: true,
        };
        let saved = save(edit, |_| true).unwrap();
        assert_eq!(fs::read_to_string(saved.backup.unwrap()).unwrap(), data);
        assert!(fs::read_to_string(path)
            .unwrap()
            .ends_with("Last line changed\n"));
    }

    #[test]
    fn desktop_limits_enforce_real_bytes_and_logical_lines_at_the_boundary() {
        let limits = TextLimits {
            file_kib: 1,
            lines: 2,
        };
        assert!(limits.decode(&vec![b'a'; 1024]).is_ok());
        assert!(limits.decode(&vec![b'a'; 1025]).is_err());
        assert!(limits.decode(b"a\r\nb\r\n").is_ok());
        assert!(limits.decode(b"a\r\nb\rc").is_err());
        assert!(TextLimits {
            file_kib: 8193,
            ..limits
        }
        .bytes()
        .is_err());
        assert!(TextLimits {
            lines: 100001,
            ..limits
        }
        .bytes()
        .is_err());
        assert!(TextLimits { lines: 0, ..limits }.bytes().is_err());
        let max = "a\n".repeat(100_000);
        assert_eq!(
            TextLimits::MAX.decode(max.as_bytes()).unwrap().lines.len(),
            100_000
        );
        assert!(TextLimits::MAX
            .decode(format!("{max}x").as_bytes())
            .is_err());
    }

    #[test]
    fn detection_never_requires_a_full_read_above_the_hard_limit() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("oversized.txt");
        let name = path.to_str().unwrap();
        let size = TextLimits::MAX.bytes().unwrap();
        let mut file = fs::File::create(&path).unwrap();
        let row = format!("{}\n", "x".repeat(1023));
        file.write_all(row.repeat(size / 1024).as_bytes()).unwrap();
        assert_eq!(load_text(name).unwrap().file.size, size as u64);
        file.write_all(b"x").unwrap();
        assert!(matches!(
            probe(name).unwrap().0,
            super::super::ViewMode::Text
        ));
        assert!(load_text(name).err().unwrap().contains("8192 KiB"));
    }

    #[test]
    fn desktop_reports_use_the_real_engine_with_inert_markup_and_unified_patches() {
        let dir = tempfile::tempdir().unwrap();
        let left = dir.path().join("a.txt");
        let right = dir.path().join("b.txt");
        fs::write(&left, "one\n<script>unsafe()</script>\n").unwrap();
        fs::write(&right, "one\nchanged\n").unwrap();
        let render = |layout: &str, output_options: Vec<String>| {
            render_report(
                PairReport {
                    kind: "text".into(),
                    left: left.to_str().unwrap().into(),
                    right: right.to_str().unwrap().into(),
                    view: Default::default(),
                },
                report::DialogSpec {
                    layout: layout.into(),
                    options: vec!["patch-unified".into()],
                    title: Some("</title><script>bad</script>".into()),
                    output_options,
                    css: None,
                },
                TextLimits::MAX,
            )
        };
        let (html, ext) = render("side-by-side", vec!["html-color".into()]).unwrap();
        assert_eq!(ext, "html");
        assert!(html.contains("<table") && html.contains("<style>") && !html.contains("<script>"));
        let (patch, ext) = render("patch", vec![]).unwrap();
        assert_eq!(ext, "diff");
        assert!(patch.contains("@@") && patch.contains("+changed"));
        assert!(render("summary", vec!["html-custom".into()]).is_err());
    }

    #[test]
    fn original_requires_exact_version_and_creates_an_independent_backup() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("a.txt");
        let original = b"\xef\xbb\xbfhello\r\n";
        fs::write(&file, original).unwrap();
        let path = file.to_str().unwrap();
        let mut change = Edit {
            path: path.into(),
            version: Some(load_text(path).unwrap().version),
            lines: vec!["world".into()],
            encoding: "UTF-8".into(),
            bom: true,
            eol: "CRLF".into(),
            final_newline: true,
        };
        assert!(save(change.clone(), |_| false).is_err());
        assert_eq!(fs::read(&file).unwrap(), original);
        fs::write(&file, b"\xef\xbb\xbfother\r\n").unwrap();
        assert!(save(change.clone(), |_| true).is_err());
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
        fs::write(&file, original).unwrap();
        change.version = Some(load_text(path).unwrap().version);
        let saved = save(change.clone(), |_| true).unwrap();
        assert_eq!(fs::read(&file).unwrap(), b"\xef\xbb\xbfworld\r\n");
        assert_eq!(fs::read(saved.backup.unwrap()).unwrap(), original);
        assert!(save(change.clone(), |_| true).is_err());
        change.version = None;
        assert!(save(change.clone(), |_| true).is_err());
        change.path = dir.path().join("new.txt").to_str().unwrap().into();
        assert!(save(change, |_| true).is_ok());
    }

    #[test]
    fn rejects_changes_during_confirmation_and_lossy_replacement() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("a.txt");
        fs::write(&file, b"one\n").unwrap();
        let path = file.to_str().unwrap();
        let mut edit = Edit {
            path: path.into(),
            lines: vec!["two".into()],
            version: Some(load_text(path).unwrap().version),
            encoding: "UTF-8".into(),
            bom: false,
            eol: "LF".into(),
            final_newline: true,
        };
        assert!(save(edit.clone(), |_| {
            fs::write(&file, "three\n").unwrap();
            true
        })
        .is_err());
        assert_eq!(fs::read(&file).unwrap(), b"three\n");
        fs::write(&file, b"a\r\nb\n").unwrap();
        edit.version = Some(load_text(path).unwrap().version);
        assert!(save(edit, |_| true).is_err());
        assert_eq!(fs::read(&file).unwrap(), b"a\r\nb\n");
    }
}
