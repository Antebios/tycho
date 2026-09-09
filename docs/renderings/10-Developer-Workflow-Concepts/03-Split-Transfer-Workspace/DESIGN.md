# Split Transfer Workspace

## Intent

Strengthen the already independent dual-lister workflow without pretending that
two folders are synchronized or compared. The concept clarifies source,
destination, selected size/count, and available destination space where it is
already safe to obtain.

## Transfer Review

Copy/move is initiated through the existing focused-pane operation route. The
review surface names both paths, direction, selection count, collision summary,
and destination capacity before a destructive or long-running action begins.
It is a dedicated dialog so it never hides list rows or competes with context
menus.

## Responsive And Accessibility Contract

Both panes retain their own tab and presentation state. At constrained widths,
the paired workspace context compresses into each pane; it never silently changes
the selected lister layout. The review dialog has initial focus, Escape cancel,
focus restoration to its invoking command, and a keyboard-safe cancel route.

## Non-Goals

Same-path markers are informational only. This rendering does not add file
diffing, mirror/sync, row color semantics, collision resolution behavior, or
filesystem comparison data contracts.
