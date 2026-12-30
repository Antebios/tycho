# Developer Workflow Concepts

**Status:** Proposed post-ADR-018 exploration  
**Visual direction:** Dense Power User  
**Format:** Static local HTML, CSS, and JavaScript; no build or network access

This series explores the next ergonomic layer for Tycho as a daily developer
file manager. It retains the delivered File Lister model: **Clean** remains the
default layout, and advanced context appears only when it changes the current
work. These pages are design artifacts, not application code or a commitment to
new native capability.

## Scenarios

1. [Repository Navigation](01-Repository-Navigation/) - pane-local context,
   repository/build scanning, hidden configuration, and selection actions.
2. [Column Workflow](02-Column-Workflow/) - prospective column presets and
   compact configuration for source, build, and audit work.
3. [Split Transfer Workspace](03-Split-Transfer-Workspace/) - explicit,
   reviewable movement between independent file listers.
4. [Terminal Handoff](04-Terminal-Handoff/) - a compact terminal footprint
   that exposes state without parsing terminal commands or output.

## Boundaries

- ADR-018 remains the selected File Lister design. These concepts preserve its
  pane/tab ownership and progressive-disclosure controls.
- Windows Shell, GIO, and KDE actions are represented only as platform handoff
  points. ADR-019 remains the implementation contract.
- Git status, content search, row-level diffing, remote filesystems, and
  automatic synchronization require separately selected future work; the
  renderings do not claim they exist.
- Terminal sessions stay session-owned. A lister-to-terminal path handoff must
  be explicit and must not inspect command input or output.

## Review Order

Review Repository Navigation and Column Workflow first. Then evaluate Split
Transfer Workspace and Terminal Handoff together as a developer workspace
composition. The recommended first implementation slice after review is column
configuration/presets plus selection recovery after visible-directory refresh.

## Shared States

Every concept supports deterministic Windows, Linux, and narrow-pane fixtures.
The shared controls are deliberately small: platform context, hidden items,
selection state, and constrained width. Keyboard controls support Tab,
Shift+Tab, Enter/Space, and Escape for temporary surfaces.
