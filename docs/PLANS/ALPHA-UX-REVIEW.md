# Alpha UX Review

**Open tracker.** Keep all recommendations and render-parity items until
R16 and R18 are delivered. The other recommendations passed on Windows and
Linux. R15 and R22 passed December 21, 2026, including Exit comparison.
See [regression checks](../MANUAL-TESTING.md#alpha-ux-november-26-pass),
[approved shortcuts](../manual/19-keyboard-reference.md) and
[pane controls](../manual/04-tabs-and-split-panes.md#pane-action-bar).
These results do not close independent platform or CompareCraft gates.

## Recommendations

| ID | Status | Scope |
| --- | --- | --- |
| R1 | **Done** | Window geometry: first run uses about 80% of the monitor work area, centered; persist size, position, and maximized state; minimum about 720 × 480; collapse side docks when the center would fall below about 420 px.  |
| R2 | **Done** (`Ctrl+B`/`Ctrl+J` dispatch since R15) | VS Code docking defaults: Explorer and Search in the left Primary dock (260 px); Details, Preview, and Help in the right Secondary dock, collapsed; Terminal and Activity History in the bottom dock, collapsed. The terminal starts only when first opened; add `` Ctrl+` `` beside `Ctrl+J`.  |
| R3 | **Done** | Hide unfinished surfaces by default — the Git module and Git status segment — until the MVP3 Git plugin exists.  |
| R4 | **Done** (G7) | Menus show unavailable items greyed out with shortcut hints. Populate **Go**: Back, Forward, Up, Home, Go to Path, Go to Anything, Recent ▸, Favorites ▸.  |
| R5 | **Done** | Path row: icon Back, Forward, Up, and Refresh buttons. Remove the text **Copy Path** and **Edit Path** buttons and their setting: edit by clicking the path or pressing `Ctrl+L` in either pane; copy from the path field's context menu, with `Ctrl+L` then `Ctrl+C`, or with **Edit → Copy Path** when nothing is selected.  |
| R6 | **Done** | Keyboard basics: Enter opens files; Backspace and Alt+↑ go to the parent; Alt+←/→ move through history; PageUp/PageDown move the cursor (Shift extends); Ctrl+Arrow moves the cursor without selecting and Ctrl+Space toggles; the cursor outline differs from the selection fill; Ctrl+Tab follows the focused pane; both panes support Shift range keys.  |
| R7 | **Done** (G2) | Remove the workspace display toolbar row by default. Layout, Control Visibility, Density, and New-tab Organization move into a title-bar Layout popover and the View menu; Split becomes a segmented control at the end of the main toolbar.  |
| R8 | **Done** (G1) | Command Center and Go to Anything (`Ctrl+P`): fuzzy search across open tabs in both panes, Favorites/Hotlist, frecency-ranked Recent, Places, Libraries, and saved tab groups. `>` lists commands (`Ctrl+Shift+P` opens with it prefilled), `@` lists per-profile-configurable Favorites, Libraries, and tab groups, and a typed path offers Tab completion. Enter opens, Ctrl+Enter opens a new tab, Alt+Enter targets the other pane. `Ctrl+P` opens Go to Anything even with terminal focus.  |
| R9 | **Done** (G6, G8) | Dual-pane commands: **Copy To…** and **Move To…** (destination prefilled with the other pane's folder, existing conflict policy), Swap Panes, Mirror Folder to Other Pane, and Focus Other Pane. Each pane footer shows items, selection size, and free space; the status bar becomes global (operations, notifications, profile) and hides selection/sort segments by default.  |
| R10 | **Done** (G3) | Developer toolbar defaults: New Folder and New File; Copy To… and Move To…; **Terminal Here** (the built-in terminal at the folder); a suggested **Open in VS Code** that detects a per-user install and requires one-time local approval under ADR-027; Rename and Delete; the R7 Split segmented control and Swap.  |
| R11 | **Done** (G4) | Breadcrumb: chevron separators that open sibling-folder lists, native separators and drive roots on Windows, and Tab completion in edit mode.  |
| R12 | **Done** | Selection tools: Select by Pattern…, Invert Selection, and Select Same Extension.  |
| R13 | **Done** | Setting-level search that matches individual setting labels and descriptions, not only category names.  |
| R14 | **Done** | Platform title bars: native traffic lights through an overlay title bar on macOS; a Linux **Window controls: Auto / Show / Hide** setting whose Auto mode hides them on tiling compositors such as Hyprland.  |
| R15 | **Done** | Central keybinding service with `when` contexts, enabling keymap presets — VS Code default; Commander with F3 View, F4 Edit, F5 Copy, F6 Move, Shift+F6 Rename, F7 New Folder, F8 Delete, Tab switch pane, Ctrl+U swap, Insert/Space select, Ctrl+R refresh — plus an optional function-key bar and user rebinding. Slot: MVP3 Settings ("Keyboard shortcuts customization").  |
| R16 | **Deferred** | Extensions as an Activity Bar module: installed color, file-icon, and product-icon themes, Lua packages, and personal `init.lua`; opt-in Open VSX browsing; capability badges; and an honest "contains code — not supported yet" label for executable VSIX. Settings keeps configuration. Slot: MVP3 plugin settings UI.  |
| R17 | **Done** | Folder sizes on demand in the Size column (reusing `compute_path_metadata`) and a date-format option (Locale, ISO, Relative). Slot: MVP4 File Lister refinements.  |
| R18 | **Deferred** | Quick Look (Space in the VS Code keymap, F3 in Commander), a reserved row slot for Git decorations, and file nesting/compact folders. Slot: MVP3 Preview and Git plugins, MVP4.  |
| R19 | **Done** | Group Activity Bar icons by dock (Primary, Secondary, Bottom) so users learn where a module opens. Slot: MVP4 Explorer UX redesign.  |
| R20 | **Done** | Converge FileListView and SplitPaneView keyboard and path-row handling into one pane controller before Commander work. Prerequisite for R6, R9, and R15.  |
| R21 | **Done** (R21a, R21b) | Retire the gear's Pane display popover. The gear opens a VS Code-style **Manage** menu — Command Palette, Settings, Keyboard Shortcuts, Extensions, Themes, Layout, and Manage Profiles — and the split-pane close toggle stays only in Settings. P0 because it ships with R5.  |
| R22 | **Done** | **Pane action bar** between split panes, vertical or horizontal with the split: absolute-direction Copy/Move →/←, Swap, Mirror, Compare Folders (marks in both panes), Compare Files, Select Same Names, and Synchronize (MVP4). **Settings → Pane Action Bar** enables it and edits its buttons with the main toolbar's editor, including approved executables such as Beyond Compare with new two-pane template variables and an **Open and keep running** launch mode. Added October 15 at the owner's request.  |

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

The following observations describe the original design study, not
current product defects. See [renderings](../renderings/12-Alpha-UX-Review/).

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

## Space Budget At 1536 × 864

| Region | Original baseline | Proposed design |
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
