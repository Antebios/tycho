# 04 Commander Workflow

**Purpose:** make the two panes work as one tool, as in Total Commander and
Directory Opus, without making VS Code-style users learn function keys.

## Commands For Both Keymaps

- **Copy To…** and **Move To…** open a destination dialog prefilled with the
  other pane's folder when split, or the last destination in a single pane.
  The path is editable with Tab completion.
- **Swap Panes**, **Mirror Folder to Other Pane**, and **Focus Other Pane**.
- In the VS Code keymap they live in the toolbar, Edit menu, and Command
  Palette without default shortcuts. The `vscode` state also shows unavailable
  menu items greyed out instead of hidden.

## Copy Dialog Contract

- Lists the sources and their total size.
- Conflict policy offers Ask each time, Skip, Keep both, and Overwrite, the
  same choices as today's conflict dialog.
- Runs through the existing transfer, conflict, progress, and undo handling.
- **Queue** stays disabled until the MVP4 File Operation Queue exists.
- Enter copies, Escape cancels, and focus returns to the source pane.

## Commander Keymap Preset

| Key | Normal | With Shift |
| --- | --- | --- |
| F2 | Rename | — |
| F3 | View (Quick Look) | View With… |
| F4 | Edit in the default editor | New File |
| F5 | Copy To… | Copy Here (duplicate) |
| F6 | Move To… | Rename in Place |
| F7 | New Folder | — |
| F8 | Delete to trash | Delete Permanently |
| F9 | Terminal Here | — |
| Tab | Focus Other Pane | Focus Other Pane |
| Ctrl+U | Swap Panes | — |
| Insert / Space | Mark and move down / mark | — |
| Ctrl+R | Refresh (F5 is Copy) | — |

Marks are distinct from the cursor: marked names turn amber and the cursor
keeps its outline, so a keyboard user can mark scattered items. The optional
function-key bar is clickable, mirrors the Shift layer while Shift is held,
and the status bar names the active keymap.

## Prerequisites

- A central keybinding service with `when` contexts (list focus, input
  focus, terminal focus, pane) instead of display-only shortcut strings — R15.
- One pane controller for both panes so keyboard behavior cannot drift; the
  secondary pane currently lacks Shift range keys — R20.

## Related Work

[Split Transfer Workspace](../../10-Developer-Workflow-Concepts/03-Split-Transfer-Workspace/)
explored reviewable transfers; this concept keeps the explicit direction and
adds the keyboard path. Folder compare and sync remain MVP4.

## States

`commander`, `shift`, `copy`, and `vscode`; each also supports
`platform=linux`.
