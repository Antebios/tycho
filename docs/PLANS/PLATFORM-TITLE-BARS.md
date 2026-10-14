# Platform Title Bars

> **Workstream status:** PLANNED — NOT STARTED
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
