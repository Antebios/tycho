# Current State

## MVP1 Reality

MVP1 and MVP2 (Base File Manager Hardening) are complete. MVP3's Lua-first
extension foundation is selected under ADR-026. The isolated helper proof is
implemented with a lazy Rust supervisor and typed capability/contribution
contracts. Toolbar schema version 1 and its typed template grammar are also
implemented. ADR-027 and the standalone test-only process probe complete Phase
0. Toolbar Phase 1 is complete with legacy migration, immutable recursive tree
edits, profile persistence, and a validated Settings editor. Toolbar Phase 2 is
complete with recursive menus, central command routing, accessibility, and
responsive overflow. Toolbar Phase 3 is complete with Rust-owned template
expansion, local executable approval, direct contained launch, bounded output,
timeout, cancellation, and typed outcomes. Phase 5 now also delivers a personal,
invocation-only `tycho.ui.notify` effect that Rust validates and routes to
Tycho's toast queue; package manifests cannot request it. Personal Lua and
explicitly opted-in packages can use approved, invocation-scoped
`tycho.process.run` through the Rust-owned process boundary. Filesystem,
clipboard, and network APIs remain out of scope. See `docs/ROADMAP.md`,
`docs/STATUS.md`, and `docs/HANDOFF/SESSION-RESUME.md` before continuing.

## Alpha UX Delivery (October 12–December 21, 2026)

The [Alpha UX Review](../PLANS/ALPHA-UX-REVIEW.md) tracks every
recommendation and render-parity item with a status. These are done and
accepted on Windows and Linux:

- **P0, R1–R6 and R21:**
  - window geometry and VS Code-style dock defaults;
  - hidden Git surfaces;
  - greyed menus and the Go menu;
  - the icon path row with `Ctrl+L`;
  - keyboard basics;
  - the Manage menu.
- **P1, R7–R14:**
  - the Layout popover and Split control;
  - Go to Anything (ADR-029);
  - dual-pane commands with footer free space;
  - the developer toolbar;
  - breadcrumb chevrons;
  - selection tools;
  - settings search;
  - platform title bars.
- **P2, R17, R19, and R20:**
  - folder sizes on demand and the date format;
  - Activity Bar groups and dock tab overflow;
  - one pane controller. Both panes share `components/views/pane/`
    (navigation, path editor, Tree keys, key dispatcher, and `PanePathRow`),
    so new pane keyboard or path-row behavior goes there.

**Windows and Linux acceptance (owner, December 21):**

1. Render Parity passed, including G2 (`Ctrl+J` with terminal focus).
2. R15, the keybinding service (ADR-030), passed.
3. R22, the Pane Action Bar, passed including **Exit comparison**.
   The bar brings absolute-direction transfers, Compare
   Folders and Compare Files, a shared toolbar editor, per-toolbar
   approvals, and detached launch.

R16 and R18 are deferred to MVP3/MVP4.

## Per-Tab Explorer Following (September 3, updated September 9, 2026)

Directory tabs now persist one Explorer source section in workspace schema v7.
Tree reveal is source-constrained, focused-pane aware, and never falls back to
RECENT. Settings schema v18 owns Keep following versus Respect collapsed source
behavior and whether followed highlights scroll into the visible tree area.
Deep reveal loads one missing directory level at a time and waits for the exact
selected row to render before optional scrolling.
Legacy global collapse state is versioned and resets RECENT closed once;
subsequent manual expansion persists normally. See ADR-022.

## Declarative Theme Extensions (July 29, 2026)

Phases 5 and 6 of the icon-theming handoff are implemented. The desktop app can
install and remove supported declarative color/file-icon/product-icon themes
from a local `.vsix` and, after opt-in, Open VSX. A successful install refreshes
Appearance options and applies the first contribution in every supported theme
slot. Open VSX transport is native-owned and keeps the registry/network trust
policy out of the frontend.

This is expressly not MVP3 plugin execution: extension code, commands,
webviews, and arbitrary extension APIs remain unavailable. Phase 7 validation
is complete: the registry E2E flow is deterministic and offline, extraction
limits and SVG handling have native regression coverage, and Appearance E2E
checks icon picker persistence plus Settings-dialog resizing. See
`docs/THEMING.md` and ADR-017.

- Stage 1 shell foundation is substantially complete and in stabilization
- Stage 2 tree/navigation is **complete**: `FileTreeView` is wired to `@tycho/solid-tree`, loads real filesystem data via Tauri IPC, and keyboard/expand/collapse interactions are verified
- Stage 3 is **complete**: file list, filtering/sorting, tabs, breadcrumb UX, and file operation command flows (including context-menu and keyboard clipboard actions) are delivered; remaining work is Stage 3.4 UX polish (app-native dialogs/feedback)
- Stage 4 is **complete**: panel persistence, workspace/tab persistence, per-tab view state, snapshot migration contract, named workspace profile persistence at store/action layer, and user-facing profile save/load/delete UI are all implemented and tested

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
- In split mode, file clipboard shortcuts are pane-aware: the secondary pane
  can supply copy/cut selections, and paste targets whichever pane was most
  recently clicked/focused rather than defaulting to the primary directory
- Web mode intentionally does not perform native file listing; it shows non-Tauri fallback messaging

## Test Infrastructure Status (May 7, 2026)

- Unit tests: file-list/store helper coverage, workspace persistence normalization + tabViewState + version migration + workspace profile cases (65 TS tests total)
- E2E tests: workspace smoke, file operations, workspace persistence + per-tab sort restore + profile save/load/delete flow (9 Playwright tests total)
- E2E infrastructure: Tauri mock via initScript + deterministic dialog stubs (queue-then-click pattern) + `dispatchEvent("contextmenu")` for row menus
- Quality gate: `bun run test:ts` now verifies 65 TypeScript unit tests, including 12 workspace snapshot helper cases and 8 workspace profile helper cases
- Persistence coverage: pure fallback validation, browser-level reload restore, and per-tab view state assertions verified
- No regressions; full suite green

## Current Test Baseline (August 5, 2026)

The May 7 counts above are a historical MVP1 snapshot. Current totals:

- `bunx tsc --noEmit` — clean
- `bun run test:ts` — 373 unit tests across 24 files
- `bun run test:solid-tree` — 148 tests across 6 files
- `cargo test --manifest-path src-tauri/Cargo.toml` — 69 tests
- `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` — clean
- `bunx playwright test --project=edge --workers=4` — 138 E2E tests (Windows Edge run complete)

The retired MVP1-only test tracker did not cover these later specs. For the
current, authoritative validation baseline, see `docs/STATUS.md`.

## External Drag-Out (July 25, 2026)

- Linux drag-out no longer immediately returns `Unsupported`: the native Rust
  path uses Tauri's existing GTK 3 backend to offer selected canonical paths
  through `text/uri-list` and text targets from the embedded WebKit widget.
- Manual Omarchy/Hyprland validation has passed for the exercised drag/drop
  scenarios. GTK selects the active Linux display backend, so no X11-specific
  source is required.
- The implementation is target-gated to Linux and retains the separate Windows
  OLE `CF_HDROP` path. An experimental macOS AppKit source now starts a
  copy-only `NSDraggingSession` from Tauri's native view when a live left-button
  event is available; it remains unverified without a macOS test environment.
- `fileDragState` now refreshes its preview and spring-load target during edge
  auto-scroll; native cancellation produces an informational toast.
- Verified so far: `bun run typecheck`, `bun run test:ts` (373 tests), focused
  Rust external-drag tests (3 tests), and `cargo clippy --lib -- -D warnings`.
- Still required: native macOS validation against Finder, desktop, and editor
  targets, including edge/Alt handoff, multi-file drag, and cancellation. Do
  not describe macOS support as complete until that matrix passes.

## Stage 4 Current Baseline (May 7, 2026)

- `workspaceStore.ts` persists open directory tabs, active tab path, selected path, and per-tab view state (sort column, sort direction, filter text) via localStorage
- `workspaceStore.ts` also persists named workspace profiles via a separate localStorage key and exposes `saveProfile/loadProfile/deleteProfile/listProfiles`
- `WorkspaceSnapshot.tabViewState` is a `Record<string, TabViewState>` keyed on directory path; normalized and validated on restore
- `fileListStore.ts` persists sort/filter on every change and restores saved state when the active directory changes (via `restoreTabViewState`)
- `workspaceProfileActions.ts` applies a loaded profile across directory tabs, explorer selection, and file-list view state
- `Header.tsx` now includes a profile controls bar: name input + Save button + profile selector dropdown + Load/Delete buttons + live status feedback
- Profile controls are hidden in narrow viewports via `@media (max-width: 900px)`
- `FileListView.tsx` calls `restoreTabViewState` inside the `selectedPath` effect, wrapped with `untrack` to prevent reactive loops through `tabViewState` subscriptions
- `directoryTabsStore.ts` restores persisted directory tabs at startup and keeps workspace persistence synchronized on all tab lifecycle changes
- `explorerStore.ts` restores the last selected directory and persists subsequent selection changes
- `FileTreeView.tsx` startup prefers restored paths over the first explorer shortcut, including fallback section-loading paths
- `workspaceStoreHelpers.ts` now applies an explicit snapshot migration contract: unversioned/v1 snapshots migrate to current version, unsupported future versions fall back to defaults
- Targeted persistence coverage:
  - `tests/unit/workspaceStoreHelpers.test.ts` — 12 cases
  - `tests/unit/workspaceProfilesHelpers.test.ts` — 8 cases
  - `tests/e2e/workspace-persistence.spec.ts` — E2E-PERSIST-001 (tab restore), E2E-PERSIST-002 (sort state restore), E2E-PERSIST-003 (profile save/load/delete UI flow)

## Known Deferrals

- Tree expand interaction customization (single-click vs double-click preference) is deferred until a user preference system exists
- Stage 3.3 **complete** (April 15): breadcrumb truncation with tooltips/accessibility (title, aria-label), rapid tab-switch consistency hardening (tab existence guards, redundant state prevention)
- Stage 3.4 is partially implemented: browser-native prompt/confirm flows for rename/delete/new file/new folder have been replaced with app-native operation dialogs; remaining polish is broader UX refinement and any additional component-level coverage
- Component isolation tests (CT-COMP-001) deferred (solid-testing-library setup needed)
- IPC contract tests (IT-IPCFLOW-001) remain planned; persistence coverage has started with targeted unit + E2E tests

## Stage 4 Kickoff Focus

~~All Stage 4 items are now complete.~~ Remaining MVP1 work is Stage 3.4 UX polish only.

- ~~Add a user-facing workflow for saving, loading, and deleting workspace profiles.~~ ✅ Done (May 7)
- ~~Add integration/E2E coverage for profile switching and restore behavior.~~ ✅ Done (May 7)
- Keep profile application aligned with the versioned snapshot migration contract. ✅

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
- Starting MVP3 plugin-platform work during an MVP1 task
- Introducing a large UI component framework without a concrete need
