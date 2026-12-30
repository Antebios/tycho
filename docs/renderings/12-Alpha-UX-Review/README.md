# Alpha UX Review

**Status:** Proposed — design only (October 12, 2026)
**Plan, findings, and decisions:** [docs/PLANS/ALPHA-UX-REVIEW.md](../../PLANS/ALPHA-UX-REVIEW.md)
**Visual direction:** production Dense Power User tokens
**Format:** static local HTML, CSS, and JavaScript; no build step or network access

This series reviews Tycho's first-run experience for the alpha persona — a
power developer on corporate Windows 11 without administrator rights and on
Linux (Omarchy/Hyprland) — and illustrates the recommended changes on that
persona's main display: 1920 × 1080 at 125% scaling, or 1536 × 864 CSS pixels.
Findings, priorities, and the owner's adopt/defer decisions live in the plan;
this folder holds the artwork and each concept's rationale.

## Concepts

1. [Current Baseline](01-Current-Baseline/) — today's first-run layout,
   reconstructed from source measurements, with 15 numbered findings and the
   800 × 600 first launch.
2. [Compact Alpha Shell](02-Compact-Alpha-Shell/) — the recommended default:
   VS Code docking, a title-bar Command Center and Layout popover, a developer
   toolbar, and an upgraded path row. About 30 entries are visible instead of
   16.
3. [Go to Anything](03-Go-To-Anything/) — `Ctrl+P` quick open across tabs,
   favorites, frecency-ranked recents, commands, and paths, plus a populated
   Go menu.
4. [Commander Workflow](04-Commander-Workflow/) — Copy To, Move To, Swap, and
   Mirror for dual panes, with an optional Commander keymap and function-key
   bar.
5. [Extensions Hub](05-Extensions-Hub/) — an Activity Bar module for
   declarative themes, Lua packages, and opt-in Open VSX browsing.
6. [Pane Action Bar](06-Pane-Action-Bar/) — added October 15 for R22: a
   toolbar between split panes with directional transfers, folder and file
   comparison, and custom tools such as Beyond Compare, plus its Settings
   page.

## Review Order

Compare 01 and 02 first; they share fixtures, viewport, and tokens. Review 03
and 04 together as the keyboard workflow, then 05.

## Boundaries

- These are design artifacts. Nothing here is implemented, and each concept's
  `DESIGN.md` separates what exists today from what is proposed.
- Fixture folders, extension names, and Lua packages are illustrative.
- Changes to shipped behavior name the ADR they would amend (ADR-018,
  ADR-023) or the boundary they keep (ADR-017, ADR-026, ADR-027).
- macOS appearance is not represented; any title-bar or keymap change needs
  real-Mac validation.
- The renders use system fonts (Segoe UI and Cascadia Mono on Windows; Noto
  or DejaVu on Linux) instead of the vendored Inter and JetBrains Mono, so
  text metrics differ slightly from the application.

## States And Screenshots

Each page accepts a URL hash: `#state=<id>`, optionally `&platform=linux`,
and `&capture` to hide the review bar so the image contains only the
application frame. The review bar's buttons switch the same states.

| Concept | Hash | Screenshot | Viewport |
| --- | --- | --- | --- |
| 01 | `state=annotated` | [screen-annotated.png](01-Current-Baseline/screen-annotated.png) | 1956 × 864 (frame plus legend) |
| 01 | `state=clean` | [screen-clean.png](01-Current-Baseline/screen-clean.png) | 1536 × 864 |
| 01 | `state=first-launch` | [screen-first-launch-800x600.png](01-Current-Baseline/screen-first-launch-800x600.png) | 800 × 600 |
| 02 | `state=default` | [screen-default.png](02-Compact-Alpha-Shell/screen-default.png) | 1536 × 864 |
| 02 | `state=split` | [screen-split.png](02-Compact-Alpha-Shell/screen-split.png) | 1536 × 864 |
| 02 | `state=secondary` | [screen-secondary-preview.png](02-Compact-Alpha-Shell/screen-secondary-preview.png) | 1536 × 864 |
| 02 | `state=terminal` | [screen-terminal.png](02-Compact-Alpha-Shell/screen-terminal.png) | 1536 × 864 |
| 02 | `state=layout` | [screen-layout-popover.png](02-Compact-Alpha-Shell/screen-layout-popover.png) | 1536 × 864 |
| 02 | `state=budget` | [screen-budget.png](02-Compact-Alpha-Shell/screen-budget.png) | 1536 × 864 |
| 02 | `state=default&platform=linux` | [screen-linux.png](02-Compact-Alpha-Shell/screen-linux.png) | 1536 × 864 |
| 03 | `state=empty` | [screen-empty.png](03-Go-To-Anything/screen-empty.png) | 1536 × 864 |
| 03 | `state=fuzzy` | [screen-fuzzy.png](03-Go-To-Anything/screen-fuzzy.png) | 1536 × 864 |
| 03 | `state=commands` | [screen-commands.png](03-Go-To-Anything/screen-commands.png) | 1536 × 864 |
| 03 | `state=favorites` | [screen-favorites.png](03-Go-To-Anything/screen-favorites.png) | 1536 × 864 |
| 03 | `state=path` | [screen-path.png](03-Go-To-Anything/screen-path.png) | 1536 × 864 |
| 03 | `state=go-menu` | [screen-go-menu.png](03-Go-To-Anything/screen-go-menu.png) | 1536 × 864 |
| 04 | `state=commander` | [screen-commander.png](04-Commander-Workflow/screen-commander.png) | 1536 × 864 |
| 04 | `state=shift` | [screen-shift.png](04-Commander-Workflow/screen-shift.png) | 1536 × 864 |
| 04 | `state=copy` | [screen-copy-dialog.png](04-Commander-Workflow/screen-copy-dialog.png) | 1536 × 864 |
| 04 | `state=vscode` | [screen-vscode-keymap.png](04-Commander-Workflow/screen-vscode-keymap.png) | 1536 × 864 |
| 05 | `state=installed` | [screen-installed.png](05-Extensions-Hub/screen-installed.png) | 1536 × 864 |
| 05 | `state=browse` | [screen-browse.png](05-Extensions-Hub/screen-browse.png) | 1536 × 864 |
| 06 | `state=vertical` | [screen-vertical.png](06-Pane-Action-Bar/screen-vertical.png) | 1536 × 864 |
| 06 | `state=horizontal` | [screen-horizontal.png](06-Pane-Action-Bar/screen-horizontal.png) | 1536 × 864 |
| 06 | `state=compare` | [screen-compare.png](06-Pane-Action-Bar/screen-compare.png) | 1536 × 864 |
| 06 | `state=settings` | [screen-settings.png](06-Pane-Action-Bar/screen-settings.png) | 1536 × 864 |
| 05 | `state=theme` | [screen-theme-detail.png](05-Extensions-Hub/screen-theme-detail.png) | 1536 × 864 |
| 05 | `state=lua` | [screen-lua-approval.png](05-Extensions-Hub/screen-lua-approval.png) | 1536 × 864 |
| 05 | `state=offline` | [screen-offline.png](05-Extensions-Hub/screen-offline.png) | 1536 × 864 |

## Capturing Screenshots

The committed images are canonical Windows captures: headless Microsoft Edge
155.0.4283.45 through the Playwright 1.59.1 CLI on Windows 11 Enterprise
10.0.26200, October 12, 2026. Capturing is headless and opens no visible
window.

Windows PowerShell, from the repository root — one state per command:

```powershell
$series = (Resolve-Path docs/renderings/12-Alpha-UX-Review).Path -replace '\\', '/'
bunx playwright screenshot --channel msedge --viewport-size "1536, 864" --wait-for-timeout 400 "file:///$series/02-Compact-Alpha-Shell/index.html#state=split&capture" docs/renderings/12-Alpha-UX-Review/02-Compact-Alpha-Shell/screen-split.png
```

PowerShell 5.1 can report a failure for successful `bunx` runs because Bun
writes to standard error; check `$LASTEXITCODE`.

Linux (bash), for review copies only — do not overwrite the Windows images:

```bash
bun run test:e2e:install
series="$PWD/docs/renderings/12-Alpha-UX-Review"
bunx playwright screenshot --browser chromium --viewport-size "1536, 864" --wait-for-timeout 400 "file://$series/02-Compact-Alpha-Shell/index.html#state=split&capture" /tmp/screen-split-linux.png
```
