# Adaptive dual-pane workspace and file workflows

**Owner decision · December 22, 2026.** Design adopted; production implementation not started.
The [interactive study](../renderings/13-Workspace-Comparisons/index.html) and
[review guide](../renderings/13-Workspace-Comparisons/README.md) are design inputs, not production code.
This is a new post-ADR-018 effort. It does not reopen completed lister delivery or replace the [Alpha tracker](ALPHA-UX-REVIEW.md).

## Summary

Use A's sizing and controls by default. B is **A with the Library panel turned on**, not another workspace type. Keep the existing default lister layout, split preference, theme, density and keymaps. The selected Inspector design applies **only** when Control layout is Inspector, at **every** visibility level. Do not force Inspector or a split on existing or new profiles.

Ship the shell and Inspector together first. The optional panel and five workflows are explicitly in scope, not prerequisites for adopting A. Each subsequent slice can be reviewed independently. No redesign of unaffected dialogs or OS-owned controls.

## Technical context

Tycho uses SolidJS, TypeScript, Vite, Bun, Tauri 2 and Rust. Paths below are repo-relative. Baseline `206dcfdeaf5c` reserves 420 CSS px for the entire center. With Explorer and Preview requested at 960 px, the 20 px center inset and 34 px action bar leave only 183 px per folder. The primary and secondary tables initially request 920 and 690 px. Shrinking text won't fix either issue.

| Equal vertical split, both side docks requested | Current pane | A pane | A + Library pane | A + Library list after Inspector |
| --- | ---: | ---: | ---: | ---: |
| 1536 × 864 | 427 | 437 | 437 | 403 |
| 960 × 864 | 183 | 439 | 420 | 386 |
| 768 × 864 | 333 | 343 | 324 | 290 |
| 720 × 480 | 309 | 319 | 300 | 266 |

These are reference widths in CSS pixels, not fixed breakpoints or native acceptance. The last column deducts a 34 px rail per pane before scrollbars. At 1536 the Library occupies the Secondary footprint; Details and Preview remain accessible. At smaller widths it uses a 38 px strip when its full panel would compete with the folders. See [wide Inspector](../renderings/13-Workspace-Comparisons/inspector.png) and [minimum window](../renderings/13-Workspace-Comparisons/inspector-library.png).

## Constitution check and applied guidelines

- Follow [guardrails](../AGENTS/CODING-GUARDRAILS.md), [architecture](../ARCHITECTURE.md) and [decisions](../DECISIONS.md). Keep one app-owned lister model, existing theme tokens and product icons, shared pane handlers and registry commands. No new framework, dependency, extension capability or production dependency on the study.
- Preserve ADR-014's Library overlay and ADR-022's source-constrained navigation. Amend ADR-018's Inspector presentation before changing Standard and Expanded. Keep ADR-023 cross-pane defaults separate from tab presentation, ADR-027 absolute toolbar semantics and ADR-030 input contexts.
- Keep native validation, metadata, bounded preview reads and PTY ownership in Rust. No new command is authorized by this plan alone. Require a reviewed IPC contract for new native capabilities. Keep non-core Tauri imports guarded and lazy. No framework migration guidelines apply.

## Implementation steps and tasks

### 1. Freeze the contract — 1.1 · REQ-001, REQ-002

- [ ] T001 [Plan:1.1] Record the A sizing and Inspector amendment in `docs/DECISIONS.md`. Capture the baseline using the existing fixtures in `tests/e2e/lister-sections.spec.ts` and `tests/e2e/dual-pane-commands.spec.ts`. Record per-pane width, visible Name/Size, complete rows and focused tab, including Inspector and manually resized columns.

### 2. Fit the workspace — 2.1 · REQ-001

- [ ] T002 [Plan:2.1] Extend `src/mainview/state/panelStoreHelpers.ts` and `src/mainview/components/WorkspaceShell.tsx` to compute transient dock sizes from available content width, split orientation/ratio, actual divider and optional strip. Remove redundant center inset in `src/App.css`. For default equal vertical splits, prefer 320 px per pane before retaining side docks; preserve at least 300 px at the minimum with the strip. Keep the single/stacked width rule separate.
- [ ] T003 [Plan:2.1] In `src/mainview/components/WorkspaceShell.tsx`, `src/mainview/components/ActivityBar.tsx` and `src/mainview/state/panelStore.ts`, distinguish requested, fitted and temporarily overlaid docks. Retract Secondary then Primary for A. Open retracted panels from existing icons/commands, one overlay at a time. Escape dismisses the innermost popup first, then the overlay and returns focus. Restore pinned sizes on widening; respect explicit closes. Do not persist a transient collapse, stack panes automatically, retarget transfers or reset the user's ratio.
- [ ] T004 [Plan:2.1] Derive fitted columns in `src/mainview/utils/columnLayoutController.ts` for both `src/mainview/components/views/FileListView.tsx` and `src/mainview/components/views/SplitPaneView.tsx`. Measure actual list width after rail, borders and scrollbars. For defaults keep Name and right-aligned Size, then Modified and Type as space permits. Preserve configured visibility, order, sort, extensions and manual widths. Show tucked-column count through `src/mainview/components/views/PaneFooter.tsx`, with a way back to full manual widths and scrolling. For extreme custom ratios fall back to accessible overflow, not a silent ratio change.

### 3. Preserve Inspector and transfer cues — 3.1 · REQ-002, REQ-003

- [ ] T005 [US1] [Plan:3.1] In `src/mainview/components/ListerChrome.tsx`, reuse the existing Minimal groups and handlers for **Minimal, Standard and Expanded**. `View`: List, Tree, Icon, Grid, Thumbnail. `Organize`: Sections, Folders first, Mixed, Files first. `Utility`: Show/Hide hidden items and More presentation options. Change only the invoking tab. Keep visibility-specific extras reachable through the existing presentation surface; never duplicate the row of view buttons or drop sort, filter or column controls.
- [ ] T006 [US1] [Plan:3.1] Update `src/mainview/components/views/FileListView.css` to reserve one 34 px full-height gutter **alongside tabs and the path row**, not beneath them. Preserve 26 px buttons, 3 px inner gaps, 7 px between groups and the accent/green/dim 2 px markers. Keep group labels, selected state, focus outlines and keyboard/hover tooltips; use independent vertical scrolling in short panes. Anchor options without covering the trigger or clipping the last group. Check both orientations, all three densities and both keymaps.
- [ ] T007 [US1] [Plan:3.1] Wire source count, destination and direction on focus and hover in `src/mainview/components/PaneActionBar.tsx` and `src/mainview/components/StatusBar.tsx`. Surface Exit comparison while marks remain. Preserve the distinction between closing `src/mainview/components/CompareSummary.tsx` and exiting, and between absolute arrows and focus-relative Copy To/Move To. In `src/mainview/components/SettingsDialog.tsx` and `src/mainview/components/ToolbarItemsEditor.tsx` show active profile, section navigation and a non-executing draft preview for the correct toolbar. Preserve Apply, cancellation, nested Help and approvals.

**Gate A:** Review the table above, Name/Size visibility in both lists, absence of unintended horizontal scrolling or row loss, 5/4/2 controls at every visibility level, and unchanged Clean/Balanced/Section Focus behavior. Stop here if the new layout damages any of these.

### 4. Optional Library and gathering — 4.1 · REQ-004, REQ-005

- [ ] T008 [US2] [Plan:4.1] Extend `src/mainview/utils/workspaceStoreHelpers.ts`, `src/mainview/state/workspaceStore.ts` and `src/mainview/utils/workspaceProfilesHelpers.ts` with normalized profile-owned panel visibility and selected Library ID. Default missing values to off; migrate saved profiles without changing existing Libraries. Handle deleted, hidden or unavailable IDs explicitly. Never persist a second member list or write OS Library files.
- [ ] T009 [US2] [Plan:4.1] Register one toggle in `src/mainview/state/registerDefaultCommands.ts`; expose it from View, the Command Palette and the Secondary group in `src/mainview/components/ActivityBar.tsx`. Render `src/mainview/components/views/LibraryView.tsx` from `src/mainview/components/WorkspaceShell.tsx` using the existing right-hand footprint. Preserve previous Secondary content when toggled off. When constrained, show Library name and count on the strip; open its contents on demand, Escape returns to the strip, widening restores the full panel. Reuse the Activity Bar's customization and overflow rules in `src/mainview/utils/activityBarConfigHelpers.ts`.
- [ ] T010 [US2] [Plan:4.1] Use `src/mainview/utils/explorerLibrariesHelpers.ts`, the existing workspace add/remove actions and `list_paths` to show references with origins, missing state, locate-original action and clear membership indicators. Add selected files from either pane or selected results from `src/mainview/components/views/SearchView.tsx` and `src/mainview/components/views/SearchResultTreeView.tsx` to an existing or newly named Library. Explicitly distinguish all results from selected results. Deduplicate by platform path semantics, not basename. Panel selection must not redirect pane commands; removing references never deletes originals.

**Gate B:** With the Library off, A is unchanged. With it on, collect equal filenames from three locations, repeat one add, cancel creation, remove a reference, change profiles, restart and resize. Verify the original files, prior dock and each profile's choice.

### 5. Safer operations and selection recovery — 5.1 · REQ-006; 5.2 · REQ-007

- [ ] T011 [US3] [Plan:5.1] Extract the batch collision decision flow from `src/mainview/components/views/FileListView.tsx` into a shared transfer decision model in `src/mainview/utils/transferDialogHelpers.ts`. For Ask, capture the source tab, destination and each collision pair before writes. Show full paths, dates, sizes and bounded previews when supported. Distinguish unknown metadata, identical names and same-file targets. Stage Skip, Keep Both or Overwrite per pair; apply to remaining only by explicit batch-local opt-in. Cancel before execution writes nothing. Preserve existing explicitly chosen transfer policies.
- [ ] T012 [US3] [Plan:5.1] Route clipboard, Copy To/Move To and directional actions through the same decisions in `src/mainview/state/fileOperationCommands.ts` and `src/mainview/components/TransferToDialog.tsx`. Revalidate changed destinations in `src-tauri/src/lib.rs` before destructive writes. Preserve no-op, undo, partial-failure and activity semantics. `src/mainview/state/archiveCommands.ts` and `src-tauri/src/archive.rs` currently use a batch policy: add typed per-entry decisions and revalidation before offering mixed choices for extraction. Never translate one pair's overwrite into a blanket replacement.
- [ ] T013 [US3] [Plan:5.2] Capture one session-only pre-operation selection per contributing source tab in `src/mainview/state/fileListStore.ts` and `src/mainview/state/paneCommandHandlers.ts`. Commit it only when an operation changes items. Track paths and verified operation identity changes, never row indices or basenames; skip ambiguous replacements. Clear on tab disposal or profile switch. Do not change the previous snapshot on cancel.
- [ ] T014 [US3] [Plan:5.2] Register Restore selection in `src/mainview/state/registerDefaultCommands.ts` and Selection. Restore surviving visible items only in that same tab and folder using the shared pane controller. Report missing or filtered counts, preserve Commander marks, never navigate, replay or undo. Check mixed decisions, partial move, refresh/re-sort and a same-name replacement.

### 6. Temporary preview — 6.1 · REQ-008

- [ ] T015 [US4] [Plan:6.1] Share the bounded viewer in `src/mainview/components/views/PreviewView.tsx` with a transient selection viewer hosted by `src/mainview/components/WorkspaceShell.tsx`. Expose Review selection through `src/mainview/state/registerDefaultCommands.ts` and `src/mainview/components/MainToolbar.tsx`. Capture the ordered selection, position, cursor, scroll and opener. Arrows step, Escape closes; preserve pinned Preview and selection. Reject stale reads and show missing, unsupported and oversized states. Keep Space and F3 unchanged through `src/mainview/state/keybindingService.ts`.

This is a scoped selection viewer. Reconcile its overlap with [R18](ALPHA-UX-REVIEW.md) before delivery; it does not authorize unrelated Git decorations, nesting or a shortcut reassignment.

### 7. Explicit terminal pairing — 7.1 · REQ-009

- [ ] T016 [US5] [Plan:7.1] Before implementation, record a platform capability decision in `docs/DECISIONS.md`. `src-tauri/src/terminal.rs` currently accepts a starting directory, not a trusted ongoing directory subscription. Establish a typed, validated local folder-change and idle/readiness contract per supported shell in `src/types/tauri.types.ts` and Rust. Never infer commands from terminal text, trust arbitrary output as navigation, inject keystrokes into a live PTY, or interrupt a foreground job. If a safe bidirectional handshake is unavailable, disable pairing for that shell with a reason. Do not block earlier slices.
- [ ] T017 [US5] [Plan:7.1] In `src/mainview/state/terminalStore.ts`, `src/mainview/components/TerminalPane.tsx` and `src/mainview/components/views/pane/paneNavigation.ts`, pair **one named terminal tab with one named directory tab**, off by default and session-only. Show both ends and Unlink. Route confirmed changes both ways with origin/revision guards. No retargeting on focus, loops or duplicate history. Reject virtual/denied locations without changing the other endpoint. Unlink on endpoint close, termination, profile switch or loss of integration. Verify supported shells natively, including busy processes.

### 8. Release checks — 8.1 · REQ-010

- [ ] T018 [Plan:8.1] Update `docs/USER-MANUAL.md`, `docs/MANUAL-TESTING.md`, `docs/ARCHITECTURE.md` and `docs/STATUS.md` only as slices land. Record what was exercised, what is unavailable and what remains unverified. Keep the design study distinct from shipped evidence.

## Project structure and validation

`src/mainview/components/` owns layout and controls; `components/views/pane/` owns shared pane navigation. `state/` owns live state and commands; `utils/` owns pure fitting, normalization and decisions. `src-tauri/src/` owns native paths, reads, mutations and terminal sessions. Do not import the rendering scripts into the app.

Use the smallest relevant checks per slice. Typecheck frontend changes with `bun run typecheck`. Exercise existing Vitest helpers for panel sizing, lister presentation, profiles, Library merging and terminal tabs. Use the existing Playwright fixtures for `lister-sections`, `dual-pane-commands`, `activitybar-statusbar`, `search-panel-and-type-ahead`, `file-operations`, `preview-copypath`, `terminal-panel` and `profile-management` as applicable. Use the configured `edge` project where available. Run focused Cargo tests for changed native paths; mock fixtures cannot prove native behavior.

Acceptance requires keyboard-only and pointer passes, light/dark and owner theme checks, real Windows scaling, Omarchy tiling and a conventional Linux desktop. Verify overlay focus return, contrast without relying on hue, drag/drop, both keymaps and saved-profile recovery. Report macOS separately as unverified until a real Mac is available. Browser geometry is not native evidence. Do not regenerate unrelated Windows baselines on Linux.

## Requirement mapping

IDs below identify this owner's decisions, not replacements for Alpha R-numbers.

| Requirement | Plan items | Tasks | Expected implementation evidence |
| --- | --- | --- | --- |
| REQ-001 · A by default, responsive split and reversible fitting | 1.1, 2.1 | T001–T004 | Shell and both column controllers match width budget |
| REQ-002 · Full-height grouped Inspector at all visibility levels | 1.1, 3.1 | T001, T005–T006 | Two independent 5/4/2 rails; all actions reachable |
| REQ-003 · Transfer clarity, comparison exit and toolbar drafts | 3.1 | T007 | Direction, profile and approval scope remain explicit |
| REQ-004 · Optional per-profile Library panel | 4.1 | T008–T009 | Toggle, restore, narrow strip and overlay |
| REQ-005 · Gather files and search results | 4.1 | T010 | Existing Library membership; paths remain distinct |
| REQ-006 · Compare each conflict | 5.1 | T011–T012 | Mixed decisions and cancellation without unintended writes |
| REQ-007 · Restore source selection | 5.2 | T013–T014 | Surviving IDs only, no navigation or undo |
| REQ-008 · Temporary selection preview | 6.1 | T015 | Keyboard stepping and focus restoration |
| REQ-009 · Opt-in bidirectional terminal link | 7.1 | T016–T017 | Approved shell contract and explicit tab pair |
| REQ-010 · Accessibility and platform acceptance | 8.1 | T018 | Manual, status and platform-specific evidence |
