# First-Run Defaults

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
>
> Adopted October 13, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md)
> as R1, R2, and R3 (findings F1–F5). No ADR change. Implement after
> Path Row And Manage Menu (retired October 30, 2026; see Git history).

## Scope

Change what a fresh profile sees. Stored layouts and settings keep their
values; only defaults and first-run behavior change.

### R1: Window Geometry

- First run (no stored window state): size the main window to about 80% of
  the current monitor's work area, centered.
- Persist size, position, and maximized state across launches and restore
  them before the splash hands off in
  [`finish_startup_splash`](../../src-tauri/src/lib.rs#L2939). A restored
  position that is off every connected monitor falls back to the first-run
  geometry.
- Minimum window size about 720 × 480 (`minWidth`/`minHeight` in
  [tauri.conf.json](../../src-tauri/tauri.conf.json#L17-L24)).
- When the center area would fall below about 420 px, collapse the
  Secondary dock first, then the Primary dock. Collapsing is a layout
  response, not a stored preference change.
- **Dependency decision:** evaluate the official `tauri-plugin-window-state`
  (Rust only; no JS bindings needed) against an app-owned Rust store in the
  existing settings directory. Record the choice in
  [DEVELOPMENT-TOOLS](../DEVELOPMENT-TOOLS.md). Either way, first-run
  sizing from the monitor work area is app-owned code.

### R2: VS Code Docking Defaults

[`createDefaultPanelState`](../../src/mainview/state/panelStoreHelpers.ts#L72)
becomes:

| Dock | Modules | Active | Size | Visible |
| --- | --- | --- | --- | --- |
| Primary (left) | Explorer (`file-tree`), Search | Explorer | 260 | yes |
| Secondary (right) | Details, Preview, Help | Details | 320 | collapsed |
| Bottom | Terminal (`tasks`), Activity History | Terminal | 220 | collapsed |

- The Terminal view starts a shell only when it is first shown, not when
  the shell mounts ([TasksView.tsx](../../src/mainview/components/views/TasksView.tsx#L32)).
- Add `` Ctrl+` `` to show and focus the Terminal (opening the bottom panel
  if needed) beside `Ctrl+J` (`view.toggleBottomPanel`).
- Update [panelStoreHelpers.test.ts](../../tests/unit/panelStoreHelpers.test.ts)
  and any E2E spec that assumed every module docks right or that the bottom
  panel starts open.

### R3: Hide Unfinished Surfaces

- Default Activity Bar config hides `git`
  ([activityBarConfigHelpers.ts](../../src/mainview/utils/activityBarConfigHelpers.ts#L86)).
- `DEFAULT_STATUS_BAR_SEGMENTS.git` becomes `false`
  ([settingsStoreHelpers.ts](../../src/mainview/utils/settingsStoreHelpers.ts#L248)).
- Both stay re-enableable in Settings until the MVP3 Git plugin ships.

## Work Order

1. R3 defaults and unit fixtures.
2. R2 panel defaults, lazy terminal spawn, `` Ctrl+` ``, tests.
3. R1 dependency decision, Rust geometry restore, `minWidth`/`minHeight`,
   frontend dock auto-collapse.
4. Docs: [USER-MANUAL](../USER-MANUAL.md#tour-of-the-interface),
   [MANUAL-TESTING](../MANUAL-TESTING.md), STATUS; validate with
   `bun run typecheck`, `bun run test:ts`, `bun run build`,
   `bun run test:e2e`, and `cargo clippy` / `cargo test` for R1.

## Acceptance

- A fresh profile opens centered at about 80% of the work area with
  Explorer on the left, Secondary and bottom panels collapsed, no Git icon,
  and no Git status segment.
- No shell process starts until the Terminal is first shown.
- Size, position, and maximized state survive a restart; a window restored
  onto a disconnected monitor reappears on a connected one.
- The window cannot shrink below the minimum; narrowing it collapses
  side docks before the center falls below about 420 px.

## Implementation Notes (October 13, 2026)

- **R1 dependency decision:** app-owned Rust in
  [window_geometry.rs](../../src-tauri/src/window_geometry.rs), no new
  dependency; recorded in [DEVELOPMENT-TOOLS](../DEVELOPMENT-TOOLS.md).
  Geometry lives in `window-state.json` (physical pixels) in the app config
  directory. Restore runs in `setup` while `main` is hidden; a stored
  maximized state is applied after `finish_startup_splash` shows the window,
  because maximizing a hidden window would show it early. Bounds are written
  on `CloseRequested`, so a crash keeps the previous launch's geometry.
  `tauri.conf.json` now sets 1280 × 800 centered as a fallback and a
  720 × 480 minimum.
- **R1 dock fitting:** instead of collapsing a dock outright, `WorkspaceShell`
  uses `fitSideDockWidths` to shrink Secondary, then Primary, toward their
  180 px minimum, and hides Secondary, then Primary, only when the minimums
  still leave the center under 420 px. Hiding a dock the user had just opened
  felt broken at common widths. The existing ≤ 900 px media query that hides
  both side docks is unchanged.
- **R2:** closed docks never mount their views, so collapsing the bottom panel
  by default is enough for lazy shell start; `TasksView` is unchanged.
  `` Ctrl+` `` runs the new **View: Toggle Terminal** command
  (`view.toggleTerminal`), which toggles the Terminal module and focuses
  xterm. Git stays docked right so it lands in a sensible place if re-shown.
- **Two flag fixes found on the way:** `panelStore.toggleCollapse` (`Ctrl+B`,
  `Ctrl+J`) now fully reopens a dock that the Activity Bar had hidden, and the
  Activity Bar no longer marks a module active while its dock is collapsed.
- **Existing profiles** keep their stored panel layout, Activity Bar, and
  status-bar choices; only fresh profiles and **Reset to Defaults** see the
  new defaults.

## Validation Record

Windows 11, October 13, 2026:

- `bun run typecheck` and `bun run build` pass.
- Vitest: all 774 tests pass; the only failures are the two pre-existing
  `packagedLuaStore`/`personalLuaStore` suites. Updating the default
  Activity Bar fixtures also fixed the four pre-existing
  `settingsStoreHelpers` `help` expectations.
- Rust: all 226 library tests pass, including 7 new `window_geometry` tests;
  strict Clippy (`--lib --bins -D warnings`) passes.
- Edge E2E: all 214 tests pass, plus a new narrow-window dock-fitting test.
  New coverage: lazy shell start and `` Ctrl+` `` toggle, collapsed
  Secondary and Git hidden by default. The four `lister-sections` layout
  baselines were refreshed for the wider default lister, and those captures
  now hide toasts, which overlap the lister once the bottom panel is
  collapsed.
- Not yet done: the Linux pass. The owner reported the Windows manual pass,
  including [Main Window Geometry](../MANUAL-TESTING.md#main-window-geometry),
  as passing on October 14.

## Platform Gates

- Windows: per-monitor DPI with 125% scaling; multi-monitor restore.
- Linux (Hyprland): tiled windows ignore geometry; verify floating windows
  restore and that tiling does not fight the stored size.
- macOS: no validation host; record as unverified.
