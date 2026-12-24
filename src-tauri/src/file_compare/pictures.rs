use super::{CompareError, BASE64};
use base64::Engine;
use comparecraft_lib::pix;
use image::{DynamicImage, ImageDecoder, ImageReader, Limits, RgbaImage};
use serde::Serialize;
use std::io::Cursor;

pub(super) const MAX_SOURCE: usize = 8 * 1024 * 1024;
const MAX_EDGE: u32 = 4096;
const MAX_PIXELS: u64 = 8_388_608;
const MAX_DECODE: u64 = 64 * 1024 * 1024;
// Leave room for base64 expansion, labels and counts in the shared 1 MiB response.
const MAX_PNG_TOTAL: usize = 720 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Comparison {
    byte_identical: bool,
    left: pix::PicInfo,
    right: pix::PicInfo,
    counts: pix::PixCounts,
    scaled: bool,
    previews: [String; 3],
}

pub(super) fn supported(bytes: &[u8]) -> bool {
    image::guess_format(bytes).is_ok_and(crate::thumbnails::supported_raster)
}

fn decode_error(error: image::ImageError) -> CompareError {
    match error {
        image::ImageError::Limits(_) => CompareError::TooLarge,
        _ => CompareError::UnsupportedPicture,
    }
}

pub(super) fn decoder(
    bytes: &[u8],
) -> Result<(impl ImageDecoder + '_, pix::PicInfo), CompareError> {
    let format = image::guess_format(bytes).map_err(decode_error)?;
    if !crate::thumbnails::supported_raster(format) {
        return Err(CompareError::UnsupportedPicture);
    }
    let mut reader = ImageReader::with_format(Cursor::new(bytes), format);
    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_EDGE);
    limits.max_image_height = Some(MAX_EDGE);
    limits.max_alloc = Some(MAX_DECODE);
    reader.limits(limits);
    let decoder = reader.into_decoder().map_err(decode_error)?;
    let (width, height) = decoder.dimensions();
    if width == 0 || height == 0 {
        return Err(CompareError::UnsupportedPicture);
    }
    if decoder.total_bytes() > MAX_DECODE {
        return Err(CompareError::TooLarge);
    }
    let info = pix::PicInfo {
        width,
        height,
        format: format!("{format:?}").to_uppercase(),
        has_alpha: decoder.color_type().has_alpha(),
    };
    Ok((decoder, info))
}

fn preview(image: &RgbaImage, longest: u32, target: u32) -> Result<Vec<u8>, CompareError> {
    let encode = |img: &RgbaImage| {
        pix::encode_png(img.width(), img.height(), img.as_raw()).map_err(|_| CompareError::Engine)
    };
    if longest <= target {
        return encode(image);
    }
    let scale = |n: u32| (n * target / longest).max(1);
    encode(&image::imageops::resize(
        image,
        scale(image.width()),
        scale(image.height()),
        image::imageops::FilterType::Triangle,
    ))
}

pub(super) fn compare(a: &[u8], b: &[u8]) -> Result<Comparison, CompareError> {
    if a.len().max(b.len()) > MAX_SOURCE {
        return Err(CompareError::TooLarge);
    }
    let (decoder_a, left) = decoder(a)?;
    let (decoder_b, right) = decoder(b)?;
    let width = left.width.max(right.width);
    let height = left.height.max(right.height);
    if u64::from(width) * u64::from(height) > MAX_PIXELS {
        return Err(CompareError::TooLarge);
    }
    let first_frame = |img: DynamicImage| pix::Picture::from_rgba(img.into_rgba8());
    let first = first_frame(DynamicImage::from_decoder(decoder_a).map_err(decode_error)?);
    let second = first_frame(DynamicImage::from_decoder(decoder_b).map_err(decode_error)?);
    let options = pix::PixOptions {
        tolerance: 0,
        ghost: false,
        ..Default::default()
    };
    let mut counts = pix::pix_stats(&first, &second, &options);
    let (_, _, pixels) = pix::render(&first, &second, &options);
    // The engine's map includes alpha but its statistics count RGB only.
    if left.has_alpha || right.has_alpha {
        let alpha_only = first
            .rgba
            .chunks_exact(left.width as usize * 4)
            .zip(second.rgba.chunks_exact(right.width as usize * 4))
            .flat_map(|(a, b)| a.as_chunks::<4>().0.iter().zip(b.as_chunks::<4>().0))
            .filter(|(p, q)| p[3] != q[3] && p[..3] == q[..3])
            .count() as u64;
        counts.important += alpha_only;
        counts.same -= alpha_only;
    }
    let original = |w, h, bytes| RgbaImage::from_raw(w, h, bytes).ok_or(CompareError::Engine);
    let images = [
        original(left.width, left.height, first.rgba)?,
        original(right.width, right.height, second.rgba)?,
        original(width, height, pixels)?,
    ];
    let longest = width.max(height);
    for target in [1024, 512, 256, 192] {
        let pngs = [
            preview(&images[0], longest, target)?,
            preview(&images[1], longest, target)?,
            preview(&images[2], longest, target)?,
        ];
        if pngs.iter().map(Vec::len).sum::<usize>() <= MAX_PNG_TOTAL {
            return Ok(Comparison {
                byte_identical: a == b,
                left,
                right,
                counts,
                scaled: longest > target,
                previews: pngs.map(|png| format!("data:image/png;base64,{}", BASE64.encode(png))),
            });
        }
    }
    Err(CompareError::TooLarge)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn alpha_and_one_sided_pixels_are_not_reported_as_equal() {
        let a = pix::encode_png(2, 1, &[10, 20, 30, 255, 1, 2, 3, 255]).unwrap();
        let b = pix::encode_png(1, 2, &[10, 20, 30, 254, 1, 2, 3, 255]).unwrap();
        let result = compare(&a, &b).unwrap();
        assert_eq!((result.counts.important, result.counts.same), (1, 0));
        assert_eq!(
            (result.counts.left_orphan, result.counts.right_orphan),
            (1, 1)
        );
        assert!(!result.byte_identical);
        assert!(compare(&a, &a).unwrap().byte_identical);
    }

    #[test]
    fn compares_full_resolution_before_scaling_and_enforces_combined_bounds() {
        let mut rgba = vec![255; 2048 * 4];
        let a = pix::encode_png(2048, 1, &rgba).unwrap();
        rgba[42] = 254;
        let b = pix::encode_png(2048, 1, &rgba).unwrap();
        let result = compare(&a, &b).unwrap();
        assert!(result.scaled);
        assert_eq!(
            (
                result.left.width,
                result.counts.important,
                result.counts.same
            ),
            (2048, 1, 2047)
        );
        assert!(super::super::serialize_result(&result).is_ok());
        let bytes = vec![0; MAX_EDGE as usize * 4];
        let wide = pix::encode_png(MAX_EDGE, 1, &bytes).unwrap();
        let tall = pix::encode_png(1, MAX_EDGE, &bytes).unwrap();
        assert!(matches!(compare(&wide, &tall), Err(CompareError::TooLarge)));
        let too_wide = pix::encode_png(MAX_EDGE + 1, 1, &vec![0; bytes.len() + 4]).unwrap();
        assert!(matches!(
            compare(&too_wide, &wide),
            Err(CompareError::TooLarge)
        ));
    }

    #[test]
    fn rejects_unsupported_and_corrupt_instead_of_loading_other_codecs() {
        for data in [
            b"P6\n1 1\n255\n\xff\x00\x00".as_slice(),
            b"\x89PNG\r\n\x1a\n",
            b"<svg/>",
        ] {
            assert!(matches!(
                compare(data, data),
                Err(CompareError::UnsupportedPicture)
            ));
        }
    }

    #[test]
    fn scaled_noisy_previews_fit_the_serialized_response() {
        let rgba: Vec<_> = (0..512u32 * 512 * 4)
            .map(|i| (i.wrapping_mul(2654435761) >> (i % 23)) as u8)
            .collect();
        let image = pix::encode_png(512, 512, &rgba).unwrap();
        assert!(image.len() > super::super::MAX_BYTES);
        let result = compare(&image, &image).unwrap();
        assert!(result.scaled);
        assert_eq!(result.counts.same, 512 * 512);
        assert!(super::super::serialize_result(&result).is_ok());
    }
}
