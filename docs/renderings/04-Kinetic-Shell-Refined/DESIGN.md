# Design System Document: Kinetic Shell Refined

## 1. Overview & Creative North Star
**The Creative North Star: "Kinetic Shell Refined"**
This rendering is an explicit extension of **The Kinetic Terminal**—not a rebrand. It keeps the same obsidian charcoal palette, electric-blue intent, Space Grotesk + Inter pairing, tonal elevation model, and "no-line" discipline, then applies them to **Tycho’s real MVP1 file-manager shell** instead of a placeholder coding workspace.

The refinement is about fit and polish:
- the shell is organized around **directory navigation**, not open code files
- the center stage is a **directory tab strip + breadcrumb + file list** stack
- the supporting surfaces reflect Tycho’s actual features: Explorer tree, sortable details view, terminal/output/problems dock, and status-driven workspace chrome
- new floating patterns extend the original system without breaking it: a **glass command palette overlay** and a **directory-tab strip treatment** tuned for folder contexts

The overall feel remains a **living technical cockpit**—dense, structured, and premium—but now it reads unmistakably as a developer-first file manager.

---

## 2. Colors & Surface Philosophy
The color system is inherited directly from **The Kinetic Terminal** and should be reused with minimal drift.

### Surface Hierarchy & Nesting
Use the same surface tier model:
* **Base Layer (`surface` / `#131313`)**: Main workspace canvas behind lists and primary content.
* **The Well (`surface_container_lowest` / `#0e0e0e`)**: Sunken zones such as Terminal / Output / Problems and the activity rail.
* **The Panel (`surface_container` / `#202020`)**: Explorer sidebar, tab plates, and structured utility regions.
* **The Focus (`surface_container_highest` / `#353535`)**: Active controls, hover plates, selected rows, and elevated floating shells.

### Accent Logic
* **Primary Intent:** `primary_container` (`#007acc`) and `primary` (`#9fcaff`) remain the core action colors.
* **Icon Tone:** `primary_fixed_dim` is the default icon treatment for activity shortcuts and file-manager chrome.
* **System Status:** Use `tertiary` (`#ffaaf7`) for positive/live pulses, `error` (`#ffb4ab`) for blocking issues, and a restrained amber accent only when necessary.

### Refined Rules Of Engagement
* **The "No-Line" Rule stays active:** structure the shell with tonal plates, insets, and padding before reaching for dividers.
* **Ghost Borders remain optional:** only use `outline_variant` at very low opacity where density requires extra separation.
* **Glass & Gradient expands to overlays:** the command palette should combine the original gradient accent logic with an 80% opaque dark glass body and heavy backdrop blur.
* **Selection should feel illuminated, not boxed:** selected rows, active tree items, and active directory tabs use glow, accent rails, or tonal lift instead of heavy strokes.

---

## 3. Typography: Technical Authority
The original typography pairing remains correct and should be preserved.

* **Space Grotesk** handles product identity, shell labels, tab names, numeric summaries, and compact headers.
* **Inter** remains the default for all dense UI copy, metadata, and table text.
* **JetBrains Mono** is reserved for terminal content, path snippets, keyboard chords, and exact file-size/date data when extra technical texture is useful.

### Hierarchy Strategy
For Tycho specifically:
* menu labels, sidebar section labels, and table headers should feel **tight and engineered**, not editorially oversized
* directory names may use a slightly stronger Space Grotesk weight to make folder navigation feel deliberate
* metadata such as modified dates, file sizes, and keyboard shortcuts should sit in lower-contrast Inter or Mono styles for density without visual noise

---

## 4. Elevation & Depth
Depth continues to be tonal first and shadow second.

* **Pinned shell elements** (menu bar, activity bar, sidebar, status bar) should read as interlocking plates.
* **Directory tabs** sit just above the main list surface; the active tab is expressed with a top accent and a cleaner surface match.
* **The bottom dock** should feel recessed into the application body using the Well treatment.
* **The command palette** is the primary floating element and should use the strongest depth expression in the system: dark glass, soft ambient shadow, faint ghost border, and a restrained accent bloom.

### New Elevation Patterns
* **Directory Tab Strip:** inactive tabs live on `surface_container_low`; active tabs lift toward `surface` with a 2px primary accent on the top edge.
* **Command Palette Overlay:** an elevated glass slab with a gradient call-to-action edge and blurred background context.
* **Selection Lift:** selected rows and active tree nodes should gain tonal brightness plus a narrow accent cue rather than a hard outline.

---

## 5. Components

### Buttons & Actions
Keep the original button logic:
* **Primary actions:** solid `primary_container` with white text
* **Secondary / ghost actions:** tonal hover surfaces, no obvious outlines
* **Compact utility controls:** icon-first, low-profile, and precise

### Input Fields (The Terminal Style)
Reuse the original input model:
* dark inset background
* no heavy border
* left accent or tonal focus shift on active state

This is especially appropriate for:
* command palette query input
* filter/search-in-folder inputs
* path entry or quick-jump controls

### Modern Tabs & Panels
The tab model evolves for folder-centric workflows.

* **Directory Tab Strip (new pattern):** tabs represent open directories, not files. Each tab should include a folder icon, compact path label, optional dirty/live badge, and close affordance. The active tab uses the familiar top accent border from the original system.
* **Bottom Panel Tabs:** Terminal / Output / Problems inherit the same active/inactive logic but live inside the recessed Well surface.

### Explorer Tree & File List (file-manager-specific extension)
New component treatments needed for Tycho:
* **Explorer Tree:** active nodes use tonal selection plus a slim accent rail; nested folders should rely on spacing and icon color, not lines.
* **File List Header Row:** sortable columns should show subtle directional affordances without overpowering the data.
* **File Rows:** use icon color, typography contrast, and measured hover states to communicate type and hierarchy.
* **Breadcrumb Path:** compact, mono-assisted path segments with clear ancestor affordances.

### Cards & Modular Blocks
Still no boxed card spam. Use grouped plates only where the shell truly benefits from them.

### Status Indicators (The "Pulse" Component)
The original pulse component becomes more important in Tycho because the shell has more background state to communicate:
* git/index/watch activity
* item-selection counts
* terminal/problem status
* notifications / sync cues

### Floating Command Palette (new pattern)
This is the major new floating treatment.
* dark glass body with backdrop blur
* top edge or internal accent wash using the original blue gradient
* monospace shortcut labels and category chips
* results grouped by real Tycho command domains: Go, View, Selection, Explorer, Workspace

---

## 6. Do’s and Don’ts

### Do
* **Do** keep this rendering visually continuous with **The Kinetic Terminal**.
* **Do** bias the layout toward **directory management and file operations**, not editing code.
* **Do** let typography and tonal depth carry hierarchy before introducing decoration.
* **Do** use expressive easing (`cubic-bezier(0.2, 0, 0, 1)`, 200ms) anywhere motion is implied.
* **Do** make file-manager affordances feel native to the system: sortable lists, breadcrumb navigation, open directory tabs, and docked terminal status.

### Don’t
* **Don’t** turn Tycho into a pseudo-code-editor mockup.
* **Don’t** introduce a second color language or soft consumer-app styling.
* **Don’t** fall back to visible divider lines when surface shifts can do the work.
* **Don’t** over-round corners; the shell should stay architectural.
* **Don’t** treat the new command palette or directory tabs as foreign widgets—they must read as polished evolutions of the original language.
