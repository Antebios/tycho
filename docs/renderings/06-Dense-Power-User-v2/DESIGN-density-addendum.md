# Dense Power User v2 — Density + View Modes Addendum

This addendum extends the original Dense Power User system without changing its visual language. Reuse the same palette, chrome, typography, and information architecture from `03-Dense-Power-User`; density and content mode are now user-adjustable controls layered into the existing toolbar.

## Density Presets

Density changes spacing and type scale only. Columns, metadata, hierarchy, and chrome remain consistent across presets.

| Preset | Row height | Horizontal cell padding | Vertical padding | Body font | Header / utility font |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compact | 22px | 10px | 0px | 12px | 11px |
| Comfortable | 30px | 12px | 0px | 13px | 12px |
| Spacious | 38px | 16px | 0px | 14px | 13px |

### Usage Rules
- **Compact** is the default expert view and matches the original dense table target.
- **Comfortable** keeps the same columns visible but gives rows and controls more breathing room for general daily use.
- **Spacious** is the accessibility-friendly preset: same content model, larger targets, more generous scanning rhythm.
- Apply the active density preset consistently to explorer rows, file rows, tree rows, inspector list rows, segmented controls, and toolbar chips.

## View-Mode Switcher

Add a compact segmented-button control with four icon buttons:

1. **List**
2. **Tree**
3. **Icon**
4. **Grid**

### Component Behavior
- Use the existing **Raised Strip** surface for the segmented control body.
- Use the existing **Accent (`#4ea1ff`)** for the active button text/icon and active edge emphasis.
- Use **Active Highlight (`#223247`)** as the active button fill.
- Inactive buttons remain quiet on the Raised Strip with the existing border color (`#28303a`) and secondary text (`#93a0b2`).
- The switcher controls **content presentation only**. It does not change density, sorting, or selection state.

## Toolbar Placement

Both controls live in the **main content toolbar row directly beneath the directory tabs** and above the content region.

Recommended order in the toolbar:

`nav buttons → breadcrumb/path field → density selector → view-mode switcher → sort control → filter control`

Placement notes:
- Keep the density selector and view-mode switcher visually grouped with other navigation/state tools.
- Place them to the **right of the breadcrumb/path field** and **before sort/filter chips** so they read as persistent presentation controls rather than per-file actions.
- These controls should remain visible in both **List** and **Tree** modes.
