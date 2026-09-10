# Configurable Application Toolbar

> **Workstream status:** UNSELECTED POST-MVP5 BACKLOG
>
> This brief records a future Directory Opus-inspired customization surface.
> It does not select an implementation milestone, add an executable runtime,
> start MVP3, or relax Tycho's current declarative-extension security boundary.

## Goal

Allow power users to build profile-owned application toolbars from custom
buttons, dropdowns, nested menus, and separators. An action can invoke an
existing Tycho command, launch an explicitly configured executable with typed
context variables, or eventually invoke a command registered by the MVP3
plugin host.

The first recommended delivery is declarative. A general scripting language is
not required to make useful context-aware actions and would materially expand
the security and maintenance surface.

## Product Contract

### Toolbar Structure

- Users can add, remove, duplicate, rename, reorder, enable, and disable toolbar
  items and groups.
- Item kinds are command button, dropdown, submenu, and separator.
- Dropdowns and submenus contain the same item kinds, allowing multi-level
  menus. Detailed design must set a practical depth limit and prevent cycles.
- Buttons support icon-only and icon-with-label presentation. Narrow layouts
  move lower-priority items into an accessible overflow menu rather than
  shrinking pointer targets or clipping labels.
- Configuration is stored per workspace profile and participates in the
  existing profile export/import path.
- The existing main toolbar remains unchanged until this workstream is selected
  and its replacement, coexistence, and migration behavior are approved.

### Action Targets

A button or menu item can target one of these typed action kinds:

1. **Tycho command:** Execute a command registered in the central command
   registry by stable command ID.
2. **Executable:** Launch an explicitly selected executable with a structured
   argument array and optional working-directory template.
3. **Plugin command:** Invoke a command registered by the future MVP3 plugin
   host. This action kind remains inactive until that host exists.

Executable configuration must use the native file picker and support
platform-specific overrides when a profile moves between Windows, Linux, and
macOS. Executable discovery through `PATH`, shell aliases, and command-string
parsing are separate decisions.

### Icons

- Users can choose app-owned product icons and compatible Codicons.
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
  one process argument per value or are rejected when embedded in surrounding
  text; this must be explicit in the schema and editor preview.
- Path values remain typed through expansion so Rust can validate them at the
  command boundary.
- Missing required values disable the action with a concise reason. Optional
  values require an explicit fallback construct rather than silently becoming
  an empty string.
- Literal template delimiters have a documented escape form.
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
native payloads. The exact execution contract needs its own ADR before code is
written.

## Open Decision: Lightweight Automation Language

The toolbar schema should leave room for a future automation action, but this
backlog item does not select or add Lua.

### Option A: Declarative Actions

Tycho commands, executable actions, typed variables, conditions, and menu
composition cover the initial product need without embedding a language.

**Recommendation:** Deliver this first. It is testable, portable, and consistent
with the existing command and action-provider boundaries.

### Option B: Restricted Lua

Lua could provide compact conditions, variable transformation, and multi-step
automation with a smaller runtime than a JavaScript extension host. It is not
safe merely because it is small. Selection requires a separate ADR and spike
covering:

- sandbox implementation and escape resistance;
- explicit capabilities for filesystem, process, clipboard, network, and UI;
- CPU, memory, recursion, instruction, and wall-clock limits;
- cancellation and isolation from the shell process;
- module loading and whether native modules are permanently forbidden;
- deterministic APIs, versioning, debugging, and error reporting;
- binary/package-size impact and Windows/Linux/macOS maintenance;
- trust prompts, import/export behavior, and review of shared toolbar configs.

Lua should be selected only if it provides a clear workflow advantage that
cannot be expressed safely through declarative actions or plugin commands.

### Option C: MVP3 Plugin Commands

The future plugin host can expose commands implemented through its governed
lifecycle and capability model. The toolbar would remain declarative while
referencing those command IDs.

**Recommendation:** Design the toolbar action union for this option from the
start. Prefer it over a second scripting runtime once the MVP3 host is mature.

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

## Proposed Delivery Phases

### Phase 0: Contract And Risk Spikes

- Approve toolbar coexistence/replacement behavior and menu-depth constraints.
- Define the versioned recursive schema and typed template grammar.
- Spike cross-platform argument fidelity and cancellation without a shell.
- Add an ADR for executable ownership, template expansion, and trust behavior.
- Decide whether Lua receives a separate spike; do not bundle it into the
  declarative executor.

### Phase 1: Configuration Model And Editor

- Add pure normalization, immutable tree-edit operations, and schema migration.
- Add a Settings editor for structure, labels, icons, action targets,
  executable selection, argument arrays, and working directory.
- Provide preview, validation, duplicate, import/export, and reset behavior.

### Phase 2: Toolbar And Menu Rendering

- Render custom buttons, dropdowns, submenus, separators, and responsive
  overflow using app-owned components.
- Implement complete keyboard navigation, focus return, menu roles, disabled
  reasons, tooltips, and screen-reader labels.
- Resolve Tycho commands through the central registry and preserve existing
  command enablement predicates.

### Phase 3: Native Executable Actions

- Add the Rust-owned typed template engine and process runner.
- Revalidate context and paths at invocation and implement cancellation,
  timeout, failure, and output policies.
- Support explicit platform-specific executable mappings without rewriting a
  profile when opened on another platform.

### Phase 4: Persistence And Hardening

- Persist configuration per profile and verify profile switching,
  export/import, restart, malformed-data recovery, and missing-target fallback.
- Complete accessibility, narrow-layout, large-toolbar, and performance
  acceptance.
- Validate Windows, Linux, and macOS argument/path behavior with disposable
  helper executables.

### Deferred Phase: Automation

- Reassess Lua only after the declarative workflow and MVP3 command model can be
  compared against real unmet use cases.
- If selected, create a separate implementation plan and ADR. Do not extend the
  declarative executor opportunistically.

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
- Adding Lua, JavaScript, or another embedded scripting runtime.
- Implementing the MVP3 plugin host as part of toolbar work.
