# MVP4: Advanced Workflows & Power User Features

**Status:** 📋 PLANNED  
**Estimated Timeline:** 10 weeks (Q3/Q4 2026)  
**Entry Criteria:** MVP3 complete; not met yet

## Goals

1. **Support dual-pane workflows** (like Total Commander, Directory Opus)
2. **Implement background file operation queue** with progress UI
3. **Add advanced search** (content + metadata filters)
4. **Provide workspace mode presets** (simple/intermediate/advanced/complex)
5. **Deepen git integration** (merge helpers, interactive staging)
6. **Add power-user comparison/verification tools** (folder compare/sync,
   duplicate finder, checksum verification, flat/branch view)

## Scope

### Multi-Pane Layout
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
- Progress display per operation (bytes/eta/throughput)
- Pause, resume, cancel buttons
- Queue visualization (pending + in-progress)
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
- User can pause and resume without data loss
- Cancel works without leaving partial files
- Supports large file counts (1000+) without performance issues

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
