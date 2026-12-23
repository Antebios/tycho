# Tycho performance and scalability hardening

**Status: COMPLETE** · Owner accepted the installed Omarchy release on December 22, 2026 · baseline `a20bb89`

## Objective and baseline

Keep the saved workspace responsive in large folders, not just List view.
Preserve all file-operation targets, keyboard behavior, themes and profile
choices. The owner approved all nine findings from the performance inspection
and a verified user-local Omarchy installation.

The baseline used the release frontend in Chromium with synthetic entries,
not live disk timings. At 3,000 entries five Down presses caused 190 large
sorts in pane Tree (2.46–2.49 s), none in List (32 ms). Tree, Grid, Icon and
Thumbnail mounted all 3,000 items; List mounted 46. At 6,260 entries a
nine-character filter produced nine workspace writes and nine volume queries;
a 30-step divider movement saved 30 times. Two panes opening the same folder
issued two directory reads. Native search and sort findings came from inspection.

## Technical context and guardrails

Use Solid signals and memos, app-owned controls, typed Tauri 2 IPC and Rust
workers. Follow [architecture](../ARCHITECTURE.md), [decisions](../DECISIONS.md)
and the [coding guardrails](../AGENTS/CODING-GUARDRAILS.md). This is not a
framework migration or a reopening of ADR-018. No new runtime dependency,
long-lived filesystem cache, indexer or broad settings migration. Keep
native validation and search limits, ADR-014 reference-only Libraries,
ADR-030 shortcuts and ADR-031 independent panes. No desktop-portal test
sessions. The owner commits and pushes.

## Implementation steps and tracking

Paths below are relative to the repository root. Check a task only after
its targeted checks pass. Later platform acceptance is recorded separately.

### P0 · Pane Tree (not Explorer)

- [x] T001 [Plan:1.1] Share a reactive Tree listing and indexed row projection in `src/mainview/state/fileListStore.ts` and `src/mainview/components/views/pane/`. Preserve nested paths and operation indices. Five cursor moves must require no large sorts.
- [x] T002 [Plan:1.2] Window expanded Tree rows in `src/mainview/components/views/FileListView.tsx` and `src/mainview/components/views/SplitPaneView.tsx`. Keep groups, keyboard jumps, expansion, visible selection and scroll geometry correct in both panes. Depends on T001.

### P1 · Other views and workspace interactions

- [x] T003 [Plan:2.1] Bound mounted Icon, Grid and Thumbnail tiles via shared viewport logic in `src/mainview/components/views/pane/` and `src/mainview/components/views/FileListView.css`. Preserve section counts, responsive columns, thumbnail queue, range selection and marquee across unmounted items.
- [x] T004 [Plan:2.2] Reuse sorted data for filters in `src/mainview/utils/listerPresentationHelpers.ts` and avoid filter-driven volume requests in `src/mainview/components/views/PaneFooter.tsx`. Keep results immediate, including regex, hidden and custom ordering.
- [x] T005 [Plan:2.3] Coalesce filter persistence in `src/mainview/state/workspaceStore.ts` and save the final splitter position in `src/mainview/state/paneStore.ts`. Flush on lifecycle transitions, preserve profile isolation. Target one write per typing burst or drag.
- [x] T006 [Plan:2.4] Share concurrent identical directory reads in `src/mainview/state/libraryPanel.ts`. Never share selection or persistent listings; handle rejection, refresh, virtual paths and watcher invalidation.

### P2 · Native and Library work

- [x] T007 [Plan:3.1] Cancel obsolete searches in `src/mainview/state/searchStore.ts` and `src-tauri/src/lib.rs`, including clear and supersession. Stop traversal and content scans cooperatively; skip unnecessary metadata reads.
- [x] T008 [Plan:3.2] Reuse case-folded native sort keys in `src-tauri/src/lib.rs` without changing grouping, Unicode order, ties or folder-first behavior.
- [x] T009 [Plan:3.3] Bound mounted members in `src/mainview/components/views/LibraryView.tsx` and avoid redundant member work. Keep totals, missing references, navigation and scoped actions independent of the viewport.

### Release gate

- [x] T010 [Plan:4.1] Record evidence here and in `docs/STATUS.md`. Run typecheck, Vitest, Rust and headless Playwright. Exercise 10,000 entries across modes and stress 50,000 with resource limits; distinguish mocked IPC from real desktop evidence. Build using `bun run tauri build --no-bundle`, install via `scripts/install-linux.sh --no-build`, compare both binaries and validate the launcher. Leave file associations unchanged.

## Requirement mapping

| Requirement | Plan item | Evidence to collect |
| --- | --- | --- |
| REQ-001 Tree computation | 1.1 | T001 sort count, correct top-level indices |
| REQ-002 Tree rendering | 1.2 | T002 bounded rows, nested and keyboard navigation |
| REQ-003 Tile rendering | 2.1 | T003 mounted count, deep scroll, resize |
| REQ-004 Filtering | 2.2 | T004 stable order, no per-key disk queries |
| REQ-005 Persistence | 2.3 | T005 writes, reload and profile switch |
| REQ-006 Shared reads | 2.4 | T006 IPC counts, refresh and retries |
| REQ-007 Search | 3.1 | T007 cancelled walks, latest results only |
| REQ-008 Native sorting | 3.2 | T008 order parity and cached keys |
| REQ-009 Libraries | 3.3 | T009 bounded members and selection scope |
| REQ-010 Verification | 4.1 | T010 automated results and release verification |

## Acceptance record

### Automated and release checks · December 22, 2026

The final release frontend was served locally to headless Chromium with
synthetic Tauri replies, a 1588 × 962 viewport, Inspector, compact density,
5% folders and a 2 GiB test scope. The timing includes five Down presses
and two animation frames. A large sort is a file-entry array sort over
half the fixture size. At 3,000 entries Tree took 32 ms and **zero** large
sorts, versus 2.46–2.49 s and 190 at baseline. These are individual runs,
not a native latency guarantee.

| View | Initially mounted at 10K / 50K | Five Down presses at 50K | Large sorts during moves |
| --- | ---: | ---: | ---: |
| List | 46 / 46 | 31 ms | 0 |
| Tree | 46 / 46 | 32 ms | 0 |
| Icon | 110 / 110 | 34 ms | 0 |
| Grid | 54 / 54 | 33 ms | 0 |
| Thumbnail | 63 / 63 | 31 ms | 0 |

- All modes reached the last entry and returned to the first. Each
  same-folder split shared one directory call. At 3K, 10K and 50K the
  nine-character filter produced one save, no volume calls and no large
  sorts. A 30-step divider drag saved once.
- Persistent regression checks: `tests/e2e/lister-sections.spec.ts` covers
  deep navigation, nested Tree expansion, section boundaries, marquee,
  resizing and persistence. `tests/e2e/library-panel.spec.ts` exercises
  10,000 references, offscreen selection, incremental adds and full refresh.
  `tests/e2e/search-panel-and-type-ahead.spec.ts` checks supersession;
  `src-tauri/src/lib.rs` tests cancellation, recursive matches and stable
  Unicode ties. No tests access the owner's private files.
- Typecheck and release build passed. Vitest 1,063/1,063; native Rust
  309/309; Chromium 388/388. Both installed binaries match the release.
  Desktop entry validated, Folio unchanged. Vite's existing chunk warning
  and unrelated Rust formatting differences remain.

### Owner acceptance · December 22, 2026

The owner reported that Tycho was behaving well on Omarchy and closed this
workstream. All nine improvements and the release gate are complete.
The [workspace checks](../MANUAL-TESTING.md#workspace-and-workflow-checks)
remain available for regression testing. Windows, other Linux desktops
and macOS were not separately verified in this pass.
Synthetic results do not establish native frame rate, real thumbnail decode
cost, network-drive throughput or assistive technology behavior. Search
cancellation is cooperative, not an interrupt for a blocked filesystem call.
