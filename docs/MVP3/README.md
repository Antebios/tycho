# MVP3: Advanced Workflows & Power User Features

**Status:** 📋 PLANNED  
**Estimated Timeline:** 10 weeks (Q3/Q4 2026)  
**Entry Criteria:** MVP2 complete ✅

## Goals

1. **Support dual-pane workflows** (like Total Commander, Directory Opus)
2. **Implement background file operation queue** with progress UI
3. **Add advanced search** (content + metadata filters)
4. **Provide workspace mode presets** (simple/intermediate/advanced/complex)
5. **Deepen git integration** (merge helpers, interactive staging)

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
Extends MVP2's basic git status to advanced workflows.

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

## Dependencies

- **MVP2 complete** (plugin system ready)
- **Multi-pane layout system** (new Panel architecture)
- **Background task queue** (IPC async management)
- **ripgrep integration** (search backend)
- **Git plugin matured** (from MVP2)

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

## Acceptance Metrics

- Performance: Dual-pane layout renders at 60 fps
- Search: Results returned in <1s (typical directory)
- Operations: 1000+ files queued without slowdown
- Git: Merge conflicts resolved without data loss
- Usability: Power users find advanced mode familiar (vs Total Commander)

---

**MVP3 is the power-user release. MVP4 expands to network and remote file systems.**

**Next:** [MVP4 – Devices & Remote Access](../MVP4/README.md)
