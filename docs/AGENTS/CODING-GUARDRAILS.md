# Coding Guardrails

## Architecture

1. Keep Rust IPC command boundaries explicit and minimal.
2. Keep frontend state predictable with Solid signals and stores.
3. Prefer small composable UI components.
4. Favor incremental, reviewable changes over broad rewrites.
5. Put shared pane keyboard and path-row behavior in
   `src/mainview/components/views/pane/`, not either pane view.
6. Keep theme extensions data-only. Preserve archive, path, SVG, size,
   registry, redirect and TLS checks. Lua is separate: use ADR-026/027's
   Rust-owned grants and broker; no incidental `tycho.*` APIs or raw IPC.

## Rust And Tauri

- Add native capabilities through focused `#[tauri::command]` functions
- Return structured results where practical
- Validate and sanitize filesystem paths before access
- Avoid panic-based control flow in command paths
- On Windows, never hand a path returned by `canonicalize()` straight to a
  shell, an OS API, or a clipboard/drag payload. It carries a `\\?\` verbatim
  prefix that most consumers reject. Strip it first — see
  `strip_verbatim_prefix` in `src-tauri/src/external_drag.rs`. This has
  already broken trash-restore and native drag-out.

## SolidJS And Styling

- Keep reactive ownership local and explicit
- Use strict TypeScript types at UI and IPC boundaries
- Use Tailwind CSS as the default styling system
- Avoid introducing a large component framework
- If reusable primitives become necessary, prefer `kobalte` plus Tycho-owned wrappers

## Testing

- Playwright runs against a single project named `edge`
  (`bunx playwright test --project=edge --workers=4`). There is no Chromium
  project despite what `test:e2e:install` currently installs.
- Do not add a module-level import from a `@tauri-apps/api` entry point other
  than `core` into a component that renders in web mode. The E2E specs stub
  `window.__TAURI_INTERNALS__` with `invoke` only and no `metadata`, so those
  modules throw during evaluation, kill the component at init, and cascade
  into unrelated-looking suite-wide failures. Import them lazily inside a
  runtime guard and wrap the call in `try/catch`.

### Interactive Desktop Validation

- Agents working in this workspace may operate the desktop for implementation
  and validation. Before launching a visible native window, popup, menu, or
  dialog, state what will appear and the intended interaction.
- When validation needs the user to make a choice, click, or provide
  environment-specific evidence, ask for the exact action and wait for the
  result. Do not treat an unobserved popup as accepted.
- Prefer headless tests for routine regression. Use interactive validation for
  native integrations, platform rendering, and workflows that automated tests
  cannot observe. Record accepted manual results in the maintained plan or
  manual-testing guide.

## Documentation

- When behavior changes, update the corresponding markdown in `docs/`
- Update the relevant [manual topic](../manual/index.md) for user-visible workflow
  changes, and [../MANUAL-TESTING.md](../MANUAL-TESTING.md) when manual
  acceptance remains necessary.
- When code and docs diverge, resolve the mismatch rather than silently relying on one side
- Keep agent-specific files as thin adapters to shared markdown sources
