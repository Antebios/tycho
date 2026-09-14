# Project Summary

## Product

Tycho is a cross-platform file manager for power users, built around extensibility, keyboard-first navigation, and panel-based workflows.

## Stack

- Desktop runtime: Tauri 2 + Rust
- Frontend: SolidJS + TypeScript
- Build tool: Vite
- Package manager and scripts: Bun
- Styling: Tailwind CSS v4 via Vite plugin

## Repo Areas

- `src/`: SolidJS application code
- `src-tauri/`: Rust backend, Tauri setup, and native commands
- `packages/solid-tree/`: headless tree package used by the app
- `docs/`: project documentation and source-of-truth markdown
- `.github/copilot/skills/`: Copilot-specific task routing and skill metadata

## Current Scope

- MVP1 and MVP2 are complete. The selected MVP3 foundation uses isolated Lua
  5.4 behind Rust-owned capabilities and a normalized contribution broker; its
  Phase 0 host proof and toolbar Phases 1 through 3 are implemented, including
  configuration, recursive rendering, and Rust-owned native executable actions.
- MVP2 includes a delivered declarative extension workflow for color and icon
  themes: local `.vsix` import and opt-in Open VSX browsing. It does not run
  extension code and is not the MVP3 plugin runtime.
- Keep changes incremental and reviewable
- Continue MVP3 with Phase 4 toolbar persistence/cross-platform hardening. The
  only Lua UI capability delivered so far is personal, invocation-only
  `tycho.ui.notify`; do not expose filesystem, process, workspace, network, or
  generic IPC capability to Lua.

## Frontend Direction

- Use Tailwind CSS for styling decisions unless a task requires a different approach
- For reusable UI controls, prefer app-owned components and a small primitive layer rather than a large Solid UI framework
- Suggested primitive library if needed: `kobalte` for accessible headless building blocks, wrapped in Tycho-owned components
