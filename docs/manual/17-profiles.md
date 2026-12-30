# Profiles

A profile is a complete, named snapshot of your workspace: open tabs, panel
layout, module docking, settings, and theme. This is the same idea as VS Code
profiles.

The active profile is shown near the bottom of the Activity Bar, above the
Manage gear, with its accent dot and icon. Click it to switch profiles or open
management.

## Managing profiles

**Manage Profiles...** opens a dialog where you can:

- Create a profile from your current state, or create an empty one
- Rename and duplicate
- Delete, with a two-click confirmation. Deleting the active profile switches you
  to a fallback; deleting your only profile is blocked.
- Assign an accent color and icon from curated sets
- **Export** to a JSON file and **Import** one back. Imports that collide with an
  existing name are de-duplicated automatically (`Work` becomes `Work (2)`).

## Quick switching

Every saved profile gets its own **Switch to Profile: X** command in the Command
Palette, registered automatically.

New installations start with a `Default` profile built from your current state.
