# Tycho User Manual

Tycho is under active development. This manual describes the current desktop
build and is also the source displayed by Tycho's in-app Help surfaces.

---

## Getting Started

### What Tycho is

Tycho is a cross-platform, keyboard-first file manager. It borrows the panel and
command model from VS Code and the dual-pane workflow from Directory Opus and
Total Commander. If you are comfortable in either of those, you already know most
of Tycho.

### Requirements

- Windows 11, macOS, or Linux
- [Bun](https://bun.sh), the Rust toolchain, and the Tauri prerequisites for
  your platform

### Running from source

```bash
cd tycho-tauri
bun install
bun run dev:tauri
```

`bun run dev:tauri` builds the Rust shell and opens the desktop window with hot
reload for the UI. Full command list: [SCRIPT-COMMANDS.md](SCRIPT-COMMANDS.md).

### Startup

At launch, Tycho briefly shows a compact loading window before the main file
manager is ready. It closes automatically once the main window appears; no
action is required.

The first time, the main window opens centered at about 80% of your screen.
After that, Tycho reopens at the size and position you left it, maximized if
it was maximized. If that position is on a monitor that is no longer
connected, it opens centered on a connected one instead.

### Your first two minutes

1. The window opens on a file lister showing your starting directory, with
   the Explorer on the left.
2. Press `Ctrl+Shift+P` to open the Command Palette — this is the fastest way to
   discover everything Tycho can do.
3. Press `Ctrl+B` to show or hide the primary side bar.
4. Press `` Ctrl+` `` to open the terminal, or `Ctrl+J` to show or hide the
   bottom panel it lives in. Both start closed.

---

## Tour of the Interface

Tycho's window is a set of docks around a center file lister. Each region can be
hidden, and most can be rearranged.

| Region | What it holds |
| --- | --- |
| **Title bar** | The menu bar, the **Command Center**, the dock toggles, **Layout**, and window controls |
| **Activity bar** | Icons that show a module in its dock; select an active icon again to hide its panel |
| **Primary side bar** | Explorer and Search; the Explorer has sections — Home, Favorites, Tree, Recent |
| **Center** | The file lister (or two of them in split view) |
| **Secondary side bar** | Details, Preview, and Help; collapsed until you open one |
| **Bottom panel** | Terminal and Activity History, shown as tabs; collapsed until you open one |
| **Status bar** | The active profile and file operations on the left; **Go to…** and notifications on the right. Selection and sort/view segments are optional |

### Platform title bars

The middle of the title bar holds the **Command Center**. It shows the focused
pane's folder and its parent path; on Linux and macOS a path inside your home
folder starts with `~`. Hover over it for the full path. Click it
to open Go to Anything. When the main toolbar is in the title bar (Compact
mode), the Command Center shrinks to a search icon. To the right,
**Toggle Primary Side Bar**, **Toggle Panel**, and **Toggle Secondary Side
Bar** appear pressed while their dock is open. **Layout** comes last.

On Linux, **Settings → Main Toolbar → Window controls** offers **Auto**,
**Show**, and **Hide**. Auto hides Tycho's custom minimize, maximize, and close
buttons on Hyprland and Sway, and shows them on other desktops. On Windows the
custom controls remain available. macOS uses native traffic lights with an
experimental overlay title bar; this layout is not yet supported until it has
been validated on a real Mac.

### Dialogs and transient surfaces

Task dialogs stay open when you click outside them. Close them with their X or
**Cancel** button, press `Escape`, or complete the action. Menus, popovers, and
the Command Palette are transient surfaces and still close when you click away.
Use the question-mark button in a popup heading to open this manual at the
relevant section. Closing Help returns focus to that button without closing the
popup or clearing work in progress.

### Modules and docks

A *module* is a self-contained view — Explorer, Search, Terminal, Metadata, and
so on. Modules are not permanently bound to a location. You can move a module
between the left, right, and bottom docks. Tycho remembers the arrangement
across restarts. Modules docked at the bottom appear as bottom tabs.

The Activity bar groups its icons by dock, separated by thin dividers: the
Primary side bar first, then the Secondary side bar, then the bottom Panel. An
icon moves to its new group when you move its module, so the bar always shows
where each module opens. Right-click an icon to move it to another dock or up
or down within its group.

When the Secondary side bar or the bottom Panel holds several modules, each
module gets a tab in the dock's header. **Settings → Activity Bar → Dock tab
labels** chooses how those tabs look:

- **Automatic** (the default): names while every tab fits; the module's
  Activity bar icon when the dock is too narrow. Hover an icon to see its name.
- **Icons**, **Text**, or **Icons and text**: always that style.

Tabs that still do not fit move to a **More** (`…`) dropdown at the end of
the tab row, as in VS Code. Choose a module there to open it; its tab then
takes the last visible place. The active tab always stays visible.

**Settings → Activity Bar → Panel visibility** controls how each profile
handles narrow windows:

- **Keep the last-opened sidebar** (default) keeps the sidebar you opened
  most recently and temporarily tucks the other one when both won't fit.
- **Keep both sidebars open** keeps all requested sidebars visible. Narrow
  file lists may need horizontal scrolling.
- **Prioritize folder space** can tuck both sidebars. Click a tucked icon
  to show that sidebar until the next change in window width or split layout.

Tucked sidebars return when there's room. A hollow dot and tooltip identify
the tucked module in the Activity Bar. Uncheck **Mark tucked sidebars** for
just the tooltip. A sidebar you close yourself stays closed.

Select **Help** in the Activity bar to browse and search this manual without
leaving the workspace. Help starts in the Secondary side bar and can be moved
to Primary or Bottom like other modules. **Help → User Manual** remains
available when you want the full dialog instead.

### The Manage menu

The gear at the bottom of the Activity bar opens the **Manage** menu:
**Command Palette…**, **Settings**, **Keyboard Shortcuts**, **Extensions**,
**Themes ▸**, **Layout…**, and **Manage Profiles…**. Use the arrow keys,
`Home`, and `End` to move, `Enter` or `Space` to choose, and `Escape` to close
it and return to the gear. `→` opens **Themes**, and `←` closes it. `Ctrl+,`
still opens Settings directly.

**Themes ▸** offers **Color Theme…**, **File Icon Theme…**, and **Product Icon
Theme…**; the same pickers are in the Command Palette as **Select Color
Theme…** and so on. Type to filter. As you move with `↑`/`↓`, Tycho previews
the highlighted theme. `Enter` keeps it, and `Escape` restores the theme you
had. The color picker also offers **System**, and **Omarchy** when it is
available. Settings → Appearance holds the remaining theme options.

A small amber dot on the gear means something needs your action. Examples are
a Lua script or package waiting for capability approval, extensions that
could not be loaded, or an icon theme that failed to load. Open the menu: the
item that fixes it (**Extensions** or **Themes**) explains what happened.
Ordinary notifications never set the dot.

### Panel shortcuts

| Action | Shortcut |
| --- | --- |
| Toggle Primary Side Bar | `Ctrl+B` |
| Toggle Panel (bottom) | `Ctrl+J` |
| Toggle Terminal | `` Ctrl+` `` |
| Toggle Secondary Side Bar | `Ctrl+Alt+B` |
| Toggle Split Pane | `Ctrl+\` |

---

## Navigating

### The Explorer side panel

The primary side bar's Explorer module is split into sections:

- **Home** — common starting locations
- **Favorites** — folders you have pinned, optionally with a jump key
- **Tree** — an expandable directory tree
- **Recent** — directories you visited recently

Recent starts collapsed and continues collecting locations while you navigate.
It stays collapsed until you open it; a duplicate Recent entry never takes
over tree following from Places, Favorites, or another source section.

Open **Settings → Explorer** to show or hide any available section and change
their order for the active workspace profile. Drag a section by its handle or
use its up/down buttons; hidden sections remain in the Settings list so they
can be restored. **Reset to Defaults** shows every available section in the
order supplied by the operating system. Hiding a section does not delete its
contents or change open tabs, and showing it again restores its previous
expanded or collapsed state.

### The directory tree

Click a folder to navigate to it. Click the twisty to expand or collapse without
navigating. The tree is virtualized, so very large directories stay responsive.
Each tab remembers which Explorer section it came from, including across
restart and profile save/load. Explorer clicks target the currently focused
pane in split view, and new tabs inherit their current tab's source.
The single Explorer tree follows the focused pane's active tab when you open,
switch, reopen, or restore tabs, as well as when you navigate within them.
Opening from an Explorer section uses that section; saved tabs keep their
saved source. A tab with no source does not pick an arbitrary matching branch.

On Windows, navigating outside the folders represented by Libraries (for
example, clicking **Users** above Documents in a breadcrumb) switches that
tab's source to **This PC**, if a visible drive there contains the path.
Following then stays under This PC, including Back and restart; other tabs
keep their own sources. Click a Library row again to return to Library-based
following. Virtual Library collections and paths inside Library member folders
retain Libraries as their source.

Under **Settings → General → Explorer navigation**, choose **Keep following**
to reopen a collapsed source on the next navigation, or **Respect collapsed
source** to pause visible following until you expand that section. Turn
**Scroll highlighted directory into the visible tree area** off to keep the
Explorer viewport stationary while Tycho continues updating the highlighted
directory node.

### The path row

The path row starts with **Back**, **Forward**, **Up**, and **Refresh**
buttons; Up is unavailable at a drive or file-system root. A button briefly
dims and sinks while you press it.

Each pane shows its folder as a breadcrumb; click a crumb to go there. Windows
paths show the drive (`C:`) first, and a network share (`\\server\share`)
is a single crumb. Click the chevron (`›`) after any crumb, or focus a crumb
or chevron and press `Alt+↓`, to list that folder's subfolders, with the
folder you came from already highlighted. Pressing `Alt+↓` in the file list
opens the list for the current folder. Type to filter the list, use `↑`/`↓`
and `Enter` to go there, and `Escape` to close it and return to where you
were. The chevron after the current folder lists its own subfolders.

When a pane is too narrow for the whole path, the leading crumbs collapse into
a **…** button and the current folder stays visible. Click **…**, or focus it
and press `Enter`, to list the hidden parent folders. Use `↑`/`↓`,
`Home`/`End`, and `Enter` to pick one, and `Escape` to close the list. The
crumbs come back when the pane gets wider.

To type a path, click the empty part of the breadcrumb or press `Ctrl+L`.
`Ctrl+L` edits the focused pane's path from anywhere in the window (for
example, from the Explorer or the Activity bar), except in a text field, an
open dialog, or the Terminal, where `Ctrl+L` keeps its usual meaning (it
clears the screen in the Terminal). The field opens with the whole path selected: `Enter` goes there,
`Escape` or clicking away cancels, and `Ctrl+C` copies the path. `Tab`
completes the last folder name from what you have typed; press `Tab` again
to cycle through other matches and `Shift+Tab` to go back.

Right-click the breadcrumb, or a single crumb, for **Copy Path**, **Copy as
Name**, and **Edit Path** for that folder. The menu also offers **Add to Quick
Access** (or **Add to Favorites** on platforms using that label); it changes
to the corresponding **Remove from** action when the folder is already pinned.
Hovering the path row also shows a copy button at its right end.

### Type-ahead find

Hover the pointer over a file lister and start typing. Tycho jumps to the first
entry matching what you typed. The buffer clears on `Escape`, on any navigation
key, or on any `Ctrl`/`Cmd` shortcut, so a shortcut never eats a character
mid-search.

Because type-ahead follows the *hovered* pane rather than the focused one, in
split view you can type into whichever pane the mouse is over.

### Favorites and the Directory Hotlist

Right-click a directory in the file lister and choose **Add to Favorites**
(**Add to Quick Access** on Windows) to pin it. Right-click it again and choose
the corresponding **Remove from** command to unpin it. These commands are
available only for a single directory selection.

Right-click a folder in the tree and choose **Assign Keyboard Shortcut…**, then
press a letter or number. From then on, `Ctrl+Alt+<key>` opens that folder in a
new tab from anywhere in the app. **Clear Keyboard Shortcut** removes it.

`Ctrl+Alt+<key>` is a reserved namespace — it never collides with any other Tycho
shortcut. The only conflict possible is two favorites claiming the same key,
which Tycho blocks when you assign it.

### Libraries

A library is a collection of files and folders you gather from anywhere on the
machine. Opening one lists all of its members side by side, no matter where they
actually live. Nothing is moved or copied — a library only remembers where its
members are. Libraries also expand in the sidebar, so you can drill straight
into a member folder without opening the library first.

On Windows, the **Libraries** section starts out showing the libraries Windows
already knows about (Documents, Pictures, and so on). You can edit that list:

- **Create a library** — click the **+** on the Libraries section header, or
  right-click any folder and choose **Add to Library ▸ New Library…** to create
  one with that folder already in it.
- **Add members** — right-click a folder in the tree, or one or more files in a
  file lister, and choose **Add to Library ▸** followed by the library name.
  Pre-defined libraries are offered here too: adding to one keeps everything it
  already showed and makes it editable from then on.
- **Remove a member** — open the library, right-click the entry, and choose
  **Remove from Library**. The file itself is untouched.
- **Rename or remove a library** — right-click the library in the sidebar.
  Removing a library you created deletes only the collection, never its members.
  For a pre-defined library the same menu offers **Reset Library to Default**,
  which throws away your edits and puts back what Windows publishes.
- **Remove a pre-defined library** — right-click it and choose **Remove from
  Libraries**. This hides it inside Tycho only; the underlying Windows library
  is left alone. **Restore Default Libraries** brings back everything you hid.

Tycho never writes to the Windows library files, so none of these edits are
visible to File Explorer or other applications.

Libraries are saved with your workspace profile, so each profile can have its
own set.

#### Optional Library panel

Choose **View → Toggle Library Panel** or the **Library** icon in the Activity
Bar. Library starts in Secondary, alongside Preview. Select **Preview** and
click through images: Preview stays selected and follows the focused file.
To see both at once, right-click the Library icon and choose **Move to
Bottom** or **Move to Primary (Left)**. Click the active icon to close the
panel. Each profile remembers its own selected collection.

Pick a Library or create one with **+**. Select files in either pane, then
choose **Add selection**. If no Library is selected, **Create Library with
selection** starts a named collection. **Collect** on the main toolbar adds
the focused selection without switching panels. A diamond after a filename
marks membership in the active Library. Both remain available by default
even with Library closed. In **Settings → Activity Bar → Panel visibility**
you can limit either to when Library is visible, or turn diamonds off entirely.

Each reference shows its origin and a thumbnail or file icon. Hover for the
full path. Click a reference to select it; Ctrl/Cmd-click or Ctrl/Cmd+Space
toggles additional references. **Locate**, **Copy to…** and the eye in the
panel act on that selection, not the file panes. **Locate** uses the first
selected member. **Open Library in pane** opens the whole collection in the
focused pane. The footer totals known sizes only. Removing a reference
never deletes the original. Use **Library actions → Refresh Library** to
check missing originals. On Linux and macOS, Explorer shows Libraries once
the profile has a collection.

---

## Tabs and Split Panes

### Tabs

Each pane has its own tab strip. Tabs remember their own directory *and* their
own view mode, sort, and column layout.

| Action | How |
| --- | --- |
| New tab at current directory | `Ctrl+T`, or the `+` in the tab strip |
| Open a folder in a new tab | Middle-click it |
| Close active tab | `Ctrl+W` |
| Reopen most recently closed tab | `Ctrl+Shift+T` |
| Next / previous tab | `Ctrl+Tab` / `Ctrl+Shift+Tab` |

Middle-click works in every view mode and in both panes. Middle-clicking a file
does nothing — only directories open in a new tab.

Closing the last tab is handled gracefully rather than leaving an empty pane.

### Saved tab groups

Use the **Tab actions** ellipsis or right-click empty tab-strip space to save
every tab in that pane as a named group. **Save Tab Group and Close** also
closes the source tabs; a lone primary pane retains one tab because Tycho has
no empty-pane state. Its dialog states what will happen to the pane before you
save. Open a group into Primary or Secondary and choose **Add
to existing tabs** or **Replace existing tabs**. Add is the default, and
opening into Secondary creates a vertical split when needed.

Manage names, contents, target panes, refresh, and deletion under **Settings →
Tab Groups**. The same page can hide the ellipsis in both tab bars; tab-strip
right-click and Command Palette actions remain available. `Ctrl+W` closes the
focused pane's active tab and `Ctrl+Shift+T` reopens its most recently closed
tab. Closed-tab history is retained only for the current session, up to ten
entries per pane.

### Split view

**Toggle Split Pane** opens a second file lister. The divider is draggable, and
the split can be vertical or horizontal. With the
[Pane Action Bar](#pane-action-bar) on, drag any gap between its buttons.

One pane is always *focused*. The focused pane wears an accent frame with
highlighted tab and footer chrome, and it is the target for clipboard and
selection commands. Click anywhere in a pane to focus it.

`Ctrl+C`, `Ctrl+X`, `Ctrl+V`, and `Ctrl+A` are all pane-aware: paste lands in the
focused pane's directory, not in whichever pane happens to be "primary".

Three **View → Layout** commands work on both panes. **Focus Other Pane** is
also the last item of the **Go** menu.

| Command | What it does |
| --- | --- |
| **Swap Panes** | Exchanges the two panes' folders |
| **Mirror Folder to Other Pane** | Opens the focused pane's folder in the other pane |
| **Focus Other Pane** (`F6`; `Tab` in the Commander keymap) | Moves keyboard focus to the other pane |

Pane focus feedback is a per-profile setting. You can turn it off or pick a
custom color; by default it follows your theme's accent. It never appears when
only one lister is open.

By default, Tycho restores each profile's split orientation, divider position,
secondary tabs, active secondary tab, and focused pane. Turn off **Restore
split workspace when opening this profile** under **Settings → General → Pane
display** to open that profile with only its primary pane. Closing a split is
remembered across restarts.

### Pane Action Bar

In split view, a bar of buttons replaces the plain divider between the panes.
It is a column beside side-by-side panes and a row between stacked panes.

The arrows are absolute. **Copy →** always copies the left pane's selection
into the right pane's folder, whichever pane has focus, and **Copy ←** goes
the other way. In a horizontal split the arrows point down and up, from the
top pane to the bottom one. Tooltips name the destination, for example "Copy
2 items to ui-review →".

| Button | What it does |
| --- | --- |
| **Copy →**, **Copy ←**, **Move →**, **Move ←** | Copies or moves the source pane's selection without a dialog. Name collisions, undo, and progress work as for any copy or move. |
| **Swap Panes**, **Mirror Folder to Other Pane** | The same as in **View → Layout**. |
| **Compare Folders** | Marks differences in both panes and opens a summary. |
| **Compare Files** | With one file selected in each pane, uses the active comparison level (exact bytes or a read-only visual comparison). |
| **Select Same Names** | Selects the items whose names appear in both panes. |
| **Synchronize…** | Unavailable until the MVP4 File Operation Queue. |

Buttons that do not fit move into **More** (`…`), which also offers
**Customize…**. The bar is one stop in the `Tab` order, between the two
panes. In the VS Code keymap, `Shift+Tab` from the right (bottom) pane's file
list moves into it. The arrow keys, `Home`, and `End` move between its
buttons, and `Enter` presses one. The commands are also in the Command
Palette. They have no default shortcuts, but you can assign some in
[Keyboard Shortcuts](#changing-shortcuts).

See [CompareCraft](#comparecraft) for file pairing, visual differences,
separate windows and per-profile preferences.

**Compare Folders** compares the two folders one level deep by name, size,
and modified time. Times within 2 seconds count as equal. Rows are marked in
both panes:
- yellow: different;
- accent color: only in the left (top) pane;
- green: only in the right (bottom) pane;
- no mark: identical.

The summary counts each kind and offers:
- **Also compare content (slower)**, which compares the bytes of files whose
  sizes match;
- **Hide identical items**;
- **Copy newer →** and **Copy newer ←**, which copy the files that are newer
  on that side or exist only there (folders are not copied);
- **Select differences**, which selects the differing items in both panes.

Nothing is copied until you act. While a comparison runs, the summary shows
**Comparing…** with **Cancel**. The status bar then shows "Compared N items ·
M differ"; click it, or click **Compare Folders** again, to reopen the
summary. `Escape` or the **×** closes only the summary.

Choose **Exit comparison** in the summary or **Exit Folder Comparison** in
the Command Palette to clear both panes' marks, show hidden identical items
again, and remove the status count. Your folders and selections stay put.
This does not undo file operations.
When the summary is closed, **Exit comparison** is also on the status bar.
Hover or focus a directional transfer button to see the count, destination
and direction there. A running operation takes precedence.

When files change in either folder, for example after **Copy
newer**, the comparison runs again and the marks update. Results clear when
either pane changes folder and when you refresh.
A folder that exists on both sides counts as identical, because its contents
are not compared yet. Each side compares at most 50,000 items.

**Settings → Pane Action Bar** can turn the bar off, which brings back the
plain divider. It can also show labels next to the icons in a horizontal
split. The button editor is the same one as **Settings → Main Toolbar**: add
Tycho commands, executables, separators, and menus; reorder, disable, and
remove them; import, export, and reset. The bar holds up to 64 items.

To compare with a tool such as Beyond Compare, add an executable button and
choose **Launch: Open and keep running**. Tycho asks you once to approve the
program for this profile and bar. On Linux, Beyond Compare is usually
`/usr/bin/bcompare`; Meld (`/usr/bin/meld`) accepts the same folder
arguments.

| Button | Arguments |
| --- | --- |
| Compare folders | `${leftPath}` `${rightPath}` |
| Compare selected files | `${leftSelectedPaths}` `${rightSelectedPaths}` |
| Sync session (Beyond Compare) | `/sync` `${leftPath}` `${rightPath}` |

---

## CompareCraft

Tycho compares local files without launching another application. You do
not need to install CompareCraft or VS Code. To try it, select one text
file in each pane, then choose **Compare Files** on the divider. The names
can differ. The left (top) pane is always the first side.

### Comparison controls

Open **Settings → Comparison** or **Comparison options → Customize Compare…**
to change this profile. **Apply** saves your draft. **Cancel** or leaving the
category discards unapplied changes. **Reset controls** resets the toolbar
and action memory, not the integration level or window placement.

- **Light** checks exact bytes and reports the result. There is no viewer
  to pop out. **Standard** adds read-only text, hex, table, picture and patch
  views in the CompareCraft test build. **Full** adds the tabbed workbench
  and docked desktop editing tools. **Use recommended** selects Standard in the test build and
  Light in ordinary builds. If your preferred level is unavailable, Tycho
  retains it and shows the effective level. Changing levels closes open tabs.
- **Split button:** click the main action beside Review or open the arrow
  for a different comparison. **Compact group:** pin and reorder actions,
  with icons or labels. The underline indicates the default. Hidden pins
  stay in the menu. On narrow toolbars look in **More toolbar items →
  Comparison options**. In Light, Files and Quick Compare share one button.
- Choose **Files**, **Folders** or **Quick Compare** to fix the main action.
  It stays disabled without suitable inputs. **Remember last comparison**
  remembers the last successful mode for this profile, never its paths.
  Choose **This session** or **Across restarts**. Changing scope resets
  that memory.

### Choosing files or folders

**Smart** tries these inputs in order:

1. One file per pane, even with different names.
2. Two files in the focused pane, in displayed order.
3. One selected file against the same name directly in the opposite folder.
   If the match is missing or ambiguous, use **Choose Other File…** in the
   notification. An unmarked Commander cursor is not a Smart selection.
4. The two open folders, if both are available.

For files in different locations, **Mark for Comparison**, browse to the
second file and choose **Compare With**. The marked file is on the left.
A successful comparison, **Clear Comparison Mark**, switching profiles or
restarting clears the mark. **Choose Two Files…** asks for left then right
without changing either pane.

**Compare Folders** uses the open directories. **Compare Selected Subfolders**
uses one selected directory per pane; **Choose Two Folders…** uses pickers.
Those last two open fresh tabs and split the view if needed. Comparisons
are [one level deep](#pane-action-bar). **Exit comparison** clears the marks
but keeps the tabs. While marks are active, use the arrow or divider to
inspect files without clearing them.

### Compare as: Auto, Text, Hex, Table or Picture

**Auto** checks both files. Two supported raster images open as pictures.
For other pairs, if either looks binary, Tycho opens both as hex.
Two delimited files (`.csv`, `.tsv` or `.tab`, including mixed pairs) open
as a table. Otherwise it compares decoded text. A zero byte normally indicates binary
data, except in BOM-marked UTF-16 text. Some binary formats contain only
printable bytes. Choose **Hex** to inspect them directly.

In the viewer, choose **Text**, **Hex**, **Table** or **Picture** to reread the current pair
in that format. The same choices are under **Comparison options**. Pin any
of them under **Settings → Comparison → Compact
group**. They are hidden in Light. A new **Compare Files** starts in Auto,
even if you remember the last comparison mode.

### Reading the text comparison

Use **Previous difference** and **Next difference** to move between groups of
changes. Case, spacing and blank lines normally count as unimportant.
**Strict** makes them important. Matching lines do not guarantee matching
bytes: check the encoding, BOM, line endings and final newline on each side.
**Swap Sides** reverses only the viewer. **Reload** reads the same pair again.
If a file cannot be displayed as text, use **Hex** or **Quick Compare**.

### Large text comparisons

With **Full**, **Inside Tycho** and **Open new docked comparisons in
CompareCraft desktop** enabled, a comparison opens directly in CompareCraft.
File size never switches it to the simplified viewer.

In **Settings → Comparison**, set **Full text file size (KiB)** and
**Full text lines per file** for this profile. Each side defaults to
2,048 KiB (2 MiB) and 25,000 lines. The maximum is 8,192 KiB (8 MiB)
and 100,000 lines. A single decoded line may use up to 8,192 UTF-8 bytes.
Large comparisons may take more memory and time.

If an input exceeds a limit, the desktop tab stays open. Choose
**Comparison settings**, raise the limit, click **Apply**, close Settings
and click **Retry**. Or choose **Quick Compare** to check exact bytes on
disk without loading the full text. No partial comparison is shown.
Standard, the simplified viewer and detached windows still allow 128 KiB
and 2,000 lines per text file. Opening the simplified viewer for the
first time reads the pair separately; unsaved desktop edits are not copied.

### Reading the hex comparison

Each side shows a hexadecimal **offset** (starting at `00000000`), up to
eight bytes per row, and their ASCII equivalents. A dot (`·`) represents
a non-printable byte. Underlined bytes changed; double-underlined bytes
exist on just one side. A striped blank on the other side is a gap, not a
zero byte. After an insertion the left and right offsets can differ.

Use **Previous difference** and **Next difference** to move between changed
blocks. The status counts changed, left-only, right-only and matching bytes.

| Alignment | When to use it |
|---|---|
| **Complete** (default) | Align matching bytes through insertions and deletions. |
| **Fast** | Match runs of 50 bytes and compare intervening gaps by position. |
| **None** | Compare the same offset on each side, useful for fixed-size records. |

Alignment changes the display, not the exact byte verdict. **Swap Sides**,
**Reload**, **Pop Out** and **Dock Back** retain your format and alignment.
The hex viewer currently accepts up to 128 KiB per file. Very fragmented
results may also exceed its display budget. Use **Quick Compare** for a
streaming byte check instead. Tycho never presents a partial diff as complete
or edits either file.

### Comparing CSV and TSV tables

Select the two files and choose **Compare Files**. For delimited files with
other names, choose **Compare as Table**. To compare two exports by ID:

1. Leave **Delimiter → Detect** on to detect each side independently. For
   example, the left file can use commas and the right file tabs. If the
   columns look wrong, select **Comma**, **Tab**, **Semicolon** or **Pipe**
   to use the same separator on both sides.
2. Turn on **Header row** if the first record contains column names.
   Otherwise the first record is data. Tycho shows each file's own headings
   and flags different headers. Columns compare by position, not by name.
3. By default **Key ·** marks column 1. Click any heading on either side to
   add or remove that column from the key. For example, use both ID and
   date if an ID occurs on several days. Records align by key even when
   their original order differs. Duplicate keys pair in file order.
   **Match by content** clears the keys; press it again to restore column 1.
4. Use **Next difference** or **Previous difference** to step between rows.
   The numbers on each side refer to the original data records, excluding
   any header. Underlined cells changed, dotted underlines mark minor
   differences, and stripes mark a missing row. Hover over a cell to read
   its full value. `↵` marks a line break inside a quoted field.

Equivalent numbers such as `1.00` and `1` can match even when file bytes
differ. Use **Text** or **Hex** to inspect the original formatting.
**Swap Sides**, **Reload**, **Pop Out** and **Dock Back** keep the table
options. A new pair starts with automatic delimiter detection, no header
and the first column as key.

Each input is limited to 128 KiB, 2,000 records including the header,
64 columns, 32,768 cells and 8,192 decoded UTF-8 bytes per cell. If the
table exceeds the limits, use **Quick Compare** for an exact byte check.

### Comparing pictures

In **Standard** or **Full**, select two images and choose **Compare Files** or
**Comparison options → Compare as Picture**. Tycho supports PNG, JPEG,
WebP, GIF, BMP and ICO. It compares the first frame of animated images.
SVG and other unsupported formats are not rendered as pictures.

The top panes show the originals' dimensions and formats. The **Difference**
map below aligns them at the top left without stretching either input:

- **Red** indicates a changed pixel, including a change in transparency.
- **White** indicates the same pixel.
- Areas covered by only one picture show that side's original colors.
  The summary counts left-only and right-only pixels separately.

Tycho compares decoded pixels at the original resolution. **Scaled previews**
means only the displayed images and difference map were reduced. Tiny
changes may be easier to spot in the counts. Two images can have identical
pixels but different file bytes, for example after a metadata change.

The limits are 8 MiB per picture, 4,096 pixels on either axis, and
8,388,608 pixels for the combined canvas. For a pair above these limits,
use **Quick Compare** to check bytes without decoding the pictures.

### Viewing a patch

Select **one** `.patch` or `.diff` file in the focused pane and choose
**Comparison options → View Patch** or **View Patch** in the Command
Palette. You don't need a second file. This action does not change how the
main Compare button selects a pair.

Choose a filename or use **Previous file** and **Next file** to move
through a unified diff. The file list counts additions (`+`) and removals
(`−`). The body highlights headers, change blocks (`@@`), added and
removed lines. If no unified file headers are found, Tycho shows the text.
**Reload** rereads the patch. **Pop Out** and **Dock Back** keep your place.

This is a **read-only** view: Tycho never applies the patch, opens paths
named inside it or runs its contents. The patch limit is 128 KiB, 2,000
lines and 8,192 decoded UTF-8 bytes per line.

### Full workbench

Choose **Settings → Comparison → CompareCraft integration → Full — tabbed
workbench (preview)** and **Apply**. Start a file comparison **Inside Tycho**
to open CompareCraft's desktop interface. No standalone install is needed.
Only **Files** appears above the file listers at startup. Click the
**CompareCraft** icon in the left Activity Bar to open Home without
selecting files. This adds the **CompareCraft** tab next to **Files**.
Click the icon again to switch views without closing anything.

Switch back to **Files** to browse or select another pair. **Compare Files**
adds a desktop tab without replacing earlier comparisons. Your folder
tabs, selection, editor tabs and unsaved changes stay in memory while
you switch. With keyboard focus on a workspace tab, use the arrow keys,
`Home` or `End` to switch.

The dot on **CompareCraft** signals unsaved work, even while Files is
visible. Click **× on the CompareCraft tab** to close the entire workspace
and remove the tab, even when Files is selected. To close just one
comparison, click **×** on its filename tab or press `Ctrl+W` inside
CompareCraft. Closing the last comparison also removes the workspace tab.
Tycho prompts before discarding unsaved edits. Reopen from the Activity
Bar or start another comparison.
Save your changes or close the editor before changing profiles or levels.

### Desktop tools

- In Text Compare choose **All**, **Diffs**, **Context** or **Same**.
  **Search → Find** (`Ctrl+F`) searches text. **Next** and **Prev** move
  between sections. **Rules** changes which differences count.
- In Picture Compare use **+**, **−**, **1:1** and **Fit**. Choose
  **Blend** to overlay images, adjust the blend percentage, or shift
  the offset to align them. Return to Difference to inspect mismatches.
- **Report…** next to **Home** opens the desktop report options. See below
  for the difference between disk and snapshot reports.
- Desktop tabs, settings and sessions are temporary and stay docked.
  **Simplified viewer** opens the read-only comparison without closing
  the desktop editor. Use **Reload** there after saving changes.
  Turn off **Open new docked comparisons in CompareCraft desktop** in
  Comparison settings to start with the simplified viewer instead.

### Editing and three-way merge

Try this on disposable files first. **Copy to Left** replaces the selected
section on the left with the right side. **Copy to Right** does the reverse.
Double-click a line to edit it, or choose **Edit → Edit Left as Text…**.
**Undo** reverses changes in memory. **Tools → Edit Text File…** opens a
single file. A dot on a tab indicates unsaved work.

**Save** asks before replacing an original and shows the adjacent `.bak`
backup path. Tycho checks that the file still matches the loaded version,
preserving the original encoding, BOM, line endings and final newline.
If another program changed the file, save to a new name instead. Do not
reload unless you want to discard the edits. Mixed line endings, lossy
decoding and protected files prevent in-place replacement.

For a three-way merge, choose **Session → Merge Files** from Text Compare,
then use **…** in **Center (base)** to choose the common ancestor. Review
each conflict, take a side or edit the output section. **Save Output**
requires a new file the first time. Review any warning about unresolved
conflict markers before confirming. The three source files are not the
merge destination.

### Reviewing unsaved changes

Closing a comparison reviews just that tab. Closing the CompareCraft
workspace or quitting Tycho reviews **all** edited tabs, even when Files
is visible. Left and right files, single-file edits and merge outputs
are listed separately, with every item checked at first.

- **Save selected** saves the checked items one at a time. Confirm each
  replacement or choose a new output when prompted. If everything saves,
  closing continues automatically.
- Unchecked edits stay open. Select more to save, choose **Discard
  remaining** to close without saving those edits, or **Cancel** to return.
- **Discard all** closes without saving any of the listed changes.
  **Cancel** or `Escape` stops closing. Earlier successful saves stay on disk.
- If a save fails or you cancel a file prompt, closing stops. The remaining
  edits stay available. If you have an unfinished line or section editor,
  apply or cancel that edit before closing.

### Simplified viewer and saved workspaces

The simplified viewer is also used for separate windows. Choose
**Desktop tools** in a docked Full comparison to reopen the desktop UI.

- **Return to Files** or `Escape` hides the docked workbench. Compare another
  pair to add a tab or choose **Show Workbench** to resume. Comparison tabs
  are separate from folder tabs. Each keeps its own options and snapshot;
  **Reload** checks the current files.
- **Open as Hex in new tab** (or **Text** from Hex) inspects the same
  files without replacing the original view. Close the child with **×**
  to return to its parent. **Home → Recently closed** rereads closed inputs.
  Recent items disappear on quit, profile switch or level change.
- In **Home**, enter a name. **Save Session** saves the selected tab's
  paths and options. **Save Workspace** saves all tabs in order.
  **Save Preset** saves just the pair's format, text rules, alignment and
  table settings. Choose **Apply** beside a preset to rerun the selected pair.
- Select **Lock** to prevent replacing or deleting a session or workspace
  until you unlock it. Saving under another name leaves the original intact.
  The profile holds up to 64 named items. They stay on this machine, outside
  profile exports and duplicates. Tycho never saves file contents with them.
- **Open** adds the saved tabs alongside existing comparisons. If the group
  would exceed 12 tabs, close some first; Tycho won't add a partial group.
  Each tab reads its inputs when first viewed. For missing files, restore
  them and use **Reload**. No files reopen automatically on launch.

### Reports and snapshots

**Desktop reports:** In docked Full, click **Report…** next to **Home**
or use the report command under **Session** in Text, Table, Hex or Picture
Compare. Choose **Side-by-side** and **HTML report** for styled columns.
Choose the display filter, highlighting, wrapping and title, then **Preview**
or **Save As…**. Options depend on the comparison type. Text also supports
interleaved, patch, statistics and XML layouts. Each preview or export
rereads both files from disk, not unsaved edits. Save edits first if they
should appear. Desktop reports are limited to 8 MiB. The HTML file includes
its styles and images; external stylesheets are unavailable. To print the
styled layout, open the saved HTML in your browser and print from there.

**Snapshot reports:** Choose **Simplified viewer → Report** on a text,
hex, table, picture or patch tab. These reports use the result already on
screen. They do not reread files. Use **Reload** for current disk contents.
Quick Compare verdicts and failed comparisons have no report.

1. Review the **Summary**. Choose **Details** for changed lines, byte ranges,
   changed table rows, image dimensions or numbered patch lines. Picture
   reports use original pixel counts and do not embed the pictures.
2. Check for private paths or file contents before sharing. **Print…** opens
   the system print dialog for the preview. **Save Text…** and **Save HTML…**
   export the same text; HTML does not interpret markup from your files.
   If Details exceeds 512 KiB, select Summary. Tycho never exports a partial report.
3. Choose a new local file with the requested extension, then confirm its
   destination. Tycho will not replace an existing file. Cancel either dialog
   to leave the preview open without saving.

For a CompareCraft folder inventory, choose **Home → Inspect Snapshot…** in the simplified viewer
and open a `.ccsnap` file. Inspect the recorded metadata, including the
root label, relative names, sizes, timestamps and optional CRCs. **Save
Snapshot As…** writes a normalized version 1 copy to a new `.ccsnap` file.
The preview is temporary; Tycho does not add it to your workspace, follow
the recorded paths, restore files or check the inventory against disk.
The limit is 10,000 entries and 1 MiB for both input and normalized JSON.
Capturing folders and comparing folder trees are not available yet.

### Pop Out and Dock Back

In **Standard**, click **Pop Out** to move the viewer to a separate Tycho
window. Drag it to a second monitor if you like. You can browse either pane
without changing the displayed comparison. It is a snapshot; **Reload**
rereads the files. Starting another visual comparison replaces the current
pair in that window. In **Full**, Pop Out moves the simplified tabs together.
Save your desktop edits and choose **Simplified viewer** first. Another
comparison adds a tab and **Close tab** closes just the active one. Dock
back for Home and saved items. Quick checks and folder marks stay in the file manager.

| To… | Use |
|---|---|
| Find the detached viewer | **Comparison options → Show Workbench** or **Show Workbench** in the Command Palette |
| Return it to Tycho | **Dock Back** in either window, the detached window's title-bar **×**, or `Escape` in the detached viewer |
| End a Standard session | **Close comparison** in the detached viewer, or **×** or `Escape` in the docked viewer |

Moving the comparison keeps its sides, rules, current difference and scroll
position where the new window size permits. Closing the main Tycho window
closes both windows. Switching profiles or switching to Light ends the
read-only session.

Under **Settings → Comparison → Open comparisons in**, choose **Inside Tycho**
(default), **Separate window**, or **Remember last location**. The last option
starts inside and remembers successful moves per profile. A fixed setting
applies to the next new session; moving an open viewer does not change it.
If the separate window cannot open, continue inside Tycho.

---

## Selecting Files

| Action | How |
| --- | --- |
| Select one | Click |
| Add or remove one | `Ctrl`/`Cmd`+click |
| Select a range | `Shift`+click, or `Shift` with the arrow keys, `Home`, `End`, `PageUp`, or `PageDown` |
| Move the cursor without changing the selection | `Ctrl` with the arrow keys, `Home`, `End`, `PageUp`, or `PageDown` |
| Add or remove the cursor item | `Ctrl+Space` |
| Select nearby entries | Drag across empty space around them |
| Select all | `Ctrl+A` |
| Clear selection | `Escape`, or Command Palette → **Clear Selection** |
| Invert the selection | **Selection → Invert Selection** |
| Add files with the same extension | **Selection → Select Same Extension** (folders match folders) |
| Select by name pattern | **Selection → Select by Pattern...** |

**Select by Pattern** accepts wildcards (`*` for any characters, `?` for one)
and several patterns separated by `;`, such as `*.ts;*.tsx`. Matching ignores
case. Select **Add to the current selection** to keep what is already
selected. If nothing matches, the selection is left unchanged and the dialog
says so. The Selection commands act on the focused pane and have no default
shortcuts; they are also available from the Command Palette.

The *cursor* is the item the keyboard acts on. While a file lister has
keyboard focus, the cursor item in the focused pane has an outline, separate
from the selection highlight. Both panes support the full set. Each pane's
footer shows its item count, the selection count and total size of selected
files, and the free space on that folder's drive.

**Selection → Restore selection** recalls the last operation's selection
in its source tab and folder. It is not Undo: it never moves files or
navigates. Only matching, still-visible originals or verified rename targets
are reselected. The result reports missing, replaced and filtered items.
Canceling before any change leaves the prior snapshot alone. Closing the
source tab or switching profiles discards this session-only information.

---

## View Modes

Each tab can use any of five layouts:

- **List** — rows with sortable, configurable columns
- **Tree** — nested rows you can expand in place
- **Icon** — compact tiles with large file-type icons
- **Grid** — a denser card grid with size and modified details
- **Thumbnail** (button label **Thumbs**) — image previews for PNG, JPEG, GIF
  (first frame), WebP, BMP, ICO, and SVG files; folders and other files show
  their themed icon

The mode is per tab, so you can keep a detail-heavy List tab next to a
Thumbnail tab for a photo folder. Switch modes from the lister controls or the
Command Palette (**File Lister: Thumbnail View**).

In large folders Tycho draws the rows or tiles near the visible area.
Scrolling, keyboard navigation, filters and selection still work across
the full listing. The two panes keep independent views and selections,
even when they show the same directory.

### Thumbnail size

In Thumbnail view, drag the slider at the right of the lister footer to resize
tiles from 64 to 256 pixels. The size is shared by every pane and saved with the
workspace profile. Thumbnails load only for tiles near the visible area; very
large images (over 64 MB, or SVGs over 1 MB) and files that cannot be decoded
keep their icon.

### Density

**Density: Compact**, **Density: Comfortable**, and **Density: Spacious** change
row height and padding across the app.

### Folder sizes

Folders show `—` in the Size column until you ask for their size, because
adding up a large folder can take a while. Choose **View → File View →
Calculate Folder Sizes** (or the Command Palette) to calculate every folder in
the focused pane, or only the selected folders if any are selected.
Right-click a folder and choose **Calculate Size** to calculate just that
folder. A folder shows `…` while it is being calculated. Each size is a
snapshot; calculate again to update it. Sorting by size does not use calculated
folder sizes.

**Settings → File Lister → Folder sizes** controls when Tycho calculates sizes:

- **On request** (the default): only when you ask, as described above.
- **When selected**: when you click a folder or move the keyboard cursor onto
  it and pause for about half a second, Tycho calculates it.
- **When selected or hovered**: also when the mouse rests on a folder for
  about half a second.

The automatic modes only calculate folders that have no size yet. If you move
on before a calculation finishes, Tycho cancels it. Calculations you ask for
are never cancelled. On slow or network drives, keep **On request**.

### Date format

**Settings → File Lister → Date format** chooses how Modified, Created, and
Accessed dates appear in file lists, Details, and Search:

- **Locale** (default): your system's date style, for example
  `Oct 28, 2026, 07:15 PM`.
- **ISO**: `2026-10-28 19:15`.
- **Relative**: `Just now`, `5 minutes ago`, `Yesterday`, or `4 days ago`.
  Anything older than a week uses the locale style. Relative dates refresh
  every minute.

### File Lister controls

Open **Settings → File Lister** to choose the control arrangement for the
active workspace profile:

- **Clean** keeps common actions compact and moves lower-priority controls into
  **More presentation options**.
- **Balanced** keeps common view, sort, and organization controls visible when
  space permits.
- **Section Focus** emphasizes the Directories and Files sections while keeping
  presentation actions available through overflow in narrow panes.
- **Inspector** uses a 34 px rail beside each pane's tabs and file rows.
  Minimal, Standard and Expanded all show the same three groups:
  List, Tree, Icon, Grid, Thumbnail, Sections, Folders First, Mixed, Files First, Hidden,
  and **More presentation options** in that order. Colored side rules separate
  View, Organize, and utility actions, and hovering or focusing an icon reveals
  its label. Use **More presentation options** for sorting, filters and
  columns. A short rail scrolls independently of the files.

List and Tree fit columns to the available width. The default fitted order
is **Name → Size → Modified → Type**. Modified and Type are tucked away as
panes narrow. Your custom order and manual widths are preserved. A **+N cols** footer
button reveals temporarily tucked columns at manual widths. Drag a column
edge to resize it. Choose **Fit** to resume fitting, or use **Use manual
widths and scroll** in presentation options. Manual widths belong to the
live tab; resizing the window doesn't change its configured columns.

Control visibility (**Minimal**, **Standard**, or **Expanded**) and density are
independent profile settings. Layout changes affect the chrome only. Each tab
continues to own its view mode, sorting, organization, filter, visible columns,
collapsed sections, and hidden-item visibility.

Use the view, sort, organization, filter, and column controls in the active
pane, or open the Command Palette for the equivalent presentation commands. In
split view, local controls act on their own pane and palette commands follow the
focused pane.

Click the **Filter** funnel beside the path to filter the current tab.
`Escape` closes the field without clearing the filter. **Clear filter**
removes it. When the pane is too narrow for the funnel, use **More
presentation options → Filter**.

Hidden entries are off in every new tab. Press `Ctrl+H` (or `Cmd+H` where that
shortcut is available) or select the eye control to toggle them for the active
tab. The control's pressed state shows whether hidden entries are currently
visible. Tycho treats dot-prefixed names as hidden on every platform; on
Windows, entries with the native Hidden file attribute are also hidden. This
only affects Tycho's listing and never changes a file's Windows attributes.

---

## Working with Files

### Creating

| Action | Shortcut |
| --- | --- |
| New File | `Ctrl+N` |
| New Folder | `Ctrl+Shift+N` |
| Refresh | `F5` |

Physical directories shown in the visible file listers update automatically
when files are created, renamed, modified, or removed by another process. This
includes commands run in Tycho's terminal, editors, Git tools, and system file
managers. Only the displayed directory's direct entries are watched; inactive
tabs, libraries, and Trash refresh when opened or when you press `F5`.

Manual Refresh remains available if the operating system cannot watch a
directory or an external event is missed.

### Renaming and deleting

- **Rename** — `F2`
- **Delete** — `Delete`. Deletions go to the system trash and can be restored.
- **Delete Permanently** — `Shift+Delete`, or the context menu. Tycho asks for
  confirmation first; permanently deleted items bypass the trash and cannot be
  restored. Both shortcuts work in either pane.

### Batch rename

To rename several files or folders at once, select two or more entries,
right-click any selected entry, then choose **Rename N Items...**. The dialog
shows a live before-and-after preview for every selected item.

Select the question-mark control in the Batch Rename title bar to open this
topic without losing the current rename options. Closing Help returns focus to
that control so you can continue editing the same draft.

You can combine these transformations:

- **Insert text** at the beginning, before the extension, or at the end of
  every selected name. **Before extension** is the default: inserting
  `_processed` changes `report.nc` to `report_processed.nc`. For folders,
  dotfiles, extensionless names, and names ending in a dot, it appends the text
  to the complete name.
- **Find** and **Replace with** for a plain-text replacement
- **Use regular expression** for patterns and capture groups such as
  `$1` in the replacement. When enabled, the dialog explains capture groups
  and provides `$1` and `$2` buttons that insert at the replacement cursor.
  For example, finding `(\.nc)$` and replacing it with `_processed$1` keeps
  the captured `.nc` extension.
- **Case** to preserve, uppercase, lowercase, or title-case names
- **Add sequential number** with a starting number, zero-padding, a custom
  separator, and a prefix or suffix position

The preview highlights the part of each resulting name that changed. Review it
before selecting **Rename Items**, especially when combining transformations.
Drag the dialog's bottom-right corner to show more of long names or a larger
preview list.

Tycho keeps **Rename Items** disabled until the preview is safe. It blocks an
invalid regular expression, duplicate target names, names already used by an
unselected item in the same folder, and targets that would overwrite another
selected source during the sequential rename.

A completed batch is one undoable action in Activity History. If a filesystem
rename fails while the batch is running, Tycho attempts to restore the entries
it already renamed and reports the failure.

### Open With

To open a single file with a particular application, right-click it and choose
**Open With...**. Choose an application from the list and select **Open**.
Checking **Remember** records that application for the file extension in the
active Tycho profile. A later ordinary file open uses the remembered
application; without a remembered choice, Tycho uses the system default.

Manage or remove these choices in **Settings > File Operations > Remembered
Open With**. They do not change your operating system's file associations.

Application selection is currently available on Linux, using applications
registered with the desktop environment. Other platforms continue to use the
system-default opener.

### Copy, cut, paste

`Ctrl+C`, `Ctrl+X`, `Ctrl+V`. In split view these follow the focused pane.

**Edit → Copy To...** and **Edit → Move To...** send the selected items
straight to a folder. The dialog lists the items and their total size. A
folder counts toward the total only after **Calculate Folder Sizes**. The
destination starts as the other pane's folder in split view, or the current
folder otherwise. Edit it, using `Tab` to complete folder names as you type,
and press `Enter`. Under **If a name already exists**:

- **Ask each time** (the default) shows the name-conflict dialog, even for a
  folder that no pane is showing.
- **Skip**, **Keep both**, and **Overwrite** apply without asking.

Undo works as it does for paste. **Queue** is disabled until the File
Operation Queue arrives in MVP4.

### Copying paths

Three variants, all in the Command Palette and the context menu:

- **Copy Path** — the full absolute path
- **Copy Relative Path** — relative to the current directory
- **Copy as Name** — the file name only

**Edit → Copy Path** with nothing selected copies the focused pane's folder.
To copy a folder from the path row, see [The path row](#the-path-row). Every
copy shows a notification confirming what was copied, or that it failed.

### When names collide

With **Ask each time**, compare each incoming item with the existing one
before any files are transferred. Check the paths, sizes, dates and previews
where available. ZIP entries show metadata rather than an unpacked preview.
Choose **Skip**, **Keep Both**, or **Overwrite** (**Replace** for extraction).
For matching ZIP folders, **Merge** reviews the conflicts inside. Overwriting
a regular destination folder replaces the whole folder; Undo does not recover
the previous contents. Same-file and unsafe replacements are disabled.

**Apply to remaining conflicts** is off by default and lasts only for that
batch. The final decision starts the transfer. Before then, **Cancel** or
`Escape` discards all decisions. If a destination changes after review,
Tycho can refuse the replacement. Check the result before retrying: some
items in a running batch may already have succeeded.

Choosing **Keep Both** appends a counter — `name (1)`,
`name (2)`, `name (3)`. An existing `name (1)` continues that counter rather than
becoming `name (1) (1)`, and batch transfers run in sequence so two files can
never claim the same suffix.

### Undo

`Ctrl+Z` undoes the last reversible operation; `Ctrl+Shift+Z` or `Ctrl+Y` redoes
it. This is one global stack shared by every pane. You can also undo directly
from the activity history.

### Safety

Tycho refuses operations that would destroy data: moving a folder into itself or
into its own descendant, overwriting a file with itself, and transfers to a
missing or non-directory target. Moving a file to the directory it is already in
is treated as a harmless no-op.

---

## Drag and Drop

### Inside Tycho

Drag files between panes, into folders, or onto a pane's background to target the
directory that pane is showing.

- **Drag** moves.
- **Ctrl**/**Cmd**+drag copies.
- Dragging a **selected** row carries the whole selection. Dragging an
  **unselected** row carries only that one entry.
- Folders accept drops. Regular files reject them.
- A drag ghost follows the pointer after about 8 pixels of movement, and the
  destination pane shows a **Move here** / **Copy here** callout.
- `Escape` cancels.

After a drop, the destination pane becomes the focused pane.

### Drag versus selection rectangle

In Details, List, and Tree views, start a file drag from the file's **icon or
name**. Pressing and dragging anywhere else — another column, the empty space
after a short name, or below the last row — draws a **selection rectangle**
instead. In Icon and Grid views, drag a tile to move it and drag from the gaps
between tiles to select.

- **Shift**+rectangle adds to the current selection.
- **Ctrl**/**Cmd**+rectangle toggles the items it covers.
- Dragging the rectangle past the top or bottom edge scrolls the list.

To restore whole-row drags, enable **Settings → File Lister → Mouse selection
→ Start file drags from anywhere on a row**.

### Out to other applications

Drag a file **past the window edge** and Tycho hands the gesture off to the
operating system, so you can drop onto Notepad, VS Code, Explorer, the desktop,
or an email client. Holding **Alt** mid-drag hands off immediately without
having to reach the edge.

Drag-out always copies.

> **Platform support:** Windows and the tested Omarchy/Wayland Linux setup
> support native drag-out. macOS has an experimental AppKit implementation but
> has not yet been validated on a macOS machine.

### Into Tycho

Dragging files from Explorer (or another app) into a Tycho pane works as you
would expect: hover a folder or a pane background, and the usual drop highlight
tells you where the files will land.

Drops from another application always **copy** — the other application still
owns those files, so Tycho will never delete anything on its behalf.

### Reaching a destination that is off-screen

Two assists let you steer a drag that is already in flight, so you rarely have
to drop the files somewhere temporary and start over. Both work for drags that
started inside Tycho *and* for drags coming in from another application, in
either pane.

**Edge auto-scroll.** Hold the pointer within about 48 pixels of the top or
bottom of the file list and the list scrolls in that direction. The closer to
the edge, the faster it scrolls, so a small nudge creeps along and pinning the
pointer to the edge covers a long list quickly. Move back toward the middle and
scrolling stops. This works in every view mode — List, Tree, Icon, Grid, and
Thumbnail.

> Careful near the **very** bottom or side of the window: a few pixels further
> and you have left the window, which hands the drag to the operating system
> instead. Aim for just inside the list's own edge.

**Spring-loaded folders.** Rest the pointer on a folder for about **0.7
seconds** and it opens:

- In **Tree** view the row expands in place, so the surrounding rows stay put.
- In **List**, **Icon**, and **Grid** view the pane navigates into the folder.

Keep going to walk as deep as you like, then drop. A folder never springs open
twice in a row, sweeping across a folder without pausing leaves it closed, and a
folder that is itself part of the drag is never opened. `Escape` still cancels
the whole gesture — though any folders you sprang open stay open.

---

## Finding Things

Tycho has a Search module for content and name search across a directory,
including filters such as modified-date range. Changing the search text
stops the previous search; you don't need to wait for it to finish.

To collect results without moving files, check results in the list or tree,
choose a **Destination Library** (or **New Library…**) and use **Add selected**
or **Add all results**. Repeated hits for the same path add one reference.

---

## Preview and Metadata

- **Preview pane** — renders Markdown and common media formats.
- **Metadata panel** — detailed properties for the selected file or folder.

Both panels follow the selection in the pane that has focus. In dual-pane
mode, click or move in the secondary pane, and Details and Preview show that
pane's selection.

Choose **File → Review selection** or the main toolbar's eye button for a
temporary viewer. Use Left/Right to step through the selection and `Escape`
to return. The pane's cursor, selection and pinned Preview don't follow
these steps. This does not reassign Space or Commander F3.

---

## Terminal

Tycho embeds a real terminal in the bottom panel. `` Ctrl+` `` shows and
focuses it, or hides it when it is already showing; **New Terminal** opens
another. `Ctrl+J` shows and hides the whole bottom panel, even when the
terminal has focus. It does not send a newline to the shell. No shell starts
until you first open the Terminal.

On Windows, the built-in terminal profiles are PowerShell and Command Prompt.
On macOS and Linux, Tycho uses the platform's default shell. You can add and
select terminal profiles in **Settings → Terminal**. A new terminal starts in
the active file lister's directory. Terminal tabs remain alive while you switch
modules, and closing a tab ends that terminal process.

By default, closing the last terminal tab also closes the Terminal panel. Turn
off **Settings → Terminal → Close Terminal panel when the last tab closes** to
keep the empty panel open instead.

The terminal uses your theme's palette, so it stays visually consistent when you
switch themes.

When a terminal command changes a directory currently displayed in a file
lister, that visible lister updates automatically after a short debounce. The
terminal does not have to be in the same panel or parse the command: Tycho
observes the displayed directory itself. Changing directory with `cd` does not
navigate or retarget a file lister.

**Link terminal and folder tabs** is off by default. The built-in terminal
sessions currently don't provide a verified two-way directory and readiness
channel, so pairing is unavailable. Tycho explains this in the terminal and
does not type commands into your shell.

---

## Commands and Menus

### Command Palette

Press `Ctrl+P` or select **Go → Go to Anything…** to open Go to Anything. The
title-bar **Command Center** opens the same quick-open surface. Search
open tabs in both panes, Favorites, Recent folders, Places, Libraries, and saved
tab groups. Press Enter to open or activate the selected location in the focused
pane, `Ctrl+Enter` to open it in a new tab, or `Alt+Enter` to target the other
pane (creating a split if needed).

Type `>` before a query to search enabled commands from the central command
registry. `Ctrl+Shift+P` opens directly in this command mode. Type `@` to limit
results to Favorites, Libraries, and saved tab groups; those sources can be
enabled or disabled per workspace profile under **Settings → General → Go to
Anything**. A query beginning with an absolute path offers bounded folder
completion with Tab. For a non-empty location query, choose **Find in names and
contents…** to hand the query to the existing Search module. Folder visit
frequency is stored locally per profile and is not included in profile exports.
`Ctrl+P` opens Go to Anything even when the terminal has focus.

This is the recommended way to reach anything that has no dedicated shortcut.

### Menu bar

The title-bar menu bar exposes the same command registry, so menus, the palette,
and the toolbar can never drift apart. Choose **Help → About** to view the
Tycho version, source commit, build time, target platform, and build profile.
Expand **CompareCraft — MIT License** there to read the comparison engine's license.
The **View** menu groups its commands into Layout, File View, Sort,
Organization, Appearance, and Settings submenus. Commands that cannot run right
now — for example **Rename** with nothing selected — stay in their menu,
greyed out, and the arrow keys skip them.

The **Go** menu acts on the focused pane: **Back**, **Forward**, **Up**,
**Home**, and **Go to Path…**, plus **Recent** and **Favorites** submenus.
It ends with **Focus Other Pane**, which is available only in split view.

### File context menus

Right-click a file or folder to open its context menu. The menu acts on the
current selection; in split view it also makes the pane you clicked the focused
pane.

In **Settings → Context Menu**, choose how file context menus are presented:

- **Tycho-rendered** shows Tycho commands first. On Windows, it also shows
  safe, simple top-level Windows Shell actions when available. Choose **System
  actions...** to open the complete Windows Shell menu, including commands
  that cannot be represented safely in Tycho's menu, such as **Properties**.
- **Native** (Windows) opens the Windows Shell menu directly.
  Applicable Tycho commands, such as **Copy**, **Cut**, **Rename**, **Delete**,
  **Open in New Tab**, **Calculate Size**, and **Add to Quick Access** for
  folders, appear above the
  Windows-provided commands in both the primary and secondary file-list panes.
  If the isolated Windows Shell provider is unavailable, Tycho opens its
  rendered menu instead.
- **Hybrid** has the same safe translated Windows actions and complete
  **System actions...** fallback as Tycho-rendered mode.

On Linux, Tycho keeps the normal **Open With** chooser and can also show two
desktop-provided submenus when their providers are available: **Open With**
lists registered GIO applications for a single file, while **KDE Services**
lists compatible declarative KDE service-menu actions for the current file or
folder selection. Both are controlled in **Settings → Context Menu**. The KDE
items available depend on your desktop configuration and selected item type;
actions that no longer match the selection are ignored safely. Tycho does not
import Nautilus extensions or dynamic Dolphin plugins.

Hold `Shift` while opening a Windows system menu to expose any extended commands
provided by Windows or installed software. The available Windows commands vary
by file type, installed applications, and system policy. When a rendered menu
is taller than the available display area, scroll within the menu to reach its
remaining actions, including **System actions...**. Cancelling a Windows menu
returns keyboard focus to the pane that opened it. If a translated system action
expires before you select it, Tycho makes no change, returns focus to that pane,
and asks you to reopen the menu.

### Main toolbar

A configurable row of command buttons. New profiles start with **New Folder**,
**New File** | **Copy To…**, **Move To…** | **Terminal Here**, **Open in VS
Code** | **Rename**, **Delete**, and **Swap Panes**. A Single / Vertical /
Horizontal split control is appended at the end. Profiles that already
customized their toolbar keep it; **Reset** in Main Toolbar Settings applies
this set.

In a wide split, the middle of the toolbar shows the source folder, the
selection or mark count, and the destination. The direction follows pane
focus. The arrows between panes still have fixed directions. On the right,
**Review** opens a temporary viewer and the [comparison controls](#comparison-controls)
use your profile's default action.
**Exit comparison** clears the comparison. The split controls stay at the
right edge. When space is tight, the summary disappears, Review becomes an
eye icon, and comparison remains available from the Pane Action Bar or
Command Palette. These controls are separate from your configured buttons.

### Layout popover

Fresh profiles hide the workspace display toolbar row to leave more room for
the file lister. Click **Layout** in the title bar, choose **Manage → Layout…**,
or use **View → Layout** to access Control Layout, Control Visibility,
New-tab Organization, and Density. The same controls are available from the
View menu even when the workspace row is hidden. Existing profiles retain an
explicit choice to show or hide that row.

The split control at the end of the main toolbar selects Single, Vertical, or
Horizontal layout. **Settings → Main Toolbar → Toolbar placement** keeps the
toolbar in its separate row by default or moves it into the title bar in
Compact mode. The workspace display row can still be enabled or configured
under **Settings → File Lister**.

The enabled workspace row uses the available header width. When its controls
do not fit, the highest-priority enabled group (Density by default) stays
inline and the other enabled controls move into
**More workspace display controls**. Widening the workspace restores them.

`Ctrl+Alt+B` toggles the Secondary side bar. This key is reserved from
Directory Hotlist shortcuts; if a saved Favorite previously used it, Tycho
clears that assignment and shows a one-time notice.

- **Terminal Here** opens a built-in terminal tab in the focused pane's folder.
- **Open in VS Code** appears only when Tycho finds VS Code (on Windows the
  per-user install, then a machine-wide one; on Linux and macOS a `code`
  command on `PATH`). The first time you use it, Tycho shows the exact program
  and asks you to allow it for this profile. Until then, a small amber dot on
  the button shows that it still needs this one-time approval. Approval stays
  on this device and is asked again if VS Code moves. VS Code opens the
  focused folder and keeps running after Tycho closes.

Each button's tooltip shows its label and
keybinding. Right-click the toolbar and choose **Customize Toolbar** to enter
customization mode. Normal button actions do not run in this mode. Right-click
a visible button to open its focused editor, or right-click the background and
choose **New Lua Button…**. The editor changes only that button's label, icon,
enabled state, and action target. It provides the same Tycho-command,
executable, and plugin-command controls as **Main Toolbar Settings**, including
platform executable paths, arguments, working directory, template preview,
and local executable approval. Use the Help control in either toolbar editor
to open this topic without losing unsaved edits; closing Help returns focus to
that control. Executable template variables appear as
clickable controls above Arguments and Working directory; clicking one inserts
it at the cursor. List variables such as `${selectedPaths}` are inserted as a
complete argument line so every selected path remains a separate process
argument. When the target is that button's managed
`personal.toolbar.<item-id>` command, its Lua callback editor appears; click a
context variable to insert it at the script cursor. Its split save control
defaults to **Save**, which keeps the editor open. Choose **Save and Close**
from the adjacent menu to save and dismiss the editor; the last successfully
used choice becomes the primary action until you use the other choice. Choose
**Done** to leave customization mode. Use **Main Toolbar Settings…** for the
complete recursive editor, or choose **Hide Main Toolbar**. To show it again,
use **View → Layout → Toggle Main Toolbar** or open
**Settings → Main Toolbar**. When hidden, the toolbar row collapses so it does
not reserve empty workspace space. The full editor can add, nest, reorder, duplicate,
and remove buttons, menus, and separators; edit labels; and choose a product
icon from a searchable, theme-aware picker. It can also configure Tycho-command,
executable, or plugin-command targets. Executable
arguments and working directories support the displayed template variables and
are previewed without running the program, using sample paths in the current
platform's style. Item edits remain drafts until
**Apply Item Changes** succeeds. The same page exports/imports schema-v1 JSON
and resets the toolbar. Configured menus render as keyboard-accessible nested
dropdowns, separators divide related actions, and later items move into a
**More toolbar items** menu when space is limited. Tycho commands retain their
normal availability rules. Executable and plugin-command actions remain visible
when configured. An executable action is available only when its current-platform
path is set and locally approved for that profile and toolbar item. Choosing a
path with the native picker or entering it manually updates the item draft;
the inline approval notice explains the local trust requirement. Choose
**Apply and Approve Executable** to save it and grant local approval. Running
actions show cancellable progress and report completion, failure, cancellation,
or timeout. **Launch** chooses **Wait for exit**, the default, or **Open and
keep running** for editors and diff tools. The second starts the program
detached; it has no timeout and keeps running after Tycho closes. Changing
Launch asks for approval again. The two-pane variables `${leftPath}`,
`${rightPath}`, `${otherSelectedPath}`, `${otherSelectedPaths}`,
`${leftSelectedPaths}`, and `${rightSelectedPaths}` work only in split view.
A button that uses them is unavailable with one pane. Approval is per
profile, toolbar (main toolbar or [Pane Action Bar](#pane-action-bar)),
button, and launch mode. It stays on this
device and is not exported or inherited by imported, duplicated, renamed, or
deleted profiles. Plugin-command actions remain unavailable until their provider
is loaded. When the locally enabled personal Lua `init.lua` script runs a
registered command, it can show an in-app notification with
`tycho.ui.notify(message, level?)`; notification levels are `info`, `success`,
`warning`, and `error`. A personal script or packaged Lua plugin that declares
`processRun` remains unloaded until you choose **Allow process access** in
**Settings → Extensions**. This local approval covers the plugin's exact
capability set and is not included in workspace profiles or exports. Process
access can start arbitrary local executables, so approve only code you trust.
Use **Revoke process access** to unload its commands immediately. Approved
commands call `tycho.process.run` with an absolute executable and argument list;
Tycho does not interpret shell commands or search `PATH`. Running commands show
a persistent toast with **Cancel**. Output, duration, argument counts, and child
processes are bounded. Lua still has no direct filesystem, network, workspace,
environment, generic IPC, or native-module access. Personal command callbacks
receive only a path-free context: selection count, whether a selection or
target pane exists, focused pane, split visibility, workspace profile name,
pressed modifier keys, and a revision number. Paths and selected file names are
not provided.
In **Settings → Extensions → Personal Lua**, use **Reload** after changing the
enabled local script; it reloads the script without changing its enabled state.
Toolbar item IDs are generated automatically and remain globally unique within
the configuration. They are internal persistence keys, so the editor does not
show or edit them; exported schema-v1 JSON retains them.
Each focused button script is stored locally in a separate managed action file
and is not included in profile export/import. Tycho maps it to a deterministic
`personal.toolbar.<item-id>` command and loads it through the same isolated,
bounded personal Lua runtime. Lua does not receive file access. The advanced
personal `init.lua` remains available for shared helpers and manually
registered commands, but it is not shown while editing an individual button.

#### Lua contributions

Lua contributions are local automation, not portable workspace settings. A
personal `init.lua` is enabled from **Settings → Extensions → Personal Lua**.
Local packaged Lua plugins are installed and managed from the same Extensions
area. A package restores after restart only if you explicitly enabled it before;
disabling or removing it removes its commands and toolbar contributions.

When a script or package requests **process access**, Tycho shows the exact
capability set and keeps the provider unloaded until you choose **Allow process
access**. This approval is stored locally for that plugin, is not included in
profile export/import, and is invalidated when the requested capability set or
installed package changes. **Revoke process access** removes live contributions
immediately. It does not silently reload them; approve and enable the provider
again when you are ready.

Approved Lua commands can call `tycho.process.run` with an absolute executable,
an argument list, and an optional absolute working directory. Tycho does not
interpret shell syntax or search `PATH`. Calls have bounded time, output,
argument, call-count, environment, and child-process limits. Output is
discarded unless the command requests bounded capture. A running call displays a
persistent toast with **Cancel**. If the helper stops or an invocation fails,
Tycho revokes the live contributions and never replays the failed command; a
fresh helper starts only after a later explicit operation.

Personal command callbacks receive only a path-free context. Available values
are `context.selectionCount`, `context.hasSelection`, `context.focusedPane`,
`context.splitVisible`, `context.hasTargetPane`, `context.workspaceName`, and
`context.modifierKeys`. The advanced `context.revision` value identifies the
snapshot. Modifier keys are reported for direct toolbar pointer activation and
are otherwise an empty list. Paths and selected names are not exposed. Lua has
no direct filesystem, network, workspace, environment, generic IPC, or
native-module access. Treat process-enabled scripts like local executable
integrations and approve only code you trust.

---

## Customizing the Layout

- **Activity bar** — hide, reorder, and change the icon for each entry. Icons
  stay grouped by dock, and the order applies within each group. The
  Git entry and the Git status-bar segment are hidden by default until Git
  support ships; you can turn them on here and under **Status bar**.
- **Dock tab labels** — show Secondary side bar and Panel tabs as names,
  icons, or both, or let Tycho choose by the space available (Automatic).
- **Explorer** — show, hide, and reorder platform sections.
- **Status bar** — choose which segments appear. By default the left side
  shows the active profile and the file operation in progress (**No file
  operations** when idle). The right side shows a **Go to…** shortcut that
  opens Go to Anything, and a notifications bell. The bell shows how many
  Activity History entries you haven't seen; click it to open Activity
  History. The focused pane's selection summary and sort/view indicators can
  be turned back on here.
- **Panel visibility** under **Activity Bar** — choose how sidebars fit,
  mark tucked panels, and control Collect and Library membership diamonds.
  See [Modules and docks](#modules-and-docks). Browsing files does not
  dismiss panels or switch tabs. Fitting never changes your split direction
  or saved divider position.
- **Density** — Compact, Comfortable, or Spacious.
- **File Operations** — activity-history retention and remembered Open With
  choices for the active profile.

Settings open with `Ctrl+,`. Everything here is stored per profile.
Check the profile name in the header. **Jump to section** navigates within
long categories. Main Toolbar and Pane Action Bar show separate draft
previews. The previews neither run commands nor grant executable approval.

To find a setting, type in **Search settings** at the top of the category
list. The list keeps the categories whose name or settings match, and a
result list shows the matching settings, such as "font" or "marquee". Click a
result, or use `↓`/`↑` and `Enter`, to open its category; the setting
scrolls into view with a brief outline.

---

### Diagnostics

Open **Settings → Diagnostics** to review Tycho's local logging policy or open
the platform log folder. Tycho retains warning and error event codes in no more
than five files of 1 MiB each. These records exclude file paths, filenames,
commands, credentials, exception messages, and stack traces.

Logs remain on the computer and are never uploaded automatically. The Settings
page opens the folder through the operating system; it does not display or
transmit the files.

---

## Appearance and Themes

Built-in themes:

- **Dense Power User**
- **Tycho Light**
- **Matte Black**
- **System** — follows your OS light/dark preference and reacts live

**Select Next Color Theme** cycles through them. **Open Appearance Settings**
opens the full picker.

### Theme packs

Tycho loads data-only theme packs from local files. They contain color tokens
only — no executable code.

### Extension-contributed themes

The Appearance pickers also include supported color themes, file icon themes,
and product icon themes contributed by installed extensions. Once you install a
theme extension, Tycho automatically applies its first available contribution
of each kind and leaves the selected themes available in the corresponding
Appearance pickers.

### Omarchy sync

On systems running Omarchy, Tycho watches the active theme and follows it live,
read-only. **Refresh External Theme** forces a re-read. If a theme file is
malformed, Tycho keeps the last good palette rather than falling back to
something jarring.

---

## Extensions

Tycho can install declarative VS Code-compatible theme extensions. These can
contribute color themes, file icon themes, and product icon themes. Tycho does
not run extension JavaScript or native code, so an installed extension cannot
add commands, access your files, or change application behavior.

### Install from a `.vsix` file

1. Open **Settings** with `Ctrl+,` and select **Extensions**.
2. Choose the option to import a `.vsix` file.
3. Select a theme or icon-theme extension.

Tycho validates the archive before installing it. It rejects unsafe paths,
symlinks, oversized or suspiciously compressed content, and unsupported file
types. A successfully installed extension appears in the installed-extension
list and its available themes appear under **Appearance**. Tycho immediately
applies the first contributed color, file-icon, and product-icon themes and
confirms the themes it applied in the install message.

### Browse Open VSX

Online extension browsing is off by default. To enable it:

1. Open **Settings → Extensions**.
2. Turn on **Enable extension browsing**.
3. Leave **Registry origin** set to `https://open-vsx.org` unless you operate a
  compatible registry yourself.
4. Choose an **Extension category**, enter a name or publisher, and select
  **Search**.
5. Select **Install** for the extension you want.

Tycho shows whether it is downloading or registering the extension. When the
install completes, it automatically applies the first contributed color, file
icon, and product icon themes it finds. You can switch to any other installed
theme later in **Settings → Appearance**.

Search requests and metadata stay at the configured registry origin. The
official Open VSX registry may redirect the archive download to its official
artifact host. HTTPS is required except when using a local loopback registry.

### Uninstall an extension

Open **Settings → Extensions**, find the extension under the installed list,
and select **Uninstall**. This removes the installed extension and its theme
choices. If its file or product icon theme was active, Tycho switches that icon
slot to **None** rather than retaining a broken selection.

---

## Profiles

A profile is a complete, named snapshot of your workspace: open tabs, panel
layout, module docking, settings, and theme. This is the same idea as VS Code
profiles.

The active profile is shown near the bottom of the Activity Bar, above the
Manage gear, with its accent dot and icon. Click it to switch profiles or open
management.

### Managing profiles

**Manage Profiles...** opens a dialog where you can:

- Create a profile from your current state, or create an empty one
- Rename and duplicate
- Delete, with a two-click confirmation. Deleting the active profile switches you
  to a fallback; deleting your only profile is blocked.
- Assign an accent color and icon from curated sets
- **Export** to a JSON file and **Import** one back. Imports that collide with an
  existing name are de-duplicated automatically (`Work` becomes `Work (2)`).

### Quick switching

Every saved profile gets its own **Switch to Profile: X** command in the Command
Palette, registered automatically.

New installations start with a `Default` profile built from your current state.

---

## Activity History

Every file operation is recorded. The history/notification center lets you review
what happened and undo an operation directly from the list, not just the most
recent one.

Long-running and failed operations surface as non-blocking toasts rather than
modal dialogs, so a slow copy never freezes the UI.

Retention is configurable.

---

## Keyboard Reference

Every shortcut comes from one keymap, chosen in **Settings → Keyboard**:
**VS Code** (the default) or **Commander**. Menus, tooltips, and Go to
Anything always show the shortcut that works. Text fields and the Terminal
keep their own keys; only `Ctrl+P`, `Ctrl+Shift+P`, and `` Ctrl+` `` reach
Tycho from the Terminal. The tables below list the VS Code keymap.

### Files and editing

| Shortcut | Action |
| --- | --- |
| `Ctrl+N` / `Ctrl+Shift+N` | New File / New Folder |
| `F2` | Rename; with several items selected, Batch Rename |
| `Delete` | Delete (to trash) |
| `Shift+Delete` | Delete Permanently (asks for confirmation; cannot be undone) |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | Copy / Cut / Paste |
| `Shift+Alt+C` | Copy Path |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` or `Ctrl+Shift+Z` | Redo |
| `F5` or `Ctrl+R` | Refresh |

### Selection

| Shortcut | Action |
| --- | --- |
| `Ctrl+A` | Select All |
| `Ctrl`+click | Toggle one entry |
| `Shift`+click | Select range |
| `Shift`+`↑`/`↓`/`Home`/`End`/`PageUp`/`PageDown` | Extend the selection |
| `Ctrl`+`↑`/`↓`/`Home`/`End`/`PageUp`/`PageDown` | Move the cursor only |
| `Ctrl+Space` | Toggle the cursor item |
| `PageUp` / `PageDown` | Move by one page |
| `Escape` | Clear the selection; the cursor stays |
| Type a name | Type-ahead find in the focused or hovered pane |

### Tabs shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+T` | New tab |
| `Ctrl+W` | Close tab |
| `Ctrl+Shift+T` | Reopen the last closed tab |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous tab in the focused pane |
| `Alt+1` … `Alt+9` | Go to tab 1–9 |
| Middle-click | Open folder in new tab |

### View and panels

| Shortcut | Action |
| --- | --- |
| `Ctrl+P` | Go to Anything |
| `Ctrl+Shift+P` or `F1` | Show All Commands |
| `Ctrl+B` | Toggle Primary Side Bar |
| `Ctrl+Alt+B` | Toggle Secondary Side Bar |
| `Ctrl+J` | Toggle Panel |
| `` Ctrl+` `` | Toggle Terminal |
| `Ctrl+\` | Toggle Split Pane |
| `F6` | Focus the other pane in split view |
| `Ctrl+1` / `Ctrl+2` | Focus the first / second pane (`Ctrl+2` splits first) |
| `Ctrl+H` | Show or hide hidden items |
| `Ctrl+,` | Open Settings |

### Navigation

| Shortcut | Action |
| --- | --- |
| `Enter` | Open the cursor item: folders open in the pane, files in their application |
| `Backspace` or `Alt+↑` | Parent folder |
| `Alt+←` / `Alt+→` | Back / Forward |
| `Alt+Home` | Home folder |
| `Ctrl+L` | Edit the focused pane's path |
| `Tab` / `Shift+Tab` in the path field | Complete / cycle folder names |
| `Alt+↓` | List the current folder's subfolders (on a crumb: that folder's) |
| `Ctrl+Alt+<key>` | Jump to hotlist favorite; AltGr never triggers it |

### Application

| Shortcut | Action |
| --- | --- |
| `Alt+F4` (Windows), `Ctrl+Q` (Linux), `Cmd+Q` (macOS) | Quit |

### Commander keymap

Choose **Commander** in **Settings → Keyboard** for Total Commander and
Directory Opus keys. Everything not listed here works as above.

| Key | Action |
| --- | --- |
| `F1` | User Manual |
| `F2` / `Shift+F6` | Rename |
| `F3` / `Shift+F3` | View (opens Preview) / Open With… |
| `F4` / `Shift+F4` | Edit (opens the file in its default app) / New File |
| `F5` / `Shift+F5` | Copy To… / Copy Here (duplicate) |
| `F6` | Move To… |
| `F7` | New Folder |
| `F8` / `Shift+F8` | Delete / Delete Permanently |
| `F9` | Terminal Here |
| `Tab` / `Shift+Tab` | Focus the other pane in split view |
| `Ctrl+U` | Swap Panes |
| `Insert` | Mark the cursor item and move down |
| `Space` | Mark or unmark the cursor item |
| `Ctrl+R` | Refresh |
| `Num +` / `Num *` | Select by Pattern… / Invert Selection |

In the Commander keymap the arrow keys move only the cursor, so marks stay
put; `Shift` with an arrow marks while moving. Marked items are amber, and
the footer counts them as "marked". Commands act on the marked items, or on
the cursor item when nothing is marked. The status bar names the keymap.

### Function-key bar

A clickable strip above the status bar names what each function key does.
Hold `Shift` to see the Shift layer. **Settings → Keyboard → Function-key
bar** shows it **With Commander** (the default), **Always**, or **Never**.

### Changing shortcuts

Open **Keyboard Shortcuts** from the Manage menu, the Help menu, or
**Settings → Keyboard**. Search by command or key, then:

- Click a shortcut to change it, or `+` to add one. Press the new keys;
  `Escape` cancels. Before you save, Tycho lists commands that already use
  the keys and warns about keys your desktop or input method may take, such
  as Super shortcuts on Hyprland or `Ctrl+Space` for fcitx5 and IBus.
  Shortcuts the system owns, such as `Alt+Tab`, cannot be assigned.
- Click `×` to remove a shortcut, or the reset button to restore the
  keymap's shortcuts for that command. **Reset All** clears every change.

Changes belong to the active profile and travel with it when you export it.

---

## Platform Notes

| Capability | Windows | macOS | Linux |
| --- | --- | --- | --- |
| Core file management | Yes | Yes | Yes |
| Drag out to other apps | Yes | Experimental; unverified | Yes (tested on Omarchy/Wayland) |
| Desktop context actions | Windows Shell | Not yet implemented | GIO Open With and declarative KDE services (host acceptance pending) |
| Omarchy theme sync | — | — | Where Omarchy is present |

On macOS, read `Ctrl` as `Cmd` in every shortcut above, except
`` Ctrl+` ``, `Ctrl+Tab`, `Ctrl+Space`, and the hotlist. Show or hide hidden
items with `Cmd+Shift+.`, as in Finder.

---

## Glossary

| Term | Meaning |
| --- | --- |
| **Activity bar** | The icon strip that switches which module a side bar shows |
| **Dock** | A region that hosts modules — left, right, or bottom |
| **File lister** | A single file-browsing pane with its own tabs and view mode |
| **Hotlist** | Favorites with an assigned `Ctrl+Alt+<key>` jump shortcut |
| **Module** | A self-contained view such as Explorer, Search, or Terminal |
| **Profile** | A named snapshot of layout, tabs, settings, and theme |
| **Split view** | Two file listers side by side or stacked |
| **Type-ahead** | Jump-to-entry by typing in the focused or hovered pane |
