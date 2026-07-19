# MVP2: Base File Manager Hardening

**Status:** IN PROGRESS (started July 2026)
**Estimated Duration:** 8 weeks
**Target Release:** TBD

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
a good way" base file manager.** No plugin architecture, no VSX — just make
everything that's currently visible in the UI actually work well.

## Goals

- Close every "looks done but isn't" gap left over from MVP1 (menu bar,
  terminal panel).
- Bring destructive/long-running file operations up to the UX bar users
  expect from a modern file manager (non-blocking, undoable/safe,
  visible progress).
- Give users control over the app: workspace profile management, a real
  (if basic) settings framework, and richer file/folder information.
- Round out file explorer navigation with the sections users expect
  (Home, Favorites, Tree, Recent), not just a bare tree.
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
- 📋 Every top-level menu opens a real dropdown with working items
- 📋 All menu actions match existing toolbar/shortcut behavior exactly (no
  divergent code paths)
- 📋 Full keyboard navigation within an open menu (arrows/Enter/Esc)
- 📋 Menus close on outside click, item selection, or Esc
- 📋 Disabled items (e.g., Paste with empty clipboard) are visibly disabled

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
- 📋 Terminal panel opens a real, interactive shell session
- 📋 New terminal opens scoped to the currently active directory
- 📋 Resizing the panel resizes the pty correctly (no garbled output)
- 📋 Closing a terminal tab/panel/app kills the underlying shell process
  (no orphaned processes)
- 📋 Multiple terminal tabs can run concurrently without cross-talk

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
- 📋 Every file operation surfaces a toast on completion (success/partial/fail)
- 📋 Delete moves to OS trash by default; permanent delete is a distinct,
  clearly-labeled action
- 📋 Undo reverses the last reversible operation; redo re-applies it
- 📋 Name conflicts during copy/move prompt for resolution instead of
  silently failing or silently overwriting
- 📋 Operations over the size/count threshold show cancellable progress
- 📋 No operation freezes or blocks the UI thread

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
- 📋 Users can create/rename/duplicate/delete profiles entirely from the UI
- 📋 A dedicated "Manage Profiles" view lists all profiles with actions,
  not just an inline switcher
- 📋 Profiles can be exported to a file and re-imported
- 📋 Deleting the active profile is guarded with a clear confirmation and
  a sane fallback (switches to another existing profile)
- 📋 Profile switcher clearly shows which profile is currently active
  (accent color/icon + name)
- 📋 A profile can be switched via keyboard without touching the mouse

### 5. Basic Per-Profile User Settings Framework

MVP1 deliberately deferred user preferences. MVP2 introduces a first,
intentionally basic settings layer — a foundation, not the full MVP3
Settings UI:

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
- 📋 Selecting a file/folder can display accurate metadata on demand
- 📋 Folder size computation doesn't block the UI and is cancellable
- 📋 Multi-select shows correct aggregate totals
- 📋 Permissions display matches the OS's actual values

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
- 📋 Home, Favorites, Tree, and Recent sections all render and function
- 📋 Users can pin/unpin folders as favorites
- 📋 Recent locations update as navigation happens and persist across restart
- 📋 Section collapse/expand state persists per profile

### 8. Command Palette

- A single keyboard-invoked (e.g. Ctrl/Cmd+Shift+P) fuzzy-searchable list
  of all available commands (menu items, toolbar actions, panel toggles),
  each showing its current keyboard shortcut if any.
- Backed by the same shared command/shortcut registry used by the new menu
  bar (see Scope §1), so there's exactly one source of truth for
  "what commands exist and what triggers them" — avoids the drift that
  caused the original menu bar to become a dead-end stub.

**Acceptance Criteria:**
- 📋 Command palette opens via keyboard shortcut and mouse (e.g. a status
  bar affordance)
- 📋 Fuzzy search filters commands by name
- 📋 Selecting a command executes it and closes the palette
- 📋 Shortcut hints shown in the palette match real bound shortcuts

### 9. General UI/UX Polish Pass

- Accessibility audit: focus rings, ARIA labels/roles on all interactive
  chrome (menu bar, side-panel sections, toasts, dialogs), tab order
  sanity across panels.
- Empty/error/loading state consistency across all panels (side panel
  sections, metadata panel, terminal panel, settings) — matching the bar
  already set for the file list and Advanced Search panel.
- Icon and visual consistency pass across the whole shell now that new
  surfaces (menus, terminal, settings, metadata, side-panel sections) exist.
- Keyboard shortcut cheat-sheet (could live inside the command palette or
  a "Keyboard Shortcuts" help dialog).

**Acceptance Criteria:**
- 📋 All new and existing interactive elements have correct ARIA roles/labels
- 📋 Every panel has consistent empty/error/loading treatments
- 📋 A discoverable place lists all keyboard shortcuts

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
- 📋 Every file activity that produces a toast is also recorded in a
  persistent history list
- 📋 History retention count/duration is user-configurable and persists
  per profile
- 📋 History panel shows an unread-count badge that clears on open
- 📋 Undo is available directly from a history entry, not only from the
  originating toast, and only for operations that are actually reversible
- 📋 History can be cleared and filtered/searched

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
- 📋 Activity bar entries can be hidden/unhidden without losing their
  underlying panel/view (hiding is reversible, not deletion)
- 📋 Entries can be reordered and the new order persists
- 📋 Icons can be changed from a defined built-in set
- 📋 Configuration is scoped per profile and survives restart
- 📋 A reset-to-defaults control exists and works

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
- 📋 A main toolbar renders with working buttons for common actions
- 📋 Toolbar buttons invoke the same command handlers as menu/shortcuts
  (no divergent logic)
- 📋 Users can add/remove/reorder toolbar buttons from Settings
- 📋 Toolbar configuration is scoped per profile and survives restart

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
- 📋 Status bar shows selection count + total size, disk free/used space,
  sort/view indicators, and background activity status
- 📋 A minimal git branch indicator appears when the current directory is
  inside a repo
- 📋 Status bar segments are individually toggleable via Settings
- 📋 Status bar never blocks or lags the UI (all info is computed
  asynchronously where needed, e.g. disk space, recursive selection size)

### 14. Fix: File Tree Expand/Collapse Reliability

A known bug: the file explorer tree view does not reliably work when
expanding nodes (reported during hands-on use; not yet root-caused). This
must be fixed as part of this milestone since a broken tree undermines
everything else being polished here.

- Root-cause the expand/collapse failure in `FileTreeView.tsx` /
  `@tycho/solid-tree` (reproduce first — likely candidates: stale node
  state after external navigation, event-handler race with the existing
  double-click-toggles-expand behavior, or an interaction with the
  file-manager freeze bug fixed earlier this project around Search/File
  gutter switching).
- Add regression test coverage (unit and/or E2E) once root-caused, so this
  can't silently regress again.
- Sweep for related freeze/hang symptoms reported previously (Search panel
  toggle → File gutter freeze; breadcrumb-triggered freeze that could not
  be reliably reproduced) — if the same root cause explains multiple
  reported freezes, fix it once at the source rather than patching each
  symptom.

**Acceptance Criteria:**
- 📋 Expanding/collapsing any node in the file tree works reliably,
  including after tab switches, search-panel toggles, and rapid
  successive clicks
- 📋 A regression test exists that would have caught the original bug
- 📋 No related freeze reproduced during a dedicated stress-test pass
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
- 📋 Selecting an image, text/markdown, or common media file shows a live
  preview without opening an external application
- 📋 Unsupported file types show a clear "no preview" state, not an error
- 📋 Preview pane can be toggled on/off and persists that preference per profile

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
- 📋 All three copy-path variants are available from the context menu
- 📋 Multi-selection copies one path per line
- 📋 Copied values match what the OS clipboard would be expected to contain
  (correct path separators per platform)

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
- 📋 Typing while the file list is focused jumps to the first matching
  filename by prefix
- 📋 Repeated presses of the same letter cycle through all matches
  starting with that letter
- 📋 Type-ahead does not interfere with existing keyboard shortcuts or
  multi-select modifiers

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
- 📋 A favorite folder can have a keyboard shortcut assigned from the
  Favorites UI
- 📋 Pressing the assigned shortcut navigates directly to that folder
- 📋 Shortcut conflicts are detected and reported at assignment time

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
- 📋 At least Created, Accessed, Owner, and Attributes are available as
  optional columns
- 📋 Column visibility/order is configurable and persists per profile
- 📋 Adding columns doesn't measurably regress file list scroll/render
  performance on large directories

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
- 📋 Multi-rename supports find/replace (plain and regex), sequential
  numbering, and case conversion
- 📋 A live preview shows resulting names before the operation runs
- 📋 Resulting name collisions are detected and block the operation until
  resolved
- 📋 The whole batch rename is a single undo/history entry

### 21. Customizable "Open With" Menu

- A context-menu "Open With" submenu that lets users pick an application
  for a file, with the option to **remember the choice** as the default
  for that file type/extension going forward (overriding the OS default
  only within Tycho, not system-wide).
- A small management surface (likely folded into Settings, §5) to view
  and clear remembered per-extension app associations.
- Falls back to OS-default-open behavior when no override is set.

**Acceptance Criteria:**
- 📋 "Open With" shows available applications and lets the user pick one
  for a single use
- 📋 Users can set a remembered default app per file extension within Tycho
- 📋 Remembered associations can be viewed and cleared from Settings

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
- The file-tree expand/collapse bug (§14) is not yet root-caused — until
  it is, its size/complexity is unknown and could consume disproportionate
  time; root-cause it early in the milestone rather than last.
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
