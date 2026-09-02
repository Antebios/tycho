use std::{
    collections::BTreeMap,
    env, fs,
    path::{Path, PathBuf},
};

const MAX_DESKTOP_FILE_BYTES: u64 = 64 * 1024;

#[derive(Clone, Debug)]
pub struct ServiceMenu {
    pub id: String,
    pub name: String,
    pub source: String,
    pub desktop_path: PathBuf,
    pub mime_types: Vec<String>,
    pub protocols: Vec<String>,
    pub required_count: Option<usize>,
    pub actions: Vec<ServiceAction>,
}

#[derive(Clone, Debug)]
pub struct ServiceAction {
    pub name: String,
    pub exec: String,
}

impl ServiceMenu {
    pub fn supports(&self, paths: &[PathBuf]) -> bool {
        if paths.is_empty()
            || self
                .required_count
                .is_some_and(|count| count != paths.len())
        {
            return false;
        }
        if !self.protocols.is_empty() && !self.protocols.iter().any(|protocol| protocol == "file") {
            return false;
        }
        self.mime_types.is_empty()
            || paths
                .iter()
                .all(|path| matches_mime_type(&self.mime_types, path))
    }
}

impl ServiceAction {
    pub fn expand(
        &self,
        paths: &[PathBuf],
        service_name: &str,
        desktop_path: &Path,
    ) -> Result<Vec<String>, String> {
        let tokens = parse_exec(&self.exec)?;
        if tokens.is_empty() || is_shell_wrapper(&tokens) {
            return Err("KDE service menu uses an unsupported command wrapper.".to_string());
        }
        let first_path = paths
            .first()
            .ok_or_else(|| "KDE service menu requires a selection.".to_string())?;
        let mut argv = Vec::new();
        for token in tokens {
            match token.as_str() {
                "%F" => argv.extend(paths.iter().map(|path| path.display().to_string())),
                "%U" => argv.extend(paths.iter().map(|path| file_url(path))),
                _ => argv.push(expand_single_argument(
                    &token,
                    first_path,
                    service_name,
                    desktop_path,
                )?),
            }
        }
        if argv.is_empty() || argv.iter().any(|argument| argument.contains('\0')) {
            return Err("KDE service-menu command is invalid.".to_string());
        }
        Ok(argv)
    }
}

pub fn discover() -> Vec<ServiceMenu> {
    #[cfg(target_os = "linux")]
    {
        discover_from_directories(service_menu_directories())
    }
    #[cfg(not(target_os = "linux"))]
    {
        Vec::new()
    }
}

fn discover_from_directories(
    directories: impl IntoIterator<Item = (PathBuf, &'static str)>,
) -> Vec<ServiceMenu> {
    let mut discovered = BTreeMap::new();
    for (directory, source) in directories {
        let Ok(entries) = fs::read_dir(directory) else {
            continue;
        };
        let mut entries = entries.flatten().collect::<Vec<_>>();
        entries.sort_by_key(|entry| entry.file_name());
        for entry in entries {
            let path = entry.path();
            if path.extension().and_then(|extension| extension.to_str()) != Some("desktop") {
                continue;
            }
            let id = entry.file_name().to_string_lossy().to_string();
            if discovered.contains_key(&id) {
                continue;
            }
            if let Some(menu) = parse(&path, id.clone(), source) {
                discovered.insert(id, menu);
            }
        }
    }
    discovered.into_values().collect()
}

fn parse(path: &Path, id: String, source: &'static str) -> Option<ServiceMenu> {
    let metadata = fs::metadata(path).ok()?;
    if !metadata.is_file() || metadata.len() > MAX_DESKTOP_FILE_BYTES {
        return None;
    }
    let sections = parse_sections(&fs::read_to_string(path).ok()?);
    let entry = sections.get("Desktop Entry")?;
    if entry.get("Type")? != "Service"
        || entry.get("Terminal").is_some_and(|value| is_truthy(value))
        || entry
            .get("DBusActivatable")
            .is_some_and(|value| is_truthy(value))
        || entry.contains_key("X-KDE-Submenu")
    {
        return None;
    }
    let name = entry.get("Name")?.clone();
    let action_ids = desktop_list(entry.get("Actions"));
    let actions: Vec<ServiceAction> = if action_ids.is_empty() {
        action_from(entry, name.clone()).into_iter().collect()
    } else {
        action_ids
            .into_iter()
            .filter_map(|action_id| {
                sections
                    .get(&format!("Desktop Action {action_id}"))
                    .and_then(|section| action_from(section, action_id))
            })
            .collect()
    };
    if actions.is_empty() {
        return None;
    }
    Some(ServiceMenu {
        id,
        name,
        source: source.to_string(),
        desktop_path: path.to_path_buf(),
        mime_types: desktop_list(entry.get("MimeType")),
        protocols: desktop_list(entry.get("X-KDE-Protocols")),
        required_count: entry
            .get("X-KDE-RequiredNumberOfUrls")
            .and_then(|value| value.parse().ok()),
        actions,
    })
}

#[cfg(target_os = "linux")]
fn service_menu_directories() -> Vec<(PathBuf, &'static str)> {
    let data_home = env::var_os("XDG_DATA_HOME")
        .map(PathBuf::from)
        .or_else(|| dirs::home_dir().map(|home| home.join(".local/share")));
    let mut directories = data_home
        .into_iter()
        .map(|directory| (directory.join("kio/servicemenus"), "user"))
        .collect::<Vec<_>>();
    let data_dirs =
        env::var("XDG_DATA_DIRS").unwrap_or_else(|_| "/usr/local/share:/usr/share".to_string());
    directories.extend(
        data_dirs
            .split(':')
            .filter(|directory| !directory.is_empty())
            .map(|directory| (PathBuf::from(directory).join("kio/servicemenus"), "system")),
    );
    directories
}

fn action_from(section: &BTreeMap<String, String>, fallback_name: String) -> Option<ServiceAction> {
    let exec = section.get("Exec")?.trim();
    (!exec.is_empty()).then(|| ServiceAction {
        name: section.get("Name").cloned().unwrap_or(fallback_name),
        exec: exec.to_string(),
    })
}

fn parse_sections(contents: &str) -> BTreeMap<String, BTreeMap<String, String>> {
    let mut sections = BTreeMap::new();
    let mut current = None;
    for line in contents.lines().map(str::trim) {
        if line.is_empty() || line.starts_with('#') || line.starts_with(';') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            let section = line[1..line.len() - 1].to_string();
            sections
                .entry(section.clone())
                .or_insert_with(BTreeMap::new);
            current = Some(section);
        } else if let Some((key, value)) = line.split_once('=') {
            if let Some(section) = current.as_ref() {
                sections
                    .entry(section.clone())
                    .or_default()
                    .insert(key.trim().to_string(), unescape(value));
            }
        }
    }
    sections
}

fn unescape(value: &str) -> String {
    let mut result = String::new();
    let mut escaped = false;
    for character in value.chars() {
        if escaped {
            result.push(match character {
                's' => ' ',
                'n' => '\n',
                't' => '\t',
                'r' => '\r',
                '\\' => '\\',
                other => other,
            });
            escaped = false;
        } else if character == '\\' {
            escaped = true;
        } else {
            result.push(character);
        }
    }
    if escaped {
        result.push('\\');
    }
    result
}

fn desktop_list(value: Option<&String>) -> Vec<String> {
    value
        .map(|value| {
            value
                .split(';')
                .map(str::trim)
                .filter(|item| !item.is_empty())
                .map(ToString::to_string)
                .collect()
        })
        .unwrap_or_default()
}

fn is_truthy(value: &str) -> bool {
    matches!(value, "true" | "True" | "TRUE" | "1")
}

#[cfg(target_os = "linux")]
fn matches_mime_type(accepted: &[String], path: &Path) -> bool {
    if path.is_dir() {
        return accepted
            .iter()
            .any(|mime| mime == "inode/directory" || mime == "all/all");
    }
    let empty_bytes: &[u8] = b"";
    let (content_type, _) = gio::content_type_guess(Some(path), empty_bytes);
    let mime_type = gio::content_type_get_mime_type(content_type.as_str())
        .map(|mime| mime.to_string())
        .unwrap_or_else(|| "application/octet-stream".to_string());
    accepted.iter().any(|candidate| {
        candidate == "all/all"
            || candidate == &mime_type
            || candidate
                .strip_suffix("/*")
                .is_some_and(|prefix| mime_type.starts_with(&format!("{prefix}/")))
    })
}

#[cfg(not(target_os = "linux"))]
fn matches_mime_type(_accepted: &[String], _path: &Path) -> bool {
    false
}

fn parse_exec(value: &str) -> Result<Vec<String>, String> {
    let mut tokens = Vec::new();
    let mut token = String::new();
    let mut quoted = false;
    let mut escaped = false;
    for character in value.chars() {
        if escaped {
            token.push(character);
            escaped = false;
        } else if character == '\\' {
            escaped = true;
        } else if character == '"' {
            quoted = !quoted;
        } else if character.is_whitespace() && !quoted {
            if !token.is_empty() {
                tokens.push(std::mem::take(&mut token));
            }
        } else {
            token.push(character);
        }
    }
    if escaped || quoted {
        return Err("KDE service-menu Exec contains incomplete quoting.".to_string());
    }
    if !token.is_empty() {
        tokens.push(token);
    }
    Ok(tokens)
}

fn is_shell_wrapper(argv: &[String]) -> bool {
    let executable = Path::new(&argv[0])
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default();
    matches!(executable, "sh" | "bash" | "dash" | "zsh" | "fish" | "env")
        || argv
            .iter()
            .skip(1)
            .any(|argument| argument == "-c" || argument == "--command")
}

fn expand_single_argument(
    argument: &str,
    first_path: &Path,
    service_name: &str,
    desktop_path: &Path,
) -> Result<String, String> {
    let mut expanded = String::new();
    let mut characters = argument.chars();
    while let Some(character) = characters.next() {
        if character != '%' {
            expanded.push(character);
            continue;
        }
        match characters.next() {
            Some('%') => expanded.push('%'),
            Some('f') => expanded.push_str(&first_path.display().to_string()),
            Some('u') => expanded.push_str(&file_url(first_path)),
            Some('c') => expanded.push_str(service_name),
            Some('k') => expanded.push_str(&desktop_path.display().to_string()),
            Some('F' | 'U') => {
                return Err("Multi-file field codes must be standalone arguments.".to_string())
            }
            _ => {
                return Err("KDE service-menu Exec contains an unsupported field code.".to_string())
            }
        }
    }
    Ok(expanded)
}

fn file_url(path: &Path) -> String {
    url::Url::from_file_path(path)
        .map(|url| url.to_string())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    struct TempDir(PathBuf);

    impl TempDir {
        fn new() -> Self {
            let unique = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .expect("clock should be after Unix epoch")
                .as_nanos();
            let path = std::env::temp_dir().join(format!(
                "tycho-kde-service-{}-{unique}",
                std::process::id()
            ));
            fs::create_dir_all(&path).expect("temporary directory should be created");
            Self(path)
        }

        fn child(&self, name: &str) -> PathBuf {
            self.0.join(name)
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn service_menu(name: &str, extra_entry: &str, exec: &str) -> String {
        format!(
            "[Desktop Entry]\nType=Service\nName={name}\nX-KDE-Protocols=file;\nActions=Run;\n{extra_entry}\n[Desktop Action Run]\nName=Run\nExec={exec}\n"
        )
    }

    #[test]
    fn user_directory_takes_precedence_over_system_filename() {
        let temp = TempDir::new();
        let user = temp.child("user");
        let system = temp.child("system");
        fs::create_dir_all(&user).unwrap();
        fs::create_dir_all(&system).unwrap();
        fs::write(
            user.join("sample.desktop"),
            service_menu("User action", "", "tool %F"),
        )
        .unwrap();
        fs::write(
            system.join("sample.desktop"),
            service_menu("System action", "", "other-tool %F"),
        )
        .unwrap();

        let menus = discover_from_directories([(user, "user"), (system, "system")]);

        assert_eq!(menus.len(), 1);
        assert_eq!(menus[0].name, "User action");
        assert_eq!(menus[0].source, "user");
    }

    #[test]
    fn rejects_terminal_and_dbus_activated_services() {
        let temp = TempDir::new();
        let terminal_path = temp.child("terminal.desktop");
        let dbus_path = temp.child("dbus.desktop");
        fs::write(
            &terminal_path,
            service_menu("Terminal", "Terminal=true", "tool %F"),
        )
        .unwrap();
        fs::write(
            &dbus_path,
            service_menu("DBus", "DBusActivatable=true", "tool %F"),
        )
        .unwrap();

        assert!(parse(&terminal_path, "terminal.desktop".into(), "user").is_none());
        assert!(parse(&dbus_path, "dbus.desktop".into(), "user").is_none());
    }

    #[test]
    fn enforces_protocol_and_required_selection_count() {
        let menu = ServiceMenu {
            id: "sample.desktop".into(),
            name: "Sample".into(),
            source: "user".into(),
            desktop_path: PathBuf::from("sample.desktop"),
            mime_types: Vec::new(),
            protocols: vec!["file".into()],
            required_count: Some(2),
            actions: Vec::new(),
        };
        let paths = [PathBuf::from("one"), PathBuf::from("two")];

        assert!(menu.supports(&paths));
        assert!(!menu.supports(&paths[..1]));

        let remote_only = ServiceMenu {
            protocols: vec!["https".into()],
            required_count: None,
            ..menu
        };
        assert!(!remote_only.supports(&paths));
    }

    #[test]
    fn parses_quoted_exec_and_rejects_shell_wrappers() {
        assert_eq!(
            parse_exec("tool --label=\"A file\" %F").unwrap(),
            vec!["tool", "--label=A file", "%F"]
        );
        assert!(is_shell_wrapper(
            &parse_exec("sh -c 'echo unsafe'").unwrap()
        ));
        assert!(parse_exec("tool \"unfinished").is_err());
    }

    #[test]
    fn expands_only_supported_field_codes() {
        let path = PathBuf::from("/tmp/a file.txt");
        assert_eq!(
            expand_single_argument(
                "--file=%f",
                &path,
                "Example",
                Path::new("/tmp/example.desktop")
            )
            .unwrap(),
            "--file=/tmp/a file.txt"
        );
        assert!(
            expand_single_argument("%d", &path, "Example", Path::new("/tmp/example.desktop"))
                .is_err()
        );
        assert!(ServiceAction {
            name: "Unsafe".into(),
            exec: "sh -c echo".into(),
        }
        .expand(&[path], "Example", Path::new("/tmp/example.desktop"))
        .is_err());
    }
}
