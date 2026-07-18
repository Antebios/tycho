# MVP1 Stage 3 GitHub Issue Drafts

Copy each issue block directly into GitHub as a new issue.

## Issue 1

Title:
MVP1 Stage 3.1 - Sectioned explorer navigation foundation

Labels:

- mvp1
- stage-3
- ux
- frontend

Depends on:

- Stage 1 shell stabilization complete
- Stage 2 tree integration complete

Body:

```markdown
## Summary

Introduce grouped explorer sections with deterministic behavior and MVP1-safe scope so the file explorer feels like a modern file manager.

## Why

Stage 3 needs a stable information architecture before deeper list/tab/breadcrumb/file-operation work.

## In Scope

- Add section data model for real paths, virtual groups, and pinned entries.
- Render grouped sections in deterministic order.
- Add expand/collapse state per section.
- Add selection handling for section items to update active directory.
- Add graceful unavailable-path and empty-state behavior.
- Add keyboard focus and arrow navigation for section headers and items.
- Verify no regressions in existing tree and dock interactions.

## MVP1 Included Sections

- Quick Access or Favorites
- Home Directory
- Standard User Folders (Documents, Downloads, Desktop, Pictures)
- This PC or Root
- Productive section with pinned/custom shortcuts
- Recent files or recent locations (local only)

## Out Of Scope

- Cloud storage providers
- SharePoint/team drive/department share integrations
- Full remote network provider integrations

## Acceptance Criteria

- [ ] Explorer sections render in stable order after restart.
- [ ] Each section expands/collapses independently.
- [ ] Selecting a location updates active directory and downstream views.
- [ ] Invalid/unavailable paths never crash the UI.
- [ ] Keyboard navigation is usable for section headers and entries.

## Notes

- Keep implementation MVP1-focused and avoid provider-specific abstractions that imply MVP3 plugin work.
```

## Issue 2

Title:
MVP1 Stage 3.2 - File list views and directory interactions

Labels:

- mvp1
- stage-3
- ux
- frontend

Depends on:

- MVP1 Stage 3.1

Body:

```markdown
## Summary

Deliver the core file list surface for the active directory, synchronized with tree and sectioned explorer selection.

## Why

The file list is the primary browsing surface and must be stable before tab and breadcrumb synchronization work.

## In Scope

- Build details list view for active directory.
- Add row selection and open interactions (single-click select, double-click open).
- Add sort controls for Name and Modified.
- Add basic filter/search in current directory list.
- Add loading, empty, and error states.
- Validate responsiveness on larger directories.

## Optional If Low Risk

- Add list/grid toggle as progressive enhancement.

## Acceptance Criteria

- [ ] List reflects directory selected from tree or sectioned explorer.
- [ ] Details view includes Name, Type, Modified, Size.
- [ ] Sorting works both directions with stable behavior.
- [ ] Filter narrows visible results without breaking selection state.
- [ ] Empty/loading/error states are distinct and non-blocking.
- [ ] Typical folder loads do not freeze the UI.

## Notes

- Keep state contracts explicit so Stage 3.3 can consume them without refactor churn.
```

## Issue 3

Title:
MVP1 Stage 3.3 - Tabs and breadcrumb navigation sync

Labels:

- mvp1
- stage-3
- ux
- frontend

Depends on:

- MVP1 Stage 3.2

Body:

```markdown
## Summary

Implement tab workflows and breadcrumb navigation, synchronized with tree, sectioned explorer, and file list.

## Why

Users need multi-location workflow and fast path navigation once the list view is stable.

## In Scope

- Implement open/switch/close tab flows.
- Implement tab reordering behavior.
- Add breadcrumb bar for active tab path.
- Add breadcrumb ancestor navigation.
- Synchronize active state across tabs, tree, sectioned explorer, and list.
- Handle deep path truncation with accessible full-path exposure.

## Acceptance Criteria

- [ ] Opening files/folders creates predictable tabs.
- [ ] Switching tab updates list, breadcrumb, and highlighted navigation source.
- [ ] Closing active tab selects next logical tab.
- [ ] Breadcrumb segments navigate to correct ancestor directories.
- [ ] Rapid tab switching preserves valid and consistent state.

## Notes

- Prefer a single source of truth for active location to avoid drift across UI surfaces.
```

## Issue 4

Title:
MVP1 Stage 3.4 - File operations and command surfaces

Labels:

- mvp1
- stage-3
- ux
- frontend
- backend

Depends on:

- MVP1 Stage 3.3

Body:

```markdown
## Summary

Complete Stage 3 by adding file operations and command entry points through context menus and keyboard shortcuts.

## Why

Stage 3 is not complete until users can safely perform core file-management actions from the UI.

## In Scope

- Add context menu surfaces for file, folder, and background contexts.
- Implement operations: rename, delete, copy, cut, paste, new file, new folder.
- Bind keyboard shortcuts to shared command handlers.
- Add optimistic update behavior where safe.
- Add rollback/error handling for failed operations.
- Add user feedback for success/failure states.
- Validate synchronization across tree, sections, list, tabs, and breadcrumb after operations.

## Acceptance Criteria

- [ ] Context menu options are context-aware.
- [ ] Rename/delete/new operations work end-to-end through backend commands.
- [ ] Copy/cut/paste behavior is correct across directories.
- [ ] Keyboard shortcuts invoke same handlers as context menu commands.
- [ ] Failures show actionable messages and keep UI state valid.
- [ ] All navigation surfaces remain synchronized after operations.

## Notes

- Route keyboard and menu actions through shared command handlers to avoid behavior drift.
```

## Suggested Milestone Setup

- Milestone: MVP1
- Epic/Parent (optional): MVP1 Stage 3 - File Management UI
- Suggested execution order:
  1. Stage 3.1
  2. Stage 3.2
  3. Stage 3.3
  4. Stage 3.4
