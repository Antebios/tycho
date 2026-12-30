# Navigating

## The Explorer side panel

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

## The directory tree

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

## The path row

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

## Type-ahead find

Hover the pointer over a file lister and start typing. Tycho jumps to the first
entry matching what you typed. The buffer clears on `Escape`, on any navigation
key, or on any `Ctrl`/`Cmd` shortcut, so a shortcut never eats a character
mid-search.

Because type-ahead follows the *hovered* pane rather than the focused one, in
split view you can type into whichever pane the mouse is over.

## Favorites and the Directory Hotlist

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

## Libraries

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

### Optional Library panel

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
