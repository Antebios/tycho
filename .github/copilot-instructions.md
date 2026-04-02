# Tycho Copilot Instructions

## Project Overview
Tycho is a cross-platform file manager using:
- Tauri 2 + Rust backend
- SolidJS + TypeScript frontend
- Vite build tool
- Bun scripts for dev/build

This repository is currently in MVP1 foundation state and still contains scaffold code in places.

## Primary Sources of Truth
Always align implementation decisions with the docs in `docs/`:
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/DEVELOPMENT-TOOLS.md`
- `docs/ROADMAP.md`
- `docs/MVP1/README.md` (for extension platform work)

If code and docs diverge, ask for clarification before making large architecture changes.

## Coding Priorities
1. Keep Rust IPC command boundaries explicit and minimal.
2. Keep frontend state predictable with Solid signals/stores.
3. Avoid introducing large framework dependencies unless justified.
4. Favor incremental, reviewable changes over broad rewrites.

## Tauri and Rust
- Add new native capabilities through `#[tauri::command]` functions.
- Return structured `Result<T, E>` style responses where practical.
- Validate and sanitize file paths before filesystem operations.
- Avoid panics in command code paths.

## SolidJS and TypeScript
- Prefer small composable components.
- Keep reactive state colocated with ownership boundaries.
- Use strict TypeScript types for IPC payloads and responses.
- Avoid introducing global mutable state without a clear store pattern.

## Extension Platform Direction (MVP2)
Tycho plans to use `@codingame/monaco-vscode-api` for VS Code extension API compatibility. Do not design a custom plugin API when implementing MVP2 extension runtime unless explicitly requested.

## Build and Run
Use Bun-oriented commands:
- `bun run dev`
- `bun run build`
- `bun run tauri dev`
- `bun run tauri build`

## Pull Request Expectations
- Include a short explanation of what changed and why.
- Call out risks and follow-up items.
- Update relevant docs in `docs/` when behavior or architecture changes.
