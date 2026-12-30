---
name: tycho-extension-api
description: Use for explicitly scoped Tycho Lua, contribution broker, capability or extension compatibility work.
---

# Tycho extension boundaries

Consult the relevant sections of `docs/MVP3/README.md`, ADR-026/027 in
`docs/DECISIONS.md` and `docs/PLANS/CUSTOM-APPLICATION-TOOLBAR.md`.

- Keep theme extensions data-only per `docs/THEMING.md`. Theme installation
  does not authorize executing VSIX code.
- Use the isolated Lua helper and Rust-owned broker for local plugin work.
  Check grants, invocation scope, revocation and failure behavior. Preserve
  local approval and containment for process actions.
- Treat VS Code API compatibility as a separate future adapter, not a
  dependency or authority for native access.
- Verify affected host and broker tests and update the corresponding
  manual topics and acceptance checks when behavior changes.
