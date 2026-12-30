# MVP4: Advanced Workflows & Power User Features

**Status:** 📋 PLANNED  
**Entry Criteria:** MVP3 complete; not met yet

## Goals

1. **Support dual-pane workflows** (like Total Commander, Directory Opus)
2. **Implement background file operation queue** with progress UI
3. **Add advanced search** (content + metadata filters)
4. **Provide workspace mode presets** (simple/intermediate/advanced/complex)
5. **Deepen git integration** (merge helpers, interactive staging)
6. **Add power-user comparison/verification tools** (folder compare/sync,
   duplicate finder, checksum verification, flat/branch view)
7. **Add tag-based organization** in the Explorer panel, complementing the
   editable Libraries shipped in MVP2

## Scope

### Multi-Pane Layout

**Delivered early.** Keep these as regression criteria for later workflows:

- Horizontal or vertical split with draggable divider
- Each pane has independent tab set and file list
- Cross-pane drag-and-drop (copy/move between panes)
- Pane-specific view modes and sorts

**Acceptance Criteria:**
- Can split vertically and horizontally
- Resizing divider is smooth and responsive
- Drag from left pane to right pane copies/moves files
- Pane configuration persists in workspace profiles

### File Operation Queue
Background task queue for copy/move/delete/zip operations.

**Features:**
- A dedicated **File Operations** grouping in the bottom panel, distinct from
  terminal sessions and the completed activity history. It presents pending,
  running, paused, completed, and failed work in a single operational view.
- Progress display per operation (bytes/eta/throughput)
- Pause, resume, cancel buttons
- Queue visualization (pending + in-progress), including operation type,
  source/destination summary, item count, and current progress
- Path-aware scheduling: when an operation conflicts with paths held by an
  active operation, it remains queued until the earlier operation completes,
  fails, or is cancelled. Independent operations may run according to the
  worker/concurrency policy selected during implementation.
- Error handling and retry logic
- Support for 1000+ file operations

**Architecture:**
- New `fileOpsQueue` store for pending tasks
- Rust backend spawns workers for I/O
- Events sent back to UI for progress updates
- Integration with FileTree/FileListView refresh

**Acceptance Criteria:**
- Operations don't block UI
- Progress is accurate and updates in real-time
- Large copy/move operations report meaningful per-operation progress in the
  bottom-panel queue, not only a transient toast or aggregate item count
- Conflicting requested operations are visibly queued with an explanation;
  they do not race the active filesystem mutation or disappear
- User can pause and resume without data loss
- Cancel works without leaving partial files
- Supports large file counts (1000+) without performance issues

### File Lister Metadata, Sorting, and View Controls
MVP2 provides configurable Created, Accessed, and Attributes columns, basic
sorting, resizable columns, and multiple view modes. This follow-up extends the
lister without forcing every platform into a misleading lowest-common-
denominator permission model.

**Features:**
- An optional **Permissions** column whose value is meaningful for the running
  platform: a Windows permission/ACL summary on Windows, POSIX mode bits on
  Linux, and macOS permissions/ACL summary on macOS. It is display-only unless
  a later, separately designed permission-editing feature is approved.
- Permissions joins the existing user-configurable metadata columns. Visibility
  and order are saved per workspace profile; unavailable or unresolved values
  have an explicit neutral state instead of fabricated data.
- A clear, pane-local control surface for sorting: selected sort key,
  ascending/descending direction, and any later grouping behavior are visible
  and keyboard accessible. The same state is reflected in the active column
  header where applicable.
- A discoverable pane-local view control for List, Tree, Icon, and Grid modes,
  plus relevant layout choices such as density, column selection, and reset to
  profile defaults. It must work consistently for both panes.

**Acceptance Criteria:**
- Permission values are platform-native, accurately labelled, and covered by
  platform-targeted tests; a Windows ACL is never shown as POSIX bits, nor the
  reverse.
- A user can show, hide, and order the Permissions and other metadata columns,
  and the configuration restores with its workspace profile.
- Sorting and view controls communicate the current state without relying on
  hidden gestures, and are operable with pointer and keyboard input.
- Rendering and sorting large directories remains responsive; permission
  lookup must not introduce unbounded per-row blocking I/O.

### Explorer Navigation UX Redesign
The current Home/Favorites/Tree/Recent foundation is functional, but its visual
hierarchy and navigation flow need a deliberate design pass rather than another
isolated control addition.

**Discovery and design goals:**
- Study common navigation tasks—jumping to a known folder, moving through a
  deep hierarchy, returning to recent locations, and managing favorites—in
  both single- and split-pane workflows.
- Prototype and validate information hierarchy, section behavior, focus and
  selection treatment, keyboard traversal, empty states, and compact layouts.
- Preserve the existing Home, Favorites, Tree, Recent, breadcrumb, tab-history,
  and hotlist capabilities unless a documented replacement demonstrably
  improves the workflow.

**Acceptance Criteria:**
- The selected location, keyboard focus, expanded tree state, and active pane
  are unambiguous at all times.
- Core destinations are reachable efficiently with both pointer and keyboard.
- The redesigned panel remains usable at narrow widths and retains accessible
  names, focus order, and screen-reader semantics.
- Usability decisions are captured in implementation notes and regression
  tests before replacing the current navigation UI.

### Tags in the Explorer Panel (Planned)
Libraries (shipped in MVP2, ADR-014) answer "collect these specific things
together". Tags answer the other half: "mark this thing so I can find it from
anywhere, under more than one label at a time". A file belongs to exactly one
folder but can carry many tags, which is what makes tags worth building
separately from Libraries rather than as a variation of them.

**Model:**
- A tag is `{ id, name, color? }`. Names are unique, case-insensitive, and
  renaming a tag keeps its id so persisted references stay valid.
- Tag assignment is a many-to-many relation between a tag id and an absolute
  path. Files *and* folders can be tagged.
- Tagging never moves, copies, or modifies the file itself.

**Explorer panel surface:**
- A `Tags` section in the Explorer sidebar, `source: "workspace"` under
  ADR-016, listing every tag with its color swatch and match count.
- Each tag is a leaf node addressed by the virtual path `tycho://tag/<id>`,
  mirroring the `tycho://library/<id>` pattern Libraries already established.
  Opening one lists every tagged path through the same explicit-path listing
  command Libraries uses (`list_paths`).
- Section-header "+" creates a tag; the row context menu renames, recolors, and
  deletes it. Deleting a tag removes the assignments, never the files.
- Multi-tag views (`tycho://tag/a+b`, intersection) are a follow-up, not part of
  the first pass.

**File list surface:**
- A `Tags` column, off by default, joining the configurable metadata columns.
- Row context menu → `Tags ▸` with checkable tag entries plus `New Tag…`,
  applying to the whole current selection.
- Tag chips rendered inline on the row when the column is enabled.
- Advanced Search gains a `tag:` filter that composes with the existing name,
  content, size, and date filters.

**Storage strategy (decision required before implementation):**
- *Sidecar store (recommended default).* One workspace-scoped index owned by
  Tycho. Portable across Windows/Linux/macOS, fast to query, and the only
  option that can list every file carrying a tag without walking the disk.
  Cost: tags do not follow a file that is moved by another application, so the
  index needs pruning and, ideally, a filesystem watcher.
- *Native metadata.* NTFS alternate data streams on Windows, extended
  attributes (`user.xdg.tags`) on Linux, and Finder tags (`com.apple.metadata`)
  on macOS. Tags survive moves and interoperate with the OS, but the semantics
  differ per platform, several filesystems (FAT/exFAT, many network shares)
  drop them silently, and enumerating "everything tagged X" still requires a
  scan or an OS index.
- *Hybrid.* Sidecar index as the source of truth for enumeration, with an
  opt-in write-through to native metadata for interoperability.
- Whichever is chosen, the workspace snapshot must version the tag store the
  same way `WORKSPACE_STATE_VERSION` versions Libraries, with a migration.

**Relationship to Libraries:**
- Libraries are ordered, explicit, and hand-curated; tags are unordered,
  implicit, and query-driven. A library can hold a folder and mean "this whole
  subtree"; a tag on a folder means only that folder is tagged.
- Both are virtual leaf locations backed by an explicit path set, so they share
  the `tycho://` addressing scheme, the `list_paths` backend command, and the
  "members are never moved or copied" guarantee.
- A useful bridge, once both exist: "Add all files with tag X to library Y".

**Acceptance Criteria:**
- Creating, renaming, recoloring, and deleting a tag updates the Explorer
  section and every open file list without a reload.
- A file can carry multiple tags; opening a tag lists every path assigned to it
  across all drives that were indexed.
- Tag assignments survive app restart and travel with workspace profiles.
- Deleting a tag or removing an assignment never touches the file on disk.
- Paths that no longer exist are skipped in a tag view rather than erroring.

**Open questions:**
- Is the tag store workspace-scoped or machine-global? (Libraries are
  workspace-scoped; tags arguably should be global.)
- Do tags apply to paths on remote providers introduced in MVP5?
- Is there a size ceiling at which the sidecar index must move from
  localStorage to SQLite (see the ADR-005 reconsideration candidate)?

### Advanced Search
Global regex content search with metadata filters.

**Features:**
- Regex patterns (case-sensitive, whole word, etc.)
- File name filters (glob patterns)
- Size range filters (> 1MB, < 100MB)
- Date range filters (modified before/after)
- Permission filters (readonly, executable)
- Search results in sidebar view
- Saved search queries (reusable)
- Search cancellation (long-running)

**Architecture:**
- ripgrep backend for content search
- File metadata cache for fast filtering
- Results stored in temporary view

**Acceptance Criteria:**
- Returns results in <1s for typical directories
- Regex patterns work correctly
- Can chain multiple filters
- Results update on file changes
- Search cancels gracefully

### Workspace Modes
Presets that adjust UI density and available features.

| Mode | Shell Density | Features | Target Users |
|------|---------------|----------|--------------|
| Simple | Minimal | Single pane, search disabled | Beginners |
| Intermediate | Medium | Single pane, search + git | Regular users |
| Advanced | High | Dual pane, search, operations queue, git | Power users |
| Complex | Max | All features, hotkey editor, plugin manager | Experts |

**Acceptance Criteria:**
- Switching modes preserves open files (no data loss)
- Keyboard shortcuts vary per mode
- Toolbar density adjusts per mode
- Can create custom mode variants
- Mode preference saved per workspace

### Deeper Git Integration
Extends MVP3's basic git status to advanced workflows.

**Features:**
- Per-pane repo detection and branch display
- Interactive staging (stage/unstage individual files, hunks)
- Visual diff with conflict highlighting
- Merge helper (resolve conflicts, mark resolved)
- Git history viewer (commits, branches, tags, graph)
- Stash manager

**Acceptance Criteria:**
- Shows git status for all open repos
- Stage/unstage via context menu or hotkey
- Diff opens in split view with syntax highlighting
- Merge conflicts are visually distinct
- History graph shows branching

### Folder Compare & Synchronize
Natural fit once dual-pane exists (mirrors Directory Opus's folder
compare and Total Commander's Synchronize Dirs).

**Features:**
- Compare two folders (typically the two open panes) and highlight
  differences: files only on the left, only on the right, newer on
  left/right, identical, and content-different.
- One-click sync actions per difference (copy left→right, right→left,
  delete orphan, skip), plus a "sync all" with per-category rules.
- Recursive comparison with a configurable depth/exclude-pattern list.
- Runs through the File Operation Queue (above) so large sync jobs get
  the same progress/pause/cancel treatment as any other bulk operation.

**Acceptance Criteria:**
- Comparing two folders correctly categorizes every file/subfolder
- Sync actions execute correctly in both directions
- Large folder trees don't block the UI during comparison
- Sync operations appear in the File Operation Queue with progress

### Duplicate File Finder
Content-hash based, pairs naturally with the background operation queue
for progress reporting on large scans.

**Features:**
- Scan a folder (or the whole workspace) for duplicate files by content
  hash (not just name/size), with configurable scope and file-type filters.
- Results grouped by duplicate set, with per-set actions: keep newest/
  oldest, keep one and delete rest, move duplicates to a review folder.
- Scan runs as a queued background task with progress and cancellation.

**Acceptance Criteria:**
- Correctly identifies true content duplicates (not false positives from
  name/size alone)
- Scanning large trees doesn't block the UI and is cancellable
- Bulk resolution actions (keep-one, move-to-review) work correctly and
  are undoable where the underlying delete/move already supports undo

### Checksum/Hash Calculation & Verification
Common Total Commander/Directory Opus utility.

**Features:**
- Compute MD5/SHA-1/SHA-256 (at minimum) for a file or selection.
- Verify a file against a provided hash or a sidecar checksum file
  (e.g. `.sha256`/`.md5` format compatibility).
- Batch checksum generation for a folder, output to a checksum file.
- Runs through the File Operation Queue for large batches.

**Acceptance Criteria:**
- Computed hashes match standard tool output (verified against `sha256sum`
  equivalent) for at least MD5 and SHA-256
- Verification correctly reports match/mismatch
- Batch generation produces a checksum file readable by standard tools

### Flat/Branch View
Directory Opus's "Flat View" / Total Commander's "Branch View" — show all
files in a subtree flattened into a single list. Pairs naturally with
Advanced Search (MVP1).

**Features:**
- Toggle a directory view to show every file in the current directory and
  all subdirectories as one flat list, with a column indicating each
  file's original relative path.
- Sortable/filterable exactly like a normal file-list view (reuses
  existing list rendering, sort, and multi-select).
- Works as an alternate rendering of Advanced Search results too, not just
  plain directory browsing.

**Acceptance Criteria:**
- Flat view correctly lists all files in a subtree with accurate relative
  paths
- Sorting, filtering, and multi-select all work identically to normal
  directory view
- Toggling flat view on/off is fast even for large subtrees

## Dependencies

- **MVP3 complete** (plugin system ready)
- **Multi-pane layout system** (new Panel architecture)
- **Background task queue** (IPC async management)
- **ripgrep integration** (search backend)
- **Git plugin matured** (from MVP3)

## Known Risks

### Risk: Task Queue Complexity
Cancellation, partial failures, and retry logic are error-prone.  
**Mitigation:** Extensive testing; atomic operations (all-or-nothing per file).

### Risk: Search Performance
Very large directories (>100K files) might be slow.  
**Mitigation:** Implement index caching; allow user to set search scope.

### Risk: Git Merge Conflicts
Resolving conflicts in UI is complex; edge cases are many.  
**Mitigation:** Start with simple conflict markers; expert mode for advanced resolution.

### Risk: Duplicate Finder False Positives/Negatives
Hash collisions are effectively impossible with SHA-256, but partial-hash
optimizations (hashing only the first N bytes for a fast pre-filter) can
misclassify files if not paired with a full-content verification pass.  
**Mitigation:** Use partial hashing only as a pre-filter; always confirm
true duplicates with a full-content hash before offering delete actions.

### Risk: Folder Sync Data Loss
Bidirectional sync actions (especially "sync all") risk unintended
deletion/overwrite if directionality or conflict rules are misconfigured.  
**Mitigation:** Default to a dry-run/preview step before any destructive
sync action; integrate with the MVP2 undo/redo stack and activity history
wherever the underlying operation supports it.

## Acceptance Metrics

- Performance: Dual-pane layout renders at 60 fps
- Search: Results returned in <1s (typical directory)
- Operations: 1000+ files queued without slowdown
- Git: Merge conflicts resolved without data loss
- Usability: Power users find advanced mode familiar (vs Total Commander)

---

**MVP4 is the power-user release. MVP5 expands to network and remote file systems.**

**Next:** [MVP5 – Devices & Remote Access](../MVP5/README.md)
