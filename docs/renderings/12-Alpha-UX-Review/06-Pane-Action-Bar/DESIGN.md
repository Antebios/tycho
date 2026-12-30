# 06 Pane Action Bar

**Purpose:** give split view a home for actions that only make sense between
two panes — transfers with a visible direction, comparison, and tools such as
Beyond Compare — without crowding the main toolbar. Proposed as
[R22](../../../PLANS/ALPHA-UX-REVIEW.md); see the
[plan](../../../manual/04-tabs-and-split-panes.md#pane-action-bar).

## Layout

- Shown only while the view is split. It replaces the 6 px splitter with a
  34 px strip (32 px tall in a horizontal split) and remains the resize
  handle: dragging any gap between buttons resizes the panes.
- Orientation follows the split: a vertical column between side-by-side
  panes, a horizontal row between stacked panes. Directional icons rotate
  with it, so `→` becomes `↓`.
- Icon-only with tooltips that name the destination ("Copy 2 items to
  ui-review →"). Buttons that do not fit move into the trailing **More** menu,
  which also opens **Customize**.

## Default Buttons

| Group | Buttons |
| --- | --- |
| Transfer | Copy →, Copy ←, Move →, Move ← (no dialog; existing conflict and undo handling) |
| Panes | Swap, Mirror → |
| Compare | Compare Folders, Compare Files (one selection per pane), Select Same Names, Synchronize… (greyed until the MVP4 queue) |
| Custom | Two illustrative Beyond Compare buttons: folders, and the selected file in each pane |

Arrows are absolute in the render: `→` always means left to right (top to
bottom). The plan keeps that rule so a button never depends on focus.

## States

| Hash | Shows | Screenshot |
| --- | --- | --- |
| `state=vertical` | Vertical split with the bar and a Copy → tooltip | [screen-vertical.png](screen-vertical.png) |
| `state=horizontal` | Horizontal split with the bar as a row | [screen-horizontal.png](screen-horizontal.png) |
| `state=compare` | Compare Folders results as marks in both panes and the summary popover | [screen-compare.png](screen-compare.png) |
| `state=settings` | **Settings → Pane Action Bar**: enable toggle, button list, and a Beyond Compare executable button being edited | [screen-settings.png](screen-settings.png) |

## Boundaries

- Design only. Marks use the existing amber mark color for every difference;
  the plan specifies separate colors for different, left-only, and
  right-only items.
- `${otherSelectedPath}` in the Settings render is a proposed template
  variable, not an existing one.
- Beyond Compare paths are illustrative; Tycho never ships or detects them.
