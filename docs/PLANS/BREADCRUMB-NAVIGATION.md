# Breadcrumb Navigation

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R11 (finding F7). Third P1 group. No ADR change.

## Scope

In both panes' path rows:

- **Chevron separators** replace the plain `/`. Clicking a chevron (or
  `Alt+↓` on a focused crumb) opens a list of that folder's subfolders; the
  next crumb's folder is preselected. Typing filters the list, `Enter`
  navigates, `Escape` closes.
- **Native separators and roots:** Windows paths show `C:` and `\`-style
  crumbs (the edit field and copies use native paths already); UNC shares
  show `\\server\share` as one root crumb.
- **Tab completion in edit mode:** `Tab` completes the last path segment
  from the parent folder's subfolders; repeated `Tab` cycles matches and
  `Shift+Tab` cycles back. Listing reuses `list_directory`, folders only.
- Completion and sibling lists are bounded (first 500 folders) and cancel
  when the path changes.

## Work Order

1. Pure helpers: breadcrumb segments with native display, completion
   matching and cycling.
2. Shared `BreadcrumbSiblingMenu` used by both panes.
3. Tab completion in both panes' path inputs.
4. E2E (mocked listings, Windows and POSIX paths); USER-MANUAL; STATUS.

## Acceptance

- Sibling lists and Tab completion work identically in both panes.
- Windows paths display natively; POSIX paths are unchanged.

## Implementation Notes (October 15, 2026)

- Helpers: `src/mainview/utils/pathRowFolders.ts` (folder selection, the
  500-folder cap, filtering, completion parsing and cycling) and UNC roots in
  `buildBreadcrumbSegments`; unit tests in `tests/unit/pathRowFolders.test.ts`.
- `BreadcrumbTrail.tsx` is shared by `FileListView` and `SplitPaneView`. It
  renders crumbs, a chevron after every crumb (including the current folder),
  the copy button, and the portalled `BreadcrumbFolderMenu` with a filter
  field. The menu closes on navigation, `Escape`, `Tab`, an outside click, or
  a path change, and ignores late listings once closed. Key events stop at
  the menu so pane shortcuts do not fire.
- `createPathCompletion` handles `Tab`/`Shift+Tab` in both path fields; a
  stale listing is discarded if the draft changed, and `Tab` stays in the
  field even with no match.
- Windows drive paths already displayed natively; only UNC shares changed.
- Follow-up after the first manual check (October 15): `Alt+↓` was only
  reachable from a focused crumb, which is hard to reach by keyboard. It now
  also works on chevrons, on the current crumb (now `aria-disabled` so it
  can take focus), and from either pane's file list, where it opens the
  current folder's list. Closing the list returns focus to where it was.
- E2E: `tests/e2e/breadcrumb-navigation.spec.ts` (chevron list, preselect,
  filter, close paths, `Alt+↓`, completion and cycling, secondary pane). Four
  lister layout baselines were refreshed for the chevrons.
- Validation: typecheck, 806 unit tests (only the known Lua store suites
  fail), production build, and all 237 Edge E2E tests pass. The owner's
  Windows manual pass succeeded on October 15.

## Platform Gates

- Linux: verify long-path behavior and that `Tab` stays inside the field.
