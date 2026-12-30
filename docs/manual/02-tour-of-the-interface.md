# Tour of the Interface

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

## Platform title bars

The middle of the title bar holds the **Command Center**. It shows the focused
pane's folder and its parent path; on Linux and macOS a path inside your home
folder starts with `~`. Hover over it for the full path. Click it
to open Go to Anything. When the main toolbar is in the title bar (Compact
mode), the Command Center shrinks to a search icon. To the right,
**Toggle Primary Side Bar**, **Toggle Panel**, and **Toggle Secondary Side
Bar** appear pressed while their dock is open. **Layout** comes last.

On Linux, **Settings → Toolbars → Main → Window controls** offers **Auto**,
**Show**, and **Hide**. Auto hides Tycho's custom minimize, maximize, and close
buttons on Hyprland and Sway, and shows them on other desktops. On Windows the
custom controls remain available. On macOS, use the native traffic-light
buttons in the title bar.

## Dialogs and transient surfaces

Task dialogs stay open when you click outside them. Close them with their X or
**Cancel** button, press `Escape`, or complete the action. Menus, popovers, and
the Command Palette are transient surfaces and still close when you click away.
Use the question-mark button in a popup heading to open this manual at the
relevant section. Closing Help returns focus to that button without closing the
popup or clearing work in progress.

## Modules and docks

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

## The Manage menu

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

## Panel shortcuts

| Action | Shortcut |
| --- | --- |
| Toggle Primary Side Bar | `Ctrl+B` |
| Toggle Panel (bottom) | `Ctrl+J` |
| Toggle Terminal | `` Ctrl+` `` |
| Toggle Secondary Side Bar | `Ctrl+Alt+B` |
| Toggle Split Pane | `Ctrl+\` |
