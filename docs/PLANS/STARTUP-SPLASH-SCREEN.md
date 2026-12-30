# Cross-Platform Startup Splash Screen

> **Workstream status:** Implementation is complete and accepted on Windows
> (August 18–25, 2026) and Linux. Linux packaged acceptance came August 31;
> the development launch and reduced motion followed October 30. **Only
> macOS remains open.** This is a focused desktop-shell startup improvement.
> It does not alter MVP3 plugin scope, file-management behavior, or
> release-version metadata.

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

## Outstanding checks

- [ ] Resolve or explicitly baseline the unrelated repository-wide `cargo fmt
      --check` drift; do not bulk-format unrelated Rust code for this feature.
- [ ] Perform native desktop acceptance on development and packaged macOS
  builds. Windows development/package and Linux development/package and
  reduced-motion acceptance are complete; macOS checks remain open.
- [ ] Validate one packaged artifact on every supported platform before
      claiming cross-platform launch acceptance.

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

Record macOS version, scale, package/dev mode, observed focus and motion in
the [regression guide](../MANUAL-TESTING.md#startup-splash-screen). Announce
visible windows first. Do not infer a pass from process launch.
