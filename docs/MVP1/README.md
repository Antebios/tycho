# MVP1 - Foundation In Progress

## Status: MVP1 In Progress (April 2026)

Authoritative milestone status is tracked in [../STATUS.md](../STATUS.md).

MVP1 currently has:
- Stage 1: substantially complete
- Stage 2: complete (headless tree library + app integration)
- Stage 3: in progress (3.1 complete, 3.2 complete, 3.3 substantially complete, 3.4 partial)
- Stage 4: panel persistence complete, workspace persistence pending

## Timeline

| Stage | Duration | Status |
|-------|----------|--------|
| [Stage 1: Shell Foundation](STAGE-1-SHELL-FOUNDATION.md) | 1 sprint | Complete (stabilizing) |
| [Stage 2: Tree and Navigation](STAGE-2-TREE-NAVIGATION.md) | 1-2 sprints | **Complete** (April 10, 2026) |
| [Stage 3: File Management UI](STAGE-3-FILE-UI.md) | 1-2 sprints | In progress (3.1 complete, 3.2 complete, 3.3 substantially complete, 3.4 partial) |
| [Stage 4: Persistence](STAGE-4-PERSISTENCE.md) | 1 sprint | Partial (panel state done) |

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

### Stage 2 (Tree — Complete)
- `packages/solid-tree` core primitives implemented and tested (148 tests)
- `createTreeState`, `flattenTree`, `createTreeSelection`
- Addons: `createTreeKeyboard`, `createTreeDnd`, `createTreeIcons`
- `FileTreeView` wired to `@tycho/solid-tree` with real Tauri IPC data
- `read_dir_tree` Tauri command (recursive, folders-first, depth-limited)
- Keyboard nav, caret click, and double-click expand/collapse all verified in-app
- Synthetic double-click on stable container (bypasses SolidJS remount issue)

### Stage 4 (Persistence partial)
- `panelStore` localStorage persistence implemented
- Dock assignment persistence implemented
- Active module by dock persistence implemented
- Bottom tab order persistence implemented
- Defensive restore fallback for invalid state

### Stage 3 (In progress)
- Sectioned explorer architecture delivered in `FileTreeView`
- Active directory selection wired from explorer/tree to file list state
- Tauri `list_directory` backend command integrated and consumed by frontend
- Center workspace now defaults to `file-list` view (with restore behavior adjusted to avoid stale `home` override)
- `FileListView` core delivered:
	- details columns (Name, Type, Modified, Size)
	- sortable headers
	- loading/empty/error states
	- compact row density
	- draggable column resizing
	- draggable column reordering

## Remaining For MVP1

Test tracking for MVP1 is maintained in [TEST-TRACKER.md](TEST-TRACKER.md).

### Stage 3 remaining
- Stage 3.2 remaining: filtering/search-in-folder and richer row interaction semantics
- Stage 3.3: tab system and breadcrumb navigation
- Stage 3.4: file operation context menus and keyboard actions

### Stage 4 remaining
- Implement workspace-level store (`workspaceStore`)
- Persist and restore open tabs and active directory
- Persist view preferences per tab/workspace
- Add named workspace profiles (if still in MVP1 scope)

## Immediate Next Steps
1. Finish Stage 3.2 polish: filtering/search-in-folder and row interaction refinements.
2. Start Stage 3.3: tabs + breadcrumb synchronization with tree/list selection.
3. Add Stage 4 workspace persistence (`workspaceStore`): open tabs, active directory, view preferences.
