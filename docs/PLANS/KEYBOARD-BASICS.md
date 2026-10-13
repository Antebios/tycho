# Keyboard Basics

> **Workstream status:** PLANNED — NOT STARTED
>
> Adopted October 13, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md)
> as R6 (finding F8). No ADR change. Implement after
> [First-Run Defaults](FIRST-RUN-DEFAULTS.md) and before
> [Menu Availability And Go](MENU-AVAILABILITY-AND-GO.md), which reuses the
> navigation actions added here.

## Scope

Both panes — primary
([FileListView.tsx](../../src/mainview/components/views/FileListView.tsx))
and secondary
([SplitPaneView.tsx](../../src/mainview/components/views/SplitPaneView.tsx))
— get the same behavior. Put new decision logic in pure helpers shared by
both panes so the two keydown handlers only dispatch; this is a first step
toward R20's shared pane controller, not that refactor.

| Keys | Behavior |
| --- | --- |
| `Enter` | Opens the cursor item: folders navigate, files open with the preferred application (same path as double-click). |
| `Backspace`, `Alt+↑` | Parent folder; the folder just left becomes the cursor item. |
| `Alt+←`, `Alt+→` | Back and Forward in the pane's tab history. |
| `PageUp`, `PageDown` | Move the cursor by one visible page; `Shift` extends the selection. |
| `Ctrl+↑/↓`, `Ctrl+Home/End` | Move the cursor without changing the selection. |
| `Ctrl+Space` | Toggle the cursor item's selection. |
| `Shift+↑/↓/Home/End` | Range selection, in both panes. |
| `Ctrl+Tab`, `Ctrl+Shift+Tab` | Cycle tabs in the focused pane, not always the primary pane ([WorkspaceShell.tsx](../../src/mainview/components/WorkspaceShell.tsx#L385)). |

- **Cursor versus selection:** a pane keeps a cursor index separate from the
  selected set. The cursor row draws an outline; selected rows keep the
  fill. With a plain selection, cursor and selection coincide as today.
- **Path row:** replace the Unicode ‹ › ⟳ buttons with product-icon Back,
  Forward, Up, and Refresh buttons; Up is disabled at a root.
- Type-ahead, tree-view Left/Right, and rename/delete keys keep their
  current behavior. Keys never fire while a text input has focus.

## Work Order

1. Pure helpers with unit tests: page-step size, cursor movement, range
   extension, parent-path resolution (Windows drive roots, UNC, POSIX root).
2. Cursor state and styling in both panes.
3. Key handling in both panes and Ctrl+Tab routing.
4. Icon path-row buttons with Up.
5. Register pane navigation actions in `paneCommandHandlers` (back,
   forward, up, editPath) for the Go menu.
6. E2E coverage per key group in both panes; update the
   [USER-MANUAL keyboard reference](../USER-MANUAL.md#keyboard-reference),
   STATUS; validate with typecheck, unit, build, and Edge E2E.

## Acceptance

- Every row in the table works identically in both panes, in List, Tree,
  Icon, Grid, and Thumbnail views where the key applies.
- The cursor outline is visible and distinct from the selection fill in
  every built-in theme.
- Existing keyboard E2E specs still pass.

## Platform Gates

- Linux: confirm Hyprland does not bind `Alt+arrows` or `Ctrl+Space` by
  default on the Omarchy machine.
- macOS: `Cmd` equivalents follow the existing `metaKey` handling;
  unverified without a host.
