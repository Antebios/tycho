# Tycho Status

- Active milestone: MVP1
- Current phase: Stage 1 complete; Stage 2 complete; Stage 3 complete; Stage 4 complete (panel, workspace/tab, per-tab view state, snapshot migration, named workspace profiles + user-facing profile UI all implemented). GUI re-skin Phase 1 (visual parity) complete; GUI re-skin Phase 2 (new functionality) complete and user-confirmed, including split-pane toolbar unification, column parity, last-tab close, and resizable split divider.
- Overall status: In progress
- Last reviewed: July 17, 2026

## ✅ Cross-Pane Tab Move Implemented (July 17, 2026)

Added the ability to move a directory tab between the primary and secondary
split panes, requested as a follow-up UX improvement after MVP1 completion.
Tabs can be moved either by dragging a tab strip's tab across into the other
pane's tab strip (landing at an exact drop position, matching the precision
of the existing same-pane drag-reorder gesture) or via a new right-click
"Move to Primary/Secondary Pane" tab-strip context-menu action (only shown
while a split is active; always appends to the end of the destination
pane's tab list, since it has no drop-position gesture).

**Pane-emptying behavior:** if the source pane's last tab is moved out:
- Secondary pane emptied → the split closes; the primary pane is unaffected.
- Primary pane emptied (only possible when it had exactly one tab) → the
  secondary pane's tabs are promoted into the primary pane's (persisted,
  shortcut-wired) tab store, secondary resets to empty, and the split
  closes — the surviving pane continues as the single primary pane.

**Implementation:** new shared `tabDragState.ts` module (mirrors the
existing `dragState.ts` precedent for panel-redocking, but built on the
project's manual mousedown/mousemove/mouseup drag pattern rather than
native HTML5 DnD, matching the existing same-pane tab-reorder gesture and
avoiding the native-DnD brittleness previously found in the Tauri webview);
cross-component hit-testing via `data-pane` (pane root only — not on tab
buttons, to avoid `closest()` matching the wrong ancestor) and `data-tab-id`
DOM attributes; new pure `directoryTabsStoreHelpers.ts`
(`removeTabFromList`/`insertTabIntoList`/`resolvePaneEmptiedAction`) backing
new `DirectoryTabsController` methods (`removeTabRaw`/`insertTabRaw`/
`replaceAll`); and a `paneStore.moveTabAcrossPanes()` orchestration function
shared by both the drag-and-drop and context-menu entry points.

**Verification:** new unit tests (`directoryTabsStoreHelpers.test.ts`,
13 tests) plus a new E2E spec (`split-pane-tab-move.spec.ts`, 4 tests)
covering exact-position cross-pane drag, last-tab-out-of-secondary
(closes split), last-tab-out-of-primary (promotes secondary), and the
context-menu path — all passing, alongside the full existing E2E suite
(13/13) and `bun run typecheck`/`bun run test:ts` (117/117, no
regressions).

## ✅ Cross-Pane Tab Move: Last-Tab Close Button + Drag Fixes (July 17, 2026)

User follow-up after confirming the cross-pane move feature above worked in
general: the **last remaining tab in the primary pane** (while a split was
active) had no close (×) button, and dragging it to the secondary pane
appeared not to work, so there was no way to close/discard the primary pane
and promote the secondary pane to take over as sole primary.

**Root causes and fixes:**
- `canClose()` in `FileListView.tsx` unconditionally hid the close button
  whenever only one tab remained, regardless of split state. Fixed to also
  allow closing when `paneStore.state.orientation !== "single"`. Added
  `paneStore.closeLastPrimaryTab(tabId)`, which discards the tab (unlike
  `moveTabAcrossPanes`, which relocates it), promotes the secondary pane's
  tabs into primary, and closes the split — mirroring the existing
  promote-secondary branch. `handleTabClose` now routes to this new method
  when closing the primary pane's only tab while split.
- Reproduction with a real browser driving the dev server showed that once
  the close button is rendered, grabbing a short-labeled tab near its
  visual/geometric center (a natural click position) could land on the ×
  button's hit area instead of the label, because the close button wasn't
  reliably pinned to the tab's right edge — it just followed a short label
  toward the middle of the tab's `min-width: 120px` box. This silently
  aborted drag-start (the existing close-button guard is intentional, so
  users can click × without starting a drag) with no visual feedback, which
  matches the "dragging doesn't work" symptom reported. Fixed with CSS:
  `.file-list-tab-label` now uses `flex: 1 1 auto; min-width: 0` and
  `.file-list-tab-close` uses `flex: 0 0 auto`, so the close button is
  always pinned to the tab's trailing edge regardless of label length,
  keeping its hit area small and predictable and leaving the rest of the
  tab freely draggable.

**Verification:** added a new E2E test confirming the close button appears
on the last primary tab while split and that clicking it promotes the
secondary pane correctly; re-ran the full E2E suite (14/14, including the
pre-existing "promotes secondary when last primary tab is dragged out"
test, which newly exercised the close-button collision once the button
became visible and confirmed the CSS fix resolves it) and
`bun run typecheck`/`bun run test:ts` (117/117) — all green, no
regressions. Temporary debug logging added during investigation was
removed.

## ✅ Fixed Root Cause of App-Freeze Bug (July 16, 2026)

Fixed a serious post-MVP1 bug reported by the user: the app would sometimes
completely freeze/hang during normal navigation — e.g. toggling the Search
panel open/closed via the activity-bar gutter then clicking Explorer, or
navigating via the breadcrumb (intermittent, harder to reproduce).

**Root cause (confirmed via web research + code inspection):** in Tauri v2,
non-`async` `#[tauri::command]` handlers run directly on the same
thread(s)/pool used to dispatch *all* IPC calls — a slow synchronous command
body blocks that pool and can freeze the entire app, not just the panel that
triggered it. `read_dir_tree` (in `src-tauri/src/lib.rs`) recursively walks
the directory tree up to `max_depth` (default 4) levels deep, synchronously
reading every entry in every subdirectory along the way — for real-world
directories (e.g. large `node_modules`/`.cache`/`.git` trees within depth 4)
this can be tens of thousands of blocking filesystem calls. Both symptoms
match exactly: reopening the Explorer panel and breadcrumb navigation both
re-trigger a fresh `read_dir_tree` call via `FileTreeView`'s mount/reload
logic, and if that walk takes a while, the whole UI hangs until it finishes.
`list_directory`, `execute_file_operation` (recursive copy/move/delete), and
`read_file_preview` (disk reads + base64 encoding) had the same structural
issue, just less likely to trigger a hang.

**Fix:** converted all four filesystem-touching commands
(`read_dir_tree`, `list_directory`, `execute_file_operation`,
`read_file_preview`) to `async fn` wrappers that offload their (unchanged)
synchronous implementation to `tauri::async_runtime::spawn_blocking`, per
Tauri's documented best practice for blocking work in command handlers. Pure
logic was kept as separate `_impl` functions so existing unit tests continue
to call them synchronously without needing an async test runtime. No
frontend/IPC contract changes were needed — the command names and
call/response shapes are unchanged.

**Verification:** `cargo build` and `cargo clippy` clean; `cargo test`
(14/14 passing, unchanged); `bun run typecheck` and `bun run test:ts`
(104/104 passing, unchanged) confirm no regressions on the frontend side.

## ✅ Breadcrumb Segment Cursor Bug Fixed (July 16, 2026)

Fixed a post-MVP1 UX polish issue reported by the user: hovering a breadcrumb
path segment in the file list panel showed a question-mark ("help") cursor
instead of the expected pointer/default cursor. Root cause was a stray
`.file-list-breadcrumb-segment[title] { cursor: help; }` rule in
`src/mainview/components/views/FileListView.css` — every segment button
always renders a `title` attribute (used for the full-path tooltip), so this
rule unconditionally won the cascade over the correct `cursor: pointer`
(non-current segments) and `cursor: default` (`.is-current` segment) rules.
Removed the erroneous rule. Swept both app CSS files
(`src/App.css`, `FileListView.css`) for similar `[title]`/`[disabled]`
attribute-selector cursor overrides — none found elsewhere; this was an
isolated issue. Verified via a headless-browser computed-style check
(non-current segment → `pointer`, current segment → `default`) plus
`bun run typecheck` and `bun run test:ts` (104/104 passing, no regressions).

## ✅ GitLab CI/CD Pipeline — Initial Build Pipeline Landed

Added `.gitlab-ci.yml` (repo root) for Tycho's private, self-hosted GitLab
instance (`gitlab.cosmiklab.com`, home lab — not gitlab.com). Covers, "for
now" per explicit scope: a fast `test` stage (typecheck + `test:ts` on the
existing Docker runner, tag `docker`), then two **manual-trigger** native
build jobs — `build:linux` (Arch Linux Docker image → AppImage) and
`build:windows` (assumes a not-yet-registered `windows`-tagged runner → MSI +
NSIS installer). Artifacts are plain GitLab CI job artifacts (2-week
retention), no package registry publishing yet. See
`docs/CI_CD_PIPELINE.md` for the full pipeline reference and
`docs/GITLAB_SETUP.md` for runner registration (including step-by-step setup
for the future Windows 11 runner). Explicitly out of scope for this pass:
macOS build, automatic triggers, package registry/Release publishing,
SAST/semgrep scanning — all flagged as easy follow-ups once requested.
`scripts/validate-ci.sh` (pre-existing, previously pointing at nothing) now
finds all the files it expects.

**`test` and `build:linux` confirmed passing end-to-end** — both were
iteratively debugged against real pipeline runs this session; a chain of
real, empirically-discovered issues was fixed one at a time (missing
`unzip`/`xdg-utils`/`fuse2`/`gdk-pixbuf2` packages, a `gdk-pixbuf`
loaders-directory workaround for `linuxdeploy-plugin-gtk`, and pinning
`CARGO_HOME`/`RUSTUP_HOME`/`BUN_INSTALL` instead of relying on an
inconsistent `$HOME` on this runner's Kubernetes executor) — see the gotcha
callouts in `docs/CI_CD_PIPELINE.md` for full details. **User confirmed
`build:linux` is green** (compiles, bundles the AppImage, uploads the
artifact) after the final `gdk-pixbuf` mkdir fix (commit `5615738`).
**`build:windows` remains untested** (no Windows runner registered yet —
see `docs/GITLAB_SETUP.md` for the step-by-step setup once the Windows 11
machine is ready).

## ✅ GUI Re-skin Phase 2 — Split-Pane UX Unification Landed, User-Confirmed (branch `feature/phase2-view-modes`)

All 8 planned Phase 2 sub-passes have working, committed implementations. The split-pane UX (previously flagged as unsatisfying) was substantially reworked this session per explicit user spec:

Landed and considered solid:
1. Settings/feature-flag scaffold (`settingsStore.ts`, `settingsStoreHelpers.ts`) — density preset + per-path view-mode persistence.
2. Density presets (Compact/Comfortable/Spacious) wired app-wide via `data-density` + `--dpu-row-height`/font tokens.
3. List/Tree/Icon/Grid view-mode switcher with real Icon/Grid/Tree renderers in `FileListView.tsx`.
4. Sub-pass 8: side-panel tab extensibility — right dock now has a visible module tab strip (Explorer/Search/Git/Details/Preview) with a `+N` overflow menu, plus a real **Preview** module (`PreviewView.tsx` + new Rust `read_file_preview` command: text content or inline base64 image data URL). Explorer remains the default active right-dock tab to preserve existing navigation UX.
5. **Split panes** (`paneStore.ts`, `SplitPaneView.tsx`) — vertical/horizontal split with fully independent secondary-pane navigation, selection, per-tab view mode, and (new this session) per-tab **back/forward navigation history** (`directoryTabsStore.ts`: `goBack`/`goForward`/`canGoBack`/`canGoForward`, shared by both primary and secondary tab controllers).
6. **Unified per-pane toolbar (this session)** — both split panes now render an identical chrome: tab strip → breadcrumb nav row (Back/Forward/Reload buttons, breadcrumb trail, List/Tree/Icon/Grid view-mode selector, optional Copy Path/Edit Path buttons). The density selector (Cp/Cf/Sp) and search box moved out of the per-pane toolbar into a new **global toolbar** rendered once above both panes (`.global-toolbar` in `FileListView.tsx`); the search box filters whichever pane/tab last had focus, tracked via `paneStore.state.focusedPane` (set on pane `mousedown`).
7. Two new settings (`settingsStoreHelpers.ts` schema v2): `showPathActionButtons` (Copy/Edit Path buttons, default **on**) and `showSplitCloseButton` (secondary pane's "✕" close button, default **off**) — both togglable via a new functional Settings popover in `ActivityBar.tsx`.
8. **Bug fix found during this session's verification**: `SplitPaneView.tsx`'s path-change effect called `actions.restoreTabViewState(path)` without `untrack()`, so it implicitly re-subscribed to `state.filterText`/`sortBy`/`sortAsc` (read internally by `restoreTabViewState` for its no-op comparison) — every keystroke in the (now-global) search box reran the effect and clobbered the just-typed filter text back to the last-persisted value. Fixed by wrapping in `untrack()`, matching the primary pane's `FileListView.tsx` (which already had this fix). Confirmed via Playwright: typing in the search box while the secondary pane is focused now persists correctly and filters only that pane.
9. **Secondary-pane column feature parity** — extracted a shared `createColumnLayoutController()` factory (`src/mainview/utils/columnLayoutController.ts`) from `FileListView.tsx`'s previously-private column order/width/drag-reorder/resize logic, and gave `SplitPaneView.tsx` its own instance plus a matching 4-column (Name/Type/Modified/Size) table with sort buttons, resize handles, and drag-reorder — the secondary pane's List view had previously been a stripped-down 3-column table with no sort/resize/reorder and wrapped filenames instead of horizontal truncation.
10. **Split-pane last-tab close button + close-on-empty** — the secondary pane's last remaining tab now always shows its "✕" close button (previously hidden once only one tab was left, matching the primary pane's "never let the last tab close" rule, which doesn't make sense for a split pane). Closing that last tab now calls `paneStore.closeSplit()` instead of being a no-op, since a secondary pane with zero tabs is meaningless.
11. **Resizable split divider** — `paneStore.ts` gained a `splitRatio` field (0.15–0.85 clamped, default 0.5, reset on `closeSplit()`); the `.split-zone` grid's `grid-template-columns`/`grid-template-rows` now derive from it instead of a fixed 1fr/1fr, and the `.splitter` div has a mousedown/mousemove/mouseup drag handler (same pattern as column resize) so the user can drag the primary/secondary boundary in both vertical and horizontal split orientations.

Verification convention maintained throughout sub-passes: `bun run typecheck` (clean — the previously-tracked `FileListView.tsx` EventHandlerUnion error was also fixed during CI debugging this session), `bun run test:ts` (104/104 passing, zero regressions), `bun run build` (clean), plus Playwright DOM verification (mocked Tauri IPC, including `plugin:path|resolve_directory`) confirming: unified toolbar layout in both panes, back/forward/reload history, settings-gated Copy/Edit Path and split-close buttons, focused-pane-scoped search filtering, secondary-pane column sort/resize/nowrap parity, splitter drag actually resizing pane widths, and closing the last secondary tab removing the split.

**User has confirmed** ("This looks great" / "It is working great!") the unified split-pane UX, column parity, last-tab close, and resizable divider all resolve the original dissatisfaction. **Phase 2 is considered functionally complete** pending only the outstanding `build:linux`/`build:windows` CI verification (see below) — no further Phase 2 UX work is queued as of this writing.

## ✅ GUI Re-skin Phase 1 Landed (Dense Power User)

The user was dissatisfied with the current MVP1 GUI look and feel and wanted a VS Code-like redesign before further feature work. A multi-round UX rendering exploration (11 static HTML mockups across `docs/renderings/`) concluded with a **final decision**: the visual direction is **Dense Power User** (`docs/renderings/03-Dense-Power-User/` + `docs/renderings/06-Dense-Power-User-v2/`, covering List/Tree/Icon/Grid views, split panes, and an extensible side panel). `08-Retro-Terminal` was loved but explicitly **deferred** as a future theme (plus its own future keyboard-command style), not rejected.

**Phase 1 of the visual re-skin (style-parity, no new functionality) is now complete**, landed across 6 reviewable sub-passes per `docs/DECISIONS.md` ADR-013 (token-based styling):

1. **Design tokens** — `src/App.css` `:root` now defines the full Dense Power User palette/spacing/typography as `--dpu-*` custom properties, sourced directly from the mockup's own CSS (`docs/renderings/03-Dense-Power-User/code.html`). Pre-existing semantic names (`--surface`, `--primary`, `--outline`, `--on-surface`, etc.) were remapped onto these tokens via `var()` indirection so every consuming component re-skinned automatically.
2. **Shell chrome** — `Header.tsx`/`ActivityBar.tsx`/`StatusBar.tsx` restyled to a 28px dense menu bar, a narrowed 48px activity rail with a 2px accent-strip active state, and a distinctive blue accent-banner status bar.
3. **Explorer tree** — `FileTreeView.tsx` restyled to 22px dense rows, flat hover/selected states with a left accent rail, and 16px indent steps matching the mockup.
4. **File list / table** — `FileListView.tsx`/`.css` restyled: directory tabs with an accent-underline active state, a bordered "nav instrument" breadcrumb, 22px table rows, uppercase column headers, and monospace tabular numerals for size/modified columns.
5. **Side panel & bottom dock** — `Panel.tsx` headers restyled to uppercase small-caps "pane-title" treatment matching the mockup; bottom-dock tab strip switched to flat tabs with an accent-underline active state.
6. **Final polish** — cross-cutting sweep: fixed several icon/border colors that were mismapped to the wrong semantic token (e.g. header search icon/placeholder was using a border-color token instead of a text-color token, header action buttons used a near-invisible container tone), confirmed no stray hardcoded hex values remain outside the token definitions themselves, and verified panel-docking (drag/drop between left/right/bottom docks) still works correctly against the new chrome.

Verification for every sub-pass: `bun run typecheck` (only the pre-existing unrelated `FileListView.tsx` EventHandler type error remains), `bun run test:ts` (95/95 passing throughout, zero regressions), `bun run build` (clean), plus Playwright screenshots of the running dev server confirming each visual change and all dock states (collapsed/expanded/hover/panel-swap).

See `docs/renderings/README.md` for the full exploration log, decision record, and Phase 2 status/resume instructions.

### Panel-Docking Hardening (prior workstream, completed before the re-skin)


- Added a shared `dragState` module (`src/mainview/state/dragState.ts`) so panel headers, bottom-dock tabs, and ActivityBar icons are all consistent drag sources for redocking.
- Fixed a real bug in `WorkspaceShell.tsx`: hidden/collapsed dock regions previously rendered no dropzone element at all, making it impossible to drag a module back into a closed dock. Dropzones are now always mounted, with a slim animated drop-hint sliver shown while dragging.
- Made panel headers and individual bottom-dock tabs directly draggable (previously only ActivityBar icons could initiate a redock).
- Extracted panel-docking's state-transition logic into pure, framework-free functions in `src/mainview/state/panelStoreHelpers.ts` (solid-js's `createStore` dev instrumentation cannot be exercised inside Vitest in this repo, so testable logic must live outside the store itself — matching the existing convention used by `fileListStoreHelpers.ts`/`workspaceStoreHelpers.ts`). `panelStore.ts` is now a thin shell delegating to these helpers.
- Fixed a real bug found during extraction: moving a module *out of* the bottom dock could incorrectly wipe unrelated entries from `bottomTabOrder`.
- Added 30 new unit tests in `tests/unit/panelStoreHelpers.test.ts` covering moveModule, toggleModule, openModule, setActiveDockModule, and stored-state merging/self-healing. (Note: `docs/ROADMAP.md`'s Testing Evidence table previously claimed pre-existing panelStore coverage that did not actually exist — this is now real.)
- Verified: `bun run test:ts` (95/95 passing) and `bun run build` both pass with no regressions.

## Summary

Tycho is still in MVP1. Stage 1 shell foundation is implemented and stabilized. Stage 2 tree UI is fully wired to real filesystem data with full keyboard navigation. Stage 3 is **complete**: File list with sorting, filtering, tabs, breadcrumb navigation with truncation/tooltips, directory tab management with consistency hardening, and file operation context menus + keyboard clipboard actions all delivered. Stage 4 is **complete**: panel persistence, workspace/tab persistence, per-tab view state persistence, snapshot migration, named workspace profile persistence, and user-facing profile save/load/delete UI are implemented and covered by tests.

## Completed in Latest Pass (April 23, 2026)

**Stage 4 Per-Tab View State Persistence:**

- Extended `WorkspaceSnapshot` with a `tabViewState: Record<string, TabViewState>` map storing `sortBy`, `sortAsc`, and `filterText` per directory path
- Added `normalizeTabViewStateMap` helper and `normalizeTabViewState` to validate restored tab preferences with safe defaults
- Added `workspaceStore.setTabViewState(path, state)` to persist per-tab settings on every sort or filter change
- Updated `fileListStore.ts` to persist sort/filter changes and restore saved settings via `restoreTabViewState(path)`
- Updated `FileListView.tsx` to call `restoreTabViewState` when navigating between directories (wrapped in `untrack` to prevent reactive loops)
- Added 4 new `workspaceStoreHelpers` unit test cases (tabViewState normalization, malformed field fallback, blank key rejection)
- Added `E2E-PERSIST-002` test: verifies sort state restores across a full page reload
- Hardened E2E row context-menu dispatch pattern to use `dispatchEvent("contextmenu")` instead of `click({button: "right"})` to eliminate Playwright stability timeouts during reactive rerenders

## Completed in Latest Pass (May 7, 2026)

**Stage 4 Named Workspace Profile User-Facing UI:**

- Added profile save/load/delete controls directly in the app header (`Header.tsx`)
- Profile name input, Save button, profile selector dropdown, Load/Delete buttons, and status feedback span are live in the header bar
- Profile controls are hidden in narrow viewports (<900px) via responsive CSS
- CSS added to `App.css` for all profile control elements (`.header-profiles`, `.header-profile-input`, `.header-profile-select`, `.header-profile-btn`, `.header-profile-status`)
- Added E2E-PERSIST-003: full save/load/delete workspace profile flow through header controls
- All 3 persistence E2E tests passing; all 65 TypeScript unit tests passing; `bun run build` clean

## Completed in Latest Pass (May 12, 2026)

**Stage 3.4 App-Native File Operation Dialogs:**

- Replaced `window.prompt` / `window.confirm` flows in `FileListView.tsx` with app-native modal dialog UI for rename/delete/new file/new folder
- Added operation dialog state machine (`operationDialog`) with submit/cancel flow, keyboard Enter/Escape support, focus management, and submit-state guard
- Preserved existing command wiring so context-menu and keyboard entry points still route through shared handlers
- Added modal styling in `FileListView.css` (overlay, panel, input/actions)
- Updated E2E file operation tests to use app-native dialog controls instead of prompt/confirm stubs
- Verification: `bun run test:ts` (65/65), `bun run test:e2e -- tests/e2e/file-operations.spec.ts` (4/4), `bun run test:e2e -- tests/e2e/workspace-persistence.spec.ts` (3/3), `bun run build` (pass)

## Completed in Latest Pass (April 28, 2026)

**Stage 4 Snapshot Migration Contract:**

- Implemented explicit versioned snapshot migration flow in `workspaceStoreHelpers.ts`
- Added migration behavior for unversioned legacy snapshots and v1 snapshots to current snapshot version
- Added unsupported-future-version fallback to safe defaults
- Added unit tests for migration paths and fallback behavior (`tests/unit/workspaceStoreHelpers.test.ts`)

**Stage 4 Named Workspace Profiles:**

- Added `workspaceProfilesHelpers.ts` for profile-name normalization, persisted profile-state normalization, profile upsert/delete operations, and alphabetical listing
- Added `workspaceStore` profile APIs: `listProfiles`, `saveProfile`, `loadProfile`, `deleteProfile`
- Added `workspaceProfileActions.ts` to apply a loaded profile across directory tabs, explorer selection, and file-list view state
- Added 8 unit tests for profile helper behavior (`tests/unit/workspaceProfilesHelpers.test.ts`)

## Completed in Prior Pass (April 22, 2026)

**Stage 4 Workspace Persistence Start:**

- Added `workspaceStore.ts` as the workspace-level localStorage persistence boundary for open directory tabs, active tab path, and selected path
- Wired `directoryTabsStore.ts` and `explorerStore.ts` to persist workspace context as tabs open/activate/close/reorder and as selection changes
- Updated `FileTreeView.tsx` startup logic to prefer restored workspace paths instead of overwriting them with the first explorer shortcut
- Hardened the tree startup fallback path so restored workspace state survives section-build failures
- Added persistence-focused tests:
  - `tests/unit/workspaceStoreHelpers.test.ts` for normalization and invalid-state fallback
  - `tests/e2e/workspace-persistence.spec.ts` for tab + active-directory restore across reload

## Completed in Latest Pass (April 15, 2026)

**Test Infrastructure & Verification (Increments 2–5):**

- Extracted fileListViewHelpers.ts (validateLeafName, buildChildPath, buildErrorFeedbackMessage) with 20 unit tests (UT-FILELIST-001–003)
- Extracted fileListStoreHelpers.ts (sortEntries, filterAndSortEntries, getNextSelectionIndex) with 11 unit tests (UT-STORE-001–003)
- Created Playwright e2e/file-operations.spec.ts with 4 file-operation workflow tests (E2E-OPS-001–004)
- Refactored fileListStore.ts and FileListView.tsx to use extracted helpers (zero regressions)
- Set up E2E Tauri mock infrastructure with deterministic dialog handling (solved native dialog deadlock)
- **Full test gate verified: 208 total tests passing** (14 Rust + 148 solid-tree + 40 TS + 6 E2E)

**UI Polish (April 14, 2026):**

- Breadcrumb deep-path truncation: segments max-width 120px (200px for current segment) with ellipsis
- Breadcrumb tooltips and accessibility: title and aria-label attributes on all breadcrumb segments
- Breadcrumb horizontal scroll: breadcrumb trail supports smooth scroll for very deep paths
- Tab switch consistency hardening: added guards for non-existent tabs + console warnings
- Tab state deduplication: prevents redundant activateTab calls; prevents unnecessary navigation during rapid clicks
- Tab close semantics refined: clearer distinction between active vs inactive tab close behavior

## Completed In MVP1 So Far

- Workspace shell layout, docking, resize, collapse, and activity launcher interactions
- Right-click and drag-to-dock interaction model
- Bottom dock tab header integration and panel header cleanup
- Panel-level persistence (size/visibility/collapse/module dock/active dock module/tab order)
- Headless tree library core/addons with tests in `packages/solid-tree`
- `FileTreeView` integrated with `@tycho/solid-tree` (real filesystem data, keyboard nav, expand/collapse)
- Main app now consumes `@tycho/solid-tree` via Bun workspace dependency (`workspace:*`) using package imports (no relative source-path imports)
- Tauri `read_dir_tree` IPC command (recursive directory tree, folders-first sort, depth limit)
- Synthetic double-click toggle on stable container (bypasses SolidJS remount issue)
- Explorer section architecture and runtime location population in `FileTreeView`
- Center workspace now defaults to `file-list` view and ignores stale persisted `home` override during restore
- Tauri `list_directory` IPC command and typed frontend integration (`DirectoryListing`, `FileEntry`)
- `FileListView` delivered with details columns (Name/Type/Modified/Size), sorting, loading/error/empty states, compact table density, and draggable column resizing
- File list regex filter/search-in-folder is implemented (live filtering with invalid-regex fallback)
- File list row interactions are implemented (single-click select, keyboard navigation, Enter to open directory)
- File list active-row keyboard feedback is implemented (high-contrast selected row styling)
- Breadcrumb navigation is implemented, including clickable ancestors and editable full path mode
- Breadcrumb full path copy is implemented (copy action with success/failure feedback)
- Directory tabs are implemented for open/switch/close in center workspace
- Directory tab path updates are in-place during navigation (active tab updates instead of creating a new tab)
- Directory tab reordering is implemented with pointer/mouse interaction tuned for Tauri webview reliability
- Global tab keyboard shortcuts are implemented (close, next/previous, open new tab from current directory)
- File list -> tree active-directory synchronization is implemented for directory opens
- Tree context menu supports "Open in New Tab" for directory targets
- File list context menu supports "Open in New Tab" for directory rows
- Ctrl/Cmd + left-click on a directory row in file list opens that directory in a new tab
- Typed file-operation command layer is implemented end-to-end (frontend contracts + Rust command)
- File operations are implemented end-to-end for rename, delete, new file, and new folder
- File list context menus include copy/cut/paste actions with internal clipboard state
- File list keyboard clipboard actions are implemented (Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V)
- Workspace-level persistence is implemented for open directory tabs, active tab path, and selected directory
- Center workspace restores the last open directory context on reload, including tab strip state

## Still Planned In MVP1

- Stage 3.4 remaining: replace prompt/confirm-based file-operation UX with app-native dialogs/feedback surfaces
- User preference framework (future MVP1/MVP2 boundary decision): interaction/style customization is intentionally deferred until preferences are implemented

## Stage 4 Kickoff Focus

1. Stage 3.4 polish: replace prompt/confirm file-operation UX with app-native dialogs/feedback.
2. User-facing preferences framework: defer until preferences are designed at MVPx boundary.

## Agent Guidance

- Prefer MVP1-scoped changes unless a task explicitly targets a later milestone.
- If code and documentation diverge, update docs or ask before making broad architecture changes.
- Use [MVP1/README.md](MVP1/README.md) for milestone detail and [AGENTS/README.md](AGENTS/README.md) for agent-oriented context.
