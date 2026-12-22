# Tycho Quick Start

## Prerequisites

- Bun
- Rust and Cargo
- Linux, macOS, or Windows with the platform prerequisites required by Tauri

## Install And Run

From the repository root:

```bash
bun install
bun run dev:tauri
```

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

## Start Reading

1. [STATUS.md](STATUS.md) for the active delivery state.
2. [MVP2/README.md](MVP2/README.md) for the current milestone.
3. [ARCHITECTURE.md](ARCHITECTURE.md) and [DECISIONS.md](DECISIONS.md) before
   changing cross-layer behavior.
4. [AGENTS/WORKFLOW.md](AGENTS/WORKFLOW.md) for the expected change workflow.

## Troubleshooting

- **Tauri does not start:** confirm the platform-specific Tauri prerequisites,
  then retry `bun run dev:tauri`.
- **Type or build failure:** run `bun run typecheck` before a full build to
  isolate TypeScript diagnostics.
- **E2E failure:** run the `edge` project invocation shown above; do not assume
  a Chromium project exists.
- **Native behavior missing in web mode:** use `bun run dev:tauri` instead.
