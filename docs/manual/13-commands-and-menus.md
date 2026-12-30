# Commands and Menus

## Command Palette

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

## Menu bar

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

## File context menus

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

## Main toolbar

A configurable row of command buttons. New profiles start with **New Folder**,
**New File** | **Copy To…**, **Move To…** | **Terminal Here**, **Open in VS
Code** | **Rename**, **Delete**, and **Swap Panes**. A Single / Vertical /
Horizontal split control is appended at the end. Profiles that already
customized their toolbar keep it; **Reset** in Main Toolbar Settings applies
this set.

In a wide split, the middle of the toolbar shows the source folder, the
selection or mark count, and the destination. The direction follows pane
focus. The arrows between panes still have fixed directions. On the right,
**Review** opens a temporary viewer and the [comparison controls](05-comparecraft.md#comparison-controls)
use your profile's default action.
**Exit comparison** clears the comparison. The split controls stay at the
right edge. When space is tight, the summary disappears, Review becomes an
eye icon, and comparison remains available from the Pane Action Bar or
Command Palette. These controls are separate from your configured buttons.

## Layout popover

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
profile, toolbar (main toolbar or [Pane Action Bar](04-tabs-and-split-panes.md#pane-action-bar)),
button, and launch mode. It stays on this
device and is not exported or inherited by imported, duplicated, renamed, or
deleted profiles. Plugin-command actions remain unavailable until their provider
is loaded.

Toolbar item IDs are generated automatically and remain globally unique within
the configuration. They are internal persistence keys, so the editor does not
show or edit them; exported schema-v1 JSON retains them.
Each focused button script is stored locally in a separate managed action file
and is not included in profile export/import. Tycho maps it to a deterministic
`personal.toolbar.<item-id>` command and loads it through the same isolated,
bounded personal Lua runtime. Lua does not receive file access. The advanced
personal `init.lua` remains available for shared helpers and manually
registered commands, but it is not shown while editing an individual button.

### Lua contributions

Lua contributions are local automation, not portable workspace settings. A
personal `init.lua` is enabled from **Settings → Extensions → Personal Lua**.
Use **Reload** after editing the script without changing its enabled state.
Personal commands can show a notification with `tycho.ui.notify(message, level?)`.
Levels are `info`, `success`, `warning`, and `error`.

Local packaged Lua plugins are installed and managed from the same Extensions
area. A package restores after restart only if you explicitly enabled it before;
disabling or removing it removes its commands and toolbar contributions.

Process access lets a command run local executables. Approve only code you
trust. When a script or package requests `processRun`, Tycho shows the exact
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
native-module access.
