# Design System Document: The Kinetic Terminal

## 1. Overview & Creative North Star
**The Creative North Star: "The Kinetic Terminal"**
This design system moves beyond the static nature of traditional IDEs to create a "living" technical environment. We are not just building a tool; we are building a high-performance cockpit for developers. The aesthetic is rooted in **Precision Brutalism**—where every pixel serves a functional purpose, but the overall experience feels premium, editorial, and intentional.

We break the "standard dashboard" mold by utilizing **Modular Asymmetry**. Instead of centered, symmetrical layouts, we lean into the "Sidebar + Primary Stage" mental model. We treat the UI as a series of collapsible, interlocking plates that respond to user intent, utilizing high-contrast typography and tonal depth to guide the eye without the need for decorative fluff.

---

## 2. Colors & Surface Philosophy
The palette is built on a foundation of deep, obsidian charcoals, punctuated by a surgical use of "Electric Blue" for primary intent and "System Accents" for status logic.

### Surface Hierarchy & Nesting
To achieve a high-end feel, we move away from flat planes. We use the **Surface Tier System** to create a sense of physical hardware:
*   **Base Layer (`surface` / `#131313`):** The primary workbench background.
*   **The Well (`surface_container_lowest` / `#0e0e0e`):** Used for "sunken" areas like the terminal or console output.
*   **The Panel (`surface_container` / `#202020`):** Standard modular panels and sidebars.
*   **The Focus (`surface_container_highest` / `#353535`):** Reserved for active tab states or elevated modal elements.

### The Rules of Engagement
*   **The "No-Line" Rule:** 1px solid borders are strictly prohibited for sectioning. Use background shifts (e.g., a `surface_container_low` panel against a `surface` background) to define boundaries.
*   **The "Glass & Gradient" Rule:** Main CTAs should utilize a subtle linear gradient from `primary_container` (#007acc) to `primary` (#9fcaff) at a 135-degree angle. This adds "soul" to the technical aesthetic.
*   **Glassmorphism:** Floating utility bars or hover-state menus should use `surface_container_high` at 80% opacity with a `20px` backdrop blur to maintain context of the code underneath.

---

## 3. Typography: Technical Authority
We pair the geometric precision of **Space Grotesk** with the utilitarian clarity of **Inter**.

*   **Display & Headlines (Space Grotesk):** Used for high-level technical metrics, section headers, and "Hero" numbers. Its wide stance conveys modern authority.
*   **Body & UI (Inter):** The workhorse. Used for documentation, settings, and general UI labels.
*   **The Monospace Exception:** While not in the primary scale, all code blocks and input fields must utilize a high-quality Monospaced font (e.g., JetBrains Mono) to reinforce the developer-centric nature of the system.

**Hierarchy Strategy:**
Use `display-sm` for section headers but keep them low-weighted (Medium) to avoid looking like a marketing site. Use `label-sm` in `on_surface_variant` (#c0c7d3) for "metadata" to create a dense, information-rich environment.

---

## 4. Elevation & Depth
Depth in this system is "Tonal," not "Shadow-based." We mimic the feel of an illuminated console.

*   **The Layering Principle:** Stack surfaces from darkest (bottom) to lightest (top). An active file tree panel (`surface_container_low`) sits "above" the main editor (`surface`).
*   **Ambient Shadows:** For floating command palettes, use a massive, soft shadow: `box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5);`. The shadow color is a dark tint of the background, not pure black.
*   **The "Ghost Border" Fallback:** In high-density areas where color shifts aren't enough, use a 1px border using `outline_variant` (#404751) at **20% opacity**. It should be felt, not seen.

---

## 5. Components

### Buttons & Actions
*   **Primary Action:** Solid `primary_container` (#007acc) background with `on_primary_container` (#ffffff) text. Radius: `md` (0.375rem).
*   **Secondary/Ghost:** No background. `outline` (#8a919d) text. On hover, apply `surface_container_highest` (#353535) background.

### Input Fields (The Terminal Style)
*   **Base State:** `surface_container_low` background, no border, `sm` (0.125rem) radius.
*   **Focus State:** A 2px left-accent border of `primary` (#9fcaff). The background shifts to `surface_container_high`.

### Modern Tabs & Panels
*   **Active Tab:** `surface` background, matching the editor color, with a top 2px border of `primary`.
*   **Inactive Tab:** `surface_container_low` background with `on_surface_variant` text.

### Cards & Modular Blocks
*   **Prohibition:** Never use divider lines.
*   **The Approach:** Use vertical whitespace (1.5rem to 2rem) and `surface_container` shifts to group content. If content is related, nest it within a single container.

### Status Indicators (The "Pulse" Component)
A custom component for this system. Use a 6px circle. 
*   **Success:** `tertiary` (#ffaaf7) with a soft outer glow.
*   **Error:** `error` (#ffb4ab).
*   **Warning:** Custom amber (not in scale, use `primary` variant if necessary).

---

## 6. Do’s and Don’ts

### Do
*   **Do** embrace density. Developers prefer seeing more data than more white space.
*   **Do** use `space-grotesk` for all numeric data. It makes the numbers feel "engineered."
*   **Do** utilize collapsible containers to allow users to customize their own "Cockpit."
*   **Do** use `primary_fixed_dim` for icons to keep them legible but not distracting.

### Don't
*   **Don't** use standard 400ms easing. Use "Expressive" easing: `cubic-bezier(0.2, 0, 0, 1)` with 200ms duration for a snappier, "machine-like" feel.
*   **Don't** use pure black (#000000). It kills the depth. Use `surface_container_lowest` (#0e0e0e) for the darkest points.
*   **Don't** round corners beyond `lg` (0.5rem). High-end technical tools should feel structured and architectural, not bubbly.