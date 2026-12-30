# Tycho Status

- **[CompareCraft integration](PLANS/COMPARECRAFT-INTEGRATION.md)
  (December 29, 2026) — in progress:** The owner passed Omarchy's initial
  regression, read-only text viewer, profile controls, window handoff,
  hex, CSV/TSV, pictures, patches, Full workbench and central tab-close
  round, plus large text in Full. [Ordinary builds](DEVELOPMENT-TOOLS.md#comparecraft-engine)
  now use the published [v0.7.0](https://github.com/Antebios/comparecraft/releases/tag/v0.7.0)
  embedded archive and Rust at `0a9670b53d74` (T004). No separate checkout
  or installed CompareCraft is needed. Standard is recommended (T012).
  Full starts with Files and opens a closable CompareCraft tab on demand.
  Closing the final comparison removes the tab. The Activity Bar can reopen it;
  the [desktop UI](USER-MANUAL.md#desktop-tools) supports
  [selective save on close](USER-MANUAL.md#reviewing-unsaved-changes)
  and [Full text limits](USER-MANUAL.md#large-text-comparisons).
  The installed Omarchy build passed About, fresh-profile Standard, window
  handoff and explicit Full checks. A clean frozen build, typechecks,
  2 dependency, 1,073 Vitest, 50 Rust and 90 Chromium tests passed.
  Hosted [Tycho builds](CI_CD_PIPELINE.md#github-actions), outstanding
  owner checks and Windows/macOS acceptance remain open.

- **[Performance and scalability hardening](PLANS/PERFORMANCE-AND-SCALABILITY-HARDENING.md)
  (December 22, 2026) — COMPLETE:** The owner accepted all nine
  improvements on Omarchy and closed the workstream. The installed
  Omarchy binaries match the verified release and the launcher validates.
  Tree cursor movement no longer re-sorts the listing. All five views
  passed the 10K and 50K synthetic-entry checks; 10K Library references
  passed scoped selection and incremental refresh checks. Typecheck, build,
  1,063 Vitest tests, 309 Rust tests and 388 Chromium tests passed.
  [Regression checks](MANUAL-TESTING.md#workspace-and-workflow-checks)
  remain available for other platforms.

- **Large-folder startup (December 22, 2026; Omarchy):** The owner
  confirmed fast, fully painted launches with the updated installation.
  Two final launch scopes peaked at 334.4 and 289 MiB, down from 1.1–1.3 GiB
  with the first sorting fix alone. No new renderer crashes were recorded.
  The original hang restored `/lib` (6260 entries) and re-sorted the
  directory per row. The fix shares the listing, windows large List sections
  and gives the shell a paint opportunity before dismissing the splash.
  The release frontend in headless Chromium rendered 46 initial rows in
  the 6260-entry fixture and selected the last item with matching Preview.
  Typecheck, 1062 unit tests, 380 Chromium tests and Tauri release build
  passed. Vitest now resolves Solid's store and runtime together, so the
  standard `bun run test:ts` passed without extra Node conditions. Both
  installed binaries and the launcher were verified. Windows and macOS
  native retests remain open.

- **Explorer Home correction (December 22, 2026; Linux):** Native startup
  waits for the actual Home path. Changed locations discard stale children
  and superseded reads. Typecheck, 1059 Vitest tests, 378 headless Chromium
  tests and the release build passed. Installed on Omarchy and verified both
  binaries and the desktop launcher. [Native retest](MANUAL-TESTING.md#explorer-following)
  remains open. A separate WebKit renderer watchdog abort in the previous
  Tycho build at 18:37 CST is confirmed; its trigger and any relationship
  to Explorer remain unknown. No native screenshot session was used.

- **Library docking and panel visibility (December 22, 2026; Linux):**
  Library is a regular movable module. Browsing images keeps Preview active.
  [Panel visibility](USER-MANUAL.md#modules-and-docks) adds per-profile
  sidebar fitting, tucked indicators, Collect and membership diamond choices.
  This supersedes the temporary docks and Library strip below. Typecheck,
  1058 Vitest tests with the Solid conditions below, 376 headless Chromium
  tests and the Tauri release build passed. Verified both installed binaries
  and the Omarchy desktop entry. No native screenshot session; the Windows
  catalog test uses a fixture, not a real Windows environment.

- **Series 13 render parity (December 22, 2026; Linux):** implemented the
  [workspace comparison follow-up](PLANS/ADAPTIVE-DUAL-PANE-WORKSPACE.md#series-13-render-parity)
  and updated the user-local Omarchy installation. Verified the executable
  and Lua host against the final release and validated the desktop entry.
  `bun run typecheck`, `bun run tauri build --no-bundle`, 307 Rust tests,
  1056 Vitest tests with the Solid conditions below and 372 Chromium tests
  passed. Four reviewed Linux file-list snapshots changed. An earlier
  candidate was visually checked at 1536, 960 and 720 px. The final changes
  to Explorer, empty Library creation and narrow history navigation were
  covered by automated checks, not a second native visual acceptance pass.
  Do not use a nested `dbus-run-session` for screenshot validation on the
  live Hyprland desktop: test-session portal processes crashed on shutdown.
  The regular desktop portal stayed active. Windows, macOS, real-desktop
  and assistive-technology checks remain open.

- **Adaptive dual-pane workspace (December 22, 2026; Linux):**
  [ADR-031](DECISIONS.md#adr-031-adaptive-dual-pane-workspace-and-scoped-native-operations)
  and the [implementation plan](PLANS/ADAPTIVE-DUAL-PANE-WORKSPACE.md).
  A is the default fitting behavior. Both panes have reversible fitted
  columns and the 34 px Inspector's 5/4/2 groups at every visibility level.
  Retracted side docks open temporarily. Workspace v9 remembers the optional
  Library panel and selected Library per profile. Both panes and Search can
  gather references. Transfer cues, direct comparison exit, Settings jumps
  and toolbar draft previews, staged file/ZIP decisions, source-tab selection
  recall and temporary selection review are implemented.
  - **Open:** T017 live terminal pairing. Capability checks and paired-tab
    lifecycle are in place, but no built-in PTY has a verified two-way cwd
    and idle-state adapter. Linking remains unavailable with an explanation.
    No input injection or command-output parsing. [Manual acceptance](MANUAL-TESTING.md#adaptive-workspace-acceptance)
    remains open, including Windows, real Omarchy and conventional Linux
    desktops, macOS, and assistive technology.
  - **Automated:** `bun run typecheck`, `bun run tauri build --no-bundle`,
    Cargo 307 passed, and Chromium 364/364 using the existing `edge` project
    with `PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium`. Reviewed and refreshed
    four Linux lister captures; no Windows snapshots changed. Vitest passed
    1056/1056 with `NODE_OPTIONS='--conditions=browser --conditions=development' bun run test:ts`.
    Without those conditions the two previously documented Lua store suites
    still fail at Solid `registerGraph` import. Clippy reports only the existing
    `window_platform.rs` needless return. Vite reports a large bundle warning.
  - **Linux release smoke:** isolated Xvfb, WebKitGTK and Tauri with real
    disposable files. Verified both Expanded Inspector rails, Library,
    temporary text preview, cancel before writes, Skip/Keep Both copies,
    verified source selection recall and mixed ZIP Replace/Skip. Checked
    resulting file contents. This is not real compositor acceptance.

- Alpha UX acceptance (December 21, 2026; owner report): Windows and
  Omarchy/Linux each passed all 32 top-level manual checks across Render
  Parity, R15 and R22, including
  [Ctrl+J with terminal focus](MANUAL-TESTING.md#alpha-ux-render-parity)
  and [Exit comparison](MANUAL-TESTING.md#alpha-ux-r22-pane-action-bar).
  Both follow-ups have browser regression coverage. Only R16 and R18
  remain deferred in the [Alpha UX Review](PLANS/ALPHA-UX-REVIEW.md).

- Alpha UX R22 Pane Action Bar implemented (November 26, 2026; Linux):
  - **What changed.** A toolbar between split panes, under ADR-027's Pane
    Action Bar amendment ([PANE-ACTION-BAR](PLANS/PANE-ACTION-BAR.md)):
    - absolute-direction Copy and Move →/←, Swap, Mirror, Compare Folders,
      Compare Files, Select Same Names, and Synchronize (greyed until MVP4);
    - Compare Folders marks different, left-only, and right-only rows in
      both panes. Its summary offers content comparison, Hide identical,
      Copy newer, Select differences, and Cancel, and the status bar shows
      the count;
    - **Settings → Pane Action Bar**, with the Main Toolbar's editor, now
      shared by both toolbars;
    - executables gain **Launch: Open and keep running** (detached) and
      six two-pane template variables. Approvals are per toolbar and launch
      mode, and existing approvals migrate.
  - **Status.** R22 is **In progress (acceptance)**. The owner passes the
    [checks](MANUAL-TESTING.md#alpha-ux-r22-pane-action-bar) on Windows and
    Linux, including a detached Beyond Compare or Meld launch.
  - **Validation (Linux):**
    - typecheck and the production build pass;
    - Rust 292/292 and solid-tree 149/149, with clippy showing only the
      known `needless_return` in `window_platform.rs`;
    - Vitest 1016/1016 (only the known Lua store suites fail at import);
    - Playwright on Chromium 332/336 (only the four Edge/win32 visual
      baselines differ).

- Alpha UX R15 keybinding service implemented (November 26, 2026; Linux):
  - **What changed.** One service dispatches every shortcut by context
    ([ADR-030](DECISIONS.md#adr-030-one-keybinding-service-dispatches-commands-by-context)):
    - the VS Code keymap (default) and an optional Commander keymap, as
      data, following the tables in
      [KEYBINDING-SERVICE](PLANS/KEYBINDING-SERVICE.md);
    - `Ctrl+B`, `Ctrl+J`, and `F5` work. Text fields and the Terminal keep
      their own keys, AltGr characters no longer reach the Hotlist, and
      webview reload, find, and Downloads keys are consumed;
    - type-ahead follows keyboard focus as well as the pointer;
    - Commander: amber marks, "N marked" footers, cursor-only arrows, the
      F-key commands, and a function-key bar with a Shift layer;
    - **Settings → Keyboard** and a Keyboard Shortcuts dialog that records,
      removes, and resets shortcuts per profile, with conflicts and
      platform warnings.
  - **Owner checkpoint.** The owner was unavailable and delegated the keymap
    tables; they were adopted for review before commit.
  - **Status.** R15 is **In progress (acceptance)**. The owner passes the
    [checks](MANUAL-TESTING.md#alpha-ux-r15-keybinding-service) on Linux and
    Windows. R22 is next.
  - **Validation (Linux):**
    - typecheck passes;
    - Vitest 1009/1009 (only the known Lua store suites fail at import);
    - Playwright on Chromium 324/328 (only the four Edge/win32 visual
      baselines differ).

- Alpha UX render parity implemented (November 26, 2026; Linux):
  - **What changed.** All ten
    [Render Parity](PLANS/ALPHA-UX-REVIEW.md#render-parity) items:
    - **G1:** a title-bar Command Center with the focused folder, its
      parent (`~` for the home folder on Linux and macOS), and `Ctrl+P`;
      the title bar is 30 px.
    - **G2:** pressed dock toggles that run their commands; Layout last.
    - **G3:** an amber approval dot on **Open in VS Code**. Rust's
      `vscode_status` replaces `detect_vscode`.
    - **G4:** leading breadcrumbs collapse into `…` with a **Parent
      folders** menu.
    - **G5:** a 33 px path row and a 24 px pane footer.
    - **G6:** a global status bar: profile and file operations on the left,
      **Go to…** and an Activity History bell on the right.
    - **G7:** **Go → Focus Other Pane**.
    - **G8:** a Copy To/Move To form with sources, total size, conflict
      choice, Tab completion, and a disabled **Queue (MVP4)**.
    - **R21a:** a needs-action dot on the Manage gear.
    - **R21b:** **Themes ▸** pickers with live preview.
  - **Status.** Every item is **In progress (acceptance)**. The owner
    passes the [checklist](MANUAL-TESTING.md#alpha-ux-render-parity) on
    Linux and Windows.
  - **Windows follow-up.** G1 and G5 change the chrome heights, so refresh
    the four Edge/win32 `lister-sections` visual baselines on Windows.
  - **Validation (Linux):**
    - typecheck and the production build pass;
    - Vitest 892/892 (only the known Lua store suites fail at import);
    - Playwright on Chromium 316/320 (only the four Edge/win32 visual
      baselines differ);
    - Rust `developer_tools` tests pass, and clippy reports only the existing
      `needless_return` in `window_platform.rs`.

- Alpha UX delivery tracking (November 26, 2026; Linux):
  - **Status reconciliation.** Code at `28f88c7` matches the docs:
    - R1–R14, R17, R19, R20, and the R21 Manage menu are **Done** (accepted
      on Windows and Linux).
    - R22 is **In progress**: its ADR-027 amendment is recorded.
    - R15 is **To do**.
    - R16 and R18 are **Deferred**.
  - **Render parity.** Comparing the
    [render series](renderings/12-Alpha-UX-Review/) with the shipped UI
    found ten remaining items. The review's
    [Render Parity](PLANS/ALPHA-UX-REVIEW.md#render-parity) section tracks
    them:
    - G1–G8: Command Center, pressed toggles, approval dot, breadcrumb
      collapse, chrome heights, status bar, Go menu, and Copy dialog;
    - the R21 gear dot and theme pickers.
  - **Display-only shortcuts.** `Ctrl+B`, `Ctrl+J`, and `F5` appear in menus,
    tooltips, and the User Manual, but no handler exists. R15 fixes them.
  - **Owner decisions:**
    - The [Alpha UX Review](PLANS/ALPHA-UX-REVIEW.md) is the delivery
      tracker. It stays open until everything is delivered, including R16
      and R18.
    - [ADR-030](DECISIONS.md#adr-030-one-keybinding-service-dispatches-commands-by-context)
      is decided with an Unreleased Keymap Amendment: any shortcut may
      change after the owner approves the proposed tables.
    - The order is Render Parity, then R15, then R22.
    - R22's three open questions are answered: the bar is on by default,
      Copy To… and Move To… stay on the toolbar, and Compare Folders is one
      level.
    - The Pane Controller and Folder Sizes, Dates, and Activity Groups plans
      are retired (see [HISTORY](HISTORY.md)).
  - **Test tooling.** Vitest workers now run with `--no-webstorage` on Node
    25 and later. Before this, Node 26's built-in Web Storage hid happy-dom's
    `localStorage`, and a Go to Anything storage test failed.
  - **Validation:**
    - typecheck passes;
    - Vitest 873/873 (only the known Lua store suites fail at import).

- Windows manual acceptance (November 6, 2026; owner report):
  **Explorer Following**, **Saved Tab Groups**, and **Startup Splash Screen**
  initially passed. Explorer Following was subsequently reopened after the
  owner reported new-tab navigation failing to follow in both panes. The
  shared tree reveal now observes focused-tab identity, path, source and
  catalog changes, covering state-only creation/activation/restore routes
  as well as explicit navigation. A stale secondary-tab highlight was
  reproduced and fixed. On November 7 the owner passed the expanded desktop
  matrix except Libraries breadcrumb following: the pane navigated to Users
  while Documents remained highlighted. The owner chose an ADR-022 exception:
  leaving Libraries roots switches that tab's persisted source to a containing,
  visible This PC drive. Both panes share this handoff; Windows breadcrumb
  trailing separators now match exact tree paths. Automated validation:
  66/66 affected Edge tests, 40/40 helper unit tests, typecheck and production
  build pass. On November 8 the owner confirmed the Libraries fix works;
  the remaining desktop retest passed and Explorer Following is closed on Windows.
  Saved Tab Groups and Startup Splash Screen remain closed on Windows;
  the splash result reconfirms prior acceptance. Separate macOS gates remain open; see
  [Manual Testing](MANUAL-TESTING.md).

- Alpha UX P2 (November 5, 2026; Linux): the owner decided every remaining
  [Alpha UX Review](PLANS/ALPHA-UX-REVIEW.md) item. R20, R17, R19, R15, and R22
  are adopted; R16 and R18 are deferred to MVP3/MVP4; new tabs keep
  **Sections**; no-admin distribution is decided at release time.
  - **R20 Pane Controller (implemented; plan retired November 26):** both
    panes now share navigation, the path editor, Tree view keys, the key
    dispatcher, and the path-row component under `components/views/pane/`.
    Where the copies disagreed, one rule now applies: `Shift+Delete` opens
    **Delete Permanently** in both panes; `Ctrl+L` ignores Shift and Alt
    (so it no longer collides with a Hotlist `Ctrl+Alt+L`); and clicks on
    the nav buttons never start path edit.
  - **R17 + R19 Folder Sizes, Dates, and Activity Groups (implemented;
    plan retired November 26):**
    - **Calculate Folder Sizes** (View → File View, the palette, and the
      folder context menu) fills the Size column on demand.
    - **Settings → File Lister → Date format** offers Locale, ISO, and
      Relative.
    - The Activity Bar groups its icons by dock.
  - **R22 [Pane Action Bar](PLANS/PANE-ACTION-BAR.md):** the ADR-027 Pane
    Action Bar amendment is recorded; implementation is next.
  - **R15 [Keybinding Service](PLANS/KEYBINDING-SERVICE.md):** ADR-030 is
    proposed and awaits the owner before any code.
  - Validation on Linux:
    - typecheck and the production build;
    - Vitest 860/860 (only the known Lua store suites fail at import);
    - Playwright on Chromium 256/260 (only the four Edge/win32 baselines
      differ);
    - the native WebKitGTK harness on an R20 release build: `t02` 42/42,
      `t06` 19/19, `t05` 11/11.

  Windows manual passes for R20, R17, and R19 passed November 6, 2026
  (owner report); the Edge/win32 baselines passed with 44/44 tests.
  The Shift+Delete disposable-file check also passed; see
  [MANUAL-TESTING.md](MANUAL-TESTING.md).

  - Owner feedback (November 6, Linux): §C, §D, and §E passed.
    - `Ctrl+L` now works from anywhere outside a text field, terminal, or
      dialog.
    - The Back, Forward, Up, and Refresh buttons show a pressed state.
    - Details and Preview now follow the secondary pane's selection.
    - A new **Folder sizes** setting offers On request, When selected, and
      When selected or hovered.
    - §E passed. The Search filters now reflow in a narrow side bar.
    - A new **Dock tab labels** setting (Automatic by default) shows
      Secondary and Panel tabs as icons when the names do not fit.
    - Tabs that still do not fit now move to a VS Code-style `…` More
      dropdown instead of scroll arrows.
    - All passed on Linux.

    Vitest 868/868 and Playwright 265/269 pass (only the Edge/win32
    baselines differ).

- Linux Regression (October 28, 2026; Omarchy/Hyprland 0.56.2, WebKitGTK
  2.54.1): the automated and unattended native phases of the
  Linux Regression work effort are complete;
  the owner's manual packet remains. Rust 284/284, solid-tree 149/149,
  Vitest 833/833 (only the known Lua store suites fail at import),
  TypeScript, production build, and Playwright on Chromium 251/255 (only
  the four Edge/win32 visual baselines differ) pass. A new optional
  [Linux Native Harness](../scripts/linux-native-harness/README.md) drives
  the release binary on WebKitGTK through `tauri-driver`. It recorded
  automated Linux passes for marquee selection, external filesystem
  refresh, saved tab groups (including a real restart), thumbnails, Alpha
  UX P0 and P1, the toolbar Phase 4 release-app matrix, Lua process access,
  splash event order and reduced motion, and Omarchy live switching. Four
  defects were found and fixed with tests:
  - a fresh Linux profile bounced from `/` to Home with a "no longer
    available" toast;
  - the path row disappeared at `/`;
  - a Lua `ProcessRun` with a missing executable or invalid cwd revoked the
    provider instead of returning a typed failure;
  - Omarchy sync did not work with Omarchy's new `$XDG_STATE_HOME` location
    and named-color `colors.toml` schema.

  On October 30 all nine owner manual packet items passed, including Hyprland
  window geometry with a real mouse. The automated geometry failure
  (Finding 5) was a harness artifact. **The Linux regression is closed:**
  every Alpha UX P0/P1 group, marquee selection, saved tab groups,
  thumbnails, external refresh, splash, toolbar Phase 4, and Lua process
  access are accepted on Linux. The Marquee Selection and Path Row And
  Manage Menu plans were retired. Follow-up fixes the same day: the Main
  Toolbar template preview now uses the current platform's sample paths, and
  the Settings window's default size scales with the main window, while the
  Main Toolbar editor no longer overflows horizontally.

- Platform Title Bars (October 16, 2026; accepted): Alpha UX R14 is
  implemented. Linux reports Hyprland/Sway compositor state from Rust and
  provides a persisted **Settings → Main Toolbar → Window controls**
  Auto/Show/Hide option; Windows behavior is unchanged. The macOS-specific
  config enables native traffic lights with an overlay title bar and reserves
  header space. Typecheck, production build, 59 focused unit tests, 43 Edge
  lister/settings tests, two Rust detector tests, and config JSON validation
  pass. The owner accepted Windows, Linux/Hyprland, and macOS behavior October
  16, and the manual acceptance checklist is complete. R14 is closed. See
  Platform Title Bars.

- Go to Anything (October 16, 2026; accepted): Alpha UX R8 is implemented and
  closed. ADR-029 defines the
  unified quick-open/command overlay, data sources and ranking, query prefixes,
  local profile-scoped frecency, privacy boundary, and keyboard behavior.
  **Settings → General → Go to Anything** saves the `@` source selection per
  profile, defaulting Favorites, Libraries, and saved tab groups to enabled.
  The unified overlay now reads both panes' tabs, Favorites, Recent, Places,
  Libraries, and saved groups; supports command mode, `@` filtering, path
  completion, Search hand-off, pane/tab modifiers, per-profile local visit
  history, and Command Center, Go-menu, `Ctrl+P`, and `Ctrl+Shift+P` entry
  points. Typecheck, 98 focused unit tests, production build, and 129 affected
  Edge E2E tests pass, including Favorite search/activation, path completion,
  and Ctrl+P while the terminal is focused. The owner confirmed the terminal
  shortcut behavior and accepted R8 on October 16. See
  Go to Anything.

- Layout Popover (October 16, 2026; Windows): Alpha UX R7 is implemented;
  typecheck, production build, unit tests, and all 248 Edge E2E tests pass.
  The workspace display row is hidden by default for fresh profiles, while
  its settings remain available in the title-bar Layout popover and View menu.
  Split orientation is a segmented
  control at the end of the main toolbar, and Settings can place the main
  toolbar in a compact title-bar layout. `Ctrl+Alt+B` toggles the Secondary
  side bar. The owner accepted the Windows manual checklist October 16; Linux
  validation remains.
  See Layout Popover.

- Developer Toolbar (October 15, 2026; Windows): Alpha UX R10 is
  implemented. Fresh profiles get New Folder, New File | Copy To, Move To |
  Terminal Here, Open in VS Code | Rename, Delete | Split control, Swap Panes;
  stored toolbars are unchanged. Terminal Here opens a terminal in the
  focused folder. Open in VS Code is hidden unless Rust detects VS Code, asks
  once for local approval showing the exact program, and launches detached
  under the new ADR-027 Detached Launch Amendment. TypeScript, the build, 807
  unit tests (only the known Lua store suites fail), 232 Rust tests, clippy,
  and all 245 Edge E2E tests pass. See
  Developer Toolbar. The owner's Windows manual
  pass succeeded; a Linux pass (detection of `code` on `PATH`) remains.

- Dual-Pane Commands (October 15–16, 2026; Windows): Alpha UX R9 is
  implemented. **Edit → Copy To... / Move To...** default to the other
  pane's folder and reuse the paste pipeline (conflicts, undo). **View →
  Layout** adds Swap Panes, Mirror Folder to Other Pane, and Focus Other Pane
  (`Ctrl+Shift+O`). Pane footers show item and selection counts, selected
  size, and free space from a new validated, cached Rust `get_volume_space`
  command; the status bar now defaults to activity and the active profile.
  TypeScript, the build, 806 unit tests (only the known Lua store suites
  fail), 230 Rust tests, clippy, and all 242 Edge E2E tests pass. See
  Dual-Pane Commands. The owner's Windows
  manual pass succeeded October 16; Linux validation remains.

- Breadcrumb Navigation (October 15, 2026; Windows): Alpha UX R11 is
  implemented in both panes. Chevrons replace the `/` separators; each opens
  a filterable list of that folder's subfolders with the next crumb
  preselected (`Alt+↓` on a crumb or chevron, or from the file list for the
  current folder). `Tab`/`Shift+Tab` complete and cycle
  folder names in the path field, and UNC shares show as one root crumb.
  The breadcrumb context menu can also add or remove that folder from
  Quick Access/Favorites. The owner accepted this pin/unpin addition on
  Windows October 16; typecheck and all 12 focused Edge path-row tests pass,
  including persistence and split-pane coverage.
  TypeScript, the build, 806 unit tests (only the known Lua store suites
  fail), and all 237 Edge E2E tests pass; four lister layout baselines were
  refreshed. See Breadcrumb Navigation.
  The owner's Windows manual pass succeeded; a Linux pass remains.

- Settings Search (October 15, 2026; Windows): Alpha UX R13 is
  implemented. **Search settings** now matches individual settings by label
  or keyword, keeps the matching categories in the rail, and lists results;
  choosing one opens its category, scrolls to the setting, and outlines it
  briefly. An E2E drift test checks every indexed label still renders.
  TypeScript, the build, 798 unit tests (only the known Lua store suites
  fail), and all 231 Edge E2E tests pass. See
  Settings Search. The owner's Windows manual
  pass succeeded; a Linux pass remains. Breadcrumb Navigation (R11) is
  next.

- Alpha UX P1 started; Selection Tools (October 14, 2026; Windows): R7–R14
  are adopted with plans under `docs/PLANS/`. R12 is implemented: the
  Selection menu gains **Invert Selection**, **Select Same Extension**, and
  **Select by Pattern...** (`;`-separated, case-insensitive globs, optional
  add-to-selection), acting on the focused pane in both panes. TypeScript,
  the build, 793 unit tests (only the known Lua store suites fail), and all
  228 Edge E2E tests pass, and the owner's Windows manual pass succeeded.
  See Selection Tools. A Linux pass remains;
  Settings Search (R13) is next.

- Delete dialog readability (October 14, 2026; Windows): the warning line and
  **Delete** button no longer draw text in the theme's error red, which was
  hard to read on dark themes. Red stays as the accent (left bar, border,
  tint) and the text uses the theme foreground. The file-operations Edge
  suite passes.

- Alpha UX P0 complete on Windows (October 14, 2026): the owner's manual
  pass in the Windows desktop build succeeded for every P0 group — First-Run
  Defaults, Keyboard Basics, and Menu Availability And Go (Path Row And
  Manage Menu was accepted October 13). A follow-up gave Tree view its own
  keyboard cursor, so `Ctrl+↑/↓` no longer moves the selection there,
  including on nested rows; all 225 Edge E2E tests, Vitest, and the build
  pass, and the owner's Windows manual pass of it also succeeded. The Windows
  P0 work effort is done; only Linux verification of the four groups
  remains.

- Keyboard Basics and Menu Availability And Go (October 14, 2026; Windows):
  Alpha UX R6 and R4 are implemented, completing every P0 group on Windows.
  Both panes share a pure keyboard model: `Enter` opens files and folders,
  `Backspace`/`Alt+↑` go to the parent (the folder just left becomes the
  cursor), `Alt+←/→` move through history, `PageUp`/`PageDown` page, `Shift`
  extends and `Ctrl` moves an outlined cursor without selecting,
  `Ctrl+Space` toggles, and `Ctrl+Tab` follows the focused pane. The path row
  has icon Back, Forward, Up, and Refresh buttons. Menus keep unavailable
  commands visible, greyed, and skipped, and the Go menu offers Back,
  Forward, Up, Home, Go to Path, Recent, and Favorites for the focused pane.
  TypeScript, the build, all 785 unit tests (only the known Lua store suites
  fail), and all 223 Edge E2E tests pass; four lister layout baselines were
  refreshed. See Keyboard Basics and
  Menu Availability And Go. Manual
  desktop and Linux passes are pending.

- First-Run Defaults (October 13, 2026; Windows): Alpha UX R1–R3 are
  implemented per First-Run Defaults. The main
  window opens centered at about 80% of the monitor work area on first run,
  then restores its size, position, and maximized state (app-owned Rust,
  off-monitor fallback, 720 × 480 minimum). Fresh profiles use the VS Code
  layout: Explorer and Search on the left, Secondary and bottom panels
  collapsed, so no shell starts until the Terminal is first shown; new
  `` Ctrl+` `` toggles the Terminal. Side docks narrow, then hide, to keep
  the center at least 420 px. The Git module and status segment are hidden
  by default. TypeScript, the build, all 774 unit tests (only the known Lua
  store suites fail; the old `help` expectations are now fixed), 226 Rust
  library tests, strict Clippy, and all 215 Edge E2E tests pass; four lister
  layout baselines were refreshed. A manual desktop pass and Linux
  verification are pending.

- Alpha UX P0 adoption and Path Row And Manage Menu (October 13, 2026;
  Windows): the owner adopted every P0 recommendation of the
  [Alpha UX Review](PLANS/ALPHA-UX-REVIEW.md), split into four group plans.
  The first group, Path Row And Manage Menu (plan retired October 30, 2026)
  (R5 + R21), is implemented: the text **Copy Path**/**Edit Path** buttons and
  their setting are gone; `Ctrl+L` now works in the secondary pane too; the
  path row has a Copy Path/Copy as Name/Edit Path context menu and a
  hover/focus copy icon; **Edit → Copy Path** with nothing selected copies the
  focused pane's folder; every copy route reports through a toast; the gear is
  the last Activity Bar item and opens a keyboard-navigable **Manage** menu in
  place of the Pane display popover; and `Ctrl+,`, previously advertised but
  unbound, opens Settings. TypeScript, the production build, new unit and
  E2E coverage, and all 212 Edge E2E tests pass after three intentionally
  changed lister layout baselines were refreshed; the known
  `settingsStoreHelpers` `help` expectations and Lua store suites still fail.
  A follow-up fixed empty-space clicks not focusing a pane (so `Ctrl+L`
  targeted the previous pane); all 213 Edge E2E tests pass, and a
  user-observed manual pass in the Windows desktop build succeeded, so the
  group is **accepted on Windows**. Linux verification is pending. The other
  three P0 groups are planned but not started:
  First-Run Defaults,
  Keyboard Basics, then
  Menu Availability And Go.

- Thumbnail view (October 12, 2026; Windows): a fifth per-tab File Lister
  mode (**Thumbs** button, **File Lister: Thumbnail View** command) shows
  Rust-decoded image previews for PNG, JPEG, GIF, WebP, BMP, ICO, and SVG, with
  themed icons for everything else, lazy viewport loading, four concurrent
  requests, a session LRU cache, and a profile-persisted 64–256 px footer size
  slider in both panes (ADR-028). New Rust, Vitest, and Edge coverage pass;
  strict Clippy (lib and bins), the production build, and all 202 Edge E2E
  tests pass, and three layout screenshot baselines were refreshed for the
  added button. Pre-existing unrelated failures remain: four
  `settingsStoreHelpers` expectations missing the `help` Activity Bar module,
  the `packagedLuaStore`/`personalLuaStore` suites, the
  `lua_host_protocol` process-run test, and an unused import in
  `tests/lua_host_supervisor.rs`. The View → File View menu also offers
  **Thumbnail View**. A user-observed manual pass in the Windows desktop
  build succeeded; the feature is complete.

- Marquee selection versus file drag (October 6, 2026; Windows): table views
  start file drags only from the icon/name; other cells, trailing whitespace,
  and empty space draw a selection rectangle with Shift-add, Ctrl/Cmd-toggle,
  and edge autoscroll in both panes. Icon/Grid tiles still drag and their gaps
  select. **Start file drags from anywhere on a row** restores legacy row
  drags. TypeScript, the production build, new unit/E2E coverage, and the
  full Edge suite (one unrelated timing flake) pass on Windows, and a
  user-observed manual pass in the Windows desktop build succeeded. **Linux
  verification is pending** — see
  Marquee Selection (plan retired October 30, 2026).

- In-app Help Phases 1A through 2 (September 24, 2026): **Help → User Manual**
  opens the publishable `docs/USER-MANUAL.md` source as a searchable,
  keyboard-contained dialog. A pure topic/search model and shared Solid
  renderer supports contextual and docked Help surfaces. Raw HTML is
  discarded, rendered output is sanitized, and Markdown links are inert;
  app-owned references are explicit controls backed by a curated registry.
  Native URL authority is scoped to the exact official Lua 5.4 manual URL.
  Every rendered popup except the User Manual itself now uses one shared Help
  control to deep-link to relevant guidance, preserve parent state and drafts,
  contain nested Escape, and restore focus. Help is also a Secondary-docked
  module that can move to Primary or Bottom and persists through reload. The
  focused Help, panel, and Activity Bar suites pass 58 tests; 13 deterministic
  popup Help workflows, all 118 affected Edge workflows, TypeScript, the
  production build, diagnostics, and `git diff --check` pass. Native
  external-reference activation was not manually exercised because it opens a
  visible system browser. The Help delivery workstream is complete with no
  remaining implementation follow-up.
- Lua-first extension foundation (September 10, 2026): implementation has
  started under ADR-026. The new cross-platform `tycho-lua-host` binary embeds
  vendored Lua 5.4 outside `tycho-tauri.exe` and exposes a versioned, bounded
  JSON-lines proof protocol. A fresh safe-library-only sandbox removes
  filesystem, process, module, debug, and code-loading globals; request/script
  size, memory, and instruction budgets are enforced. Seven unit tests and two
  real-process tests pass, covering negotiation, stale sessions, malformed and
  oversized recovery, scalar evaluation, unsupported results, dangerous
  globals, infinite loops, memory exhaustion, sanitized errors, recovery, and
  clean shutdown. A Rust-owned lazy supervisor now negotiates sessions, applies
  bounded response/shutdown deadlines, sanitizes transport failures, reaps
  failed children, and restarts a terminated helper with a fresh session. The
  initial versioned contracts define validated plugin/contribution identities,
  explicit capability requests/grants, and generation-owned command/toolbar
  registrations without granting any runtime authority. Toolbar schema version
  1 now defines recursive command, executable, plugin-command, menu, and
  separator items with globally unique IDs, a 256-item cap, and a three-level
  menu limit. Its typed template parser supports scalar fallbacks, escaped
  delimiters, and whole-argument-only list expansion without executing a
  process. Three capability/contribution contract tests, six toolbar contract
  tests, and two supervisor process tests pass. The standalone test-only process
  probe adds two passing integration tests for direct argv/cwd fidelity and
  bounded child kill/reap behavior. ADR-027 selects one migrated application toolbar,
  Rust-owned direct process execution, bounded output, and local non-exportable
  executable trust. Phase 0 is complete and strict focused Clippy is clean.
  Phase 1 is also complete: legacy flat settings migrate once into the
  profile-owned schema-v1 tree, pure immutable edits preserve its constraints,
  and Settings now provides recursive structure editing, action configuration,
  executable selection, live validation and synthetic template preview,
  duplicate, JSON import/export, and reset. Phase 2 is complete: the toolbar
  renders recursive app-owned menus, separators, nested submenus, and measured
  responsive overflow; routes Tycho actions through the central command registry;
  preserves command predicates; and provides menu roles, disabled reasons,
  keyboard traversal, and focus return. Focused validation passes 78 frontend
  model/settings/profile tests and 11 deterministic Edge workflows;
  TypeScript, all 703 frontend tests, 149 `solid-tree` tests, 201 Rust tests,
  strict Clippy, all 172 deterministic Edge workflows, the production web build,
  and full MSI/NSIS packaging also pass. Phase 3 is complete: Rust now resolves
  current-platform executable mappings, canonicalizes submitted pane/selection
  paths, expands scalar/list templates, verifies local profile/item approval,
  and launches direct executable-plus-argv processes with bounded output,
  timeout, cancellation, typed outcomes, and Windows Job Object or Unix process-
  group containment. Profile import, duplication, rename, and deletion do not
  carry executable trust. Settings makes the consent step explicit with an
  inline local-approval notice and an **Apply and Approve Executable** primary
  action; approval is remembered only for that profile, toolbar item, and
  canonical executable identity. The Phase 3 baseline passes TypeScript, 706 frontend
  tests, 149 `solid-tree` tests, 180 Rust library tests plus all integration
  binaries, strict Clippy, 176 deterministic Edge workflows, the production web
  build, and full MSI/NSIS packaging. Phase 4 persistence and hardening is in
  progress: schema-v1 restart restoration, profile isolation/switching,
  export/import normalization, malformed-data recovery, imported approval
  stripping, and the visible missing current-platform executable fallback now
  have unit or deterministic Edge coverage. Nested keyboard traversal, focus
  return, narrow measured overflow, and 256-item containment/final-item access
  are also covered. The focused Phase 4 slice passed 9 helper tests, 14 Edge
  workflows, and the 2-test portable direct-process harness on Linux. The
  Windows production process boundary now has 11 passing focused tests through
  the real private runner, covering disposable-helper argv/cwd and minimal
  environment fidelity, separate bounded streams, non-zero exit, timeout,
  asynchronous cancellation, and Job Object descendant termination; the raw
  portable spike remains 2/2. Three focused Edge scenarios pass full-depth
  semantics and overflow acceptance. Five traced 256-item openings measured
  123.2, 123.3, 152.8, 142.7, and 118.3 ms (median 123.3 ms) without a
  functional stall. On September 25, a user-observed Windows Narrator pass
  covered three menu depths, disabled reason, separator skip, keyboard
  traversal, and focus return. The Windows release executable also completed
  disposable-helper dispatch, non-zero exit, oversized discarded output,
  timeout, cancellation, and observed Job Object descendant cleanup; its
  argv/cwd/list file observation was interrupted and remains open. The Linux
  release-app matrix has not run. **Phase 4 requires recorded passing Windows
  and Linux native matrices; macOS helper/VoiceOver results instead block an
  MVP3 macOS release under ADR-027 and the roadmap.** Toolbar actions inherit
  the environment and discard output; capture/minimal-environment test results
  are separate runner/Lua evidence. A September 29 Windows release-app retry
  restored a Temp tab with 10,553 entries and remained in Loading; no argv
  observation was produced. The user also reported an Out of Memory page in
  another browser, with no matching Tycho crash event; causality is unknown.
  Both isolated app windows were closed. The full 21-test toolbar Edge suite,
  11 focused runner tests, 2 direct-process tests, TypeScript, strict Rust
  library Clippy, and no-bundle release build passed, but neither the Windows
  argv nor Linux native gate is closed. Phase 5 Lua
  contributions are complete: personal `init.lua` commands load lazily only
  after explicit local enablement, use the isolated helper's bounded protocol,
  publish validated metadata through the broker, invoke through opaque callback
  IDs, and revoke on disable. Versioned `tycho.commands.register` and
  command-linked `tycho.toolbar.register` metadata are brokered. Command
  `visible(context)` and `enabled(context)` callbacks are batched through the
  helper and cached fail-closed in the frontend against a path-free snapshot of
  revision, selection count, focused pane, split visibility, workspace profile
  name, and transient modifier keys, with derived selection and target-pane
  booleans. The helper now
  retains one sandbox per plugin ID and scopes callback invocation/predicate
  evaluation to that ID, so package and personal generations can coexist. A
  strict local `tycho-plugin.json` foundation accepts only API v1 identities,
  safe relative `.lua` entrypoints, and command/toolbar registration requests.
  Explicit local enablement persists outside workspace profiles, loads the
  package under its manifest identity, and revokes its brokered commands on
  disable; it has no VSIX execution path. Personal
  `init.lua` now has one explicit, invocation-only UI capability:
  `tycho.ui.notify(message, level?)` returns up to eight validated, 512-byte,
  single-line notification effects to Rust, which emits a typed frontend event
  rendered through Tycho's toast queue. It accepts only `info`, `success`,
  `warning`, or `error`, is unavailable to package manifests, and fails from
  load or predicate callbacks. Personal and packaged Lua may request
  `ProcessRun`; Rust requires local, plugin-scoped approval for the exact
  capability set before loading. Invocation-only `tycho.process.run` uses an
  absolute executable plus argv, optional absolute working directory, minimal
  environment, bounded timeout/output, and contained cancellation. It permits
  at most eight calls and five minutes total per invocation, never uses shell
  parsing or `PATH`, and never replays a failed command. Settings exposes
  explicit Allow/Revoke controls and cancellable running status. Revocation or
  helper failure immediately removes live contributions; a fresh helper starts
  only on a later explicit operation. No filesystem, network, workspace, or
  generic IPC access is exposed. Personal command callbacks also receive the
  existing path-free `SelectionRead` snapshot only when invoked: revision,
  selection count, focused pane, split visibility, workspace profile name, and
  transient modifier keys. Package callbacks do not
  receive it. A
  user-selected package folder is staged with only its manifest and declared
  entrypoint, rejecting symlinks, and the Settings Extensions panel lists,
  enables, reloads, and removes installed packages. Only packages enabled by a
  prior explicit local decision restore into a fresh runtime. A bounded,
  non-starting periodic helper-health check revokes stale personal and package
  contributions after termination. Package settings
  updates use staged replacement, and loaded package commands are discoverable
  in the profile-owned toolbar editor. A failed package restore stays unloaded
  without blocking healthy packages. Settings now provides a separate personal
  `init.lua` reload action that replaces the live broker generation without
  enabling a disabled script. Broader toolbar placement and executable VSIX
  compatibility remain open. Load
  and invocation requests use unique IDs, while frontend
  initialization and command failures are contained with generic user-facing
  status. A replacement helper session revokes stale personal commands before
  their next invocation. The profile-owned toolbar editor discovers loaded
  personal commands while preserving arbitrary imported plugin IDs. The
  toolbar icon picker can optionally lazy-load the active product theme's full
  compatible icon catalogs; stored `raw.<set>.<name>` references remain
  profile-portable and fall back safely when unavailable. Settings also embeds
  a local-only personal `init.lua` editor with path-free context-variable
  insertion, bounded UTF-8 reads/writes, staged replacement, retained unsaved
  drafts, explicit load failures, and separate Save and Reload actions. Saving
  never enables or reloads Lua implicitly.
  The rendered main toolbar also has a focused customization mode: right-click
  a button while customizing to edit only that button's label, icon, enabled
  state, and action target. The focused editor shares the full Settings action
  controls for Tycho commands, plugin commands, and platform executables,
  including clickable cursor-aware template insertion, template preview,
  validation, and local approval. List variables insert as complete argument
  lines, while Working directory offers only path-safe scalar variables. A managed
  personal-command target additionally shows its Lua callback body, where
  context variables insert at the cursor. Managed
  callback bodies are stored locally as `lua/actions/<toolbar-item-id>.lua` and
  Rust composes them into the bounded personal generation under deterministic
  `personal.toolbar.<toolbar-item-id>` command IDs; they are not profile data
  and Lua receives no filesystem access. The editor groups the snapshot
  revision under Advanced and presents variable and action controls with
  consistent text metrics.
  Open VSX themes stay declarative-only.

- Saved tab groups (September 10, 2026): implemented as a standalone post-MVP2
  workflow enhancement. Every primary or secondary tab strip can save all of
  its tabs as a named, profile-scoped group, optionally close the source pane,
  and later add or replace the group in either pane. Restores always allocate
  fresh runtime tab IDs. Session-only recently closed history retains ten tabs
  per pane and powers `Ctrl+Shift+T`. Tab-strip right-click, command-palette,
  Settings management, and a visible-by-default ellipsis share the same pane
  orchestration; Settings can hide the ellipsis without removing other access.
  Workspace schema is v8 and Settings schema is v21. Acceptance completed
  October 6, 2026: Save-and-Close dialogs now state the resulting pane outcome,
  expanded groups stay open in Settings while they are edited, and removing a
  saved tab no longer reloads the web view. Seven deterministic Tab Groups
  Edge workflows cover every pane invariant, Add/Replace, focused-pane
  `Ctrl+W`/`Ctrl+Shift+T`, Settings management, hidden-ellipsis fallbacks,
  and reload persistence; profile export/import covers groups and ellipsis
  visibility. The full 195-test Edge suite, TypeScript, production build, and
  diagnostics pass. A user-observed Windows 11 native pass covered restores,
  pane lifecycle, Settings management, fallbacks, profile switching and
  export/import, and restart persistence. Linux and macOS native passes were
  not run.

- Explorer section customization (September 10, 2026): implemented as a
  standalone post-MVP2 Explorer enhancement. Settings → Explorer can show,
  hide, and reorder every section published by the current platform using
  pointer dragging or accessible up/down buttons, with a platform-default
  reset. The presentation is persisted per workspace profile in Settings
  schema v20 while Rust retains ownership of the catalog, labels, contents,
  and default order. Unknown cross-platform IDs are preserved and newly
  discovered sections appear visible by default. Validation passes:
  TypeScript, production build, 694 frontend unit tests, and the full 164-test
  Edge suite.

- Workspace display toolbar (September 9, 2026): implemented as a standalone
  post-MVP2 shell enhancement. The center panel's decorative "Workspace"
  header and the isolated Density/Split row were replaced by one configurable
  toolbar spanning both File Listers: Control Layout, Control Visibility,
  New-tab Organization, Density, and Split. Layout, Visibility, and Density
  apply immediately to both panes; New-tab Organization only seeds tabs
  created afterward; each pane keeps its existing per-tab view/sort/filter/
  column/hidden-items chrome under ADR-018. Settings → File Lister gained a
  master enable toggle plus independent per-group visibility toggles and a
  Reset to Defaults action; disabling the toolbar removes the header row
  entirely instead of showing empty space. The toolbar collapses
  lower-priority groups into an accessible overflow menu on narrow widths and
  is persisted per workspace profile (Settings schema v19). Validation
  passes: TypeScript, production build, 685 frontend unit tests, and the
  full 116-test Edge suite across lister-sections, split-pane, file
  operations, appearance, and main-toolbar specs (four visual baselines
  intentionally refreshed for the new chrome).

- About build information (September 9, 2026): the Help menu now opens an
  accessible About Tycho dialog showing the packaged version, source commit,
  build timestamp, target platform, and build profile. GitVersion CI builds
  use their generated SemVer and short commit while local builds use package
  and repository fallbacks. Validation passes: TypeScript, production build,
  673 frontend unit tests, and all seven menu/palette Edge tests.

- Per-tab Explorer following (September 3, updated September 9, 2026): implemented as a standalone
  post-MVP2 navigation enhancement. Each primary and secondary directory tab
  persists its originating Explorer section, and reveal is constrained to that
  branch so duplicate RECENT entries no longer reopen RECENT. Explorer actions
  target the focused pane; source changes, inheritance, Recent/Trash clearing,
  workspace schema v7, Settings schema v18, and a one-time RECENT collapse
  migration are covered. Settings offers Keep following and Respect collapsed
  source modes plus a default-on option to scroll followed highlights into the
  visible tree area. Deep reveals fetch one directory level at a time, await
  each missing ancestor, and scroll only after the exact selected row renders;
  this avoids broad recursive drive scans and lost pre-render scroll requests.
  A single directory can also be added to or removed from Favorites/Quick
  Access directly from either file-lister pane's context menu, including
  Windows Native menu presentation.
  Validation passes: TypeScript, production build, 673 frontend unit tests,
  178 Rust tests, and all 13 deterministic Windows Explorer Edge tests.

- Visible-directory automatic refresh (September 2, 2026): implemented as a
  standalone post-MVP2 file-lister enhancement. Rust now reconciles
  deduplicated, non-recursive `notify` watches for the physical directories
  displayed in the primary and visible secondary panes. Debounced
  create/modify/rename/remove invalidations reload matching pane controllers;
  access events are ignored and request generations reject stale listing
  responses. Terminal, editor, Git, script, and other external changes share
  the same path. Trash, libraries, inactive tabs, recursive subtree updates,
  and terminal `cd` synchronization remain excluded; manual Refresh is the
  fallback. Focused validation passes: five Rust watcher tests, seven frontend
  coordinator tests, TypeScript, and diagnostics. The deterministic Edge E2E
  case is implemented but cannot run on the current Linux host because the
  configured Microsoft Edge executable is unavailable. Native Linux, Windows,
  and macOS smoke acceptance remains open.

- File-lister background refresh stability (September 23, 2026): watcher,
  manual, provider-triggered, and post-operation refreshes now reconcile
  entries by path without replacing the lister with the blocking Loading
  state. Unchanged rows retain object identity, and focused/multi-selected
  paths survive authoritative add, delete, reorder, and metadata updates.
  Initial loads and directory navigation retain the existing loading state.
  Focused validation passes: 35 reconciliation/controller unit tests, two
  deterministic Edge no-flicker workflows, the complete 27-test file-operation
  Edge suite, TypeScript, production build, diagnostics, and diff hygiene.

- Local production diagnostics (September 1, 2026): implemented as a
  post-MVP2 hardening slice. The Rust-owned Tauri logger persists only
  allowlisted warning/error event codes to the OS-standard application log
  directory. Rotation is bounded to one active file plus four archives at
  1 MiB each. Raw paths, filenames, commands, credentials, exception messages,
  stacks, dependency logs, telemetry, and automatic upload are excluded.
  Rust panics, delayed startup recovery, categorized frontend runtime failures,
  and isolated Windows Shell command-boundary failures have stable events.
  **Settings → Diagnostics** reports the policy and opens the folder without
  reading its contents. Validation passes: 160 Rust tests, strict Clippy,
  654 frontend tests, 148 `solid-tree` tests, TypeScript, production web build,
  and Linux `.deb`, `.rpm`, and AppImage bundles.

- Startup splash screen (August 17, 2026): implemented as a portable Tauri
  two-window lifecycle. A compact, offline static splash is visible while the
  explicitly labelled primary window initializes; after the Solid shell's
  first frame, Rust shows and focuses the primary window and closes the splash.
  The display-only splash version is `0.1.0-alpha-mvp2`; package and release
  versions remain `0.1.0`. Focused notifier tests, Rust tests, and a fresh
  Windows `build:tauri` producing MSI and NSIS bundles pass. Windows
  development-launch acceptance passed August 18: the splash appeared first,
  transferred focus to the main window, and closed cleanly. Packaged Windows
  acceptance passed August 25: the splash presentation, focus transfer,
  taskbar behavior, and reduced-motion state all behaved correctly. Packaged
  Linux AppImage acceptance passed August 31 on Omarchy/Hyprland 0.56.2 at
  1.6 display scale: compositor events and a monitor recording captured the
  painted splash before it closed, followed by the mapped and focused main
  window. Testing exposed that hidden WebKitGTK renderers can suspend
  `requestAnimationFrame`; startup completion now retains the frame callback
  but adds a one-shot 250 ms fallback, while Rust's eight-second recovery
  deadline remains unchanged. Linux reduced-motion and macOS acceptance remain
  open before this behavior can be described as accepted on every platform.
  On August 25, the focused Windows
  lister suite passed 36/36 after reviewed Clean and Section Focus baselines
  were refreshed, two stale Tree interactions were moved to the consolidated
  Command Palette path, and the full configured Edge suite passed 153/153.
  A release executable also launched without a console error before the later
  observed packaged acceptance. See
  `docs/PLANS/STARTUP-SPLASH-SCREEN.md`.
- Open standalone workstream: **Cross-Platform Action Providers**, selected August 13,
  2026. Phases 0 through 2 are complete. Phase 3 Linux implementation and
  real-host acceptance are complete: GIO registered applications appear in a tokenized
  **Open With** submenu, and declarative KDE service-menu desktop files from
  XDG user/system locations appear in a tokenized **KDE Services** submenu in
  both listers. KDE commands are parsed into structured argv and never passed
  through a shell; dynamic Dolphin plugins, terminal wrappers, DBus activation,
  and unsupported field codes are excluded. Settings reports GIO/KDE runtime
  availability and does not offer Native presentation for either provider.
  Focused frontend provider/menu tests pass. GIO acceptance is complete. On
  August 31, native Omarchy/Hyprland acceptance verified user and system
  provenance, user-over-system filename precedence, MIME/protocol/count
  filtering, single-file, directory, and multi-selection marker invocation,
  exclusion of unsafe fixtures, and changed-selection rejection before process
  spawn. The browser stale-action flow also passed in both panes with focus
  restoration and the safe reopen prompt. macOS Services is unimplemented
  pending a separately scoped AppKit host.
  Phase 0 delivered the maintained plan,
  ADR-019, provider-neutral TypeScript contracts, and an isolated Windows
  Shell helper proof. Native single-file, same-parent multi-file, ZIP extraction dispatch,
  third-party invocation, watchdog termination, and restart acceptance passed
  on Windows 11. Phase 1 delivered a shared provider-neutral menu and
  app-owned provider, profile-owned Context Menu preferences, and bounded
  asynchronous provider coordination.
  Portable ZIP Extract Here, native-picker Extract to..., collision-safe
  generated-folder extraction, and Compress to ZIP are
  available through the Tycho menus with hardened Rust extraction/compression
  boundaries, request-scoped cancellation, throttled progress, partial-output
  cleanup, dual-pane destination refresh, and preflight Extract Here conflict
  choices for Keep Both, Replace, Skip, or Cancel. Phase 2, the production Windows
  Shell provider, began with a lazy, version-negotiated sidecar supervisor,
  bounded restart circuit, kill-on-close Job Object containment,
  short protocol and interactive-menu watchdogs, graceful-shutdown/kill-reap
  fallback, availability command with path-free,
  typed diagnostic codes and a nonblocking busy fallback, and session-bound
  native-menu IPC command. Cancelled and failed native menus recycle their
  helper immediately. A successful native Shell command keeps its isolated
  helper alive for Windows-owned modeless UI, then recycles it before the next
  native request or when Tycho exits. Foreground-permission and malformed
  descriptor-response failures also immediately retire the helper before
  contributing to its bounded restart circuit. Both row
  menus now append a profile-gated, opaque **System actions...** entry through
  the shared broker. Native-mode presentation and safe HMENU translation are
  accepted on Windows. A session-bound, read-only `describeMenu`
  IPC endpoint now returns validated simple top-level Shell labels while always
  retaining the complete native fallback. Enabled descriptors now receive
  opaque, expiring, one-time tokens which invoke only the retained helper
  session and then recycle it; abandoned sessions are reaped after 30 seconds.
  Before invoking a translated action, the helper canonicalizes the active
  selection and rejects it if it no longer matches the descriptor session.
  Opening the full native fallback also invalidates any retained descriptor
  tokens and starts a fresh helper containment session.
  Consumed, expired, or invalidated translated-action tokens now return a
  typed unavailable result; Tycho restores focus to the originating pane and
  prompts the user to reopen the menu without exposing Shell details.
  UI-hosting canonical verbs, including **Properties**, remain available only
  through the complete native **System actions...** menu.
  For a single filesystem item, the helper detects the canonical `properties`
  verb and opens the Windows-owned sheet with `SHObjectProperties`, preserving
  the selected item context rather than translating it into a Tycho action.
  Tycho-rendered and Hybrid menus now show eligible token-bound leaves while
  retaining **System actions...** for the full Windows menu; translated action
  invocation in both panes and Hybrid acceptance passed August 16.
  On August 25, installed-build testing exposed that asynchronous Windows
  descriptors could move and widen the already-open rendered menu. The shared
  menu now establishes its position, width, and viewport-bounded height from
  the initial action set; later provider actions append inside that fixed,
  scrollable surface. User screenshots after the fix confirmed that the menu
  remains anchored while Windows actions arrive. Tycho-rendered and Hybrid are
  intentionally equivalent for the currently delivered Windows action set:
  both include safe translated actions and **System actions...**. Hybrid's
  planned pinned, learned, and promoted ordering remains unimplemented Phase 4
  work; the persisted promoted-slot limit is not yet consumed by menu-model
  construction.
  Tycho-rendered fallback acceptance
  passed August 16 for normal and Shift menus on `Archive.zip`; the long Shift
  menu scrolls to its **System actions...** entry before opening the native
  Windows menu. On August 16, user acceptance also confirmed that selecting
  **Properties** from that full native menu opens the correct usable Windows
  Properties dialog. Native popup placement converts WebView client coordinates to
  physical desktop coordinates using the Tauri client-area origin and display
  scale, so it opens at the pointer on high-DPI displays. Manual Shift-menu
  acceptance completed August 15 on the
  same `Archive.zip` test file: normal activation reached `QueryContextMenu`
  with `queryFlags=0x0`; Shift activation propagated `extended=true` through
  every boundary, sampled `physicalShift=true`, and reached
  `QueryContextMenu` with `CMF_EXTENDEDVERBS` (`queryFlags=0x100`). The Shift
  legacy menu added **Open in new process**, which the normal native menu did
  not contain. The app-owned Tycho menu is intentionally unchanged. An opt-in,
  development-only, path-free trace remains available through
  `localStorage["tycho.windowsShellTrace"] = "1"`; no behavior change or
  further modifier fallback was necessary.
  Platform-neutral KDE coverage verifies user-over-system filename
  precedence, protocol/count filtering, rejected terminal and DBus services,
  malformed quoting, unsupported field codes, shell wrappers, and one-time or
  expired invocation tokens. The maintained Omarchy checklist has exact
  disposable fixtures and cleanup; its native KDE discovery/invocation gate
  passed August 31, and all temporary fixtures were removed afterward without
  modifying the installed Ghostty service menu.
  On August 17, manual Phase 2 failure-matrix acceptance passed: descriptor
  expiry safely rejected stale translated actions and restored pane focus;
  ZIP, text, and folder selections retained usable **System actions...**
  fallbacks in Native, Tycho-rendered, and Hybrid modes; cancellation left
  later menus responsive; and an elevation-sensitive action did not hang or
  crash Tycho. UX feedback from this pass is deferred to a separate work item.
  A packaged Tycho-rendered request exposed one post-acceptance defect: the
  console-subsystem helper allocated a visible terminal that reported
  `0x800700E8` as its protocol pipe closed. The supervisor now starts the
  helper with `CREATE_NO_WINDOW`; production MSI and NSIS bundles build
  successfully. On August 17, the updated installed application was accepted
  without admin rights: a Tycho-rendered right-click showed no terminal window.
  Real-filesystem ZIP acceptance passed August 25 in a disposable workspace:
  extraction variants, compression, collision handling, secondary-pane use,
  responsive progress, and cancellation cleanup behaved correctly without
  leaving staging directories or partial ZIP output. See
  `docs/PLANS/ACTION-PROVIDERS.md`.
- MVP2 (Base File Manager Hardening) remains complete. This standalone
  post-MVP2 effort does not start the MVP3 executable plugin runtime.
- MVP1: Complete. Stage 1 complete; Stage 2 complete; Stage 3 complete (including multi-select/range-select, added July 17, 2026); Stage 4 complete (panel, workspace/tab, per-tab view state, snapshot migration, named workspace profiles + user-facing profile UI all implemented). GUI re-skin Phase 1 (visual parity) complete; GUI re-skin Phase 2 (new functionality) complete and user-confirmed, including split-pane toolbar unification, column parity, last-tab close, and resizable split divider.
- MVP2 scope: functional menu bar, real terminal panel, non-blocking file-op UX (toasts/undo/trash/conflict-resolution), activity history/notification center with configurable retention and undo-from-history, customizable activity bar (hide/reorder/icon), user-configurable main toolbar, VS Code-style workspace profile management (create/rename/duplicate/delete/export/import), basic per-profile settings framework, file/folder metadata panel, explorer side-panel sections (Home/Favorites/Tree/Recent), richer configurable status bar, file-tree expand/collapse bug fix, command palette, and general UI/UX polish are **complete** across all 11 MVP2 phases. See `docs/MVP2/README.md` for the completed milestone record.
- MVP2 §5 Basic Per-Profile Settings Framework is implemented: complete per-profile settings snapshots, semantic themes, Dense Power User/Tycho Light/Matte Black built-ins, System mode, local data-only theme packs, and live read-only Omarchy synchronization. The formerly open unphased §12 Main Toolbar customization is now delivered: per-profile settings support toolbar visibility, icon-only/icon-and-label display, action visibility, reorder, and reset via Settings → Main Toolbar (schema v14). Help → Keyboard Shortcuts is a registry-backed shortcut reference. Phase 11 added shared keyboard-focus visibility, consistent modal focus containment/Escape dismissal, and status/alert semantics for primary file-list, split-pane, preview, and explorer state feedback. Final local evidence: TypeScript, 597 frontend unit tests, 148 `solid-tree` tests, 107 Rust tests, strict Clippy, production build, and `git diff --check` pass. Windows browser-platform validation is now complete: `bunx playwright test --project=edge --workers=4` passed with 138/138 tests on August 5, 2026 after trace-led updates to three brittle E2E assertions. The manual checklist is retained in `docs/HANDOFF/SESSION-RESUME.md`.
- Overall status: Complete — 11 of 11 phases complete. MVP2 Phase 10 began
  July 31 with the Batch Rename vertical slice: planner-backed preview,
  preflight collision checks, sequential typed rename execution, and one
  undo/history entry. The primary and split listers now route batch rename
  through the same focused-pane command boundary. The Linux GIO-backed Open
  With chooser likewise works from either lister, with per-profile remembered
  extension associations, OS-default fallback, and File Operations management.
  User-reported manual Linux acceptance passed July 31, including secondary
  multi-selection, batch rename with a custom separator, and Open With.
  Batch Rename now also exposes task-oriented text insertion at the beginning,
  before the extension, or at the end; contextual regex capture tokens and
  highlighted preview changes make common transformations discoverable without
  requiring users to construct a regular expression. Its viewport-level dialog
  is resizable so long names and larger previews remain inspectable, including
  when invoked from a narrow split pane.
  Modal task dialogs now use an explicit-dismissal policy: backdrop clicks are
  inert, while X, Cancel, Escape, and successful actions retain their existing
  behavior. Transient menus, popovers, and the Command Palette still dismiss on
  click-away.
  The Windows Edge follow-up has passed and is now documented evidence rather
  than an open blocker.
- The experimental copy-only macOS external drag-out bridge remains deferred
  and incomplete until a real Mac validation host is available. It is not an
  active work item for the current session.
- File Lister delivery (July 31, 2026): ADR-018's composable multi-mode File
  Lister is complete. Clean, Balanced, Section Focus, and Inspector share one
  pane-aware controller and tab-owned presentation model; List/Icon/Grid and
  nested Tree render Directories/Files groups without exposing synthetic rows
  to file operations. Settings schema v13 adds profile-owned lister layout,
  visibility, defaults, and split-restoration behavior; Workspace schema v6
  persists stable tab records and an optional normalized split workspace.
  Focused evidence includes 33 lister Chromium E2E tests, 18 file-operation
  E2E tests, and four selected-layout visual baselines. User-reported manual
  acceptance passed on Linux and Windows, including native and dot-prefixed
  hidden entries on Windows. ADR-018, `docs/ARCHITECTURE.md`, and the user
  manual retain the lasting contract; the completed implementation plan and
  acceptance checklists were retired to Git history on August 12, 2026.
- File Lister presentation refinement (August 12, 2026): the first standalone
  post-ADR-018 enhancement now restores the selected rendering concepts'
  distinct information hierarchy without changing lister state or commands.
  Clean uses compact View and Sort/Organization capsules backed by the complete
  shared options dialog; Balanced keeps the adaptive inline command bar;
  Section Focus moves sort direction into prominent Directories/Files headers;
  and Inspector is a collapsible vertical rail beside each pane. Responsive
  collapse and split-pane ownership remain pane-local. TypeScript and all 31
  non-visual File Lister Chromium E2E tests pass on Linux; the four maintained
  Edge/Windows selected-layout snapshots still require refresh and approval on
  the configured Windows browser host.
- Privileged filesystem operations are not implemented: Tycho's file-manager
  commands run as the desktop user. Future work is documented in
  `docs/ROADMAP.md`; it requires an explicit, narrowly scoped authorization
  helper rather than running the application as root.
- Last reviewed: August 13, 2026

## ✅ Declarative Theme Extensions — Phases 5 and 6 Delivered (July 29, 2026)

The VS Code theme-extension workstream now delivers the Phase 5 offline store
and Phase 6 opt-in Open VSX browsing workflow. **Settings → Extensions** can
install, list, and uninstall declarative color/icon-theme extensions from a
local `.vsix` or Open VSX. Installed contributions appear in Appearance and
are automatically applied on installation. Extension JavaScript is never
executed.

- Backend: hardened `.vsix`/ZIP extractor (`src-tauri/src/vsix.rs`) + on-disk
  store with per-file sanitisation (`src-tauri/src/extensions.rs`), plus the
  native `openvsx.rs` network boundary. Contributions are **declarative only**
  — an extension `main` is parsed but never executed.
- Frontend: `extensionStore.ts` dispatches icon contributions to the icon-theme
  store and color themes through a new VS Code → Tycho color adapter
  (`vscodeThemeAdapter.ts`), merged into the Appearance picker. Extension icon
  sources are refreshed reactively and discarded on uninstall.
- Registry browsing: off by default; constrained Open VSX category search;
  visible download/registration feedback; automatic selection of the first
  contributed color, file-icon, and product-icon themes; explicit uninstall.
- Network boundary: HTTPS required other than exact loopback registries,
  same-origin API/metadata requests, bounded redirects and payloads, platform
  trust-store certificate validation, and a narrowly scoped official Open VSX
  artifact-host redirect exception. No certificate bypass exists.
- Extraction: archive count is bounded at 16,000 entries to accommodate large
  icon themes, while per-entry, total-size, compression-ratio, path, symlink,
  and content checks remain enforced.
- Phase 7 extension/theming validation is complete: 548 frontend unit tests,
  148 `solid-tree` unit tests, 111 Rust tests, and 93 deterministic Edge E2E
  tests pass. The E2E suite includes registry IPC stubbing rather than live
  Open VSX requests, plus appearance picker `None` and persistence coverage.
  TypeScript checks, the production `build:tauri` (MSI and NSIS), diagnostics,
  and `git diff --check` are clean. This validation workstream preceded the
  completed MVP2 product phases 10 and 11.

## ✅ Fonts Vendored Locally / ADR Numbering Repaired (July 27, 2026)

Groundwork for the icon-theming framework. Two independent cleanups, no
user-facing feature change.

- **Offline rendering fixed.** `index.html` pulled Inter, JetBrains Mono, Space
  Grotesk and Material Symbols Outlined from the Google Fonts CDN with no
  subsetting, so a cold offline launch of a *desktop* app rendered fallback
  text and no icons at all. Fonts are now vendored through Fontsource and
  bundled by Vite; no CDN reference survives in `index.html`, `src/`, or the
  build output.
  - Families are Fontsource's variable builds, so the CSS names gained a
    `Variable` suffix (`"Inter Variable"`, `"JetBrains Mono Variable"`,
    `"Material Symbols Outlined Variable"`), each with the old name retained as
    a fallback. Three rules hardcoded the CDN spelling; `.file-tree-icon` and
    `.explorer-location-icon` were missed on the first pass, which rendered
    every Explorer sidebar icon as literal ligature text. All three now resolve
    through a single `--font-icon` token so they cannot drift apart again.
  - `appearanceStore.applyResolvedTheme` inline-styles `--font-ui` /
    `--font-mono` onto `<html>` and therefore outranks the stylesheet; its
    hardcoded defaults were extracted to `DEFAULT_UI_FONT_STACK` /
    `DEFAULT_MONO_FONT_STACK` and updated to match `src/App.css`. Left as-is,
    fonts would have reverted the moment a user switched color theme.
  - Space Grotesk was loaded but referenced nowhere in `src/` (only in the
    `docs/renderings/` mockups), so it was dropped rather than vendored.
  - Bundled font weight is ~1.0 MB, of which 748 KB is Material Symbols. That
    file disappears once icons move to Iconify SVG data.
- **Duplicate ADR numbers repaired.** `docs/DECISIONS.md` carried two ADR-012
  and two ADR-013 headings, so a reference like "see ADR-013" identified two
  different decisions. The older record kept each number:
  - ADR-012 Linux Explorer Discovery Uses GIO → **ADR-015**
  - ADR-013 Explorer Sidebar Sections Are Platform-Owned → **ADR-016**
  - ADR-012 (Extension API Strategy), ADR-013 (Theming & Preference
    Extensibility) and ADR-014 (Libraries) are unchanged.
  - Every cross-reference was reclassified by context across `docs/`,
    `src-tauri/`, `src/`, and `tests/`. ADR numbers now run 001–016 with no
    gaps or duplicates.
  - `scripts/validate-ci.sh` gained a guard that fails the pipeline if any ADR
    number is ever duplicated again.

## ✅ Editable Libraries in the Explorer Sidebar (July 25, 2026)

The Libraries section is now user-editable without giving up the
platform-owned catalog from ADR-016. The backend still publishes the machine's
`*.library-ms` descriptors; the frontend overlays workspace state on top of
them (ADR-014).

- Users can create custom libraries — flat collections of files and folders
  gathered from anywhere — from the Libraries section "+" button or from
  `Add to Library ▸ New Library…` in the tree and file-list context menus.
  Members are never moved or copied.
- Custom libraries can be renamed and removed, and members can be added or
  removed from the file list (`Add to Library` / `Remove from Library`).
- Pre-defined libraries can be removed with `Remove from Libraries`. This
  hides the entry in Tycho only; the `.library-ms` file is never touched, and
  `Restore Default Libraries` brings every hidden entry back.
- A library is an expandable branch addressed by `tycho://library/<id>`, in the
  same virtual-path family as `tycho://trash`. Ids are stable slugs, so
  renaming a library does not invalidate a persisted path.
- New `list_paths` Tauri command stats an explicit set of paths and returns
  them as one directory listing, sorted directories-first; members that no
  longer exist are skipped rather than failing the call.
- Workspace snapshots moved to `WORKSPACE_STATE_VERSION` 4, adding `libraries`
  and `hiddenLibraryIds`. The v3 → v4 migration defaults both to empty, so
  library state travels with workspace profiles.
- Tags — a complementary, many-to-many way to organize files — are specified as
  future work in `docs/MVP4/README.md`.

### Follow-up fixes (July 26, 2026)

Three gaps reported against the first cut are now closed:

- **Libraries expand in the sidebar.** Library rows were leaves, so a library
  could never be opened from the tree and a newly added folder produced no
  visible change. They are now branches whose children are their directory
  members, fetched with `list_paths`.
- **The tree refreshes in place.** Rebuilding the explorer drops a library's
  cached children whenever its membership changed and re-fetches them
  immediately, so an already-expanded library picks up a new folder without
  being collapsed first.
- **Pre-defined libraries are editable.** Adding to one "adopts" it: an
  override entry keyed by the platform id is seeded with the folder the
  platform resolved and then extended, so the row keeps its contents and gains
  the same rename/add/remove menu as a custom library. `Reset Library to
  Default` deletes the override and restores the platform row. Nothing is ever
  written to `.library-ms`.

## ✅ Windows Explorer Sidebar + Platform-Owned Sections (July 24, 2026)

The Explorer sidebar section catalog moved from the frontend to Rust, and a
Windows catalog was added alongside the existing Linux one (ADR-016).

- `get_sidebar_locations` now returns
  `SidebarLocationsSnapshot { platform, sections[], warning }`. Every section
  declares `id`, `label`, `source` (`platform` | `workspace`) and
  `hideWhenEmpty`; the frontend renders the list verbatim instead of owning a
  hard-coded order and label table.
- Windows shows Places · Quick Access · This PC · Network · Cloud Storage ·
  Libraries · Linux · Recent · Recycle Bin. Cloud Storage, Libraries, and Linux
  are hidden when empty. Linux keeps Places · Favorites · Devices · Network ·
  Recent · Trash, and unsupported platforms fall back to Places · Favorites ·
  Recent · Trash.
- `sidebar_locations_windows.rs` reads logical drives with Explorer-style
  `Label (C:)` names plus capacity, mapped network drives with their UNC
  target, OneDrive roots, `*.library-ms` descriptors, and WSL distributions
  from the `Lxss` registry key. A polling observer watches the drive bitmask
  and mapped-share fingerprint every 1.5 s and emits
  `sidebar-locations-changed`.
- Quick Access is the existing Favorites section under the Windows name, plus a
  hover/focus pin toggle on user folders, cloud roots, and libraries. Drives
  render an inline capacity bar that turns red below 10% free.
- Persisted `collapsedSections` records are now merged over defaults rather
  than discarded on shape mismatch, so catalog changes never reset the sidebar.
- Fixed: the list view's empty state ignored virtual Trash and showed
  "No files" instead of "Trash is empty".
- macOS remains on the generic fallback catalog; a dedicated catalog
  (Locations, iCloud Drive) is documented but not implemented.

## ✅ Internal File Transfer Foundation (July 23–24, 2026)

Implemented file/folder drag-and-drop within the primary file panel and in
both directions across a vertical or horizontal split view.

- Plain drag moves; Ctrl/Cmd+drag copies. Dragging past the window edge hands
  the gesture off to the platform-native external drag-out path (currently
  Windows-only); holding Alt hands off immediately without leaving the window.
- Browser-native text selection is suppressed from initial pointer-down
  through drop/cancel (including movement before the 8px activation
  threshold), so dragging across names and table cells never paints a text
  selection behind the drag ghost.
- Dragging a selected row carries the complete multi-selection; dragging an
  unselected row carries only that entry. The secondary pane now has matching
  Ctrl/Cmd toggle-selection and Shift range-selection behavior.
- List, Tree, Icon, and Grid entries expose shared DOM drop metadata. Folders
  accept drops into themselves, while pane backgrounds target the directory
  currently displayed by that pane. Regular files reject drops.
- A shared `fileDragState.ts` module owns the manual pointer gesture, 8px
  activation threshold, cross-pane hit testing, Escape cancellation, drag
  ghost, and destination preview. This follows the reliable manual-pointer
  tab-drag precedent instead of HTML5 DnD.
- Drag transfers reuse the existing copy/cut command, conflict dialog,
  activity history, and undo/redo construction. Both visible pane listings
  refresh after mutations so source and destination update together.
- Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+V, and Ctrl/Cmd+A are pane-aware in split
  mode. A click in the secondary lister focuses it, secondary selections can
  be copied or cut, and paste targets the focused pane's displayed directory
  instead of falling through to the primary lister.
- Primary and secondary tab strips both expose a matching `+` action that
  opens and activates another tab at that pane's current directory.
- Middle-clicking a directory in either pane opens and activates it in a new
  tab. Pane-level event delegation keeps this behavior consistent across
  List, Tree, Icon, and Grid views without affecting middle-clicks on files.
- The focused split pane now has a persistent accent frame plus highlighted
  tab/footer chrome. During file drag, the valid destination pane receives a
  stronger accent wash and a centered `Move here`/`Copy here` callout; after
  drop, that destination becomes the focused pane for subsequent commands.
- Pane feedback is a per-profile General setting (settings schema version 9),
  enabled by default and never shown with only one file lister open. Users can
  disable it or choose a custom feedback color; the default follows the live
  semantic theme accent, including System/Omarchy/theme-pack changes.
- Keep Both conflict names increment deterministically (`name (1)`,
  `name (2)`, `name (3)`) for files and folders. Existing numbered names
  continue their counter rather than becoming nested forms such as
  `name (1) (1)`, and batch transfers run sequentially so concurrent target
  checks cannot allocate the same suffix.
- Rust transfer safety now canonicalizes source/destination paths, rejects
  missing/non-directory targets, rejects folder-to-self/descendant transfers,
  prevents overwrite-self data loss, and treats same-directory moves as safe
  no-ops.
- Verification: TypeScript clean; 343/343 frontend unit tests; 63/63 Rust
  tests; focused Playwright file-operation suite 11/11 on Chromium for the
  drag foundation, plus the pane-aware keyboard clipboard regression 1/1.

## ✅ Linux Wayland External Drag-Out (July 25, 2026)

Tycho uses the GTK
3 drag APIs already present in Tauri's Linux backend to expose canonical local
paths as `text/uri-list` and `text/plain;charset=utf-8` from the live WebKit
widget. The implementation is Linux-target-gated; the existing Windows OLE
`CF_HDROP` source remains unchanged.

- The native command now resolves the Tauri GTK window on its owning main
  thread and runs the GTK drag lifecycle there, avoiding X11 input simulation
  and the previously rejected GPL Wayland-only plugin.
- URI creation is unit-tested for percent encoding. TypeScript type checks and
  unit tests are clean; focused Rust external-drag tests and library Clippy are
  clean.
- Manual Omarchy/Hyprland validation has passed for the exercised external
  drag-and-drop scenarios. No X11-specific source is needed: GTK supplies the
  appropriate backend for the active Linux display protocol.

## 🚧 macOS External Drag-Out (July 25, 2026)

An experimental, target-gated AppKit bridge now creates copy-only
`NSDraggingSession` file drags from Tauri's native content view. It exports
canonical local file URLs through AppKit's pasteboard writer and refuses to
synthesize pointer input: a valid live left-button event is required. The
bridge and its Objective-C source compile only for macOS; Linux and Windows
packages do not link or execute it.

Runtime validation on macOS is still required before this can be advertised as
supported. Verify edge and Alt handoff, multi-file drag, cancellation, Finder,
desktop, and an editor target on a real macOS machine.

The drag assist now re-hit-tests the stationary pointer every auto-scroll
animation frame, preventing the stale destination-preview bug. A cancelled
native drag now shows an informational toast rather than being silently lost.

## ✅ Drag Assists: Edge Auto-Scroll + Spring-Loaded Folders

Closed the two remaining drag-and-drop follow-ups, so a destination that is
off-screen or nested is reachable without dropping the files somewhere
temporary first. Both assists run for internal drags and for OS-originated
drags, in either pane, in all four view modes.

- **Edge auto-scroll.** Holding the pointer inside a 48px hot zone at the top
  or bottom of a pane's scroller scrolls it, ramping linearly from 1 to 18
  pixels per animation frame with edge proximity. On a pane too short to hold
  two full hot zones they are halved rather than allowed to overlap, which
  would otherwise let the top zone win everywhere and make the list scroll only
  upward.
- The scroller is found by walking up from the hit-tested element to the
  nearest vertically scrollable ancestor, stopping at `[data-file-pane-root]`.
  That covers `.file-list-table-wrap`, `.icon-canvas-wrap`, and
  `.grid-canvas-wrap` without each view opting in, and stops a drag over one
  pane from scrolling the shell around it.
- **Spring-loaded folders.** Resting on a directory row for 700ms opens it:
  Tree view expands the row in place, every other view mode navigates the pane
  (the same path as double-clicking that row). The countdown restarts whenever
  the hovered folder changes and is cancelled on drop, Escape, and drag-leave.
- A folder never springs open twice in a row, the pane background never springs
  (it is already the open directory), and a folder that is part of the drag is
  refused by the same `isInvalidFileDrop` guard used for drops.
- Both assists live in `fileDragState.ts` behind pure, unit-testable helpers
  (`resolveDragScrollStep`, `findDragScrollContainer`,
  `resolveHoverExpandTarget`). Panes register their spring-load action through
  `configureHoverExpand(pane, handler)`, mirroring the existing
  `configure`/`configureOsDrag` pattern, so the state module stays free of
  Tauri and component imports.
- Verification: TypeScript clean; 373/373 frontend unit tests (+17); 69/69 Rust
  tests; clippy clean; Playwright 76/76 (+4 in `tests/e2e/drag-assist.spec.ts`).

The stale auto-scroll preview and silent cancellation issues have been
addressed. The remaining drag inventory and
structural debt are in the "Unresolved Issues Carried Forward" section of
[HANDOFF/SESSION-RESUME.md](HANDOFF/SESSION-RESUME.md).

## ✅ MVP2 §5: Per-Profile Settings + Cross-Platform Theming

Implemented the canonical [Cross-Platform Theming Architecture](THEMING.md):

- Added a versioned data-only theme contract, complete semantic token resolver,
  Dense Power User/Tycho Light/Matte Black registry, root token application,
  and semantic xterm palette.
- Upgraded settings to schema version 9 and made complete normalized settings
  snapshots profile-owned across save/load/duplicate/import/export, including
  one-time adoption for legacy profiles.
- Added System light/dark reactivity, the Appearance settings experience,
  local safe/atomic theme-pack management, and shared appearance commands.
- Added a Rust Omarchy parser and a debounced watcher that observes atomic
  active-theme swaps, retains the last valid in-session palette on errors, and
  supports explicit refresh.
- Verification: TypeScript clean; 335/335 frontend unit tests; 56/56 Rust tests;
  production Rust Clippy clean; production web build clean; full 63/63
  Playwright regression passes with the documented Chromium workaround.
  Manual dark/light Omarchy switching remains a final cross-environment
  verification item.

## ✅ MVP2 Phase 9: Workspace Profile Management UX (July 19, 2026)

Built a full VS Code-style profile management workflow on top of the
existing MVP1 Stage 4 named-profile persistence (§4).

- **`workspaceProfilesHelpers.ts`**: added `activeProfileName` tracking
  and per-profile `accentColor`/`icon` fields (curated 8-color/8-icon
  constant sets); new pure functions `renameWorkspaceProfile`,
  `duplicateWorkspaceProfile`, `setActiveProfileName`,
  `setProfileAppearance`, `serializeProfileForExport`,
  `parseImportedProfile`. 17 new unit tests, all passing.
- **`workspaceStore.ts`**/**`workspaceProfileActions.ts`**: new
  rename/duplicate/export/import/setAppearance/setActiveProfile actions;
  `deleteProfile` now returns `{ deleted, fallbackProfile }` so deleting
  the active profile auto-switches to a sane fallback (blocked entirely
  when it's the only remaining profile).
- **Default profile initialization**: new installations and existing/corrupt
  empty profile collections now create and activate a `Default` profile from
  the current workspace and settings snapshots before normalized state is
  persisted.
- **New UI**: `ProfileSwitcher.tsx` (header dropdown showing the active
  profile's accent dot/icon/name, with a menu to switch or open
  management) replaces the old inline save/load/delete controls in
  `Header.tsx`; `ManageProfilesView.tsx` (new dedicated dialog) provides
  full CRUD — create from current state or empty, inline rename/
  duplicate, two-click delete confirmation with fallback-switch,
  per-profile accent-color/icon pickers, export (JSON download) and
  import (with automatic name de-duplication, e.g. "Work" → "Work (2)").
- **Command palette quick-switch (§4 + §8)**:
  `wireDynamicProfileSwitchCommands()` in `registerDefaultCommands.ts`
  reactively registers one "Switch to Profile: X" command per saved
  profile (kept in sync as profiles are added/renamed/removed), plus
  static `profile.manage`/`profile.newFromCurrentState`/`profile.newEmpty`
  commands — satisfies the keyboard-only quick-switch acceptance criterion.
- **Testing**: new `tests/e2e/profile-management.spec.ts` (5 tests:
  create-activates, rename+duplicate, delete-confirm+fallback,
  export/import de-dup, command-palette quick-switch); rewrote the
  pre-existing profile test in `workspace-persistence.spec.ts` to match
  the new UI. Debugged a Playwright strict-mode violation caused by
  `hasText` substring-matching profile-icon `<option>` text inside each
  row's `<select>` (e.g. an icon named "work" matched a filter for
  profile "Work" on an unrelated row) — fixed by adding a stable
  `data-profile-name` attribute to each row and matching on that instead
  of free-text row content.
- **Verification**: `bun run typecheck` clean; `bun run test:ts` 319/319;
  `bun run build` clean; `cargo build`/`cargo test` (50/50)/`cargo clippy`
  clean; full Playwright E2E suite 52/52 passing (chromium workaround,
  msedge unavailable in this sandbox).

## ✅ MVP2 Phase 8: Preview Pane Polish + Copy Path Variants + Type-Ahead (July 19, 2026)

Extended `PreviewView.tsx`, added Copy Path/Relative Path/as Name actions,
and confirmed type-ahead already satisfies §17 (§15, §16, §17).

- **Rust backend**: `FilePreview` enum gained `Markdown` and `Media`
  variants; `read_file_preview_impl` now returns `Markdown` for `.md`/
  `.markdown` files and `Media` (base64 data URL, size-capped at 32MB) for
  recognized audio (mp3/wav/ogg/flac/m4a) and video (mp4/webm/mov)
  extensions via new `guess_media_mime()`/`is_markdown_ext()` helpers. 6
  new Rust unit tests added, all passing.
- **`PreviewView.tsx`**: renders markdown via `marked` + `DOMPurify`-
  sanitized `innerHTML`, and media via native `<video>`/`<audio controls>`
  elements. New CSS in `src/App.css` for markdown/media preview styling.
- **Copy Path variants (§16)**: new pure helper module
  `src/mainview/utils/copyPathHelpers.ts` (`buildCopyPathText`,
  `toRelativePath`), unit-tested (11 tests). Wired into the file-list row
  context menu, the secondary (split) pane's row context menu (which also
  had a pre-existing bug fixed — right-clicking a *file* row did nothing
  at all, since the menu was gated to directories only), and the Edit
  menu/command palette via the Phase 0 command registry
  (`edit.copyPath`/`edit.copyRelativePath`/`edit.copyAsName`).
- **Type-ahead (§17)**: confirmed already fully implemented from earlier
  work (hover-based activation, buffer/idle-reset/cycling) — an
  intentional prior UX decision, not a gap needing further work.
- **Verification**: `bun run typecheck` clean; `bun run test:ts` 310/310;
  `bun run build` clean; `cargo build`/`cargo test` (50/50)/`cargo clippy`
  clean (one pre-existing unrelated warning); full Playwright E2E suite
  47/47 passing (chromium workaround, msedge unavailable in this sandbox).

## ✅ MVP2 Phase 7: Metadata Panel + Extra File List Columns (July 19, 2026)

Fleshed out the `details` activity-bar module into a real metadata/
properties panel and added optional file-list columns (§6, §19).

- **`DetailsView.tsx` rewritten** from an 11-line placeholder into a full
  panel: single-selection view (path, type, size, created/modified/
  accessed timestamps, read-only attribute), on-demand recursive
  folder-size calculation (cancellable, per-path in-flight state so
  switching selection doesn't lose an in-progress calculation), and a
  multi-select aggregate view (file/folder counts, total known size,
  "Calculate Folder Sizes" button).
- **Backend**: `FileEntry` extended with `created`/`accessed`/`readonly`;
  new `compute_path_metadata`/`cancel_path_metadata` async Tauri commands.
- **New optional file-list columns**: Created, Accessed, Attributes —
  configurable visibility/order per profile via a new "File List Columns"
  Settings category (checkboxes + reorder buttons + "Reset to Defaults"),
  backed by `settingsStore.state.fileListColumns` (a single ordered
  `ColumnKey[]` list; schema bumped 5→6). Column rendering added to both
  the primary (`FileListView.tsx`) and secondary/split (`SplitPaneView.tsx`)
  panes for parity.
- **New "Properties" context-menu entry** on file list rows, opening the
  Details panel for the current selection.
- Owner/group metadata deferred (needs more cross-platform design work);
  tracked as a future enhancement, not a blocker.
- **Bug found and fixed while adding E2E coverage for this phase (not a
  regression from this phase's own changes — confirmed pre-existing back
  to the last commit)**: clicking any activity-bar button that changes
  the active module in a dock (e.g. Git, Details, Preview, Search) was
  unconditionally clearing the file list's current selection and
  re-fetching the directory, even for docks with no relationship to the
  file list. Root cause: `panelStore.ts`'s `toggleModule`/`openModule`/
  `setActiveDockModule`/`moveModule` applied their computed next-state via
  a single `setState(wholeNewObject)` call built from spreading the
  entire top-level `PanelState`. Even though unrelated leaf values were
  unchanged, replacing whole nested objects this way defeated Solid
  store's structural-sharing/fine-grained-update guarantees enough that
  downstream reactive subscribers (here, `FileListView.tsx`'s effect
  watching `explorerStore.state.selectedPath`) spuriously re-ran. Fixed by
  applying each of those four setters via targeted, path-based `setState`
  calls (matching the pattern already used by `toggleVisible`/
  `toggleCollapse`/`setSize`/`setDock`) instead of one bulk object
  replacement. Verified via a regression E2E test (folded into the Phase 7
  suite) that selection now survives switching activity-bar modules.
- **Tests**: `tests/unit/fileListColumnsHelpers.test.ts` (18 tests, new);
  `tests/e2e/metadata-panel-columns.spec.ts` (4 tests, new, covering
  single-select metadata, folder-size compute+cancel, the Properties
  context-menu entry, and the Settings column toggle).
- **Verified**: `bun run typecheck`, `bun run test:ts` (299/299),
  `bun run build`, `cargo build`/`cargo test` (44/44)/`cargo clippy`, and
  the full Playwright E2E suite (43/43, chromium workaround) all clean.

## ✅ MVP2 Phase 6: Explorer Side Panel Favorites/Recent + Directory Hotlist (July 19, 2026)

### Linux-native unified explorer follow-up

- Replaced the detached active-folder tree and shortcut cards with one inline
  tree ordered Places, Favorites, Devices, Network, Recent, and Trash.
- Added a platform-neutral sidebar IPC contract. Linux Places use Home plus
  valid XDG user directories; mounted local and path-backed network locations
  use GIO `GVolumeMonitor` and refresh through a debounced Tauri event.
- Added live XDG configuration monitoring, namespaced duplicate-path nodes,
  lazy inline folder expansion, loaded-subtree reconciliation, active-device
  removal fallback to Home, and honest empty states.
- Trash is now a virtual browse-and-restore view on FreeDesktop Linux and
  Windows. It uses opaque `trash`-crate IDs to restore the selected item even
  when multiple deleted items share an original path; it does not expose a
  Trash implementation directory or provide empty/permanent-delete actions.
- The Linux observers now retain the GIO volume monitor for the GTK main-loop
  lifetime and watch the XDG configuration directory. This continues to work
  when `user-dirs.dirs` is created later or atomically replaced by a settings
  tool, rather than only when that file already existed at startup.
- Omarchy's `udiskie`/UDisks2 stack remains the automount owner. Tycho only
  observes mounts and does not make direct UDisks calls.
- Favorites, Recent, and hotkey persistence formats remain unchanged; legacy
  collapsed-section keys migrate to the new section model.

Replaced the explorer side panel's hardcoded placeholder Pinned/Recent
data with real, user-driven Favorites and Recent Locations, plus a
Directory Hotlist keyboard-shortcut feature (§7, §18).

- **New `explorerFavoritesHelpers.ts`** (pure, unit-tested, 22 tests):
  favorites normalize/toggle/remove/hotkey-assignment (with conflict
  detection), Recent Locations MRU push (capped at 20, deduped), and
  section-building/merging helpers.
- **`WorkspaceSnapshot` bumped 2→3**: added `favorites`/`recentLocations`
  fields, migrated via the existing versioned-migration pattern — both
  now persist per profile automatically, same as everything else captured
  by a workspace snapshot.
- **`workspaceStore.ts`** gained `toggleFavorite`/`removeFavorite`/
  `setFavoriteHotkey`/`recordRecentLocation` actions; `explorerStore.ts`
  gained `allSections()`, which reactively merges the filesystem-derived
  sections with live Pinned/Recent sections at render time (no change to
  the existing async section-build lifecycle), and wired `selectPath()`
  to record recent locations on every navigation.
- **`FileTreeView.tsx`**: removed the hardcoded "Pin Home"/"Recent: Home"
  placeholder data; tree/section-item context menu gained "Add/Remove
  Favorites", "Assign Keyboard Shortcut…", and "Clear Keyboard Shortcut".
- **Directory Hotlist**: fixed `Ctrl+Alt+<letter-or-digit>` hotkey
  namespace (chosen so it never collides with any existing app shortcut
  by construction) — assign from a pinned favorite's context menu, global
  listener in `WorkspaceShell.tsx` navigates directly to the folder,
  conflicting assignments are rejected with a toast naming the
  already-assigned favorite.
- **Scope note:** section collapse/expand state persistence remains a
  single global `localStorage` key rather than per-profile (pre-existing
  pattern, not changed this phase — low-risk, documented deviation).
- Verified: `bun run typecheck` clean, `bun run test:ts` 281/281,
  `cargo build`/`clippy` clean (no Rust changes), `bun run build` clean,
  full E2E suite 39/39 (chromium workaround) including 4 new tests in
  `favorites-hotlist.spec.ts` (pin/unpin, recent-locations population,
  hotkey assign + navigate, hotkey conflict detection).

## ✅ MVP2 Phase 5: Customizable Activity Bar + Status Bar (July 19, 2026)

Made the left-gutter Activity Bar fully user-customizable and replaced the
fully-static status bar footer with a real, segmented, data-driven one.

- **New `activityBarConfigHelpers.ts`** (pure, unit-tested): per-module
  hide/unhide, reorder (up/down), icon override from a curated 15-icon
  set, and a self-healing `normalizeActivityBarConfig` that recovers from
  stale/malformed persisted config (missing/renamed/duplicate module ids).
- **Settings schema bumped 4→5**: `activityBarConfig` and
  `statusBarSegments` (selection/sortView/activity/git visibility toggles)
  added to `SettingsSnapshot`, persisted per profile like every other
  MVP2 setting.
- **`ActivityBar.tsx` rewritten** to render from `settingsStore.state.activityBarConfig`
  instead of hardcoded `actions`/`bottomActions` arrays; "Home" stays
  fixed/first (not a customizable `ModuleId`). Right-click context menu
  gained "Move Up/Down in Activity Bar" and "Hide from Activity Bar"
  alongside the existing dock-move items.
- **New "Activity Bar" and "Status Bar" Settings categories**: checkboxes
  with up/down reorder, an icon `<select>`, and "Reset to Defaults" for the
  activity bar; per-segment visibility checkboxes for the status bar.
- **`StatusBar.tsx` rebuilt** (was a fully static placeholder) into a
  segmented component reflecting whichever pane (primary or split
  secondary) most recently had focus: selection count + total size,
  sort order + view mode (clickable target for follow-up), and a
  background-activity indicator (active toast count as a lightweight
  proxy, since per-operation progress isn't tracked separately). New
  `statusBarHelpers.ts` (pure, unit-tested) computes the selection
  summary and formats sort/size labels.
- **Explicitly deferred (documented in `docs/MVP2/README.md` §13):** disk
  free/used space and git branch/status — both need a new Rust
  command/dependency not yet in `Cargo.toml`; the git segment renders a
  placeholder "—" until that lands.
- **Verified:** `bun run typecheck` clean; `bun run test:ts` 258/258 (28
  new tests: `activityBarConfigHelpers.test.ts` 19, `statusBarHelpers.test.ts`
  9, plus settings-schema-version updates to existing tests); `cargo build`/
  `clippy` clean (no Rust changes this phase); `bun run build` clean; full
  E2E suite 35/35 (chromium workaround), including 4 new tests in
  `activitybar-statusbar.spec.ts` covering hide/reset, reorder, and
  status-bar segment toggling.

## ✅ MVP2 Phase 4: File Operation UX Hardening + Activity History (July 18, 2026)

Hardened every file operation (copy/cut/paste/delete/rename/create) with
toast feedback, OS-trash-backed soft delete, a unified undo/redo +
activity-history store, and pre-flight conflict resolution for same-
directory pastes.

- **Rust:** added the `trash` crate; `Delete` now moves to the OS trash
  (`trash::delete()`) instead of permanently removing; new
  `PermanentDelete` operation variant bypasses the trash entirely; new
  `restore_from_trash` command (list + restore-by-original-path via
  `trash::os_limited`) — **Windows/Linux only**, rejects gracefully with
  an "unsupported" error on macOS (no crate equivalent there). New
  `ConflictPolicy` enum (`autoRename` default / `overwrite` / `skip`)
  threaded through `Copy`/`Cut`, with a `skipped` flag on the response so
  a deliberate no-op (Skip) is distinguishable from a completed operation.
  4 new Rust unit tests (`cargo test` 39/39 total).
- **Unified activity-history / undo-redo store**
  (`activityHistoryStoreHelpers.ts` + `activityHistoryStore.ts`, new): a
  single newest-first `ActivityEntry` list backs both the undo/redo stack
  and the persistent history log (VS Code "Timeline"-style unification) —
  undo = most recent non-undone entry with an undo closure, redo = most
  recently undone entry whose redo chain hasn't been invalidated by a
  newer action. 17 new unit tests.
- **Wiring:** every file operation in `FileListView.tsx` (single-item ops,
  bulk delete, bulk paste) now records a toast (with an "Undo" action
  button where reversible) *additively* alongside the pre-existing status-
  bar feedback — the existing E2E assertions against the status-bar text
  were left completely untouched. Bulk delete runs sequentially (not
  `Promise.all`) to support real "N of M" progress and a mid-batch Cancel.
- **Conflict resolution UI:** a new modal (Overwrite / Skip / Keep Both /
  Cancel) triggers when pasting into the pane's *currently displayed*
  directory and a name collision is detected against the already-loaded
  entry list; pasting into a different subfolder still silently
  auto-renames (documented first-pass scope limitation — see
  `docs/MVP2/README.md` §3).
- **Global Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z / Ctrl+Y** shortcuts
  (`WorkspaceShell.tsx`) and **Edit menu Undo/Redo** entries
  (`registerDefaultCommands.ts`) both delegate to the same
  `activityHistoryStore`.
- **New "Delete Permanently"** context-menu action (distinct from the
  now-trash-based "Delete") with its own confirmation wording; its
  activity-history entry carries no undo closure.
- **New Activity History side panel** (`HistoryView.tsx`, new
  `history` ActivityBar module): entry list (newest-first), per-entry
  Undo/Redo, unread-count badge on the ActivityBar icon (clears on open),
  Clear All, and a substring search/filter box.
- **Settings:** new "Activity History" retention field (5–500 entries,
  default 50) in a new "File Operations" Settings category — currently a
  global setting, not yet split per-profile (see §10 scope note).
- Also fixed a pre-existing accessibility bug surfaced by this work: the
  toast container's individual toasts shared `role="status"` with the
  existing status-bar feedback element, causing `getByRole("status")` to
  resolve ambiguously in tests once toasts started appearing alongside it
  — removed the redundant per-toast role (the container's
  `aria-live="polite"` region already provides the announcement).
- Verified: `cargo build`/`clippy` clean, `cargo test` 39/39; `bun run
  typecheck` clean; `bun run test:ts` 226/226; `bun run build` clean; full
  E2E suite 31/31 (chromium workaround), including 4 new Phase 4 tests
  (delete+toast-undo, global Ctrl+Z, Delete Permanently, conflict dialog).

## ✅ MVP2 Phase 3: Real Terminal Panel (July 18, 2026)

Replaced the `TasksView.tsx` stub with a real, PTY-backed integrated
terminal.

- **Rust (`src-tauri/src/terminal.rs`, new module):** `portable-pty`-backed
  sessions keyed by UUID (`TerminalState`, `Mutex<HashMap<String,
  TerminalSession>>`), with async `terminal_spawn`/`terminal_write`/
  `terminal_resize`/`terminal_close` commands and a background reader
  thread emitting `terminal-output`/`terminal-exit` Tauri events. An
  `Arc<AtomicBool>` "closed" flag per session prevents the reader thread
  from emitting stale output/exit events after an explicit close. Covered
  by new Rust unit tests (`cargo test` 35/35 total, 3 new).
- **Frontend:** `xterm.js` + `@xterm/addon-fit`, dynamically `import()`-ed
  inside `TerminalPane.tsx` on mount rather than statically imported —
  keeps the main bundle small by letting Vite code-split xterm into its
  own ~332KB chunk (main bundle 197KB) instead of triggering a >500KB
  chunk warning. `TasksView.tsx` rebuilt from an 11-line placeholder into
  a tabbed terminal panel (add/close/switch tabs). `terminalStore.ts`
  holds tab/session state at **module scope** (not component scope) so
  the underlying shell process survives switching the activity-bar module
  away from and back to Tasks — `WorkspaceShell.tsx` fully unmounts the
  inactive module's view.
- **Preferences:** shell path override and terminal font size added to
  `settingsStoreHelpers.ts` (settings schema version bumped 2→3) and a new
  "Terminal" category in `SettingsDialog.tsx`.
- **Command palette:** registered `terminal.new` ("New Terminal").
- **Known limitation (documented fast-follow):** the xterm.js DOM instance
  is destroyed on `TasksView.tsx` unmount, so switching back to Tasks
  creates a fresh xterm view — the shell process and its state survive,
  but prior visible scrollback is not restored (only new output going
  forward is shown). Restoring visual scrollback across remounts is
  deferred.
- New unit tests: `terminalTabsHelpers.test.ts` (11), plus updated
  `settingsStoreHelpers.test.ts` coverage for the new terminal preference
  fields and version bump. New E2E: `terminal-panel.spec.ts` (1 test)
  asserting the "desktop app only" fallback renders in the web/test
  context, since real PTY I/O can't be exercised in a browser-only
  Playwright run against the web dev server (covered by Rust unit tests
  instead).
- Verified: `bun run typecheck` clean, `bun run test:ts` 207/207, `cargo
  build`/`cargo clippy` clean (no new warnings), `cargo test` 35/35,
  `bun run build` clean (code-split xterm chunk), full E2E 27/27 (ad-hoc
  chromium run, msedge unavailable in this sandbox).

## ✅ MVP2 Phase 2: Menu Bar, Command Palette, Main Toolbar — First Pass (July 18, 2026)

Wired up the previously non-functional menu bar (`Header.tsx`'s File/Edit/
Selection/View/Go buttons), a new fuzzy-search command palette, and a new
main toolbar — all backed by a single shared command registry
(`commandRegistry.ts`, built in Phase 0) so none of the three surfaces has
divergent logic.

- **`DropdownMenu.tsx`** (new): generic, keyboard-navigable (arrows/Enter/
  Esc, mouse hover) menu component, reused for all five menu-bar buttons.
  Lists whatever commands are registered under a given category and are
  currently enabled (`when` predicate).
- **`CommandPalette.tsx`** (new): Ctrl/Cmd+Shift+P overlay, fuzzy-filters
  the full command list via `commandPaletteHelpers.ts` (subsequence match
  with word-start/contiguous bonuses), Enter executes + closes, Esc closes.
- **`MainToolbar.tsx`** (new): fixed default button set (New File, New
  Folder, Refresh, Rename, Delete, Copy, Cut, Paste, Toggle Split) rendered
  as a new toolbar row under the header; buttons disable themselves via
  the same `when` predicates as the menu/palette entries. Full user
  configurability (add/remove/reorder, icon+label mode) is **not yet
  built** — documented as a fast-follow in `docs/MVP2/README.md` §12.
- **`paneCommandHandlers.ts`** (new): a routing facade `FileListView.tsx`
  registers its existing local file-operation functions into on mount
  (new/rename/delete/copy/cut/paste/refresh/select-all/clear-selection),
  rather than duplicating that logic at the menu/palette/toolbar layer.
  First-pass scope is the **primary pane only**; secondary/split-pane
  parity is a documented fast-follow, consistent with the "primary is the
  anchor" precedent already used for cross-pane tab moves.
- **`registerDefaultCommands.ts`** (new): registers the actual command set
  (File: New File/New Folder/Refresh; Edit: Rename/Delete/Copy/Cut/Paste;
  Selection: Select All/Clear Selection; View: density presets, panel
  toggles, split toggle, Open Settings, Show All Commands) into the shared
  registry once at app startup.
- Not yet implemented (tracked in `docs/MVP2/README.md` §1/§8/§12): Go menu
  (Back/Forward/Up/Home/Recent/Go to Path), New Window/Tab, Open Location,
  Close Tab/Window, Exit, Undo/Redo (waits on Phase 4), Invert Selection,
  Find in Folder, a mouse/status-bar affordance to open the command
  palette, and toolbar user-configurability.
- New CSS: `.header-menu-item-wrapper`/`.dropdown-menu*` (menu), `.main-
  toolbar*` (toolbar, new `"toolbar"` grid row added to `.workspace-shell`),
  `.command-palette*` (palette overlay).
- New unit tests: `dropdownMenuHelpers.test.ts` (12), `commandPaletteHelpers
  .test.ts` (8) — total suite now 191/191 passing.
- New E2E spec: `menu-palette-toolbar.spec.ts` (4 tests) covering menu-item
  execution, the File→New Folder dialog flow, command palette open/filter/
  close, and toolbar button count. Full E2E suite: 26/26 passing (ad-hoc
  chromium run, msedge unavailable in this sandbox).
- Verified: `bun run typecheck` clean, `bun run test:ts` 191/191, `cargo
  build` clean (no Rust changes), `bun run build` clean, full E2E 26/26.

## ✅ MVP2 Phase 1: File Tree Expand/Collapse Bug Root-Caused and Fixed (July 18, 2026)

Root-caused `docs/MVP2/README.md` §14. The explorer tree fetches the whole
subtree up front via `read_dir_tree(rootPath, maxDepth: 4)` — expand/collapse
itself never makes an IPC call, so this was **not** the same root cause as
the earlier Search/File-gutter freeze bug (already fixed in a prior
session). The actual bug: `mapDtoToTreeNode` unconditionally marked every
directory node `childrenLoaded: true`, regardless of whether the backend's
recursion had actually reached it or was truncated by `maxDepth`. For any
directory sitting at or beyond that depth boundary, the truncated (empty)
`children` array was taken at face value — so a subdirectory several
levels deep either showed no expand caret at all, or showed one that
expanded to reveal nothing, even though it had real contents. No lazy-load
existed to fetch the missing children on demand.

**Fix** (`src/mainview/utils/fileTreeViewHelpers.ts`, new pure/testable
module + `FileTreeView.tsx` wiring):

- `mapDirTreeDtoToTreeNode` now tracks depth and only marks a directory
  `childrenLoaded: true` when its recursion definitely completed (depth <
  `maxDepth`); nodes at the fetch boundary are `childrenLoaded: false`
  ("unknown, not yet fetched") regardless of their apparent child count.
- `needsLazyChildrenLoad` / `replaceNodeChildrenInTree` (immutable,
  path-only cloning so sibling subtrees keep their object identity) back a
  new `onExpand` handler on the tree's `createTreeState` config: expanding
  a not-yet-loaded node now fetches its children via `read_dir_tree` scoped
  to that path and merges them into the existing tree, with an in-flight
  guard to avoid duplicate fetches on rapid re-expansion.
- The generic `@tycho/solid-tree` package itself needed no changes — its
  `onExpand`/`toggleNode` primitives were already correct; the bug and fix
  are entirely in this app's tree-data mapping layer.

Verified: `bun run typecheck` clean, `bun run test:ts` 171/171 passing (11
new unit tests for `fileTreeViewHelpers.ts` covering the depth-boundary
`childrenLoaded` logic and the immutable children-replace helper), `cargo
build` clean (no Rust changes needed), `bun run build` clean, full E2E
suite 22/22 passing (chromium). No related freeze reproduced.

## ✅ MVP2 Phase 0: Foundation Infrastructure Landed (July 18, 2026)

Kicked off MVP2 implementation (see `docs/MVP2/README.md`) with the shared
infrastructure most later phases build on:

- **Command registry** (`src/mainview/state/commandRegistry.ts` +
  `src/mainview/utils/commandRegistryHelpers.ts`): single source of truth
  for user-invocable commands (id/label/category/handler/keybinding/`when`
  enablement), to be consumed by the menu bar, command palette, main
  toolbar, and directory-hotlist keybindings in later phases so they never
  diverge.
- **Toast/notification service** (`src/mainview/state/toastStore.ts` +
  `src/mainview/utils/toastStoreHelpers.ts` +
  `src/mainview/components/ToastContainer.tsx`): queued, auto-dismissing
  (or sticky) toasts with an optional action button, mounted globally in
  `WorkspaceShell.tsx`. File-op UX hardening (Phase 4) will wire this into
  every copy/cut/paste/delete/rename/move.
- **Settings dialog shell** (`src/mainview/state/settingsDialogState.ts` +
  `src/mainview/components/SettingsDialog.tsx`): a modal with a
  category-list layout, seeded with a "General" category migrated from the
  ActivityBar's existing quick-settings popover (density, pane display
  toggles). Opened via a new "More settings…" link in that popover. Later
  phases (terminal shell/font, Open With associations, activity history
  retention, toolbar/activity-bar customization) register their own
  categories here instead of inventing new surfaces.
- Decided to defer the full `WorkspaceProfile` schema extension
  (favorites/toolbarConfig/activityBarConfig/statusBarConfig/
  activityHistoryRetention) to be added incrementally by the phase that
  first needs each field, rather than one large upfront migration —
  smaller, independently-testable changes, consistent with this project's
  existing incremental-migration pattern (`WORKSPACE_STATE_VERSION`).

Verified: `bun run typecheck` clean, `bun run test:ts` 160/160 passing
(11 new unit tests for the two new helper modules), `bun run build` clean.

Next: Phase 1 (file-tree expand/collapse reliability fix), then Phase 2
(menu bar + command palette + main toolbar) on top of this registry.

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

## Historical MVP1 Snapshot

The entries below record work completed during April and May 2026. They are
retained as implementation history, not current project status. MVP1 is now
complete and MVP2 is active; use the status summary at the top of this document
for the authoritative current milestone.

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
