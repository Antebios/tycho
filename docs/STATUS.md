# Tycho Status

## Current Milestone

- Active milestone: MVP1
- Current phase: Stage 1 substantially complete; Stage 2 partial (library complete, UI wiring pending); Stage 3 not started; Stage 4 partial (panel persistence complete)
- Overall status: In progress
- Last reviewed: April 9, 2026

## Summary

Tycho is still in MVP1. Stage 1 shell foundation is implemented and in stabilization. Stage 2 headless tree primitives are implemented in `packages/solid-tree`, while shell UI integration remains pending. Stage 3 file-management UI has not started. Stage 4 has panel-level persistence complete, with workspace/tab persistence still pending.

## In Progress In MVP1 So Far

- Workspace shell layout, docking, resize, collapse, and activity launcher interactions
- Right-click and drag-to-dock interaction model
- Bottom dock tab header integration and panel header cleanup
- Panel-level persistence (size/visibility/collapse/module dock/active dock module/tab order)
- Headless tree library core/addons with tests in `packages/solid-tree`

## Still Planned In MVP1

- Complete Stage 2 shell integration for tree UI (`FileTreeView` wiring)
- File management UI completion
- Tab and workspace restore flows
- Workspace-level persistence (`workspaceStore`) and restore behavior

## Agent Guidance

- Prefer MVP1-scoped changes unless a task explicitly targets a later milestone.
- If code and documentation diverge, update docs or ask before making broad architecture changes.
- Use [MVP1/README.md](MVP1/README.md) for milestone detail and [AGENTS/README.md](AGENTS/README.md) for agent-oriented context.