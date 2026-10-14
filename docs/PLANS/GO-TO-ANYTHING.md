# Go to Anything

> **Workstream status:** PLANNED — NOT STARTED
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R8 (findings F6, F9). Last P1 group (largest). **Needs a new ADR** for the
> quick-open contract in [DECISIONS](../DECISIONS.md); write it before any
> code.

## Scope

- **Command Center** in the title bar and **`Ctrl+P`**: fuzzy search across
  open tabs in both panes, Favorites and the Hotlist, frecency-ranked Recent,
  Places, Libraries, and saved tab groups.
- Prefixes: `>` lists commands (`Ctrl+Shift+P` opens with it prefilled);
  `@` lists Favorites and tab groups; a typed path offers Tab completion
  (shared with [Breadcrumb Navigation](BREADCRUMB-NAVIGATION.md)).
- `Enter` opens in the focused pane, `Ctrl+Enter` in a new tab, `Alt+Enter`
  in the other pane. A focused terminal keeps `Ctrl+P`.
- Adds **Go → Go to Anything…** to the Go menu (R4).
- Frecency is stored per profile with a bounded history.

## Work Order

1. ADR: sources, ranking, prefixes, storage, privacy (local only).
2. Pure ranking and fuzzy matching with unit tests.
3. Overlay UI built on the Command Palette; Command Center button.
4. E2E; USER-MANUAL; STATUS.

## Acceptance

- Each source is reachable; ranking prefers recent and frequent folders;
  modifier keys target the right pane or tab.
