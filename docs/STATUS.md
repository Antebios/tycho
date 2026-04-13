# Tycho Status

## Current Milestone

- Active milestone: MVP1
- Current phase: Stage 1 complete; Stage 2 complete; Stage 3 in progress (3.1 complete, 3.2 complete, 3.3 partial); Stage 4 partial (panel persistence complete)
- Overall status: In progress
- Last reviewed: April 13, 2026

## Summary

Tycho is still in MVP1. Stage 1 shell foundation is implemented and stabilized. Stage 2 tree UI is fully wired: `FileTreeView` loads real filesystem data from a Tauri IPC command, keyboard navigation (WAI-ARIA), caret click, and double-click expand/collapse all work. Stage 3 has delivery across 3.1, 3.2, and part of 3.3: sectioned explorer navigation, fully interactive file list browsing, and initial directory tabs plus breadcrumb navigation in the center workspace panel. Stage 4 has panel-level persistence complete, with workspace/tab persistence still pending.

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
- File list regex filter/search-in-folder is implemented (live filtering with invalid-regex fallback)
- File list row interactions are implemented (single-click select, keyboard navigation, Enter to open directory)
- File list active-row keyboard feedback is implemented (high-contrast selected row styling)
- Breadcrumb navigation is implemented, including clickable ancestors and editable full path mode
- Breadcrumb full path copy is implemented (copy action with success/failure feedback)
- Directory tabs are partially implemented (open/switch/close in center workspace)
- File list -> tree active-directory synchronization is implemented for directory opens

## Still Planned In MVP1

- Stage 3.3 remaining: tab reordering and additional active-tab semantics (files + tabs contract)
- Stage 3.4: context menus and file operations
- Workspace-level persistence (`workspaceStore`) and restore behavior (Stage 4 remaining)
- Directory-tab persistence and restore behavior for center workspace
- User preference framework (future MVP1/MVP2 boundary decision): interaction/style customization is intentionally deferred until preferences are implemented

## Agent Guidance

- Prefer MVP1-scoped changes unless a task explicitly targets a later milestone.
- If code and documentation diverge, update docs or ask before making broad architecture changes.
- Use [MVP1/README.md](MVP1/README.md) for milestone detail and [AGENTS/README.md](AGENTS/README.md) for agent-oriented context.