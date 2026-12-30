# Tabs and Split Panes

## Tabs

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

## Saved tab groups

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

## Split view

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

## Pane Action Bar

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
| **Compare Files** | With one file selected in each pane, checks exact bytes in Light, opens a read-only viewer in Standard, or uses the workbench in Full. |
| **Select Same Names** | Selects the items whose names appear in both panes. |
| **Synchronize…** | Unavailable. Use **Compare Folders** and review differences before copying. |

Buttons that do not fit move into **More** (`…`), which also offers
**Customize…**. The bar is one stop in the `Tab` order, between the two
panes. In the VS Code keymap, `Shift+Tab` from the right (bottom) pane's file
list moves into it. The arrow keys, `Home`, and `End` move between its
buttons, and `Enter` presses one. The commands are also in the Command
Palette. They have no default shortcuts, but you can assign some in
[Keyboard Shortcuts](19-keyboard-reference.md#changing-shortcuts).

See [CompareCraft](05-comparecraft.md#comparecraft) for file pairing, visual differences,
separate windows and per-profile preferences.

**Compare Folders** compares the two folders one level deep by name, size,
and modified time. Names are case-insensitive on Windows and macOS. Times
within 2 seconds count as equal. Rows are marked in both panes:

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

**Settings → Toolbars → Pane** can turn the bar off, which brings back the
plain divider. It can also show labels next to the icons in a horizontal
split. Use the [shared editor](13-commands-and-menus.md#customize-a-toolbar) to add
Tycho commands, executables, separators, and menus; reorder, disable, and
remove them; import, export, and reset. The bar holds up to 64 items.

To compare with a tool such as Beyond Compare, add an executable button and
choose **Launch: Open and keep running**. Apply, then review and approve the
program for this profile, bar and gesture. On Linux, Beyond Compare is usually
`/usr/bin/bcompare`; Meld (`/usr/bin/meld`) accepts the same folder
arguments.

| Button | Arguments |
| --- | --- |
| Compare folders | `${leftPath}` `${rightPath}` |
| Compare selected files | `${leftSelectedPaths}` `${rightSelectedPaths}` |
| Sync session (Beyond Compare) | `/sync` `${leftPath}` `${rightPath}` |
