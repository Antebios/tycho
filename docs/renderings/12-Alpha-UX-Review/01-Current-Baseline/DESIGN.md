# 01 Current Baseline

**Purpose:** a faithful picture of what a new user sees today, so the proposed
shell in [02](../02-Compact-Alpha-Shell/) can be compared at the same size,
with the same fixtures and tokens.

## How It Was Built

The layout is reconstructed from source values at commit `433d9cc` for a
fresh profile:

- Window: 800 × 600 from `src-tauri/tauri.conf.json`; the main captures assume
  the user maximized it to 1536 × 864.
- Grid: 48 px Activity Bar, 280 px left dock, 320 px right dock, 220 px bottom
  dock, 28 px title bar, 32 px main toolbar, and 22 px status bar
  (`src/App.css`).
- Docking: every side module in the right dock with Explorer active, the left
  **Primary** dock empty, and Terminal in the bottom dock
  (`createDefaultPanelState`).
- Center: the 30 px workspace display toolbar, pane tabs, the Clean layout
  path row with its Copy Path and Edit Path text buttons, a 26 px column
  header, Directories/Files section headers, and the pane footer
  (`FileListView.css`).
- Status bar: the four default segments, including the Git placeholder.

The fixture folder is the repository's `src/mainview/components` (39 entries);
a real first launch opens the home folder instead.

## Reconstruction Differences

- System fonts replace the vendored Inter and JetBrains Mono.
- Icons are simplified stand-ins for the product icon theme.
- The Explorer shows a representative subset of the Windows section catalog.
- In the 800 × 600 state, the View and Sort capsules are hidden to suggest
  the lister's responsive collapse; the exact collapse order is approximate.

## Callouts

The annotated state numbers 15 findings. Each legend entry names its finding
(F) and recommendation (R) in
[the plan](../../../PLANS/ALPHA-UX-REVIEW.md#findings).

| Callout | Finding | Recommendation |
| --- | --- | --- |
| 1 Window size never restored | F1 | R1 |
| 2 Empty Primary dock | F2 | R2 |
| 3 Explorer squeezed into Secondary | F2 | R2 |
| 4 Preferences in a permanent row | F3 | R7 |
| 5 Toolbar repeats keyboard basics | F11 | R10 |
| 6 Empty title-bar spacer | F9 | R8 |
| 7 Empty Go menu | F6 | R4 |
| 8 Glyph navigation, no Up | F7 | R5 |
| 9 Wrapping path buttons | F7 | R5 |
| 10 Section headers cost rows | F3 | Open question 2 |
| 11 Keyboard gaps | F8 | R6 |
| 12 Status bar repeats the footer | F5, F12 | R3, R9 |
| 13 Terminal on every launch | F4 | R2 |
| 14 Same window controls everywhere | F10 | R14 |
| 15 Placeholder Git module | F5 | R3 |

## States

`annotated` (with legend), `clean`, and `first-launch` (800 × 600).
