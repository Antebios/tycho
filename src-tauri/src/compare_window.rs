//! One read-only renderer. Only the main webview owns the pair and may ask Rust to read files.
use crate::window_geometry::{self, MAIN_WINDOW_LABEL};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{
    ipc::{Channel, Invoke},
    AppHandle, Manager, Runtime, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window,
    WindowEvent,
};

pub const LABEL: &str = "compare";
// The visual command already caps its result at 1 MiB; allow room for labels and display state.
const MAX_SNAPSHOT: usize = 1280 * 1024;
const STALE: &str = "The comparison window is no longer current.";
const UNAVAILABLE: &str = "The comparison window is unavailable.";

fn allowed(label: &str, command: &str) -> bool {
    match command {
        "comparison_window_snapshot" | "comparison_window_action" => label == LABEL,
        "present_comparison_window"
        | "control_comparison_window"
        | "inspect_comparison_snapshot"
        | "print_comparison_report"
        | "comparison_desktop_view"
        | "comparison_desktop_report"
        | "comparison_output_path"
        | "save_comparison_text"
        | "export_comparison" => label == MAIN_WINDOW_LABEL,
        _ => label != LABEL,
    }
}

pub fn restrict<R: Runtime>(handler: impl Fn(Invoke<R>) -> bool) -> impl Fn(Invoke<R>) -> bool {
    move |invoke| {
        if allowed(
            invoke.message.webview_ref().label(),
            invoke.message.command(),
        ) {
            handler(invoke)
        } else {
            invoke
                .resolver
                .reject("Command unavailable in this window.");
            true
        }
    }
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Position {
    difference: i32,
    top: u32,
    left: u32,
    right: u32,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Action {
    Ready,
    SelectTab {
        index: u8,
        position: Option<Position>,
    },
    Child {
        mode: crate::file_compare::ViewMode,
        position: Option<Position>,
    },
    Captured {
        position: Option<Position>,
    },
    Dock {
        position: Option<Position>,
    },
    Close,
    Reload,
    Strict,
    Standard,
    CompareAs {
        mode: crate::file_compare::ViewMode,
    },
    Alignment {
        align: comparecraft_lib::hex::HexAlign,
    },
    TableOptions {
        options: crate::file_compare::TableSettings,
    },
    Swap,
    Quick,
    Help,
    Failed,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Request {
    Refresh,
    Capture,
    Dock,
    Resume,
}

struct Session {
    id: String,
    snapshot: String,
    owner: Channel<Action>,
    ready: bool,
}

#[derive(Default)]
struct Bridge {
    session: Option<Session>,
    renderer: Option<Channel<Request>>,
}

impl Bridge {
    fn current(&self, id: &str) -> Result<&Session, &'static str> {
        self.session.as_ref().filter(|s| s.id == id).ok_or(STALE)
    }
}

#[derive(Default)]
pub struct CompareWindowState(Mutex<Bridge>);

fn reveal(window: &WebviewWindow) -> Result<(), &'static str> {
    window.unminimize().map_err(|_| UNAVAILABLE)?;
    window.show().map_err(|_| UNAVAILABLE)?;
    window.set_focus().map_err(|_| UNAVAILABLE)
}

#[tauri::command]
pub async fn present_comparison_window(
    app: AppHandle,
    state: tauri::State<'_, CompareWindowState>,
    id: String,
    snapshot: String,
    owner: Channel<Action>,
) -> Result<(), &'static str> {
    if uuid::Uuid::parse_str(&id).is_err() || snapshot.len() > MAX_SNAPSHOT {
        return Err("Invalid or oversized comparison snapshot.");
    }
    let renderer = {
        let mut bridge = state.0.lock().map_err(|_| UNAVAILABLE)?;
        if bridge.session.as_ref().is_some_and(|s| !s.ready) {
            return Err("A window transfer is already in progress.");
        }
        bridge.session = Some(Session {
            id: id.clone(),
            snapshot,
            owner,
            ready: false,
        });
        bridge.renderer.clone()
    };
    if let Some(renderer) = renderer {
        return renderer.send(Request::Refresh).map_err(|_| UNAVAILABLE);
    }
    let window = WebviewWindowBuilder::new(&app, LABEL, WebviewUrl::App("compare.html".into()))
        .title("CompareCraft — Tycho")
        .visible(false)
        .inner_size(1050.0, 700.0)
        .min_inner_size(520.0, 360.0)
        .build()
        .map_err(|_| {
            if let Ok(mut bridge) = state.0.lock() {
                if bridge.current(&id).is_ok() {
                    bridge.session = None;
                }
            }
            "Could not create the comparison window."
        })?;
    if state
        .0
        .lock()
        .map_err(|_| UNAVAILABLE)?
        .current(&id)
        .is_err()
    {
        let _ = window.destroy();
        return Err(STALE);
    }
    window_geometry::restore(&window.as_ref().window());
    Ok(())
}

#[derive(Serialize)]
pub struct Delivery {
    id: String,
    snapshot: String,
}

#[tauri::command]
pub fn comparison_window_snapshot(
    state: tauri::State<'_, CompareWindowState>,
    renderer: Channel<Request>,
) -> Result<Delivery, &'static str> {
    let mut bridge = state.0.lock().map_err(|_| UNAVAILABLE)?;
    let session = bridge.session.as_ref().ok_or(STALE)?;
    let result = Delivery {
        id: session.id.clone(),
        snapshot: session.snapshot.clone(),
    };
    bridge.renderer = Some(renderer);
    Ok(result)
}

#[tauri::command]
pub async fn comparison_window_action(
    window: WebviewWindow,
    state: tauri::State<'_, CompareWindowState>,
    id: String,
    action: Action,
) -> Result<(), &'static str> {
    let owner = {
        let mut bridge = state.0.lock().map_err(|_| UNAVAILABLE)?;
        let session = bridge
            .session
            .as_mut()
            .filter(|s| s.id == id)
            .ok_or(STALE)?;
        if matches!(action, Action::Ready) {
            session.ready = true;
        } else if !session.ready && !matches!(action, Action::Failed) {
            return Err(STALE);
        }
        session.owner.clone()
    };
    if matches!(action, Action::Ready) {
        reveal(&window)?;
        window_geometry::apply_pending_maximize(&window.as_ref().window());
    } else if matches!(action, Action::Dock { .. } | Action::Help | Action::Close) {
        let main = window
            .get_webview_window(MAIN_WINDOW_LABEL)
            .ok_or(UNAVAILABLE)?;
        reveal(&main)?;
    }
    owner.send(action).map_err(|_| UNAVAILABLE)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Control {
    Show,
    Capture,
    Dock,
    Resume,
    End,
}

#[tauri::command]
pub async fn control_comparison_window(
    app: AppHandle,
    state: tauri::State<'_, CompareWindowState>,
    id: String,
    control: Control,
) -> Result<(), &'static str> {
    let (renderer, retiring) = {
        let mut bridge = state.0.lock().map_err(|_| UNAVAILABLE)?;
        if matches!(control, Control::End) && bridge.session.is_none() {
            return Ok(());
        }
        bridge.current(&id)?;
        if matches!(control, Control::End) {
            (bridge.renderer.take(), bridge.session.take())
        } else {
            (bridge.renderer.clone(), None)
        }
    };
    let window = app.get_webview_window(LABEL);
    match control {
        Control::Show => reveal(&window.ok_or(UNAVAILABLE)?),
        Control::Capture => renderer
            .ok_or(UNAVAILABLE)?
            .send(Request::Capture)
            .map_err(|_| UNAVAILABLE),
        Control::Dock => renderer
            .ok_or(UNAVAILABLE)?
            .send(Request::Dock)
            .map_err(|_| UNAVAILABLE),
        Control::Resume => renderer
            .ok_or(UNAVAILABLE)?
            .send(Request::Resume)
            .map_err(|_| UNAVAILABLE),
        Control::End => {
            if let Some(window) = window {
                window_geometry::save(&window.as_ref().window());
                if window.destroy().is_err() {
                    let mut bridge = state.0.lock().map_err(|_| UNAVAILABLE)?;
                    if bridge.session.is_none() {
                        bridge.session = retiring;
                        bridge.renderer = renderer;
                    }
                    return Err(UNAVAILABLE);
                }
            }
            Ok(())
        }
    }
}

pub fn handle_window_event(window: &Window, event: &WindowEvent) {
    window_geometry::handle_window_event(window, event);
    let state = window.state::<CompareWindowState>();
    match (window.label(), event) {
        (LABEL, WindowEvent::CloseRequested { api, .. }) => {
            // Native X docks; explicit close and shutdown use destroy instead.
            let renderer = state.0.lock().ok().and_then(|b| b.renderer.clone());
            if let Some(renderer) = renderer {
                if renderer.send(Request::Dock).is_ok() {
                    api.prevent_close();
                }
            }
        }
        (LABEL, WindowEvent::Destroyed) => {
            let session = state.0.lock().ok().and_then(|mut b| {
                b.renderer = None;
                b.session.take()
            });
            if let Some(session) = session {
                let _ = session.owner.send(Action::Failed);
            }
        }
        (MAIN_WINDOW_LABEL, WindowEvent::Destroyed) => {
            if let Ok(mut bridge) = state.0.lock() {
                *bridge = Bridge::default();
            }
            if let Some(child) = window.get_webview_window(LABEL) {
                window_geometry::save(&child.as_ref().window());
                if child.destroy().is_err() {
                    log::warn!("Could not close the comparison window during shutdown.");
                    window.app_handle().exit(0);
                }
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn comparison_renderer_accepts_only_the_two_renderer_commands() {
        for command in ["comparison_window_snapshot", "comparison_window_action"] {
            assert!(allowed(LABEL, command));
            assert!(!allowed(MAIN_WINDOW_LABEL, command));
        }
        for command in [
            "compare_files",
            "read_file_preview",
            "execute_file_operation",
            "inspect_comparison_snapshot",
            "print_comparison_report",
            "comparison_desktop_view",
            "comparison_desktop_report",
            "comparison_output_path",
            "save_comparison_text",
            "export_comparison",
            "present_comparison_window",
            "control_comparison_window",
        ] {
            assert!(!allowed(LABEL, command));
            assert!(allowed(MAIN_WINDOW_LABEL, command));
        }
    }

    #[test]
    fn retired_generation_cannot_control_a_replacement_pair() {
        let bridge = Bridge {
            session: Some(Session {
                id: "current".into(),
                snapshot: String::new(),
                ready: true,
                owner: Channel::new(|_| Ok(())),
            }),
            renderer: None,
        };
        assert!(bridge.current("current").is_ok());
        assert!(bridge.current("previous").is_err());
    }
}
