# Configurable Application Toolbar

> **Workstream status:** SELECTED MVP3 PROVING SURFACE — PHASE 4 IN PROGRESS
>
> **Linux (October 30, 2026):** the release-app matrix (14/14) and Lua
> process access (21/21) are accepted; the latter came after the
> typed-failure fix. Windows argv/cwd observation and the macOS release gate
> remain. See the [release checks](../MANUAL-TESTING.md#custom-application-toolbar).
>
> ADR-026 selects Lua as Tycho's native customization language. The isolated
> runtime proof, lazy supervisor, capability/contribution contract foundation,
> toolbar schema/template grammar, and profile-owned recursive editor are
> implemented; production executable actions now use the Rust-owned template,
> trust, and process boundary. Phase 5 completes personal `init.lua` and local
> packaged-plugin loading, invocation, revocation, and enablement. Versioned
> `tycho.commands.register` and command-linked `tycho.toolbar.register` APIs
> are brokered; predicates and a strict local packaged-plugin lifecycle are
> implemented, including folder import and Settings enablement. A bounded
> proactive helper-health check revokes stale contributions. Personal `init.lua`
> supports the narrowly scoped invocation-only `tycho.ui.notify(message,
> level?)` capability, which returns bounded typed effects for Rust to validate
> and render through the app toast queue. Personal Lua and explicitly opted-in
> packages may use synchronous `tycho.process.run` only after local exact-set
> approval; Rust owns validation, containment, limits, cancellation, and typed
> results. Filesystem, clipboard, and network namespaces remain future work.

## Follow-up: Toolbar Customization

The [Toolbar Completion and UX Polish milestone](TOOLBAR-CUSTOMIZATION.md#toolbar-completion-and-ux-polish)
closes implementation for the current feature, not native release acceptance.
The [manual checklist](../MANUAL-TESTING.md#custom-application-toolbar) tracks
the remaining desktop checks.

The [toolbar customization plan](TOOLBAR-CUSTOMIZATION.md) covers button
editing, shared Settings, and drag-and-drop across the Main toolbar,
Workspace row, and Pane Action Bar. It does not replace the Phase 4
release checks below. ADR-027 now covers the Workspace row, gesture-specific
approval and separate saves for linked personal scripts.

## Delivery Status

| Phase | Status | Current Evidence / Next Gate |
| --- | --- | --- |
| 0. Contract And Risk Spikes | ✅ Complete | Lua host, supervisor, contracts, schema/grammar, single-toolbar migration decision, process fidelity probe, and ADR-027 are complete |
| 1. Configuration Model And Editor | ✅ Complete | Schema-v1 normalization, legacy migration, immutable tree edits, profile persistence, validation/preview, and the Settings editor pass focused unit and Edge acceptance |
| 2. Toolbar And Menu Rendering | ✅ Complete | Recursive app-owned menus, command routing, keyboard/focus behavior, disabled reasons, and measured overflow pass focused Edge acceptance |
| 3. Native Executable Actions | ✅ Complete | Rust expands templates, validates paths and local approvals, selects the current-platform mapping, and owns contained direct launch, cancellation, timeout, and bounded output |
| 4. Persistence And Hardening | In progress | Linux release-app matrix and Windows Narrator passed. Windows release-app and visual checks remain. macOS is a separate release gate. |
| 5. Lua Contributions | ✅ Complete | Personal and local packaged Lua commands load through the isolated host, contribute through the broker, invoke through opaque callbacks, and revoke immediately on disable, removal, or helper failure. Capability-gated predicates, personal notifications, and selection snapshots remain bounded. Protocol v2 provides synchronous `ProcessRun` for personal Lua and explicitly opted-in packages after local exact-set approval; Rust owns direct launch, minimal environment, budgets, bounded output, cancellation, typed results, and no-replay failure handling. |

### Phase 4: Persistence And Hardening

- [x] Complete persistence acceptance. Unit and Edge coverage verifies
  schema-v1 restart restoration, profile switching isolation, profile
  export/import round-tripping, malformed recursive-data recovery, preservation
  of unknown command/plugin targets and cross-platform executable mappings, and
  removal of imported executable-approval fields. Edge coverage also verifies
  the visible unavailable state for a missing current-platform executable mapping.
- [ ] Complete accessibility, narrow-layout, large-toolbar, and performance
  acceptance. Deterministic Edge coverage verifies nested keyboard traversal,
  focus return, measured overflow at a narrow viewport, and containment plus
  final-item access at the 256-item boundary. It now asserts all three menu
  depths, semantic expansion/disabled state, separator behavior, and records
  five non-gating overflow latency samples plus a trace. Windows Narrator has
  passed; finish trace/layout inspection and record its platform metadata.
- [ ] Validate Windows and Linux release-app argument/path behavior, failure,
  timeout, cancellation, and descendant cleanup with disposable helpers.
  **Phase 4 must not be marked complete until both native matrices pass.**
  Real-Mac helper and VoiceOver acceptance remains a separate blocking MVP3
  macOS release gate under ADR-027, not a Phase 4 checkbox.

Linux passed the release-app and Lua matrices. Finish Windows capture-file
observation (argv, cwd and list), narrow layout and 256-item trace review.
Use the [toolbar checks](../MANUAL-TESTING.md#custom-application-toolbar)
and [Lua checks](../MANUAL-TESTING.md#lua-contributions-and-process-access).
Keep the real-Mac gate in [the roadmap](../ROADMAP.md) separate.

Recommended first validation after each narrow change:

```bash
bun run typecheck
bun run test:ts
bunx playwright test tests/e2e/menu-palette-toolbar.spec.ts --project=edge
cargo test --manifest-path src-tauri/Cargo.toml toolbar
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
bun run build
git diff --check
```

Native UI acceptance requires the advance-notice protocol in
`docs/AGENTS/CODING-GUARDRAILS.md`; routine persistence and rendering checks
should remain headless.

## Acceptance Outline

- Users can construct, reorder, duplicate, and remove buttons, dropdowns,
  nested submenus, and separators without corrupting the toolbar tree.
- A configured icon and label render consistently, with a clear fallback when
  the icon is unavailable.
- Tycho command actions preserve registry enablement and focused-pane routing.
- Executable actions preserve argument boundaries for spaces, Unicode, quotes,
  and multiple selected paths on every supported platform.
- Template preview matches invocation, including list expansion and missing
  values.
- Missing executables and invalid working directories disable or fail the
  action without freezing the shell.
- Keyboard users can enter, traverse, invoke, and dismiss every dropdown level;
  focus returns to the invoking button.
- Narrow toolbars use overflow without overlap, clipped labels, or changing
  fixed pointer-target dimensions.
- Configuration survives restart, profile switching, and profile export/import;
  malformed recursive data falls back safely.
- Imported configurations cannot introduce implicit shell execution, remote
  icons, native modules, or scripting capabilities.

## Explicit Non-Goals For The First Delivery

- Replacing Tycho's File/Edit/View menu bar.
- Executing arbitrary shell command strings or pipelines.
- Downloading executables, scripts, or icons.
- Extracting icons from executable files.
- Recording keyboard/mouse macros.
- In-process Lua or downloaded native Lua modules.
- Arbitrary shell command strings, pipelines, redirects, or aliases. Lua process
  actions use `tycho.process.run({ executable, args, cwd })` through Rust.
- Broad or untested Open VSX runtime compatibility.
