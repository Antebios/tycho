# Design System Document: Dense Power User

## 1. Overview & Creative North Star
**The Creative North Star: "The Instrument Panel"**

This direction treats Tycho as a serious developer file-management console: dense, structured, and relentlessly efficient. The goal is not to feel luxurious or playful; the goal is to let an expert scan a huge amount of filesystem information with almost no wasted space.

The visual reference point is a hybrid of classic dual-pane power-user file managers and a modern VS Code shell. Tycho should still feel like it belongs in the same family as developer tools, but with a center of gravity around navigation, metadata, and operational awareness rather than code editing.

Key principles:
- **Density over drama:** more visible rows, more metadata, tighter spacing.
- **Operational clarity:** columns, counts, permissions, owners, and path context stay visible.
- **Simultaneous awareness:** explorer tree, file table, and info/preview panel are all visible at once.
- **Keyboard-first credibility:** focus outlines, active rows, selected tabs, and status feedback should look precise and machine-like.

---

## 2. Colors & Surface Philosophy
The palette is a dark, high-contrast stack tuned for long sessions and small text sizes.

### Surface Hierarchy & Nesting
Use subtle tonal steps instead of decorative effects.

- **Shell Background (`#111317`):** outer app frame and inactive chrome.
- **Panel Base (`#161a20`):** standard panels like sidebar and right info pane.
- **Table Surface (`#12161c`):** central data area where lists need highest contrast.
- **Raised Strip (`#1b2129`):** tabs, toolbar bands, column headers.
- **Active Highlight (`#223247`):** selected rows, active breadcrumb segment, active utility state.
- **Accent (`#4ea1ff`):** focus, selection edge, active tab underline, key action states.

### The Rules of Engagement
- **Borders are allowed, but thin and quiet.** Use 1px separators in muted blue-gray (`#28303a`) where dense data needs structure.
- **Contrast must support 12px text.** Primary text should stay bright (`#d7dde7`), secondary text cool but readable (`#93a0b2`).
- **Selection should read instantly.** Active rows use a filled background plus a narrow accent rail, not only color shifts.
- **Avoid glossy gradients and glows.** This concept should feel engineered, not theatrical.

---

## 3. Typography
Typography should prioritize scan speed and tabular alignment.

- **Primary UI Font:** Inter or a similarly neutral sans for menus, labels, and metadata.
- **Monospace Font:** JetBrains Mono for paths, sizes, terminal content, permissions, and other technical fields.
- **Default working size:** ~12px for dense content areas.
- **Compact labels:** 11px uppercase or semi-condensed labels for section headers and utility chrome.

### Hierarchy Strategy
- Use **12px / medium** for main table content.
- Use **11px / medium** for column headers, side-panel labels, and toolbar text.
- Use **monospace numerals** for file sizes, timestamps, permissions, and path fragments to improve column scanning.
- Keep line-height tight; avoid oversized headers that consume vertical space.

---

## 4. Elevation & Depth
Depth is created by segmentation, not shadows.

- **Primary method:** nested surfaces with thin separators.
- **Shadow usage:** minimal; only optional for floating menus or an active command palette.
- **Active zones:** use an inset highlight or accent line rather than lifted cards.
- **Pane structure:** every major pane should feel docked into a shared frame, like modules in a workstation.

If a surface feels like a “card,” it is probably too soft for this direction.

---

## 5. Components

### Menu Bar
- Tight 28px height.
- Plain text commands: File / Edit / Selection / View / Go.
- Minimal hover fill; no oversized click targets.

### Activity Bar
- Narrow icon rail with crisp active state.
- Active module gets a left accent strip and stronger icon contrast.
- Icons stay monochrome except for selection/focus.

### Explorer Tree
- Dense nested rows around 22px tall.
- Strong indentation rhythm.
- Must support long realistic developer paths and mixed states (expanded folders, git-decorated files, hidden config files).

### Directory Tabs
- Compact tab strip with multiple open folders visible at once.
- Active tab should merge into the main content area with a small accent underline.
- Inactive tabs stay low-contrast but readable.

### Breadcrumb + Path Input Combo
- Persistent, always visible.
- Combines breadcrumb context with an editable full-path field.
- Must feel like a navigation instrument, not a decorative header.

### File List Table
This is the core component of the direction.
- Row height: approximately 22px.
- Visible columns should include at minimum: **Name, Type, Size, Modified, Attributes, Owner**.
- Column headers need strong separators and sorting affordances.
- File/folder icons should be present but compact.
- Selected row must remain obvious even in a very busy table.

### Info / Preview Panel
A dedicated right-side utility pane for the selected item.
- Show metadata first: path, kind, size, modified date, owner, permissions, git state.
- Include a lightweight preview block for text-based files.
- Optional secondary modules: hashes, line count, symlink target, quick actions.

### Bottom Panel
- Compact dock with tabs such as Terminal / Output / Tasks / Problems.
- Should feel like operational output, not a separate app.
- Default content uses monospace and small status messages.

### Status Bar
- Dense, single-line, information-rich.
- Appropriate data: item count, selected count/size, sort mode, free disk space, encoding, newline mode, notifications.

---

## 6. Do’s and Don’ts

### Do
- **Do** optimize for experts who want simultaneous visibility into structure, contents, and metadata.
- **Do** keep spacing tight and intentional.
- **Do** use monospace where alignment improves readability.
- **Do** show real filesystem complexity: nested folders, config files, build artifacts, mixed ownership/attributes.
- **Do** make the center table feel authoritative and data-forward.

### Don’t
- **Don’t** make it look like a code editor first and a file manager second.
- **Don’t** use oversized cards, hero headers, or generous whitespace.
- **Don’t** rely on decorative color for hierarchy; use panes, separators, and alignment.
- **Don’t** hide critical metadata behind hover states or secondary dialogs.
- **Don’t** borrow the previous rendering’s brutalist/editorial personality; this direction should feel stricter, denser, and more utilitarian.
