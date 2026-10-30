# Dual-Pane Commands

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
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

## Implementation Notes (October 15, 2026)

- **Bindings chosen:** Focus Other Pane is `Ctrl+Shift+O`; Swap Panes and
  Mirror Folder to Other Pane are unbound (View → Layout and the palette).
  Copy To / Move To stay unbound until R15.
- Rust: `src-tauri/src/volume_space.rs` (`get_volume_space`), with tests for
  a real volume, invalid input, and `\\?\` stripping; see
  [ARCHITECTURE](../ARCHITECTURE.md#volume-space-query).
- Copy To / Move To: `TransferToDialog.tsx` and `transferDialogState`;
  sources are captured when the dialog opens, and the transfer runs through
  `FileListView`'s existing `transferIntoDirectory` (conflict dialog when the
  destination is a displayed pane, undo, toasts). Commands `edit.copyTo`,
  `edit.moveTo` (Edit menu, need a selection).
- Pane commands `view.swapPanes`, `view.mirrorPane`, `view.focusOtherPane`
  live in the View → Layout submenu and are unavailable without a split.
  Swap exchanges the two panes' current folders (tabs stay where they are).
- `PaneFooter.tsx` replaces the six footer copies in both panes: item count,
  selection count with selected file size, and free space (hidden when the
  query fails). Panes that show an empty-folder message have no footer, as
  before.
- Status bar: new `profile` segment; fresh profiles show activity and
  profile only. Stored segment choices are kept.
- E2E: `tests/e2e/dual-pane-commands.spec.ts`; the status-bar spec counts
  were updated.
- Validation: typecheck, 806 unit tests (only the known Lua store suites
  fail), production build, 230 Rust library tests, clippy with warnings as
  errors, and all 242 Edge E2E tests pass.
- The owner completed the Windows manual acceptance pass on October 16,
  2026. Linux validation remains open.
