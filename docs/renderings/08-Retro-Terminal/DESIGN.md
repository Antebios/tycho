# Design System Document: Retro Terminal / Phosphor

## 1. Overview & Creative North Star
**The Creative North Star: "Professional Nostalgia"**

This direction treats Tycho like a modern developer file manager rendered through the lens of a high-end phosphor terminal. The goal is not cosplay and not parody. It should feel like a serious productivity tool that borrows the visual grammar of CRT-era computing: monochrome phosphor color, rigid rectangular framing, dense information layout, keyboard-first affordances, and selection states that read like a terminal cursor.

The visual reference point is the overlap between old DOS file managers, UNIX terminals, and contemporary terminal-first developer tools. Tycho should feel fast, literate, and intentional—something a developer could plausibly live in all day. Nostalgia is the emotional hook; discipline and clarity are the actual product values.

---

## 2. Colors & Surface Philosophy
The palette is built around a near-black background with **amber phosphor** as the dominant UI ink. Use brightness shifts—not hue variety—as the primary hierarchy system.

### Surface Hierarchy & Nesting
* **Tube Black (`#050403`):** The primary application background and outer frame.
* **Panel Black (`#0b0907`):** Sidebars, list regions, terminal wells, and recessed panels.
* **Raised Terminal Plate (`#120f0b`):** Active work surfaces such as the current file list pane or selected bottom panel.
* **Phosphor Dim (`#7a5a1b`):** Secondary labels, dividers, inactive metadata.
* **Phosphor Base (`#ffb000`):** Standard text, borders, icons, and actionable UI.
* **Phosphor Bright (`#ffd36a`):** Active tabs, cursor-adjacent text, highlighted path segments.
* **Inverse Selection (`#ffb000` background / `#050403` text):** Selected rows and active command-line style focus states.

### The Rules of Engagement
* **Monochrome Discipline:** Avoid introducing blue, purple, or multicolor status accents. Hierarchy should come from brightness, opacity, and inversion.
* **Bordered Framing:** Unlike soft modern shells, regions should be boxed with thin 1px lines in amber at low opacity.
* **Texture With Restraint:** Subtle scanlines, bloom, and edge vignette are allowed, but must stay secondary to legibility.
* **No Soft Cards:** Surfaces should read as terminal panes and utility frames, never as floating product-marketing cards.

---

## 3. Typography
All typography is monospace. There are no sans-serif exceptions.

* **Primary Typeface:** Use a disciplined monospace such as **IBM Plex Mono** or **JetBrains Mono** for every label, menu, table heading, tab, and status readout.
* **Hierarchy by Weight and Brightness:** Use regular, medium, and semibold weights sparingly. Prefer color brightness and letter spacing over large font-size jumps.
* **Terminal Density:** Keep copy compact. Tight line-height and tabular alignment should make lists feel like trustworthy terminal output rather than airy dashboard UI.
* **Uppercase Utility Labels:** Panel headers and status segments can use uppercase with extra tracking to echo hardware labels.

---

## 4. Elevation & Depth
Depth should feel electrical, not material.

* **No Modern Drop Shadows:** Avoid soft card shadows and floating-glass treatments.
* **Use Inner Glow Sparingly:** A faint text glow or inset phosphor bloom can make active regions feel screen-lit.
* **Active via Inversion:** The most powerful elevation move is inverted selection, like a terminal cursor block.
* **Edge Vignette:** A subtle dark vignette around the viewport helps evoke a CRT without reducing usable contrast.

---

## 5. Components

### Buttons & Actions
* Render actions as text-first controls, often bracketed or boxed: `[F1 Help]`, `[ New ]`, `[ Mkdir ]`.
* Hover and active states should shift from dim phosphor to bright phosphor, or invert foreground/background.
* Corners remain square at all times.

### Input Fields (The Terminal Style)
* Inputs should look like command lines or filter prompts.
* Use a dark recessed field with a 1px amber border and amber caret treatment.
* Placeholder text should be dim phosphor, never gray.

### Modern Tabs & Panels
* Tabs should resemble terminal mode selectors: compact, rectangular, and text-led.
* The active tab can use a brighter top/bottom rule or full inversion.
* Panels must feel docked and structural, not layered like browser tabs.

### Cards & Modular Blocks
* Prefer framed panes, ruled tables, and split regions instead of generic cards.
* Dense metadata blocks should align to grids or preformatted columns.
* If a box exists, it should imply a tool boundary, not decoration.

### Status Indicators
* Status should be textual first: `READY`, `WATCH`, `3 SELECTED`, `GIT: DIRTY`.
* If tiny indicators are used, keep them square or block-like rather than circular.
* Error or warning emphasis should still stay within the amber family unless a critical system state truly requires otherwise.

---

## 6. Do’s and Don’ts

### Do
* **Do** embrace rectangular framing, ruled separators, and column alignment.
* **Do** make the file list feel like a high-resolution terminal table.
* **Do** use inverted blocks for selection and focus.
* **Do** keep the interface visually quiet enough that developers could imagine using it daily.
* **Do** let menu bars, breadcrumbs, and status bars feel keyboard-native.

### Don't
* **Don't** introduce rounded corners, glassmorphism, or soft shadows.
* **Don't** use modern colorful iconography or playful illustration.
* **Don't** over-amplify scanlines or glow until readability suffers.
* **Don't** make the UI look like a joke terminal skin pasted over an unrelated app.
* **Don't** style Tycho like a code editor—the content must still clearly read as a file manager.
