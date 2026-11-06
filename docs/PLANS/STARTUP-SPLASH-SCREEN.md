# Cross-Platform Startup Splash Screen

> **Workstream status:** Implementation is complete and accepted on Windows
> (August 18–25, 2026) and Linux. Linux packaged acceptance came August 31;
> the development launch and reduced motion followed October 30. **Only
> macOS remains open.** This is a focused desktop-shell startup improvement.
> It does not alter MVP3 plugin scope, file-management behavior, or
> release-version metadata.

## Goal

Show a compact, branded Tycho splash screen immediately during desktop startup,
then reveal and focus the primary window only after the SolidJS shell has drawn
its first frame. The behavior must use Tauri's portable window APIs and work on
Windows, macOS, and Linux.

## Product Contract

- The splash is the first visible Tycho window during application startup.
- It is compact, centered, undecorated, non-resizable, taskbar-hidden, and
  always-on-top while the primary window initializes.
- The splash is a static, offline HTML surface. It never waits on a CDN, the
  Solid bundle, user theme packs, or extension assets.
- It presents a Tycho-native dark surface, inline SVG diamond mark, wordmark,
  noninteractive loading status, and the display-only version placeholder
  `0.1.0-alpha-mvp2`.
- `prefers-reduced-motion: reduce` stops the loading animation while retaining
  a visible progress indication.
- Once the Solid shell has mounted and one animation frame has elapsed, the
  renderer asks Rust to show and focus the main window and close the splash.
- Rust schedules an eight-second recovery deadline at setup. It performs the
  same idempotent transition only when the renderer did not reach its first
  frame, so a renderer startup failure cannot leave the application hidden
  behind the splash indefinitely.
- A duplicate or late renderer notification is harmless: the main window is
  shown/focused again and an already-closed splash is ignored.
- Browser-mode development and existing partial Tauri test doubles remain
  functional. The renderer notifier must no-op outside Tauri and absorb an
  unavailable-command error.

## Versioning Boundary

`0.1.0-alpha-mvp2` is splash display text only. `package.json`,
`src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json` retain their current
`0.1.0` package/release version. A future GitVersion integration should replace
the one display placeholder as part of a separately scoped release-versioning
change.

## Design And Ownership

| Area | Owner | Contract |
| --- | --- | --- |
| Window declaration | `src-tauri/tauri.conf.json` | Declares hidden `main` and visible `splashscreen` windows. |
| Splash presentation | `public/splashscreen.html` | Offline, self-contained HTML/CSS/SVG with no application-bundle dependency. |
| Window transition | `src-tauri/src/lib.rs` | `finish_startup_splash` finds `main`, shows it, closes `splashscreen` when present, then focuses `main`; setup schedules its eight-second recovery deadline. |
| Renderer notification | `src/mainview/utils/startupSplash.ts` | Guards native IPC with `isTauriRuntime()`, logs a rejected transition, and does not throw into the shell. |
| Handoff timing | `WorkspaceShell.tsx` | Schedules the notification through `requestAnimationFrame`, with a one-shot 250 ms fallback for hidden renderers that suspend frames. |

The Rust command remains the only owner of native window sequencing. Frontend
code does not use window APIs directly and does not block on asynchronous
appearance or extension initialization.

## Delivery Checklist

### Implemented

- [x] Add a hidden, explicitly labelled `main` Tauri window.
- [x] Add the centered, undecorated, taskbar-hidden `splashscreen` Tauri window.
- [x] Add standalone Tycho splash HTML with inline SVG and reduced-motion
      treatment.
- [x] Add display-only `0.1.0-alpha-mvp2` placeholder.
- [x] Add the Rust `finish_startup_splash` command.
- [x] Invoke it after the first renderer animation frame, or after a one-shot
  250 ms fallback when a hidden renderer suspends animation frames.
- [x] Add focused unit coverage for non-Tauri, successful Tauri, and rejected
      command paths.
- [x] Verify Tauri configuration with a production desktop build.
- [x] Verify static splash delivery through the Vite production build.

### Remaining

- [x] Update lasting architecture, status, user-manual, and manual-testing
  documentation for the startup lifecycle.
- [x] Run strict Clippy after the implementation slice.
- [ ] Resolve or explicitly baseline the unrelated repository-wide `cargo fmt
      --check` drift; do not bulk-format unrelated Rust code for this feature.
- [ ] Perform native desktop acceptance on development and packaged macOS
  builds. Windows development/package and Linux development/package and
  reduced-motion acceptance are complete; macOS checks remain open.
- [ ] Validate one packaged artifact on every supported platform before
      claiming cross-platform launch acceptance.

## Validation Evidence

| Check | Result | Notes |
| --- | --- | --- |
| `bun run build:tauri` | Pass | Revalidated August 25; MSI and NSIS bundles produced on Windows 11 Enterprise build 26200. |
| `bun run build` | Pass | `dist/splashscreen.html` exists after the production web build. |
| `bun run test:ts -- tests/unit/startupSplash.test.ts` | Pass | 5 tests, including next-frame completion and one-shot hidden-renderer fallback. |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Pass | Native library, helper, protocol, and doc tests pass. |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | Pass | Revalidated August 25 on Windows. |
| `cargo fmt --manifest-path src-tauri/Cargo.toml --check` | Blocked | Fails on pre-existing formatting drift in unrelated Rust modules. |
| `bunx playwright test tests/e2e/lister-sections.spec.ts --project=edge --workers=1` | Pass | 36/36 on August 25. Tree mode passes through the consolidated control; reviewed Clean and Section Focus Windows baselines were refreshed. |
| `bunx playwright test --project=edge --workers=4` | Pass | 153/153 on August 25 after two stale Tree interactions and one ambiguous GIO submenu locator were corrected. |
| `git diff --check` | Pass | No whitespace errors in the implementation or documentation changes. |
| Windows development launch | Pass | Accepted August 18: splash appeared first, focus transferred to `main`, and the splash closed cleanly. |
| Windows packaged launch | Pass | Accepted August 25: splash presentation, focus transfer, taskbar behavior, and reduced motion behaved correctly. |
| Windows manual checklist reconfirmation | Pass | Owner reported all Startup Splash Screen checklist items passed November 6, 2026; Windows is closed. Build mode and display scale were not specified in this report. macOS remains open. |
| Linux packaged launch | Pass | Rebuilt AppImage accepted August 31 on Omarchy/Hyprland 0.56.2 at 1.6 scale; event order and monitor video captured the painted splash closing before the mapped main window received focus. |

## Manual Acceptance Matrix

> These checks open visible native windows. Announce the test beforehand and
> obtain the tester's observation rather than treating a launched process as
> acceptance.

Run against a fresh launch in development and against a packaged artifact on
each platform.

| Check | Windows | macOS | Linux |
| --- | --- | --- | --- |
| Splash is the first visible window | [x] Dev + package | [ ] | [x] Package |
| Splash has no taskbar/dock entry | [x] | [ ] | [x] Package |
| Splash is centered, undecorated, and non-resizable | [x] | [ ] | [x] Package |
| Main window appears and receives focus after shell paint | [x] Dev + package | [ ] | [x] Package |
| Splash closes once and does not remain behind the main window | [x] Dev + package | [ ] | [x] Package |
| Reduced-motion preference stops the loading motion | [x] | [ ] | [x] October 30 |
| Packaged artifact repeats the same behavior | [x] | [ ] | [x] |

The first packaged Linux run exposed an eight-second transition: WebKitGTK
suspended `requestAnimationFrame` while the primary webview was hidden, so
Rust's recovery deadline completed startup. The renderer now keeps the
frame-preferred path and adds a one-shot 250 ms fallback. After rebuilding,
the packaged lifecycle completed in about 1.5 seconds; the eight-second Rust
deadline remains the final recovery path.

## Resuming This Work

1. Read this plan, `docs/HANDOFF/SESSION-RESUME.md`, and the current working
   tree before editing.
2. Run the focused unit test, Rust tests, and production desktop build from the
   validation table to establish the local baseline.
3. Complete the manual matrix only after announcing that visible splash and app
   windows will appear. Record platform, package/dev mode, display scale, and
   any visual or focus defect.
4. If acceptance finds a platform-specific issue, keep the repair within the
   Rust window boundary or static splash CSS. Do not introduce a platform-only
   runtime dependency without an explicit decision.
5. After all acceptance passes, update the delivery checklist, architecture and
   status records, plus this handoff reference; then remove this workstream
   from the active-resume section.

## Scope Boundaries

Included: initial-launch splash behavior, static asset, portable Tauri window
coordination, display-only version placeholder, focused tests, and manual
cross-platform acceptance.

Excluded: GitVersion setup, changing package/release versions, startup progress
telemetry, actual initialization-progress reporting, per-theme splash variants,
or platform-specific native artwork/APIs.
