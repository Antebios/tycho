# MVP1 Stage 3: File Management UI

Status: Complete

## Objective
Build user-facing file management components beyond the shell and tree primitives.

## Accomplished
- Stage 3.1 implemented: sectioned explorer information architecture and location selection flow.
- Stage 3.2 implemented: file list surface in center workspace with details-style table and interactions.
- Active directory -> file list sync implemented (tree/explorer selection drives file listing).
- Tauri backend integration for file listing is active (`list_directory` command).
- Details columns are visible and sortable (Name, Type, Modified, Size).
- Loading/empty/error states are implemented and verified.
- Compact table density and draggable column width resizing are implemented.
- Draggable file-list column reordering is implemented.
- Regex filtering/search-in-folder is implemented for current directory results.
- Row interactions are implemented (single-click select, keyboard navigation, Enter to open directory).
- Row active-state visual feedback for keyboard navigation is implemented.
- Stage 3.3 partial: breadcrumb path bar is implemented with clickable ancestors.
- Breadcrumb inline full-path edit mode is implemented (click area or Edit Path).
- Breadcrumb full-path copy to clipboard is implemented.
- Stage 3.3 partial: directory tabs are implemented for open/switch/close behavior.
- Stage 3.3 partial: directory tab reordering is implemented via pointer/mouse interactions (Tauri-webview-safe).
- Stage 3.3 partial: active tab updates in-place during directory navigation (prevents unintended extra tab creation).
- Stage 3.3 partial: global tab shortcuts are implemented (close, next/prev, open new tab from current directory).
- Tree/list synchronization is implemented for directory opens initiated from list and breadcrumb.
- Stage 3.4 partial: context-menu entry points are implemented for opening directories in a new tab from tree and file list.
- Stage 3.4 partial: Ctrl/Cmd+left-click on directory rows in file list opens in new tab.

## Remaining
No open items — Stage 3 is complete. File operation commands (copy/cut/paste/delete/rename, new file/folder) are implemented in `FileListView.tsx` via context menus, keyboard shortcuts, and an app-native operation dialog (no browser `prompt`/`confirm`). Workspace/tab persistence for center directory tabs is delivered as part of Stage 4. Multi-select/range-select (Ctrl/Cmd toggle, Shift range, bulk copy/cut/delete) was delivered July 2026 — see [STAGE-3-IMPLEMENTATION-CHECKLIST.md](STAGE-3-IMPLEMENTATION-CHECKLIST.md) PR 7 for details.

## Completed in Latest Pass (April 15, 2026)
- Stage 3.3 complete: breadcrumb deep-path truncation with ellipsis (max-width: 120px per segment, 200px for current)
- Stage 3.3 complete: breadcrumb tooltips and aria-labels for accessibility (title={segment.path}, aria-label)
- Stage 3.3 complete: breadcrumb trail horizontal scroll support with smooth behavior
- Stage 3.3 complete: rapid tab-switch consistency hardening (guards for non-existent tabs, redundant state checks)
- Stage 3.3 complete: active-tab semantics strengthened (guards for tab existence, prevents unnecessary navigation during rapid clicks)

## Completed in Latest Pass (July 2026)
- Stage 3.4: multi-select and range-select in the file list (PR 7) — Ctrl/Cmd+click toggle, Shift+click/Shift+Arrow/Home/End range select, Ctrl/Cmd+A select-all, Escape clears selection. Copy/Cut/Delete act on the full selection via the existing single-item command handlers; Rename stays single-item only. All 4 view modes (list/tree/icon/grid) render multi-row selection highlighting.

## Exit Criteria
- Users can navigate directories and manage files through list/tab/breadcrumb UX.
- Actions are discoverable by context menu and keyboard.
- State sync between tree, list, and tabs is consistent.

## Implementation Breakdown

### Stage 3.1 - Explorer Information Architecture and Sectioned Navigation

Status: Complete

Goal: Establish a modern, grouped explorer foundation before deeper file-management interactions.

Scope:
- Introduce sectioned explorer groups in the left navigation surface.
- Add collapsible sections with stable ordering and sensible defaults.
- Define MVP1-safe data model for real, virtual, and user-pinned locations.

MVP1 included sections:
- Quick Access or Favorites
- Home Directory
- Standard User Folders (Documents, Downloads, Desktop, Pictures, etc.)
- This PC or Root
- Productive section:
	- Pinned or Custom Shortcuts
	- Recent Files or Recent Locations (local only)

Deferred (post-MVP1 unless low effort mock-only):
- Cloud storage roots
- SharePoint or organization document libraries
- Team drives or department shares
- Full remote/network provider integrations

Acceptance Criteria:
- Explorer renders grouped sections in deterministic order across app restarts.
- Each section can be expanded/collapsed independently.
- Selecting any location updates active directory state and triggers downstream refresh.
- Missing paths are handled gracefully (non-crashing, clear empty/unavailable state).
- Keyboard focus and arrow navigation work for section headers and items.
- No regressions in current tree navigation and existing dock behaviors.

### Stage 3.2 - File List Surface and Directory Interaction Model

Status: Complete

Goal: Deliver primary directory browsing experience synchronized with Stage 3.1 navigation.

Scope:
- Build file list surface for the active directory.
- Start with details view; optionally add list/grid toggles if low risk.
- Add sort and filter interactions needed for daily navigation.
- Wire row interactions (single-click select, double-click/open semantics).

Acceptance Criteria:
- [x] File list always reflects the directory selected from tree or explorer sections.
- [x] Minimum columns in details view are visible and readable (Name, Type, Modified, Size).
- [x] Sorting by Name and Modified works in both directions and is stable.
- [x] Basic filtering/search-in-folder works on current list results.
- [x] Empty, loading, and error states are visually distinct and non-blocking.
- [x] Large directories remain responsive (no UI lock on typical folders).

Delivered beyond baseline:
- [x] Keyboard row navigation (Arrow Up/Down/Home/End).
- [x] Enter-to-open for directories.
- [x] Active row visual feedback tuned for keyboard use.

### Stage 3.3 - Tabs and Breadcrumb Navigation Integration

Status: **Complete**

Goal: Support multi-location workflow and fast wayfinding across directories/files.

Scope:
- Implement open/switch/close tab interactions.
- Add tab reordering and active-tab semantics.
- Build breadcrumb bar bound to active tab location.
- Synchronize tree, sectioned explorer, list, and breadcrumb as one navigation system.

Acceptance Criteria:
- [x] Opening folders creates directory tabs with predictable labels and activation behavior.
- [x] Switching tabs updates file list and navigation source.
- [x] Closing active tab selects the next logical tab without state corruption.
- [x] Breadcrumb segments are clickable and navigate correctly to ancestor levels.
- [x] Deep paths truncate safely while preserving full-path tooltip/accessible name. (Delivered — see "Completed in Latest Pass" below: max-width truncation with ellipsis, `title`/`aria-label` on each segment.)
- [x] Tab reordering is implemented.
- [x] Active-tab semantics are stable for close and breadcrumb/list/tree navigation flows.
- [x] Navigation state remains consistent after rapid tab switching and reordering. (Delivered — see "Completed in Latest Pass" below: guards for non-existent tabs and redundant state checks during rapid clicks.)

### Stage 3.4 - File Operations, Context Menus, and Keyboard Actions

Goal: Complete Stage 3 with practical file-management commands and discoverable interaction patterns.

Scope:
- Add context menus for file/folder/background actions.
- Implement core operations: rename, delete, copy, cut, paste, new file, new folder.
- Add keyboard shortcuts for core operations where platform-safe.
- Add optimistic UI updates with reliable rollback/error handling.

Current partial delivery:
- Tree folder and file-list directory rows expose "Open in New Tab" via context menu.
- File-list directory rows support Ctrl/Cmd+left-click to open in new tab.
- File-list keyboard parity now includes F2 rename, Delete remove, and Ctrl/Cmd+C/X/V clipboard actions.
- Shared rename/delete handlers are reused by both context menu and keyboard entry points.
- Rename/delete/new file/new folder now use app-native modal dialog UI (no browser-native prompt/confirm dialogs).
- App-native operation dialogs include Enter/Escape keyboard support and explicit focus management.
- File operation feedback is surfaced inline (success/error/info) with actionable messages.
- Create/delete now use optimistic UI updates with rollback safety on backend failure.
- Failure feedback includes conflict-aware messaging (already exists, permission denied, not found).
- Paste now applies a deterministic conflict policy: when same-name target exists, copy/cut auto-renames using incremental suffixes (for example, `name (1)`), preserving extension when present.

Acceptance Criteria:
- Context menu options are context-aware (file vs folder vs background).
- Rename/delete/new operations work end-to-end via backend commands with clear feedback.
- Copy/cut/paste preserves expected behavior across directories.
- Keyboard shortcuts trigger same command handlers as menus.
- Failed operations show actionable error messages and leave UI in valid state.
- Tree, explorer sections, file list, tabs, and breadcrumb stay synchronized after operations.

## Recommended Execution Sequence
1. Implement Stage 3.1 and Stage 3.2 together behind feature flags or incremental slices.
2. Land Stage 3.3 once list-state contracts are stable.
3. Land Stage 3.4 last, reusing shared command handlers for menu and keyboard entry points.

## Definition Of Done For Stage 3
- Stage 3.1 through Stage 3.4 acceptance criteria are met.
- All core Stage 3 interactions are demoable using real filesystem data.
- Docs in `docs/STATUS.md` and `docs/MVP1/README.md` are updated to reflect completion state.

## Sprint Tracking
- Use the implementation checklists in [STAGE-3-IMPLEMENTATION-CHECKLIST.md](STAGE-3-IMPLEMENTATION-CHECKLIST.md) to create Stage 3 issues.
