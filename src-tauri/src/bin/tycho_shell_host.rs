#[cfg(any(windows, test))]
use serde::{Deserialize, Serialize};
#[cfg(any(windows, test))]
use std::io::{self, BufRead, Read, Write};

#[cfg(any(windows, test))]
const PROTOCOL_VERSION: u32 = 1;
#[cfg(any(windows, test))]
const MAX_PATHS: usize = 100;
#[cfg(any(windows, test))]
const MAX_REQUEST_BYTES: usize = 1024 * 1024;
#[cfg(windows)]
const TYCHO_COMMAND_ID_FIRST: u32 = 0x8000;

#[cfg(any(windows, test))]
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
struct ShellMenuItemDescriptor {
    command_offset: u32,
    title: String,
    enabled: bool,
    checked: bool,
}

#[cfg(any(windows, test))]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum TychoMenuCommand {
    Open,
    OpenInNewTab,
    AddToQuickAccess,
    RemoveFromQuickAccess,
    Copy,
    Cut,
    Paste,
    Rename,
    Delete,
    Properties,
}

#[cfg(any(windows, test))]
impl TychoMenuCommand {
    fn parse(id: &str) -> Option<Self> {
        match id {
            "tycho.open" => Some(Self::Open),
            "tycho.open-in-new-tab" => Some(Self::OpenInNewTab),
            "tycho.add-to-quick-access" => Some(Self::AddToQuickAccess),
            "tycho.remove-from-quick-access" => Some(Self::RemoveFromQuickAccess),
            "tycho.copy" => Some(Self::Copy),
            "tycho.cut" => Some(Self::Cut),
            "tycho.paste" => Some(Self::Paste),
            "tycho.rename" => Some(Self::Rename),
            "tycho.delete" => Some(Self::Delete),
            "tycho.properties" => Some(Self::Properties),
            _ => None,
        }
    }

    #[cfg(windows)]
    fn id(self) -> &'static str {
        match self {
            Self::Open => "tycho.open",
            Self::OpenInNewTab => "tycho.open-in-new-tab",
            Self::AddToQuickAccess => "tycho.add-to-quick-access",
            Self::RemoveFromQuickAccess => "tycho.remove-from-quick-access",
            Self::Copy => "tycho.copy",
            Self::Cut => "tycho.cut",
            Self::Paste => "tycho.paste",
            Self::Rename => "tycho.rename",
            Self::Delete => "tycho.delete",
            Self::Properties => "tycho.properties",
        }
    }

    #[cfg(windows)]
    fn title(self) -> &'static str {
        match self {
            Self::Open => "Open",
            Self::OpenInNewTab => "Open in New Tab",
            Self::AddToQuickAccess => "Add to Quick Access",
            Self::RemoveFromQuickAccess => "Remove from Quick Access",
            Self::Copy => "Copy",
            Self::Cut => "Cut",
            Self::Paste => "Paste",
            Self::Rename => "Rename",
            Self::Delete => "Delete",
            Self::Properties => "Properties",
        }
    }
}

#[cfg(any(windows, test))]
fn parse_tycho_menu_commands(ids: &[String]) -> Result<Vec<TychoMenuCommand>, String> {
    if ids.len() > 8 {
        return Err("A Windows Shell menu supports at most eight Tycho commands.".to_string());
    }

    ids.iter()
        .map(|id| {
            TychoMenuCommand::parse(id)
                .ok_or_else(|| "The requested Tycho menu command is not supported.".to_string())
        })
        .collect()
}

#[cfg(any(windows, test))]
#[derive(Debug, Deserialize, PartialEq)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum Request {
    Handshake {
        protocol_version: u32,
    },
    ShowMenu {
        session_id: String,
        request_id: String,
        paths: Vec<String>,
        x: i32,
        y: i32,
        #[serde(default)]
        tycho_commands: Vec<String>,
        #[serde(default)]
        extended: bool,
        #[serde(default)]
        trace_id: Option<String>,
    },
    DescribeMenu {
        session_id: String,
        request_id: String,
        paths: Vec<String>,
        #[serde(default)]
        extended: bool,
        #[serde(default)]
        trace_id: Option<String>,
    },
    InvokeDescribedCommand {
        session_id: String,
        request_id: String,
        paths: Vec<String>,
        command_offset: u32,
        #[serde(default)]
        trace_id: Option<String>,
    },
    Shutdown,
}

#[cfg(any(windows, test))]
#[derive(Debug, Serialize, PartialEq)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum Response {
    Handshake {
        protocol_version: u32,
        compatible: bool,
        platform: &'static str,
        session_id: Option<String>,
    },
    MenuResult {
        request_id: String,
        outcome: MenuOutcome,
        message: Option<String>,
        tycho_command_id: Option<String>,
    },
    MenuDescription {
        request_id: String,
        items: Vec<ShellMenuItemDescriptor>,
        requires_native_fallback: bool,
    },
    Error {
        request_id: Option<String>,
        message: String,
    },
    Shutdown,
}

#[cfg(any(windows, test))]
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
enum MenuOutcome {
    Invoked,
    Cancelled,
    TychoCommand,
}

#[cfg(any(windows, test))]
#[derive(Default)]
struct ProtocolState {
    session_id: Option<String>,
    descriptor: Option<platform::DescriptorSession>,
    descriptor_paths: Option<Vec<std::path::PathBuf>>,
}

#[cfg(any(windows, test))]
fn validate_request_paths(paths: &[String]) -> Result<Vec<std::path::PathBuf>, String> {
    if paths.is_empty() {
        return Err("At least one selected path is required.".to_string());
    }
    if paths.len() > MAX_PATHS {
        return Err(format!(
            "A shell menu supports at most {MAX_PATHS} selected paths."
        ));
    }

    let mut canonical = paths
        .iter()
        .map(|path| {
            std::fs::canonicalize(path)
                .map_err(|error| format!("Could not resolve selected path {path:?}: {error}"))
        })
        .collect::<Result<Vec<_>, _>>()?;
    canonical.sort();

    let parent = canonical[0]
        .parent()
        .ok_or_else(|| "The selected path has no parent directory.".to_string())?;
    if canonical
        .iter()
        .skip(1)
        .any(|path| path.parent() != Some(parent))
    {
        return Err("Windows Shell menus currently require a same-parent selection.".to_string());
    }

    Ok(canonical)
}

#[cfg(any(windows, test))]
fn selections_match(
    descriptor_paths: &[std::path::PathBuf],
    current_paths: &[std::path::PathBuf],
) -> bool {
    descriptor_paths == current_paths
}

#[cfg(any(windows, test))]
fn process_request(request: Request, state: &mut ProtocolState) -> (Response, bool) {
    match request {
        Request::Handshake { protocol_version } => {
            let compatible = protocol_version == PROTOCOL_VERSION;
            state.session_id = compatible.then(|| uuid::Uuid::new_v4().to_string());
            (
                Response::Handshake {
                    protocol_version: PROTOCOL_VERSION,
                    compatible,
                    platform: std::env::consts::OS,
                    session_id: state.session_id.clone(),
                },
                false,
            )
        }
        Request::ShowMenu {
            session_id,
            request_id,
            paths,
            x,
            y,
            tycho_commands,
            extended,
            trace_id,
        } => {
            if state.session_id.as_deref() != Some(session_id.as_str()) {
                return (
                    Response::Error {
                        request_id: Some(request_id),
                        message: "The shell-host session is missing or stale.".to_string(),
                    },
                    false,
                );
            }
            if let Some(trace_id) = trace_id.as_deref() {
                eprintln!(
                    "[WindowsShellTrace] helper-request traceId={trace_id} requestId={request_id} extended={extended} selectionCount={}",
                    paths.len()
                );
            }
            let response = match validate_request_paths(&paths).and_then(|paths| {
                parse_tycho_menu_commands(&tycho_commands).and_then(|tycho_commands| {
                    platform::show_shell_menu(
                        &paths,
                        x,
                        y,
                        &tycho_commands,
                        extended,
                        trace_id.as_deref(),
                    )
                })
            }) {
                Ok((outcome, tycho_command_id)) => Response::MenuResult {
                    request_id,
                    outcome,
                    message: None,
                    tycho_command_id,
                },
                Err(message) => Response::Error {
                    request_id: Some(request_id),
                    message,
                },
            };
            (response, false)
        }
        Request::DescribeMenu {
            session_id,
            request_id,
            paths,
            extended,
            trace_id,
        } => {
            if state.session_id.as_deref() != Some(session_id.as_str()) {
                return (
                    Response::Error {
                        request_id: Some(request_id),
                        message: "The shell-host session is missing or stale.".to_string(),
                    },
                    false,
                );
            }
            let response = match validate_request_paths(&paths) {
                Ok(canonical_paths) => match platform::create_descriptor_session(
                    &canonical_paths,
                    extended,
                    trace_id.as_deref(),
                ) {
                    Ok((descriptor, items, requires_native_fallback)) => {
                        state.descriptor = Some(descriptor);
                        state.descriptor_paths = Some(canonical_paths);
                        Response::MenuDescription {
                            request_id,
                            items,
                            requires_native_fallback,
                        }
                    }
                    Err(message) => Response::Error {
                        request_id: Some(request_id),
                        message,
                    },
                },
                Err(message) => Response::Error {
                    request_id: Some(request_id),
                    message,
                },
            };
            (response, false)
        }
        Request::InvokeDescribedCommand {
            session_id,
            request_id,
            paths,
            command_offset,
            trace_id,
        } => {
            if state.session_id.as_deref() != Some(session_id.as_str()) {
                return (
                    Response::Error {
                        request_id: Some(request_id),
                        message: "The shell-host session is missing or stale.".to_string(),
                    },
                    false,
                );
            }
            let descriptor = state.descriptor.take();
            let descriptor_paths = state.descriptor_paths.take();
            let response = descriptor
                .ok_or_else(|| {
                    "The described Windows Shell actions are no longer available.".to_string()
                })
                .and_then(|descriptor| {
                    let current_paths = validate_request_paths(&paths)?;
                    if !descriptor_paths
                        .as_deref()
                        .is_some_and(|paths| selections_match(paths, &current_paths))
                    {
                        return Err(
                            "The selected files changed before the Windows Shell action could run."
                                .to_string(),
                        );
                    }
                    descriptor.invoke(command_offset, trace_id.as_deref())
                })
                .map(|outcome| Response::MenuResult {
                    request_id: request_id.clone(),
                    outcome,
                    message: None,
                    tycho_command_id: None,
                })
                .unwrap_or_else(|message| Response::Error {
                    request_id: Some(request_id),
                    message,
                });
            (response, false)
        }
        Request::Shutdown => (Response::Shutdown, true),
    }
}

#[cfg(any(windows, test))]
enum RequestLine {
    Eof,
    Line(String),
    TooLarge,
}

#[cfg(any(windows, test))]
fn read_request_line<R: BufRead>(reader: &mut R) -> io::Result<RequestLine> {
    let mut bytes = Vec::new();
    let read = (&mut *reader)
        .take((MAX_REQUEST_BYTES + 1) as u64)
        .read_until(b'\n', &mut bytes)?;
    if read == 0 {
        return Ok(RequestLine::Eof);
    }
    if bytes.len() > MAX_REQUEST_BYTES {
        if !bytes.ends_with(b"\n") {
            loop {
                let available = reader.fill_buf()?;
                if available.is_empty() {
                    break;
                }
                if let Some(newline) = available.iter().position(|byte| *byte == b'\n') {
                    reader.consume(newline + 1);
                    break;
                }
                let length = available.len();
                reader.consume(length);
            }
        }
        return Ok(RequestLine::TooLarge);
    }

    if bytes.ends_with(b"\n") {
        bytes.pop();
        if bytes.ends_with(b"\r") {
            bytes.pop();
        }
    }
    String::from_utf8(bytes)
        .map(RequestLine::Line)
        .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))
}

#[cfg(any(windows, test))]
fn run_protocol<R: BufRead, W: Write>(mut reader: R, mut writer: W) -> io::Result<()> {
    let mut state = ProtocolState::default();
    loop {
        let line = match read_request_line(&mut reader)? {
            RequestLine::Eof => break,
            RequestLine::Line(line) => line,
            RequestLine::TooLarge => {
                serde_json::to_writer(
                    &mut writer,
                    &Response::Error {
                        request_id: None,
                        message: "Request exceeds the 1 MiB protocol limit.".to_string(),
                    },
                )?;
                writer.write_all(b"\n")?;
                writer.flush()?;
                continue;
            }
        };

        let (response, should_stop) = match serde_json::from_str::<Request>(&line) {
            Ok(request) => process_request(request, &mut state),
            Err(error) => (
                Response::Error {
                    request_id: None,
                    message: format!("Invalid request: {error}"),
                },
                false,
            ),
        };
        serde_json::to_writer(&mut writer, &response)?;
        writer.write_all(b"\n")?;
        writer.flush()?;
        if should_stop {
            break;
        }
    }
    Ok(())
}

#[cfg(any(windows, test))]
fn main() {
    let stdin = io::stdin();
    let stdout = io::stdout();
    if let Err(error) = run_protocol(stdin.lock(), stdout.lock()) {
        eprintln!("tycho-shell-host protocol failed: {error}");
        std::process::exit(1);
    }
}

#[cfg(not(any(windows, test)))]
fn main() {
    eprintln!("tycho-shell-host is only available on Windows.");
}

#[cfg(all(not(windows), test))]
mod platform {
    use super::{MenuOutcome, ShellMenuItemDescriptor, TychoMenuCommand};
    use std::path::PathBuf;

    pub fn show_shell_menu(
        _paths: &[PathBuf],
        _x: i32,
        _y: i32,
        _tycho_commands: &[TychoMenuCommand],
        _extended: bool,
        _trace_id: Option<&str>,
    ) -> Result<(MenuOutcome, Option<String>), String> {
        Err("Windows Shell menus are only available on Windows.".to_string())
    }

    pub struct DescriptorSession;

    impl DescriptorSession {
        pub fn invoke(
            self,
            _command_offset: u32,
            _trace_id: Option<&str>,
        ) -> Result<MenuOutcome, String> {
            Err("Windows Shell menus are only available on Windows.".to_string())
        }
    }

    pub fn create_descriptor_session(
        _paths: &[PathBuf],
        _extended: bool,
        _trace_id: Option<&str>,
    ) -> Result<(DescriptorSession, Vec<ShellMenuItemDescriptor>, bool), String> {
        Err("Windows Shell menus are only available on Windows.".to_string())
    }
}

#[cfg(windows)]
mod platform {
    use super::{MenuOutcome, ShellMenuItemDescriptor, TychoMenuCommand, TYCHO_COMMAND_ID_FIRST};
    use std::{
        cell::RefCell,
        ffi::c_void,
        mem::size_of,
        os::windows::ffi::OsStrExt,
        path::{Path, PathBuf},
        sync::OnceLock,
    };
    use windows::{
        core::{w, Interface, PCSTR, PCWSTR, PSTR},
        Win32::{
            Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, POINT, WPARAM},
            System::{
                Com::{CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED},
                LibraryLoader::GetModuleHandleW,
            },
            UI::{
                Input::KeyboardAndMouse::{GetAsyncKeyState, VK_SHIFT},
                Shell::{
                    Common::ITEMIDLIST, IContextMenu, IContextMenu2, IContextMenu3, IShellFolder,
                    SHBindToParent, SHObjectProperties, SHParseDisplayName, CMF_EXTENDEDVERBS,
                    CMF_NORMAL, CMIC_MASK_PTINVOKE, CMIC_MASK_SHIFT_DOWN, CMINVOKECOMMANDINFO,
                    CMINVOKECOMMANDINFOEX, GCS_VERBA, SHOP_FILEPATH,
                },
                WindowsAndMessaging::{
                    CreatePopupMenu, CreateWindowExW, DefWindowProcW, DestroyMenu, DestroyWindow,
                    GetMenuItemCount, GetMenuItemInfoW, InsertMenuW, PostMessageW, RegisterClassW,
                    SetForegroundWindow, TrackPopupMenuEx, MENUITEMINFOW, MFS_CHECKED,
                    MFS_DISABLED, MFS_GRAYED, MFT_OWNERDRAW, MFT_SEPARATOR, MF_BYPOSITION,
                    MF_SEPARATOR, MF_STRING, MIIM_FTYPE, MIIM_ID, MIIM_STATE, MIIM_STRING,
                    MIIM_SUBMENU, SW_SHOWNORMAL, TPM_RETURNCMD, TPM_RIGHTBUTTON, WINDOW_EX_STYLE,
                    WINDOW_STYLE, WM_DRAWITEM, WM_INITMENUPOPUP, WM_MEASUREITEM, WM_MENUCHAR,
                    WM_NULL, WNDCLASSW,
                },
            },
        },
    };

    const ID_FIRST: u32 = 1;
    const ID_LAST: u32 = 0x7fff;
    const MAX_MENU_ITEM_TEXT: usize = 1024;

    fn insert_tycho_commands(
        menu: windows::Win32::UI::WindowsAndMessaging::HMENU,
        commands: &[TychoMenuCommand],
    ) -> Result<(), String> {
        if commands.is_empty() {
            return Ok(());
        }

        unsafe { InsertMenuW(menu, 0, MF_BYPOSITION | MF_SEPARATOR, 0, PCWSTR::null()) }
            .map_err(|error| format!("Could not add the Tycho menu separator: {error}"))?;
        for (index, command) in commands.iter().enumerate().rev() {
            let title = command
                .title()
                .encode_utf16()
                .chain(Some(0))
                .collect::<Vec<_>>();
            unsafe {
                InsertMenuW(
                    menu,
                    0,
                    MF_BYPOSITION | MF_STRING,
                    (TYCHO_COMMAND_ID_FIRST + index as u32) as usize,
                    PCWSTR(title.as_ptr()),
                )
            }
            .map_err(|error| format!("Could not add a Tycho menu command: {error}"))?;
        }
        Ok(())
    }

    fn should_request_extended_verbs(requested: bool, shift_is_down: bool) -> bool {
        requested || shift_is_down
    }

    fn is_shift_down() -> bool {
        (unsafe { GetAsyncKeyState(VK_SHIFT.0.into()) } as u16 & 0x8000) != 0
    }

    fn display_menu_title(title: &str) -> String {
        let mut display = String::with_capacity(title.len());
        let mut characters = title.chars();

        while let Some(character) = characters.next() {
            if character == '&' {
                if matches!(characters.clone().next(), Some('&')) {
                    display.push('&');
                    characters.next();
                }
            } else {
                display.push(character);
            }
        }

        display
    }

    fn describe_menu_items(
        menu: windows::Win32::UI::WindowsAndMessaging::HMENU,
        context_menu: &IContextMenu,
    ) -> Result<(Vec<ShellMenuItemDescriptor>, bool), String> {
        let count = unsafe { GetMenuItemCount(Some(menu)) };
        if count < 0 {
            return Err(format!(
                "Could not enumerate the Windows Shell popup: {}",
                windows::core::Error::from_win32()
            ));
        }
        let mut items = Vec::new();
        let mut requires_native_fallback = false;

        for position in 0..count as u32 {
            let mut title = vec![0u16; MAX_MENU_ITEM_TEXT];
            let mut item = MENUITEMINFOW {
                cbSize: size_of::<MENUITEMINFOW>() as u32,
                fMask: MIIM_FTYPE | MIIM_ID | MIIM_STATE | MIIM_STRING | MIIM_SUBMENU,
                dwTypeData: windows::core::PWSTR(title.as_mut_ptr()),
                cch: (title.len() - 1) as u32,
                ..Default::default()
            };
            unsafe { GetMenuItemInfoW(menu, position, true, &mut item) }
                .map_err(|error| format!("Could not inspect a Windows Shell menu item: {error}"))?;

            let unsupported = !item.hSubMenu.0.is_null()
                || item.wID < ID_FIRST
                || item.wID > ID_LAST
                || (item.fType & (MFT_SEPARATOR | MFT_OWNERDRAW)).0 != 0;
            let length = title
                .iter()
                .position(|character| *character == 0)
                .unwrap_or(title.len());
            let text = display_menu_title(&String::from_utf16_lossy(&title[..length]))
                .trim()
                .to_string();
            if unsupported || text.is_empty() {
                requires_native_fallback = true;
                continue;
            }

            let Some(verb) = command_verb(context_menu, item.wID - ID_FIRST) else {
                requires_native_fallback = true;
                continue;
            };
            if !is_translatable_verb(&verb) {
                requires_native_fallback = true;
                continue;
            }

            items.push(ShellMenuItemDescriptor {
                command_offset: item.wID - ID_FIRST,
                title: text,
                enabled: (item.fState & (MFS_DISABLED | MFS_GRAYED)).0 == 0,
                checked: (item.fState & MFS_CHECKED).0 != 0,
            });
        }

        // A read-only snapshot cannot represent nested or extension-provided
        // behavior completely, and this slice intentionally has no invocation.
        let _ = requires_native_fallback;
        Ok((items, true))
    }

    fn command_verb(context_menu: &IContextMenu, command_offset: u32) -> Option<String> {
        let mut verb = [0u8; 128];
        unsafe {
            context_menu.GetCommandString(
                command_offset as usize,
                GCS_VERBA,
                None,
                PSTR(verb.as_mut_ptr()),
                verb.len() as u32,
            )
        }
        .ok()?;
        let length = verb.iter().position(|character| *character == 0)?;
        std::str::from_utf8(&verb[..length]).ok().map(str::to_owned)
    }

    fn is_translatable_verb(verb: &str) -> bool {
        !verb.eq_ignore_ascii_case("properties")
    }

    fn is_properties_verb(context_menu: &IContextMenu, command_offset: u32) -> bool {
        command_verb(context_menu, command_offset)
            .is_some_and(|verb| verb.eq_ignore_ascii_case("properties"))
    }

    fn show_file_properties(path: &Path, owner: HWND) -> Result<(), String> {
        let path = shell_path(path);
        if unsafe {
            SHObjectProperties(
                Some(owner),
                SHOP_FILEPATH,
                PCWSTR(path.as_ptr()),
                PCWSTR::null(),
            )
        }
        .as_bool()
        {
            Ok(())
        } else {
            Err("Windows could not open the properties for this item.".to_string())
        }
    }

    enum MenuForwarder {
        V3(IContextMenu3),
        V2(IContextMenu2),
    }

    thread_local! {
        static ACTIVE_MENU: RefCell<Option<MenuForwarder>> = const { RefCell::new(None) };
    }

    struct ComApartment;

    impl ComApartment {
        fn initialize() -> Result<Self, String> {
            unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) }
                .ok()
                .map_err(|error| {
                    format!("Could not initialize the shell COM apartment: {error}")
                })?;
            Ok(Self)
        }
    }

    impl Drop for ComApartment {
        fn drop(&mut self) {
            unsafe { CoUninitialize() };
        }
    }

    struct Pidl(*mut ITEMIDLIST);

    impl Drop for Pidl {
        fn drop(&mut self) {
            unsafe { CoTaskMemFree(Some(self.0.cast::<c_void>())) };
        }
    }

    struct MenuHandle(windows::Win32::UI::WindowsAndMessaging::HMENU);

    impl Drop for MenuHandle {
        fn drop(&mut self) {
            let _ = unsafe { DestroyMenu(self.0) };
        }
    }

    struct OwnerWindow(HWND);

    impl OwnerWindow {
        fn create() -> Result<Self, String> {
            let module = unsafe { GetModuleHandleW(None) }
                .map_err(|error| format!("Could not resolve the shell-host module: {error}"))?;
            let instance = HINSTANCE(module.0);
            static REGISTRATION: OnceLock<Result<(), String>> = OnceLock::new();
            REGISTRATION
                .get_or_init(|| {
                    let class = WNDCLASSW {
                        lpfnWndProc: Some(owner_window_proc),
                        hInstance: instance,
                        lpszClassName: w!("TychoShellHostOwner"),
                        ..Default::default()
                    };
                    if unsafe { RegisterClassW(&class) } == 0 {
                        Err(format!(
                            "Could not register the shell-menu owner window: {}",
                            windows::core::Error::from_win32()
                        ))
                    } else {
                        Ok(())
                    }
                })
                .clone()?;
            let window = unsafe {
                CreateWindowExW(
                    WINDOW_EX_STYLE::default(),
                    w!("TychoShellHostOwner"),
                    w!(""),
                    WINDOW_STYLE::default(),
                    0,
                    0,
                    0,
                    0,
                    None,
                    None,
                    Some(instance),
                    None,
                )
            }
            .map_err(|error| format!("Could not create the shell-menu owner window: {error}"))?;
            Ok(Self(window))
        }
    }

    impl Drop for OwnerWindow {
        fn drop(&mut self) {
            let _ = unsafe { DestroyWindow(self.0) };
        }
    }

    pub struct DescriptorSession {
        _apartment: ComApartment,
        owner: OwnerWindow,
        _pidls: Vec<Pidl>,
        context_menu: IContextMenu,
        _menu: MenuHandle,
        extended: bool,
    }

    impl DescriptorSession {
        pub fn invoke(
            self,
            command_offset: u32,
            trace_id: Option<&str>,
        ) -> Result<MenuOutcome, String> {
            if command_offset > ID_LAST - ID_FIRST {
                return Err("Windows Shell returned an out-of-range command offset.".to_string());
            }
            let invoke_flags = CMIC_MASK_PTINVOKE
                | if self.extended {
                    CMIC_MASK_SHIFT_DOWN
                } else {
                    0
                };
            if let Some(trace_id) = trace_id {
                eprintln!("[WindowsShellTrace] described-invoke traceId={trace_id} extended={} invokeFlags={invoke_flags:#x}", self.extended);
            }
            let invoke = CMINVOKECOMMANDINFOEX {
                cbSize: size_of::<CMINVOKECOMMANDINFOEX>() as u32,
                fMask: invoke_flags,
                hwnd: self.owner.0,
                lpVerb: PCSTR(command_offset as usize as *const u8),
                lpVerbW: PCWSTR(command_offset as usize as *const u16),
                nShow: SW_SHOWNORMAL.0,
                ptInvoke: POINT { x: 0, y: 0 },
                ..Default::default()
            };
            unsafe {
                self.context_menu.InvokeCommand(
                    &invoke as *const CMINVOKECOMMANDINFOEX as *const CMINVOKECOMMANDINFO,
                )
            }
            .map_err(|error| format!("Windows Shell command failed: {error}"))?;
            Ok(MenuOutcome::Invoked)
        }
    }

    unsafe extern "system" fn owner_window_proc(
        hwnd: HWND,
        message: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        if matches!(
            message,
            WM_INITMENUPOPUP | WM_DRAWITEM | WM_MEASUREITEM | WM_MENUCHAR
        ) {
            let forwarded = ACTIVE_MENU.with(|active| match active.borrow().as_ref() {
                Some(MenuForwarder::V3(menu)) => {
                    let mut result = LRESULT::default();
                    unsafe { menu.HandleMenuMsg2(message, wparam, lparam, Some(&mut result)) }
                        .map(|_| result)
                }
                Some(MenuForwarder::V2(menu)) => {
                    unsafe { menu.HandleMenuMsg(message, wparam, lparam) }
                        .map(|_| LRESULT::default())
                }
                None => Err(windows::core::Error::empty()),
            });
            if let Ok(result) = forwarded {
                return result;
            }
        }
        unsafe { DefWindowProcW(hwnd, message, wparam, lparam) }
    }

    fn shell_path(path: &Path) -> Vec<u16> {
        let display = path.to_string_lossy();
        let normalized = display.strip_prefix(r"\\?\UNC\").map_or_else(
            || {
                display
                    .strip_prefix(r"\\?\")
                    .unwrap_or(&display)
                    .to_string()
            },
            |remainder| format!(r"\\{remainder}"),
        );
        std::ffi::OsStr::new(&normalized)
            .encode_wide()
            .chain(Some(0))
            .collect()
    }

    fn parse_selection(
        paths: &[PathBuf],
    ) -> Result<(IShellFolder, Vec<Pidl>, Vec<*const ITEMIDLIST>), String> {
        let mut pidls = Vec::with_capacity(paths.len());
        let mut children = Vec::with_capacity(paths.len());
        let mut parent = None;

        for path in paths {
            let wide = shell_path(path);
            let mut absolute = std::ptr::null_mut();
            unsafe { SHParseDisplayName(PCWSTR(wide.as_ptr()), None, &mut absolute, 0, None) }
                .map_err(|error| {
                    format!("Could not resolve {:?} in Windows Shell: {error}", path)
                })?;
            let pidl = Pidl(absolute);
            let mut child = std::ptr::null_mut();
            let item_parent: IShellFolder =
                unsafe { SHBindToParent(absolute, Some(&mut child)) }
                    .map_err(|error| format!("Could not bind the parent Shell folder: {error}"))?;
            if parent.is_none() {
                parent = Some(item_parent);
            }
            children.push(child.cast_const());
            pidls.push(pidl);
        }

        Ok((
            parent.expect("validated selection is non-empty"),
            pidls,
            children,
        ))
    }

    pub fn show_shell_menu(
        paths: &[PathBuf],
        x: i32,
        y: i32,
        tycho_commands: &[TychoMenuCommand],
        extended: bool,
        trace_id: Option<&str>,
    ) -> Result<(MenuOutcome, Option<String>), String> {
        // Shell handlers may require the modifier state when the menu is
        // constructed. The WebView-provided request remains authoritative
        // when Shift was released, while this fallback preserves a key that
        // is physically held when the native menu opens.
        let physical_shift = is_shift_down();
        let requested_extended = extended;
        let extended = should_request_extended_verbs(requested_extended, physical_shift);
        let _apartment = ComApartment::initialize()?;
        let owner = OwnerWindow::create()?;
        let (parent, _pidls, children) = parse_selection(paths)?;
        let context_menu: IContextMenu = unsafe { parent.GetUIObjectOf(owner.0, &children, None) }
            .map_err(|error| {
                format!("Could not acquire the Windows Shell context menu: {error}")
            })?;
        let menu = MenuHandle(
            unsafe { CreatePopupMenu() }
                .map_err(|error| format!("Could not create the Windows Shell popup: {error}"))?,
        );
        let flags = CMF_NORMAL | if extended { CMF_EXTENDEDVERBS } else { 0 };
        if let Some(trace_id) = trace_id {
            eprintln!(
                "[WindowsShellTrace] query traceId={trace_id} requestedExtended={requested_extended} physicalShift={physical_shift} effectiveExtended={extended} queryFlags={flags:#x}"
            );
        }
        unsafe { context_menu.QueryContextMenu(menu.0, 0, ID_FIRST, ID_LAST, flags) }
            .ok()
            .map_err(|error| format!("Windows Shell could not populate the popup: {error}"))?;
        insert_tycho_commands(menu.0, tycho_commands)?;

        let forwarder = context_menu
            .cast::<IContextMenu3>()
            .map(MenuForwarder::V3)
            .or_else(|_| context_menu.cast::<IContextMenu2>().map(MenuForwarder::V2))
            .ok();
        ACTIVE_MENU.with(|active| active.replace(forwarder));

        let _ = unsafe { SetForegroundWindow(owner.0) };
        let selected = unsafe {
            TrackPopupMenuEx(
                menu.0,
                (TPM_RETURNCMD | TPM_RIGHTBUTTON).0,
                x,
                y,
                owner.0,
                None,
            )
        }
        .0 as u32;
        ACTIVE_MENU.with(|active| active.replace(None));
        let _ = unsafe { PostMessageW(Some(owner.0), WM_NULL, WPARAM(0), LPARAM(0)) };

        if selected == 0 {
            return Ok((MenuOutcome::Cancelled, None));
        }
        if let Some(index) = selected.checked_sub(TYCHO_COMMAND_ID_FIRST) {
            if let Some(command) = tycho_commands.get(index as usize) {
                return Ok((MenuOutcome::TychoCommand, Some(command.id().to_string())));
            }
        }
        if !(ID_FIRST..=ID_LAST).contains(&selected) {
            return Err("Windows Shell returned an out-of-range command identifier.".to_string());
        }

        let offset = selected - ID_FIRST;
        if paths.len() == 1 && is_properties_verb(&context_menu, offset) {
            show_file_properties(&paths[0], owner.0)?;
            return Ok((MenuOutcome::Invoked, None));
        }
        let invoke_flags = CMIC_MASK_PTINVOKE | if extended { CMIC_MASK_SHIFT_DOWN } else { 0 };
        if let Some(trace_id) = trace_id {
            eprintln!(
                "[WindowsShellTrace] invoke traceId={trace_id} extended={extended} invokeFlags={invoke_flags:#x}"
            );
        }
        let invoke = CMINVOKECOMMANDINFOEX {
            cbSize: size_of::<CMINVOKECOMMANDINFOEX>() as u32,
            fMask: invoke_flags,
            hwnd: owner.0,
            lpVerb: PCSTR(offset as usize as *const u8),
            lpVerbW: PCWSTR(offset as usize as *const u16),
            nShow: SW_SHOWNORMAL.0,
            ptInvoke: POINT { x, y },
            ..Default::default()
        };
        unsafe {
            context_menu.InvokeCommand(
                &invoke as *const CMINVOKECOMMANDINFOEX as *const CMINVOKECOMMANDINFO,
            )
        }
        .map_err(|error| format!("Windows Shell command failed: {error}"))?;
        Ok((MenuOutcome::Invoked, None))
    }

    pub fn create_descriptor_session(
        paths: &[PathBuf],
        extended: bool,
        trace_id: Option<&str>,
    ) -> Result<(DescriptorSession, Vec<ShellMenuItemDescriptor>, bool), String> {
        let physical_shift = is_shift_down();
        let extended = should_request_extended_verbs(extended, physical_shift);
        let apartment = ComApartment::initialize()?;
        let owner = OwnerWindow::create()?;
        let (parent, pidls, children) = parse_selection(paths)?;
        let context_menu: IContextMenu = unsafe { parent.GetUIObjectOf(owner.0, &children, None) }
            .map_err(|error| {
                format!("Could not acquire the Windows Shell context menu: {error}")
            })?;
        let menu = MenuHandle(
            unsafe { CreatePopupMenu() }
                .map_err(|error| format!("Could not create the Windows Shell popup: {error}"))?,
        );
        let flags = CMF_NORMAL | if extended { CMF_EXTENDEDVERBS } else { 0 };
        if let Some(trace_id) = trace_id {
            eprintln!(
                "[WindowsShellTrace] describe traceId={trace_id} extended={extended} queryFlags={flags:#x}"
            );
        }
        unsafe { context_menu.QueryContextMenu(menu.0, 0, ID_FIRST, ID_LAST, flags) }
            .ok()
            .map_err(|error| format!("Windows Shell could not populate the popup: {error}"))?;
        let (items, requires_native_fallback) = describe_menu_items(menu.0, &context_menu)?;
        Ok((
            DescriptorSession {
                _apartment: apartment,
                owner,
                _pidls: pidls,
                context_menu,
                _menu: menu,
                extended,
            },
            items,
            requires_native_fallback,
        ))
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn extended_verbs_follow_the_request_or_physical_shift_state() {
            assert!(!should_request_extended_verbs(false, false));
            assert!(should_request_extended_verbs(true, false));
            assert!(should_request_extended_verbs(false, true));
        }

        #[test]
        fn owner_window_can_be_created_for_repeated_requests() {
            let first = OwnerWindow::create().unwrap();
            drop(first);
            let second = OwnerWindow::create().unwrap();
            drop(second);
        }

        #[test]
        fn properties_verb_requires_the_complete_native_menu() {
            assert!(!is_translatable_verb("properties"));
            assert!(!is_translatable_verb("Properties"));
            assert!(is_translatable_verb("open"));
        }

        #[test]
        fn display_menu_title_removes_accelerator_markers() {
            assert_eq!(display_menu_title("&Open"), "Open");
            assert_eq!(display_menu_title("Save && &Close"), "Save & Close");
            assert_eq!(display_menu_title("Rock && Roll"), "Rock & Roll");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn handshake_reports_protocol_compatibility() {
        let input = Cursor::new(
            b"{\"type\":\"handshake\",\"protocolVersion\":1}\n{\"type\":\"shutdown\"}\n",
        );
        let mut output = Vec::new();
        run_protocol(input, &mut output).unwrap();
        let lines = String::from_utf8(output).unwrap();
        assert!(lines.contains("\"compatible\":true"));
        assert!(lines.contains("\"sessionId\":"));
        assert!(lines.contains("\"type\":\"shutdown\""));
    }

    #[test]
    fn malformed_requests_return_structured_errors() {
        let mut output = Vec::new();
        run_protocol(Cursor::new(b"not-json\n"), &mut output).unwrap();
        let response: serde_json::Value = serde_json::from_slice(&output).unwrap();
        assert_eq!(response["type"], "error");
        assert!(response["message"]
            .as_str()
            .unwrap()
            .starts_with("Invalid request:"));
    }

    #[test]
    fn stale_sessions_are_rejected_before_path_or_platform_work() {
        let input = Cursor::new(
            b"{\"type\":\"handshake\",\"protocolVersion\":1}\n{\"type\":\"showMenu\",\"sessionId\":\"stale\",\"requestId\":\"request-1\",\"paths\":[],\"x\":0,\"y\":0}\n",
        );
        let mut output = Vec::new();
        run_protocol(input, &mut output).unwrap();
        let lines = String::from_utf8(output).unwrap();
        assert!(lines.contains("\"requestId\":\"request-1\""));
        assert!(lines.contains("session is missing or stale"));
        assert!(!lines.contains("At least one selected path"));
    }

    #[test]
    fn stale_descriptor_sessions_are_rejected_before_path_or_platform_work() {
        let input = Cursor::new(
            b"{\"type\":\"handshake\",\"protocolVersion\":1}\n{\"type\":\"describeMenu\",\"sessionId\":\"stale\",\"requestId\":\"request-1\",\"paths\":[]}\n",
        );
        let mut output = Vec::new();
        run_protocol(input, &mut output).unwrap();
        let lines = String::from_utf8(output).unwrap();
        assert!(lines.contains("\"requestId\":\"request-1\""));
        assert!(lines.contains("session is missing or stale"));
        assert!(!lines.contains("At least one selected path"));
    }

    #[test]
    fn path_validation_rejects_empty_and_cross_parent_selections() {
        assert!(validate_request_paths(&[]).is_err());

        let root = std::env::temp_dir().join(format!("tycho-shell-host-{}", std::process::id()));
        let left = root.join("left");
        let right = root.join("right");
        std::fs::create_dir_all(&left).unwrap();
        std::fs::create_dir_all(&right).unwrap();
        let first = left.join("a.txt");
        let second = right.join("b.txt");
        std::fs::write(&first, b"a").unwrap();
        std::fs::write(&second, b"b").unwrap();

        let result = validate_request_paths(&[
            first.to_string_lossy().into_owned(),
            second.to_string_lossy().into_owned(),
        ]);
        assert!(result.unwrap_err().contains("same-parent"));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn canonical_selection_matching_rejects_changed_items() {
        let root = std::env::temp_dir().join(format!(
            "tycho-shell-host-selection-{}",
            uuid::Uuid::new_v4()
        ));
        std::fs::create_dir_all(&root).unwrap();
        let first = root.join("a.txt");
        let second = root.join("b.txt");
        let changed = root.join("c.txt");
        std::fs::write(&first, b"a").unwrap();
        std::fs::write(&second, b"b").unwrap();
        std::fs::write(&changed, b"c").unwrap();

        let described = validate_request_paths(&[
            first.to_string_lossy().into_owned(),
            second.to_string_lossy().into_owned(),
        ])
        .unwrap();
        let reordered = validate_request_paths(&[
            second.to_string_lossy().into_owned(),
            first.to_string_lossy().into_owned(),
        ])
        .unwrap();
        let different = validate_request_paths(&[
            first.to_string_lossy().into_owned(),
            changed.to_string_lossy().into_owned(),
        ])
        .unwrap();

        assert!(selections_match(&described, &reordered));
        assert!(!selections_match(&described, &different));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn oversized_requests_are_rejected_and_the_next_line_is_processed() {
        let mut input = vec![b'x'; MAX_REQUEST_BYTES + 8];
        input.extend_from_slice(b"\n{\"type\":\"handshake\",\"protocolVersion\":1}\n");
        let mut output = Vec::new();
        run_protocol(Cursor::new(input), &mut output).unwrap();
        let lines = String::from_utf8(output).unwrap();
        assert!(lines.contains("Request exceeds the 1 MiB protocol limit"));
        assert!(lines.contains("\"compatible\":true"));
    }

    #[test]
    fn show_menu_request_accepts_an_optional_trace_id() {
        let request = serde_json::from_str::<Request>(
            r#"{"type":"showMenu","sessionId":"session","requestId":"request","paths":[],"x":0,"y":0,"traceId":"a90e1cce-21dd-4ce4-a0d7-b3e69d7acec3"}"#,
        )
        .unwrap();
        assert!(matches!(
            request,
            Request::ShowMenu {
                trace_id: Some(trace_id),
                ..
            } if trace_id == "a90e1cce-21dd-4ce4-a0d7-b3e69d7acec3"
        ));
    }

    #[test]
    fn tycho_menu_commands_are_allowlisted_and_bounded() {
        let commands = parse_tycho_menu_commands(&[
            "tycho.open".to_string(),
            "tycho.add-to-quick-access".to_string(),
            "tycho.delete".to_string(),
        ])
        .expect("known commands should be accepted");
        assert_eq!(
            commands,
            vec![
                TychoMenuCommand::Open,
                TychoMenuCommand::AddToQuickAccess,
                TychoMenuCommand::Delete,
            ]
        );
        assert!(parse_tycho_menu_commands(&["tycho.unknown".to_string()]).is_err());
        assert!(parse_tycho_menu_commands(&vec!["tycho.open".to_string(); 9]).is_err());
    }

    #[test]
    fn menu_outcomes_use_protocol_names() {
        assert_eq!(
            serde_json::to_string(&MenuOutcome::Invoked).unwrap(),
            "\"invoked\""
        );
        assert_eq!(
            serde_json::to_string(&MenuOutcome::Cancelled).unwrap(),
            "\"cancelled\""
        );
        assert_eq!(
            serde_json::to_string(&MenuOutcome::TychoCommand).unwrap(),
            "\"tychoCommand\""
        );
    }
}
