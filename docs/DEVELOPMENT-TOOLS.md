# Tycho Preferred Development Tools And Packages

## Purpose

This document is the canonical reference for preferred development tools and package choices in Tycho.

Use this before adding dependencies or changing the build/test toolchain.

## Current Baseline

Tycho currently uses:

- Desktop runtime: Tauri 2 + Rust
- Frontend framework: SolidJS + TypeScript
- Build tool: Vite
- Package manager/scripts: Bun
- Styling: Tailwind CSS v4 via Vite plugin
- Icons: `solid-icons`

## Preferred Toolchain

### Core Runtime and Build

- `bun` for install and scripts
- `vite` for dev/build frontend bundling
- `@tauri-apps/cli` for desktop packaging and native app workflows
- Rust `cargo` toolchain for native backend code
- Bun workspaces for local package development (`packages/*`)

Preferred commands:

```bash
bun install
bun run dev:tauri           # hot-reload desktop app (primary daily workflow)
bun run dev:tauri:checked   # typecheck then launch (after bigger refactors)
bun run typecheck            # fast TS type check only
bun run build               # production web build
bun run build:tauri         # production desktop build
```

The MVP3 Phase 0 process-fidelity probe is a standalone test fixture rather
than an application binary target, so Tauri never packages it. Run its portable
integration harness with:

```bash
cargo test --manifest-path src-tauri/Cargo.toml --test toolbar_process_spike
```

Application icons are generated from `src-tauri/icons/tycho-app-icon.svg` with:

```bash
bun run tauri icon src-tauri/icons/tycho-app-icon.svg --output src-tauri/icons
```

This refreshes the desktop PNG, Windows ICO/tile, and macOS ICNS assets while
preserving the filenames referenced by Tauri config.

### Workspace Package Flow

Preferred for local package development:

- Keep app imports package-based (for example `@tycho/solid-tree`) instead of relative source-path imports into `packages/`.
- Use Bun workspaces with dependency version `workspace:*` during local development.
- When publishing, switch dependency version to published semver in `package.json` without modifying app source imports.

### Frontend

Preferred:

- `solid-js` for UI and reactivity
- `typescript` in strict mode
- `vite-plugin-solid` for Solid integration

Suggested component approach:

- Default to app-owned components styled with Tailwind CSS
- If accessible primitives are needed, prefer `kobalte` as a focused headless foundation rather than adopting a large Solid UI kit

### Styling

Preferred:

- `tailwindcss` v4
- `@tailwindcss/vite` plugin

Current configuration:

- `tailwindcss` and `@tailwindcss/vite` are installed in `package.json`
- Tailwind Vite plugin is enabled in `vite.config.ts`

### Tauri Frontend Bridge

Preferred:

- `@tauri-apps/api` for calling Rust commands and app APIs
- `@tauri-apps/plugin-dialog` for explicit user-initiated native file/folder
  selection; keep filesystem mutation in typed Rust commands
- `@tauri-apps/plugin-opener` only where needed
- `tauri-plugin-log` for bounded, OS-standard local diagnostic files. Keep an
	app-owned target filter and stable event codes; do not forward arbitrary
	frontend messages or dependency logs.
- Main-window geometry persistence is app-owned Rust (`window_geometry.rs`),
	not `tauri-plugin-window-state` (decided October 13, 2026): first-run
	sizing from the monitor work area and off-monitor fallback needed custom
	code either way, and the app-owned version adds no dependency.

### Declarative Theme Extensions (MVP2)

- Rust owns `.vsix` extraction, installed-extension storage, Open VSX requests,
	and file reads for extension assets; frontend code receives typed results via
	explicit Tauri commands.
- `ureq` with Rustls platform verification is the registry client. Preserve
	OS-trust-store certificate validation; do not add an insecure TLS bypass.
- Extension handling is limited to declarative color/file/product-icon theme
	contributions. Do not execute extension JavaScript or add a general plugin
	host as part of this workflow.

### File Lister Thumbnails

- `image` 0.25 with default features disabled and only the pure-Rust `png`,
	`jpeg`, `gif`, `webp`, `bmp`, and `ico` decoders. Keep decode `Limits` in
	place, and do not add C codec features, `rayon`, or OS thumbnail services
	without a new decision. Widening the asset-protocol scope for previews is
	not preferred; thumbnails return as data URLs from Rust.

### CompareCraft engine

Use the Git revision pinned in `src-tauri/Cargo.toml` and `Cargo.lock`
with default features off. `reports` includes `folders` and requires
`chrono` 0.4.45. Do not enable the `native` or `desktop` features or use
the report delivery executor. Tycho supplies bounded bytes to the renderer.
Rust uses `tempfile` for staged writes and `sha2` for local version checks.
A fresh build needs access to that revision
or a populated Cargo cache; neither a sibling checkout nor an installed
CompareCraft application is required. On updates check the native contract,
upstream alignment fixtures, bundled MIT notice and `cargo tree -e features -i image`
from `src-tauri/`. CompareCraft also enables TIFF, TGA, PNM and QOI;
Tycho's thumbnail decoder must still enforce the six formats above
after sniffing the file, regardless of extension.

Ordinary builds include CompareCraft. The `comparecraft` record in
`package.json` pins the embedded UI version and the same 40-character
Git revision as the Rust dependency. Use Bun 1.4.5 and Node 22.12+.
Run from Tycho, without a sibling checkout or environment variable:

```bash
bun install --frozen-lockfile
bun run comparecraft:check
bun run comparecraft:build
# Optional per-user Linux installation of that exact build:
bash scripts/install-linux.sh --no-build
```

**Updates.** CompareCraft's [embedded workflow](https://github.com/Antebios/comparecraft/actions/workflows/embedded.yml)
stamps the package version and revision and attaches
`comparecraft-embedded-X.Y.Z.tgz` to the normal `vX.Y.Z` GitHub Release.
The source manifest's development version can differ from the release.
Tycho uses the prebuilt JS, CSS and declarations, not a local source build.
Once the archive is available, run:

```bash
bun run comparecraft:update         # newest stable release with an embedded archive
# or: bun run comparecraft:update 0.7.0
bun run comparecraft:build
```

Discovery skips drafts, prereleases and releases missing the matching
archive. With no newer eligible release both pins stay unchanged.
The updater checks the release digest against
GitHub, the installed package against the resolved tag commit and host
contract, and both locks. It does not follow branches, publish or commit.
Review `package.json`, `bun.lock`, `src-tauri/Cargo.toml` and
`src-tauri/Cargo.lock` together. Review protocol changes before accepting
a new contract. See [GitHub Actions](CI_CD_PIPELINE.md#github-actions)
for weekly update proposals and platform builds.

**Local development only:** build a trusted package at the pinned commit
or with the same version and host contract using
`npm --prefix ../rea-bcompare/embedded run build`, then run
`TYCHO_COMPARECRAFT_UI=../rea-bcompare/embedded bun run dev:tauri`.
This overrides UI assets only; declarations and Rust stay pinned.
CI rejects overrides. Do not commit a local path or generated archive.

### Executable Extension Runtime Direction (MVP3)

Preferred:

- Lua 5.4 through `mlua` for Tycho-native customization, subject to the
	isolated-helper sandbox and resource-limit gates in ADR-026
- `@codingame/monaco-vscode-api` for curated VS Code web-extension
	compatibility
- one Rust-owned capability kernel and normalized contribution model shared by
	both runtime adapters

Not preferred for MVP3 unless explicitly requested:

- loading downloaded Lua into `tycho-tauri.exe`
- exposing generic Tauri invocation or shell-command strings to plugins
- claiming compatibility with untested Open VSX, Node, or native extensions

## Dependency Policy

Before adding a new dependency, validate all of the following:

1. It solves a real, current requirement (not hypothetical).
2. It does not conflict with Tauri security or IPC boundaries.
3. It does not duplicate existing project capabilities.
4. It has acceptable maintenance and ecosystem health.
5. It aligns with `docs/DECISIONS.md` and milestone scope.

## Package Selection Guidance

### Prefer First

- Existing packages already used in repo
- Platform-native Rust solutions for privileged/native operations
- Lightweight frontend libraries that preserve bundle performance

### Use With Caution

- Large UI frameworks that overlap with Solid/Tailwind
- Heavy state libraries when Solid signals/stores are sufficient
- Libraries that assume Node-only runtime semantics in frontend code

### Avoid By Default

- Replacing core stack components (Tauri, Solid, Vite, Bun) mid-milestone
- Adding parallel toolchains for the same concern

## Approved Package Matrix

The matrix below defines default package decisions by category.

`Preferred`: default choice when the category is needed.  
`Allowed`: acceptable with rationale tied to a concrete task.  
`Avoid`: not allowed by default unless explicitly approved.

### UI And Styling

| Category | Preferred | Allowed | Avoid |
|---|---|---|---|
| UI framework | `solid-js` | none | React/Vue/Svelte for main app shell |
| Styling | `tailwindcss`, `@tailwindcss/vite` | small utility CSS helpers | replacing Tailwind mid-milestone |
| Component primitives | app-owned Tailwind-styled components | `kobalte`, minimal focused primitives if needed | full alternative component framework stacks |
| Icons | `solid-icons` | local SVGs and tightly scoped icon subsets | heavy all-in icon bundles |

### State And Data Flow

| Category | Preferred | Allowed | Avoid |
|---|---|---|---|
| State management | Solid signals/stores | small local state helpers | global heavy state frameworks by default |
| Schema validation | TypeScript types + focused validators | `zod` when boundaries justify it | broad runtime schema layers everywhere |
| Data fetching | direct typed calls + Tauri invoke wrappers | thin query helpers | large data frameworks without clear need |

### Desktop And Native Integration

| Category | Preferred | Allowed | Avoid |
|---|---|---|---|
| Desktop runtime | Tauri 2 (`@tauri-apps/cli`, `@tauri-apps/api`) | Tauri plugins when justified | Electron/Theia runtime migration in MVP implementation |
| Native backend | Rust + `cargo` toolchain | targeted Rust crates with security review | Node-only backend sidecars by default |
| IPC | explicit typed command payloads | helper wrappers around invoke | opaque generic payload contracts |
| Local diagnostics | `tauri-plugin-log` + Rust `log` facade | app-owned fixed event schema | unbounded files or automatic upload |

### Search, Git, Terminal, File Ops

| Category | Preferred | Allowed | Avoid |
|---|---|---|---|
| Search backend | `ripgrep` integration (MVP roadmap) | focused index/cache libs when needed | heavyweight search servers in-app |
| Git integration | native/backend integration + extension model | `git2`/CLI wrappers with tests | unbounded shell command composition |
| Terminal UI | `xterm.js` (planned) | thin wrappers/extensions around xterm | custom terminal emulators from scratch |
| File watching | native OS watch via Rust / proven watcher integration | targeted watcher libs with throttling | polling-first approaches in core flows |

### Extension Runtime (MVP3)

| Category | Preferred | Allowed | Avoid |
|---|---|---|---|
| Tycho-native plugin runtime | isolated Lua 5.4 helper through `mlua` after security spike | none | in-process downloaded scripts, LuaJIT, native Lua modules |
| Extension API compatibility | `@codingame/monaco-vscode-api` | curated compatibility shims around supported APIs | broad untested Open VSX compatibility claims |
| Extension packaging | versioned Tycho manifest for Lua; standard VS Code manifest for VSIX | internal allowlist/curation tooling | presenting Lua plugins as VS Code extensions |

### Quality And Tooling

| Category | Preferred | Allowed | Avoid |
|---|---|---|---|
| Package manager | `bun` | pnpm fallback only with explicit approval | mixing multiple package managers in CI/dev |
| Build tooling | `vite` + `vite-plugin-solid` | focused Vite plugins | replacing Vite without architectural decision |
| Type checking | `typescript` strict mode | strict helper tooling | disabling strict checks |
| Testing | add lightweight test stack when introduced (Vitest + focused component tests) | Playwright for E2E slices | broad test framework sprawl without adoption plan |

Optional Linux native acceptance tooling lives in
[scripts/linux-native-harness](../scripts/linux-native-harness/README.md).
It drives the release binary on WebKitGTK through `tauri-driver` and Selenium
in a `/tmp` virtual environment, under `xvfb-run`. It is local-only, adds no
package-manifest dependency, and is not part of CI. It records evidence for
manual-testing gates; it does not replace Vitest or Playwright.

## Notes On Introductions

- If a package appears in `Allowed`, document the rationale in the PR and update this file if it becomes a repeated standard.
- If a package in `Avoid` is truly required, record an ADR decision in `docs/DECISIONS.md` first.

## UI Component Recommendation

Tycho does not currently need a large component framework for SolidJS.

Recommended direction:

- Use Tailwind CSS for the design system and visual consistency
- Build Tycho-owned `Button`, `Input`, `Checkbox`, `Dialog`, and `Menu` wrappers in the app
- Introduce `kobalte` only for accessibility-sensitive primitives where building from scratch would add risk or duplicate effort

This keeps the visual system project-owned while avoiding unnecessary MVP1 dependency weight.

## Current Package Snapshot

From `package.json` (at time of writing):

Dependencies:

- `@tycho/solid-tree` (workspace dependency during local development)
- `solid-js`
- `solid-icons`
- `@tauri-apps/api`
- `@tauri-apps/plugin-dialog`
- `@tauri-apps/plugin-opener`
- `tailwindcss`
- `@tailwindcss/vite`

Dev dependencies:

- `typescript`
- `vite`
- `vite-plugin-solid`
- `@tauri-apps/cli`

## Review Checklist For New Packages

When reviewing a dependency addition, include:

- Why built-in/current stack is insufficient
- Expected impact on bundle size or startup time
- Security implications
- Cross-platform behavior notes (Linux, Windows, macOS)
- Rollback plan if package is removed

## Related Docs

- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/ROADMAP.md`
- `docs/MVP3/README.md`
- `docs/QUICK-START.md`

## Ownership

Maintain this document whenever core tools/packages are added, removed, or replaced.

Last updated: April 1, 2026
