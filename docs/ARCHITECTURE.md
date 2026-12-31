# Tycho Architecture – Detailed Design Guide

## Overview

Tycho is built on a **layered, modular architecture** that separates concerns across four key levels:

1. **Desktop Shell** (Tauri + Rust)
2. **UI Layer** (SolidJS components)
3. **State Management** (Signals and stores)
4. **Core Libraries** (Headless logic and utilities)

Each layer is independently testable, and layers communicate via well-defined interfaces.

## Layer 1: Desktop Shell (Tauri + Rust)

### Purpose
Provide native OS integration (file I/O, process spawning, window management, system resources) while isolating security concerns.

### Key Responsibilities
- **Tauri Runtime:** Window creation, IPC message routing, security policy enforcement
- **File System Operations:** Direct file reads/writes, directory traversal, metadata queries
- **Process Management:** Spawn and monitor child processes (git, ripgrep, formatters, terminal)
- **Platform Abstractions:** Windows drive enumeration, Linux/macOS mount detection, USB device APIs
- **Platform Theme Adapters:** Read-only detection, normalization, and watching of platform palettes (Omarchy on Linux first)
- **Declarative Extension Store:** Validates, stages, installs, and removes
  supported VS Code-compatible color and icon theme contributions. The native
  boundary owns all extension filesystem and registry network access.
- **Executable Extension Platform (MVP3+):** Rust-owned capability kernel and
  normalized contribution broker, with an isolated Lua host and a separate
  curated VSX web-extension compatibility adapter

### Architecture
```
┌───────────────────────────────────────────┐
│    Tauri Window & IPC Router              │
├───────────────────────────────────────────┤
│                                           │
│  +─────────────────────┐                  │
│  │ Rust Command Layer  │                  │
│  +─────────────────────┘                  │
│          ↓                                │
│  +─────────────────────────────────────┐  │
│  │ Native Services Layer               │  │
│  │                                     │  │
│  │ • File System Service               │  │
│  │ • Git Service (libgit2 or CLI)      │  │
│  │ • Process Manager                   │  │
│  │ • Device Enumerator                 │  │
│  │ • Watch/Index Manager               │  │
│  +─────────────────────────────────────┘  │
│                                           │
└───────────────────────────────────────────┘
```

### Startup Window Lifecycle

Tycho declares a compact static `splashscreen` webview and an initially hidden
`main` window. The splash is an offline HTML/CSS/SVG surface so it can render
without waiting for the Solid bundle, local fonts, theme packs, or extension
assets. `WorkspaceShell` lets the queued icon themes settle and gives the
shell a paint opportunity between two animation callbacks before calling
`finish_startup_splash`. A 250 ms fallback still releases a hidden renderer
that cannot paint or is waiting on icons. Rust owns the transition: it
shows and focuses `main` and closes the splash when it still exists. The
renderer treats unavailable native IPC as a no-op outside Tauri or in partial
web-mode test doubles. This keeps startup window sequencing portable across
Windows, macOS, and Linux and out of application state initialization.

Main-window geometry is Rust-owned in `window_geometry.rs`. During `setup`,
while `main` is still hidden, Rust restores the last size and position from
`window-state.json` in the app config directory, or sizes a first run to about
80% of the primary monitor's work area, centered. Stored bounds that no longer
overlap a connected monitor's work area fall back to first-run geometry;
oversized bounds shrink to fit. `Moved`/`Resized` events track the last normal
(not maximized or minimized) bounds, `CloseRequested` writes them with the
maximized flag, and a stored maximized state is applied right after
`finish_startup_splash` shows the window. Geometry is stored in physical
pixels; tiling compositors may ignore positions.

Window chrome is platform-specific. `window_platform.rs` reports the target
platform and, on Linux, detects Hyprland/Sway from compositor environment
markers and `XDG_CURRENT_DESKTOP`. The profile-owned Window controls setting
selects Auto/Show/Hide for Linux's custom controls; Auto hides them on those
tiling compositors. Windows retains the custom controls. The macOS-only
`tauri.macos.conf.json` enables native decorations with an Overlay title bar
and hidden title, exposing native traffic lights while Tycho leaves room for
them and omits its custom controls. Since Tauri config merging replaces
arrays, the platform config retains both the main and splash window entries.
The owner accepted the macOS behavior on a real device October 16, 2026.

### Go to Anything

The quick-open contract is owned by ADR-029. One local overlay composes live
open-tab, Favorite, Recent, Place, Library, saved-group, and command-registry
data. It does not index the filesystem: typed-path completion uses the
existing bounded directory listing boundary, and a search action hands off to
the existing Search module. Folder frecency is bounded, profile-local data;
it is not uploaded or included in exported profiles. The source types shown
by the `@` query are individually enabled per profile in the settings
snapshot.

### Commands (IPC Endpoints)
The frontend communicates with Rust via tagged IPC commands:

```rust
#[tauri::command]
async fn list_directory(path: String) -> Result<Vec<FileEntry>>;

#[tauri::command]
async fn read_file(path: String) -> Result<String>;

#[tauri::command]
fn sync_directory_watches(paths: Vec<String>) -> Result<DirectoryWatchSyncResult>;

#[tauri::command]
async fn git_status(path: String) -> Result<GitStatus>;

#[tauri::command]
async fn spawn_process(command: String, args: Vec<String>) -> Result<ProcessHandle>;
```

Each command returns `Result<T>` for proper error handling on the frontend.

### Volume Space Query

`get_volume_space(path)` (in `src-tauri/src/volume_space.rs`) returns
`{ totalBytes, freeBytes }` for the volume holding a folder, for the pane
footers (Alpha UX R9). It accepts only absolute, existing directories,
canonicalizes them, and strips the Windows `\\?\` verbatim prefix before
querying `GetDiskFreeSpaceExW` on Windows or `statvfs` on Unix (free bytes
are those available to the caller). Results are cached for five seconds per
volume (Windows volume mount point, Unix device id) and the query runs on a
blocking worker. The frontend treats a failure as "no free-space figure".

### Suggested Developer Tools

`vscode_status` and `open_in_vscode` (in `src-tauri/src/developer_tools.rs`)
back the default toolbar's **Open in VS Code** (Alpha UX R10). Rust detects
the editor and checks the ADR-027 local approval store for the fixed item ID
`suggested.openInVSCode`; the frontend only shows the approval prompt.
`vscode_status` is read-only. It reports detection and the active profile's
approval, so the button shows a "needs approval" dot until the user approves
it. The editor launches detached with the canonical focused folder as its
only argument, under ADR-027's Detached Launch Amendment, through the shared
`process_execution::spawn_detached` runner.

### Folder Comparison

`compare_directories`, `cancel_directory_comparison`, and `compare_files` (in
`src-tauri/src/folder_compare.rs`) back the Pane Action Bar's Compare buttons
(Alpha UX R22). They only read.
- `compare_directories` validates both folders like other path commands and
  runs on a blocking worker. It compares one level by name, size, and
  modified time. Names are case-insensitive on Windows and macOS, and times
  within 2 seconds are equal. The optional content mode compares the bytes
  of same-size files.
- Each side is capped at 50,000 entries, with a `truncated` flag. A
  frontend-chosen comparison ID lets `cancel_directory_comparison` stop a
  run.
- `compare_files` reports whether two files are identical, and if not,
  whether size or content differs.

### CompareCraft visual comparison

Under [ADR-032](DECISIONS.md#adr-032-host-comparecraft-inside-tycho),
`src-tauri/src/file_compare.rs` exposes `compare_visual_files` with a
`request` containing `comparisonId`, `leftPath`, `rightPath`, `mode`
(`auto`, `text`, `hex`, `table`, `picture`), `align` (`complete`, `fast`, `none`),
`rules` (`standard` or `strict`) and `table` options. It validates absolute regular files,
checks identity, size and modification time, and runs the linked engine
on a blocking worker. No arbitrary rules, write operations or engine
method names cross IPC. `byteIdentical` compares the original buffers;
`diff.identical` concerns decoded lines only. Each side also reports
encoding, BOM, line endings, final newline and lossy conversion.
Highlights are UTF-16 ranges. See `src/types/tauri.types.ts`.

Auto checks both detected raster signatures before CompareCraft's
`fileio::kind_of` and text/binary classification. Unless both inputs are
supported rasters, a binary side picks hex for both. The `hex` response
carries `hex::align_data`'s run map and
counts plus base64 for both original buffers. The shared viewer decodes
the verified snapshot once per side and renders a window of aligned rows;
no byte-range file command or path reopen is delegated to the webview.

Two nonbinary CSV/TSV/TAB inputs select Table. Explicit Table also accepts
other text filenames. `table` carries a delimiter enum, header flag and
sorted, unique, zero-based key columns. Empty keys select content alignment.
The native preflight uses CompareCraft's CSV parser on each bounded buffer
before `table::compare_table_data` so quoted fields count as single cells.
It preserves both headers and delimiters even though the engine's combined
result reports only one of each. Each side allows 2,000 records including
headers, 64 columns, 32,768 cells and 8,192 decoded UTF-8 bytes per cell.
The shared viewer renders aligned rows and sends key choices, never edits.

`file_compare/pictures.rs` restricts decoding to PNG, JPEG, GIF, WebP,
BMP and ICO. Tycho checks file size (8 MiB each), decoder dimensions
(4,096 per axis), decoder allocation budget (64 MiB each) and the shared
top-left canvas (8,388,608 pixels). CompareCraft compares the original
first frames as RGBA8 with zero tolerance and shading disabled. Tycho
counts alpha-only changes separately because the engine's statistics
compare RGB while its rendered map compares RGBA. Only after comparison
are the two sides and difference map fitted to a common preview scale
and a combined 720 KiB PNG budget before base64 encoding.

`view_patch_file` accepts one local `.diff` or `.patch` and a comparison
ID. It uses the same worker, regular-file checks, bounded text decoding
and identity validation. File headers in the result are display strings,
never paths for another read or write. No patch application is exposed.

All views share one active request and 1 MiB of serialized output.
Simplified non-picture views allow 128 KiB per input. Text and patches allow 2,000 lines per side,
8,192 decoded UTF-8 bytes per line and 32,768 highlight spans total.
Over-budget results are rejected, never truncated.
`cancel_visual_comparison` targets a `comparisonId`:
reads check cancellation between chunks; a running diff keeps the slot
until it ends and its cancelled result is discarded.

With the [versioned package](DEVELOPMENT-TOOLS.md#comparecraft-engine),
`fileComparisonStore.ts` captures the ordered pair or single patch and ignores retired
requests. `WorkspaceShell.tsx` lazy-loads `CompareCraftHost.tsx` on demand.
The shared Solid viewer receives decoded lines, table cells, PNG previews or byte buffers, metadata
and alignment, without a Tauri handle, VS Code bridge or application store. Only
Tycho reloads the files or invokes the separate streaming Quick Compare.
Ordinary builds include the viewer but Light does not load it. The shared
package declares Solid as a peer and Vite deduplicates it with Tycho's
runtime. The separate desktop document deliberately has its own runtime.

#### Full workbench

Standard is recommended in all builds. Explicit Full uses
the same `fileComparisonStore` with up to 12 independent comparison tabs.
Each has an ID, optional parent, ordered inputs, options, bounded result
and viewport. One view mounts at a time. Returning to Files parks the tab;
changing level or profile drops the entire set and its in-memory recent
list. There is no startup restore or background file monitoring.

`ComparisonHome.tsx` manages a profile-local library (64 named items).
`comparisonLibrary.ts` projects only local input paths and validated
comparison options on save and profile load. Presets omit paths.
The library follows profile renames but is excluded from duplication and
export. It contains no results, credentials or grants. Open adds a group
only if all tabs fit; each restored tab goes through the regular Rust
read checks on first activation. Locks protect named entries from
replacement and deletion, not the original files.

#### Docked CompareCraft desktop

In Full, new docked file comparisons open the desktop tools by default.
The host lazy-loads the local package's self-contained Solid `App` in a
sandboxed, opaque-origin document. Only its bundled script is authorized.
There is no remote code, extension runtime, shared storage or direct
Tauri import in the desktop bundle. A private `MessageChannel` connects
the Tycho host to `ComparisonDesktop.tsx`. Its allowlist admits the
original selection and files chosen through Tycho's native dialogs.
`compareCraftWorkspace.ts` owns the central Files / CompareCraft selection
and the Activity Bar toggle. Full starts with Files alone, keeps the listers
mounted, shows the central tab row only while the workbench is open and makes the inactive surface
inert without removing it. The Tycho host enables `tabSingleCloseWindow`
so the final comparison requests workspace close, not application quit.
This preserves both layouts, file selection, desktop buffers and undo.
After `ready`, Tycho sends new comparisons over the same port. Tab IDs
link the selected desktop comparison to its simplified snapshot. Full does
not require a simplified result to start. Auto checks verified prefixes
(at most 128 KiB each) with the same two-sided format resolver. Explicit
formats go directly to the desktop. The simplified snapshot is computed
on first request and keeps its own limits. The editor
reports dirty state even while hidden. No buffers enter the profile.
Desktop tabs and settings live only for that mount. The profile library
and detached window remain with the simplified viewer. The kernel of
the desktop adapter is `src-tauri/src/file_compare/desktop.rs`: typed
operations, bounded local inputs and serialized compute. Desktop text
loads, diffs, merges and disk reports use the profile's limits (2 MiB and
25,000 lines by default, capped in Rust at 8 MiB and 100,000 lines per
side). Original text reads use bounded checked reads without the simplified
viewer's image-only exception. Text file responses allow up to 32 MiB
after decoding and JSON escaping; computed results remain capped at 8 MiB.
Saves use the hard limits so lowering a preference cannot strand open edits.

Only the main window can request desktop commands. A loaded text side
has a version derived from the canonical path, identity, modification
time and exact bytes. Native save checks that version before and after
confirmation and immediately before same-directory staged replacement.
An independent unique adjacent backup must succeed first. New outputs
use no-clobber persistence. No CompareCraft native save, report delivery,
shell or synchronization commands are registered. The main window's
close listener stays active for the mounted editor, including while hidden.
Switching levels or changing active profiles is blocked during a save or
while edits are pending. Closing the desktop workspace prompts before
discarding changes and releases the document, channel and file grants.

`ComparisonCloseReview.tsx` uses a main-document modal outside the
potentially hidden editor. Workspace close and native quit share one
decision at a time. Individual tab close scopes the review to its ID.
The private port exchanges request IDs, per-tab save IDs and display labels,
not draft contents. The desktop invokes its existing save actions serially
and enumerates dirty items again after each save. Failed saves, pending
drafts and missing review responses do not authorize closing. Only a
clean review or explicit discard allows teardown. Detached views remain
read-only; their native × still docks instead of triggering shutdown.

#### Reports and snapshots

`comparison_desktop_report` accepts file pairs and reviewed layout,
filter and style options only. Rust rereads both files, supplies them to
`report::with_files` and calls `report::make` with rules but no buffer
overrides. Generated HTML uses inline attachments, escaped titles and a
restrictive content policy. The nested preview cannot execute scripts.
Desktop Save As uses the same confirmed create-only path as exports.

In the simplified viewer `ComparisonExport.tsx` passes an existing docked
result to `@comparecraft/embedded`'s plain-text formatter. Snapshot reports
never reread their sources. Summary and Details are capped at 512 KiB
of UTF-8; overflow disables output rather than cutting off rows. The
preview uses a text node. `print_comparison_report` opens Wry's native
print dialog with print styles isolating that node from the file manager.

`file_compare/exports.rs` admits local `.ccsnap` files through the same
bounded regular-file and identity checks as the viewer. CompareCraft's
`reports` feature includes snapshot metadata. The inspector validates
the v1 document, at most 10,000 entries and 1 MiB before and after
normalization. Paths are inert labels. Keeping the normalized document
as text across IPC preserves 64-bit sizes, timestamps and CRCs.

`export_comparison` accepts a format and preview text, never a destination.
Rust revalidates snapshots or wraps escaped report text in static HTML
with a restrictive content policy. A native chooser selects a new local
`.txt`, `.html` or `.ccsnap` file. After separate destination confirmation
Tycho stages the file in that folder and publishes it without replacement.
Only the main window may invoke these commands. No recursive enumeration,
patch application, shell print commands or source writes are exposed.

#### Detached comparison

The build includes a second entry, `compare.html` / `src/compare.tsx`.
Rust creates a single hidden `compare` window on demand. It mounts only the
read-only Solid panel, not `WorkspaceShell`, a second profile store or file
watchers. Its Tauri capability grants no plugins. The custom-command filter
in `src-tauri/src/compare_window.rs` admits only `comparison_window_snapshot`
and `comparison_window_action` from that label. Only `main` can present or
control the window. The detached renderer never chooses a file to read.

The main window owns every tab. Only the active result and a list of
tab labels cross the bridge. The child selects by index within the
current generation, not by path. Before adding a tab from Files, the
owner requests the detached viewport and waits for its acknowledgement.
Home and persistent changes remain in the main window. A fresh
ID binds a private channel to each handoff or replacement. Rust stages up
to 1,280 KiB in memory for the result, labels, colors and viewport. The
destination acknowledges mounting before the source releases interaction.
Docking transfers the current difference and scroll offsets back without
rereading either file. A failed handoff falls back to the source. Profile
switches, Light mode and explicit close invalidate the generation. No path,
file contents or comparison session is stored as a placement preference.

The `compare` window uses the main monitor-fitting rules but a separate
`compare-window-state.json` and separate tracked bounds. A native close
request docks it. Closing the last comparison and main-window shutdown destroy it without
another close request. The current viewer is read-only; editable session
transfer and dirty-work review are required before enabling edits.

#### Comparison controls and inputs

Settings v25 stores the integration preference separately from its
effective level, and owns layout, ordered comparison pins, labels, default
action and memory scope. Only an opted-in persistent mode name is part of
the profile snapshot. Session modes follow profile renames in memory;
marks and pending requests are cleared on a profile switch. The action
catalog and pure resolver in `utils/comparisonActions.ts` are shared by
Settings, the toolbar and `state/comparisonCommands.ts`. Smart uses
explicit selections, while the original divider command retains the
Commander cursor fallback.

Rust's `find_comparison_counterpart` looks up a unique regular file in
the other directory using the folder comparison's name rules and scan
limit, not filtered rows. `prepare_comparison_folders` preflights local
directories before opening new tabs. `state/tabCommands.ts` waits for
both ordinary pane loaders and checks tab identity and paths before
publishing marks or rolling back a failed load. None of these operations
grant a write capability.

### Local Diagnostics Boundary

`src-tauri/src/diagnostics.rs` owns production diagnostics. The official Tauri
logging plugin writes warning/error records to the OS-standard application log
directory with a 1 MiB per-file limit and four archives plus the active file.
Only the dedicated `tycho::diagnostics` target is persisted.

Records are stable event codes rather than arbitrary messages. Raw paths,
filenames, terminal or clipboard content, native action payloads, credentials,
exception messages, and stack traces are excluded. The frontend reports only
an allowlisted event enum through `report_frontend_diagnostic`; it cannot write
free-form log text. `get_diagnostics_info` returns display-safe retention
metadata, and `open_logs_folder` delegates folder opening to the native opener.
No log is uploaded automatically.

### Visible Directory Watcher Boundary

`src-tauri/src/directory_watcher.rs` owns native observation of the physical
directories currently displayed by the primary and visible secondary file
listers. The frontend atomically reconciles that complete path set through
`sync_directory_watches`; Rust canonicalizes and deduplicates paths, retains
the original aliases for event routing, and uses `notify` with non-recursive
platform watchers.

Create, modify/rename, and remove events are debounced for 250 ms before Rust
emits `directory-changed`. Access events are ignored so a subsequent
`list_directory` call cannot create a refresh loop. The event is an
invalidation only: each matching visible pane reloads through the existing
listing command and controller. Background invalidations reconcile entries by
path, preserve unchanged row identity and surviving selection, and keep the
current lister mounted; only initial loads and directory navigation use the
blocking loading state. Per-controller request generations prevent a late
response from replacing a newer directory. Trash, libraries, inactive tabs,
the Explorer tree, and recursive subtree changes are outside this boundary.
Watch failures degrade to the existing manual Refresh command.

This app-owned lister behavior is separate from the executable plugin-facing
filesystem hooks planned for MVP3.

### Appearance And Theme Boundary

The frontend `appearanceStore` resolves one source—Tycho, System, or an available native adapter—into a complete versioned semantic palette. It applies stable `--theme-*` CSS custom properties, `color-scheme`, UI/monospace fonts, and a constrained radius preset to `document.documentElement`. Components consume these semantic roles rather than theme-specific values. Dense Power User remains the safe fallback; Tycho Light and Matte Black are bundled alternatives.

Workspace profiles own complete normalized settings snapshots. The global settings key is only the active-session cache, while profile create/save/load/duplicate/import/export flows carry the snapshot. This includes Explorer section visibility and ordering: the setting stores open-string IDs and reconciles them against the current platform catalog, preserving unavailable IDs and appending newly discovered sections visibly in platform order. Native theme packs are declarative JSON and are validated and stored atomically; they cannot execute CSS, JavaScript, shell commands, or Tauri commands. See [the canonical theming architecture](THEMING.md).

### Declarative Extension Boundary

Tycho currently supports only the declarative subset of the VS Code extension
manifest: color themes, file icon themes, and product icon themes. The Rust
backend extracts `.vsix` archives into a private application-data store after
validating archive limits, paths, symlinks, retained file types, and content.
An extension's `main` entry is recorded for transparency but is never loaded or
executed.

The opt-in Open VSX client is also native-owned. It accepts HTTPS registry
origins (or exact loopback HTTP for local development), bounds queries,
responses, redirects, and archive size, verifies certificates using the OS
trust store, and requires same-origin API/metadata requests. Only the canonical
Open VSX registry may redirect an artifact download to
`https://openvsx.eclipsecontent.org`; custom registry downloads do not inherit
that exception. The frontend receives typed search/install results and only
registers validated contributions into the appearance and icon-theme stores.

This is not the MVP3 plugin runtime. No extension code receives a Tycho API,
filesystem capability, command registration, or webview.

### Lua Extension Boundary

ADR-026 makes Lua 5.4 Tycho's native customization language. Shareable scripts
run in `tycho-lua-host`, a separate process using a versioned, bounded
JSON-lines protocol. The helper retains one generation-owned sandbox per loaded
plugin, loads only safe Lua libraries, removes code-loading and privileged
globals, and enforces request, script, memory, and instruction limits. Stable
errors cross the protocol; raw scripts and Lua stacks do not.

The helper has no direct Tauri IPC, filesystem, environment, network, or
native-module access. Privileged `tycho.*` APIs are typed requests to a
Rust-owned capability kernel, which revalidates grants and invocation context.
`ProcessRun` uses an invocation-scoped duplex protocol: Lua sends a correlated
absolute executable-plus-argv request, Rust canonicalizes paths and runs it
with a minimal environment, bounded timeout/output, process-tree containment,
and cancellation, then returns a typed result. It never uses a shell string or
implicit `PATH` lookup. Exact capability-set approvals are plugin-scoped,
local-only, excluded from profiles, and revoked when the requested set changes.
Lua
publishes command, toolbar, menu, and view metadata through a normalized broker;
SolidJS alone owns rendering and accessible interaction.

The native extension implementation includes the completed Phase 5 Lua
contribution boundary. A Rust-owned lazy
supervisor negotiates sessions, bounds response and shutdown waits, reaps failed
children, and restarts the helper with a fresh session on the next operation.
Language-neutral contracts define validated plugin/contribution identities,
explicit capability requests and grants, and generation-owned command/toolbar
registrations. Metadata confers no authority by itself; Rust independently
enforces grants at privileged execution boundaries. Personal and packaged Lua
loading, contribution brokering, exact-set consent, immediate revocation, and
non-replaying fresh-session recovery are implemented. Open VSX executable
support remains a separate curated
web-extension adapter; the existing declarative theme boundary above remains
unchanged.

The Phase 0 toolbar contract is also language-neutral. Schema version 1 models
recursive Tycho-command, executable, plugin-command, menu, and separator items,
with globally unique item IDs, at most 256 items, and at most three menu levels.
Executable arguments use a parsed template grammar: scalar `${variable}` values
may use `${variable:-literal}` fallbacks, `$${` escapes a literal delimiter, and
list variables must occupy a complete argument. Validation performs no process
execution and grants no capability.

ADR-027 keeps this as an evolution of the single existing main toolbar. The
Phase 1 frontend now normalizes the recursive schema, migrates the former flat
command order and visibility settings once, and persists immutable tree edits
per workspace profile. Settings owns a draft-based recursive editor with
validation, synthetic template preview, duplicate, import/export, and reset.
The Phase 2 toolbar renderer consumes the recursive tree with app-owned menus,
submenus, separators, keyboard/focus behavior, and measured responsive overflow.
Tycho actions resolve through the central command registry and retain its `when`
predicates. Phase 3 makes Rust the sole owner of template expansion and direct
executable-plus-argv launch. The native boundary canonicalizes context paths,
requires a local profile/item/executable approval, applies bounded output and
timeout policies, and contains cancellation with a Windows Job Object or Unix
process group. Imported, duplicated, renamed, and deleted profiles do not carry
that local trust.

ADR-027's Pane Action Bar amendment adds a second surface (Alpha UX R22).
- The **pane action bar** uses the same schema with its own 64-item limit and
  per-profile storage.
- Approvals are keyed by profile, surface, item, launch mode, and executable.
  Older records load as main toolbar and contained.
- An executable may set `launch: "detached"`, which runs through
  `process_execution::spawn_detached` without a timeout.
- The optional two-pane context adds `leftPath`, `rightPath`,
  `otherSelectedPath`, and the selection lists. Rust checks each pane's
  selection against its folder. An action that uses these variables is
  unavailable in single-pane view.

The Phase 0 process probe remains a standalone Rust test fixture outside
the application targets. It verifies argument/cwd fidelity and direct-child
kill/reap behavior without adding an IPC command, packaged binary, or runtime
process capability.

### Action Provider Boundary

The post-MVP2 action-provider workstream introduces one typed broker for file
and folder context actions. The renderer consumes provider-independent action
descriptors; existing pane commands remain the owner of Tycho file operations,
while Rust owns native discovery, validation, and invocation. Opaque,
short-lived invocation tokens bind native actions to a canonical current
selection. Native command lines, CLSIDs, and arbitrary provider data never
enter the webview.

The presentation layer supports profile-selectable Tycho-rendered, Native, and
Hybrid modes. Every mode keeps applicable common actions in the first popup.
Providers load asynchronously without moving those targets, and one provider's
failure cannot remove Tycho actions. Providers can expose an opaque native menu
when dynamic or owner-drawn behavior cannot be translated safely.

Windows Shell COM handlers execute in a separate versioned helper process so a
third-party handler cannot directly crash or hang `tycho-tauri.exe`. KDE
service menus, host-neutral GIO actions, and AppKit Services use separate
target-gated adapters; Tycho does not load Dolphin binary plugins, Nautilus
extensions, or Finder-only extensions. The future `PluginProvider` remains
inactive until MVP3 establishes executable-extension permissions and
isolation. See ADR-019 and
[`PLANS/ACTION-PROVIDERS.md`](PLANS/ACTION-PROVIDERS.md).

## Layer 2: UI Layer (SolidJS Components)

### Purpose
Render the interactive user interface using reactive SolidJS components with proper separation of presentation and state management.

### Component Hierarchy
```
App.tsx
├── WorkspaceShell.tsx (layout orchestrator)
│   ├── ActivityBar.tsx (view icon bar)
│   ├── Panel.tsx (generic container for views)
│   │   ├── FileTree.tsx (tree view wrapper)
│   │   ├── FileListView.tsx (list/grid/thumbnail views)
│   │   ├── SearchPanel.tsx (search results)
│   │   └── [other sidebar views]
│   ├── TabBar.tsx (tab management)
│   ├── Breadcrumb.tsx (path navigation)
│   └── StatusBar.tsx (status/info bar)
└── [future Plugin Loader]
```

### Component Responsibilities

#### WorkspaceShell
- Orchestrates CSS Grid layout with named areas
- Maps panel state to visual regions
- Coordinates drag-to-resize and dock menus
- Subscribes to panelStore for reactive layout updates
- Manages focus and installs the keybinding service

#### In-App Help
- Vite imports the ordered [manual topics](manual/index.md) as raw Markdown
  and shifts page headings down one level outside code fences. MkDocs reads
  the same files directly. Only the website uses `index.md`. See the
  [authoring contract](MANUAL-PUBLISHING.md).
- The pure Help model divides the document at level-two headings, assigns
  stable topic IDs, and provides deterministic all-term search without DOM or
  native dependencies.
- `HelpViewer` is shared presentation for the modal, contextual, and docked
  surfaces. It renders one selected topic at a time.
- Contextual controls open the modal at a stable topic ID and pass their
  invoking element to shared dialog state. Closing restores focus without
  coupling the invoking workflow's draft state to Help lifecycle.
- `ContextualHelpButton` owns the common icon, accessible label contract,
  topic routing, and Enter containment. Every rendered app popup uses it except
  `UserManualDialog`, which provides Help rather than linking recursively to
  itself.
- Parent surfaces must defer Escape while the User Manual is open. Element-level
  handlers inherit the manual's capture containment; capture listeners outside
  the dialog, such as Lister presentation controls, explicitly consult shared
  manual state before closing their surface.
- `HelpView` is a thin panel wrapper. The generic panel store owns its default
  Secondary placement, stale-state migration, movement among all docks, and
  persistence; Bottom placement uses the standard bottom-tab representation.
- Raw Markdown HTML is discarded before rendering and the resulting allowlisted
  markup is sanitized. Markdown-authored links and images are inert text.
- External navigation is available only through app-owned curated reference
  controls. The frontend resolves a known reference ID, imports the opener
  lazily in Tauri, and the capability manifest independently restricts native
  URL opening to the exact approved URL.

#### FileTree
- `FileTreeView` wraps the `@tycho/solid-tree` core library as one WAI-ARIA tree.
- A hidden synthetic root owns the section branches declared by the active
  platform; location folders and their lazily loaded directory descendants
  expand inline.
- Node IDs are namespaced by section/location identity so one path can appear
  intentionally in Places, Favorites, and Recent without collisions.
- Each directory tab persists the section ID from which its navigation began.
  Lazy descendants retain that identity, and file-list navigation reveals only
  within the active tab's source branch. Recent remains an independent MRU feed
  and cannot capture reveal merely because it contains the same path.
- Filesystem tree reads are bounded to one directory level. Deep reveal awaits
  each missing ancestor in sequence, deduplicates concurrent node loads, then
  scrolls only after the exact selected row has rendered.
- Explorer actions target the focused primary or secondary pane. New tabs
  inherit their source; selecting another normal section replaces it, while
  selecting Recent or Trash clears it. The profile-owned follow mode either
  reopens a manually collapsed source on the next navigation or pauses reveal
  until the user expands that source.
- The `get_sidebar_locations` IPC boundary returns
  `SidebarLocationsSnapshot { platform, sections[], warning }`. Each section
  carries `id`, `label`, `source` (`platform` | `workspace`) and
  `hideWhenEmpty`, so section identity, wording, contents, and default ordering
  are decided in Rust (ADR-016). A profile-owned presentation override may
  hide or reorder those live sections without modifying the catalog (ADR-024).
  Linux ships Places/Favorites/Devices/
  Network/Recent/Trash/Libraries; Windows ships Places/Quick Access/This PC/Network/
  Cloud Storage/Libraries/Linux/Recent/Recycle Bin. Sections marked
  `source: "workspace"` (Favorites, Recent, Trash) are filled from frontend
  state; the backend supplies only their identity and label.
- Native Explorer waits for the platform catalog before revealing a restored
  tab under Places. A fresh workspace starts at the reported Home, not a
  placeholder `/`. An initial catalog error labels `/` as Root; a
  failed refresh retains the last good locations. A stable row ID alone
  does not identify a listing: cached children and pending reads must also
  match the path, backing target and Library identity and membership.
  Expanded rows reload when their listing changes.
- On Linux, XDG user directories supply Places and GIO `GVolumeMonitor`
  supplies path-backed mounts. GIO and the XDG configuration monitor run on
  GTK's main loop and emit `sidebar-locations-changed`; filesystem reads still
  use Tycho's existing path-based commands.
- On Windows, `sidebar_locations_windows.rs` reads logical drives with volume
  labels and capacity, mapped network drives with their UNC target, OneDrive
  roots from the environment, `*.library-ms` descriptors, and WSL distributions
  from the `Lxss` registry key. A background thread polls the drive bitmask and
  mapped-share fingerprint every 1.5 s and emits `sidebar-locations-changed`
  when it changes.
- Location rows render a Material Symbols glyph through `ExplorerLocationIcon`
  (unknown tokens degrade to a folder), an inline capacity bar for drives that
  reported `totalBytes`/`freeBytes`, and a pin toggle on user folders, cloud
  roots, and libraries that writes to Favorites / Quick Access.
- The Libraries section is the one platform section the user can edit
  (ADR-014). The backend still publishes the machine's `*.library-ms`
  descriptors; the frontend overlays workspace state on top of that list —
  `hiddenLibraryIds` removes pre-defined entries from the rendering, and
  `libraries` both appends user-defined collections and overrides pre-defined
  ones the user has edited. The overlay runs before the `hideWhenEmpty` filter,
  so a machine with every default hidden but one custom library still shows the
  section. Linux and the generic fallback declare an empty platform Libraries
  section; workspace members make it visible. Refreshing the catalog must
  not evict a valid virtual Library from the active pane.
- A library is a flat, explicit set of paths. Its tree node is an expandable
  branch addressed by the virtual path `tycho://library/<id>`; both the branch's
  children and the file list call `list_paths`, which stats each member and
  returns them as one `DirectoryListing` (missing members are skipped rather
  than failing the call). Rebuilding the tree drops a library's cached children
  whenever its membership changed, and `FileTreeView` re-fetches those rows
  right away so an expanded library stays current. Members are never moved or
  copied.
- Editing a pre-defined library "adopts" it: an override entry keyed by the
  platform id is created and seeded with the folder the platform resolved, so
  the row keeps its contents while becoming editable. Deleting the override
  restores the platform row, and hiding a pre-defined library never touches its
  `.library-ms` file.
- Trash is a leaf virtual location, not a `trash:///` or implementation-folder
  path. `list_trash` and `restore_trash_item` use the native `trash` crate on
  supported platforms, retaining the opaque item ID and original location.

#### FileListView
- Renders files and directories in tab-owned List, Tree, Icon, or Grid mode in
  both primary and secondary panes.
- Each pane shares a reactive listing for hidden visibility, filtering,
  sorting, Directories/Files separation, counts and source-index mapping.
  List, Icon, Grid and Thumbnail rows use the section's starting index plus
  the local index, not a new filter and sort per row. Collapsing a section
  does not renumber entries; synthetic headers never become operation targets.
- [Performance hardening](MANUAL-TESTING.md#workspace-and-workflow-checks):
  both panes window List sections, flattened Tree rows and tile sections
  over 128 entries. Table spacers use the active density. Tile windows measure
  whole rows and track resize, gaps and thumbnail size. Keyboard jumps and
  marquee selection resolve offscreen entries without mounting them all.
  Pane Tree (not Explorer) memoizes expansion, path and selection indices;
  group headers and nested entries are never top-level operation indices.
  Quick filters reuse the sorted listing. The complete filtered result
  still drives operations, counts and Preview; this is not filesystem paging.
- Filter edits update live tab state immediately and coalesce workspace
  writes for 200 ms. Blur, page hide, profile load and immediate saves
  flush pending state. Divider changes save at gesture end. Free space
  follows real listing refreshes and path changes, not filtered counts.
- Real directories share identical in-flight reads only. Refreshes and
  watcher events start new reads shared within that batch. Pane generations
  reject obsolete results; Trash and virtual Libraries resolve separately.
  Rust computes folder-first lowercase keys once per listing entry.
- Advanced Search assigns a request ID to each native walk. A new query
  or clear invalidates old UI responses and calls `cancel_workspace_search`.
  Rust checks cancellation between directories, entries and content lines;
  it cannot interrupt a filesystem call already in progress. Name and type
  filters precede metadata work without pruning recursion on a name miss.
- Profile settings select the Clean, Balanced, Section Focus, or Inspector
  chrome arrangement without rewriting a tab's presentation state.
- The arrangements share `ListerChrome` and pane-local callbacks but preserve
  distinct spatial hierarchy: Clean capsules open the complete options dialog,
  Balanced prioritizes inline controls, Section Focus owns sort direction in
  its section headers, and Inspector is a pane-local sibling rail beside pane
  content. Every Inspector visibility level keeps a 34 px rail with toggles for
  List, Tree, Icon, Grid, Thumbnail, Sections, Folders First, Mixed, and Files First,
  followed by Hidden and complete presentation options. The three groups
  scroll independently of the list. Both lists use `columnLayoutController`
  to derive displayed columns from measured space without changing the saved
  order. Default fitted columns project Name, Size, Modified and Type; a
  user-defined order and manual mode keep their own order. A weak map keyed
  by live tabs retains manual widths for this session. `PanePathRow` binds
  the funnel to each active tab's existing filter and restores advanced
  access when space is limited.
- Thumbnail view (`ThumbnailView.tsx`) requests previews through the Rust
  `get_thumbnail` command (`thumbnails.rs`). Rust canonicalizes the path,
  accepts only regular files, decodes raster images with the pure-Rust `image`
  crate under explicit dimension and allocation limits, applies EXIF
  orientation, downscales to at most 256 px, and returns a JPEG or PNG data URL.
  SVG up to 1 MB is returned verbatim and rendered only through `<img>`. A
  session-only LRU cache (about 64 MB, keyed by path, modified time, and size)
  lives in Tauri managed state. The frontend `thumbnailLoader` queue limits
  in-flight requests to four, loads only tiles near the viewport, and cancels
  queued work when tiles unmount. The asset-protocol scope is unchanged.
- Workspace schema v9 restores stable tab records, per-tab Explorer source IDs,
  an optional normalized split workspace, profile-owned saved tab groups and
  `libraryPanel.selectedId`. The old `enabled` field can open Library once
  if no Library dock assignment exists and Secondary is closed. It never
  overrides an open tab. `libraryPanel.ts` resolves the ADR-014 overlay
  against the shared platform catalog even if Explorer is not mounted.
  Large Library panels window reference rows, retain selection and totals
  across scrolling, and check new or missing members on edits. Explicit
  refresh, profile or collection changes recheck all members;
  Search and both panes add references by full path.
  A group stores paths, tab presentation, Explorer source, and active index but
  never runtime tab IDs or navigation history. Group restores allocate fresh
  IDs and atomically add or replace tabs through `paneStore`.
- Settings schema v22 supplies profile-owned Explorer following, viewport
  scrolling, lister defaults, split restoration, tab-actions-button
  visibility, and main-toolbar placement. Missing workspace-toolbar settings
  normalize to hidden for first-run profiles while explicit saved choices are
  retained. Recently closed tabs are intentionally session-only, bounded to
  ten entries per pane, and live outside both schemas.
- Handles right-click context menus and keyboard commands
- Folder sizes on demand (Alpha UX R17): `folderSizeStore` queues
  `compute_path_metadata` requests, at most two at a time and cancellable
  through `cancel_path_metadata`. It keeps session-only sizes keyed by path,
  which both panes' Size cells read. The profile setting `folderSizeMode`
  (`manual`, `selection`, or `hover`) lets `state/folderSizeAutomation.ts`
  request sizes automatically. Automatic requests are cancellable when the
  target moves; manual requests are not.
- Focused-pane selection: `state/focusedPaneSelection.ts` exposes the focused
  pane's selected entries and cursor entry (tree-aware). Side panels such as
  Details and Preview, and secondary-pane commands, read it instead of the
  primary store.
- Dock tab labels: the profile setting `dockTabLabels` (`auto`, `icons`,
  `text`, or `both`) styles Secondary and Panel tabs through CSS classes.
  `DockTabStrip` renders them.
  - For `auto`, it sets `data-compact` while the named tabs would not fit.
  - Tabs that still do not fit move to a `…` More dropdown.
    `utils/dockTabOverflow.ts` chooses them and keeps the active tab
    visible.
- Date display (Alpha UX R17): the profile setting `dateFormat` (`locale`,
  `iso`, or `relative`) is applied by the pure `utils/dateFormat.ts` through
  the reactive `state/dateDisplay.ts`. A one-minute clock runs only while
  Relative is selected.
- Pane controller (Alpha UX R20): `FileListView` (primary) and `SplitPaneView`
  (secondary) share pane-agnostic modules under
  `src/mainview/components/views/pane/`, each supplied with that pane's own
  state and callbacks:
  - `paneNavigation.ts`: Back, Forward, and Up, plus selecting the folder
    just left;
  - `pathEditor.ts` and `pathCompletion.ts`: the editable path field and its
    `Tab` completion;
  - `paneTreeKeyboard.ts`: Tree view cursor, selection, and expansion keys;
  - `paneKeyHandler.ts`: cursor movement and Tree view arrows, plus the
    cursor-level actions (open, toggle, mark and move down, folder list,
    selection) that each pane registers in `state/paneKeyActions.ts`;
  - `PanePathRow.tsx`: the nav buttons and breadcrumb or path field.

  The secondary pane sets `isolateEvents` because it is nested in the primary
  pane's DOM. The primary pane keeps its operation-dialog keyboard guard.
  Shortcuts are commands that the keybinding service dispatches (see below).
  New pane keyboard or path-row behavior belongs in these modules, not in
  either view.
- When Trash is selected, renders its virtual item listing and limits the row
  context menu to Restore rather than filesystem mutations against synthetic paths.

#### ActivityBar
- Icon grid tied to available views
- Clicking an icon toggles that view in the active panel region
- Extensible: plugins register new icons and view references
- The Manage gear's needs-action dot (Alpha UX R21) comes from
  `state/manageAttention.ts`, which feeds Lua approval and theme-load state
  through the pure `utils/manageAttentionHelpers.ts`. Informational events
  never set it.

#### Keybinding Service (ADR-030, Alpha UX R15)
- `state/keybindingService.ts` owns one capture-phase `keydown` listener on
  the document. Window-level menu, picker, and recorder handlers run first;
  the service skips keys they already handled.
- **Context keys:** each keydown is classified from the focused element:
  `textInputFocus`, `terminalFocus`, `inputFocus`, `dialogOpen` (a visible
  `aria-modal` element, or focus in a dialog, menu, or listbox), `listFocus`
  (`.file-list-container`), `controlFocus`, `paneFocus`, `splitView`, and
  `treeView`.
- **Dispatch order:** the active preset plus the profile's overrides; then
  the Directory Hotlist; then type-ahead for the focused or hovered pane;
  then consumption of webview accelerators such as reload, print, and find.
  A claimed key is prevented. It is also stopped in the Terminal, because
  xterm ignores `preventDefault`.
- **Pure modules** in `utils/keybindings/`:
  - `chords.ts`: letters follow the layout; digits, punctuation, and the
    keypad follow the physical key; AltGr characters and IME composition
    are ignored;
  - `whenExpression.ts`: the `when` parser and evaluator;
  - `keymap.ts`: precedence (user over preset, later over earlier),
    removals, display order, and conflicts;
  - `presets.ts`: the VS Code and Commander keymaps as data;
  - `keybindingEditing.ts`: the Keyboard Shortcuts dialog's rules;
  - `keyboardSettings.ts`: the per-profile `keymap`,
    `keybindingOverrides`, and `functionKeyBar` settings.
- Each command's `keybinding` is the effective label the service supplies
  to the command registry. Menus, Go to Anything, toolbars, title-bar
  toggles, path-row tooltips, and the dialog all show the same chord.
- With the Commander keymap, the panes move only the cursor on plain
  arrows. `paneKeyActions.selectedEntries()` falls back to the cursor item
  when nothing is marked, and FileListView's focused-pane selection reads it.
- `FunctionKeyBar.tsx` resolves each key against the keymap as if a file
  list had focus, so it always matches the keyboard.

#### Shell Chrome (Alpha UX Render Parity)
- **Title bar:** `CommandCenter.tsx` reads the focused pane's folder from
  `paneCommandHandlers` and opens Go to Anything. Path shortening (`…` and
  `~`) lives in `utils/commandCenterHelpers.ts`. The dock toggles run their
  registered commands and take `aria-pressed` from panel state, so their
  titles follow the command registry.
- **Status bar:** the `operations` segment reads
  `state/fileOperationActivity.ts`. `executeFileOperation` and
  `executeArchiveOperation` register each running operation there. The
  Activity History bell shows `activityHistoryStore`'s unread count.
- **Quick pick:** `state/quickPickState.ts` and `QuickPick.tsx` provide a
  single-choice picker. Its `onPreview` callback previews the highlighted
  item, and `onCancel` restores the previous state.
  `state/themePickers.ts` uses it for the color, file-icon, and
  product-icon theme pickers.
- **Breadcrumb collapse:** `BreadcrumbTrail.tsx` measures every crumb in an
  off-screen Portal layer. `utils/breadcrumbOverflow.ts` picks how many
  leading crumbs fold into the `…` **Parent folders** menu. The path editor
  treats the `…` button as interactive, so clicking it does not start
  editing.

#### Pane Action Bar (Alpha UX R22)
- **The bar:** `FileListView` mounts `PaneActionBar.tsx` in place of the
  splitter while the view is split and the bar is enabled. It is 34 px wide
  beside side-by-side panes and 32 px tall between stacked panes. Gaps
  between buttons start a pane resize. The bar is an ARIA toolbar with a
  roving tab stop that skips disabled buttons. Buttons that do not fit move
  into **More**, which also offers **Customize…**.
- **Commands:** `panes.copyForward`, `copyBack`, `moveForward`, `moveBack`,
  `compareFolders`, `compareFiles`, `selectSameNames`, and `synchronize` are
  in `registerDefaultCommands.ts`. Directions are absolute: forward is left
  (top) to right (bottom). Transfers call `paneCommandHandlers`'
  `transferBetweenPanes`, which uses the `transferIntoDirectory` pipeline.
- **Comparison state:** `state/folderComparisonStore.ts` holds the result,
  the summary's open state, and the content and hide-identical options.
  - Rows read `statusFor(pane, folder, name)` into a `data-compare`
    attribute.
  - The split zone's `data-hide-identical` hides identical rows.
  - `keepIfCurrent` clears the result when either pane's folder changes.
    `listingsChanged` re-runs the comparison quietly, 250 ms after either
    pane's listing reloads, keeping the old marks until the new ones arrive.
  - `CompareSummary.tsx` is the popover.
- **Settings:** `ToolbarItemsEditor.tsx` and the compact inspector share a
  profile-bound draft across Main, Workspace and Pane. Schema v2 retains
  primary actions and adds alternate gesture slots. The Workspace row adds
  four root display groups outside its 64 custom items. Only Apply persists
  layouts. Native approval is per saved action slot; local Lua files have
  separate saves and may be linked from multiple items.
  The shell coordinates one native close review for toolbar drafts and
  CompareCraft. Button shortcuts share the keybinding service and remain
  active when the row is hidden. The read-only preview command expands
  draft arguments without granting approval or starting a process.

### Design Patterns

#### Props-Down, Events-Up
- Components accept data via props (immutable)
- Components emit events (onSelect, onChange, onRename) up to parent
- Parent updates state; state change flows back down as new props

#### Solid Signals
- Use `createSignal()` for local component state (e.g., scroll position, hover state)
- Avoid local state for business logic; lift to stores
- Use `createMemo()` for derived state (filtered list, computed totals)

#### Headless Components
- @tycho/solid-tree is headless: logic separate from rendering
- FileTree.tsx is a thin wrapper that renders the tree; logic lives in `createTreeState()`
- This allows testing logic without DOM and reusing logic across views

## Layer 3: State Management (Signals & Stores)

### Purpose
Centralize and persist all application state with reactive signal-based updates.

### Stores

#### panelStore
Controls shell layout state (which panels visible, where, collapsed, sizes).

```typescript
interface PanelConfig {
  id: string;                    // e.g., "left-sidebar", "bottom-terminal"
  type: "sidebar" | "main" | "bottom" | "top" | "status";
  visible: boolean;
  isCollapsed: boolean;
  activeView: string;            // e.g., "file-tree", "search", "git-history"
  size: { width?: number; height?: number };
  dockSide?: "left" | "right" | "top" | "bottom";
}

interface PanelStoreState {
  panels: Map<string, PanelConfig>;
  actions: {
    toggleVisible(id: string): void;
    toggleCollapse(id: string): void;
    setSize(id: string, width?: number, height?: number): void;
    setActiveView(id: string, view: string): void;
    setDock(id: string, side: "left" | "right" | "top" | "bottom"): void;
  };
}
```

**Persistence:** panelStore serializes to `localStorage` on every change; restored on app boot with validation.

**Defaults and fitting:** a fresh profile follows VS Code: Explorer and Search
in the left Primary dock (260 px); Details, Preview, Library, Help, and Git in the right
Secondary dock, collapsed; Terminal and Activity History in the bottom dock,
collapsed. Closed docks do not mount their views, so the Terminal starts its
shell only when first shown. `fitWorkspaceDocks` targets a 420 px center
for single/stacked layouts or 320 px for the smaller vertical pane after
the divider. `panelStore` persists the last explicitly opened side, not
transient fitted widths or tucked state. The default Explorer alone does
not force a narrow split to shrink. Profile setting `panelVisibility`
chooses last-opened, both, or folder priority, the tucked indicator,
Collect and membership feedback. In folder priority an explicit reveal
lasts until the next width, split or policy change. No outside-click handler
owns dock visibility.

#### Adaptive workspace operation boundaries (ADR-031)

- Main-toolbar overflow reserves the measured right-hand action cluster and
  the split summary when visible. Review and Compare reuse registered commands.
  The Collect action and Library panel share the focused selection
  and active Library. Member selection is local to the panel; scoped review
  and copy don't replace pane selections or the Restore selection snapshot.
  Image members use the same lazy thumbnail queue as Thumbnail view.
- `prepareTransfers` inspects the actual target via `inspect_file_transfers`.
  `TransferConflictDialog` collects choices before writes. Rust validates
  the source, directory and reviewed replacement at execution. ZIP extraction
  stages its own typed per-entry decisions and rechecks before publishing.
  The process-local transfer lock is not a filesystem transaction.
- `selectionReview` associates one pre-operation snapshot with a live source
  tab. `selection_identities` verifies entries in bounded batches. A
  successful change commits the snapshot, not a canceled or all-skipped
  batch. Restore intersects verified identities with visible rows.
  `BoundedPreview` uses independent, stale-read-safe `read_file_preview`
  calls for the dock, temporary viewer and conflict comparison.
- `terminalPairing` validates a session-bound terminal report, readiness,
  revision and named tab before synchronizing. `terminalStore` supplies no
  adapter for today's PTYs: the native snapshot reports unsupported rather
  than inferring cwd or idle state from text. The guarded lifecycle is
  exercised with a test adapter only. No link is persisted.

#### workspaceStore
Tracks active file system location, open tabs, selection, view modes, filters, and saved workspaces.

```typescript
interface WorkspaceState {
  activeTab: TabId;
  tabs: Map<TabId, {
    id: TabId;
    path: string;                 // current directory
    viewMode: "list" | "grid" | "details" | "gallery";
    sortBy: "name" | "date" | "size" | "type";
    filterPattern: string;        // glob or regex
    searchQuery: string;
    selectedItems: Set<string>;   // file names
    pinnedItems: Set<string>;
  }>;
  pinnedDirectories: string[];    // quick access favorites
  collections: Map<string, {
    id: string;
    name: string;
    paths: string[];              // grouped shortcuts
  }>;
  workspaces: Map<string, WorkspaceProfile>; // named layouts
}

interface WorkspaceProfile {
  id: string;
  name: string;                   // e.g., "Personal", "Work", "Project ABC"
  createdAt: number;
  panelConfig: PanelConfig[];      // saved layout
  tabs: TabConfig[];               // profile's live tab layout
  tabGroups: SavedTabGroup[];      // named reusable tab snapshots
  theme?: string;
  settings?: Record<string, any>;
}
```

**Persistence:** workspaceStore serializes to `localStorage` and optionally to files for workspace profiles.

### Signal Usage
```typescript
// Create a reactive signal for active directory
const [activeDirectory, setActiveDirectory] = createSignal("/home/user/projects");

// Create a derived signal for files in that directory
const filesInDirectory = createAsync(
  async () => await invoke("list_directory", { path: activeDirectory() })
);

// Component automatically updates when activeDirectory changes
<For each={filesInDirectory()}>
  {(file) => <FileItem {...file} />}
</For>
```

### Cross-Store Communication
Stores are independent but can trigger updates in each other via events:
- File tree selection → update workspaceStore.selectedItems
- Tab change → update workspaceStore.activeTab
- Workspace load → reset both panelStore and workspaceStore

## Layer 4: Core Libraries

### @tycho/solid-tree
Headless tree library exporting pure functions and factories:

```typescript
// Pure function: format hierarchical input into flat visible nodes
export function flattenTree<T>(
  nodes: TreeNode<T>[],
  expandedIds: Set<string>
): VisibleNode<T>[];

// Factory: create stateful tree manager
export function createTreeState<T>(
  initialData: TreeNode<T>[],
  options?: TreeOptions<T>
) {
  return {
    state: Signal<TreeState<T>>,
    actions: {
      expand(id: string): void,
      collapse(id: string): void,
      select(id: string, multi?: boolean): void,
      getSelected(): TreeNode<T>[],
      // ... more
    }
  };
}

// Addon factory: layer keyboard navigation
export function createTreeKeyboard(
  dom: HTMLElement,
  treeState: TreeState<T>
): Disposable;

// Addon factory: layer drag-and-drop
export function createTreeDnd(
  treeState: TreeState<T>,
  options?: DndOptions
): Disposable;
```

**Why headless?** Logic is decoupled from rendering, so:
- Tests run without DOM
- Logic can be reused in different UI frameworks
- Performance is predictable (no component overhead)

### Supporting Libraries
- **chokidar** (file watching): Cross-platform directory monitoring with event aggregation
- **simple-git** or **libgit2**: Git operations (status, log, diff, stage/unstage)
- **fuse.js** (fuzzy search): Fast client-side search for filtering
- **@tanstack/solid-virtual** (virtualization): Efficient rendering of 50K+ list items

## Data Flow & State Updates

### User Action → UI Update Flow

```
1. User clicks a file in the tree
   ↓
2. FileTree.tsx receives click event
   ↓
3. Calls treeState.select(id) via createTreeState()
   ↓
4. TreeState signal updates (new selected items)
   ↓
5. workspaceStore.selectedItems also updates (via onSelect callback)
   ↓
6. FileListView re-renders (subscribed to workspaceStore.selectedItems)
   ↓
7. UI reflects new selection
```

### Async File System Operation Flow

```
1. User initiates copy operation
   ↓
2. Frontend invokes Tauri command: invoke("copy_files", paths)
   ↓
3. Rust backend performs copy, emits progress events
   ↓
4. Events arrive at frontend via tauri.event.listen()
   ↓
5. workspaceStore.backgroundJobs signal updates
   ↓
6. Progress panel updates for each event
   ↓
7. On completion, invoke("list_directory") to refresh affected visible listings
   ↓
8. Directory listing reloads, UI updates
```

External processes, including Tycho terminal sessions, follow a separate path:
the visible-directory watcher emits a debounced invalidation and matching
listers invoke `list_directory`. App-owned file operations keep their immediate
post-operation refresh rather than waiting for an operating-system event.

## Executable Extension Points (MVP3+)

All adapters converge on one Rust-owned capability kernel and normalized
contribution broker. App-owned, Lua, and curated compatible VSIX commands use
stable IDs and opaque invocation identities. No adapter receives generic Tauri
invocation or ambient native access.

### Plugin Host Interface
```typescript
interface PluginHost {
  registerView(descriptor: ViewDescriptor): ViewHandle;
  registerCommand(def: CommandDefinition): CommandHandle;
  on(event: string, handler: (data: any) => void): Disposable;
  getActiveWorkspace(): WorkspaceState;
  executeCommand(id: string, args?: any): Promise<any>;
  
  // File system hooks
  files: {
    watch(path: string, options?: WatchOptions): Disposable;
    onDidChange(handler: (change: FileChangeEvent) => void): Disposable;
    readFile(path: string): Promise<string>;
    writeFile(path: string, content: string): Promise<void>;
  };
}
```

The interface above is conceptual; concrete Lua and compatible VSIX adapters
expose only the granted subset. Plugins can:
- Add sidebar views (e.g., Git history, search results)
- Register commands (invoked via keyboard, menu, toolbar)
- Listen to file system changes and update decorators
- Hook into workspace load/save lifecycle

## Performance Constraints

### Rendering (UI Layer)
- **Pane rendering:** Tycho-owned row and tile windows bound mounted items.
  The 50K/60 fps roadmap goal requires real hardware measurements; synthetic
  scale checks do not establish an FPS guarantee.
- **Large trees:** Measure cursor movement and expansion separately from
  enumeration. Test with real 10K+ node directories on target platforms.

### File System Operations (Rust Layer)
- **Async I/O:** All file operations are async; no blocking calls in main thread
- **Watch throttling:** Rust batches external events with a 250 ms debounce.
- **Index strategy:** For MVP4+, lazy-load and cache directory listings

### State Updates (Store Layer)
- **Batch updates:** Multiple store changes in one tick are coalesced
- **Selective subscriptions:** Components only re-render if their subscribed signals change
- **Lazy restore:** On app boot, workspace state is restored progressively (shell first, then details)

## Security Model

### Tauri Isolation
- Frontend (JS) can only communicate with Rust via explicit IPC commands
- No direct file system access from JS
- All paths are validated and sandboxed in Rust

### Plugin Sandbox (MVP3+)
- Shareable Lua runs in `tycho-lua-host`, outside the Tauri process
- Plugin manifests declare requested capabilities; Rust grants and enforces them
- Compatible VSIX code is curated and limited to a tested web-extension surface
- Plugin lifecycle revokes contributions, grants, and pending invocations

### Credential Handling
- Credentials for SSH/SFTP stored in OS keychain (not localStorage)
- Git credentials delegated to OS (CRED_HELPER)
- Plugin config stored in encrypted workspace profiles

## Build & Packaging

### Development
- **Frontend:** `bun dev` launches Vite dev server with HMR
- **Backend:** `tauri dev` launches Rust app + Vite dev server
- **Both:** `bun run tauri dev` (uses foreDevCommand and beforeDevCommand from tauri.conf.json)

### Production
- **Frontend:** `bun run build` → Vite bundle to `dist/`
- **Backend:** `bun run tauri build` → Rust binary compiled, frontend assets bundled
- **Artifacts:** Platform-specific installers (Windows .exe, Linux .AppImage, macOS .dmg)

## Testing Strategy

### Unit Tests
- **Logic:** `@tycho/solid-tree` has 148 unit tests (tree state, keyboard nav, DnD logic)
- **State:** panelStore and workspaceStore have isolated tests
- **Utilities:** Path handling, icon resolution, git command formatting

### Component Tests
- **Interactions:** FileTree keyboard navigation, panel resizing, tab switching
- **State flow:** Component receives store updates and renders correctly
- **Edge cases:** Empty directories, permission errors, device disconnection

### Integration Tests
- **IPC flow:** Frontend command → Rust handler → response
- **Persistence:** Save state → close app → reopen → verify state restored
- **Plugins:** Load plugin → register view → display in UI

### Cross-Platform Tests
- **Paths:** Windows backslash vs POSIX forward slash
- **Drives:** Windows drive letters vs Linux mount points
- **Permissions:** Read-only directories, network shares, USB unmount

---

See [status](STATUS.md) for current delivery and the [roadmap](ROADMAP.md)
for remaining scope.
