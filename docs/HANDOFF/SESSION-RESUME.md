# Tycho Session Resume Guide

> **Current as of October 16, 2026.** This document is the concise handoff for
> the next implementation session. [../STATUS.md](../STATUS.md) remains the
> authoritative dated delivery record.

## Portable Resume Checkpoint

- Branch: `feature/cleanup-ux`
- Last pushed commit when the October 12 Windows session started:
  `433d9ccc210a6fc785ed0da15c3343acbe18e027`
  (`feat: add thumbnail view mode for file lister`). The working tree was
  clean, and `origin/feature/cleanup-ux` pointed to the same commit.
- Reference commits: Phase 3 toolbar `af968cc`, in-app Help `003c77e`,
  process probe tests `479cfcf`, and marquee selection `248b607`.
- The owner reviews, commits, and pushes each session's work before switching
  computers. Agents do not commit, push, or discard changes.
- **Current Windows session (October 12):** the design-only
  [Alpha UX Review](../PLANS/ALPHA-UX-REVIEW.md) — findings, ranked
  recommendations, and the static render series
  [12-Alpha-UX-Review](../renderings/12-Alpha-UX-Review/). It changes no
  application code. On October 13 the owner adopted every P0 recommendation
  (R1–R6, R21) as four group plans. The first,
  [Path Row And Manage Menu](../PLANS/PATH-ROW-AND-MANAGE-MENU.md), is
  implemented and accepted on Windows; the second,
  [First-Run Defaults](../PLANS/FIRST-RUN-DEFAULTS.md) (R1–R3), is
  implemented on Windows with its manual desktop pass pending; Keyboard
  Basics (R6) and Menu Availability And Go (R4) were implemented on Windows
  on October 14. On October 14 the owner accepted all P0 groups on Windows;
  Linux passes remain. The same day P1 (R7–R14) was adopted with eight group
  plans; [Selection Tools](../PLANS/SELECTION-TOOLS.md) (R12) and
  [Settings Search](../PLANS/SETTINGS-SEARCH.md) (R13, October 15) are done
  on Windows, and [Breadcrumb Navigation](../PLANS/BREADCRUMB-NAVIGATION.md)
  (R11) was accepted on Windows October 15;
  [Dual-Pane Commands](../PLANS/DUAL-PANE-COMMANDS.md) (R9) was accepted on
  Windows October 16; Linux validation remains;
  [Developer Toolbar](../PLANS/DEVELOPER-TOOLBAR.md) (R10, with the ADR-027
  Detached Launch Amendment) was accepted on Windows October 15.
- **Current Windows implementation:** Alpha UX R7 [Layout Popover](../PLANS/LAYOUT-POPOVER.md)
  has its ADR-023 amendment, implementation, and Windows manual acceptance
  (October 16). Linux validation remains.
- **Current implementation:** Alpha UX R8 [Go to Anything](../PLANS/GO-TO-ANYTHING.md)
  has ADR-029, the unified quick-open/command overlay, its first live source
  adapters, profile-local visit history, path completion, and keyboard/menu/
  Command Center entry points. The user manual and targeted validation are
  updated; typecheck, build, 98 focused unit tests, and 128 affected Edge E2E
  tests pass. Complete remaining action/source edge cases and owner acceptance
  before closing R8.
- **Closed implementation:** Alpha UX R14 [Platform Title Bars](../PLANS/PLATFORM-TITLE-BARS.md)
  was accepted on Windows, Linux/Hyprland, and macOS on October 16.
- **Next session: Linux (Omarchy/Hyprland).** Work through
  [Next Linux Session](#next-linux-session) in order.
- Implementation resume target: **remaining MVP3 work after completed Phase 5
  Lua Contributions**, while preserving the independently open Phase 4
  cross-platform and assistive-technology acceptance gates.
- In-app Help delivery is complete and committed: the full
  manual is searchable from **Help → User Manual**, uses a shared sanitized
  renderer, and exposes only the exact curated Lua 5.4 reference through the
  native opener. Every rendered popup except the User Manual itself has a
  relevant shared contextual Help control; nested Help preserves parent state
  and drafts, contains Escape, and restores focus. The Help Activity Bar module
  moves among Primary, Secondary, and Bottom and persists its dock. The focused
  suites pass 58 unit tests, 13 deterministic popup Help workflows, all 118
  affected Edge workflows, TypeScript, the production build, diagnostics, and
  `git diff --check`. Native external-reference activation was not manually
  exercised because it opens a visible system browser. No Help implementation
  follow-up remains; do not restore its retired delivery plan.

On another computer, restore the checkpoint with:

```bash
git fetch origin
git switch feature/cleanup-ux
git pull --ff-only origin feature/cleanup-ux
git rev-parse HEAD
bun install
```

Verify that `HEAD` is the owner's latest pushed commit, a descendant of
`433d9cc`. For the independent MVP3 workstream, read
[Configurable Application Toolbar](../PLANS/CUSTOM-APPLICATION-TOOLBAR.md).
Do not restore documents retired by the September documentation
consolidation.

### Next Linux Session

1. Restore the checkpoint above. For Playwright, run
   `bun run test:e2e:install` to download Chromium and set
   `PLAYWRIGHT_EXECUTABLE_PATH` to that Chromium binary;
   [playwright.config.ts](../../playwright.config.ts) otherwise requests the
   Microsoft Edge channel. Never replace the committed `*-edge-win32.png`
   baselines with Linux captures.
2. **Marquee selection:** run the
   [Linux Verification Checklist](../PLANS/MARQUEE-SELECTION.md#linux-verification-checklist),
   then retire that plan if it passes.
3. **Toolbar Phase 4:** run the Linux release-app matrix in
   [Native release-app process helper](../MANUAL-TESTING.md#native-release-app-process-helper);
   it includes the bash build and probe commands. Phase 4 stays open until
   Windows and Linux both pass.
4. **Startup splash:** the Linux development-launch and reduced-motion checks
   in [Startup Splash Screen](../MANUAL-TESTING.md#startup-splash-screen).
5. **External filesystem refresh:** the native smoke in
   [External Filesystem Refresh](../MANUAL-TESTING.md#external-filesystem-refresh).
6. **Saved tab groups:** a native pass with
   [Saved Tab Groups](../MANUAL-TESTING.md#saved-tab-groups).
7. **Thumbnail view:** a native WebKitGTK pass of the October 12 feature
   (Thumbs mode, lazy loading, and the footer size slider in both panes); no
   Linux record exists yet.
8. **Lua process access:** the Linux row of
   [Platform evidence](../MANUAL-TESTING.md#platform-evidence).
9. **Omarchy theme sync:** live dark/light switching, an open follow-up since
   July (MVP2 Phase 8 in [STATUS](../STATUS.md)); confirm or close it.
10. **Alpha UX Review:**
    [Phase E](../PLANS/ALPHA-UX-REVIEW.md#phase-e-linux-review), then the
    [Path Row And Manage Menu Linux checklist](../PLANS/PATH-ROW-AND-MANAGE-MENU.md#linux-verification-checklist),
    the Linux rows of
    [Main Window Geometry](../MANUAL-TESTING.md#main-window-geometry), and a
    WebKitGTK pass of [Selection Tools](../PLANS/SELECTION-TOOLS.md) and
    [Settings Search](../PLANS/SETTINGS-SEARCH.md). Include the Layout Popover
    checks in [its acceptance checklist](../PLANS/LAYOUT-POPOVER.md#windows-manual-acceptance).

Record each result in [STATUS](../STATUS.md) and in the owning plan or
checklist.

### Open Platform Gates

| Item | Windows | Linux | macOS | Steps |
| --- | --- | --- | --- | --- |
| Toolbar Phase 4 release-app matrix | argv/cwd/list `capture-file` observation open; narrow, 256-item, and trace inspection open | Not run | Separate ADR-027 release gate: native helper plus VoiceOver | [Custom Application Toolbar](../MANUAL-TESTING.md#custom-application-toolbar) |
| Marquee selection | Accepted October 6 | Pending | Not run | [Marquee Selection](../PLANS/MARQUEE-SELECTION.md) |
| Startup splash | Development and package accepted | Package accepted; development and reduced motion open | Open | [Startup Splash Screen](../PLANS/STARTUP-SPLASH-SCREEN.md) |
| External filesystem refresh | Native smoke open | Native smoke open | Native smoke open | [External Filesystem Refresh](../MANUAL-TESTING.md#external-filesystem-refresh) |
| Saved tab groups | Accepted October 6 | Not run | Not run | [Saved Tab Groups](../MANUAL-TESTING.md#saved-tab-groups) |
| Thumbnail view | Accepted October 12 | Not run | Not run | [STATUS](../STATUS.md) |
| Path Row And Manage Menu | Accepted October 13 | Pending | Not run | [Path Row And Manage Menu](../PLANS/PATH-ROW-AND-MANAGE-MENU.md) |
| First-Run Defaults (window geometry, docking) | Accepted October 14 | Not run | Not run | [Main Window Geometry](../MANUAL-TESTING.md#main-window-geometry) |
| Keyboard Basics and Go menu | Accepted October 14, including the Tree view cursor | Not run (check Hyprland `Alt+arrows`, `Ctrl+Space`) | Not run | [Keyboard Basics](../PLANS/KEYBOARD-BASICS.md) |
| Selection Tools (R12) | Accepted October 14 | Not run | Not run | [Selection Tools](../PLANS/SELECTION-TOOLS.md) |
| Settings Search (R13) | Accepted October 15 | Not run | Not run | [Settings Search](../PLANS/SETTINGS-SEARCH.md) |
| Breadcrumb Navigation (R11) | Accepted October 15 | Not run (long paths, `Tab` stays in field) | Not run | [Breadcrumb Navigation](../PLANS/BREADCRUMB-NAVIGATION.md) |
| Developer Toolbar (R10) | Accepted October 15 | Not run (`code` on `PATH`, detached launch) | Not run | [Developer Toolbar](../PLANS/DEVELOPER-TOOLBAR.md) |
| Dual-Pane Commands (R9) | Accepted October 16 | Not run (volume/free-space display and pane operations) | Not run | [Dual-Pane Commands](../PLANS/DUAL-PANE-COMMANDS.md) |
| Layout Popover (R7) | Implementation complete; manual acceptance pending | Not run | Not run | [Layout Popover](../PLANS/LAYOUT-POPOVER.md) |
| Platform Title Bars (R14) | Accepted October 16; controls unchanged | Accepted October 16; Auto and Show/Hide behavior | Accepted October 16; overlay, traffic lights, splash, and packaged behavior | [Platform Title Bars](../PLANS/PLATFORM-TITLE-BARS.md) |
| Lua process access | Open | Open | Open | [Platform evidence](../MANUAL-TESTING.md#platform-evidence) |
| Help external-reference link | Not manually exercised | Not manually exercised | Not manually exercised | [STATUS](../STATUS.md) |
| External drag-out | Accepted (OLE) | Accepted (GTK/Wayland) | Experimental and unverified | [STATUS](../STATUS.md) |
| Context-menu providers | Accepted | GIO and KDE accepted August 31 | macOS Services unimplemented | [Action Providers](../PLANS/ACTION-PROVIDERS.md) |
| Omarchy theme sync | — | Live dark/light switching open since July | — | [STATUS](../STATUS.md) |

The Windows large-folder issue also remains open: on September 29 a restored
Temp tab with 10,553 entries stayed in Loading, and causality is unknown. Use
an isolated profile and do not restore that tab when retrying release-app
checks. Every macOS item stays blocked until a real Mac is available; Windows
and Linux results never substitute for it.

### Known Pre-Existing Failures

These predate the current work; do not treat them as regressions:

- the `packagedLuaStore` and `personalLuaStore` suites failing at Solid
  `createStore` import (the four stale `settingsStoreHelpers` `help`
  expectations were fixed October 13);
- the `lua_host_protocol` process-run test and an unused import in
  `tests/lua_host_supervisor.rs`;
- an occasional `metadata-panel-columns` folder-size timing flake in the full
  Edge suite;
- Node-type diagnostics (`fs/promises`, `Buffer`) in untouched E2E specs
  during a global typecheck;
- repository-wide `cargo fmt --check` drift in untouched Rust files.

### Superseded Notes Below

- Notes in **Next Work** asking to refresh and approve the four Edge/Windows
  selected-layout baselines are superseded: Clean and Section Focus were
  refreshed August 25 (36/36 focused lister tests), and the layout baselines
  were refreshed again October 12 for the Thumbs button.
- References to an uncommitted working tree or documentation consolidation
  are historical; the tree was clean at `433d9cc`.

### MVP3 Toolbar And Lua Detail

Phase 3 is complete. Executable toolbar actions use direct executable-plus-argv
launch through Rust, never a shell. Settings shows an inline **Local approval
required before first run** notice and the primary action reads **Apply and
Approve Executable**. Approval is local to the profile, item, and canonical
executable identity; it is not exported and does not survive profile import,
duplication, rename, or deletion. The UI intentionally does not claim persisted
approval state because there is no native approval-status query.

The completed Phase 3 baseline is TypeScript, 706 frontend tests, 149
`solid-tree` tests, 180 Rust library tests plus all integration binaries,
strict Clippy, 176 deterministic Edge workflows, the production web build,
and full MSI/NSIS packaging. The final approval-guidance refinement separately
passed typecheck, the 12-test toolbar Edge suite, diagnostics, production build,
and `git diff --check`.

Phase 4 is in progress, not complete. The new pure/helper and deterministic
Edge coverage verifies schema-v1 restart persistence, profile isolation and
switching, profile export/import normalization, malformed recursive data,
approval stripping, visible unavailable feedback for a missing current-platform
executable, nested keyboard traversal/focus return, narrow measured overflow,
and 256-item containment/final-item access. The focused Phase 4 slice passed
9 helper tests, 14 Edge workflows, and the 2-test portable direct-process
harness on Linux. On September 25, the real private production runner gained
11 passing Windows disposable-helper tests for argv/cwd, minimal environment,
split bounded output, non-zero exit, timeout, asynchronous cancellation, and
Job Object descendant termination; the raw portable harness remains 2/2.
Three focused Edge scenarios now assert all three menu depths and semantic
state while preserving narrow and 256-item overflow behavior. Five traced
boundary samples measured 123.2, 123.3, 152.8, 142.7, and 118.3 ms (median
123.3 ms). This is automated evidence, not packaged or screen-reader
acceptance. On September 25, a user-observed Windows Narrator pass covered all
three menu depths, disabled reason, separator skip, traversal, and focus
return. The Windows release executable passed helper dispatch, non-zero exit,
discarded oversized output responsiveness, timeout, cancellation, and an
observed Job Object descendant exit. Its argv/cwd/list file observation was
interrupted; the Linux release-app matrix has not run. Toolbar actions inherit
the app environment and discard output; minimal environment, split capture,
and truncation are distinct runner/Lua contracts.

The September 29 Windows retry used a freshly built release executable and
native probe with an isolated profile. Its restored Temp tab (10,553 top-level
entries) stayed in Loading, so `capture-file` was not invoked and no argv
observation exists. The user also saw an Out of Memory page in another browser;
there was no matching Tycho crash event, and causality is unproven. Both Tycho
instances were closed. Headless checks passed: 11/11 focused runner, 2/2
direct-process, 21/21 full toolbar Edge, TypeScript, strict Rust library
Clippy, touched Rust formatting, and the no-bundle release build. The traced
256-item median was 117.3 ms. Do not retry the visible app without fresh
advance notice and approval; navigate away from the large Temp tab before
attempting file selection. The Linux host is a separate computer, not this one.

Remaining Phase 4 work is:

1. Inspect the maintained narrow/256-item trace and record Windows platform
  metadata and the already observed Narrator/release-app results in the manual.
2. Finish the Windows release-app argv/cwd/list observation through the
  disposable helper's file output, then run the same native release-app matrix
  on Linux. **Do not mark Phase 4 complete until both pass.**
3. Keep the real-Mac native-helper and VoiceOver matrix open as a separate
  blocking MVP3 macOS release gate (ADR-027 and the roadmap); neither Windows
  nor Linux results substitute for a real-Mac run.

**Phase 5 Lua Contributions completed (September 13, 2026):** The isolated helper
now loads a generation-owned `init.lua` sandbox after explicit local enablement,
accepts only validated `tycho.commands.register` registrations and
command-linked `tycho.toolbar.register` metadata, retains callbacks inside the
helper, and invokes them through opaque callback IDs. Rust validates and brokers
the registrations, exposes sanitized command descriptors to the frontend
registry, and revokes contributions on disable or successful empty reload.
Enablement is stored only under the app config `lua` directory, never in a
workspace profile or profile export, using a staged temporary-file replacement.
Focused helper, protocol, supervisor,
broker, lifecycle, frontend failure-containment, and TypeScript checks pass.
Load and invocation requests use unique IDs; a bounded non-starting periodic
health check detects a helper crash and revokes stale personal and package
commands before they can run. Broader helper supervision remains open.
Command `visible(context)` and `enabled(context)` callbacks now evaluate in a
bounded helper batch against only revision, selection count, focused-pane ID,
split visibility, workspace profile name, and transient modifier keys. Their
frontend cache is synchronous and fails closed while the matching snapshot is
pending; callback IDs, paths, selected names, and native handles never cross
into the cache. The shared helper now keeps
plugin-ID-keyed sandboxes and requires that ID for callback invocation and
predicate evaluation. A strict local package manifest foundation validates API
v1, identity, safe `.lua` entrypoints, and only command/toolbar registration
requests. Explicit local enablement persists outside profiles and invokes or
revokes brokered package commands through that manifest identity; it neither
executes VSIX content nor grants privileged APIs. Users can install a package
  folder through a staged manifest/entrypoint-only copy that rejects symlinks,
then list, enable, reload, or remove it in Settings. Only explicitly enabled
packages restore into a fresh runtime; package settings use staged replacement,
and loaded package commands are discoverable in the profile-owned toolbar
editor. A failed package restore stays unloaded without blocking healthy
packages. Personal `init.lua` additionally exposes `tycho.ui.notify(message,
level?)` only while a registered command is being invoked. The helper permits a
maximum of eight validated 512-byte single-line effects using the fixed `info`,
`success`, `warning`, or `error` levels; Rust emits the typed event consumed by
Tycho's toast queue. The namespace is unavailable to package manifests and fails
from load or predicate callbacks. Settings exposes a dedicated reload action that
replaces the live personal generation but rejects disabled personal Lua instead
of enabling it. Personal command callbacks also receive the fixed path-free
`SelectionRead` snapshot (revision, selection count, focused pane, split
visibility, workspace profile name, and transient modifier keys), plus derived
selection and target-pane booleans; package callbacks receive no invocation
context. Broader helper
protocol version 2 now supports correlated, synchronous `ProcessRun` requests
for personal Lua and packages that declare the capability. Rust requires local,
plugin-scoped approval for the exact requested set, launches an absolute
executable plus argv without a shell or `PATH`, clears the child environment to
a platform allowlist, and bounds arguments, timeout, calls, wall time, output,
and descendant processes. Settings exposes explicit Allow/Revoke controls and
cancellable running toasts. Revocation or helper failure removes live
contributions immediately; a later explicit operation starts a fresh session
without replay. Focused contract, approval, helper, supervisor, process-kernel,
lifecycle, and frontend tests pass. Further privileged namespaces, toolbar
placement beyond the existing profile-owned editor, and curated executable VSIX
compatibility remain open. Loaded
personal commands are selectable in that editor while unknown raw plugin IDs
remain portable.

**September 14 usability follow-up:** Settings now provides an inline editor
for the local personal `init.lua`. Reads and writes share the helper's 256 KiB
script limit, reject invalid UTF-8, and use staged replacement. Unsaved text is
retained while navigating Settings; failed initial reads are visible and keep
Save disabled. Save only persists the script, while Reload remains the explicit
operation that replaces the live generation. The editor inserts the path-free
context fields, including workspace profile name and transient modifier keys,
and does not add filesystem authority. Paths and selected names remain
excluded. The
toolbar icon picker can also lazy-load the active product theme's compatible
full icon catalogs. It stores portable `raw.<set>.<name>` identifiers, guards
against stale theme-load results, and preserves the existing generic fallback.
The main-toolbar context menu now enters an explicit customization mode. In
that mode normal actions do not run, right-clicking a visible top-level button
opens a focused editor for that button, and the toolbar background can create a
new Lua button. The focused editor shares the full Settings action-target form
for Tycho commands, plugin commands, and platform executables; executable saves
use the same validation and local approval boundary. Both surfaces expose
clickable executable template variables; list variables insert as complete
argument lines and Working directory is limited to path-safe scalar choices.
The callback editor is
shown only for the button's managed personal command. Each managed callback
body is stored separately under the local
app-config `lua/actions` directory. Rust validates the item ID, wraps the body
as `personal.toolbar.<item-id>`, and composes it with `init.lua` into the same
bounded personal generation. These scripts remain local and are not exported
with profile toolbar JSON.

Continue from the remaining MVP3 gates without reopening completed Phase 5.
Keep local executable trust outside exported profiles, preserve
unknown cross-platform executable mappings, and retain Rust ownership of path
canonicalization, template expansion, process launch, cancellation, and output
bounds. The detailed checklist and acceptance contract live in the toolbar
plan; ADR-027 remains authoritative for trust and execution decisions.

## Current Project State

Tycho is a cross-platform, keyboard-first file manager built with Tauri 2 and
Rust, SolidJS, TypeScript, Vite, Bun, and Tailwind CSS.

**Saved tab groups (September 10):** implementation is complete on branch
`feature/cleanup-ux`. Workspace schema v8 persists profile-owned named groups;
Settings schema v22 persists the visible-by-default tab-actions ellipsis and
the main-toolbar placement preference.
Groups capture all tabs in the invoking pane, including ordered paths, lister
presentation, Explorer source, and active index. Add/Replace restores allocate
fresh runtime IDs and target either pane; opening Secondary creates a vertical
split. Save-and-close preserves the lone-primary invariant and existing split
promotion rules. Recently closed history is session-only, bounded to ten per
pane, and used by `Ctrl+Shift+T`. Shared right-click/ellipsis menus, command
palette actions, save/open dialogs, tab context actions, and Settings → Tab
Groups management are implemented. Acceptance completed October 6, 2026:
7 Tab Groups Edge workflows, the extended profile export/import workflow, the
full 195-test Edge suite, TypeScript, build, and diagnostics pass, and a
user-observed Windows 11 native pass (including profile export/import and
restart) passed. Linux and macOS native passes were not run. Unrelated to Tab
Groups, `bun run test:ts` has four stale `settingsStoreHelpers` expectations
that omit the Help Activity Bar item, and two Lua store suites fail to
initialize Solid stores; `lua_host_protocol`'s
`real_process_bridges_a_correlated_process_run` also fails.

Implementation ownership is concentrated in `tabGroupHelpers.ts`,
`closedTabsHelpers.ts`, `workspaceStore.ts`, `directoryTabsStore.ts`,
`closedTabsStore.ts`, and `paneStore.ts`; shared interaction lives in
`TabGroupUi.tsx`, `tabGroupUiState.ts`, and `TabGroupsSettings.tsx`. The
primary/secondary tab strips, workspace shell, Settings registration, default
commands, and workspace/settings schema helpers contain the integration edits.
Focused coverage is in `tabGroupHelpers.test.ts`, `tabGroupState.test.ts`, the
workspace/settings/profile helper tests, `tab-groups.spec.ts`, and
`profile-management.spec.ts`. The durable contract is ADR-025 and the user
manual; `../MANUAL-TESTING.md` keeps the reusable checklist. The completed
implementation plan is retired to Git history.

**Local diagnostics (September 1):** a post-MVP2 hardening slice now writes
only fixed warning/error event codes to the platform application log directory
through `tauri-plugin-log`. Retention is bounded to five 1 MiB files. Paths,
filenames, commands, credentials, exception text, stacks, dependency logs, and
automatic upload are excluded. **Settings → Diagnostics** displays the policy
and opens the native folder without reading its contents. Preserve this
data-minimization boundary when adding diagnostic events; see ADR-020.

**Per-tab Explorer following (September 3):** each directory tab now persists
its originating platform section. Source-constrained reveal prevents RECENT's
duplicate paths from reopening it, and Explorer actions target the focused
pane. Settings provides Keep following and Respect collapsed source modes;
an independent option controls whether followed highlights scroll into view.
Deep paths load one missing ancestor at a time and only scroll after the exact
selected row renders, avoiding broad recursive drive scans.
Workspace/settings schemas are v7/v18. Preserve the open-string section ID
contract and exclude only `recent` and `trash`; see ADR-022.

**Visible-directory refresh (September 2):** a separate post-MVP2 enhancement
now watches the physical directories displayed in the primary and visible
secondary file listers. Native, non-recursive `notify` events are debounced and
invalidate matching panes, which reload through the existing listing command
with stale-response guards. It covers terminal and all other external process
changes without parsing commands. Focused Rust/frontend tests and TypeScript
pass. The deterministic Edge test is present but blocked locally by the absent
Microsoft Edge executable; native Linux, Windows, and macOS acceptance remains
to be recorded. Preserve manual Refresh and the separation from MVP3's future
plugin-facing filesystem hooks; see ADR-021.

**MVP1 is complete.** Its shell, tree, file-list, tabs, operations,
persistence, and workspace profiles are delivered. **MVP2: Base File Manager
Hardening is complete.** All eleven MVP2 phases are complete.

The selected effort is the standalone **Cross-Platform Action Providers**
workstream. Phases 0 and 1 are complete; Phase 2 has a user-facing, opaque
**System actions...** entry backed by the isolated `tycho-shell-host`, plus a
lazy supervisor, restart circuit, Job Object containment, and per-popup helper
recycling. The Native profile now probes Windows Shell availability before
opening the isolated Windows menu directly with applicable Tycho commands at
the top; it falls back to Tycho's rendered menu if unavailable. This avoids the
previous rendered-menu flash. Windows Native acceptance passed on August 16:
direct presentation, first- and later-popup `Escape`/click-away dismissal,
Shift extended verbs, and no rendered-menu flash. Phase 2 Shift activation is
accepted for **System actions...**: a same-file `Archive.zip`
manual run verified normal activation
at `queryFlags=0x0` and Shift activation at `CMF_EXTENDEDVERBS`
(`queryFlags=0x100`). The Shift request propagated `extended=true` through
the frontend, Tauri, supervisor, and helper; the helper observed
`physicalShift=true`, and the native menu added **Open in new process**.
The app-owned menu is intentionally unchanged. The development-only,
path-free trace remains opt-in via
`localStorage["tycho.windowsShellTrace"] = "1"`; it logs only correlation
IDs, booleans, selection counts, and native flags to stderr. Do not add more
modifier fallbacks. If Native Shift behavior differs after the flash fix,
capture this trace before changing code. This effort does not start MVP3 or
execute extension code.

**Windows rendered-menu follow-up (August 25):** Installed-build screenshots
showed that translated Windows actions initially caused an open Tycho menu to
move upward and widen when asynchronous discovery completed. `ActionMenu` now
locks the initial popup position, width, and viewport-bounded maximum height;
provider actions append within the same scrollable surface. Follow-up user
screenshots confirmed that the menu remains anchored. Focused ActionMenu unit
coverage, TypeScript, the six pane-scoped context-menu Edge tests, desktop
packaging, diagnostics, and `git diff --check` pass.

Tycho-rendered and Hybrid currently produce the same Windows composition:
common Tycho actions, safe translated Shell actions, and **System actions...**.
This matches current user-facing behavior. Do not remove translated actions
from Tycho-rendered to manufacture a distinction. Hybrid-specific pins,
learned ranking, and promotion remain unimplemented Phase 4 work; although
`promotedActionLimit` is persisted and editable, menu construction does not
consume it and current provider actions are not pin/rank eligible. Scope that
product work separately rather than folding it into platform acceptance or
MVP3.

Native popup validation is visibly interactive. Always tell the user before
launching it and state exactly what to click; prefer the headless helper unit
and process tests for routine regression.

**Phase 3 Linux closeout:** Linux code and real-host acceptance are complete.
`src-tauri/src/kde_service.rs` discovers declarative
KDE service menus using XDG precedence, excludes unsafe/dynamic forms, parses
safe `Exec` argv without a shell, and is wired through expiring selection-bound
tokens in `linux_actions.rs`. The frontend exposes **KDE Services** and
GIO-backed **Open With** submenus in both listers. Settings reports runtime
GIO/KDE availability and restricts both providers to rendered-menu modes.
Platform-neutral KDE fixture tests cover XDG precedence, applicability,
unsafe definitions, and token expiry/one-time use. On August 31, the Omarchy
matrix verified provenance, precedence, applicability, direct marker
invocation, rejected definitions, and changed-selection rejection. Chromium
also covered the stale-action prompt and focus return in both panes. All
temporary fixtures were removed after acceptance. macOS Services remains a
separate, unimplemented platform follow-up.

Read these before a non-trivial change:

1. [../STATUS.md](../STATUS.md)
2. [../AGENTS/PROJECT-SUMMARY.md](../AGENTS/PROJECT-SUMMARY.md)
3. [../AGENTS/CURRENT-STATE.md](../AGENTS/CURRENT-STATE.md)
4. [../AGENTS/CODING-GUARDRAILS.md](../AGENTS/CODING-GUARDRAILS.md)
5. [../MVP2/README.md](../MVP2/README.md)
6. [../ARCHITECTURE.md](../ARCHITECTURE.md) and [../DECISIONS.md](../DECISIONS.md)

## Delivered In MVP2

- Phases 0–9: command/menu/toolbar foundation, tree reliability, real terminal
  tabs, non-blocking file-operation feedback and undo history, activity-bar
  and status-bar customization, platform Explorer sections, metadata and
  preview panes, plus workspace-profile management.
- Phase 10 is complete. Both listers route batch rename through a shared,
  focused-pane command boundary to the primary-owned planner dialog, which
  has conflict checks, rollback attempt, and one undo/history entry. The dialog
  now exposes task-oriented text insertion with a default
  before-extension position, contextual regex capture tokens, and highlighted
  preview changes; its viewport-level surface is resizable even when invoked
  from a narrow split pane. Both listers also route a one-file **Open With**
  request to the Linux GIO-backed
  chooser, with profile-scoped remembered extension associations, OS-default
  fallback, and File Operations settings management. Native application IDs
  are revalidated by Rust before launch; other platforms continue to use the
  system default. Manual Linux acceptance passed July 31, including secondary
  multi-selection, a custom sequential-number separator, and Open With.
- Modal task dialogs require explicit dismissal through X, Cancel, Escape, or a
  successful action. Their backdrops are inert; transient menus, popovers, and
  the Command Palette retain click-away dismissal.
- Split-pane file workflows and internal file transfer are delivered. Linux
  external drag-out has passed documented manual Omarchy/Wayland validation.
- Per-profile settings and theming are delivered: built-in themes, System
  mode, local declarative theme packs, and read-only Omarchy synchronization.
- Declarative VS Code-compatible color, file-icon, and product-icon themes can
  be installed from a local `.vsix` or the opt-in Open VSX browser. The Rust
  boundary validates archives, stores assets, and owns network access.
  Extension JavaScript, native code, commands, and webviews are never run.
- The unphased main-toolbar customization is delivered. Settings → Main
  Toolbar controls enabled state, icon-only versus icon-and-label display,
  action visibility, ordering, and reset; configuration is normalized and
  persisted per profile in Settings schema v14.
- Phase 11 has a discoverable Help → Keyboard Shortcuts dialog generated from
  the command registry, a theme-driven visible-focus fallback, consistent
  dialog initial focus/Tab containment/Escape dismissal, and status/alert
  semantics for file-list, split-pane, preview, and explorer state feedback.
  Final local regression passed: TypeScript, 597 frontend unit tests, 148
  `solid-tree` tests, 107 Rust tests, strict Clippy, production build, and
  `git diff --check`.
- The declarative extension validation workstream is complete. The documented
  baseline is clean TypeScript, desktop build, diagnostics, and `git diff
  --check`; 592 frontend unit tests, 148 `solid-tree` tests, 107 Rust tests,
  and 93 deterministic Edge E2E tests pass.
- The Windows browser-platform validation follow-up is complete. On August 5,
  the configured Edge suite (`bunx playwright test --project=edge --workers=4`)
  passed on Windows with 138/138 tests green after targeted trace-first
  investigation and test-hardening updates. The selected layout Windows visual
  baselines remain committed under
  `tests/e2e/lister-sections.spec.ts-snapshots/*-edge-win32.png`.

## Next Work

**Selected Lua-first extension foundation (September 11):** ADR-026 now makes
Lua 5.4 Tycho's native customization/plugin language, with the configurable
application toolbar as its first proving surface. A cross-platform
`tycho-lua-host` Phase 0 proof builds and passes focused unit/process tests for
version/session negotiation, safe scalar evaluation, removed privileged and
code-loading globals, malformed/oversized protocol recovery, sanitized errors,
and script, memory, and instruction limits. A lazy Rust supervisor now owns
bounded lifecycle, failed-child reaping, and fresh-session restart. Versioned
contracts define validated identities, explicit capability grants, and
generation-owned command/toolbar registrations, but expose no `tycho.*`
capability. Toolbar schema version 1 now validates recursive typed actions,
globally unique IDs, a 256-item cap, three menu levels, and parsed scalar/list
templates without executing them. ADR-027 selects one migrated application
toolbar, Rust-owned structured process execution, bounded output, and local
non-exportable executable trust. The standalone test-only process probe verifies
direct argv/cwd fidelity and bounded child kill/reap behavior, completing Phase 0.
Phases 1 through 3 are complete. The frontend now migrates legacy toolbar settings into the
profile-owned schema-v1 tree and provides immutable recursive edits plus a
draft-based Settings editor for structure, icons, typed actions, executable
paths, arguments, working directory, validation/preview, duplicate,
import/export, and reset. The toolbar now renders recursive menus, submenus,
separators, and measured overflow with keyboard/focus accessibility and central
Tycho command routing. Native executable actions now use local non-exportable
approval, current-platform mappings, Rust-owned template expansion/path validation,
direct process launch, bounded output, timeout, cancellation, and typed outcomes.
Next execute the Phase 4 sequence in the portable checkpoint above; do not add
plugin or privileged Lua APIs. Open VSX
executable support remains a curated compatibility lane. See
[MVP3](../MVP3/README.md) and
[Configurable Application Toolbar](../PLANS/CUSTOM-APPLICATION-TOOLBAR.md).

**Cross-platform startup splash screen (August 17):** Implementation is ready
for remaining macOS and Linux development/reduced-motion acceptance. Tauri now
opens a compact, static `splashscreen` webview while the
explicitly labelled `main` window stays hidden. After `WorkspaceShell` paints
its first frame, a guarded native command shows and focuses `main`, then closes
the splash. Hidden WebKitGTK renderers can suspend animation frames, so the
notifier has a one-shot 250 ms fallback while retaining Rust's eight-second
recovery deadline. The splash is offline, carries the display-only version placeholder
`0.1.0-alpha-mvp2`, and respects reduced-motion preferences. Focused notifier
tests, Rust tests, web build, and Windows desktop packaging pass. The strict
formatter check is blocked by unrelated existing Rust formatting drift. Native
development-launch acceptance passed August 18: the splash appeared first,
focus transferred to the main window, and the splash closed cleanly. Packaged
Windows acceptance passed August 25: splash presentation, focus transfer,
taskbar behavior, and reduced motion were all confirmed. Packaged Linux
acceptance passed August 31 on Omarchy/Hyprland 0.56.2 at 1.6 scale:
compositor event order and monitor video captured the painted splash closing
before the mapped main window received focus. macOS acceptance plus Linux
development and reduced-motion checks remain. The final
Windows build produced fresh MSI and NSIS artifacts.
Resume from [Startup Splash Screen](../PLANS/STARTUP-SPLASH-SCREEN.md); do not
change package/Cargo/Tauri release versions or add GitVersion within this work
item.

**Current validation baseline (August 25):** TypeScript, 648 frontend unit
tests, 148 `solid-tree` tests, 155 Rust library tests, 13 helper tests, two
shell-host protocol tests, strict all-target Clippy, production web/desktop
builds, 36/36 focused lister Edge tests, the full 153/153 Edge suite, and
`git diff --check` pass. Repository-wide `cargo fmt --check` still reports
pre-existing drift only in untouched files; the changed Rust files are clean.
The final bundles containing the rendered-menu stability fix are
`src-tauri/target/release/bundle/msi/tycho-tauri_0.1.0_x64_en-US.msi` and
`src-tauri/target/release/bundle/nsis/tycho-tauri_0.1.0_x64-setup.exe`.

**Next-session priority:** select the next work from the roadmap. Linux KDE
and packaged splash acceptance are complete; Linux development/reduced-motion
and macOS splash checks remain platform follow-ups, and macOS Services is still
unimplemented. Windows packaged splash and disposable real-filesystem ZIP
acceptance are complete. Treat Hybrid ranking/promotion as
a new, explicitly scoped product effort, not as unfinished Windows-provider
plumbing.

> **Current File Lister state:** The detailed historical entry below is
> superseded. ADR-018's composable multi-mode File Lister is complete through
> its automated Phase 9 matrix: Clean, Balanced, Section Focus, and Inspector
> share one pane-aware controller and command model; Tree repeats synthetic
> Directories/Files groups; and native hidden metadata powers tab-local
> Ctrl/Cmd+H controls. The evidence is 33 focused Chromium lister tests, 18
> focused file-operation tests, and four committed selected-layout visual
> baselines. User-reported manual acceptance passed on Linux and Windows on
> July 31, including Linux dotfiles plus Windows native Hidden-attribute and
> dot-prefixed entries. The Windows hidden-items control handled both
> categories without mutating filesystem attributes. The completed delivery
> plan and manual acceptance artifacts were retired to Git history on August
> 12. ADR-018, the architecture guide, and the user manual are the maintained
> sources for current behavior. Future File Lister enhancements are a separate,
> not-yet-scoped roadmap workstream rather than unfinished ADR-018 delivery.

**Standalone File Lister presentation refinement (August 12):** the first
post-ADR-018 enhancement is implemented locally without state, persistence,
command, or IPC changes. Clean now uses compact View and Sort/Organization
capsules backed by the complete shared options dialog; Balanced retains its
adaptive inline command bar; Section Focus gives prominent section headers a
pane-local sort-direction action; and Inspector renders as a collapsible
vertical sibling rail in both listers. TypeScript and all 31 non-visual
Chromium tests in `lister-sections.spec.ts` pass on Linux. The layouts were
inspected at full and split widths in Chromium. Next validation is to refresh
and approve the four `*-edge-win32.png` selected-layout baselines on Windows;
do not replace them with Linux Chromium captures.

The reusable manual acceptance path for this presentation work and the
Settings dialog is maintained in
[Manual Testing: File Lister And Settings](../MANUAL-TESTING.md).

1. **Settings UX redesign:** complete. The dialog has grouped/searchable
  desktop navigation, a horizontal category rail at narrow dialog widths,
  responsive Appearance and File Lister field grids, compact grids for
  independent Status Bar, General pane-display, and File List Column toggles,
  and separate local-install, registry, and inventory blocks for Extensions.
  Its desktop size and position persist as application UI state; it can be
  dragged by its header, stays capped to the current viewport on
  smaller/scaled displays, and can be restored to the centered default with
  the header's **Reset settings window size and position** control. It remains
  an in-app dialog, so moving it to another physical monitor requires moving
  the Tycho window itself.
  Existing setting IDs, commands, persistence, focus trap, Escape behavior,
  and declarative-extension boundary remain unchanged. Focused Edge coverage
  passed for appearance/extensions, activity/status, file lister, pane
  feedback, and file-list columns.

  The File Lister settings card presentation now also takes its visual cues
  from the selected multi-mode rendering: layered dialog and navigation
  surfaces, a clearer selected state, and decorative per-mode anatomy previews
  for Clean, Balanced, Section Focus, and Inspector. The native radio inputs
  remain the accessible source of truth; previews are explicitly hidden from
  assistive technology. File Lister Defaults uses the same native-radio
  approach, presented as labelled segmented toggle controls for visibility,
  new-tab organization, and density. At wider dialog widths each control group
  aligns beside its setting explanation; it stacks below the explanation when
  the dialog becomes narrow. Focused Settings and File Lister Edge coverage
  passed after this refinement.

  Appearance → Style now presents Layout density and Corner radius as real
  segmented toggle buttons instead of selects. Each group uses native buttons
  with a mutually exclusive `aria-pressed` state, keeps every option in the
  normal Tab order, and continues to write through the existing profile-owned
  density and radius settings. The groups share File Lister's visual language
  while File Lister retains its native-radio Arrow-key contract. The focused
  Appearance suite passed 11/11 with local Playwright Chromium on August 12;
  TypeScript diagnostics and `bun run typecheck` were also clean. Microsoft
  Edge was unavailable on this Linux host, so the configured Edge project was
  not rerun locally for this presentation-only refinement.

    **Settings UX continuation phases (carry-over plan):** These are follow-up
    polish phases, not missing MVP2 behavior. Targeted automated acceptance is
    complete: `appearance.spec.ts` verifies the narrow category rail scrolls,
    all ten categories remain reachable, the active category is announced with
    `aria-current`, initial focus enters the dialog, focus wraps within it, and
    Escape dismisses it. File Lister layout radio cards also respond to
    Arrow-key selection while updating live chrome. The focused Edge suites
    passed on August 6, 10, and 11, 2026. The full configured Windows Edge
    suite also passed 142/142 on August 11, followed by `bun run typecheck`
    and `git diff --check`.

    1. **Desktop manual acceptance:** Open every Settings category at a wide
      dialog width and again below the 620px container-query breakpoint.
      Confirm labels, buttons, selects, and checkbox grids neither clip nor
      overlap; the narrow category rail must scroll horizontally and the
      content must remain vertically reachable. Test General, Appearance,
      Extensions, File Operations, Terminal, Activity Bar, Main Toolbar,
      Status Bar, File List Columns, and File Lister.
    2. **Assistive-technology acceptance:** The keyboard focus-wrap and Escape
      contracts are covered in Edge. Starting at the dialog's
      initial focus, use Tab and Shift+Tab through category search, category
      navigation, radio layout options, selects, checkboxes, color input,
      reorder buttons, and destructive/clear association actions. Confirm
      focus remains visibly distinguishable and each control's accessible name
      remains useful with the selected assistive technology.
      Preserve existing accessible names; do not replace real controls with
      click-only containers.
    3. **Additional responsive regression coverage:** If manual acceptance exposes a
      responsive defect, add the smallest targeted Edge assertion or visual
      capture before fixing it. Keep the test focused on the affected category
      rather than creating a cross-product viewport matrix. The existing rail
      and keyboard baseline is `appearance.spec.ts`; category-specific
      starting points are `activitybar-statusbar.spec.ts`,
      `metadata-panel-columns.spec.ts`, and `lister-sections.spec.ts`.
    4. **Feedback-driven refinement:** Address only concrete issues from the
      first two phases, one category at a time. Prefer the shared Settings
      classes in `src/App.css`; retain the state handlers and profile
      persistence in `src/mainview/components/SettingsDialog.tsx`. Do not
      change settings schema, tab-owned lister presentation semantics, or the
      declarative-extension security boundary for visual polish.

    **Per-slice validation:** Run the relevant focused Edge spec with
    `bunx playwright test <spec> --project=edge --workers=1`, then
    `bun run typecheck` and `git diff --check`. Update this handoff with manual
    acceptance findings or any new remaining issue before ending the session.
2. **Deferred platform follow-up:** validate the experimental copy-only
  macOS external drag-out bridge on a real Mac (Finder, desktop, an editor
  target, edge/Alt handoff, multi-file drag, and cancellation). This remains
  incomplete and skipped for now because no macOS validation host is
  available. Do not advertise macOS drag-out as supported until that matrix
  passes.

## Constraints That Must Survive

- Keep native responsibilities behind small, typed Tauri commands. Validate and
  sanitize filesystem paths in Rust; never use panic-based command flow.
- On Windows, strip `\\?\` verbatim prefixes before canonicalized paths reach
  shell, OS, clipboard, or drag APIs.
- Do not add module-level `@tauri-apps/api` imports other than `core` in
  components that render in web-mode tests. Lazy-load inside a runtime guard
  and handle failures.
- Preserve the declarative extension boundary. Do not weaken archive/path/SVG
  validation, registry origin and redirect constraints, payload limits, or TLS
  verification to accommodate a theme.
- Do not begin the MVP3 executable plugin runtime incidentally. MVP2 theme
  extensions are intentionally data-only, not a plugin host.

## Validation Guidance

Use the current commands and project conventions in
[../DEVELOPMENT-TOOLS.md](../DEVELOPMENT-TOOLS.md) and
[../SCRIPT-COMMANDS.md](../SCRIPT-COMMANDS.md). For Playwright, the configured
project is `edge`; use the project-specific invocation from
[../AGENTS/CODING-GUARDRAILS.md](../AGENTS/CODING-GUARDRAILS.md).
The direct file-list-controller unit test intentionally mocks Solid's minimal
store API because Vitest's current resolved Solid store export lacks
`DEV.registerGraph`; use `bun run test:ts -- tests/unit/fileListController.test.ts`
for its focused regression rather than treating that environment limitation as
an application failure.

## Phase 11 Manual Acceptance Checklist

Run this checklist in a desktop build after the automated suite. Record any
failed item with the active theme, density, OS, and reproduction steps.

1. **Keyboard focus:** Use `Tab` and `Shift+Tab` through the menu bar,
  activity bar, main toolbar, panel controls, tabs, file-list controls, and
  Settings. Every enabled control must show a visible, theme-appropriate
  focus indicator; disabled controls must not receive focus.
2. **Dialog focus management:** Open Settings, Manage Profiles, Keyboard
  Shortcuts, Command Palette, Open With, conflict resolution, file-operation,
  and library dialogs. Each must receive focus on open, wrap focus at both
  ends with `Tab`/`Shift+Tab`, dismiss with `Escape`, and keep an inside click
  from closing the dialog. Verify backdrop dismissal only where intended.
3. **Shortcut discoverability:** Open **Help → Keyboard Shortcuts** and
  confirm the list reflects active commands and bindings. Open the command
  palette with `Ctrl/Cmd+Shift+P`, filter commands, execute one, and confirm
  it closes and performs the selected action.
4. **File-list state feedback:** In the primary lister and each split pane,
  test List, Tree, Icon, and Grid presentations. Confirm loading feedback,
  an empty directory, a no-filter-matches state, and a directory-load failure
  are distinguishable and announced by a screen reader where available.
5. **Preview and Explorer feedback:** Confirm Preview handles no selection, a
  directory, supported text/image/media, loading, and an unavailable or
  unsupported file. Confirm Explorer reports an unavailable location or load
  failure. In particular, verify that preview loading and error feedback are
  announced with the appropriate urgency.
6. **Visual resilience:** Resize from a narrow to a wide desktop window;
  switch built-in themes, density, and radius settings. Check for clipping or
  overlap in menus, tabs, toolbar labels, side-panel controls, status bar,
  Settings, and dialogs. Verify overflowing panel and terminal tabs support
  wheel/trackpad scrolling, arrow controls, and active-tab reveal.

## Retired Session Detail

Older session snapshots and stale test ledgers were intentionally removed from
the active documentation set on July 29, 2026. Use Git history when a past
implementation decision, test identifier, or intermediate debugging record is
needed. Current architectural commitments belong in
[../DECISIONS.md](../DECISIONS.md), and current delivery state belongs in
[../STATUS.md](../STATUS.md).
