# Drag and Drop

## Create a toolbar button

Drop one local file, folder or program from Tycho or the desktop onto the
Main, Workspace or Pane toolbar. Review the proposed button before applying.
This works in normal use and Customize mode. It does not move, copy, run or
approve the dropped file. Shortcuts, launchers and unsupported file types
are rejected; choose the target directly. See
[Customize a toolbar](13-commands-and-menus.md#customize-a-toolbar).

## Inside Tycho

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

## Drag versus selection rectangle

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

## Out to other applications

Drag a file **past the window edge** and Tycho hands the gesture off to the
operating system, so you can drop onto Notepad, VS Code, Explorer, the desktop,
or an email client. Holding **Alt** mid-drag hands off immediately without
having to reach the edge.

Drag-out always copies.

> **Platform support:** Windows and the tested Omarchy/Wayland Linux setup
> support native drag-out. macOS has an experimental AppKit implementation but
> has not yet been validated on a macOS machine.

## Into Tycho

Dragging files from Explorer (or another app) into a Tycho pane works as you
would expect: hover a folder or a pane background, and the usual drop highlight
tells you where the files will land.

Drops from another application always **copy** — the other application still
owns those files, so Tycho will never delete anything on its behalf.

## Reaching a destination that is off-screen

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
