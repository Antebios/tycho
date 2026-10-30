# Selection Tools

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R12; completes the [MVP2 §1](../MVP2/README.md) selection leftovers. First
> P1 group in the owner's quick-wins-first order. No ADR change.

## Scope

New **Selection** menu commands that act on the focused pane, in both panes,
in every view mode that uses the flat entry list:

| Command | Shortcut | Behavior |
| --- | --- | --- |
| Invert Selection | — | Every visible entry not selected becomes selected, and vice versa. |
| Select Same Extension | — | Adds every visible entry whose extension matches any selected file's extension (case-insensitive); folders match folders. |
| Select by Pattern… | — | Opens a small dialog; a glob (`*`, `?`) or several separated by `;` selects matching visible names, case-insensitively. **Add to selection** keeps the current selection. |

No default shortcuts: `Ctrl+Shift+I` opens WebView developer tools in
development builds, and the Commander keymap (R15, `Num +`/`Num *`) is the
planned home for selection shortcuts.

- Logic lives in pure helpers with unit tests; the panes only apply indices
  through their controller's `selectEntries`.
- Commands are unavailable (greyed in the menu, R4) when the focused pane has
  no entries; Select Same Extension also needs a selection.
- Tree view acts on the pane's top-level entries, matching its existing
  multi-select indices.

## Work Order

1. Pure helpers: `invertSelection`, `selectSameExtension`,
   `selectByPattern` (glob compile, `;` lists, invalid input selects
   nothing).
2. Focused-pane entry and selection access for both panes, exposed through
   `paneCommandHandlers`.
3. Commands, the Select by Pattern dialog, and the Selection menu.
4. E2E in both panes; [USER-MANUAL](../USER-MANUAL.md#selecting-files)
   and keyboard reference; STATUS; validation.

## Acceptance

- Each command works in both panes and leaves the other pane untouched.
- The dialog opens with the input focused, `Enter` applies, `Escape`
  cancels, and an empty or unmatched pattern changes nothing and says so.

## Implementation Notes (October 14, 2026)

- Helpers: `src/mainview/utils/selectionTools.ts`, unit-tested in
  `tests/unit/selectionTools.test.ts`.
- `FileListView` exposes `hasEntries`, `invertSelection`,
  `selectSameExtension`, and `selectByPattern` through
  `paneCommandHandlers`; the secondary pane is used only while split and
  focused.
- `selectByPattern` returns the match count and leaves the selection
  untouched when nothing matches, so the dialog can report it.
- Dialog: `SelectByPatternDialog.tsx` with `selectByPatternDialogState`,
  mounted in `WorkspaceShell`; commands `selection.invert`,
  `selection.sameExtension`, `selection.byPattern`.
- E2E: three tests in `tests/e2e/keyboard-and-go-menu.spec.ts` (both panes,
  pattern apply, no-match message, Escape).
- Validation: typecheck, 793 unit tests (only the known Lua store suites
  fail), production build, and all 228 Edge E2E tests pass. The owner's
  Windows manual pass succeeded on October 14 (both panes, all view modes,
  dialog behavior, unavailable states, Command Palette).

## Platform Gates

- Linux: a native WebKitGTK pass of the dialog.
