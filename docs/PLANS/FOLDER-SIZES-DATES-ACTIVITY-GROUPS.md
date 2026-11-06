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
  `activitybar-statusbar.spec.ts`.

## Acceptance

- [x] Typecheck, all unit tests, and the full Playwright suite pass on Linux
      (only the four known Edge/win32 visual baselines differ).
- [ ] Native desktop check on Linux and Windows:
  - [ ] **Calculate Folder Sizes** on a large folder shows `…` and then a size.
  - [ ] The three date formats render correctly in both panes and Details.
  - [ ] The Activity Bar dividers look right in the active theme.
- [ ] Windows: the four Edge/win32 `lister-sections` baselines still match.
