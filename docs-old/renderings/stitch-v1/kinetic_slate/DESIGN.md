# Design System Specification: High-Performance File Management

## 1. Overview & Creative North Star: "The Kinetic Console"
The North Star for this system is **The Kinetic Console**. Unlike standard consumer file managers that prioritize simplicity over capability, this system treats the file system as a high-powered engine. It is a tool for power users—developers, sysadmins, and digital architects—who require surgical precision.

The aesthetic breaks the "flat" web template look by embracing **Kinetic Depth**. We move away from rigid, bordered grids toward a layout defined by tonal shifts, light-refraction (glassmorphism), and high-density information. The goal is a UI that feels like a professional flight deck: dense but legible, dark but vibrant, and engineered for speed.

---

## 2. Colors: Tonal Architecture
The palette is rooted in `surface` (#0b1326). We do not use black; we use "Deep Slate" to allow for sophisticated layering and shadows.

### The "No-Line" Rule
**Explicit Instruction:** Prohibition of 1px solid borders for sectioning. Structural boundaries must be defined solely through background color shifts or subtle tonal transitions. For example, a sidebar (`surface-container-low`) sits against the main pane (`surface`) without a stroke.

### Surface Hierarchy & Nesting
Depth is achieved through the hierarchy of container tokens:
- **Environment (Base):** `surface-dim` (#0b1326)
- **Primary Workspaces:** `surface` (#0b1326)
- **Collapsible Panels/Sidebars:** `surface-container-low` (#131b2e)
- **Active Focused Elements:** `surface-container-high` (#222a3d)
- **Floating Modals/Popovers:** `surface-container-highest` (#2d3449)

### The "Glass & Gradient" Rule
To capture the "ElectroBun" feel, floating toolbars and context menus must use Glassmorphism:
- **Fill:** `surface-variant` (#2d3449) at 60% opacity.
- **Effect:** 12px to 20px backdrop-blur.
- **Signature Texture:** Use a linear gradient for primary actions (e.g., `primary` #adc6ff to `primary-container` #4d8eff) to give buttons a "lithographic" glow rather than a flat fill.

---

## 3. Typography: Technical Precision
We utilize **Inter** for UI navigation and **JetBrains Mono** (or a system mono equivalent) for metadata, paths, and file sizes to evoke a terminal-like precision.

*   **Display/Headlines:** `headline-sm` (1.5rem) – Used sparingly for folder names in "Hero" views.
*   **Titles:** `title-sm` (1rem) – The standard for pane headers.
*   **Body:** `body-md` (0.875rem) – The workhorse for file names.
*   **Labels/Technical:** `label-sm` (0.6875rem) – Used for Git hashes, file permissions, and timestamps.

**Editorial Note:** Use `on-surface-variant` (#c1c6d7) for metadata to create a clear visual hierarchy against the `on-surface` (#dae2fd) file names.

---

## 4. Elevation & Depth: Tonal Layering
We reject the 2010s "Drop Shadow." In this system, depth is environmental.

*   **The Layering Principle:** Stack containers to create lift. A `surface-container-highest` element placed on a `surface` background creates a natural, soft lift.
*   **Ambient Shadows:** For floating glass elements, use a 32px blur, 0px offset shadow using a 6% opacity of `primary` (#adc6ff). This mimics the light "bleeding" from the screen rather than a shadow cast by an external bulb.
*   **The "Ghost Border" Fallback:** If accessibility requires a stroke, use `outline-variant` (#414755) at **15% opacity**. It should be felt, not seen.

---

## 5. Components: Engineered for Density

### Dual-Pane Layouts
The core of the system. Panels are separated by a 2px gap (`spacing-0.5`) showing the `background` color through the "cracks," rather than a divider line.

### High-Density Toolbars
*   **Padding:** Use `spacing-1.5` (0.3rem) vertical and `spacing-3` (0.6rem) horizontal. 
*   **Styling:** Background-less icons that reveal a `surface-container-high` rounded-md (`0.375rem`) backplate on hover.

### File Items (Lists)
*   **Constraint:** No dividers. Use `spacing-1` (0.2rem) between items.
*   **States:** 
    *   *Hover:* `surface-container-low` (#131b2e).
    *   *Selected:* `secondary-container` (#39485a) with a `primary` (#adc6ff) 2px vertical "indicator" on the left edge.
*   **Git Status:** Use `tertiary` (#4edea3) for "Modified" and `error` (#ffb4ab) for "Deleted" in the form of a 4px dot or mono-text label.

### Interactive Elements
*   **Primary Buttons:** Gradient fill (`primary` to `primary-container`), `rounded-md`, white text (`on-primary`).
*   **Input Fields:** `surface-container-lowest` fill. No border. On focus, a `primary` "Ghost Border" (20% opacity) appears with a subtle inner glow.
*   **Chips (File Tags):** Small, `rounded-sm` (0.125rem) containers using `secondary-container` with `label-sm` text.

---

## 6. Do's and Don'ts

### Do:
*   **Do** prioritize vertical rhythm using the `spacing-2` (0.4rem) increment.
*   **Do** use `tertiary` (#4edea3) for "Success" or "Ready" states to provide a high-contrast pop against the dark slate.
*   **Do** use asymmetrical layouts for side panels—keep the left navigation narrow and the right "Info/Plugin" panel wider for data density.

### Don't:
*   **Don't** use pure white (#FFFFFF) for text. Always use `on-surface` (#dae2fd) to reduce eye strain in dark mode.
*   **Don't** use 1px solid dividers to separate files. Use whitespace and tonal shifts.
*   **Don't** use large corner radiuses. Keep it professional with `sm` (0.125rem) or `md` (0.375rem). Avoid `xl` or `full` except for specific status pips.
*   **Don't** animate with "bouncy" easings. Use `cubic-bezier(0.2, 0, 0, 1)` for fast, surgical transitions that feel "mechanical."