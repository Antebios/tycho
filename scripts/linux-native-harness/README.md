# Linux Native Harness

Optional local tooling, created for the October 28–30, 2026 Linux regression
(recorded in [STATUS](../../docs/STATUS.md); the plan is retired to Git
history). It drives the **release** Tycho binary on real WebKitGTK through
`tauri-driver`, under `xvfb-run`, with an isolated profile and a disposable
fixture tree, so your desktop and real Tycho profile are not touched. It is not
part of CI and adds no package-manifest dependencies.

## Requirements

Linux with `xvfb-run`, `WebKitWebDriver` (webkit2gtk-4.1), ImageMagick
(`magick`), Python 3, Rust, and Bun. `t10_hyprland.py` also needs a running
Hyprland session; `t12_omarchy_live.py` needs Omarchy themes in
`/usr/share/omarchy/themes`.

## Usage

```bash
scripts/linux-native-harness/setup.sh        # venv + Selenium in /tmp, tauri-driver, probe, fake `code`
bun run tauri build --no-bundle                # release binary under test
scripts/linux-native-harness/run_all.sh       # every script, fresh profile each
```

Run one script with a fresh profile:

```bash
rm -rf /tmp/tycho-linux-regression/profile
scripts/linux-native-harness/fixtures.sh
scripts/linux-native-harness/run.sh t02_ui.py
```

Each script prints `PASS`/`FAIL` lines and writes JSON and screenshots to
`/tmp/tycho-linux-regression/evidence` (override with `TYCHO_EVIDENCE`).
Override the binary with `TYCHO_APP`.

| Script | Covers |
| --- | --- |
| `t01_first_run.py` | Fresh-profile defaults, `/` root handling |
| `t02_ui.py` | Path Row, Keyboard Basics, Selection Tools, Breadcrumbs, Settings Search, Dual-Pane, Layout Popover, Go menu |
| `t03_fs_refresh.py` | External filesystem refresh (real watcher) |
| `t04_thumbnails.py` | Thumbnail view, lazy loading, slider |
| `t05_tab_groups.py` | Saved tab groups and restart persistence |
| `t06_marquee.py` | Marquee selection and internal drags |
| `t07_devtoolbar.py` | Developer Toolbar; `FAKE_CODE=1` with `/tmp/tycho-linux-regression/fakebin` first on `PATH` checks detached launch |
| `t08_toolbar_release.py` | Release-app toolbar process matrix (`capture-file`, exit, output, cancel, timeout) |
| `t09_lua.py` + `init.lua` | Personal Lua lifecycle and `tycho.process.run` contract |
| `t10_hyprland.py` | Splash event order and window geometry on a silent Hyprland special workspace |
| `t11_reduced_motion.py` | WebKitGTK reduced motion and the splash (`REDUCED=1`) |
| `t12_omarchy_live.py` | Omarchy live dark/light switching in an isolated `XDG_STATE_HOME` |
| `t13_settings_toolbar_editor.py` | Settings default size, Linux template-preview paths, Main Toolbar editor overflow |

## Notes

- WebKitWebDriver rejects element rect/click for file rows and returns empty
  `.text`; the helpers use viewport-coordinate pointer actions and
  `textContent`. Read toast and option text in one JavaScript call to avoid
  stale references.
- Omarchy sessions export `GDK_SCALE=2`; `env.sh` forces `GDK_SCALE=1` on a
  2560×1600 Xvfb screen so the window is not clamped to its 720×480 minimum.
- `t10_hyprland.py` launches copies named `tycho-lr-float`/`tycho-lr-tile`,
  adds class-matched window rules with `hyprctl eval`, and removes them with
  `hyprctl reload config-only`. It never changes the active workspace. Its
  three IPC-driven geometry assertions (minimum clamp, restore, and restore
  after a tiled session) are known false negatives: GTK reports these
  windows as maximized. A real-mouse check passed on October 30, 2026.
- Automation is not visual or assistive-technology acceptance; use the manual
  spot-checks below.

## Manual Spot-Checks

These checks need a person on the real compositor. All of them passed on
October 30, 2026; repeat the relevant ones after changes in these areas. Launch
an isolated profile with:

```bash
mkdir -p /tmp/tycho-manual && XDG_CONFIG_HOME=/tmp/tycho-manual/config \
  XDG_DATA_HOME=/tmp/tycho-manual/data XDG_CACHE_HOME=/tmp/tycho-manual/cache \
  src-tauri/target/release/tycho-tauri
```

1. **Startup splash:** `bun run tauri dev` shows the compact splash centered
   without a separate dock entry. The main window then takes focus, and the
   indicator is static when animations are off.
2. **Keys on the compositor:** `Ctrl+Space` toggles the cursor row with fcitx5
   running, and `Alt+Left/Right/Up` navigate.
3. **Marquee and drag-out:** marquee from a Size or Modified cell auto-scrolls
   smoothly past the edge. A name drag drops into another application.
4. **Window geometry:** float with `Super+T`, resize with Super + right-drag
   (Omarchy sets `resize_on_border = false`), then close and reopen. The size
   is restored, and tiled windows show no errors.
5. **Omarchy themes:** switching dark → light → dark from the Omarchy menu is
   followed live.
6. **Help link:** the Lua 5.4 reference opens in the system browser.
7. **Open in VS Code:** VS Code opens in the focused folder and survives
   Tycho's exit. Existing profiles keep their saved toolbar, so use the
   Command Palette there.
8. **Visual pass:** at native scale, check the Path Row, Manage menu, Layout
   popover, Settings, long breadcrumbs, Thumbnail view, and tab-group dialogs.
9. **Profiles:** export and import keep saved tab groups but not Lua or
   toolbar approvals. Trash and libraries refresh with `F5`.

## Findings From October 28–30, 2026

All were closed:

- `/` toast and Home bounce: fixed by `isWithinSidebarRoot`.
- Missing path row at `/`: fixed with a `root` crumb.
- Lua `ProcessRun` missing executable or invalid cwd: now a typed failure.
- Omarchy `$XDG_STATE_HOME` location and named-color schema: now supported.
- Hyprland geometry: a harness-only false negative.
- Template preview showed Windows sample paths on Linux: now
  platform-specific.
- Small fixed Settings default and toolbar-editor overflow: fixed in CSS.
