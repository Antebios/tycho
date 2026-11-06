# Tycho Agent Entry

> **Session briefing — last reviewed November 5, 2026.** Inspect `git status`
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

- **October 28–31, 2026 (Linux, Omarchy/Hyprland) — Linux regression closed:**
  every Windows-accepted item from October 6–16 is now accepted on Linux:
  - Alpha UX P0 (R1–R6, R21) and P1 (R7–R14);
  - marquee selection;
  - saved tab groups;
  - the Thumbnail view;
  - external filesystem refresh;
  - the startup splash;
  - toolbar Phase 4 release-app evidence;
  - Lua process access.

  Six Linux findings were fixed with tests:
  - the `/` root toast;
  - the missing path row at `/`;
  - Lua `ProcessRun` typed failures;
  - Omarchy's new theme location and color schema;
  - template-preview sample paths;
  - the Settings default size and toolbar-editor overflow.

  The completed group plans were retired on October 30–31 (see
  [docs/HISTORY.md](docs/HISTORY.md)). The
  [Linux Native Harness](scripts/linux-native-harness/README.md) re-runs the
  automation.
- **October 12–16, 2026 (Windows) — Alpha UX Review:** a design-only review
  produced ranked recommendations and a static render series. The owner
  adopted P0 and P1, and all fourteen groups were implemented and accepted
  on Windows, including ADR-029 (Go to Anything) and the ADR-023 R7 and
  ADR-027 Detached Launch amendments.
- **October 6–12, 2026 (Windows):** marquee selection versus file drag, saved
  tab groups acceptance, and the Thumbnail view mode.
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
- The latest recorded validation is the October 28–30 Linux regression entry
  in [docs/STATUS.md](docs/STATUS.md). These pass:
  - Rust 284/284 and solid-tree 149/149;
  - Vitest 835/835 (only the known Lua store suites fail at import);
  - TypeScript and the production build;
  - Playwright on Chromium 251/255 (only the four Edge/win32 visual
    baselines differ).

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
3. **Alpha UX P2 (decided November 5):** R20, R17, and R19 are implemented
  and await Windows manual passes. Next is the
  [Pane Action Bar](docs/PLANS/PANE-ACTION-BAR.md) (R22), from Work Order
  step 2. The [Keybinding Service](docs/PLANS/KEYBINDING-SERVICE.md) (R15)
  must not start until the owner decides ADR-030. R16 and R18 are deferred.
  New pane keyboard or path-row behavior belongs in
  `src/mainview/components/views/pane/`, not in either pane view.
4. **macOS acceptance:** the macOS columns of the open platform gates in
  [docs/HANDOFF/SESSION-RESUME.md](docs/HANDOFF/SESSION-RESUME.md) need a
  real Mac; Windows and Linux results never substitute.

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
