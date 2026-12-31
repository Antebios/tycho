# Tycho – Architectural Decisions (ADR)

This log documents major architectural and technology decisions made during Tycho development and the rationale behind each.

## ADR-032: Host CompareCraft inside Tycho

**Status:** DECIDED (December 22, 2026; [integration plan](PLANS/COMPARECRAFT-INTEGRATION.md))

Link the pinned MIT-licensed Rust engine without CompareCraft's desktop
runtime. Share reusable SolidJS views upstream rather than forking the
editors, requiring an installed application or executing a VSIX. Tycho
owns resource access, command dispatch, settings and window lifecycle.
Use typed, bounded operations, never a generic engine or Tauri dispatcher.
The initial native contract only reads local text pairs. Preserve the
existing exact byte check and one-level folder marks.

Integration level is a presentation preference, not a capability grant.
This work does not enable plugins, synchronization, remote
transports or external launches. A future MVP3 Diff Provider can reuse
the service without duplicating its engine.

**Reports amendment (December 23, 2026).** The owner chose reports from
the displayed result and inspection/re-export of existing `.ccsnap`
inventories. Only separately confirmed, new local export files may be
created. Native dialogs own destinations and printing. Folder capture and
comparison against inventories wait for deep folder comparison.

**Desktop tools amendment (owner, December 23).** Full opens new docked
file comparisons in CompareCraft's actual Solid desktop app by default,
with a per-profile opt-out and the previous simplified viewer preserved.
Allow file-pair reports from explicitly reread inputs alongside snapshot
reports. Host the app in an isolated document with a private typed bridge;
do not link its Tauri desktop, shell, folder mutation or script runtime.
Only Tycho can approve native writes. Editing stays docked, with explicit
confirmation, version checks, backups and unsaved-work review. Merge starts
with a new output file. Standard remains the recommended preview level.

**Distribution amendment (December 25, updated December 29).** Ship Standard
by default, with explicit Light and Full choices. Pin UI and Rust together.
Starting with v0.7.0, use the embedded archive attached to CompareCraft's
stable `vX.Y.Z` GitHub Release and the same tag's Rust commit. Desktop
installers and VSIX files are not Tycho dependencies. A scheduled GitHub
Action can propose a tested dependency PR, never auto-merge it.

## ADR-031: Adaptive dual-pane workspace and scoped native operations

**Status:** DECIDED (December 22, 2026; [implementation plan](PLANS/ADAPTIVE-DUAL-PANE-WORKSPACE.md))

**Docking amendment (owner, December 22).** Library is a normal movable
module, initially in Secondary. It uses ADR-014 references, not a second
catalog. This supersedes the Series 13 strip and dismissible overlays:
browsing files never dismisses a dock or changes the selected module.
The active collection and panel feedback preferences belong to the profile;
dock placement and activation use the normal shared panel state.

Budget 320 CSS px per vertical pane including Inspector, plus the divider.
By default keep the last explicitly opened sidebar when both cannot fit.
Profiles can prefer both requested sidebars or folder space instead. Tucking
never changes saved widths, orientation, ratio or visibility. Restore tucked
panels on widening. Default to a hollow dot and tooltip (tooltip alone is
optional), Collect and membership diamonds for the active collection.
Either Library cue can require a visible Library; diamonds can also be disabled.
Fit default columns by priority (Name, Size, Modified, Type) without writing
responsive choices back to the tab; manual widths and scrolling remain available.

Native boundary approved by the owner: Rust validates paths, item identity
and expected destinations for conflict inspection and destructive writes,
including typed per-entry archive decisions. A choice for one item never
becomes a batch overwrite implicitly. Keep previews bounded. The temporary
selection viewer covers the inspection use case of R18 without adopting its
shortcut changes, Git decorations or nesting. Preserve Space and F3.

**Terminal capability gate.** A terminal's initial cwd is not a subscription.
Pairing requires a verified, local, bidirectional shell integration reporting
readiness and confirmed cwd changes for a specific live session. No PTY text
inference, input injection or interruption of foreground jobs. Unsupported
shells must explain why pairing is unavailable. Links are opt-in and ephemeral.

## ADR-030: One Keybinding Service Dispatches Commands By Context

**Status:** DECIDED (November 26, 2026), with the Unreleased Keymap Amendment
below. Proposed November 5, 2026. Implemented November 26, 2026 (see the
Implementation Notes).
**Date:** 2026-11-05
**Affected Components:** command registry, WorkspaceShell key routing, both
file panes, the Keyboard Shortcuts dialog, settings and profiles

### Problem

Command `keybinding` strings are display-only. Real dispatch is hand-written in
`WorkspaceShell`, the shared pane key handler (Alpha UX R20), the terminal, and
dialogs, so a shortcut can disagree with its menu label, cannot be rebound,
and cannot change by context. Alpha UX R15 asks for keymap presets (VS Code
default; Commander with F3 View, F4 Edit, F5 Copy, F6 Move, Shift+F6 Rename,
F7 New Folder, F8 Delete, Tab to switch pane, Ctrl+U to swap, Insert/Space to
select, and Ctrl+R to refresh), an optional function-key bar, and user
rebinding.

### Decision

1. **One service.** A frontend `keybindingService` owns global keydown
   dispatch. Each binding maps a normalized chord (`Ctrl+Shift+P`, `F5`,
   `Alt+ArrowUp`; `Mod` means Ctrl on Windows and Linux and Cmd on macOS) to a
   command ID plus an optional `when` context expression. The command registry
   remains the single source of command handlers and labels; menus, the
   palette, toolbars, and the Keyboard Shortcuts dialog display the effective
   binding from the service.
2. **Contexts, not components.** Focus owners publish context keys such as
   `paneFocus` (`primary` or `secondary`), `listFocus`, `treeView`,
   `textInputFocus`, `terminalFocus`, `dialogOpen`, and `splitView`. A `when`
   expression supports `&&`, `||`, `!`, and equality. The most specific
   enabled binding wins, and user bindings beat preset bindings. Text inputs
   and the terminal keep their native keys unless a binding explicitly
   targets that context.
3. **Pane keys become commands.** The R20 pane key handler's actions
   (navigation, selection, clipboard, rename, delete, and path edit) become
   pane-scoped commands routed through `paneCommandHandlers`, so a preset can
   rebind them. The handler remains the dispatcher for unbound cursor
   movement inside the list.
4. **Presets.** Built-in keymaps are **VS Code** (the current bindings, which
   stay the default) and **Commander**. A preset is data: a list of bindings,
   not code. Switching presets never deletes user overrides.
5. **User rebinding.** Overrides are stored per profile in settings as
   `{ command, key, when?, remove? }` entries, exported with the profile, and
   edited in the Keyboard Shortcuts dialog with conflict warnings. Reserved
   chords cannot be rebound: `Escape` dialog close, IME composition, and the
   operating system's own shortcuts.
6. **Function-key bar.** An optional bottom strip, off by default, shows the
   active preset's F1–F10 labels and runs the same commands.
7. **Platform safety.** Bindings that collide with known compositor or IME
   defaults (for example Hyprland `Super` chords, or fcitx5 and IBus
   `Ctrl+Space`) are flagged in the dialog, not silently overridden.

### Consequences

- `WorkspaceShell` loses its hand-written shortcut chains; regression tests
  move to the service with table-driven unit tests per preset.
- Every existing default shortcut keeps working under the VS Code preset; this
  is the migration gate.
- The Keyboard Shortcuts dialog gains search, rebinding, reset, and conflict
  display.
- macOS `Mod` handling and the Commander preset need real-Mac acceptance
  before a macOS release.

### Unreleased Keymap Amendment (November 26, 2026)

Tycho has not been released, so no user depends on today's shortcuts. The
owner approved ADR-030 with these changes:

- **Decision 4:** the **VS Code** preset is a redesigned VS Code-style keymap
  that the owner approves. It replaces "the current bindings, which stay the
  default". R15's first step inventories every shortcut and proposes the
  VS Code and Commander tables, listing each current and proposed chord with
  a reason. The owner approves the tables before dispatch moves to the
  service.
- **Migration gate:** "every existing default shortcut keeps working under
  the VS Code preset" is replaced. The approved keymap tables must pass as
  table-driven tests, and every action that has a shortcut today keeps one
  unless the owner drops it.
- **Evidence:** `Ctrl+B` (Primary side bar), `Ctrl+J` (bottom panel), and
  `F5` (Refresh) appear in menus, tooltips, and the User Manual, but no
  handler exists. The service makes every displayed binding real, so this
  can't recur.
- **Webview defaults:** the service also owns the webview's built-in
  accelerators that conflict with Tycho commands. Examples on WebView2 are
  `F5` and `Ctrl+R` reload, `Ctrl+F` find, `Ctrl+P` print, and `F7` caret
  browsing; WebKitGTK has its own. Tycho consumes or neutralizes them so a
  keypress never reloads or prints the application.

This latitude covers shortcuts only. Stored settings, workspace data, and
local approvals still migrate as their ADRs require.

### Implementation Notes (November 26, 2026)

Implemented the same day; Windows and Linux acceptance passed December 21, 2026. Choices
made within the decision:

- **Tables:** the owner was unavailable at the checkpoint and delegated the
  choice. The proposed VS Code and Commander tables were adopted for review
  before commit; they live as data in `utils/keybindings/presets.ts`.
- **Decision 6:** the function-key bar has an **Auto** mode, the default. It
  shows the bar with the Commander keymap and hides it with VS Code, so the
  default keymap still has no bar.
- **Contexts:** `inputFocus` (a text field or the Terminal) and
  `controlFocus` (a focused button or crumb, which keeps Enter and Space)
  join the listed context keys.
- **Commander:** plain arrows move only the cursor; commands act on the
  marks, or on the cursor item when nothing is marked.

---

## ADR-029: Go to Anything Is a Local, Profile-Scoped Quick-Open Surface

**Status:** DECIDED (October 16, 2026)
**Date:** 2026-10-16
**Affected Components:** command palette, Go menu, directory navigation,
workspace profiles, saved tab groups, Search module

### Problem

Tycho exposes commands, open directory tabs, Favorites/Quick Access, Recent,
Places, Libraries, and saved tab groups through separate surfaces. A quick
switcher should unify navigation without creating a recursive filesystem
index, leaking visited paths, or replacing the central command registry.

### Decision

`Ctrl+P` and the title-bar Command Center open one Go to Anything overlay.
The existing `Ctrl+Shift+P` entry point opens that same overlay in command
mode (`>`); it no longer opens a separate command-only surface. `Ctrl+P` is
reserved for Go to Anything even while the terminal has focus, so the shortcut
does not send a control character to the shell.

The overlay composes typed candidates from live application-owned sources:

1. Open tabs in both panes.
2. Favorites/Quick Access (including assigned hotkey labels).
3. Recent folders, ordered by local frecency.
4. Places.
5. Platform Libraries where available.
6. Saved tab groups.
7. Commands from `commandRegistry`, only in command mode or when a command
   query is explicitly requested.

The `>` prefix scopes results to enabled commands. The `@` prefix scopes to
Favorites, Libraries, and saved tab groups, filtered by per-profile source
preferences in **Settings → General → Go to Anything**; each source is enabled
by default. A query beginning with a
platform-style absolute path (`C:\`, `\\`, `/`, or `~/`) enters path mode;
the overlay may offer debounced, bounded directory completion using the
existing directory-listing IPC. Other input fuzzy-matches location candidates.
An explicit search hand-off opens the existing Search module; Go to Anything
does not enumerate or index arbitrary filesystem contents.

For location results, matching uses the shared subsequence matcher with
contiguous and word-start bonuses. Label matches outrank path/detail-only
matches. When a query is present, match score is primary, then a bounded
frecency contribution, then the stable source order above. Without a query,
the source order is the default presentation order. Commands continue to use
the command registry's current enablement and execution rules.

Folder visits update a bounded history within the active workspace profile.
Each entry records a normalized path, a saturating visit count, and last-visit
time. Frecency decays with a 30-day half-life; exact/prefix and word-start
matches remain stronger than a history-only boost. Keep at most 200 unique
folder entries, evicting the least-frecently-used entry. Existing Recent
remains a bounded MRU list and is the migration/fallback source for candidates
without visit records. The profile visit history is local-only: do not send it
to a network service, telemetry, or the shared Search index, and do not include
it in exported profile files. Import starts with an empty visit history.

Enter opens or activates a location in the focused pane; an already-open tab
for that folder is activated rather than duplicated. `Ctrl+Enter` opens a
location in a new tab in the focused pane. `Alt+Enter` targets the other pane,
creating a split when needed. Selecting a saved tab group restores it into the
target pane using the existing group restoration behavior. Commands execute
through `commandRegistry`. Tab completes a path segment in path mode; Escape
closes the overlay and restores focus.

The overlay follows the accessible combobox/listbox pattern, including
`aria-activedescendant`, labelled result groups, a polite result-count
announcement, and a visible active option.

### Consequences

- The overlay is the single quick-open and command-search presentation; it
  consumes existing navigation, profile, command, and group stores rather
  than duplicating them.
- Workspace profile normalization must bound and validate visit data. A
  workspace-format migration adds the optional history without invalidating
  old snapshots; profile export/import omits it.
- Folder completion remains an explicit, bounded navigation aid and must not
  broaden Rust filesystem capabilities or perform recursive indexing.
- Search hand-off reuses the Search module and its existing search boundary.

### Deferred

Configurable ranking, fuzzy matching of file contents, recursive filesystem
indexing, cross-device history synchronization, and user-editable keybindings
are out of scope.

---

## ADR-028: File Lister Thumbnails Are Rust-Decoded Data URLs

**Status:** DECIDED (implemented October 12, 2026)
**Date:** 2026-10-12
**Affected Components:** File Lister view modes, `thumbnails.rs`, settings

### Problem

Users need image previews in the File Lister. Options were full-size
`read_file_preview` data URLs, widening the asset-protocol scope to arbitrary
files, OS shell thumbnail services, or decoding in Rust.

### Decision

Add a fifth per-tab view mode, `thumbnail`, as a separate File Lister
enhancement that does not reopen ADR-018. The Rust `get_thumbnail` command
decodes PNG, JPEG, GIF (first frame), WebP, BMP, and ICO with the pure-Rust
`image` crate under explicit limits, downscales to at most 256 px, and returns
a data URL; SVG up to 1 MB passes through for `<img>`-only rendering. Caching
is an in-memory, session-only LRU. The asset-protocol scope stays limited to
extension assets. Tile size is one profile setting (64–256 px).

### Deferred

Video, PDF, and document thumbnails; OS thumbnail caches; a persistent disk
cache; and list virtualization for very large folders.

## ADR-027: Application Toolbar Actions Use One Migrated Surface And Rust-Owned Process Execution

**Status:** DECIDED (MVP3 Phase 0 completed September 10, 2026; Detached Launch Amendment October 15, 2026; Pane Action Bar Amendment November 5, 2026, implemented November 26, 2026)
**Date:** 2026-09-10
**Affected Components:** main toolbar, workspace profiles, template expansion,
process execution, capability grants, imported configuration

### Problem

The configurable application toolbar must extend the delivered MVP2 main
toolbar without creating two competing command rows. Executable actions also
need portable argument behavior, cancellation, bounded output, and an explicit
trust boundary for profile imports and Lua callers.

### Decision

Tycho has one application-level main toolbar. The recursive schema replaces the
flat `MainToolbarConfig` when Phase 1 lands; it does not render a second toolbar.
Migration preserves enabled/display settings and converts each ordered,
non-hidden legacy command into a schema-v1 command button. Until migration is
implemented, the existing toolbar remains authoritative. Schema version 1 is
limited to 256 total items and three menu levels.

Rust alone expands templates and starts processes. The frontend or Lua caller
sends an action identity and a current context snapshot, never an assembled
command line. Rust revalidates the executable, working directory, grants, and
live selection context, then uses a direct process API with an executable plus
argument vector. No shell, command-string parsing, alias lookup, redirection,
or implicit `PATH` discovery is involved.

Scalar `${variable}` expressions expand inside one argument and may use the
`${variable:-literal}` fallback. List variables occupy one complete argument
and expand to zero or more argument entries. `$${` emits a literal `${`.
Working-directory templates must be scalar. Expansion preserves typed path
values until native boundary validation and never reparses expanded text as a
command line.

The first process contract supports discard or bounded-capture output. Capture
has fixed byte ceilings for stdout and stderr and reports truncation; it never
buffers unbounded output. Timeout is optional and bounded when present.
Explicit cancellation kills and reaps the contained process tree. Phase 3 uses
a kill-on-close Windows Job Object and a Unix process group for descendant-tree
termination.

Locally created executable actions become trusted only through an explicit
executable selection/approval flow. Imported actions are disabled until the
user approves their resolved executable identity. Trust grants are local,
profile-scoped, excluded from export, and revoked when the executable mapping
or resolved identity changes. A Lua caller additionally needs its own process
capability grant; toolbar trust never grants Lua ambient process access.

### Evidence

The `toolbar_process_spike` integration test compiles a standalone Rust fixture
outside the application's Cargo binary targets and launches it without a shell.
On Windows it preserves empty arguments, spaces, embedded quotes, trailing
backslashes, Unicode, and the selected working directory exactly. A second
test proves that the owned child can be killed and reaped within a bounded
deadline. The same harness is portable for Linux and macOS CI; full three-OS
acceptance was originally a Phase 4 requirement (amended below).

Phase 3 production tests additionally exercise direct completion, bounded
capture, cancellation, and timeout through the application runner. Frontend
unit and Edge tests cover local approval IPC, current-platform mapping, and
nested-menu routing. The original three-OS packaged Phase 4 gate is amended
below.

### Acceptance Gate Amendment (September 28, 2026)

Phase 4 requires recorded native release-app toolbar/helper acceptance on both
Windows and Linux, plus Windows screen-reader and narrow/256-item UI evidence.
The release executable is sufficient on Windows; installing the MSI or NSIS is
not an additional requirement. Portable runner tests do not replace either
native app run. Phase 4 stays open until both platform matrices pass.

Real-Mac release-app process/helper acceptance and VoiceOver traversal and
focus acceptance move to a separate **blocking MVP3 macOS release gate**. They
are deferred from Phase 4, not waived or inferred from Windows/Linux results;
no macOS release may pass that gate without recorded results on a real Mac.
Toolbar actions inherit the app environment and discard output by default;
the minimal environment, separated captured streams, and 64 KiB truncation
flags belong to the distinct Lua/capture runner contracts, not toolbar toasts.

### Detached Launch Amendment (October 15, 2026)

The contained runner fits actions that finish: it times out and kills the
process tree when the action ends. A GUI editor such as VS Code becomes a
long-lived process when it is not already running, so the runner would close
it. Alpha UX R10 therefore adds one **detached launch** path, limited to the
suggested **Open in VS Code** toolbar item:

- Rust alone detects the editor (Windows: the per-user
  `%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe`, then the machine-wide
  `%ProgramFiles%` install; Linux and macOS: an executable `code` in an
  absolute `PATH` directory, then the macOS application bundle). The frontend
  never supplies the executable path to launch.
- Trust uses the existing local approval store, keyed by profile, the fixed
  item ID `suggested.openInVSCode`, and the canonical executable identity, so
  a moved or replaced editor asks again. Profile export never carries it.
- The only argument is the canonicalized focused folder; there is no shell,
  template expansion, or user-configured argument list.
- The process is started with null standard streams, outside the Job Object
  or process group, with no timeout or cancellation; Tycho reaps the launcher
  but does not own the editor.

User-configured executable buttons still use the contained runner. Extending
detached launch to configured items needs a further amendment.

### Shared toolbar customization amendment

The existing Workspace row (ADR-023) is a third action surface, not a
second application toolbar. It accepts 64 custom items in addition to its
four fixed display groups. Profile schema v2 keeps v1 primary actions and
adds exact primary/middle click bindings. Right-click is for editing.
Local executable approval includes the action slot as well as profile,
surface, item, launch mode and canonical path. Legacy approvals are primary
only. Layout Apply neither approves programs nor saves personal scripts;
copied Lua references keep their original local script identity.

Optional v2 button metadata includes `tooltip`, `displayMode` and `shortcut`.
ADR-030's existing listener dispatches profile shortcuts to the primary
action, even on hidden bars. Bar visibility is not command authorization.
Disabled buttons, disabled parent menus, command preconditions, conflicts
and program approvals still apply. Rust checks a shortcut invocation against
the button's assigned chord and primary slot. Preview is read-only and
uses the native argument expander; running a test uses the normal approved
execution path, never a second process launcher.

### Pane Action Bar And Detached Executable Amendment (November 5, 2026)

Adopted with Alpha UX R22 ([Pane Action Bar](manual/04-tabs-and-split-panes.md#pane-action-bar)).

- **Second surface.** In addition to the main toolbar, Tycho may render one
  **pane action bar** between the two file panes while the view is split. It
  uses schema version 1 unchanged (the same item kinds, validation, menu
  depth, and Tycho-command, plugin-command, and executable actions) with its
  own limit of 64 items. It is stored per profile beside the main toolbar
  configuration and is never rendered in single-pane view. Any other toolbar
  surface needs a further amendment.
- **Trust is per surface.** Local approvals are keyed by profile, surface
  (`mainToolbar` or `paneActionBar`), item ID, launch mode, and canonical
  executable identity. Existing approvals migrate as `mainToolbar` and
  `contained`. Profile export still excludes all approvals.
- **Two-pane context.** The action context gains the other pane's folder and
  selection. Rust revalidates that each pane's selected paths belong to that
  pane's folder. It adds these template variables: `leftPath`, `rightPath`,
  `otherSelectedPath`, `otherSelectedPaths`, `leftSelectedPaths`, and
  `rightSelectedPaths`. They expand only while the view is split; otherwise an
  action that uses them is unavailable.
- **Detached launch for configured executables.** An executable action may
  declare `launch: "detached"` (the default is `"contained"`). A detached
  action still uses Rust-owned template expansion, a direct process API
  without a shell, revalidated paths, and local approval. It runs with null
  standard streams, outside the Job Object or process group, and without a
  timeout or cancellation; Tycho reaps only the launcher. Changing the launch
  mode revokes the approval. Lua callers may not request detached launch.
- **Consequences.** `toolbar_contracts` gains the surface, launch mode, and
  two-pane context. The frontend reuses one toolbar editor for both
  surfaces. The Open in VS Code Detached Launch Amendment above becomes a
  special case of this rule.
- **Implementation notes (November 26, 2026).**
  - `toolbar_contracts.rs` adds `LaunchMode` (`contained` by default) and an
    optional `SplitPaneContext`. A two-pane variable without that context is
    a missing value, so the action does not run.
  - `toolbar_execution.rs` adds `ToolbarSurface`. Approval records gain
    `surface` and `launch` fields whose serde defaults (`mainToolbar`,
    `contained`) migrate existing records as they load. Invocation enforces
    each surface's item limit.
  - `process_execution::spawn_detached` is the one detached runner: no
    shell, null standard streams, a new process group
    (`CREATE_NEW_PROCESS_GROUP` on Windows), no timeout, and a thread that
    reaps only the launcher. Its outcome is `launched`. Open in VS Code now
    calls it, with unchanged flags. Lua's process access maps `launched` to
    a failure, and Lua callers cannot request it.
  - `folder_compare.rs` adds the read-only `compare_directories`,
    `cancel_directory_comparison`, and `compare_files` commands for the
    bar's built-in Compare buttons. They run no external tools.

### Consequences

- Phase 1 owns an idempotent migration from the flat toolbar configuration.
- Phase 3 implements the production runner, typed outcomes, output ceilings, timeout,
  cancellation registry, and platform process-group behavior.
- Profile import/export carries action configuration but never local trust.
- Existing command-registry enablement remains authoritative for migrated
  Tycho-command buttons.
- (Detached Launch Amendment) `developer_tools.rs` owns detection and calls
  the shared detached runner; `toolbar_execution.rs` exposes only an
  approval check.

---

## ADR-026: Lua Is Tycho's Native Customization Language

**Status:** DECIDED (MVP3 foundation selected September 10, 2026)
**Date:** 2026-09-10
**Affected Components:** plugin runtime, commands, toolbar/menu contributions,
native capabilities, Open VSX compatibility

### Problem

Tycho needs a customization layer suitable for both small personal workflows
and installable plugins. Dynamic toolbars require predicates and handlers that
cannot be represented by static command metadata alone. At the same time,
Open VSX is a registry of VS Code-compatible artifacts, not a runtime or a
security boundary; many registry extensions require Node or unsupported VS
Code APIs and cannot run safely inside Tycho's webview.

### Decision

Lua 5.4 is Tycho's primary native customization and plugin language. Personal
scripts and packaged Tycho plugins share one versioned `tycho.*` API. Rust owns
all privileged filesystem, process, Git, network, clipboard, and native UI
operations behind explicit capabilities and typed requests.

Downloaded or shareable Lua executes in a dedicated `tycho-lua-host` helper
process. It is not loaded into `tycho-tauri.exe`. The host exposes no generic
Tauri IPC, shell, filesystem, process, network, native-module, or environment
access. The main process validates capability grants and current invocation
context before performing privileged work. Runtime limits and helper
termination contain infinite loops, memory exhaustion, malformed protocol
traffic, and crashes.

Lua toolbar and menu APIs publish normalized contribution descriptors. They do
not mutate SolidJS UI directly. App-owned renderers retain ownership of
accessibility, focus, overflow, menu depth, and visual behavior. Dynamic
visibility and enablement predicates are pure, snapshot-bound, resource-limited
functions; privileged or asynchronous APIs are unavailable while predicates
run.

API v1 exposes structured process execution with an executable, argument
array, optional working directory, bounded output policy, timeout, and
cancellation. It does not expose arbitrary shell command strings. A future
shell API would require a separate high-risk capability and ADR.

Open VSX remains the source for declarative VSIX themes and a future curated
VS Code web-extension compatibility lane. `@codingame/monaco-vscode-api` is an
adapter into Tycho's shared command, contribution, and Rust capability brokers;
it is no longer the primary Tycho plugin API. Tycho will advertise only tested
web-extension/API compatibility. Node and native extensions remain
unsupported unless a later decision adds an isolated host.

### Initial Delivery

1. Prove a versioned, bounded JSON-lines Lua helper with dangerous standard
  libraries absent, script-size and execution limits, and process-level
  restart containment.
2. Define language-neutral capability, lifecycle, command, and contribution
  contracts shared by Lua and the future VS Code adapter.
3. Deliver an explicitly enabled personal `init.lua` workflow with commands,
  dynamic toolbar contributions, selection reads, notifications, and
  structured process execution.
4. Add manifest-based packaged Lua plugins only after the personal API and
  permission model stabilize.
5. Add curated executable VSIX compatibility after the shared broker and Rust
  capability boundary are proven.

Phase 5 implements `ProcessRun` for personal Lua and manifest-based packages.
Approval is local, plugin-scoped, and bound to the exact requested capability
set. The API exists only during command invocation, permits at most eight calls
and five minutes of aggregate process time, starts direct children with a
minimal environment, bounds each captured stream to 64 KiB, and contains the
process tree. Cancellation is correlated by invocation ID. Revocation or helper
failure removes live contributions immediately; recovery starts a fresh helper
on the next explicit operation and never replays the failed command.

### Consequences

- Users can customize Tycho without writing or recompiling Rust.
- Tycho owns and versions a product-specific Lua API, documentation, packaging
  format, compatibility policy, and security model.
- Lua and VS Code compatibility do not become competing UI systems: both
  publish the same normalized contributions and commands.
- Open VSX availability does not imply Tycho runtime compatibility.
- The MVP2 declarative-extension boundary in ADR-017 remains in force until an
  executable workstream passes its security gates.

### Relationship To ADR-012

This ADR supersedes ADR-012 only where ADR-012 makes
`@codingame/monaco-vscode-api` the primary plugin strategy or broadly implies
that registry extensions run unchanged. ADR-012 continues to govern the
implementation of the curated VS Code web-extension compatibility adapter.

---

## ADR-025: Saved Tab Groups Are Profile-Owned Snapshots

**Status:** DECIDED (post-MVP2 tab workflow enhancement)
**Date:** 2026-09-10
**Affected Components:** directory tabs, split panes, workspace profiles,
Settings

### Context

Users need to capture a pane's multi-directory working set and reopen it later,
including repeated restores and restores into either split pane. Persisted
runtime tab IDs would collide, while recently closed tabs have different,
short-lived recovery semantics.

### Decision

Store named tab groups in workspace schema v8 as profile-owned ordered tab
snapshots. Persist path, lister presentation, Explorer source, and active tab
index; exclude runtime IDs and navigation history. Every Add or Replace restore
allocates fresh IDs. `paneStore` owns atomic restore and close invariants, while
the workspace store mirrors only group mutations into the active profile so an
unrelated live layout is not implicitly saved. Recently closed history remains
session-only and bounded to ten entries per pane. Settings schema v21 owns the
visible-by-default tab-actions ellipsis preference.

### Consequences

- One group may be restored repeatedly or into both panes without ID clashes.
- Add is non-destructive; Replace records displaced tabs for session recovery.
- A lone primary pane retains one tab; split promotion and closure reuse the
  existing pane invariants.
- Hiding the ellipsis cannot remove right-click, command, or Settings access.

## ADR-024: Explorer Section Presentation Is Profile-Owned

**Status:** DECIDED (post-MVP2 Explorer customization)
**Date:** 2026-09-10
**Affected Components:** Explorer tree, Settings, workspace profiles

### Context

ADR-016 correctly makes section discovery, identity, labels, contents, and
default order platform-owned. Users also need to remove irrelevant sections
from their working view and arrange the remaining catalog for their workflow.
Persisting a copied Windows or Linux catalog would make profiles brittle when
moved between platforms or when a later release adds a section.

### Decision

Store an `explorerSectionConfig` in each normalized Settings snapshot with an
ordered list of open-string section IDs and a hidden-ID list. Rust continues to
publish the complete live catalog. The frontend places configured IDs that are
available first, appends newly discovered IDs in platform order, and then
filters hidden or platform-empty sections when building the tree. Unknown and
temporarily unavailable IDs remain in the profile so cross-platform profile
use does not discard preferences.

Settings provides a dedicated Explorer category with show/hide checkboxes,
pointer reordering, accessible up/down controls, and reset to platform
defaults. Every section may be hidden. Visibility remains independent from the
global collapsed-section record, so showing a section restores its previous
expanded or collapsed state. A hidden section remains a valid per-tab source;
source-constrained reveal simply has no visible branch to target and does not
fall back to another duplicate path.

### Consequences

- Settings schema v20 carries Explorer section presentation with workspace
  profiles; the active global Settings record remains only the session cache.
- New platform sections appear visible by default without a frontend allowlist.
- Renaming sections, changing their contents, custom section registration, and
  moving collapse state into profiles remain outside this decision.

## ADR-023: Shell-Level Workspace Toolbar Owns Cross-Pane Display Controls

**Amendment (ADR-027):** The optional row may interleave custom items and
reorderable display groups. The Layout popover remains independent of row
order and visibility.

**Status:** DECIDED (post-MVP2 shell/UX enhancement)
**Date:** 2026-09-09
**Affected Components:** Center panel header, `WorkspaceShell`, `Panel`,
settings persistence

### Context

Density and Split controls lived in an unlabeled `.global-toolbar` row inside
the file lister, duplicated per pane region, while the center panel's header
only showed a decorative "Workspace" title. Control Layout, Control
Visibility, and New-tab Organization were only reachable through the full
Settings dialog, with no quick, discoverable access above the panes they
affect.

### Decision

A single `WorkspaceDisplayToolbar` renders as the center panel's header
content, replacing the "Workspace" title, and hosts Control Layout, Control
Visibility, New-tab Organization, Density, and Split as labeled, accessible
controls spanning both File Listers. A `workspaceToolbarConfig` profile
setting (master `enabled` flag plus a `hidden` group list, mirroring the main
toolbar's config pattern) lets users disable the toolbar entirely — removing
the header row rather than leaving empty space — or hide individual groups
while keeping them configurable from Settings. Lower-priority groups collapse
into an accessible overflow menu under container-width pressure. Per ADR-018,
each pane's own view mode, sort, filter, columns, hidden-items toggle, and
active-tab organization remain in `ListerChrome`; this ADR only relocates
settings that already applied identically to both panes or seeded new tabs.

### Consequences

- One toolbar location for cross-pane display defaults instead of two
  disconnected areas (an unlabeled per-pane row and the Settings dialog).
- Settings schema v19 added `workspaceToolbarConfig`; its original
  missing-value default was enabled, later changed by the R7 amendment below.
- The four committed Playwright lister-layout baselines were intentionally
  refreshed because removing the old in-pane toolbar changes captured pixels;
  this is expected and does not indicate a `ListerChrome` regression.
- Does not reopen or modify ADR-018's per-tab presentation contract.

### Layout Popover Amendment (October 16, 2026)

The Alpha UX R7 Layout Popover keeps the cross-pane controls and their
profile-owned settings from this ADR, but changes how users reach them:

- A fresh profile hides the workspace display toolbar row. Existing profiles
  with an explicit `workspaceToolbarConfig.enabled` value retain that choice;
  a missing value normalizes to the new hidden-by-default value.
- Control Layout, Control Visibility, New-tab Organization, and Density remain
  available in the View menu and in a **Layout** popover. The popover is
  reachable from a title-bar button and **Manage → Layout…**; hiding the
  workspace row does not remove access to these settings.
- Split orientation moves to a Single / Vertical / Horizontal segmented
  control at the end of the main toolbar.
- Main-toolbar placement is a profile setting: **Separate row** remains the
  default; **Compact — in the title bar** places the main toolbar in the
  draggable title-bar spacer and removes its separate 32 px row. Menu access
  and window dragging must remain available in compact mode.
- `Ctrl+Alt+B` toggles the Secondary side bar. The `B` key is reserved by the
  Directory Hotlist and cannot be assigned to a conflicting hotkey. Existing
  conflicting `B` assignments are cleared during normalization.

This amendment does not change ADR-018's per-tab presentation state or ADR-027's
application-toolbar process and trust contracts.

## ADR-022: Explorer Following Is Per Tab and Source-Constrained

**Status:** DECIDED (post-MVP2 Explorer navigation enhancement)
**Date:** 2026-09-03
**Affected Components:** Explorer tree, directory tabs, split panes, workspace
and settings persistence

### Context

The same directory can appear under Places, Favorites, Recent, and other
platform sections. Path-only tree reveal selected the first duplicate and
could reopen Recent whenever navigation added a new MRU entry.

### Decision

Persist one open-string `explorerSourceId` on each primary and secondary
directory tab. Normal navigation preserves it, selecting another path-backed
Explorer section replaces it, new tabs inherit it, and Recent or Trash clears
it. Exact and lazy-ancestor reveal is constrained to that source branch.
Platform-owned labels and tree nodes remain live and are not persisted.

**Windows Libraries handoff amendment (owner decision, November 7, 2026):**
when a Libraries-bound tab navigates to a physical path outside every rendered
Library root or collection member, switch that tab's persisted source to
`this-pc` if a visible This PC drive contains the path. This includes breadcrumb
ancestors, new tabs, and both panes. Subsequent navigation and restart keep
This PC; selecting a Library again explicitly restores Libraries. Virtual
Library paths and paths inside Library roots retain their source. This is a
narrow exception to normal source preservation, not a general duplicate-branch
fallback; absent or hidden This PC drives and other sources are unchanged.

Collapse state remains global. A profile setting either reopens the source on
the next navigation or respects manual collapse until the user expands it.
An independent, default-on profile setting controls whether a followed
highlight scrolls into the visible tree area. Disabling it retains source
expansion, lazy loading, and selection while leaving the viewport stationary.
Tree reads fetch one level per request; deep reveal explicitly awaits each
missing ancestor and defers optional scrolling until the exact row is rendered.
Legacy collapse records migrate once with Recent forced closed; later explicit
Recent expansion is preserved.

### Consequences

- Recent continues receiving navigation history without hijacking reveal.
- Primary and secondary tabs follow independently across restart and profile
  save/load.
- Future path-backed platform sections work without a frontend allowlist;
  only Recent and Trash are excluded.

---

## ADR-021: Visible Physical Directories Use Debounced Native Invalidation

**Status:** DECIDED (post-MVP2 file-lister enhancement)
**Date:** 2026-09-02
**Affected Components:** Rust filesystem observation, primary and secondary
file listers, directory loading

### Context

Files created, renamed, modified, or removed by Tycho's terminal or another
process left a visible file lister stale until manual Refresh. Parsing terminal
commands would be shell-specific, would miss editors and other applications,
and would cross the terminal privacy boundary.

### Decision

Watch only physical directories currently visible in the primary and secondary
listers. Reconcile the complete desired set atomically in Rust, canonicalize
and deduplicate native watches, and retain frontend aliases for routing when
symlinks or equivalent paths resolve to the same directory. Use `notify`
non-recursively and debounce create, modify/rename, and remove events for
250 ms. Ignore access events.

Watcher events carry invalidated path aliases rather than directory contents.
Matching panes reload through `list_directory`, with per-controller request
generations preventing stale responses from winning. Watch failures are
non-fatal and preserve manual Refresh. Virtual Trash and libraries, inactive
tabs, recursive subtree changes, the Explorer tree, search indexes, and
terminal current-directory synchronization are excluded.

This app-level behavior does not implement the MVP3 extension runtime or its
future plugin-facing filesystem watch API.

### Consequences

- Terminal, editor, Git, script, and other external changes converge through
  one source-independent path.
- At most one native watch exists per canonical visible directory, including
  when both panes display aliases of the same directory.
- App-owned file operations retain immediate explicit refreshes; watcher
  events provide eventual consistency for external changes.
- Explicit and watcher-driven background refreshes reconcile entries by path,
  keep existing rows mounted, and preserve surviving selection. Blocking
  loading presentation remains reserved for initial loads and navigation.
- Manual Refresh remains the recovery path for unavailable or missed native
  events.

---

## ADR-020: Production Diagnostics Are Local, Bounded, and Data-Minimized

**Status:** DECIDED (post-MVP2 hardening)
**Date:** 2026-09-01
**Affected Components:** Tauri startup, native failure boundaries, frontend
runtime error handling, Settings, support workflows

### Context

Release builds previously reduced most failures to transient user-facing
toasts. Browser console output and stderr were not a durable diagnostic source,
especially for packaged Windows builds without a console. A file manager also
handles sensitive paths, filenames, commands, clipboard data, and future
credentials, so indiscriminate message or stack logging would create a privacy
risk.

### Decision

Use the official Tauri v2 logging plugin for local warning/error files in the
platform-standard application log directory. Retain at most one active file
and four archives, each limited to 1 MiB. The logger accepts only Tycho's
dedicated diagnostics target, preventing dependency messages from entering the
persistent files.

Persistent records contain stable, allowlisted event codes. They must not
contain raw filesystem paths, filenames, terminal commands or output,
clipboard contents, shell descriptors, environment values, credentials,
exception messages, or stack traces. The frontend can report only a closed set
of event identifiers through a typed IPC command. Rust panic capture likewise
records only a fixed event code before delegating to the existing panic hook.

Logs are enabled locally by default and are never uploaded automatically.
Settings exposes the retention policy and an **Open logs folder** action, but
does not read, display, export, or transmit log contents.

### Consequences

- Packaged failures retain a small cross-platform support trail.
- The maximum managed log footprint is approximately 5 MiB.
- Expected user-level filesystem errors remain transient unless they indicate
  an internal failure boundary worth a stable diagnostic event.
- Rich crash reporting, telemetry, analytics, and support-bundle export remain
  separate opt-in product decisions.

---

## ADR-019: File Actions Use Providers With Native-Menu Escape Hatches

**Status:** DECIDED (post-MVP2 action-provider workstream)
**Date:** 2026-08-13
**Affected Components:** file-list context menus, pane command routing,
Settings and profile persistence, native platform adapters, future plugin
commands

### Context

Tycho's app-owned context menus expose its own file operations, but host file
managers can add type-aware commands such as archive extraction, source-control
actions, and application services. These mechanisms are not portable. Windows
offers reusable Shell COM menus; KDE uses service-menu desktop files; GIO
exposes application handlers rather than arbitrary Nautilus commands; and
macOS Services are hostable while Finder Sync and Finder-only Quick Actions
are not generally importable.

Flattening every platform mechanism into HTML would lose owner-drawn and
dynamic behavior. Loading every extension into the Tauri process would also
let a faulty third-party handler hang or crash Tycho. Keeping all native
actions in submenus, however, would add pointer travel to common workflows.

### Decision

Introduce one typed action broker over app-owned and native providers. The UI
consumes `ActionDescriptor` records and does not depend on provider identity.
Providers may return commands, submenus, separators, or an opaque
`nativeMenu` action when safe translation is impossible. Invocation uses
short-lived opaque tokens that are revalidated against canonical current
selections; command lines, CLSIDs, and arbitrary native payloads never cross
into the webview.

Users can select **Tycho-rendered**, **Native**, or **Hybrid** presentation per
profile, with capability-aware per-provider overrides. Every mode keeps the
applicable common actions in the first popup near the pointer. Hybrid adds a
complete native-menu entry after common, pinned, learned, and safely
translated actions. Provider loading is asynchronous and cannot move existing
common-action targets.

Windows Shell handlers run in a versioned helper process because they are
third-party in-process COM components. Timeout, crash recovery, stale-session
rejection, and a Tycho-rendered fallback are part of the feature contract.
KDE support may parse authorized service-menu desktop files but must not load
dynamic Dolphin binary plugins. GNOME support remains within host-neutral GIO
capabilities and does not load Nautilus extensions. macOS support may host
AppKit Services but must not claim Finder-only extension parity.

`PluginProvider` remains contract-only until MVP3 supplies vetted executable
extension lifecycle, permissions, and isolation. This decision does not relax
ADR-017 or permit code execution from declarative theme extensions.

### Consequences

- Tycho can expose portable and desktop-specific commands through one menu
  model without pretending that every platform has the same extension API.
- Native fidelity remains available when a command cannot be represented by
  the app-owned renderer.
- Common actions stay fast and predictable while slower providers load or
  fail independently.
- Windows adds a helper binary and protocol that require explicit packaging,
  watchdog, security, and real-host validation.
- Pins and learned rankings require stable action IDs. Learning is opt-in,
  stores no path or filename identity, and remains separate from explicit
  pins and optional usage statistics.

The phased implementation and acceptance gates are maintained in
[`PLANS/ACTION-PROVIDERS.md`](PLANS/ACTION-PROVIDERS.md).

---

## ADR-018: File Lister Controls Use Composable, User-Selectable Layouts

**Status:** DECIDED (MVP2)
**Date:** 2026-07-30
**Affected Components:** file-list tabs and presentation state, primary and
split listers, Settings, workspace/profile persistence

### Adaptive workspace amendment (December 22, 2026)

ADR-031 supersedes the variable-width Inspector presentation below. All
three visibility levels retain Minimal's full-height 34 px View, Organize
and Utility groups (5/4/2 buttons), with independent scrolling on short
panes. Keep advanced controls available and pane-local. This does not
change Clean as the default or migrate existing layout preferences.

### Lister Context

The file-lister UX exploration produced four useful but different control
arrangements: a compact Command Capsule, content-oriented Section-Led headers,
an Adaptive Command Bar, and a persistent Control Rail. Choosing only one
would discard useful workflows; implementing four independent listers would
duplicate behavior and inevitably let sorting, keyboard, accessibility, and
split-pane semantics drift.

### Selected Lister Architecture

Implement one lister data, command, and presentation-state model with four
profile-selectable **control layouts** in **Settings → File Lister**:

| Layout | Purpose |
| --- | --- |
| **Clean** | Compact View/Sort capsules and overflow; product default |
| **Balanced** | Adaptive command bar with common controls visible |
| **Section Focus** | Prominent Directories/Files headers with counts and actions |
| **Inspector** | Collapsible, fully labelled presentation rail |

The layouts arrange the same shared controls and never fork file-list
behavior. Every layout includes a variant of the Directories/Files section
model, responsive priority collapse, and a persistent indicator whenever the
active tab shows hidden items. Every layout reaches the same complete
advanced-options body. Clean opens it from either capsule, Balanced keeps
common controls inline, Section Focus gives its section headers a shared
sort-direction action, and Inspector also exposes expanded controls directly
in a sibling rail beside the pane content. Inspector Minimal uses a slim tool
rail with direct View and Organize icon toggles followed by hidden-item and
complete-options access instead of reserving an empty labelled surface.
Standard directly groups View, Sort, and Organize. Expanded adds Filter and
Columns in a sectioned, scrolling body, while the hidden-item state and
complete-options action remain pinned in the footer.

`listerControlLayout` and `listerControlVisibility` are profile settings.
Control visibility (`minimal`, `standard`, `expanded`) is independent from
item density (`compact`, `comfortable`, `spacious`). Layout changes affect
chrome only: they never rewrite an open tab's mode, sort, separation, hidden
visibility, columns, filter, or section-collapse state.

Complete presentation state belongs to each directory tab. New tabs are
seeded from profile defaults with Directories/Files sections enabled and hidden
items off. Moving a tab between panes preserves that state. The selected layout
applies symmetrically to primary and split listers, with responsive collapse
inside each pane; it does not silently change when a pane narrows.

Split workspace restoration is also user-configurable. A profile setting named
`restoreSplitWorkspace` defaults to `true`. When enabled, startup and workspace
profile loading restore the saved split orientation, divider ratio, secondary
tabs and their active tab, and the last focused pane. When disabled, Tycho
starts or loads the profile in single-pane mode with only the primary tab strip
instantiated. Closing a split records a single-pane workspace, so a deliberately
closed split does not reappear on the next launch.

Split restoration is workspace state rather than lister presentation: each
secondary tab still owns its own complete presentation record. Malformed or
legacy split data must fall back safely to a single primary pane. Divider ratios
are clamped to the supported range, tab IDs are unique across both panes, and
an empty or invalid secondary tab strip cannot produce a restored split.

### Lister Architecture Consequences

- Users can choose a clean, balanced, section-centric, or persistent-control
  workflow without losing capabilities or learning different commands.
- One shared component family and command path prevents behavior drift.
- Four layouts multiplied by three control levels and three densities create a
  larger visual test surface; use pairwise coverage plus critical defaults
  rather than an exhaustive matrix.
- Inspector must collapse to a rail handle in narrow panes, while all layouts
  retain keyboard access and the hidden-items-visible indicator.
- The existing path-keyed tab view persistence must migrate to stable
  serialized tab records before complete same-path tab independence is true.
- Workspace schema v6 persists an optional split layout and secondary-tab
  records after schema v5 delivered primary-tab persistence. Settings schema
  v13 adds `restoreSplitWorkspace` with a default of `true`; this is an MVP2
  workspace behavior, not an MVP3 feature.

### Lister Rendering Contract

The selected design and Settings preview are maintained in
`docs/renderings/09-File-Lister-Concepts/05-Selected-Multi-Mode/`. The four
source concepts remain as rationale and regression references, not separate
production implementations.

---

## ADR-017: Declarative Theme Extensions Use a Native, Opt-In Open VSX Boundary

**Status:** DECIDED (MVP2)
**Date:** 2026-07-29
**Affected Components:** `extensions.rs`, `vsix.rs`, `openvsx.rs`, appearance
and icon-theme stores, Settings

### Context

Tycho needs to accept useful VS Code-compatible color and icon themes before
the future MVP3 executable plugin runtime exists. Treating a `.vsix` as a
normal plugin would give untrusted downloaded code filesystem or command access
far beyond what is required to render a theme. The online registry path also
needs to work with organization-managed certificate roots without accepting
arbitrary redirect destinations or insecure TLS fallbacks.

### Decision

Support only the declarative contribution subset needed for appearance:
`contributes.themes`, `contributes.iconThemes`, and
`contributes.productIconThemes`. The Rust backend owns extension installation,
removal, file reads, and all registry traffic. It validates/stages archives
before atomic install and never executes an extension `main`, JavaScript, native
binary, command, or webview.

Local `.vsix` installation is available without network access. Open VSX
browsing is off by default and requires explicit Settings opt-in. The native
client accepts HTTPS registries, with HTTP limited to exact loopback hosts for
local registries. API and metadata URLs stay same-origin. For the canonical
`https://open-vsx.org` registry only, VSIX downloads may redirect to the fixed
official artifact origin `https://openvsx.eclipsecontent.org`; custom registries
cannot use that exception. TLS uses Rustls platform verification so the OS trust
store remains authoritative, including managed roots, with hostname and chain
verification still enforced.

### Consequences

- Users can install and automatically apply supported color/file/product icon
  themes from a local VSIX or Open VSX, then uninstall them cleanly.
- Archive and response limits, sanitization, path/symlink checks, same-origin
  rules, redirect bounds, and query bounds are part of the security contract.
- No certificate-bypass switch, arbitrary download redirect, or extension-code
  execution path exists in MVP2.
- MVP3's Monaco VS Code API work remains an independent executable-plugin
  decision under ADR-012; this ADR does not pre-approve its capabilities.

### Follow-Up

Phase 7 adds a local stub-registry E2E path, broader lifecycle coverage, and
the remaining documentation/validation matrix. Selective unpkg acquisition,
response caching, and pagination are deferred.

---

## ADR-016: Explorer Sidebar Sections Are Platform-Owned

**Status:** DECIDED (MVP2)
**Date:** 2026-Q3
**Affected Components:** Explorer sidebar, `sidebar_locations` Tauri module, `FileTreeView`

### Decision
The backend, not the frontend, decides which sections are available, what they
are called, and their default order. ADR-024 permits a profile-owned frontend
presentation override for visibility and order without changing that catalog.
`get_sidebar_locations` returns a `SidebarLocationsSnapshot { platform,
sections[], warning }` where every section carries `id`, `label`, `source`
(`platform` or `workspace`) and `hideWhenEmpty`. The frontend renders the list
after reconciling that optional presentation override.

Each platform declares its own catalog:

| Platform | Sections |
| --- | --- |
| Linux | Places · Favorites · Devices · Network · Recent · Trash · Libraries |
| Windows | Places · Quick Access · This PC · Network · Cloud Storage · Libraries · Linux · Recent · Recycle Bin |
| Other (fallback) | Places · Favorites · Recent · Trash · Libraries |

Series 13 amendment: Linux and the generic fallback provide the same
`hideWhenEmpty` Libraries slot as Windows, without OS-discovered items.
This lets the existing ADR-014 overlay expose collections created in the
new panel. No native Library files are written.

`source: "workspace"` marks the sections whose contents come from Tycho state
rather than the OS (Favorites/Quick Access, Recent, Trash/Recycle Bin); the
backend supplies only their identity and label.

Windows "Quick Access" is Tycho's existing Favorites section under the name
Windows users expect, paired with a pin affordance on user folders, cloud roots
and libraries. Tycho does not read the Windows shell Quick Access or jump list.

### Rationale
- Section vocabulary is genuinely platform-specific: "Devices" and "This PC"
  are not the same concept, and a shared union would show empty or misleading
  sections on every platform.
- Keeping labels in Rust means adding macOS ("Locations", "iCloud Drive") is a
  catalog change, not a frontend refactor.
- `hideWhenEmpty` lets Windows declare Cloud Storage, Libraries and Linux
  unconditionally while machines without OneDrive, libraries or WSL see a clean
  sidebar.
- Reusing Favorites for Quick Access keeps one pin model, one persistence
  format, and one set of context-menu actions across platforms.

### Consequences
- `ExplorerSectionId` is an open `string`; the frontend can no longer switch
  exhaustively on section ids and falls back to neutral copy for unknown ones.
- Persisted `collapsedSections` records are merged over defaults rather than
  discarded on shape mismatch, so a catalog change never resets a user's
  sidebar.
- Windows drive reactivity is polled (`GetLogicalDrives` plus mapped-share
  fingerprint, 1.5 s) instead of `WM_DEVICECHANGE`, which would require
  subclassing Tauri's window procedure.
- Windows shell namespace items (Gallery, shell-extracted icons) and Empty
  Recycle Bin remain out of scope. ADR-015's GIO-based Linux discovery is
  unchanged; it now simply publishes its results through the section catalog.

---

## ADR-014: Libraries Are User-Editable Through a Frontend Overlay

**Status:** DECIDED (MVP2)
**Date:** 2026-Q3
**Affected Components:** Explorer sidebar, `workspaceStore`, `FileTreeView`,
`FileListView`, `list_paths` Tauri command

### Problem
ADR-016 makes the Explorer sidebar catalog platform-owned, which means the
Libraries section is exactly whatever `*.library-ms` descriptors Windows
publishes. Users want the opposite: to build their own collections of files
and folders gathered from anywhere on the machine, and to get rid of
pre-defined libraries they never use.

### Options Considered
1. **Write through to the OS.** Create and edit real `.library-ms` descriptors,
   and delete the ones the user removes.
2. **Move Libraries to a workspace-owned section.** Give up the platform
   libraries entirely and make the section purely Tycho state.
3. **Keep the platform section and overlay workspace state on top of it.**

### Decision
**Option 3.** Libraries stays a `source: "platform"` section — ADR-016 is
unchanged and the backend keeps publishing the machine's libraries. The
frontend composes the rendered section as:

```
rendered = (platform libraries − hiddenLibraryIds, user overrides applied)
           ++ userLibraries
```

Both `libraries` and `hiddenLibraryIds` live in the workspace snapshot
(`WORKSPACE_STATE_VERSION` 4, migrated from 3 by defaulting both to `[]`), so
they travel with workspace profiles like Favorites and Recent do.

Concrete semantics:

- **A library is a flat, explicit collection.** It holds a list of absolute
  paths to files and folders. Adding a member never moves or copies anything,
  and removing a member never deletes anything.
- **Library rows are expandable branches**, addressed by the virtual path
  `tycho://library/<id>`. Expanding one lists its directory members (files are
  browsed in the file list, as everywhere else in the tree); the children are
  fetched with `list_paths` instead of `read_dir_tree`. When the membership
  changes the cached children are dropped and re-fetched immediately, so an
  already-expanded library shows a newly added folder without being collapsed
  first.
- **Ids are stable slugs** (`work`, `work-2`, …) derived once from the label, so
  renaming a library does not invalidate a persisted virtual path.
- **Pre-defined libraries become editable on first edit ("adoption").** A
  pristine platform library renders exactly as the platform published it. The
  first time the user adds something to it, an override entry keyed by the
  *platform* id (`library:Documents`) is created and seeded with the folder the
  platform resolved, then the new paths are appended. From then on the row
  behaves like a user-created library, and deleting the override ("Reset
  Library to Default") restores the platform row. Nothing is written to
  `.library-ms` in either direction.
- **Removing a pre-defined library hides it**, it does not delete it. The
  `.library-ms` file is never touched, and "Restore Default Libraries" un-hides
  everything. Hiding is applied before adoption, so a hidden library stays
  hidden whether or not the user has edited it.
- **`list_paths`** is a new Tauri command that stats an explicit set of paths
  and returns them as one `DirectoryListing`, sorted directories-first. Members
  that no longer exist are skipped rather than failing the whole listing.
- **The overlay runs before the `hideWhenEmpty` filter**, so a machine with every
  default hidden but one custom library still shows the section.

### Rationale
- Writing `.library-ms` files (Option 1) makes Tycho responsible for a
  Windows-only, undocumented XML format and for destructive edits to shell
  state that other applications depend on. The upside — libraries visible in
  File Explorer — is not worth that blast radius.
- Discarding the platform libraries (Option 2) throws away exactly the entries
  most users already curated.
- The overlay is portable: any platform that declares a `libraries` section
  gets the same editing model for free, and a platform that declares none loses
  nothing.

### Consequences
- Custom libraries are invisible to File Explorer and to other applications;
  they are Tycho state.
- `SidebarLocationKind` is a closed union generated from the Rust contract, so
  custom rows reuse `kind: "library"` and are discriminated by the presence of a
  frontend-only `libraryId` field.
- Hidden library ids can accumulate for libraries that no longer exist on the
  machine. They are inert (they simply match nothing) and are cleared by
  "Restore Default Libraries".
- Members are stored as raw paths, so moving or renaming a member outside Tycho
  leaves a stale entry. `list_paths` skipping missing members keeps that a
  cosmetic problem rather than an error state; a future watcher could prune
  them.
- An adopted library is frozen at the moment of adoption: if the platform later
  re-points the underlying `.library-ms` somewhere else, the override keeps the
  old folder. "Reset Library to Default" is the escape hatch.

---

## ADR-015: Linux Explorer Discovery Uses GIO Above the Desktop Storage Stack

**Status:** DECIDED (MVP2)
**Date:** 2026-Q3
**Affected Components:** Explorer sidebar, Linux Tauri integration

### Decision
Expose a platform-neutral sidebar snapshot over Tauri IPC. On Linux, read
Places from XDG user directories and observe mounted Devices/Network locations
through GIO `GVolumeMonitor`. Render these with Favorites, Recent, and a
virtual Trash location in one synthetic-root `@tycho/solid-tree` tree.

### Rationale
- GIO is the application-facing mount abstraction and includes GVfs when it is
  installed.
- On Omarchy, `udiskie` and UDisks2 continue to own automounting; Tycho should
  observe their results rather than duplicate policy or notifications.
- The existing filesystem command layer is path-based, so only mounts with a
  local path are currently advertised as navigable.
- One tree preserves coherent keyboard navigation, focus, expansion, and ARIA
  semantics while allowing folders to expand directly inside every section.

### Consequences
- Tycho does not call UDisks D-Bus directly and does not issue mount/unmount
  commands in this increment.
- Arbitrary `smb://`, `sftp://`, MTP, and camera resources require a future URI
  filesystem provider.
- Trash is not exposed as a filesystem directory. On Windows and FreeDesktop
  Linux, a dedicated provider lists `trash::os_limited` items and restores by
  each opaque item ID, preserving duplicate original paths. Empty Trash and
  permanent deletion remain outside this increment.

---

## ADR-001: Desktop Framework Selection – Tauri (Not Electron)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** Entire desktop shell, IPC layer

### Problem
Needed to select a cross-platform desktop framework for a file manager targeting Windows, macOS, and Linux.

### Options Considered
1. **Electron** – Mature, large community, heavy bundle (~150MB)
2. **Tauri** – Lightweight, native-adjacent, smaller bundle (~20–40MB)
3. **Theia** – IDE platform, over-scoped for file manager
4. **Bun desktop** (Electrobun) – Immature, limited ecosystem

### Decision
**Use Tauri 2 + Rust backend.**

### Rationale
- **Bundle size:** Tauri produces 20–40MB installers vs Electron's 150MB+
- **Performance:** Direct Rust I/O vs Node.js/V8 overhead
- **Security model:** Tauri's capability-based IPC is stronger than Electron's
- **Cross-platform:** Excellent Windows/macOS/Linux support
- **Extensibility:** Rust async/await for complex file operations
- **Learning:** Team familiarity with Rust; good investment

### Tradeoffs
- Smaller ecosystem compared to Electron (fewer plug-and-play libraries)
- Rust backend requires more careful API design than Node.js
- Build times slightly longer due to Rust compilation

### Future Reconsideration
Only if moving to web-first or multi-platform (e.g., mobile) strategy.

---

## ADR-002: Frontend Framework – SolidJS (Not React/Vue)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** All UI components, state management

### Problem
Needed a lightweight, reactive UI framework for high-performance file tree rendering and state management.

### Options Considered
1. **React** – Mature, large community, but extra bundle overhead via hooks and reconciliation
2. **Vue** – Good reactivity model, but similar bundle size to React
3. **SolidJS** – Fine-grained reactivity, minimal bundle, signals-based
4. **Svelte** – Compiler-based, small bundles, but less mature ecosystem

### Decision
**Use SolidJS 1.9+ with signals for state.**

### Rationale
- **Bundle size:** ~30KB minified (vs React's ~40KB)
- **Performance:** Fine-grained reactivity (no virtual diff like React)
- **Type safety:** Excellent TypeScript support
- **Signals model:** Perfect for file tree state (no context hell)
- **Vite integration:** Fast HMR, instant feedback during dev
- **Learning:** Good for new team members learning reactivity

### Tradeoffs
- Smaller ecosystem than React (fewer pre-built components)
- Less Stack Overflow discussions for common patterns
- Requires discipline to avoid mixing signals and computed values

### Future Reconsideration
React or Vue only if hiring needs demand it or if community standards shift.

---

## ADR-003: File Tree Architecture – Headless Component + Virtual Rendering

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q3  
**Affected Components:** @tycho/solid-tree, FileTree.tsx

### Problem
Needed to render file trees with 50K+ nodes without performance degradation.

### Options Considered
1. **Full DOM tree** – Simple, but O(n) memory and render time
2. **Virtual scrolling + regular component** – Common pattern, but couples logic to rendering
3. **Headless state + virtual list** – Separates concerns, reusable

### Decision
**Implement @tycho/solid-tree as headless library + wrap with virtual rendering (TanStack Virtual).**

### Rationale
- **Testing:** Pure functions can be tested without DOM
- **Reusability:** Logic works in any UI framework (React, Vue, etc. in future)
- **Performance:** Only visible nodes in DOM at any time (50K+ nodes = ~30–50 visible)
- **Separation:** Business logic and rendering are independent
- **Accessibility:** WAI-ARIA keyboard nav is separate from visual rendering

### Tradeoffs
- More code to maintain (two layers: logic + UI wrapper)
- Requires discipline to keep layers separated
- Developers must understand both headless API and rendering layer

### Evidence
- 148 unit tests for pure tree logic (100% pass rate)
- Benchmarks show <16ms frame time for 50K+ node trees

---

## ADR-004: State Management – Stores + Signals (Not Redux/Zustand)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** panelStore, workspaceStore, all components consuming state

### Problem
Needed centralized, persistent state management that plays well with SolidJS signals.

### Options Considered
1. **Context API** – Would work, but RenderProps/functional updates are verbose
2. **Redux** – Powerful, but over-engineered for this use case
3. **Zustand** – Lightweight, but doesn't integrate cleanly with Solid signals
4. **Signals + Stores** – SolidJS native pattern, minimal boilerplate

### Decision
**Use SolidJS signals + custom store factories (panelStore, workspaceStore).**

### Rationale
- **Minimal boilerplate:** Signals are reactive by default
- **Persistence:** Stores serialize to localStorage easily
- **Type safety:** Full TypeScript support with no middleware complexity
- **Developer experience:** Easy to understand and debug
- **Performance:** Fine-grained updates (no middleware overhead)

### Tradeoffs
- Stores are specific to SolidJS (not portable to other frameworks)
- Manual cleanup required to avoid memory leaks
- No time-travel debugging (Redux-style)

### Migration Path
If moving to plugins/extensions, stores become shared IPC contracts.

---

## ADR-005: Persistence Strategy – localStorage + JSON Files (Not Database-First)

**Status:** DECIDED (MVP1), Revisit for MVP4  
**Date:** 2025-Q4  
**Affected Components:** Persistence layer, workspace profile storage

### Problem
Needed to persist shell state, workspace profiles, and user preferences with reasonable query/update performance and integrity.

### Options Considered
1. **localStorage only** – Simple, but limited to 5–10MB; no complex queries
2. **SQLite** – Powerful, but adds Rust dependency; complex migrations
3. **IndexedDB** – Massive storage (50MB+), but browser-specific API
4. **JSON files** – Simple, portable, human-readable, but no indexing

### Decision for MVP1
**Use localStorage for session state, JSON files for workspace profiles.**

### Rationale (MVP1)
- **MVP1 simplicity:** localStorage handles entire shell state (~100KB typical)
- **No dependencies:** No SQLite or database runtime required
- **Portability:** JSON profiles are human-readable and version-controllable
- **Safety:** Easy to implement atomic write-to-backup pattern
- **Recovery:** Corrupted JSON is easy to detect and fallback

### Future Plan (MVP4+)
- Evaluate migrating to **SQLite** if:
  - Workspace state grows beyond 10MB
  - Query performance becomes bottleneck (large search history)
  - Need application-level transactions (cross-tab consistency)

### Tradeoffs
- 5–10MB localStorage limit (adequate for MVP1, revisit for MVP4)
- No complex queries (filtering, sorting at application layer)
- Manual integrity checks needed (checksums on JSON files)

### Evidence
- MVP1 typical state: ~80–150KB (well within limits)
- Restore time: <100ms on modern hardware

---

## ADR-006: Plugin Architecture – Manifest-Driven + Selective VSX

**Status:** DECIDED (Detailed for MVP3)
**Date:** 2026-Q1
**Affected Components:** Plugin loader, PluginHost API (planned)

### Problem
Needed extensibility model that supports VS Code-like plugins without building a full IDE.

### Options Considered
1. **No plugins (MVP1)** – Simplify scope, revisit later ✅ Chosen for MVP1
2. **Full VSX compatibility** – Support all VS Code extensions (massive scope)
3. **Curated allowlist** – Support subset of VSX extensions with manifest validation
4. **Custom plugin API** – New API (more control, less compatibility)

### Decision for MVP3
**Implement manifest-driven plugin system with selective VSX compatibility.**

### Rationale
- **Extensibility without scope creep:** Plugins can add views, commands, file decorators
- **Selective compatibility:** Support only plugins that declare needed capabilities
- **Manifest validation:** JSON schema prevents broken plugins from loading
- **Security:** Capability-based permissions (plugins declare what they need)
- **Gradual rollout:** Start with built-in plugins, then open to community

### Architecture (MVP3)
- `plugin.json` manifest declares capabilities (views, commands, file hooks)
- PluginHost API provides view registration, command bus, file system hooks
- Plugin loader validates manifest before activation
- Failed plugins don't crash shell (isolated execution)

### Future Plan (MVP4+)
- Open plugin marketplace if demand is high
- Consider Wasm-based plugins for stronger sandboxing

### Tradeoffs
- Won't support every VS Code extension (by design)
- Marketplace requires review/moderation overhead
- Plugin versions can conflict (need conflict resolution strategy)

---

## ADR-007: Git Integration Strategy – Built-In Plugin (Not Core Feature)

**Status:** DECIDED (MVP3)  
**Date:** 2026-Q1  
**Affected Components:** Git plugin (planned), PluginHost (MVP3)

### Problem
File manager users often need git status, branch info, and diff integration. How much git should be built-in vs extensible?

### Options Considered
1. **No git** – Users use external tools (too limiting for power users)
2. **Basic git in core** – Status badges, blame, log (tight coupling)
3. **Full git via plugin** – GitLens-like extensibility, composable
4. **Hybrid:** Minimal git in core, enhanced git via plugin

### Decision for MVP3
**Implement git as first-party plugin (not core), but baked into default install.**

### Rationale
- **Separation of concerns:** Git feature doesn't need shell changes
- **Reusability:** Git plugin logic can be extracted to npm package
- **Extensibility:** Other VCS plugins (Mercurial, etc.) can follow same pattern
- **User choice:** Users can disable git if not needed
- **Community:** Private company could build enhanced git plugin later

### Git Plugin Scope (MVP3)
- Repo detection and branch/status display
- File-level git status badges
- Per-file blame/history
- Diff provider integration
- Stage/unstage commands

### Future Plan (MVP4+)
- Merge conflict resolution UI
- Interactive rebase helper
- Stash manager

### Tradeoffs
- Requires plugin system to be mature (MVP3 dependency)
- Core team must maintain git plugin alongside ecosystem growth

---

## ADR-008: Process & Sidecar Strategy – Minimize Sidecars (MVP1)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** Tauri IPC layer, file system operations

### Problem
File operations need good performance. Should we use background Bun processes (sidecars) or keep all logic in Rust?

### Options Considered
1. **Rust-only:** Use Rust for all I/O and indexing (no Bun sidecar)
2. **Bun sidecar:** Spawn Bun worker for CPU-heavy tasks (search, index)
3. **Hybrid:** Rust for core FS ops, Bun for indexing/search

### Decision for MVP1
**Use Rust-only approach; defer Bun sidecars until profiling shows need.**

### Rationale
- **Simplicity:** No multi-process coordination in MVP1
- **Reliability:** One runtime (Tauri + Rust) is easier to debug
- **First, make it work:** Optimize after performance issues appear
- **Sidecar overhead:** Process spawning + IPC adds latency

### Plan for MVP4+
- If large-directory search is slow, implement ripgrep via Tauri command
- If workspace indexing needed, implement SQLite indexing in Rust
- Only spawn background Bun sidecar if Rust performance is insufficient

### Tradeoffs
- May need to rewrite search logic later (when moving to indexing)
- Rust async/await learning curve for team

### Evidence
- MVP1 uses `invoke()` for all FS operations; no sidecar overhead
- File trees with 10K+ nodes load in <200ms from Rust

---

## ADR-009: Package Manager Selection – Bun (Not npm/pnpm)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** Build system, dependency management, dev workflow

### Problem
Team needed fast, reliable package manager for frontend dependencies.

### Options Considered
1. **npm** – Default, largest ecosystem, but slower lock file handling
2. **pnpm** – Fast, strict dependency tree, growing adoption
3. **Bun** – Very fast, integrated test runner, single tool
4. **Yarn** – Mature, good caching, but slower than Bun

### Decision
**Use Bun as primary package manager and build tool.**

### Rationale
- **Speed:** Dependency install is 2–3x faster than npm
- **Integrated tools:** Bun includes test runner, bundler integration
- **Simplicity:** One tool replaces npm + some dev dependencies
- **Tauri integration:** Configured in tauri.conf.json with `beforeDevCommand: "bun run dev"`

### Tradeoffs
- Bun is still relatively young (not all edge cases covered)
- macOS/Linux only at time of decision (Windows support added later)
- Team needs to learn Bun-specific patterns

### Fallback
If Bun proves unreliable, migrate to pnpm (lock file compatible).

---

## ADR-010: Keyboard Navigation – WAI-ARIA Tree Pattern Compliance

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q3  
**Affected Components:** @tycho/solid-tree, createTreeKeyboard addon

### Problem
File tree needs accessible keyboard navigation. Should we use industry-standard patterns or custom keys?

### Options Considered
1. **Custom keys** – Match other file managers (Total Commander, Directory Opus)
2. **WAI-ARIA standard** – Follow W3C accessibility guidelines
3. **Hybrid:** WAI-ARIA core + custom extensions for power users

### Decision
**Implement WAI-ARIA 1.2 tree pattern as default, extend with power-user keys (see settings).**

### Rationale
- **Accessibility:** Works for screen reader users and keyboard-only users
- **Standards:** Following WAI-ARIA means predictable behavior
- **Compliance:** WCAG 2.1 AA achievable (good for enterprise/gov customers)
- **Extensibility:** Users can remap keys to custom bindings

### WAI-ARIA Tree Keys (MVP1)
- **Arrow Up/Down:** Navigate within visible nodes
- **Arrow Left:** Collapse node or go to parent
- **Arrow Right:** Expand node
- **Home/End:** Jump to first/last visible node
- **Enter:** Activate (open file/folder)
- **Space:** Toggle selection
- **Delete:** Delete selected
- **F2:** Rename selected
- **Type to search:** Type-ahead filter by node name
- **Shift+Click:** Range selection
- **Ctrl/Cmd+Click:** Multi-select toggle

### Power-User Extensions (MVP4+)
- **Ctrl+H:** Toggle hidden files
- **Ctrl+Shift+D:** Duplicate file
- **Ctrl+M:** Move file
- Custom hotkey bindings via settings

### Tradeoffs
- Some power-user keys may not match competitor products
- Users familiar with Total Commander must learn new keys
- Extensible settings add complexity (migration path for power keys)

### Evidence
- 100% of WAI-ARIA tree tests pass
- Screen reader tested with NVDA/JAWS

---

## ADR-011: Testing Strategy – Unit + Component + Integration

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** All modules, CI/CD pipeline

### Problem
How much testing is needed for a file manager with cross-platform concerns?

### Decision
**Implement three-tier testing strategy: unit, component, integration.**

### Tier 1: Unit Tests (Essential)
- Pure functions: tree flattening, path normalization, icon resolution
- Store state machines: panelStore actions, workspaceStore lifecycle
- **Coverage target:** >80% for all business logic

### Tier 2: Component Tests (High Value)
- Interactions: FileTree keyboard nav, panel resizing, tab switching
- State flow: Component receives store updates and renders correctly
- Edge cases: Empty directories, permission errors, disconnection

### Tier 3: Integration Tests (Sampled)
- IPC flow: Frontend command → Rust handler → response
- Persistence: Save state → close app → reopen → verify restored
- Multi-step workflows: Open → modify → save → reload → verify

### Test Tools
- **Unit/Component:** Vitest + solid-testing-library
- **Integration:** Playwright + local test app
- **CI:** GitLab CI/CD pipeline running all tests on every commit

### Coverage Targets (MVP1+)
- Core library (@tycho/solid-tree): 100%
- State stores: >90%
- Components: >70%
- End-to-end: 20+ critical paths

### Tradeoffs
- Test maintenance burden grows with codebase
- E2E tests are slow (reserve for critical paths)
- Mocking Rust IPC requires careful test setup

---

## ADR-012: Extension API Strategy – Monaco VS Code API (Not Custom PluginHost)

**Status:** DECIDED (MVP3)  
**Date:** 2026-Q1  
**Affected Components:** Plugin system, extension loading, vscode.* API surface

### Problem
For the plugin/extension system in MVP3, we need to decide how VS Code–compatible extensions will interact with Tycho. Two main paths exist:

1. Build a **custom PluginHost** interface (Tycho-specific API)
2. Implement the **real VS Code Extension API** (`vscode.*`) using a compatibility library

### Options Considered
1. **Custom PluginHost** – Design a Tycho-specific API; extensions learn a new surface; maximum control
2. **`@codingame/monaco-vscode-api`** – Provide the real `vscode.*` API surface; existing VS Code extensions work without modification
3. **Theia platform** – Full IDE framework that includes VS Code Extension API compatibility (Stack 3 from original evaluation)
4. **No extension system** – Ship only built-in features; revisit later

### Decision
**Use `@codingame/monaco-vscode-api` as the VS Code Extension API compatibility layer.**

### Rationale
- **Real API surface:** Extensions use `vscode.commands`, `vscode.window`, `vscode.workspace.fs`, `vscode.scm`, etc. — exactly what VS Code extension authors know
- **Not a platform:** Unlike Theia (Stack 3), this is a single npm library that fits inside the existing Tauri + Solid + Rust architecture
- **Extension reuse:** Extensions written for VS Code (Git Lens, Todo Tree, Diff tools, etc.) can run in Tycho without modification (within supported API surface)
- **Standard manifests:** Extensions use standard `package.json` format — no custom schema to maintain
- **Ecosystem:** The existing VS Code extension ecosystem (100K+ published) becomes available immediately
- **Lower long-term maintenance:** No custom PluginHost API to design, version, and document separately

### Architecture Integration
`@codingame/monaco-vscode-api` is initialized once at app boot in the SolidJS layer. It:
- Resolves the `vscode` module import for all extensions
- Provides real `vscode.ExtensionContext`, `vscode.Uri`, `vscode.EventEmitter`, etc.
- Bridges `vscode.workspace.fs` to custom `FileSystemProvider` implementations (which call Tauri IPC)
- Wires `vscode.commands` into Tycho's command palette UI
- Maps `vscode.window.registerTreeDataProvider` into Tycho's panel system

### Supported API Surface (MVP3)
| Namespace | Support Level |
|-----------|---------------|
| `vscode.commands` | Full |
| `vscode.window` (tree, webview, status bar, notifications) | Full |
| `vscode.workspace.fs` (file operations) | Full (bridged via Tauri IPC) |
| `vscode.scm` (source control model) | Full |
| `vscode.extensions` | Full |
| `vscode.env` | Full |
| `vscode.workspace` (config, folders, watchers) | Partial |
| `vscode.languages` (diagnostics, codelens) | Partial (Monaco) |
| `vscode.debug` | Not supported (MVP3) |
| `vscode.tests` | Not supported (MVP3) |

### Tradeoffs
- Extensions using unsupported APIs will fail at runtime (not compile time); requires compatibility testing
- `@codingame/monaco-vscode-api` is a third-party library (not Microsoft-maintained); must track version updates
- Tauri webview may have minor behavioral differences from browser-based VS Code Web; need integration testing
- FileSystemProvider IPC bridge adds ~1–5ms per call; batch/cache needed for performance

### Relationship to ADR-006
ADR-006 decided on a manifest-driven plugin system with "selective VSX compatibility." ADR-012 refines *how* that compatibility is achieved: not by mimicking the VS Code API ourselves, but by running the real API via `@codingame/monaco-vscode-api`. The curated allowlist approach from ADR-006 still applies — not all VS Code extensions are vetted, but those that are will work correctly.

### Future Reconsideration
If `@codingame/monaco-vscode-api` significantly lags the VS Code API version, or if Tauri webview limitations block key APIs, reconsider partial Theia adoption for extension hosting only (keeping Tycho's Solid UI shell).

---

## ADR-013: Theming & Preference Extensibility Commitments (Token-Based Styling + Capability-Driven Rendering)

**Status:** DECIDED (MVP1)
**Date:** 2026-07-10
**Affected Components:** All UI components, `workspaceStore`/`WorkspaceProfile`, Settings UI, platform theme adapters, future Workspace Mode Presets (MVP4)

**Implementation plan:** [Cross-Platform Theming Architecture](THEMING.md)

**Implementation status:** The MVP2 theme runtime is implemented with stable semantic CSS tokens, per-profile settings snapshots, three built-in themes, declarative local theme packs, System light/dark, and a read-only live Omarchy adapter. Future platform adapters remain behind the same typed boundary.

### Problem
During UX rendering exploration (see `docs/renderings/06-Dense-Power-User-v2/` and `docs/renderings/README.md`), the user raised a forward-looking concern: personal design taste (e.g., preferring a dense UI) may not suit all users, and preferences may change over time. Tycho needs to guarantee that a future settings/preferences framework can:
- Enable/disable individual GUI features and panels
- Change the style, size, and spacing of components (e.g., row density: Compact/Comfortable/Spacious)
- Support full user-defined/custom themes (not just a fixed dark/light toggle)
- Offer complexity presets (e.g., a simpler view for users who find a dense UI overwhelming)

This is largely already anticipated in existing docs (`WorkspaceProfile.theme`/`settings` fields in `ARCHITECTURE.md`, MVP3 Settings UI, MVP4 Workspace Mode Presets), but nothing enforced *how* components must be built during MVP1 to make that future work land without a rewrite.

### Options Considered
1. **Retrofit later** — build MVP1 UI with hardcoded Tailwind classes/pixel values now, refactor to tokens/flags when MVP3/MVP4 settings work begins.
2. **Commit now** — require token-based styling and capability-driven rendering as a baseline convention starting with MVP1 UI implementation, even though the full Settings UI/theming engine ships later.

### Decision
**Commit now (Option 2).** Two concrete conventions apply to all new UI work starting with the MVP1 Stage 1 shell/GUI redesign:

1. **Token-based styling, not hardcoded values.** Visual values that a future theme or density setting must be able to change (colors, row height, spacing, font size, radii) must be expressed as CSS custom properties (a Tailwind theme layer bound to `:root`-level variables), not literal hex/px values inlined in components or Tailwind arbitrary values. A future theme/density change becomes swapping variable values, not editing every component.
2. **Capability-driven rendering, not fixed JSX trees.** Panels, toolbar controls, and optional UI surfaces must check a settings/feature-flag signal to decide whether they render, rather than being unconditionally present. This is what allows a future "Simple" mode (per MVP4 Workspace Mode Presets) to hide density controls, side-panel tabs, etc., without duplicating components per mode.

### Rationale
- Avoids a costly MVP3/MVP4 refactor of every UI component once the real Settings UI and theming engine are built.
- Matches already-planned architecture: `WorkspaceProfile.theme`/`settings` (ARCHITECTURE.md), MVP3 Settings UI (theme/appearance settings, per-plugin JSON-schema settings), MVP4 Workspace Mode Presets (Simple/Intermediate/Advanced/Complex, adjustable toolbar density).
- Low cost now: defining CSS variables and flag-gated conditionals is not meaningfully slower than hardcoding, if done from the start of implementation.

### Tradeoffs
- Slightly more upfront ceremony per component (define/consume tokens and flags instead of literals) during MVP1 UI implementation.
- Token/flag naming conventions need to be settled early (see follow-up work) to avoid inconsistent ad-hoc schemes across components.

### Follow-Up Work (tracked, not yet scheduled)
- Define the initial token set (colors, spacing/density scale, typography) once a rendering direction is selected from `docs/renderings/`.
- Define a minimal settings/feature-flag schema shape (even a placeholder `Record<string, boolean>` in `WorkspaceProfile.settings`) so components have something concrete to read during MVP1, ahead of the full MVP3 Settings UI.

---

## Decision Reconsideration Process

1. **Trigger:** New information suggests prior decision is suboptimal
2. **Reassess:** Gather data (performance metrics, community feedback, new tech)
3. **Document:** Create new ADR with status "RECONSIDERING"
4. **Decide:** Recommend continuation, modification, or reversal
5. **Communicate:** Update affected teams and update documentation

### Current Candidates for Reconsideration
- **ADR-005 (Persistence):** If workspace state exceeds 5MB → consider SQLite
- **ADR-008 (Sidecars):** If search is slow → implement ripgrep + Bun sidecar
- **ADR-009 (Bun):** If stability issues arise → fallback to pnpm
- **ADR-012 (Monaco VS Code API):** If `@codingame/monaco-vscode-api` version falls too far behind VS Code → evaluate partial Theia hosting
- **ADR-013 (Theming/Preference Extensibility):** Revisit token/flag naming conventions once the MVP3 Settings UI design starts, to make sure the placeholder schema matches the real implementation

---

**Last Updated:** April 13, 2026  
**Maintained By:** Richard (Tycho core team)  
**Review Cycle:** Quarterly + on-demand for new architectures
