# Tycho Status

## Current Milestone

- Active milestone: MVP1
- Current phase: Stage 1 complete; Stage 2 complete; Stage 3 in progress (3.1 complete, 3.2 complete, 3.3 substantially complete, 3.4 partial); Stage 4 partial (panel persistence complete)
- Overall status: In progress
- Last reviewed: April 14, 2026

## Summary

Tycho is still in MVP1. Stage 1 shell foundation is implemented and stabilized. Stage 2 tree UI is fully wired: `FileTreeView` loads real filesystem data from a Tauri IPC command, keyboard navigation (WAI-ARIA), caret click, and double-click expand/collapse all work. Stage 3 now has broad delivery across 3.1, 3.2, and most of 3.3 plus expanded 3.4 coverage: sectioned explorer navigation, fully interactive file list browsing, synchronized tabs and breadcrumb navigation, tab reordering, global tab keyboard shortcuts, typed file-operation command pathways, context-menu file operations (rename/delete/new file/new folder/copy/cut/paste), and file-list clipboard keyboard parity (Ctrl/Cmd+C/X/V). Stage 4 has panel-level persistence complete, with workspace/tab persistence still pending.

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
- Directory tabs are implemented for open/switch/close in center workspace
- Directory tab path updates are in-place during navigation (active tab updates instead of creating a new tab)
- Directory tab reordering is implemented with pointer/mouse interaction tuned for Tauri webview reliability
- Global tab keyboard shortcuts are implemented (close, next/previous, open new tab from current directory)
- File list -> tree active-directory synchronization is implemented for directory opens
- Tree context menu supports "Open in New Tab" for directory targets
- File list context menu supports "Open in New Tab" for directory rows
- Ctrl/Cmd + left-click on a directory row in file list opens that directory in a new tab
- Typed file-operation command layer is implemented end-to-end (frontend contracts + Rust command)
- File operations are implemented end-to-end for rename, delete, new file, and new folder
- File list context menus include copy/cut/paste actions with internal clipboard state
- File list keyboard clipboard actions are implemented (Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V)

## Still Planned In MVP1

- Stage 3.3 remaining: deep-path truncation/tooltip polish and stronger rapid-switch consistency hardening
- Stage 3.4 in progress: core operations are wired; remaining work is shortcut/UX polish (F2/Delete parity, conflict policy, richer feedback)
- Workspace-level persistence (`workspaceStore`) and restore behavior (Stage 4 remaining)
- Directory-tab persistence and restore behavior for center workspace
- User preference framework (future MVP1/MVP2 boundary decision): interaction/style customization is intentionally deferred until preferences are implemented

## Agent Guidance

- Prefer MVP1-scoped changes unless a task explicitly targets a later milestone.
- If code and documentation diverge, update docs or ask before making broad architecture changes.
- Use [MVP1/README.md](MVP1/README.md) for milestone detail and [AGENTS/README.md](AGENTS/README.md) for agent-oriented context.