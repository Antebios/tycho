# Current State

## MVP1 Reality

Treat MVP1 as in progress.

- Stage 1 shell foundation is substantially complete and in stabilization
- Stage 2 tree/navigation is **complete**: `FileTreeView` is wired to `@tycho/solid-tree`, loads real filesystem data via Tauri IPC, and keyboard/expand/collapse interactions are verified
- Stage 3 is **in progress**: Stage 3.1 and Stage 3.2 are complete, and Stage 3.3 is partial (tabs + breadcrumb baseline delivered)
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
	- directory tabs baseline (open/switch/close)
- Directory opens from list/breadcrumb synchronize back to tree active-directory selection
- Web mode intentionally does not perform native file listing; it shows non-Tauri fallback messaging

## Known Deferrals

- Tree expand interaction customization (single-click vs double-click preference) is deferred until a user preference system exists
- Stage 3.3 still pending: tab reordering, deep-path truncation/tooltip polish, and full tab/file semantics
- Stage 3.4 file operations/context menus are not implemented yet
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