# Current State

## MVP1 Reality

Treat MVP1 as in progress.

- Stage 1 shell foundation is substantially complete and in stabilization
- Stage 2 tree/navigation is **complete**: `FileTreeView` is wired to `@tycho/solid-tree`, loads real filesystem data via Tauri IPC, and keyboard/expand/collapse interactions are verified
- Stage 3 is **in progress**: Stage 3.1 and Stage 3.2 are complete, Stage 3.3 is substantially complete, and Stage 3.4 has an initial context-menu slice
- Stage 4 is partial: panel persistence is complete, workspace/tab persistence is pending

## Stage 3 Current Baseline (April 13, 2026)

- Explorer sections and location selection are implemented in `FileTreeView`
- Center panel renders `file-list` as the default active workspace view
- Tauri file listing path is active end-to-end (`list_directory` command -> typed frontend response -> file table render)
- File list supports:
	- details columns: Name, Type, Modified, Size
	- sorting by all visible columns
	- regex filtering/search-in-folder
	- single-click + keyboard row navigation + Enter-to-open directory semantics
	- distinct loading/empty/error states
	- compact table density
	- draggable column width resizing
	- breadcrumb path UI (clickable ancestors, editable full path, copy-to-clipboard)
	- directory tabs (open/switch/close, in-place active-tab path updates)
	- pointer-based tab reordering (replacing brittle HTML5 DnD behavior in Tauri webview)
- Directory opens from list/breadcrumb synchronize back to tree active-directory selection
- Global tab keyboard shortcuts are implemented at shell level (close tab, cycle tabs, open new tab from current directory)
- Tree view has directory context menu action: Open in New Tab
- File list has directory-row context menu action: Open in New Tab
- File list supports Ctrl/Cmd+left-click on a directory row to open it in a new tab
- Web mode intentionally does not perform native file listing; it shows non-Tauri fallback messaging

## Known Deferrals

- Tree expand interaction customization (single-click vs double-click preference) is deferred until a user preference system exists
- Stage 3.3 still pending: deep-path truncation/tooltip polish and additional rapid-switch consistency hardening
- Stage 3.4 is partially implemented: context-menu entry points exist for new-tab flow, but core file operations are still pending
- Center workspace directory tab persistence is not implemented yet

## Working Assumptions

- Some files still contain scaffold or placeholder code
- Existing docs in `docs/` are the source of truth over older material in `docs-old/`
- Shared agent context should live in markdown under `docs/`, not in vendor-specific instruction files

## What To Optimize For

- Clear IPC boundaries between SolidJS and Rust
- Predictable state ownership in the frontend
- Minimal dependency expansion during MVP1
- Documentation updates when behavior or scope changes

## Escalate Before

- Broad architecture rewrites
- Replacing core stack choices
- Starting MVP2 plugin-platform work during an MVP1 task
- Introducing a large UI component framework without a concrete need