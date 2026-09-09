# Tycho Application Icon Concepts

Static icon explorations for replacing the default Tauri application icon.
These are review assets, not production application code.

Open [index.html](index.html) to compare the concepts at common favicon,
taskbar, installer, and high-resolution sizes. Each concept also exists as a
standalone SVG so the selected direction can be rasterized into the Tauri
bundle icon set later.

## Concepts

- [01-folded-pane.svg](01-folded-pane.svg) - compact file pane with a folded folder tab.
- [02-dual-rail.svg](02-dual-rail.svg) - split-pane shell with activity rail.
- [03-command-capsule.svg](03-command-capsule.svg) - command capsule and lister rows.
- [04-compass-folder.svg](04-compass-folder.svg) - folder/navigation diamond motif.
- [05-terminal-grid.svg](05-terminal-grid.svg) - file grid with a terminal cursor signal.
- [06-stack-chevron.svg](06-stack-chevron.svg) - stacked directory layers and forward motion.
- [07-matte-workbench.svg](07-matte-workbench.svg) - quiet matte workbench tile.
- [08-light-system.svg](08-light-system.svg) - system-friendly high-contrast variant.

## Icon Use Cases

The selected concept should become the single source art for these surfaces:

| Surface | Current file or config | Notes |
| --- | --- | --- |
| Desktop bundle | `src-tauri/tauri.conf.json` | Keeps the existing bundle icon filenames. |
| Tauri PNG set | `src-tauri/icons/*.png` | Includes base PNG, 32 px, 128 px, 256 px, Windows square logos, and Store logo. |
| Windows app icon | `src-tauri/icons/icon.ico` | Generated from the selected source art. |
| macOS app icon | `src-tauri/icons/icon.icns` | Generated from the selected source art. |
| Web/dev favicon | `src/assets/logo.svg` via `index.html` | Replaces the Solid/Tauri starter logo. |
| Startup splash mark | `public/splashscreen.html` | Keep inline and offline; do not add runtime asset loading. |

## Selection Notes

Concept 05, [05-terminal-grid.svg](05-terminal-grid.svg), is the selected
direction. The promoted application source lives at
`src-tauri/icons/tycho-app-icon.svg`, and the generated platform assets were
refreshed with:

```powershell
bun run tauri icon src-tauri/icons/tycho-app-icon.svg --output src-tauri/icons
```

The in-app file icon and product icon theme system is separate and should stay
out of scope for this branding pass.