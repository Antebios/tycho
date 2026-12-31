# Tycho Roadmap – MVP1 through MVP5

## Current scope

[MVP1](MVP1/README.md) and [MVP2](MVP2/README.md) are completed milestones.
Do not reopen ADR-018 for new lister work. Saved tab groups (ADR-025),
the adaptive workspace (ADR-031) and [CompareCraft](PLANS/COMPARECRAFT-INTEGRATION.md)
are separate workstreams, not evidence that later milestones are complete.
See [status](STATUS.md) for delivered features and [handoff](HANDOFF/SESSION-RESUME.md)
for outstanding validation. The sections below describe target scope, not
an inventory of available APIs.

The Settings shell now has grouped categories, setting-level search and a
narrow rail. Further density and workflow improvements to Appearance,
Extensions and remaining categories need their own regression coverage.

## MVP3: Lua-First Plugin Platform & Selective VSX Integration

**Status:** FOUNDATION IN PROGRESS (selected September 10, 2026)

[Toolbar and Lua](PLANS/CUSTOM-APPLICATION-TOOLBAR.md): phases 0-3 and 5
are implemented, including isolated local plugins and approved process runs.
Phase 4 awaits Windows evidence. Do not infer support for general filesystem,
network or executable VSIX access.

### Future toolbar enhancements

The [shared editor and final polish](PLANS/TOOLBAR-CUSTOMIZATION.md#toolbar-completion-and-ux-polish)
are implemented. Keep button colors, split buttons, reusable templates,
multiple named toolbars, conditional visibility and multi-command sequences
as separate future work. They do not block current native acceptance.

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
  ([Keybinding Service](manual/19-keyboard-reference.md); ADR-030), implemented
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
- Plugin filesystem events require a separate grant; the app's Rust `notify`
  watcher is not a plugin API.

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

Already delivered; preserve this baseline as the queue and other workflows evolve:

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
  with the Alpha UX R22 [Pane Action Bar](manual/04-tabs-and-split-panes.md#pane-action-bar)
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
