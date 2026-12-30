# Working with Files

## Creating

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

## Renaming and deleting

- **Rename** — `F2`
- **Delete** — `Delete`. Deletions go to the system trash and can be restored.
- **Delete Permanently** — `Shift+Delete`, or the context menu. Tycho asks for
  confirmation first; permanently deleted items bypass the trash and cannot be
  restored. Both shortcuts work in either pane.

## Batch rename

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

## Open With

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

## Copy, cut, paste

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

Undo works as it does for paste. **Queue** is disabled.

## Copying paths

Three variants, all in the Command Palette and the context menu:

- **Copy Path** — the full absolute path
- **Copy Relative Path** — relative to the current directory
- **Copy as Name** — the file name only

**Edit → Copy Path** with nothing selected copies the focused pane's folder.
To copy a folder from the path row, see [The path row](03-navigating.md#the-path-row). Every
copy shows a notification confirming what was copied, or that it failed.

## When names collide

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

## Undo

`Ctrl+Z` undoes the last reversible operation; `Ctrl+Shift+Z` or `Ctrl+Y` redoes
it. This is one global stack shared by every pane. You can also undo directly
from the activity history.

## Safety

Tycho refuses operations that would destroy data: moving a folder into itself or
into its own descendant, overwriting a file with itself, and transfers to a
missing or non-directory target. Moving a file to the directory it is already in
is treated as a harmless no-op.
