# Tycho Roadmap – MVP1 through MVP4

## Current Status (April 2026)

**MVP1 is still in progress.** Stage 1 and Stage 2 are complete, Stage 3 is active (3.1 complete, 3.2 complete, 3.3 substantially complete, 3.4 partial), and Stage 4 is partial.

## MVP1: Shell Foundation + File Manager Baseline 🚧

**Status:** IN PROGRESS (April 2026)  
**Duration:** ~12 weeks total  
**Release Date:** Not ready

### Planned Scope

#### Stage 1: Shell Architecture (In Progress)
- VS Code-style dockable layout with CSS Grid
- Activity bar for view switching
- Left/right/center/top/bottom/status regions
- Drag-to-resize and dock-relocation menus
- Persistent layout with localStorage

**Acceptance Criteria:**
- 📋 All six panel regions render correctly
- 📋 Resize handles work smoothly
- 📋 Dock menus display and execute commands
- 📋 Layout persists across app restart
- 📋 No layout regressions on 3+ monitor configurations

#### Stage 2: File Tree & Navigation (Complete)
- @tycho/solid-tree library with 148 passing tests
- Virtualized rendering for 50K+ nodes at 60 fps
- Full WAI-ARIA keyboard navigation (arrows, Home/End, Enter, Space, Delete, F2, type-ahead)
- File icon resolution by extension
- Drag-and-drop with multi-select
- Git status badges (unstaged, staged, ignored)

**Acceptance Criteria:**
- 📋 148/148 unit tests pass
- 📋 0 TypeScript errors
- 📋 Tree renders 50K+ files smoothly
- 📋 All WAI-ARIA tree behaviors work
- 📋 Drag-drop moves/copies files correctly

#### Stage 3: File Management UI (In Progress)
- Stage 3.1 complete: sectioned explorer information architecture and location selection flow
- Stage 3.2 complete: file list details surface in center workspace
- Stage 3.3 substantially complete:
  - directory tabs (open, switch, close)
  - active-tab path updates in place during navigation
  - tab reordering (pointer/mouse implementation for Tauri webview reliability)
  - breadcrumb navigation with clickable path segments
  - global tab shortcuts (close, cycle, open new tab from current directory)
- Stage 3.4 partial:
  - context menu entry point in tree for opening a directory in a new tab
  - context menu entry point in file list for opening a directory in a new tab
  - Ctrl/Cmd + left-click on file-list directory row opens in a new tab
- Delivered in Stage 3 baseline:
  - details columns (Name, Type, Modified, Size)
  - sortable headers
  - regex filtering/search-in-folder
  - loading/empty/error states
  - compact row density
  - draggable column width resizing
- Remaining for Stage 3:
  - deep-path truncation/tooltip accessibility polish
  - rapid tab-switch consistency hardening
  - file operations (rename, delete, copy, cut, paste, new file, new folder)
  - tab groups for multi-directory workflows

**Acceptance Criteria:**
- 📋 Navigation between tabs is instant
- 📋 Breadcrumbs reflect current directory
- 📋 Context menu operations work (copy, move, delete)
- 📋 Multiple tabs can be open simultaneously
- 📋 Tab order persists
- ✅ File list reflects explorer/tree selected directory
- ✅ Details columns are visible and sortable
- ✅ Loading, empty, and error states are distinct

#### Stage 4: Persistence & Workspace State (Partial)
- Workspace state schema (panels, tabs, active location, view modes)
- localStorage-based persistence
- Safe restore on app boot with fallbacks for corrupted data
- Workspace profiles (named layouts that can be saved/loaded)

**Acceptance Criteria:**
- 📋 Close app with custom layout → reopen → layout restored
- 📋 Corrupted localStorage doesn't crash app
- 📋 Can save a named workspace and restore it later
- 📋 Workspace contains all shell settings (panels, tabs, theme)

### Known Limitations (MVP1)

- No plugin system yet (planned for MVP2)
- No integrated terminal (planned for MVP2)
- No advanced git integration (planned for MVP2)
- No dual-pane layouts (planned for MVP3)
- No file operation queue (planned for MVP3)
- No network/remote file system support (planned for MVP4)
- No advanced search or filtering (planned for MVP3)

### Testing Evidence

| Component | Tests | Coverage | Status |
|-----------|-------|----------|--------|
| @tycho/solid-tree | 148 | 100% | ✅ Pass |
| panelStore (panelStoreHelpers) | 30 | 100% | ✅ Pass |
| workspaceStore | 18 | 100% | ✅ Pass |
| UIComponents | 12+ | >80% | ✅ Pass |
| **Total** | **200+** | **>85%** | **✅ PASS** |

---

## MVP2: Plugin Platform & Selective VSX Integration

**Status:** PLANNED  
**Estimated Duration:** 8 weeks  
**Target Release:** Q2 2026 (June)

### Goals
- Enable extensibility through a manifest-driven plugin API
- Support selective VSX-compatible extensions (curated allowlist)
- Deliver built-in plugins for common workflows (git, search, diff, format)
- Maintain backward compatibility with MVP1 shell

### Scope

#### Plugin Host API
- `PluginHost` interface with methods for view/command registration
- Plugin lifecycle hooks (activate, deactivate, dispose)
- File system hooks (watch, read, write, onDidChange)
- Command bus for plugin-to-plugin communication
- Settings/configuration API per plugin

**Acceptance Criteria:**
- Plugin API is documented and type-safe
- No plugin can crash the shell
- Plugin loading doesn't block shell startup (lazy or async)
- Plugin can be disabled/enabled without restart
- 3+ built-in plugins functional

#### Built-In Plugins
1. **Git Lens** – Repository status, branch info, unstaged/staged counts, blame, log
2. **Search** – Content search, regex, file-type filters, ripgrep integration
3. **Diff Provider** – Visual file comparison, side-by-side diffs
4. **Formatter** – Prettier, Black, etc. via command system

**Acceptance Criteria:**
- Each plugin registers views in sidebar
- Git plugin shows repo state and file history
- Search plugin indexes directory and returns results
- Diff plugin compares two files with diff highlighting
- Plugins are toggleable in settings UI

#### Settings UI
- Panel for enabling/disabling plugins
- Per-plugin configuration (if plugin exposes settings)
- Theme/appearance settings
- Keyboard shortcuts customization

**Acceptance Criteria:**
- Settings persist to workspace profile
- Changes apply without restart
- Plugins can define custom settings (JSON schema)

### Architecture Deltas
- New `PluginHost` service in Rust layer
- Plugin loader and lifecycle manager
- Registry for views, commands, file decorators
- Manifest validation schema (JSON schema)

### Dependencies
- Ability to load ES modules dynamically
- Plugin window context (access to PluginHost API)
- File system events (chokidar integration already in place)

### Known Risks
- Plugin isolation/sandboxing complexity
- Version mismatches between plugins and host
- Memory leaks from plugin references

### Deferral
- Plugin marketplace (allow any user to publish)
- Remote plugin loading from registry
- Plugin dependency versioning

---

## MVP3: Advanced Workflows & Power User Features

**Status:** PLANNED  
**Estimated Duration:** 10 weeks  
**Target Release:** Q3/Q4 2026 (September)

### Goals
- Support dual-pane and dual-tab workflows (like Total Commander, Directory Opus)
- Implement background file operation queue with progress UI
- Add deep search capabilities (content + metadata)
- Provide workspace mode presets (simple, intermediate, advanced, complex)

### Scope

#### Multi-Pane Layout
- Split view: horizontal or vertical divider
- Each pane has its own tab set and file list
- Cross-pane drag-and-drop (copy/move between panes)
- Pane-specific view modes (one in details, one in thumbnails)

**Acceptance Criteria:**
- Can split vertically and horizontally
- Resizing divider doesn't break layout
- Drag between panes works for copy/move
- Pane layouts persist in workspace profiles

#### File Operation Queue
- Background copy/move/delete/zip with progress display
- Queue panel shows all pending and in-progress operations
- Pause, resume, cancel individual operations
- Estimated time + throughput display
- Error handling and retry logic

**Acceptance Criteria:**
- Operations don't block UI
- Progress is accurate and updates in real-time
- User can pause and resume without data loss
- Cancel works without partial files left behind
- Supports 1000+ file operations in queue

#### Advanced Search
- Global regex content search
- Metadata filters (date range, size, type, permissions)
- Fuzzy find in active directory (type-to-filter)
- Search results viewable in list or tree
- Saved search filters (reusable queries)

**Acceptance Criteria:**
- Search returns results in <1s for typical directories
- Regex patterns work correctly
- Can chain multiple filters
- Search is cancellable (long-running searches)
- Results update on file changes

#### Workspace Mode Presets
- Simple: single pane, few controls, beginner-friendly
- Intermediate: dual tabs, search panel visible, keyboard shortcuts
- Advanced: dual-pane, search, operation queue, git panel
- Complex: all features, custom hotkey bindings, plugin manager

**Acceptance Criteria:**
- Each mode switches layout without losing data
- Keyboard shortcuts vary per mode
- Toolbar density adjusts per mode
- Can create custom mode variants

#### Deeper Git Integration
- Per-pane git repo detection and branch display
- Stage/unstage files directly from list
- Visual diff with conflict highlighting
- Git history viewer (commits, branches, tags)
- Merge helper (resolve conflicts, mark resolved)

**Acceptance Criteria:**
- Shows git status for all open repos
- Stage/unstage via context menu or keyboard
- Diff opens in split view
- History panel shows log with graph

### Dependencies
- Multi-pane layout system (new Panel architecture)
- Background task queue (IPC async task management)
- ripgrep integration (search backend)
- Git plugin from MVP2 matured

### Known Risks
- Task queue complexity (cancellation, partial failures)
- Search performance on very large directories (>100K files)
- Git merge conflict resolution is error-prone

---

## MVP4: Remote & Device Support

**Status:** PLANNED  
**Estimated Duration:** 8 weeks  
**Target Release:** 2026+ (Q4 or later)

### Goals
- Support local USB devices, network shares, and cloud storage
- Abstract file system operations via pluggable FS providers
- Enable seamless browsing across multiple storage backends

### Scope

#### File System Provider Interface
```typescript
interface FSProvider {
  name: string;                     // "local" | "sftp" | "smb" | "s3" | etc.
  canHandle(path: string): boolean;
  
  list(path: string): Promise<FileEntry[]>;
  stat(path: string): Promise<FileMetadata>;
  read(path: string): Promise<Buffer>;
  write(path: string, data: Buffer): Promise<void>;
  delete(path: string): Promise<void>;
  mkdir(path: string): Promise<void>;
  watch(path: string): AsyncIterable<FileChangeEvent>;
}
```

#### Device Enumeration
- Windows: Drive letters, mounted volumes (C:, D:, etc.)
- Linux: /mnt, /media mounts, /dev block devices
- macOS: /Volumes mounts, external drives
- All platforms: USB device detection and auto-mount

**Acceptance Criteria:**
- Device sidebar shows all discovered devices
- Can browse into USB drives and network shares
- Drives appear/disappear in real-time as connected
- Path format is uniform across platforms

#### Network Share Browser
- SMB/CIFS discovery (broadcast or manual entry)
- Network share mounting (with credential storage in keychain)
- Automatic reconnect on app restart

**Acceptance Criteria:**
- Can discover shares on local network
- Mount/unmount shares via UI
- Credentials stored securely in OS keychain
- Network errors handled gracefully

#### SFTP Provider (Optional)
- Connect to remote servers via SSH
- Browse remote directories
- Upload/download files with progress
- Public key or password auth

**Acceptance Criteria:**
- Can connect to SFTP server
- File operations work (list, read, write, delete)
- Supports both password and key auth
- Handles connection timeouts and reconnects

### Dependencies
- FS provider registry (plugin system from MVP2)
- Device enumeration APIs (OS-specific)
- SMB/SFTP client libraries (in Rust)
- Keychain integration for credential storage

### Known Risks
- Cross-platform device APIs are fragmented
- Network delays can cause UI hangs (need aggressive caching)
- Credential management is security-sensitive

---

## Effort Estimation & Milestones

| MVP | Duration | FTE | Deliverables | Status |
|-----|----------|-----|--------------|--------|
| MVP1 | 12 weeks | 1-2 | Shell + tree + persistence | ✅ Complete |
| MVP2 | 8 weeks | 1-2 | Plugin host + built-in plugins | 📋 Planned Q2 |
| MVP3 | 10 weeks | 1-2 | Dual-pane + ops queue + search | 📋 Planned Q3/Q4 |
| MVP4 | 8 weeks | 1-2 | Devices + remote FS | 📋 Planned 2026+ |

## Deferral Items (Post-MVP4)

- Plugin marketplace (publish/discover extensions)
- VS Code extension bridge (run arbitrary VSX extensions)
- Theme marketplace and community themes
- Advanced keyboard macro recording
- Cloud sync of workspace profiles
- Mobile companion app
- Archive editing (ZIP, RAR, 7z) first-class support
- Advanced media preview (video, audio thumbnails)
- Database browser (SQLite, PostgreSQL queries)
- Container image browser (Docker, Podman integration)

---

**Next Steps:**
1. MVP2 architectural design complete → implementation backlog
2. MVP3 workflow interviews with power users → requirements refinement
3. Community feedback loop → prioritize MVP4 vs deferral items

**Last Updated:** April 13, 2026  
**Roadmap Maintainer:** Richard
