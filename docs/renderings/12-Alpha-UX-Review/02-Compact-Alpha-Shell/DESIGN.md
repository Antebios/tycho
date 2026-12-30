# 02 Compact Alpha Shell

**Purpose:** the recommended first-run default. It keeps Tycho's architecture
and components and changes defaults, chrome placement, and a few controls.

## What Changes

| Area | Proposal | Plan |
| --- | --- | --- |
| Docking | Explorer in the left **Primary** dock (260 px, `Ctrl+B`); Details, Preview, and Help in the right **Secondary** dock, collapsed; Terminal and Activity History in the bottom dock, collapsed. The terminal starts only when opened. | R2 |
| Title bar | A **Command Center** shows the focused pane's folder and opens Go to Anything. Layout toggles show pressed state; the last button opens a **Layout** popover. | R8, R7 |
| Workspace toolbar row | Off by default. Control layout, visibility, density, and new-tab organization move into the Layout popover and View menu; a checkbox restores the row. | R7 |
| Main toolbar | New Folder, New File, **Copy To…**, **Move To…**, **Terminal Here**, a suggested **Open in VS Code** (amber dot: needs one-time local approval), Rename, Delete, then a Split segmented control and Swap. | R10 |
| Path row | Back, Forward, Up, and Refresh icons; chevron breadcrumbs that open sibling folders; no text buttons — click the path or press `Ctrl+L` to edit, and right-click it to copy. The faint copy icon inside the field is optional and would appear only on hover or focus. Split panes collapse leading crumbs so the current folder stays visible. | R5, R11 |
| List | Folders first with a hairline divider instead of two section headers. | Open question 2 |
| Pane footer | Items, selection size, and free space on the volume. | R9 |
| Status bar | Global only: profile, file operations, Go to shortcut, notifications. No Git placeholder. | R9, R3 |
| Activity Bar | Grouped by dock: Primary modules, Secondary modules, Bottom modules. Git hidden until it exists. The gear opens the **Manage** menu (not rendered). | R19, R3, R21 |
| Linux | No custom window controls on tiling compositors. | R14 |

The toolbar shows labels for review legibility; icon-only remains a display
option.

## Interaction Notes

- `Ctrl+B` toggles Primary and `Ctrl+J` toggles the bottom panel; add
  `` Ctrl+` `` to toggle the terminal. The Secondary shortcut is an open
  question because VS Code's `Ctrl+Alt+B` collides with the Directory Hotlist.
- **Copy To…** and **Move To…** prefill the other pane's folder when split and
  the last destination otherwise; see [04](../04-Commander-Workflow/).
- **Terminal Here** opens a built-in terminal tab at the focused pane's
  folder and reveals the bottom panel.
- **Open in VS Code** is a toolbar executable action under ADR-027: Tycho can
  suggest a detected per-user install, but local approval is still required.

## What Exists Today

Docking, toggles, the main toolbar and its customization, pane tabs, the
lister, footers, the status bar, Preview, and the terminal all exist. New
surfaces are the Command Center, Layout popover, Copy To/Move To, Terminal
Here, the VS Code suggestion, free space, the Up button, chevron dropdowns,
and the grouped Activity Bar.

## ADR Impact

- ADR-023: the workspace display toolbar row becomes off by default.
- ADR-018: folders-first would replace Sections as the new-tab seed, if
  adopted.
- ADR-027: unchanged; suggested executables still need local approval.

## Space Budget

The `budget` state measures each band: 30 + 32 + 27 + 33 + 26 + 24 + 22 =
194 px of chrome, leaving a 670 px list (about 30 entries) where today's
default leaves 418 px (about 16). See
[the plan](../../../PLANS/ALPHA-UX-REVIEW.md#space-budget-at-1536--864).

## States

`default`, `split`, `secondary` (Preview), `terminal` (Terminal Here),
`layout` (popover), `budget`, and `platform=linux` for any state.
