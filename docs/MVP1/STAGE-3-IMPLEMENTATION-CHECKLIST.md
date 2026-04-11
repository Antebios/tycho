# MVP1 Stage 3 Implementation Checklist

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

## Stage 3 Sign-Off

- [ ] Stage 3.1 through Stage 3.4 acceptance criteria all pass.
- [ ] Core Stage 3 interactions demoed with real filesystem data.
- [ ] Update [../STATUS.md](../STATUS.md) and [README.md](README.md) for milestone state.
