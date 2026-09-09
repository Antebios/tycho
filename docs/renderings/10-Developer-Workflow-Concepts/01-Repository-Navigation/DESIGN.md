# Repository Navigation

## Intent

Preserve the quiet Clean layout while making non-default lister state visible
at the moment it changes a developer's interpretation of the directory. The
context strip is pane-local and conditional: it is not a new permanent toolbar.

## States

- **Default:** platform context, selected column preset, and build-output scope
  are shown in compact tokens below the breadcrumb.
- **Hidden items:** adds a labelled token in addition to the existing visible
  hidden-items affordance. It must never rely on amber alone.
- **Selection:** adds a bottom action strip for the focused pane only. Actions
  are command entry points, not a replacement for context menus or shortcuts.
- **Narrow pane:** hides secondary table metadata, keeps context horizontally
  scrollable, and collapses the Sort capsule before removing keyboard access.

## Proposed Behavior

The View and Sort capsules map to existing `ListerChrome` controls. The context
strip and selection commands are prospective. Copy-path formats and archive or
batch actions must route through the existing focused-pane command boundary and
must retain one command identity regardless of the UI entry point.

## Ownership And Accessibility

- The active tab owns filter, hidden visibility, columns, organization, and
  selection. The strip reads that tab only; it never mirrors the other pane.
- Profile settings remain responsible for lister layout, visibility, and density.
- Tokens need programmatic labels that distinguish presentation state from item
  selection state. The strip should not announce repeatedly during row movement.
- Temporary panels opened from capsules must close on Escape and restore focus
  to their trigger. Selection actions must have names, tooltips, and keyboard
  command equivalents.

## Non-Goals

The build-output token is a visual scope example, not an implemented ignore
engine. This concept does not add Git status, content search, repository parsing,
or a new clipboard payload contract.
