---
name: tycho-architecture
description: Architecture guardrails for Tycho (Tauri + Rust + SolidJS + Bun), including layered design, ADR alignment, and documentation-first implementation decisions. Use when planning or reviewing cross-cutting changes, introducing dependencies, or touching multiple layers.
---

# Tycho Architecture Skill

Use this skill when a task touches system boundaries, not just a local file edit.

## Use This Skill When

- Changing boundaries between frontend and Rust IPC
- Proposing a new major dependency
- Updating state management shape or persistence behavior
- Implementing milestone-level work in MVP2/MVP3/MVP4
- Reviewing whether implementation matches architecture docs

## Sources Of Truth

Consult relevant sections for the change:

- `docs/STATUS.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/ROADMAP.md`
- `docs/MVP3/README.md` for extension scope
- `docs/HANDOFF/SESSION-RESUME.md` for the current handoff

If implementation and docs conflict, prefer small changes and ask before broad rewrites.

MVP1 and MVP2 are complete. Keep the Lua-first MVP3 work within ADR-026
and ADR-027. Declarative theme extensions are data-only.

## Architecture Rules

1. Keep explicit layer boundaries:
   - Tauri/Rust for native/privileged operations
   - SolidJS for UI and reactive orchestration
   - Shared types at IPC boundaries
2. Keep Rust command APIs minimal and typed.
3. Avoid broad global mutable state in frontend.
4. Prefer incremental commits over architecture-wide rewrites.
5. Maintain docs alongside behavior changes.

## Dependency Policy

Before adding a dependency, check:

- Is there a standard library or existing dependency solution?
- Is bundle/build impact acceptable for desktop app goals?
- Does it preserve security and explicit IPC boundaries?
- Is it consistent with ADRs in `docs/DECISIONS.md`?

## Change Checklist

- Confirm target milestone and acceptance criteria in docs
- Map affected layer(s)
- Define API contracts first (payloads, errors, ownership)
- Implement smallest viable slice
- Verify build with `bun run build`
- Update docs if architecture/behavior changed

## Anti-Patterns To Avoid

- Business logic split unpredictably between Rust and frontend
- Hidden side effects in global state
- Adding heavyweight frameworks without justification
- Skipping docs updates for behavior/architecture changes
