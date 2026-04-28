# MVP1 - Foundation In Progress

## Status: MVP1 In Progress (April 2026)

Authoritative milestone status is tracked in [../STATUS.md](../STATUS.md).

MVP1 currently has:

- Stage 1: complete (stabilizing)
- Stage 2: complete (headless tree library + app integration)
- Stage 3: complete (including tabs, breadcrumb UX, and file operation flows)
- Stage 4: partial (panel persistence + workspace/tab persistence + per-tab view state complete)

## Timeline

| Stage | Duration | Status |
| --- | --- | --- |
| [Stage 1: Shell Foundation](STAGE-1-SHELL-FOUNDATION.md) | 1 sprint | Complete (stabilizing) |
| [Stage 2: Tree and Navigation](STAGE-2-TREE-NAVIGATION.md) | 1-2 sprints | Complete (April 10, 2026) |
| [Stage 3: File Management UI](STAGE-3-FILE-UI.md) | 1-2 sprints | Complete |
| [Stage 4: Persistence](STAGE-4-PERSISTENCE.md) | 1 sprint | Partial (workspace/tab/view-state persistence implemented) |

## Accomplished So Far

### Stage 1 (Shell)

- Workspace shell layout with CSS Grid regions
- Left activity gutter with launcher icons
- Panel resize handles with smooth drag behavior
- Panel collapse and expand behavior
- Module-to-dock routing (left/right/bottom)
- Bottom dock tab strip
- Context menu docking actions (left/right/bottom)
- Drag-to-dock interactions with drop zone highlighting
- Settings and Account icons restored to the activity gutter
- Status bar and header foundation

### Stage 2 (Tree)

- `packages/solid-tree` core primitives/addons implemented and tested
- `FileTreeView` wired to `@tycho/solid-tree` with real Tauri IPC data
- `read_dir_tree` command delivered (recursive, folders-first, depth-limited)
- Keyboard navigation and expand/collapse interactions verified in app

### Stage 3 (File Management UI)

- File list details/sorting/filtering/keyboard navigation delivered
- Breadcrumb navigation delivered (clickable ancestors, editable path, copy, truncation, tooltip, deep-path scroll)
- Directory tabs delivered (open/switch/close/reorder + global tab shortcuts)
- Directory open flows synchronized between tree/list/tab state
- File operations delivered end-to-end (rename/delete/new file/new folder/copy/cut/paste)
- Context menu and keyboard clipboard actions delivered

### Stage 4 (Persistence, partial)

- `panelStore` persists shell panel state and tab ordering
- `workspaceStore` persists open tabs, active tab, selected path, and per-tab view state
- Per-tab view state includes sort column, sort direction, and filter text
- Named workspace profiles are implemented at the store/action layer
- Restore path is normalized and defensive against malformed persisted data
- Persistence behavior is covered by unit and E2E tests

## Remaining For MVP1

Test tracking for MVP1 is maintained in [TEST-TRACKER.md](TEST-TRACKER.md).

### Stage 3 polish remaining

- Replace prompt/confirm-based file-operation UX with app-native dialogs and feedback surfaces

### Stage 4 remaining

- Expose named workspace profiles through a user-facing UI or command surface
- Add integration/E2E profile coverage

## Stage 4 Kickoff (Current Focus)

Before starting new Stage 4 implementation work:

1. Choose the MVP1 UI or command surface for profile save/load/delete.
2. Add tests for profile switching and restore behavior before UI wiring expands.
3. Keep profile application aligned with the versioned snapshot model.

Immediate implementation order:

1. Wire the new profile actions into a user-facing surface.
2. Add profile-specific integration/E2E tests.
3. Keep persistence writes minimal and deterministic to avoid reactive loops/regressions.
