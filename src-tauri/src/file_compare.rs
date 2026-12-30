//! Read-only CompareCraft adapter. File access and resource limits belong to Tycho.
pub(crate) mod desktop;
pub(crate) mod exports;
mod pictures;

use crate::folder_compare::{canonical_file, validate_comparison_id};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use comparecraft_lib::{diff, fileio, hex, table};
use serde::{Deserialize, Serialize};
use std::{
    fs::{self, File},
    io::Read,
    path::{Component, Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::SystemTime,
};

const MAX_BYTES: usize = 128 * 1024;
const MAX_LINES: usize = 2_000;
const MAX_LINE_BYTES: usize = 8_192;
const MAX_SPANS: usize = 32_768;
const MAX_RESULT_BYTES: usize = 1024 * 1024;
const MAX_TABLE_ROWS: usize = 2_000;
const MAX_TABLE_COLUMNS: usize = 64;
const MAX_TABLE_CELLS: usize = 32_768;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum CompareError {
    InvalidRequest,
    InvalidKeys,
    InvalidPatch,
    UnsupportedPicture,
    Unavailable,
    Unsupported,
    Changed,
    TooLarge,
    Busy,
    Cancelled,
    Engine,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
enum TextRules {
    Standard,
    Strict,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ViewMode {
    Auto,
    Text,
    Hex,
    Table,
    Picture,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
enum TableDelimiter {
    Auto,
    Comma,
    Tab,
    Semicolon,
    Pipe,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TableSettings {
    delimiter: TableDelimiter,
    header: bool,
    keys: Vec<usize>,
}

impl Default for TableSettings {
    fn default() -> Self {
        Self {
            delimiter: TableDelimiter::Auto,
            header: false,
            keys: vec![0],
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct VisualComparisonRequest {
    comparison_id: String,
    left_path: String,
    right_path: String,
    rules: TextRules,
    mode: ViewMode,
    align: hex::HexAlign,
    #[serde(default)]
    table: TableSettings,
}

#[derive(Serialize)]
#[serde(tag = "kind", content = "result", rename_all = "camelCase")]
enum VisualComparison {
    Text(TextComparison),
    Hex(HexComparison),
    Table(TableComparison),
    Picture(pictures::Comparison),
    Patch(TextSide),
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TableComparison {
    byte_identical: bool,
    lossy: bool,
    data: table::TableResult,
    right_header: Vec<String>,
    right_delimiter: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HexComparison {
    byte_identical: bool,
    left_base64: String,
    right_base64: String,
    alignment: hex::HexAlignment,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TextSide {
    lines: Vec<String>,
    encoding: String,
    bom: bool,
    eol: String,
    final_newline: bool,
    lossy: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TextComparison {
    left: TextSide,
    right: TextSide,
    byte_identical: bool,
    diff: diff::DiffResult,
}

fn decode(bytes: &[u8]) -> Result<TextSide, CompareError> {
    decode_bounded(bytes, MAX_BYTES, MAX_LINES)
}

fn decode_bounded(
    bytes: &[u8],
    max_bytes: usize,
    max_lines: usize,
) -> Result<TextSide, CompareError> {
    if bytes.len() > max_bytes {
        return Err(CompareError::TooLarge);
    }
    if fileio::looks_binary(bytes) {
        return Err(CompareError::Unsupported);
    }
    let (text, encoding, bom) = fileio::decode(bytes);
    if text.contains('\0') {
        return Err(CompareError::Unsupported);
    }
    // Count before allocating a String per line. Treat CRLF as one terminator.
    for (index, line) in text
        .replace("\r\n", "\n")
        .split_inclusive(['\r', '\n'])
        .enumerate()
    {
        if index >= max_lines || line.trim_end_matches(['\r', '\n']).len() > MAX_LINE_BYTES {
            return Err(CompareError::TooLarge);
        }
    }
    let lossy = fileio::encode(&text, &encoding, bom) != bytes;
    let (lines, eol, final_newline) = fileio::split_lines(&text);
    Ok(TextSide {
        lines,
        encoding,
        bom,
        eol,
        final_newline,
        lossy,
    })
}

fn compare_text(
    left: &[u8],
    right: &[u8],
    mode: TextRules,
) -> Result<TextComparison, CompareError> {
    let byte_identical = left == right;
    let left = decode(left)?;
    let right = decode(right)?;
    let mut rules = diff::Rules::default();
    if matches!(mode, TextRules::Strict) {
        rules.ignore_case = false;
        rules.ignore_leading_ws = false;
        rules.ignore_trailing_ws = false;
        rules.ignore_embedded_ws = false;
        rules.ignore_blank_lines = false;
        rules.algorithm = "patience".into();
    }
    let diff =
        diff::diff_lines(&left.lines, &right.lines, &rules).map_err(|_| CompareError::Engine)?;
    if diff
        .rows
        .iter()
        .map(|row| row.ls.len() + row.rs.len())
        .sum::<usize>()
        > MAX_SPANS
    {
        return Err(CompareError::TooLarge);
    }
    Ok(TextComparison {
        left,
        right,
        byte_identical,
        diff,
    })
}

struct Source {
    path: PathBuf,
    identity: String,
    size: u64,
    modified: SystemTime,
}

impl Source {
    fn open(input: &str) -> Result<Self, CompareError> {
        Self::open_bounded(input, MAX_BYTES)
    }

    fn open_bounded(input: &str, max: usize) -> Result<Self, CompareError> {
        let path = Path::new(input);
        if !crate::process_execution::local_absolute(path)
            || input.contains('\0')
            || path.components().any(|c| c == Component::ParentDir)
        {
            return Err(CompareError::InvalidRequest);
        }
        let path = canonical_file(input).map_err(|_| CompareError::Unavailable)?;
        if !crate::process_execution::local_absolute(&path) {
            return Err(CompareError::InvalidRequest);
        }
        let metadata = fs::metadata(&path).map_err(|_| CompareError::Unavailable)?;
        if metadata.len() > max as u64 {
            return Err(CompareError::TooLarge);
        }
        Ok(Self {
            identity: crate::file_identity(&path).map_err(|_| CompareError::Unavailable)?,
            path,
            size: metadata.len(),
            modified: metadata.modified().map_err(|_| CompareError::Unavailable)?,
        })
    }

    fn verify(&self) -> Result<(), CompareError> {
        let metadata = fs::metadata(&self.path).map_err(|_| CompareError::Changed)?;
        if !metadata.is_file()
            || metadata.len() != self.size
            || metadata.modified().ok() != Some(self.modified)
            || crate::file_identity(&self.path).map_err(|_| CompareError::Changed)? != self.identity
        {
            return Err(CompareError::Changed);
        }
        Ok(())
    }

    fn read(&self, cancel: &AtomicBool) -> Result<Vec<u8>, CompareError> {
        self.read_checked(cancel, self.size > MAX_BYTES as u64)
    }

    fn read_checked(
        &self,
        cancel: &AtomicBool,
        mut check_format: bool,
    ) -> Result<Vec<u8>, CompareError> {
        check_cancel(cancel)?;
        let mut file = self.verified_file()?.take(self.size + 1);
        let mut bytes = Vec::with_capacity((self.size as usize).min(MAX_BYTES));
        let mut chunk = [0; 16 * 1024];
        loop {
            check_cancel(cancel)?;
            let n = match file.read(&mut chunk) {
                Err(error) if error.kind() == std::io::ErrorKind::Interrupted => continue,
                Err(_) => return Err(CompareError::Unavailable),
                Ok(n) => n,
            };
            if n == 0 {
                break;
            }
            bytes.extend_from_slice(&chunk[..n]);
            // Auto may exceed the normal input limit only for recognized picture data.
            if check_format && bytes.len() >= 32 {
                if !pictures::supported(&bytes) {
                    return Err(CompareError::TooLarge);
                }
                check_format = false;
            }
        }
        if bytes.len() as u64 != self.size {
            return Err(CompareError::Changed);
        }
        Ok(bytes)
    }

    fn verified_file(&self) -> Result<File, CompareError> {
        self.verify()?;
        let file = File::open(&self.path).map_err(|_| CompareError::Unavailable)?;
        let metadata = file.metadata().map_err(|_| CompareError::Unavailable)?;
        if !metadata.is_file()
            || metadata.len() != self.size
            || metadata.modified().ok() != Some(self.modified)
        {
            return Err(CompareError::Changed);
        }
        Ok(file)
    }

    fn probe(&self) -> Result<ViewMode, CompareError> {
        // Format detection must not require a complete, serializable viewer snapshot.
        let mut head = vec![0; self.size.min(MAX_BYTES as u64) as usize];
        self.verified_file()?
            .read_exact(&mut head)
            .map_err(|_| CompareError::Changed)?;
        self.verify()?;
        Ok(detected_mode(&self.path.to_string_lossy(), &head))
    }
}

fn check_cancel(cancel: &AtomicBool) -> Result<(), CompareError> {
    if cancel.load(Ordering::Acquire) {
        Err(CompareError::Cancelled)
    } else {
        Ok(())
    }
}

struct TableShape {
    delimiter: char,
    header: Vec<String>,
    columns: usize,
    lossy: bool,
}

// The engine's comparison returns only one header and delimiter. Inspect each bounded
// input with its own parser before alignment so neither side's metadata is lost.
fn inspect_table(
    name: &str,
    bytes: &[u8],
    options: &table::TableOptions,
) -> Result<TableShape, CompareError> {
    let (text, encoding, bom) = fileio::decode(bytes);
    if text.contains('\0') {
        return Err(CompareError::Unsupported);
    }
    let delimiter = options
        .delimiter
        .chars()
        .next()
        .unwrap_or_else(|| table::detect_delimiter(name, &text));
    let rows = table::parse_csv(&text, delimiter);
    if rows.len() > MAX_TABLE_ROWS || rows.iter().map(Vec::len).sum::<usize>() > MAX_TABLE_CELLS {
        return Err(CompareError::TooLarge);
    }
    let columns = rows.iter().map(Vec::len).max().unwrap_or(0);
    if columns > MAX_TABLE_COLUMNS
        || rows
            .iter()
            .flatten()
            .any(|cell| cell.len() > MAX_LINE_BYTES)
    {
        return Err(CompareError::TooLarge);
    }
    let header = if options.header {
        rows.into_iter().next().unwrap_or_default()
    } else {
        Vec::new()
    };
    Ok(TableShape {
        delimiter,
        header,
        columns,
        lossy: fileio::encode(&text, &encoding, bom) != bytes,
    })
}

fn compare_table(
    (left_name, left): (&str, &[u8]),
    (right_name, right): (&str, &[u8]),
    settings: &TableSettings,
) -> Result<TableComparison, CompareError> {
    if settings.keys.len() > MAX_TABLE_COLUMNS || settings.keys.windows(2).any(|w| w[0] >= w[1]) {
        return Err(CompareError::InvalidKeys);
    }
    let options = table::TableOptions {
        delimiter: match settings.delimiter {
            TableDelimiter::Auto => "",
            TableDelimiter::Comma => ",",
            TableDelimiter::Tab => "\t",
            TableDelimiter::Semicolon => ";",
            TableDelimiter::Pipe => "|",
        }
        .into(),
        header: settings.header,
        keys: settings.keys.clone(),
        ..Default::default()
    };
    let a = inspect_table(left_name, left, &options)?;
    let b = inspect_table(right_name, right, &options)?;
    let columns = a.columns.max(b.columns);
    if options.keys.iter().any(|key| *key >= columns.max(1)) {
        return Err(CompareError::InvalidKeys);
    }
    let mut data = table::compare_table_data(left_name, left, right_name, right, &options);
    data.header = a.header;
    data.columns = columns;
    Ok(TableComparison {
        byte_identical: left == right,
        lossy: a.lossy || b.lossy,
        data,
        right_header: b.header,
        right_delimiter: b.delimiter.to_string(),
    })
}

fn detected_mode(name: &str, data: &[u8]) -> ViewMode {
    if pictures::supported(data) {
        return ViewMode::Picture;
    }
    if !data.starts_with(&[0xff, 0xfe]) && !data.starts_with(&[0xfe, 0xff]) && data.contains(&0) {
        return ViewMode::Hex;
    }
    match fileio::kind_of(name, data).as_str() {
        "hex" => ViewMode::Hex,
        "picture" if !name.to_ascii_lowercase().ends_with(".svg") => ViewMode::Hex,
        "table" => ViewMode::Table,
        _ => ViewMode::Text,
    }
}

fn common_mode(left: ViewMode, right: ViewMode) -> ViewMode {
    match (left, right) {
        (ViewMode::Picture, ViewMode::Picture) => ViewMode::Picture,
        (ViewMode::Hex | ViewMode::Picture, _) | (_, ViewMode::Hex | ViewMode::Picture) => {
            ViewMode::Hex
        }
        (ViewMode::Table, ViewMode::Table) => ViewMode::Table,
        _ => ViewMode::Text,
    }
}

fn compare_data(
    (left_name, left): (&str, &[u8]),
    (right_name, right): (&str, &[u8]),
    mode: ViewMode,
    rules: TextRules,
    align: hex::HexAlign,
    settings: &TableSettings,
) -> Result<VisualComparison, CompareError> {
    // Inspect both sides before applying text-only limits, including for mixed pairs.
    let resolved = match mode {
        ViewMode::Auto => common_mode(
            detected_mode(left_name, left),
            detected_mode(right_name, right),
        ),
        explicit => explicit,
    };
    if matches!(resolved, ViewMode::Picture) {
        return pictures::compare(left, right).map(VisualComparison::Picture);
    }
    if left.len().max(right.len()) > MAX_BYTES {
        return Err(CompareError::TooLarge);
    }
    if !matches!(resolved, ViewMode::Hex) {
        let result = if matches!(resolved, ViewMode::Table) {
            compare_table((left_name, left), (right_name, right), settings)
                .map(VisualComparison::Table)
        } else {
            compare_text(left, right, rules).map(VisualComparison::Text)
        };
        match result {
            Ok(result) => return Ok(result),
            Err(CompareError::Unsupported) if matches!(mode, ViewMode::Auto) => {}
            Err(error) => return Err(error),
        }
    }
    // Render bytes from the same verified snapshot as the map, even after a window move.
    Ok(VisualComparison::Hex(HexComparison {
        byte_identical: left == right,
        alignment: hex::align_data(left, right, align),
        left_base64: BASE64.encode(left),
        right_base64: BASE64.encode(right),
    }))
}

fn compare_pair(
    left: &Source,
    right: &Source,
    mode: ViewMode,
    rules: TextRules,
    align: hex::HexAlign,
    settings: &TableSettings,
    cancel: &AtomicBool,
) -> Result<VisualComparison, CompareError> {
    let a = left.read(cancel)?;
    let b = right.read(cancel)?;
    check_cancel(cancel)?;
    let result = compare_data(
        (&left.path.to_string_lossy(), &a),
        (&right.path.to_string_lossy(), &b),
        mode,
        rules,
        align,
        settings,
    )?;
    check_cancel(cancel)?;
    left.verify()?;
    right.verify()?;
    Ok(result)
}

// Keep the slot occupied until the non-interruptible engine call actually returns.
#[derive(Default)]
pub struct VisualCompareState(Mutex<Option<(String, Arc<AtomicBool>)>>);

impl VisualCompareState {
    fn start(&self, id: String) -> Result<Arc<AtomicBool>, CompareError> {
        validate_comparison_id(&id).map_err(|_| CompareError::InvalidRequest)?;
        let mut active = self.0.lock().map_err(|_| CompareError::Engine)?;
        if active.is_some() {
            return Err(CompareError::Busy);
        }
        let cancel = Arc::new(AtomicBool::new(false));
        *active = Some((id, cancel.clone()));
        Ok(cancel)
    }

    fn cancel(&self, id: &str) -> Result<bool, CompareError> {
        validate_comparison_id(id).map_err(|_| CompareError::InvalidRequest)?;
        let active = self.0.lock().map_err(|_| CompareError::Engine)?;
        if let Some((current, cancel)) = active.as_ref() {
            if current == id {
                cancel.store(true, Ordering::Release);
                return Ok(true);
            }
        }
        Ok(false)
    }
}

fn serialize_result(result: &impl Serialize) -> Result<String, CompareError> {
    let json = serde_json::to_string(result).map_err(|_| CompareError::Engine)?;
    if json.len() > MAX_RESULT_BYTES {
        return Err(CompareError::TooLarge);
    }
    Ok(json)
}

#[tauri::command]
pub async fn compare_visual_files(
    state: tauri::State<'_, VisualCompareState>,
    request: VisualComparisonRequest,
) -> Result<tauri::ipc::Response, CompareError> {
    run_visual(&state, request.comparison_id, move |cancel| {
        let max = if matches!(request.mode, ViewMode::Auto | ViewMode::Picture) {
            pictures::MAX_SOURCE
        } else {
            MAX_BYTES
        };
        let left = Source::open_bounded(&request.left_path, max)?;
        let right = Source::open_bounded(&request.right_path, max)?;
        compare_pair(
            &left,
            &right,
            request.mode,
            request.rules,
            request.align,
            &request.table,
            cancel,
        )
    })
    .await
}

fn read_patch(path: &str, cancel: &AtomicBool) -> Result<TextSide, CompareError> {
    if !Path::new(path)
        .extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("diff") || ext.eq_ignore_ascii_case("patch"))
    {
        return Err(CompareError::InvalidPatch);
    }
    let file = Source::open(path)?;
    let bytes = file.read(cancel)?;
    let text = decode(&bytes).map_err(|error| match error {
        CompareError::Unsupported => CompareError::InvalidPatch,
        other => other,
    })?;
    file.verify()?;
    Ok(text)
}

#[tauri::command]
pub async fn view_patch_file(
    state: tauri::State<'_, VisualCompareState>,
    comparison_id: String,
    path: String,
) -> Result<tauri::ipc::Response, CompareError> {
    run_visual(&state, comparison_id, move |cancel| {
        read_patch(&path, cancel).map(VisualComparison::Patch)
    })
    .await
}

async fn run_visual(
    state: &VisualCompareState,
    comparison_id: String,
    work: impl FnOnce(&AtomicBool) -> Result<VisualComparison, CompareError> + Send + 'static,
) -> Result<tauri::ipc::Response, CompareError> {
    let cancel = state.start(comparison_id)?;
    let result = tauri::async_runtime::spawn_blocking(move || {
        let result = work(&cancel)?;
        check_cancel(&cancel)?;
        serialize_result(&result)
    })
    .await;
    let (_, cancel) = state
        .0
        .lock()
        .map_err(|_| CompareError::Engine)?
        .take()
        .ok_or(CompareError::Engine)?;
    check_cancel(&cancel)?;
    // Tauri treats a String response body as already serialized JSON.
    Ok(tauri::ipc::Response::new(
        result.map_err(|_| CompareError::Engine)??,
    ))
}

#[tauri::command]
pub fn cancel_visual_comparison(
    state: tauri::State<'_, VisualCompareState>,
    comparison_id: String,
) -> Result<bool, CompareError> {
    state.cancel(&comparison_id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn auto_routes_raster_pairs_by_content_without_changing_mixed_or_hex_pairs() {
        let bytes = comparecraft_lib::pix::encode_png(1, 1, &[1, 2, 3, 255]).unwrap();
        let compare = |mode, right: &[u8]| {
            compare_data(
                ("a.bin", &bytes),
                ("b.bin", right),
                mode,
                TextRules::Standard,
                hex::HexAlign::Complete,
                &TableSettings::default(),
            )
        };
        assert!(matches!(
            compare(ViewMode::Auto, &bytes),
            Ok(VisualComparison::Picture(_))
        ));
        assert!(matches!(
            compare(ViewMode::Auto, b"not an image"),
            Ok(VisualComparison::Hex(_))
        ));
        assert!(matches!(
            compare(ViewMode::Hex, &bytes),
            Ok(VisualComparison::Hex(_))
        ));
        assert!(matches!(
            compare(ViewMode::Picture, b"<svg/>"),
            Err(CompareError::UnsupportedPicture)
        ));
    }

    #[test]
    fn patch_preview_reads_only_a_single_bounded_local_patch() {
        let dir = std::env::temp_dir().join(format!("tycho-patch-{}", uuid::Uuid::new_v4()));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("changes.DIFF");
        let read = || read_patch(path.to_str().unwrap(), &AtomicBool::new(false));
        let patch = b"--- a/old\n+++ b/new\n@@ -1 +1 @@\n-before\n+after\n";
        fs::write(&path, patch).unwrap();
        assert_eq!(read().unwrap().lines[4], "+after");
        assert_eq!(fs::read(&path).unwrap(), patch);
        assert!(matches!(
            read_patch("notes.txt", &AtomicBool::new(false)),
            Err(CompareError::InvalidPatch)
        ));
        fs::write(&path, b"\x00\x01").unwrap();
        assert!(matches!(read(), Err(CompareError::InvalidPatch)));
        fs::write(&path, vec![b'a'; MAX_BYTES + 1]).unwrap();
        assert!(matches!(read(), Err(CompareError::TooLarge)));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn tables_detect_each_delimiter_and_keep_headers_and_quoted_records() {
        let settings = TableSettings {
            header: true,
            ..TableSettings::default()
        };
        let left = b"id,name,qty\r\n2,\"apple, \"\"red\"\"\r\nlarge\",5\r\n1,pear,1.0\r\n3,fig,9";
        let right =
            b"id\tname\tcount\n1\tpear\t1\n2\t\"apple, \"\"red\"\"\r\nlarge\"\t7\n4\tplum\t2";
        let VisualComparison::Table(result) = compare_data(
            ("before.CSV", left),
            ("after.tsv", right),
            ViewMode::Auto,
            TextRules::Standard,
            hex::HexAlign::Complete,
            &settings,
        )
        .unwrap() else {
            panic!("expected table")
        };
        assert!(!result.byte_identical);
        assert_eq!(result.data.header, ["id", "name", "qty"]);
        assert_eq!(result.right_header, ["id", "name", "count"]);
        assert_eq!(result.data.delimiter, ",");
        assert_eq!(result.right_delimiter, "\t");
        assert_eq!(result.data.left[0][1], "apple, \"red\"\r\nlarge");
        let rows = &result.data.rows;
        assert_eq!(
            rows.iter().map(|r| r.k.as_str()).collect::<Vec<_>>(),
            ["same", "changed", "left", "right"]
        );
        assert_eq!((rows[0].l, rows[0].r), (Some(1), Some(0)));
        assert_eq!(rows[1].cells, [2]);
    }

    #[test]
    fn table_overrides_support_composite_keys_and_content_matching() {
        let first = ("a.txt", b"a;2;before\na;1;same".as_slice());
        let second = ("b.txt", b"a;1;same\na;2;after".as_slice());
        let mut options = TableSettings {
            delimiter: TableDelimiter::Semicolon,
            keys: vec![0, 1],
            header: false,
        };
        let compare = |mode, opts: &TableSettings| {
            compare_data(
                first,
                second,
                mode,
                TextRules::Standard,
                hex::HexAlign::Complete,
                opts,
            )
        };
        assert!(matches!(
            compare(ViewMode::Auto, &options),
            Ok(VisualComparison::Text(_))
        ));
        let VisualComparison::Table(result) = compare(ViewMode::Table, &options).unwrap() else {
            panic!("expected table")
        };
        assert_eq!(result.data.rows[0].k, "same");
        assert_eq!(result.data.rows[1].cells, [2]);
        options.keys.clear();
        assert!(matches!(
            compare(ViewMode::Table, &options),
            Ok(VisualComparison::Table(_))
        ));
        for keys in [vec![0, 0], vec![3], vec![usize::MAX]] {
            options.keys = keys;
            assert!(matches!(
                compare(ViewMode::Table, &options),
                Err(CompareError::InvalidKeys)
            ));
        }
    }

    #[test]
    fn binary_table_names_do_not_override_binary_detection() {
        let compare = |mode| {
            compare_data(
                ("a.csv", b"id,x"),
                ("b.tab", b"1\0x"),
                mode,
                TextRules::Standard,
                hex::HexAlign::Complete,
                &TableSettings::default(),
            )
        };
        assert!(matches!(
            compare(ViewMode::Auto),
            Ok(VisualComparison::Hex(_))
        ));
        assert!(matches!(
            compare(ViewMode::Table),
            Err(CompareError::Unsupported)
        ));
    }

    #[test]
    fn table_budgets_count_parsed_records_and_cells_not_physical_lines() {
        let validate =
            |text: &str| inspect_table("a.csv", text.as_bytes(), &table::TableOptions::default());
        assert!(validate(&"x\n".repeat(MAX_TABLE_ROWS)).is_ok());
        assert!(matches!(
            validate(&"x\n".repeat(MAX_TABLE_ROWS + 1)),
            Err(CompareError::TooLarge)
        ));
        assert!(validate(&format!("\"{}\"", "x\n".repeat(MAX_TABLE_ROWS + 1))).is_ok());
        let wide = format!("{}x\n", "x,".repeat(MAX_TABLE_COLUMNS - 1));
        assert!(validate(&wide).is_ok());
        assert!(matches!(
            validate(&format!("x,{wide}")),
            Err(CompareError::TooLarge)
        ));
        let full = wide.repeat(MAX_TABLE_CELLS / MAX_TABLE_COLUMNS);
        assert!(validate(&full).is_ok());
        assert!(matches!(
            validate(&format!("{full}x")),
            Err(CompareError::TooLarge)
        ));
        assert!(validate(&"x".repeat(MAX_LINE_BYTES)).is_ok());
        assert!(matches!(
            validate(&"x".repeat(MAX_LINE_BYTES + 1)),
            Err(CompareError::TooLarge)
        ));
    }

    #[test]
    fn a_header_only_pair_keeps_both_labels_without_inventing_data_rows() {
        let settings = TableSettings {
            header: true,
            ..Default::default()
        };
        let result =
            compare_table(("empty.csv", b""), ("head.csv", b"id,amount"), &settings).unwrap();
        assert!(result.data.header.is_empty());
        assert_eq!(result.right_header, ["id", "amount"]);
        assert_eq!(result.data.columns, 2);
        assert!(result.data.rows.is_empty());
        assert!(!result.byte_identical);
    }

    #[test]
    fn detects_both_inputs_and_preserves_text_overrides() {
        let auto = |a: &[u8], b: &[u8]| {
            compare_data(
                ("left", a),
                ("right", b),
                ViewMode::Auto,
                TextRules::Standard,
                hex::HexAlign::Complete,
                &TableSettings::default(),
            )
        };
        let binary = b"ab\0cd";
        for (a, b) in [
            (binary.as_slice(), b"abcd".as_slice()),
            (b"abcd".as_slice(), binary.as_slice()),
        ] {
            assert!(matches!(auto(a, b), Ok(VisualComparison::Hex(_))));
            assert!(matches!(
                compare_data(
                    ("left", a),
                    ("right", b),
                    ViewMode::Text,
                    TextRules::Standard,
                    hex::HexAlign::Complete,
                    &TableSettings::default(),
                ),
                Err(CompareError::Unsupported)
            ));
        }
        assert!(matches!(
            auto(b"\xff\xfeA\0", b"A"),
            Ok(VisualComparison::Text(_))
        ));
        let mut late_nul = vec![b'a'; 8193];
        late_nul.push(0);
        assert!(matches!(auto(b"", &late_nul), Ok(VisualComparison::Hex(_))));
        assert!(matches!(
            auto(&late_nul[..8193], binary),
            Ok(VisualComparison::Hex(_))
        ));
    }

    #[test]
    fn hex_preserves_raw_bytes_and_reports_aligned_gaps_in_both_directions() {
        let compare = |a: &[u8], b: &[u8], align| {
            let result = compare_data(
                ("left", a),
                ("right", b),
                ViewMode::Hex,
                TextRules::Standard,
                align,
                &TableSettings::default(),
            )
            .unwrap();
            let json = serialize_result(&result).unwrap();
            let value: serde_json::Value = serde_json::from_str(&json).unwrap();
            assert_eq!(value["kind"], "hex");
            let result = &value["result"];
            assert_eq!(
                BASE64
                    .decode(result["leftBase64"].as_str().unwrap())
                    .unwrap(),
                a
            );
            assert_eq!(
                BASE64
                    .decode(result["rightBase64"].as_str().unwrap())
                    .unwrap(),
                b
            );
            assert_eq!(result["byteIdentical"], a == b);
            result["alignment"].clone()
        };
        let left = b"abcdef";
        let right = b"abcXdef";
        let inserted = compare(left, right, hex::HexAlign::Complete);
        assert_eq!(inserted["map"], serde_json::json!([[0, 3], [2, 1], [0, 3]]));
        assert_eq!(
            compare(right, left, hex::HexAlign::Complete)["counts"],
            serde_json::json!([6, 1, 0, 0])
        );
        assert_eq!(
            compare(left, right, hex::HexAlign::None)["counts"],
            serde_json::json!([3, 0, 1, 3])
        );
        assert_eq!(
            compare(b"", b"", hex::HexAlign::Fast)["map"],
            serde_json::json!([])
        );
        assert_eq!(
            compare(b"", &[0, 255], hex::HexAlign::Complete)["rightSize"],
            2
        );
    }

    #[test]
    fn bounded_hex_never_returns_truncated_results() {
        let left = vec![0; MAX_BYTES];
        let compare = |b: &[u8]| {
            compare_data(
                ("left", &left),
                ("right", b),
                ViewMode::Hex,
                TextRules::Standard,
                hex::HexAlign::None,
                &TableSettings::default(),
            )
        };
        assert!(serialize_result(&compare(&left).unwrap()).is_ok());
        assert!(matches!(
            compare(&vec![1; MAX_BYTES + 1]),
            Err(CompareError::TooLarge)
        ));
        let alternating = [0, 1].repeat(MAX_BYTES / 2);
        assert!(matches!(
            serialize_result(&compare(&alternating).unwrap()),
            Err(CompareError::TooLarge)
        ));
    }

    #[test]
    fn separates_byte_equality_from_text_rules_and_line_endings() {
        let left = b"\xef\xbb\xbfTycho\r\n";
        let right = b"Tycho";
        let result = compare_text(left, right, TextRules::Standard).unwrap();
        assert!(!result.byte_identical);
        assert!(result.diff.identical);
        assert!(result.left.bom && result.left.final_newline);
        assert_eq!(result.left.eol, "CRLF");
        assert!(!result.right.final_newline);

        let other = b"  TYCHO  \n\n";
        let normal = compare_text(right, other, TextRules::Standard).unwrap();
        assert_eq!((normal.diff.important, normal.diff.unimportant), (0, 1));
        let strict = compare_text(right, other, TextRules::Strict).unwrap();
        assert_eq!(strict.diff.important, 1);
        assert!(
            compare_text(b"", b"", TextRules::Standard)
                .unwrap()
                .byte_identical
        );
    }

    #[test]
    fn serializes_utf16_highlights_and_warns_on_lossy_text() {
        let result = compare_text(
            "🦀 old value".as_bytes(),
            "🦀 new value".as_bytes(),
            TextRules::Standard,
        )
        .unwrap();
        let json: serde_json::Value =
            serde_json::from_str(&serialize_result(&result).unwrap()).unwrap();
        assert_eq!(json["byteIdentical"], false);
        assert_eq!(json["diff"]["rows"][0]["ls"][0][0], 3);
        assert_eq!(json["diff"]["hunks"][0]["end"], 1);
        let bad = compare_text(b"\xff\xfeA", b"", TextRules::Standard).unwrap();
        assert!(bad.left.lossy);
        assert!(!bad.right.lossy);
    }

    #[test]
    fn rejects_binary_and_limits_without_returning_partial_text() {
        assert!(matches!(
            compare_text(b"a\0b", b"", TextRules::Standard),
            Err(CompareError::Unsupported)
        ));
        for boundary in [MAX_LINES - 1, MAX_LINES, MAX_LINES + 1] {
            let data = b"a\n".repeat(boundary);
            let result = compare_text(&data, &data, TextRules::Standard);
            if boundary > MAX_LINES {
                assert!(matches!(result, Err(CompareError::TooLarge)));
            } else {
                assert_eq!(result.unwrap().diff.rows.len(), boundary);
            }
        }
        let line = vec![b'x'; MAX_LINE_BYTES + 1];
        assert!(matches!(
            compare_text(&line, b"", TextRules::Standard),
            Err(CompareError::TooLarge)
        ));
        assert!(compare_text(&line[..MAX_LINE_BYTES], b"", TextRules::Standard).is_ok());
    }

    #[test]
    fn bounds_encoded_output_and_counts_mixed_terminators() {
        let input = b"\r\n\r\n\n\r".repeat(MAX_LINES / 4);
        assert_eq!(decode(&input).unwrap().lines.len(), MAX_LINES);
        let mut bytes = vec![b'\x01'; MAX_BYTES];
        for line in bytes.chunks_mut(128) {
            line[127] = b'\n';
        }
        let result = compare_text(&bytes, &bytes, TextRules::Standard).unwrap();
        assert_eq!(serialize_result(&result), Err(CompareError::TooLarge));
        bytes.push(b'x');
        assert!(matches!(decode(&bytes), Err(CompareError::TooLarge)));
    }

    #[test]
    fn only_matching_cancellation_retires_the_result_not_the_worker() {
        let state = VisualCompareState::default();
        let cancel = state.start("active".into()).unwrap();
        assert!(!state.cancel("old").unwrap());
        assert!(check_cancel(&cancel).is_ok());
        assert!(state.cancel("active").unwrap());
        assert_eq!(check_cancel(&cancel), Err(CompareError::Cancelled));
        assert!(matches!(state.start("new".into()), Err(CompareError::Busy)));
    }

    #[test]
    fn reads_only_valid_local_pairs_and_rejects_a_replaced_source() {
        let dir = std::env::temp_dir().join(format!("tycho-diff-{}", uuid::Uuid::new_v4()));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("left.txt");
        let right = dir.join("right.txt");
        fs::write(&path, b"left").unwrap();
        fs::write(&right, b"right").unwrap();
        let left = Source::open(path.to_str().unwrap()).unwrap();
        let other = Source::open(right.to_str().unwrap()).unwrap();
        let cancel = AtomicBool::new(false);
        let compare = || {
            compare_pair(
                &left,
                &other,
                ViewMode::Auto,
                TextRules::Standard,
                hex::HexAlign::Complete,
                &TableSettings::default(),
                &cancel,
            )
        };
        let VisualComparison::Text(result) = compare().unwrap() else {
            panic!("expected text")
        };
        assert_eq!(result.left.lines, ["left"]);
        assert_eq!(result.right.lines, ["right"]);
        fs::rename(&path, dir.join("old.txt")).unwrap();
        fs::write(&path, b"same").unwrap();
        assert!(matches!(compare(), Err(CompareError::Changed)));
        assert!(Source::open(dir.to_str().unwrap()).is_err());
        assert!(Source::open("Cargo.toml").is_err());
        assert!(Source::open("sftp://host/left.txt").is_err());
        fs::write(&path, vec![b'x'; MAX_BYTES + 1]).unwrap();
        assert!(matches!(
            Source::open(path.to_str().unwrap()),
            Err(CompareError::TooLarge)
        ));
        fs::remove_dir_all(dir).unwrap();
    }
}
