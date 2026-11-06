# Cross-Platform Action Providers

> **Workstream status:** Phases 0 through 2 completed August 17, 2026.
> This is a standalone
> post-MVP2 effort. It does not start the MVP3 executable plugin runtime or
> relax Tycho's declarative-extension security boundary.

## Goal

Give files and folders relevant, type-aware actions from Tycho and the host
desktop while keeping common commands in the first popup near the pointer.
One broker supplies the UI regardless of whether an action comes from Tycho,
Windows Shell, KDE, GNOME/GIO, macOS Services, or the future plugin host.

## Product Contract

### Presentation Modes

All three modes are profile settings and must remain user-selectable:

| Mode | First popup |
| --- | --- |
| **Tycho-rendered** | App-owned menu containing common actions and every safely representable provider action. Non-translatable actions retain a full native fallback entry. |
| **Native** | Platform-owned menu with a small Tycho-owned section for common commands the native surface does not provide. |
| **Hybrid** | Tycho menu with common, pinned, learned, and safely translated actions plus a top-level entry for the complete native menu. Recommended after native-provider acceptance. |

The applicable high-frequency actions must not require a submenu: Open or Open
in New Tab, a type-specific primary action such as Extract Here, Open With,
Cut/Copy/Paste, Rename, Delete, and Properties or Copy Path as space and
selection context allow. Their order and pointer targets remain stable while
native providers load asynchronously. Destructive actions stay in a fixed,
separated section and are never automatically promoted.

Settings also expose per-provider `Inherit`, `Inline`, `Submenu`, `Native`, and
`Hidden` choices, restricted to modes reported by that provider. Command
Palette entries can open the current selection once in any available mode
without changing profile settings.

### Failure Behavior

- Tycho actions appear immediately and remain available when any provider
  times out, crashes, returns malformed data, or becomes unavailable.
- Native-host failure falls back to the Tycho-rendered common menu.
- Translation failure keeps translated actions and a complete native entry.
- Hybrid native-entry failure leaves common and translated actions usable.
- Unsupported modes fall back only through capabilities reported by the
  provider. One concise status or diagnostic indication replaces repeated
  modal errors.
- Invocation tokens are short-lived and revalidated against the current
  selection. The webview never receives command lines, CLSIDs, or arbitrary
  native payloads.

## Platform Findings

### Windows

Windows exposes the broadest reusable shell surface. An `IShellFolder` can
return `IContextMenu`; `QueryContextMenu` populates an `HMENU`, and
`InvokeCommand` executes the selected item. Dynamic and owner-drawn menus need
`IContextMenu2`/`IContextMenu3` message forwarding. Windows 11 also uses
`IExplorerCommand`, but third-party and compact-menu behavior varies, so Tycho
must not promise pixel-for-pixel File Explorer parity.

Shell handlers are third-party COM DLLs that can hang or crash their host.
Full discovery and invocation therefore run in a Windows-only helper process,
never inside `tycho-tauri.exe`.

### Linux

Linux has no desktop-neutral API for arbitrary file-manager actions. GIO
`AppInfo` supplies registered applications and Open With, not Nautilus or
Dolphin extension commands. KDE service-menu `.desktop` files can be parsed
from XDG `kio/servicemenus` locations. Dynamic Dolphin C++ action plugins and
Nautilus Python/C extensions are host-specific and must not be loaded by
Tycho.

### macOS

AppKit Services can be hosted through an application's Services `NSMenu` and
invoked with an `NSPasteboard`; UTType supplies type classification. Finder
Sync and Finder-only Quick Actions are Finder-hosted extension points and do
not provide a general API for another file manager to import every Finder
command.

## Provider Contract

`ActionContext` contains canonical selected paths, containing directory,
file/directory mix, type hints, selection count, invocation surface, screen
coordinates, and modifiers.

`ActionDescriptor` contains a stable action ID, provider ID, localized title,
optional sanitized icon, kind (`command`, `submenu`, `nativeMenu`, or
`separator`), enabled/checked/destructive/admin flags, children, pin and rank
eligibility, optional failure reason, and an opaque expiring invocation token.

TypeScript providers supply app-owned and future plugin actions. Rust native
providers own OS discovery and invocation. The frontend broker merges,
deduplicates, ranks, and cancels provider responses without exposing source
details to the menu renderer. A `nativeMenu` descriptor is intentional: some
host-owned menus cannot be translated safely or completely.

## Delivery Plan

### Phase 0: Contract And Windows Risk Spike

- [x] Record the approved product and platform contract in this maintained
  plan.
- [x] Add ADR-019 for provider ownership, native-menu escape hatches, and
  crash isolation.
- [x] Add typed `ActionContext`, `ActionDescriptor`, provider capability, and
  invocation-result contracts without changing current menu behavior.

**Translation groundwork (August 16, 2026):** The helper now accepts an
inspect-only `describeMenu` request. It creates and populates the Shell `HMENU`
inside its isolated COM apartment, returns only readable top-level leaf labels
with enabled/checked state, and always requires the complete native fallback.
Submenus, separators, owner-drawn entries, invalid command IDs, and all
invocation remain outside this snapshot. The request is session-bound and a
stale descriptor session is rejected before path or Shell work. The supervisor
and typed Tauri IPC endpoint validate the response before it can reach the
frontend. The helper retains one short-lived descriptor session and the
supervisor issues opaque, expiring, one-time tokens only for enabled entries.
Tokens contain no path, modifier state, or Shell command ID; consumption invokes
the retained helper session and immediately recycles that process. An abandoned
descriptor session is reaped after its 30-second token window, and an older
expiry task cannot tear down a newer session. Opening the full native fallback
invalidates descriptor tokens and starts a fresh helper containment session.
Before invocation, the helper canonicalizes the active selection and rejects a
token when it no longer matches the descriptor session.
Consumed, expired, or invalidated translated-action tokens return a typed,
path-free unavailable result. Both panes restore focus and show a safe prompt
to reopen the menu; ordinary cancellation remains quiet.
Tycho-rendered and Hybrid menus
now render eligible token-bearing leaves while retaining **System actions...**
as the complete fallback. Windows Shell publishes the fallback immediately,
then asynchronously replaces it with translated entries plus the fallback; the
sidecar-specific discovery bound is three seconds. Token-bearing responses are
never broker-cached; each popup gets a fresh descriptor session. Windows manual
acceptance is partially complete: Tycho-rendered normal and Shift menus on
`Archive.zip` retained the fallback, the Shift menu scrolled to reach it before
opening the native Windows menu, and safe translated actions were accepted in
both panes and Hybrid. UI-hosting canonical verbs, including `properties`, are
native-only and remain available through the complete fallback. For a single
filesystem item, the helper recognizes the native `properties` verb and uses
`SHObjectProperties` so Windows receives the selected item's correct property-
sheet context; user acceptance passed on August 16. The Phase 2 failure matrix, covering
ZIP, text, and folder selections, passed August 17; the abandoned-session
expiry check remains pending.
After installed-build feedback on August 25, the shared rendered menu fixes its
position, width, and viewport-bounded maximum height from the initial action
set. Asynchronous Windows descriptors now append inside that stable,
scrollable surface instead of moving or widening the popup; follow-up user
screenshots accepted the behavior.

- [x] Build a Windows-only helper proof that initializes a COM STA, resolves a
  single or same-parent multi-selection, acquires `IContextMenu`, handles
  `IContextMenu2/3`, displays a popup, and invokes the selected command.
- [x] Prove protocol handshake, timeout, termination/restart, stale-session
  rejection, and focus return. Test Windows ZIP extraction and one installed
  third-party handler when available.

**Gate:** A real shell action can run without loading its extension into
`tycho-tauri.exe`, and helper failure leaves Tycho responsive.

**Phase 0 evidence (Windows 11, August 13, 2026):**

- `tycho-shell-host` is a separate Cargo binary. It owns the COM STA, hidden
  forwarding window, Shell PIDLs, `IContextMenu`/`IContextMenu2/3`, popup, and
  offset-based `InvokeCommand`; no Shell extension is loaded into
  `tycho-tauri.exe`.
- The bounded JSON-lines protocol negotiates version 1 and issues a fresh
  session ID. Missing/stale sessions, malformed requests, empty selections,
  cross-parent selections, and requests over 1 MiB return structured errors.
  Oversized lines are bounded while reading and drained before the next
  request, rather than being fully allocated first. Wire fields use camelCase
  for the future TypeScript client.
- Six helper unit tests and two real-process integration tests pass. The
  process tests cover handshake, stale-session rejection, clean shutdown,
  forced termination, reaping, restart, and fresh-session negotiation.
- Manual native popup acceptance passed for one file, two same-parent files,
  and a disposable ZIP. `Copy`, `Open with Code`, and Windows `Extract All...`
  dispatch returned `outcome: invoked`; extraction output was intentionally
  not part of this Shell-dispatch proof.
  The menu populated installed VS Code, Sublime Text, OneDrive, CrowdStrike,
  and other handlers. No 7-Zip or WinRAR CLI was available on `PATH`, so those
  specific products were not tested.
- A blocked popup was killed after the watchdog deadline; a replacement helper
  immediately handshook and shut down with exit code 0. Focus returned after
  normal invocation and forced termination.
- Full evidence: 115 Rust library tests, 6 helper unit tests, 2 helper process
  tests, 606 frontend unit tests, strict all-target Clippy, production MSI and
  NSIS packaging, diagnostics, and `git diff --check` pass.
- The global `bun run typecheck` remains blocked by four pre-existing missing
  Node-type diagnostics (`fs/promises` and `Buffer`) in the untouched
  `lister-sections.spec.ts` and `profile-management.spec.ts` E2E files. The
  new provider contract has clean diagnostics and focused test coverage; this
  workstream did not absorb that unrelated test-tooling repair.
- Native popup tests are visible user interactions. Future automated or manual
  runs must announce the popup in advance and state exactly what the operator
  should click; never launch one as an unannounced validation side effect.

### Phase 1: Broker, Shared Menu, Settings, And Tycho Provider

- [x] Extract primary and secondary menu assembly into one accessible
  `ActionMenu` and `actionBroker`; preserve focused-pane operation ownership,
  Trash restrictions, and virtual-path exclusions.
- [x] Adapt existing pane commands into `TychoProvider` without duplicating
  file-operation logic.
- [x] Add a profile-owned Context Menu settings category: global mode,
  provider sources, per-provider presentation, promoted-slot cap, one-shot
  overrides, and capability-aware fallback.
- [x] Open immediately with stable Tycho actions; merge asynchronous provider
  results without moving existing targets. Cancel stale requests and bound
  provider latency and descriptor caches.
- [x] Add portable ZIP Extract Here, Extract To, and Compress to ZIP actions
  with traversal, symlink, expanded-size, compression-ratio, collision,
  cancellation, progress, and destination-refresh safeguards.

**Phase 1 evidence (Windows 11, August 13, 2026):**

- Primary and secondary listers render the same accessible `ActionMenu`, and
  the provider-neutral broker preserves app-owned action positions while
  bounded asynchronous results arrive. Provider requests have cancellation,
  stale-response suppression, registration-order publication, a 150 ms
  default latency bound, and a five-second descriptor cache.
- Settings schema v16 owns Context Menu mode, provider enablement,
  presentation overrides, and promoted-slot limits per profile. Old snapshots
  migrate to safe defaults, invalid/future data falls back defensively, and
  the Tycho provider cannot be disabled by imported or corrupt data.
- Extract Here, Extract to..., Extract to `<generated folder>/`, and Compress
  to ZIP are available for compatible ordinary-file selections in both panes.
  Extract to... opens the native folder chooser and extracts directly into the
  selected existing or newly created folder after conflict preflight. The
  generated action displays the ZIP-derived, collision-safe destination in
  the first popup (for example, `Extract to Archive (1)/`) and Rust computes
  the authoritative target again at invocation. Rust rejects traversal,
  symlinks, duplicate targets, oversized entries/totals, suspicious
  compression ratios, and collisions. Extraction is staged before
  finalization; failed or cancelled operations remove staging/partial ZIPs.
- Extract Here inspects top-level destination collisions before decompression
  and reuses Tycho's conflict dialog. Cancel performs no extraction; Keep Both
  renames incoming roots (`name (1).ext`), Skip leaves conflicting roots
  untouched while extracting non-conflicts, and Replace merges incoming
  directories while replacing only colliding files. Rust reapplies the chosen
  policy at staged finalization so races cannot silently overwrite data.
- Archive work runs on Tauri's blocking pool. Request-scoped atomic
  cancellation is checked between 64 KiB chunks, progress events are
  throttled and keyed by request ID, and the persistent progress toast exposes
  Cancel. Completion refreshes both pane destinations; cancellation reports a
  non-error result and leaves no final output.
- Transient file-operation feedback is visualized only through toasts. The
  former in-flow workspace status strip is now a visually hidden live region,
  preserving screen-reader announcements without momentarily shifting tabs,
  breadcrumbs, or file rows during refresh.
- Post-completion manual acceptance caught a serde field-name mismatch in the
  archive request boundary: TypeScript sent `archivePath`, `sourcePaths`, and
  `destinationDirectory`, while Rust struct-variant fields still expected
  snake_case. The request enum now applies camelCase to variant fields, with a
  regression test covering all three frontend request shapes.
- Automated evidence: 129 Rust library tests, six Shell-helper tests, two
  helper process tests, strict all-target Clippy, 52 focused frontend unit
  tests, 26 file-operation/split-pane Edge tests, 12 Context Menu/Appearance
  Edge tests, five Inspector Edge tests, production frontend build, production
  desktop MSI/NSIS packaging, diagnostics, and `git diff --check` pass.
- Global `bun run typecheck` remains blocked only by the four documented,
  pre-existing Node-type diagnostics in `lister-sections.spec.ts` and
  `profile-management.spec.ts`. Repository-wide `cargo fmt --check` likewise
  reports existing formatting drift in untouched Rust files; the new
  `archive.rs` is formatted directly.

**Recommended manual acceptance:** On a disposable folder, test Extract Here,
Extract to... with an existing and newly created folder, generated-folder
extraction, single- and multi-selection Compress to ZIP, a destination
name collision, and cancelling a large extract and compression. Repeat one
operation from the secondary pane. Confirm progress remains responsive, both
panes refresh, collision names are safe, and cancellation leaves no
`.tycho-extract-*` directory or partial ZIP. These checks use only Tycho UI;
no native popup is expected in Phase 1.

**Manual acceptance (Windows 11, August 25, 2026):** The disposable
real-filesystem matrix passed for Extract Here, Extract to an existing and a
new folder, generated-folder extraction, single- and multi-selection Compress
to ZIP, destination collisions, and one secondary-pane operation. Progress and
pane refresh remained responsive. Cancelling a large extraction and
compression left no `.tycho-extract-*` staging directory or partial ZIP.

**Gate:** Both panes use one broker and menu; settings migrate old profiles;
ZIP actions are hardened; existing operations and Trash behavior remain green.

### Phase 2: Windows Shell Provider

**Foundation started (August 14, 2026):** The main process now owns a lazy,
Windows-only Shell-host supervisor. It resolves the bundled sidecar beside the
Tycho executable, verifies the protocol-version/session handshake before use,
enforces a 1.5-second protocol deadline and five-minute interactive-menu
watchdog, gracefully shuts down a responsive
child before falling back to kill-and-reap, and restarts it on the next probe.
Three consecutive start, transport, or protocol failures pause new helper
launches for ten seconds. Each helper is attached to a private kill-on-close
Windows Job Object so forced reaping also terminates its descendants.
While an interactive native menu owns the single helper, later availability
probes return an immediate structured busy status so Tycho's own context menu
never waits behind that popup.
Cancelled and failed native popups retire their helper, so the next request
starts a fresh COM apartment and owner window rather than reusing third-party
Shell handler state. A successful native command retains its helper only while
Windows-owned modeless UI requires that process and owner window; the helper
is recycled before the next native request or when Tycho exits.
`get_windows_shell_provider_status` exposes a typed availability check with
stable, path-free diagnostic code/message pairs for unavailable states, and
the explicit `show_windows_shell_menu` command
executes the session-bound menu request without exposing Shell command data to
the webview. Both file-lister row menus use the shared broker to append the
opaque **System actions...** entry only when the Windows provider is enabled
by the active profile. The entry dismisses Tycho's menu before explicitly
opening the native popup and refreshes the affected pane after an invoked
command. Shift is captured from the `System actions...` pointer-down event and
also sampled with `GetAsyncKeyState(VK_SHIFT)` in the helper before
`QueryContextMenu`. The manual same-file acceptance on August 15 established
that this opens the expected legacy menu and exposes its extended verbs.
Automated validation mocks this IPC and does not display a native popup.

**Shift extended-verb acceptance (August 15, 2026):** On the same
`Archive.zip` test file, normal Tycho activation emitted `extended=false`,
`physicalShift=false`, and `queryFlags=0x0`; the Shift-held activation emitted
`extended=true` at the frontend, Tauri, supervisor, and helper boundaries,
`physicalShift=true`, `effectiveExtended=true`, and
`queryFlags=0x100` (`CMF_EXTENDEDVERBS`). The Shift legacy menu added
**Open in new process**, absent from the normal native menu. This is the
expected Shift extended verb. The app-owned Tycho menu itself is unchanged.
The opt-in, development-only, path-free trace is retained behind
`localStorage["tycho.windowsShellTrace"] = "1"`; helper diagnostics write to
stderr so JSON-lines protocol stdout remains framed. No behavioral repair or
additional modifier fallback was needed.

**Native-mode protocol groundwork (August 15, 2026):** The helper now accepts
an allowlisted, bounded list of Tycho command IDs, inserts those commands above
the dynamic Shell section with a non-overlapping ID range, and returns the
selected Tycho ID through the supervisor and typed frontend bridge. Malformed
command results are rejected.

**Native-mode UI wiring (August 15, 2026):** When the profile selects Native
mode and the Windows provider confirms availability, primary and secondary row
context requests open the isolated Windows menu directly. Applicable enabled
Tycho commands are inserted first, and a selected Tycho ID routes back through
the existing pane command boundary. A failed/unavailable availability probe
leaves the app-rendered context menu open as the fallback. Tycho-rendered and
Hybrid presentation still use the existing **System actions...** entry.

**Native-mode validation follow-up (August 16, 2026):** Manual acceptance
confirmed that Native opens the Windows menu directly, supports first- and
later-popup `Escape`/click-away dismissal, exposes extended verbs when opened
with Shift, and does not flash Tycho's rendered menu. Tycho-rendered and Hybrid
retain their app-owned menus without Shift. The Native route had briefly mounted
Tycho's menu while asynchronously probing availability, causing a visible flash
and potentially competing focus/event handling before the Shell popup opened.
Native requests now wait for that probe before mounting any app-owned menu;
unavailable and failed probes open the rendered fallback.

**Native popup placement (August 16, 2026):** Browser `clientX`/`clientY`
coordinates are relative to the WebView's client area, while `TrackPopupMenuEx`
requires physical desktop coordinates. The Tauri command now adds the native
client-area origin after DPI scaling, keeping the popup aligned with the
right-click location on multi-monitor and high-DPI configurations.

**Packaged helper launch fix (August 17, 2026):** The console-subsystem
`tycho-shell-host.exe` was allocating a visible Windows Terminal window when
Tycho-rendered mode requested descriptors from the installed GUI application.
The terminal reported `0x800700E8` (the protocol pipe being closed) on normal
helper shutdown. The supervisor now starts the fully piped helper with
`CREATE_NO_WINDOW`, preserving the isolated protocol without creating a
visible terminal. The production MSI and NSIS bundles built successfully, and
the updated installed application was accepted on Windows without admin
rights: a Tycho-rendered right-click shows no terminal window.

- [x] Promote the proof into a versioned `tycho-shell-host` sidecar with
  bounded request framing, canonical path checks, process/job cleanup,
  watchdog, circuit breaker, and structured diagnostics.
- [x] Implement Native mode using `TrackPopupMenuEx` and full dynamic-menu
  message handling. Insert applicable Tycho common commands at the top and
  return their stable IDs to the main process. Windows acceptance passed August
  16, including direct presentation, dismissal, Shift verbs, and no flash.
- [x] Implement Tycho-rendered mode by sanitizing the populated `HMENU` into
  descriptors while retaining **System actions...** for owner-drawn,
  unreadable, or dynamic commands. Safe top-level leaves now render through
  opaque one-shot tokens; Tycho-rendered fallback acceptance passed on
  `Archive.zip` for normal and Shift menus, including scrolling a long Shift
  menu to **System actions...** (August 16). Translated action invocation
  acceptance passed in both panes (August 16), and the Phase 2 failure matrix
  passed August 17. Submenus and other non-representable Shell entries remain
  intentionally native-only through the complete fallback. Packaged-app
  acceptance confirmed the hidden helper launch on August 17.
- [x] Implement the current Hybrid platform composition with common and safe
  translated actions in the first popup plus complete `System actions...`
  access. This composition is accepted on Windows and currently matches
  Tycho-rendered mode. Pins, learned ranking, and promoted-slot behavior remain
  unimplemented Phase 4 work; `promotedActionLimit` is persisted but is not
  consumed by menu-model construction.
- [x] Handle timeout, crash, malformed response, stale token, changed or
  missing selection, mixed parents, elevation, cancellation, and focus return.
  The supervisor/protocol safeguards, changed-selection rejection, and
  primary/secondary focus recovery after cancelled or failed Shell completion
  paths are implemented. Consumed, expired, or invalidated translated actions
  now return a typed unavailable completion with a safe reopen-menu prompt.
  Foreground-permission and malformed descriptor-response failures also retire
  the helper before recording a restart-circuit failure.
  Manual failure-matrix acceptance passed August 17 on Windows 11: stale
  translated actions after the 30-second expiry window remained inert with
  focus returned and a safe reopen prompt; ZIP, text, and folder selections
  retained usable **System actions...** fallbacks in Native, Tycho-rendered,
  and Hybrid modes; cancellation and subsequent menu opening remained
  responsive; and an elevation-sensitive action did not hang or crash Tycho.
  UX feedback from this acceptance is deferred to a separate work item.
- [x] Resolve and manually accept Shift extended verbs against a same-file
  legacy-menu baseline. The Shift request supplied `CMF_EXTENDEDVERBS` and
  exposed **Open in new process** on `Archive.zip` (August 15, 2026).

**Gate:** ZIP, text, folder, and third-party actions work in all three modes on
Windows 11, and each mode has a demonstrated failure fallback.

### Phase 3: Linux And macOS Providers

- [x] Implement `KDEServiceProvider` for authorized service-menu `.desktop`
  files. Match MIME/protocol/selection constraints and parse freedesktop Exec
  tokens into structured argv without introducing an implicit shell. The Linux
  backend discovers XDG user then system `kio/servicemenus` files, accepts only
  declarative `Type=Service` entries, and executes a validated argv directly
  with null standard streams. Expiring, one-time tokens bind the command to the
  canonical selection and invocation revalidates that selection.
- [x] Exclude dynamic Dolphin binary plugins and surface the source of
  user-local service menus before first execution. Dynamic plugins, terminal
  wrappers, DBus activation, submenus, unsafe quoting, and unsupported desktop
  field codes are excluded. Settings exposes only path-free runtime
  availability; the KDE inventory command supplies source provenance for a
  future detailed Settings presentation.
- [x] Move existing GIO application discovery behind `GnomeProvider`; do not
  claim or attempt Nautilus extension parity.
- [ ] Implement `MacServicesProvider` through a target-gated AppKit bridge,
  UTType classification, file-URL pasteboards, and a full native Services menu.
- [x] Report Linux provider availability and supported modes to Settings.
  GIO and KDE sources are queried only in Tauri, never offer a Native
  presentation, and return no actions when unavailable. Last native invocation
  failure remains a transient pane-local message rather than persisted state.

**Linux implementation and acceptance evidence (August 31, 2026):** GIO actions
continue to use the existing registered-application path and are rendered in an
opaque-token **Open With** submenu. KDE declarative service-menu actions are
rendered in an opaque-token **KDE Services** submenu in both primary and split
panes. Native Omarchy/Hyprland testing verified user/system provenance,
user-over-system filename precedence, selection applicability, expected
single-file/directory/multi-selection marker invocation, and rejection of
terminal, DBus, shell-wrapper, malformed-quoting, and unsupported-field-code
fixtures. Changed-selection rejection was proven before process spawn in Rust;
Chromium acceptance covered the safe stale-action prompt and focus restoration
in both panes. Focused provider/menu tests, the seven-test pane workflow, and
the Rust stale-selection test pass. macOS Services remains unimplemented and
requires a separately scoped AppKit host; the cross-platform Phase 3 gate is
therefore still open even though the Linux portion is accepted.

**Gate:** KDE service menus, GNOME/GIO actions, and macOS Services pass their
single/multi-selection and failure matrices on real platform hosts.

### Phase 4: Pins, Learning, And Profile Portability

- [ ] Store explicit pins separately from learned rankings. Pins use stable
  provider/action IDs and outrank learned actions.
- [ ] Add Learn Frequently Used Actions, disabled by default. Persist bounded
  aggregate rank data by action ID, coarse type family, and selection shape;
  never store filenames or paths.
- [ ] Never promote destructive, elevated, disabled, unstable-ID,
  native-menu-only, or failed actions. Use thresholds, recency decay,
  hysteresis, and a small promoted-slot cap.
- [ ] Support Per Profile and All Profiles learning storage with an explicit
  merge, keep, or reset choice when switching.
- [ ] Extend profile export/import with independent Favorites, Pinned Actions,
  Learned Rankings, Recent Files, and Usage Statistics choices. Favorites and
  pins default on; recent files and usage statistics default off.

**Gate:** Default installs record no learning data; menus remain stable until
the user opts in; selected pin/ranking data round-trips through versioned
profile exports.

### Phase 5: Future Plugin Provider

- [ ] Keep `PluginProvider` contract-only until MVP3 establishes vetted
  extension lifecycle, permissions, command registration, and isolation.
- [ ] Route future plugin invocations through that command registry and apply
  the same stale-context, ranking, timeout, and source-display rules.

This phase must not execute extension code as part of the current workstream.

## Validation

Every phase runs TypeScript, focused unit tests, focused Edge E2E tests with
four workers, relevant Rust tests, strict target-appropriate Clippy, production
desktop build, diagnostics, and `git diff --check`.

Platform acceptance additionally covers:

- Windows Native/Tycho-rendered/Hybrid modes, first-popup common actions,
  Shift verbs, ZIP/text/folders, multi-selection, 7-Zip or WinRAR when
  available, UAC, cancellation, helper termination, and focus restoration.
- KDE system/user service menus, MIME and selection constraints, hostile
  quoting/field codes, then GNOME/GIO Open With on a GNOME host.
- macOS Services population, UTType filtering, file pasteboards,
  single/multi-selection, success/failure/cancellation, and focus return.
- Stable first-popup geometry, keyboard and screen-reader menu navigation,
  narrow/scaled viewports, and proof that async providers do not move existing
  pointer targets.
- Learning disabled by default, no persisted path/file identity, separate pin
  and ranking stores, and exact filtering for every profile export choice.

Any validation that opens native UI requires explicit advance notice and clear
operator instructions. Headless protocol, failure, and lifecycle tests remain
the default automated path.

Do not mark a provider supported until its native-host matrix passes and the
evidence is recorded in this plan, `docs/STATUS.md`, and the session handoff.
