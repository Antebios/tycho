use crate::{kde_service, open_with};
use serde::Serialize;
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use uuid::Uuid;
pub fn describe_kde_service_actions(
    state: &LinuxActionState,
    paths: &[String],
) -> Result<LinuxActionDescription, String> {
    #[cfg(target_os = "linux")]
    {
        let canonical_paths = canonical_selection(paths)?;
        let mut actions = Vec::new();
        for service in kde_service::discover() {
            if !service.supports(&canonical_paths) {
                continue;
            }
            for action in service.actions {
                let Ok(argv) =
                    action.expand(&canonical_paths, &service.name, &service.desktop_path)
                else {
                    continue;
                };
                actions.push(LinuxActionDescriptor {
                    provider_id: KDE_SERVICE_PROVIDER_ID.to_string(),
                    title: action.name,
                    enabled: true,
                    invocation_token: state
                        .insert_kde_service_invocation(canonical_paths.clone(), argv)?,
                });
            }
        }
        Ok(LinuxActionDescription { actions })
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (state, paths);
        Ok(LinuxActionDescription {
            actions: Vec::new(),
        })
    }
}

pub fn invoke_kde_service_action(
    state: &LinuxActionState,
    invocation_token: &str,
    paths: &[String],
) -> LinuxActionInvocationResult {
    #[cfg(target_os = "linux")]
    {
        let Some(invocation) = state.take_kde_service_invocation(invocation_token) else {
            return unavailable_result();
        };
        let Ok(current_paths) = canonical_selection(paths) else {
            return unavailable_result();
        };
        if current_paths != invocation.paths || invocation.argv.is_empty() {
            return unavailable_result();
        }
        match Command::new(&invocation.argv[0])
            .args(&invocation.argv[1..])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
        {
            Ok(_) => invoked_result(),
            Err(_) => failed_result("The selected KDE service action could not be started."),
        }
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (state, invocation_token, paths);
        unavailable_result()
    }
}

fn canonical_selection(paths: &[String]) -> Result<Vec<PathBuf>, String> {
    if paths.is_empty() {
        return Err("Select at least one file or folder first.".to_string());
    }
    paths
        .iter()
        .map(|path| {
            Path::new(path)
                .canonicalize()
                .map_err(|error| format!("Could not resolve the selected item: {error}"))
        })
        .collect()
}

fn invoked_result() -> LinuxActionInvocationResult {
    LinuxActionInvocationResult {
        outcome: "invoked".to_string(),
        message: None,
    }
}

fn failed_result(message: &str) -> LinuxActionInvocationResult {
    LinuxActionInvocationResult {
        outcome: "failed".to_string(),
        message: Some(message.to_string()),
    }
}

const GNOME_GIO_PROVIDER_ID: &str = "gnome-gio";
const KDE_SERVICE_PROVIDER_ID: &str = "kde-services";
const TOKEN_LIFETIME: Duration = Duration::from_secs(30);

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinuxActionProviderStatus {
    pub available: bool,
    pub message: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinuxActionDescriptor {
    pub provider_id: String,
    pub title: String,
    pub enabled: bool,
    pub invocation_token: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinuxActionDescription {
    pub actions: Vec<LinuxActionDescriptor>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinuxActionInvocationResult {
    pub outcome: String,
    pub message: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KdeServiceMenuSource {
    pub id: String,
    pub name: String,
    pub source: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KdeServiceMenuInventory {
    pub available: bool,
    pub sources: Vec<KdeServiceMenuSource>,
    pub message: Option<String>,
}

#[derive(Clone)]
struct GnomeGioInvocation {
    path: PathBuf,
    application_id: String,
    expires_at: Instant,
}

#[derive(Clone)]
struct KdeServiceInvocation {
    paths: Vec<PathBuf>,
    argv: Vec<String>,
    expires_at: Instant,
}

#[derive(Clone, Default)]
pub struct LinuxActionState {
    gnome_gio_invocations: Arc<Mutex<HashMap<String, GnomeGioInvocation>>>,
    kde_service_invocations: Arc<Mutex<HashMap<String, KdeServiceInvocation>>>,
}

impl LinuxActionState {
    fn insert_gnome_gio_invocation(
        &self,
        path: PathBuf,
        application_id: String,
    ) -> Result<String, String> {
        let token = Uuid::new_v4().to_string();
        let mut invocations = self
            .gnome_gio_invocations
            .lock()
            .map_err(|_| "GIO action state is unavailable.".to_string())?;
        let now = Instant::now();
        invocations.retain(|_, invocation| invocation.expires_at > now);
        invocations.insert(
            token.clone(),
            GnomeGioInvocation {
                path,
                application_id,
                expires_at: now + TOKEN_LIFETIME,
            },
        );
        Ok(token)
    }

    fn take_gnome_gio_invocation(&self, token: &str) -> Option<GnomeGioInvocation> {
        let Ok(mut invocations) = self.gnome_gio_invocations.lock() else {
            return None;
        };
        let now = Instant::now();
        invocations.retain(|_, invocation| invocation.expires_at > now);
        invocations.remove(token)
    }

    fn insert_kde_service_invocation(
        &self,
        paths: Vec<PathBuf>,
        argv: Vec<String>,
    ) -> Result<String, String> {
        let token = Uuid::new_v4().to_string();
        let mut invocations = self
            .kde_service_invocations
            .lock()
            .map_err(|_| "KDE service action state is unavailable.".to_string())?;
        let now = Instant::now();
        invocations.retain(|_, invocation| invocation.expires_at > now);
        invocations.insert(
            token.clone(),
            KdeServiceInvocation {
                paths,
                argv,
                expires_at: now + TOKEN_LIFETIME,
            },
        );
        Ok(token)
    }

    fn take_kde_service_invocation(&self, token: &str) -> Option<KdeServiceInvocation> {
        let Ok(mut invocations) = self.kde_service_invocations.lock() else {
            return None;
        };
        let now = Instant::now();
        invocations.retain(|_, invocation| invocation.expires_at > now);
        invocations.remove(token)
    }
}

pub fn gnome_gio_status() -> LinuxActionProviderStatus {
    #[cfg(target_os = "linux")]
    {
        LinuxActionProviderStatus {
            available: true,
            message: None,
        }
    }

    #[cfg(not(target_os = "linux"))]
    {
        LinuxActionProviderStatus {
            available: false,
            message: Some("GIO application actions are available on Linux only.".to_string()),
        }
    }
}

pub fn kde_service_status() -> LinuxActionProviderStatus {
    let inventory = kde_service_inventory();
    LinuxActionProviderStatus {
        available: inventory.available,
        message: inventory.message,
    }
}

pub fn kde_service_inventory() -> KdeServiceMenuInventory {
    #[cfg(target_os = "linux")]
    {
        let sources = kde_service::discover()
            .into_iter()
            .map(|service| KdeServiceMenuSource {
                id: service.id,
                name: service.name,
                source: service.source,
            })
            .collect::<Vec<_>>();
        KdeServiceMenuInventory {
            available: !sources.is_empty(),
            sources,
            message: None,
        }
    }
    #[cfg(not(target_os = "linux"))]
    {
        KdeServiceMenuInventory {
            available: false,
            sources: Vec::new(),
            message: Some("KDE service-menu actions are available on Linux only.".to_string()),
        }
    }
}

pub fn describe_gnome_gio_actions(
    state: &LinuxActionState,
    paths: &[String],
) -> Result<LinuxActionDescription, String> {
    #[cfg(target_os = "linux")]
    {
        if paths.len() != 1 {
            return Ok(LinuxActionDescription {
                actions: Vec::new(),
            });
        }

        let path = open_with::canonical_file_path(&paths[0])?;
        let actions = open_with::linux_applications(&path)
            .into_iter()
            .map(|application| {
                Ok(LinuxActionDescriptor {
                    provider_id: GNOME_GIO_PROVIDER_ID.to_string(),
                    title: application.name,
                    enabled: true,
                    invocation_token: state
                        .insert_gnome_gio_invocation(path.clone(), application.id)?,
                })
            })
            .collect::<Result<Vec<_>, String>>()?;
        Ok(LinuxActionDescription { actions })
    }

    #[cfg(not(target_os = "linux"))]
    {
        let _ = (state, paths);
        Ok(LinuxActionDescription {
            actions: Vec::new(),
        })
    }
}
pub fn invoke_gnome_gio_action(
    state: &LinuxActionState,
    invocation_token: &str,
    paths: &[String],
) -> LinuxActionInvocationResult {
    #[cfg(target_os = "linux")]
    {
        let Some(invocation) = state.take_gnome_gio_invocation(invocation_token) else {
            return unavailable_result();
        };
        if paths.len() != 1 {
            return unavailable_result();
        }
        let Ok(current_path) = open_with::canonical_file_path(&paths[0]) else {
            return unavailable_result();
        };
        if current_path != invocation.path {
            return unavailable_result();
        }

        match open_with::open_with_application(
            &current_path.display().to_string(),
            Some(&invocation.application_id),
        ) {
            Ok(()) => LinuxActionInvocationResult {
                outcome: "invoked".to_string(),
                message: None,
            },
            Err(_) => LinuxActionInvocationResult {
                outcome: "failed".to_string(),
                message: Some("The selected application could not be started.".to_string()),
            },
        }
    }

    #[cfg(not(target_os = "linux"))]
    {
        let _ = (state, invocation_token, paths);
        unavailable_result()
    }
}

fn unavailable_result() -> LinuxActionInvocationResult {
    LinuxActionInvocationResult {
        outcome: "unavailable".to_string(),
        message: Some(
            "This system action is no longer available. Open the menu again.".to_string(),
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unknown_token_is_unavailable() {
        let result = invoke_gnome_gio_action(&LinuxActionState::default(), "missing", &[]);
        assert_eq!(result.outcome, "unavailable");
        assert!(result.message.is_some());
    }

    #[test]
    fn kde_invocation_tokens_can_only_be_consumed_once() {
        let state = LinuxActionState::default();
        let token = state
            .insert_kde_service_invocation(
                vec![PathBuf::from("selected.txt")],
                vec!["tool".into(), "selected.txt".into()],
            )
            .unwrap();

        assert!(state.take_kde_service_invocation(&token).is_some());
        assert!(state.take_kde_service_invocation(&token).is_none());
    }

    #[test]
    fn expired_kde_invocation_tokens_are_rejected() {
        let state = LinuxActionState::default();
        state.kde_service_invocations.lock().unwrap().insert(
            "expired".into(),
            KdeServiceInvocation {
                paths: vec![PathBuf::from("selected.txt")],
                argv: vec!["tool".into()],
                expires_at: Instant::now() - Duration::from_secs(1),
            },
        );

        assert!(state.take_kde_service_invocation("expired").is_none());
        assert!(state.kde_service_invocations.lock().unwrap().is_empty());
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn changed_selection_rejects_kde_invocation_before_spawn() {
        let root = std::env::temp_dir().join(format!("tycho-kde-stale-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&root).unwrap();
        let original = root.join("original.txt");
        let current = root.join("current.txt");
        let marker = root.join("invoked");
        std::fs::write(&original, "original").unwrap();
        std::fs::write(&current, "current").unwrap();

        let state = LinuxActionState::default();
        let token = state
            .insert_kde_service_invocation(
                vec![original.canonicalize().unwrap()],
                vec![
                    "/usr/bin/touch".into(),
                    marker.to_string_lossy().into_owned(),
                ],
            )
            .unwrap();
        let result =
            invoke_kde_service_action(&state, &token, &[current.to_string_lossy().into_owned()]);

        assert_eq!(result.outcome, "unavailable");
        assert!(!marker.exists());
        std::fs::remove_dir_all(root).unwrap();
    }
}
