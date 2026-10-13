# 03 Go to Anything

**Purpose:** one keyboard entry point for "take me there". Directory Opus,
Total Commander, and VS Code users expect a fast jump; Tycho has favorites,
hotlist keys, recents, libraries, and tab groups, but no single place to reach
them.

## Contract

- **Open:** `Ctrl+P`, or click the title-bar Command Center. `Ctrl+Shift+P`
  opens the same surface with `>` typed, replacing today's separate Command
  Palette list.
- **Sources, in default ranking order:** open tabs in both panes,
  Favorites/Quick Access with hotlist keys, frecency-ranked Recent folders,
  Places, Libraries (Windows), and saved tab groups.
- **Prefixes:** `>` commands, `@` favorites, libraries, and tab groups. Text
  that starts like a path (`C:\`, `\\`, `/`, or `~/`) switches to path mode
  with Tab completion.
- **Actions:** Enter opens in the focused pane, Ctrl+Enter opens a new tab,
  Alt+Enter targets the other pane, Tab completes a path segment, and Escape
  closes and returns focus to where it was.
- **Search hand-off:** the last row offers "Find … in names and contents",
  which opens the existing Search module. Go to Anything does not build a
  recursive file index.
- **Terminal focus:** while the terminal has focus, `Ctrl+P` reaches the shell
  (it is readline's previous-history key). The Command Center click still
  works.

## Ranking

Frecency combines a per-folder visit count with time decay, plus boosts for
exact prefix and word-start matches. It needs a small, bounded,
profile-owned visit store; today `Recent` keeps an ordered list without
counts.

## Go Menu

The `go-menu` state populates the empty Go menu: Back (Alt+←), Forward
(Alt+→), Up (Alt+↑), Home, Go to Anything (`Ctrl+P`), Go to Path (`Ctrl+L`),
Recent ▸, Favorites ▸, and Focus Other Pane. Unavailable items stay visible
and greyed out instead of disappearing.

## Accessibility

Use the combobox and listbox pattern with `aria-activedescendant`, labelled
groups, a polite result-count announcement, and visible keyboard focus.

## Data And Boundaries

Path completion reuses the existing directory listing command with debounce
and a bounded result count. No new filesystem capability is required, and
results only ever navigate.

## ADR Impact

A new ADR should own the quick-open contract, prefixes, and visit store.

## States

`empty`, `fuzzy`, `commands`, `favorites`, `path`, and `go-menu`; each also
supports `platform=linux`.
