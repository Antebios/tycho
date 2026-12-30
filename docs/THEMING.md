# Cross-Platform Theming Architecture

**Status:** Implemented (Phases 1–7; cross-platform manual verification remains)
**Milestone:** MVP2 Basic Per-Profile User Settings Framework
**Related decision:** [ADR-013](DECISIONS.md#adr-013-theming--preference-extensibility-commitments-token-based-styling--capability-driven-rendering)

This document is the canonical implementation plan for Tycho's cross-platform theme system. It builds on ADR-013's CSS-token foundation and introduces Omarchy as the first external platform adapter. Local packs and supported VS Code-compatible extension themes remain declarative and non-executable, while color themes stay independent from workspace style preferences such as density.

## Current Implementation

- Built-ins: Dense Power User (default/fallback), Tycho Light, and Matte Black.
- Runtime: `appearanceStore` resolves Tycho, System, and Omarchy sources and applies complete `--theme-*` tokens at the root boundary.
- Persistence: settings schema version 12; the complete normalized settings snapshot is owned by each workspace profile and included in duplicate/import/export flows.
- Native integration: Rust reads and validates Omarchy `colors.toml`, watches the Omarchy configuration parent so atomic `current` swaps are observed, and emits debounced typed updates.
- Theme packs: local JSON only, 1 MiB maximum, strict known-field/token validation, atomic installation, no overwrite, and safe removal below the app configuration directory.
- Extensions: local `.vsix` installation plus opt-in, category-filtered Open VSX browsing. Install automatically applies the first supplied color/file-icon/product-icon themes; uninstall removes their picker entries and active removed icon selections fall back to None.
- UI: Appearance settings, preview swatches, source/status controls, density/fonts/radius controls, local theme and extension management, and shared commands are implemented.

## Goals

- Preserve the current Dense Power User appearance as the default built-in theme.
- Support built-in and locally installed Tycho themes on every platform.
- Support system light/dark appearance through a generic System source.
- Synchronize live with the active Omarchy palette on Linux.
- Persist appearance and style preferences per workspace profile.
- Keep components dependent on stable semantic tokens rather than theme-specific values.
- Provide one adapter boundary for future GTK, KDE, Windows, and macOS integrations.

## Non-Goals

- Running JavaScript, shell commands, arbitrary CSS, or Tauri commands from theme packs.
- Loading remote assets or executable dependencies from theme packs.
- Executing VS Code extension JavaScript, native code, commands, or webviews.
- Modifying Omarchy, VS Code, GTK, KDE, Windows, or macOS configuration.
- Treating Omarchy as one hardcoded palette.

## Architecture

Tycho resolves appearance in four layers:

1. A **theme source** selects Tycho, System, or an available external adapter such as Omarchy.
2. A **theme definition** supplies a complete or partial declarative palette.
3. The **theme resolver** validates the palette, derives missing values, and produces complete semantic tokens.
4. Independent **style preferences** override constrained style suggestions and control density, fonts, and corner treatment.

The resolved values are applied to `document.documentElement` through CSS custom properties and `color-scheme`. Components consume semantic variables only; selecting a theme must not require component-specific class rewrites.

### Source Precedence

Resolve the active appearance in this order:

1. The explicit Tycho theme selected by the active workspace profile.
2. The external source selected by the active profile, initially Omarchy.
3. The System light/dark source.
4. The safe built-in Dense Power User fallback.

When a selected external source fails during a session, retain its last valid palette and show a non-blocking warning. If it is still unavailable on the next launch, continue through the fallback chain. An imported profile that names an unavailable platform source must remain usable.

## Theme Pack Contract

Theme packs are versioned JSON data stored under Tycho's application configuration directory, for example `<app-config>/themes/<theme-id>/theme.json`. A normalized definition has this conceptual shape:

```ts
interface ThemeDefinition {
  schemaVersion: 1;
  id: string;
  name: string;
  author?: string;
  appearance: "dark" | "light";
  colors: Partial<SemanticColorTokens>;
  style?: {
    uiFontFamily?: string;
    monospaceFontFamily?: string;
    radiusPreset?: "square" | "subtle" | "rounded";
  };
}
```

Explicit user style settings take precedence over optional theme-pack style suggestions. Validation must reject unsupported schema versions, invalid colors, duplicate IDs, rendering-affecting unknown fields, path traversal, symlink escapes, and unsafe asset references. Installation uses validated, atomic local writes and never silently overwrites an existing theme ID. Bundled themes cannot be removed; user-installed themes can.

### Authoring A Local Theme

Create a UTF-8 JSON file matching the contract above. IDs use lowercase letters, digits, and single hyphens; `schemaVersion` is currently `1`. Colors must be `#RRGGBB` values and unknown fields or token names are rejected. A partial `colors` object is allowed because the resolver derives missing semantic roles from the safe Dense Power User fallback. Import the file from **Settings → Appearance → Installed themes** in the desktop app. Theme packs cannot contain CSS, scripts, commands, paths, or remote assets.

## Declarative VSIX Theme Extensions

Tycho also accepts supported declarative contributions from a VS Code-compatible
`.vsix` archive: `contributes.themes`, `contributes.iconThemes`, and
`contributes.productIconThemes`. The archive is staged and sanitized before an
atomic install. Extraction is bounded to 16,000 entries, 8 MiB per retained
file, 64 MiB total retained output, and a compression-ratio limit; unsafe
paths, symlinks, unsupported content, and invalid manifests are rejected.

The installed-extension store reads only declared contribution metadata. Color
theme JSON is adapted to Tycho semantic tokens, while icon-theme manifests are
registered as lazy sources. All contributions are removed when the extension is
uninstalled. The extension `main` field is not an activation mechanism and is
never executed.

Open VSX browsing is an optional acquisition path, disabled by default. It uses
the configured registry for constrained category search and full VSIX download.
Registry URLs require HTTPS except exact loopback hosts. API and metadata
requests remain same-origin; the public `https://open-vsx.org` registry has one
fixed artifact-host exception at `https://openvsx.eclipsecontent.org`. Network
responses, redirects, search queries, and downloads are bounded, and TLS uses
the operating system trust store without an insecure bypass.

## Semantic Tokens

The initial stable token vocabulary must cover these roles:

- Application, panel, elevated, input, and hover surfaces.
- Primary and muted foreground text.
- Borders, separators, and focus outlines.
- Primary/accent, selected, and selection-foreground states.
- Success, warning, error, and informational states.
- Terminal background, foreground, cursor, selection, and ANSI colors.
- Constrained style values for density, UI font, monospace font, and corner radius.

The exact CSS variable names should be normalized from the semantic aliases already present in `src/App.css`. Existing components must migrate away from Dense Power User-specific variables where a stable semantic role exists. Missing optional colors are derived from a complete built-in fallback, never left undefined.

## State And Persistence

An appearance store, or a focused slice of the existing settings store, owns:

- Installed and built-in theme metadata.
- Selected theme source and Tycho theme ID.
- Resolved semantic tokens and `color-scheme`.
- Density, UI font, monospace font, and radius preferences.
- External-adapter availability, synchronization state, and last error.

Extend the versioned settings schema with normalized appearance fields and an atomic snapshot-replacement API. Extend `WorkspaceProfile` to carry a normalized `SettingsSnapshot`, then include it in create, save, duplicate, load, export, and import flows.

Legacy profiles without settings adopt the current global settings snapshot once and are persisted in the upgraded shape. The existing `tycho:settings` local-storage key remains the active-profile/session cache rather than the source of profile identity.

## Platform Adapter Contract

Platform integrations are read-only adapters behind a small typed Tauri boundary. The frontend does not supply filesystem paths. The initial commands are conceptually:

```ts
type PlatformThemeSource = "omarchy";

interface PlatformThemeSummary {
  source: PlatformThemeSource;
  available: boolean;
  activeThemeName?: string;
}

interface PlatformThemeResult {
  source: PlatformThemeSource;
  activeThemeName: string;
  appearance: "dark" | "light";
  colors: SemanticColorTokens;
}
```

- `get_platform_theme_sources` reports detected adapters.
- `read_platform_theme` returns one normalized palette.
- Watcher start/stop commands manage live updates.
- `platform-theme-changed` publishes a typed event after a valid reload.

In web and test mode, native adapters report as unavailable and Tycho retains the selected built-in or System fallback.

## Omarchy Adapter

The Linux Rust adapter reads the active Omarchy theme from the first existing
directory of `$XDG_STATE_HOME/omarchy/current` (normally
`~/.local/state/omarchy/current`, used by current Omarchy releases) and the
legacy `~/.config/omarchy/current`:

- `<current>/theme.name`
- `<current>/theme/colors.toml`

It accepts both Omarchy `colors.toml` schemas. Current releases use named
colors (`accent`, `selection`, `muted`, `background`, `foreground`,
`light_foreground`, `bright_foreground`, `red` … `magenta`, and `bright_*`),
which are mapped onto the legacy fields. The legacy schema parses `accent`,
`cursor`, `foreground`, `background`, selection colors, and ANSI `color0`
through `color15`. Background, foreground, and selection map directly. Accent drives primary and focus states. ANSI red, green, yellow, purple, and cyan drive semantic status colors. Panel, border, hover, selected, and muted-text values are derived through bounded RGB blending based on the palette's light/dark classification.

A focused filesystem watcher observes atomic active-theme swaps, debounces duplicate events, re-reads the complete palette after a change settles, and stops at application shutdown. If native watching is unreliable, startup detection and explicit refresh remain available.

Settings shows Omarchy only when detected and displays the active theme name, synchronization state, last error, and a manual refresh action. Live palette updates never reset density or other style settings.

Omarchy coordinates VS Code separately: a theme can provide `vscode.json`, and `omarchy-theme-set-vscode` installs the declared extension when necessary and updates `workbench.colorTheme`. This is app-specific coordination, not generic GTK theme inheritance, and Tycho will read Omarchy's canonical palette instead of consuming VS Code extensions.

## Settings Experience

Add an Appearance category to the existing Settings dialog with:

- A source selector for Tycho, System, and detected external adapters.
- A selector and preview swatches for built-in and installed Tycho themes.
- Segmented controls for finite density and corner-radius presets.
- UI and monospace font choices.
- External-source status, fallback messaging, and refresh.
- Local theme import, installed-theme listing, removal, and reset to default.

Register shared commands for opening Appearance settings, selecting the next theme, and refreshing the external source so menus, the command palette, and keyboard flows use the same handlers.

## Future Element Color Overrides

A future Appearance module should let users override colors for specific Tycho
file-manager elements without authoring or installing a full theme pack. This is
backlog work for a future MVP, not part of the current MVP3 Lua/plugin-runtime
foundation.

The module should layer user overrides on top of the resolved semantic palette,
persist them per workspace profile, and expose clear reset behavior at both the
individual element and all-overrides levels. Initial override targets should be
limited to stable app-owned elements such as the file lister, Explorer tree,
tabs, toolbar, status bar, dialogs, terminal, selection states, hover states,
focus outlines, and warning/error/info affordances. It should not allow
arbitrary CSS, remote assets, script execution, or extension-provided selectors.

Acceptance for the future work should include contrast/readability validation,
light/dark/System fallback behavior, profile import/export migration, preview
swatches against representative file-manager states, and regression coverage
that proves overrides survive theme switches without mutating the underlying
theme pack.

## Implementation Phases

### Phase 1: Contract And Token Boundary

1. Define the versioned data-only theme contract and semantic token vocabulary.
2. Separate stable semantic variables from built-in theme assignments in `src/App.css`.
3. Implement source precedence, fallback behavior, and independent style overrides.

### Phase 2: Registry, Validation, And Persistence

1. Add pure manifest validation, normalization, token merging, and bounded palette derivation.
2. Add appearance state and root-element token application.
3. Extend settings migrations and atomic snapshot replacement.
4. Add settings snapshots to all workspace-profile persistence flows.
5. Add safe local theme installation and removal.

### Phase 3: Omarchy Adapter

1. Add the Linux-only Rust parser and fixed-path detection.
2. Map Omarchy colors to complete Tycho semantic tokens.
3. Add the debounced watcher and typed Tauri event.
4. Connect adapter state and live updates to the appearance store.

### Phase 4: Settings Experience

1. Add Appearance controls and external-source status.
2. Add local theme-pack management.
3. Add shared appearance commands.

### Phase 5: Documentation And Future Adapters

1. Add authoring guidance after the manifest is implemented and stable.
2. Mark MVP2 settings criteria complete only after per-profile restoration is verified.
3. Add GTK/libadwaita, KDE, Windows accent/high contrast, and macOS appearance behind the same adapter contract as future work.

## Implementation Map

- `src/App.css`: semantic theme/style variables and built-in default values.
- `src/mainview/utils/settingsStoreHelpers.ts`: appearance fields, schema migration, and normalization.
- `src/mainview/state/settingsStore.ts`: appearance state, atomic snapshot application, and persistence.
- `src/mainview/components/WorkspaceShell.tsx`: one-time initialization and system appearance listener.
- `src/mainview/components/SettingsDialog.tsx`: Appearance controls and theme management.
- `src/mainview/state/workspaceStore.ts`: capture and apply profile settings.
- `src/mainview/state/workspaceProfileActions.ts`: coordinate settings with profile restoration.
- `src/mainview/utils/workspaceProfilesHelpers.ts`: profile migration and import/export contracts.
- `src/mainview/state/registerDefaultCommands.ts`: shared appearance commands.
- `src-tauri/src/platform_theme.rs`: Omarchy parser, watcher, and adapter lifecycle.
- `src-tauri/src/lib.rs`: platform-theme commands and managed watcher state.
- `src-tauri/Cargo.toml`: focused TOML parsing and filesystem notification dependencies, if existing crates are insufficient.
- `src/types/tauri.types.ts`: typed platform-theme commands and events.

## Verification Matrix

### Automated

1. Test manifest validation, duplicate IDs, unsupported versions, token merging, source precedence, and palette derivation.
2. Test settings and workspace-profile migrations, including save/load/export/import behavior.
3. Test Rust parsing with dark and light Omarchy fixtures, malformed or missing fields, fixed-path detection, and debounced reloads.
4. Run `bun run typecheck`, `bun run test:ts`, `bun run build`, `cargo test --manifest-path src-tauri/Cargo.toml`, and `cargo clippy --manifest-path src-tauri/Cargo.toml`.
5. Use Playwright with mocked Tauri commands and events to test source selection, profile switching, reload, theme removal, malformed Omarchy data, fallback, and recovery.

Current automated coverage includes contract validation/derivation, built-in readability, settings/profile migration and round trips, dark/light Omarchy parsing, Matte Black selection and reload persistence, System light/dark reactivity, and root font/radius application. Native install/remove and mocked Omarchy failure/recovery browser coverage remain follow-up tests.

### Manual

1. On Omarchy, switch between at least one dark and one light theme and verify live updates without restarting or changing density.
2. On Windows, verify built-in, installed, and System modes; Omarchy must not appear as available.
3. Import a profile containing an unavailable source and verify a clear, usable fallback.
4. Capture representative file list, tree, menu, dialog, terminal, status-bar, hover, selection, focus, and error states.
5. Check WCAG contrast and confirm no component bypasses semantic tokens with hardcoded theme colors.

## Accepted Decisions

- Omarchy live synchronization is the first Linux integration.
- Installable Tycho theme packs are data-only.
- Omarchy integration follows the active `colors.toml`; it does not define one fixed Omarchy look.
- Color themes and workspace style preferences remain separable and composable.
- Theme and style selections persist per workspace profile.
- External adapters are read-only.
