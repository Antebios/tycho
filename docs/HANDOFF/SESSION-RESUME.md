# Session handoff

Choose the row relevant to the task. [Status](../STATUS.md) owns current
delivery; the linked checks own evidence. Record platform, build, settings,
observation and failures before closing a gate. Never infer a pass from a
different OS, browser fixture or successful launch.

## Open platform gates

| Work | Outstanding action |
| --- | --- |
| [CompareCraft](../PLANS/COMPARECRAFT-INTEGRATION.md#manual-acceptance) | Complete reports/snapshots, desktop editing, selective save/quit and versioned-build owner checks. Verify hosted artifacts on Linux, Windows and macOS, including window handoff. Preserve unchecked items until their full gates pass. |
| [Adaptive workspace](../MANUAL-TESTING.md#adaptive-workspace-acceptance) | Check Windows scaling, real Omarchy, conventional Linux and macOS; include keyboard, pointer, themes, narrow layout and assistive technology. Do not send commands into the shell to emulate pairing. |
| [Explorer](../MANUAL-TESTING.md#explorer-following) | Windows Libraries breadcrumb retest passed November 8. Separately verify the December Home fix on native Linux: wait for real Home, navigate quickly and check for stale children. The earlier WebKit watchdog abort had no established cause. |
| [Large folders](../MANUAL-TESTING.md#workspace-and-workflow-checks) | Omarchy startup passed. Retest Windows and macOS; use an isolated profile, not the original Windows Temp tab that stalled restoring 10,553 entries. Test fresh launch and restore separately. |
| [Toolbar phase 4](../MANUAL-TESTING.md#custom-application-toolbar) | Windows Narrator passed. Inspect narrow and 256-item layouts and trace, finish `capture-file` argv/cwd/list observation and release helper checks. Linux release matrix passed October 30. |
| [Lua process access](../MANUAL-TESTING.md#platform-evidence) | Linux passed October 30. Repeat on Windows and macOS. Verify arguments, failures, timeout, cancellation and child cleanup. |
| [MVP3 macOS release](../ROADMAP.md#blocking-macos-release-acceptance-adr-027-september-28-2026) | Real Mac helper, detached pane actions and VoiceOver required independently of phase 4. |
| [Startup splash](../PLANS/STARTUP-SPLASH-SCREEN.md) | Windows and Linux passed. Check development and packaged builds, motion, focus and timeout recovery on macOS. |
| [Drag-out](../manual/09-drag-and-drop.md#out-to-other-applications) | Windows OLE and Linux GTK/Wayland passed. On a real Mac test Finder, desktop, editor, edge/Alt handoff, multiple files and cancellation before claiming support. |
| Other platform checks | macOS: Alpha UX, marquee, saved tab groups and thumbnails not established by Windows/Linux passes. Title bars passed separately. Curated Help link not manually exercised on Windows/macOS. |
| [Context actions](../PLANS/ACTION-PROVIDERS.md) | macOS Services is unimplemented, not just awaiting testing. Do not reopen accepted Windows and Linux work. |

## Validation cautions

- Use [the Linux harness](../../scripts/linux-native-harness/README.md)
  for repeatable checks. Do not nest `dbus-run-session` on a live Hyprland
  desktop for screenshots; test portals crashed on shutdown.
- Refresh Edge/win32 visual baselines only on Windows after review. Check
  the four previously reported differences there; never substitute Linux captures.
- Follow the [desktop protocol](../AGENTS/CODING-GUARDRAILS.md#interactive-desktop-validation).
  Use a fresh owner-approved run before reopening visible native tests.
- If revisiting historic lint/format or flaky tests, reproduce against the
  current tree before treating them as a known failure. Do not reformat
  unrelated code.
