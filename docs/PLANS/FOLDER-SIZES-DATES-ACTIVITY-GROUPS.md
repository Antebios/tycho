# Folder Sizes, Date Format, And Activity Bar Groups (Alpha UX R17 + R19)

> **Workstream status:** IMPLEMENTED (November 5, 2026). Automated validation
> passes on Linux. Native desktop checks passed on Linux and Windows (November
> 6, 2026; see [Acceptance](#acceptance)). Adopted November 5 from the
> [Alpha UX Review](ALPHA-UX-REVIEW.md#recommendations). No ADR change.

## Scope

### R17: Folder sizes on demand

- Folders show `—` in the Size column until calculated.
- **View → File View → Calculate Folder Sizes** (also in the Command Palette)
  calculates the selected folders in the focused pane, or every folder when
  none is selected. The folder context menu offers **Calculate Size**.
- `folderSizeStore` reuses the cancellable `compute_path_metadata` command,
  runs at most two calculations at a time, shows `…` while pending, and keeps
  session-only sizes keyed by path. Sorting by size is unchanged.

### R17: Date format

- A profile setting, **Settings → File Lister → Date format**, offers Locale
  (the default, in the system locale), ISO (`YYYY-MM-DD HH:mm`), and Relative
  (`Just now` through `N days ago`; older than a week falls back to Locale).
- It applies to the Modified, Created, and Accessed columns in both panes, the
  Thumbnail/Grid metadata, Details, and Search. Relative dates refresh every
  minute while that format is selected.
- The setting is optional in the stored snapshot, so no schema version bump is
  needed; missing or invalid values normalize to Locale.

### R17 follow-up: Folder size modes (owner request, November 6)

- **Settings → File Lister → Folder sizes** (`folderSizeMode`): **On request**
  (`manual`, the default), **When selected** (`selection`, after the focused
  pane's cursor rests on a folder for 400 ms), and **When selected or hovered**
  (`hover`, which adds a 600 ms pointer dwell on a folder row in either pane).
- `state/folderSizeAutomation.ts` drives the automatic modes through
  `folderSizeStore.calculateAutomatically`, which calculates only folders
  without a size. An automatic request is cancelled when the target moves.
  Manual requests are never cancelled.
- The setting is optional, so there is no schema bump; invalid values
  normalize to `manual`.

### Fix: Details and Preview follow the focused pane (November 6)

- Details and Preview read only the primary pane, so selecting in the
  secondary pane did not update them. `state/focusedPaneSelection.ts`
  (`focusedSelectedEntries`, `focusedCursorEntry`) resolves the focused pane's
  selection, using `treeEntries` in Tree view. Details, Preview, and the
  secondary branch of the pane command selection now use it.
- An audit found the other secondary-pane actions (rename, delete, clipboard,
  paste, copy path, view mode, search root, status bar, toolbar, and Lua) were
  already focus-aware.

### R19: Activity Bar grouped by dock

- Icons render in Primary side bar, Secondary side bar, then Panel groups,
  separated by a hairline. Each group keeps the configured order. Moving a
  module to another dock moves its icon to that group.
- The context menu's **Move Up/Down in Activity Bar** steps within the visible
  group.

### R19 follow-ups: narrow panels (owner findings, November 6)

- **Search filters:** `.search-panel` is a size container. At 420 px or less,
  each filter label sits above its controls. At 300 px or less, the date
  ranges and Type buttons stack and the Size unit wraps.
- **Dock tab labels** (`dockTabLabels`: `auto` default, `icons`, `text`,
  `both`) in **Settings → Activity Bar**. Secondary and Panel tabs render the
  module's Activity Bar icon and name.
  - `components/DockTabStrip.tsx` renders both docks' tabs. In Automatic it
    sets `data-compact` while the named tabs would not fit, remembering that
    width to avoid flicker.
  - **More dropdown (owner request):** tabs that still do not fit move to a
    VS Code-style `…` menu instead of scroll arrows. The pure
    `utils/dockTabOverflow.ts` keeps the configured order and the active tab
    visible. This replaces the old fixed "three tabs plus +N" rule.
    Overflowed tabs stay in the DOM (hidden), so their widths can be
    measured when space returns.
    The menu renders in a portal with a fixed position, right-aligned under
    `…` (opening upward near the window bottom), so a narrow dock cannot clip
    it. This was an owner finding on November 6.
  - Two supporting fixes:
    - Dock tab strips now fill the header.
    - `HorizontalTabStrip` (still used by the Terminal tabs) counts its own
      scroll buttons as available width, so arrows no longer stay after the
      tabs fit.

## Tests

- Unit: `dateFormat.test.ts`, the `activityBarConfigHelpers` grouping and
  group-aware move tests, the `tychoActionProvider` Calculate Size action, and
  the updated settings snapshots.
- E2E: `folder-sizes-and-date-format.spec.ts` (menu command, context menu, and
  the ISO setting) and the Activity Bar grouping test in
  `activitybar-statusbar.spec.ts`; the three folder-size mode tests in the same
  folder-sizes spec; "Details follows the selection in whichever pane has
  focus" in `dual-pane-commands.spec.ts`; "Secondary dock tabs switch between
  icons and text" (including the More dropdown) in
  `activitybar-statusbar.spec.ts`; `dockTabOverflow.test.ts`; and "Search filters stay
  usable in a narrow panel" in `search-panel-and-type-ahead.spec.ts`.

## Acceptance

- [x] Typecheck, all unit tests, and the full Playwright suite pass on Linux
      (only the four known Edge/win32 visual baselines differ). Re-run
      November 6: Vitest 868/868 and Playwright 265/269.
- [x] Owner's Linux desktop pass of §D (November 6).
- [x] Owner's Linux check of the Folder sizes modes and of Details/Preview
      following the secondary pane (November 6).
- [x] Linux desktop check (November 6): **Calculate Folder Sizes** shows `…`
      and then a size; the three date formats render in both panes and
      Details.
- [x] Linux desktop check of the Activity Bar groups and dividers (§E,
      November 6).
- [x] Owner check of the narrow Search layout and the Dock tab labels
      setting (November 6).
- [x] Owner check of the dock tab More dropdown (November 6).
- [x] Windows desktop check (owner report, November 6): folder sizes and their
      modes, the three date formats, Details/Preview following the secondary
      pane, and the Activity Bar dividers.
- [x] Windows: the four Edge/win32 `lister-sections` baselines still match
      (44/44 tests passed, including all four visual captures, November 6).
