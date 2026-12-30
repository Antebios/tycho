# MVP2: Base File Manager Hardening

**Status:** COMPLETE (July 2026) — **11 of 11 phases complete**

## Progress at a Glance

| Phase | Scope | Status |
|---|---|---|
| 0 | Foundation (command registry, shared plumbing) | ✅ Done |
| 1 | File-tree expand/collapse reliability fix (§14) | ✅ Done |
| 2 | Menu bar, command palette, main toolbar — first pass (§1, §8, §12) | ✅ Done |
| 3 | Real terminal panel (§2) | ✅ Done |
| 4 | File-op UX hardening + activity history (§3, §10) | ✅ Done |
| 5 | Customizable activity bar + segmented status bar (§11, §13) | ✅ Done |
| 6 | Unified platform explorer + Favorites/Recent + Directory Hotlist (§7, §18) | ✅ Done |
| 7 | Metadata panel + extra file list columns (§6, §19) | ✅ Done |
| 8 | Preview pane markdown/media + Copy Path variants + type-ahead (§15, §16, §17) | ✅ Done |
| 9 | Workspace profile management UX (§4) | ✅ Done |
| **10** | **Batch/multi-rename tool + customizable "Open With" menu (§20, §21)** | ✅ Done |
| **11** | **Final UI/UX polish + accessibility sweep, full regression pass (§9) — runs last** | ✅ Done |

The unphased **§12 Main Toolbar customization** is complete: the active
profile can show/hide the toolbar, choose icon-only or icon-and-label buttons,
hide/unhide actions, reorder them with keyboard-accessible controls, and reset

The phases above describe the completed milestone, not the current schema or
new work. ADR-018 closed the File Lister contract: four control layouts,
tab-owned presentation, grouping, pane-local hidden items and nested Tree
grouping. Any enhancement needs separate scope. Settings and appearance
persist per workspace profile; theme extensions are data only.

Use the [manual](../manual/index.md) for current behavior, the
[architecture](../ARCHITECTURE.md) and [decisions](../DECISIONS.md) for
ownership and constraints, and [manual checks](../MANUAL-TESTING.md) for
regression. [Roadmap](../ROADMAP.md) owns deferred work. Historical acceptance
criteria and implementation details are in Git history.
