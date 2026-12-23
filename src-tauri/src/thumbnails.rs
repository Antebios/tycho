use base64::Engine;
use image::{codecs::jpeg::JpegEncoder, DynamicImage, ImageDecoder, ImageFormat, ImageReader, Limits};
use serde::Serialize;
use std::{
    collections::{HashMap, VecDeque},
    fs,
    io::Cursor,
    path::Path,
    sync::{Arc, Mutex},
    time::UNIX_EPOCH,
};

pub const THUMBNAIL_MAX_EDGE: u32 = 256;
const RASTER_SOURCE_MAX_BYTES: u64 = 64 * 1024 * 1024;
const SVG_SOURCE_MAX_BYTES: u64 = 1024 * 1024;
const DECODE_MAX_DIMENSION: u32 = 16_384;
const DECODE_MAX_ALLOC_BYTES: u64 = 512 * 1024 * 1024;
const CACHE_BUDGET_BYTES: usize = 64 * 1024 * 1024;
const JPEG_QUALITY: u8 = 80;

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ThumbnailResult {
    Image {
        #[serde(rename = "dataUrl")]
        data_url: String,
        width: Option<u32>,
        height: Option<u32>,
    },
    Unsupported {
        reason: String,
    },
}

#[derive(Clone, Hash, PartialEq, Eq, Debug)]
struct CacheKey {
    path: String,
    modified_ms: u128,
    len: u64,
}

#[derive(Default)]
struct ThumbnailCache {
    entries: HashMap<CacheKey, ThumbnailResult>,
    order: VecDeque<CacheKey>,
    bytes: usize,
}

fn result_cost(result: &ThumbnailResult) -> usize {
    match result {
        ThumbnailResult::Image { data_url, .. } => data_url.len(),
        ThumbnailResult::Unsupported { reason } => reason.len(),
    }
}

impl ThumbnailCache {
    fn get(&mut self, key: &CacheKey) -> Option<ThumbnailResult> {
        let value = self.entries.get(key)?.clone();
        if let Some(position) = self.order.iter().position(|k| k == key) {
            if let Some(k) = self.order.remove(position) {
                self.order.push_back(k);
            }
        }
        Some(value)
    }

    fn insert(&mut self, key: CacheKey, value: ThumbnailResult, budget: usize) {
        let cost = result_cost(&value);
        if cost > budget {
            return;
        }
        // A changed file has a new key; drop stale entries for the same path.
        let stale: Vec<CacheKey> = self
            .entries
            .keys()
            .filter(|k| k.path == key.path && **k != key)
            .cloned()
            .collect();
        for k in stale {
            self.remove(&k);
        }
        self.remove(&key);
        while self.bytes + cost > budget {
            let Some(oldest) = self.order.pop_front() else { break };
            if let Some(evicted) = self.entries.remove(&oldest) {
                self.bytes -= result_cost(&evicted);
            }
        }
        self.bytes += cost;
        self.order.push_back(key.clone());
        self.entries.insert(key, value);
    }

    fn remove(&mut self, key: &CacheKey) {
        if let Some(old) = self.entries.remove(key) {
            self.bytes -= result_cost(&old);
            self.order.retain(|k| k != key);
        }
    }
}

#[derive(Default, Clone)]
pub struct ThumbnailState {
    cache: Arc<Mutex<ThumbnailCache>>,
}

impl ThumbnailState {
    pub fn get_or_generate(&self, path: &str) -> Result<ThumbnailResult, String> {
        get_or_generate_with_budget(&self.cache, path, CACHE_BUDGET_BYTES)
    }
}

fn get_or_generate_with_budget(
    cache: &Mutex<ThumbnailCache>,
    path: &str,
    budget: usize,
) -> Result<ThumbnailResult, String> {
    if path.is_empty() || path.contains('\0') {
        return Err("Invalid path.".to_string());
    }
    let canonical = Path::new(path)
        .canonicalize()
        .map_err(|_| "File is unavailable for thumbnails.".to_string())?;
    let metadata = fs::metadata(&canonical).map_err(|e| e.to_string())?;
    if !metadata.is_file() {
        return Ok(unsupported("Not a regular file."));
    }
    let modified_ms = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let key = CacheKey {
        path: canonical.to_string_lossy().into_owned(),
        modified_ms,
        len: metadata.len(),
    };
    if let Some(hit) = cache.lock().map_err(|e| e.to_string())?.get(&key) {
        return Ok(hit);
    }
    let result = generate_thumbnail(&canonical, metadata.len());
    cache
        .lock()
        .map_err(|e| e.to_string())?
        .insert(key, result.clone(), budget);
    Ok(result)
}

fn unsupported(reason: &str) -> ThumbnailResult {
    ThumbnailResult::Unsupported {
        reason: reason.to_string(),
    }
}

fn extension_of(path: &Path) -> String {
    path.extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
}

fn is_raster_extension(ext: &str) -> bool {
    matches!(
        ext,
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "ico"
    )
}

fn generate_thumbnail(path: &Path, len: u64) -> ThumbnailResult {
    let ext = extension_of(path);
    if ext == "svg" {
        if len > SVG_SOURCE_MAX_BYTES {
            return unsupported("SVG is too large to preview.");
        }
        return match fs::read(path) {
            Ok(bytes) => ThumbnailResult::Image {
                data_url: format!(
                    "data:image/svg+xml;base64,{}",
                    base64::engine::general_purpose::STANDARD.encode(bytes)
                ),
                width: None,
                height: None,
            },
            Err(e) => unsupported(&e.to_string()),
        };
    }
    if !is_raster_extension(&ext) {
        return unsupported("No thumbnail for this file type.");
    }
    if len > RASTER_SOURCE_MAX_BYTES {
        return unsupported("Image is too large to preview.");
    }
    match decode_and_encode(path) {
        Ok(result) => result,
        Err(_) => unsupported("Image could not be decoded."),
    }
}

// Cargo unifies codecs with CompareCraft. Check the detected format, not just the suffix.
pub(crate) fn supported_raster(format: ImageFormat) -> bool {
    matches!(
        format,
        ImageFormat::Png | ImageFormat::Jpeg | ImageFormat::Gif
            | ImageFormat::WebP | ImageFormat::Bmp | ImageFormat::Ico
    )
}

fn decode_and_encode(path: &Path) -> Result<ThumbnailResult, image::ImageError> {
    let mut reader = ImageReader::open(path)?.with_guessed_format()?;
    if !reader.format().is_some_and(supported_raster) {
        return Ok(unsupported("No thumbnail for this file type."));
    }
    let mut limits = Limits::default();
    limits.max_image_width = Some(DECODE_MAX_DIMENSION);
    limits.max_image_height = Some(DECODE_MAX_DIMENSION);
    limits.max_alloc = Some(DECODE_MAX_ALLOC_BYTES);
    reader.limits(limits);
    let mut decoder = reader.into_decoder()?;
    let orientation = decoder.orientation()?;
    let mut img = DynamicImage::from_decoder(decoder)?;
    img.apply_orientation(orientation);

    if img.width() > THUMBNAIL_MAX_EDGE || img.height() > THUMBNAIL_MAX_EDGE {
        img = img.thumbnail(THUMBNAIL_MAX_EDGE, THUMBNAIL_MAX_EDGE);
    }

    let mut buffer = Cursor::new(Vec::new());
    let mime = if img.color().has_alpha() {
        img.write_to(&mut buffer, ImageFormat::Png)?;
        "image/png"
    } else {
        let rgb = img.to_rgb8();
        JpegEncoder::new_with_quality(&mut buffer, JPEG_QUALITY).encode_image(&rgb)?;
        "image/jpeg"
    };
    Ok(ThumbnailResult::Image {
        data_url: format!(
            "data:{};base64,{}",
            mime,
            base64::engine::general_purpose::STANDARD.encode(buffer.into_inner())
        ),
        width: Some(img.width()),
        height: Some(img.height()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{Rgb, RgbImage, Rgba, RgbaImage};
    use std::path::PathBuf;

    fn temp_dir() -> PathBuf {
        let dir = std::env::temp_dir().join(format!("tycho-thumbs-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn generate(path: &Path) -> ThumbnailResult {
        let cache = Mutex::new(ThumbnailCache::default());
        get_or_generate_with_budget(&cache, path.to_str().unwrap(), CACHE_BUDGET_BYTES).unwrap()
    }

    #[test]
    fn downscales_large_opaque_image_to_jpeg_preserving_aspect_ratio() {
        let dir = temp_dir();
        let path = dir.join("wide.png");
        RgbImage::from_pixel(1024, 512, Rgb([10, 20, 30])).save(&path).unwrap();
        match generate(&path) {
            ThumbnailResult::Image { data_url, width, height } => {
                assert!(data_url.starts_with("data:image/jpeg;base64,"));
                assert_eq!(width, Some(256));
                assert_eq!(height, Some(128));
            }
            other => panic!("unexpected {other:?}"),
        }
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn keeps_small_images_at_native_size_and_alpha_as_png() {
        let dir = temp_dir();
        let path = dir.join("icon.png");
        RgbaImage::from_pixel(32, 16, Rgba([1, 2, 3, 128])).save(&path).unwrap();
        match generate(&path) {
            ThumbnailResult::Image { data_url, width, height } => {
                assert!(data_url.starts_with("data:image/png;base64,"));
                assert_eq!((width, height), (Some(32), Some(16)));
            }
            other => panic!("unexpected {other:?}"),
        }
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn passes_small_svg_through_and_rejects_oversized_svg() {
        let dir = temp_dir();
        let small = dir.join("a.svg");
        fs::write(&small, "<svg xmlns='http://www.w3.org/2000/svg'/>").unwrap();
        assert!(matches!(
            generate(&small),
            ThumbnailResult::Image { ref data_url, .. } if data_url.starts_with("data:image/svg+xml;base64,")
        ));
        let large = dir.join("b.svg");
        fs::write(&large, vec![b' '; (SVG_SOURCE_MAX_BYTES + 1) as usize]).unwrap();
        assert!(matches!(generate(&large), ThumbnailResult::Unsupported { .. }));
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn rejects_non_thumbnail_formats_disguised_as_png() {
        let dir = temp_dir();
        let path = dir.join("image.png");
        fs::write(&path, b"P6\n1 1\n255\n\xff\x00\x00").unwrap();
        assert!(matches!(generate(&path), ThumbnailResult::Unsupported { .. }));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn reports_unsupported_for_corrupt_non_image_and_directory() {
        let dir = temp_dir();
        let corrupt = dir.join("broken.jpg");
        fs::write(&corrupt, b"not really a jpeg").unwrap();
        assert!(matches!(generate(&corrupt), ThumbnailResult::Unsupported { .. }));
        let text = dir.join("notes.txt");
        fs::write(&text, b"hello").unwrap();
        assert!(matches!(generate(&text), ThumbnailResult::Unsupported { .. }));
        assert!(matches!(generate(&dir), ThumbnailResult::Unsupported { .. }));
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn errors_for_missing_path() {
        let cache = Mutex::new(ThumbnailCache::default());
        assert!(get_or_generate_with_budget(&cache, "Z:/definitely/missing.png", 1024).is_err());
    }

    #[test]
    fn cache_reuses_entries_and_replaces_them_when_the_file_changes() {
        let dir = temp_dir();
        let path = dir.join("pic.png");
        RgbImage::from_pixel(8, 8, Rgb([0, 0, 0])).save(&path).unwrap();
        let cache = Mutex::new(ThumbnailCache::default());
        let p = path.to_str().unwrap();
        let first = get_or_generate_with_budget(&cache, p, CACHE_BUDGET_BYTES).unwrap();
        assert_eq!(cache.lock().unwrap().entries.len(), 1);
        assert_eq!(get_or_generate_with_budget(&cache, p, CACHE_BUDGET_BYTES).unwrap(), first);

        RgbImage::from_pixel(16, 4, Rgb([255, 0, 0])).save(&path).unwrap();
        let second = get_or_generate_with_budget(&cache, p, CACHE_BUDGET_BYTES).unwrap();
        assert!(matches!(second, ThumbnailResult::Image { width: Some(16), .. }));
        assert_eq!(cache.lock().unwrap().entries.len(), 1);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn cache_evicts_least_recently_used_entries_within_budget() {
        let mut cache = ThumbnailCache::default();
        let key = |n: &str| CacheKey { path: n.to_string(), modified_ms: 0, len: 0 };
        let value = |n: usize| ThumbnailResult::Unsupported { reason: "x".repeat(n) };
        cache.insert(key("a"), value(4), 10);
        cache.insert(key("b"), value(4), 10);
        assert!(cache.get(&key("a")).is_some());
        cache.insert(key("c"), value(4), 10);
        assert!(cache.entries.contains_key(&key("a")));
        assert!(!cache.entries.contains_key(&key("b")));
        assert!(cache.bytes <= 10);
    }
}
