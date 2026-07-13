# Design System Document: Dual-Pane Commander

## 1. Overview & Creative North Star
**The Creative North Star: "Instrumented Parallelism"**

This direction treats Tycho as a serious developer file manager first, not an editor pretending to browse folders. The interface borrows the dual-pane commander workflow because side-by-side comparison, copy, and verification are core power-user tasks, then wraps that workflow in a VS Code-like shell so the product still feels native to modern developer tooling.

The result should feel like a **precision operations console**: dense, calm, and immediately legible. Two panes are the hero. The chrome exists to support them, not compete with them. The activity bar, bottom terminal, and status bar preserve the familiar "developer workstation" frame, while the pane focus indicator makes keyboard targeting unmistakable.

**Sidebar tradeoff:** in this variant, the explorer tree is **collapsed by default**. The dual-pane layout already exposes two independent directory contexts, so a permanently open tree would steal horizontal space from the most valuable workflow surface. The tree still exists as a quick-toggle sidebar for orientation, but the default state prioritizes file lists and comparison density.

---

## 2. Colors & Surface Philosophy
The palette should feel cooler, more infrastructural, and more "machined" than the reference rendering. We trade editorial contrast for disciplined pane hierarchy.

### Surface Hierarchy & Nesting
* **Workbench Base (`#0f1117`):** app background and inactive workspace areas.
* **Chrome Surface (`#151925`):** menu bar, activity rail, bottom panel frame.
* **Pane Surface (`#1a2030`):** inactive file panes and collapsed sidebar stub.
* **Active Pane Surface (`#1f2740`):** focused pane body with subtle blue lift.
* **Raised Strip (`#222c42`):** active tab strips, sortable table headers, focused controls.
* **Terminal Well (`#0b0e14`):** bottom panel content area.

### Accent Logic
* **Primary Focus Blue (`#5ea0ff`):** active pane border, selected row edge, active activity icon, status emphasis.
* **Transfer Amber (`#ffb454`):** copy/compare affordances, warnings, secondary highlight moments.
* **Success Green (`#4fd1a5`):** synced/ready states.
* **Muted Text (`#8f9bb3`) / Primary Text (`#d9e1f2`):** maintain dense readability without harsh white.

### The Rules of Engagement
* Use **thin structural dividers** sparingly. Unlike the reference direction, commander workflows benefit from visible separations between panes, splitters, and tab groups.
* Prefer **cool tonal steps** and inset shadows over gradients. This UI should feel engineered, not glossy.
* Keep the active pane readable at a glance through a **top accent rule + soft background tint**, never by flooding the entire pane with bright color.

---

## 3. Typography
Typography should feel compact, technical, and operational.

* **UI Sans:** `Inter` for labels, menus, table headers, and status metadata.
* **Monospace:** `JetBrains Mono` for paths, sizes, timestamps, terminal content, and dense tab labels.

### Hierarchy Strategy
* Menu labels and section chrome should sit in the `12px–13px` range.
* Table rows should remain compact (`13px`) to reinforce information density.
* Paths, breadcrumbs, and terminal lines should lean on monospace to emphasize filesystem precision.
* Avoid oversized display type. This concept is about throughput, not hero moments.

---

## 4. Elevation & Depth
Depth is created through **nested trays** rather than large floating cards.

* The app frame should read as a fixed shell wrapped around pane modules.
* Each pane should feel like a self-contained instrument bay: tab strip on top, breadcrumb beneath, table body below.
* The vertical splitter should be clearly visible but restrained, like a draggable rail rather than a decorative divider.
* Use small inset shadows and low-contrast borders to suggest separations between chrome, panes, and terminal.
* The bottom panel should feel recessed relative to the two main panes so terminal work stays visually secondary until needed.

---

## 5. Components

### Menu Bar
* Top-level menu: **File / Edit / Selection / View / Go**.
* Keep it low-height, calm, and desktop-native in tone.

### Activity Bar
* VS Code-like vertical icon rail.
* Active icon gets a blue indicator and stronger contrast.
* Icons should remain monochrome except for active/focus states.

### Collapsed Explorer Sidebar
* Render as a narrow collapsed stub by default.
* Include a compact header and a hint that the tree can be expanded.
* When space is constrained, the tree is the first region that should yield—never the pane tables.

### Dual File Panes
Each pane must include:
* Independent tab strip
* Independent breadcrumb/path bar
* Compact toolbar or path utilities
* File list table with **Name / Type / Modified / Size**
* Sortable-looking headers
* Per-pane selection state

The focused pane should have:
* A blue top border or accent rail
* Slightly brighter surface
* Clear selected-row treatment so keyboard actions feel unambiguous

### Splitter
* Place a visible draggable divider between panes.
* It should visually imply resize without adding visual noise.

### Bottom Panel
* Keep **Terminal / Output** tabs inside a recessed panel.
* Terminal content should look plausible for a developer workflow, but remain visually subordinate to the panes.

### Status Bar
* Must summarize **active pane**, **item/selection counts**, **encoding**, and **notifications**.
* Treat it as operational telemetry, not decoration.

---

## 6. Do’s and Don’ts

### Do
* **Do** optimize for side-by-side scanning and transfer workflows.
* **Do** keep tables dense enough to feel useful for real directories.
* **Do** make pane focus obvious at all times.
* **Do** let the shell feel familiar to VS Code users without turning the center into an editor clone.
* **Do** preserve enough contrast that split panes, terminal, and status regions are instantly distinguishable.

### Don’t
* **Don’t** let the explorer tree dominate the layout in this concept.
* **Don’t** use oversized cards, rounded "dashboard" widgets, or marketing-style gradients.
* **Don’t** flatten both panes into identical undifferentiated rectangles; active/inactive state must be visible.
* **Don’t** style the file list like a spreadsheet or the terminal like a toy console.
* **Don’t** copy the exact visual language of `01-Simple-Listing`; this concept should feel more modular, denser, and commander-oriented.
