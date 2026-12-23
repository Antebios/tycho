//! Window geometry (Alpha UX R1): first-run sizing from the monitor work
//! area, and restoring the last size, position, and maximized state.
//!
//! Geometry is stored in physical pixels in separate files under the app
//! config directory. Tiling compositors (e.g. Hyprland) may ignore requested
//! positions; that is harmless.

use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;
use tauri::{Manager, Monitor, PhysicalPosition, PhysicalSize, Runtime, Window, WindowEvent};

pub const MAIN_WINDOW_LABEL: &str = "main";
const STATE_VERSION: u32 = 1;
const FIRST_RUN_FRACTION: f64 = 0.8;
/// Minimum on-screen overlap (per axis) before a stored position is trusted.
const MIN_VISIBLE_PX: u32 = 120;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct StoredGeometry {
    pub version: u32,
    pub bounds: Rect,
    pub maximized: bool,
}

#[derive(Default)]
struct Tracked {
    /// Last non-maximized, non-minimized bounds; what a restart restores.
    last_normal: Option<Rect>,
    pending_maximize: bool,
}

#[derive(Default)]
pub struct WindowGeometryState {
    main: Mutex<Tracked>,
    compare: Mutex<Tracked>,
}

impl WindowGeometryState {
    fn tracked(&self, label: &str) -> &Mutex<Tracked> {
        if label == crate::compare_window::LABEL { &self.compare } else { &self.main }
    }
}

fn state_file(label: &str) -> &'static str {
    if label == crate::compare_window::LABEL { "compare-window-state.json" } else { "window-state.json" }
}

/// About 80% of the work area, centered in it.
pub fn first_run_bounds(work_area: Rect) -> Rect {
    let width = (f64::from(work_area.width) * FIRST_RUN_FRACTION).round() as u32;
    let height = (f64::from(work_area.height) * FIRST_RUN_FRACTION).round() as u32;
    Rect {
        x: work_area.x + ((work_area.width - width) / 2) as i32,
        y: work_area.y + ((work_area.height - height) / 2) as i32,
        width,
        height,
    }
}

fn axis_overlap(start_a: i32, len_a: u32, start_b: i32, len_b: u32) -> u32 {
    let start = i64::from(start_a).max(i64::from(start_b));
    let end = (i64::from(start_a) + i64::from(len_a)).min(i64::from(start_b) + i64::from(len_b));
    (end - start).max(0) as u32
}

/// Returns `stored` fitted to the work area it overlaps most, or `None` when it
/// is no longer meaningfully visible on any connected monitor.
pub fn resolve_restored_bounds(stored: Rect, work_areas: &[Rect]) -> Option<Rect> {
    if stored.width == 0 || stored.height == 0 {
        return None;
    }
    let (work_area, _) = work_areas
        .iter()
        .copied()
        .map(|area| {
            let w = axis_overlap(stored.x, stored.width, area.x, area.width);
            let h = axis_overlap(stored.y, stored.height, area.y, area.height);
            (area, (w, h))
        })
        .filter(|(_, (w, h))| {
            *w >= MIN_VISIBLE_PX.min(stored.width) && *h >= MIN_VISIBLE_PX.min(stored.height)
        })
        .max_by_key(|(_, (w, h))| u64::from(*w) * u64::from(*h))?;

    let width = stored.width.min(work_area.width);
    let height = stored.height.min(work_area.height);
    let max_x = work_area.x + (work_area.width - width) as i32;
    let max_y = work_area.y + (work_area.height - height) as i32;
    Some(Rect {
        x: stored.x.clamp(work_area.x, max_x),
        y: stored.y.clamp(work_area.y, max_y),
        width,
        height,
    })
}

pub fn parse_stored_geometry(contents: &str) -> Option<StoredGeometry> {
    serde_json::from_str::<StoredGeometry>(contents)
        .ok()
        .filter(|stored| stored.version == STATE_VERSION)
}

fn work_area_rect(monitor: &Monitor) -> Rect {
    let area = monitor.work_area();
    Rect {
        x: area.position.x,
        y: area.position.y,
        width: area.size.width,
        height: area.size.height,
    }
}

fn read_stored(config_dir: &Path, label: &str) -> Option<StoredGeometry> {
    let contents = std::fs::read_to_string(config_dir.join(state_file(label))).ok()?;
    parse_stored_geometry(&contents)
}

fn write_stored(config_dir: &Path, label: &str, stored: &StoredGeometry) -> std::io::Result<()> {
    std::fs::create_dir_all(config_dir)?;
    let json = serde_json::to_string_pretty(stored).map_err(std::io::Error::other)?;
    let file = state_file(label);
    let temp = config_dir.join(format!("{file}.tmp"));
    std::fs::write(&temp, json)?;
    std::fs::rename(temp, config_dir.join(file))
}

/// Sizes and positions the still-hidden window before it is first shown.
pub fn restore<R: Runtime>(window: &Window<R>) {
    let Some(state) = window.try_state::<WindowGeometryState>() else {
        return;
    };
    let work_areas: Vec<Rect> = window
        .available_monitors()
        .unwrap_or_default()
        .iter()
        .map(work_area_rect)
        .collect();
    let stored = window
        .path()
        .app_config_dir()
        .ok()
        .and_then(|dir| read_stored(&dir, window.label()));

    let restored = stored.and_then(|stored| {
        resolve_restored_bounds(stored.bounds, &work_areas).map(|bounds| (bounds, stored.maximized))
    });
    let (bounds, maximized) = match restored {
        Some(restored) => restored,
        None => {
            let monitor = window
                .primary_monitor()
                .ok()
                .flatten()
                .or_else(|| window.current_monitor().ok().flatten());
            let Some(monitor) = monitor else {
                return;
            };
            (first_run_bounds(work_area_rect(&monitor)), false)
        }
    };

    let _ = window.set_size(PhysicalSize::new(bounds.width, bounds.height));
    let _ = window.set_position(PhysicalPosition::new(bounds.x, bounds.y));
    if let Ok(mut tracked) = state.tracked(window.label()).lock() {
        tracked.last_normal = Some(bounds);
        tracked.pending_maximize = maximized;
    };
}

/// Maximizing a hidden window would show it early, so this runs after `show()`.
pub fn apply_pending_maximize<R: Runtime>(window: &Window<R>) {
    let Some(state) = window.try_state::<WindowGeometryState>() else {
        return;
    };
    let pending = state
        .tracked(window.label())
        .lock()
        .map(|mut tracked| std::mem::take(&mut tracked.pending_maximize))
        .unwrap_or(false);
    if pending {
        let _ = window.maximize();
    }
}

fn record_normal_bounds<R: Runtime>(window: &Window<R>, state: &WindowGeometryState) {
    let is_normal = window.is_visible().unwrap_or(false)
        && !window.is_maximized().unwrap_or(true)
        && !window.is_minimized().unwrap_or(true);
    if !is_normal {
        return;
    }
    let (Ok(position), Ok(size)) = (window.outer_position(), window.inner_size()) else {
        return;
    };
    if size.width == 0 || size.height == 0 {
        return;
    }
    if let Ok(mut tracked) = state.tracked(window.label()).lock() {
        tracked.last_normal = Some(Rect {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
        });
    }
}

pub fn save<R: Runtime>(window: &Window<R>) {
    let Some(state) = window.try_state::<WindowGeometryState>() else {
        return;
    };
    let Some(bounds) = state.tracked(window.label()).lock().ok().and_then(|tracked| tracked.last_normal) else {
        return;
    };
    let Ok(config_dir) = window.path().app_config_dir() else {
        return;
    };
    let stored = StoredGeometry {
        version: STATE_VERSION,
        bounds,
        maximized: window.is_maximized().unwrap_or(false),
    };
    if let Err(error) = write_stored(&config_dir, window.label(), &stored) {
        log::warn!("Could not save window geometry: {error}");
    }
}

pub fn handle_window_event<R: Runtime>(window: &Window<R>, event: &WindowEvent) {
    if !matches!(window.label(), MAIN_WINDOW_LABEL | crate::compare_window::LABEL) {
        return;
    }
    let Some(state) = window.try_state::<WindowGeometryState>() else {
        return;
    };
    match event {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) => record_normal_bounds(window, &state),
        WindowEvent::CloseRequested { .. } => save(window),
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LAPTOP: Rect = Rect { x: 0, y: 0, width: 1920, height: 1040 };
    const RIGHT_MONITOR: Rect = Rect { x: 1920, y: 0, width: 2560, height: 1400 };

    #[test]
    fn detached_geometry_never_overwrites_main_bounds() {
        let root = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
        let main = StoredGeometry { version: STATE_VERSION, bounds: LAPTOP, maximized: true };
        let compare = StoredGeometry { version: STATE_VERSION, bounds: RIGHT_MONITOR, maximized: false };
        write_stored(&root, MAIN_WINDOW_LABEL, &main).unwrap();
        write_stored(&root, crate::compare_window::LABEL, &compare).unwrap();
        assert_eq!(read_stored(&root, MAIN_WINDOW_LABEL), Some(main));
        assert_eq!(read_stored(&root, crate::compare_window::LABEL), Some(compare));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn first_run_uses_eighty_percent_centered_in_the_work_area() {
        assert_eq!(
            first_run_bounds(LAPTOP),
            Rect { x: 192, y: 104, width: 1536, height: 832 }
        );
        assert_eq!(
            first_run_bounds(Rect { x: -1280, y: 40, width: 1280, height: 984 }),
            Rect { x: -1152, y: 138, width: 1024, height: 787 }
        );
    }

    #[test]
    fn restores_bounds_that_fit_a_connected_monitor() {
        let stored = Rect { x: 2100, y: 80, width: 1600, height: 1000 };
        assert_eq!(
            resolve_restored_bounds(stored, &[LAPTOP, RIGHT_MONITOR]),
            Some(stored)
        );
    }

    #[test]
    fn rejects_bounds_on_a_disconnected_monitor() {
        let stored = Rect { x: 2100, y: 80, width: 1600, height: 1000 };
        assert_eq!(resolve_restored_bounds(stored, &[LAPTOP]), None);
    }

    #[test]
    fn rejects_bounds_with_only_a_sliver_on_screen() {
        let stored = Rect { x: 1850, y: 100, width: 800, height: 600 };
        assert_eq!(resolve_restored_bounds(stored, &[LAPTOP]), None);
    }

    #[test]
    fn shrinks_and_pulls_oversized_or_overhanging_bounds_into_the_work_area() {
        let stored = Rect { x: 1500, y: -50, width: 2400, height: 1300 };
        assert_eq!(
            resolve_restored_bounds(stored, &[LAPTOP]),
            Some(Rect { x: 0, y: 0, width: 1920, height: 1040 })
        );
        let overhanging = Rect { x: 1000, y: 200, width: 1200, height: 700 };
        assert_eq!(
            resolve_restored_bounds(overhanging, &[LAPTOP]),
            Some(Rect { x: 720, y: 200, width: 1200, height: 700 })
        );
    }

    #[test]
    fn rejects_empty_bounds() {
        let stored = Rect { x: 0, y: 0, width: 0, height: 600 };
        assert_eq!(resolve_restored_bounds(stored, &[LAPTOP]), None);
    }

    #[test]
    fn parses_only_the_current_state_version() {
        let current = r#"{"version":1,"bounds":{"x":10,"y":20,"width":1200,"height":800},"maximized":true}"#;
        assert_eq!(
            parse_stored_geometry(current),
            Some(StoredGeometry {
                version: 1,
                bounds: Rect { x: 10, y: 20, width: 1200, height: 800 },
                maximized: true,
            })
        );
        assert_eq!(parse_stored_geometry(&current.replace("\"version\":1", "\"version\":2")), None);
        assert_eq!(parse_stored_geometry("not json"), None);
    }
}
