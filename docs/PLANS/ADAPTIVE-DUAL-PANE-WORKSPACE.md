# Adaptive dual-pane workspace and file workflows

**Awaiting native acceptance.** Adopted December 22, 2026.
The shell and Inspector, optional Library, gathering, conflict review, selection
recall and temporary preview are implemented. Terminal pairing is gated:
the typed lifecycle is tested with an adapter fixture but no built-in PTY
has a verified bidirectional channel. [Native acceptance](../MANUAL-TESTING.md#adaptive-workspace-acceptance)
is still open. See [validation evidence](../STATUS.md).

## Series 13 render parity

The owner identified gaps between the first installation and the
[adopted rendering](../renderings/13-Workspace-Comparisons/README.md).
The follow-up adds the centered transfer direction and count, right-aligned
Review, Compare/Exit and split controls, Collect, pane-local funnels,
the fitted default display order, and trailing membership diamonds.
The named Library panel now has a picker, actions, image thumbnails, a
known-size footer and independent member selection for Locate, Copy to and
Review. An empty panel offers to create a Library from the pane selection.
Custom orders, manual widths and profile choices remain separate from the
fitted design. [Manual comparison checklist](../MANUAL-TESTING.md#series-13-render-parity).
The [interactive study](../renderings/13-Workspace-Comparisons/index.html) and
[review guide](../renderings/13-Workspace-Comparisons/README.md) are design inputs, not production code.
This is a new post-ADR-018 effort. It does not reopen completed lister delivery or replace the [Alpha tracker](ALPHA-UX-REVIEW.md).

## Technical context

Tycho uses SolidJS, TypeScript, Vite, Bun, Tauri 2 and Rust. Paths below are repo-relative. Baseline `206dcfdeaf5c` reserves 420 CSS px for the entire center. With Explorer and Preview requested at 960 px, the 20 px center inset and 34 px action bar leave only 183 px per folder. The primary and secondary tables initially request 920 and 690 px. Shrinking text won't fix either issue.

| Equal vertical split, both side docks requested | Baseline pane | Last-opened priority | List after Inspector |
| --- | ---: | ---: | ---: |
| 1536 × 864 | 427 | 437 | 403 |
| 960 × 864 | 183 | 320 | 286 |
| 768 × 864 | 333 | 253 | 219 |
| 720 × 480 | 309 | 229 | 195 |

These are reference CSS widths with the 34 px action bar and default dock sizes, not native acceptance. The last column deducts the 34 px Inspector before scrollbars. The [ADR-031 docking amendment](../DECISIONS.md#adr-031-adaptive-dual-pane-workspace-and-scoped-native-operations) supersedes the prototype's narrow strip and overlays. Library starts in Secondary and can move like any module. At very narrow widths an explicitly opened sidebar can require horizontal scrolling in the lists.

**T001 baseline (pre-change `c48033b`, Chromium).** At 1536 × 864 with
Explorer and the primary `project` tab focused, each pane was 587 px.
All three fixture rows fit; primary Name was 420 px, secondary 240 px;
Size had 0 and 6 visible px respectively. Resizing primary Name to 360 px
kept it at 360 when the pane narrowed to 299 px at 960; secondary stayed
at 240. With Preview also requested the four pane widths were 427, 183,
333 and 309 px as above. The `workspace` Inspector fixture showed all four
rows, with 34 px Minimal and 200 px Expanded rails in the wide split.

## Remaining acceptance

Run the [workspace matrix](../MANUAL-TESTING.md#adaptive-workspace-acceptance)
on Windows, macOS, Omarchy and a conventional Linux desktop, including
assistive technology. Keep terminal pairing unavailable without a verified
bidirectional PTY channel. ADR-031 governs scoped operations.

**Gate A:** Review the table above, Name/Size visibility in both lists, absence of unintended horizontal scrolling or row loss, 5/4/2 controls at every visibility level, and unchanged Clean/Balanced/Section Focus behavior. Stop here if the new layout damages any of these.

**Gate B:** Collect equal filenames from three locations, repeat one add, cancel creation, remove a reference, change profiles, restart and resize. Verify the originals, saved docking and each profile's choice. Selecting images with Preview active must never switch back to Library.

### 7. Explicit terminal pairing — 7.1 · REQ-009

- [x] T016 [US5] [Plan:7.1] Before implementation, record a platform capability decision in `docs/DECISIONS.md`. `src-tauri/src/terminal.rs` currently accepts a starting directory, not a trusted ongoing directory subscription. Establish a typed, validated local folder-change and idle/readiness contract per supported shell in `src/types/tauri.types.ts` and Rust. Never infer commands from terminal text, trust arbitrary output as navigation, inject keystrokes into a live PTY, or interrupt a foreground job. If a safe bidirectional handshake is unavailable, disable pairing for that shell with a reason. Do not block earlier slices.
- [ ] T017 [US5] [Plan:7.1] In `src/mainview/state/terminalStore.ts`, `src/mainview/components/TerminalPane.tsx` and `src/mainview/components/views/pane/paneNavigation.ts`, pair **one named terminal tab with one named directory tab**, off by default and session-only. Show both ends and Unlink. Route confirmed changes both ways with origin/revision guards. No retargeting on focus, loops or duplicate history. Reject virtual/denied locations without changing the other endpoint. Unlink on endpoint close, termination, profile switch or loss of integration. Verify supported shells natively, including busy processes.

## Project structure and validation

`src/mainview/components/` owns layout and controls; `components/views/pane/` owns shared pane navigation. `state/` owns live state and commands; `utils/` owns pure fitting, normalization and decisions. `src-tauri/src/` owns native paths, reads, mutations and terminal sessions. Do not import the rendering scripts into the app.

Use the smallest relevant checks per slice. Typecheck frontend changes with `bun run typecheck`. Exercise existing Vitest helpers for panel sizing, lister presentation, profiles, Library merging and terminal tabs. Use the existing Playwright fixtures for `lister-sections`, `dual-pane-commands`, `activitybar-statusbar`, `search-panel-and-type-ahead`, `file-operations`, `preview-copypath`, `terminal-panel` and `profile-management` as applicable. Use the configured `edge` project where available. Run focused Cargo tests for changed native paths; mock fixtures cannot prove native behavior.

Acceptance requires keyboard-only and pointer passes, light/dark and owner theme checks, real Windows scaling, Omarchy tiling and a conventional Linux desktop. Verify panel persistence, contrast without relying on hue, drag/drop, both keymaps and saved-profile recovery. Report macOS separately as unverified until a real Mac is available. Browser geometry is not native evidence. Do not regenerate unrelated Windows baselines on Linux.
