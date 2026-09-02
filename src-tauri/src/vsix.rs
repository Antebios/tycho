//! Hardened `.vsix` (ZIP) extraction for the offline extension store.
//!
//! A `.vsix` is a plain ZIP archive whose payload lives under an `extension/`
//! prefix (`extension/package.json`, `extension/icons/*.svg`, ...). This module
//! extracts **only** the files Tycho can safely consume and treats the archive
//! as fully attacker-controlled: every entry is checked against path traversal
//! (zip-slip), symlink smuggling, entry-count overrun, per-entry and total
//! uncompressed size caps, and absurd compression ratios (zip bombs) before a
//! single byte reaches disk.
//!
//! Sanitising the *contents* of the extracted files (SVG/WOFF/PNG) is a
//! separate concern handled by `extensions.rs`; this module is purely the
//! transport-layer hardening.

use std::{
    fs,
    io::Read,
    path::{Component, Path, PathBuf},
};

/// Files Tycho is willing to keep from an extension. Everything else in the
/// archive (`.xml`, `.js`, `.md`, `.map`, licences, ...) is dropped on the
/// floor: declarative theme contributions only need JSON manifests plus SVG /
/// PNG artwork and optional WOFF glyph fonts.
pub const ALLOWED_EXTENSIONS: [&str; 5] = ["json", "svg", "png", "woff", "woff2"];

/// Bounds applied to every extraction. Deliberately generous for real theme
/// packs (Open VSX icon themes can declare more than 8,000 assets) yet far
/// below anything that could exhaust disk or memory.
#[derive(Debug, Clone, Copy)]
pub struct ExtractLimits {
    /// Maximum number of entries (files + directories) the archive may declare.
    pub max_entries: usize,
    /// Maximum uncompressed size of any single entry.
    pub max_entry_bytes: u64,
    /// Maximum uncompressed size of the whole archive.
    pub max_total_bytes: u64,
    /// Maximum uncompressed:compressed ratio tolerated for a single entry once
    /// it is large enough for the ratio to be meaningful.
    pub max_ratio: u64,
}

impl Default for ExtractLimits {
    fn default() -> Self {
        Self {
            max_entries: 16_000,
            max_entry_bytes: 8 * 1024 * 1024,
            max_total_bytes: 64 * 1024 * 1024,
            max_ratio: 200,
        }
    }
}

/// Below this compressed size the uncompressed:compressed ratio is noisy (a
/// 12-byte file that deflates to 3 bytes is a ratio of 4, a 40-byte SVG header
/// can look like 20:1), so the zip-bomb ratio check only engages once an entry
/// is at least this large compressed.
const RATIO_CHECK_MIN_COMPRESSED: u64 = 512;

/// The single directory prefix a spec-compliant `.vsix` nests its extension
/// payload under. Stripped on extraction so the destination matches the
/// standard VS Code *installed* layout (`package.json` at the root), which is
/// also what folder imports and `@codingame/monaco-vscode-api` expect.
const VSIX_PAYLOAD_PREFIX: &str = "extension";

/// Extract the allow-listed files from `vsix_path` into `destination`
/// (which must already exist), stripping the leading `extension/` prefix.
///
/// Returns the relative paths actually written, or the first hardening
/// violation encountered. On any error the caller is expected to discard the
/// (staging) destination directory wholesale.
pub fn extract_vsix(vsix_path: &Path, destination: &Path) -> Result<Vec<PathBuf>, String> {
    extract_vsix_with_limits(vsix_path, destination, ExtractLimits::default())
}

fn extract_vsix_with_limits(
    vsix_path: &Path,
    destination: &Path,
    limits: ExtractLimits,
) -> Result<Vec<PathBuf>, String> {
    let file =
        fs::File::open(vsix_path).map_err(|error| format!("Could not open .vsix: {error}"))?;
    let mut archive = zip::ZipArchive::new(file)
        .map_err(|error| format!("Not a valid .vsix archive: {error}"))?;

    if archive.len() > limits.max_entries {
        return Err(format!(
            "Archive declares too many entries ({}).",
            archive.len()
        ));
    }

    let mut written = Vec::new();
    let mut total_bytes: u64 = 0u64;

    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|error| format!("Could not read archive entry {index}: {error}"))?;

        // Reject symlink entries outright — following one after extraction is a
        // classic escape from the extension directory.
        if let Some(mode) = entry.unix_mode() {
            const S_IFMT: u32 = 0o170000;
            const S_IFLNK: u32 = 0o120000;
            if mode & S_IFMT == S_IFLNK {
                return Err("Archive contains a symlink entry.".to_string());
            }
        }

        if entry.is_dir() {
            continue;
        }

        // `enclosed_name` already refuses absolute paths and `..` traversal;
        // `sanitize_relative_path` re-checks defensively and strips the prefix.
        let raw_name = entry
            .enclosed_name()
            .ok_or_else(|| format!("Archive entry has an unsafe path: {}", entry.name()))?;
        let Some(relative) = payload_relative_path(&raw_name) else {
            continue;
        };

        if !has_allowed_extension(&relative) {
            continue;
        }

        let declared = entry.size();
        if declared > limits.max_entry_bytes {
            return Err(format!(
                "Archive entry '{}' is too large ({declared} bytes).",
                relative.display()
            ));
        }

        let compressed = entry.compressed_size();
        if compressed >= RATIO_CHECK_MIN_COMPRESSED
            && declared / compressed.max(1) > limits.max_ratio
        {
            return Err(format!(
                "Archive entry '{}' has a suspicious compression ratio.",
                relative.display()
            ));
        }

        // Read with a hard cap: the header-declared size can lie, so bound the
        // reader at max_entry_bytes + 1 and reject anything that overruns.
        let mut buffer = Vec::new();
        entry
            .by_ref()
            .take(limits.max_entry_bytes + 1)
            .read_to_end(&mut buffer)
            .map_err(|error| {
                format!("Could not decompress '{}': {error}", relative.display())
            })?;
        if buffer.len() as u64 > limits.max_entry_bytes {
            return Err(format!(
                "Archive entry '{}' overran its declared size.",
                relative.display()
            ));
        }

        total_bytes = total_bytes.saturating_add(buffer.len() as u64);
        if total_bytes > limits.max_total_bytes {
            return Err("Archive exceeds the total size limit.".to_string());
        }

        let target = destination.join(&relative);
        // Defence in depth: the resolved target must stay under `destination`.
        if !target.starts_with(destination) {
            return Err(format!(
                "Refusing to write outside the extension directory: {}",
                relative.display()
            ));
        }
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)
                .map_err(|error| format!("Could not create '{}': {error}", parent.display()))?;
        }
        fs::write(&target, &buffer)
            .map_err(|error| format!("Could not write '{}': {error}", relative.display()))?;
        written.push(relative);
    }

    Ok(written)
}

/// Normalise an archive-relative path and strip the leading `extension/`
/// payload prefix. Returns `None` for entries outside the payload (root-level
/// `[Content_Types].xml`, `extension.vsixmanifest`, ...) or anything whose
/// components are unsafe.
fn payload_relative_path(name: &Path) -> Option<PathBuf> {
    let mut components = Vec::new();
    for component in name.components() {
        match component {
            Component::Normal(part) => components.push(part.to_owned()),
            // Any of these on an archive path is hostile or meaningless.
            Component::ParentDir
            | Component::RootDir
            | Component::Prefix(_)
            | Component::CurDir => return None,
        }
    }
    let mut iter = components.into_iter();
    let first = iter.next()?;
    if first != VSIX_PAYLOAD_PREFIX {
        return None;
    }
    let rest: PathBuf = iter.collect();
    if rest.as_os_str().is_empty() {
        return None;
    }
    Some(rest)
}

/// True when the path's final extension is in the allow-list (case-insensitive).
pub fn has_allowed_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_ascii_lowercase())
        .is_some_and(|ext| ALLOWED_EXTENSIONS.contains(&ext.as_str()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};
    use zip::write::SimpleFileOptions;

    struct TempDir {
        path: PathBuf,
    }

    impl TempDir {
        fn new() -> Self {
            static COUNTER: AtomicU64 = AtomicU64::new(0);
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let unique = COUNTER.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!("tycho-vsix-{nanos}-{unique}"));
            fs::create_dir_all(&path).unwrap();
            Self { path }
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.path);
        }
    }

    /// Build a `.vsix` on disk from `(name, bytes)` entries and return its path
    /// (inside `dir`).
    fn write_vsix(dir: &Path, entries: &[(&str, &[u8])]) -> PathBuf {
        write_vsix_with_options(
            dir,
            entries,
            SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored),
        )
    }

    fn write_vsix_with_options(
        dir: &Path,
        entries: &[(&str, &[u8])],
        options: SimpleFileOptions,
    ) -> PathBuf {
        let path = dir.join("pack.vsix");
        let file = fs::File::create(&path).unwrap();
        let mut writer = zip::ZipWriter::new(file);
        for (name, bytes) in entries {
            writer.start_file(*name, options).unwrap();
            writer.write_all(bytes).unwrap();
        }
        writer.finish().unwrap();
        path
    }

    #[test]
    fn extracts_allowed_files_and_strips_prefix() {
        let dir = TempDir::new();
        let vsix = write_vsix(
            &dir.path,
            &[
                ("extension/package.json", b"{}"),
                ("extension/icons/file.svg", b"<svg></svg>"),
                ("[Content_Types].xml", b"<xml/>"),
                ("extension.vsixmanifest", b"<manifest/>"),
                ("extension/readme.md", b"# hi"),
            ],
        );
        let out = dir.path.join("out");
        fs::create_dir_all(&out).unwrap();

        let written = extract_vsix(&vsix, &out).unwrap();

        assert!(out.join("package.json").exists());
        assert!(out.join("icons/file.svg").exists());
        // Root-level and non-allow-listed files are dropped.
        assert!(!out.join("readme.md").exists());
        assert_eq!(written.len(), 2);
    }

    #[test]
    fn rejects_path_traversal() {
        let dir = TempDir::new();
        let vsix = write_vsix(&dir.path, &[("extension/../evil.json", b"{}")]);
        let out = dir.path.join("out");
        fs::create_dir_all(&out).unwrap();
        // `enclosed_name` collapses `extension/..` to root, so the entry is
        // simply not under the payload prefix and is skipped rather than
        // written outside the directory.
        let written = extract_vsix(&vsix, &out).unwrap();
        assert!(written.is_empty());
        assert!(!dir.path.join("evil.json").exists());
    }

    #[test]
    fn rejects_absolute_path() {
        let dir = TempDir::new();
        // Absolute-style names are rejected by enclosed_name, which makes the
        // whole extraction fail rather than silently skip — the safer outcome.
        let vsix = write_vsix(&dir.path, &[("/etc/passwd.json", b"{}")]);
        let out = dir.path.join("out");
        fs::create_dir_all(&out).unwrap();
        let error = extract_vsix(&vsix, &out).unwrap_err();
        assert!(error.contains("unsafe path"));
        assert!(!dir.path.join("etc").exists());
    }

    #[test]
    fn rejects_entry_count_overrun() {
        let dir = TempDir::new();
        let vsix = write_vsix(
            &dir.path,
            &[
                ("extension/a.json", b"{}"),
                ("extension/b.json", b"{}"),
            ],
        );
        let out = dir.path.join("out");
        fs::create_dir_all(&out).unwrap();
        let error = extract_vsix_with_limits(
            &vsix,
            &out,
            ExtractLimits {
                max_entries: 1,
                ..ExtractLimits::default()
            },
        )
        .unwrap_err();
        assert!(error.contains("too many entries"));
    }

    #[test]
    fn rejects_total_size_overrun() {
        let dir = TempDir::new();
        let payload = vec![b'a'; 768];
        let vsix = write_vsix(
            &dir.path,
            &[
                ("extension/a.json", &payload),
                ("extension/b.json", &payload),
            ],
        );
        let out = dir.path.join("out");
        fs::create_dir_all(&out).unwrap();
        let error = extract_vsix_with_limits(
            &vsix,
            &out,
            ExtractLimits {
                max_total_bytes: 1024,
                ..ExtractLimits::default()
            },
        )
        .unwrap_err();
        assert!(error.contains("total size limit"));
    }

    #[test]
    fn rejects_zip_bomb_compression_ratio() {
        let dir = TempDir::new();
        let payload = vec![b'a'; 512 * 1024];
        let vsix = write_vsix_with_options(
            &dir.path,
            &[("extension/repeated.json", &payload)],
            SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated),
        );
        let out = dir.path.join("out");
        fs::create_dir_all(&out).unwrap();
        let error = extract_vsix(&vsix, &out).unwrap_err();
        assert!(error.contains("suspicious compression ratio"));
    }

    #[test]
    fn rejects_symlink_entry() {
        let dir = TempDir::new();
        let vsix = dir.path.join("pack.vsix");
        let file = fs::File::create(&vsix).unwrap();
        let mut writer = zip::ZipWriter::new(file);
        writer
            .add_symlink(
                "extension/icons/link.svg",
                "target.svg",
                SimpleFileOptions::default()
                    .compression_method(zip::CompressionMethod::Stored),
            )
            .unwrap();
        writer.finish().unwrap();
        let out = dir.path.join("out");
        fs::create_dir_all(&out).unwrap();
        let error = extract_vsix(&vsix, &out).unwrap_err();
        assert!(error.contains("symlink"));
    }

    #[test]
    fn payload_relative_path_strips_prefix() {
        assert_eq!(
            payload_relative_path(Path::new("extension/a/b.svg")),
            Some(PathBuf::from("a/b.svg"))
        );
        assert_eq!(payload_relative_path(Path::new("other/a.svg")), None);
        assert_eq!(payload_relative_path(Path::new("extension")), None);
    }

    #[test]
    fn allow_list_is_case_insensitive() {
        assert!(has_allowed_extension(Path::new("a.SVG")));
        assert!(has_allowed_extension(Path::new("a.Woff2")));
        assert!(!has_allowed_extension(Path::new("a.js")));
        assert!(!has_allowed_extension(Path::new("a")));
    }

    #[test]
    fn default_entry_limit_supports_large_icon_themes() {
        // Material icon themes published to Open VSX can declare 8,117 entries.
        assert!(ExtractLimits::default().max_entries >= 8_117);
    }
}
