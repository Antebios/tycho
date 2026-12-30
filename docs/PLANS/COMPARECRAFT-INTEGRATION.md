# CompareCraft inside Tycho

**Status: in progress (December 29, 2026).** This checklist tracks the tasks
below. Check an item only after its delivery gate passes. An unchecked item
with evidence in the notes is partially delivered, not yet complete.

## Delivery checklist

### Foundation and settings

- [x] T001 Link and verify the pinned engine and guard thumbnail formats.
- [x] T002 Record ADR-032, the native contract and distributed MIT notice.
- [x] T003 Extract the host-neutral, read-only text view on CompareCraft's `feature/vscode-workspaces`.
- [x] T004 Package and verify shared UI isolation; pin the owner-released artifact in Tycho and CI.
- [x] T005 Persist recommended/Light/Standard/Full per profile.
- [x] T006 Add searchable Comparison settings and safe read-only level transitions.
- [x] T028 Add layout, action, memory and pin customization.

### Local comparison

- [x] T007 Add bounded local file IPC and typed requests.
- [x] T008 Text results, strict rules, lossiness and automatic format routing for the available viewers.
- [x] T009 Verify text resource budgets, cancellation and explicit Quick Compare fallback.
- [x] T010 Resolve Smart, fixed and remembered actions across keymaps.
- [x] T029 Support same-pane, same-name, marked and picked file pairs.
- [x] T030 Open selected/picked folder pairs in verified new tabs.
- [x] T011 Deliver the split button and customizable compact group.
- [x] T012 Release the shared read-only viewer in the workspace.

### Windows and additional formats

- [x] T023 Placement settings and Pop Out / Show / Dock Back actions.
- [x] T024 Dedicated comparison window, permissions and geometry.
- [x] T025 Transfer the read-only viewer with rollback. Desktop editing stays docked by owner choice.
- [x] T026 Native X, coordinated shutdown and selective save of unsaved comparison files and merge outputs.
- [x] T013 Hex comparison.
- [x] T014 Table comparison.
- [x] T015 Picture comparison and patch viewer.

### Full workbench and later gates

- [x] T016 Full workbench, central Files / CompareCraft tabs, Activity Bar shortcut, sessions, workspaces and presets.
- [x] T017 Desktop file-pair reports plus snapshot reports, printing and .ccsnap inspection/re-export. Folder capture awaits T019.
- [x] T018 Docked desktop editing, guarded original replacement and three-way text merge.
- [ ] T019 Advanced folders, merge and sync after the MVP4 queue.
- [ ] T020 Remote pairs after MVP5 providers.
- [ ] T021 Git and approved external tools.
- [ ] T027 Tear off individual tabs after workbench handoff.
- [ ] T022 Repeat validation and documentation per delivery; close after final parity review.

## Manual acceptance

- [x] **Owner, Omarchy, December 22, 2026 — first installed build:** Help → About
  notice; exact file checks (identical, different size, same size with different
  contents); folder marks, content mode, Hide identical, Select differences and
  Exit; thumbnail browsing, startup and navigation. This confirms existing
  behavior, not acceptance of a new visual diff.
- [x] **Owner, Omarchy, December 22, 2026 — opt-in text viewer:** passed the
  visual comparison test round, including navigation, Strict, Reload, Quick
  Compare and returning to the panes. This predates the settings and additional
  input workflows below.
- [x] **Owner, Omarchy, December 22, 2026 — comparison preferences and
  input workflows:** passed the per-profile controls and input workflow
  round, including Light versus Standard and one-click Exit.
- [x] **Owner, Omarchy, December 23, 2026 — window placement:** passed
  the read-only Pop Out / Dock Back test round. This is not Windows or
  macOS acceptance.
- [x] **Owner, Omarchy, December 23, 2026 — hex comparison:** passed the
  installed build's hex test round, including automatic detection, alignment,
  navigation and window handoff.
- [x] **Owner, Omarchy, December 23, 2026 — table comparison:** passed the
  installed CSV/TSV build's test round.
- [x] **Owner, Omarchy, December 23, 2026 — pictures and patches:** passed
  the picture comparison and read-only patch viewer round.
- [x] **Owner, Omarchy, December 23, 2026 — Full:** passed the read-only
  workbench, tabs, sessions, workspaces and presets round.
- [ ] **Reports and snapshots:** verify summaries, details, print,
  confirmed create-only exports, snapshot inspection and re-export.
- [ ] **Desktop tools:** compare the installed disk reports to the standalone
  app with matching rules. Test search, filters, picture blend and zoom,
  editing, clipboard, save cancellation, stale-file refusal, backup,
  three-way conflicts, quit cancellation and returning to simplified mode.
- [x] **Owner, Omarchy, December 25, 2026 — central workspace:** passed
  the revised tab-close and reopen test round.
- [ ] **Unsaved changes:** check per-file and merge output choices on
  close and quit, with the workspace visible and hidden. Verify cancellation,
  partial saves, stale-file refusal and explicit discard.
- [x] **Owner, Omarchy, December 25, 2026 — large text in Full:** passed
  the 5,000-line comparison test round.
- [ ] **Versioned build:** check Help → About, recommended Standard on a
  fresh profile and the preserved Full choice on an existing profile.
- [ ] **Release channel:** verify the hosted Tycho builds on Linux, Windows
  and macOS with the published embedded package.

## Implementation evidence

### CompareCraft v0.7.0 (December 29, 2026)

- **T004 complete:** the [embedded workflow](https://github.com/Antebios/comparecraft/actions/runs/52426331905)
  attached `comparecraft-embedded-0.7.0.tgz` to [v0.7.0](https://github.com/Antebios/comparecraft/releases/tag/v0.7.0).
  The package stamp, Git tag and locked Rust engine match `0a9670b53d74`.
  Verified the GitHub SHA-256 digest, Bun SHA-512 integrity, contract,
  Solid peer and MIT notice. Release versions supersede development package
  numbering. Discovery now checks stable `vX.Y.Z` releases for that version's
  archive rather than waiting for separate embedded tags.
- **Clean build:** frozen installation with an empty Bun cache reproduced
  the package assets without compiling CompareCraft's frontend. Both typechecks,
  workflow lint, 2 dependency, 1,073 Vitest, 50 Rust and 90 Chromium checks passed.
- **Installed Omarchy build:** WebKitGTK confirmed About showed
  `0.7.0 · 0a9670b53d74`, Standard, Pop Out, Dock Back, Full and workspace
  close. Both input files were unchanged. Hosted Tycho builds and owner
  acceptance are separate checks.

The [CompareCraft chapter](../manual/05-comparecraft.md) describes the
shipped controls, limits, save review and window behavior. See
[ADR-032](../DECISIONS.md#adr-032-host-comparecraft-inside-tycho) for ownership
and the [test matrix](../MANUAL-TESTING.md#comparecraft-and-comparison-controls)
for release checks. In the follow-ups below, CC denotes the upstream
CompareCraft repository, not a required local checkout.

## Outstanding work

### Later integrations

These are follow-ups, not authorization to implement future milestones with the local viewer.

- T019 [Plan:6.1] **Advanced folders:** only after the MVP4 File Operation Queue. Retain `src/mainview/state/folderComparisonStore.ts`, `src/mainview/components/CompareSummary.tsx` and current one-level behavior. Integrate `CC/src/views/FolderCompare.tsx` using queued bounded enumeration, filters, metadata/content rules, progress, cancellation, cycle/partial-result handling and `folder::compare_trees`. Add folder capture and read-only comparison against `.ccsnap` inventories. Drill into paired files. Never treat incomplete trees as identical. Then add folder actions, `CC/src/views/FolderMerge.tsx` and Sync with previewed plans, verified targets, explicit confirmation, conflict decisions, cancellation and partial-failure reporting via Tycho's queue, not CompareCraft's native executor.
- T020 [Plan:6.1] **Remote:** after local acceptance and MVP5 provider availability in `docs/ROADMAP.md`. Preserve provider, authority, opaque identity and version for each side. Resolve capabilities and bounded reads via Tycho's authenticated Rust provider; feed the same engine local/remote or remote/remote bytes, then bounded trees when recursion is ready. Don't treat URIs as local paths, store credentials in sessions or silently mirror remote folders. Start read-only, with cancellation, transfer limits and change/disconnect errors. Validate with a mock provider then a real supported host. VS Code Remote is not a Tycho transport.
- T021 [Plan:6.1] **Git and external tools:** keep Git behind ADR-007's built-in provider; use `CC/extensions/vscode/src/gitWorkflows.ts` as a reference for HEAD/index/revision diffs and conflict merges. Require separate explicit approval for staging or Git tool configuration; never load VS Code APIs. Integrate external Open With via `src-tauri/src/open_with.rs` and the approved process path in `src-tauri/src/toolbar_execution.rs` where applicable. No automatic install, shell execution, imported trust or arbitrary commands. External programs run only when explicitly requested; core workflows stay embedded.

### Individual tab windows

- T027 [Plan:6.2] After whole-workbench handoff and Full editing pass, extend `src-tauri/src/compare_window.rs`, `src/mainview/state/fileComparisonStore.ts` and `CC/src/embedded/index.tsx` to transfer one tab by ID, preserving its parent and position. Add Move Tab to New Window / Return Tab first. Restore to the parent or recreate a docked workbench if absent. Resolve duplicate opens and folder-child updates by session ID. Keep one owner per tab and one quit review across all windows. Validate native dragging separately before enabling it.

### Acceptance and documentation

- T022 [Plan:7.1] Apply release checks to every slice. Track parity against `CC/docs/manual/desktop-and-vscode.md` and `CC/src/views/` by workflow, level, host capability and verified status. Update `docs/manual/index.md`, `docs/MANUAL-TESTING.md`, `docs/STATUS.md` and in-app help. Cover defaults, measured limits, fallback, platform evidence and changed command behavior. Distinguish comparison features from standalone installer, OS shell and CLI features. Don't claim parity based only on shared rendering.

## Validation and acceptance

- **Rust:** focused Cargo checks for `file_compare` and `folder_compare`, compare representative results with the pinned upstream fixtures. Cover exact vs rule equality, BOM/CRLF/final newline, non-BMP spans, empty files, wrong types, inaccessible/changed files and measured boundaries below/at/above each limit. Include dissimilar and repetitive files, huge single lines, binary insertions, quoted tables and incompatible image dimensions. Record peak memory, payload size and UI responsiveness; do not publish unmeasured limits.
- **Tycho:** run `bun run typecheck`, focused Vitest coverage alongside `tests/unit/folderComparison.test.ts` and `tests/unit/mainToolbarConfigHelpers.test.ts`, and focused `edge` Playwright checks in `tests/e2e/dual-pane-commands.spec.ts` and `tests/e2e/menu-palette-toolbar.spec.ts` with typed IPC fixtures. Verify both orientations, single pane, varying selections, active marks, menu keyboard access, focus restoration, stale completions, Help, cancellation and toolbar fit at 1536/960/720 px. Preserve folder truncation, refresh, content toggle, Hide identical, Copy newer and Exit.
- **Profiles and Full:** exercise `tests/unit/settingsStoreHelpers.test.ts`, `tests/unit/settingsSearchIndex.test.ts`, `tests/e2e/settings-search.spec.ts` and `tests/e2e/profile-management.spec.ts`. Check missing vs explicit preference across the Standard-to-Full transition, reset/import, dirty downgrade cancellation, no write via read-only commands, session isolation, stale saves and unapproved tool rejection. Verify Light does not fetch the workbench chunk and repeated mounts leave no listeners, theme changes or keyboard interception.
- **Windows:** verify all placement choices and a second monitor in native Tauri. Move repeatedly while browsing the main panes, check new comparisons reuse the intended window, then exercise detached X, main Quit, dirty Save/Discard/Cancel, failed save, handoff failure, stale events, profile switch, monitor removal and single-tab return. Verify no duplicate writers, lost edits, leftover windows or main geometry changes. Web-mode checks cover routing and focus only.
- **Compare controls:** cover both layouts and keymaps, Smart priority, fixed and remembered actions, explicit vs passive selections, same-name collisions, reversed focus, sorted same-pane pairs, stale marks, picker cancellation, new-tab success and partial failure. Verify session vs persisted memory across profile switch and restart; failures, background refresh and Exit do not overwrite it. Check pin order, icon labels, reset, zoom, overflow and accessible keyboard operation. Verify the actual compared paths and result, not just the tooltip.
- **Both builds:** run the affected CompareCraft Rust, UI, desktop and VS Code host checks and a packed-library consumer check before pinning. Build Tycho and exercise the packaged app with disposable files and no CompareCraft or VS Code installed. Confirm no startup reads, read-only files unchanged, bounded rendering, repeat open/close, unsupported mode recovery and unchanged thumbnail behavior. Record Linux, Windows, macOS and assistive-technology results separately; browser mocks do not prove native support.
