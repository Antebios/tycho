# Session Resume Guide - Tycho MVP1

## Latest Session Snapshot (April 14, 2026)

This file is the authoritative resume point for the latest implementation pass.

## Current MVP1 Stage Status

- Stage 1: Complete (stabilizing)
- Stage 2: Complete
- Stage 3: In progress
  - Stage 3.1: Complete
  - Stage 3.2: Complete
  - Stage 3.3: Substantially complete
  - Stage 3.4: Partial (core file operations + context menu and keyboard clipboard flows added)
- Stage 4: Partial (panel persistence complete; workspace persistence pending)

## What Was Completed In This Session

- Implemented typed file operation IPC contracts and command layer for rename/delete/new file/new folder/copy/cut.
- Added backend `execute_file_operation` command in Rust with:
  - recursive copy for folders
  - move operation with cross-device fallback (copy + delete)
  - name validation and structured error responses
- Fixed frontend/backend serialization mismatches for file operation payloads (`kind` and camelCase field mapping).
- Added file-list context menu actions:
  - file/folder row: Rename, Delete, Copy, Cut
  - folder row: Open in New Tab, Paste Into Folder
  - background: New File, New Folder, Paste
- Added internal clipboard state in `FileListView` for copy/cut/paste flow.
- Added keyboard parity in `FileListView`:
  - Ctrl/Cmd+C -> copy selected entry
  - Ctrl/Cmd+X -> cut selected entry
  - Ctrl/Cmd+V -> paste into current directory
- Verified operations in-app:
  - Rename: success
  - Delete: success
  - New File: success
  - New Folder: success
- Verified build/compile baseline passes (`bun run build`, `cargo check`).

## Key Files Updated

- `src/mainview/components/views/FileListView.tsx`
- `src/mainview/components/views/FileTreeView.tsx`
- `src/mainview/components/WorkspaceShell.tsx`
- `src/mainview/state/directoryTabsStore.ts`
- `src/mainview/state/explorerStore.ts`
- `src/mainview/state/fileOperationCommands.ts`
- `src/types/tauri.types.ts`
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
- Stage 3.4 polish remains:
  - F2 rename and Delete key shortcut parity
  - richer in-app feedback (replace prompt/confirm/alert with app-native UX)
  - deterministic conflict policy for copy/cut/paste collisions
- Directory-tab persistence/restore is still pending.

## Quick Resume Checklist For Next Agent

1. Read `docs/STATUS.md` and `docs/AGENTS/CURRENT-STATE.md` first.
2. Run `bun run build` to verify baseline compiles.
3. Run `bun run dev:tauri` and validate:
  - tree right-click -> Open in New Tab works
  - file-list row context menu -> Rename/Delete/Copy/Cut works
  - file-list background context menu -> New File/New Folder/Paste works
  - file-list folder row context menu -> Paste Into Folder works
  - Ctrl/Cmd + left-click on directory row opens in new tab
  - Ctrl/Cmd+W, Ctrl/Cmd+Tab, Ctrl/Cmd+Shift+Tab, Ctrl/Cmd+N or Ctrl/Cmd+T work globally
  - Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V in file list follow copy/cut/paste flow
4. Continue with remaining Stage 3.4 polish (F2/Delete parity + conflict/feedback UX) and Stage 3.3 deep-path polish.

## Validation Command

```bash
bun run build
```

Current expected result: successful Vite production build.
