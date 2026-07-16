# UX Rendering Exploration — Session Log & Status

## Purpose

Before investing further engineering effort into Tycho's GUI (which the user was not satisfied with), we generated a series of static, non-functional HTML/CSS mockups to explore visual/UX directions cheaply, without touching the real SolidJS app. This doc tracks what was produced, the current decision status, and what to do next if resuming this work in a new session.

**Read this file first if resuming UX/rendering work.** It supersedes re-deriving context from scratch.

## Status: Direction FINALIZED. Phase 1 visual re-skin LANDED. Phase 2 LANDED and user-confirmed.

**Final decision (user-confirmed):** the chosen visual direction is **Dense Power User** — `03-Dense-Power-User/` + `06-Dense-Power-User-v2/`. The user also loved `08-Retro-Terminal`, and wants to support it (plus its own future keyboard-command style) as a **future theme**, not as the default — it was explicitly deferred, not rejected.

The "personal taste" concern the user raised has been addressed architecturally: see `docs/DECISIONS.md` ADR-013 (token-based styling + capability-driven rendering), which the Phase 1 re-skin followed and Phase 2 work has also followed.

**Phase 1 (visual re-skin, style-parity with existing behavior) is complete.** The real SolidJS app now matches the Dense Power User mockup's colors, spacing, and typography via CSS custom-property tokens in `src/App.css`, landed across 6 reviewable sub-passes:
1. Design tokens (`--dpu-*` palette, spacing, typography — sourced directly from `03-Dense-Power-User/code.html`'s own `:root` block)
2. Shell chrome (28px menu bar, 48px activity rail with accent-strip active state, blue accent-banner status bar)
3. Explorer tree (22px dense rows, flat hover/selected states with left accent rail, 16px indent steps)
4. File list / table (dense tabs with accent-underline active state, "nav instrument" breadcrumb, 22px table rows, monospace numeric columns)
5. Side panel & bottom dock (uppercase pane-title headers matching mockup, flat bottom-dock tabs with accent-underline)
6. Final polish (cross-cutting sweep: fixed several icon/border colors that were mismapped to the wrong semantic tokens — e.g. header search icon/placeholder using a border color, header action buttons using a near-invisible container tone — plus a stray-hex grep across all touched CSS)

Panel-docking (drag/drop between left/right/bottom docks, hardened in the prior session) was verified to still work correctly against the new chrome throughout.

**Phase 2 (new functionality — Icon/Grid views, density presets, split panes, extensible side-panel tabs) is implemented across 8 sub-passes on branch `feature/phase2-view-modes`. The split-pane UX (previously flagged as unsatisfying) was substantially reworked per an explicit user spec** — a fully unified per-pane toolbar (tab strip → breadcrumb/nav/view-mode/optional path actions), a new global toolbar for density + search, and back/forward/reload navigation history. **The user has since confirmed this resolves the original dissatisfaction** ("This looks great" / "It is working great!").

Sub-pass summary:
1. Settings/feature-flag scaffold (`settingsStore.ts`) — density + per-path view-mode persistence.
2. Density presets (Compact/Comfortable/Spacious), wired app-wide.
3. List/Tree/Icon/Grid view-mode switcher with real Icon/Grid/Tree renderers.
4-7. **Split panes** (`paneStore.ts`, `SplitPaneView.tsx`) — vertical/horizontal split, independent secondary-pane navigation/selection, tabs within each split pane, a vertical-split row-alignment fix, per-tab (not per-path) view-mode independence, and (this session) per-tab back/forward navigation history.
8. Side-panel tab extensibility: right dock now shows a visible module tab strip (Explorer/Search/Git/Details/Preview) with `+N` overflow, plus a real Preview module (text/image, backed by a new Rust `read_file_preview` command). Explorer stays the default active tab.

**This session's split-pane toolbar unification** (per user spec, addressing "still not quite there" from the prior session): both panes now render *identical* chrome — tab strip, then a breadcrumb nav row with Back/Forward/Reload buttons, the breadcrumb trail, the List/Tree/Icon/Grid view-mode selector, and optional Copy Path/Edit Path buttons. The density selector (Cp/Cf/Sp) and search box moved out of each pane's toolbar into one new global toolbar rendered above both panes; the search box now filters whichever pane/tab last had focus (`paneStore.state.focusedPane`). Two new settings gate the optional chrome: `showPathActionButtons` (Copy/Edit Path, default on) and `showSplitCloseButton` (secondary pane's "✕", default off) — both togglable via a new Settings popover in `ActivityBar.tsx`. Back/forward/reload required building per-tab navigation history from scratch (`directoryTabsStore.ts`: `goBack`/`goForward`/`canGoBack`/`canGoForward`), shared by both panes' tab controllers. A reactive feedback-loop bug was found and fixed during verification: `SplitPaneView.tsx`'s path-change effect called `restoreTabViewState()` without `untrack()`, causing every search keystroke to re-trigger the effect and reset the filter text — fixed by matching the primary pane's existing `untrack()` usage.

See `docs/DESIGN-density-addendum.md` / `DESIGN-sidepanel-addendum.md` under `06-Dense-Power-User-v2/` for the original target specs, and the session checkpoint history for `feature/phase2-view-modes` for the detailed fix-by-fix history.

### Phase 2 follow-up fixes (after user review, Phase 2 close-out)
- **Secondary-pane column feature parity** — the secondary pane's List view was a stripped-down 3-column (Name/Size/Modified) table with no sort/resize/reorder and wrapped filenames. Extracted a shared `createColumnLayoutController()` factory (`src/mainview/utils/columnLayoutController.ts`) from the primary pane's previously-private column logic and gave the secondary pane its own instance plus a matching 4-column (Name/Type/Modified/Size) table — full sort/resize/reorder/nowrap parity with the primary pane.
- **Split-pane last-tab close button** — the secondary pane's last remaining tab now always shows its "✕" (previously hidden once only one tab was left); closing it now calls `paneStore.closeSplit()` instead of being a no-op, since an empty secondary pane doesn't make sense.
- **Resizable split divider** — `paneStore.ts` gained a `splitRatio` field (0.15–0.85 clamped, default 0.5); the `.split-zone` grid template now derives from it, and the `.splitter` div has a drag handler (mousedown/mousemove/mouseup, same pattern as column resize) so the user can resize the primary/secondary split in both orientations.

All three follow-ups verified via `bun run typecheck`/`test:ts` (104/104)/`build` plus Playwright (drag-resize confirmed via measured pane-width change, last-tab-close confirmed to remove the split-zone orientation class). **User confirmed** ("This looks great" / "It is working great!") — Phase 2 is done, no outstanding split-pane UX items are queued.

3. `08-Retro-Terminal` should remain available as reference material for a future selectable theme; no action needed on it until the theming system (MVP2+) exists.

## Panel-Docking Hardening (separate workstream, completed independently of the re-skin)

While the visual re-skin remains deferred, the user asked for real, working improvements to Tycho's existing panel-docking system:

- Shared `dragState` module (`src/mainview/state/dragState.ts`) makes ActivityBar icons, panel headers, and bottom-dock tabs all consistent drag sources for redocking modules.
- Fixed a bug where hidden/collapsed dock regions rendered no dropzone element, making it impossible to drag a module back into a closed dock (`WorkspaceShell.tsx`); dropzones are now always mounted with a drop-hint sliver shown while dragging.
- Panel headers and individual bottom-dock tabs are now directly draggable.
- Extracted panel-docking's state-transition logic into pure functions (`src/mainview/state/panelStoreHelpers.ts`), matching the repo's existing convention of keeping testable logic outside of solid-js `createStore` modules (which can't be exercised directly inside this repo's Vitest setup). `panelStore.ts` now delegates to these helpers.
- Fixed a real bug found during extraction: moving a module out of the bottom dock could incorrectly wipe unrelated `bottomTabOrder` entries.
- Added 30 new unit tests (`tests/unit/panelStoreHelpers.test.ts`). Full suite (95 tests) and `bun run build` both pass.

## Round 1 — Five initial directions (all dark theme, per user preference; theming system to come later)

All under `docs/renderings/0N-*/`, each with `DESIGN.md` + `code.html` + `screen.png`:

| Folder | Direction | Notes |
|---|---|---|
| `01-Simple-Listing` | "Kinetic Terminal" — obsidian/electric-blue, brutalist-editorial, no hairline borders | Original mockup, predates this session |
| `02-VSCode-Classic` | Faithful VS Code Dark+ clone | Safest/most familiar; includes command palette overlay |
| `03-Dense-Power-User` | "Instrument Panel" — max information density, dual-commander lineage | **User's clear favorite** |
| `04-Kinetic-Shell-Refined` | Evolves `01`'s system; adds glassmorphic command palette | Same DNA as `01`, more polished |
| `05-Dual-Pane-Commander` | Total Commander-style side-by-side panes + VS Code chrome | Informed the split-pane work in round 2 |

## Round 2 — Dense Power User v2 (`06-Dense-Power-User-v2/`)

Goal: stress-test whether the Dense Power User visual language holds up across all view modes and layouts the user requires, and de-risk the "just my preference" concern by making density a user setting rather than a fixed choice.

| File | What it demonstrates |
|---|---|
| `code-list.html` | List view + toolbar with Density selector (Compact/Comfortable/Spacious) and 4-icon View-mode switcher (List/Tree/Icon/Grid) |
| `code-tree.html` | Same chrome; main area is a real hierarchical tree view with indentation/connector lines |
| `code-icon.html` | Icon grid view, tight wrap, dense spacing |
| `code-grid.html` | Card grid view with thumbnails/snippet previews + compact metadata |
| `code-split-horizontal.html` | Top/bottom pane split, independent tabs per pane, active-pane accent indicator |
| `code-split-vertical.html` | Left/right pane split, same active-pane treatment |
| `code-sidepanel-tabs.html` | Extensible right-side panel tab strip (Preview/Properties/Git/+more) + toolbar controls |
| `DESIGN-density-addendum.md` | Exact row-height/padding/font-size values for the 3 density presets; view-mode switcher spec |
| `DESIGN-sidepanel-addendum.md` | Side-panel tab-strip pattern for adding future panel types; toolbar control placement/behavior |

All reuse `03-Dense-Power-User/DESIGN.md`'s exact color tokens (`#111317` shell / `#161a20` panel / `#12161c` table / `#1b2129` raised strip / `#223247` active highlight / `#4ea1ff` accent / `#28303a` borders / `#d7dde7`+`#93a0b2` text) and Inter + JetBrains Mono typography — this is one consistent system, not five competing ones.

## Round 3 — Five more distinct new directions (all dark theme)

Requested after round 2 to widen the option space with entirely new personalities (not more Dense-Power-User variations). All under `docs/renderings/0N-*/`, each with `DESIGN.md` + `code.html` + `screen.png`:

| Folder | Direction | Notes |
|---|---|---|
| `07-Minimal-Focus` | Linear/Arc/Raycast-inspired calm, low-chrome, low-cognitive-load | Explicitly targets users who find dense UIs overwhelming |
| `08-Retro-Terminal` | CRT phosphor amber/green monochrome, all-monospace, DOS/Norton-Commander lineage | Niche/nostalgic; fully monospace including menus |
| `09-macOS-Native` | Finder/Xcode-style vibrancy & translucency, source-list sidebar, native segmented view-mode control | Traffic-light window controls, macOS path-bar breadcrumb |
| `10-Fluent-Mica` | Windows 11 Mica/acrylic material, native File Explorer command bar & tabs | Windows-style min/max/close controls, rounded nav-pane highlights |
| `11-Cyberpunk-Neon` | Synthwave/gaming-hardware energy, neon magenta/cyan glow accents, angular geometry | High-energy option; glow used sparingly to preserve legibility |

Status: reviewed by the user. Final decision made — **`03`/`06-Dense-Power-User-v2` chosen** as the visual direction; **`08-Retro-Terminal` loved and explicitly kept as a desired future theme** (plus future keyboard-command-style support), not adopted as the default. `07`, `09`, `10`, `11` were not chosen but remain available as reference/inspiration if a future theme gallery is built.

## Architecture commitments made as a result of this exploration

See **`docs/DECISIONS.md` → ADR-013** for the full record. Summary:
- All future UI implementation must use **CSS custom property tokens** for themeable values (colors, spacing/density, typography) instead of hardcoded values, so a future theming/settings system can swap them without a rewrite.
- All optional UI surfaces (panels, toolbar controls) must be **capability/flag-gated** in rendering, not unconditionally present, so a future "Simple" complexity mode (MVP3 Workspace Mode Presets) can hide them.
- This connects to already-planned work: `WorkspaceProfile.theme`/`settings` fields (`ARCHITECTURE.md`), MVP2 Settings UI, MVP3 Workspace Mode Presets (Simple/Intermediate/Advanced/Complex).

## How screenshots were generated

Screenshots (`screen*.png`) were captured with Playwright's CLI against the static `code.html`/`code-*.html` files directly (`file://` URLs, no dev server needed):
```bash
bunx playwright install chromium   # one-time, if not already installed
bunx playwright screenshot --viewport-size=1600,1000 "file://$(realpath path/to/code.html)" path/to/screen.png
```
