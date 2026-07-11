# UX Rendering Exploration — Session Log & Status

## Purpose

Before investing further engineering effort into Tycho's GUI (which the user was not satisfied with), we generated a series of static, non-functional HTML/CSS mockups to explore visual/UX directions cheaply, without touching the real SolidJS app. This doc tracks what was produced, the current decision status, and what to do next if resuming this work in a new session.

**Read this file first if resuming UX/rendering work.** It supersedes re-deriving context from scratch.

## Status: Direction narrowed, NOT yet finalized

The user has expressed a strong preference for **Dense Power User** (`03-Dense-Power-User/`) and its extended variant set (`06-Dense-Power-User-v2/`), but explicitly flagged concern that this is personal taste and asked whether a future preferences framework could let other users choose something simpler. That concern has been addressed architecturally (see `docs/DECISIONS.md` ADR-013), but **the user has not yet given final sign-off to proceed to real implementation.**

### Next steps when resuming
1. Confirm with the user: is `06-Dense-Power-User-v2` the final chosen direction, or do they want to tweak anything first (icon/grid spacing, split-pane info-panel behavior, etc. were open questions)?
2. Once confirmed, move to implementation planning: define the initial CSS custom-property token set (colors, density scale, typography) and a minimal settings/feature-flag schema per ADR-013, before writing real SolidJS components.
3. Do not skip step 2 — components must consume tokens/flags from the start, not hardcoded values (see ADR-013 rationale).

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
