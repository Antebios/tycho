# Tycho builds and publication

## GitHub Actions

[Build Tycho](../.github/workflows/build.yml) runs on pushes, pull requests
and manual dispatch. It checks a frozen install, CompareCraft pins, types,
unit suites, production entries and focused Chromium workflows. Desktop jobs
run focused native tests and build with locked Rust dependencies.

| Runner | Test artifacts (14 days) |
| --- | --- |
| Ubuntu | Debian package and AppImage (restore its executable bit after download) |
| Windows | MSI and NSIS installers |
| macOS | Unsigned `Tycho.app` archived with `ditto` to preserve permissions |

These are not signed or notarized releases. A successful build is not
native acceptance. See the [platform handoff](HANDOFF/SESSION-RESUME.md).

[Propose CompareCraft update](../.github/workflows/comparecraft-update.yml)
runs Mondays at 08:17 UTC on the default branch or manually with an optional
`X.Y.Z`. The read-only job verifies the [embedded release](DEVELOPMENT-TOOLS.md#comparecraft-engine)
with Tycho, Rust and Chromium checks. Only the proposal job can update
`automation/comparecraft` and its pull request. It never merges. Enable
**Settings → Actions → General → Allow GitHub Actions to create and approve
pull requests** for proposals. The built-in token may suppress follow-up
workflow triggers; run **Build Tycho** manually on the branch if needed.

## User manual on GitHub Pages

[User manual](../.github/workflows/docs.yml) builds only `docs/manual/`.
The app build and [documentation preview](MANUAL-PUBLISHING.md) are independent.

1. Before the first deployment, a repository admin must open
   [Settings → Pages](https://github.com/Antebios/tycho/settings/pages) and
   select **Build and deployment → Source → GitHub Actions**. The workflow's
   `GITHUB_TOKEN` can deploy the manual but cannot create the Pages site.
   Check that the `github-pages` environment allows `main` and stable release tags.
2. For first publication or a correction between releases, select
   **Actions → User manual → Run workflow → main**. The footer shows
   `main` and the short commit ID. Other dispatch branches are skipped.
3. Publishing a stable GitHub release tagged `vX.Y.Z` builds that release
   and labels it with its tag. Drafts, prereleases, other tags, tag pushes
   alone and ordinary pushes do not publish.
4. Check the deploy job's URL (expected `https://antebios.github.io/tycho/`),
   footer, search and navigation. The latest deployment replaces the previous
   site; dispatch from `main` can show changes newer than the last release.

Manual, configuration, requirements and workflow pull requests run a strict
build without uploading or deploying Pages. Only the deploy job has Pages
write and identity-token permissions. A failed build must be fixed before
publication; reproduce it with `mkdocs build --strict`.

## GitLab CI

The separate [GitLab pipeline](../.gitlab-ci.yml) uses [self-hosted runners](GITLAB_SETUP.md).
It includes SAST, secret detection and infrastructure scanning templates.
Job availability depends on GitLab's rules and runner configuration.

- The GitVersion component supplies `GitVersion_SemVer` through the
  `get_unique_semversion` dotenv artifact. Both native jobs need that
  artifact explicitly, as well as `test:frontend`.
- `test:frontend` uses Node 22, Bun 1.4.5, a frozen install, CompareCraft
  verification, typecheck and Vitest. The install builds `@tycho/solid-tree`;
  skipping lifecycle scripts can leave the workspace package unavailable.
- `build:linux` uses Arch Linux and `NO_STRIP=true` for an AppImage-only
  build. Keep Cargo and Rustup paths consistent across runner steps.
- `build:windows` requires a `windows` runner. It repeats typecheck and
  Vitest, runs Cargo tests and builds MSI and NSIS installers. The MSI
  configuration uses the numeric version triplet; the archive retains the
  GitVersion string.

Download native artifacts from the job within two weeks. Neither GitLab
job publishes GitHub Pages. [Local CI checks](../scripts/validate-ci.sh)
are not a substitute for GitLab CI Lint or actual hosted runs.
