use serde::{Deserialize, Serialize};
use tauri::{Manager, Runtime};
use tauri_plugin_log::{RotationStrategy, Target, TargetKind};

const LOG_TARGET: &str = "tycho::diagnostics";
const MAX_LOG_FILE_SIZE: u128 = 1024 * 1024;
const MAX_ARCHIVED_LOG_FILES: usize = 4;
const MAX_LOG_FILES: usize = MAX_ARCHIVED_LOG_FILES + 1;

#[derive(Clone, Copy, Debug)]
pub enum NativeDiagnosticEvent {
    StartupSplashFailsafe,
    PersonalLuaLoadFailure,
    PersonalLuaInvocationFailure,
    #[cfg(windows)]
    WindowsShellProbeFailure,
    WindowsShellMenuFailure,
    WindowsShellDescriptionFailure,
    WindowsShellActionFailure,
}

impl NativeDiagnosticEvent {
    fn code(self) -> &'static str {
        match self {
            Self::StartupSplashFailsafe => "startup_splash_failsafe",
            Self::PersonalLuaLoadFailure => "personal_lua_load_failure",
            Self::PersonalLuaInvocationFailure => "personal_lua_invocation_failure",
            #[cfg(windows)]
            Self::WindowsShellProbeFailure => "windows_shell_probe_failure",
            Self::WindowsShellMenuFailure => "windows_shell_menu_failure",
            Self::WindowsShellDescriptionFailure => "windows_shell_description_failure",
            Self::WindowsShellActionFailure => "windows_shell_action_failure",
        }
    }
}

#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FrontendDiagnosticEvent {
    UnhandledError,
    UnhandledRejection,
    StartupFailure,
}

impl FrontendDiagnosticEvent {
    fn code(self) -> &'static str {
        match self {
            Self::UnhandledError => "frontend_unhandled_error",
            Self::UnhandledRejection => "frontend_unhandled_rejection",
            Self::StartupFailure => "frontend_startup_failure",
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsInfo {
    directory: String,
    level: &'static str,
    max_file_size_bytes: u128,
    max_files: usize,
    automatic_upload: bool,
}

pub fn plugin<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_log::Builder::new()
        .clear_targets()
        .level(log::LevelFilter::Warn)
        .filter(|metadata| metadata.target() == LOG_TARGET)
        .max_file_size(MAX_LOG_FILE_SIZE)
        .rotation_strategy(RotationStrategy::KeepSome(MAX_ARCHIVED_LOG_FILES))
        .target(Target::new(TargetKind::LogDir { file_name: None }))
        .build()
}

pub fn install_panic_hook() {
    let previous_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |panic_info| {
        log::error!(target: LOG_TARGET, "event=rust_panic");
        previous_hook(panic_info);
    }));
}

pub fn report_native_warning(event: NativeDiagnosticEvent) {
    log::warn!(target: LOG_TARGET, "event={}", event.code());
}

#[tauri::command]
pub fn report_frontend_diagnostic(event: FrontendDiagnosticEvent) {
    log::error!(target: LOG_TARGET, "event={}", event.code());
}

#[tauri::command]
pub fn get_diagnostics_info(app: tauri::AppHandle) -> Result<DiagnosticsInfo, String> {
    let directory = app
        .path()
        .app_log_dir()
        .map_err(|_| "The diagnostics directory is unavailable".to_string())?;

    Ok(DiagnosticsInfo {
        directory: directory.display().to_string(),
        level: "warning and error",
        max_file_size_bytes: MAX_LOG_FILE_SIZE,
        max_files: MAX_LOG_FILES,
        automatic_upload: false,
    })
}

#[tauri::command]
pub fn open_logs_folder(app: tauri::AppHandle) -> Result<(), String> {
    let directory = app
        .path()
        .app_log_dir()
        .map_err(|_| "The diagnostics directory is unavailable".to_string())?;
    std::fs::create_dir_all(&directory)
        .map_err(|_| "Could not prepare the diagnostics directory".to_string())?;
    tauri_plugin_opener::open_path(directory.display().to_string(), None::<String>)
        .map_err(|_| "Could not open the diagnostics directory".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frontend_events_map_to_stable_path_free_codes() {
        assert_eq!(
            FrontendDiagnosticEvent::UnhandledError.code(),
            "frontend_unhandled_error"
        );
        assert_eq!(
            FrontendDiagnosticEvent::UnhandledRejection.code(),
            "frontend_unhandled_rejection"
        );
        assert_eq!(
            FrontendDiagnosticEvent::StartupFailure.code(),
            "frontend_startup_failure"
        );
    }

    #[test]
    fn native_events_map_to_stable_path_free_codes() {
        assert_eq!(
            NativeDiagnosticEvent::StartupSplashFailsafe.code(),
            "startup_splash_failsafe"
        );
        assert_eq!(
            NativeDiagnosticEvent::PersonalLuaLoadFailure.code(),
            "personal_lua_load_failure"
        );
        assert_eq!(
            NativeDiagnosticEvent::PersonalLuaInvocationFailure.code(),
            "personal_lua_invocation_failure"
        );
        #[cfg(windows)]
        assert_eq!(
            NativeDiagnosticEvent::WindowsShellProbeFailure.code(),
            "windows_shell_probe_failure"
        );
        assert_eq!(
            NativeDiagnosticEvent::WindowsShellMenuFailure.code(),
            "windows_shell_menu_failure"
        );
        assert_eq!(
            NativeDiagnosticEvent::WindowsShellDescriptionFailure.code(),
            "windows_shell_description_failure"
        );
        assert_eq!(
            NativeDiagnosticEvent::WindowsShellActionFailure.code(),
            "windows_shell_action_failure"
        );
    }

    #[test]
    fn retention_bound_includes_active_log() {
        assert_eq!(MAX_LOG_FILE_SIZE, 1024 * 1024);
        assert_eq!(MAX_ARCHIVED_LOG_FILES, 4);
        assert_eq!(MAX_LOG_FILES, 5);
    }
}
