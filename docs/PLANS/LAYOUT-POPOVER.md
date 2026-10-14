# Layout Popover

> **Workstream status:** PLANNED — NOT STARTED
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R7 (finding F3), with Open Questions 1 and 3 resolved. Sixth P1 group.
> **Amends ADR-023** in [DECISIONS](../DECISIONS.md); write that amendment
> before any code.

## Scope

- **Workspace display toolbar row off by default** for fresh profiles.
  Control Layout, Control Visibility, Density, and New-tab Organization move
  into a **Layout** popover (title-bar button and **Manage → Layout…**, which
  R21 left hidden until now) and the View menu. Stored profiles keep their
  row setting.
- **Split** becomes a segmented control (Single · Vertical · Horizontal) at
  the end of the main toolbar.
- **Toolbar placement setting** (Open Question 3): **Separate row**
  (default) or **Compact — in the title bar**, which renders the main
  toolbar in the title bar's spacer and removes its 32 px row.
- **`Ctrl+Alt+B`** toggles the Secondary side bar (Open Question 1); `B` is
  reserved in the Directory Hotlist, and an existing `B` hotkey is reported
  once and cleared.
- Revisit the split-pane close toggle (R21 note) once Split is in the
  toolbar.

## Work Order

1. ADR-023 amendment.
2. Layout popover component and Manage → Layout….
3. Workspace row default, Split segmented control, toolbar placement
   setting and compact title-bar mode.
4. `Ctrl+Alt+B` and hotlist reservation with migration.
5. E2E, visual baselines, USER-MANUAL, STATUS.

## Acceptance

- A fresh profile has no workspace display row; every control it held is
  reachable from the Layout popover and the View menu.
- Compact mode places the toolbar in the title bar without losing window
  dragging or menu access.
