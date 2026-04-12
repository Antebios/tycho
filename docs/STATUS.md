# Tycho Status

## Current Milestone

- Active milestone: MVP1
- Current phase: Stage 1 complete; Stage 2 complete; Stage 3 in progress (3.1 and 3.2 core delivered); Stage 4 partial (panel persistence complete)
- Overall status: In progress
- Last reviewed: April 12, 2026

## Summary

Tycho is still in MVP1. Stage 1 shell foundation is implemented and stabilized. Stage 2 tree UI is fully wired: `FileTreeView` loads real filesystem data from a Tauri IPC command, keyboard navigation (WAI-ARIA), caret click, and double-click expand/collapse all work. Stage 3 is now active and has core delivery for Stage 3.1 and Stage 3.2: sectioned explorer navigation and a working file list surface in the center workspace panel (details-style columns, sorting, compact layout, and resizable columns). Stage 4 has panel-level persistence complete, with workspace/tab persistence still pending.

## Completed In MVP1 So Far

- Workspace shell layout, docking, resize, collapse, and activity launcher interactions
- Right-click and drag-to-dock interaction model
- Bottom dock tab header integration and panel header cleanup
- Panel-level persistence (size/visibility/collapse/module dock/active dock module/tab order)
- Headless tree library core/addons with tests in `packages/solid-tree`
- `FileTreeView` integrated with `@tycho/solid-tree` (real filesystem data, keyboard nav, expand/collapse)
- Main app now consumes `@tycho/solid-tree` via Bun workspace dependency (`workspace:*`) using package imports (no relative source-path imports)
- Tauri `read_dir_tree` IPC command (recursive directory tree, folders-first sort, depth limit)
- Synthetic double-click toggle on stable container (bypasses SolidJS remount issue)
- Explorer section architecture and runtime location population in `FileTreeView`
- Center workspace now defaults to `file-list` view and ignores stale persisted `home` override during restore
- Tauri `list_directory` IPC command and typed frontend integration (`DirectoryListing`, `FileEntry`)
- `FileListView` delivered with details columns (Name/Type/Modified/Size), sorting, loading/error/empty states, compact table density, and draggable column resizing
- File list reacts to explorer path selection and successfully exits loading state on successful directory reads

## Still Planned In MVP1

- Stage 3.2 remaining: filtering/search-in-folder and richer row interactions
- Stage 3.3: tabs and breadcrumb integration
- Stage 3.4: context menus and file operations
- Workspace-level persistence (`workspaceStore`) and restore behavior (Stage 4 remaining)
- User preference framework (future MVP1/MVP2 boundary decision): interaction/style customization is intentionally deferred until preferences are implemented

## Agent Guidance

- Prefer MVP1-scoped changes unless a task explicitly targets a later milestone.
- If code and documentation diverge, update docs or ask before making broad architecture changes.
- Use [MVP1/README.md](MVP1/README.md) for milestone detail and [AGENTS/README.md](AGENTS/README.md) for agent-oriented context.