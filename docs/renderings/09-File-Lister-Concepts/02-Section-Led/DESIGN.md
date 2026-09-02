# Concept B — Section-Led Lister

**Status:** Unselected exploration

## Intent

Make Directories and Files the central visual structure. Section headers provide counts, collapse behavior, sort summaries, and local actions while the global navigation row remains quiet.

## Interaction model

- Directories and Files are sticky, independently collapsible sections.
- Counts show visible items and, when hidden items are enabled, total items.
- Each section summarizes its ordering, though both use one tab-owned sort policy by default.
- Tree mode repeats the same section vocabulary below every expanded directory.
- Tabs include a muted parent-path hint to distinguish similarly named locations.

## Strengths

- Strongest visual separation and scanning rhythm.
- Section counts and collapse controls are immediately discoverable.
- Nested Tree grouping feels like an extension of the List model.

## Risks

- Section headers consume more vertical space.
- Too many section-local actions can become noisy.
- Independent section sorting would add state and conceptual complexity; the initial implementation should use one shared sort policy.

Use the state buttons in `index.html` to inspect default, hidden, split, nested Tree, and narrow states.
