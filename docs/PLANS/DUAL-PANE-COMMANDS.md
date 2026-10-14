# Dual-Pane Commands

> **Workstream status:** PLANNED — NOT STARTED
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R9 (finding F12). Fourth P1 group. Needs an
> [ARCHITECTURE](../ARCHITECTURE.md) note for the free-space query; no ADR
> change.

## Scope

- **Copy To… / Move To…** (`F5`/`F6` stay unbound until R15's Commander
  preset): a dialog with the destination prefilled with the other pane's
  folder (or the current folder when not split), editable, with the existing
  conflict policy and undo.
- **Swap Panes**, **Mirror Folder to Other Pane**, and **Focus Other Pane**
  (`Ctrl+Alt+←/→` is avoided because of the Directory Hotlist; pick
  bindings in the plan's first step).
- **Pane footer:** item count, selection count and total size, and free
  space of the pane's volume.
- **Status bar:** becomes global — operations, notifications, profile —
  and hides the selection and sort/view segments by default for fresh
  profiles; stored choices are kept.
- **Free space:** a new Rust command returning total and free bytes for a
  validated path's volume, cached briefly per volume.

## Work Order

1. Rust `get_volume_space` with path validation, `\\?\` stripping, and
   tests; ARCHITECTURE note.
2. Commands and the Copy To / Move To dialog over the existing operation
   pipeline.
3. Footer and status-bar defaults.
4. E2E; USER-MANUAL; STATUS.

## Acceptance

- Copy To and Move To default to the other pane and honor conflicts and
  undo; Swap, Mirror, and Focus Other Pane work from menus and the palette.
- Footers show free space on Windows and Linux.
