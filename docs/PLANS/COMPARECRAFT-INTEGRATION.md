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

### Versioned dependency and ordinary builds (December 25, 2026)

- **T012 complete:** the [locked build](../DEVELOPMENT-TOOLS.md#comparecraft-engine)
  includes the viewer and detached entry without a sibling checkout or
  environment override. Standard is recommended. Full remains explicit;
  Light does not load the viewer. This supersedes the opt-in build and
  availability notes in earlier rounds.
- **T004 partial:** both lockfiles pin the UI source and Rust engine to
  [0529679](https://github.com/Antebios/comparecraft/commit/05296795a68f06eacaea36cb1248eae4a6e3811d).
  Bun verifies the archive; upstream's npm lock builds embedded 0.11.0
  in isolation. Clean builds reproduced the UI assets. Tycho consumes
  generated declarations and one host Solid runtime; the desktop iframe
  has its own runtime. A locally packed release also passed a frozen
  install, typecheck and build. The [workflows](../CI_CD_PIPELINE.md#github-actions)
  validate the contract and propose reviewed updates. The first published
  archive was still pending in this round.
- **Installed Omarchy build:** verified the launcher and binaries. On a
  fresh WebKitGTK profile, About showed `0.11.0 · 05296795a68f`. Standard
  compared two files, popped out and docked back. Explicit Full opened
  the desktop with the same pair and closed without modifying the input.
- **Checks:** typechecks, 2 dependency tests, 1,073 Vitest, 149 solid-tree,
  50 native tests, 90 Tycho and 7 upstream browser checks passed. Workflow
  lint and local Debian and AppImage packaging passed.

### Direct Full routing and text limits (December 25, 2026)

- **T008/T009 amendment:** the desktop-first path no longer runs the
  simplified comparison first. Auto detects a common format from bounded
  prefixes. Simplified snapshots load on request. The desktop text limits
  are per profile: 2 MiB and 25,000 lines per side by default, 8 MiB and
  100,000 lines maximum. The [manual](../USER-MANUAL.md#large-text-comparisons)
  covers the in-editor warning, Retry, settings and explicit byte check.
- **Installed Omarchy release:** CompareCraft 0.11.0 displayed the reported
  278,893 and 278,864 byte files through line 5,000 on both sides, showed
  three difference sections and generated a styled report. Lowering the
  line and byte limits, checking bytes and retrying in the same tab passed.
  Input hashes stayed unchanged. The 128 KiB simplified budget is unchanged.
- **Checks:** 30 focused Rust tests, 108 Vitest, 66 opt-in and five ordinary
  Tycho browser checks, 123 CompareCraft UI checks and both typechecks
  passed. Retested the patch reader separately after isolating its budget.

### Selective save on close (December 25, 2026)

- **T026:** the owner chose [individual files and merge outputs](../USER-MANUAL.md#reviewing-unsaved-changes),
  all checked initially. Closing one tab reviews just that tab. Workspace
  close and main quit review all dirty tabs, including hidden editors.
  Selecting a subset saves only those files. Explicit discard or a clean
  result is required before closing. Unapplied drafts block closing.
- `@comparecraft/embedded` 0.10.0 uses the existing per-editor save
  commands. Tycho's modal receives display rows and IDs over the private
  port, not file contents. Concurrent quit requests cannot start another
  review. System quit requests with a live main window enter its close path.
- **Installed Omarchy release:** isolated WebKitGTK with Files visible,
  three edited tabs and a detached viewer verified quit cancellation kept
  both windows open. Cancelling a save retained all three edits. Saving
  one side created its backup. Cancelling the merge picker stopped the
  sequence; retry saved the merge and single-file edit and closed both
  windows without a second review.
- **Automated:** both typechecks, ordinary and opt-in Tycho builds,
  102 Vitest, 13 Rust, 66 Tycho browser checks and 123 CompareCraft UI
  checks passed. Owner acceptance for selective save remains open.
- **Next candidate:** T027 individual tab tear-off, preserving the
  docked-only editing decision. T019/T020 still await the MVP4 queue
  and MVP5 provider gates.

### Persistent central workspace (December 23, 2026)

- **T016/T018 amendment:** the owner chose both controls in Full, then
  revised startup to Files only. The [Files and CompareCraft tabs](../USER-MANUAL.md#full-workbench)
  and left Activity Bar shortcut switch the same central surface. The
  0.9.1 desktop host accepts further pairs in new tabs without restarting.
  The workspace × and closing the last comparison both remove the tab.
  Hiding the workspace or opening the simplified viewer does not.
  The editor follows the host light/dark appearance.
- **Omarchy:** installed and verified the launcher and both executables.
  WebKitGTK with two listers and Explorer and Details open preserved
  selection, a dirty tab, undo history, matching simplified snapshot and
  quit cancellation while hidden. Both typechecks, 147 Vitest, 105
  opt-in and 19 ordinary Tycho browser checks and five shared UI checks passed.

### Desktop UI and editing preview (December 23, 2026)

- **Owner feedback:** the earlier reports generated but did not match
  CompareCraft desktop. Keep those as snapshot reports. Open new docked
  Full comparisons using the actual CompareCraft app by default, with an
  opt-out. Desktop editing stays inside Tycho. See [Desktop tools](../USER-MANUAL.md#desktop-tools).
- **T017 amendment:** the 0.8.0 package includes the upstream Solid app,
  report dialog, menus and file views. The `reports` engine feature renders
  file-pair reports with supplied disk bytes, layout, filters and styles.
  Preview and Save As explicitly reread the inputs; no arbitrary delivery
  command, remote stylesheet or external launch. The simplified viewer
  retains snapshot printing, saved comparison recipes and Pop Out.
- **T018 and T026:** `file_compare/desktop.rs` validates bounded reads, text
  saves and original versions, confirms replacements and requires adjacent
  backups. The native smoke run confirmed a three-way merge to a new file,
  hunk copy, backup, undo, stale-save rejection and cancelling both exit
  from the editor and main-window quit with unsaved changes. The December
  25 selective review supersedes the original discard-only prompt.
- **Validation:** both typechecks and frontend builds, 47 focused Rust
  tests, 121 Vitest, 85 opt-in and five ordinary Tycho browser checks,
  123 CompareCraft UI checks. Built and installed on Omarchy; verified
  both binaries, icon and launcher. Real WebKitGTK also rendered and saved
  a styled report and blended 250 × 200 pictures at 125% zoom.
- **Limits:** Desktop tabs and sessions are mount-local. Persistent recipes
  belong to Tycho's simplified viewer. Full does not yet imply parity with
  folder, shell, network, Git or external tool integrations.

### Reports and snapshots (December 23, 2026)

- **T017:** Per the owner's decision, docked Full formats the existing tab,
  not another disk read. `@comparecraft/embedded` 0.7.0 supplies Summary
  and Details for all five visual modes. The [manual](../USER-MANUAL.md#reports-and-snapshots)
  covers text, static HTML, printing and **Home → Inspect Snapshot**.
  Only confirmed, new local exports are created. Existing `.ccsnap`
  inventories can be inspected and re-exported, not applied to disk.
- **Native Linux release:** WebKitGTK retained the original report after an
  external source change, cancelled a save, exported exact text and escaped
  HTML, printed only the report to a temporary PDF, and round-tripped a
  v1 inventory with a size above JavaScript's safe integer range. Wry's
  native print operation replaced an ineffective JavaScript print call.
- **Automated:** both typechecks and frontend builds, 44 focused Rust tests,
  121 Vitest, 84 opt-in and five ordinary Tycho browser checks passed.
  CompareCraft passed 121 existing browser checks and two new report cases.
  See [IPC and limits](../ARCHITECTURE.md#reports-and-snapshots).
- **Next:** T018 editing and three-way merge, after owner acceptance and a
  write-safety review. Folder capture and comparing inventories remain with
  T019, gated on the file-operation queue.

### Full workbench preview (December 23, 2026)

- **T016:** [Full workbench](../USER-MANUAL.md#full-workbench) is an
  explicit opt-in. The owner chose Standard as recommended in the viewer
  build, named saves only, no startup reopen, and additive restore up to
  12 tabs. Light remains the ordinary build's effective level.
- `@comparecraft/embedded` 0.6.0 shares tab titles and Home's session list
  with CompareCraft desktop and supplies the workbench tab strip. Tycho
  owns the active tab, read-only snapshots, parent/child Text or Hex
  inspection, per-tab controls, Return to Files and in-memory reopen.
  All tabs move together; only the active result crosses the bridge.
  Dock to manage the [profile-local library](../ARCHITECTURE.md#full-workbench).
- **Native Linux release:** isolated WebKitGTK passed two pairs, child Hex,
  returning to a later difference, switching and closing tabs in the
  second window, adding from Files while detached and docking. After a
  webview reload a locked workspace survived, no inputs opened until
  requested, a removed file failed visibly and the other tab still worked.
- **Automated:** both typechecks and frontend builds, Tycho release,
  121 focused Vitest, 41 Rust, 82 opt-in Tycho, five ordinary-build and
  121 CompareCraft browser checks passed. Owner acceptance passed on Omarchy.
  The Full preview does not promote
  itself to recommended or enable edits, sync, remote access or Git.

### Picture comparison and patch viewing (December 23, 2026)

- **T015:** [Picture comparison](../USER-MANUAL.md#comparing-pictures) and
  [View Patch](../USER-MANUAL.md#viewing-a-patch) use `@comparecraft/embedded`
  0.5.0. The owner chose full-resolution comparison with labeled scaled
  previews, limited to PNG, JPEG, WebP, GIF, BMP and ICO and the first
  animation frame. The patch command takes one explicitly selected local
  `.diff` or `.patch`. It neither changes Smart pairing nor applies a patch.
  See [limits and IPC](../ARCHITECTURE.md#comparecraft-visual-comparison).
- **Native Linux release:** isolated WebKitGTK detected one changed pixel
  in a 2,048 × 700 pair with 1,024 × 350 previews. All six raster formats,
  animated GIF first-frame equality with different bytes, mismatched canvas
  rejection, Swap, Dock Back and unchanged inputs passed. A two-file patch
  kept its second file and scroll position through pop-out and docking;
  markup remained text, Reload returned to the first file.
- **Automated:** both typechecks, 41 focused Rust tests, 156 Vitest,
  80 opt-in Tycho and 44 CompareCraft Chromium checks passed. Five
  ordinary-build browser checks passed without the UI dependency.
  Owner acceptance passed on Omarchy.
  No editing, merge or automatic Full default is enabled in this slice.

### Local table comparison (December 23, 2026)

- **T014:** [CompareCraft tables](../USER-MANUAL.md#comparing-csv-and-tsv-tables)
  use the shared `@comparecraft/embedded` 0.4.0 cell renderer and CompareCraft's
  native table engine. Auto detects both sides; explicit Table supports
  other text filenames. Delimiter detection is independent. Each side keeps
  its own header. Toggle key columns or align by content. The byte verdict
  is always separate from the row and cell summary.
- **Native verification:** isolated Linux WebKitGTK release, CSV versus
  reversed TSV, 1,000 records per side. Two changed, 998 same, different
  headers and a quoted multiline field. Navigation to the second change
  mounted 104 rows across both sides and preserved the 21,528 px offset
  on pop-out. Composite keys, content alignment, manual separator, Swap,
  Dock Back, text/table switching and unchanged inputs passed. A 2,001-row
  input offered Quick Compare instead of partial output.
- **Budgets:** [native limits](../ARCHITECTURE.md#comparecraft-visual-comparison)
  apply before alignment. A release-engine probe at 512 × 64 cells per side
  produced 379,534 bytes of table JSON with the first column as key and
  380,558 bytes with content alignment. The probe peaked at 7,524 KiB,
  not a measurement of the entire application.
- **Automated:** both typechecks, 28 Rust tests, 156 Vitest, 78 opt-in
  Tycho and 42 CompareCraft Chromium checks passed. Five focused Light
  workflows passed and the ordinary production build omitted the viewer.
  Key-column recomputation now restores keyboard focus and Escape.
  Owner table acceptance remains open.

### Local hex comparison (December 23, 2026)

- **T008 and T013:** The [opt-in build](../DEVELOPMENT-TOOLS.md#comparecraft-engine)
  uses `@comparecraft/embedded` 0.3.0 from `feature/vscode-workspaces`.
  The shared desktop and embedded renderer uses CompareCraft's byte map,
  offsets and ASCII cells. Tycho owns both bounded inputs, alignment choice
  and the exact byte verdict. Auto checks both sides; **Compare as Text**
  and **Compare as Hex** override it without changing future sessions.
  The [manual](../USER-MANUAL.md#reading-the-hex-comparison) explains the
  alignment choices, gaps, counts and Quick Compare fallback.
- **Verification:** Linux release and isolated WebKitGTK with a 32 KiB
  input and a modified copy: Complete found two left-only bytes, one
  right-only and 32,766 equal. Navigating to the second block mounted 106
  rows across both panes. Pop Out retained the 65,976 px scroll offset.
  None, Fast, Swap, Dock Back, forced Text rejection, Hex, Reload, identical
  inputs and the 128 KiB + 1 Quick Compare fallback passed. Both source
  buffers were unchanged by comparison. A separate engine-only probe
  exercised 128 KiB identical, dissimilar and alternating inputs; a
  131,072-run response exceeds the IPC budget and is rejected, not truncated.
- **Automated:** Typechecks, 23 Rust, 156 Vitest, 77 opt-in Tycho Chromium
  and 41 CompareCraft Chromium checks passed. Five ordinary-build browser
  checks passed and production assets excluded the optional viewer.
  Owner hex acceptance is still open.

### Read-only Pop Out and Dock Back (December 22, 2026)

- **T023–T025:** The [CompareCraft manual chapter](../USER-MANUAL.md#comparecraft)
  covers the three per-profile placement choices, moving the comparison,
  closing versus docking, navigating the files independently and reopening
  the workbench. Help in the viewer and Comparison settings targets the
  same chapter. The opt-in build uses `@comparecraft/embedded` 0.2.0
  from CompareCraft's `feature/vscode-workspaces`. See [build instructions](../DEVELOPMENT-TOOLS.md#comparecraft-engine).
- **T026, read-only portion:** Native X and detached Escape dock; explicit
  Close comparison ends the session. Main shutdown destroys the child
  without re-docking. A profile switch or Light downgrade invalidates the
  session. No dirty buffers exist yet. Do not enable editable transfers or
  main shutdown with edits until T018/T026 cover undo, conflict decisions,
  version checks and consolidated Save/Discard/Cancel.
- **Verification:** isolated Linux WebKitGTK release with real files:
  Pop Out, a comparison-only window, Strict and the second difference,
  4,272 px scroll restored both ways, window reuse, Dock Back from both
  windows, title-bar X, direct separate opening, explicit close, remembered
  placement, Light downgrade and main quit. Native testing caught a hidden
  WebKit first-layout scroll reset; the shared viewer reapplies the saved
  offsets on the first animation frame. Typecheck, 155 focused Vitest,
  20 Rust, 75 opt-in Chromium and 72 ordinary Chromium checks passed
  (three viewer-only skips in the ordinary build). CompareCraft's own
  viewport fixture passed. Real monitor, scaling and platform checks remain
  in [Manual testing](../MANUAL-TESTING.md#comparecraft-and-comparison-controls).

### Comparison settings and sources (December 22, 2026)

- **T005, T006, T028:** Settings v25 preserves a profile's preference
  separately from the available build. Standard is available in the opt-in
  build, Light in both. The Full workbench is not offered for activation.
  Apply commits the draft; Cancel or leaving the category discards it.
  Memory stores only a successful action family. No editing is enabled;
  dirty-change review remains a prerequisite for T018 and window shutdown.
- **T010, T011, T029, T030:** [Comparison controls](../USER-MANUAL.md#comparison-controls)
  now include Smart, fixed and remembered defaults, ordered compact pins,
  a split button and narrow overflow, same-pane Swap Sides, matching names,
  temporary file marks, pickers and new paired directory tabs. The Rust
  lookup and folder preflight are read-only. Existing folder marks keep
  one-click Exit. Programmatic refreshes don't become remembered actions.
- **Verification:** TypeScript and the opt-in Linux release built. The
  focused suites passed 153 Vitest, 10 Rust and 73 opt-in Chromium checks;
  72 Chromium checks passed without the package (one viewer-only skip).
  Isolated Linux WebKitGTK verified actual same-pane and same-name results,
  Light mode and compact controls, selected subfolders, new tabs, marks and
  Exit. Picker paths and failed-load rollback were exercised with browser
  fixtures, not native desktop dialogs. [Owner checklist](../MANUAL-TESTING.md#comparecraft-and-comparison-controls)
  remains open for this slice.
- **Dependencies:** T004 and the production release of T012 still need an owner-published UI artifact.
  Automatic type routing (T008) accompanies the additional viewers.

### Shared viewer and opt-in Tycho build (December 22, 2026)

- **T003 complete; T004 partial.** CompareCraft `feature/vscode-workspaces`
  at `7f02df7` plus local changes builds `@comparecraft/embedded` 0.1.0.
  The existing editors and embedded component share the diff model, virtual
  viewport and UTF-16 highlights. The read-only component takes only data:
  no host singleton, document settings, file operations or global shortcuts.
  The package has scoped CSS, declarations, a Solid peer and the MIT notice.
  Both the built directory and unpacked npm artifact worked in Tycho.
  Owner publication, pinned consumption and CI remain open.
- **T008–T012 partial delivery.** [Opt-in build instructions](../DEVELOPMENT-TOOLS.md#comparecraft-engine).
  Select a file on each side to open Compare Files from the main button
  or divider. The menu offers Compare Files, Quick Compare and Compare
  Folders; active folder marks retain one-click Exit. Strict, Reload, Help,
  difference navigation and Quick Compare are available in the viewer.
  Only local text is visual. This first preview preceded the complete
  Smart resolver, alternate sources, profile choices and inline pins.
  Normal builds still use the original exact file check without the UI package.
- **Validation:** isolated native Linux release (Xvfb/WebKitGTK) verified
  real text files, mixed line endings across sides, important/unimportant
  hunks, navigation, strict rules, reload, Escape, retained selections,
  binary rejection, Quick Compare and unchanged inputs. Separate browser
  checks covered the oversized-file fallback and retaining folder marks.
  CompareCraft's isolated two-view fixture verified bounded rendering and
  navigation over 2,000 lines per side. The desktop binary was built
  without optional shell packaging because CMake was unavailable for
  Dolphin; the VS Code extension host and webview built separately.
  The owner subsequently accepted the opt-in viewer on Omarchy.

### First implementation slice

- **T001–T002:** Pinned the upstream engine without its desktop or native
  features. The Linux release executable measured 31,315,440 bytes
  (previous local build: 30,013,256 bytes). Cargo resolved the same engine
  feature set for Windows x64 and macOS arm64; neither was built here.
  The extra image codecs required a detected-format check before thumbnail
  decoding. The MIT notice is in Help → About.
- **T007–T009, text only:** [Native contract and initial limits](../ARCHITECTURE.md#comparecraft-visual-comparison).
  The adapter calls CompareCraft's decode and split functions separately
  to check line budgets before allocating the line array. The linked release
  engine passed upstream Standard, Patience and all-differences-important
  fixtures. Standalone Linux release probes for 2,000 repeated, alternating
  and unrelated lines peaked at 5,464, 9,112 and 14,676 KiB respectively.
  These are engine-process samples, not an application memory or latency guarantee.

**Decision:** Make Tycho a third host for CompareCraft alongside its desktop app and VS Code extension. Share the Rust engine **and** extract reusable SolidJS views upstream in CompareCraft. Tycho owns the workspace, file access, settings, permissions and commands. Ship one self-contained Tycho installation: no standalone CompareCraft, VS Code, VSIX, helper installation, runtime download or source fork.

Tycho already answers "are these files identical?" and marks folder differences. Let people choose how far to go without leaving the file manager. Start with local comparison, then deliver the full workbench in reviewable slices. Keep exact equality separate from visual similarity.

## Settings > Comparison

Keep integration level, toolbar layout, default action and window placement independent in one searchable per-profile category. **CompareCraft integration** has three levels, plus **Use recommended** (currently Standard). Show the effective level and a one-line example for each.

| Level | One selected file per pane | Additional experience |
|---|---|---|
| Light | Quick Compare: identical, different size or different content | Existing folder marks. No visual code or session state loaded. |
| Standard | Full-width, read-only comparison | Text, hex, tables, pictures and single-file patch viewing. Rules, difference navigation and Compare as. No file changes or saved workbench history. |
| Full | Open a comparison tab in the embedded workbench | All Standard modes plus Home, multiple tabs, sessions, workspaces, reports, editing, merges and advanced folder tools as delivered. Git and external tools have separate gates. |

Missing preference, including existing profiles, means **recommended**, not an explicit Standard. Preserve explicit choices and never automatically promote a profile to Full. Do not advertise unreleased actions. Levels control UI and command availability, **not permission** to write, synchronize, run a tool or access a remote. Light reduces runtime work, not installer size. Changing level must not remove existing Tycho operations such as Copy newer.

### Where comparisons open

Keep **Open comparisons in** independent of the level. It applies to Standard and Full; preserve but disable the choice for Light. This is a Tycho-owned, non-modal native window, not a launch of CompareCraft desktop.

| Placement | When starting a fresh visual session |
|---|---|
| **Inside Tycho** (default) | Use the full workspace width. **Pop Out** in the header moves the viewer or all workbench tabs to one dedicated window, revealing the files in Tycho. |
| **Separate window** | Open directly in that window and leave both file panes usable. |
| **Remember last location** | Start inside initially, then use the last successful docked/detached placement for that profile. Keep placement distinct from local monitor bounds. |

While a workbench is open, its actual location wins. A manual move is not a change to a fixed preference. Reuse and raise the existing window for new file pairs; Standard replaces its one read-only comparison, Full opens or focuses the relevant tab. Provide **Show Workbench** and **Dock Back** from Tycho's Compare menu and palette when detached. Moving is not copying: a comparison has only one active owner. Browsing in Tycho must not retarget or dismiss detached results. Clearly label snapshots that need reloading.

| User action | Result |
|---|---|
| Pop Out / Dock Back | Keep tab order, active pair, rules, selected difference, viewport, edits, undo and focus. Expose keyboard commands and descriptive tooltips. |
| Detached window X / OS close | **Dock Back**, not discard. Keep sessions open. Provide a separate **Close comparison/workbench** action with dirty review. |
| Close main Tycho / Quit | One review of unsaved changes across windows. Save selected changes, discard explicitly or cancel. Failed save or Cancel leaves the windows and work intact. No detached process left behind on successful exit. |
| Later: Move Tab to New Window | Tear off one Full tab, initially via a menu/keyboard action, then optional dragging. X returns that tab to its workbench. Closing the tab itself follows normal dirty review. |

## Compare beside Review: one control, two layouts

Use the existing slot in `src/mainview/components/MainToolbar.tsx`. No extra row, no second command system, no changes to users' saved Pane Action Bar layouts.

| Layout | Example in the main toolbar | Behavior |
|---|---|---|
| **Split button** (default) | `[Review] [Compare Files ▾] [Split]` | Click the face to run the resolved default. Click the separate arrow to choose a different action without executing the default. |
| **Compact group** | `[Review] [Files] [Folders] [Quick] [▾] [Split]` | Direct actions never change meaning. Visually indicate the current default when pinned. The arrow still exposes all available actions and Customize. |

**Customize Compare…** opens a non-executing preview in Settings > Comparison. Pin/unpin, reorder, hide from the inline group, use icons only or icons with labels, and reset the control independently of the integration level or placement. Keep unpinned actions in the menu. Offer Files, Folders and Quick initially, and let users pin alternate sources, supported Text/Hex/Table/Picture overrides and Workbench as available. Collapse redundant Quick in Light. Retain pins across level changes without exposing unavailable features. At narrower widths drop labels, overflow trailing pins into the arrow, then collapse to the split button. Preserve the configured order when space returns. Do not crowd out Review, Collect or Split.

### Main action and memory

- **Smart** (default): resolve the first matching row in the table below. Show the resolved action in the face label or icon plus a specific accessible name and tooltip, including input names where known. Do no disk I/O while hovering or rendering.
- **Files** uses only the file-pair rules, with the profile's visual or Light behavior. **Quick Compare** uses the same rules but always compares exact bytes. **Folders** always compares the two open directories, ignoring selections. If inputs are unavailable, disable the face with a reason; leave the arrow usable. A choice from the menu is a one-off unless memory is enabled.
- **Remember last comparison** reveals a second setting: **This session** (profile-local memory, start at Smart on each app launch) or **Across restarts** (persist per profile). Remember only the last successfully completed user-initiated comparison family: Files, Folders or Quick. Resolve fresh inputs. No paths, picker replay, format overrides, marks, writes, refreshes, cancelled/failed requests, window operations, Git tasks or launches in this history. With no history use Smart. If the remembered mode lacks inputs, disable it and explain, never switch targets. Clear the remembered value on reset or scope change. When switching to session-only, remove the stored value.
- **Exit comparison overrides every default while folder marks are visible.** In the group, replace Folders with Exit or reserve an Exit slot if Folders is hidden. Keep file commands accessible without removing marks. The menu can reopen the current summary. Closing the summary is not Exit. In compact layouts preserve the existing status-bar exit. Keep running/cancel and customization guards. No new default key conflicts.

### Smart priority and explicit sources

| Priority | Input | Result |
|---|---|---|
| 1 | Exactly one selected file in each pane | Compare those files, even with different names. Primary is left, secondary right, regardless of focus or split orientation. |
| 2 | Exactly two selected files in the focused pane | Compare them in displayed order, including in single-pane mode. Show both names and offer Swap Sides. |
| 3 | Exactly one selected file total and an opposite open directory | Compare against the unique same-name file directly in the other directory. Keep physical pane order. If missing or ambiguous, show why and offer **Choose Other File…**. Never silently compare folders or guess a match. |
| 4 | Otherwise, two open directories | Compare the open folders, not selected subfolders. |
| None | No eligible input | Disable the primary action. Keep usable picker, mark, settings and workbench commands in the menu. |

Explicit selections take precedence over a passive Commander cursor. Use actual selections for Smart; do not let two parked cursors change a folder click. Preserve existing explicit Pane Action Bar file-pair behavior in Commander. A selection containing a folder isn't a file pair. A marked source is used only by **Compare With**, never silently by Smart.

Group the dropdown by intent instead of listing every feature at the same depth:

1. **Compare** — Compare Files, Compare Open Folders, Quick Compare. Show the resolved source and disabled reason. **Compare as** offers supported viewer overrides for the current pair, not different sources.
2. **Choose inputs** — Across Panes, Two Selected Files, Same Name in Other Pane, Mark for Comparison / Compare With / Clear Mark, Choose Two Files…, Compare Selected Subfolders, Choose Two Folders…. Expose contextual equivalents and command-palette access using the same resolver. A mark survives navigation but not profile switch or restart; show its name, allow replacement and clear after a successful pairing. Revalidate it before use. Marked file is left, current file right.
3. **Folder choices** — Compare Selected Subfolders uses one selected directory per pane; the picker accepts two directories in explicit left/right order. Validate both before navigation. Open a fresh tab on each side, creating a split when necessary, then run normal one-level marks on those tabs. Keep previous tabs intact. Cancel before navigation does nothing. Exit clears marks, not the new tabs. This is not recursive comparison.
4. **Workbench and settings** — Open/Show Workbench, Dock Back, Advanced Folder Compare as released, then Customize Compare…. Keep merge, sync, Git writes and tool launch out of automatic primary actions.

Preserve saved IDs: `panes.compareFiles` follows the profile for the existing across-pane pair, `panes.quickCompareFiles` always checks bytes, `panes.compareFolders` and `panes.exitComparison` retain their roles. Reuse explicit commands for resolved cases rather than broadening shortcuts silently. Provide top-level keyboard access to default comparison and the menu even if no buttons are pinned.

Example: select `before.csv` on the left and `after.csv` on the right. Light tells you whether the bytes match, Standard shows changed cells, Full lets you keep that result open alongside other comparisons. Escape out of the Standard viewer or return to Files from Full without losing selections, tabs, scroll positions, focus or previous folder marks. Top/bottom map to left/right regardless of focus.

## Technical context and applied guidelines

- Baselines: Tycho `feature/cleanup-ux` at `3637123`; CompareCraft `feature/vscode-workspaces` at [7f02df7](https://github.com/Antebios/comparecraft/tree/7f02df7ea85227c1d15f9d8482bf846935e7a699). Pin the Rust engine by revision, not a local path or moving branch. The newer `diff_lines` returns `Result`; handle rule errors. Use a local UI package only for the explicitly opted-in pre-publication build.
- CompareCraft's [Cargo features](https://github.com/Antebios/comparecraft/blob/7f02df7ea85227c1d15f9d8482bf846935e7a699/src-tauri/Cargo.toml) and [library](https://github.com/Antebios/comparecraft/blob/7f02df7ea85227c1d15f9d8482bf846935e7a699/src-tauri/src/lib.rs) expose typed in-memory functions with default features off. Prefer these over JSON-RPC, base64 round trips or a second Tauri application. Git is a build dependency only. Prefer a stable upstream library release when available; update pins deliberately against comparison fixtures.
- The desktop CLI remains an optional user-configured approved action, not an automatic fallback. Use the extension's resource and capability patterns, not its runtime. Extract views, not the VS Code webview entry point. See [CompareCraft host support](https://github.com/Antebios/comparecraft/blob/7f02df7ea85227c1d15f9d8482bf846935e7a699/docs/vscode-extension/handoff-host-support.md). Paths prefixed `CC/` refer to the [CompareCraft repository](https://github.com/Antebios/comparecraft); other paths are Tycho-relative. Coordinate upstream changes from an owner-reconciled revision, not a reset of either working tree.
- Tycho `docs/DECISIONS.md` (ADR-027, 030, 031), `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT-TOOLS.md`, `docs/ROADMAP.md` and `docs/AGENTS/CODING-GUARDRAILS.md` apply. No framework migration. Keep native I/O and validation in Rust; strict TS, Solid signals, Tailwind/theme tokens, app-owned accessible controls. No plugin execution, generic IPC, expanded asset access or Lua capability. Treat this as a built-in comparison service, not delivery of the MVP3 plugin runtime. Leave a future Diff Provider able to delegate to it.

## Implementation steps and tasks

### 1.1 Prove and package a shared core — REQ-001, REQ-008

- T001 [Plan:1.1] In `src-tauri/Cargo.toml` reference package `comparecraft` from `https://github.com/Antebios/comparecraft.git` at full revision `7f02df7ea85227c1d15f9d8482bf846935e7a699`, `default-features = false`. Lock `src-tauri/Cargo.lock`. Prove a small typed decode/diff works from a clean build without the sibling checkout, desktop, native helper, or WASM. Check resolved features, supported targets, release size and runtime memory. CompareCraft also enables TIFF/TGA/PNM/QOI on `image` 0.25; check feature unification and explicitly preserve Tycho's thumbnail format allowlist and decode limits in `src-tauri/src/thumbnails.rs`.
- T002 [Plan:1.1] Record dependency, distribution, IPC surface and MVP3 ownership in `docs/DECISIONS.md`, `docs/DEVELOPMENT-TOOLS.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` and `docs/LICENSING.md`; ship MIT notices. If codec footprint or core build blocks adoption, separate features upstream in `CC/src-tauri/Cargo.toml`. Do not vendor, enable desktop features or require an app install.
- T003 [Plan:1.1] In `CC/src/host/index.ts`, `CC/src/api.ts`, `CC/src/webview/main.tsx` and new `CC/src/embedded/index.tsx`, extract a host-neutral view entry with a typed, deny-by-default capability contract for embedded use. Start with read-only Text Compare, not the desktop root. Replace VS Code identity checks with feature checks where shared. Keep desktop and VS Code adapters working. Expose typed model inputs and callbacks for bounded comparison sessions rather than forwarding `Host.invoke` to Tauri.
- T004 [Plan:1.1] Isolate `CC/src/store.ts`, `CC/src/settings.ts`, `CC/src/commands.ts`, `CC/src/styles.css`, portals and listeners by mounted workbench. No global document theming, shared window-close action, global key capture or cross-profile state. Build a versioned Solid library with declarations, scoped CSS and Solid as a peer from `CC/package.json` and `CC/vite.embedded.config.ts`. Verify a packed artifact in Tycho's Vite/Bun build with one Solid runtime. Pin matching owner-released UI artifact and Rust revision in `package.json`, `bun.lock`, `src-tauri/Cargo.toml` and `src-tauri/Cargo.lock`. Check their contract version in CI. No public publishing, commits or pushes by the agent. Gate on clean builds and unchanged CompareCraft desktop and VS Code behavior.

### 1.2 Profile settings and release capabilities — REQ-002, REQ-008, REQ-011

- T005 [Plan:1.2] In `src/mainview/utils/settingsStoreHelpers.ts` advance settings v24 to the next available schema and preserve the distinct recommended/Light/Standard/Full preference in normalization, reset, import/export and profile changes. Use `src/mainview/state/settingsStore.ts` for persistence. Resolve effective level separately from stored preference and intersect released features with provider permissions and context. Never persist local trust in a profile.
- T006 [Plan:1.2] Add Comparison under Workspace in `src/mainview/components/SettingsDialog.tsx`, its category type, `src/mainview/utils/settingsSearchIndex.ts` and Help. Show current default and availability; honor Apply/Cancel. Before downgrade, profile change, tab closure or app exit, resolve dirty work via Save/Discard/Cancel; Cancel retains profile, level and edits. Dispose obsolete sessions and revoke their native access. Prevent hidden commands from running via palette, keybinding or saved toolbar.
- T028 [Plan:1.2] Include layout, default family, memory scope, ordered pin IDs and display mode in the same settings change. In `src/mainview/utils/settingsStoreHelpers.ts` validate and deduplicate against the comparison action catalog. In `src/mainview/components/SettingsDialog.tsx` reuse toolbar editing patterns for accessible reordering, preview and reset. Keep session-only state out of profile snapshots and imported settings free of comparison paths. Distinguish hidden pins from unavailable commands.

### 2.1 Local read-only engine adapter — REQ-001, REQ-003, REQ-004

- T007 [Plan:2.1] Add `src-tauri/src/file_compare.rs`, register in `src-tauri/src/lib.rs`, mirror types in `src/types/tauri.types.ts`. Share regular-file validation with `src-tauri/src/folder_compare.rs`. Accept a fixed ordered pair, request ID, enumerated mode and bounded rule choices. Resolve valid local files in Rust; separate byte acquisition from computation. Use bounded reads on a blocking worker; detect changed inputs and reject partial reads. No arbitrary engine method, writable handle, raw file access command or logging of paths/content.
- T008 [Plan:2.1] Use `fileio::kind_of`, `text_from_bytes` and `diff::diff_lines`. Return a typed result with byte equality, encoding, BOM, EOL, final newline, aligned row indices, UTF-16 spans, hunks and important/unimportant counts. Use CompareCraft's Standard algorithm defaults: case, whitespace and blank-line changes remain visible as **unimportant**. Offer strict comparison. Never label normalized text, matching pixels or equivalent table values byte-identical. Warn on lossy decoding; don't treat unreadable data as equal.
- T009 [Plan:2.1] Measure representative and pathological inputs before fixing per-mode budgets. Cap input bytes, lines/line width, output rows/spans, serialized bytes, memory and concurrent jobs. Check limits before expensive allocation and during reads. Don't adopt the protocol's 64 MiB buffer and two-million-line ceilings as safe UI targets. Return typed unsupported, too-large, changed, unavailable, busy, cancelled and engine-error states. Offer explicit Quick Compare on the original pair, never a truncated visual verdict. Cancel I/O cooperatively; bound uninterruptible engine calls and discard stale results.

### 3.1 First usable release: text and comparison sources — REQ-002, REQ-003, REQ-004, REQ-011, REQ-012

- T010 [Plan:3.1] Extract the one-file-per-pane logic from `src/mainview/state/registerDefaultCommands.ts` into a shared pure resolver in `src/mainview/utils/comparisonActions.ts`. Resolve enabled state, reason, labels, action and order for Smart, fixed and remembered modes; recheck at invocation. Use `src/mainview/state/paneKeyActions.ts` and `src/mainview/components/views/pane/paneKeyHandler.ts` to distinguish real selections from Commander fallback without changing other actions. Route through the registry; retain Rust `compare_files` and its streaming result. Expose Quick in `src/mainview/utils/mainToolbarConfigHelpers.ts` without resetting layouts.
- T029 [Plan:3.1] In `src/mainview/state/registerDefaultCommands.ts` and `src/mainview/state/fileComparisonStore.ts` wire explicit file inputs and marking. Use the lazy guarded picker pattern from `src/mainview/state/archiveCommands.ts`. For same-name lookup, validate the selected file and opposite directory in Rust, use `src-tauri/src/folder_compare.rs` name semantics, handle case collisions and missing/inaccessible files explicitly, and never scan recursively. Do not depend on filtered rows, mutate the selection with Select Same Names or read unbounded directories on render. Check identities after awaits and allow cancellation.
- T030 [Plan:3.1] For selected or picked directories, coordinate `src/mainview/state/tabCommands.ts`, `src/mainview/state/paneStore.ts`, `src/mainview/state/directoryTabsStore.ts` and `src/mainview/state/folderComparisonStore.ts`. Preflight both targets, wait for both new tabs to load and verify identity/profile before comparing. On partial failure report the problem, restore prior tabs and split where safe, and remove only untouched tabs created by this action. Never overwrite user navigation or paint results on the wrong pair.
- T011 [Plan:3.1] Implement both layouts in `src/mainview/components/MainToolbar.tsx` with one comparison action catalog. Integrate its menu anchor with overflow handling so remeasurement doesn't dismiss it as an unknown configured item. Use normal roving focus, separate Enter/Space activation, keyboard menu opening, Escape and focus return. Preserve direct Exit. Update memory only on user-requested success, not dispatch. In `src/mainview/state/fileComparisonStore.ts` capture paths, source tabs/profile, opener and generation. Keep one transient Standard session; drop stale responses on replacement, ownership change, profile switch or close. Don't retarget on navigation or persist file contents.
- T012 [Plan:3.1] Lazy-mount `src/mainview/components/CompareCraftHost.tsx` in `src/mainview/components/WorkspaceShell.tsx`, following `SelectionReviewDialog.tsx` without unmounting the listers. Bind the shared `CC/src/views/TextCompare.tsx` to the typed adapter with both sides read-only. Keep aligned scrolling, line numbers, inline differences, non-color indicators, previous/next, rule toggles, reload, status and Help. Keep row rendering bounded. Trap focus, contain shortcuts via Tycho's keybinding service, close on Escape and restore the opener. No edits, external launches or hidden writes. Do not turn an unsupported binary into text.

**Text release gate:** Verify the validation section below before moving to additional modes. Users can still perform exact comparisons for all file types.

### 3.2 Pop out and dock the whole workbench — REQ-010

- T023 [Plan:3.2] Add the placement choices and profile-local last successful placement beside T005-T006. In `src/mainview/components/CompareCraftHost.tsx`, `src/mainview/components/MainToolbar.tsx` and `src/mainview/state/registerDefaultCommands.ts` wire Pop Out, Show Workbench and Dock Back. Start with Standard, then reuse the same move for all Full tabs. Keep the docked fallback usable when native windows are unavailable and explicitly explain failures. Never open a second file manager.
- T024 [Plan:3.2] In `src-tauri/src/compare_window.rs` and `src-tauri/src/lib.rs` create one on-demand window with a fixed local comparison-only entry (`compare.html`, `src/compare.tsx`, `vite.config.ts`). No main `WorkspaceShell`, splash, extra file watchers or competing profile persistence. Give it minimal scoped permissions in `src-tauri/capabilities/compare.json`, not `default.json`'s main grants. Enforce a comparison-only allowlist for custom commands on the Rust side too; verify sender, profile and session ownership. Use targeted messages, never paths/content in window URLs or broadcast events. Reuse `src-tauri/src/window_geometry.rs` fitting rules with independent local bounds; recover from removed monitors, scale changes and ignored positioning on tiling desktops.
- T025 [Plan:3.2] Coordinate moves through Rust session IDs and generations and a typed suspend/restore interface in `CC/src/embedded/index.tsx`. Webviews cannot share Solid signals directly. Freeze the source, stage bounded in-memory state, wait for destination hydration, then switch the sole owner and release the source. On timeout, denied creation or failed restore, keep the original session active and report the error. Serialize move/close/open requests. Never persist dirty buffers as placement data. Block a move during an untransferable operation rather than lose state. Gate editable pop-out on preserving dirty buffers, undo, merge decisions and version checks.
- T026 [Plan:3.2] Compose `CloseRequested` handling with existing geometry code in `src-tauri/src/lib.rs`. Distinguish detached X from main close, `file.quit` and app exit. Prevent default close until handoff or consolidated dirty review succeeds; use an explicit shutdown path to avoid re-docking or prompting twice. On successful shutdown clean up jobs, grants and windows. Coordinate profile changes and integration downgrades across both windows.

### 4.1 More local formats, one viewer — REQ-004, REQ-005

Extend `src-tauri/src/file_compare.rs`, `src/types/tauri.types.ts` and the same session/viewer one mode at a time. Detect both inputs, not just the first extension. Pick a common supported mode; otherwise offer compatible choices or Quick Compare. A visible **Compare as** selector can override detection. Do not silently substitute similarity for equality.

- T013 [Plan:4.1] Expose `CC/src/views/HexCompare.tsx` through the library using `hex::align_data`, bounded offset windows, byte highlights and insertion/deletion navigation.
- T014 [Plan:4.1] Expose `CC/src/views/TableCompare.tsx` using `table::compare_table_data` for CSV/TSV, delimiter/header/key choices, changed cells and row alignment. Bound rows, columns and total cells, including quoted multiline fields.
- T015 [Plan:4.1] Expose `CC/src/views/PictureCompare.tsx` with dimensions, side-by-side and difference views. Decode supported raster data under explicit dimension, allocation and combined-canvas limits before CompareCraft `pix` statistics/rendering. Compare original pixels, never thumbnails. Bound encoded output and reject unsupported formats explicitly. Expose `CC/src/views/PatchView.tsx` separately for a selected patch via a read-only command; don't change pair selection.

### 5.1 Full: release a tabbed workbench, then expand it — REQ-006, REQ-008, REQ-009

- T016 [Plan:5.1] Compose shared `CC/src/views/Home.tsx`, `CC/src/store.ts`, `CC/src/views/sessionMenu.tsx` and the comparison views in `src/mainview/components/CompareCraftHost.tsx`. Keep multiple comparison tabs distinct from Tycho directory tabs. Support Return to Files, reopen, nested comparison drill-down, named/locked sessions, workspaces, comparison options, rules and presets. Use Tycho profile storage, not the desktop app's settings/history. Revalidate restored resources, never persist contents, credentials or local grants. Keep Full explicit and verify tab/session isolation, cleanup, close protection and clear feature availability. Don't equate the level name with complete parity.
- T017 [Plan:5.1] Expose `CC/src/components/ReportDialog.tsx`, `CC/src-tauri/src/report.rs` and `CC/src-tauri/src/snapshot.rs` as needed through reviewed feature flags. Support bounded report previews, export/print and `.ccsnap` import/export, sanitizing untrusted report data. Use explicit Tycho save targets and confirmations. Folder-dependent actions await deep comparison.
- T018 [Plan:5.1] After read-only acceptance and a write-safety review, integrate `CC/src/views/TextEdit.tsx`, editing in `TextCompare.tsx` and `CC/src/views/TextMerge.tsx`. Include clipboard/selection comparisons on user action, copy hunks, undo, three-way merge with explicit base/output and conflict review. Add separate narrow Tycho save operations with identity/version checks, encoding/BOM/EOL preservation, backup, safe replacement and dirty-state prompts. No implicit overwrite, staging or sync. A cancelled or failed save retains edits.

### 6.1 Later integrations, independently gated — REQ-006, REQ-007, REQ-009

These are follow-ups, not authorization to implement future milestones with the local viewer.

- T019 [Plan:6.1] **Advanced folders:** only after the MVP4 File Operation Queue. Retain `src/mainview/state/folderComparisonStore.ts`, `src/mainview/components/CompareSummary.tsx` and current one-level behavior. Integrate `CC/src/views/FolderCompare.tsx` using queued bounded enumeration, filters, metadata/content rules, progress, cancellation, cycle/partial-result handling and `folder::compare_trees`. Add folder capture and read-only comparison against `.ccsnap` inventories. Drill into paired files. Never treat incomplete trees as identical. Then add folder actions, `CC/src/views/FolderMerge.tsx` and Sync with previewed plans, verified targets, explicit confirmation, conflict decisions, cancellation and partial-failure reporting via Tycho's queue, not CompareCraft's native executor.
- T020 [Plan:6.1] **Remote:** after local acceptance and MVP5 provider availability in `docs/ROADMAP.md`. Preserve provider, authority, opaque identity and version for each side. Resolve capabilities and bounded reads via Tycho's authenticated Rust provider; feed the same engine local/remote or remote/remote bytes, then bounded trees when recursion is ready. Don't treat URIs as local paths, store credentials in sessions or silently mirror remote folders. Start read-only, with cancellation, transfer limits and change/disconnect errors. Validate with a mock provider then a real supported host. VS Code Remote is not a Tycho transport.
- T021 [Plan:6.1] **Git and external tools:** keep Git behind ADR-007's built-in provider; use `CC/extensions/vscode/src/gitWorkflows.ts` as a reference for HEAD/index/revision diffs and conflict merges. Require separate explicit approval for staging or Git tool configuration; never load VS Code APIs. Integrate external Open With via `src-tauri/src/open_with.rs` and the approved process path in `src-tauri/src/toolbar_execution.rs` where applicable. No automatic install, shell execution, imported trust or arbitrary commands. External programs run only when explicitly requested; core workflows stay embedded.

### 6.2 Later: individual tab windows — REQ-010

- T027 [Plan:6.2] After whole-workbench handoff and Full editing pass, extend `src-tauri/src/compare_window.rs`, `src/mainview/state/fileComparisonStore.ts` and `CC/src/embedded/index.tsx` to transfer one tab by ID, preserving its parent and position. Add Move Tab to New Window / Return Tab first. Restore to the parent or recreate a docked workbench if absent. Resolve duplicate opens and folder-child updates by session ID. Keep one owner per tab and one quit review across all windows. Validate native dragging separately before enabling it.

### 7.1 Acceptance and documentation — REQ-001 through REQ-012

- T022 [Plan:7.1] Apply release checks to every slice. Track parity against `CC/docs/manual/desktop-and-vscode.md` and `CC/src/views/` by workflow, level, host capability and verified status. Update `docs/USER-MANUAL.md`, `docs/MANUAL-TESTING.md`, `docs/STATUS.md` and in-app help. Cover defaults, measured limits, fallback, platform evidence and changed command behavior. Distinguish comparison features from standalone installer, OS shell and CLI features. Don't claim parity based only on shared rendering.

## Validation and acceptance

- **Rust:** focused Cargo checks for `file_compare` and `folder_compare`, compare representative results with the pinned upstream fixtures. Cover exact vs rule equality, BOM/CRLF/final newline, non-BMP spans, empty files, wrong types, inaccessible/changed files and measured boundaries below/at/above each limit. Include dissimilar and repetitive files, huge single lines, binary insertions, quoted tables and incompatible image dimensions. Record peak memory, payload size and UI responsiveness; do not publish unmeasured limits.
- **Tycho:** run `bun run typecheck`, focused Vitest coverage alongside `tests/unit/folderComparison.test.ts` and `tests/unit/mainToolbarConfigHelpers.test.ts`, and focused `edge` Playwright checks in `tests/e2e/dual-pane-commands.spec.ts` and `tests/e2e/menu-palette-toolbar.spec.ts` with typed IPC fixtures. Verify both orientations, single pane, varying selections, active marks, menu keyboard access, focus restoration, stale completions, Help, cancellation and toolbar fit at 1536/960/720 px. Preserve folder truncation, refresh, content toggle, Hide identical, Copy newer and Exit.
- **Profiles and Full:** exercise `tests/unit/settingsStoreHelpers.test.ts`, `tests/unit/settingsSearchIndex.test.ts`, `tests/e2e/settings-search.spec.ts` and `tests/e2e/profile-management.spec.ts`. Check missing vs explicit preference across the Standard-to-Full transition, reset/import, dirty downgrade cancellation, no write via read-only commands, session isolation, stale saves and unapproved tool rejection. Verify Light does not fetch the workbench chunk and repeated mounts leave no listeners, theme changes or keyboard interception.
- **Windows:** verify all placement choices and a second monitor in native Tauri. Move repeatedly while browsing the main panes, check new comparisons reuse the intended window, then exercise detached X, main Quit, dirty Save/Discard/Cancel, failed save, handoff failure, stale events, profile switch, monitor removal and single-tab return. Verify no duplicate writers, lost edits, leftover windows or main geometry changes. Web-mode checks cover routing and focus only.
- **Compare controls:** cover both layouts and keymaps, Smart priority, fixed and remembered actions, explicit vs passive selections, same-name collisions, reversed focus, sorted same-pane pairs, stale marks, picker cancellation, new-tab success and partial failure. Verify session vs persisted memory across profile switch and restart; failures, background refresh and Exit do not overwrite it. Check pin order, icon labels, reset, zoom, overflow and accessible keyboard operation. Verify the actual compared paths and result, not just the tooltip.
- **Both builds:** run the affected CompareCraft Rust, UI, desktop and VS Code host checks and a packed-library consumer check before pinning. Build Tycho and exercise the packaged app with disposable files and no CompareCraft or VS Code installed. Confirm no startup reads, read-only files unchanged, bounded rendering, repeat open/close, unsupported mode recovery and unchanged thumbnail behavior. Record Linux, Windows, macOS and assistive-technology results separately; browser mocks do not prove native support.

## Requirement mapping

| ID | Requirement | Plan items | Expected evidence |
|---|---|---|---|
| REQ-001 | Shared engine and views, no install | 1.1, 2.1, 7.1 | T001-T004, T007, T022: locked builds and installed smoke |
| REQ-002 | Reuse Compare, Pane Action Bar and exact check | 1.2, 3.1, 7.1 | T005-T006, T010-T012, T022: control matrix |
| REQ-003 | Read-only text with CompareCraft defaults | 2.1, 3.1, 7.1 | T007-T012, T022: rule vs byte outcomes |
| REQ-004 | Bounds and explicit failures | 2.1, 3.1, 4.1, 7.1 | T007-T015, T022: limits and fallback |
| REQ-005 | Hex, tables, images and patches | 4.1, 7.1 | T013-T015, T022: shared views |
| REQ-006 | Folder behavior, safe edits, merge and sync | 5.1, 6.1, 7.1 | T018-T019, T022: queue and write gates |
| REQ-007 | Provider-backed remote comparisons | 6.1, 7.1 | T020, T022: cross-provider and disconnect checks |
| REQ-008 | Per-profile levels and automatic default | 1.1, 1.2, 7.1 | T003-T006, T022: settings and capability checks |
| REQ-009 | Full workbench, Git and external tools | 5.1, 6.1, 7.1 | T016-T021, T022: parity evidence |
| REQ-010 | Placement, reversible pop-out and later tab tear-off | 3.2, 6.2, 7.1 | T023-T027, T022: native handoff and exit checks |
| REQ-011 | Split or pinned group, defaults and two memory scopes | 1.2, 3.1, 7.1 | T028, T010-T011, T022: profile and toolbar matrix |
| REQ-012 | File pairing, mark/pick and new folder tabs | 3.1, 7.1 | T010, T029-T030, T022: ordered targets and navigation |
