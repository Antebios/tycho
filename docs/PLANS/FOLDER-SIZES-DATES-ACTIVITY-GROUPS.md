# Folder Sizes, Date Format, And Activity Bar Groups (Alpha UX R17 + R19)

> **Workstream status:** IMPLEMENTED (November 5, 2026). Automated validation
> passes on Linux. A native desktop check on Windows and Linux remains (see
> [Acceptance](#acceptance)). Adopted November 5 from the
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

## Tests

- Unit: `dateFormat.test.ts`, the `activityBarConfigHelpers` grouping and
  group-aware move tests, the `tychoActionProvider` Calculate Size action, and
  the updated settings snapshots.
- E2E: `folder-sizes-and-date-format.spec.ts` (menu command, context menu, and
  the ISO setting) and the Activity Bar grouping test in
  `activitybar-statusbar.spec.ts`; the three folder-size mode tests in the same
  folder-sizes spec; and "Details follows the selection in whichever pane has
  focus" in `dual-pane-commands.spec.ts`.

## Acceptance

- [x] Typecheck, all unit tests, and the full Playwright suite pass on Linux
      (only the four known Edge/win32 visual baselines differ). Re-run
      November 6: Vitest 861/861 and Playwright 263/267.
- [x] Owner's Linux desktop pass of §D (November 6).
- [ ] Owner check of the Folder sizes modes and of Details/Preview following
      the secondary pane.
- [ ] Native desktop check on Linux and Windows:
  - [ ] **Calculate Folder Sizes** on a large folder shows `…` and then a size.
  - [ ] The three date formats render correctly in both panes and Details.
  - [ ] The Activity Bar dividers look right in the active theme.
- [ ] Windows: the four Edge/win32 `lister-sections` baselines still match.
