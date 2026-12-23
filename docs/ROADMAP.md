# Tycho Roadmap – MVP1 through MVP5

## Current Status (October 2026)

**MVP1 and MVP2 are complete.** See `docs/STATUS.md` for the authoritative
day-to-day status. The standalone post-MVP2 **Saved Tab Groups** enhancement is
implemented: named profile-scoped groups can be saved from and restored into
either pane, with Add/Replace modes and session-only reopen history. Its
contract is ADR-025 in `docs/DECISIONS.md`. This does not start the planned
executable MVP3 plugin platform.

## MVP1: Shell Foundation + File Manager Baseline ✅

**Status:** COMPLETE (July 2026)  
**Duration:** ~12 weeks total  
**Release Date:** Delivered

### Planned Scope

#### Stage 1: Shell Architecture (Complete)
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
- ✅ Drag-drop moves/copies files correctly within and across split panes

#### Stage 3: File Management UI (Complete)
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
  - saved tab groups for multi-directory workflows (completed September 2026)

**Acceptance Criteria:**
- 📋 Navigation between tabs is instant
- 📋 Breadcrumbs reflect current directory
- 📋 Context menu operations work (copy, move, delete)
- 📋 Multiple tabs can be open simultaneously
- 📋 Tab order persists
- ✅ File list reflects explorer/tree selected directory
- ✅ Details columns are visible and sortable
- ✅ Loading, empty, and error states are distinct

#### Stage 4: Persistence & Workspace State (Complete)
- Workspace state schema (panels, tabs, active location, view modes)
- localStorage-based persistence
- Safe restore on app boot with fallbacks for corrupted data
- Workspace profiles (named layouts that can be saved/loaded)

**Acceptance Criteria:**
- 📋 Close app with custom layout → reopen → layout restored
- 📋 Corrupted localStorage doesn't crash app
- 📋 Can save a named workspace and restore it later
- 📋 Workspace contains all shell settings (panels, tabs, theme)

### Known Limitations (MVP1) — addressed in MVP2

- No plugin system yet (planned for MVP3)
- No integrated terminal (planned for MVP2 — see below)
- No functional File/Edit/Selection/View/Go menu bar (planned for MVP2 — see below)
- No advanced git integration (planned for MVP3)
- No dual-pane layouts (planned for MVP4)
- No file operation queue (planned for MVP4)
- No network/remote file system support (planned for MVP5)
- No advanced search or filtering beyond the current Advanced Search side panel (further work planned for MVP4)

### Testing Evidence

| Component | Tests | Coverage | Status |
|-----------|-------|----------|--------|
| @tycho/solid-tree | 148 | 100% | ✅ Pass |
| panelStore (panelStoreHelpers) | 30 | 100% | ✅ Pass |
| workspaceStore | 18 | 100% | ✅ Pass |
| UIComponents | 12+ | >80% | ✅ Pass |
| **Total** | **200+** | **>85%** | **✅ PASS** |

---

## MVP2: Base File Manager Hardening ✅

**Status:** COMPLETE (all 11 phases; see `docs/MVP2/README.md`)\
**Duration:** ~8 weeks (est.)  
**Release Date:** Delivered

### Goals
- Turn the MVP1 shell into a genuinely usable, polished daily-driver file manager before investing in the MVP3 plugin platform.
- Close functional gaps that MVP1 left as decorative/stub UI (menu bar, terminal panel).
- Raise the baseline UX quality (confirmations, alerts, settings, metadata, side-panel navigation) to match expectations set by mature file managers (Explorer, Finder, Nautilus, Directory Opus).

See `docs/MVP2/README.md` for full scope, acceptance criteria, architecture deltas, and risks.

### Scope (summary)
- Functional File/Edit/Selection/View/Go menu bar with real commands
- Real integrated terminal panel (pty-backed, not a placeholder)
- Consistent, non-blocking UX for copy/move/delete/rename operations (progress, undo, conflict resolution)
- Activity history/notification center with configurable retention and undo-from-history
- Customizable activity bar (left gutter): hide/unhide, reorder, change icon
- Main toolbar with common actions, user-configurable via Settings
- Workspace profile management UX improvements, VS Code-style (create/rename/duplicate/delete/export/import profiles, clearer switcher)
- Basic per-profile user settings framework (theme, density, shortcuts — foundation for MVP3 Settings UI)
- File/folder metadata/properties panel
- Explorer side panel sections (Home, Favorites/Bookmarks, directory tree, recent locations)
- Richer, configurable status bar/footer (selection summary, disk space, sort/view indicators, background activity, minimal git branch info)
- Fix file tree expand/collapse reliability bug
- General UI/UX polish pass (accessibility, empty/error states, iconography, keyboard shortcuts)
- Soft-delete (move to OS trash/recycle bin) instead of permanent delete by default
- Command palette for discoverability of actions/shortcuts

**Acceptance Criteria:**
- 📋 File/Edit/Selection/View/Go menus open real dropdowns with working commands
- 📋 Terminal panel opens a real shell session scoped to the current directory
- 📋 Destructive actions (delete, overwrite) get non-blocking confirmations with clear undo where possible
- 📋 Long-running file operations show progress and don't freeze the UI
- 📋 Every file activity is recorded in a persistent, user-configurable-retention history list, with undo available directly from history entries
- 📋 Activity bar entries can be hidden/unhidden, reordered, and given a different icon, persisted per profile
- 📋 A main toolbar exists with common actions and is user-configurable
- 📋 Users can create, rename, duplicate, delete, export, and import workspace profiles from the UI
- 📋 A settings panel exists and persists preferences per profile
- 📋 Selecting a file/folder can show a metadata/properties panel (size, dates, permissions, item counts)
- 📋 Explorer side panel has distinct, working Home/Favorites/Tree/Recent sections
- 📋 Status bar shows richer, configurable information (selection summary, disk space, sort/view, background activity, minimal git info)
- 📋 File tree expand/collapse works reliably with regression test coverage
- 📋 Deleted files go to OS trash by default; permanent delete requires explicit action
- 📋 A command palette (keyboard-driven) can find and run available commands

### Known Risks
- Terminal/pty integration is new territory for the Rust/Tauri side — needs a pty crate and process lifecycle management (spawn, resize, kill on tab/panel close).
- Settings framework must be designed to not require rework when the MVP3 Settings UI (plugin-aware) lands.
- The file tree expand/collapse bug is not yet root-caused; scope is unknown until investigated.
- Scope creep — this milestone touches almost every part of the shell UI; needs firm prioritization to stay near 8 weeks.

### Deferral
- Plugin-aware settings (JSON-schema per-plugin config) — deferred to MVP3
- Advanced git integration in metadata/side panels — deferred to MVP4
- Archive (zip/7z) browsing and editing — deferred to Post-MVP5 backlog
- Settings module UX redesign — active follow-up after MVP2 Phase 11. The
  first shell slice groups category navigation, adds category search, and
  collapses the desktop sidebar into a horizontal rail at narrow window sizes
  without changing profile-owned settings. Follow with information-density and
  workflow improvements for Appearance and Extensions, then apply the model to
  the remaining categories and complete targeted regression coverage.
- Native startup splash screen — **implemented** and accepted on Windows and
  Linux (macOS open; see `docs/PLANS/STARTUP-SPLASH-SCREEN.md`). Original
  scope: show a small branded native window while the main webview and critical workspace
  state initialize, then reveal the main window and close the splash through a
  defined readiness handoff. It must remain accessible, never wait on
  non-critical work such as extension discovery, and have a timeout/failure
  path that still exposes the main window rather than trapping users at launch.

---

## MVP3: Lua-First Plugin Platform & Selective VSX Integration

**Status:** FOUNDATION IN PROGRESS (selected September 10, 2026)
**Estimated Duration:** 8 weeks
**Target Release:** Q2 2026 (June)

### Goals
- Enable native customization through a versioned Lua 5.4 API
- Isolate shareable Lua in a supervised helper behind Rust capabilities
- Normalize command and UI contributions across app, Lua, and compatible VSIX adapters
- Support selective VSX-compatible web extensions through a curated allowlist
- Deliver built-in plugins for common workflows (git, search, diff, format)
- Maintain backward compatibility with MVP1 shell

### Scope

#### Plugin Host API
- Rust capability kernel and normalized contribution broker
- `tycho-lua-host` lifecycle, watchdog, restart, and revocation
- Versioned Lua namespaces for commands, toolbar, selection, workspace, and
  later gated filesystem/process operations
- Compatible VSIX adapter with an explicit tested API matrix
- Plugin lifecycle hooks (activate, deactivate, dispose)
- Plugin-facing file system hooks (watch, read, write, onDidChange); these are
  separate from the app-owned visible-lister invalidation in ADR-021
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
   - [CompareCraft integration](PLANS/COMPARECRAFT-INTEGRATION.md) supplies
     the app-owned engine foundation. The provider and visual workbench
     remain separate from the initial read-only text IPC.
4. **Formatter** – Prettier, Black, etc. via command system
5. **Preview Provider** – Generalizes MVP2's hardcoded image/text/markdown preview pane into a plugin-registrable interface (adds PDF, code-diff-aware, and other custom viewers)
6. **Archive Browser** – Browse `.zip`/`.7z`/`.tar(.gz)` archives as virtual folders; extract and add-to-archive commands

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
- Keyboard shortcuts customization: delivered early as Alpha UX R15
  ([Keybinding Service](PLANS/KEYBINDING-SERVICE.md); ADR-030), implemented
  November 26, 2026 with the VS Code and Commander keymaps and per-profile
  rebinding. Windows and Linux acceptance passed December 21, 2026.
- Extensions as an Activity Bar module (Alpha UX R16, deferred here
  November 5, 2026)
- Quick Look and a Git row-decoration slot (Alpha UX R18, deferred to the
  Preview Provider and Git plugin work; file nesting and compact folders go
  to MVP4)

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

### Blocking macOS Release Acceptance (ADR-027, September 28, 2026)

Toolbar Phase 4 closes on recorded Windows and Linux native release-app
acceptance. That does **not** authorize an MVP3 macOS release: the following
checks must pass on a real Mac before shipping it.

- [ ] Compile the disposable process probe for macOS and run focused production
  runner tests, including bounded separate capture, truncation, direct launch,
  cancellation, and process-group descendant cleanup.
- [ ] Run a macOS release app with an isolated profile and the native helper.
  Record argv/list expansion (empty, quoted, spaced, Unicode, trailing
  backslash), canonical cwd, non-zero exit, timeout, cancellation, discarded
  oversized output responsiveness, and process-group descendant exit.
- [ ] Run the three-depth toolbar VoiceOver matrix for names, expanded state,
  unavailable reason, separator skip, arrow/Home/End traversal, Escape, and
  focus return. Record macOS version, webview, app/helper build, and results.

No Windows/Linux result or portable test substitutes for these Mac results.
Keep this release gate open until they are recorded and pass.

### Known Risks
- Plugin isolation/sandboxing complexity
- Version mismatches between plugins and host
- Memory leaks from plugin references

### Deferral
- Plugin marketplace (allow any user to publish)
- Remote plugin loading from registry
- Plugin dependency versioning

---

## MVP4: Advanced Workflows & Power User Features

**Status:** PLANNED  
**Estimated Duration:** 10 weeks  
**Target Release:** Q3/Q4 2026 (September)

### Goals
- Support dual-pane and dual-tab workflows (like Total Commander, Directory Opus)
- Implement background file operation queue with progress UI
- Refine explorer navigation and file-lister sorting/view controls through
  focused UX discovery and implementation work
- Add deep search capabilities (content + metadata)
- Provide workspace mode presets (simple, intermediate, advanced, complex)
- Add power-user comparison/verification tools (folder compare/sync, duplicate finder, checksum verification, flat/branch view)

See `docs/MVP4/README.md` for full detail on all scope items below.

### Scope

#### Multi-Pane Layout
- Split view: horizontal or vertical divider
- Each pane has its own tab set and file list
- Cross-pane drag-and-drop (copy/move between panes)
- Pane-specific view modes (one in details, one in thumbnails); the Thumbnail
  view mode itself shipped October 12, 2026 as a File Lister enhancement

**Acceptance Criteria:**
- Can split vertically and horizontally
- Resizing divider doesn't break layout
- Drag between panes works for copy/move
- Pane layouts persist in workspace profiles

#### File Operation Queue
- Background copy/move/delete/zip with progress display
- Queue panel shows all pending and in-progress operations
- Queue appears as a dedicated **File Operations** grouping in the bottom
  panel, separate from terminal sessions and activity history
- Conflicting operations wait in order when an earlier operation holds the
  required source or destination path, rather than failing or racing
- Pause, resume, cancel individual operations
- Estimated time + throughput display
- Error handling and retry logic

**Acceptance Criteria:**
- Operations don't block UI
- Progress is accurate and updates in real-time
- User can pause and resume without data loss
- Cancel works without partial files left behind
- Supports 1000+ file operations in queue

#### File Lister and Explorer UX Refinements
- The first standalone File Lister presentation refinement was implemented on
  August 12, 2026. It restores the selected concepts' mode-specific hierarchy:
  compact Clean capsules, Balanced's adaptive command bar, section-owned sort
  actions in Section Focus, and a true collapsible Inspector side rail. It
  preserves ADR-018's completed shared state/command architecture and does not
  reopen the retired MVP2 implementation ledger. Linux Chromium behavior and
  visual inspection are complete. The four Edge/Windows layout baselines
  were refreshed on Windows August 25 and again October 12 (Thumbs button).
- Additional File Lister enhancements remain separate future efforts. Define
  their goals, interaction contract, acceptance evidence, and scope in a new
  plan rather than extending ADR-018 or this presentation-only refinement.
- Platform-appropriate permissions column, optional per profile, alongside
  other user-configurable file metadata columns
- Privileged filesystem operations for locations the desktop user cannot
  modify. The application remains unprivileged; a clearly labelled,
  user-confirmed operation must use a narrowly scoped platform authorization
  helper. On Linux this should integrate with Polkit rather than run Tycho as
  root or collect/cache a `sudo` password in the webview.
- Elevated operations must validate the requested paths and operation kind,
  show the exact affected paths before authorization, use a short-lived
  authorization context, and return structured success/error results. The UI
  must visibly distinguish normal from privileged operations and never treat
  a successful terminal `sudo` command as elevation for file-manager actions.
- A redesigned explorer-navigation experience, based on usability research and
  concrete interaction prototypes rather than incremental styling alone
- Improved sorting and view controls that make the active order, direction,
  grouping, and display mode easy to discover and change from a file pane

#### Tags in the Explorer Panel
- A workspace-owned `Tags` section in the Explorer sidebar; each tag is a leaf
  virtual location `tycho://tag/<id>`, mirroring the `tycho://library/<id>`
  pattern that editable Libraries established in MVP2 (ADR-014)
- Many-to-many: one file can carry several tags, and tagging never moves,
  copies, or modifies the file
- Tag assignment from the file-list context menu across a whole selection, an
  optional `Tags` metadata column, and a `tag:` filter in Advanced Search
- Storage strategy is an open decision: a portable Tycho-owned sidecar index
  (recommended default) versus native metadata (NTFS alternate data streams,
  Linux extended attributes, macOS Finder tags) versus a hybrid that indexes
  locally and optionally writes through for interoperability
- Full specification and open questions: [MVP4 → Tags in the Explorer Panel](MVP4/README.md)

**Acceptance Criteria:**
- Tag create/rename/recolor/delete updates the sidebar and open file lists live
- Opening a tag lists every assigned path; missing paths are skipped, not errors
- Assignments persist across restart and travel with workspace profiles
- Deleting a tag or an assignment never touches the file on disk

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

#### Folder Compare, Duplicate Finder, Checksums, and Flat View
- Folder compare/synchronize between panes with per-difference sync actions.
  A one-level Compare Folders, Compare Files, and Copy newer arrived early
  with the Alpha UX R22 [Pane Action Bar](PLANS/PANE-ACTION-BAR.md)
  (November 26, 2026; accepted on Windows and Linux December 21). Recursion and Synchronize wait
  for the File Operation Queue.
- Content-hash-based duplicate file finder with bulk resolution actions
- MD5/SHA checksum calculation and verification (single, batch, and sidecar-file compatible)
- Flat/branch view: flatten a subtree into one sortable/filterable list, usable with Advanced Search results too

**Acceptance Criteria:**
- Folder compare correctly categorizes every file/subfolder and sync actions work bidirectionally
- Duplicate finder uses full content-hash verification (not just name/size)
- Checksums match standard tool output and batch verification works
- Flat view lists an entire subtree accurately with working sort/filter/multi-select

### Dependencies
- Multi-pane layout system (new Panel architecture)
- Background task queue (IPC async task management)
- ripgrep integration (search backend)
- Git plugin from MVP3 matured

### Known Risks
- Task queue complexity (cancellation, partial failures)
- Search performance on very large directories (>100K files)
- Git merge conflict resolution is error-prone

---

## MVP5: Remote & Device Support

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
- FS provider registry (plugin system from MVP3)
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
| MVP2 | 8 weeks | 1-2 | Menu bar, terminal, settings, metadata, side panel, polish | ✅ Complete |
| MVP3 | 8 weeks | 1-2 | Lua-first plugin host + selective VSX adapter | 🚧 Foundation |
| MVP4 | 10 weeks | 1-2 | Dual-pane + ops queue + search | 📋 Planned |
| MVP5 | 8 weeks | 1-2 | Devices + remote FS | 📋 Planned |

## Deferral Items (Post-MVP5)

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
- Split/join large files utility (Total Commander-style)
- Print/export directory listing to CSV/text
- File tagging/color-labeling system independent of git status
- Element color override module: future Appearance work that lets users adjust
  colors for specific Tycho file-manager elements on top of the selected theme,
  with per-profile persistence, reset controls, contrast safeguards, and no
  arbitrary CSS or executable extension surface.
- [Configurable Application Toolbar](PLANS/CUSTOM-APPLICATION-TOOLBAR.md):
  selected MVP3 proving surface for declarative configuration plus dynamic Lua
  contributions. Phase 0 has a validated isolated runtime, lazy supervisor, and
  typed capability/contribution and recursive toolbar-schema foundation;
  ADR-027 also settles single-toolbar migration, structured process ownership,
  and executable trust. Enforcement, broker, packaging, editor, rendering, and
  production process execution remain.

---

**Next Steps:**
1. Begin toolbar Phase 1 with pure schema normalization, legacy migration, and immutable tree edits
2. MVP4 workflow interviews with power users → requirements refinement
3. Community feedback loop → prioritize MVP5 vs deferral items

**Last Updated:** September 11, 2026

**Roadmap Maintainer:** Richard
