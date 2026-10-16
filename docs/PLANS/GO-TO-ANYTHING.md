# Go to Anything

> **Workstream status:** COMPLETE — CLOSED October 16, 2026
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R8 (findings F6, F9). Last P1 group (largest). The quick-open contract is
> decided in [ADR-029](../DECISIONS.md#adr-029-go-to-anything-is-a-local-profile-scoped-quick-open-surface);
> implementation and validation are complete.

## Scope

- **Command Center** in the title bar and **`Ctrl+P`**: fuzzy search across
  open tabs in both panes, Favorites and the Hotlist, frecency-ranked Recent,
  Places, Libraries, and saved tab groups.
- Prefixes: `>` lists commands (`Ctrl+Shift+P` opens with it prefilled);
  `@` lists Favorites and tab groups; a typed path offers Tab completion
  (shared with [Breadcrumb Navigation](BREADCRUMB-NAVIGATION.md)).
- `Enter` opens in the focused pane, `Ctrl+Enter` in a new tab, `Alt+Enter`
  in the other pane. `Ctrl+P` opens Go to Anything even when the terminal is
  focused.
- Adds **Go → Go to Anything…** to the Go menu (R4).
- Frecency is stored per profile with a bounded history.

## Work Order

1. [x] ADR-029: sources, ranking, prefixes, storage, and local-only privacy.
2. [x] Start pure ranking, query-mode parsing, and frecency helpers with unit
   tests; add per-profile `@` source preferences with all sources enabled by
   default.
3. [x] Unified overlay, source adapters, command mode, and Command Center/Go
   menu/Ctrl+P entry points.
4. [x] Focused E2E coverage, USER-MANUAL, and automated validation.
5. [x] Owner acceptance and closeout, including terminal-focused `Ctrl+P`
   behavior.

## Acceptance

- Each source is reachable; ranking prefers recent and frequent folders;
  modifier keys target the right pane or tab.

## Implementation Notes (October 16, 2026)

- ADR-029 is decided before code changes.
- Added pure parsing for `>`, `@`, and absolute-path queries; shared fuzzy
  scoring across labels/path details; and bounded 30-day-decay frecency
  scoring.
- **Settings → General → Go to Anything** now stores Favorites, Libraries,
  and saved tab group source visibility in the active profile settings
  snapshot. All three sources default to enabled; these preferences are
  included in profile export/import with the rest of profile settings.
- The existing Command Palette now presents the unified Go to Anything
  combobox/listbox, sourcing tabs from both panes, Favorites, Recent, Places,
  Libraries, saved groups, and enabled commands in `>` mode. The `@` prefix
  applies the profile's configured source selection; `Ctrl+P`, the title-bar
  Command Center, and **Go → Go to Anything…** open the general view, while
  **Ctrl+Shift+P** opens command mode.
- Navigation actions target the focused/other pane or a new tab with the
  specified modifiers. Path mode uses debounced `list_directory` requests for
  bounded folder completion. Search hand-off reuses the Search module.
- Folder visits are recorded in a bounded, profile-keyed local history and
  used for frecency ranking. It is not part of profile export/import.
- Typecheck, the production build, 98 focused unit tests, and 129 affected
  Edge E2E tests pass, including command mode, Ctrl+P/title-bar/Go-menu entry
  points, Favorite filtering and navigation, path completion, and Ctrl+P while
  the terminal is focused. The owner confirmed the terminal shortcut behavior
  and accepted R8 on October 16, 2026.
