# Pane Controller (Alpha UX R20)

> **Workstream status:** IMPLEMENTED. Windows manual acceptance passed
> November 6, 2026. Adopted November 5, 2026 as the first
> P2 item of the [Alpha UX Review](ALPHA-UX-REVIEW.md#recommendations).
> No ADR change; [ARCHITECTURE](../ARCHITECTURE.md) gains a note on the pane
> controller modules.

## Goal

The primary pane (`FileListView.tsx`) and the secondary pane
(`SplitPaneView.tsx`) each carry their own copy of keyboard, path-row,
navigation-history, and Tree-view logic. Every pane feature (R6, R9, R11) had
to be built and tested twice, and the copies drift. R20 moves the shared
behavior into pane-agnostic modules that both panes use with their own state.
It is a prerequisite for R15 (keybinding service) and R22 (Pane Action Bar).

## Inventory Of Duplicated Logic

| Area | Primary | Secondary | Shared module |
| --- | --- | --- | --- |
| Back / Forward / Up, cursor restore after Up | ~45 lines | ~45 lines | `createPaneNavigation` |
| Path edit state, apply, area click, focus | ~40 lines | ~40 lines | `createPathEditor` |
| Tree active row, select, cursor move, Enter/Ctrl+Space, arrows | ~140 lines | ~140 lines | `createPaneTreeKeyboard` |
| Container keydown dispatcher | ~200 lines | ~185 lines | `createPaneKeyHandler` |
| Path row markup (nav buttons, input, breadcrumb) | ~90 lines | ~90 lines | `PanePathRow` |

## Divergences Resolved

Each pane keeps the behavior below; where the copies disagreed, one rule now
applies to both.

| Behavior | Before | After |
| --- | --- | --- |
| `Ctrl+L` with Shift or Alt | Primary entered path edit on `Ctrl+Shift+L` and `Ctrl+Alt+L`, which also collided with a Hotlist favorite on `L`. Secondary required no Shift/Alt. | Both require no Shift/Alt. |
| `Shift+Delete` | Primary moved to Trash; secondary opened **Delete Permanently**. | Both open the **Delete Permanently** confirmation, the Explorer convention. |
| Clicking the nav-button or view-mode area of the path row | Secondary ignored it; primary could enter path edit. | Both ignore it. |
| Letter-key checks for `Ctrl+C/X/V/A` | Mixed `"c" \|\| "C"` and `toLowerCase()`. | One case-insensitive check. |

Unchanged on purpose:
- The secondary pane stops propagation of the keys it handles, because it is
  nested inside the primary pane's DOM.
- The primary pane keeps its operation-dialog keyboard guard.
- Each pane keeps its own clipboard, rename, and delete implementations,
  passed in as callbacks.

## Work Order

Steps 1–5 are done. Path completion moved to `pane/pathCompletion.ts`, so the
pane modules stay importable in unit tests without the icon-theme store.

1. `createPaneNavigation` (`src/mainview/components/views/pane/paneNavigation.ts`)
   with unit tests; adopt in both panes.
2. `createPathEditor` (`pane/pathEditor.ts`); adopt in both panes.
3. `createPaneTreeKeyboard` (`pane/paneTreeKeyboard.ts`); adopt in both panes.
4. `createPaneKeyHandler` (`pane/paneKeyHandler.ts`) with unit tests for the
   dispatch order and the divergence rules; adopt in both panes.
5. `PanePathRow` component (`pane/PanePathRow.tsx`); adopt in both panes.

After each step: typecheck, the focused unit tests, and the affected E2E
specs: `keyboard-and-go-menu`, `breadcrumb-navigation`,
`path-row-manage-menu`, `split-pane-*`, `dual-pane-commands`, and
`file-operations`. Run the full suite at the end.

## Acceptance

- [x] No user-visible change other than the divergence rules above.
- [x] Unit tests cover navigation, the key dispatcher, and divergence rules
      (`tests/unit/paneController.test.ts`, 16 tests). A new E2E test covers
      `Shift+Delete`.
- [x] Typecheck, the production build, all unit tests, and the full Playwright
      suite pass on Linux (only the four known Edge/win32 visual baselines
      differ).
- [x] The Linux native harness passes against a release build: `t02` 42/42,
      `t06` 19/19, and `t05` 11/11.
- [x] [USER-MANUAL](../USER-MANUAL.md) documents `Shift+Delete`, and
      [ARCHITECTURE](../ARCHITECTURE.md) describes the pane modules.
- [x] Linux manual pass (owner, November 6): every step of
      [Pending Owner Review §C](../MANUAL-TESTING.md#c-pane-keyboard-and-path-row-r20).
- [x] Follow-ups from the Linux pass (November 6):
  - `Ctrl+L` edits the focused pane's path from anywhere outside the file
    lister, through the `go.toPath` command in WorkspaceShell's global
    handler; text fields, dialogs, and the Terminal keep the key.
  - The path-row nav buttons have a pressed state that respects reduced
    motion.
  - E2E tests cover both, plus the Terminal keeping `Ctrl+L`.
- [x] Windows manual pass (owner, November 6): keyboard basics, `Ctrl+L`,
      breadcrumb `Tab` completion, Tree view keys, and `Shift+Delete` in both
      panes; all four Edge/win32 baselines still match.
