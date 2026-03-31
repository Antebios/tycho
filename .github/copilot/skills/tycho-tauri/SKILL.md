---
name: tycho-tauri
description: Implement and maintain Tycho's Rust/Tauri command layer safely. Use for new or changed `#[tauri::command]` handlers, filesystem operations, path validation, structured errors, and IPC contract design between Rust and SolidJS.
---

# Tycho Tauri/Rust Skill

Use this skill for native operations and IPC-facing backend work.

## Use This Skill When

- Adding/modifying `#[tauri::command]` functions
- Implementing filesystem reads/writes/listing/stat/watch
- Adding process execution or OS integration behavior
- Defining or changing frontend-to-Rust payload contracts

## Command Design Rules

1. Keep commands focused and explicit.
2. Return structured results using `Result<T, E>` where practical.
3. Validate and sanitize user-provided paths.
4. Avoid panic-based control flow on command paths.
5. Keep command names stable and intention-revealing.

## File Path Safety

- Canonicalize and validate paths before access where feasible
- Reject unsafe or malformed traversal attempts
- Keep allowed access boundaries explicit
- Return user-safe errors (avoid leaking sensitive internals)

## IPC Contract Pattern

- Define request/response structs with `serde`
- Prefer strongly typed payloads over loosely typed maps
- Keep error payloads consistent for frontend handling

## Suggested Rust Layout (As App Grows)

- `src-tauri/src/commands/` for command handlers
- `src-tauri/src/services/` for filesystem/git/process internals
- `src-tauri/src/models/` for shared command data types

## Frontend Integration Notes

- Invoke commands via `@tauri-apps/api/core` `invoke`
- Keep TypeScript interfaces aligned with Rust structs
- Add clear mapping for success/error responses

## Verification Checklist

- `cargo check` from `src-tauri/` passes
- `bun run build` passes
- Command errors are handled in frontend call sites
- No new security regressions from path handling
