# View Modes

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

## Thumbnail size

In Thumbnail view, drag the slider at the right of the lister footer to resize
tiles from 64 to 256 pixels. The size is shared by every pane and saved with the
workspace profile. Thumbnails load only for tiles near the visible area; very
large images (over 64 MB, or SVGs over 1 MB) and files that cannot be decoded
keep their icon.

## Density

**Density: Compact**, **Density: Comfortable**, and **Density: Spacious** change
row height and padding across the app.

## Folder sizes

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

## Date format

**Settings → File Lister → Date format** chooses how Modified, Created, and
Accessed dates appear in file lists, Details, and Search:

- **Locale** (default): your system's date style, for example
  `Oct 28, 2026, 07:15 PM`.
- **ISO**: `2026-10-28 19:15`.
- **Relative**: `Just now`, `5 minutes ago`, `Yesterday`, or `4 days ago`.
  Anything older than a week uses the locale style. Relative dates refresh
  every minute.

## File Lister controls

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
