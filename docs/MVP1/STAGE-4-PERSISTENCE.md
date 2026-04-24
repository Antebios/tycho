# MVP1 Stage 4: Persistence and Workspace State

Status: Partial — Panel Persistence Complete, Workspace/Tab/View State Persistence Implemented (April 2026)

## Objective
Persist the user workspace reliably so sessions restore predictably.

## Accomplished

### Panel persistence (`src/mainview/state/panelStore.ts`)
- Panel visibility/collapse/size persistence
- Module dock placement persistence
- Active module per dock persistence
- Bottom tab order persistence
- Defensive restore path with fallback to defaults

### Workspace store (`src/mainview/state/workspaceStore.ts`) — April 22–23
- localStorage persistence for open directory tabs, active tab path, selected path, and per-tab view state
- Storage key: `tycho:workspace-state`
- `WorkspaceSnapshot` type: `{ version, openPaths, activePath, selectedPath, tabViewState }`
- `TabViewState` type: `{ sortBy, sortAsc, filterText }` — one entry per directory path
- `setTabs(openPaths, activePath)` — normalizes and persists tab roster
- `setSelectedPath(path)` — persists selected directory change
- `setTabViewState(path, state)` — persists per-tab view preferences
- Both `setTabs` and `setSelectedPath` preserve the `tabViewState` reference to avoid spurious reactive updates

### Directory tabs (`src/mainview/state/directoryTabsStore.ts`) — April 22
- Startup restores persisted directory tabs via `workspaceStore.state.openPaths`
- All tab lifecycle mutations (open/activate/close/reorder/path-update) call `persistWorkspaceTabs()`

### Explorer store (`src/mainview/state/explorerStore.ts`) — April 22
- Starts with `selectedPath` from `workspaceStore.state.selectedPath` instead of `null`
- `selectPath()` calls `workspaceStore.setSelectedPath()` on every change

### FileTreeView startup (`src/mainview/components/views/FileTreeView.tsx`) — April 22
- All three startup code paths (non-Tauri, Tauri success, Tauri error) prefer restored path over first section shortcut

### File list store (`src/mainview/state/fileListStore.ts`) — April 23
- `setSortBy`, `toggleSortDir`, `setFilterText` all call `persistCurrentTabViewState()` after updating store
- `restoreTabViewState(path)` reads saved settings and applies them; skips write if nothing changed (avoids extra re-renders)

### FileListView (`src/mainview/components/views/FileListView.tsx`) — April 23
- Calls `untrack(() => fileListActions.restoreTabViewState(path))` inside the `selectedPath` effect before loading entries
- `untrack` prevents tabViewState from becoming a reactive dependency of the load effect

### Tests
- `src/mainview/utils/workspaceStoreHelpers.ts` — 10 unit tests: normalization, path dedupe, fallback chains, tabViewState field validation, blank-key rejection
- `tests/e2e/workspace-persistence.spec.ts` — 2 E2E tests: open-tab restore (E2E-PERSIST-001), per-tab sort state restore (E2E-PERSIST-002)
- E2E row context menus hardened to use `dispatchEvent("contextmenu")` over right-click to eliminate Playwright stability timeouts

## Remaining
- Add profile-level save/load support if still in MVP1 scope.
- Add schema/version migration strategy for future `WorkspaceSnapshot` version transitions.

## Exit Criteria
- Relaunch reproduces user working context, not only panel shell state. ✅
- Invalid stored workspace data falls back safely without data loss loops. ✅
- Persistence behavior is covered by targeted tests. ✅
- Per-tab view preferences (sort, filter) survive reload. ✅
