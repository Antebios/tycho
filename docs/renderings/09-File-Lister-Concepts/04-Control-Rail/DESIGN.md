# Concept D — Control Rail

**Status:** Unselected exploration

## Intent

Move presentation configuration out of the navigation row into a collapsible tab-owned rail. The content header stays almost empty while users who want persistent controls can keep the rail open.

## Interaction model

- The rail belongs to the active tab and displays mode, organization, sorting, columns, hidden visibility, and section state.
- It collapses to a narrow handle and should remember its open state separately from item density.
- In a narrow split pane, the rail collapses automatically but remains one click or command away.
- Hidden visibility is repeated in the lister header only while active so the non-default state remains obvious when the rail is closed.

## Strengths

- Most persistent control capacity without crowding the breadcrumb.
- Clear explanatory labels are friendly to less experienced users.
- Scales to future presentation options more gracefully than a toolbar.

## Risks

- Costs horizontal space, especially in split mode.
- Competes visually with Tycho's Explorer and metadata side panels.
- Automatic collapse must not feel like settings disappeared.

Use the state buttons in `index.html` to inspect open, collapsed, hidden, split, and nested Tree states.
