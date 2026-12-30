use serde::Serialize;
use std::path::{Path, PathBuf};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenWithApplication {
    pub id: String,
    pub name: String,
    pub is_default: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenWithOptions {
    pub supported: bool,
    pub applications: Vec<OpenWithApplication>,
}

pub(crate) fn canonical_file_path(path: &str) -> Result<PathBuf, String> {
    let canonical = Path::new(path)
        .canonicalize()
        .map_err(|error| format!("Could not resolve the selected file: {error}"))?;
    if !canonical.is_file() {
        return Err("Open With is only available for files.".to_string());
    }
    Ok(canonical)
}

#[cfg(target_os = "linux")]
pub(crate) fn linux_applications(path: &Path) -> Vec<OpenWithApplication> {
    use gio::prelude::*;

    let (content_type, _) = gio::content_type_guess(Some(path), &[]);
    let default_id = gio::AppInfo::default_for_type(&content_type, false)
        .and_then(|application| application.id())
        .map(|id| id.to_string());

    let mut applications = gio::AppInfo::all_for_type(&content_type)
        .into_iter()
        .filter_map(|application| {
            let id = application.id()?.to_string();
            Some(OpenWithApplication {
                is_default: default_id.as_deref() == Some(id.as_str()),
                name: application.display_name().to_string(),
                id,
            })
        })
        .collect::<Vec<_>>();

    applications.sort_by(|left, right| {
        right
            .is_default
            .cmp(&left.is_default)
            .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
    });
    applications.dedup_by(|left, right| left.id == right.id);
    applications
}

pub fn available_applications(path: &str) -> Result<OpenWithOptions, String> {
    let path = canonical_file_path(path)?;

    #[cfg(target_os = "linux")]
    {
        Ok(OpenWithOptions {
            supported: true,
            applications: linux_applications(&path),
        })
    }

    #[cfg(not(target_os = "linux"))]
    {
        let _ = path;
        Ok(OpenWithOptions {
            supported: false,
            applications: Vec::new(),
        })
    }
}

pub(crate) fn open_default(path: &Path) -> Result<(), String> {
    let path = crate::external_drag::strip_verbatim_prefix(path);
    tauri_plugin_opener::open_path(path.display().to_string(), None::<String>)
        .map_err(|error| format!("Could not open the file with the system default: {error}"))
}

pub fn open_with_application(path: &str, application_id: Option<&str>) -> Result<(), String> {
    let path = canonical_file_path(path)?;

    if application_id.is_none_or(|id| id.trim().is_empty()) {
        return open_default(&path);
    }

    #[cfg(target_os = "linux")]
    {
        use gio::prelude::*;

        let application_id = application_id.expect("non-empty application id was checked above");
        let (content_type, _) = gio::content_type_guess(Some(&path), &[]);
        let application = gio::AppInfo::all_for_type(&content_type)
            .into_iter()
            .find(|candidate| candidate.id().as_deref() == Some(application_id))
            .ok_or_else(|| {
                "The selected application is no longer available for this file type.".to_string()
            })?;
        application
            .launch(&[gio::File::for_path(path)], gio::AppLaunchContext::NONE)
            .map_err(|error| {
                format!(
                    "Could not open the file with {}: {error}",
                    application.display_name()
                )
            })
    }

    #[cfg(not(target_os = "linux"))]
    {
        let _ = (path, application_id);
        Err("Open With application selection is not available on this platform yet.".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_directories() {
        let path = std::env::temp_dir();
        assert!(canonical_file_path(&path.display().to_string()).is_err());
    }
}
