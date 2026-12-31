# Keyboard Reference

Built-in shortcuts come from the keymap chosen in **Settings → Keyboard**:
**VS Code** (the default) or **Commander**. Menus, tooltips, and Go to
Anything always show the shortcut that works. Text fields and the Terminal
keep their own keys. By default `Ctrl+P`, `Ctrl+Shift+P`, `Ctrl+J` and
`` Ctrl+` `` reach Tycho even from the Terminal. The tables below list the
VS Code keymap. See [Platform Notes](20-platform-notes.md) for macOS keys.

## Files and editing

| Shortcut | Action |
| --- | --- |
| `Ctrl+N` / `Ctrl+Shift+N` | New File / New Folder |
| `F2` | Rename; with several items selected, Batch Rename |
| `Delete` | Delete (to trash) |
| `Shift+Delete` | Delete Permanently (asks for confirmation; cannot be undone) |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | Copy / Cut / Paste |
| `Shift+Alt+C` | Copy Path |
| `Ctrl+Z` | Undo |
| `Ctrl+Shift+Z` or `Ctrl+Y` (Windows and Linux only for `Ctrl+Y`) | Redo |
| `F5` or `Ctrl+R` | Refresh |

## Selection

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

## Tabs shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+T` | New tab |
| `Ctrl+W` | Close tab |
| `Ctrl+Shift+T` | Reopen the last closed tab |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous tab in the focused pane |
| `Alt+1` … `Alt+9` | Go to tab 1–9 |
| Middle-click | Open folder in new tab |

## View and panels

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

## Navigation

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

## Application

| Shortcut | Action |
| --- | --- |
| `Alt+F4` (Windows), `Ctrl+Q` (Linux), `Cmd+Q` (macOS) | Quit |

## Commander keymap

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

## Function-key bar

A clickable strip above the status bar names what each function key does.
Hold `Shift` to see the Shift layer. **Settings → Keyboard → Function-key
bar** shows it **With Commander** (the default), **Always**, or **Never**.

## Changing shortcuts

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

## Toolbar button shortcuts

Edit a button in **Settings → Toolbars**, select **Record shortcut** and
press a modified key or function key. `Escape` cancels recording. Choose
**Clear shortcut** to remove it. **Apply** saves it in the active profile.
Reserved keys and conflicts with the effective keymap, Favorites and other
buttons are blocked. If you later change keymaps, resolve any conflicts in
the toolbar editor.

The shortcut runs the **primary** action, even when its toolbar is hidden,
the button is in overflow or its menu is closed. Disable the button or a
parent menu to turn it off. Selection, split-view and program approval rules
still apply. Shortcuts do not fire while editing toolbars, typing, using
the terminal or interacting with a dialog or menu.
