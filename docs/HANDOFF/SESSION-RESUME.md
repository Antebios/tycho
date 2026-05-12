# Session Resume Guide - Tycho MVP1

## Latest Session Snapshot (May 7, 2026 — Stage 4 Profile UI + E2E Coverage)

This file is the authoritative resume point for the latest implementation pass.

## Current MVP1 Stage Status

- Stage 1: Complete (stabilizing)
- Stage 2: Complete
- Stage 3: Complete functionally; Stage 3.4 polish still remains
- Stage 4: **Complete**
  - Panel persistence: complete
  - Workspace/tab persistence: complete
  - Per-tab view state persistence: complete
  - Snapshot migration contract: complete
  - Named workspace profile persistence: complete (store/action layer)
  - User-facing profile UI: complete (Header.tsx controls)
  - Profile E2E coverage: complete (E2E-PERSIST-003)

## What Was Completed Today (May 7)

### 1. User-facing workspace profile controls in Header.tsx

- Added `header-profiles` section between the search bar and the action buttons
- Includes: profile name input → Save button → profile selector `<select>` → Load button → Delete button → status span
- Imports `workspaceProfileActions` and exposes `handleSaveProfile`, `handleLoadProfile`, `handleDeleteProfile` handlers
- Status span uses `aria-live="polite"` for screen-reader announcements
- Profile list is refreshed after every mutating operation and prefers the most recently saved/loaded name

### 2. CSS for profile controls in App.css

- `.header-profiles`: flex row, shrinkable, min-width 0
- `.header-profile-input` (140px wide), `.header-profile-select` (130px wide): matching height/border/background with header style
- `.header-profile-btn`: same visual style as header action buttons; `.danger` variant adds red hover color
- `.header-profile-status`: max-width 170px, ellipsis, aria-live friendly
- Responsive: `.header-profiles` hidden at <900px alongside `.header-menu`

### 3. E2E-PERSIST-003 in workspace-persistence.spec.ts

- Saves two profiles (docs profile, root profile), navigates between directories, loads first profile back, deletes second profile
- Verifies: header status text, active tab label, file list row content, option removal from dropdown, and final `localStorage` key set

### 4. Documentation updated

- `docs/STATUS.md`
- `docs/MVP1/README.md`
- `docs/MVP1/STAGE-4-PERSISTENCE.md`
- `docs/AGENTS/CURRENT-STATE.md`
- `docs/MVP1/TEST-TRACKER.md`
- `docs/HANDOFF/SESSION-RESUME.md` (this file)

## Validation Completed Today

- `bun run test:ts` ✓ — 65 TypeScript unit tests all passing
- `bun run test:e2e` (persistence spec) ✓ — 3 persistence E2E tests all passing
- `bun run build` ✓ — clean production build

## What Is User-Visible Right Now

- Profile save/load/delete controls are in the app header bar
- Profile name input is live and wired to Enter/Save
- Dropdown reflects saved profiles and updates after every operation
- Status feedback shows operation result inline in the header

## Files Changed Today

### Code

- `src/mainview/components/Header.tsx`
- `src/App.css`

### Tests

- `tests/e2e/workspace-persistence.spec.ts`

### Docs

- `docs/STATUS.md`
- `docs/MVP1/README.md`
- `docs/MVP1/STAGE-4-PERSISTENCE.md`
- `docs/AGENTS/CURRENT-STATE.md`
- `docs/MVP1/TEST-TRACKER.md`
- `docs/HANDOFF/SESSION-RESUME.md`

## Architectural Notes To Preserve

- Keep profile storage separate from the active workspace snapshot storage.
  - Active workspace key: `tycho:workspace-state`
  - Profile storage key: `tycho:workspace-profiles`
- Keep profile loading orchestration outside `workspaceStore`.
  - `workspaceStore` owns persisted state.
  - `workspaceProfileActions` coordinates application across tabs/explorer/file-list.
- Do not reintroduce reactive coupling between `FileListView` load effects and persisted `tabViewState`.
  - Continue using `untrack(() => ...)` around restore reads.

## What Remains Next

### Remaining MVP1 work

1. Stage 3.4: replace `window.prompt` / `window.confirm` file-operation UX flows with app-native feedback dialogs (inline form for rename, inline confirmation for delete, etc.). This is the only substantive remaining MVP1 gap.
2. User preference framework — deferred to MVP1/MVP2 boundary decision.

## Recommended Resume Checklist

1. Read `docs/STATUS.md`
2. Read `docs/AGENTS/CURRENT-STATE.md`
3. Read `docs/MVP1/STAGE-3-FILE-UI.md` (Stage 3.4 scope)
4. Run:

```bash
bun run test:ts
bun run build
```

5. Decide the app-native dialog/feedback approach for Stage 3.4 before coding.

## Suggested First File To Open

- `src/mainview/components/views/FileListView.tsx`

Reason: All file operation prompts/confirms are currently in this file. Stage 3.4 replaces each `window.prompt` / `window.confirm` call with an inline form or confirmation widget that avoids browser-native modal dialogs.

## Current Expected Baseline

- `bun run test:ts` passes (65 tests)
- `bun run build` passes
- Workspace persistence UI behavior works end-to-end
- Profile save/load/delete UI works from the header bar

## Latest Session Snapshot (April 28, 2026 — Stage 4 Snapshot Migration + Named Profile Persistence)

This file is the authoritative resume point for the latest implementation pass.

## Current MVP1 Stage Status

- Stage 1: Complete (stabilizing)
- Stage 2: Complete
- Stage 3: Complete functionally; Stage 3.4 polish still remains
- Stage 4: Partial
  - Panel persistence: complete
  - Workspace/tab persistence: complete
  - Per-tab view state persistence: complete
  - Snapshot migration contract: complete
  - Named workspace profile persistence: implemented at the store/action layer
  - Remaining Stage 4 gap: user-facing profile UI/command surface + integration/E2E profile coverage

## What Was Completed Today (April 28)

### 1. Snapshot migration contract

- Bumped `WORKSPACE_STATE_VERSION` from `1` to `2`
- Added explicit version migration flow in `src/mainview/utils/workspaceStoreHelpers.ts`
- Supported restore behavior now is:
  - unversioned legacy snapshot -> v1 -> v2
  - v1 snapshot -> v2
  - unsupported future version -> safe default snapshot
- `normalizeWorkspaceSnapshot()` now always returns the current version after normalization

### 2. Named workspace profile persistence

- Added `src/mainview/utils/workspaceProfilesHelpers.ts`
- Added profile model and helpers:
  - `WorkspaceProfile`
  - `WorkspaceProfilesState`
  - `normalizeProfileName()`
  - `normalizeWorkspaceProfilesState()`
  - `upsertWorkspaceProfile()`
  - `removeWorkspaceProfile()`
  - `getWorkspaceProfileNames()`
- Added separate profile storage key: `tycho:workspace-profiles`
- Extended `src/mainview/state/workspaceStore.ts` with:
  - `profilesState`
  - `setSnapshot()`
  - `listProfiles()`
  - `saveProfile(name)`
  - `loadProfile(name)`
  - `deleteProfile(name)`

### 3. Profile application orchestration

- Added `src/mainview/state/workspaceProfileActions.ts`
- This module applies a loaded profile across the existing state boundaries instead of coupling stores directly together
- Load flow currently does:
  - restore tab roster and active tab via `directoryTabsStore.restoreFromWorkspaceSnapshot()`
  - restore selected path via `explorerStore.restoreFromWorkspaceSnapshot()`
  - restore file-list sort/filter state via `fileListActions.restoreTabViewState(path)`
  - reset file-list view state for empty profiles via `fileListActions.resetViewState()`

### 4. State store restore hooks

- Added `restoreFromWorkspaceSnapshot(snapshot)` to `src/mainview/state/directoryTabsStore.ts`
- Added `restoreFromWorkspaceSnapshot(snapshot)` to `src/mainview/state/explorerStore.ts`
- Added `resetViewState()` to `src/mainview/state/fileListStore.ts`

### 5. Tests added/updated

- Updated `tests/unit/workspaceStoreHelpers.test.ts`
  - added migration coverage for unversioned snapshots
  - added migration coverage for v1 snapshots
  - added future-version fallback coverage
- Added `tests/unit/workspaceProfilesHelpers.test.ts`
  - profile-name normalization
  - invalid profile-state fallback
  - migrated stored snapshot normalization
  - profile upsert/delete behavior
  - alphabetical listing behavior

### 6. Documentation updated

- `docs/STATUS.md`
- `docs/MVP1/README.md`
- `docs/MVP1/STAGE-4-PERSISTENCE.md`
- `docs/AGENTS/CURRENT-STATE.md`
- `docs/MVP1/TEST-TRACKER.md`

## Validation Completed Today

Verified directly in this session:

- `bun run test:ts` ✓
  - 65 TypeScript unit tests passing
- `bun run build` ✓

Important note:

- The full `bun run test` gate was not rerun after today’s profile-layer work.
- The last documented full-gate baseline remains the previously verified all-suite run.

## What Is User-Visible Right Now

Currently user-visible in the UI:

- existing workspace persistence behavior
  - open directory tabs restore
  - active directory restores
  - per-tab sort/filter state restores

Not yet user-visible in the UI:

- named workspace profile save/load/delete

The profile feature exists only at the store/action layer right now. There is no button, menu, dialog, or command surface wired to it yet.

## Files Changed Today

### Code

- `src/mainview/utils/workspaceStoreHelpers.ts`
- `src/mainview/utils/workspaceProfilesHelpers.ts`
- `src/mainview/state/workspaceStore.ts`
- `src/mainview/state/workspaceProfileActions.ts`
- `src/mainview/state/directoryTabsStore.ts`
- `src/mainview/state/explorerStore.ts`
- `src/mainview/state/fileListStore.ts`

### Tests

- `tests/unit/workspaceStoreHelpers.test.ts`
- `tests/unit/workspaceProfilesHelpers.test.ts`

### Docs

- `docs/STATUS.md`
- `docs/MVP1/README.md`
- `docs/MVP1/STAGE-4-PERSISTENCE.md`
- `docs/AGENTS/CURRENT-STATE.md`
- `docs/MVP1/TEST-TRACKER.md`

## Architectural Notes To Preserve

- Keep profile storage separate from the active workspace snapshot storage.
  - Active workspace key: `tycho:workspace-state`
  - Profile storage key: `tycho:workspace-profiles`
- Keep profile loading orchestration outside `workspaceStore`.
  - `workspaceStore` owns persisted state.
  - `workspaceProfileActions` coordinates application across tabs/explorer/file-list.
- Do not reintroduce reactive coupling between `FileListView` load effects and persisted `tabViewState`.
  - Continue using `untrack(() => ...)` around restore reads.

## What Remains Next

### Immediate next Stage 4 work

1. Add a user-facing workflow for saving, loading, and deleting workspace profiles.
2. Add integration/E2E coverage for profile switching and restore behavior.
3. Keep that UI minimal and MVP1-scoped.

### Still pending outside this Stage 4 slice

1. Stage 3.4 UX polish
2. App-native dialogs/feedback replacing prompt/confirm flows
3. Broader user preference framework

## Recommended Resume Checklist For Tomorrow

1. Read `docs/STATUS.md`
2. Read `docs/AGENTS/CURRENT-STATE.md`
3. Read `docs/MVP1/STAGE-4-PERSISTENCE.md`
4. Read this file
5. Run:

```bash
bun run test:ts
bun run build
```

1. Decide the MVP1 profile surface before coding.

- minimal menu in shell
- temporary command-style UI
- small dialog in an existing panel/header area

1. After choosing the surface, wire `workspaceProfileActions` into that UI.
1. Then add Playwright coverage for save/load/delete profile flow.

## Suggested First File To Open Tomorrow

- `src/mainview/components/WorkspaceShell.tsx`

Reason:

- It is the most likely minimal place to expose profile save/load/delete without introducing a large new UI system.

## Current Expected Baseline

- `bun run test:ts` passes
- `bun run build` passes
- Workspace persistence UI behavior still works
- Profile persistence exists in code but is not manually testable in the app yet
