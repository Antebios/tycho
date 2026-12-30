use std::path::{Path, PathBuf};
use std::result::Result as StdResult;

use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalFileDragResult {
    pub outcome: ExternalFileDragOutcome,
    pub message: Option<String>,
}

#[derive(Debug, Serialize)]
#[allow(dead_code)] // Target-specific native modules construct individual outcomes.
#[serde(rename_all = "camelCase")]
pub enum ExternalFileDragOutcome {
    /// A non-blocking platform-native drag session was successfully created.
    Started,
    Dropped,
    Cancelled,
    Unsupported,
}

#[cfg(not(any(target_os = "linux", target_os = "macos")))]
pub fn start(paths: Vec<String>) -> StdResult<ExternalFileDragResult, String> {
    let paths = validate_paths(paths)?;

    #[cfg(windows)]
    {
        windows::start(paths)
    }

    #[cfg(not(windows))]
    {
        let _ = paths;
        Ok(ExternalFileDragResult {
            outcome: ExternalFileDragOutcome::Unsupported,
            message: Some(
                "Native file drag-out is currently implemented for Windows only.".to_string(),
            ),
        })
    }
}

/// Starts an AppKit file drag source from Tauri's content `NSView`.
///
/// Unlike Windows OLE and GTK, AppKit returns immediately after accepting the
/// session. `Started` therefore means AppKit owns the drag lifecycle; it does
/// not claim that a later drop target accepted the files.
#[cfg(target_os = "macos")]
pub fn start_macos(
    ns_view: *mut std::ffi::c_void,
    paths: Vec<String>,
) -> StdResult<ExternalFileDragResult, String> {
    use std::ffi::{CStr, CString};

    let paths = validate_paths(paths)?;
    let path_bytes = paths
        .iter()
        .map(|path| {
            CString::new(path.to_string_lossy().as_bytes()).map_err(|_| {
                format!(
                    "Cannot drag '{}': its path contains a NUL byte.",
                    path.display()
                )
            })
        })
        .collect::<Result<Vec<_>, _>>()?;
    let pointers = path_bytes
        .iter()
        .map(|path| path.as_ptr())
        .collect::<Vec<_>>();

    let error = unsafe {
        macos::tycho_start_external_file_drag_macos(ns_view, pointers.as_ptr(), pointers.len())
    };
    if !error.is_null() {
        let message = unsafe { CStr::from_ptr(error) }
            .to_string_lossy()
            .into_owned();
        unsafe { macos::tycho_free_external_file_drag_error(error) };
        return Err(message);
    }

    Ok(ExternalFileDragResult {
        outcome: ExternalFileDragOutcome::Started,
        message: None,
    })
}

/// Starts a GTK drag source for a local file selection on Linux.
///
/// Wayland requires the compositor drag to originate from the active GTK
/// widget and button gesture. Tauri exposes the owning `ApplicationWindow` on
/// its main thread, which lets this stay inside the existing native window
/// rather than simulating pointer input or creating a second GUI runtime.
#[cfg(target_os = "linux")]
pub fn start_linux(
    window: &gtk::ApplicationWindow,
    paths: Vec<String>,
) -> StdResult<ExternalFileDragResult, String> {
    linux::start(window, validate_paths(paths)?)
}

fn validate_paths(paths: Vec<String>) -> Result<Vec<PathBuf>, String> {
    if paths.is_empty() {
        return Err("Select at least one filesystem entry before starting a drag.".to_string());
    }

    paths
        .into_iter()
        .map(|path| {
            let path = Path::new(&path);
            path.canonicalize()
                .map(|canonical| strip_verbatim_prefix(&canonical))
                .map_err(|error| format!("Cannot drag '{}': {error}", path.display()))
        })
        .collect()
}

/// Rewrites a Windows extended-length path back into its ordinary form.
///
/// `Path::canonicalize` always hands back a verbatim path (`\\?\C:\dir\file`),
/// but `CF_HDROP` consumers are shell clients: Explorer, the desktop, and the
/// common file dialogs all reject the `\\?\` prefix outright, so a drop that
/// carries one silently does nothing. Everything else in the payload is
/// well-formed, which is why the failure looks like "drag-out is broken"
/// rather than an error.
///
/// UNC paths need the longer `\\?\UNC\server\share` form folded back to
/// `\\server\share`. On non-Windows targets canonicalization never introduces a
/// prefix, so this is the identity function.
pub(crate) fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        let text = path.to_string_lossy();
        if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
            return PathBuf::from(format!(r"\\{rest}"));
        }
        if let Some(rest) = text.strip_prefix(r"\\?\") {
            return PathBuf::from(rest);
        }
    }
    path.to_path_buf()
}

#[cfg(target_os = "linux")]
mod linux {
    use std::{
        cell::RefCell,
        path::{Path, PathBuf},
        rc::Rc,
    };

    use gtk::{
        gdk::{DragAction, ModifierType},
        glib,
        prelude::*,
    };
    use url::Url;

    use super::{ExternalFileDragOutcome, ExternalFileDragResult, StdResult};

    const URI_TARGET_ID: u32 = 1;
    const TEXT_TARGET_ID: u32 = 2;

    /// The Tauri Linux backend embeds a WebKitWebView below the application
    /// window. Using that widget retains the button gesture that Wayland needs
    /// to authorize a drag. The window fallback keeps this resilient to a
    /// future backend layout change while producing a useful runtime error if
    /// GTK itself rejects the initiation.
    fn drag_widget(window: &gtk::ApplicationWindow) -> gtk::Widget {
        find_webview_widget(&window.clone().upcast::<gtk::Container>())
            .unwrap_or_else(|| window.clone().upcast())
    }

    fn find_webview_widget(container: &gtk::Container) -> Option<gtk::Widget> {
        for child in container.children() {
            if child.type_().name() == "WebKitWebView" {
                return Some(child);
            }
            if let Some(child_container) = child.downcast_ref::<gtk::Container>() {
                if let Some(webview) = find_webview_widget(child_container) {
                    return Some(webview);
                }
            }
        }
        None
    }

    fn file_uri(path: &Path) -> Result<String, String> {
        Url::from_file_path(path)
            .map(|url| url.into())
            .map_err(|_| format!("Cannot create a file URI for '{}'.", path.display()))
    }

    pub fn start(
        window: &gtk::ApplicationWindow,
        paths: Vec<PathBuf>,
    ) -> StdResult<ExternalFileDragResult, String> {
        let uris = paths
            .iter()
            .map(|path| file_uri(path))
            .collect::<Result<Vec<_>, _>>()?;
        let widget = drag_widget(window);
        let target_list = gtk::TargetList::new(&[]);
        target_list.add(&gtk::gdk::Atom::intern("text/uri-list"), 0, URI_TARGET_ID);
        target_list.add(
            &gtk::gdk::Atom::intern("text/plain;charset=utf-8"),
            0,
            TEXT_TARGET_ID,
        );

        widget.drag_source_set(ModifierType::BUTTON1_MASK, &[], DragAction::COPY);
        widget.drag_source_set_target_list(Some(&target_list));

        let data_uris = uris.clone();
        let data_handler = widget.connect_drag_data_get(move |_, _, data, info, _| match info {
            URI_TARGET_ID => {
                let references = data_uris.iter().map(String::as_str).collect::<Vec<_>>();
                data.set_uris(&references);
            }
            TEXT_TARGET_ID => {
                data.set_text(&data_uris.join("\r\n"));
            }
            _ => {}
        });

        let result = Rc::new(RefCell::new(None));
        let main_loop = glib::MainLoop::new(None, false);

        let completed_result = Rc::clone(&result);
        let completed_loop = main_loop.clone();
        let end_handler = widget.connect_drag_end(move |_, context| {
            let outcome = if context.selected_action().contains(DragAction::COPY) {
                ExternalFileDragOutcome::Dropped
            } else {
                ExternalFileDragOutcome::Cancelled
            };
            *completed_result.borrow_mut() = Some(outcome);
            completed_loop.quit();
        });

        let failed_result = Rc::clone(&result);
        let failed_loop = main_loop.clone();
        let failed_handler = widget.connect_drag_failed(move |_, _, _| {
            *failed_result.borrow_mut() = Some(ExternalFileDragOutcome::Cancelled);
            failed_loop.quit();
            glib::Propagation::Proceed
        });

        let context = widget
            .drag_begin_with_coordinates(&target_list, DragAction::COPY, 1, None, -1, -1)
            .ok_or_else(|| {
                "Wayland rejected the file drag. Start the handoff while the left mouse button is held."
                    .to_string()
            });

        if context.is_ok() {
            // GTK keeps the Wayland data-source lifecycle in its main context.
            // A nested loop mirrors the modal Windows OLE drag loop and lets
            // the typed Tauri command resolve only after drop or cancellation.
            main_loop.run();
        }

        widget.disconnect(data_handler);
        widget.disconnect(end_handler);
        widget.disconnect(failed_handler);
        widget.drag_source_unset();

        context?;
        let outcome = result
            .borrow_mut()
            .take()
            .unwrap_or(ExternalFileDragOutcome::Cancelled);
        Ok(ExternalFileDragResult {
            outcome,
            message: None,
        })
    }

    #[cfg(test)]
    mod tests {
        use super::file_uri;
        use std::path::Path;

        #[test]
        fn encodes_special_characters_in_file_uris() {
            assert_eq!(
                file_uri(Path::new("/tmp/a file #1.txt")).unwrap(),
                "file:///tmp/a%20file%20%231.txt"
            );
        }
    }
}

#[cfg(target_os = "macos")]
mod macos {
    use std::ffi::{c_char, c_void};

    extern "C" {
        pub fn tycho_start_external_file_drag_macos(
            view: *mut c_void,
            paths: *const *const c_char,
            path_count: usize,
        ) -> *mut c_char;
        pub fn tycho_free_external_file_drag_error(error: *mut c_char);
    }
}

#[cfg(windows)]
mod windows {
    use std::{
        mem::{size_of, ManuallyDrop},
        os::windows::ffi::OsStrExt,
        path::PathBuf,
        ptr::copy_nonoverlapping,
        result::Result as StdResult,
        sync::{
            atomic::{AtomicUsize, Ordering},
            Once, OnceLock,
        },
    };

    use windows::{
        core::{implement, Error, Result, BOOL, HRESULT},
        Win32::{
            Foundation::{
                DRAGDROP_S_CANCEL, DRAGDROP_S_DROP, DRAGDROP_S_USEDEFAULTCURSORS, DV_E_FORMATETC,
                E_NOTIMPL, S_FALSE, S_OK,
            },
            System::{
                Com::{
                    IAdviseSink, IDataObject, IDataObject_Impl, IEnumFORMATETC,
                    IEnumFORMATETC_Impl, IEnumSTATDATA, DATADIR_GET, FORMATETC, STGMEDIUM,
                    STGMEDIUM_0, TYMED_HGLOBAL,
                },
                DataExchange::RegisterClipboardFormatW,
                Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GHND},
                Ole::{
                    DoDragDrop, IDropSource, IDropSource_Impl, OleInitialize, ReleaseStgMedium,
                    CF_HDROP, DROPEFFECT, DROPEFFECT_COPY,
                },
                SystemServices::{MK_LBUTTON, MODIFIERKEYS_FLAGS},
            },
            UI::{
                Input::KeyboardAndMouse::ReleaseCapture,
                Shell::{
                    CFSTR_LOGICALPERFORMEDDROPEFFECT, CFSTR_PASTESUCCEEDED,
                    CFSTR_PERFORMEDDROPEFFECT, CFSTR_PREFERREDDROPEFFECT, DROPFILES,
                },
            },
        },
    };

    use super::{ExternalFileDragOutcome, ExternalFileDragResult};

    // DVASPECT_CONTENT constant (not exported in windows 0.61 crate)
    const DVASPECT_CONTENT: u32 = 1;

    /// Registered clipboard formats are process-wide and stable for the
    /// lifetime of the process, so each one is resolved at most once.
    fn registered_format(name: windows::core::PCWSTR) -> u16 {
        unsafe { RegisterClipboardFormatW(name) as u16 }
    }

    fn preferred_drop_effect() -> u16 {
        static FORMAT: OnceLock<u16> = OnceLock::new();
        *FORMAT.get_or_init(|| registered_format(CFSTR_PREFERREDDROPEFFECT))
    }

    /// Formats a drop target writes back to report what it actually did. We do
    /// not act on them (drag-out is copy-only), but `SetData` must accept them
    /// instead of failing, because some shells treat a rejection as a failed
    /// drop.
    fn is_drop_feedback_format(format: u16) -> bool {
        static FORMATS: OnceLock<[u16; 3]> = OnceLock::new();
        let formats = FORMATS.get_or_init(|| {
            [
                registered_format(CFSTR_PERFORMEDDROPEFFECT),
                registered_format(CFSTR_LOGICALPERFORMEDDROPEFFECT),
                registered_format(CFSTR_PASTESUCCEEDED),
            ]
        });
        formats.contains(&format)
    }

    fn hglobal_format(cf_format: u16) -> FORMATETC {
        FORMATETC {
            cfFormat: cf_format,
            ptd: std::ptr::null_mut(),
            dwAspect: DVASPECT_CONTENT,
            lindex: -1,
            tymed: TYMED_HGLOBAL.0 as u32,
        }
    }

    fn offered_formats() -> Vec<FORMATETC> {
        vec![
            hglobal_format(CF_HDROP.0),
            hglobal_format(preferred_drop_effect()),
        ]
    }

    /// Copies `bytes` into a fresh `HGLOBAL` medium. Ownership transfers to the
    /// drop target along with the returned `STGMEDIUM`.
    fn global_medium(bytes: &[u8]) -> Result<STGMEDIUM> {
        let memory = unsafe { GlobalAlloc(GHND, bytes.len())? };
        let destination = unsafe { GlobalLock(memory) };
        if destination.is_null() {
            return Err(Error::from_win32());
        }

        unsafe {
            copy_nonoverlapping(bytes.as_ptr(), destination.cast::<u8>(), bytes.len());
            // GlobalUnlock returning zero is valid when this releases the
            // final lock, so do not treat the BOOL as a failure result.
            let _ = GlobalUnlock(memory);
        }

        Ok(STGMEDIUM {
            tymed: TYMED_HGLOBAL.0 as u32,
            u: STGMEDIUM_0 { hGlobal: memory },
            pUnkForRelease: ManuallyDrop::new(None),
        })
    }

    /// Many Win32 drop targets (Explorer and the Office apps among them)
    /// enumerate a source's formats before they will accept a drop, so
    /// `EnumFormatEtc` cannot return `E_NOTIMPL`.
    #[implement(IEnumFORMATETC)]
    struct FormatEnumerator {
        formats: Vec<FORMATETC>,
        index: AtomicUsize,
    }

    impl FormatEnumerator {
        fn new(formats: Vec<FORMATETC>, index: usize) -> Self {
            Self {
                formats,
                index: AtomicUsize::new(index),
            }
        }
    }

    impl IEnumFORMATETC_Impl for FormatEnumerator_Impl {
        fn Next(&self, celt: u32, rgelt: *mut FORMATETC, pceltfetched: *mut u32) -> HRESULT {
            let mut fetched = 0usize;
            if !rgelt.is_null() {
                let start = self.index.load(Ordering::SeqCst);
                while fetched < celt as usize {
                    let Some(format) = self.formats.get(start + fetched) else {
                        break;
                    };
                    unsafe { rgelt.add(fetched).write(*format) };
                    fetched += 1;
                }
                self.index.store(start + fetched, Ordering::SeqCst);
            }

            if !pceltfetched.is_null() {
                unsafe { pceltfetched.write(fetched as u32) };
            }

            if fetched == celt as usize {
                S_OK
            } else {
                S_FALSE
            }
        }

        fn Skip(&self, celt: u32) -> Result<()> {
            let start = self.index.load(Ordering::SeqCst);
            let next = start.saturating_add(celt as usize);
            self.index
                .store(next.min(self.formats.len()), Ordering::SeqCst);
            if next <= self.formats.len() {
                Ok(())
            } else {
                Err(Error::from(S_FALSE))
            }
        }

        fn Reset(&self) -> Result<()> {
            self.index.store(0, Ordering::SeqCst);
            Ok(())
        }

        fn Clone(&self) -> Result<IEnumFORMATETC> {
            Ok(
                FormatEnumerator::new(self.formats.clone(), self.index.load(Ordering::SeqCst))
                    .into(),
            )
        }
    }

    #[implement(IDataObject)]
    struct FileDataObject {
        paths: Vec<Vec<u16>>,
    }

    impl IDataObject_Impl for FileDataObject_Impl {
        fn GetData(&self, format: *const FORMATETC) -> Result<STGMEDIUM> {
            let Some(format) = (unsafe { format.as_ref() }) else {
                return Err(Error::from(DV_E_FORMATETC));
            };
            if !is_supported_format(format) {
                return Err(Error::from(DV_E_FORMATETC));
            }

            let bytes = if format.cfFormat == CF_HDROP.0 {
                hdrop_bytes(&self.paths)
            } else {
                // Declaring the preferred effect keeps targets from falling
                // back to a "no drop" cursor while they guess our intent.
                DROPEFFECT_COPY.0.to_ne_bytes().to_vec()
            };

            global_medium(&bytes)
        }

        fn GetDataHere(&self, _: *const FORMATETC, _: *mut STGMEDIUM) -> Result<()> {
            Err(Error::from(E_NOTIMPL))
        }

        fn QueryGetData(&self, format: *const FORMATETC) -> HRESULT {
            match unsafe { format.as_ref() } {
                Some(format) if is_supported_format(format) => S_OK,
                _ => DV_E_FORMATETC,
            }
        }

        fn GetCanonicalFormatEtc(&self, _: *const FORMATETC, _: *mut FORMATETC) -> HRESULT {
            E_NOTIMPL
        }

        fn SetData(
            &self,
            format: *const FORMATETC,
            medium: *const STGMEDIUM,
            release: BOOL,
        ) -> Result<()> {
            let accepted = unsafe { format.as_ref() }
                .is_some_and(|format| is_drop_feedback_format(format.cfFormat));

            if release.as_bool() {
                if let Some(medium) = unsafe { medium.as_ref() } {
                    unsafe { ReleaseStgMedium(&mut medium.clone()) };
                }
            }

            if accepted {
                Ok(())
            } else {
                Err(Error::from(E_NOTIMPL))
            }
        }

        fn EnumFormatEtc(&self, direction: u32) -> Result<IEnumFORMATETC> {
            if direction != DATADIR_GET.0 as u32 {
                return Err(Error::from(E_NOTIMPL));
            }
            Ok(FormatEnumerator::new(offered_formats(), 0).into())
        }

        fn DAdvise(
            &self,
            _: *const FORMATETC,
            _: u32,
            _: windows::core::Ref<'_, IAdviseSink>,
        ) -> Result<u32> {
            Err(Error::from(E_NOTIMPL))
        }

        fn DUnadvise(&self, _: u32) -> Result<()> {
            Err(Error::from(E_NOTIMPL))
        }

        fn EnumDAdvise(&self) -> Result<IEnumSTATDATA> {
            Err(Error::from(E_NOTIMPL))
        }
    }

    #[implement(IDropSource)]
    struct FileDropSource;

    impl IDropSource_Impl for FileDropSource_Impl {
        fn QueryContinueDrag(
            &self,
            escape_pressed: BOOL,
            key_state: MODIFIERKEYS_FLAGS,
        ) -> HRESULT {
            if escape_pressed.as_bool() {
                DRAGDROP_S_CANCEL
            } else if key_state.0 & MK_LBUTTON.0 == 0 {
                DRAGDROP_S_DROP
            } else {
                S_OK
            }
        }

        fn GiveFeedback(&self, _: DROPEFFECT) -> HRESULT {
            DRAGDROP_S_USEDEFAULTCURSORS
        }
    }

    /// `DoDragDrop` requires an OLE-initialized apartment. Tauri's own webview
    /// already initializes OLE on the main thread to register its drop target,
    /// so this only covers configurations where it does not. We deliberately
    /// never call `OleUninitialize`: the main thread lives for the whole
    /// process, and decrementing the count would tear down the webview's
    /// `IDropTarget` and break drops *into* the app.
    fn ensure_ole_initialized() {
        static INIT: Once = Once::new();
        INIT.call_once(|| {
            let _ = unsafe { OleInitialize(None) };
        });
    }

    pub fn start(paths: Vec<PathBuf>) -> StdResult<ExternalFileDragResult, String> {
        ensure_ole_initialized();

        // The webview still holds the mouse capture from the pointer gesture
        // that started this drag. `DoDragDrop` needs to capture it itself.
        let _ = unsafe { ReleaseCapture() };

        let data: IDataObject = FileDataObject {
            paths: paths
                .iter()
                .map(|path| path.as_os_str().encode_wide().chain(Some(0)).collect())
                .collect(),
        }
        .into();
        let source: IDropSource = FileDropSource.into();
        let mut effect = DROPEFFECT(0);
        let result = unsafe { DoDragDrop(&data, &source, DROPEFFECT_COPY, &mut effect) };

        if result == DRAGDROP_S_DROP {
            Ok(ExternalFileDragResult {
                outcome: ExternalFileDragOutcome::Dropped,
                message: None,
            })
        } else if result == DRAGDROP_S_CANCEL {
            Ok(ExternalFileDragResult {
                outcome: ExternalFileDragOutcome::Cancelled,
                message: None,
            })
        } else {
            Err(format!("Windows drag-and-drop failed: {result}"))
        }
    }

    fn is_supported_format(format: &FORMATETC) -> bool {
        let known = format.cfFormat == CF_HDROP.0 || format.cfFormat == preferred_drop_effect();

        known && format.dwAspect == DVASPECT_CONTENT && format.tymed & TYMED_HGLOBAL.0 as u32 != 0
    }

    fn hdrop_bytes(paths: &[Vec<u16>]) -> Vec<u8> {
        let header = DROPFILES {
            pFiles: size_of::<DROPFILES>() as u32,
            pt: Default::default(),
            fNC: BOOL(0),
            fWide: BOOL(1),
        };
        let strings: Vec<u16> = paths
            .iter()
            .flat_map(|path| path.iter().copied())
            .chain(Some(0))
            .collect();
        let mut bytes = vec![0; size_of::<DROPFILES>() + strings.len() * size_of::<u16>()];

        unsafe {
            copy_nonoverlapping(
                (&header as *const DROPFILES).cast::<u8>(),
                bytes.as_mut_ptr(),
                size_of::<DROPFILES>(),
            );
            copy_nonoverlapping(
                strings.as_ptr().cast::<u8>(),
                bytes.as_mut_ptr().add(size_of::<DROPFILES>()),
                strings.len() * size_of::<u16>(),
            );
        }
        bytes
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        fn wide(value: &str) -> Vec<u16> {
            value.encode_utf16().chain(Some(0)).collect()
        }

        #[test]
        fn hdrop_payload_is_wide_and_double_null_terminated() {
            let paths = vec![wide("C:\\a.txt"), wide("C:\\b.txt")];
            let bytes = hdrop_bytes(&paths);
            let header_len = size_of::<DROPFILES>();

            // Two 8-character paths, each null terminated, plus the trailing
            // null that terminates the whole list.
            assert_eq!(bytes.len(), header_len + (9 + 9 + 1) * size_of::<u16>());
            assert_eq!(u32::from_ne_bytes(bytes[0..4].try_into().unwrap()), 20);
            // fWide must be set so the target reads UTF-16 path data.
            assert_eq!(bytes[header_len - 1], 0);
            assert_eq!(bytes[header_len - 4], 1);
            assert_eq!(&bytes[bytes.len() - 2..], &[0, 0]);
        }

        #[test]
        fn offers_hdrop_and_preferred_effect() {
            let formats = offered_formats();
            assert_eq!(formats.len(), 2);
            assert!(formats.iter().all(is_supported_format));
            assert!(formats.iter().all(|format| format.lindex == -1));
        }

        #[test]
        fn rejects_formats_we_do_not_publish() {
            let mut format = hglobal_format(CF_HDROP.0);
            format.tymed = 0;
            assert!(!is_supported_format(&format));

            assert!(!is_supported_format(&hglobal_format(0xC000)));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{strip_verbatim_prefix, validate_paths};
    use std::path::{Path, PathBuf};

    #[test]
    fn requires_at_least_one_path() {
        assert!(validate_paths(Vec::new()).is_err());
    }

    #[cfg(windows)]
    #[test]
    fn strips_verbatim_prefixes_shell_targets_reject() {
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\C:\dir\file.txt")),
            PathBuf::from(r"C:\dir\file.txt")
        );
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\UNC\server\share\file.txt")),
            PathBuf::from(r"\\server\share\file.txt")
        );
    }

    #[test]
    fn leaves_ordinary_paths_untouched() {
        let plain = if cfg!(windows) {
            r"C:\dir\file.txt"
        } else {
            "/dir/file.txt"
        };
        assert_eq!(
            strip_verbatim_prefix(Path::new(plain)),
            PathBuf::from(plain)
        );
    }

    #[cfg(windows)]
    #[test]
    fn validated_paths_are_never_verbatim() {
        let file = std::env::temp_dir().join("tycho-drag-verbatim-test.txt");
        std::fs::write(&file, b"x").expect("failed to seed test file");

        let validated = validate_paths(vec![file.to_string_lossy().into_owned()])
            .expect("validation should succeed for an existing file");

        assert!(
            !validated[0].to_string_lossy().starts_with(r"\\?\"),
            "CF_HDROP payloads must not carry extended-length prefixes"
        );

        let _ = std::fs::remove_file(&file);
    }
}
