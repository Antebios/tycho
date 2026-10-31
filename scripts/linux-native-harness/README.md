# Linux Native Harness

Optional local tooling for the [Linux Regression](../../docs/PLANS/LINUX-REGRESSION.md)
work effort. It drives the **release** Tycho binary on real WebKitGTK through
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
  windows as maximized. A real-mouse check passed on October 30, 2026
  (Finding 5 in the plan).
- Automation is not visual or assistive-technology acceptance; see the Manual
  Packet in the work-effort plan.
