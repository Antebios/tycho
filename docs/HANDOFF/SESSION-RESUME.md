# Session Resume Guide - Tycho MVP1

## Latest Session Snapshot (April 23, 2026 — Stage 4 Per-Tab View State Persistence)

This file is the authoritative resume point for the latest implementation pass.

## Current MVP1 Stage Status

- Stage 1: Complete (stabilizing)
- Stage 2: Complete
- Stage 3: Functionally complete with test infrastructure
  - Stage 3.1: Complete
  - Stage 3.2: Complete
  - Stage 3.3: Complete (breadcrumb truncation, tooltips, tab consistency hardening)
  - Stage 3.4: Core operations complete + test coverage verified (rename, delete, new file/folder, copy/cut/paste)
  - **Stage 3 Test Suite**: Increments 2–5 complete (208 tests verified across all layers)
- Stage 4: Partial (panel persistence complete; workspace/tab/view-state persistence implemented)

## What Was Completed In This Session (April 23 — Per-Tab View State)

- Extended `WorkspaceSnapshot` with `tabViewState: Record<string, TabViewState>` and `TabViewState = { sortBy, sortAsc, filterText }`
- Added `normalizeTabViewState` and `normalizeTabViewStateMap` helpers with safe defaults and blank-key rejection
- Added `workspaceStore.setTabViewState(path, state)` — persists per-directory view preferences
- Fixed `setTabs` and `setSelectedPath` to preserve the existing `tabViewState` object reference instead of reconstructing it (prevents spurious reactive updates)
- Updated `fileListStore.ts`: sort/filter mutations call `persistCurrentTabViewState()`; new `restoreTabViewState(path)` restores saved settings or resets to defaults with a no-op guard when nothing changes
- Updated `FileListView.tsx`: calls `untrack(() => fileListActions.restoreTabViewState(path))` inside the load effect to avoid `tabViewState` becoming a reactive dependency
- Expanded `workspaceStoreHelpers.test.ts` to 10 tests (added tabViewState normalization, malformed-field fallback, blank-key rejection)
- Added `E2E-PERSIST-002` to `workspace-persistence.spec.ts`: verifies sort-by-size-descending state restores after a full reload
- Hardened file-operations E2E to use `dispatchEvent("contextmenu")` for row right-click to eliminate Playwright row-stability timeouts

**Full gate verified:**
- `bun run test` ✓ — **225 total** (14 Rust + 148 solid-tree + 55 TS + 8 E2E)

## What Was Completed In Prior Session (April 22 — Workspace/Tab Persistence)

- Added `src/mainview/state/workspaceStore.ts` as the localStorage-backed workspace persistence boundary
- Restored open directory tabs, active tab path, and selected path at startup
- Wired `directoryTabsStore.ts` to persist tab lifecycle changes (open, activate, close, reorder, active-path update)
- Wired `explorerStore.ts` to persist selected directory changes
- Updated `FileTreeView.tsx` startup and fallback flows to preserve restored workspace state instead of resetting to the first section location
- Added `tests/unit/workspaceStoreHelpers.test.ts` (6 persistence normalization cases)
- Added `tests/e2e/workspace-persistence.spec.ts` (reload restore coverage for open tabs + active directory)

## What Was Completed In This Session (Test Infrastructure — April 15)

**Increment 2 (Pre-existing, verified):**
- 14 Rust unit tests (validate_leaf_name, split_name_for_conflict, resolve_unique_target_path, copy/cut/rename/delete/newFile/newFolder)
- 9 TS unit tests (formatSize and formatModified boundary cases)

**Increment 3 (FileList Helper Unit Tests):**
- Created tests/unit/fileListViewHelpers.test.ts with 20 tests
- Created src/mainview/utils/fileListViewHelpers.ts with 3 pure functions (validateLeafName, buildChildPath, buildErrorFeedbackMessage)
- Refactored FileListView.tsx to use extracted helpers
- **UT-FILELIST-001–003**: All 20 tests verified

**Increment 4 (Store Behavior Unit Tests):**
- Created tests/unit/fileListStoreBehavior.test.ts with 11 tests
- Created src/mainview/utils/fileListStoreHelpers.ts with 3 pure functions (sortEntries, filterAndSortEntries, getNextSelectionIndex) — **zero SolidJS imports**
- Refactored fileListStore.ts to delegate to helpers
- Refactored FileListView.tsx keyboard nav to use getNextSelectionIndex()
- **UT-STORE-001–003**: All 11 tests verified
- **Key insight**: Extract pure helpers to test business logic without SolidJS runtime dependency

**Increment 5 (E2E File Operations Workflow Tests):**
- Created tests/e2e/file-operations.spec.ts with 4 new E2E tests
- Set up Tauri mock infrastructure: installMockTauri(page) with in-memory fs.Map simulation
- Implemented deterministic dialog stubs: window.prompt/confirm queued via page.evaluate() before click
- Implemented deterministic context menu dispatch: dispatchEvent("contextmenu") with explicit coordinates
- Solved E2E flakiness: native Playwright dialogs were blocking; queue-then-click pattern eliminated all timeouts
- **E2E-OPS-001–004**: All 4 E2E tests verified (rename, delete, create, copy/cut/paste workflows)
- Total E2E suite: 6 tests (2 pre-existing smoke + 4 new operations)

**Full Quality Gate Verified:**
- `bun run test:rust`: 14/14 ✓
- `bun run test:solid-tree`: 148/148 ✓
- `bun run test:ts`: 40/40 ✓
- `bun run test:e2e`: 6/6 ✓
- `bun run test` (full gate): **208/208 ✓**

**Test Tracker Updated:**
- docs/MVP1/TEST-TRACKER.md: All Increment 2–5 rows marked verified
- Suite totals: 2 → 6 E2E tests; 204 → 208 total
- All test IDs allocated and command references verified

**Previous Session (April 14 — File Operations Features):**
- Implemented typed file operation IPC contracts (rename/delete/new file/new folder/copy/cut)
- Added backend `execute_file_operation` command in Rust with recursive copy and cross-device fallback
- Added file-list context menus and keyboard clipboard shortcuts (Ctrl/Cmd+C/X/V)
- Verified operations in-app (all basic workflows passing)
- Verified build/compile baseline passes (`bun run build`, `cargo check`)

## Key Files Updated/Created (This Session)

**New Test Files:**
- `tests/unit/fileListViewHelpers.test.ts` (20 UT-FILELIST-001–003 tests)
- `tests/unit/fileListStoreBehavior.test.ts` (11 UT-STORE-001–003 tests)
- `tests/e2e/file-operations.spec.ts` (4 E2E-OPS-001–004 tests + Tauri mock infrastructure)

**New Helper Modules:**
- `src/mainview/utils/fileListViewHelpers.ts` (validateLeafName, buildChildPath, buildErrorFeedbackMessage)
- `src/mainview/utils/fileListStoreHelpers.ts` (sortEntries, filterAndSortEntries, getNextSelectionIndex)

**Refactored Files:**
- `src/mainview/state/fileListStore.ts` (now delegates to fileListStoreHelpers)
- `src/mainview/components/views/FileListView.tsx` (now uses extracted helpers; keyboard nav via getNextSelectionIndex)
- `docs/MVP1/TEST-TRACKER.md` (updated with all Increment 2–5 completions, 208 total count)

**Previous Session Updates (April 14):**
- `src/mainview/components/views/FileListView.tsx`
- `src/mainview/components/views/FileTreeView.tsx`
- `src/mainview/components/WorkspaceShell.tsx`
- `src/mainview/state/directoryTabsStore.ts`
- `src/mainview/state/explorerStore.ts`
- `src/mainview/state/fileOperationCommands.ts`
- `src/types/tauri.types.ts`
- `src/App.css`
- `src-tauri/src/lib.rs`
- `src-tauri/Cargo.toml`

## Important Runtime Notes

- Tauri mode: file listing works via `invoke("list_directory", { path })`.
- Web mode: native file listing is intentionally unavailable; fallback empty-state text is expected.
- Tree package edits under `packages/solid-tree/src` require `bun run build` in that package to update consumed `dist` output.
- Tab reorder uses pointer/mouse events instead of HTML5 DnD due to webview drag behavior differences.

## Known Deferrals

- Tree single-click vs double-click expand behavior preference is deferred until user preference persistence exists.
- Stage 3.3 deep-path truncation/tooltip polish remains.
- Stage 3.4 polish remains:
  - F2 rename and Delete key shortcut parity
  - richer in-app feedback (replace prompt/confirm/alert with app-native UX)
  - deterministic conflict policy for copy/cut/paste collisions
- Workspace profiles, schema migration strategy, and broader per-tab preferences remain pending.

## Quick Resume Checklist For Next Agent

1. Read `docs/STATUS.md` and `docs/AGENTS/CURRENT-STATE.md` first.
2. Run `bun run build` to verify baseline compiles.
3. Run full test gate: `bun run test` (should show 220/220 ✓)
4. Optional: Validate app runtime with `bun run dev:tauri`:
  - tree right-click -> Open in New Tab works
  - file-list row context menu -> Rename/Delete/Copy/Cut works
  - file-list background context menu -> New File/New Folder/Paste works
  - file-list folder row context menu -> Paste Into Folder works
5. Check `/memories/session/2026-04-15-test-implementation.md` for detailed test breakdown and E2E hardening lessons learned.
  - Ctrl/Cmd + left-click on directory row opens in new tab
  - Ctrl/Cmd+W, Ctrl/Cmd+Tab, Ctrl/Cmd+Shift+Tab, Ctrl/Cmd+N or Ctrl/Cmd+T work globally
  - Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V in file list follow copy/cut/paste flow
4. Continue with remaining Stage 3.4 polish (replace prompt/confirm with app-native UX) and broaden Stage 4 beyond the current tab/path baseline.

## Validation Command

```bash
bun run build
```

Current expected result: successful Vite production build.
