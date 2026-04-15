# Current State

## MVP1 Reality

Treat MVP1 as in progress.

- Stage 1 shell foundation is substantially complete and in stabilization
- Stage 2 tree/navigation is **complete**: `FileTreeView` is wired to `@tycho/solid-tree`, loads real filesystem data via Tauri IPC, and keyboard/expand/collapse interactions are verified
- Stage 3 is **in progress**: Stage 3.1, 3.2, and 3.3 are **complete**; Stage 3.4 now includes core file operation command flows plus context-menu and keyboard clipboard actions
- Stage 4 is partial: panel persistence is complete, workspace/tab persistence is pending

## Stage 3 Current Baseline (April 14, 2026)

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
	- breadcrumb path UI (clickable ancestors with truncation+tooltip, editable full path, copy-to-clipboard, horizontal scroll for deep paths)
	- directory tabs (open/switch/close, in-place active-tab path updates, rapid-click consistency hardening)
	- pointer-based tab reordering (replacing brittle HTML5 DnD behavior in Tauri webview)
- Directory opens from list/breadcrumb synchronize back to tree active-directory selection
- Global tab keyboard shortcuts are implemented at shell level (close tab, cycle tabs, open new tab from current directory)
- Tree view has directory context menu action: Open in New Tab
- File list has directory-row context menu action: Open in New Tab
- File list supports Ctrl/Cmd+left-click on a directory row to open it in a new tab
- File operation IPC path is implemented (`execute_file_operation`) with typed frontend request/response contracts
- File list context menu includes rename/delete/new file/new folder/copy/cut/paste surfaces (context-aware by target)
- Rename/delete/new file/new folder are verified working end-to-end
- Copy/cut operations are available through context menus and keyboard clipboard shortcuts
- File list supports Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V for clipboard file operations
- Web mode intentionally does not perform native file listing; it shows non-Tauri fallback messaging

## Test Infrastructure Status (April 15, 2026)

- Unit tests: Extracted pure helpers (fileListViewHelpers.ts, fileListStoreHelpers.ts) with 31 new TS unit tests
- E2E tests: Playwright file-operations.spec.ts implemented with 4 workflow tests (rename, delete, create, copy/cut/paste)
- E2E infrastructure: Tauri mock via initScript + deterministic dialog stubs (queue-then-click pattern)
- Quality gate: `bun run test` verified 208 total tests (14 Rust + 148 solid-tree + 40 TS + 6 E2E)
- All Increments 2–5 marked verified in TEST-TRACKER.md
- No regressions from helper extraction; all imports/exports verified

## Known Deferrals

- Tree expand interaction customization (single-click vs double-click preference) is deferred until a user preference system exists
- Stage 3.3 **complete** (April 15): breadcrumb truncation with tooltips/accessibility (title, aria-label), rapid tab-switch consistency hardening (tab existence guards, redundant state prevention)
- Stage 3.4 is partially implemented: core operations are wired, with remaining polish for F2/Delete parity, conflict handling UX, and richer success/failure feedback flows
- Center workspace directory tab persistence is not implemented yet
- Component isolation tests (CT-COMP-001) deferred (solid-testing-library setup needed)
- IPC contract tests (IT-IPCFLOW-001) and persistence tests (IT-PERSIST-001) planned post-increment-5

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