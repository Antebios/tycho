//! Opt-in Open VSX registry client.
//!
//! This module is the only network boundary for extension discovery and
//! installation. It accepts HTTPS registries plus loopback HTTP for local
//! development, and verifies every requested URL and redirect stays on the
//! configured origin before bytes reach the extension installer.

use serde::Serialize;
use serde_json::Value as JsonValue;
use std::{path::Path, time::Duration};
use url::Url;

use crate::extensions::{self, InstalledExtension};

const USER_AGENT: &str = "Tycho/0.1 (Open VSX client)";
const MAX_REDIRECTS: usize = 3;
const MAX_SEARCH_BYTES: u64 = 2 * 1024 * 1024;
const MAX_VSIX_BYTES: u64 = 128 * 1024 * 1024;
const MAX_QUERY_LENGTH: usize = 128;
const OPEN_VSX_ORIGIN: &str = "https://open-vsx.org";
const OPEN_VSX_ARTIFACT_ORIGIN: &str = "https://openvsx.eclipsecontent.org";
const OPEN_VSX_CATEGORIES: [&str; 10] = [
    "Themes",
    "Extension Packs",
    "Programming Languages",
    "Snippets",
    "Keymaps",
    "SCM Providers",
    "Debuggers",
    "Formatters",
    "Linters",
    "Testing",
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenVsxExtension {
    pub namespace: String,
    pub name: String,
    pub version: String,
    pub category: String,
    pub display_name: String,
    pub description: Option<String>,
    pub license: Option<String>,
    pub download_count: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenVsxSearchPage {
    pub extensions: Vec<OpenVsxExtension>,
    pub total: u64,
}

#[derive(Clone)]
pub struct OpenVsxClient {
    base: Url,
    artifact_origin: Option<Url>,
    agent: ureq::Agent,
}

impl OpenVsxClient {
    pub fn new(base_url: &str) -> Result<Self, String> {
        let base = validate_registry_url(base_url)?;
        let artifact_origin = if base.origin().ascii_serialization() == OPEN_VSX_ORIGIN {
            Some(
                Url::parse(OPEN_VSX_ARTIFACT_ORIGIN)
                    .map_err(|error| format!("Open VSX artifact origin is invalid: {error}"))?,
            )
        } else {
            None
        };
        let config = ureq::Agent::config_builder()
            .timeout_global(Some(Duration::from_secs(20)))
            // Respect Windows/macOS/Linux managed roots, including an
            // enterprise TLS-inspection CA, while retaining full chain and
            // hostname validation through rustls-platform-verifier.
            .tls_config(
                ureq::tls::TlsConfig::builder()
                    .root_certs(ureq::tls::RootCerts::PlatformVerifier)
                    .build(),
            )
            // Redirects are followed manually so every Location is verified.
            .max_redirects(0)
            .build();
        Ok(Self {
            base,
            artifact_origin,
            agent: ureq::Agent::new_with_config(config),
        })
    }

    pub fn search(&self, query: &str, category: &str) -> Result<OpenVsxSearchPage, String> {
        let query = query.trim();
        if query.len() > MAX_QUERY_LENGTH {
            return Err(format!(
                "Search queries cannot exceed {MAX_QUERY_LENGTH} characters."
            ));
        }
        validate_category(category)?;

        let mut url = self.endpoint("api/-/search")?;
        url.query_pairs_mut()
            .append_pair("category", category)
            .append_pair("query", query);
        let response: JsonValue =
            serde_json::from_slice(&self.get_bytes(url, MAX_SEARCH_BYTES, false)?)
                .map_err(|error| format!("Open VSX returned invalid search data: {error}"))?;
        let extensions: Vec<OpenVsxExtension> = response
            .get("extensions")
            .and_then(JsonValue::as_array)
            .map(|items| {
                items
                    .iter()
                    .filter_map(|item| parse_extension(item, category))
                    .collect()
            })
            .unwrap_or_default();
        let total = response
            .get("totalSize")
            .or_else(|| response.get("total"))
            .and_then(JsonValue::as_u64)
            .unwrap_or(extensions.len() as u64);
        Ok(OpenVsxSearchPage { extensions, total })
    }

    pub fn install(
        &self,
        app_config_dir: &Path,
        namespace: &str,
        name: &str,
        version: &str,
    ) -> Result<InstalledExtension, String> {
        let mut metadata_url = self.endpoint("api")?;
        {
            let mut segments = metadata_url
                .path_segments_mut()
                .map_err(|_| "Open VSX URL cannot be used as a registry base.".to_string())?;
            segments.pop_if_empty();
            segments.push(namespace);
            segments.push(name);
            segments.push(version);
        }
        let metadata: JsonValue =
            serde_json::from_slice(&self.get_bytes(metadata_url, MAX_SEARCH_BYTES, false)?)
                .map_err(|error| {
                    format!("Open VSX returned invalid extension metadata: {error}")
                })?;
        let download = metadata
            .pointer("/files/download")
            .and_then(JsonValue::as_str)
            .ok_or_else(|| "Open VSX did not provide a VSIX download URL.".to_string())?;
        let download_url = self
            .base
            .join(download)
            .map_err(|error| format!("Open VSX provided an invalid VSIX download URL: {error}"))?;
        self.require_same_origin(&download_url)?;
        let bytes = self.get_bytes(download_url, MAX_VSIX_BYTES, true)?;

        let temp_path = std::env::temp_dir().join(format!(
            "tycho-openvsx-{}-{}-{}.vsix",
            sanitize_temp_segment(namespace),
            sanitize_temp_segment(name),
            sanitize_temp_segment(version)
        ));
        std::fs::write(&temp_path, bytes)
            .map_err(|error| format!("Could not stage the Open VSX download: {error}"))?;
        let result = extensions::install_extension_from_vsix(app_config_dir, &temp_path);
        let _ = std::fs::remove_file(&temp_path);
        result
    }

    fn endpoint(&self, path: &str) -> Result<Url, String> {
        let url = self
            .base
            .join(path)
            .map_err(|error| format!("Could not form Open VSX endpoint URL: {error}"))?;
        self.require_same_origin(&url)?;
        Ok(url)
    }

    fn require_same_origin(&self, url: &Url) -> Result<(), String> {
        if same_origin(&self.base, url) {
            Ok(())
        } else {
            Err("Open VSX redirected outside the configured registry origin.".to_string())
        }
    }

    fn require_download_origin(&self, url: &Url) -> Result<(), String> {
        if same_origin(&self.base, url)
            || self
                .artifact_origin
                .as_ref()
                .is_some_and(|origin| same_origin(origin, url))
        {
            Ok(())
        } else {
            Err("Open VSX download redirected outside the configured registry origin.".to_string())
        }
    }

    fn get_bytes(
        &self,
        initial: Url,
        max_bytes: u64,
        allow_artifact_origin: bool,
    ) -> Result<Vec<u8>, String> {
        if allow_artifact_origin {
            self.require_download_origin(&initial)?;
        } else {
            self.require_same_origin(&initial)?;
        }
        let mut url = initial;
        for _ in 0..=MAX_REDIRECTS {
            let mut response = self
                .agent
                .get(url.as_str())
                .header("User-Agent", USER_AGENT)
                .call()
                .map_err(|error| format!("Open VSX request failed: {error}"))?;
            let status = response.status().as_u16();
            if (300..400).contains(&status) {
                let location = response
                    .headers()
                    .get("location")
                    .and_then(|value| value.to_str().ok())
                    .ok_or_else(|| {
                        "Open VSX sent a redirect without a Location header.".to_string()
                    })?;
                let next = url
                    .join(location)
                    .map_err(|error| format!("Open VSX sent an invalid redirect URL: {error}"))?;
                if allow_artifact_origin {
                    self.require_download_origin(&next)?;
                } else {
                    self.require_same_origin(&next)?;
                }
                url = next;
                continue;
            }
            if status == 429 {
                let retry_after = response
                    .headers()
                    .get("retry-after")
                    .and_then(|value| value.to_str().ok())
                    .unwrap_or("later");
                return Err(format!(
                    "Open VSX is rate limiting requests; try again after {retry_after}."
                ));
            }
            if !(200..300).contains(&status) {
                return Err(format!("Open VSX returned HTTP {status}."));
            }
            if let Some(length) = response
                .headers()
                .get("content-length")
                .and_then(|value| value.to_str().ok())
                .and_then(|value| value.parse::<u64>().ok())
            {
                if length > max_bytes {
                    return Err("Open VSX response exceeds the size limit.".to_string());
                }
            }
            return response
                .body_mut()
                .with_config()
                .limit(max_bytes)
                .read_to_vec()
                .map_err(|error| format!("Could not read Open VSX response: {error}"));
        }
        Err("Open VSX redirected too many times.".to_string())
    }
}

pub fn validate_registry_url(value: &str) -> Result<Url, String> {
    let mut url = Url::parse(value.trim())
        .map_err(|_| "The Open VSX registry URL is invalid.".to_string())?;
    let is_https = url.scheme() == "https";
    let is_loopback_http = url.scheme() == "http" && is_loopback_host(url.host_str());
    if !is_https && !is_loopback_http {
        return Err("The Open VSX registry must use HTTPS, except loopback HTTP.".to_string());
    }
    if url.username() != ""
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
    {
        return Err("The Open VSX registry URL must be a bare origin.".to_string());
    }
    if url.path() != "/" && !url.path().is_empty() {
        return Err("The Open VSX registry URL must not include a path.".to_string());
    }
    url.set_path("/");
    Ok(url)
}

fn is_loopback_host(host: Option<&str>) -> bool {
    matches!(host, Some("localhost") | Some("127.0.0.1") | Some("::1"))
}

fn validate_category(category: &str) -> Result<(), String> {
    if OPEN_VSX_CATEGORIES.contains(&category) {
        Ok(())
    } else {
        Err("The Open VSX extension category is not supported.".to_string())
    }
}

fn same_origin(left: &Url, right: &Url) -> bool {
    left.scheme() == right.scheme()
        && left.host_str() == right.host_str()
        && left.port_or_known_default() == right.port_or_known_default()
}

fn parse_extension(value: &JsonValue, category: &str) -> Option<OpenVsxExtension> {
    Some(OpenVsxExtension {
        namespace: value.get("namespace")?.as_str()?.to_string(),
        name: value.get("name")?.as_str()?.to_string(),
        version: value.get("version")?.as_str()?.to_string(),
        category: category.to_string(),
        display_name: value
            .get("displayName")
            .and_then(JsonValue::as_str)
            .unwrap_or_else(|| {
                value
                    .get("name")
                    .and_then(JsonValue::as_str)
                    .unwrap_or_default()
            })
            .to_string(),
        description: value
            .get("description")
            .and_then(JsonValue::as_str)
            .map(str::to_string),
        license: value
            .get("license")
            .and_then(JsonValue::as_str)
            .map(str::to_string),
        download_count: value
            .get("downloadCount")
            .or_else(|| value.get("downloads"))
            .and_then(JsonValue::as_u64),
    })
}

fn sanitize_temp_segment(value: &str) -> String {
    value
        .chars()
        .filter(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
        .take(64)
        .collect::<String>()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_https_and_loopback_http_registry_origins() {
        assert_eq!(
            validate_registry_url("https://open-vsx.org/")
                .unwrap()
                .as_str(),
            "https://open-vsx.org/"
        );
        assert_eq!(
            validate_registry_url("http://127.0.0.1:8080")
                .unwrap()
                .as_str(),
            "http://127.0.0.1:8080/"
        );
    }

    #[test]
    fn rejects_insecure_or_non_origin_registry_urls() {
        for value in [
            "http://open-vsx.org",
            "https://open-vsx.org/path",
            "https://user:secret@open-vsx.org",
            "https://open-vsx.org?query=true",
            "https://open-vsx.org#fragment",
            "not a url",
        ] {
            assert!(validate_registry_url(value).is_err(), "{value}");
        }
    }

    #[test]
    fn restricts_downloads_to_the_registry_and_official_artifact_origin() {
        let client = OpenVsxClient::new("https://open-vsx.org").unwrap();
        assert!(client
            .require_download_origin(&Url::parse("https://open-vsx.org/download.vsix").unwrap())
            .is_ok());
        assert!(client
            .require_download_origin(
                &Url::parse("https://openvsx.eclipsecontent.org/download.vsix").unwrap(),
            )
            .is_ok());
        assert!(client
            .require_download_origin(&Url::parse("https://cdn.example.test/download.vsix").unwrap())
            .is_err());

        let custom_client = OpenVsxClient::new("https://registry.example.test").unwrap();
        assert!(custom_client
            .require_download_origin(
                &Url::parse("https://openvsx.eclipsecontent.org/download.vsix").unwrap(),
            )
            .is_err());
        assert!(client
            .require_download_origin(&Url::parse("http://open-vsx.org/download.vsix").unwrap())
            .is_err());
    }

    #[test]
    fn parses_search_extensions_without_optional_metadata() {
        let parsed = parse_extension(
            &serde_json::json!({
                "namespace": "acme",
                "name": "icons",
                "version": "1.2.3"
            }),
            "Themes",
        )
        .unwrap();
        assert_eq!(parsed.display_name, "icons");
        assert_eq!(parsed.category, "Themes");
        assert_eq!(parsed.download_count, None);
    }

    #[test]
    fn restricts_searches_to_supported_categories() {
        assert!(validate_category("Themes").is_ok());
        assert!(validate_category("Unknown category").is_err());
    }
}
