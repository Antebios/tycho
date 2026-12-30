# Script Commands Reference

## Purpose

This document explains each script in `package.json`, when to use it, and example executions.

## Quick Start

Most common workflows:

```bash
# Web-only hot reload
bun run dev:web

# Full desktop app hot reload (frontend + Rust backend)
bun run dev:tauri

# Production web build
bun run build:web

# Production desktop build
bun run build:tauri
```

## Script Catalog

### Development (Hot Reload)

- `start`
  - Command: `vite`
  - Purpose: Alias for basic Vite dev server with HMR.

- `dev`
  - Command: `vite`
  - Purpose: Default web development server with hot reload.

- `dev:hot`
  - Command: `vite`
  - Purpose: Explicit hot-reload alias for clarity in docs/automation.

- `dev:web`
  - Command: `vite`
  - Purpose: Web-only development (no Tauri shell), fastest feedback loop.

- `dev:web:host`
  - Command: `vite --host`
  - Purpose: Expose dev server on local network for external device/browser testing.

- `dev:web:strict`
  - Command: `vite --host --strictPort --port 1420`
  - Purpose: Enforce fixed port and host behavior used by Tauri integration.

- `dev:tauri`
  - Command: `tauri dev`
  - Purpose: **Primary development workflow.** Full desktop hot reload — Vite HMR for frontend, automatic Rust recompile on backend changes. Use this for day-to-day work.

- `dev:tauri:checked`
  - Command: `tsc --noEmit && tauri dev`
  - Purpose: Type-safe launch. Runs TypeScript type check first; only starts Tauri if types pass. Use after larger refactors.

- `dev:tauri:host`
  - Command: `TAURI_DEV_HOST=0.0.0.0 tauri dev`
  - Purpose: Full desktop hot reload with explicit host binding for environments that require it.

### Build

- `comparecraft:check` — validate the embedded package, license, host
  contract, UI and Rust revisions and lockfiles without selecting an update.
- `comparecraft:build` — verify pins, type-check and build the native
  release executable with locked Rust dependencies and no installers.
- `comparecraft:update [X.Y.Z]` — update the UI and Rust pins to a stable
  CompareCraft release with a matching embedded archive. Without a version,
  only newer releases are considered. No automatic commit or merge. See the
  [CompareCraft dependency guide](DEVELOPMENT-TOOLS.md#comparecraft-engine).

- `build`
  - Command: `vite build`
  - Purpose: Default production web build.

- `build:web`
  - Command: `vite build`
  - Purpose: Explicit web build alias.

- `typecheck`
  - Command: `tsc --noEmit`
  - Purpose: Fast TypeScript type check with no output files. Catches type errors quickly without a full build.

### Testing

- `test:rust`
  - Command: `cd src-tauri && cargo test`
  - Purpose: Run Rust backend unit tests (file operations, path helpers, backend behavior).

- `test:solid-tree`
  - Command: `bun run --cwd packages/solid-tree test`
  - Purpose: Run unit tests for the reusable `@tycho/solid-tree` package.

- `test:e2e:install`
  - Command: `playwright install chromium`
  - Purpose: Install Playwright browser runtime required for UI end-to-end tests when running bundled Chromium.
  - Note: Current config runs against local Edge channel (`msedge`) when available, so this step can be optional in locked-down environments.

- `test:e2e`
  - Command: `playwright test`
  - Purpose: Run Playwright UI smoke tests against local web server.

- `test:e2e:headed`
  - Command: `playwright test --headed`
  - Purpose: Run Playwright UI tests with visible browser window for interactive debugging.

- `test`
  - Command: `bun run test:rust && bun run test:solid-tree && bun run test:e2e`
  - Purpose: Unified quality gate covering backend unit tests, package unit tests, and UI smoke tests.

- `build:tauri`
  - Command: `tauri build`
  - Purpose: Build desktop binaries/installers.

- `tauri:arch`
  - Command: `APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=true tauri build --bundles appimage`
  - Purpose: Build an AppImage on Arch without stripping symbols. The
    extraction flag lets Tauri's cached `linuxdeploy` AppImage run without a
    FUSE mount, and the AppImage-only target avoids unrelated Debian/RPM
    packaging on Arch.

- `install:linux`
  - Command: `bash scripts/install-linux.sh`
  - Purpose: Build the release app and install it for the current user, so
    it appears in the desktop's app launcher (Omarchy: `Super + Space`). It
    puts `tycho-tauri` and its `tycho-lua-host` helper in
    `~/.local/lib/tycho`, a launcher entry in `~/.local/share/applications`,
    and icons in the user's `hicolor` icon theme, as Omarchy's own app
    installers do. No root access is needed. Add `--no-build` to install the
    release already built. Run it again after pulling changes, then restart
    Tycho.

- `uninstall:linux`
  - Command: `bash scripts/install-linux.sh --uninstall`
  - Purpose: Remove what `install:linux` installed. Settings and profiles
    stay.

### Preview / Serve

- `serve`
  - Command: `vite preview`
  - Purpose: Serve built `dist` output locally.

- `serve:host`
  - Command: `vite preview --host`
  - Purpose: Expose preview server over network.

### Utility

- `tauri`
  - Command: `tauri`
  - Purpose: Direct access to Tauri CLI commands.

## Execution Examples

### 1. Web UI iteration with hot reload

```bash
bun install
bun run dev:web
```

Open the printed local URL and edit files under `src/`.

### 2. Desktop app iteration with hot reload

```bash
bun install
bun run dev:tauri
```

This starts Vite dev server and launches the Tauri window.

### 3. Network-accessible web dev

```bash
bun run dev:web:host
```

Useful for testing from another machine on the same LAN.

### 4. Production web build + preview

```bash
bun run build:web
bun run serve
```

### 5. Production desktop build

```bash
bun run build:tauri
```

### 6. Run full test gate

```bash
bun run test:e2e:install
bun run test
```

### 7. Run headed UI tests only

```bash
bun run test:e2e:headed
```

### 8. Symbol-preserving desktop build

```bash
bun run tauri:arch
```

### 9. Install a test build on Linux

```bash
bun run install:linux
```

Tycho then appears in the app launcher. `bun run uninstall:linux` removes it.

## Notes

- Hot reload is provided by Vite HMR for frontend changes.
- In `dev:tauri`, Rust/backend changes are handled by Tauri dev workflow.
- `dev:web:*` scripts are best for pure UI work when native APIs are not required.

## Related Files

- `package.json`
- `vite.config.ts`
- `src-tauri/tauri.conf.json`
- `scripts/install-linux.sh`
- `docs/QUICK-START.md`
