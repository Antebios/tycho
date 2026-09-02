# Concept A — Command Capsule

**Status:** Unselected exploration

## Intent

Keep the preferred default as clean as possible. The permanent lister chrome contains navigation, the breadcrumb, and compact summaries for view and sort. Lower-frequency options live in one presentation popover and remain available through commands and the View menu.

## Interaction model

- Each tab owns mode, sorting, separation, hidden visibility, columns, filter, and section state.
- Clicking the `List` capsule opens mode choices; clicking `Name · Sections` opens sorting and organization.
- `Ctrl+H` toggles hidden items. A dismissible amber capsule appears only while hidden items are visible.
- Column headers remain the fastest List/Tree sorting path.
- Minimal controls are shown here; Standard and Expanded may expose individual controls without changing density.

## Strengths

- Lowest permanent chrome cost.
- Strong narrow-pane behavior.
- Familiar breadcrumb and sortable-column model.
- Non-default hidden state cannot be missed.

## Risks

- Grouping and column options are less discoverable until the popover is opened.
- Capsule labels must collapse carefully without becoming ambiguous.

Use the state buttons in `index.html` to inspect default, hidden, split, nested Tree, and narrow states.
