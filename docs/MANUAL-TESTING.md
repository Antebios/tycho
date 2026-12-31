# Manual testing and platform acceptance

Use relevant sections after changes or before a release. Checkboxes in a
reusable procedure are not a project backlog. Dated results apply only to
the named platform and build. See the [handoff](HANDOFF/SESSION-RESUME.md)
for outstanding gates and use disposable data.

## Adaptive workspace acceptance

These checks are new; earlier Alpha results are not acceptance of
[ADR-031](PLANS/ADAPTIVE-DUAL-PANE-WORKSPACE.md). Use disposable files and
separate profiles. Record OS, scale, theme, keymap and result per platform.
Exercise keyboard and pointer input, dark/light and the owner's theme.
Check focus and announcements with assistive technology separately.

### Series 13 render parity

Compare with the [Inspector reference](renderings/13-Workspace-Comparisons/inspector.png)
and [Library reference](renderings/13-Workspace-Comparisons/folders-b.png).
Use the separate toolbar, compact density and equal vertical panes. The
reference's example files and review strip are not part of the app.

- [ ] At 1536 × 864 select three files. Verify a centered source, count and
      destination with a direction arrow. Change focus, then stack the panes:
      the names, count and direction follow focus. Check Commander marks too.
      Review, Compare/Exit comparison and the right-aligned split controls
      remain usable alongside a customized toolbar with overflow.
- [ ] In each pane, click the funnel by the path, type a filter, switch
      tabs, then return. Check Escape and Clear filter. At the smallest
      widths use More presentation options. Default fitted order is Name,
      Size, Modified, Type. Check custom order and manual resizing separately.
- [ ] With Inspector and Library open, check both 34 px gutters, Name and
      Size only at 403 px of list space, readable long filename extensions,
      and trailing membership diamonds. Check a fresh Library with no items
      and one with two images, a document and a missing path. Verify the
      header, picker, count, thumbnails, origins, size total and actions.
- [ ] Select Library members independently. Verify Locate, Copy to, Review
      and return focus; open the collection in a pane and toggle Explorer
      off and on. Resize to 960 and 720 px. Verify Collect from both panes,
      membership diamonds, persistent Preview and accessible split controls.

### Workspace and workflow checks

- **Performance hardening (Omarchy, December 22, 2026):** The owner
  accepted the installed release and closed the workstream.
- [ ] **Performance regression:** Repeat in both panes on Windows, Omarchy,
      another Linux desktop and macOS. Open a 10,000+ entry folder in each
      view. Check deep scrolling, resize, Home/End, type-ahead, nested Tree
      expansion, range selection and marquee across offscreen rows. Change
      thumbnail size and confirm no gaps or skipped files. Check a same-folder
      split, independent filters, external changes and divider persistence
      after restart. Replace and clear a long recursive search; obsolete
      results must not reappear. In Library select distant members, edit
      references and refresh a missing original.
- **Omarchy startup (owner, December 22, 2026):** Passed, fast and fully
  painted after the large-list fix. The broader interaction checks follow.
- [ ] **Large-folder interactions:** With Inspector and Preview open, restore
      a vertical split with a folder containing several thousand entries
      (such as `/usr/lib` on Linux) in the focused pane. Verify the window
      paints without a prolonged blank or partial workspace and memory
      settles. Test scrolling to the middle, Home/End, Shift+End, marquee
      across a section boundary, filtering, Preview and switching tabs in
      both panes. Restart with the other pane focused.
- [ ] Windows scaling, Omarchy tiling and a conventional Linux desktop:
      start with both side docks requested and equal vertical panes. At
      1536, 960, 768 and 720 CSS px compare against the plan's table.
      Verify horizontal scrolling when open panels leave too little space.
      Check the 720 × 480 minimum with the optional Library and Inspector.
      Change the divider ratio and orientation; confirm neither resets.
- [ ] Open each tucked dock via its Activity Bar icon and shortcut.
      Test all three narrow-window choices in Activity Bar → Panel visibility,
      including the hollow dot and tooltip-only option. Escape closes a popup
      but not a dock. Widening restores requested docks;
      explicitly collapsed panels stay closed. Verify drag targets, manual
      column resizing, tucked columns, Fit and the Inspector checks below.
- [ ] Hover and focus both transfer directions with opposite pane focus.
      Check count, destination and arrow, then close the comparison summary
      and exit via the status bar. Jump to a Settings section; edit each
      toolbar and confirm previewing a draft never launches or approves it.
- [ ] Enable Library in one profile. Collect equal filenames from different
      folders via both panes, checked Search hits, all results and tree
      results. Re-add, cancel creation, locate a member, remove a reference
      and check a missing original. Choose Preview, click images in both panes
      and use arrows; verify Preview stays selected and follows the file.
      Move Library to Primary and Bottom, restart and check the collection,
      active tabs and icon groups. Verify Collect and diamonds independently
      with Library visible, inactive, tucked and closed. Switch profiles to
      confirm visibility preferences and collection selection are independent.
- [ ] Use two existing destination names and a third non-conflicting item.
      Stage one replacement then cancel; no changes. Repeat with mixed Skip
      and Keep Both, then explicit Apply to remaining. Change a destination
      during review and verify no unintended overwrite. Repeat with nested
      ZIP entries, a folder merge and incompatible file/folder types.
- [ ] Restore the source selection after copy, partial move and rename.
      Re-sort, filter and substitute an unrelated same-name file first.
      Check counts, Commander marks, no navigation, no Undo, and no recall
      in a reopened tab or another profile.
- [ ] Step through temporary previews, including unavailable files. Confirm
      cursor, scroll, opener, pinned Preview and Space/F3 behavior afterward.
- [ ] In each real terminal confirm linking is disabled with an explanation
      and no keystrokes are sent. Only when a verified adapter exists, test
      both directions, foreground jobs, inactive tabs, invalid paths, unlink,
      shell exit and profile switching before enabling it.
- [ ] Run the same checks on a real Mac. Do not substitute Linux WebKitGTK
      or Chromium for macOS acceptance.

Automated tests cover the underlying state and command contracts. Manual
testing should concentrate on visual hierarchy, responsive transitions,
desktop interaction, keyboard usability, and platform rendering.

## Test Record

Fill in this block for each pass. A partial pass is useful; leave unfinished
checkboxes open and continue later.

| Field            | Value                               |
| ---------------- | ----------------------------------- |
| Date             |                                     |
| Tester           |                                     |
| Commit/build     |                                     |
| Operating system |                                     |
| Browser/webview  |                                     |
| Display scale    |                                     |
| Theme            |                                     |
| Result           | Not started / Partial / Pass / Fail |

## Safe Test Workspace

Use a disposable directory. Do not test rename, move, or delete against files
that are not backed up.

- [ ] Include at least two directories and several files.
- [ ] Include enough entries to make the file list scroll.
- [ ] Include one hidden file and one hidden directory.
- [ ] Include files with different names, sizes, types, and modified dates.
- [ ] Open two tabs, including two tabs for the same path if possible.
- [ ] Give the tabs visibly different view, sort, filter, or organization state.
- [ ] Open a split view and place one tab in each pane.

## Alpha UX P2: Pane Keyboard, Folder Sizes, And Activity Bar Groups

These checks cover Alpha UX R20 (the shared pane controller), R17 (folder
sizes and date format), and R19 (Activity Bar groups and dock tabs). All of
them passed on Linux and Windows on November 6, 2026 (owner). Their plans were
retired November 26 (see [HISTORY](HISTORY.md)). Repeat them after changes to
pane keyboard handling, the path row, folder sizes, dates, or the Activity
Bar. Use the current [keyboard reference](manual/19-keyboard-reference.md)
for the selected preset.

### B. Setup

1. Build and launch: `bun run tauri dev` (or
   `bun run tauri build --no-bundle`, then
   `src-tauri/target/release/tycho-tauri`). On Linux,
   `bun run install:linux` builds the release and adds it to the app
   launcher (Omarchy: `Super + Space`); run it again after each change.
2. Optionally create disposable test folders with
   `scripts/linux-native-harness/fixtures.sh` (Linux), which writes to
   `/tmp/tycho-linux-regression/fixture`. Otherwise use any backed-up folder
   with a few subfolders and files.
3. Split the view with the **Split vertically** button on the main toolbar,
   so you can repeat each pane check in the secondary pane.

### C. Pane keyboard and path row (R20)

**Result (Linux, November 6, 2026): passed**, including the two follow-ups
implemented the same day (marked *(new)*):
`Ctrl+L` now works from anywhere outside text fields, dialogs, and the
Terminal, and the path-row nav buttons show a pressed state.

**Result (Windows, November 6, 2026): passed (owner report).**

Do each step in the **primary** pane, then repeat it in the **secondary**
pane.

- [x] **Delete vs. Delete Permanently:** select a file and press `Delete`. The
      dialog offers to move it to the trash; press `Escape`. Press
      `Shift+Delete`. The dialog reads "Permanently delete file …"; press
      `Escape`.
- [x] **Edit path:** press `Ctrl+L`. The path field opens with the whole path
      selected; press `Escape`. Press `Ctrl+Shift+L`; nothing happens.
- [x] *(new)* **`Ctrl+L` from outside the lister:** click a folder in the
      Explorer tree (or an Activity Bar icon), then press `Ctrl+L`. The
      focused pane's path field opens. With the secondary pane focused, the
      secondary field opens. Open the Terminal (`` Ctrl+` ``) and press
      `Ctrl+L`: the terminal clears, and no path field opens.
- [x] **Hotlist does not clash:** add a folder to Favorites, right-click it in
      the Explorer tree, choose **Assign Keyboard Shortcut…**, and press `L`.
      Press `Ctrl+Alt+L` in a file pane. Tycho opens the favorite and does
      **not** open the path field.
- [x] **Path row clicks:** click **Back**, **Up**, and **Refresh**. Each acts
      immediately and never opens the path field. Click the empty part of the
      breadcrumb; the path field opens.
- [x] *(new)* **Pressed state:** press and hold **Back**, **Forward**, **Up**, or
      **Refresh**. The button sinks slightly with an accent outline, and
      eases back on release. A quick click shows a brief flash. Disabled
      buttons show no effect.
- [x] **Tab completion:** press `Ctrl+L`, type a parent folder path ending in
      `/` (or `\` on Windows), then press `Tab` repeatedly. It cycles through
      subfolders; `Shift+Tab` cycles back; `Enter` navigates.
- [x] **Keyboard basics:**
  - `Enter` opens a folder, and `Backspace` or `Alt+↑` goes up with the
    folder you left selected.
  - `Alt+←` and `Alt+→` move through history.
  - `Shift+↓` extends the selection, `Ctrl+↓` moves only the cursor, and
    `Ctrl+Space` toggles the cursor row.
  - `Home`, `End`, `PageUp`, and `PageDown` move the cursor.
  - `F2` renames, `Ctrl+A` selects all, and `Escape` clears.
  - `Ctrl+C` / `Ctrl+X` / `Ctrl+V` copy, cut, and paste.
- [x] **Tree view keys:** choose **View → File View → Tree View**.
  - `↓` and `↑` move through rows, including nested ones.
  - `→` expands a folder and `←` collapses it.
  - `Ctrl+↓` moves only the cursor, `Ctrl+Space` toggles, and `Enter` opens.
- [x] **Folder list:** `Alt+↓` in the file list opens the current folder's
      subfolder list; `Escape` closes it.

### D. Folder sizes and date format (R17)

**Result (Linux, November 6, 2026): passed**, including the two items marked
**New**.

**Result (Windows, November 6, 2026): passed (owner report).**

- [x] **New — Folder sizes setting:** open **Settings → File Lister → Folder
      sizes**.
  - **When selected**: arrow onto a folder and pause. Its size appears
    without running a command. Arrow quickly past several folders; only the
    folder you stop on is calculated.
  - **When selected or hovered**: rest the mouse on a folder in either pane.
    Its size appears.
  - **On request**: selecting or hovering calculates nothing.
- [x] **New — Details and Preview follow the secondary pane:** in dual-pane
      mode, click a file in the secondary pane. **Details** and **Preview**
      show that file. Click back in the primary pane, and they follow it.
      Repeat in Tree view.
- [x] **All folders:** in a folder with several subfolders, choose **View →
      File View → Calculate Folder Sizes**. Each folder's Size cell shows `…`,
      then a size. The window stays responsive, even for a large folder.
- [x] **Selected folders:** select two folders and run the command again. Only
      those two recalculate.
- [x] **Context menu:** right-click a folder and choose **Calculate Size**.
      Repeat in the secondary pane.
- [x] **Command Palette:** press `Ctrl+Shift+P`, type `folder sizes`, and run
      it.
- [x] **Date format:** open **Settings → File Lister → Date format**.
  - **ISO**: Modified shows `YYYY-MM-DD HH:mm`.
  - **Relative**: a file you just saved shows "Just now" or "N minutes ago",
    and a file older than a week shows the normal date. A minute later, the
    recent file's text updates by itself.
  - **Locale**: the original format returns.
- [x] **Everywhere:** with ISO selected, check the secondary pane, the
      **Details** panel, and a **Search** result. All use ISO.
- [x] **Persistence:** with ISO selected, restart Tycho. ISO is still
      selected.

### E. Activity Bar groups (R19)

**Result (Linux, November 6, 2026): passed**, including the follow-ups marked
*(new)*:

**Result (Windows, November 6, 2026): passed (owner report).**

- [x] *(new)* **Search in a narrow panel:** open **Search**, expand
      **Advanced Search**, and drag the Primary side bar narrower, down to its
      minimum. Each filter's label moves above its controls. The Type buttons
      and the date ranges stack, and the Size unit wraps below Min and Max.
      Nothing is clipped. Widen it again, and the one-line layout returns.
- [x] *(new)* **Dock tab labels:** passed (owner, November 6).
- [x] *(new)* **More dropdown:** passed (owner, November 6). choose **Text** in **Settings → Activity Bar
      → Dock tab labels**, then narrow the Secondary side bar.
  - Tabs that do not fit disappear, and a `…` button appears at the end of
    the tab row. There are no scroll arrows.
  - Click `…`. A menu lists the hidden modules with their icons, fully
    visible even with the dock at its narrowest. The arrow
    keys move through it, and `Escape` closes it.
  - Choose a module. It opens, and its tab appears in the row.
  - Right-click a menu item to move that module to another dock.
  - Widen the dock. The hidden tabs return and `…` disappears.
  - The bottom Panel behaves the same way when its tabs do not fit.

- [x] **Groups:** the Activity Bar shows three groups separated by thin lines:
      Primary side bar (Explorer, Search), Secondary side bar (Details,
      Preview, Help), and Panel (Terminal, Activity History).
- [x] **Moving a module:** right-click **Search** and choose **Move to
      Secondary (Right)**. Its icon moves into the second group. Move it back
      to Primary.
- [x] **Order within a group:** right-click **Search** and choose **Move Up in
      Activity Bar**. It swaps with Explorer.
- [x] **Themes:** the dividers are visible but subtle in a dark and a light
      theme.

### F. Windows-only extras

On the Windows computer, repeat sections C–E in the desktop build, then:

- [x] Run `bunx playwright test tests/e2e/lister-sections.spec.ts` with Edge:
      44/44 passed, including all four visual-capture tests (November 6, 2026).
- [x] In `Shift+Delete`'s Delete Permanently dialog, confirm deletion of a
      disposable file. It does not appear in the Recycle Bin (owner report,
      November 6, 2026).

### G. Recording results

Record new results here with the date, platform, and build.
Note anything that fails as a finding in the
[Alpha UX Review](PLANS/ALPHA-UX-REVIEW.md) tracker.

## Alpha UX November 26 Pass

**Windows and Linux (Omarchy), December 21, 2026: passed (owner report).**
Checked boxes below apply to both platforms unless labeled otherwise.
Each platform passed 32 top-level checks, with AltGr on Windows and IME on Linux.

Three checklists cover the Alpha UX work implemented November 26, 2026:
[Render Parity](#alpha-ux-render-parity),
[R15 Keybinding Service](#alpha-ux-r15-keybinding-service), and
[R22 Pane Action Bar](#alpha-ux-r22-pane-action-bar). An existing profile
picks up the changes without new settings:
- the Pane Action Bar appears in split view;
- the status bar shows file operations, **Go to…**, and a bell;
- the keymap stays VS Code, but `F6` now focuses the other pane
  (`Ctrl+Shift+O` no longer does).

Start with the checks most likely to break:
1. R15 **Text fields** and **Terminal**: check that editing and shell keys
   stay local, but `Ctrl+J` can close the panel from the terminal.
2. R22 **Directions**, then **Compare Folders** with **Copy newer →**.
3. R22 **Beyond Compare or Meld** and **Approval migration**.
4. R15 **Commander**: mark two files with `Insert` and press `F5`.

Then work through the rest in any order.

## Alpha UX Render Parity

These checks cover the
[Render Parity](PLANS/ALPHA-UX-REVIEW.md#render-parity) items G1–G8, R21a,
and R21b, implemented November 26, 2026. The render to compare with is in
brackets; see [12-Alpha-UX-Review](renderings/12-Alpha-UX-Review/). The
renders show toolbar labels, which **Settings → Toolbars → Main → Button display →
Icons and labels** reproduces. Use the [setup above](#b-setup). Pass each item
on Linux and Windows, and tick its **Status** in the tracker.

**Result (Linux, December 21, 2026):** 10/10 passed, including the G2
`Ctrl+J` retest with terminal focus.
**Result (Windows, December 21, 2026):** 10/10 passed (owner report).

- [x] **G1 Command Center** [02, 03]: the middle of the title bar shows the
      focused pane's folder in bold, its parent path, and `Ctrl+P`. On Linux,
      a path in your home folder starts with `~`. Focus the other pane; the
      text follows. Narrow the window; the parent path shortens with `…` and
      the folder name stays. Hover for the full path; click to open Go to
      Anything. With **Toolbar placement → Compact — in the title bar**, it
      shrinks to a search icon. The title bar is 30 px.
- [x] **G2 Title-bar toggles** [02]: Toggle Primary Side Bar, Toggle Panel,
      and Toggle Secondary Side Bar look pressed while their dock is open;
      **Layout** comes last and looks pressed while its popover is open. Each
      click toggles its dock. Their tooltips show `Ctrl+B`, `Ctrl+J`, and
      `Ctrl+Alt+B`, and those keys toggle the same docks. With Terminal as
      the active bottom module, press `Ctrl+J` to open it. Without clicking
      elsewhere, press `Ctrl+J` again. The panel closes, its toggle is no
      longer pressed, and the shell receives no newline.
- [x] **G3 Open in VS Code** [02]: with VS Code installed but not approved for
      this profile, the toolbar button shows an amber dot, and its tooltip
      ends with "Needs one-time approval before it opens VS Code." Approve it;
      the dot disappears. Switch to another profile; the dot returns.
- [x] **G4 Collapsed breadcrumbs** [02 `split`]: split the view and open a
      deep folder in a narrow pane. The leading crumbs collapse into `…`, and
      the current folder stays visible. Click `…`; a **Parent folders** menu
      lists them root first, and choosing one opens it. Widen the pane; the
      crumbs return. Clicking the empty path area still edits the path.
- [x] **G5 Heights** [02 `budget`]: the path row is 33 px and the pane footer
      24 px (DevTools → Inspect). Nothing in either row is clipped, including
      the Advanced filter button.
  - [x] **Windows only:** verify the G1 and G5 heights in all four Edge
        layouts. See [section 8](#8-windows-edge-visual-baselines) for the
        separate baseline refresh procedure.
- [x] **G6 Status bar** [02]: the left shows the profile, then "No file
      operations". Copy a large folder; it shows "Copying…" until done. On
      the right, **Go to…** opens Go to Anything, and the bell toggles
      Activity History and shows the unread count. **Settings → Status Bar**
      can hide **File operations in progress** and **Go to Anything
      shortcut**.
- [x] **G7 Go menu** [03 `go-menu`]: **Go** ends with a separator and **Focus
      Other Pane**. It is greyed out without a split; with one, it moves focus.
- [x] **G8 Copy To… and Move To…** [04 `copy`]: select two files and choose
      **Copy To…**.
  - The dialog says "Copy 2 items from" the folder, lists the items with
    their total size, and prefills the other pane's folder.
  - Type part of a path and press `Tab`; it completes. Before you type,
    `Tab` moves focus instead.
  - **If a name already exists** offers Ask each time, Skip, Keep both, and
    Overwrite. Try each against a folder that already has one of the names;
    Ask each time shows the conflict dialog.
  - **Queue (MVP4)** is disabled. `Escape` cancels and `Enter` copies.
  - Repeat with **Move To…**.
- [x] **R21a Manage dot** [R21 design]: while a Lua package or your personal
      `init.lua` waits for capability approval, the Manage gear shows a dot,
      and **Extensions** in the Manage menu explains why. Approve it; the dot
      clears. An icon theme that fails to load adds a note to **Themes**.
- [x] **R21b Theme pickers** [R21 design]: Manage → **Themes ▸** opens a
      submenu with **Color Theme…**, **File Icon Theme…**, and **Product Icon
      Theme…**; the arrow keys reach it too. Each opens a picker that
      previews as you move. `Enter` keeps the choice; `Escape` restores the
      previous theme.

## Alpha UX R15: Keybinding Service

These checks cover the [Keybinding Service](manual/19-keyboard-reference.md),
implemented November 26, 2026. The keymap tables are in that plan and in the
[User Manual](manual/19-keyboard-reference.md#keyboard-reference). Pass them on Linux
(Hyprland, with fcitx5 if installed) and Windows; macOS remains a release
gate.

**Result (Linux, December 21, 2026):** 10/10 passed (owner report).
**Result (Windows, December 21, 2026):** 10/10 passed (owner report).

- [x] **Shown means working:** with focus in a file list, `Ctrl+B`,
      `Ctrl+Alt+B`, `Ctrl+J`, `` Ctrl+` ``, `F5`, `F1`, `Ctrl+\`, `F6`,
      `Ctrl+1`, `Ctrl+2`, `Alt+Home`, `Shift+Alt+C`, and `Alt+1` to `Alt+9`
      do what their menus and tooltips say. On Linux, `Ctrl+Q` quits.
- [x] **Text fields:** in a rename field, `Ctrl+Z` undoes typing and
      `Ctrl+W`, `Ctrl+N`, and `Ctrl+H` do nothing to the workspace.
      `Ctrl+P` still opens Go to Anything.
- [x] **Terminal:** run `sleep 100` and press `Ctrl+Z`; the shell suspends
      it, and no file operation is undone. `Ctrl+W`, `Ctrl+H`, `Ctrl+L`, and
      `Ctrl+B` reach the shell. `Ctrl+P`, `Ctrl+J`, and `` Ctrl+` `` still
      reach Tycho (see G2 for the panel retest).
- [x] **Webview keys:** `F5`, `Ctrl+R`, `Ctrl+F`, `F3`, `F7`, and `Ctrl+J`
      never reload, search, offer caret browsing, or open Downloads, in a
      text field or not.
- [x] **AltGr (Windows):** with a German layout and a favorite on `Q`,
      `AltGr+Q` types `@` in the path field; the left `Ctrl+Alt+Q` jumps to
      the favorite.
- [x] **IME (Linux):** composing text with fcitx5 in the path field never
      runs a shortcut.
- [x] **Type-ahead:** focus a pane with `Ctrl+1`, move the pointer away, and
      type a name; the matching entry is selected.
- [x] **Commander:** choose **Settings → Keyboard → Commander**.
  - The function-key bar appears, and holding `Shift` shows its Shift
    layer. The status bar says "Commander keymap".
  - Arrows move only the cursor; `Insert` and `Space` mark. Marks are
    amber, and the footer says "N marked".
  - `F5`, `Shift+F5`, `F6`, `F7`, `F8`, `Shift+F8`, `F9`, `F3`, `F4`,
    `Ctrl+U`, `Num +`, and `Num *` act on the marks, or on the cursor item
    when nothing is marked. `Tab` switches panes in split view.
  - Clicking a key on the bar runs the same command.
  - `Escape` clears the marks and keeps the cursor where it was.
  - Switch back to **VS Code**; the function-key bar and the "Commander
    keymap" status item disappear.
- [x] **Function-key bar setting:** in **Settings → Keyboard → Function-key
      bar**, **Always** shows the bar with the VS Code keymap, **Never**
      hides it with Commander, and **With Commander** (the default) follows
      the keymap.
- [x] **Rebinding:** in **Keyboard Shortcuts**, change Toggle Primary Side
      Bar to another chord. Picking `F2` first lists Rename as a conflict.
      Save; the new chord works, the old one does not, and the title-bar
      tooltip shows the new chord. Switch profiles; the change belongs to
      the first profile only. Reset restores `Ctrl+B`.
- [x] **Shortcut editor:** searching for `F2` finds Rename by its key. Use
      **Add a shortcut** to give a command a second chord, then remove it.
      While recording, `Escape` cancels, and a plain letter such as `Q`
      warns that it would replace type-ahead. **Reset All** restores the
      keymap's shortcuts.

## CompareCraft and comparison controls

Record the owner result in the [delivery checklist](PLANS/COMPARECRAFT-INTEGRATION.md#manual-acceptance).
Use disposable files in the [normal build](DEVELOPMENT-TOOLS.md#comparecraft-engine).
Verify **Help → About** shows the locked CompareCraft version and revision.

- [ ] Search Settings for CompareCraft. Change the level, layout, pin order
      and labels. Cancel, then Apply. Switch profiles, restart and verify
      each profile's choices. Light checks bytes; Standard opens the viewer.
- [ ] Try Smart with a pair across panes, two selections in one pane, one
      same-name match, a missing match and no files selected. Verify both
      keymaps and top/bottom ordering. Test Mark, Compare With and Swap Sides.
- [ ] Try fixed defaults and both memory scopes. Cancel a picker and check
      the remembered mode did not change. Verify keyboard navigation and
      Exit in both layouts at wide and narrow window sizes.
- [ ] Select one subfolder in each pane or choose folders with the pickers.
      Verify new tabs, one-level marks, original tabs and direct Exit. Cancel
      the second picker and verify neither pane navigates.
- [ ] In [CompareCraft](manual/05-comparecraft.md#comparecraft) Standard, open a long
      pair and enable Strict. Move to a later difference, scroll, then
      **Pop Out**. Check the sides, rule, difference and scroll position.
      The new window must not contain another file manager. Browse in Tycho
      without retargeting the result. Confirm **Show Workbench** raises it.
- [ ] Test **Dock Back** from each window, detached Escape and native
      title-bar ×. Each returns the comparison, not a new read. Check that
      **Close comparison** ends the session and main Quit closes both windows.
      Repeat with system controls and keyboard on each supported platform.
- [ ] Check Inside Tycho, Separate window and Remember last location across
      restart and profile switch. Change to Light while detached. Verify
      no old results reappear. Test two monitors, mixed scaling and monitor
      removal. On tiling desktops verify reachability rather than exact position.
- [ ] Search **Help → User Manual** for CompareCraft. Verify viewer Help
      opens that topic, including **Pop Out and Dock Back**.
- [ ] In Standard compare `41 00 42 43` with `41 FF 00 42 43` (actual hex
      bytes). Auto should show one right-only byte (`FF`), a gap on the left
      and independently advancing offsets. Swap sides and check the counts
      reverse. Compare by position with None, then restore Complete.
- [ ] Use **Compare as Hex** on two text files, switch back to Text, and
      verify the next pair opens in Auto. Check multi-block navigation and
      Pop Out / Dock Back with a long binary pair. Verify the visual limit
      offers Quick Compare, and Light never offers a visual override.
- [ ] Compare a CSV and TSV export with a header, reordered IDs, a renamed
      column, a changed cell and records unique to each side. Check automatic
      delimiters, **Header row**, original row numbers, differences and gaps.
      Include doubled quotes, a quoted comma and a multiline value.
- [ ] Toggle two key headings, then Match by content. Try an explicit
      separator and **Compare as Table** on text files. Check Reload, Swap,
      Pop Out, Dock Back and reset on the next pair. Check the visual limits
      offer Quick Compare without displaying a partial result.
- [ ] In Standard compare two pictures with one changed pixel and another
      pair of different sizes. Verify dimensions, changed and one-sided
      pixel counts, difference colors, Swap, Reload and window handoff.
      Try a transparency-only change, animated GIFs with matching first
      frames, scaled previews and an unsupported or oversized pair.
- [ ] Select one `.patch` or `.diff` and choose **View Patch**. Check file
      counts, added/removed lines, Previous/Next file, Pop Out and Dock Back.
      Reload and close. Verify the patch, referenced paths and original
      selection stayed untouched. Confirm Light hides both new actions.
- [ ] In a fresh profile verify recommended is Standard, then choose
      **Full**. Choose **Simplified viewer**. Compare a long pair, change Strict and navigate to a later
      difference. **Return to Files**, open another pair, inspect it as
      Hex in a child tab, then close the child. Check the original tab's
      position and options. Repeat with Pop Out, adding a pair from Tycho,
      closing a single detached tab and docking the rest.
- [ ] In **Home**, save and lock a session, save a workspace and apply a
      preset to a different pair. Verify protected replace/delete, Cancel,
      recently closed, and additive restore with and without room for all
      tabs. Restart with one input missing: nothing opens automatically,
      the saved group still opens and only the affected tab reports an error.
- [ ] Switch profiles and levels with parked and detached tabs. Verify
      no old results or recent items remain, the named library is available
      only in its original profile, and exports contain no comparison library.
- [ ] In docked Full try **Simplified viewer → Report** on text, table, hex, picture and patch
      results. Modify an input externally and check that reports still match
      the displayed result until Reload. Check **Summary**, **Details**,
      HTML containing literal markup, plain text, oversized details and
      **Print…** to PDF. Only the report should print, not Tycho's panes.
- [ ] In **Home → Inspect Snapshot…** open a v1 `.ccsnap`. Save a copy,
      reopen it and compare names, counts, sizes, timestamps and optional
      CRCs. Check wrong version, oversized input and invalid relative paths.
      Cancel at both save steps and try an existing output name. No source
      or existing destination should change.
- [ ] With Full and Inside Tycho, compare two files and verify the desktop
      menus, **Report…** beside Home, text filters, Find, difference
      navigation, undo and clipboard commands. Try Blend, offset and zoom
      for images. Verify the desktop-first preference in two profiles.
- [ ] Use Full, desktop-first and Inside Tycho with two 5,000-line text
      files larger than 128 KiB. Check both sides reach line 5,000 and
      the desktop report opens. Set the profile line limit to 2,000 or
      size to 128 KiB. Verify the desktop stays open with a limit message,
      Quick Compare, Comparison settings and Retry. Reset to defaults,
      Apply and retry. Check Standard and detached limits are unchanged.
- [ ] With both listers, Explorer and Details open, toggle Files and
      CompareCraft via the center tabs, arrow keys and left Activity Bar.
      Keep an edit unsaved, compare a second pair and verify both tabs
      survive. Check Undo, hidden dirty indicators, profile and downgrade
      protection, quit cancellation and the workspace tab's × while active
      and hidden. Verify no central tab row at startup or after closing the last
      comparison with × or Ctrl+W. Reopen from the Activity Bar. Check the controls
      disappear outside Full and do not change folder tab state.
- [ ] Compare the desktop reports to CompareCraft on the same saved files
      and rules: side-by-side, summary, interleaved, unified patch, statistics,
      XML, line numbers and monochrome HTML where available. Check an external
      change appears in a fresh desktop report, not the simplified snapshot.
- [ ] Use **disposable files** for editing. Cancel a save, check the edits
      remain, then accept. Verify the adjacent backup, BOM and line endings.
      Change a file externally and verify the stale save fails. Cancel
      closing a dirty tab, leaving the editor and quitting Tycho.
- [ ] Edit both sides of a text pair and resolve a merge in a second tab.
      Closing one tab should list only that tab. Cancel, switch to Files
      and quit Tycho. Verify the review shows three checked rows. Save just
      one side; confirm its backup and that the remaining rows stay open.
      Try Cancel, a stale file, a cancelled output picker and a successful
      retry. Explicitly discard remaining changes in a disposable run.
      Repeat with a detached read-only viewer and a single-file editor.
- [ ] Use **Session → Merge Files**, pick a center base, take a side,
      undo, resolve and save to a fresh output. Check all three originals.

## Alpha UX R22: Pane Action Bar

These checks cover the [Pane Action Bar](manual/04-tabs-and-split-panes.md#pane-action-bar),
implemented November 26, 2026 and described in the
[User Manual](manual/04-tabs-and-split-panes.md#pane-action-bar). Use the
[safe test workspace](#safe-test-workspace). Pass them on Windows, then on
Linux (WebKitGTK on Hyprland); macOS remains a release gate.

**Result (Windows, December 21, 2026):** 12/12 passed (owner report).
**Result (Linux, December 21, 2026):** 12/12 passed, including the new
**Exit comparison** check.

- [x] **The bar:** split vertically, then horizontally. The bar is a column,
      then a row, and its arrows turn from →/← to ↓/↑. Dragging a gap
      between buttons resizes the panes, and the split position is restored
      after a restart.
- [x] **Directions:** select files in the left pane and focus the right
      pane. **Copy →** copies the left selection into the right folder, and
      its tooltip names that folder. **Move ←** moves the right pane's
      selection to the left. A name collision shows the usual conflict
      dialog, and `Ctrl+Z` undoes the move.
- [x] **Compare Folders:** compare two folders that share some names. Rows
      are yellow, accent-colored, or green in both panes; the summary counts
      match the marks. **Hide identical items** and **Select differences**
      work. **Copy newer →** copies, and the marks and counts update. The
      status bar says "Compared N items · M differ"; clicking it, or
      **Compare Folders** again, reopens the summary. Changing either folder
      clears the marks.
- [x] **Exit comparison:** turn on **Hide identical items**, then press
      `Escape`. Only the summary closes. Click the comparison count in the
      status bar and choose **Exit comparison**. Both panes show identical
      items again, the marks and status count disappear, and the folders
      and selections stay unchanged. Repeat using **Exit Folder Comparison**
      in the Command Palette.
- [x] **Content and cancel:** on a large folder, tick **Also compare
      content (slower)**; the summary shows **Comparing…**, and **Cancel**
      stops it without marks.
- [x] **Compare Files:** with one file selected in each pane, the toast says
      whether they are identical or differ.
- [x] **Other buttons:** **Swap Panes** and **Mirror Folder to Other Pane**
      work as in **View → Layout**. **Select Same Names** selects the items
      whose names appear in both panes, in both panes.
- [x] **Keyboard and More:** in the VS Code keymap, `Shift+Tab` from the
      right (bottom) pane's file list moves into the bar. The arrow keys,
      `Home`, and `End` move between buttons and skip disabled ones, and
      `Enter` presses one. Make the window short (on Hyprland, float it
      first); buttons that no longer fit move into **More** (`…`) and come
      back when it grows. **More → Customize…** opens **Settings → Pane
      Action Bar**.
- [x] **Settings → Pane Action Bar:** turn the bar off; the plain divider
      returns. Turn it on, show labels in a horizontal split, then disable,
      reorder, and remove a button. **Reset to Defaults** restores the set.
- [x] **Beyond Compare or Meld:** add an executable button (Windows
      `BCompare.exe`; Linux `/usr/bin/bcompare` or `/usr/bin/meld`) with the
      arguments `${leftPath}` and `${rightPath}` and **Launch: Open and keep
      running**. Approve it once. It opens both folders, stays open past the
      toolbar timeout, and stays open after Tycho closes. Changing Launch
      asks for approval again.
- [x] **Approval migration:** with an existing approved main-toolbar
      executable or **Open in VS Code**, start the new build; it runs
      without asking again, and an approved **Open in VS Code** shows no
      amber dot.
- [x] **Single pane:** a main-toolbar button that uses `${leftPath}` is
      unavailable until the view is split.

**Expected, not bugs:** **Synchronize…** stays greyed out until the MVP4
File Operation Queue, and the bar's commands have no default shortcuts. A
folder that exists in both panes counts as identical, because Compare
Folders does not look inside folders yet. Modified times within 2 seconds
count as equal.

## Explorer Following

- [ ] **Home restoration (Linux):** Open a folder under Places → Home,
      quit and reopen Tycho, then close and reopen Explorer. Compare Home's
      children with the actual home folder. Verify selecting a child opens
      the matching path. Browse `/` separately and confirm its system
      directories do not appear under Home. Repeat after moving Explorer
      to another dock.

**Windows: passed and closed (owner report, November 8, 2026).** The owner
confirmed the Libraries breadcrumb fix works, completing the remaining
desktop check after the November 7 route-matrix passes. Navigation outside
Libraries now hands following to This PC under ADR-022. Automated evidence:
66 affected Edge tests and 40 helper unit tests pass. Separate macOS gates
remain open.

- [x] Start in Downloads under Places. Open a tab with **+**, `Ctrl+T`,
      **Tab actions → New Tab**, and the empty tab strip's **New Tab** menu.
      In each new tab open a subfolder, then a deeper subfolder. The tree
      follows under Places. Switch back to the original tab; it follows that
      tab's location. Repeat in both panes and both split orientations.
- [x] Repeat folder **Open in New Tab** and middle-click in each pane, and
      `Ctrl+click` in the primary pane (secondary `Ctrl+click` toggles selection).
      Repeat Explorer **Open in New Tab** from Places and Quick Access, a
      Favorite's assigned shortcut, and Go to Anything's `Ctrl+Enter` and
      `Ctrl+Alt+Enter`. Each new tab follows its intended source on further
      navigation, without switching to Recent or another duplicate branch.
- [x] Reopen a closed tab, open saved groups with Add and Replace, move a tab
      across panes, and restart with a saved split. Confirm the saved source
      survives and the single Explorer follows only the focused pane's active
      tab. Confirm Keep following, Respect collapsed source, disabled scrolling,
      and tabs with no source still behave as documented.
- [x] Start in **Libraries → Documents**, navigate to a subfolder such as
      Templates, then open a new tab with **+** or folder middle-click.
      Click **Users** in the breadcrumb. The pane shows `C:\Users` and Explorer
      highlights Users under **This PC → C:**, not Documents under Libraries.
      Back continues following under This PC; switching to the original tab
      follows its Library branch. Repeat in both panes and split orientations;
      restart with the new tab active and confirm its This PC source persists.
      Keep following and Respect collapsed source still apply to This PC.

- [x] Start from a folder under Places, navigate deeper in the file list, and
      confirm the Places branch follows while RECENT receives the location but
      remains collapsed.
- [x] Switch the tab's source to Favorites/Quick Access and confirm subsequent
      navigation follows that duplicate branch instead of Places or RECENT.
- [x] Confirm separate tabs retain separate source sections after switching,
      restart, and workspace profile save/load.
- [x] In split view, focus each pane and confirm Explorer navigation and tree
      following target only that pane's active tab.
- [x] With **Keep following**, collapse the active source and navigate; confirm
      it reopens on that navigation. With **Respect collapsed source**, confirm
      it stays closed and following resumes after explicit expansion.
- [x] Disable **Scroll highlighted directory into the visible tree area**,
      navigate far enough that the followed node is outside the viewport, and
      confirm the highlight updates without moving the Explorer scroll position.
- [x] Select RECENT and Trash/Recycle Bin and confirm each clears the tab's
      previous source rather than making that section an automatic reveal root.

## Saved Tab Groups

**Windows: passed and closed (owner report, November 6, 2026).** The checked
items below record Windows acceptance; the separate macOS gate remains open.

- [x] Give two tabs distinct paths and presentation settings, save the pane as
      a group, and confirm Settings → Tab Groups lists both paths.
- [x] Open the group twice with **Add** and confirm both copies work
      independently. Open it with **Replace** and confirm displaced tabs can be
      reopened with `Ctrl+Shift+T` in newest-first order.
- [x] Open a group in Secondary while unsplit and confirm a vertical split is
      created. Repeat Add and Replace in both panes.
- [x] Verify Save and Close retains one tab in a lone primary pane, promotes
      Secondary when closing Primary in a split, and closes the split when
      invoked from Secondary. Each dialog should state that outcome first.
- [x] Rename, refresh, inspect, remove one tab, and delete a group in Settings.
      Confirm duplicate/blank names and removal of the final group tab fail.
- [x] Hide **Show Tab actions button in each tab bar**. Confirm both ellipses
      disappear while empty-strip right-click and Command Palette access remain.
- [x] Confirm tab context menus offer Close, Close Others, Close to the Right,
      and Move to Other Pane where applicable.
- [x] Save/load, export/import, and restart the active profile. Confirm groups
      and ellipsis visibility persist, while recently closed history does not.

**Linux automated evidence (October 28, 2026):** On Omarchy/Hyprland with
WebKitGTK 2.54.1, the release binary passed 11/11 harness checks: save, open
into an unsplit Secondary, presentation restore, Add ×2, Replace with
`Ctrl+Shift+T`, Settings listing, hidden Tab actions, and a real restart. See
[Linux harness](../scripts/linux-native-harness/README.md). The owner's manual export/import
check passed October 30, and Linux is accepted.

## Startup Splash Screen

**Windows: passed and closed (owner reconfirmation, November 6, 2026).** The
checked items below record Windows acceptance; macOS remains open.

This check opens visible native windows. Announce it before launching the app
and collect a human observation; an automated process launch is not acceptance.
Run one fresh development launch and one fresh packaged launch on each platform.

- [x] The compact Tycho splash is the first visible application window.
- [x] The splash is centered, undecorated, non-resizable, and has no separate
      taskbar or dock entry.
- [x] The main Tycho window replaces it after the file-manager shell first
      paints, receives keyboard focus, and the splash closes exactly once.
- [x] If the renderer fails before its first frame, the main window appears
      after the eight-second recovery deadline instead of leaving the splash
      visible indefinitely; record any blank or failed shell separately.
- [x] With the operating system reduced-motion preference enabled, the splash
      retains a visible loading indication without animation.
- [x] Record the platform, development or package mode, display scale, and
      any focus or visual defect in
      [Startup Splash Screen](PLANS/STARTUP-SPLASH-SCREEN.md). Windows
      owner-reported acceptance is recorded there; the November 6 report
      did not specify build mode or display scale.

**Acceptance evidence (August 18, 2026):** A Windows development launch passed:
the splash appeared before the main window, then closed after focus transferred
to the rendered file-manager shell. On August 25, packaged Windows acceptance
also passed: splash presentation, focus transfer, taskbar behavior, and the
reduced-motion state were confirmed. On August 31, a rebuilt Linux AppImage
passed on Omarchy/Hyprland 0.56.2 at 1.6 display scale: compositor event order
and monitor video captured the painted splash, its close, and the mapped,
focused main window. Linux development/reduced-motion acceptance followed
October 30 (below); macOS remains open.

**Linux automated evidence (October 28, 2026):** A release launch on Hyprland
0.56.2 mapped the splash first, closed it exactly once, and mapped the main
window 27 ms later. WebKitGTK reported `prefers-reduced-motion: reduce` with
`gtk-enable-animations=0`, and the splash then ran no animation and kept a
visible static indicator. On October 30, the owner's visual `tauri dev`
launch and reduced-motion check passed, so Linux is accepted; see
[Linux harness](../scripts/linux-native-harness/README.md).

## Main Window Geometry

This check opens visible native windows. Use a packaged or `tauri dev` build.
To simulate a first run, close Tycho and delete `window-state.json` from the
app config directory.

- [ ] First run: the window is centered and fills about 80% of the monitor's
      work area; it cannot be resized below about 720 × 480.
- [ ] Move and resize it, close, and reopen: size and position are restored.
- [ ] Maximize, close, and reopen: it reopens maximized, and un-maximizing
      returns to the earlier normal size.
- [ ] Close on a secondary monitor, disconnect that monitor, and reopen: the
      window appears on a connected monitor at first-run geometry.
- [ ] Fresh profile: Explorer is on the left, the Secondary dock and bottom
      panel are collapsed, and no Git icon or Git status segment shows. No
      shell process starts until the Terminal is first shown (`` Ctrl+` ``).
- [ ] Linux/Hyprland: tiled windows ignore geometry without errors; floating
      windows restore their size.

**Linux automated evidence (October 28, 2026):** On Hyprland, the first run is
1280×800 and centered. The fresh-profile defaults pass, and a tiled launch
runs without errors. IPC-driven resizes on a silent workspace were not
restored, but the owner's real-mouse check on October 30 passed: the minimum
size held, floating size was restored, and tiled windows showed no errors.
See the [Linux harness](../scripts/linux-native-harness/README.md) for reproduction.

## Platform Title Bars

Accepted October 16, 2026, on Windows, Linux/Hyprland, and macOS.

- [x] Linux Auto hides the custom controls on Hyprland and Sway, and shows
      them on a non-tiling desktop.
- [x] Linux Show and Hide override Auto on both desktop types and persist
      after restarting Tycho.
- [x] Windows continues to show the custom controls; the Linux-only setting
      is absent.
- [x] macOS native traffic lights do not overlap the menu or toolbar; custom
      controls are absent, and dragging, zoom/maximize, and resizing work.
- [x] On macOS, verify startup splash and title-bar behavior in development
      and packaged builds.

## 1. File Lister Layouts

Open **Settings → File Lister** and test all four control layouts. Layout
selection should change the chrome immediately without changing the active
tab's presentation state.

### 1.1 Clean

- [ ] Select **Clean** and confirm the lister shows compact View and
      Sort/Organization capsules rather than a full inline command bar.
- [ ] Open the presentation options from each capsule.
- [ ] Confirm view, sort, organization, filter, hidden-item, and column controls
      remain reachable.
- [ ] Press Escape and confirm the options close and focus returns to the
      control that opened them.
- [ ] Confirm Minimal visibility reduces the direct chrome to a summary and
      overflow without removing access to presentation controls.

### 1.2 Balanced

- [ ] Select **Balanced** and confirm common view, sort, and organization
      controls remain inline when the pane is wide.
- [ ] Confirm overflow remains available for lower-priority controls.
- [ ] Narrow the window and confirm controls collapse by priority without
      clipping, overlap, or horizontal page overflow.
- [ ] Change a control in the secondary pane and confirm the primary pane does
      not change.

### 1.3 Section Focus

- [ ] Select **Section Focus** and confirm Directories and Files use prominent
      section headers.
- [ ] Reverse sort direction from a section header and confirm the direction
      changes for that pane only.
- [ ] Change organization to Mixed or Files first and confirm the section
      presentation updates correctly.
- [ ] Narrow the pane and confirm presentation controls remain reachable from
      **More presentation options**.
- [ ] In a narrow split view, open overflow in one pane and confirm it does not
      open in the other pane.

### 1.4 Inspector

- [ ] Select **Inspector** and confirm a vertical rail appears beside the file
      list rather than above it.
- [ ] For **Minimal**, **Standard** and **Expanded**, confirm the 34 px tool
      rail contains List, Tree, Icon, Grid, Thumbnail, Sections, Folders First, Mixed,
      Files First, hidden-item, and **More presentation options** icons in that
      order.
- [ ] Confirm distinct side rules separate the View, Organize, and utility
      groups, and every icon shows its label reliably on hover and keyboard
      focus.
- [ ] Activate each View and Organize icon and confirm its pressed state and
      the owning pane's content update without changing the other pane.
- [ ] Open **More presentation options** in each mode and confirm View, Sort,
      Organize, hidden items, Filter, and Columns remain reachable without the
      panel being clipped by the gutter.
- [ ] At each density, reduce the window height and reach Utility by scrolling
      or tabbing through the rail. The list must not scroll with it.
- [ ] In stacked and side-by-side splits, open options on the secondary
      rail. Escape returns focus to its trigger. The primary tab is unchanged.

## 2. Shared File Lister Contract

Repeat the highest-risk checks in at least two layouts, including one narrow
layout and split view.

- [ ] List, Tree, Icon, Grid, and Thumbnail views remain usable.
- [ ] Sort by Name, Type, Modified, and Size; reverse direction at least once.
- [ ] Test Sections, Folders first, Mixed, and Files first organization.
- [ ] Apply a filter and confirm focus remains in the filter input while typing.
- [ ] Toggle visible columns in List or Tree mode.
- [ ] Toggle hidden entries and confirm the active pane shows a persistent
      hidden-items indicator.
- [ ] Collapse and expand Directories and Files sections.
- [ ] Confirm section headers and synthetic Tree group rows cannot become file
      operation targets.
- [ ] Select and open a real file or directory from each pane.
- [ ] Open a row context menu and confirm its commands target the selected real
      item.
- [ ] Switch layouts and confirm the active tab keeps its view, sort,
      organization, filter, columns, collapsed sections, and hidden-item state.
- [ ] Switch between same-path tabs and confirm each tab keeps independent
      presentation state.
- [ ] Move a tab between panes and confirm its presentation state follows it.
- [ ] Use the Command Palette after focusing the secondary pane and confirm the
      command changes the secondary pane only.

### External Filesystem Refresh

Use a disposable physical directory. Keep it visible in a file lister and open
a Tycho terminal in that directory.

- [x] Create a file and folder from the terminal and confirm both appear after
      the short debounce without pressing Refresh.
- [x] Rename and delete those entries from the terminal and confirm the visible
      list follows each change.
- [x] Modify a visible file and confirm its Modified value refreshes without a
      repeating refresh/loading loop.
- [x] Create and delete entries from Tycho and from the terminal; confirm the
      current list never blanks or shows the blocking Loading state while the
      background refresh completes.
- [x] Select one or more unaffected entries, create or delete another entry,
      and confirm the surviving selection does not flash or move to a
      different path after authoritative metadata and sorting arrive.
- [x] Navigate into another directory and confirm genuine navigation still
      shows the blocking Loading state until the new listing arrives.
- [x] Repeat with two visible panes showing different directories; confirm only
      the affected pane reloads.
- [x] Show the same directory in both panes and confirm both update after one
      external change.
- [x] Switch the secondary pane back to single-pane mode, mutate its former
      directory externally, and confirm the remaining pane is unchanged.
- [x] Confirm changes below a nested child directory do not refresh the parent
      unless the parent's direct entries change.
- [x] Open Trash and a library and confirm they do not request native watches;
      use `F5` to refresh them.
- [x] Delete or make the displayed directory unavailable, confirm Tycho remains
      responsive, and confirm manual Refresh remains available.
- [x] Repeat native smoke coverage on Linux, Windows, and macOS before claiming
      cross-platform acceptance. *(Linux run; Windows and macOS waived by the
      owner on October 30, 2026.)*

**Closed (October 30, 2026):** Passed on Linux and closed by the owner. The
release binary on Omarchy/Hyprland (WebKitGTK 2.54.1) passed 13/13 harness
checks covering the items through the nested-child check (October 28). The
owner verified the remaining items manually on October 30, including the
Trash/library `F5` refresh and the unavailable-directory case. The owner
closed the workstream without separate Windows or macOS native smoke runs.
See [Linux harness](../scripts/linux-native-harness/README.md).

### 2.1 Windows Native Context Menu

Run this Windows-only check in the disposable workspace after selecting
**Settings → Context Menu → Native**. It is a visible native-popup test; do not
run it unattended. This matrix passed user acceptance on August 16, 2026;
repeat it after changes to the Native presentation or Shell host.

- [ ] Right-click a file in the primary pane. Confirm the Windows menu opens
      directly at the pointer and its top section contains applicable Tycho
      commands.
- [ ] Select **Copy** or **Cut**, then use the target pane or folder to confirm
      the operation affects the selected item.
- [ ] Right-click a folder and select **Open in New Tab**. Confirm the new tab
      opens in the pane you clicked.
- [ ] Select **Properties** from the Windows menu. Confirm the Windows
      Properties dialog appears and remains usable until you close it.
- [ ] In the secondary pane, right-click a file and confirm **Rename** and
      **Delete** target that pane's selection. Use only disposable entries.
- [ ] Dismiss a native menu with `Escape`; confirm no operation runs and focus
      returns to Tycho.
- [ ] Click outside the native menu; confirm it dismisses without running an
      operation. Repeat the `Escape` and click-away checks on the first menu
      after starting Tycho and on a later menu.
- [ ] Hold `Shift` while opening a Windows menu and confirm any extended
      Windows verbs appear where the operating system provides them.
- [ ] Switch back to **Tycho-rendered** and **Hybrid**. Confirm their rendered
      menus continue to expose **System actions...** and that it opens the
      Windows menu.
- [ ] Hold `Shift` while opening a rendered menu with enough extended verbs to
      exceed the display height. Confirm the menu scrolls and **System
      actions...** remains reachable at its bottom.

**Acceptance evidence (August 16, 2026):** On `Archive.zip` in
Tycho-rendered mode, both normal and Shift right-click menus retained
**System actions...**. The Shift menu scrolled to the fallback, and it opened
the native Windows menu. Selecting **Properties** from that native menu opened
the selected item's usable Windows Properties dialog.

### 2.2 Windows Translated Shell Actions

Run this Windows-only check in the disposable workspace after selecting
**Settings → Context Menu → Tycho-rendered**, then repeat it in **Hybrid**. It
executes real Windows Shell actions; do not run it unattended.

- [ ] Right-click a file and confirm one or more safe Windows actions appear
      below Tycho commands when Windows supplies simple top-level entries. The
      **System actions...** fallback appears immediately; wait up to three
      seconds for translated entries.
- [ ] Choose a harmless translated action other than **Properties**. Confirm it
      runs for the selected file, then close any window it opens. **Properties**
      is intentionally available only through **System actions...**, where its
      Windows-owned dialog can be hosted correctly.
- [ ] Right-click again and confirm **System actions...** remains available and
      opens the complete Windows menu.
- [ ] Dismiss the rendered menu without choosing an action, wait at least 30
      seconds, then open a new menu and confirm its translated actions still
      work. This exercises expiry cleanup for the abandoned menu session.
- [ ] Leave a rendered menu open for at least 30 seconds, then choose one of
      its translated actions. Confirm no operation runs, keyboard focus returns
      to the originating pane, and Tycho reports that the system action is no
      longer available. Reopen the menu and confirm a fresh translated action
      works.
- [ ] Repeat the harmless translated action from the secondary pane and confirm
      it targets that pane's selection.

**Acceptance evidence (August 16-17, 2026):** Safe translated action
invocation passed in the primary and secondary panes. Hybrid presentation
retained both translated actions and the complete **System actions...**
fallback. The complete failure-matrix pass confirmed stale translated actions
after expiry remain inert, restore focus, and show the safe reopen prompt;
ZIP, text, and folder selections retained usable fallbacks in all three
presentation modes; cancellation left later menus responsive; and an
elevation-sensitive action did not hang or crash Tycho. UX feedback observed
during the pass is deferred to a separate work item.

**Rendered-menu stability evidence (August 25, 2026):** Installed-build
screenshots first reproduced the Tycho menu moving and widening when Windows
actions arrived. After the shared geometry fix, follow-up screenshots confirmed
that the popup stays anchored and width-stable while translated actions append
inside its scrollable area. Tycho-rendered and Hybrid showed the same current
Windows composition; this is expected until separately scoped Phase 4 pinning,
learning, and promotion are implemented.

### 2.3 Linux GIO And KDE Services

Run these checks on a real Linux desktop. Use only a disposable directory and
announce any action that launches another application. This matrix is required
before Phase 3 can be accepted; it has not been completed by automated tests.

#### GIO / GNOME Host

- [x] In **Settings → Context Menu**, confirm **GNOME services** reports
      available. Select a regular file, right-click, and confirm **Open With**
      lists compatible registered applications.
- [x] Launch a harmless non-default application and confirm it opens the
      selected file. Repeat from the secondary pane.
- [x] Select two files, a folder, and a missing item in turn. Confirm GIO
      actions do not appear for unsupported selections and the usual chooser
      remains available.
- [x] Open a menu, change or remove its selected item, then choose its former
      GIO action. Confirm no application launches, focus returns to the source
      pane, and Tycho asks you to reopen the menu.

#### KDE Host

Use a disposable Omarchy session fixture. These commands create three direct,
non-shell service actions and disposable selections; each action writes only a
marker under `/tmp`:

```bash
export TYCHO_KDE_FIXTURE_ROOT="$(mktemp -d /tmp/tycho-kde-acceptance.XXXXXX)"
export TYCHO_KDE_SERVICE_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/kio/servicemenus"
mkdir -p "$TYCHO_KDE_SERVICE_DIR" "$TYCHO_KDE_FIXTURE_ROOT/folder"
printf 'one\n' > "$TYCHO_KDE_FIXTURE_ROOT/one.txt"
printf 'two\n' > "$TYCHO_KDE_FIXTURE_ROOT/two.txt"

cat > "$TYCHO_KDE_SERVICE_DIR/tycho-single.desktop" <<'EOF'
[Desktop Entry]
Type=Service
Name=Tycho single-file fixture
MimeType=text/plain;
X-KDE-Protocols=file;
X-KDE-RequiredNumberOfUrls=1
Actions=Mark;
[Desktop Action Mark]
Name=Create single-file marker
Exec=/usr/bin/touch /tmp/tycho-kde-single-invoked
EOF

cat > "$TYCHO_KDE_SERVICE_DIR/tycho-directory.desktop" <<'EOF'
[Desktop Entry]
Type=Service
Name=Tycho directory fixture
MimeType=inode/directory;
X-KDE-Protocols=file;
X-KDE-RequiredNumberOfUrls=1
Actions=Mark;
[Desktop Action Mark]
Name=Create directory marker
Exec=/usr/bin/touch /tmp/tycho-kde-directory-invoked
EOF

cat > "$TYCHO_KDE_SERVICE_DIR/tycho-multi.desktop" <<'EOF'
[Desktop Entry]
Type=Service
Name=Tycho two-item fixture
MimeType=all/all;
X-KDE-Protocols=file;
X-KDE-RequiredNumberOfUrls=2
Actions=Mark;
[Desktop Action Mark]
Name=Create multi-selection marker
Exec=/usr/bin/touch /tmp/tycho-kde-multi-invoked
EOF
```

- [x] Confirm **KDE services** reports available. Record whether each listed
      source is `user` or `system` in the provider inventory/debug evidence.
      Record the desktop/session (`echo "$XDG_CURRENT_DESKTOP / $XDG_SESSION_TYPE"`)
      and effective XDG roots (`echo "${XDG_DATA_HOME:-$HOME/.local/share} / ${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"`).
- [x] Test one compatible file, one directory, and a multi-selection against a
      matching fixture above in both the primary and secondary panes. Confirm
      **KDE Services** appears only when MIME, `file` protocol, and the required
      selection count permit it. Invoke each action and verify its `/tmp` marker.
- [x] Create a disposable user-level service menu that overrides a system menu
      with the same desktop filename. Choose a service shown as `system`, copy
      that file from an `XDG_DATA_DIRS` `kio/servicemenus` directory into
      `$TYCHO_KDE_SERVICE_DIR`, reopen the menu, and confirm inventory reports
      the duplicate filename as `user`. Remove the copied override afterward.
- [x] Use deliberately rejected fixtures for `Terminal=true`,
      `DBusActivatable=true`, a shell wrapper such as `sh -c`, malformed
      quoting, and an unsupported field code such as `%d`. Confirm none is
      offered. The platform-neutral Rust fixture suite covers the same rules.
- [x] Launch one harmless compatible action, close the launched application,
      and repeat from the secondary pane. For the fixtures above, verify the
      marker and confirm the original Tycho menu and both panes remain responsive.
- [x] Open a KDE Services menu, change the selection, then invoke the stale
      action. Confirm no process starts and the source pane regains focus.

**Acceptance evidence (August 31, 2026):** Omarchy on Hyprland 0.56.2/Wayland
used `XDG_DATA_HOME=$HOME/.local/share` and a disposable first
`XDG_DATA_DIRS` root. Inventory reported the action fixtures as `user` and the
precedence fixture as `system`; a same-name user copy changed that entry to
`user`, and removing it restored `system`. Compatible single-file, directory,
and two-item actions created only their expected `/tmp` markers. Terminal,
DBus, shell-wrapper, malformed-quoting, and unsupported-field-code fixtures
were absent from accepted inventory and created no rejection marker. A Linux
Rust test confirmed changed selection returns `unavailable` before spawning,
while Chromium acceptance confirmed the stale action restores and prompts both
source panes. All Tycho fixtures and markers were removed; the installed
Ghostty service menu was left intact.

Clean up before leaving the host:

```bash
rm -f "$TYCHO_KDE_SERVICE_DIR"/tycho-{single,directory,multi}.desktop
rm -f /tmp/tycho-kde-{single,directory,multi}-invoked
rm -rf "$TYCHO_KDE_FIXTURE_ROOT"
```

#### macOS Services (Mac Required; Implementation and Acceptance Pending)

- [ ] Once the AppKit Services provider exists, test Services population for a
      compatible file and folder using UTType matching.
- [ ] Test single and multi-selection, a service that succeeds, cancellation,
      and a service failure. Confirm the file-URL pasteboard receives only the
      current selection and focus returns to Tycho.
- [ ] Confirm Finder-only Quick Actions and Finder Sync extensions are not
      represented as imported Tycho commands.

### Density And Visibility Independence

Control visibility and density are separate settings. Test these representative
pairs rather than every possible combination.

- [ ] Compact density with Minimal visibility.
- [ ] Comfortable density with Standard visibility.
- [ ] Spacious density with Expanded visibility.
- [ ] Changing visibility does not change row or icon density.
- [ ] Changing density does not select another control layout.

## 3. Settings Dialog Shell

Open the Activity Bar gear's **Manage** menu and choose **Settings**, or press
`Ctrl+,`.

### Navigation And Search

- [ ] Confirm initial keyboard focus enters the dialog.
- [ ] Search for a category, open a result, and clear the search.
- [ ] Confirm the active category is visually clear.
- [ ] Visit General, Terminal, File Operations, Appearance, Activity Bar, Main
      Toolbar, Status Bar, File List Columns, File Lister, and Extensions.
- [ ] Confirm every category remains vertically reachable.

### Wide And Narrow Layout

- [ ] At a wide dialog width, confirm category navigation remains in the side
      rail and field groups align without large empty or crowded regions.
- [ ] Resize the dialog below approximately 620 px.
- [ ] Confirm categories move into a horizontally scrollable rail.
- [ ] Confirm every category remains reachable from that rail.
- [ ] Confirm labels, buttons, selects, checkboxes, previews, and segmented
      controls do not clip or overlap.
- [ ] Confirm content remains vertically scrollable at the narrow width.

### Window Geometry

- [ ] Drag the dialog by its header.
- [ ] Resize it wider, narrower, taller, and shorter.
- [ ] Close and reopen Settings and confirm its size and position persist.
- [ ] Resize the Tycho window smaller and confirm the dialog stays within the
      available viewport.
- [ ] Activate **Reset settings window size and position** and confirm the
      centered default geometry is restored.

## 4. File Lister Settings

### Control Layout Cards

- [ ] Confirm Clean, Balanced, Section Focus, and Inspector each have distinct
      preview anatomy matching the runtime layout.
- [ ] Confirm only one card is selected and its border/background remain clear
      in both light and dark themes.
- [ ] Select every card and confirm the live lister updates immediately.
- [ ] Close and reopen Settings and confirm the selected card remains selected.
- [ ] Reload or restart Tycho and confirm the selected layout persists.
- [ ] Focus a layout radio and use Arrow keys to change the selection.
- [ ] Confirm keyboard selection also updates the live lister.

### Defaults

- [ ] Test **Control visibility**: Minimal, Standard, and Expanded.
- [ ] Test **New-tab organization**: Sections, Folders first, Mixed, and Files
      first.
- [ ] Confirm organization defaults affect newly opened tabs but do not rewrite
      existing tabs.
- [ ] Test **Density**: Compact, Comfortable, and Spacious.
- [ ] At a wide width, confirm each control group aligns beside its explanation.
- [ ] At a narrow width, confirm each control group stacks below its explanation.
- [ ] Use Arrow keys within each native-radio group and confirm selection moves
      predictably.

## 5. Appearance Style Controls

Open **Settings → Appearance → Style**.

- [ ] Test Layout density: Compact, Comfortable, and Spacious.
- [ ] Test Corner radius: Square, Subtle, and Rounded.
- [ ] Confirm exactly one button in each group appears selected.
- [ ] Confirm each density visibly changes application spacing and row height.
- [ ] Confirm each radius visibly changes applicable control corners.
- [ ] Use Tab to reach every option; activate one option with Space and another
      with Enter.
- [ ] Confirm the selected state is visible and exposed as pressed.
- [ ] Narrow the dialog and confirm neither segmented group overflows.
- [ ] Close and reopen Settings, then restart Tycho, and confirm both choices
      persist for the active profile.

## 6. Keyboard And Assistive Technology

- [ ] Use Tab and Shift+Tab through category search, category navigation,
      layout radios, segmented buttons, selects, checkboxes, color controls,
      reorder controls, and clear/remove actions.
- [ ] Confirm focus remains visibly distinguishable in light and dark themes.
- [ ] Confirm Tab and Shift+Tab wrap inside the modal rather than moving focus
      into the workspace behind it.
- [ ] Press Escape and confirm the topmost popover closes before the Settings
      dialog closes.
- [ ] Confirm the Settings close button has a useful accessible name.
- [ ] With a screen reader, confirm File Lister preview artwork is not announced
      and each real control has a useful name.

## 7. Persistence And Profiles

- [ ] Save the current workspace profile after choosing a layout, visibility,
      density, appearance density, and corner radius.
- [ ] Switch to another profile and choose visibly different values.
- [ ] Switch between profiles and confirm each profile restores its settings.
- [ ] Close and restart Tycho and confirm the active profile's values return.
- [ ] Export and import a profile and confirm its File Lister and appearance
      settings survive the round trip.
- [ ] If split restoration is enabled, confirm panes, tabs, divider, focused
      pane, and tab-owned presentation state restore.
- [ ] If split restoration is disabled, confirm startup returns to a single
      primary pane.

## 8. Windows Edge Visual Baselines

The committed selected-layout snapshots are Windows Edge baselines. Do not
replace them with Linux Chromium captures.

- [ ] On Windows with Microsoft Edge installed, run the four visual checks:

  ```powershell
  bunx playwright test tests/e2e/lister-sections.spec.ts --project=edge --workers=1 --grep "selected .* layout visual capture"
  ```

- [ ] Inspect differences for Clean, Balanced, Section Focus, and Inspector.
- [ ] Confirm text, controls, section headers, rails, and content do not overlap
      at the 1440 × 900 capture viewport.
- [ ] If every difference is intentional, refresh only those four baselines:

  ```powershell
  bunx playwright test tests/e2e/lister-sections.spec.ts --project=edge --workers=1 --grep "selected .* layout visual capture" --update-snapshots
  ```

- [ ] Review the changed `*-edge-win32.png` files before accepting them.

## Custom Application Toolbar

### Shared editor follow-up (separate from previous platform results)

- [ ] Check a wide Workspace menu without overflow, then shrink, reopen and
      use Escape. Check nested draft preview, drag destination hints and
      narrow validation focus after **Back to items**.
- [ ] Record a shortcut, hide the whole bar and confirm the primary action
      still works. Check conflicts, disabled ancestors, editing/terminal
      focus and a different profile. Repeat with the split closed.
- [ ] Transfer one button between profiles. Check tooltip and per-button
      display, no imported approval, and the explicit **Test Button** preview.
      Compare actual argv and cwd with a disposable locally approved helper
      after **Run test**. Never use a real user tool for this check.
- [ ] Try closing Settings, switching profiles and quitting the desktop
      with an unsaved toolbar, unsaved script and hidden CompareCraft edits.
      Check Apply, Discard and Stay, including cancellation of the second review.
- [ ] Check right-click and Shift+F10 on all bars, overflow and submenu
      items. Expand a draft into Settings, change tabs, undo a cross-bar move,
      and cancel. Confirm nothing ran or persisted. Repeat with Apply and restart.
- [ ] Check keyboard and screen reader focus in the tree, narrow Back view,
      alternate gesture picker and Alt+Down menu. Exercise primary, middle and
      modified clicks and ensure no duplicate activation or fallback on failure.
- [ ] Drop one folder, document and executable from a pane and the OS on
      scaled displays. Verify the review target, cancellation, rejection of
      multiple paths, and ordinary transfers and pane resizing outside the bar.
- [ ] With a disposable helper, verify **Apply** alone cannot approve or run.
      Review and approve separate gesture slots, move, copy, import and change
      launch mode. Check a linked Lua copy and explicit Save Script separately.

Use a disposable profile containing a three-level menu, a separator, a
disabled or unavailable action, enough labeled buttons to overflow at a narrow
width, and a separate 256-item boundary profile. Record the exact build,
platform, webview, screen reader, display scale, and results. Packaged-process
checks can launch local executables and must use only the disposable helper.

### Keyboard and assistive technology

- [x] With Narrator or NVDA on Windows, enter the named **Main toolbar** and
      confirm each button and menu trigger has a useful name. Confirm expanded
      and collapsed submenu state is announced at all three supported menu
      levels.
- [x] Confirm separators are not focus targets and an unavailable action
      announces both its disabled state and concise reason.
- [x] Traverse with Arrow keys, Home, and End. Use ArrowRight to enter each
      submenu and ArrowLeft to return one level. Use Escape to dismiss the menu
      and confirm focus returns to the toolbar trigger.
- [ ] Repeat the same matrix with VoiceOver on macOS. Record narration and
      focus observations separately; Windows results do not substitute for
      VoiceOver acceptance.

### Narrow and large configurations

- [ ] At a 520 × 720 viewport, confirm later items move into **More toolbar
      items**, the toolbar does not scroll horizontally, labels and pointer
      targets do not clip or overlap, and Escape returns focus to overflow.
- [ ] Load the 256-item boundary profile and repeat overflow opening at least
      five times. Record each click-to-final-item-visible sample and the median;
      do not apply a release threshold until representative machines establish
      a baseline.
- [ ] Capture a Playwright trace and inspect interaction spans, snapshots,
      overlap, clipping, menu movement, and obvious repeated layout work. Keep
      the trace with the test artifacts for the acceptance run.

### Native release-app process helper

The Windows release executable is sufficient; installing an MSI/NSIS is not
required. Use a natively compiled disposable helper and an isolated profile on
each OS. The default toolbar action uses `outputPolicy: "discard"`, so observe
argv/cwd through the helper's output file, not its toast.

- [ ] On Windows, invoke the helper through the release-app toolbar. Check
      spaces, Unicode, empty arguments, quotes, trailing backslashes,
      individually expanded selected paths, canonical cwd, non-zero exit,
      timeout, cancellation, and Job Object descendant cleanup.
- [x] On Linux, repeat the release-app matrix with a native helper and verify
      process-group descendant cleanup. Record OS, app/helper build, and results.
- [ ] Confirm direct executable launch without shell parsing or implicit
      `PATH` lookup using runner tests. Toolbar actions inherit the app
      environment and discard output; verify separate stdout/stderr, 64 KiB
      truncation flags, and the Lua `ProcessRun` minimal environment through
      their respective focused tests, not the toolbar toast.

**Linux automated evidence (October 28, 2026):** On Omarchy/Hyprland the
release binary passed 14/14 harness checks with the native probe at a path
containing a space and Settings UI approval. Checked: an unapproved item
refuses to run; Unicode canonical cwd; exact empty, spaced, quoted,
trailing-backslash, and Unicode argv; two selected paths as separate
arguments; a non-zero exit; 4 MiB of discarded output in 1.0 s; cancellation
with process-group descendant termination; and a 30 s timeout with reap. The
12 production-runner and 2 spike tests also passed. See [Linux harness](../scripts/linux-native-harness/README.md).

Real-Mac native helper/process-group and VoiceOver results are a separate
**blocking MVP3 macOS release gate**. Record them on a real Mac before an MVP3
macOS release; neither Windows nor Linux results substitute for them.

For the Linux matrix, use the Linux computer and the normal project toolchain:

```bash
rustc --edition=2021 src-tauri/tests/fixtures/toolbar_process_probe.rs -o /tmp/toolbar-process-probe
cargo test --manifest-path src-tauri/Cargo.toml process_execution::tests -- --nocapture
cargo test --manifest-path src-tauri/Cargo.toml --test toolbar_process_spike -- --nocapture
bun run tauri build --no-bundle
```

Use an isolated app profile and a small disposable directory with two selected
files. In Settings, map the capture action to the native Linux helper, set its
working directory and `capture-file` output path there, and approve the Linux
executable locally; imported Windows approvals do not transfer. The helper
writes a UTF-8 cwd (little-endian `u64` byte length followed by bytes), an
argument count (`u64`), then the same length-prefixed encoding for each argv
entry. Check the empty, spaced, quoted, trailing-backslash, and Unicode
arguments followed by two individual canonical selected paths. Test non-zero
exit, timeout, cancellation, oversized discarded output, and process-group
descendant exit separately. Record OS/kernel, app/helper build, webview, and
each observed result; a passing raw-process spike is not release-app evidence.

**Automated evidence (September 25, 2026):** On Windows, 11 focused production
runner tests passed through the real private `run_process` boundary, including
direct Unicode/argv and cwd fidelity, minimal environment, split bounded
output, non-zero exit, timeout, asynchronous cancellation, and Job Object
descendant termination. The portable raw-launch spike remained 2/2. Three
focused Edge scenarios passed with all three menu depths, ARIA state and
disabled-reason assertions, narrow overflow, and the 256-item boundary. Five
traced 256-item samples were 123.2, 123.3, 152.8, 142.7, and 118.3 ms (median
123.3 ms); trace action/assertion spans showed the final item becoming visible
without a functional stall. Automated results alone are not screen-reader or
release-app acceptance; the human observations below are separate.

**Windows human evidence (September 25, 2026):** The user reported a Narrator
pass for names, three-depth expansion, unavailable reason, separator skip,
Arrow/Home/End traversal, Escape, and focus return. The release executable
completed disposable-helper dispatch, non-zero exit, responsive discarded
oversized output, timeout, cancellation, and independently observed Job Object
descendant exit. The `capture-file` argv/cwd/list check was interrupted; its
observation file was not written. MSI/NSIS installers were built, not installed
or used for these observations. Display scale and full build metadata for the
September 25 run were not recorded.

**Windows retry (September 29, 2026):** Windows 11 Enterprise 10.0.26200,
WebView2 154.0.4258.37, commit `003c77e`, release executable built September
29 at 08:09 and disposable probe built at 08:15. The restored Temp tab showed
Loading with zero entries; that directory has 10,553 top-level entries and
the release-app `capture-file` observation was again not produced. The user
also saw an Out of Memory error in a separate browser page. No matching Tycho
crash event was found, and that browser failure is not attributable to Tycho
from this evidence. Both isolated Tycho windows were closed. On the same day,
11/11 production-runner and 2/2 direct-process tests, 21/21 full toolbar Edge
tests, TypeScript, strict Rust library Clippy, and touched Rust formatting
passed. Three traced Edge scenarios passed; a fresh set of five 256-item
samples in the full spec had median 81.5 ms; the traced run had median
117.3 ms. None of this closes the Windows argv or Linux
native release-app checkboxes.

## Lua Contributions And Process Access

This section is the manual acceptance checklist for the completed Phase 5 Lua
feature. Use a disposable profile, a disposable directory, and scripts or
packages that you control. Do not approve a script that you have not inspected:
`processRun` can start arbitrary local executables. Record the exact build,
platform, helper binary, script/package ID, and result in the completion table.

### Test fixtures

Prepare both a personal `init.lua` and a local packaged plugin with a
`tycho-plugin.json` manifest. The package should use a unique test ID and a
safe relative `.lua` entrypoint. Prepare harmless helper commands for:

- successful stdout/stderr capture and arguments containing spaces, Unicode,
  quotes, empty strings, and several selected paths;
- a non-zero exit, an invalid working directory, and a missing executable;
- a child that runs longer than the selected timeout and a child that creates a
  descendant process;
- output larger than the capture limit and invalid UTF-8 output, if the platform
  helper can produce it.

Keep a copy of the original package folder so staged installation and removal
can be checked without touching source files.

### Personal Lua lifecycle

- [ ] Confirm Personal Lua is disabled or unloaded at the start and its command
      is unavailable. Enabling it without required approval must not load it.
- [ ] Approve the displayed exact capability set, enable the script, and
      confirm its command and toolbar metadata appear only after the helper
      loads successfully.
- [ ] Invoke the command with a selection, both panes, and split view. Confirm
      the callback receives only revision, selection count, focused pane, and
      split visibility; it must not receive paths, names, workspace data, or
      native handles.
- [ ] Confirm `visible(context)` and `enabled(context)` update correctly for
      changed selection snapshots, fail closed while pending, and do not freeze
      the toolbar.
- [ ] Change the enabled script and use **Reload**. Confirm the live generation
      is replaced without enabling a disabled script or duplicating commands.
- [ ] Disable Personal Lua and confirm its commands and toolbar contributions
      disappear immediately. Re-enable it only through the explicit Settings
      action.

### Packaged Lua lifecycle

- [ ] Install the package from a disposable folder. Confirm installation stages
      only the manifest and declared entrypoint, rejects symlinks, rejects an
      unsafe entrypoint, and rejects a manifest ID that does not match the
      package directory.
- [ ] Confirm a package requesting only registration can be enabled without
      process approval, while a package requesting `processRun` remains unloaded
      until **Allow process access** is selected.
- [ ] Enable, reload, invoke, disable, and remove the package. Confirm each
      operation updates Settings and the brokered command list without stale
      commands remaining in the toolbar.
- [ ] Restart Tycho and confirm only a package with a prior explicit enablement
      restores. A previously disabled package must remain unloaded.
- [ ] Make one installed package invalid and restart. Confirm it remains
      unloaded without preventing healthy packages from restoring.
- [ ] Remove and reinstall a package with the same ID, then change its declared
      capability set. Confirm the previous approval is not reused in either
      case.

### ProcessRun contract

- [ ] With approval granted, run an absolute executable with direct argv, an
      absolute disposable working directory, and captured stdout/stderr.
      Confirm spaces, Unicode, quotes, empty arguments, and argument boundaries
      arrive unchanged; confirm no shell expansion or `PATH` lookup occurs.
- [ ] Run with discarded output and confirm output is not shown or retained by
      default. Run with capture and confirm stdout/stderr are returned separately
      with truncation flags when the 64 KiB stream limit is exceeded.
- [ ] Verify successful completion, non-zero exit, missing executable, invalid
      cwd, invalid UTF-8, timeout, and cancellation produce typed bounded
      results, generic user-facing errors, and a responsive shell.
- [ ] Start a long-running child and choose **Cancel** from the persistent
      running toast. Confirm the child and descendants stop promptly and the
      result is `cancelled`.
- [ ] Attempt more than eight calls or exceed five minutes of aggregate runtime
      in one invocation. Confirm the budget stops further calls and does not
      replay a completed or failed call.
- [ ] Confirm argument, timeout, output, and environment limits are enforced;
      the child receives only the documented minimal platform environment and
      never arbitrary host environment values.

### Approval, failure, and recovery

- [ ] Choose **Revoke process access** during or before an invocation. Confirm
      live contributions disappear immediately, the running process is
      cancelled, and the enabled preference alone does not silently reload the
      provider.
- [ ] Terminate `tycho-lua-host` while a command is running. Confirm the
      contribution is revoked before another command can be offered, the failed
      invocation is not replayed, and a later explicit operation starts a fresh
      helper session.
- [ ] Confirm helper startup, load, predicate, and invocation failures show
      bounded generic status without raw Lua stacks, executable arguments, or
      selected paths.
- [ ] Export and import a workspace profile. Confirm Lua enablement, approvals,
      and installed-package trust are not exported or inherited by the imported
      profile.

### Platform evidence

- [x] Linux: record direct argument fidelity, canonical paths, cwd, timeout,
      cancellation, descendant containment, minimal environment, and bounded
      output using the packaged application or release-equivalent helper.
      **Automated evidence (October 28, 2026):** the release binary on
      Omarchy/Hyprland passed 21/21 harness checks. Missing-executable and
      invalid-cwd results were fixed to be typed failures; see [Linux harness](../scripts/linux-native-harness/README.md).
- [ ] Windows: repeat the same matrix, including verbatim-path normalization,
      Job Object descendant containment, and packaged application behavior.
- [ ] macOS: repeat the same matrix with spaces and Unicode paths, descendant
      containment, cancellation, and packaged application behavior.
- [ ] Keep Linux, Windows, and macOS results separate. Automated Linux tests or
      portable unit tests do not substitute for Windows/macOS native evidence.

## Completion Notes

Record defects with the layout, pane, width, profile, theme, and exact steps
that exposed them. A screenshot is especially useful for clipping, overlap,
responsive, and theme-contrast problems.

| Section                          | Result | Notes or issue link |
| -------------------------------- | ------ | ------------------- |
| File Lister layouts              |        |                     |
| Shared lister contract           |        |                     |
| Settings shell                   |        |                     |
| File Lister settings             |        |                     |
| Appearance style                 |        |                     |
| Keyboard/accessibility           |        |                     |
| Persistence/profiles             |        |                     |
| Custom application toolbar       | Partial | Linux and Windows Narrator passed; Windows release-app and layout checks open; Mac release gate separate |
| Lua contributions/process access | Partial | Linux passed; Windows and macOS open |
| Windows Edge baselines           |        |                     |
