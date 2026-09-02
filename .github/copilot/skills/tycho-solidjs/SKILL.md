---
name: tycho-solidjs
description: SolidJS + TypeScript patterns for Tycho UI work: component decomposition, signal/store ownership, predictable reactivity, and Tauri IPC integration from the frontend. Use when editing `src/` UI/state code.
---

# Tycho SolidJS Skill

Use this skill for frontend components and client state updates.

## Use This Skill When

- Building or refactoring UI components in `src/`
- Introducing/changing signals or stores
- Wiring frontend interactions to Tauri commands
- Improving layout orchestration and panel behavior

MVP1 and MVP2 are complete. Follow `docs/STATUS.md`, `docs/ROADMAP.md`, and the
current handoff for newly scoped frontend work. Future File Lister enhancements
require a separate plan; do not begin deferred MVP3 extension-runtime work
incidentally.

## State Management Rules

1. Keep state close to owning component or store.
2. Prefer explicit signal/store APIs over ad-hoc mutable objects.
3. Avoid hidden cross-component mutation.
4. Model UI state with strict TypeScript types.
5. Keep IPC boundary types explicit and reusable.

## Component Guidelines

- Build small composable components with clear props
- Keep presentation separate from side-effectful orchestration
- Avoid deeply coupled components sharing implicit state
- Use focused event handlers with predictable ownership

## IPC From Frontend

- Use `invoke` from `@tauri-apps/api/core`
- Wrap native calls in typed functions where possible
- Centralize repetitive error mapping for user-safe messages

## Styling and Layout

- Preserve existing visual system unless task asks for redesign
- Keep layout primitives reusable (shell/panel/view)
- Avoid large CSS rewrites in unrelated tasks

## Verification Checklist

- `bun run build` passes with no TypeScript regressions
- UI state transitions remain predictable
- New props/state are typed and documented in code
- No unnecessary global state introduced
