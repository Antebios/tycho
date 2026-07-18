# Tycho Status

- Active milestone: MVP2 (Base File Manager Hardening) — see `docs/MVP2/README.md`
- MVP1: Complete. Stage 1 complete; Stage 2 complete; Stage 3 complete (including multi-select/range-select, added July 17, 2026); Stage 4 complete (panel, workspace/tab, per-tab view state, snapshot migration, named workspace profiles + user-facing profile UI all implemented). GUI re-skin Phase 1 (visual parity) complete; GUI re-skin Phase 2 (new functionality) complete and user-confirmed, including split-pane toolbar unification, column parity, last-tab close, and resizable split divider.
- MVP2 scope: functional menu bar, real terminal panel, non-blocking file-op UX (toasts/undo/trash/conflict-resolution), activity history/notification center with configurable retention and undo-from-history, customizable activity bar (hide/reorder/icon), user-configurable main toolbar, VS Code-style workspace profile management (create/rename/duplicate/delete/export/import), basic per-profile settings framework, file/folder metadata panel, explorer side-panel sections (Home/Favorites/Tree/Recent), richer configurable status bar, file-tree expand/collapse bug fix, command palette, general UI/UX polish. Not yet started.
- Overall status: In progress
- Last reviewed: July 18, 2026

## ✅ File List: Multi-Select and Range-Select (July 17, 2026)

Closed the one genuinely-missing item found during an MVP1 completeness
audit (`docs/MVP1/STAGE-3-IMPLEMENTATION-CHECKLIST.md` PR 7, previously
"Not started"). The file list only ever tracked a single `selectedIndex`;
there was no way to select and operate on more than one row at a time.

Added to `fileListStore.ts`: `selectedIndices: number[]` (full selection)
and `selectionAnchor: number | null` (range anchor), alongside the
existing `selectedIndex` (keyboard focus / rename target). New actions —
`toggleEntrySelection`, `selectRange`, `selectAll`, `clearSelection` — are
backed by pure, unit-tested helpers (`computeToggleSelection`,
`computeRangeSelection` in `fileListStoreHelpers.ts`).

Interaction model (`FileListView.tsx`):
- Plain click selects a single row and sets it as the range anchor.
- Shift+click and Shift+Arrow/Home/End extend a range from the anchor.
- Ctrl/Cmd+click toggles a row in/out of the selection (directories keep
  their existing Ctrl/Cmd+click "open in new tab" behavior, so toggle-select
  on a directory row is reached via Shift range-select instead).
- Ctrl/Cmd+A selects all visible rows; Escape clears the selection.
- Changing sort/filter resets the selection, same as the prior single-select behavior.

Bulk operations: Copy/Cut (Ctrl/Cmd+C/X or context menu) and Delete
(Delete key, context menu, or the operation dialog) act on the entire
selection, reusing the same single-path `fileOperationCommands` handlers
per item (no backend changes needed). Rename stays single-item only — its
context-menu entry and F2 shortcut are disabled while more than one row is
selected. Right-clicking a row outside the current selection collapses the
selection to just that row first (standard file-manager behavior);
right-clicking a row already in the selection preserves the whole
selection for bulk actions. All 4 view modes (list/tree/icon/grid)
highlight every selected row, and the status-bar count reads "N selected".

**Verification:** `bun run typecheck` clean, `bun run test:ts` 149/149 (7
new range/toggle-selection unit tests), `cargo test` 32/32, full E2E suite
22/22 (chromium) including a new multi-select E2E test covering Shift
range-select, Ctrl toggle, plain-click collapse, Ctrl/Cmd+A, and bulk
delete confirmation.

## ✅ MVP1 Docs Refreshed To Match Actual Status (July 17, 2026)

Audited every doc in `docs/MVP1/` against the codebase (triggered by a
request to confirm what, if anything, remains for MVP1). Finding: MVP1 was
already fully complete per `README.md`/this file — the only genuine gap
was the multi-select item above, now closed. Along the way, fixed doc
staleness that could mislead future readers:
- `STAGE-3-IMPLEMENTATION-CHECKLIST.md` — added a banner noting it's a
  pre-implementation planning template whose checkboxes were never updated
  after each slice shipped (defer to `README.md`/`STATUS.md` for current
  status), and updated its PR 7 (Multi-Select) section from "Not started"
  to "Complete" with full implementation notes.
- `STAGE-3-FILE-UI.md` — ticked the 2 remaining unchecked §3.3 acceptance
  boxes (deep-path truncation, rapid-tab-switch consistency) that were
  actually already delivered per that same doc's "Completed in Latest
  Pass" section just below them, and added a July 2026 completed-pass
  entry for multi-select.
- `TEST-TRACKER.md` — refreshed the "Last updated" date and all suite
  counts (was ~2 months stale: cited 226 total tests vs. the actual 351 —
  32 Rust + 148 solid-tree + 149 root TS + 22 E2E), and added rows for the
  new multi-select unit and E2E tests.

## ✅ Header: Hid the Non-Functional "Find in Project" Bar (July 17, 2026)

The "Find in project…" search box next to the app menu (top of the
window) was a leftover non-functional stub — no search logic was ever
wired to it. Hidden behind a `SHOW_FIND_IN_PROJECT` flag in `Header.tsx`
(currently `false`) rather than deleted, so it's easy to re-enable once
there's a real user-settings toggle for it.

**Verification:** `bun run typecheck` clean, `bun run test:ts` 142/142,
full E2E suite 21/21 (chromium).

## ✅ Search Panel: Quick Filter Expanded by Default (July 17, 2026)

Follow-up to the collapsible Quick Filter entry below: after making it
collapsible, the user preferred it stay expanded by default after all
(the collapse toggle itself is still useful — it just shouldn't start
collapsed). Flipped `SearchView.tsx`'s `quickFilterOpen` signal default
from `false` back to `true`; the collapse/expand toggle behavior is
unchanged, only the initial state. Updated the affected E2E test (no
longer needs to click "Quick Filter" to reveal the input, since it's
already visible).

**Verification:** `bun run typecheck` clean, `bun run test:ts` 142/142,
full E2E suite 21/21 (chromium).

## ✅ Search Panel: Quick Filter Collapsed by Default (July 17, 2026)

The quick-filter bar (live per-pane filename filter, moved into the
Search side panel per an earlier request) was always visible at the top
of the panel, which read as an unexpected "search bar" sitting at the top
whenever the Search panel was open. Made it collapsible, matching the
existing "Advanced Search" section's caret/toggle pattern (see the
follow-up entry above for the default-state change), so it can be
collapsed once opened and out of the way, but reverted to defaulting
expanded per user follow-up feedback.

**Frontend only:** `SearchView.tsx` gained a local `quickFilterOpen`
signal (component-local, not persisted — resets collapsed each time the
panel is opened) and a toggle button; wrapped the filter input/toggle-row
in `<Show>`. Updated E2E test selectors, since `.search-advanced-toggle`
is now shared by two buttons (disambiguated via `getByRole("button", {
name: ... })` on "Quick Filter" / "Advanced Search" text).

**Verification:** `bun run typecheck` clean, `bun run test:ts` 142/142,
full E2E suite 21/21 (chromium).

## ✅ Advanced Search: Date Picker Doesn't Auto-Close on Selection (July 17, 2026)

Follow-up to the freeze fix above: after that change, selecting a date in
the Modified/Created calendar popup left the popup open instead of
dismissing itself. This is a known WebKitGTK limitation (Tauri's Linux
webview) where the native `<input type="date">` picker doesn't reliably
auto-close itself after a date is picked, unlike Chromium/Firefox. There
is no standard API to close it directly, so the workaround is to force
the input to lose focus once its value is a complete date, which closes
the popup as a side effect.

**Fix:** added a shared `handleDateInput` helper in `SearchView.tsx` used
by all 4 date inputs (Modified after/before, Created after/before): it
still calls the existing `searchStore.set*` setter, and once
`input.value.length === 10` (a complete `YYYY-MM-DD`), blurs the input on
the next tick (`setTimeout(..., 0)` — blurring synchronously inside the
picker's own commit handler gets overridden by the picker re-focusing).

**Verification:** `bun run typecheck` clean, `bun run test:ts` 142/142,
full E2E suite 21/21 (chromium). Note: the actual popup-closing behavior
is a native WebKitGTK widget quirk that can only be fully confirmed in a
real desktop Tauri build on Linux — this sandbox has no way to launch and
visually drive the packaged app, so please confirm it resolves your
report after your next `tauri dev`/build.

## ✅ Advanced Search: Explicit Search Button for Filters (Fixes Date-Picker Freeze) (July 17, 2026)

Using the "Modified"/"Created" date-range calendar widgets in Advanced
Search could freeze the app. Root cause: every filter control (regex/case/
whole-word toggles, entry-type buttons, size fields, date inputs,
"Include subdirectories") re-ran the (potentially expensive, recursive)
search immediately on every change via `scheduleSearch()`. A date picker
can fire several `input` events in quick succession while browsing
months/days, queuing up multiple overlapping full-tree searches faster
than they could complete.

**Fix:** filter controls (everything except the two text fields) no
longer auto-search. Added an explicit **Search** button
(`.search-run-btn`) next to the query fields — filters are applied when
you click it or press Enter in a text field. The "Filenames to include"
and "Search file contents" text fields keep their existing live/debounced
search-as-you-type behavior, since that's cheap and was working fine.

**Frontend only:** removed `scheduleSearch()` calls from `setUseRegex`,
`setCaseSensitive`, `setWholeWord`, `setIncludeSubdirectories`,
`setEntryType`, `setMinSizeValue`, `setMaxSizeValue`, `setSizeUnit`,
`setModifiedAfter/Before`, `setCreatedAfter/Before`, and
`clearMetadataFilters` in `searchStore.ts`; added the Search button in
`SearchView.tsx`.

**Verification:** `bun run typecheck` clean, `bun run test:ts` 142/142,
full E2E suite 21/21 (chromium) — updated the metadata-filters test to
click the new Search button after setting filters instead of relying on
auto-search.

## ✅ Advanced Search: Unified Filename + Content Fields (No Mode Toggle) (July 17, 2026)

UX follow-up to the "Both" mode below: having separate "Filenames" /
"File contents" / "Both" mode buttons made combining the two harder than
it needed to be — you had to notice and click "Both" before the
filename-pattern field even appeared. Replaced the 3-button mode toggle
with two always-visible fields ("Filenames to include" and "Search file
contents"); the user just fills in either or both, and the effective
search mode is derived automatically:

- both fields filled → Combined mode (content search narrowed by filename pattern)
- only the filename field filled → Name mode (browses/filters by filename)
- only the content field filled → Content mode
- both blank → Name mode with a blank query, i.e. plain browse-by-metadata
  (entry type/size/date filters still apply, matching prior default behavior)

**Frontend only** — no backend changes were needed; `SearchMode`/`SearchRequest`
already supported all three modes, this just changes how the UI decides
which one to send. `searchStore.ts`'s `performSearch` now derives
`{ mode, query, namePattern }` from the two field values via a new
`deriveSearchRequestFields` helper (removed the `setMode` action and the
mode-toggle buttons in `SearchView.tsx`). Result rendering is unaffected
since it still keys off the (now auto-derived) `state.mode`.

**Verification:** `bun run typecheck` clean, `bun run test:ts` 142/142,
full E2E suite 21/21 (chromium) — updated the combined-search test to fill
both fields directly (no mode-button click) and updated selectors/mock
`search_workspace` content-mode handling for the two always-visible fields.

## ✅ Advanced Search: Combined Filename + Content Mode, and a Result-Selection Bugfix (July 17, 2026)

Follow-up to the tree view above: Advanced Search previously forced an
either/or choice between searching filenames or file contents. Added a
third "Both" mode: a filename pattern (e.g. `*.rs`) narrows which files
get content-searched, so you can search for text only within files
matching a name pattern (like VS Code's "files to include" + search text).

**Backend:** `SearchMode` gained a `Combined` variant and `SearchRequest`
gained an optional `namePattern` field (only used in Combined mode).
`search_directory` now takes separate optional name/content regexes;
Combined mode checks the filename pattern first (defaulting to
match-all if blank) and only content-searches files that pass it,
independent of recursion (subdirectories are still walked regardless, so
matches can be found at any depth). 4 new Rust unit tests (32/32 total);
`cargo clippy` clean (same pre-existing unrelated warning only).

**Frontend:** `searchStore.ts` gained `namePattern` state + `setNamePattern`;
`SearchView.tsx` gained a "Both" mode button and a filename-pattern input
(shown only in Combined mode) above the content-query input. The tree view
and flat content view both render Combined-mode results the same way as
Content mode (grouped by file, since Combined always returns content
matches for the files that passed the name filter).

**Bugfix (found via a new E2E test, unrelated to this feature's own code
but tightly coupled to it):** clicking a search result to navigate/select
a file was silently selecting the *wrong* row whenever the file list's
load order differed from its displayed (filtered + sorted) order — a
latent bug present since search-result navigation was first built, since
`selectedIndex` indexes into the file list's `filteredAndSortedEntries()`
but `searchStore.ts`'s `openResult`/`selectPathWhenLoaded` computed the
index against the raw unsorted `entries` array instead. Fixed to use
`filteredAndSortedEntries()` for both the primary and secondary pane.

**Verification:** `cargo build/test/clippy` clean (32/32 Rust tests),
`bun run typecheck` clean, `bun run test:ts` 142/142, full E2E suite 21/21
(chromium) including a new spec for combined-mode search and confirming
the selection-index fix.

## ✅ Search Side Panel: Quick-Filter Relocation + Advanced Search + Hover Type-Ahead Find (July 17, 2026)

Follow-up UX request after MVP1 completion: the regex quick filter moved
out of the file lister's top toolbar into the **Search** side panel (was a
placeholder), with more options; the panel also gained recursive
filename/file-content ("grep-like") search; and file listers gained a
hover-activated type-ahead find (type letters while hovering, no click/
focus needed, no visible input) with feature parity added to the secondary
(split) pane, which previously had no keyboard row-navigation at all.

**Backend:** new async `search_workspace` Tauri command (`regex` crate
dependency added) — request includes root path, query, mode
(`"name" | "content"`), `useRegex`/`caseSensitive`/`wholeWord`/
`includeSubdirectories` (opt-in, off by default) flags; bounded by a
visited-node cap, max-results cap, and per-file size/line-match caps to
stay safe on large trees. 7 new Rust unit tests (21/21 total passing);
`cargo clippy` clean (one pre-existing, unrelated warning only).

**Quick filter:** extracted into a shared `filterOptionsStore` (mode:
plain/regex, case-sensitive, whole-word, invert — shared across panes as
*behavior*, unlike each pane's own persisted filter *text*) and
`activePaneFilter.ts` (targets whichever pane last had focus, defaulting to
primary). Removed from `FileListView.tsx`'s toolbar; now lives at the top
of the rebuilt `SearchView.tsx`.

**Advanced search:** collapsible section in `SearchView.tsx` with a
name/content mode toggle, "include subdirectories" checkbox, and a
debounced `searchStore.ts` wired to `search_workspace`. Clicking a result
navigates the active pane to the match (file results select the file after
navigating to its parent folder — Tycho has no in-app code editor, so
there's no line-jump; the read-only Preview panel already shows the
selected file's content).

**Hover type-ahead find:** new `typeAheadState.ts` tracks which pane
(primary/secondary) the mouse is over; a single document-level keydown
listener in `WorkspaceShell.tsx` buffers printable characters typed while a
pane is hovered, resolves the first matching visible entry via a new pure
`resolveTypeAheadMatch` helper, and resets the buffer after ~700ms idle, on
Escape, on any existing pane keyboard shortcut, or on any mouse action in a
pane. Since the secondary/split pane previously had zero keyboard
row-navigation, Arrow/Home/End/Enter navigation was added there too
(mutation shortcuts like rename/delete remain primary-pane-only, per the
secondary pane's existing navigation-only scope).

**Verification:** 6 new unit tests for the type-ahead resolver plus 4 for
the new filter options (127/127 total, no regressions); 4 new E2E specs
covering the relocated quick filter, advanced filename search + result
navigation, hover type-ahead selection without a click, and buffer reset on
mouse click — full E2E suite 18/18 passing (chromium; msedge still
unavailable in this sandbox). `bun run typecheck` clean throughout.

## ✅ Advanced Search: View Results As Tree (July 17, 2026)

Follow-up to the metadata filters above: recursive ("Include
subdirectories") Advanced Search results were a flat list, making it hard
to see where matches sat in the folder hierarchy. Added a "View results as
tree" checkbox that renders results nested by real folder structure
instead.

**Frontend only** (no backend change needed — results already carry full
absolute paths, and the search root is now tracked in `searchStore.ts` as
`resultsRoot`). New pure `searchResultTree.ts` builds a nested tree from
the flat `nameMatches`/`contentMatches` plus the root path: intermediate
folders that weren't themselves matches still appear (mirroring the real
hierarchy), a matched folder is flagged `isMatch` and remains clickable to
navigate to it, and content-mode matches are grouped by file (as in the
flat view) at their file's tree position. 5 new unit tests (142/142 total
frontend tests).

New `SearchResultTreeView.tsx` recursively renders the tree with
per-folder expand/collapse (defaults to expanded), reusing the existing
result-row/snippet styling. `SearchView.tsx` gained the checkbox and
swaps between the flat list and tree view without re-running the search
(pure display toggle).

**Verification:** `bun run typecheck` clean, `bun run test:ts` 142/142,
full E2E suite 20/20 (chromium) including a new spec covering a nested
match, folder collapse/expand, and click-to-navigate from within the tree.

## ✅ Advanced Search: File Metadata Filters (July 17, 2026)

Follow-up to the Search side panel above: the Advanced Search section now
supports filtering by file metadata, not just name/content text.

**New filters:** entry type (Files & folders / Files only / Folders only),
size range (min/max, with a B/KB/MB/GB unit selector), and modified/created
date ranges (native date inputs, inclusive of the whole selected day at
each end). A blank query with at least one metadata filter set now runs a
"browse by metadata only" search (e.g. "everything modified today"); a
truly blank query with no filters still returns nothing, unchanged from
before.

**Backend (`src-tauri/src/lib.rs`):** `SearchRequest` gained `entryType`
(`SearchEntryType` enum, defaults to "any"), `minSize`/`maxSize` (bytes),
and `modifiedAfter`/`modifiedBefore`/`createdAfter`/`createdBefore` (Unix
seconds) fields; a new `SearchFilters` struct centralizes the
entry-type/metadata matching logic. `SearchNameMatch` now always includes
`size`/`modified` so result rows can show them. Size filtering only applies
to files (a directory's reported size isn't meaningful to filter on);
requesting a date filter the filesystem can't report for a given entry
excludes it rather than assuming a pass. 8 new Rust unit tests (28/28
total); `cargo build`/`clippy` clean.

**Frontend:** new `searchFilterHelpers.ts` (pure `parseSizeToBytes`,
`parseDateToEpochSeconds`, entry-type/size-unit option lists — unit
tested, 10 new tests, 137/137 total) wired into `searchStore.ts`'s
`AdvancedSearchState` and `SearchView.tsx`'s new "metadata filters" block
inside the Advanced Search section, plus a "Clear filters" action. Search
result rows now show file size and modified date for parity with the file
list table.

**Verification:** `cargo build/test/clippy` clean (28/28), `bun run
typecheck` clean, `bun run test:ts` 137/137, full E2E suite 19/19
(chromium) including a new spec exercising entry-type + size-range
filtering end-to-end.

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
- User preference framework (future MVP1/MVP3 boundary decision): interaction/style customization is intentionally deferred until preferences are implemented

## Stage 4 Kickoff Focus

1. Stage 3.4 polish: replace prompt/confirm file-operation UX with app-native dialogs/feedback.
2. User-facing preferences framework: defer until preferences are designed at MVPx boundary.

## Agent Guidance

- Prefer MVP1-scoped changes unless a task explicitly targets a later milestone.
- If code and documentation diverge, update docs or ask before making broad architecture changes.
- Use [MVP1/README.md](MVP1/README.md) for milestone detail and [AGENTS/README.md](AGENTS/README.md) for agent-oriented context.
