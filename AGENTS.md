# Tycho Agent Entry

> **Session briefing — last reviewed October 14, 2026.** Inspect `git status`
> and preserve the existing working tree before editing or restoring docs.
> This file is a concise entry point, not a competing source of truth; confirm
> current details in [docs/STATUS.md](docs/STATUS.md) and
> [docs/ROADMAP.md](docs/ROADMAP.md). The owner reviews, commits, and pushes;
> agents never commit, push, or discard changes.

## Project Context

Tycho is a cross-platform, keyboard-first file manager for power users. Its
core stack is Tauri 2 and Rust for native services, with SolidJS, TypeScript,
Vite, Bun, and Tailwind CSS for the desktop UI. Keep native capability behind
small, typed Tauri IPC boundaries; keep frontend state in explicit Solid
signals and stores.

MVP1 and **MVP2: Base File Manager Hardening** are complete. MVP3's Lua-first
extension foundation is selected under ADR-026. The isolated `tycho-lua-host`
Phase 0 proof, lazy Rust supervisor, and typed capability/contribution contract
foundation are implemented. Toolbar Phases 1 through 3 now provide schema-v1
configuration, recursive rendering, and Rust-owned native executable actions;
ADR-027 owns coexistence, process, and trust decisions. Capability enforcement,
contribution brokering, plugin loading, and Phase 4 cross-platform hardening remain. Keep
executable-extension work inside that selected scope and do not expose
privileged APIs before their Rust-owned boundaries exist.

## Work Completed Recently

- **October 28, 2026 (Linux, Omarchy/Hyprland) — Linux regression:** the
  automated and unattended native phases of
  [Linux Regression](docs/PLANS/LINUX-REGRESSION.md) are done. Four Linux
  defects were fixed with tests:
  - the `/` root toast;
  - the missing path row at `/`;
  - Lua `ProcessRun` typed failures;
  - Omarchy's new theme location and color schema.

  All nine owner manual items passed October 30, which closes the effort;
  the Marquee Selection and Path Row plans were retired. The [Linux Native Harness](scripts/linux-native-harness/README.md)
  re-runs the automation.

- **Latest sessions (October 13–14, 2026; Windows) — Alpha UX P0 done on
  Windows:** every P0 recommendation of the
  [Alpha UX Review](docs/PLANS/ALPHA-UX-REVIEW.md) is implemented and passed
  the owner's Windows manual testing: Path Row And Manage Menu, First-Run
  Defaults (window geometry, VS Code docking, Git hidden), Keyboard Basics
  (including the Tree view cursor), and Menu Availability And Go. Only Linux
  verification remains.
- **October 14, 2026 (Windows) — Alpha UX P1 started:** R7–R14 adopted
  with one plan per group under `docs/PLANS/`. The first,
  [Selection Tools](docs/PLANS/SELECTION-TOOLS.md) (R12), is done on
  Windows, and [Settings Search](docs/PLANS/SETTINGS-SEARCH.md) (R13) was
  accepted on Windows October 15; the latest validation is all 231 Edge E2E
  tests.
- **October 16, 2026 (Windows) — R7 Layout Popover implementation started:**
  ADR-023 is amended; the workspace toolbar row is hidden for fresh profiles,
  its controls are reachable from Layout and View, the main toolbar has a
  Single/Vertical/Horizontal split control and optional title-bar placement,
  and `Ctrl+Alt+B` toggles Secondary. Typecheck, production build, and all 248
  Edge E2E tests pass; all 810 runnable unit tests pass (the two known Lua
  store suites still fail before running tests). Windows manual acceptance
  and Linux verification remain.
- **October 12, 2026 (Windows) — Alpha UX Review:** a design-only review of
  the shell and File Lister with ranked recommendations and a static render
  series.
- **October 6–12, 2026 (Windows):** marquee selection versus file drag
  (Windows accepted, Linux pending), saved tab groups acceptance, and the
  Thumbnail view mode. Their Linux and macOS passes are listed in the session
  resume guide's open platform gates.
- **September documentation consolidation (committed):** stale reports,
  ledgers, session snapshots, and completed plans were retired to Git history;
  do not restore retired files unless they become maintained sources of truth
  again.
- All 11 MVP2 phases are complete, including batch/multi-rename, customizable
  Open With, settings-driven main-toolbar customization, accessibility, final
  polish, and regression validation.
- The declarative theme-extension workstream is complete. Tycho can install,
  list, and remove supported VS Code-compatible **color, file-icon, and
  product-icon themes** from a local `.vsix` or opt-in Open VSX browser.
  Rust owns archive validation, storage, and network access; extension code is
  never executed. This is not the future MVP3 plugin runtime.
- Theme support includes built-in themes, System mode, local data-only theme
  packs, and read-only Omarchy synchronization on Linux. Appearance and
  complete settings snapshots persist per workspace profile.
- The latest recorded validation is the October 15 Settings Search entry in
  [docs/STATUS.md](docs/STATUS.md): all 231 Edge E2E tests, 798 unit tests
  (only the known Lua store suites fail), and the production build pass.
  The September 11 baseline recorded 703 frontend unit tests, 149
  `solid-tree` tests, 201 Rust tests, and 172 Edge E2E tests.

Use [docs/HANDOFF/SESSION-RESUME.md](docs/HANDOFF/SESSION-RESUME.md) for the
current handoff and surviving constraints, [docs/HISTORY.md](docs/HISTORY.md)
for the retirement policy, and Git history for removed implementation or
debugging detail.

## Deferred And Future Work

1. Continue the selected MVP3 Lua foundation with Phase 4 toolbar persistence
  and cross-platform hardening. Future File Lister enhancements
  are a separate workstream and do not reopen ADR-018.
2. **Platform follow-up:** validate the experimental copy-only AppKit external
  drag-out bridge on a real Mac (Finder, desktop, editor, edge/Alt handoff,
  multi-file drag, and cancellation) before describing it as supported.
  Windows OLE drag-out is established; Linux GTK/Wayland has passed manual
  Omarchy/Hyprland validation.
3. **Linux acceptance backlog:** on the Omarchy/Hyprland computer, run the
  ordered
  [Next Linux Session](docs/HANDOFF/SESSION-RESUME.md#next-linux-session)
  checklist.
4. **Alpha UX Review:** the P0 work effort (R1–R6, R21, four group plans
  under `docs/PLANS/`) is done on Windows as of October 14; only the Linux
  passes remain. P1 (R7–R14) is adopted and in progress in the owner's
  order: R12, R13, R11, R10 and R9 (done on Windows) → R7 (in progress) →
  R14 → R8; R7's ADR-023 amendment is written and R8 needs a new ADR first.
  P2 items still await the owner's
  decisions; do not implement them incidentally.

Do not pull deferred MVP3–MVP5 work into these items. Consult
[docs/ROADMAP.md](docs/ROADMAP.md) and Git history when older context is needed.

## Start-of-Session Checklist

For every non-trivial task, read these in order:

1. [docs/STATUS.md](docs/STATUS.md)
2. [docs/AGENTS/PROJECT-SUMMARY.md](docs/AGENTS/PROJECT-SUMMARY.md)
3. [docs/AGENTS/CURRENT-STATE.md](docs/AGENTS/CURRENT-STATE.md)
4. [docs/AGENTS/CODING-GUARDRAILS.md](docs/AGENTS/CODING-GUARDRAILS.md)
5. [docs/AGENTS/WORKFLOW.md](docs/AGENTS/WORKFLOW.md)
6. [docs/HANDOFF/SESSION-RESUME.md](docs/HANDOFF/SESSION-RESUME.md)
7. The relevant milestone document — normally [docs/MVP2/README.md](docs/MVP2/README.md).

Then consult the applicable source of truth:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for ownership and IPC design
- [docs/DECISIONS.md](docs/DECISIONS.md) for established decisions and ADRs
- [docs/DEVELOPMENT-TOOLS.md](docs/DEVELOPMENT-TOOLS.md) before dependencies or toolchain changes
- [docs/THEMING.md](docs/THEMING.md) for appearance, theme packs, or declarative extensions
- [docs/HISTORY.md](docs/HISTORY.md) before restoring retired documentation
- [docs/ROADMAP.md](docs/ROADMAP.md) for milestone boundaries and deferrals

## Non-Negotiable Guardrails

- Keep changes small, scoped, and reviewable; update the relevant shared
  documentation whenever behavior, scope, architecture, or workflow changes.
- Use Tailwind and app-owned controls by default. Do not add a large UI
  framework; consider `kobalte` only for a concrete accessible-primitive need.
- Validate and sanitize every filesystem path at Rust command boundaries; do
  not use panic-based command control flow. On Windows, remove `\\?\` verbatim
  prefixes before a canonicalized path reaches shell, OS, clipboard, or drag
  APIs.
- Do not add module-level `@tauri-apps/api` imports other than `core` to
  components that render in web-mode tests. Use a lazy, runtime-guarded import
  with error handling instead.
- Preserve the declarative extension security boundary: no extension
  JavaScript, native code, webviews, arbitrary redirects, or TLS bypass.
- Never discard, reset, or overwrite unrelated working-tree changes, and never
  commit or push; the owner reviews, commits, and pushes before switching
  computers.

Project-specific instruction files must remain thin adapters to the shared
markdown documentation above, rather than separate sources of truth.
