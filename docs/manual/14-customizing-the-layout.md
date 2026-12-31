# Customizing the Layout

- **Activity bar** — hide, reorder, and change the icon for each entry. Icons
  stay grouped by dock, and the order applies within each group. The
  Git entry and the Git status-bar segment are hidden by default until Git
  support ships; you can turn them on here and under **Status bar**.
- **Dock tab labels** — show Secondary side bar and Panel tabs as names,
  icons, or both, or let Tycho choose by the space available (Automatic).
- **Explorer** — show, hide, and reorder platform sections.
- **Status bar** — choose which segments appear. By default the left side
  shows the active profile and the file operation in progress (**No file
  operations** when idle). The right side shows a **Go to…** shortcut that
  opens Go to Anything, and a notifications bell. The bell shows how many
  Activity History entries you haven't seen; click it to open Activity
  History. The focused pane's selection summary and sort/view indicators can
  be turned back on here.
- **Panel visibility** under **Activity Bar** — choose how sidebars fit,
  mark tucked panels, and control Collect and Library membership diamonds.
  See [Modules and docks](02-tour-of-the-interface.md#modules-and-docks). Browsing files does not
  dismiss panels or switch tabs. Fitting never changes your split direction
  or saved divider position.
- **Density** — Compact, Comfortable, or Spacious.
- **File Operations** — activity-history retention and remembered Open With
  choices for the active profile.

Settings open with `Ctrl+,`. Everything here is stored per profile.
Check the profile name in the header. **Jump to section** navigates within
long categories. **Toolbars** groups Main, Workspace and Pane. The Workspace
row is off by default. Reorder or hide its four display groups alongside
custom actions without changing the Layout popover. **Icons only** shows a
distinct icon for each group. Hover to see the control and its current value,
or choose **Icons and labels** to keep both visible. All tabs share a draft;
[preview and apply changes](13-commands-and-menus.md#customize-a-toolbar)
without running commands or approving programs.

To find a setting, type in **Search settings** at the top of the category
list. The list keeps the categories whose name or settings match, and a
result list shows the matching settings, such as "font" or "marquee". Click a
result, or use `↓`/`↑` and `Enter`, to open its category; the setting
scrolls into view with a brief outline.


## Diagnostics

Open **Settings → Diagnostics** to review Tycho's local logging policy or open
the platform log folder. Tycho retains warning and error event codes in no more
than five files of 1 MiB each. These records exclude file paths, filenames,
commands, credentials, exception messages, and stack traces.

Logs remain on the computer and are never uploaded automatically. The Settings
page opens the folder through the operating system; it does not display or
transmit the files.
