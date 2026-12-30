# Tycho CI/CD Pipeline

## GitHub Actions

[Build Tycho](../.github/workflows/build.yml) runs on pushes, pull requests
and manual dispatch after Tycho is hosted on GitHub. The compatibility job
checks a frozen install, both CompareCraft pins, type compatibility, unit
tests, production entries and Chromium comparison workflows. Each platform
also runs the native comparison tests and builds with Cargo locked.

Download the artifacts from the workflow run (retention: 14 days):

| Runner | Output |
| --- | --- |
| Ubuntu 22.04 | Debian package and AppImage (restore its executable bit after download) |
| Windows | MSI and NSIS installers |
| macOS | Unsigned `Tycho.app` archived with `ditto` to preserve permissions |

These are test artifacts, not signed or notarized releases. No publishing
credentials are needed. A successful Linux build is not Windows or macOS
acceptance.

[Propose CompareCraft update](../.github/workflows/comparecraft-update.yml)
runs Mondays at 08:17 UTC on the default branch, or manually with an optional
`X.Y.Z` version. Enable Actions and **Settings → Actions → General → Allow
GitHub Actions to create and approve pull requests**. The read-only job
resolves the [embedded release](DEVELOPMENT-TOOLS.md#comparecraft-engine),
builds it in Tycho and checks Rust and Chromium compatibility. Only the
separate proposal job gets write permissions; it opens or refreshes
`automation/comparecraft` with the four dependency files. It never merges.
No new release means no PR. GitHub's built-in token may suppress further
workflow triggers: run **Build Tycho** manually on that branch if needed.

## GitLab CI

This document describes the GitLab CI/CD pipeline defined in
[`.gitlab-ci.yml`](../.gitlab-ci.yml) at the repo root. It runs on Tycho's
private, self-hosted GitLab instance (a home-lab install, not gitlab.com) —
see [`docs/GITLAB_SETUP.md`](GITLAB_SETUP.md) for runner registration.

This satisfies the intent already recorded in `docs/DECISIONS.md` (ADR-011,
Testing Strategy): *"CI: GitLab CI/CD pipeline running all tests on every
commit."* The current pipeline covers fast frontend checks + native desktop
builds; broader automatic test-on-every-commit coverage (`test:rust`,
`test:e2e`) is a natural follow-up once the pipeline itself is proven out.

### Current GitLab scope

- **Platforms:** Arch Linux (AppImage) and Windows 11 (MSI + NSIS installer).
- **Trigger:** `test:frontend`, `build:linux`, and `build:windows` run
  automatically when their required runners are available. The Windows job
  waits for `test:frontend` and the GitVersion artifact through `needs`.
- **Artifacts:** Plain GitLab CI job artifacts (downloadable zip from the
  pipeline/job page), retained for 2 weeks. Native bundle metadata, installer
  filenames, and artifact archive names use `GitVersion_SemVer`. No package
  registry publishing yet.

Explicitly **out of scope** for this pass (can be added later on request):

- macOS build job.
- Publishing to GitLab's generic package registry or a Release.
- SAST/dependency scanning (a `.semgrep.yml` is referenced as optional by
  `scripts/validate-ci.sh` but not part of this pipeline yet).

## Stages and jobs

### `.pre` stage — `get_unique_semversion`

The included `ultimate-auto-semversioning` component runs GitVersion and
publishes its selected outputs through a dotenv artifact. `GitVersion.yml`
defines the conventional-commit increment rules. Native builds use
`GitVersion_SemVer` as the Tauri package version and in GitLab artifact names.

Both native build jobs explicitly list `get_unique_semversion` with
`artifacts: true` in `needs`. This is required because jobs that use `needs`
download artifacts only from the jobs named there; omitting the version job
leaves `GitVersion_SemVer` unset even though it ran in `.pre`.

### `test` stage — `test:frontend`

Runs on the existing Docker-capable runner (tag `docker`), using the
`node:22` image with Bun 1.4.5 installed for the job. Fast sanity check, not the full test
suite:

```bash
bun install --frozen-lockfile
bun run comparecraft:check
bun run typecheck
bun run test:ts
```

Deliberately excludes `bun run test:rust` (needs a Rust toolchain — the
native build jobs already exercise the Rust side by compiling it) and
`bun run test:e2e` (Playwright, slower, browser-dependent) to keep this stage
quick. Both build jobs need `test:frontend`, so they only become available
once this passes; they also need the GitVersion dotenv artifact as described
above.

> **Workspace package gotcha (fixed):** `packages/solid-tree/dist` is
> gitignored (built output, not committed), so a fresh clone/CI checkout has
> no `@tycho/solid-tree` type declarations until that workspace package is
> built — this previously made `bun run typecheck` (and any Vite build that
> imports it, i.e. `FileTreeView.tsx`) fail with `Cannot find module
> '@tycho/solid-tree'` on a clean checkout, even though it worked fine on a
> dev machine that already had `dist/` sitting around from a prior manual
> build. Fixed by adding `"postinstall": "bun run --cwd packages/solid-tree
> build"` to the root `package.json`, so `bun install` (the first step of
> every CI job) always produces a fresh `dist/` for the workspace package
> before typecheck/build/test run.

> **`$HOME` gotcha (fixed):** on this instance's Kubernetes-executor runner,
> `$HOME` was not reliably the same value across every `before_script` line
> — `rustup-init` reported installing under `$CI_PROJECT_DIR`, but a later
> `source "$HOME/.cargo/env"` resolved `$HOME` to `/root` and failed with
> `No such file or directory` (the pod also had a leftover
> `/root/.rustup/settings.toml` from a previous run, suggesting the runner
> reuses pod/volume state across manual pipeline runs rather than starting
> fully clean each time). Fixed by pinning `CARGO_HOME`, `RUSTUP_HOME`, and
> `BUN_INSTALL` to fixed paths under `$CI_PROJECT_DIR` via the job's
> `variables:` block, and referencing those variables directly (e.g.
> `source "$CARGO_HOME/env"`, `export PATH="$BUN_INSTALL/bin:$PATH"`)
> instead of depending on `$HOME` resolving consistently.

> **`linuxdeploy-plugin-gtk` / `gdk-pixbuf` gotcha (fixed):** modern Arch's
> `gdk-pixbuf2` (2.42.9+) compiles its loaders directly into
> `libgdk_pixbuf-2.0.so` and no longer ships a
> `/usr/lib/gdk-pixbuf-2.0/2.10.0/` loaders directory at all.
> `linuxdeploy-plugin-gtk` (downloaded by the Tauri bundler) still hardcodes
> a `cp` from that path and aborts the whole build with `cannot stat
> '/usr/lib/gdk-pixbuf-2.0/2.10.0': No such file or directory` /
> `ERROR: Failed to run plugin: gtk (exit code: 1)` when it's missing. The
> app's actual `libgdk_pixbuf-2.0.so` is already bundled separately by
> `linuxdeploy`'s normal shared-library scan, so the fix is just to
> pre-create that (now-empty) directory with `mkdir -p
> /usr/lib/gdk-pixbuf-2.0/2.10.0` in `before_script` so the plugin's `cp`
> has something to find.

### `build` stage — `build:linux`

Runs on the `docker` runner using the official `archlinux:latest` image.

1. Installs system packages Tauri's Linux bundler needs at build time via
   `pacman` (`webkit2gtk-4.1`, `gtk3`, `libappindicator-gtk3`, `librsvg`,
   plus `base-devel`/`patchelf`/`file` for the AppImage step itself,
   `unzip`, which the Bun installer script requires, `xdg-utils`, which
   provides `xdg-open` — required by the Tauri AppImage bundler even though
   it's never actually invoked in this headless build — `fuse2`, which
   provides `libfuse.so.2`: `linuxdeploy` (an AppImage itself, downloaded by
   the bundler) needs that shared library present just to start, even when
   `APPIMAGE_EXTRACT_AND_RUN=1` (set below) tells it to skip actually
   FUSE-mounting itself — and `gdk-pixbuf2` (see the gotcha note below for
   why an extra `mkdir -p` is also needed). None of this ships in the base
   Arch image.
2. Installs Rust via `rustup` and Bun via its official installer script
   (neither ships in the base Arch image).
3. Verifies `GitVersion_SemVer` is present, then runs `NO_STRIP=true bun run
  tauri build --bundles appimage` with that value as a Tauri `version` config
  override.
   - `--bundles appimage` restricts the bundler to AppImage only. The
     project's `tauri.conf.json` has `"targets": "all"`, which would also
     attempt `.deb`/`.rpm` bundles — those need `dpkg-deb`/`rpmbuild`, which
     aren't meaningfully installed (or useful) on an Arch build image, so CI
     narrows the target explicitly instead of installing unrelated
     packaging tools.
   - This matches the project's `tauri:arch` Bun script (see `package.json`):
     `APPIMAGE_EXTRACT_AND_RUN=1` avoids mounting the cached `linuxdeploy`
     AppImage through FUSE, while `NO_STRIP=true` preserves symbols for local
     Arch debugging.
4. Artifact: `src-tauri/target/release/bundle/appimage/*.AppImage`, with the
  GitVersion SemVer in both the AppImage filename and downloadable artifact
  archive name.

Cargo registry and `src-tauri/target` are cached, keyed off
`src-tauri/Cargo.lock`, so repeated manual runs don't recompile every Rust
dependency from scratch.

### `build` stage — `build:windows`

Runs on a `windows`-tagged runner that **does not exist yet** — the pipeline
is written ahead of the runner being registered. See
`docs/GITLAB_SETUP.md` for the step-by-step registration guide. Once
registered, this job:

1. Installs `rustup` (MSVC host triple) and Bun if not already present on the
   runner (idempotent — skips if already installed, so the runner can be
   pre-provisioned to skip this every run).
2. Runs `bun install --frozen-lockfile`, verifies `GitVersion_SemVer`, derives
  its numeric `major.minor.patch` portion for the WiX/MSI package, writes that
  value to a temporary JSON Tauri config override, and passes the file to
  `bun run tauri build`. WiX rejects GitVersion branch labels such as
  `-cleanup-ux.1`; artifact names retain the complete GitVersion value. Using
  a file also avoids PowerShell/GitLab quoting changes to the JSON. The job
  redirects `LOCALAPPDATA` to a workspace-owned directory so the downloaded
  WiX tools are executable under service accounts such as LocalSystem. The
  resulting installer works on Windows 10 and 11
   alike, since Tauri doesn't version-gate the bundle by Windows release.
3. Artifacts: `src-tauri/target/release/bundle/msi/*.msi` and
   `src-tauri/target/release/bundle/nsis/*.exe`, with the GitVersion SemVer in
   installer filenames and the downloadable artifact archive name.

WebView2 (required at runtime by any Tauri app on Windows) ships with Windows
11 by default, so the pipeline does not install it — if the Windows runner
machine is a stripped-down Windows Server image instead of an actual Windows
11 desktop, this assumption should be revisited.

## Extending this pipeline later

Natural next steps, not built yet because they weren't asked for in this
pass:

- Restrict native builds to tags/`main` when a release policy is selected.
- Add `build:macos` alongside the other two, following the same pattern.
- Add `test:rust` (`cargo test`) and `test:e2e` (Playwright) as additional
  `test` stage jobs, or as a separate `test:full` stage that only runs on
  tags, to fully satisfy ADR-011's "all tests on every commit" without
  slowing down every manual pipeline run.
- Publish artifacts to GitLab's generic package registry (or cut a GitLab
  Release) instead of relying on job-artifact retention.
- Add SAST/secret scanning (`.semgrep.yml`) — already anticipated as optional
  by `scripts/validate-ci.sh`.

## Local validation

`scripts/validate-ci.sh` checks for this file's existence, the `stages:`
key, and the `build:linux`/`build:windows` job names, plus this doc and
`docs/GITLAB_SETUP.md`. Run it after changing the pipeline:

```bash
bash scripts/validate-ci.sh
```

Note: this only does structural/heuristic checks (grep-based), not a real
GitLab CI lint. To fully lint `.gitlab-ci.yml` against your instance's CI
schema, use GitLab's own **CI/CD → Editor → Lint** page (or `POST
/api/v4/ci/lint`) once the file is pushed — this can't be done from outside
your home-lab network.
