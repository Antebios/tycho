# Marquee Selection Versus File Drag

> **Workstream status:** WINDOWS ACCEPTED — LINUX VERIFICATION PENDING
>
> Drafted and implemented on October 6, 2026 on Windows. Resume on Linux with
> the verification checklist below before declaring the workstream complete.

## Problem

Multi-selection in the File Lister required Ctrl/Shift clicks. Pressing and
dragging on a row always started a file move/copy, so a mouse-drawn selection
rectangle (marquee) was effectively unreachable: the existing marquee only
started on background space, and table rows span the full width, so in a full
directory only the space below the last row could start one.

## Decision

Use the Explorer/Finder/Dolphin hit-zone model instead of a new listing mode:

- **Drag starting on the icon or name** (the file drag handle) moves the item;
  Ctrl/Cmd still copies; Alt or leaving the window still promotes to an OS drag.
- **Drag starting anywhere else** — other columns (Type, Modified, Size),
  whitespace to the right of a short name, below the last row, or the gaps
  between icon/grid tiles — draws a marquee.
- Icon and grid tiles remain whole-tile drag handles; their gaps start marquees.
- Plain click/double-click semantics are unchanged everywhere on a row.

Alternatives rejected: a separate selection mode (modal and easy to forget),
long-press to drag (slow and undiscoverable), a modifier-to-marquee chord (Alt
is already the OS drag handoff), and a checkbox column (a possible future
touch-friendly complement, not a replacement).

## Behavior Contract

- The marquee starts after 3 px of movement. Without movement, a press on
  background clears the selection and a press on a row falls through to the
  normal row click.
- Modifiers at marquee start: none replaces the selection; Shift adds to the
  existing selection; Ctrl/Cmd toggles items within the rectangle against the
  existing selection.
- Dragging near or beyond the top/bottom edge of the list auto-scrolls; the
  rectangle stays anchored to its content start point while scrolling.
- A click that ends a marquee gesture never collapses the marquee selection.
- In Tree view only top-level rows are marquee-selectable; nested rows keep
  their separate highlight model.
- Setting **Start file drags from anywhere on a row**
  (`fileDragFromWholeRow`, default `false`) restores the legacy whole-row drag
  behavior for table views.

## Implementation Map

- `src/mainview/utils/marqueeSelection.ts` — shared pure helpers
  (`isFileDragStart`, `marqueeModeFor`, `combineMarqueeSelection`) and the
  pointer/autoscroll gesture (`startMarqueeSelection`, `consumeMarqueeClick`).
- `src/mainview/components/views/FileListView.tsx` (primary pane) and
  `SplitPaneView.tsx` (secondary pane) — `beginFileDrag` only starts from the
  `data-file-drag-handle` zone; `handleMarqueePointerDown` delegates to the
  shared gesture; row click handlers consume the post-marquee click.
- Name cells wrap icon + name in `span.file-list-drag-handle`; icon and grid
  tiles carry `data-file-drag-handle` on the tile.
- `settingsStoreHelpers.ts` / `settingsStore.ts` / `SettingsDialog.tsx` — the
  `fileDragFromWholeRow` setting (Settings → File Lister → Mouse selection).
- Marquee autoscroll reuses `resolveDragScrollStep` from `fileDragState.ts`.
- Tests: `tests/unit/marqueeSelection.test.ts` and the `multi-select:` cases
  in `tests/e2e/file-operations.spec.ts`.

## Windows Validation (October 6, 2026)

- TypeScript check, production web build, and `git diff --check` pass.
- New unit tests pass; the full Edge E2E suite passed 198/199 with one
  unrelated timing flake (`metadata-panel-columns` folder size) that passes
  in isolation.
- Pre-existing, unrelated unit failures remain in the working tree: four
  `settingsStoreHelpers` expectations missing the `help` Activity Bar item,
  and `packagedLuaStore`/`personalLuaStore` suites failing at Solid
  `createStore` import.
- User-observed manual pass in the Windows desktop build on October 6, 2026.

## Linux Verification Checklist

Restore the branch (see [Session Resume](../HANDOFF/SESSION-RESUME.md)), then:

1. Automated: `bun run test`, the Playwright E2E suite, and the TypeScript
   check pass on Linux.
2. WebKitGTK, Details/List view: a drag that starts on a Modified or Size cell
   draws a marquee and selects multiple rows.
3. Dragging past the bottom/top edge auto-scrolls smoothly and keeps
   selecting.
4. Shift-marquee adds and Ctrl-marquee toggles, in both panes.
5. Icon, Grid, and Tree views: tiles/names drag; gaps and non-name cells
   marquee; tree twisties still expand without starting either gesture.
6. Dragging from a name still moves, Ctrl-drag still copies, and a drop into
   the other pane still works.
7. Wayland/Hyprland: external drag-out to another application still works
   when started from a name.
8. With **Start file drags from anywhere on a row** enabled, dragging from any
   cell moves files as before.

Record results in [STATUS](../STATUS.md) and retire this plan once Linux
acceptance passes.
