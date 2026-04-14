# Session Resume Guide - Tycho MVP1

## Latest Session Snapshot (April 13, 2026)

This file is the authoritative resume point for the latest implementation pass.

## Current MVP1 Stage Status

- Stage 1: Complete (stabilizing)
- Stage 2: Complete
- Stage 3: In progress
  - Stage 3.1: Complete
  - Stage 3.2: Complete
  - Stage 3.3: Substantially complete
  - Stage 3.4: Partial (new-tab context menu slice)
- Stage 4: Partial (panel persistence complete; workspace persistence pending)

## What Was Completed In This Session

- Replaced brittle HTML5 tab drag-and-drop with pointer/mouse-based reordering that works reliably in Tauri webviews.
- Added directory tab flows and safeguards: open/switch/close, in-place active-tab path updates during navigation, and logical active-tab behavior after close.
- Added global tab shortcuts at shell level so they work from tree, list, and other focused elements.
- Added tree directory context menu action: Open in New Tab.
- Added file-list directory context menu action: Open in New Tab.
- Added file-list mouse/keyboard chord: Ctrl/Cmd + left-click on a directory row opens it in a new tab.
- Verified current build baseline passes (`bun run build`).

## Key Files Updated

- `src/mainview/components/views/FileListView.tsx`
- `src/mainview/components/views/FileTreeView.tsx`
- `src/mainview/components/WorkspaceShell.tsx`
- `src/mainview/state/directoryTabsStore.ts`
- `src/mainview/state/explorerStore.ts`
- `src/App.css`
- `src-tauri/src/lib.rs`
- `src-tauri/Cargo.toml`

## Important Runtime Notes

- Tauri mode: file listing works via `invoke("list_directory", { path })`.
- Web mode: native file listing is intentionally unavailable; fallback empty-state text is expected.
- Tree package edits under `packages/solid-tree/src` require `bun run build` in that package to update consumed `dist` output.
- Tab reorder uses pointer/mouse events instead of HTML5 DnD due to webview drag behavior differences.

## Known Deferrals

- Tree single-click vs double-click expand behavior preference is deferred until user preference persistence exists.
- Stage 3.3 deep-path truncation/tooltip polish remains.
- Stage 3.4 core file operations remain (rename/delete/copy/cut/paste/new file/new folder).
- Directory-tab persistence/restore is still pending.

## Quick Resume Checklist For Next Agent

1. Read `docs/STATUS.md` and `docs/AGENTS/CURRENT-STATE.md` first.
2. Run `bun run build` to verify baseline compiles.
3. Run `bun run dev:tauri` and validate:
  - tree right-click -> Open in New Tab works
  - file-list right-click on directory row -> Open in New Tab works
  - Ctrl/Cmd + left-click on directory row opens in new tab
  - Ctrl/Cmd+W, Ctrl/Cmd+Tab, Ctrl/Cmd+Shift+Tab, Ctrl/Cmd+N or Ctrl/Cmd+T work globally
4. Continue with Stage 3.3 polish and Stage 3.4 file-operation commands as directed.

## Validation Command

```bash
bun run build
```

Current expected result: successful Vite production build.
