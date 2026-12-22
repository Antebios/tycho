# Tycho Rendering References

These are local design explorations, not application code.

## Interactive Workspace Comparison

[13-Workspace-Comparisons](13-Workspace-Comparisons/) records the adopted
design: **Folders first** by default, **Library** optional, and the grouped
Inspector gutter at every visibility level. [Try the Inspector](13-Workspace-Comparisons/index.html#scene=Inspector+gutter)
or read the [production plan](../PLANS/ADAPTIVE-DUAL-PANE-WORKSPACE.md). Files, platform
dialogs and actions are simulated; no build or server is needed.

## Selected Direction

The user selected the **Dense Power User** direction. The production UI uses
its token-based visual language and supports the density, view-mode, split-pane,
and side-panel behaviors explored in these references.

- [03-Dense-Power-User/](03-Dense-Power-User/) — base visual direction
- [06-Dense-Power-User-v2/](06-Dense-Power-User-v2/) — view modes, density,
  split panes, and side-panel specifications

## Selected Lister UX Direction

- [09-File-Lister-Concepts/](09-File-Lister-Concepts/) — the selected
  composable multi-mode lister direction (ADR-018), plus the four source
  explorations. Users will choose Clean, Balanced, Section Focus, or Inspector
  control layouts in Settings; every layout shares one behavior/state model.

## Proposed Developer Workflow Exploration

- [10-Developer-Workflow-Concepts/](10-Developer-Workflow-Concepts/) — a
  design-only, post-ADR-018 rendering series for repository navigation, column
  workflows, explicit split-pane transfer review, and compact terminal handoff.
  It retains Clean as the default and does not commit Git, diff, remote, or
  terminal-protocol capabilities.

## Proposed Alpha UX Review

- [12-Alpha-UX-Review/](12-Alpha-UX-Review/) — a design-only review of the
  first-run shell and File Lister at 1536 × 864: an annotated current
  baseline, the recommended compact shell, Go to Anything, a Commander
  workflow, and an Extensions hub. Findings, ranked recommendations, and
  adoption decisions live in
  [../PLANS/ALPHA-UX-REVIEW.md](../PLANS/ALPHA-UX-REVIEW.md).

## Application Icon Exploration

- [11-Application-Icon-Concepts/](11-Application-Icon-Concepts/) — a static
  review set of application icon concepts for replacing the default Tauri
  desktop icon, web favicon, and startup splash mark. These are source-art
  explorations until one direction is selected and generated into platform
  assets.

## Deferred Theme Reference

- [08-Retro-Terminal/](08-Retro-Terminal/) — retained as a future selectable
  theme reference; it is not the default UI direction.

## Retirement Policy

Unselected static explorations were removed from the active documentation tree
on July 29, 2026 to reduce maintenance and repository size. Git history retains
them if a future design exercise needs to recover one. The application’s
current theming contract is [../THEMING.md](../THEMING.md), and the decision
record is [../DECISIONS.md](../DECISIONS.md).
