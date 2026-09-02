# File Lister Presentation Concepts

**Status:** Multi-mode direction selected for MVP2 implementation  
**Baseline:** Dense Power User visual language  
**Viewport:** 1440 × 900 recommended

These static, local-only renderings define how Tycho can provide complete
per-tab presentation state without making the preferred default UI noisy. They
do not change production behavior; ADR-018 selects their composable multi-mode
solution for implementation.

## Selected direction

[Composable Multi-Mode Lister](05-Selected-Multi-Mode/) is the final decision,
recorded by ADR-018. It implements one shared lister with four selectable
control layouts in **Settings → File Lister**:

- **Clean** — Concept A's compact command capsules; product default.
- **Balanced** — Concept C's adaptive command bar.
- **Section Focus** — Concept B's stronger section-owned controls.
- **Inspector** — Concept D's collapsible control rail.

Every layout shares quiet Directories/Files sections, responsive priority
collapse, the same advanced-options component, and a persistent hidden-items
indicator. Control visibility remains independent from item density. The four
original concepts below are retained as source rationale, not separate product
implementations.

## Confirmed product requirements

- Every tab owns mode, sorting, directory/file presentation, hidden visibility, columns, filter, and section state.
- Hidden items default off and are toggled per tab with `Ctrl+H`.
- The default presentation has labeled Directories followed by Files sections.
- Tree mode repeats Directories and Files groups at every expanded level.
- Control Level (`Minimal`, `Standard`, `Expanded`) is independent from Density (`Compact`, `Comfortable`, `Spacious`).
- The product default should be clean, compact, and keyboard-first.

## Automated visual baseline

The selected direction has bounded, committed Playwright baselines for Clean,
Balanced, Section Focus, and Inspector at a 1440 x 900 viewport with expanded
controls and deterministic mocked listing data. They live beside
[`lister-sections.spec.ts`](../../../tests/e2e/lister-sections.spec.ts) under
`tests/e2e/lister-sections.spec.ts-snapshots/`; they are regression evidence,
not additional design alternatives.

## Concepts

| Concept                                              | Core idea                        |    Persistent chrome | Discoverability |                 Narrow panes | Implementation risk |
| ---------------------------------------------------- | -------------------------------- | -------------------: | --------------: | ---------------------------: | ------------------: |
| [A — Command Capsule](01-Command-Capsule/)           | Summaries plus one popover       |               Lowest |          Medium |                    Excellent |          Low–Medium |
| [B — Section-Led](02-Section-Led/)                   | Sections are the control surface |               Medium |            High |                         Good |              Medium |
| [C — Adaptive Command Bar](03-Adaptive-Command-Bar/) | User-selectable control exposure |             Low–High |            High | Excellent if priorities hold |         Medium–High |
| [D — Control Rail](04-Control-Rail/)                 | Collapsible tab-owned inspector  | Highest horizontally |         Highest |          Fair; must collapse |                High |

## Shared fixture and states

Every `index.html` uses the same deterministic project listing, including directories, files, hidden dot-items, long names, metadata, and selection. The top buttons switch between:

1. Compact single-pane default
2. Hidden items visible
3. Split panes with different active-tab presentation summaries
4. Tree mode with nested Directories/Files groups
5. Narrow-pane behavior

The Adaptive Command Bar also includes interactive Minimal, Standard, and Expanded controls.

## Evaluation questions

1. Which layout is fastest to read before interacting with anything?
2. Is it obvious that presentation belongs to the active tab rather than the pane or folder?
3. Is hidden-item visibility unmistakable without being distracting?
4. Do Directories and Files sections aid scanning enough to justify their height?
5. Which controls deserve permanent space in Minimal mode?
6. Should the selected design be one concept or a hybrid—for example A's navigation with B's headers and C's control levels?

## Superseded recommendation

The earlier A+B+C hybrid recommendation evolved into ADR-018's four selectable
control layouts over one shared component and state model. No concept is
discarded, but none becomes an independent lister implementation.

## Files

- `concepts.css` — shared static visual foundation
- `concepts.js` — deterministic fixture data and rendering-state controls
- Each concept directory contains `index.html` and `DESIGN.md`

No external assets, network access, build step, or production dependency is required.
