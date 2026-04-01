# Design System Specification: The Kinetic Command

## 1. Overview & Creative North Star
**Creative North Star: "The Precision Engine"**
This design system is engineered for power users who require high-density information environments without the cognitive load of traditional, cluttered interfaces. It moves beyond the "standard" desktop app by blending the utilitarian rigor of a code editor with the sophisticated depth of high-end editorial design.

The system breaks the "template" look through **Intentional Asymmetry** and **Tonal Depth**. Instead of rigid, centered grids, we utilize weighted sidebars and multi-pane layouts that feel like a high-tech flight deck. We prioritize "breathable density"—using tight spacing for data and expansive, glass-textured surfaces for navigation to create a sense of focused authority.

---

## 2. Colors & Surface Logic
The palette is rooted in deep, obsidian slates, providing a low-light environment where "Power Accents" command immediate attention.

### Surface Hierarchy & Nesting
We reject the flat UI. We use the `surface-container` tiers to create a physical sense of "nesting."
*   **Base Layer:** `surface` (#060e20) for the primary application background.
*   **Structural Layer:** `surface-container-low` (#091328) for persistent sidebars.
*   **Active Workspaces:** `surface-container` (#0f1930) for the main editor or data grids.
*   **Floating Intelligence:** `surface-container-highest` (#192540) for modals or pop-overs.

### The "No-Line" Rule
**Prohibit 1px solid borders for sectioning.** Large structural blocks (e.g., separating a file tree from a code view) must be defined solely through background color shifts. Use `surface-container-low` against `surface` to create a seam.

### The "Glass & Gradient" Rule
To elevate the "Precision Engine" feel, floating elements (tooltips, dropdowns) must use **Glassmorphism**. Apply `surface-variant` at 60% opacity with a `20px` backdrop-blur. 
*   **Signature Texture:** Main Action Buttons (Primary) should utilize a subtle linear gradient from `primary` (#81ecff) to `primary_dim` (#00d4ec) at a 135-degree angle to provide "soul" to the high-tech aesthetic.

---

## 3. Typography
The typographic system balances the human-centric clarity of **Inter** with the technical precision of **Space Grotesk**.

*   **The Command Scale (Display & Headline):** Use **Space Grotesk**. Its geometric quirks mirror technical schematics. Use `display-sm` for empty-state callouts to assert authority.
*   **The Content Scale (Title & Body):** Use **Inter**. It is the workhorse for high-density data. 
*   **Technical Data:** For file paths, hex codes, or logic, utilize a monospaced font (JetBrains Mono) at `label-sm` size to distinguish "data" from "UI."
*   **Hierarchy Tip:** Always use `on_surface_variant` (#a3aac4) for secondary metadata to ensure the `primary` content pops against the dark background.

---

## 4. Elevation & Depth
Depth is a functional tool for focus, not just an aesthetic choice.

*   **Tonal Layering:** Place a `surface_container_lowest` card on a `surface_container_low` section. This "recessed" look creates a natural pocket for input fields or data tables.
*   **The "Ghost Border" Fallback:** If high-contrast accessibility is required, use a "Ghost Border": `outline_variant` (#40485d) at **20% opacity**. Never use 100% opaque borders for internal component divisions.
*   **Ambient Shadows:** For floating command palettes, use a diffuse shadow: `color: on_background` (alpha 8%), `blur: 32px`, `y: 16px`. This mimics a soft glow from a high-tech screen rather than a physical drop shadow.

---

## 5. Components

### Multi-Tab Strips
*   **Structure:** Active tabs use `surface_container_high`. Inactive tabs match the background.
*   **Grouping:** Use a 2px vertical "Power Accent" of `tertiary` (#e8ffc0) on the left edge of a tab group to indicate related workspaces.
*   **No Dividers:** Separate tabs with `spacing-2` (0.4rem) of empty space rather than lines.

### Sidebars (The Command Rail)
*   **Collapsed State:** 64px width, icon-only. Icons use `on_surface_variant`.
*   **Active State:** The active icon glows with a `primary` (#81ecff) outer glow (4px blur) and a high-contrast indicator bar.
*   **Customizable Toolbars:** Use `surface_container_low` with a `sm` (0.125rem) roundedness to house groups of utility buttons.

### Buttons & Inputs
*   **Primary Button:** Gradient fill (`primary` to `primary_dim`). Text is `on_primary` (#005762). Roundedness: `md` (0.375rem).
*   **Input Fields:** Use `surface_container_lowest` (#000000) for the field background to create a "hollow" look. Use a `px` (1px) Ghost Border that illuminates to `primary` on focus.
*   **Cards & Lists:** **Forbid divider lines.** Use a background shift to `surface_container_high` on hover. Use `spacing-3` (0.6rem) vertical padding to let data breathe.

### Key Indicator: The "Power" Pulse
*   For active processes or "Live" data, use a 6px circle of `tertiary_container` (#b8fd4b) with a soft breathing animation.

---

## 6. Do's and Don'ts

### Do:
*   **Do** use `secondary_container` for subtle "Work-in-Progress" states.
*   **Do** leverage the `spacing-0.5` (0.1rem) for ultra-tight technical metadata layouts.
*   **Do** use `surface_bright` sparingly for "Flash" notifications that need to break the dark aesthetic.

### Don't:
*   **Don't** use pure white (#FFFFFF) for text. Always use `on_surface` (#dee5ff) to reduce eye strain in the dark environment.
*   **Don't** use traditional "Material" rounded corners (large radii). Stick to `sm` and `md` to maintain a "crisp, machined" feel.
*   **Don't** use standard red for errors if it clashes with the "Cyber Lime" tertiary. Use `error` (#ff716c) but contain it within an `error_container` to keep the UI sophisticated.