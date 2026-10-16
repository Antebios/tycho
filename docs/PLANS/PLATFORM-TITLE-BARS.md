# Platform Title Bars

> **Workstream status:** IMPLEMENTED — LINUX AND macOS ACCEPTANCE PENDING
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R14 (finding F10). Seventh P1 group. ARCHITECTURE update; no ADR change.
> The owner chose to implement both parts; **macOS stays unverified** until
> a real Mac is available.

## Scope

- **Linux:** **Window controls: Auto / Show / Hide** setting. Auto hides the
  custom minimize, maximize, and close buttons on tiling compositors, detected
  in Rust from `HYPRLAND_INSTANCE_SIGNATURE`, `SWAYSOCK`, and
  `XDG_CURRENT_DESKTOP`, and shows them elsewhere.
- **macOS:** an overlay title bar (`titleBarStyle: "Overlay"`,
  `hiddenTitle`) in a macOS-only Tauri config so native traffic lights
  appear on the left; Tycho's custom controls are hidden and the title bar
  leaves room for the lights. Marked experimental in docs until a real-Mac
  pass.
- **Windows:** unchanged.

## Work Order

1. Rust platform/compositor detection command with tests.
2. Setting, WindowControls behavior, and title-bar layout.
3. `tauri.macos.conf.json` overlay title bar; documentation of the gate.
4. E2E for the setting (mocked platform); USER-MANUAL; ARCHITECTURE; STATUS.

## Acceptance

- On Hyprland, Auto hides the controls; Show and Hide override it.
- macOS behavior is documented as unverified and gated in SESSION-RESUME.

## Implementation Notes (October 16, 2026)

- Rust command `get_window_platform_info` reports the target OS and detects
  Hyprland/Sway from their environment markers and `XDG_CURRENT_DESKTOP`.
- **Settings → Main Toolbar → Window controls** is available on Linux and
  stores Auto/Show/Hide in the profile settings snapshot (schema v23). Auto
  hides the custom controls on detected Hyprland or Sway and shows them on
  other desktops. Windows keeps its existing custom controls.
- `tauri.macos.conf.json` enables decorations with an Overlay title bar and
  hidden native title. Tycho hides its custom controls and offsets header
  content to leave the native traffic-light area clear. This remains
  experimental until tested on a real Mac. Because Tauri merges window arrays
  by replacing them, the macOS config explicitly retains both the main and
  undecorated splash window definitions.
- Automated validation: `bun run typecheck`, production build, 59 focused
  unit tests, 43 Edge tests in `lister-sections.spec.ts`, two Rust detector
  tests, both Tauri JSON configs parsing, and `git diff --check` pass.

## Linux Manual Acceptance

- [ ] On Hyprland and Sway, Auto hides the custom minimize/maximize/close
      buttons. Confirm the window remains manageable using compositor
      shortcuts and normal window interactions.
- [ ] On a non-tiling desktop, Auto shows the custom controls.
- [ ] On both kinds of desktop, Show and Hide override Auto and persist after
      restarting Tycho.
- [ ] Windows still shows its custom controls and has no Linux-only setting.

## macOS Manual Acceptance (real Mac required)

- [ ] Confirm native traffic lights display at the left of the title bar and
      do not overlap Tycho's menu or controls.
- [ ] Confirm the custom window controls are absent and window dragging,
      maximize/zoom, and resize behavior are usable.
- [ ] Validate startup splash and main-window title-bar behavior in both
      development and packaged builds.
