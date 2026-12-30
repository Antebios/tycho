# Tycho

Tycho is a keyboard-first desktop file manager for Windows, Linux and macOS.
Browse in tabs or split panes, gather files in Libraries without moving them,
and compare local files with the built-in CompareCraft tools.

[User manual](docs/manual/index.md) · [Keyboard shortcuts](docs/manual/19-keyboard-reference.md) · [Platform notes](docs/manual/20-platform-notes.md) · [Project status](docs/STATUS.md)

Tycho is under active development. Open **Help → User Manual** for offline
instructions matching your build. GitHub Actions artifacts are test builds,
not signed releases.

## Run from source

Follow the [quick start](docs/QUICK-START.md) for prerequisites, then run:

```sh
bun install --frozen-lockfile
bun run dev:tauri
```

See [documentation](docs/README.md) for contributor guides, testing and
the roadmap.

## Building with CompareCraft

With Bun 1.4.5, Node.js 22.12+, Rust and the Tauri platform
prerequisites, run `bun install --frozen-lockfile` then
`bun run comparecraft:build`. No CompareCraft checkout or desktop app is
required. See [updating CompareCraft](docs/DEVELOPMENT-TOOLS.md#comparecraft-engine)
and [GitHub build artifacts](docs/CI_CD_PIPELINE.md#github-actions).

## Licensing

The Tycho desktop application is open-source software licensed under the [GNU General Public License v3.0 (GPL-3.0-only)](LICENSE).

Contributors submit under the terms of the [Contributor License Agreement (CLA)](CLA.md); see [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/LICENSING.md](docs/LICENSING.md) for details.

The reusable `@tycho/solid-tree` package is separately available under the MIT
License; see [packages/solid-tree/LICENSE](packages/solid-tree/LICENSE).

