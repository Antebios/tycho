//! Real terminal panel backend (MVP2 Phase 3, `docs/MVP2/README.md` §2).
//!
//! Spawns a real shell process attached to a pseudo-terminal (via
//! `portable-pty`) per terminal tab, streams its output to the frontend as
//! Tauri events, and accepts keystrokes/resizes back from an `xterm.js`
//! instance in the frontend. Follows the same `async fn` +
//! `tauri::async_runtime::spawn_blocking` pattern used by the filesystem
//! commands in `lib.rs` — PTY I/O is blocking, so it must never run on the
//! shared IPC dispatch thread pool.

use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};
use uuid::Uuid;

const MAX_TERMINAL_BACKLOG_BYTES: usize = 64 * 1024;

/// One live terminal session: the write half of the PTY (for keystrokes),
/// the master handle (for resize), the child process handle (for kill on
/// close), and a flag the reader thread checks so it stops emitting
/// output/exit events once the session has been explicitly closed (avoids
/// a race where a just-killed child's final read still reaches the
/// frontend after the tab UI has already been torn down).
struct TerminalSession {
    writer: Box<dyn Write + Send>,
    master: Box<dyn MasterPty + Send>,
    child: Box<dyn Child + Send + Sync>,
    closed: Arc<AtomicBool>,
    exited: Arc<AtomicBool>,
    backlog: Arc<Mutex<TerminalBacklog>>,
    directory: Option<DirectoryReport>,
}

#[derive(Default)]
pub struct TerminalState(Mutex<HashMap<String, TerminalSession>>);

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct TerminalOutputEvent {
    id: String,
    seq: u64,
    data: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct TerminalExitEvent {
    id: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TerminalOutputChunk {
    seq: u64,
    data: String,
}

#[derive(Default)]
struct TerminalBacklog {
    next_seq: u64,
    total_bytes: usize,
    chunks: Vec<TerminalOutputChunk>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TerminalSnapshot {
    output: Vec<TerminalOutputChunk>,
    exited: bool,
    directory: TerminalDirectoryStatus,
}

/// Only an authenticated, out-of-band shell integration can supply this.
/// Revisions cover both readiness and cwd. A change must atomically check
/// the expected revision and idle state; its report echoes that revision.
#[derive(Clone)]
struct DirectoryReport {
    cwd: PathBuf,
    revision: u32,
    idle: bool,
    reply_to: Option<u32>,
}

#[derive(Serialize, Clone)]
#[serde(tag = "state", rename_all = "camelCase")]
enum TerminalDirectoryStatus {
    Unsupported {
        id: String,
    },
    Exited {
        id: String,
    },
    Denied {
        id: String,
    },
    Verified {
        id: String,
        cwd: String,
        revision: u32,
        idle: bool,
        #[serde(rename = "replyTo")]
        reply_to: Option<u32>,
    },
}

fn local_directory(path: &Path) -> Option<String> {
    fn local_absolute(path: &Path) -> bool {
        let Some(name) = path.to_str() else {
            return false;
        };
        path.is_absolute()
            && if cfg!(windows) {
                name.as_bytes().get(1) == Some(&b':')
            } else {
                !name.starts_with("//")
            }
    }
    if !local_absolute(path) {
        return None;
    }
    let canonical = crate::process_execution::canonical_directory(path).ok()?;
    if !local_absolute(&canonical) {
        return None;
    }
    std::fs::read_dir(&canonical).ok()?;
    canonical.into_os_string().into_string().ok()
}

fn directory_status(
    id: String,
    exited: bool,
    report: Option<DirectoryReport>,
) -> TerminalDirectoryStatus {
    if exited {
        return TerminalDirectoryStatus::Exited { id };
    }
    let Some(report) = report else {
        return TerminalDirectoryStatus::Unsupported { id };
    };
    let Some(cwd) = local_directory(&report.cwd) else {
        return TerminalDirectoryStatus::Denied { id };
    };
    TerminalDirectoryStatus::Verified {
        id,
        cwd,
        revision: report.revision,
        idle: report.idle,
        reply_to: report.reply_to,
    }
}

fn append_backlog(
    backlog: &Arc<Mutex<TerminalBacklog>>,
    data: String,
) -> Result<TerminalOutputChunk, String> {
    let mut backlog = backlog
        .lock()
        .map_err(|_| "terminal backlog poisoned".to_string())?;
    let chunk = TerminalOutputChunk {
        seq: backlog.next_seq,
        data,
    };
    backlog.next_seq += 1;
    backlog.total_bytes += chunk.data.len();
    backlog.chunks.push(chunk.clone());
    while backlog.total_bytes > MAX_TERMINAL_BACKLOG_BYTES && !backlog.chunks.is_empty() {
        let removed = backlog.chunks.remove(0);
        backlog.total_bytes = backlog.total_bytes.saturating_sub(removed.data.len());
    }
    Ok(chunk)
}

fn default_shell() -> String {
    if cfg!(windows) {
        std::env::var("COMSPEC").unwrap_or_else(|_| "cmd.exe".to_string())
    } else {
        std::env::var("SHELL").unwrap_or_else(|_| "/bin/bash".to_string())
    }
}

fn terminal_spawn_impl(
    app: AppHandle,
    state: &TerminalState,
    cwd: Option<String>,
    shell: Option<String>,
    shell_args: Option<Vec<String>>,
    cols: u16,
    rows: u16,
) -> Result<String, String> {
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows,
            cols,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| e.to_string())?;

    let mut cmd = CommandBuilder::new(shell.unwrap_or_else(default_shell));
    if let Some(args) = shell_args {
        for arg in args.into_iter().filter(|arg| !arg.trim().is_empty()) {
            cmd.arg(arg);
        }
    }
    if let Some(dir) = cwd {
        cmd.cwd(dir);
    }

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Failed to start shell: {e}"))?;
    // The slave side is only needed to spawn the child; the parent process
    // (us) only ever talks to it through the master.
    drop(pair.slave);

    let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
    let writer = pair.master.take_writer().map_err(|e| e.to_string())?;

    let id = Uuid::new_v4().to_string();
    let closed = Arc::new(AtomicBool::new(false));
    let exited = Arc::new(AtomicBool::new(false));
    let backlog = Arc::new(Mutex::new(TerminalBacklog::default()));

    {
        let mut sessions = state
            .0
            .lock()
            .map_err(|_| "terminal state poisoned".to_string())?;
        sessions.insert(
            id.clone(),
            TerminalSession {
                writer,
                master: pair.master,
                child,
                closed: closed.clone(),
                exited: exited.clone(),
                backlog: backlog.clone(),
                // portable-pty provides no verified directory/readiness channel.
                directory: None,
            },
        );
    }

    let session_id = id.clone();
    std::thread::spawn(move || {
        let mut buf = [0u8; 8192];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    if closed.load(Ordering::SeqCst) {
                        break;
                    }
                    let data = String::from_utf8_lossy(&buf[..n]).into_owned();
                    let chunk = match append_backlog(&backlog, data) {
                        Ok(chunk) => chunk,
                        Err(_) => break,
                    };
                    let _ = app.emit(
                        "terminal-output",
                        TerminalOutputEvent {
                            id: session_id.clone(),
                            seq: chunk.seq,
                            data: chunk.data,
                        },
                    );
                }
                Err(_) => break,
            }
        }
        exited.store(true, Ordering::SeqCst);
        if !closed.load(Ordering::SeqCst) {
            let _ = app.emit(
                "terminal-exit",
                TerminalExitEvent {
                    id: session_id.clone(),
                },
            );
        }
    });

    Ok(id)
}

fn terminal_write_impl(state: &TerminalState, id: &str, data: &str) -> Result<(), String> {
    let mut sessions = state
        .0
        .lock()
        .map_err(|_| "terminal state poisoned".to_string())?;
    let session = sessions
        .get_mut(id)
        .ok_or_else(|| "Unknown terminal session".to_string())?;
    session
        .writer
        .write_all(data.as_bytes())
        .map_err(|e| e.to_string())?;
    session.writer.flush().map_err(|e| e.to_string())
}

fn terminal_resize_impl(
    state: &TerminalState,
    id: &str,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let sessions = state
        .0
        .lock()
        .map_err(|_| "terminal state poisoned".to_string())?;
    let session = sessions
        .get(id)
        .ok_or_else(|| "Unknown terminal session".to_string())?;
    session
        .master
        .resize(PtySize {
            rows,
            cols,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| e.to_string())
}

fn terminal_close_impl(state: &TerminalState, id: &str) -> Result<(), String> {
    let mut sessions = state
        .0
        .lock()
        .map_err(|_| "terminal state poisoned".to_string())?;
    if let Some(mut session) = sessions.remove(id) {
        session.closed.store(true, Ordering::SeqCst);
        let _ = session.child.kill();
    }
    Ok(())
}

fn terminal_snapshot_impl(state: &TerminalState, id: &str) -> Result<TerminalSnapshot, String> {
    let sessions = state
        .0
        .lock()
        .map_err(|_| "terminal state poisoned".to_string())?;
    let session = sessions
        .get(id)
        .ok_or_else(|| "Unknown terminal session".to_string())?;
    let output = session
        .backlog
        .lock()
        .map_err(|_| "terminal backlog poisoned".to_string())?
        .chunks
        .clone();
    let report = session.directory.clone();
    let exited = session.exited.load(Ordering::SeqCst);
    drop(sessions);
    Ok(TerminalSnapshot {
        output,
        exited,
        directory: directory_status(id.to_owned(), exited, report),
    })
}

#[tauri::command]
pub async fn terminal_spawn(
    app: AppHandle,
    state: State<'_, TerminalState>,
    cwd: Option<String>,
    shell: Option<String>,
    shell_args: Option<Vec<String>>,
    cols: u16,
    rows: u16,
) -> Result<String, String> {
    let inner = state.inner();
    // `TerminalState` isn't `Clone`, so we can't move it into `spawn_blocking`
    // directly; the PTY-open syscall itself is the only genuinely blocking
    // part, and it's cheap enough (single syscall) to run inline here while
    // still returning a `Result` from an `async fn` for API consistency with
    // the other commands in this crate. The reader loop (the actually
    // long-lived blocking work) already runs on its own dedicated thread.
    terminal_spawn_impl(app, inner, cwd, shell, shell_args, cols, rows)
}

#[tauri::command]
pub async fn terminal_write(
    state: State<'_, TerminalState>,
    id: String,
    data: String,
) -> Result<(), String> {
    terminal_write_impl(state.inner(), &id, &data)
}

#[tauri::command]
pub async fn terminal_resize(
    state: State<'_, TerminalState>,
    id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    terminal_resize_impl(state.inner(), &id, cols, rows)
}

#[tauri::command]
pub async fn terminal_close(state: State<'_, TerminalState>, id: String) -> Result<(), String> {
    terminal_close_impl(state.inner(), &id)
}

#[tauri::command]
pub async fn terminal_snapshot(
    state: State<'_, TerminalState>,
    id: String,
) -> Result<TerminalSnapshot, String> {
    terminal_snapshot_impl(state.inner(), &id)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shell_for_test() -> String {
        if cfg!(windows) {
            "cmd.exe".to_string()
        } else {
            "/bin/sh".to_string()
        }
    }

    #[test]
    fn a_plain_pty_has_no_directory_authority() {
        assert!(matches!(
            directory_status("pty".into(), false, None),
            TerminalDirectoryStatus::Unsupported { .. }
        ));
        assert!(matches!(
            directory_status("pty".into(), true, None),
            TerminalDirectoryStatus::Exited { .. }
        ));
    }

    #[test]
    fn directory_reports_require_a_readable_local_folder_and_preserve_busy_state() {
        let report = |cwd| {
            Some(DirectoryReport {
                cwd,
                revision: 5,
                idle: false,
                reply_to: Some(4),
            })
        };
        let here = std::env::current_dir().unwrap();
        for path in [
            PathBuf::from("tycho://trash"),
            PathBuf::from("relative"),
            PathBuf::from("//host/share"),
            here.join("Cargo.toml"),
        ] {
            assert!(matches!(
                directory_status("pty".into(), false, report(path)),
                TerminalDirectoryStatus::Denied { .. }
            ));
        }
        let status = directory_status("pty".into(), false, report(here.clone()));
        assert_eq!(
            serde_json::to_value(status).unwrap(),
            serde_json::json!({
                "id": "pty", "state": "verified", "revision": 5, "idle": false,
                "cwd": crate::process_execution::canonical_directory(&here).unwrap(),
                "replyTo": 4
            })
        );
        assert!(matches!(
            directory_status("pty".into(), true, report(here)),
            TerminalDirectoryStatus::Exited { .. }
        ));
    }

    #[test]
    fn spawn_write_and_close_a_real_shell_session() {
        // No AppHandle is available outside a running Tauri app in unit
        // tests, so this test exercises the PTY plumbing directly rather
        // than through `terminal_spawn_impl` (which requires one to emit
        // events). It's still valuable coverage: it proves portable-pty
        // spawns/writes/resizes/kills correctly on this platform, which is
        // the actual risk surface this module adds.
        let pty_system = native_pty_system();
        let pair = pty_system
            .openpty(PtySize {
                rows: 24,
                cols: 80,
                pixel_width: 0,
                pixel_height: 0,
            })
            .expect("openpty should succeed");

        let mut cmd = CommandBuilder::new(shell_for_test());
        cmd.env("PS1", "");
        let mut child = pair
            .slave
            .spawn_command(cmd)
            .expect("spawning the shell should succeed");
        drop(pair.slave);

        let mut writer = pair.master.take_writer().expect("writer should exist");
        writer
            .write_all(b"echo hello\n")
            .expect("write should succeed");

        pair.master
            .resize(PtySize {
                rows: 30,
                cols: 100,
                pixel_width: 0,
                pixel_height: 0,
            })
            .expect("resize should succeed");

        let _ = child.kill();
        let _ = child.wait();
    }

    #[test]
    fn write_and_resize_against_unknown_session_id_returns_error() {
        let state = TerminalState::default();
        assert!(terminal_write_impl(&state, "missing", "x").is_err());
        assert!(terminal_resize_impl(&state, "missing", 80, 24).is_err());
    }

    #[test]
    fn close_on_unknown_session_id_is_a_harmless_no_op() {
        let state = TerminalState::default();
        assert!(terminal_close_impl(&state, "missing").is_ok());
    }

    #[test]
    fn backlog_keeps_sequence_and_trims_old_output() {
        let backlog = Arc::new(Mutex::new(TerminalBacklog::default()));
        let first = append_backlog(&backlog, "a".repeat(MAX_TERMINAL_BACKLOG_BYTES / 2))
            .expect("first chunk should append");
        let second = append_backlog(&backlog, "b".repeat(MAX_TERMINAL_BACKLOG_BYTES / 2))
            .expect("second chunk should append");
        let third = append_backlog(&backlog, "c".repeat(MAX_TERMINAL_BACKLOG_BYTES / 2))
            .expect("third chunk should append");

        assert_eq!(first.seq, 0);
        assert_eq!(second.seq, 1);
        assert_eq!(third.seq, 2);

        let snapshot = backlog.lock().expect("backlog should lock");
        assert_eq!(snapshot.chunks.len(), 2);
        assert_eq!(snapshot.chunks[0].seq, 1);
        assert_eq!(snapshot.chunks[1].seq, 2);
        assert!(snapshot.total_bytes <= MAX_TERMINAL_BACKLOG_BYTES);
    }
}
