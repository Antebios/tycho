# Tycho Feature Wishlist

## Purpose

Track future enhancements without disrupting foundation-first execution.

Use this document to capture ideas, clarify intent, and defer implementation until the current phase is complete.

## MVP1 Status (March 2026) ✅

**COMPLETED**: VS Code-style shell foundation with functional file management:
- Dockable/collapsible panels with persistence
- File tree navigation in sidebar
- Directory tabs in center area
- File list view with metadata
- Workspace save/restore
- All core shell interactions working

---

## Prioritization Rules

- **Now**: can be started in the current phase without risking shell stability.
- **Next**: should wait until current phase acceptance criteria are complete.
- **Later**: strategic or advanced features that need stronger platform maturity.

## Status Legend

- `parking-lot` — idea captured, not planned yet
- `planned` — scoped and sequenced
- `in-progress` — actively being implemented
- `done` — implemented and validated
- `deferred` — intentionally postponed

---

## Now (Foundation-Aligned)

- **Layout persistence (panel size, dock, visibility, active view)**  
  Maintains workspace continuity and validates shell foundation quality. Status: `done` ✅

- **Shell interaction regression tests**  
  Prevents regressions as more views and commands are added. Status: `deferred` (MVP1 focused on core functionality)

- **File tree baseline in primary sidebar**  
  Enables core file-manager workflows in the existing shell contract. Status: `done` ✅

- **Source Control baseline view**  
  Establishes first-party GitLens-style feature path. Status: `deferred`

---

## Next (After Foundation Criteria)

- **Left gutter icon density modes (small/normal)** — Supports high-density UX preferences while keeping one shell model. Status: `parking-lot`
- **Additional sidebar views from activity actions** — Expands productivity without changing shell structure. Status: `parking-lot`
- **Secondary sidebar explicit open action** — Offers advanced workflows while preserving primary-left defaults. Status: `parking-lot`
- **Keyboard-first shell shortcuts** — Improves speed and accessibility for power users. Status: `parking-lot`

- **Bottom panel: Integrated Terminal**  
  Developer-grade terminal synced to the current directory. Status: `parking-lot`

- **Bottom panel: File Operation Queue (copy/move/delete monitor)**  
  Shows progress, ETA, throughput, and enables pause/resume of file operations. Status: `parking-lot`

- **Bottom panel: Global File Search module**  
  Fuzzy / regex / content search, async indexing, type filters (images, code, docs). Status: `parking-lot`

- **Bottom panel: Dynamic File Preview**  
  Previews images, text/code, audio waveform, video stills, basic metadata. Status: `parking-lot`

- **Bottom panel: Clipboard Manager & File Staging Area**  
  View cut/copied files, temporarily stage items, drag-to-basket operations. Status: `parking-lot`

- **Path Inspector & Breadcrumb Enhancer**  
  Shows path history, breakdown, bookmarks, and symlink resolution. Status: `parking-lot`

---

## Later (Advanced / Strategic)

- **First-party GitLens-style advanced features (blame, history, branch insights)** — Delivers deep developer workflows inside Tycho. Status: `deferred`
- **Multi-model / agent orchestration for dev workflows** — Accelerates implementation and review throughput. Status: `parking-lot`
- **Plugin-contributed sidebar view registration at scale** — Enables extensibility and ecosystem growth. Status: `parking-lot`
- **Dual-pane + advanced layout presets** — Supports power-user file operations and custom workflows. Status: `parking-lot`

- **Bottom panel: Git-aware view**  
  Auto-detect Git repo presence; show branch, dirty state, recent commits, diff stats. Status: `parking-lot`

- **Directory Statistics & Analytics Panel**  
  Folder size, file-type breakdown, largest files, heatmaps, duplicate detection. Status: `parking-lot`

- **Directory Activity Monitor**  
  Displays FS events, file locks, and processes using files. Status: `parking-lot`

- **Automation / Scripting Panel**  
  File-based actions: batch rename, convert media, archive/unarchive, rules-based actions. Status: `parking-lot`

- **Bottom panel: Notifications & Log Stream**  
  File operation completion, errors, plugin messages, FS watcher output. Status: `parking-lot`

- **Bottom panel: Plugin/Extension Console**  
  Plugin logs, enable/disable toggles, extension-driven UI areas. Status: `parking-lot`

- **Trash/Recycle Bin Overview**  
  Shows space usage, recently deleted items, and quick-restore workflow. Status: `parking-lot`

---

## Intake Template (Add New Wishlist Items)

Copy this block for each new item:

```md
### [Feature Name]

- **Category**: Now | Next | Later
- **Problem**:
- **Desired UX Outcome**:
- **Dependencies**:
- **Risks**:
- **Acceptance Criteria**:
- **Status**: parking-lot
```

## Notes

- Keep this file idea-focused; detailed implementation plans should live in phase-specific planning docs.
- If an item becomes `planned`, link the related plan/issue next to it.
- Git-related items are deferred until Phase 1 foundation criteria are complete and explicitly reprioritized.
