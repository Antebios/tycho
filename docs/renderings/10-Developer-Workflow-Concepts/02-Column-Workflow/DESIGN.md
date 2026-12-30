# Column Workflow

## Intent

Make the existing Columns control useful for repeated developer work without
forcing every user into a permanently expanded lister layout. The inspector is
an on-demand sibling surface, not a replacement File Lister mode.

## Proposed State

- **Current tab:** visible columns, their order, and eventual widths belong to
  one tab. Changing a preset must not mutate other open tabs.
- **New-tab defaults:** future presets may be profile-owned defaults, but this
  requires an explicit persistence design.
- **Width behavior:** the rendering shows measurable pixel widths only as a
  configuration aid. Auto-fit needs content-measurement and virtualization
  rules before implementation.
- **Provider column:** deliberately reserved. It must remain unavailable until
  a separately scoped data provider supplies reliable values.

## Implementation Anchor

`ListerPresentationState.columns` owns visible order today, while
`columnLayoutController` provides in-memory order and resize behavior. A later
implementation slice must decide how tab-local width persistence interacts with
both primary and secondary pane controllers, then add focused unit and E2E
coverage for restore, reorder, resize, and preset isolation.

## Accessibility

Each preset has a complete text summary. Reordering needs a keyboard equivalent
and an announced resulting position; drag handles alone are insufficient. In a
narrow pane, close the inspector and retain access through the existing More
presentation options path.
