# Concept C — Adaptive Command Bar

**Status:** Unselected exploration

## Intent

Provide an explicit progression from clean to fully surfaced controls without coupling it to row density. Minimal, Standard, and Expanded control levels expose identical capabilities at different levels of persistence.

## Control levels

- **Minimal:** mode summary plus overflow.
- **Standard:** adds the active sort summary; shown by default in this rendering.
- **Expanded:** adds section and column controls.

Compact, Comfortable, and Spacious density remain separate settings affecting row and target size rather than feature visibility.

## Interaction model

- Controls collapse by priority when a pane narrows.
- Active non-default state, especially hidden items, remains visible at every level.
- Each pane renders the controls belonging to its active tab.
- The rendering's control-level buttons are interactive and intentionally independent from the state buttons.

## Strengths

- Best bridge between a clean default and highly visible power controls.
- Users can choose discoverability without surrendering compact rows.
- Responsive priorities are explicit rather than accidental.

## Risks

- More layout states require broader accessibility and visual-regression coverage.
- Controls must not jump unpredictably when pane width changes.

Use `index.html` to compare control levels and default, hidden, split, nested Tree, and narrow states.
