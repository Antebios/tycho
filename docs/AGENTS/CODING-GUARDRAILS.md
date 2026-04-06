# Coding Guardrails

## Architecture

1. Keep Rust IPC command boundaries explicit and minimal.
2. Keep frontend state predictable with Solid signals and stores.
3. Prefer small composable UI components.
4. Favor incremental, reviewable changes over broad rewrites.

## Rust And Tauri

- Add native capabilities through focused `#[tauri::command]` functions
- Return structured results where practical
- Validate and sanitize filesystem paths before access
- Avoid panic-based control flow in command paths

## SolidJS And Styling

- Keep reactive ownership local and explicit
- Use strict TypeScript types at UI and IPC boundaries
- Use Tailwind CSS as the default styling system
- Avoid introducing a large component framework during MVP1
- If reusable primitives become necessary, prefer `kobalte` plus Tycho-owned wrappers

## Documentation

- When behavior changes, update the corresponding markdown in `docs/`
- When code and docs diverge, resolve the mismatch rather than silently relying on one side
- Keep agent-specific files as thin adapters to shared markdown sources