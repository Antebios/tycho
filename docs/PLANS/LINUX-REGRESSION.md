# Linux Regression And Platform-Gate Closure

> **Workstream status:** COMPLETE (October 30, 2026). Automated phases ran
> October 28; the owner's Manual Packet (items 1–9) passed October 30.
> Findings 6 and 7 were fixed October 30.
>
> Started October 28, 2026 on Omarchy/Hyprland. Source list:
> [Next Linux Session](../HANDOFF/SESSION-RESUME.md#next-linux-session) and the
> [Open Platform Gates](../HANDOFF/SESSION-RESUME.md#open-platform-gates) table.
> This plan is the portable tracker for the effort. To resume on any computer,
> start from the [Progress Ledger](#progress-ledger) and the
> [Manual Packet](#manual-packet).

## Goal

Work from October 6 to 16 was accepted on Windows only. This effort runs a full
Linux regression, closes every Linux gate that automation can close, and leaves
a short manual packet for the items that need a person. macOS stays blocked;
Windows-only open items are out of scope.

## Environment

| Item | Value |
| --- | --- |
| OS / compositor | Omarchy (kernel 7.2.8-9-omarchy), Hyprland 0.56.2, Wayland, eDP-1 2560×1600 @ 1.6 |
| WebView | webkit2gtk-4.1 2.54.1 |
| Branch / base commit | `feature/cleanup-ux` @ `a136b5b`, plus this effort's uncommitted fixes |
| Playwright browser | Playwright Chromium 1234 (`PLAYWRIGHT_EXECUTABLE_PATH`) |
| Native automation | [Linux Native Harness](../../scripts/linux-native-harness/README.md): `tauri-driver` 2.1.0 + WebKitWebDriver under `xvfb-run`, isolated profile, release binary |

## Rules

- Never commit, push, or discard changes; the owner reviews and commits.
- Run Playwright with `--update-snapshots=none`. Never write `*-linux.png`
  baselines or replace `*-edge-win32.png` ones.
- Use an isolated profile and a disposable `/tmp` fixture tree for every
  native run.
- Mark an item **Automated pass** only when it is asserted mechanically.
  Anything that needs human judgement belongs in the Manual Packet.
- Fix only defects this effort finds; each fix gets focused tests.
- Known pre-existing failures are not regressions (see
  [Known Pre-Existing Failures](../HANDOFF/SESSION-RESUME.md#known-pre-existing-failures)).

## Phases

| Phase | Owner | Status |
| --- | --- | --- |
| 1. Automated suites | Agent | Done |
| 2. Native build and process gates (no windows) | Agent | Done |
| 3. Native app automation (unattended) | Agent | Done |
| 4. Manual packet | Owner | Done — all 9 items passed October 30 |
| 5. Record results | Agent | Done; Marquee Selection and Path Row plans retired |

Commands:

```bash
cargo test --manifest-path src-tauri/Cargo.toml
bun run test:solid-tree && bunx vitest run && bun run typecheck && bun run build
PLAYWRIGHT_EXECUTABLE_PATH=$HOME/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome \
  bunx playwright test --update-snapshots=none --reporter=line
bun run tauri build --no-bundle
scripts/linux-native-harness/setup.sh && scripts/linux-native-harness/run_all.sh
```

## Progress Ledger

Final results are against the release build that includes Findings 1–4.

| # | Item | Linux result | Evidence / notes |
| --- | --- | --- | --- |
| 1 | Rust tests | **Pass** 284/284 | Includes Lua host/supervisor/lifecycle, toolbar spike, and 4 new tests. The known `lua_host_protocol` failure did not reproduce |
| 2 | solid-tree tests | **Pass** 149/149 | |
| 3 | Vitest | **Pass** 833/833 | Only the known `packagedLuaStore`/`personalLuaStore` suites fail at import. Includes 3 new tests |
| 4 | TypeScript check, production build | **Pass** | |
| 5 | Playwright (Chromium) | **Pass** 251/255 | 4 expected `lister-sections` visual mismatches (Edge/win32 baselines; size differs). The first run also timed out once on `windows-explorer-tree` "adds a folder to a pre-defined library", which passes 3/3 in isolation and passed in the final run |
| 6 | Release build | **Pass** | `tauri build --no-bundle` |
| 7 | Toolbar Phase 4 runner + process group | **Pass** 14/14 runner + 2/2 spike | Includes `production_runner_cancels_probe_and_its_descendant` |
| 8 | Toolbar release-app matrix (`t08`) | **Automated pass** 14/14 | Probe at a path containing a space; Settings UI approval; an unapproved item refuses to run; Unicode canonical cwd; empty, spaced, quoted, trailing-backslash, and Unicode argv exact; two selected paths as separate canonical arguments; exit 7 reported as an error; 4 MiB of discarded output in 1.0 s; Cancel kills the process-group descendant; 30 s timeout with reap |
| 9 | Lua lifecycle + `ProcessRun` (`t09`) | **Automated pass** 21/21 | Unavailable at start; enabling without approval does not load; the approved exact set loads 13 commands; argv/cwd fidelity; minimal environment (`LANG` only); exit 7 typed; 64 KiB truncation flags; discard; timeout; missing executable and invalid cwd typed (Finding 3); relative executable rejected; budget of 8; path-free context; Cancel stops the descendant; `visible(context)` follows selection; Revoke removes commands immediately with no silent reload |
| 10 | Marquee selection (`t06`) | **Automated pass** 19/19 | Marquee from Type/Modified cells; Shift adds; Ctrl toggles; monotonic bottom-edge auto-scroll; name drag; move and Ctrl-copy drops into the other pane; secondary pane; Icon/Grid gap vs. tile; Tree twisty; whole-row setting. Manual: drag feel, auto-scroll, and Wayland external drag-out passed October 30 |
| 11 | External filesystem refresh (`t03`) | **Automated pass** 13/13 | Create, rename, delete, and modify; no loading loop or blanking; selection kept; nested change; panes isolated and shared; closed split. Trash/library `F5` and the unavailable-directory case passed manually October 30; the workstream was closed |
| 12 | Saved tab groups (`t05`) | **Automated pass** 11/11 | Save; open into an unsplit Secondary; presentation restored; Add ×2; Replace + `Ctrl+Shift+T`; Settings list; hide Tab actions; real restart (groups and the hidden button persist, closed history cleared). Save-and-Close variants, rename/delete validation, and tab context menus are covered by the Chromium E2E run. Profile export/import passed manually October 30 |
| 13 | Thumbnail view (`t04`) | **Automated pass** 10/10 | Native PNG/JPG decode; icons for non-images; slider to 200 px; lazy loading (70 of 200, more on scroll); per-pane mode and slider in Secondary |
| 14 | Alpha UX P0 (`t01`, `t02`) | **Automated pass** | First-run defaults 8/8 (Explorer left, no Git icon or segment, no terminal before first show); Path Row; Keyboard Basics incl. `Alt+arrows` and `Ctrl+Space`; Go menu; `Ctrl+P`. No Hyprland bind conflicts with Tycho shortcuts. Real-compositor keys (incl. fcitx5 `Ctrl+Space`) passed manually October 30. Findings 1–2 fixed |
| 15 | Alpha UX P1 (`t02`, `t07`) | **Automated pass** | R12, R13, R11 (long path within pane; `Tab` stays in the field), R9 (real free space, Copy To, Swap, Focus Other Pane), R7 (popover, View menu, `Ctrl+Alt+B`, split control) in `t02` 42/42. R10: real `/usr/bin/code` detected (4/4); with a recording fake `code`, approval, Cancel, launch in the focused folder, own process group, and survival after Tycho exits (7/7). Real VS Code passed manually October 30 |
| 16 | Main Window Geometry (`t10`) | **Pass** (manual, October 30); the automated failure was a harness artifact (Finding 5) | Pass: first run 1280×800 centered; tiled launch alive. Fail: floating size not restored; minimum-size clamp inconsistent under IPC resize |
| 17 | Startup splash (`t10`, `t11`) | **Automated pass** | Release launch: the splash maps first, closes exactly once, and the main window maps 27 ms later. WebKitGTK honors `gtk-enable-animations=0`; under reduced motion the splash runs no animation and keeps a visible static indicator (3/3). `tauri dev` launch, visual, focus, and reduced motion passed manually October 30 |
| 18 | Omarchy theme sync (`t12`) | **Pass** — automated 4/4 after Finding 4; switching from the Omarchy menu passed manually October 30 | Real matte-black detected; live dark→light switch in 0.69 s and back, using Omarchy's own `mv next-theme theme` swap |
| 19 | Help external-reference link | **Pass** (manual, October 30) | Opens the system browser |
| 20 | Record results | Done | STATUS, owning plans, MANUAL-TESTING, SESSION-RESUME |

## Findings

1. **Fixed — fresh Linux profile toast and root bounce.** The sidebar
   location check used the strict `isAncestorPath`, so a selected path equal
   to a root (`/` on Linux, a drive root on Windows) counted as "no longer
   available" and returned to Home with a toast. A fresh Linux profile hit
   this on every first launch. Fix: `isWithinSidebarRoot` in
   [fileTreeViewHelpers.ts](../../src/mainview/utils/fileTreeViewHelpers.ts),
   used by [FileTreeView.tsx](../../src/mainview/components/views/FileTreeView.tsx).
2. **Fixed — no path row at `/`.** `buildBreadcrumbSegments("/")` returned no
   segments, which hid the whole path row (Back/Up/Refresh, breadcrumbs, and
   `Ctrl+L`). It now returns one `root` crumb
   ([fileListViewHelpers.ts](../../src/mainview/utils/fileListViewHelpers.ts)).
   Finding 1 had masked this by bouncing `/` to Home.
3. **Fixed — Lua `ProcessRun` with a missing executable or invalid cwd revoked
   the provider.** `run_process_request` returned `Err` when canonicalization
   failed; the supervisor treated that as a protocol error, stopped the helper,
   and revoked every personal command ("Personal Lua command could not run."),
   and Lua `pcall` could not observe it. The documented contract requires a
   typed, bounded result. It now returns `outcome = failed`, no exit code, and
   the existing generic message
   ([process_execution.rs](../../src-tauri/src/process_execution.rs); two new
   tests). This changes behavior on every platform.
4. **Fixed — Omarchy theme sync broken by the Omarchy "quattro" layout.**
   Omarchy now keeps the active theme in `$XDG_STATE_HOME/omarchy/current` and
   uses a named-color `colors.toml` schema (`mode`, `selection`, `muted`,
   `red` … `bright_magenta`). Tycho read only `~/.config/omarchy/current` and
   the legacy `color0`–`color15` schema, so the source reported *unavailable*
   on current Omarchy. The adapter now prefers the state directory, falls back
   to the legacy path, and maps the named schema onto the existing palette
   ([platform_theme.rs](../../src-tauri/src/platform_theme.rs); two new
   tests; [THEMING.md](../THEMING.md) updated).
5. **Closed (automation artifact) — Hyprland window geometry.** In the
   unattended run, windows launched on a silent special workspace and
   resized through `hyprctl` IPC reported `is_maximized() == true` and
   `outer_position (0, 0)` through GTK, so
   [window_geometry.rs](../../src-tauri/src/window_geometry.rs) never recorded
   the resized bounds and the size was not restored. On October 30 the owner
   repeated the check with a real mouse (`Super+T`, Super + right-drag, close,
   reopen). The minimum size held, size was restored, and tiled windows showed
   no errors. The automated failure does not reproduce in real use, and no
   code change is needed. `t10_hyprland.py` keeps the IPC-driven geometry
   assertions as a known false negative.
6. **Fixed (October 30) — Windows sample paths in the Linux template
   preview.** The executable editor's Template preview rendered
   `C:\Workspace\example.txt` and `cwd: C:\Workspace` on every platform.
   `previewMainToolbarTemplate` now takes the current toolbar platform and
   uses `/home/user/workspace` on Linux, `/Users/user/Workspace` on macOS,
   and the existing `C:\Workspace` samples on Windows
   ([mainToolbarConfigHelpers.ts](../../src/mainview/utils/mainToolbarConfigHelpers.ts),
   [MainToolbarActionEditor.tsx](../../src/mainview/components/MainToolbarActionEditor.tsx);
   two new unit tests).
7. **Fixed (October 30) — small default Settings window and toolbar editor
   overflow.** The dialog defaulted to a fixed 640×460, and the Main Toolbar
   editor's two-column layout responded only to the whole dialog's width. As
   a result, a horizontal scrollbar overlapped **Apply and Approve
   Executable** whenever the content pane was narrower than its columns. The
   default is now `clamp(640px, 62vw, 1080px)` × `clamp(460px, 72vh, 860px)`;
   a size set by resizing still overrides it. The editor collapses on the
   content pane's own width (named `settings-content` container). The
   existing Settings container rules now name the `settings-dialog` container,
   so their behavior is unchanged
   ([App.css](../../src/App.css)). Verified on WebKitGTK by `t13` (5/5:
   1080×860 at a 2048×1280 window, Linux preview paths, and no overflow at the
   default, 680 px, and 560 px widths) and by the full Chromium E2E suite.
8. **Observation — fcitx5 may own `Ctrl+Space`.** fcitx5 runs with default
   settings, whose *Trigger Input Method* key is `Ctrl+Space`. GTK does not use
   an IM module here (`GTK_IM_MODULE` unset), but the Wayland input-method path
   may still intercept the key. WebDriver delivery passes; confirm with a real
   keypress. **Resolved October 30:** a real `Ctrl+Space` toggles the row.

## Manual Packet

Owner-run checks that automation cannot close. Use an isolated profile:

```bash
bun run tauri build --no-bundle
mkdir -p /tmp/tycho-manual && XDG_CONFIG_HOME=/tmp/tycho-manual/config \
  XDG_DATA_HOME=/tmp/tycho-manual/data XDG_CACHE_HOME=/tmp/tycho-manual/cache \
  src-tauri/target/release/tycho-tauri
scripts/linux-native-harness/fixtures.sh   # optional disposable fixture tree
```

Record each result in this ledger, [STATUS](../STATUS.md), and the owning plan.

1. **Startup splash (development and visual):** run `bun run tauri dev`. The
   compact splash appears centered with no separate dock entry, the main
   window replaces it and takes keyboard focus, and nothing flashes. Repeat
   with Omarchy animations off (or `gtk-enable-animations=0`): the indicator
   is static and visible.
2. **Keyboard on the real compositor:** in the file list, `Ctrl+Space` toggles
   the cursor row (Finding 8: watch for fcitx5 taking it), and
   `Alt+Left/Right/Up` navigate.
3. **Marquee feel and drag-out:** drag from a Size or Modified cell, then hold
   past the bottom edge. Auto-scroll is smooth. Drag a file from its name to
   another application (for example a browser upload field). The drop works.
4. **Main Window Geometry:** re-check Finding 5 with a real mouse. Float the
   window (`Super+T`). Omarchy disables edge dragging for every window
   (`general:resize_on_border = false`), so resize with **Super + right-drag**
   (or `Super+-` / `Super+=`), and move with **Super + left-drag**. Try to
   resize below the minimum, then resize normally, close, and reopen. Note
   whether the size and position are restored. Tiled windows must not error.
5. **Omarchy live switching:** with **Settings → Appearance → Omarchy**, switch
   themes with the Omarchy menu, dark → light → dark. Tycho follows without a
   restart.
6. **Help external link:** **Help → User Manual**, open the Lua 5.4 reference.
   It opens in the system browser.
7. **Developer Toolbar with real VS Code:** **Open in VS Code** opens VS Code
   in the focused folder, and closing Tycho leaves VS Code running.
8. **Visual pass (Alpha UX Phase E):** at the native scale, review the Path
   Row, Manage menu, Layout popover, Settings window size (Finding 7), long
   breadcrumbs, the Thumbnail view, and the tab-group dialogs. Note any
   clipping or contrast defects.
9. **Restart and profile passes:** export and import a profile. Saved tab
   groups come across, while Lua enablement, approvals, and toolbar approvals
   do not. Trash and a library refresh with `F5`.

### Manual Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Startup splash (`tauri dev`, visual, reduced motion) | **Pass** — October 30, 2026 |
| 2 | Real-compositor keys (`Ctrl+Space` with fcitx5, `Alt+arrows`) | **Pass** — October 30, 2026 |
| 3 | Marquee feel and Wayland drag-out | **Pass** — October 30, 2026 |
| 4 | Main Window Geometry (Super + mouse; edge drag is disabled by Omarchy's `resize_on_border = false`, not by Tycho) | **Pass** — October 30, 2026 |
| 5 | Omarchy live switching from the Omarchy menu | **Pass** — October 30, 2026 |
| 6 | Help external link opens the system browser | **Pass** — October 30, 2026 |
| 7 | Real VS Code from Open in VS Code (Command Palette; existing profiles keep their saved toolbar) | **Pass** — October 30, 2026 |
| 8 | Phase E visual pass | **Pass** — October 30, 2026 |
| 9 | Profile export/import, Trash/library `F5` | **Pass** — October 30, 2026 |

## Resume Instructions

1. Restore the checkpoint from
   [Session Resume](../HANDOFF/SESSION-RESUME.md#portable-resume-checkpoint).
2. On Linux, run `bun run test:e2e:install`,
   `scripts/linux-native-harness/setup.sh`, and
   `bun run tauri build --no-bundle`.
3. The effort is complete. To re-verify Linux after future changes, re-run
   `scripts/linux-native-harness/run_all.sh` and repeat the Manual Packet.
4. All findings are closed.
