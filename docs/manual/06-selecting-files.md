# Selecting Files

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
says so. These commands act on the focused pane. In the
[Commander keymap](19-keyboard-reference.md#commander-keymap), use `Num +`
for **Select by Pattern** and `Num *` for **Invert Selection**. You can also
find them in the Command Palette.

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
