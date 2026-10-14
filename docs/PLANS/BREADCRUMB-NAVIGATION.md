# Breadcrumb Navigation

> **Workstream status:** PLANNED — NOT STARTED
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

## Platform Gates

- Linux: verify long-path behavior and that `Tab` stays inside the field.
