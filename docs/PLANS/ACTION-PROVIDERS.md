# Cross-Platform Action Providers

**In progress.** Phases 0-2 completed on Windows. Phase 3 passed on Linux;
macOS Services is still to do. Pins, learning and a plugin provider are not
part of the delivered functionality.

## Product Contract

### Presentation Modes

The profile can select a presentation supported by its platform:

| Mode | First popup |
| --- | --- |
| **Tycho-rendered** | App-owned menu containing common actions and every safely representable provider action. Non-translatable actions retain a full native fallback entry. |
| **Native** | Platform-owned menu with a small Tycho-owned section for common commands the native surface does not provide. |
| **Hybrid** | Tycho menu with common and safely translated actions plus a top-level entry for the complete native menu. Pins and learning belong to Phase 4. |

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

## Delivery plan

Windows acceptance included native, translated and hybrid menus, extended
verbs, expiry, cancellation and return of focus. Preserve the isolated Shell
host, safe fallback and opaque one-use action tokens. See the
[context menu guide](../manual/13-commands-and-menus.md#file-context-menus).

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
