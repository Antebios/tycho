use serde::Serialize;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowPlatformInfo {
    pub platform: &'static str,
    pub tiled_compositor: bool,
}

pub fn current_window_platform_info() -> WindowPlatformInfo {
    #[cfg(target_os = "linux")]
    {
        return WindowPlatformInfo {
            platform: "linux",
            tiled_compositor: is_tiled_compositor(
                std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE").as_deref(),
                std::env::var_os("SWAYSOCK").as_deref(),
                std::env::var("XDG_CURRENT_DESKTOP").ok().as_deref(),
            ),
        };
    }

    #[cfg(target_os = "macos")]
    {
        WindowPlatformInfo {
            platform: "macos",
            tiled_compositor: false,
        }
    }

    #[cfg(target_os = "windows")]
    {
        WindowPlatformInfo {
            platform: "windows",
            tiled_compositor: false,
        }
    }

    #[cfg(not(any(target_os = "linux", target_os = "macos", target_os = "windows")))]
    {
        WindowPlatformInfo {
            platform: "other",
            tiled_compositor: false,
        }
    }
}

#[cfg(any(target_os = "linux", test))]
fn is_tiled_compositor(
    hyprland_signature: Option<&std::ffi::OsStr>,
    sway_socket: Option<&std::ffi::OsStr>,
    current_desktop: Option<&str>,
) -> bool {
    hyprland_signature.is_some_and(|value| !value.is_empty())
        || sway_socket.is_some_and(|value| !value.is_empty())
        || current_desktop.is_some_and(|desktop| {
            desktop.split(':').any(|name| {
                matches!(
                    name.trim().to_ascii_lowercase().as_str(),
                    "hyprland" | "sway"
                )
            })
        })
}

#[cfg(test)]
mod tests {
    use super::is_tiled_compositor;
    use std::ffi::OsStr;

    #[test]
    fn detects_hyprland_and_sway_environment_markers() {
        assert!(is_tiled_compositor(
            Some(OsStr::new("instance")),
            None,
            None
        ));
        assert!(is_tiled_compositor(
            None,
            Some(OsStr::new("/run/user/1000/sway-ipc")),
            None
        ));
        assert!(is_tiled_compositor(None, None, Some("GNOME:Hyprland")));
        assert!(is_tiled_compositor(None, None, Some("sway")));
    }

    #[test]
    fn ignores_empty_or_unrelated_environment_values() {
        assert!(!is_tiled_compositor(Some(OsStr::new("")), None, None));
        assert!(!is_tiled_compositor(None, Some(OsStr::new("")), None));
        assert!(!is_tiled_compositor(None, None, Some("GNOME:ubuntu:KDE")));
        assert!(!is_tiled_compositor(None, None, None));
    }
}
