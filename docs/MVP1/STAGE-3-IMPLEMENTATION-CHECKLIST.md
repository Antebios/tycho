# MVP1 Stage 3 Implementation Checklist

> **Historical planning artifact.** This checklist was written as a
> pre-implementation, copy-ready issue template for Stage 3 sprint planning
> and was never updated after each slice actually shipped — most of its
> checkboxes below remain unchecked even though the corresponding work is
> complete. **For current status, defer to
> [`docs/MVP1/README.md`](README.md) and
> [`docs/STATUS.md`](../STATUS.md), both of which state MVP1 Stage 3 is
> complete with no open items.** The one item that was genuinely
> outstanding — **PR 7 (Multi-Select and Range Select)** — has since been
> implemented (July 2026): Ctrl/Cmd+click toggle, Shift+click/Shift+Arrow
> range select, Ctrl/Cmd+A select-all, and bulk copy/cut/delete reusing the
> existing single-item command handlers. See its section below for details.

Use each section below as a copy-ready issue template for sprint planning.

For pre-filled GitHub issue bodies, see [STAGE-3-GITHUB-ISSUE-DRAFTS.md](STAGE-3-GITHUB-ISSUE-DRAFTS.md).

## Stage 3.1 - Explorer IA and Sectioned Navigation

Suggested issue title: MVP1 Stage 3.1 - Sectioned explorer navigation foundation

Objective:

- Introduce grouped explorer sections with predictable behavior and MVP1-safe scope.

Dependencies:

- Stage 1 shell and panel system complete
- Stage 2 tree integration complete

Checklist:

- [ ] Add section data model for real paths, virtual groups, and pinned entries.
- [ ] Render grouped sections in deterministic order.
- [ ] Add expand/collapse state per section.
- [ ] Add selection handling for section items to update active directory.
- [ ] Add graceful unavailable-path and empty-state behavior.
- [ ] Add keyboard focus and arrow navigation for section headers and items.
- [ ] Verify no regressions in existing tree and dock interactions.

MVP1 in scope:

- [ ] Quick Access or Favorites
- [ ] Home Directory
- [ ] Standard User Folders (Documents, Downloads, Desktop, Pictures)
- [ ] This PC or Root
- [ ] Productive section with pinned/custom shortcuts
- [ ] Recent files or recent locations (local only)

Out of scope for this issue:

- [ ] Cloud storage providers
- [ ] SharePoint/team drive/department share integrations
- [ ] Full remote network provider integrations

Acceptance criteria:

- [ ] Explorer sections render in stable order after restart.
- [ ] Each section expands/collapses independently.
- [ ] Selecting a location updates active directory and downstream views.
- [ ] Invalid/unavailable paths never crash the UI.
- [ ] Keyboard navigation is usable for section headers and entries.

## Stage 3.2 - File List Surface and Directory Interactions

Suggested issue title: MVP1 Stage 3.2 - File list views and directory interactions

Objective:

- Deliver the main list surface synchronized with tree and explorer section selection.

Dependencies:

- Stage 3.1 active directory contracts available

Checklist:

- [ ] Build details list view for active directory.
- [ ] Add row selection and open interactions (single-click select, double-click open).
- [ ] Add sort controls for Name and Modified.
- [ ] Add basic filter/search in current directory list.
- [ ] Add loading, empty, and error states.
- [ ] Validate responsiveness on larger directories.

Optional if low risk:

- [ ] Add list/grid toggle as progressive enhancement.

Acceptance criteria:

- [ ] List reflects directory selected from tree or sectioned explorer.
- [ ] Details view includes Name, Type, Modified, Size.
- [ ] Sorting works both directions with stable behavior.
- [ ] Filter narrows visible results without breaking selection state.
- [ ] Empty/loading/error states are distinct and non-blocking.
- [ ] Typical folder loads do not freeze the UI.

## Stage 3.3 - Tabs and Breadcrumb Integration

Suggested issue title: MVP1 Stage 3.3 - Tabs and breadcrumb navigation sync

Objective:

- Enable multi-location workflow with synchronized tabs, breadcrumbs, tree, and list.

Dependencies:

- Stage 3.2 list-state contracts stable

Checklist:

- [ ] Implement open/switch/close tab flows.
- [ ] Implement tab reordering behavior.
- [ ] Add breadcrumb bar for active tab path.
- [ ] Add breadcrumb ancestor navigation.
- [ ] Synchronize active state across tabs, tree, sectioned explorer, and list.
- [ ] Handle deep path truncation with accessible full-path exposure.

Acceptance criteria:

- [ ] Opening files/folders creates predictable tabs.
- [ ] Switching tab updates list, breadcrumb, and highlighted navigation source.
- [ ] Closing active tab selects next logical tab.
- [ ] Breadcrumb segments navigate to correct ancestor directories.
- [ ] Rapid tab switching preserves valid and consistent state.

## Stage 3.4 - File Operations, Context Menus, and Keyboard Actions

Suggested issue title: MVP1 Stage 3.4 - File operations and command surfaces

Objective:

- Complete Stage 3 with production-usable file operations and discoverable command entry points.

Dependencies:

- Stage 3.3 navigation sync in place

Checklist:

- [ ] Add context menu surfaces for file, folder, and background contexts.
- [ ] Implement operations: rename, delete, copy, cut, paste, new file, new folder.
- [ ] Bind keyboard shortcuts to shared command handlers.
- [ ] Add optimistic update behavior where safe.
- [ ] Add rollback/error handling for failed operations.
- [ ] Add user feedback for success/failure states.
- [ ] Validate post-operation synchronization across tree, sections, list, tabs, and breadcrumb.

Acceptance criteria:

- [ ] Context menu options are context-aware.
- [ ] Rename/delete/new operations work end-to-end through backend commands.
- [ ] Copy/cut/paste behavior is correct across directories.
- [ ] Keyboard shortcuts invoke same handlers as context menu commands.
- [ ] Failures show actionable messages and keep UI state valid.
- [ ] All navigation surfaces remain synchronized after operations.

## Suggested Sprint Sequence

- [ ] Sprint A: Stage 3.1 plus early Stage 3.2 skeleton (feature-flagged if needed)
- [ ] Sprint B: Complete Stage 3.2 and deliver Stage 3.3
- [ ] Sprint C: Deliver Stage 3.4 and run hardening pass

## File UI PR-Sized Execution Plan (Added April 14, 2026)

Use these as small, reviewable PR slices for remaining File UI work. Keep each PR scoped to one capability.

### PR 1 - File Operation Command Layer

Status: Partial (command layer and typed IPC delivered)

Goal:

- Add a shared command layer for file operations used by both context menus and keyboard shortcuts.

Checklist:

- [x] Add frontend command handlers for rename, delete, new file, new folder, copy, cut, paste.
- [x] Add typed IPC request/response contracts for file operations.
- [ ] Keep UI wiring minimal in this PR.

Acceptance criteria:

- [x] All operations are invokable through one command pathway.
- [x] IPC responses are structured and error-safe.
- [ ] Existing file list behaviors (sort/filter/tabs/columns) do not regress.

### PR 2 - Context Menus (File, Folder, Background)

Status: Complete

Already implemented baseline:

- [x] Folder row context menu action includes Open in New Tab.
- [x] File/folder row context menu includes initial Rename/Delete actions.
- [x] Background context menu includes initial New File/New Folder actions.

Goal:

- Add discoverable context-aware action surfaces for file operations.

Checklist:

- [x] File row menu: rename, delete, copy, cut.
- [x] Folder row menu: rename, delete, copy, cut, open in new tab.
- [x] Background menu: paste, new file, new folder.

Acceptance criteria:

- [x] Menus change correctly by target context.
- [x] Menu actions use the shared command layer.
- [x] Errors are surfaced without invalidating UI state.

### PR 3 - Keyboard Shortcut Parity

Status: In progress (F2/Delete + clipboard shortcuts)

Already implemented baseline:

- [x] Existing keyboard navigation shortcuts are wired for list traversal and open-directory actions.
- [x] Input-focus guard is in place for existing keyboard handling.

Goal:

- Ensure keyboard users can trigger the same operations as context menus.

Checklist:

- [x] Add shortcuts for F2, Delete, Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V.
- [x] Route all shortcut actions through shared handlers.
- [x] Guard inputs so typing in search/path fields does not trigger file actions.

Progress notes:

- [x] Ctrl/Cmd+C, Ctrl/Cmd+X, and Ctrl/Cmd+V are wired in `FileListView`.
- [x] F2 and Delete shortcuts are wired to shared rename/delete handlers.
- [x] Operation feedback is shown inline (success/error/info) instead of blocking alert flows.

Acceptance criteria:

- [ ] Keyboard actions behave the same as menu actions.
- [ ] No duplicate trigger behavior.
- [ ] No input-focus regressions.

### PR 4 - Rename Flow End-To-End

Status: In progress

Goal:

- Implement a complete rename experience with validation and conflict handling.

Checklist:

- [x] Add rename input flow (prompt-based) with validation.
- [x] Add conflict/error messaging and safe failure handling.
- [x] Preserve/restore selection to renamed entry when possible.

Acceptance criteria:

- [ ] Rename succeeds for valid targets and returns actionable errors for invalid targets.
- [ ] List and selection remain stable after rename.
- [ ] Tree/list/breadcrumb synchronization remains correct.

### PR 5 - Create and Delete Flows

Status: In progress

Goal:

- Deliver new file/new folder/delete operations with reliable UX feedback.

Checklist:

- [x] Add new file and new folder actions from background context.
- [x] Add delete confirmation for file/folder.
- [x] Add optimistic update with rollback on failure where safe.

Acceptance criteria:

- [x] Create and delete operations complete end-to-end.
- [x] User gets clear success/failure feedback.
- [x] UI remains valid after failure paths.

### PR 6 - Copy/Cut/Paste Clipboard Flow

Status: Partial

Goal:

- Implement practical clipboard-based file operations.

Checklist:

- [x] Add internal clipboard state for copy/cut payloads.
- [x] Add paste behavior into active directory.
- [x] Add deterministic conflict handling policy (replace/skip/rename prompt flow).

Acceptance criteria:

- [x] Copy/cut state is reliable and paste applies to active target.
- [x] Conflict paths are explicit and recoverable.
- [x] List refresh and synchronization remain correct.

### PR 7 - Multi-Select and Range Select

Status: **Complete (July 2026)**

Goal:

- Support efficient bulk file operations.

Checklist:

- [x] Add Ctrl/Cmd toggle selection.
- [x] Add Shift range selection.
- [x] Apply bulk operations using existing command handlers.

Acceptance criteria:

- [x] Selection interactions match expected desktop semantics. Plain click
      selects a single row and sets the range anchor; Ctrl/Cmd+click toggles
      a row in/out of the selection; Shift+click and Shift+Arrow/Home/End
      extend a range from the anchor; Ctrl/Cmd+A selects all visible rows;
      Escape clears the selection. Ctrl/Cmd+click on a directory still opens
      it in a new tab (pre-existing behavior), so toggle-select on
      directories is reached via Shift range-select instead.
- [x] Bulk operations execute on selected items only. Copy/Cut (Ctrl/Cmd+C/X
      or context menu) and Delete (Delete key, context menu, or the
      rename/delete dialog) act on the full multi-selection, sequentially
      reusing the same single-path `fileOperationCommands` handlers used by
      the original single-item flows. Rename remains single-item only (its
      menu entry and F2 shortcut are disabled while more than one row is
      selected, since renaming several files at once is ambiguous).
- [x] Selection remains predictable under sorting/filtering. Changing sort
      column/direction or the quick filter always resets the selection
      (matches the pre-existing single-select behavior) rather than leaving
      stale indices pointing at different rows.

Implementation notes:

- `src/mainview/state/fileListStore.ts` — `selectedIndices: number[]` (full
  selection) and `selectionAnchor: number | null` (range anchor) added
  alongside the existing `selectedIndex` (keyboard focus / single-item
  target). New actions: `toggleEntrySelection`, `selectRange`, `selectAll`,
  `clearSelection`.
- `src/mainview/utils/fileListStoreHelpers.ts` — pure, unit-tested
  `computeRangeSelection` and `computeToggleSelection` helpers back the
  store actions.
- `src/mainview/components/views/FileListView.tsx` — row click/keyboard
  handlers route Shift/Ctrl modifiers to the new actions; all 4 view-mode
  row renderers (list/tree/icon/grid) highlight every selected row; the
  context menu collapses selection to the right-clicked row unless it's
  already part of the current selection (so right-click on a multi-selected
  row keeps the whole selection for bulk actions); delete dialog and
  clipboard operations were generalized from single-entry to entry-array
  shapes.
- Tests: `tests/unit/fileListStoreBehavior.test.ts` (range/toggle helper
  unit tests) and `tests/e2e/file-operations.spec.ts` ("multi-select: shift
  range-select, ctrl toggle, and bulk delete" E2E test).

### PR 8 - File Tab Semantics

Status: Partial (directory tab system is delivered; file tabs not started)

Already implemented baseline:

- [x] Directory tab open/switch/close behavior is implemented.
- [x] Directory tab reordering is implemented with drag ghost and insertion feedback.
- [x] Directory tab navigation synchronization with tree/list/breadcrumb is implemented.

Goal:

- Extend tab system from directory-only to file-aware workflows.

Checklist:

- [ ] Add open/switch/close flows for file tabs.
- [ ] Keep close/fallback behavior consistent for mixed directory/file tabs.
- [ ] Maintain synchronization contracts with tree/list/breadcrumb.

Acceptance criteria:

- [ ] File opens produce predictable tab behavior.
- [ ] Close behavior remains logically stable.
- [ ] Navigation sync remains valid during rapid switching.

### PR 9 - Workspace Persistence for File UI State

Status: Not started

Goal:

- Persist core file workspace state across app restarts.

Checklist:

- [ ] Persist and restore open tabs and active tab.
- [ ] Persist and restore active directory and view preferences.
- [ ] Persist and restore file-list column order and widths.
- [ ] Persist and restore sort/filter state with defensive fallback.

Acceptance criteria:

- [ ] Restart restores expected file workspace state.
- [ ] Invalid persisted state falls back safely.
- [ ] Docs updated in [../STATUS.md](../STATUS.md), [README.md](README.md), and [STAGE-3-FILE-UI.md](STAGE-3-FILE-UI.md).

## Stage 3 Sign-Off

- [ ] Stage 3.1 through Stage 3.4 acceptance criteria all pass.
- [ ] Core Stage 3 interactions demoed with real filesystem data.
- [ ] Update [../STATUS.md](../STATUS.md) and [README.md](README.md) for milestone state.
