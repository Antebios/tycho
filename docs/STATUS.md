# Tycho status

Tycho is a keyboard-first file manager built with SolidJS, TypeScript,
Tailwind, Vite and Bun on Tauri 2 and Rust. This is a snapshot, not a session
log. Implementation and platform acceptance are separate.

## In progress

- [CompareCraft](PLANS/COMPARECRAFT-INTEGRATION.md) (December 29, 2026):
  ordinary builds use the released v0.7.0 embedded UI and matching Rust engine.
  Standard is recommended. Full opens a closable workbench on demand.
  Clean build, typechecks, 2 dependency, 1,073 Vitest, 50 Rust and 90 Chromium
  checks passed for that integration. Installed Omarchy checks do not close
  remaining owner, hosted build, Windows or macOS checks.
- [MVP3](MVP3/README.md): the isolated Lua host, supervisor, contribution
  broker, local packages, personal scripts and approved process execution
  are implemented. [Toolbar](PLANS/CUSTOM-APPLICATION-TOOLBAR.md) phases
  0-3 and 5 are complete; phase 4 still needs Windows release evidence.
  The macOS release gate is independent. Executable VSIX is not supported.
- [Context actions](PLANS/ACTION-PROVIDERS.md): Windows Shell and Linux
  GIO/KDE accepted. macOS Services, pins and ranking remain outstanding.

## Awaiting verification

- [Toolbar Completion and UX Polish](PLANS/TOOLBAR-CUSTOMIZATION.md#toolbar-completion-and-ux-polish):
  implementation closed for all three bars, including button sharing,
  hidden-bar shortcuts, previews and explicit test runs. [Native acceptance](MANUAL-TESTING.md#custom-application-toolbar)
  is separate; [later enhancements](ROADMAP.md#future-toolbar-enhancements) are deferred.

- [Adaptive workspace](PLANS/ADAPTIVE-DUAL-PANE-WORKSPACE.md): fitted panes,
  optional Library, selection recall, conflict review and temporary preview
  implemented. Native desktop and assistive-technology checks remain.
  Terminal pairing is unavailable without a verified two-way channel.
- [Platform handoff](HANDOFF/SESSION-RESUME.md): includes the outstanding
  Explorer Home and large-folder retests, startup splash and experimental
  copy-only macOS drag-out. Do not infer native acceptance from web tests.

## Completed and deferred

- [MVP1](MVP1/README.md) and [MVP2](MVP2/README.md) completed in July 2026.
  ADR-018 File Lister delivery is closed; enhancements need separate scope.
- [Alpha UX](PLANS/ALPHA-UX-REVIEW.md): all but R16 and R18 delivered and
  accepted on Windows and Linux. Render parity, keymaps and Pane Action Bar
  passed December 21. Keep the tracker open for those two deferrals.
- Performance hardening closed December 22 after Omarchy acceptance.
  [Regression checks](MANUAL-TESTING.md#workspace-and-workflow-checks)
  cover large listings and Libraries. The old Vitest Solid store import
  issue was resolved; use the standard test scripts.
- [Roadmap](ROADMAP.md) owns later scope. [History](HISTORY.md) explains
  where retired plans and session evidence went.
