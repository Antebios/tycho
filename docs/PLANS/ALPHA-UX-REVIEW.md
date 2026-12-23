# Alpha UX Review

> **Workstream status (December 21, 2026):** ACTIVE. This plan tracks the
> Alpha UX work. The owner's goal is to deliver every recommendation and the
> [render series](../renderings/12-Alpha-UX-Review/). The plan is retired only
> when nothing remains open, including the deferred R16 and R18. Each
> recommendation carries a [status](#status-legend).
>
> - **Done:** R1–R15, R17, R19–R22 and all ten [Render Parity](#render-parity)
>   items. The owner confirmed the [final manual checks](../MANUAL-TESTING.md#alpha-ux-november-26-pass)
>   on Windows and Linux December 21. R14 is also accepted on macOS.
> - **Deferred:** R16 and R18, to their MVP3/MVP4 slots.
>   The [adaptive workspace](ADAPTIVE-DUAL-PANE-WORKSPACE.md) adds an
>   independent command/button for temporary selection review. It does not
>   change Space or F3 or deliver R18's Git and nesting work.
>
> **Order (owner, November 26):** Render Parity, then R15, then R22.
>
> **Known gap (November 26), fixed the same day by R15:** `Ctrl+B`, `Ctrl+J`,
> and `F5` appeared in menus, tooltips, and the User Manual, but nothing
> handled them, because command keybindings were display-only (F8).
>
> Drafted October 12, 2026 on Windows 11 from commit `433d9cc` on
> `feature/cleanup-ux`. The review itself changed only documentation and
> static renderings. Adopted items are implemented through their group plans.
> The P0/P1 group plans were retired October 31 (see [HISTORY](../HISTORY.md)).

## Goal

Review Tycho's shell and File Lister against the alpha persona, record
evidence-backed findings, rank recommendations, and illustrate the most
valuable changes in the static render series
[12-Alpha-UX-Review](../renderings/12-Alpha-UX-Review/). Adoption happens
later, one recommendation group at a time, through separate plans and ADR
amendments.

## Persona

- A power developer working on corporate Windows 11 without administrator
  rights and on Linux (Omarchy/Hyprland). macOS is a supported target, but the
  owner has no Mac for validation.
- Comes from Directory Opus, Total Commander, and the VS Code Explorer; expects
  keyboard-first dual-pane work, a VS Code-like workspace, and Open VSX
  extensibility.
- Primary display: 1920 × 1080 at 125% scaling, which is 1536 × 864 CSS
  pixels. Every measurement and screenshot in this review uses that viewport.

## Decisions

Confirmed by the owner on October 12, 2026:

| Topic | Decision |
| --- | --- |
| Deliverable | Static renders and written recommendations only; no application code changes in this workstream. |
| Docking default | VS Code default: Explorer in the left **Primary** side bar (`Ctrl+B`); Details and Preview in the right **Secondary** side bar, collapsed by default. This matches the existing [user manual](../USER-MANUAL.md#tour-of-the-interface). |
| Keymap | VS Code-style default, with an optional Commander (Total Commander/Directory Opus) preset as later work. |
| Target display | 1536 × 864 CSS pixels. |
| Render scope | 01 Current Baseline (annotated), 02 Compact Alpha Shell, 03 Go to Anything, 04 Commander Workflow, 05 Extensions Hub. Quick Look and small-laptop fit remain written recommendations. |
| Alpha milestone | Not defined yet. P0/P1 are relative to the first external preview; [ROADMAP](../ROADMAP.md) is unchanged. |
| Git | The owner reviews, commits, and pushes. Agents do not commit, push, or discard changes. |

Later decisions by the owner:

| Date | Topic | Decision |
| --- | --- | --- |
| November 26, 2026 | Delivery | This plan tracks the work toward one goal: delivering every recommendation and the render series. Implementation happens through the group plans, and the plan is retired only when nothing is left, including R16 and R18. |
| November 26, 2026 | Keymap | Tycho is unreleased, so R15 may replace any current shortcut. The owner reviews the proposed VS Code default and Commander tables before the switch ([ADR-030](../DECISIONS.md#adr-030-one-keybinding-service-dispatches-commands-by-context), Unreleased Keymap Amendment). |
| November 26, 2026 | Order | [Render Parity](#render-parity), then R15, then R22. |
| November 26, 2026 | R22 | The Pane Action Bar is on by default for fresh profiles. Copy To… and Move To… stay on the default main toolbar. Compare Folders compares one level in v1. |

## Method

Measurements come from source CSS and TypeScript at `433d9cc`, assuming a fresh
profile with no stored layout. The only real capture of the current UI is the
lister-only Windows baseline
[selected-clean-layout-edge-win32.png](../../tests/e2e/lister-sections.spec.ts-snapshots/selected-clean-layout-edge-win32.png);
the full-shell baseline in the render series is a reconstruction from those
measured values.

## Findings

| ID | Finding | Evidence |
| --- | --- | --- |
| F1 | The main window opens at 800 × 600, uncentered, and never restores its size or position. With default docks, the File Lister is about 152 px wide at that size. | [tauri.conf.json](../../src-tauri/tauri.conf.json#L14-L21); [`finish_startup_splash`](../../src-tauri/src/lib.rs#L2939) only shows the window |
| F2 | Every side module docks right by default. The left **Primary** dock stays visible but empty ("No modules docked to Primary.") in a 280 px column, and the right strip shows three tabs plus "+4", hiding Details and Preview. The user manual says Explorer lives in Primary. | [`createDefaultPanelState`](../../src/mainview/state/panelStoreHelpers.ts#L72); [`RIGHT_TABS_VISIBLE_MAX`](../../src/mainview/components/WorkspaceShell.tsx#L533); [empty dock](../../src/mainview/components/WorkspaceShell.tsx#L604) |
| F3 | At 1536 × 864, fixed chrome uses 446 px: title 28, main toolbar 32, workspace toolbar 30, pane tabs 27, path row 35, column header 26, pane footer 26, bottom panel 220, status bar 22. About 16 entries remain visible below two section headers. | [shell grid](../../src/App.css#L230-L245); [panel header](../../src/App.css#L1543); [tabs](../../src/mainview/components/views/FileListView.css#L656), [path row](../../src/mainview/components/views/FileListView.css#L786), [column header](../../src/mainview/components/views/FileListView.css#L1933), [footer](../../src/mainview/components/views/FileListView.css#L2391) |
| F4 | The bottom panel opens at 220 px, and the Terminal view starts a shell when it mounts, so every launch spawns a shell. | [TasksView.tsx](../../src/mainview/components/views/TasksView.tsx#L32) |
| F5 | Unfinished surfaces ship visible: the Git module is a text placeholder, and the status-bar Git segment defaults on and shows "—". | [GitView.tsx](../../src/mainview/components/views/GitView.tsx#L3); [`DEFAULT_STATUS_BAR_SEGMENTS`](../../src/mainview/utils/settingsStoreHelpers.ts#L248) |
| F6 | Menus list only enabled commands, so unavailable items disappear instead of greying out, contrary to the [MVP2 §1](../MVP2/README.md) acceptance text. No command uses the `Go` category, so the Go menu shows "No commands available". | [DropdownMenu.tsx](../../src/mainview/components/DropdownMenu.tsx#L109-L111); [`listEnabledCommands`](../../src/mainview/utils/commandRegistryHelpers.ts#L43); [registerDefaultCommands.ts](../../src/mainview/state/registerDefaultCommands.ts) |
| F7 | The path row uses Unicode ‹ › ⟳ buttons and has no Up button. Text **Copy Path** and **Edit Path** buttons are on by default and wrap to two lines, as the committed baseline shows. Breadcrumb separators are plain `/` with no sibling-folder dropdowns or completion. | [nav buttons](../../src/mainview/components/views/FileListView.tsx#L4990-L5020); [path actions](../../src/mainview/components/views/FileListView.tsx#L5116-L5139); [`showPathActionButtons`](../../src/mainview/utils/settingsStoreHelpers.ts#L534) |
| F8 | Keyboard gaps: Enter opens only folders (files open only on double-click); there is no Backspace or Alt+↑ parent and no Alt+←/→ history; PageUp/PageDown do not move the cursor; Ctrl+Arrow behaves like Arrow and there is no Ctrl+Space toggle; the secondary pane ignores Shift with Arrow/Home/End; Ctrl+Tab cycles the primary pane's tabs regardless of focus. Command keybindings are display-only strings, so presets and rebinding are not possible yet. | [`handleRowDblClick`](../../src/mainview/components/views/FileListView.tsx#L473); [primary keys](../../src/mainview/components/views/FileListView.tsx#L3166-L3240); [secondary keys](../../src/mainview/components/views/SplitPaneView.tsx#L1511-L1565); [Ctrl+Tab](../../src/mainview/components/WorkspaceShell.tsx#L385); [keybinding field](../../src/mainview/utils/commandRegistryHelpers.ts#L6) |
| F9 | There is no quick jump to folders. The title bar's spacer is reserved for a search box whose stub is hidden, and the Command Palette lists commands only. | [`SHOW_FIND_IN_PROJECT`](../../src/mainview/components/Header.tsx#L16); [header spacer](../../src/mainview/components/Header.tsx#L141); [commandPaletteHelpers.ts](../../src/mainview/utils/commandPaletteHelpers.ts) |
| F10 | Custom window controls render identically on every OS: macOS expects native traffic lights on the left, and tiling compositors such as Hyprland make them redundant. | [WindowControls.tsx](../../src/mainview/components/WindowControls.tsx#L12) |
| F11 | Default toolbar buttons repeat keyboard and context-menu basics (New File, New Folder, Refresh, Rename, Delete, Copy, Cut, Paste, Toggle Split) instead of dual-pane or developer actions. | [`MAIN_TOOLBAR_COMMANDS`](../../src/mainview/utils/mainToolbarConfigHelpers.ts#L35-L45) |
| F12 | The status bar repeats the pane footer (selection and sort/view) and shows "Idle" when nothing runs. | [status segments](../../src/mainview/utils/settingsStoreHelpers.ts#L241-L253) |
| F13 | Settings search filters category names only; it cannot find an individual setting. | [`visibleCategories`](../../src/mainview/components/SettingsDialog.tsx#L355-L362) |
| F14 | The Activity Bar gear opens a **Pane display settings** popover. Its two checkboxes (Copy/Edit Path buttons and the split-pane close button) duplicate **Settings → General → Pane display**, and its only other control, **More settings…**, opens Settings. | [gear popover](../../src/mainview/components/ActivityBar.tsx#L104-L161); [Pane display](../../src/mainview/components/SettingsDialog.tsx#L1019-L1058) |
| F15 | The path buttons carry hidden duties. Every Copy Path route — the row context menu, the Edit menu, and the Command Palette — reports "Copied" or "Copy failed" only by relabeling the **Copy Path** button, so it gives no feedback while the buttons are hidden. The secondary pane has no `Ctrl+L`; its path can be edited only by clicking the empty breadcrumb area or the **Edit Path** button. | [copy routes](../../src/mainview/components/views/FileListView.tsx#L3582-L3635); [only feedback](../../src/mainview/components/views/FileListView.tsx#L5124-L5128); [primary `Ctrl+L`](../../src/mainview/components/views/FileListView.tsx#L3019-L3029); [secondary path edit](../../src/mainview/components/views/SplitPaneView.tsx#L1293-L1305) |

## Strengths To Keep

- Focused-pane feedback: accent frame, tinted footer, and tab accent
  ([FileListView.css](../../src/mainview/components/views/FileListView.css#L2461)).
- Directory tabs, saved tab groups, and `Ctrl+Shift+T` reopen.
- Marquee selection versus name-zone file drag.
- Favorites with the `Ctrl+Alt+<key>` Directory Hotlist, plus Libraries.
- Batch rename with preview and the conflict dialog's deterministic Keep Both
  names.
- The Search module's regex, content, and metadata filters.
- The declarative theme pipeline with opt-in Open VSX browsing.
- Recursive toolbar customization, Lua contributions, and local executable
  approval.

## Space Budget At 1536 × 864

| Region | Current | Proposed |
| --- | ---: | ---: |
| Title bar | 28 | 30 (hosts the Command Center) |
| Main toolbar | 32 | 32 |
| Workspace display toolbar | 30 | 0 (Layout popover) |
| Pane tab strip | 27 | 27 |
| Path row | 35 | 33 |
| Column header | 26 | 26 |
| Pane footer | 26 | 24 |
| Bottom panel | 220 | 0 (collapsed) |
| Status bar | 22 | 22 |
| **Fixed chrome** | **446** | **194** |
| List viewport | 418 | 670 |
| Visible 22 px entries | ~16 (two section headers) | ~30 folders-first, ~27 with sections |
| Center width | 888 (empty 280 px Primary + 320 px Secondary) | 1228 (260 px Explorer, Secondary collapsed) |
| Split pane width | ~441 each | ~611 each; ~451 with Preview open |

## Recommendations

Priority: **P0** is a first-external-preview blocker and is mostly a default
change; **P1** is preview polish that reuses existing capabilities; **P2**
follows the preview and belongs in the noted milestone. Size is relative:
S, M, or L. The owner filled **Decision** during [Phase F](#phase-f-adoption-review);
**Status** tracks delivery.

### Status Legend

- **Done**: implemented and accepted on Windows and Linux. A G number in
  parentheses names a [Render Parity](#render-parity) follow-up for the
  same surface.
- **In progress**: work has started; the group plan tracks its steps.
  **In progress (acceptance)** means the code is complete and passes the
  automated checks, and at least one platform pass remains.
- **To do**: adopted and decided; no work has started.
- **Deferred**: waits for a later milestone slot. Deferred items still keep
  this plan open.

| ID | Status | Recommendation | Priority | Size | Findings | ADR or doc impact | Render | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | **Done** | Window geometry: first run uses about 80% of the monitor work area, centered; persist size, position, and maximized state; minimum about 720 × 480; collapse side docks when the center would fall below about 420 px. | P0 | M | F1 | [DEVELOPMENT-TOOLS](../DEVELOPMENT-TOOLS.md) if a window-state plugin is chosen | 01 | **Adopted** October 13 — plan retired to [HISTORY](../HISTORY.md) |
| R2 | **Done** (`Ctrl+B`/`Ctrl+J` dispatch since R15) | VS Code docking defaults: Explorer and Search in the left Primary dock (260 px); Details, Preview, and Help in the right Secondary dock, collapsed; Terminal and Activity History in the bottom dock, collapsed. The terminal starts only when first opened; add `` Ctrl+` `` beside `Ctrl+J`. | P0 | M | F2, F3, F4 | Panel-state default change; [USER-MANUAL](../USER-MANUAL.md) | 01, 02 | **Adopted** October 13 — plan retired to [HISTORY](../HISTORY.md) |
| R3 | **Done** | Hide unfinished surfaces by default — the Git module and Git status segment — until the MVP3 Git plugin exists. | P0 | S | F5 | None | 01, 02 | **Adopted** October 13 — plan retired to [HISTORY](../HISTORY.md) |
| R4 | **Done** (G7) | Menus show unavailable items greyed out with shortcut hints. Populate **Go**: Back, Forward, Up, Home, Go to Path, Go to Anything, Recent ▸, Favorites ▸. | P0 | S | F6 | Aligns code with [MVP2 §1](../MVP2/README.md) | 02, 03 | **Adopted** October 13 — plan retired to [HISTORY](../HISTORY.md) |
| R5 | **Done** | Path row: icon Back, Forward, Up, and Refresh buttons. Remove the text **Copy Path** and **Edit Path** buttons and their setting: edit by clicking the path or pressing `Ctrl+L` in either pane; copy from the path field's context menu, with `Ctrl+L` then `Ctrl+C`, or with **Edit → Copy Path** when nothing is selected. | P0 | M | F7, F15 | [USER-MANUAL](../USER-MANUAL.md#keyboard-reference) | 02 | **Adopted** October 13 — [design](#r5-path-row-without-text-buttons), plan retired October 30 (see [HISTORY](../HISTORY.md)) |
| R6 | **Done** | Keyboard basics: Enter opens files; Backspace and Alt+↑ go to the parent; Alt+←/→ move through history; PageUp/PageDown move the cursor (Shift extends); Ctrl+Arrow moves the cursor without selecting and Ctrl+Space toggles; the cursor outline differs from the selection fill; Ctrl+Tab follows the focused pane; both panes support Shift range keys. | P0 | M | F8 | [USER-MANUAL](../USER-MANUAL.md#keyboard-reference) shortcut tables | 04 | **Adopted** October 13 — plan retired to [HISTORY](../HISTORY.md) |
| R7 | **Done** (G2) | Remove the workspace display toolbar row by default. Layout, Control Visibility, Density, and New-tab Organization move into a title-bar Layout popover and the View menu; Split becomes a segmented control at the end of the main toolbar. | P1 | M | F3 | Amends ADR-023 in [DECISIONS](../DECISIONS.md) | 02 | **Adopted** October 14 — plan retired to [HISTORY](../HISTORY.md); accepted on Windows October 16 |
| R8 | **Done** (G1) | Command Center and Go to Anything (`Ctrl+P`): fuzzy search across open tabs in both panes, Favorites/Hotlist, frecency-ranked Recent, Places, Libraries, and saved tab groups. `>` lists commands (`Ctrl+Shift+P` opens with it prefilled), `@` lists per-profile-configurable Favorites, Libraries, and tab groups, and a typed path offers Tab completion. Enter opens, Ctrl+Enter opens a new tab, Alt+Enter targets the other pane. `Ctrl+P` opens Go to Anything even with terminal focus. | P1 | L | F6, F9 | ADR-029 quick-open contract | 03 | **Complete** — accepted October 16, 2026; plan retired to [HISTORY](../HISTORY.md) |
| R9 | **Done** (G6, G8) | Dual-pane commands: **Copy To…** and **Move To…** (destination prefilled with the other pane's folder, existing conflict policy), Swap Panes, Mirror Folder to Other Pane, and Focus Other Pane. Each pane footer shows items, selection size, and free space; the status bar becomes global (operations, notifications, profile) and hides selection/sort segments by default. | P1 | M | F12 | [ARCHITECTURE](../ARCHITECTURE.md) for a free-space query | 04 | **Adopted** October 14 — plan retired to [HISTORY](../HISTORY.md); accepted on Windows October 16 |
| R10 | **Done** (G3) | Developer toolbar defaults: New Folder and New File; Copy To… and Move To…; **Terminal Here** (the built-in terminal at the folder); a suggested **Open in VS Code** that detects a per-user install and requires one-time local approval under ADR-027; Rename and Delete; the R7 Split segmented control and Swap. | P1 | M | F11 | ADR-027 approval flow unchanged | 02 | **Adopted** October 14 — plan retired to [HISTORY](../HISTORY.md); implemented with an ADR-027 Detached Launch Amendment, done on Windows October 15 |
| R11 | **Done** (G4) | Breadcrumb: chevron separators that open sibling-folder lists, native separators and drive roots on Windows, and Tab completion in edit mode. | P1 | M | F7 | None | 02, 03 | **Adopted** October 14 — plan retired to [HISTORY](../HISTORY.md); done on Windows October 15 |
| R12 | **Done** | Selection tools: Select by Pattern…, Invert Selection, and Select Same Extension. | P1 | S | — | Completes [MVP2 §1](../MVP2/README.md) leftovers | 04 | **Adopted** October 14 — plan retired to [HISTORY](../HISTORY.md); done on Windows October 14 |
| R13 | **Done** | Setting-level search that matches individual setting labels and descriptions, not only category names. | P1 | M | F13 | None | — | **Adopted** October 14 — plan retired to [HISTORY](../HISTORY.md); done on Windows October 15 |
| R14 | **Done** | Platform title bars: native traffic lights through an overlay title bar on macOS; a Linux **Window controls: Auto / Show / Hide** setting whose Auto mode hides them on tiling compositors such as Hyprland. | P1 | M | F10 | ARCHITECTURE | 02 (Linux state) | **Accepted and closed** October 16 — plan retired to [HISTORY](../HISTORY.md) |
| R15 | **Done** | Central keybinding service with `when` contexts, enabling keymap presets — VS Code default; Commander with F3 View, F4 Edit, F5 Copy, F6 Move, Shift+F6 Rename, F7 New Folder, F8 Delete, Tab switch pane, Ctrl+U swap, Insert/Space select, Ctrl+R refresh — plus an optional function-key bar and user rebinding. Slot: MVP3 Settings ("Keyboard shortcuts customization"). | P2 | L | F8 | New ADR; [ROADMAP MVP3 Settings UI](../ROADMAP.md#settings-ui) | 04 | **Adopted** November 5. [ADR-030](../DECISIONS.md#adr-030-one-keybinding-service-dispatches-commands-by-context) was decided November 26 with the Unreleased Keymap Amendment. Implemented November 26: both keymaps, the function-key bar, and rebinding; the owner delegated the keymap tables for review before commit. [Plan](KEYBINDING-SERVICE.md). |
| R16 | **Deferred** | Extensions as an Activity Bar module: installed color, file-icon, and product-icon themes, Lua packages, and personal `init.lua`; opt-in Open VSX browsing; capability badges; and an honest "contains code — not supported yet" label for executable VSIX. Settings keeps configuration. Slot: MVP3 plugin settings UI. | P2 | L | — | ADR-017 and ADR-026 boundaries unchanged | 05 | **Deferred** November 5 — MVP3 plugin settings UI |
| R17 | **Done** | Folder sizes on demand in the Size column (reusing `compute_path_metadata`) and a date-format option (Locale, ISO, Relative). Slot: MVP4 File Lister refinements. | P2 | M | — | None | — | **Adopted** November 5. Implemented November 5–6 and accepted on Linux and Windows November 6. Plan retired November 26 (see [HISTORY](../HISTORY.md)). |
| R18 | **Deferred** | Quick Look (Space in the VS Code keymap, F3 in Commander), a reserved row slot for Git decorations, and file nesting/compact folders. Slot: MVP3 Preview and Git plugins, MVP4. | P2 | L | — | MVP3 plugin scope | — | **Deferred** November 5 — MVP3 Preview/Git plugins and MVP4 |
| R19 | **Done** | Group Activity Bar icons by dock (Primary, Secondary, Bottom) so users learn where a module opens. Slot: MVP4 Explorer UX redesign. | P2 | S | F2 | None | 02 | **Adopted** November 5. Implemented November 5–6 and accepted on Linux and Windows November 6. Plan retired November 26 (see [HISTORY](../HISTORY.md)). |
| R20 | **Done** | Converge FileListView and SplitPaneView keyboard and path-row handling into one pane controller before Commander work. Prerequisite for R6, R9, and R15. | P2 | L | F8 | ARCHITECTURE | — | **Adopted** November 5, first in order. Implemented November 5 and accepted on Linux and Windows November 6. Plan retired November 26 (see [HISTORY](../HISTORY.md)). |
| R21 | **Done** (R21a, R21b) | Retire the gear's Pane display popover. The gear opens a VS Code-style **Manage** menu — Command Palette, Settings, Keyboard Shortcuts, Extensions, Themes, Layout, and Manage Profiles — and the split-pane close toggle stays only in Settings. P0 because it ships with R5. | P0 | M | F14 | [USER-MANUAL](../USER-MANUAL.md#tour-of-the-interface); [MANUAL-TESTING](../MANUAL-TESTING.md#3-settings-dialog-shell) | — | **Adopted** October 13 — [design](#r21-manage-menu), plan retired October 30 (see [HISTORY](../HISTORY.md)) |
| R22 | **Done** | **Pane action bar** between split panes, vertical or horizontal with the split: absolute-direction Copy/Move →/←, Swap, Mirror, Compare Folders (marks in both panes), Compare Files, Select Same Names, and Synchronize (MVP4). **Settings → Pane Action Bar** enables it and edits its buttons with the main toolbar's editor, including approved executables such as Beyond Compare with new two-pane template variables and an **Open and keep running** launch mode. Added October 15 at the owner's request. | P2 | L | — | Amends ADR-027 (second surface, per-surface trust, two-pane context, detached launch for configured executables) | 06 | **Adopted** November 5. ADR-027 amendment recorded November 5; open questions answered November 26. Implemented November 26 after R15: the bar, Compare Folders and Compare Files, per-surface approvals, two-pane variables, and detached launch. [Plan](PANE-ACTION-BAR.md). |

## Render Parity

Added November 26, 2026. Each item below is an element of the
[render series](../renderings/12-Alpha-UX-Review/) that the shipped UI did not
match on November 26. The shipped UI already matched everything else in
renders 01–03, along with 04's dual-pane commands. Render 04's Commander
keymap, function-key bar, and amber marks are covered by R15. Render 05 is
R16, and render 06 is R22. Each item names the recommendation it follows.
All ten were implemented on November 26 and passed the owner's
[acceptance checklist](../MANUAL-TESTING.md#alpha-ux-render-parity)
on Windows and Linux on December 21.

| ID | Status | Render | Rendered | Before (November 26) | Implemented (November 26) | Follows |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | **Done** | 02, 03 | A centered title-bar **Command Center**: the focused folder, its path, and the Go to Anything shortcut. The title bar is 30 px. | An icon-only Go to Anything button and a 28 px title bar. | The Command Center shows the folder, its middle-truncated parent (`~` for the home folder on Linux and macOS), and the shortcut. It shrinks to an icon when the compact toolbar shares the title bar. The title bar is 30 px. | R8 |
| G2 | **Done** | 02 | The Primary, Panel, Secondary, and Layout title-bar toggles show a pressed state. | No pressed state. | The toggles run their registered commands and show pressed while their dock is open; Layout comes last and shows pressed while its popover is open. | R7 |
| G3 | **Done** | 02 | An amber dot on **Open in VS Code** while it still needs one-time local approval. | Approval is asked only at the first launch. | Rust's `vscode_status` reports the detected install and the profile's approval. The button shows an amber dot and explains it in its tooltip until approved. | R10 |
| G4 | **Done** | 02 | Narrow split panes collapse the leading breadcrumbs into `…`, so the current folder stays visible. | The trail scrolls horizontally. | Leading crumbs collapse into a `…` button whose **Parent folders** menu opens any of them. | R11 |
| G5 | **Done** | 02 (`budget`) | A 33 px path row and a 24 px pane footer. | 35 px and about 26 px. | 33 px and 24 px. | Space budget |
| G6 | **Done** | 02 | A global status bar: profile and file operations on the left; the Go to Anything shortcut and a notifications bell on the right. | Activity shows "Idle" or "N active", plus profile. | Profile and "No file operations" or "Copying…" on the left; **Go to…** and an Activity History bell with the unread count on the right. New `operations` and `goTo` segments replace "Idle". | R9 |
| G7 | **Done** | 03 (`go-menu`) | The Go menu ends with **Focus Other Pane**. | Only in View → Layout. | Go ends with **Focus Other Pane**, greyed out without a split. | R4 |
| G8 | **Done** | 04 (`copy`) | The Copy To/Move To dialog lists the sources and their total size, offers a conflict choice (Ask each time, Skip, Keep both, Overwrite), completes the path with Tab, and has a disabled **Queue (MVP4)** button. | A destination field only. | As rendered. Tab completes only after typing, so it still moves focus in an untouched field. | R9 |
| R21a | **Done** | R21 design | A dot on the Manage gear when something needs action, such as a Lua package awaiting approval or a theme that failed to load. | Deferred by the Path Row And Manage Menu plan until a source was wired. | The gear shows a dot, and the Manage menu explains it under Extensions or Themes, while a Lua package or `init.lua` awaits approval, extensions fail to load, or an icon theme fails. | R21 |
| R21b | **Done** | R21 design | **Themes ▸** Color Theme…, File Icon Theme…, and Product Icon Theme… pickers. | A single **Themes…** item that opens Settings → Appearance. | A **Themes ▸** submenu opens three pickers that preview as you move; `Escape` restores the previous theme. | R21 |

**Intentional deviation:** the renders show folders-first with a hairline
divider. The owner kept **Sections** as the new-tab default
([Open Question 2](#open-questions)), so there is no work.

**Not gaps:** renders 01 and 02 share their fixtures and drawing code. Details
that also appear in 01's reconstruction of the shipped UI are drawing
simplifications, not proposals. These include the Explorer's flat section
rows, folder icons on tabs, uppercase column headers, `~` as the first Linux
crumb, and the gear above a profile dot. The toolbar labels are there "for
review legibility" (02 DESIGN); **Icons and labels** is a display option. The
copy icon inside the path field is optional.

## Adopted Designs

Adoption fixes a design; code still waits for the group's own plan (see
[Phase F](#phase-f-adoption-review)). R5 and R21 form one group, **Path Row
And Manage Menu**: removing the path buttons empties the gear popover, so
both ship together. Neither needs an ADR change.

### R5: Path Row Without Text Buttons

Adopted by the owner on October 13, 2026. This replaces the earlier "off by
default" wording: the buttons and their setting are removed, not hidden. The
buttons duplicate click-to-edit, `Ctrl+L`, and the Copy Path commands, and at
default widths they wrap to two lines (F7).

- **Remove** the **Copy Path** and **Edit Path** buttons from both panes, the
  `showPathActionButtons` setting, and its checkboxes in the gear popover and
  in **Settings → General → Pane display**.
- **Keep** the icon Back, Forward, Up, and Refresh buttons, the breadcrumb
  (R11), and the view-mode control in the path row.
- **Edit the path:** click the empty breadcrumb area or press `Ctrl+L` in
  either pane; **Go → Go to Path…** (R4) is the menu route. The field selects
  the whole path when it gains focus; `Enter` navigates, and `Escape` or
  moving focus away leaves edit mode, as today.
- **Copy the path:**
  - `Ctrl+L`, then `Ctrl+C` — the Windows Explorer address-bar habit.
  - Right-click the path field or a crumb for **Copy Path**, **Copy as Name**,
    and **Edit Path** (`Ctrl+L`) for that folder. This menu is new; the path
    row has no context menu today. **Copy Relative Path** is left out because
    a pane's folder relative to itself is an empty string.
  - **Edit → Copy Path** with nothing selected copies the focused pane's
    folder instead of being unavailable.
- **Feedback:** every copy route, including the row context menu, reports
  success or failure through the existing toast store, whose container is an
  `aria-live="polite"` region. This replaces the button relabel and its
  `copyState` signal in both panes (F15).
- **Prerequisite:** add `Ctrl+L` to the secondary pane before removing the
  buttons (F15). R20's shared pane controller would prevent this kind of
  drift.
- **Stored profiles:** settings normalization rebuilds the snapshot field by
  field, so a stored `showPathActionButtons` value is dropped on load and no
  migration is needed. `SETTINGS_STATE_VERSION` stays at 21 (owner,
  October 13): older builds reset any newer version to defaults, so a bump
  would only cost downgrades.
- **Copy icon:** a copy icon at the right end of the path row that appears
  only on hover or keyboard focus (owner, October 13;
  [Open Question 6](#open-questions)).

### R21: Manage Menu

Adopted by the owner on October 13, 2026. After R5, the gear popover would
hold one checkbox that already lives in Settings (F14), so the popover is
retired and the gear opens a VS Code-style **Manage** menu.

| Item | Shortcut | Runs |
| --- | --- | --- |
| Command Palette… | `Ctrl+Shift+P` | `view.openCommandPalette` |
| Settings | `Ctrl+,` | `view.openSettings` |
| Keyboard Shortcuts | — | `help.keyboardShortcuts`; the R15 editor later |
| Extensions | — | Settings → Extensions; the Extensions module after R16 |
| Themes ▸ Color Theme…, File Icon Theme…, Product Icon Theme… | — | Until theme pickers exist, a single **Themes…** item opens Settings → Appearance |
| Layout… | — | The Layout popover; hidden until R7 exists |
| Manage Profiles… | — | `profile.manage` |

The existing commands are registered in
[registerDefaultCommands.ts](../../src/mainview/state/registerDefaultCommands.ts#L411-L469).

**Behavior**

- Click, `Enter`, or `Space` toggles the menu. It opens beside the Activity
  Bar, bottom-aligned with the gear, so it grows upward.
- Arrow keys, `Home`, and `End` move between items; `Right` opens **Themes**
  and `Left` closes it. `Escape` closes the menu and returns focus to the
  gear; `Tab` or a click outside also closes it. Opening from the keyboard
  focuses the first item.
- Items run registered commands, so labels and shortcut hints match the real
  bindings. Unavailable items stay visible and greyed out (R4).
- `Ctrl+,` still opens Settings directly; the menu is never the only route.
- The split-pane close toggle remains only in **Settings → General → Pane
  display**. R7's Split control makes it largely redundant; revisit it with
  R7.
- A small dot on the gear appears only when something needs action — for
  example, a Lua package awaiting local approval or an installed theme that
  failed to load — and the matching item explains it. Informational events
  never set the dot.

**Appearance**

- The same `settings-gear` icon in the same 40 × 40 Activity Bar slot. While
  the menu is open, the button shows the active module's accent bar and
  background.
- Tooltip and accessible name **Manage**, with `aria-haspopup="menu"` and
  `aria-expanded`, like the gutter profile switcher.
- The menu reuses the menu bar's rows, separators, shortcut column, and
  submenu arrow, about 280 px wide;
  [DropdownMenu.tsx](../../src/mainview/components/DropdownMenu.tsx) already
  handles submenu keyboard navigation.
- Placement: the gear moves to the very bottom of the Activity Bar, below
  the profile switcher, as in VS Code (owner, October 13;
  [Open Question 5](#open-questions)).

### Group Impact: Path Row And Manage Menu

Inputs for the group's implementation plan:

- **Code:** the gear and popover in
  [ActivityBar.tsx](../../src/mainview/components/ActivityBar.tsx#L104-L161);
  Pane display in
  [SettingsDialog.tsx](../../src/mainview/components/SettingsDialog.tsx#L1019-L1058);
  the path-action blocks in
  [FileListView.tsx](../../src/mainview/components/views/FileListView.tsx#L5116-L5139)
  and
  [SplitPaneView.tsx](../../src/mainview/components/views/SplitPaneView.tsx#L2233-L2256);
  the setting in
  [settingsStore.ts](../../src/mainview/state/settingsStore.ts#L275-L278) and
  [settingsStoreHelpers.ts](../../src/mainview/utils/settingsStoreHelpers.ts#L152);
  and the `edit.copyPath` availability rule in
  [registerDefaultCommands.ts](../../src/mainview/state/registerDefaultCommands.ts#L145-L151).
- **E2E:** 26 steps in 10 specs open Settings by clicking the gear
  (`.activity-btn[aria-label="Settings"]` or the button named **Settings**)
  and then **More settings…**. Replace them with one shared helper that opens
  Settings through the Manage menu or `Ctrl+,`. Two steps in
  [tab-groups.spec.ts](../../tests/e2e/tab-groups.spec.ts#L248-L252) click
  **Edit Path** by its `Edit full path` title; switch them to `Ctrl+L`. Add
  coverage for the menu's keyboard model, secondary-pane `Ctrl+L`, the path
  context menu, and copy feedback.
- **Unit:** the two `showPathActionButtons` fixtures in
  `tests/unit/settingsStoreHelpers.test.ts`.
- **Docs:** the gear step in [MANUAL-TESTING](../MANUAL-TESTING.md#3-settings-dialog-shell), and
  the Manage menu and `Ctrl+L` in the
  [user manual](../USER-MANUAL.md#keyboard-reference).

### Group Work Order: Path Row And Manage Menu

The group's plan should keep this order so that no route disappears before
its replacement exists. Answer Open Questions 5 and 6 first.

1. **Add the replacements** without removing anything:
   - `Ctrl+L` in the secondary pane, matching the primary pane: enter edit
     mode, or refocus and reselect the field when it is already open.
   - Toast feedback for every copy route in both panes.
   - `edit.copyPath` available whenever a pane has focus, copying the pane's
     folder when nothing is selected.
   - The path-field and crumb context menu.
2. **Remove the path buttons and their setting** from both panes, the gear
   popover, Settings, the settings store and helpers, the unit fixtures, and
   the two `tab-groups.spec.ts` steps.
3. **Replace the gear popover with the Manage menu,** and move the 26 E2E
   steps to the shared helper.
4. **Update the docs** — the user manual, MANUAL-TESTING, and a STATUS entry —
   and **validate** with `bun run typecheck`, `bun run test:ts`,
   `bun run build`, and `bun run test:e2e` (Edge on Windows). Compare failures
   with
   [Known Pre-Existing Failures](../HANDOFF/SESSION-RESUME.md#known-pre-existing-failures),
   then repeat the E2E pass on Linux with Chromium as described in
   [Next Linux Session](../HANDOFF/SESSION-RESUME.md#next-linux-session).

**Acceptance**

- Neither pane shows **Copy Path** or **Edit Path** buttons, and Settings has
  no option for them. A profile saved with the old setting loads without
  error.
- In both panes, clicking the empty breadcrumb area or pressing `Ctrl+L`
  opens path editing with the whole path selected; `Ctrl+C` then copies it.
- Right-clicking the path field or a crumb offers **Copy Path**, **Copy as
  Name**, and **Edit Path** for that folder.
- **Edit → Copy Path** copies the focused pane's folder when nothing is
  selected, and the selected items' paths otherwise.
- Every copy route shows a success or failure toast.
- The gear opens the Manage menu with the items and keyboard behavior in
  [R21](#r21-manage-menu); `Ctrl+,` still opens Settings directly.

## Render Series Specification

The series lives in
[docs/renderings/12-Alpha-UX-Review/](../renderings/12-Alpha-UX-Review/). Its
README holds the state and screenshot manifest plus the Windows and Linux
capture commands.

- Static HTML, CSS, and JavaScript only: no build step, network access, CDN,
  or vendored fonts. Icons are inline SVG.
- Shared `concepts.css` uses the production Dense Power User tokens from
  [App.css](../../src/App.css) (accent `#4ea1ff`), compact density metrics,
  and cross-platform font fallbacks (`Inter`, `Segoe UI`, `Noto Sans`,
  `DejaVu Sans`; monospace `JetBrains Mono`, `Cascadia Mono`,
  `Noto Sans Mono`, `DejaVu Sans Mono`).
- Shared `concepts.js` provides deterministic Windows and Linux fixtures, the
  current and compact shell builders, and a URL-hash state router such as
  `#state=split&platform=linux`. Adding `&capture` hides the review controls so
  a screenshot contains only the application frame.
- Concepts:
  - **01 Current Baseline** — today's first-run layout with numbered callouts
    (states `annotated`, `clean`, `first-launch` at 800 × 600).
  - **02 Compact Alpha Shell** — the recommended default (states `default`,
    `split`, `secondary`, `terminal`, `layout`, `budget`, and the Linux
    platform variant).
  - **03 Go to Anything** — the quick-open overlay and a populated Go menu
    (states `empty`, `fuzzy`, `commands`, `favorites`, `path`, `go-menu`).
  - **04 Commander Workflow** — dual-pane commands and the optional Commander
    keymap (states `commander`, `shift`, `copy`, `vscode`).
  - **05 Extensions Hub** — the Extensions module (states `installed`,
    `browse`, `theme`, `lua`, `offline`).
  - **06 Pane Action Bar** (added October 15 for R22) — the toolbar between
    split panes (states `vertical`, `horizontal`, `compare`, `settings`).

## Execution Checklist

### Phase 0: Handoff Documentation (Windows)

- [x] Read-only git check on October 12: clean working tree at `433d9cc`, in
      sync with `origin/feature/cleanup-ux`.
- [x] Create this plan.
- [x] Refresh the [session resume](../HANDOFF/SESSION-RESUME.md) checkpoint
      with the open platform gates and the ordered Linux checklist.
- [x] Refresh the [agent entry](../../AGENTS.md).

### Phase A: Shared Foundation (Windows)

- [x] `concepts.css` with production tokens, metrics, and font fallbacks.
- [x] `concepts.js` with fixtures, shell builders, state router, and capture
      mode.

### Phase B: Concepts (Windows)

- [x] 01 Current Baseline.
- [x] 02 Compact Alpha Shell.
- [x] 03 Go to Anything.
- [x] 04 Commander Workflow.
- [x] 05 Extensions Hub.

### Phase C: Series Documentation (Windows)

- [x] Series README with findings summary, review order, boundaries, state
      manifest, and capture commands.
- [x] A `DESIGN.md` for each concept.
- [x] Index entry in [renderings/README.md](../renderings/README.md).

### Phase D: Capture And Verify (Windows)

- [x] Capture the 25 canonical screenshots headlessly with Microsoft Edge
      155.0.4283.45 (Playwright 1.59.1, Windows 11 Enterprise 10.0.26200).
- [x] Confirm no console errors, no network references, and expected image
      sizes; run `git diff --check`.

### Phase E: Linux Review

Run on the Omarchy/Hyprland computer after restoring the pushed checkpoint.

- [x] Open each concept in a Linux browser at Omarchy's display scale and
      check readability and font fallbacks. (Owner visual pass, October 30.)
- [x] Record Linux-specific observations here: Hyprland tiling and window
      controls (R14); compositor bindings that could intercept proposed
      shortcuts such as `` Ctrl+` ``, `Ctrl+P`, or Alt+arrows; and GTK dialogs.
      October 28–30: no Hyprland bind intercepts Tycho's shortcuts
      (`` Ctrl+` ``, `Ctrl+P`, `Ctrl+Shift+P`, `Ctrl+L`, `Ctrl+,`, `Ctrl+B`,
      `Ctrl+Alt+B`, `Alt+arrows`, `Ctrl+Space`); `Ctrl+Space` works with
      fcitx5 running. Omarchy disables edge-drag resizing
      (`resize_on_border = false`); use Super + right-drag. See
      [Linux regression](../STATUS.md).
- [x] Optionally capture review screenshots to `/tmp` with Chromium. Never
      overwrite the Windows captures. (Native WebKitGTK captures were taken
      by the Linux harness instead.)

### Phase F: Adoption Review

- [x] The owner fills the **Decision** column for every recommendation.
  - [x] October 13: R5, revised to remove the buttons and their setting, and
        the new R21 Manage menu; see [Adopted Designs](#adopted-designs).
  - [x] October 13: the remaining P0 items R1, R2, R3, R4, and R6.
  - [x] October 14: all P1 items, R7–R14.
  - [x] November 5: P2 items. R20 (first), R17, R19, R15 and R22 (after R20)
        are adopted; R16 and R18 are deferred to their MVP3/MVP4 slots.
- [x] Each adopted group gets its own plan under `docs/PLANS/` and the ADR
      change it needs (ADR-023 for R7, ADR-018 for a folders-first default, and
      an ADR for R15) before any code changes. R8's ADR-029 was written before
      its implementation began.
  - [x] Path Row And Manage Menu (R5 + R21; plan retired October 30, 2026);
        no ADR change. Implemented and accepted on Windows October 13.
  - [x] First-Run Defaults (R1 + R2 + R3); no ADR
        change. Implemented on Windows October 13; accepted October 14.
  - [x] Keyboard Basics (R6); no ADR change.
        Accepted on Windows October 14.
  - [x] Menu Availability And Go (R4); no ADR
        change. Accepted on Windows October 14.
  - P0 implementation order: Path Row And Manage Menu, First-Run Defaults,
    Keyboard Basics, then Menu Availability And Go, which needs the pane
    navigation commands Keyboard Basics adds.
  - [x] P1 group plans (October 14), in the owner's quick-wins-first order:
        Selection Tools (R12),
        Settings Search (R13),
        Breadcrumb Navigation (R11),
        Dual-Pane Commands (R9),
        Developer Toolbar (R10),
        Layout Popover (R7; amends ADR-023; accepted on
        Windows October 16),
        Platform Title Bars (R14), and
        Go to Anything (R8; ADR-029 decided October 16).
        ADR edits are written at the start of their group, before its code.
- **P2 decisions (November 5, 2026).** The owner accepted the following
  recommendation in full.
  1. **Adopt R20 first** (one pane controller). FileListView (6,271 lines) and
     SplitPaneView (2,941) each implement keyboard and path-row handling
     separately; R6, R9, and R11 each had to be built twice. R20 has no
     user-visible change and lowers the cost of R15 and R22.
  2. **Adopt R17 and R19** as small, self-contained wins: folder sizes on
     demand plus a date format, and Activity Bar grouping by dock.
  3. **Adopt R22 (Pane Action Bar) and R15 (keybinding service and keymaps)
     after R20.** Each needs its ADR work first: the ADR-027 amendment and a
     new keybinding ADR.
  4. **Defer R16 and R18** to their MVP3 and MVP4 plugin slots; both depend on
     plugin and Git work that does not exist yet.
  5. **Open question 2:** keep **Sections** as the new-tab default (no
     ADR-018 change) unless the owner prefers folders-first.
     **Open question 4:** decide at release time.
- [x] P2 group plans (November 5):
  - Pane Controller (R20) and Folder Sizes, Dates, and Activity Groups
    (R17 + R19) were accepted on Linux and Windows November 6 and retired
    November 26 (see [HISTORY](../HISTORY.md)).
  - [Keybinding Service](KEYBINDING-SERVICE.md) (R15): ADR-030 was decided
    November 26.
  - [Pane Action Bar](PANE-ACTION-BAR.md) (R22): the ADR-027 amendment is
    recorded; implemented November 26.
- [ ] Retire this plan per [HISTORY](../HISTORY.md) only when every
      recommendation and [Render Parity](#render-parity) item is delivered,
      including the deferred R16 and R18 (owner, November 26). Every
      recommendation has had a decision since November 5. The adopted
      designs and render series stay referenced from the group plans.

### Phase G: Delivery

Added November 26, 2026, in the owner's order. Tick each item when it is
accepted on Windows and Linux. Update its **Status** in the tables above.

- [x] [Render Parity](#render-parity): G1–G8, R21a, and R21b.
  - [x] Implemented, with automated tests (November 26).
  - [x] Linux passed December 21, including G2 with terminal focus
        ([checklist](../MANUAL-TESTING.md#alpha-ux-render-parity)).
  - [x] Windows passed December 21, 2026 (owner report).
- [x] R15 [Keybinding Service](KEYBINDING-SERVICE.md):
  - [x] Inventory and the proposed keymap tables. The owner delegated the
        choice; the tables were adopted for review before commit.
  - [x] The service core.
  - [x] Dispatch cut-over. `Ctrl+B`, `Ctrl+J`, and `F5` work.
  - [x] The Commander preset.
  - [x] Rebinding and the function-key bar.
  - [x] Docs.
  - [x] Linux passed December 21, 2026 (owner report).
  - [x] Windows passed December 21, 2026
        ([checklist](../MANUAL-TESTING.md#alpha-ux-r15-keybinding-service)).
- [x] R22 [Pane Action Bar](PANE-ACTION-BAR.md):
  - [x] Rust contracts: per-surface approvals with migration, the launch
        mode, the two-pane context and variables, and the detached runner.
  - [x] Pane commands, the bar, Settings → Pane Action Bar, and the shared
        toolbar editor.
  - [x] Compare Folders and Compare Files.
  - [x] Docs.
  - [x] Linux passed December 21, 2026 (owner report).
  - [x] Linux follow-up: **Exit comparison** passed December 21.
  - [x] Windows passed December 21, 2026
        ([checklist](../MANUAL-TESTING.md#alpha-ux-r22-pane-action-bar)).
- [ ] R16 and R18, in their MVP3 and MVP4 slots.

## Platform Notes

- **Windows:** canonical screenshots come from headless Microsoft Edge. The
  custom maximize button forgoes the Windows 11 Snap Layouts flyout; Win+Z and
  Win+arrow snapping still work.
- **Linux:** Hyprland manages tiled window geometry, so R1 matters mostly for
  floating windows, while R14 matters most. Confirm that proposed shortcuts are
  not bound by the compositor.
- **macOS:** R14's native title-bar behavior was accepted on a real Mac
  October 16, 2026. Future title-bar changes and keymap work still need
  real-Mac acceptance, in the same spirit as the ADR-027 release gate.

## Open Questions

1. **Secondary side bar shortcut.** *Resolved October 14:* `Ctrl+Alt+B`
   toggles the Secondary side bar, and `B` is reserved in the Directory
   Hotlist.
2. **New-tab organization default.** *Resolved November 5:* keep
   **Sections**; ADR-018 is unchanged. The renders showed folders-first with a
   hairline divider, which saves two rows, and remains one click away.
3. **Toolbar placement.** *Resolved October 14:* a user setting offers both —
   the separate main toolbar row (default; R7 removes only the workspace
   display row) or an optional compact toolbar-in-title-bar mode. Delivered
   with Layout Popover.
4. **No-admin distribution.** *Deferred November 5 to release time:* the
   choice is the per-user NSIS installer (Tauri's current-user default)
   and/or a portable archive. The per-machine MSI needs administrator rights.
5. **Manage menu placement.** *Resolved October 13:* VS Code order — the
   gear is the last Activity Bar icon, below the profile switcher.
6. **Path-field copy icon.** *Resolved October 13:* show it on hover or
   keyboard focus only.

## Documentation Debt Found During Review

All resolved:

- ~~ACTION-PROVIDERS says the Windows file-type matrix is pending.~~ Resolved
  November 5: it now records the August 17 failure matrix.
- ~~The ROADMAP MVP4 File Lister section asks for a baseline refresh and has
  an August Current Status heading.~~ Resolved October 31 and November 5.
- ~~SESSION-RESUME Next Work keeps the stale baseline-refresh note.~~ Resolved
  November 5.
- ~~[MVP2 §1](../MVP2/README.md) says unavailable menu items render disabled;
  the code hides them (F6).~~ Resolved October 14 by R4.

## Out Of Scope

These limits applied to the review itself, October 12–November 5. Adopted
items are implemented through their group plans; [Phase G](#phase-g-delivery)
tracks them.

- Application code, settings migrations, new dependencies, native
  capabilities, and ADR edits.
- Claims that proposed features exist. Renders label proposed surfaces.
