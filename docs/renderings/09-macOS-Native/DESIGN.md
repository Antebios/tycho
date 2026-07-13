# Design System Document: macOS Native

## 1. Overview & Creative North Star
**The Creative North Star: "macOS Native"**
This direction imagines Tycho as if it were a first-party Apple developer file manager: Finder's calm spatial clarity, Xcode's dark-mode restraint, and Sonoma/Sequoia's layered translucency translated into a serious developer workspace. The UI should feel polished, familiar, and highly intentional rather than flashy.

The core idea is **Native Professionalism**. Tycho remains a power-user file manager with tabs, breadcrumbs, list/tree/icon/grid modes, and a terminal panel, but every surface should feel softly machined: unified toolbar chrome, frosted source list, quiet separators, precise typography, and smooth rounded controls. The result should feel at home beside Finder, Terminal, and Xcode.

---

## 2. Colors & Surface Philosophy
The palette is built around macOS dark materials rather than high-contrast editor chrome.

### Surface Hierarchy & Nesting
* **Desktop Backdrop:** A subtle wallpaper-like field made from desaturated blue, graphite, and plum gradients so translucency is visible in screenshots.
* **Window Material:** A cool charcoal glass surface with medium transparency, high backdrop blur, and very soft inner highlights.
* **Sidebar Material:** Slightly denser frosted glass than the main content so the source list feels anchored, like Finder's sidebar.
* **Content Surface:** A more opaque deep slate for file lists and terminal regions, with extremely subtle row striping.
* **Hairlines:** Use light translucent separators (`rgba(255,255,255,0.08)` to `0.14`) instead of hard borders.

### The Rules of Engagement
* **The "Material First" Rule:** Prefer translucency, tone shifts, and blur over heavy borders or strong shadows.
* **The "Finder Calm" Rule:** Accent color should be used sparingly—primarily for the active segmented control, selected list row, and focus surfaces.
* **The "No Neon" Rule:** Avoid saturated cyberpunk accents, pure black voids, or glowing developer-dashboard styling.

---

## 3. Typography
Typography should closely mirror native macOS application hierarchy.

* **Primary Stack:** `-apple-system, BlinkMacSystemFont, "Inter", sans-serif`
* **UI Tone:** Medium-weight labels, compact section headers, and restrained contrast changes.
* **Headers:** Small uppercase source-list headers with generous tracking, similar to Finder's grouped sidebar labels.
* **Body:** Tight but readable list rows and metadata, with emphasis coming from weight more than size.
* **Monospace:** Use `SFMono-Regular, ui-monospace, "SF Mono", Menlo, Consolas, monospace` only inside terminal/output regions.

**Hierarchy Strategy:**
Use compact font sizes (12–14px) across chrome, 13px for list content, and 11px for secondary metadata. The UI should feel dense in a native way, not cramped in a dashboard way.

---

## 4. Elevation & Depth
Depth should feel like macOS window layering, not card-stacked web design.

* **Primary Window:** Large outer shadow plus subtle inner stroke to suggest a floating native window.
* **Toolbar + Sidebar:** Use blur and translucency to create depth without obvious drop-shadows.
* **Active Controls:** Segmented controls, selected tabs, and selected rows should lift through tonal contrast and fine highlights—not thick outlines.
* **Terminal Panel:** Slightly more recessed and opaque than the file list, similar to Terminal.app or Xcode's debug console.

If a shadow is used, it should be broad and soft, never harsh or overly dark.

---

## 5. Components

### Window Controls
* Top-left traffic-light cluster with macOS-like red/yellow/green dots.
* Small specular highlight is acceptable; avoid oversized or cartoon styling.

### Unified Toolbar
* Merge title bar and toolbar into one continuous material band.
* Include breadcrumb/path pills centered-left and a pill-shaped segmented view switcher on the right.
* Toolbar controls should feel inset and tactile, with soft pressed/active states.

### Breadcrumb Path Control
* Individual rounded segments separated by quiet chevrons.
* Segments should look clickable but understated—closer to macOS path controls than browser breadcrumbs.

### Segmented View Switcher
* One rounded capsule containing 4 equal segments: List, Tree, Icon, Grid.
* Active segment uses a lighter filled material with subtle inner highlight.
* Inactive segments rely on hover/contrast only.

### Sidebar / Source List
* Finder-style grouped source list with uppercase mini headers such as Favorites, Workspace, and Recent.
* Use indentation, simple monochrome icons, and clear selected-row treatment.
* Sidebar should be translucent and slightly brighter than the background so blur remains visible.

### Directory Tabs
* Thin, rounded macOS-style tabs above the file list.
* Active tab appears softly raised; inactive tabs remain quiet and compact.

### File List
* Finder-inspired list view with understated column headers, sort arrow, and subtle row striping.
* Selection should be blue-tinted but muted, with readable text on top.
* File type icons should stay simple and restrained.

### Terminal / Output Panel
* Darker, denser console region with monospaced text and minimal chrome.
* Keep it integrated with the rest of the window rather than looking like a separate app.

### Status Bar
* Minimal Finder-style footer text only.
* No thick footer chrome; just a slim informational strip.

---

## 6. Do's and Don'ts

### Do
* **Do** prioritize native calm, translucency, and polish over novelty.
* **Do** keep corners softly rounded (roughly 8–10px on controls, more on the outer window).
* **Do** use very subtle separators and rely on material contrast for structure.
* **Do** make Tycho feel like a file manager first: source list, tabs, file list, path controls, terminal, status.

### Don't
* **Don't** borrow VS Code's density, panel language, or electric editor aesthetics.
* **Don't** introduce loud gradients, heavy border grids, or oversized iconography.
* **Don't** make the UI look like a web dashboard or a code editor with files bolted on.
* **Don't** flatten everything into opaque blocks—the translucency is a defining part of this direction.
