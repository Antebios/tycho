# MVP1 - Foundation In Progress

## Status: MVP1 In Progress (May 2026)

Authoritative milestone status is tracked in [../STATUS.md](../STATUS.md).

MVP1 currently has:

- Stage 1: complete (stabilizing)
- Stage 2: complete (headless tree library + app integration)
- Stage 3: complete (including tabs, breadcrumb UX, and file operation flows)
- Stage 4: **complete** (panel persistence + workspace/tab persistence + per-tab view state + named workspace profiles + user-facing profile UI all complete)

## Timeline

| Stage | Duration | Status |
| --- | --- | --- |
| [Stage 1: Shell Foundation](STAGE-1-SHELL-FOUNDATION.md) | 1 sprint | Complete (stabilizing) |
| [Stage 2: Tree and Navigation](STAGE-2-TREE-NAVIGATION.md) | 1-2 sprints | Complete (April 10, 2026) |
| [Stage 3: File Management UI](STAGE-3-FILE-UI.md) | 1-2 sprints | Complete |
| [Stage 4: Persistence](STAGE-4-PERSISTENCE.md) | 1 sprint | Complete (May 7, 2026) |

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

### Stage 4 (Persistence)

- `panelStore` persists shell panel state and tab ordering
- `workspaceStore` persists open tabs, active tab, selected path, and per-tab view state
- Per-tab view state includes sort column, sort direction, and filter text
- Named workspace profiles are implemented at the store/action layer
- User-facing profile save/load/delete controls are in the app header
- Restore path is normalized and defensive against malformed persisted data
- Persistence behavior is covered by unit and E2E tests

## Remaining For MVP1

Test tracking for MVP1 is maintained in [TEST-TRACKER.md](TEST-TRACKER.md).

### Stage 3 polish remaining

- Replace prompt/confirm-based file-operation UX with app-native dialogs and feedback surfaces

### Stage 4 remaining

No open Stage 4 items.

## Stage 4 Follow-Through

Stage 4 implementation is complete. Ongoing focus is to maintain snapshot/profile behavior and avoid regressions while Stage 3.4 polish work proceeds.
