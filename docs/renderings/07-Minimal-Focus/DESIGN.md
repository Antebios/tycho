# Design System Document: Minimal Focus

## 1. Overview & Creative North Star
**The Creative North Star: "Minimal Focus"**

This direction is for users who feel overwhelmed by dense, high-information developer UIs and want a calmer, simpler alternative without giving up Tycho's real file-management capabilities. The goal is not to make Tycho feel less powerful; it is to make power feel quieter.

The visual language is inspired by modern minimalist productivity tools: restrained, warm-dark, and intentionally low-noise. The UI should feel premium and composed, with generous negative space, soft hierarchy, and almost invisible chrome. Instead of shouting structure through borders, badges, and saturated color, the interface guides attention with spacing, typography weight, and a single muted accent used sparingly.

Tycho remains recognizably a developer file manager: activity bar, explorer tree, directory tabs, breadcrumb pathing, file listing, terminal panel, and status bar all stay present. The difference is that every one of those surfaces carries less visual weight.

---

## 2. Colors & Surface Philosophy
The palette is built from warm, softened dark grays rather than pure black. Most of the UI lives in grayscale, with one quiet accent reserved for active focus and gentle orientation.

### Surface Hierarchy & Nesting
Use subtle tonal separation instead of obvious panel framing:

* **Shell Base (`surface_base` / `#151312`):** Main app background; warm near-black with softness.
* **Primary Surface (`surface` / `#1b1817`):** Default panel plane for sidebar and workspace.
* **Raised Surface (`surface_raised` / `#211e1d`):** Active tabs, selected rows, hovered items, and utility pills.
* **Muted Wash (`surface_wash` / `#262220`):** Sparse emphasis areas only; never large slabs.
* **Accent (`accent` / `#92a3ad`):** A muted blue-gray used for active states, focus bars, and tiny points of orientation.
* **Primary Text (`text_primary` / `#ece7e1`):** Soft off-white, never stark white.
* **Secondary Text (`text_secondary` / `#a79f97`):** Main metadata tone.
* **Tertiary Text (`text_tertiary` / `#766f69`):** Quiet chrome, dividers, and inactive UI.

### The Rules of Engagement
* **The "Quiet Contrast" Rule:** Avoid hard black/white contrast. Everything should sit inside a narrow tonal band.
* **The "Single Accent" Rule:** Accent color appears only where orientation matters: active navigation, selected item edge, focused tab, and essential status.
* **The "Soft Divider" Rule:** Use translucent separators, inset shadows, or tonal shifts instead of visible boxed borders.
* **The "Whitespace Is Structure" Rule:** Grouping should come primarily from spacing and alignment, not from cards everywhere.

---

## 3. Typography
Typography should feel light, precise, and breathable.

* **Primary UI Typeface:** Inter or a similarly neutral modern sans. Favor Light, Regular, and Medium weights over bold.
* **Monospace Typeface:** JetBrains Mono or IBM Plex Mono for terminal content, file sizes, and technical metadata.
* **Scale Strategy:** Keep type small but not cramped. Rely on letter-spacing, line-height, and weight changes for hierarchy instead of large jumps in size.

### Hierarchy Strategy
* Section labels should be tiny, uppercase, and low-contrast.
* Primary navigation and filenames should use regular weight, with medium reserved for the active item only.
* Metadata should feel airy and recede naturally.
* Avoid oversized headings; this direction should feel composed, not promotional.

---

## 4. Elevation & Depth
Depth should feel atmospheric, not layered like floating cards.

* **Tonal Elevation First:** Show depth through tiny shifts in surface value.
* **Shadow Restraint:** Use very soft, broad shadows only on the overall app frame or the faintest active pill treatment.
* **Selection Treatment:** Prefer a soft background wash plus a slim accent rail over high-contrast fills.
* **Panel Boundaries:** Suggest boundaries with inset gradients or single-pixel translucent lines at very low opacity.

This system should never feel glossy, glassy, or aggressively dimensional. The result should be quiet and stable.

---

## 5. Components

### Top Menu Bar
* Height should be compact and understated.
* Menu labels use small text with generous horizontal spacing.
* No boxed menu buttons by default; hover can be a faint tonal lift only.

### Activity Bar
* Use thin-line icons only.
* Keep generous vertical spacing between icons.
* Active state should be indicated by a slim accent marker or subtle tonal backing, not a loud filled tile.

### Explorer Tree
* Use soft indentation and restrained iconography.
* Folder/file rows should have relaxed height.
* Active selection uses a subtle left accent rail and low-contrast wash.
* Avoid heavy disclosure triangles or bright folder colors.

### Directory Tabs & Breadcrumb
* Tabs should read like quiet pills, not browser tabs with pronounced chrome.
* Active tab gets a slight tonal raise and minimal accent cue.
* Breadcrumbs should be light, small, and spacious, with separators fading into the background.

### File List
* Prefer fewer columns: **Name, Modified, Size**.
* Row height should be comfortable and calm, not dense.
* Header labels should be minimal and low contrast.
* Selection is a soft wash with a tiny accent cue; hover is barely visible.
* Use whitespace to create legibility instead of table grid lines.

### Bottom Panel
* Terminal/Output tabs should be present but visually recessive.
* Terminal content should breathe; avoid high-saturation success/error colors.
* The panel should feel like a quiet continuation of the workspace, not a separate console block.

### Status Bar
* Keep only essential information.
* No crowded badge clusters.
* Use muted text with one restrained accent token for the most relevant state.

---

## 6. Do’s and Don’ts

### Do
* **Do** optimize for calmness and readability over maximum simultaneous information density.
* **Do** let whitespace and alignment do most of the organizational work.
* **Do** keep the UI visibly dark, but warm and soft rather than cold or stark.
* **Do** preserve Tycho's real file-manager structure even while reducing visual weight.
* **Do** use the accent color sparingly enough that it still means something.

### Don’t
* **Don’t** turn this into a code editor aesthetic with loud syntax-like color everywhere.
* **Don’t** use dense tables, thick grid lines, or boxed panels for every region.
* **Don’t** rely on bright icons, large badges, or strong borders to communicate hierarchy.
* **Don’t** fill the UI with multiple accent colors or saturated status treatments.
* **Don’t** mistake minimal for empty; the screen should still feel useful, grounded, and production-ready.
