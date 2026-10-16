# Platform Title Bars

> **Workstream status:** COMPLETE — ACCEPTED OCTOBER 16, 2026
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R14 (finding F10). Seventh P1 group. ARCHITECTURE update; no ADR change.
> The owner accepted the Linux and macOS platform behavior on October 16,
> 2026.

## Scope

- **Linux:** **Window controls: Auto / Show / Hide** setting. Auto hides the
  custom minimize, maximize, and close buttons on tiling compositors, detected
  in Rust from `HYPRLAND_INSTANCE_SIGNATURE`, `SWAYSOCK`, and
  `XDG_CURRENT_DESKTOP`, and shows them elsewhere.
- **macOS:** an overlay title bar (`titleBarStyle: "Overlay"`,
  `hiddenTitle`) in a macOS-only Tauri config so native traffic lights
  appear on the left; Tycho's custom controls are hidden and the title bar
  leaves room for the lights.
- **Windows:** unchanged.

## Work Order

1. Rust platform/compositor detection command with tests.
2. Setting, WindowControls behavior, and title-bar layout.
3. `tauri.macos.conf.json` overlay title bar; documentation of the gate.
4. E2E for the setting (mocked platform); USER-MANUAL; ARCHITECTURE; STATUS.

## Acceptance

- On Hyprland, Auto hides the controls; Show and Hide override it.
- macOS native traffic lights, overlay layout, and splash/main-window
  behavior pass on a real Mac.
- Windows retains its existing custom controls.

## Implementation Notes (October 16, 2026)

- Rust command `get_window_platform_info` reports the target OS and detects
  Hyprland/Sway from their environment markers and `XDG_CURRENT_DESKTOP`.
- **Settings → Main Toolbar → Window controls** is available on Linux and
  stores Auto/Show/Hide in the profile settings snapshot (schema v23). Auto
  hides the custom controls on detected Hyprland or Sway and shows them on
  other desktops. Windows keeps its existing custom controls.
- `tauri.macos.conf.json` enables decorations with an Overlay title bar and
  hidden native title. Tycho hides its custom controls and offsets header
  content to leave the native traffic-light area clear. The macOS config
  retains both the main and undecorated splash window definitions because
  Tauri merges window arrays by replacing them.
- Automated validation: `bun run typecheck`, production build, 59 focused
  unit tests, 43 Edge tests in `lister-sections.spec.ts`, two Rust detector
  tests, both Tauri JSON configs parsing, and `git diff --check` pass.
- Manual acceptance: owner-confirmed pass on Windows, Linux/Hyprland, and
  macOS, October 16, 2026. R14 is closed.

## Linux Manual Acceptance — Passed October 16, 2026

- [x] On Hyprland and Sway, Auto hides the custom minimize/maximize/close
      buttons. Confirm the window remains manageable using compositor
      shortcuts and normal window interactions.
- [x] On a non-tiling desktop, Auto shows the custom controls.
- [x] On both kinds of desktop, Show and Hide override Auto and persist after
      restarting Tycho.
- [x] Windows still shows its custom controls and has no Linux-only setting.

## macOS Manual Acceptance — Passed October 16, 2026

- [x] Confirm native traffic lights display at the left of the title bar and
      do not overlap Tycho's menu or controls.
- [x] Confirm the custom window controls are absent and window dragging,
      maximize/zoom, and resize behavior are usable.
- [x] Validate startup splash and main-window title-bar behavior in both
      development and packaged builds.
