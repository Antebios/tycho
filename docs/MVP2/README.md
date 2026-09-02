# MVP2: Base File Manager Hardening

**Status:** COMPLETE (July 2026) — **11 of 11 phases complete**
**Estimated Duration:** 8 weeks
**Target Release:** TBD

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
to the default configuration.

The approved **file-lister usability hardening workstream** is complete before
Phase 10 implementation. ADR-018 delivered one composable lister with four
Settings-selectable control layouts, tab-owned presentation, Directories/Files
grouping, pane-local hidden-item controls, and nested Tree grouping. Settings
schema v13 and Workspace schema v6 preserve the profile-owned layout defaults,
stable tab presentation, and optional split workspace. Focused automated and
user-reported Linux/Windows manual acceptance passed before delivery closed.
ADR-018, the architecture guide, and the user manual retain the maintained
contract; historical implementation evidence remains available in Git history.
This is completed MVP2 hardening work and does not begin the MVP3 executable
plugin runtime.

**§5 Basic Per-Profile Settings Framework is implemented.** Settings schema
version 13 stores a complete settings snapshot per workspace profile,
including ADR-018's lister layout, control visibility, and new-tab separation
seeds. The
Appearance category provides built-in Dense Power User, Tycho Light, and
Matte Black themes; System light/dark; live Omarchy synchronization on Linux;
local data-only theme packs; declarative `.vsix` color and icon themes; an
opt-in Open VSX theme-extension browser; density, font, and radius preferences;
and shared appearance commands. General settings also control split-pane
focus/drop feedback and its theme-derived or user-defined color. Profile-owned
Restore Split Workspace behavior is enabled by default and covers orientation,
divider ratio, secondary tabs, active tab, and focused pane on startup/profile
load. See
[the theming architecture](../THEMING.md).

See `docs/STATUS.md` for dated, detailed entries on what shipped in each
completed phase.

## Why This Milestone Exists

MVP1 delivered a working shell, file tree, file list, tabs, and workspace
persistence — and its own documentation was marked "complete." But a
completeness audit and hands-on use turned up real, user-facing gaps that
"MVP1 complete" glossed over:

- The **File/Edit/Selection/View/Go menu bar** (`Header.tsx`) only toggles
  an `activeMenu` signal on click — it renders **no dropdown content at
  all**. It's decorative.
- The **Terminal/Tasks panel** (`TasksView.tsx`) is an 11-line placeholder
  string. There is no real terminal or task-runner.
- Several everyday interactions (destructive confirmations, workspace
  profile management, file metadata, side-panel navigation) work, but feel
  unfinished compared to mature file managers (Explorer, Finder, Nautilus,
  Directory Opus, Total Commander).

Before committing to the much larger MVP3 plugin-platform initiative
(adopting `@codingame/monaco-vscode-api`, running real VS Code extensions),
Tycho needs to actually *be* a solid, trustworthy, pleasant-to-use file
manager on its own. **MVP2's mandate: ship a polished, complete, "boring in
a good way" base file manager.** This does not start the executable plugin
architecture. Declarative theme/icon extension ingestion is included because it
is a constrained appearance capability; extension code remains disabled. Make
everything that's currently visible in the UI actually work well.

## Goals

- Close every "looks done but isn't" gap left over from MVP1 (menu bar,
  terminal panel).
- Bring destructive/long-running file operations up to the UX bar users
  expect from a modern file manager (non-blocking, undoable/safe,
  visible progress).
- Give users control over the app: workspace profile management, a real
  (if basic) settings framework, and richer file/folder information.
- Round out file explorer navigation with one inline tree containing Places,
  Favorites, Devices, Network, Recent, and Trash rather than a detached bare
  tree and duplicated shortcut cards. Linux discovery follows XDG and GIO;
  other platforms can implement the same sidebar snapshot contract.
- General accessibility, empty-state, error-state, and keyboard-shortcut
  polish across the whole shell.
- End state: a file manager you could hand to a non-technical user and
  they'd have no "wait, why doesn't that work?" moments.

## Scope

### 1. Functional Menu Bar (File / Edit / Selection / View / Go)

Currently `Header.tsx` renders 5 buttons that toggle a signal but show
nothing. This work makes them real:

- Dropdown menu component (keyboard-navigable: Arrow keys, Enter, Esc,
  type-ahead), anchored under each button, closes on outside click/Esc/blur.
- **File:** New File, New Folder, New Window/Tab, Open Location, Close Tab,
  Close Window, Exit.
- **Edit:** Undo/Redo (see Undo/Redo Stack below), Cut, Copy, Paste,
  Select All, Invert Selection, Find in Folder.
- **Selection:** Select All, Deselect All, Invert Selection — mirrors
  existing multi-select keyboard shortcuts (Ctrl/Cmd+A, Escape) as
  discoverable menu items.
- **View:** Toggle Explorer/Search/Terminal panels, switch list/tree/
  icon/grid view mode, toggle hidden files, zoom/density.
- **Go:** Back, Forward, Up a Directory, Go to Home, Go to Recent Location
  (submenu), Go to Path (opens the existing path input).
- Menu items reuse existing command handlers wherever they already exist
  (don't duplicate logic — wire the menu to the same functions the
  toolbar/context-menu/keyboard shortcuts already call).
- Keyboard shortcut hints shown next to applicable menu items, sourced from
  one shared shortcut registry (see Command Palette below) so labels never
  drift out of sync with actual bindings.

**Acceptance Criteria:**
- ✅ Every top-level menu opens a real dropdown with working items
- ✅ All menu actions match existing toolbar/shortcut behavior exactly (no
  divergent code paths) — for the File/Edit/Selection/View items shipped
  so far, this is done via a routing facade (`paneCommandHandlers.ts`) that
  `FileListView.tsx` registers its own existing local handlers into, so
  the menu never has a second copy of file-operation logic.
- ✅ Full keyboard navigation within an open menu (arrows/Enter/Esc)
- ✅ Menus close on outside click, item selection, or Esc
- ✅ Disabled items (e.g., Paste with empty clipboard, Rename/Delete/Copy/
  Cut with no selection) are visibly disabled via each command's `when`
  predicate

**Phase 2 first-pass scope note:** File (New File/New Folder/Refresh),
Edit (Rename/Delete/Copy/Cut/Paste), Selection (Select All/Clear
Selection), and View (density presets, panel toggles, split toggle,
Settings, Command Palette) are wired and working. File clipboard operations
now have split-pane parity: Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V, Ctrl/Cmd+A,
and global toolbar/menu clipboard commands use the focused pane's selection
and displayed directory. Other mutation commands such as rename/delete/new
file/new folder remain primary-pane anchored. New Window/Tab, Open Location,
Close Tab/Window, Exit,
Undo/Redo, Invert Selection, Find in Folder, and the entire **Go** menu
(Back/Forward/Up/Home/Recent/Go to Path) are **not yet implemented** —
Undo/Redo waits on Phase 4's undo stack; the rest are straightforward
additions to `registerDefaultCommands.ts` once their underlying actions
have a stable accessor (several, like Back/Forward, don't have one yet).

### 2. Real Terminal Panel

Replace the `TasksView.tsx` stub with an actual integrated terminal:

- Rust/Tauri side: spawn a real shell (`$SHELL` on Unix, `pwsh`/`cmd` on
  Windows) via a pty crate (e.g. `portable-pty`), stream stdout/stdin over
  Tauri events/commands, support resize, and clean up the child process on
  panel/tab/app close.
- Frontend: terminal emulator component (e.g. `xterm.js`) rendering the pty
  stream, wired to the current directory (opens `cwd` = active file-list
  location by default).
- Multiple terminal instances (tabs within the terminal panel), each
  independently closable.
- Basic terminal preferences (font size, shell path override) — feeds into
  the MVP2 settings framework below rather than being a one-off.

**Acceptance Criteria:**
- ✅ Terminal panel opens a real, interactive shell session
- ✅ New terminal opens scoped to the currently active directory
- ✅ Resizing the panel resizes the pty correctly (no garbled output)
- ✅ Closing a terminal tab/panel/app kills the underlying shell process
  (no orphaned processes)
- ✅ Multiple terminal tabs can run concurrently without cross-talk

**Phase 3 implementation notes (delivered):**
- Rust: `src-tauri/src/terminal.rs` — `portable-pty`-backed sessions keyed
  by UUID, `terminal_spawn`/`terminal_write`/`terminal_resize`/
  `terminal_close` commands, a background reader thread emitting
  `terminal-output`/`terminal-exit` events, and an `Arc<AtomicBool>`
  "closed" flag per session to prevent stale events after an explicit
  close. Covered by Rust unit tests.
- Frontend: `xterm.js` + `@xterm/addon-fit`, dynamically `import()`-ed
  inside `TerminalPane.tsx` on mount (keeps the main bundle small — xterm
  code-splits into its own ~332KB chunk instead of bloating the ~197KB
  main bundle). `TasksView.tsx` rebuilt with a tab strip (add/close/
  switch); `terminalStore.ts` holds tab/session state at module scope
  (not component scope) so the underlying shell process survives
  switching away from and back to the Tasks activity-bar module.
- Preferences: shell path override and font size added to
  `settingsStoreHelpers.ts`/`SettingsDialog.tsx`'s new "Terminal"
  category (settings schema version bumped 2→3).
- Command palette: registered `terminal.new` ("New Terminal").
- **Known limitation (fast-follow):** because the xterm.js DOM instance
  is destroyed on `TasksView.tsx` unmount, remounting (switching modules
  and back) creates a fresh xterm view — the shell process and its state
  survive, but prior visible scrollback is not restored, only new output
  going forward. Restoring visual scrollback across remounts is deferred.
- E2E coverage is limited to asserting the "desktop app only" fallback
  renders in the web/test context (`isTauriRuntime()` false); real PTY
  I/O is covered by the Rust unit tests instead, since a browser-only
  Playwright run against the web dev server can't exercise an actual
  shell process.

### 3. Non-Blocking, Trustworthy File Operation UX

Today's copy/cut/delete/rename UX is functional but minimal (a single
confirm dialog, synchronous-feeling waits for bulk ops). Harden it:

- **Toast/snackbar notification system** for operation results (success,
  partial failure, failure) instead of relying solely on a status-bar
  line — non-blocking, auto-dismissing, with an action button where
  relevant (e.g. "Undo", "Show in folder", "Retry failed items").
- **Undo/redo stack** for reversible operations (rename, move/cut-paste,
  delete-to-trash, create). Undo restores the previous state; redo
  re-applies. Exposed via Edit menu, keyboard shortcuts (Ctrl/Cmd+Z / Shift+Z),
  and toast action buttons.
- **Soft delete by default:** Delete moves files to the OS trash/recycle
  bin (platform trash APIs) instead of permanent removal; permanent delete
  is a separate, explicitly-labeled action (e.g. Shift+Delete) with a
  stronger confirmation.
- **Conflict resolution UI** for copy/move when a destination name already
  exists: Overwrite / Skip / Keep Both (auto-rename) / Cancel, with a
  "apply to all remaining conflicts" checkbox for bulk operations.
- **Progress indication** for operations over a size/count threshold
  (e.g. >20 items or slow I/O): a small progress affordance in the status
  bar or a dedicated operations panel, cancellable mid-flight.
- Bulk multi-select operations (already implemented in MVP1) get the same
  treatment — the above applies uniformly to single and multi-item ops.

**Acceptance Criteria:**
- ✅ Every file operation surfaces a toast on completion (success/partial/fail)
- ✅ Delete moves to OS trash by default; permanent delete is a distinct,
  clearly-labeled action ("Delete Permanently" context-menu item + a
  distinctly-worded confirmation dialog)
- ✅ Undo reverses the last reversible operation; redo re-applies it
  (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y, Edit menu entries, and a toast
  "Undo" action button all delegate to the same activity-history stack)
- ✅ Name conflicts during copy/move prompt for resolution instead of
  silently failing or silently overwriting — **first-pass scope note:**
  the conflict dialog only pre-checks conflicts when pasting into the
  pane's *currently displayed* directory (where the client already has a
  loaded entry list to diff against without an extra round-trip); pasting
  into a different subfolder (e.g. right-click "Paste Into Folder" on a
  row) still falls back to the pre-existing silent auto-rename behavior.
  Overwrite/Skip/Keep Both are applied uniformly across the whole batch
  (no per-item choice within one paste) to keep the interaction simple.
- ✅ Operations over the size/count threshold show cancellable progress
  (bulk delete only, in this pass — a sequential loop with a "Cancel"
  toast action gives real "N of M" progress; per-byte progress within a
  single huge file copy is **not** implemented)
- ✅ No operation freezes or blocks the UI thread (already addressed by
  the Phase 1 `spawn_blocking` fix, reconfirmed here)

**Implementation notes (Phase 4, delivered):**
- OS trash integration via the `trash` crate (delete → `trash::delete()`,
  restore → `trash::os_limited::{list, restore_all}`). Restore-by-original-
  path is **only supported on Windows and Freedesktop-Trash-spec Linux** —
  no macOS equivalent exists in the crate. On macOS, `restore_from_trash`
  rejects with an "unsupported on this platform" error and the affected
  history entry's Undo capability is disabled rather than the app crashing.
- The Explorer's Trash item is a dedicated virtual provider: `list_trash`
  lists supported OS trash items and `restore_trash_item` restores by opaque
  item ID, so duplicate original paths are unambiguous. The view supports
  browsing and Restore only; it never exposes a Trash implementation folder,
  and Empty Trash/permanent deletion are deferred.
- A single **unified activity-history / undo-redo store**
  (`activityHistoryStore.ts`) backs both the toast "Undo" button and the
  Activity History panel (§10) — see that section for the data-model
  rationale.
- Conflict resolution: `ConflictPolicy` (`autoRename` / `overwrite` /
  `skip`) threaded through the Rust `copy`/`cut` operations and the
  frontend paste flow; a `FileOperationResponse.skipped` flag distinguishes
  a deliberate no-op (Skip) from a real completed operation for both
  undo-recording and messaging purposes.

### 4. Workspace Profile Management UX (VS Code-Style Workflow)

Named workspace profiles exist (MVP1 Stage 4) but management is minimal.
Model the workflow on VS Code's Profiles feature (a status-bar/menu-driven
switcher with a dedicated management surface), not just a bare list:

- Profile switcher becomes a proper menu: list all profiles, current
  profile highlighted, one-click switch, with a "Manage Profiles..."
  entry that opens a dedicated management view.
- Create, rename, duplicate, and delete profiles from the UI (not just
  save-current-as-new) — including "New Profile from Current State" and
  "New Empty Profile" (VS Code-style profile creation choices).
- Export/import a profile as a shareable file (JSON), so a layout/settings
  combination can be backed up or handed to another install.
- Confirm before deleting a profile that's currently active or is the
  only remaining profile (never allow zero profiles).
- Per-profile accent color or icon for fast visual identification when
  switching frequently, shown in the switcher and optionally in the title
  bar/window chrome so it's obvious which profile is active at a glance.
- Quick-switch keyboard shortcut (e.g. via the Command Palette from §8)
  in addition to the menu-driven switcher.

**Acceptance Criteria:**
- ✅ Users can create/rename/duplicate/delete profiles entirely from the UI
  (`ManageProfilesView.tsx` — "New from Current State" / "New Empty
  Profile" / inline rename / duplicate / delete)
- ✅ A dedicated "Manage Profiles" view lists all profiles with actions,
  not just an inline switcher
- ✅ Profiles can be exported to a file (JSON, via Blob download) and
  re-imported (with automatic name de-duplication, e.g. "Work" → "Work (2)")
- ✅ Deleting the active profile is guarded with a two-click inline
  confirmation and falls back to switching to another existing profile
  (deleting the only remaining profile is blocked)
- ✅ Profile switcher (`ProfileSwitcher.tsx`, in the header) clearly shows
  which profile is currently active (accent color dot + icon + name)
- ✅ A profile can be switched via keyboard without touching the mouse —
  the Command Palette (§8) dynamically lists one "Switch to Profile: X"
  command per saved profile, live-updated as profiles are added/removed/
  renamed (`wireDynamicProfileSwitchCommands()`)

### 5. Basic Per-Profile User Settings Framework

MVP1 deliberately deferred user preferences. MVP2 introduces a first,
intentionally basic settings layer — a foundation, not the full MVP3
Settings UI:

The canonical design and rollout plan is [Cross-Platform Theming
Architecture](../THEMING.md).

- A `Settings` panel/dialog (accessible from the menu bar and a shortcut)
  with a handful of real, working preferences: theme (light/dark/system),
  file-list density (compact/comfortable), default view mode, show/hide
  hidden files, confirm-before-permanent-delete toggle, terminal shell
  path/font size.
- Settings persist **per workspace profile** (reusing the existing
  `WorkspaceProfile.settings` field already anticipated in
  `ARCHITECTURE.md`/`DECISIONS.md`), not globally — switching profiles can
  switch preferences.
- Schema is a simple flat `Record<string, boolean | string | number>` (per
  the ADR-013 placeholder plan) — deliberately not plugin-aware yet, so
  MVP3's richer per-plugin JSON-schema settings UI can build on top of
  this without a rewrite.

**Acceptance Criteria:**
- 📋 Settings dialog is reachable from the menu bar
- 📋 At minimum: theme, density, default view mode, hidden files toggle,
  delete-confirmation toggle, terminal preferences are all real and persist
- 📋 Settings are saved per-profile and restored when switching profiles
- 📋 Settings survive app restart

### 6. File/Folder Metadata & Properties Panel

- A panel (side panel tab or modal) showing details for the current
  selection: full path, size (and recursive size for folders, computed
  async with a spinner/cancel), created/modified/accessed timestamps,
  permissions (POSIX mode / read-only flag), item counts for folders
  (files/subfolders), and file type/MIME where resolvable.
- For multi-select, shows aggregate info (total size, item count breakdown).
- Reachable via context menu ("Properties" / "Get Info") and a side-panel
  section.

**Acceptance Criteria:**
- ✅ Selecting a file/folder can display accurate metadata on demand
  (`DetailsView.tsx`: path, type, size, created/modified/accessed
  timestamps, read-only attribute)
- ✅ Folder size computation doesn't block the UI and is cancellable
  (`compute_path_metadata`/`cancel_path_metadata` Tauri commands, run via
  `spawn_blocking`; per-path in-flight state so switching selection
  doesn't lose or conflict with an in-progress calculation)
- ✅ Multi-select shows correct aggregate totals (file/folder counts,
  total known size, "Calculate Folder Sizes" button for the remainder)
- ✅ Linux and other Unix-like systems show the native file-type and POSIX
  permission string (for example, `-rw-r--r--`) in Details and the optional
  Attributes column. Other platforms retain the portable read-only indication;
  owner/group display remains deferred because it requires platform-specific
  identity resolution.

### 7. Explorer Side Panel Sections

The explorer side panel today is effectively just the directory tree. Add
proper sectioning, matching user expectations from mature file managers:

- **Home** — quick links to common locations (Home, Desktop, Documents,
  Downloads — OS-appropriate).
- **Favorites/Bookmarks** — user-pinnable folders (add/remove via context
  menu or a pin toggle), persisted per profile.
- **Tree** — the existing directory tree, now one section among several
  rather than the only content.
- **Recent Locations** — most-recently-visited directories, capped and
  persisted per profile.
- Sections are independently collapsible/expandable, with expand state
  persisted like the existing "Quick Filter" pattern from Advanced Search.

**Acceptance Criteria:**
- ✅ Home, Favorites, Tree, and Recent sections all render and function
- ✅ Users can pin/unpin folders as favorites (tree/section-item context
  menu → "Add to Favorites"/"Remove from Favorites"; also drives Directory
  Hotlist assignment, see §18)
- ✅ Recent locations update as navigation happens and persist across
  restart (MRU list, capped at 20, part of the versioned `WorkspaceSnapshot`
  so it round-trips through profile save/load like everything else)
- ⚠️ Section collapse/expand state persists across restarts, but is
  currently a single global `localStorage` key rather than per-profile
  (matches the pre-existing pattern for this feature; not addressed this
  phase — tracked as a minor, low-risk deviation, not a functional gap)

### 8. Command Palette

- A single keyboard-invoked (e.g. Ctrl/Cmd+Shift+P) fuzzy-searchable list
  of all available commands (menu items, toolbar actions, panel toggles),
  each showing its current keyboard shortcut if any.
- Backed by the same shared command/shortcut registry used by the new menu
  bar (see Scope §1), so there's exactly one source of truth for
  "what commands exist and what triggers them" — avoids the drift that
  caused the original menu bar to become a dead-end stub.

**Acceptance Criteria:**
- ✅ Command palette opens via keyboard shortcut (Ctrl/Cmd+Shift+P);
  📋 no mouse/status-bar affordance to open it yet (keyboard-only for now)
- ✅ Fuzzy search filters commands by name (`commandPaletteHelpers.ts`,
  unit-tested)
- ✅ Selecting a command executes it and closes the palette
- ✅ Shortcut hints shown in the palette match real bound shortcuts (both
  read from the same `commandRegistry` entries as the menu bar)

### 9. General UI/UX Polish Pass

- ✅ Horizontal overflow for panel-module and terminal-session tabs uses
  hidden native scrollbars, mouse-wheel/trackpad scrolling, click-accessible
  left/right controls, and automatic active-tab reveal; the narrow side panel
  also retains its compact overflow menu.
- ✅ Accessibility audit: dialogs now receive initial focus, retain Tab and
  Shift+Tab navigation, and dismiss with Escape; all focusable chrome has a
  theme-driven visible-focus fallback; modal command-palette semantics and
  status/error announcements were completed across file-list, split-pane,
  preview, and explorer states.
- ✅ Empty/error/loading state consistency: primary and split file listers,
  preview, and explorer failures expose existing visual feedback through
  status/alert semantics.
- ✅ Icon and visual consistency pass: shared focus treatment now applies to
  the whole shell while preserving component-specific visual states.
- ✅ Keyboard shortcut cheat-sheet: the Help menu opens a registry-backed
  "Keyboard Shortcuts" dialog, so every displayed binding is sourced from the
  same command data as the menus and command palette.

**Final validation:** TypeScript, 597 frontend unit tests, 148 `solid-tree`
unit tests, 107 Rust tests, strict Clippy, production frontend build, and
`git diff --check` pass. Windows browser-platform validation is complete:
`bunx playwright test --project=edge --workers=4` passed with 138/138 tests on
August 5, 2026 after trace-led hardening of three brittle E2E assertions. The
retained manual acceptance checklist and exact Windows command are in
[the session handoff](../HANDOFF/SESSION-RESUME.md#phase-11-manual-acceptance-checklist).

**Acceptance Criteria:**
- ✅ All new and existing interactive elements have correct ARIA roles/labels
  and a visible keyboard-focus treatment
- ✅ Every panel has consistent empty/error/loading treatments
- ✅ A discoverable place lists all keyboard shortcuts (Help → Keyboard
  Shortcuts)

### 10. Activity History / Notification Center

Toasts (§3) are ephemeral — once dismissed, the feedback is gone. Add a
persistent history behind them, similar in spirit to Android's
notification shade: every toast-worthy event also gets logged to a
history the user can revisit.

- A **history panel** (side panel tab, or a menu opened from a status-bar
  icon/badge) listing past file activities: action type (copy, cut,
  paste, delete, rename, move, create), affected path(s), timestamp, and
  outcome (success / partial / failed with reason).
- **User-configurable retention**: a setting for how many history entries
  to keep (e.g. last N entries, or last N days) — same settings framework
  as §5.
- Unread/unseen count badge on the history entry point (status bar icon or
  side-panel tab), cleared when the panel is opened — mirrors a
  notification-center "unread count" pattern.
- Each history entry that corresponds to a reversible operation (see the
  undo/redo stack in §3) carries an **"Undo" button directly in the
  history list**, not just immediately after the action — so a user can
  scroll back and undo something from several actions ago, as far as the
  undo stack depth allows.
- Entries for irreversible actions (e.g. permanent delete) are clearly
  marked as non-undoable in the history list rather than showing a
  disabled/misleading Undo button.
- A "Clear History" action, and the ability to filter/search history by
  action type or path.

**Acceptance Criteria:**
- ✅ Every file activity that produces a toast is also recorded in a
  persistent history list
- ✅ History retention count is user-configurable (Settings → File
  Operations → Activity History) — **scope note:** currently a global
  setting (5–500 entries, default 50), not yet split per-profile; the
  underlying `settingsStoreHelpers.ts` schema/migration pattern makes a
  future per-profile split straightforward when profile-scoped settings
  land more broadly.
- ✅ History panel (new ActivityBar module, `history`) shows an
  unread-count badge that clears on open
- ✅ Undo is available directly from a history entry, not only from the
  originating toast, and only for operations that are actually reversible
  (permanent-delete entries carry no Undo button/closure at all)
- ✅ History can be cleared (Clear All) and filtered/searched (substring
  match over each entry's message)

**Implementation notes (Phase 4, delivered):**
- Deliberate design choice: a **single unified `ActivityEntry` list**
  serves as both the undo/redo stack and the history log (avoids
  duplicating data structures) — see `activityHistoryStoreHelpers.ts` for
  the full undo/redo-semantics rationale (redo invalidation on new
  actions, etc.).
- The Activity History panel lives in the existing side-panel docking
  system (`docs/MVP2/README.md` §11's `ActivityBar`/`panelStoreHelpers.ts`
  infrastructure), not a bespoke surface — it can be hidden/moved/reordered
  like any other module once §11 lands.

### 11. Customizable Activity Bar (Left Gutter)

The left gutter (Activity Bar) currently has a fixed set of modules
(Explorer, Search, Tasks, etc.) in a fixed order with fixed icons.

- **Hide/unhide** individual activity bar entries (e.g. hide Tasks if a
  user never uses the terminal panel).
- **Reorder** entries via drag-and-drop (or up/down controls as a
  keyboard-accessible fallback).
- **Change icon** per entry from a small built-in icon set (not arbitrary
  image upload — keep this simple and in scope).
- A "Reset to Defaults" action to recover from a bad configuration.
- Persisted per workspace profile, consistent with the rest of the
  settings/customization work in this milestone (§4, §5).

**Acceptance Criteria:**
- ✅ Activity bar entries can be hidden/unhidden without losing their
  underlying panel/view (hiding is reversible, not deletion) — via
  Settings > Activity Bar checkboxes, backed by `activityBarConfigHelpers.ts`
- ✅ Entries can be reordered and the new order persists — up/down buttons
  in Settings (per the doc's explicit keyboard-accessible fallback, not
  drag-and-drop) and a matching right-click "Move Up/Down" context-menu
  pair directly on the gutter icons
- ✅ Icons can be changed from a defined built-in set — 15-icon curated
  `<select>` per module in Settings
- ✅ Configuration is scoped per profile and survives restart — persisted
  via `settingsStore`'s existing per-profile snapshot (schema version 5)
- ✅ A reset-to-defaults control exists and works

### 12. Main Toolbar (User-Configurable)

There is currently no persistent, user-facing toolbar surfacing common
file manager actions (New Folder, Copy, Cut, Paste, Delete, Rename,
Up-Directory, Refresh, View Mode toggle, etc.) — actions are only
reachable via context menu or keyboard shortcuts.

- Add a **main toolbar** (below or integrated with the header) with the
  most common file actions as clickable buttons/icons, reusing the exact
  same command handlers as the menu bar (§1) and command palette (§8) —
  one source of truth, three entry points.
- **User-configurable via Settings (§5):** add/remove buttons, reorder
  them, choose icon-only vs. icon+label display, toggle the toolbar
  on/off entirely.
- Sensible, opinionated defaults out of the box so the toolbar is useful
  without any configuration.
- Persisted per workspace profile.

**Acceptance Criteria:**
- ✅ A main toolbar renders with working buttons for common actions (New
  File, New Folder, Refresh, Rename, Delete, Copy, Cut, Paste, Toggle
  Split)
- ✅ Toolbar buttons invoke the same command handlers as menu/shortcuts
  (no divergent logic) — same `commandRegistry` entries as §1/§8
- ✅ Users can hide/unhide and reorder toolbar buttons in Settings → Main
  Toolbar; controls include accessible Move Up/Down buttons, an icon-only vs.
  icon-and-label selector, toolbar visibility, and reset to defaults
- ✅ Toolbar configuration is scoped per profile and survives restart through
  the versioned settings snapshot (schema v14); focused Edge coverage verifies
  the active-profile reload path when executed on Windows

### 13. Improved Status Bar / Footer Information

The status bar/footer currently shows minimal information. Expand it to
match what users expect from the bottom bar of a modern file manager:

- Current selection summary (item count, total size of selection) —
  builds on the existing "N selected" text already shipped in MVP1.
- Free/used disk space for the current volume.
- Current sort order and view mode indicators (clickable to change them,
  doubling as quick-access controls rather than being purely informational).
- Background activity indicator (e.g. an in-progress file operation from
  §3's progress work, or a terminal process still running from §2, or a
  file-watch/indexing spinner).
- Git branch/status summary for the current directory, if inside a repo
  (kept intentionally minimal here — deeper git integration is MVP4 scope;
  this is just "what most file managers already show for free").
- Configurable via Settings — users can choose which of the above segments
  are visible (mirrors the toolbar/activity-bar customization pattern).

**Acceptance Criteria:**
- ✅ Status bar shows selection count + total size, and sort/view
  indicators; background activity status shows the count of active
  toast notifications as a lightweight proxy — 📋 disk free/used space is
  **not yet implemented** (needs a new Rust command + disk-usage crate,
  not yet added to `Cargo.toml`; deferred as follow-up scope)
- 📋 A minimal git branch indicator — **not yet implemented** (needs git
  detection, likely a new Rust dependency; the segment renders a
  placeholder "—" and is deferred as follow-up scope)
- ✅ Status bar segments are individually toggleable via Settings >
  Status Bar (selection, sort/view, activity, git all independently
  toggleable; disk-space is not yet a segment since it isn't implemented)
- ✅ Status bar never blocks or lags the UI — all segments are computed
  synchronously from already-loaded reactive state (no new async work
  introduced); disk space (when built) will need to follow the same
  async-safe pattern

### 14. Fix: File Tree Expand/Collapse Reliability ✅

**Root-caused and fixed (July 18, 2026, MVP2 Phase 1).** The bug was
**not** the earlier Search/File-gutter freeze (expand/collapse never makes
an IPC call — `read_dir_tree` fetches the whole subtree up front). The
actual cause: `mapDtoToTreeNode` unconditionally marked every directory
`childrenLoaded: true` regardless of whether the backend's recursion
actually reached it or was truncated by `maxDepth`, so directories at or
beyond that depth boundary showed either no expand caret or a caret that
expanded to nothing, with no lazy-load to fetch the missing children.
Fixed via a depth-aware `childrenLoaded` computation plus a new `onExpand`
lazy-fetch path (`src/mainview/utils/fileTreeViewHelpers.ts`); no changes
needed to the generic `@tycho/solid-tree` package itself. See
`docs/STATUS.md` (July 18, 2026 entry) for full detail.

- ~~Root-cause the expand/collapse failure in `FileTreeView.tsx` /
  `@tycho/solid-tree`~~ Done.
- ~~Add regression test coverage~~ Done — 11 new unit tests in
  `tests/unit/fileTreeViewHelpers.test.ts`.
- ~~Sweep for related freeze/hang symptoms~~ Done — confirmed unrelated to
  the earlier freeze bug; full E2E suite (22/22) and a manual chromium
  pass showed no freeze.

**Acceptance Criteria:**
- ✅ Expanding/collapsing any node in the file tree works reliably,
  including after tab switches, search-panel toggles, and rapid
  successive clicks
- ✅ A regression test exists that would have caught the original bug
- ✅ No related freeze reproduced during a dedicated stress-test pass
  (rapid gutter switching, rapid tree expand/collapse, rapid tab
  switching)

### 15. Preview Pane ("Quick Look"-style)

Every comparable modern file manager (Directory Opus, Files, File Pilot)
has an inline preview pane; Total Commander's F3 Lister is the classic
version. Selecting a file shows its content without opening an external
app.

- A dockable/toggleable preview pane (side panel or a dedicated region)
  that renders the currently-selected file: images (common formats),
  plain text/markdown (rendered), and basic media (audio/video with
  native browser playback where feasible).
- Falls back to a generic "no preview available" state for unsupported
  types (binary, unknown extensions) rather than erroring.
- Updates live as selection changes (single-select only — multi-select
  shows the aggregate info from §6 instead).
- Kept intentionally hardcoded to a small set of built-in previewers in
  MVP2; MVP3 generalizes this into a plugin-registrable preview-provider
  interface (see `docs/MVP3/README.md`) so PDF/code-diff/etc. can be added
  later without touching core.

**Acceptance Criteria:**
- ✅ Selecting an image, text/markdown, or common media file shows a live
  preview without opening an external application (`PreviewView.tsx`:
  images, plain text, rendered markdown via `marked` + DOMPurify
  sanitization, and audio/video playback via native `<audio>`/`<video>`
  elements; backend `read_file_preview` extended with `Markdown`/`Media`
  result kinds)
- ✅ Unsupported file types show a clear "no preview" state, not an error
- ⚠️ Preview pane toggle state persists across restarts (via the existing
  `panelStore` `localStorage` key), but — like the Explorer side-panel
  section collapse-state noted in §7 — this is currently a single global
  key rather than truly per-profile; broader per-profile panel-state
  persistence is a separate, larger architectural item not undertaken in
  this phase

### 16. Copy Path Variants

Trivial, universally-expected in all four comparison apps.

- Context menu / keyboard entries for **Copy Path** (full absolute path),
  **Copy Relative Path** (relative to the current root/workspace), and
  **Copy as Name** (filename only, no path).
- Available for both single and multi-selection (multi-selection joins
  with newlines).
- Exposed via the menu bar (§1, under Edit), command palette (§8), and
  context menu.

**Acceptance Criteria:**
- ✅ All three copy-path variants are available from the context menu
  (primary pane row context menu, and the secondary/split pane's row
  context menu, which previously only supported "Open in New Tab")
- ✅ Multi-selection copies one path per line (`buildCopyPathText`,
  unit-tested in `copyPathHelpers.test.ts`; secondary pane doesn't have
  multi-select today, so it operates on the single right-clicked row)
- ✅ Also exposed via the Edit menu (§1) and command palette (§8) for the
  primary pane's current selection
- ✅ Copied values match what the OS clipboard would be expected to
  contain (relative-path computation normalizes both `/` and `\`
  separators before stripping the root prefix)

### 17. Type-Ahead Quick Jump in the File List

A Total Commander/Directory Opus staple, distinct from the Advanced
Search filter panel: start typing while the file list has focus to jump
to the next matching row, rather than opening a search UI.

- Typing while the file list is focused (and no text input is active)
  begins a type-ahead buffer; matches jump/scroll to and select the first
  matching row (prefix match on filename), cycling through repeat matches
  on repeated first-letter presses (classic Explorer/Finder behavior).
- Buffer resets after a short idle timeout.
- Coexists cleanly with the existing multi-select keyboard model (Shift/
  Ctrl modifiers documented in MVP1) — type-ahead only engages on
  unmodified character keys.

**Acceptance Criteria:**
- ✅ Typing jumps to the first matching filename by prefix — implemented
  earlier this milestone (`typeAheadState.ts`) using **hover**, not
  keyboard focus, as the activation model (an explicit, user-confirmed UX
  decision made when this was built, since Tycho's file list rows aren't
  natively focusable the way a native OS list view is); applies
  symmetrically to both the primary and secondary/split panes
- ✅ Repeated presses of the same letter cycle through all matches
  starting with that letter
- ✅ Type-ahead does not interfere with existing keyboard shortcuts or
  multi-select modifiers (buffer resets on Escape, existing shortcuts,
  and any mouse action in a pane)

### 18. Directory Hotlist with Hotkeys


An evolution of the Favorites section already planned in §7 — Total
Commander's Ctrl+D hotlist pattern.

- Users can assign a keyboard shortcut to a favorite/pinned folder for
  instant jump-to-folder navigation, managed from the same Favorites UI
  as §7 (not a separate feature).
- Hotkeys are scoped/persisted per workspace profile, consistent with
  every other customization surface in this milestone.
- Conflicts with existing shortcuts are detected and surfaced at
  assignment time rather than silently overriding.

**Acceptance Criteria:**
- ✅ A favorite folder can have a keyboard shortcut assigned from the
  Favorites UI ("Assign Keyboard Shortcut…" on a pinned item's context
  menu, captures the next letter/digit keypress; "Clear Keyboard
  Shortcut" removes it)
- ✅ Pressing the assigned shortcut navigates directly to that folder
  (global `Ctrl+Alt+<key>` listener in `WorkspaceShell.tsx`)
- ✅ Shortcut conflicts are detected and reported at assignment time (a
  toast names the favorite already holding that key; the new assignment
  is rejected, not silently overwritten). Scope note: hotkeys use a fixed
  `ctrl+alt+<letter-or-digit>` namespace that doesn't overlap any other
  app shortcut by construction, so conflict detection only needs to check
  favorite-vs-favorite duplication rather than the full shortcut registry.

### 19. Custom/Extra File List Columns

A natural extension of the Metadata Panel work in §6 — surface more of
that same metadata as optional list columns, not just in the properties
panel.

- Additional selectable columns beyond the MVP1 baseline (Name, Type,
  Modified, Size): Created date, Accessed date, Owner (where resolvable),
  Attributes/permissions (read-only, hidden, executable), and
  extension-specific metadata where cheaply available (e.g. image
  dimensions).
- Column visibility and order are user-configurable and persisted per
  profile, consistent with the existing sortable/resizable column system
  from MVP1 Stage 3.

**Acceptance Criteria:**
- ✅ At least Created, Accessed, and Attributes are available as optional
  columns (`Owner`/`group` deferred — see note below)
- ✅ Column visibility/order is configurable (Settings → File List Columns:
  checkboxes + reorder buttons + "Reset to Defaults") and persists per
  profile (`settingsStore.state.fileListColumns`, a single ordered
  `ColumnKey[]` list)
- ✅ Adding columns doesn't measurably regress file list scroll/render
  performance on large directories (columns render from already-fetched
  `FileEntry` fields — no extra per-row I/O)
- ⚠️ `Owner` column deferred: resolving a cross-platform owner/group name
  cheaply (without extra per-file syscalls on every listing) needs more
  design than this phase's scope allowed; tracked as a future enhancement

### 20. Batch/Multi-Rename Tool

One of the most-requested power-user features across every comparison
app, and a natural fit now that multi-select (MVP1) exists.

- A dedicated rename dialog for multi-selections supporting: find/replace
  (plain text and regex with capture groups), sequential numbering
  (with configurable start/padding/position), and case conversion
  (upper/lower/title case).
- Live preview of the resulting filenames before committing, with
  conflict detection (duplicate resulting names) blocking the operation
  until resolved.
- Reuses the existing rename command plumbing per-file under the hood;
  the whole batch is a single undoable operation in the undo/redo stack
  (§3) and produces a single activity-history entry (§10), not one per file.

**Acceptance Criteria:**
- 🚧 Batch rename implementation started July 31, 2026. The primary lister's
  multi-selection context menu now opens a planner-backed dialog with plain or
  regex find/replace (including capture groups), sequential numbering, and
  upper/lower/title case conversion. The dialog previews every resulting name
  and blocks invalid regexes, duplicate targets, occupied sibling targets, and
  unsafe selected-source rename chains before making filesystem changes.
- 🚧 Execution is sequential through the existing typed rename IPC boundary.
  A successful batch produces one undo/history entry; a failed rename attempts
  to roll back earlier changes. The primary and secondary lister context menus
  route their multi-selection action through the same focused-pane command
  boundary. Manual Linux acceptance passed on July 31, including the custom
  sequential-number separator. A focused split-pane E2E spec covers the dialog
  route but still needs execution in an environment with the configured Edge
  browser before this section can close.
- 📋 The whole batch rename is a single undo/history entry

### 21. Customizable "Open With" Menu

**Implementation note (July 31, 2026):** Linux handler discovery and selected
application launching use a typed Rust IPC boundary backed by GIO. The
frontend receives opaque application IDs and names only; Rust canonicalizes the
path and revalidates the selected ID against the current file type before it
launches. Other platforms continue to use system-default opening until native
handler adapters are added. Do not infer applications or shell out from the
frontend.

- A context-menu "Open With" submenu that lets users pick an application
  for a file, with the option to **remember the choice** as the default
  for that file type/extension going forward (overriding the OS default
  only within Tycho, not system-wide).
- A small management surface (likely folded into Settings, §5) to view
  and clear remembered per-extension app associations.
- Falls back to OS-default-open behavior when no override is set.

**Acceptance Criteria:**
- 🚧 The primary lister's single-file context menu opens a chooser that lists
  Linux applications registered for the file type and lets the user make a
  one-time selection.
- 🚧 The chooser can remember an app per normalized file extension within the
  active Tycho profile. Later ordinary file opens use the remembered handler,
  otherwise they use the OS default.
- 🚧 File Operations settings lists remembered associations and can clear each
  one. The primary and secondary lister context menus use the same
  focused-pane command boundary for one-file selection. Manual Linux acceptance
  passed on July 31. A focused split-pane E2E spec covers the chooser route but
  still needs execution in an environment with the configured Edge browser
  before this section can close.

## Architecture Deltas

- New Rust-side pty/process management module (terminal panel), with
  lifecycle tied to panel/tab/app close events.
- New shared command/shortcut registry (frontend) consumed by: menu bar,
  main toolbar, command palette, context menus, keyboard handler —
  replacing the currently-scattered per-component shortcut handling.
- Extends `WorkspaceProfile` schema: `settings` (flat preference map),
  `favorites` (pinned folder list), `recentLocations` (capped MRU list),
  `activityBarConfig` (hidden/order/icon overrides per entry),
  `toolbarConfig` (enabled buttons, order, icon/label display mode),
  `statusBarConfig` (enabled segments), `activityHistoryRetention`
  (max entries/days).
- New toast/notification service (frontend), an undo/redo command stack
  service, and an **activity history store** (persists a rolling log of
  file operations independent of the undo stack's depth, so history can
  outlive what's still undoable) — all usable by any file-operation call
  site.
- OS trash integration (platform-specific: `trash` crate or equivalent per-OS
  API) invoked from the existing delete command path.
- Activity Bar and main toolbar both become **data-driven from config**
  rather than hardcoded JSX lists, so hide/reorder/icon-change (§11) and
  toolbar customization (§12) don't require separate one-off mechanisms.
- Status bar becomes a **segmented, registry-driven** component (§13) so
  segments can be toggled without bespoke conditionals per segment.
- Profile export/import (§4) needs a versioned JSON serialization format
  for `WorkspaceProfile` with forward/backward-compatible parsing (reuses
  the existing snapshot-migration pattern from MVP1 Stage 4).
- New preview-provider dispatch (frontend): a small hardcoded registry
  mapping extension/MIME → renderer (image, text/markdown, media) for the
  preview pane (§15); intentionally structured so MVP3 can generalize it
  into a plugin-registrable interface without a rewrite.
- File list gains optional column definitions beyond the MVP1 baseline
  (§19), and a batch-rename planning/preview module that computes the
  full rename plan client-side before executing (§20).
- New "Open With" association store, scoped per profile (§21).
- Directory hotlist hotkey bindings extend the same shortcut registry
  used by the menu bar/command palette/toolbar (§18), rather than being a
  separate binding mechanism.

## Dependencies

- A pty crate for Rust (e.g. `portable-pty`) and a terminal emulator
  frontend library (e.g. `xterm.js`).
- An OS trash/recycle-bin crate or platform API bindings.
- Disk free/used space query (Rust, per-OS — e.g. via `sysinfo` or
  equivalent) for the status bar (§13).
- No new frontend framework dependencies expected beyond the terminal
  emulator — dropdowns/menus/toasts/command palette/toolbar/history panel
  should be built with existing app-owned component patterns (or a thin
  `kobalte`-based layer, per project conventions) rather than a new UI kit.
- Lightweight markdown renderer for the text/markdown preview mode (§15) —
  evaluate smallest viable option rather than a full editor-grade dependency.
- OS "list installed applications" query (Rust, per-OS) for the "Open
  With" menu (§21).

## Known Risks

- **Internal and native file drag:** internal file/folder drag now works in
  every file-list view mode, within one pane and across split panes. Plain
  drag moves, Ctrl/Cmd+drag copies, and selected rows drag as a batch. Folder
  rows and pane backgrounds are valid targets; regular files, same-directory
  moves, and self/descendant targets are rejected. Dragging past the window
  edge (or holding Alt) promotes the in-app drag to the native external
  drag-out path, so a single gesture covers both. Windows exports
  canonical filesystem paths through an OLE `CF_HDROP` payload, which enables
  Explorer and other desktop drop targets. Linux uses Tauri's GTK backend to
  offer file URIs; manual Omarchy/Wayland testing has passed, without adopting
  the GPL Wayland-only plugin or adding an X11-specific path. macOS uses an
  experimental target-gated AppKit `NSDraggingSession` bridge that still needs
  real-hardware verification. Windows manual verification must cover
  Explorer/Desktop and a standard editor before claiming compatibility with
  target-specific applications such as Teams.

- **Drag assists:** edge auto-scroll (48px hot zones, speed ramped to a
  maximum of 18px per frame) and spring-loaded folders (700ms dwell) are
  implemented for internal and OS-originated drags, in both panes and all four
  view modes. The dwell time and hot-zone size are hard-coded constants in
  `fileDragState.ts`; if user testing shows them to be badly tuned they should
  become General settings rather than being tweaked ad hoc. Spring-loading in
  List/Icon/Grid navigates the pane, which changes the DOM under a live drag —
  the drag session holds its own entry list, so it survives, but any future
  change to navigation must preserve that.

- **Open drag defects and gaps:** the drop preview is not re-evaluated while
  edge auto-scroll is running, so a drop released with a stationary pointer
  can land on a stale target; auto-scroll is vertical-only; the drag assists
  are pointer enhancements while keyboard file transfer uses the existing
  copy/cut/paste command workflow; and
  the `cancelled` outcome from `start_external_file_drag` is silently
  swallowed. Full detail in the "Unresolved Issues Carried Forward" section
  of `docs/HANDOFF/SESSION-RESUME.md`.

- **File-lister duplication:** `FileListView.tsx` (~3800 lines) and
  `SplitPaneView.tsx` (~1900 lines) independently implement tree state,
  `toggleTreeExpand`, `treeRows`, context menus, and drag registration. Every
  pane-parity defect found so far has come from this, and each fix has to be
  written twice. Phases 10 and 11 both touch these files heavily; budget for
  the double implementation or extract the shared pane logic first.

- Terminal/pty integration is genuinely new surface area for the Rust side
  — process lifecycle bugs (orphaned shells, resize glitches) are the
  likeliest source of slippage.
- Scope is broad (21 work areas) for an 8-week estimate — needs active
  triage; candidates to trim first if time is short: per-profile accent
  colors/export-import (§4), recursive folder size computation (§6),
  command palette (§8) could ship as "menu bar + shortcuts only" without a
  dedicated palette, icon customization in the activity bar (§11) could
  ship as reorder/hide-only first, media preview (§15) could ship as
  image/text-only first (defer audio/video), extra columns (§19) could
  ship with a smaller initial set (Created/Attributes only).
- Settings framework must be intentionally minimal — over-building it here
  risks rework when MVP3's plugin-aware Settings UI arrives.
- Undo/redo for file operations touches the filesystem, not just UI state
  — must be conservative about what's marked "undoable" to avoid data loss
  edge cases (e.g., undo-restore of a permanently-deleted file is not
  possible and must be excluded). The activity history (§10) must clearly
  distinguish undoable vs. non-undoable entries to avoid misleading users.
- ~~The file-tree expand/collapse bug (§14) is not yet root-caused~~ Fixed
  (July 18, 2026, MVP2 Phase 1) — see §14 and `docs/STATUS.md`.
- Activity bar/toolbar/status bar all becoming configurable at once is a
  meaningful refactor of currently-hardcoded chrome — sequence this work
  early since the menu bar (§1), command palette (§8), and toolbar (§12)
  all depend on the same shared command registry existing first.
- Batch/multi-rename (§20) has real data-loss potential if the preview/
  conflict-detection step has bugs — needs thorough test coverage before
  it's trusted on real user files, not just a UI nicety.
- Preview pane (§15) media playback support varies by platform/webview —
  scope conservatively (image + text/markdown first; audio/video only if
  the Tauri webview supports it cleanly without extra native dependencies).

## Deferral

- Plugin-aware, per-plugin JSON-schema settings — MVP3 Settings UI territory.
- Advanced git status/blame/history in the metadata, side panel, or status
  bar — MVP4's "Deeper Git Integration." MVP2's status-bar git indicator
  (§13) is intentionally minimal (branch name + dirty flag only).
- Archive (zip/7z) browsing/editing, cloud-storage favorites, network
  share entries in the side panel — later milestones/deferral backlog.
- Dual-pane layouts and file operation queue — explicitly MVP4 scope, not
  pulled forward here even though they're adjacent in spirit.
- Platform-native permission/ACL display in an optional file-list column,
  the file-lister sorting/view-control redesign, and the broader explorer
  navigation UX redesign — tracked in MVP4 so their cross-platform semantics
  and interaction design can be specified together rather than bolted onto the
  completed MVP2 metadata-column baseline.
- Privileged filesystem operations — Tycho currently performs every file
  manager action as the desktop user, so protected locations return normal OS
  permission errors. A future implementation must use a narrow, explicitly
  confirmed platform authorization helper (Polkit on Linux), not launch Tycho
  as root or accept/cache `sudo` credentials. This is tracked with MVP4's
  file-lister and explorer refinements in `docs/ROADMAP.md`.
- Arbitrary custom icon upload for activity bar entries (§11) — a curated
  built-in icon set only, not a full icon picker/import pipeline.
- Cross-device/cross-install profile sync — profile export/import (§4) is
  manual file-based only; no cloud sync in this milestone.
- Generalized, plugin-registrable preview-provider interface (PDF,
  code-diff, custom viewers) — MVP2 ships a small hardcoded set (image,
  text/markdown, basic media); MVP3 generalizes it (see
  `docs/MVP3/README.md`).
- Archive-as-virtual-folder browsing (.zip/.7z/.tar as a real folder) —
  scoped as an MVP3 built-in plugin, not core MVP2 functionality.
- Folder compare/synchronize, duplicate file finder, checksum/hash
  verification, flat/branch view — all explicitly MVP4 scope (see
  `docs/MVP4/README.md`), deferred here even though they're adjacent to
  the file-operation and metadata work in this milestone.
- Scripting/custom toolbar buttons that run user scripts (Directory
  Opus's deepest customization layer) — deferred until a command/plugin
  API exists (MVP3+); MVP2's toolbar customization (§12) is limited to
  reordering/showing/hiding *existing* built-in commands, not arbitrary
  user scripts.
- Split/join large files utility, print/export directory listing to
  CSV/text, and a file tagging/color-labeling system independent of git
  status — recorded as backlog items, not scheduled to any MVP yet (see
  `docs/ROADMAP.md` Deferral Items).

## Testing Strategy

- Unit tests for the new command/shortcut registry, undo/redo stack,
  activity history store, and settings persistence logic (pure-logic
  modules, following the existing `*StoreHelpers.ts` pattern used
  elsewhere in the codebase).
- Rust tests for the pty lifecycle module (spawn/resize/kill), trash
  integration, and disk-space query.
- E2E coverage for: opening each menu and executing at least one command
  per menu, opening a terminal and running a trivial command, a full
  delete→undo round trip (including undoing from the history panel, not
  just the originating toast), a copy-with-conflict resolution flow,
  profile create/rename/delete/export/import, activity bar
  hide/reorder/icon-change persisting across restart, main toolbar
  button add/remove/reorder, status bar segment toggling, and — as a
  regression guard for §14 — repeated file tree expand/collapse across
  tab switches and gutter-panel toggles.
- Additional E2E/unit coverage for the competitive-gap items: preview
  pane rendering for each supported type (§15), all three copy-path
  variants (§16), type-ahead jump-and-cycle behavior (§17), hotlist
  hotkey assignment and navigation (§18), custom column visibility/order
  persistence (§19), a full batch-rename dry-run→preview→commit→undo
  cycle with an intentional name-collision case (§20), and "Open With"
  pick-once vs. remembered-default behavior (§21).
