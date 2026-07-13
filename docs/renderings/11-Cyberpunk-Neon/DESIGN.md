# Design System Document: Cyberpunk Neon

## 1. Overview & Creative North Star
**The Creative North Star: "Cyberpunk Neon"**

This direction treats Tycho as a high-energy developer workstation: dark, sharp, and futuristic, but still disciplined enough to feel like a serious professional file manager. The visual inspiration comes from cyberpunk game HUDs, synthwave art, and premium gaming-hardware control software, translated into a layout that still centers filesystem navigation, metadata scanning, and panel-based workflows rather than code editing.

The aesthetic should feel like a **neon-lit operations deck**. The canvas is near-black. Accent color is deliberate, not constant: **neon magenta** is the primary action and active-state language, while **neon cyan** handles navigation, telemetry, and secondary emphasis. Geometry is angular, compact, and precise. Glows are real, but restrained—used to sharpen focus, not flood the interface.

Tycho must still read first as a **file manager for developers**:
- the left sidebar is a real explorer tree
- the center is a sortable file list, not an editor
- tabs represent directories
- the bottom panel is operational output
- the status bar communicates shell-level telemetry

---

## 2. Colors & Surface Philosophy
The palette is intentionally dramatic, but structure and legibility come first.

### Surface Hierarchy & Nesting
* **Void Background (`#05060a`):** app frame, deepest canvas, negative space.
* **Workbench Surface (`#0b0d14`):** main workspace and table body.
* **Panel Surface (`#101522`):** explorer, utility bands, bottom panel shell.
* **Raised Strip (`#151b2c`):** tabs, headers, path bars, active utility chrome.
* **Active Fill (`rgba(255, 46, 154, 0.14)` / `rgba(0, 240, 255, 0.12)`):** selection fills and focused regions.

### Accent Logic
* **Primary Neon Magenta (`#ff2e9a`):** selected tree items, primary actions, active activity icon, selected file-row rail.
* **Secondary Neon Cyan (`#00f0ff`):** active tab underline, path telemetry, status bar copy, informational emphasis.
* **Support Violet (`#8b5cf6`):** optional tertiary edge tint for gradients and ambient lighting.
* **Primary Text (`#f3f6ff`):** always high contrast on dark surfaces.
* **Secondary Text (`#98a2bf`):** quiet metadata and inactive labels.

### The Rules of Engagement
* **Use black first, color second.** The dark canvas makes neon feel precise.
* **Glow only around stateful focus points.** Activity selection, active tabs, current tree item, selected rows, and focused inputs may glow.
* **Prefer edge lighting over large fills.** Thin accent rails, underlines, and corner cuts are better than big solid blocks.
* **Avoid soft consumer gradients.** Any gradient should feel like emitted light or technical telemetry, not marketing gloss.

---

## 3. Typography
Typography should feel engineered, fast, and legible under high contrast.

* **Display / Shell Headers:** `Rajdhani` (or a similar angular techno face) for top menus, section labels, tabs, and compact shell headers.
* **Body / UI Text:** `Inter` for table content, metadata, buttons, and dense interface copy.
* **Monospace:** `JetBrains Mono` for breadcrumbs, paths, terminal output, file sizes, and timestamps.

### Hierarchy Strategy
* Menu labels and section headers should use uppercase or small-caps feeling with wider tracking.
* File and folder names should remain highly readable and not over-stylized.
* Monospace is reserved for precision surfaces so it feels intentional.
* Header typography can feel more futuristic than body typography, but body copy must stay practical for long sessions.

---

## 4. Elevation & Depth
Depth should feel like stacked illuminated hardware plates.

* **Primary depth cue:** nested dark surfaces with slight tonal separation.
* **Active depth cue:** thin neon edges, outer glows, and clipped-corner silhouettes.
* **Ambient lighting:** subtle radial washes of magenta/cyan may sit behind major regions, but at very low opacity.
* **Floating feel without softness:** use clip-path corner cuts, inset lines, and restrained box-shadow glows rather than rounded cards.

This should feel less like floating dashboard widgets and more like an integrated futuristic console.

---

## 5. Components

### Menu Bar
* Text menu: **File / Edit / Selection / View / Go**.
* Use the display font.
* A thin neon-cyan underline or lower edge accent gives the strip its technical identity.

### Activity Bar
* Narrow icon rail on the far left.
* Active tool uses neon-magenta icon color, a slim indicator, and a soft outer glow.
* Inactive icons stay muted gray-blue.

### Explorer Sidebar
* Dense, realistic project tree for developer workflows.
* Selected item uses an angular magenta highlight with a clipped corner and subtle glow.
* Folder depth should be conveyed through spacing and icon rhythm more than divider lines.

### Directory Tabs
* Tabs represent open directories.
* Active tab uses a cyan underline glow and slightly brighter text.
* Inactive tabs remain dark and compressed so multiple locations fit visibly.

### Breadcrumb Path
* Monospace path fragments with cyan emphasis.
* Ancestors should remain clickable-looking and slightly dimmer than the current folder.

### File List Table
This is the hero surface.
* Columns: **Name / Type / Modified / Size**.
* Row separators should be angular gradient rules fading from neon tint into transparency.
* Selected row gets a glowing left rail and a restrained magenta fill.
* Hover states can use faint cyan edge lighting.

### Bottom Panel
* Tabs such as **Terminal / Output** should live in a recessed shell.
* Terminal text can lean cyan-on-black for strong cyberpunk flavor.
* Keep it believable for Bun, Vite, Rust, and Tauri workflows.

### Status Bar
* Very dark background with a thin **magenta-to-cyan gradient line** across the top edge.
* Telemetry copy should skew cyan.
* Appropriate info includes branch, item count, selection count, sort mode, and watcher/IPC status.

---

## 6. Do’s and Don’ts

### Do
* **Do** make the shell feel energetic, angular, and unmistakably futuristic.
* **Do** keep the center focused on directory browsing and metadata.
* **Do** use magenta and cyan with role clarity: magenta for action/selection, cyan for navigation/info.
* **Do** use real glow effects, but only on a handful of critical focus elements.
* **Do** make dummy data feel like a credible Tauri + Rust + SolidJS project.

### Don’t
* **Don’t** turn the mockup into a code editor or terminal-first UI.
* **Don’t** wash the whole interface in neon; most surfaces should remain near-black.
* **Don’t** use bubbly radii, soft pastel tones, or cozy dashboard styling.
* **Don’t** copy the obsidian-blue, VS Code, dense utilitarian, or commander language from renderings `01` through `06`.
* **Don’t** sacrifice legibility for spectacle; this is a tool, not a novelty skin.
