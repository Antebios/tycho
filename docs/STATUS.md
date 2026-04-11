# Tycho Status

## Current Milestone

- Active milestone: MVP1
- Current phase: Stage 1 complete; Stage 2 complete; Stage 3 not started; Stage 4 partial (panel persistence complete)
- Overall status: In progress
- Last reviewed: April 10, 2026

## Summary

Tycho is still in MVP1. Stage 1 shell foundation is implemented and stabilized. Stage 2 tree UI is fully wired: `FileTreeView` loads real filesystem data from a Tauri IPC command, keyboard navigation (WAI-ARIA), caret click, and double-click expand/collapse all work. Stage 3 file-management UI has not started. Stage 4 has panel-level persistence complete, with workspace/tab persistence still pending.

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

## Still Planned In MVP1

- File management UI (Stage 3): file list views, tab system, breadcrumb, context menus
- Workspace-level persistence (`workspaceStore`) and restore behavior (Stage 4 remaining)

## Agent Guidance

- Prefer MVP1-scoped changes unless a task explicitly targets a later milestone.
- If code and documentation diverge, update docs or ask before making broad architecture changes.
- Use [MVP1/README.md](MVP1/README.md) for milestone detail and [AGENTS/README.md](AGENTS/README.md) for agent-oriented context.