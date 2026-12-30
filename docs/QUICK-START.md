# Tycho Quick Start

## Prerequisites

- Bun 1.4.5 and Node.js 22.12+
- Rust and Cargo
- Linux, macOS, or Windows with the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

## Install And Run

From the repository root:

```bash
bun install --frozen-lockfile
bun run dev:tauri
```

Installation builds the local tree package and checks the pinned
[CompareCraft dependency](DEVELOPMENT-TOOLS.md#comparecraft-engine).
No separate CompareCraft checkout or Python setup is needed.

`dev:tauri` is the primary desktop-development workflow. It starts the Vite
development server and launches the Tauri application with hot reload.

For a web-only UI iteration, use:

```bash
bun run dev:web
```

Web mode deliberately does not provide native filesystem, terminal, or
platform-theme functionality.

To try a release build on Linux from the desktop's app launcher (Omarchy:
`Super + Space`), run:

```bash
bun run install:linux
```

Run it again after pulling changes. `bun run uninstall:linux` removes it.

## Validate A Change

Run the narrowest relevant validation first. The common checks are:

```bash
bun run typecheck
bun run test:ts
bun run test:solid-tree
cargo test --manifest-path src-tauri/Cargo.toml
bunx playwright test --project=edge --workers=4
bun run build
```

For desktop packaging, run:

```bash
bun run build:tauri
```

See [SCRIPT-COMMANDS.md](SCRIPT-COMMANDS.md) for the complete script catalog
and [AGENTS/CODING-GUARDRAILS.md](AGENTS/CODING-GUARDRAILS.md) for test-harness
constraints.

For [manual-only changes](MANUAL-PUBLISHING.md), build the site separately.
For other tasks, start with the [documentation index](README.md).

## Troubleshooting

- **Tauri does not start:** confirm the platform-specific Tauri prerequisites,
  then retry `bun run dev:tauri`.
- **Type or build failure:** run `bun run typecheck` before a full build to
  isolate TypeScript diagnostics.
- **E2E failure:** run the `edge` project invocation shown above; do not assume
  a Chromium project exists.
- **Native behavior missing in web mode:** use `bun run dev:tauri` instead.
