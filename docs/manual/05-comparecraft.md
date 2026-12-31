# CompareCraft

Tycho compares local files without launching another application. You do
not need to install CompareCraft or VS Code. To try it, select one text
file in each pane, then choose **Compare Files** on the divider. The names
can differ. The left (top) pane is always the first side.
**Help → About** shows the bundled CompareCraft version and revision.

## Comparison controls

Open **Settings → Comparison** or **Comparison options → Customize Compare…**
to change this profile. **Apply** saves your draft. **Cancel** or leaving the
category discards unapplied changes. **Reset controls** resets the toolbar
and action memory, not the integration level or window placement.

- **Light** checks exact bytes and reports the result. There is no viewer
  to pop out. **Standard** adds read-only text, hex, table, picture and patch
  views. **Full** adds the tabbed workbench and docked desktop editing tools.
  **Use recommended** selects Standard. Existing explicit choices are
  preserved. Changing levels closes open tabs.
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

## Choosing files or folders

On a [custom toolbar button](13-commands-and-menus.md#customize-a-toolbar),
**Compare Files**, **Quick Compare** and **Compare as Text, Hex, Table or
Picture** ask you to choose left and right files if Tycho cannot find a pair.
The chosen format still applies. **Compare Folders** asks for two folders
when two aren't open. **Compare (Default Action)** follows your default;
Smart asks for files if it has no match. Cancelling either picker stops the
comparison. Commands that specifically compare across panes or use a marked
file still need those inputs.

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
are [one level deep](04-tabs-and-split-panes.md#pane-action-bar). **Exit comparison** clears the marks
but keeps the tabs. While marks are active, use the arrow or divider to
inspect files without clearing them.

## Compare as: Auto, Text, Hex, Table or Picture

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

## Reading the text comparison

Use **Previous difference** and **Next difference** to move between groups of
changes. Case, spacing and blank lines normally count as unimportant.
**Strict** makes them important. Matching lines do not guarantee matching
bytes: check the encoding, BOM, line endings and final newline on each side.
**Swap Sides** reverses only the viewer. **Reload** reads the same pair again.
If a file cannot be displayed as text, use **Hex** or **Quick Compare**.

## Large text comparisons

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

## Reading the hex comparison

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

## Comparing CSV and TSV tables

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

## Comparing pictures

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

## Viewing a patch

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

## Full workbench

Choose **Settings → Comparison → CompareCraft integration → Full — tabbed
workbench (preview)** and **Apply**. Start a file comparison **Inside Tycho**
to open CompareCraft's desktop interface. No standalone install is needed.
When only Files is open, Tycho hides the central tab row. Click the
**CompareCraft** icon in the left Activity Bar to open Home without
selecting files. The **Files** and **CompareCraft** tabs appear together.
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
CompareCraft. Closing the last comparison also hides the central tab row.
Tycho prompts before discarding unsaved edits. Reopen from the Activity
Bar or start another comparison.
Save your changes or close the editor before changing profiles or levels.

## Desktop tools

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

## Editing and three-way merge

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

## Reviewing unsaved changes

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

## Simplified viewer and saved workspaces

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

## Reports and snapshots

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

## Pop Out and Dock Back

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
