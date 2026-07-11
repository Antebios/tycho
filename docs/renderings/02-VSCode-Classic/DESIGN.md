# Design System Document: VS Code Classic

## 1. Overview & Creative North Star
**The Creative North Star: "VS Code Classic"**
This direction intentionally embraces familiarity over novelty. The goal is to make Tycho feel instantly usable to developers who already spend most of their day inside VS Code Dark+. The interface should read as practical, steady, and tool-first: dense information, predictable layout, minimal ornamentation, and a restrained blue accent used only where state or action genuinely needs emphasis.

Unlike the more stylized "Kinetic Shell" concept, this system should feel like a dependable desktop workbench. It borrows the visual grammar of classic VS Code—dark layered panels, compact tabs, crisp separators, small radii, and utilitarian typography—while remaining unmistakably a **file manager**. The primary stage is a directory listing, not an editor. Open tabs represent folders, the center surface prioritizes sortable file metadata, and the supporting chrome reinforces navigation, selection, and file operations rather than code authoring.

---

## 2. Colors & Surface Philosophy
The palette should stay very close to classic VS Code Dark+ values so the UI feels immediately familiar.

### Surface Hierarchy & Nesting
* **Window / Outer Chrome (`#252526`):** App frame, sidebar shells, structural areas.
* **Activity Bar / Sidebar Contrast (`#333333` and `#252526`):** Activity bar uses the slightly lighter dark gray; sidebar remains the deeper panel tone.
* **Main Workspace (`#1e1e1e`):** Primary content surface behind tabs, breadcrumb, file list, and command palette.
* **Tabs / Secondary Bars (`#2d2d2d`):** Inactive tabs, tool strips, and subtle row grouping.
* **Bottom Panel (`#181818`):** Terminal and output region should feel slightly recessed.
* **Accent Blue (`#007acc`, hover/active `#0e70c0`):** Active indicator, status bar, selected controls, command palette focus.

### The Rules of Engagement
* **The "Real Borders" Rule:** Thin 1px separators are allowed and encouraged. Use them exactly where VS Code would: between chrome regions, around overlays, and in table headers.
* **The "Tonal First" Rule:** Use background shifts first, then borders. The UI should feel flat and efficient, not card-heavy.
* **The "Blue Means State" Rule:** Blue should indicate active location, selected command, focused control, or status bar ownership—not decorative flourish.
* **The "Low Gloss" Rule:** No gradients, glass, or glows. This direction should feel native, familiar, and restrained.

---

## 3. Typography
Typography should match the expectations of a mainstream developer tool.

* **UI Sans:** Prefer system UI stacks such as `"Segoe UI", system-ui, sans-serif` for menus, labels, tabs, and metadata.
* **Monospace:** Use `Consolas`, `"Cascadia Mono"`, `"JetBrains Mono"`, or equivalent for paths, terminal text, file sizes, timestamps, and dense technical metadata.

### Hierarchy Strategy
* Menu labels, sidebar labels, and table headers should be compact and quiet.
* Section headings like **EXPLORER** should use small uppercase text with increased letter spacing.
* File names should remain highly legible at dense sizes.
* Monospace should appear wherever precision matters: breadcrumbs, file sizes, terminal output, branch info, and item counts.

---

## 4. Elevation & Depth
Depth should come from panel stacking, not dramatic shadows.

* **Primary Depth Cue:** Different dark surface values define hierarchy.
* **Overlay Depth:** Floating elements like the command palette can use a soft shadow and a 1px border, but remain visually tight.
* **Corners:** Keep radii small (`2px`–`4px`). Most surfaces can remain effectively square.
* **Selection Model:** Selected rows and active tabs should read through color and border state, not raised cards.

This interface should feel assembled from desktop application panes, not floating web dashboard modules.

---

## 5. Components

### Menu Bar
* Compact horizontal strip with `File / Edit / Selection / View / Go`.
* Text-only labels.
* Hover states use subtle dark lifts.

### Activity Bar
* Fixed-width vertical rail.
* Active item uses a bright left indicator and lighter icon color.
* Inactive items remain muted until hover.
* Settings and account actions belong at the bottom.

### Explorer Sidebar
* Uses collapsible tree sections with dense spacing.
* Folder names and file names should look like a real developer project, not placeholder lorem ipsum.
* Selected tree items use the classic VS Code selection fill.

### Directory Tabs
* Tabs represent **open folders/directories**, not editor files.
* Active tab blends into the main workspace surface.
* Inactive tabs sit on the darker tab strip.

### Breadcrumb Path
* Compact monospace path treatment.
* Use separators and muted ancestors, brighter current folder.

### File List Table
* This is the core surface.
* Columns: **Name / Type / Modified / Size**.
* Headers should look sortable, with subtle arrows or sort emphasis.
* Rows should support hover, selection, iconography, and mixed file/folder types.

### Bottom Panel
* Tabbed terminal region with `Terminal / Output / Problems`.
* Terminal text should feel credible for a Tauri + Bun + Rust workflow.

### Status Bar
* Bright VS Code blue.
* Left side: branch and issue state.
* Right side: file-manager-relevant metadata such as item count, selection count, sort mode, watcher state, notifications.

### Command Palette
* Narrow floating overlay centered near the top of the workspace.
* Dark list with one highlighted command row.
* Should immediately read as `Ctrl+Shift+P` muscle memory.

---

## 6. Do’s and Don’ts

### Do
* **Do** stay close to authentic VS Code Dark+ tones.
* **Do** embrace compact density and straightforward information layout.
* **Do** use crisp separators and small radii.
* **Do** make the center clearly about file browsing and metadata.
* **Do** use realistic project names and believable terminal output.

### Don’t
* **Don’t** turn the layout into a code editor mockup.
* **Don’t** introduce futuristic gradients, glassmorphism, neon glows, or oversized cards.
* **Don’t** over-round surfaces.
* **Don’t** use blue everywhere; it should remain a focused state color.
* **Don’t** hide file-manager functionality behind decorative presentation.
