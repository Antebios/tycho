# Design System Document: Fluent Mica

## 1. Overview & Creative North Star
**The Creative North Star: "Fluent Mica"**
This direction reimagines Tycho as a modern native-feeling Windows 11 developer file manager: calm, glassy, softly illuminated, and highly organized. The UI should feel like it belongs beside the current File Explorer and Windows Terminal rather than beside a traditional code editor. The emotional goal is **quiet confidence**—premium but not flashy, efficient without looking severe.

Tycho remains unmistakably a **file manager**. The center of gravity is the explorer tree, breadcrumb pathing, directory tabs, details view, and terminal/output dock. Fluent treatment exists to improve clarity and tactility, not to turn the shell into a decorative concept piece.

Key principles:
- **Native-adjacent warmth:** approximate Windows 11 Mica/Acrylic depth with translucent dark layers, blur, and subtle accent tinting.
- **Rounded precision:** 8px corners are the default geometry across the app frame, bars, tabs, menus, rows, and panels.
- **Command-first clarity:** actions belong in a Windows-style command bar with icon+label buttons, not a generic web toolbar.
- **Selection as soft light:** focus and selection use quiet blue glow/fill states instead of harsh borders or neon accents.

---

## 2. Colors & Surface Philosophy
The palette is a dark Fluent stack with blue-tinted atmospheric depth rather than flat charcoal slabs.

### Surface Hierarchy & Nesting
* **Wallpaper / Backdrop (`#0f1117` → `#151a24` with accent tint):** the hidden scenic layer that gives Mica its life.
* **Mica Shell (`rgba(26, 32, 44, 0.72)`):** the main window body; subtly translucent with broad blur and a cool gradient wash.
* **Secondary Chrome (`rgba(33, 40, 54, 0.78)`):** title bar, nav pane, command bar bands, and inactive structural trays.
* **Acrylic Panel (`rgba(24, 29, 40, 0.88)`):** menus, flyouts, terminal body, and elevated panels needing stronger separation.
* **Row / Tab Active Fill (`rgba(96, 205, 255, 0.16)`):** active selection surfaces, supported by a brighter edge tint.
* **Accent (`#60cdff`):** focus ring, selected glyphs, toggles, and key interaction moments.

### The Rules of Engagement
* **The "Tinted Transparency" Rule:** large surfaces should never be fully opaque flat fills; every main plane needs a slight translucent tint so the Mica effect survives screenshots.
* **The "Soft Stroke" Rule:** borders use low-contrast white/blue strokes (`rgba(255,255,255,0.08)` or `rgba(96,205,255,0.18)`), never stark divider lines.
* **The "Acrylic Is Reserved" Rule:** heavier blur and opacity belong to context menus, terminal, and overlays—not every surface.
* **The "Blue Means Intent" Rule:** the Windows accent blue should signal focus, selected rows, active nav pills, and primary action states, not wallpaper decoration.

---

## 3. Typography
Typography should feel close to Windows system UI: modern, neutral, and crisp at small sizes.

* **Primary UI Font:** Prefer `"Segoe UI Variable Text", "Segoe UI", Inter, system-ui, sans-serif`.
* **Monospace:** Use `"Cascadia Mono", "Cascadia Code", "JetBrains Mono", monospace` for terminal content, file sizes, timestamps, and technical metadata.

### Hierarchy Strategy
* Use medium-weight sans text for chrome, tabs, and file rows.
* Section labels (like **EXPLORER**) should be small, quiet, and slightly tracked—not loud all-caps branding.
* Breadcrumbs and command labels should remain human-readable first, technical second.
* Monospace should appear sparingly, mainly in the terminal and precision metadata zones.

---

## 4. Elevation & Depth
Depth should feel atmospheric and layered, like Windows 11 desktop surfaces floating above a wallpaper.

* **Primary depth cue:** blur + translucency + tonal layering, not dramatic shadow stacks.
* **Window frame:** the outer shell should feel like one rounded Mica slab with a subtle luminous edge.
* **Active elements:** use a brighter inner stroke, soft accent wash, or slight surface lift instead of thick outlines.
* **Floating elements:** context menus and flyouts use stronger acrylic opacity, deeper blur, and a soft ambient shadow.
* **Terminal dock:** visually denser than the main shell, echoing Windows Terminal's darker acrylic plate treatment.

If a component feels matte, square, or overly flat, it is drifting away from Fluent.

---

## 5. Components

### Title Bar
* Left: app icon + Tycho name.
* Right: Windows-style minimize, maximize, close controls using simple line glyphs.
* Height should feel desktop-native, not web-app oversized.

### Command Bar
* Rounded pill container with icon+label actions.
* Buttons should be low-profile, evenly spaced, and gain a subtle hover fill.
* Include realistic file-manager actions such as **New, Cut, Copy, Paste, Rename, Delete, Share**.

### Explorer Nav Pane
* Rounded selection pills behind active or hovered items.
* Nested project folders/files should feel realistic to a developer workflow.
* Avoid hard full-width bars; Fluent selection floats within the pane.

### Directory Tabs
* Styled after Windows 11 File Explorer tabs: soft top rounding, restrained inactive contrast, active tab blending into the content region.
* Tabs represent directories/workspaces, not files.

### Breadcrumb Address Bar
* Rounded inset field with segment buttons and chevrons.
* Segments should look clickable, with hover tint and a distinct current-location treatment.

### File List Details View
* Core hero surface.
* Column headers use quiet uppercase/small-label styling.
* Rows should feel roomy but efficient, with rounded hover and selected states rather than table-grid harshness.
* Include realistic developer file types, timestamps, and sizes.

### Bottom Terminal / Output Panel
* Darker acrylic dock inspired by Windows Terminal.
* Tab strip and terminal body should feel integrated, not bolted on.
* Monospace content must look plausible for Bun, Vite, Rust, and Tauri workflows.

### Status Bar
* Thin bottom strip summarizing item count, selection count, sync/watch state, and view controls.
* Right side can include compact view toggles/icons in Explorer style.

### Context Menus / Flyouts
* Use a more opaque acrylic panel with stronger blur than the main shell.
* Rounded 8px corners, soft separators, and compact menu rows.

---

## 6. Do’s and Don’ts

### Do
* **Do** keep the whole frame consistently rounded at 8px.
* **Do** use translucency and backdrop blur so the Mica idea is visible in a static screenshot.
* **Do** make the layout read immediately as a file manager with Tycho's real MVP1 surfaces.
* **Do** keep selection, hover, and focus states soft, luminous, and controlled.
* **Do** use believable developer project content and terminal output.

### Don’t
* **Don’t** copy the harsh pane lines, dense utilitarianism, or editor-centric look of the earlier renderings.
* **Don’t** use macOS traffic-light window controls.
* **Don’t** flood the UI with bright accent blue; one strong accent works because the shell is restrained.
* **Don’t** flatten everything into opaque gray cards.
* **Don’t** let the mockup read like a code editor—the file list and explorer workflow must stay primary.
