# Configurable Application Toolbar

> **Workstream status:** SELECTED MVP3 PROVING SURFACE — PHASE 4 IN PROGRESS
>
> **Linux (October 30, 2026):** the release-app matrix (14/14) and Lua
> process access (21/21) are accepted; the latter came after the
> typed-failure fix. Windows argv/cwd observation and the macOS release gate
> remain. See the Linux regression entry in [STATUS](../STATUS.md).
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

## Goal

Allow power users to build profile-owned application toolbars from custom
buttons, dropdowns, nested menus, and separators. An action can invoke an
existing Tycho command, launch an explicitly configured executable with typed
context variables, or invoke a command contributed by Lua or a compatible
extension. Non-coders retain a declarative editor; Lua is the advanced dynamic
layer behind the same normalized contribution model.

## Product Contract

### Toolbar Structure

- Users can add, remove, duplicate, rename, reorder, enable, and disable toolbar
  items and groups.
- Item kinds are command button, dropdown, submenu, and separator.
- Dropdowns and submenus contain the same item kinds, allowing multi-level
  menus. Schema version 1 permits at most three menu levels and 256 total items;
  recursive values cannot encode cycles, and validation rejects excessive depth.
- Buttons support icon-only and icon-with-label presentation. Narrow layouts
  move lower-priority items into an accessible overflow menu rather than
  shrinking pointer targets or clipping labels.
- Configuration is stored per workspace profile and participates in the
  existing profile export/import path.
- Tycho retains one application-level main toolbar. Phase 1 migrates the
  existing flat command configuration into schema-v1 command buttons before
  the recursive editor or renderer takes ownership; no parallel toolbar row is
  introduced.

### Action Targets

A button or menu item can target one of these typed action kinds:

1. **Tycho command:** Execute a command registered in the central command
   registry by stable command ID.
2. **Executable:** Launch an explicitly selected executable with a structured
   argument array and optional working-directory template.
3. **Plugin command:** Invoke a command registered through the MVP3 contribution
  broker by Lua or a compatible extension. Loaded personal Lua commands are
  selectable in the editor; unknown command IDs remain preserved for portable
  imported configurations and stay unavailable until their provider loads.

Executable configuration must use the native file picker and support
platform-specific overrides when a profile moves between Windows, Linux, and
macOS. Executable discovery through `PATH`, shell aliases, and command-string
parsing are separate decisions.

### Icons

- Users can choose app-owned product icons and compatible Codicons.
- The toolbar editor may expose the active product theme's compatible full icon
  catalogs through an explicit **Show all icons** option. Persisted selections
  use a validated `raw.<set>.<name>` identifier rather than embedding icon data.
- Installed, validated product-icon themes may alter the rendered icon through
  the existing icon-theme resolver.
- Missing or unsupported icon IDs fall back to a stable generic action icon.
- Remote image URLs, arbitrary SVG/HTML, and icons extracted from executable
  files are outside the first delivery and require separate portability and
  security review.

## Template Variables

Tycho should define its own documented template language rather than copy
Directory Opus syntax or behavior implicitly. Templates may appear in an
executable argument or working-directory field.

Initial candidate variables:

| Variable | Type | Meaning |
| --- | --- | --- |
| `${activePath}` | path | Directory shown by the focused pane |
| `${sourcePath}` | path | Directory shown by the action's source pane |
| `${targetPath}` | path or missing | Directory shown by the other visible pane |
| `${selectedPath}` | path or missing | First selected item |
| `${selectedPaths}` | path list | All selected items in stable display order |
| `${selectedName}` | string or missing | Name of the first selected item |
| `${selectedNames}` | string list | Names of all selected items |
| `${selectionCount}` | integer | Number of selected items |
| `${workspaceName}` | string | Active workspace profile name |
| `${modifierKeys}` | string list | Active Ctrl/Alt/Shift/Meta modifiers |

The final catalog should also evaluate explicitly opted-in clipboard and
environment variables. Those values must never become ambient defaults because
they introduce privacy, portability, and reproducibility concerns.

### Expansion Rules

- Executable arguments are stored as an array. Each argument is expanded
  independently and passed directly to the process API; Tycho never builds an
  implicit shell command by concatenating strings.
- Scalar variables expand within one argument. List variables either expand to
  one process argument per value and are rejected when embedded in surrounding
  text.
- Path values remain typed through expansion so Rust can validate them at the
  command boundary.
- Missing required values disable the action with a concise reason. Optional
  scalar values use `${variable:-literal}` rather than silently becoming an
  empty string; list variables do not accept scalar fallbacks.
- `$${` emits a literal `${` delimiter.
- The editor provides a preview using synthetic or current context and shows
  the final executable, working directory, and argument boundaries without
  running the action.

## Execution And Security Boundary

- Rust owns executable-path validation, template-context revalidation, process
  launch, cancellation, timeout, and normalized invocation results.
- The frontend sends a typed action ID and current context, not an assembled
  shell command.
- Executables launch without an implicit shell. Shell pipelines, redirection,
  aliases, and unrestricted script text are not part of the declarative action
  type.
- Canonical filesystem paths are validated at the native command boundary. On
  Windows, verbatim path prefixes are removed before values reach child
  processes or user-visible output.
- Invocation rechecks selection and pane context immediately before launch so a
  stale menu cannot act on a previous selection.
- Failures, non-zero exits, timeouts, missing executables, and cancellation
  return typed outcomes. Diagnostics follow Tycho's existing data-minimization
  policy and do not record arguments or selected paths.
- The design must define whether child output is discarded, surfaced in a
  bounded result panel, or routed to an explicitly opened terminal. It must not
  silently retain unbounded output.

This should reuse the action-provider principle that the webview receives
sanitized descriptors and opaque invocation identities rather than arbitrary
native payloads. ADR-027 owns the execution, migration, and trust contract.
Phase 3 implements this boundary with direct process launch, platform process
containment, bounded capture, timeout, cancellation, and typed outcomes.

## Selected Automation Language

ADR-026 selects Lua 5.4 as Tycho's native customization and plugin language.
Declarative toolbar actions and Lua contributions are complementary surfaces,
not competing runtimes.

### Option A: Declarative Actions

Tycho commands, executable actions, typed variables, conditions, and menu
composition cover the initial product need without embedding a language.

This remains the primary Settings experience for users who do not want to write
code.

### Option B: Restricted Lua

Lua provides compact conditions, variable transformation, multi-step
automation, and dynamic command/UI contributions. It runs in the isolated
`tycho-lua-host`, never in `tycho-tauri.exe`. The implementation must cover:

- sandbox implementation and escape resistance;
- explicit capabilities for filesystem, process, clipboard, network, and UI;
- CPU, memory, recursion, instruction, and wall-clock limits;
- cancellation and isolation from the shell process;
- module loading and whether native modules are permanently forbidden;
- deterministic APIs, versioning, debugging, and error reporting;
- binary/package-size impact and Windows/Linux/macOS maintenance;
- trust prompts, import/export behavior, and review of shared toolbar configs.

The initial host proof validates safe-library-only scalar evaluation, protocol
versioning/recovery, sanitized failures, and script, request, memory, and
instruction limits. No Tycho capability is exposed yet.

### Compatible Extension Commands

Curated compatible VSIX web extensions may publish commands through the same
broker. They do not bypass Rust capabilities and are not preferred over Lua for
Tycho-native automation.

## Existing Foundations

Future implementation should reuse rather than replace:

- `MainToolbarConfig` normalization and profile persistence in
  `src/mainview/utils/mainToolbarConfigHelpers.ts`;
- the central registry in `src/mainview/state/commandRegistry.ts`;
- `ActionContext`, `ActionDescriptor`, nested descriptors, and invocation-token
  boundaries from the Cross-Platform Action Providers workstream;
- `ProductIcon` and the product-icon ID/theme resolvers;
- native process-boundary lessons from Open With, shell host, and terminal
  integration;
- versioned Settings normalization and profile export/import.

The existing fixed command metadata is not sufficient as the persisted custom
schema. The future model needs stable item IDs, a discriminated action union,
recursive child normalization, cycle/depth protection, and migration behavior
for missing commands, icons, executables, or plugins.

## Delivery Status

| Phase | Status | Current Evidence / Next Gate |
| --- | --- | --- |
| 0. Contract And Risk Spikes | ✅ Complete | Lua host, supervisor, contracts, schema/grammar, single-toolbar migration decision, process fidelity probe, and ADR-027 are complete |
| 1. Configuration Model And Editor | ✅ Complete | Schema-v1 normalization, legacy migration, immutable tree edits, profile persistence, validation/preview, and the Settings editor pass focused unit and Edge acceptance |
| 2. Toolbar And Menu Rendering | ✅ Complete | Recursive app-owned menus, command routing, keyboard/focus behavior, disabled reasons, and measured overflow pass focused Edge acceptance |
| 3. Native Executable Actions | ✅ Complete | Rust expands templates, validates paths and local approvals, selects the current-platform mapping, and owns contained direct launch, cancellation, timeout, and bounded output |
| 4. Persistence And Hardening | 🟡 In progress | Persistence/profile regression coverage, full-depth semantic assertions, repeated 256-item telemetry, and Windows production-runner helper coverage are complete. Windows Narrator passed; the Windows release-app argv/list observation and Linux release-app helper matrix remain. Phase 4 requires passing Windows and Linux native results; the real-Mac helper/VoiceOver matrix blocks MVP3 macOS release separately. |
| 5. Lua Contributions | ✅ Complete | Personal and local packaged Lua commands load through the isolated host, contribute through the broker, invoke through opaque callbacks, and revoke immediately on disable, removal, or helper failure. Capability-gated predicates, personal notifications, and selection snapshots remain bounded. Protocol v2 provides synchronous `ProcessRun` for personal Lua and explicitly opted-in packages after local exact-set approval; Rust owns direct launch, minimal environment, budgets, bounded output, cancellation, typed results, and no-replay failure handling. |

Update this table and the corresponding checkboxes below in the same change
that completes or reopens a deliverable. A phase is complete only when every
checkbox in that phase is checked and its applicable acceptance evidence is
recorded in `docs/STATUS.md`.

## Proposed Delivery Phases

### Phase 0: Contract And Risk Spikes

- [x] Approve toolbar coexistence/replacement behavior and menu-depth constraints.
- [x] Define the versioned recursive schema and typed template grammar.
- [x] Spike cross-platform argument fidelity and cancellation without a shell.
- [x] Add ADR-027 for executable ownership, template expansion, and trust behavior.
- [x] Select Lua through ADR-026 and validate an isolated Lua 5.4 host with a
  versioned bounded protocol, removed privileged globals, and resource limits.
- [x] Add the Rust supervisor and typed capability/contribution contracts before
  exposing any `tycho.*` namespace.

### Phase 1: Configuration Model And Editor

- [x] Add pure normalization, immutable tree-edit operations, and schema migration.
- [x] Add a Settings editor for structure, labels, icons, action targets,
  executable selection, argument arrays, and working directory.
- [x] Provide preview, validation, duplicate, import/export, and reset behavior.

### Phase 2: Toolbar And Menu Rendering

- [x] Render custom buttons, dropdowns, submenus, separators, and responsive
  overflow using app-owned components.
- [x] Implement complete keyboard navigation, focus return, menu roles, disabled
  reasons, tooltips, and screen-reader labels.
- [x] Resolve Tycho commands through the central registry and preserve existing
  command enablement predicates.

### Phase 3: Native Executable Actions

- [x] Add the Rust-owned typed template engine and process runner.
- [x] Revalidate context and paths at invocation and implement cancellation,
  timeout, failure, and output policies.
- [x] Support explicit platform-specific executable mappings without rewriting a
  profile when opened on another platform.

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

#### Phase 4 Entry Sequence

Use this order so persistence defects are isolated before platform acceptance:

**Recorded progress (September 25, 2026):** `mainToolbarConfigHelpers` and
workspace-profile helper tests cover normalization, cross-profile isolation,
profile export/import, and approval stripping. Edge coverage verifies toolbar
restart persistence, profile switching restoration, missing current-platform
executable feedback, nested menus, narrow overflow, and the 256-item boundary.
The production process boundary now passes 11 focused tests on Windows using a
disposable helper, including argv/cwd/environment fidelity, split bounded
output, non-zero exit, timeout, asynchronous cancellation, and Job Object
descendant termination; the 2-test portable raw-process harness also passes.
Focused Edge acceptance passes three semantic/overflow scenarios. Its five
traced 256-item samples measured 123.2, 123.3, 152.8, 142.7, and 118.3 ms
(median 123.3 ms). This is not packaged Windows, macOS native, or real
assistive-technology acceptance. Windows Narrator and most release-app process
checks were observed separately on September 25; the argv/list observation
was interrupted, and no Linux release-app result has been recorded.

**September 29 retry:** The rebuilt Windows release app restored a Temp tab
with 10,553 top-level entries and remained in Loading; no `capture-file`
observation was produced. The user separately reported an Out of Memory page
in another browser; no matching Tycho crash event was found, so do not
attribute that failure to Tycho without further evidence. Both isolated app
instances were closed. The full 21-test toolbar Edge spec, 11 focused runner
tests, 2 direct-process tests, TypeScript, strict Rust library Clippy, touched
Rust formatting, and the no-bundle release build passed. The new traced
256-item median was 117.3 ms. Windows argv/cwd/list and all Linux release-app
checks remain open; do not mark Phase 4 complete by inference.

1. Extend pure helper coverage for schema-v1 restore and profile transitions.
  Verify restart, active-profile switching, export/import, malformed recursive
  input, unknown command/plugin targets, and missing current-platform
  executables. Imported or copied configuration must never carry local
  executable approval.
2. Add deterministic browser coverage for the same user-visible transitions.
  Preserve unknown executable mappings for other platforms while presenting a
  clear unavailable state for the current platform.
3. Exercise keyboard and assistive-technology behavior at every supported menu
  depth, then test narrow widths, measured overflow, the 256-item boundary,
  and representative large configurations without changing pointer-target
  dimensions or moving an open menu.
4. Compile the disposable helper natively on Windows and Linux and record
  release-app evidence for spaces, Unicode, empty arguments, embedded quotes,
  trailing separators, list expansion, canonical working directories, non-zero
  exit, timeout, cancellation, and descendant containment. The toolbar uses
  inherited environment and discards output; separate streams, bounded
  capture, and truncation belong to focused production-runner tests. Installed
  MSI/NSIS execution is not required for the Windows release-app matrix.
5. Update this checklist, `docs/STATUS.md`, and
  `docs/HANDOFF/SESSION-RESUME.md` only after all applicable automated and
  Windows and Linux evidence is recorded. Keep an unavailable platform open
  rather than marking the phase complete by inference. Track the real-Mac
  release gate independently in `docs/ROADMAP.md`.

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

### Phase 5: Lua Contributions

- [x] Expose versioned `tycho.commands.register` and constrained
  `tycho.toolbar.register` APIs through the broker. Toolbar metadata must
  reference a command from its own generation and cannot mutate profile layout.
- [x] Keep `visible(context)` and `enabled(context)` externally pure,
  synchronous through a fail-closed frontend cache, snapshot-bound,
  resource-limited, and batched. The versioned path-free context includes
  revision, selection count, focused-pane identity, split visibility, workspace
  profile name, and transient modifier keys, plus derived selection and
  target-pane booleans; it excludes filesystem paths, selected names, and
  native handles.
- [x] Add personal `init.lua` loading, grants, diagnostics, reload, command
  invocation, and contribution revocation. Load and invocation use unique request
  IDs, and frontend startup/invocation failures are contained with generic status;
  a bounded non-starting health check revokes stale commands from a changed or
  terminated helper session before another command can be offered. Reload is a
  dedicated command that replaces the live generation and rejects disabled
  personal Lua rather than enabling it.
- [x] Add a strict local packaged Lua lifecycle foundation. API-v1 manifests
  must match their local package directory, use a safe relative `.lua`
  entrypoint, and request only command/toolbar registration plus optional
  `ProcessRun`. Explicit local
  enablement persists outside workspace profiles, loads under the manifest
  identity, invokes through opaque callbacks, and revokes contributions on
  disable. A user-selected folder installs through staged copying of only the
  manifest and declared entrypoint, rejecting symlinks; Settings lists installed
  packages and controls enablement, reload, and removal. Only packages enabled
  by a prior explicit local decision restore into a fresh runtime; enablement
  updates use staged settings replacement. Failed package restores stay
  unloaded without blocking healthy packages. Loaded package commands are
  selectable in the profile-owned toolbar editor.
- [x] Deliver `ProcessRun` only after its Rust contract and denial tests exist.
  Personal Lua and packages that explicitly request it require local approval
  for their exact capability set. The invocation-scoped API uses direct argv,
  absolute paths, a minimal environment, bounded synchronous results, timeout
  and call budgets, cancellation, immediate stale-contribution revocation, and
  no replay after failure. Other privileged namespaces remain future work.
- [x] Add rendered-toolbar customization mode and a focused per-button editor.
  It shares the full Settings controls for Tycho, executable, and plugin action
  targets, including executable validation and local approval. A managed button
  references `personal.toolbar.<item-id>` in schema-v1 profile data; only that
  target reveals the callback body stored locally in
  `lua/actions/<item-id>.lua` and composed by Rust into the personal generation.
  Editing never exposes the global script or grants Lua filesystem access.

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
