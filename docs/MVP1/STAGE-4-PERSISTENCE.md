# MVP1 Stage 4: Persistence and Workspace State

Status: **Complete** (May 7, 2026)

## Objective

Persist the user workspace reliably so sessions restore predictably.

## Accomplished

### Panel persistence (`src/mainview/state/panelStore.ts`)

- Panel visibility/collapse/size persistence
- Module dock placement persistence
- Active module per dock persistence
- Bottom tab order persistence
- Defensive restore path with fallback to defaults

### Workspace store (`src/mainview/state/workspaceStore.ts`) — April 22–28

- localStorage persistence for open directory tabs, active tab path, selected path, and per-tab view state
- Storage key: `tycho:workspace-state`
- Separate profile storage key: `tycho:workspace-profiles`
- `WorkspaceSnapshot` type: `{ version, openPaths, activePath, selectedPath, tabViewState }`
- `TabViewState` type: `{ sortBy, sortAsc, filterText }` — one entry per directory path
- `setTabs(openPaths, activePath)` — normalizes and persists tab roster
- `setSelectedPath(path)` — persists selected directory change
- `setTabViewState(path, state)` — persists per-tab view preferences
- `saveProfile(name)`, `loadProfile(name)`, `deleteProfile(name)`, `listProfiles()` — persisted named profile operations
- Both `setTabs` and `setSelectedPath` preserve the `tabViewState` reference to avoid spurious reactive updates

### Directory tabs (`src/mainview/state/directoryTabsStore.ts`) — April 22–28

- Startup restores persisted directory tabs via `workspaceStore.state.openPaths`
- All tab lifecycle mutations (open/activate/close/reorder/path-update) call `persistWorkspaceTabs()`
- `restoreFromWorkspaceSnapshot(snapshot)` reapplies tab state during profile loads without re-persisting intermediate state

### Explorer store (`src/mainview/state/explorerStore.ts`) — April 22–28

- Starts with `selectedPath` from `workspaceStore.state.selectedPath` instead of `null`
- `selectPath()` calls `workspaceStore.setSelectedPath()` on every change
- `restoreFromWorkspaceSnapshot(snapshot)` reapplies selected path during profile loads without triggering tab mutation flows

### FileTreeView startup (`src/mainview/components/views/FileTreeView.tsx`) — April 22

- All three startup code paths (non-Tauri, Tauri success, Tauri error) prefer restored path over first section shortcut

### File list store (`src/mainview/state/fileListStore.ts`) — April 23–28

- `setSortBy`, `toggleSortDir`, `setFilterText` all call `persistCurrentTabViewState()` after updating store
- `restoreTabViewState(path)` reads saved settings and applies them; skips write if nothing changed (avoids extra re-renders)
- `resetViewState()` resets sort/filter state when loading an empty workspace profile

### FileListView (`src/mainview/components/views/FileListView.tsx`) — April 23

- Calls `untrack(() => fileListActions.restoreTabViewState(path))` inside the `selectedPath` effect before loading entries
- `untrack` prevents `tabViewState` from becoming a reactive dependency of the load effect

### Snapshot migration contract (`src/mainview/utils/workspaceStoreHelpers.ts`) — April 28

- `WORKSPACE_STATE_VERSION` is versioned and normalized to current at restore
- Unversioned snapshots migrate through legacy v0 -> v1 -> current flow
- v1 snapshots migrate to current version while preserving compatible fields
- Unsupported future versions fall back to safe defaults

### Named workspace profiles (`src/mainview/utils/workspaceProfilesHelpers.ts`, `src/mainview/state/workspaceProfileActions.ts`) — April 28

- Profile persistence is isolated from the active workspace snapshot via a separate storage key
- Saved profiles store a normalized `WorkspaceSnapshot` plus `updatedAt` metadata
- `workspaceProfileActions` reapplies tabs, selected path, and file-list view state when loading a profile
- Empty-profile loads reset file-list view state to defaults

### Tests

- `src/mainview/utils/workspaceStoreHelpers.ts` — 12 unit tests: normalization, path dedupe, fallback chains, tabViewState field validation, blank-key rejection, and versioned migration paths
- `src/mainview/utils/workspaceProfilesHelpers.ts` — 8 unit tests: profile-name normalization, persisted profile normalization, upsert/delete behavior, alphabetical listing
- `tests/e2e/workspace-persistence.spec.ts` — 2 E2E tests: open-tab restore (E2E-PERSIST-001), per-tab sort state restore (E2E-PERSIST-002)
- E2E row context menus hardened to use `dispatchEvent("contextmenu")` over right-click to eliminate Playwright stability timeouts

### User-facing workspace profile controls (`src/mainview/components/Header.tsx`) — May 7

- Profile name input field and Save button, integrated into the app header chrome
- Profile selector dropdown, Load button, and Delete button, also in the header
- Status feedback span shows save/load/delete result text; announced via `aria-live="polite"`
- Profile controls are hidden via responsive CSS at <900px viewports
- E2E-PERSIST-003 covers the full save → navigate → load → delete → localStorage verification flow

## Remaining

None. Stage 4 is complete.

## Exit Criteria

- Relaunch reproduces user working context, not only panel shell state. ✅
- Invalid stored workspace data falls back safely without data loss loops. ✅
- Persistence behavior is covered by targeted tests. ✅
- Per-tab view preferences (sort, filter) survive reload. ✅
- Snapshot version migration paths and unsupported-version fallback are validated. ✅
- Expose profile-level save/load/delete through a user-facing UI or command surface. ✅
- Add integration/E2E coverage for profile switching and restore behavior. ✅
