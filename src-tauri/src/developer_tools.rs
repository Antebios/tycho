//! Suggested developer tools for the main toolbar (Alpha UX R10).
//!
//! `Open in VS Code` uses the ADR-027 local approval store but launches the
//! editor detached (ADR-027 Detached Launch Amendment): a GUI editor outlives
//! the action, so the contained, timed runner would close it.

use crate::process_execution::{canonical_directory, canonical_executable, spawn_detached};
use crate::toolbar_execution::{is_executable_approved, ToolbarExecutionState};
use serde::Serialize;
use std::ffi::OsString;
use std::path::{Path, PathBuf};

pub const VSCODE_ITEM_ID: &str = "suggested.openInVSCode";

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "outcome")]
pub enum OpenInEditorResult {
    Launched,
    #[serde(rename_all = "camelCase")]
    ApprovalRequired {
        executable_path: String,
    },
    Unavailable,
}

/// Per-user install first, then a machine-wide install (Windows).
#[cfg(windows)]
fn find_vscode(
    local_app_data: Option<OsString>,
    program_files: Option<OsString>,
    _path_var: Option<OsString>,
) -> Option<PathBuf> {
    let relative = Path::new("Microsoft VS Code").join("Code.exe");
    let per_user = local_app_data.map(|base| PathBuf::from(base).join("Programs").join(&relative));
    let machine = program_files.map(|base| PathBuf::from(base).join(&relative));
    [per_user, machine].into_iter().flatten().find(|candidate| candidate.is_file())
}

/// `code` on `PATH`, then the standard macOS application bundle.
#[cfg(unix)]
fn find_vscode(
    _local_app_data: Option<OsString>,
    _program_files: Option<OsString>,
    path_var: Option<OsString>,
) -> Option<PathBuf> {
    use std::os::unix::fs::PermissionsExt;
    let is_executable = |candidate: &Path| {
        std::fs::metadata(candidate)
            .map(|metadata| metadata.is_file() && metadata.permissions().mode() & 0o111 != 0)
            .unwrap_or(false)
    };
    if let Some(path_var) = path_var {
        for directory in std::env::split_paths(&path_var) {
            if !directory.is_absolute() {
                continue;
            }
            let candidate = directory.join("code");
            if is_executable(&candidate) {
                return Some(candidate);
            }
        }
    }
    let bundle = PathBuf::from(
        "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code",
    );
    (cfg!(target_os = "macos") && is_executable(&bundle)).then_some(bundle)
}

fn detect() -> Option<PathBuf> {
    find_vscode(
        std::env::var_os("LOCALAPPDATA"),
        std::env::var_os("ProgramFiles"),
        std::env::var_os("PATH"),
    )
    .and_then(|path| canonical_executable(&path).ok())
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeStatus {
    executable_path: Option<String>,
    approved: bool,
}

/// Detects VS Code and reports this profile's local approval, so the toolbar
/// can mark the suggested button while it still needs one-time approval.
/// Read-only: it never launches anything or changes trust.
#[tauri::command]
pub fn vscode_status(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    profile_name: String,
) -> Result<VsCodeStatus, String> {
    let Some(executable) = detect() else {
        return Ok(VsCodeStatus { executable_path: None, approved: false });
    };
    let approved = is_executable_approved(&app, &state, &profile_name, VSCODE_ITEM_ID, &executable)?;
    Ok(VsCodeStatus {
        executable_path: Some(executable.to_string_lossy().into_owned()),
        approved,
    })
}

fn launch_detached(executable: &Path, folder: &Path) -> Result<(), String> {
    spawn_detached(executable, [folder], None).map_err(|_| "VS Code could not be started.".to_string())
}

#[tauri::command]
pub fn open_in_vscode(
    app: tauri::AppHandle,
    state: tauri::State<'_, ToolbarExecutionState>,
    profile_name: String,
    path: String,
) -> Result<OpenInEditorResult, String> {
    let Some(executable) = detect() else {
        return Ok(OpenInEditorResult::Unavailable);
    };
    if !is_executable_approved(&app, &state, &profile_name, VSCODE_ITEM_ID, &executable)? {
        return Ok(OpenInEditorResult::ApprovalRequired {
            executable_path: executable.to_string_lossy().into_owned(),
        });
    }
    let folder = canonical_directory(Path::new(&path))?;
    launch_detached(&executable, &folder)?;
    Ok(OpenInEditorResult::Launched)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_root(name: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!("tycho-devtools-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        root
    }

    #[cfg(windows)]
    #[test]
    fn prefers_the_per_user_install() {
        let root = temp_root("win");
        let per_user = root.join("local").join("Programs").join("Microsoft VS Code");
        let machine = root.join("pf").join("Microsoft VS Code");
        std::fs::create_dir_all(&per_user).unwrap();
        std::fs::create_dir_all(&machine).unwrap();
        std::fs::write(machine.join("Code.exe"), b"").unwrap();
        assert_eq!(
            find_vscode(Some(root.join("local").into()), Some(root.join("pf").into()), None),
            Some(machine.join("Code.exe"))
        );
        std::fs::write(per_user.join("Code.exe"), b"").unwrap();
        assert_eq!(
            find_vscode(Some(root.join("local").into()), Some(root.join("pf").into()), None),
            Some(per_user.join("Code.exe"))
        );
        assert_eq!(find_vscode(None, None, None), None);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[cfg(unix)]
    #[test]
    fn finds_an_executable_code_on_path() {
        use std::os::unix::fs::PermissionsExt;
        let root = temp_root("unix");
        let bin = root.join("bin");
        std::fs::create_dir_all(&bin).unwrap();
        let code = bin.join("code");
        std::fs::write(&code, b"#!/bin/sh\n").unwrap();
        std::fs::set_permissions(&code, std::fs::Permissions::from_mode(0o644)).unwrap();
        let path_var = std::env::join_paths([OsString::from("relative"), bin.clone().into()]).ok();
        assert_eq!(find_vscode(None, None, path_var.clone()), None);
        std::fs::set_permissions(&code, std::fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(find_vscode(None, None, path_var), Some(code));
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn serializes_outcomes_for_the_frontend() {
        assert_eq!(
            serde_json::to_value(OpenInEditorResult::ApprovalRequired {
                executable_path: "/x/code".to_string()
            })
            .unwrap(),
            serde_json::json!({ "outcome": "approvalRequired", "executablePath": "/x/code" })
        );
        assert_eq!(
            serde_json::to_value(OpenInEditorResult::Launched).unwrap(),
            serde_json::json!({ "outcome": "launched" })
        );
        assert_eq!(
            serde_json::to_value(VsCodeStatus {
                executable_path: Some("/x/code".to_string()),
                approved: false,
            })
            .unwrap(),
            serde_json::json!({ "executablePath": "/x/code", "approved": false })
        );
    }
}
