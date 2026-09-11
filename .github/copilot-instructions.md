# Tycho Copilot Instructions

## Purpose

This file is a Copilot-specific adapter. Shared project truth lives in markdown under `docs/` so multiple coding agents can use the same context.

## Read First

Before making non-trivial changes, read:

1. `docs/STATUS.md`
2. `docs/AGENTS/PROJECT-SUMMARY.md`
3. `docs/AGENTS/CURRENT-STATE.md`
4. `docs/AGENTS/CODING-GUARDRAILS.md`
5. `docs/AGENTS/WORKFLOW.md`

## Primary Sources Of Truth

Always align implementation decisions with:

- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/DEVELOPMENT-TOOLS.md`
- `docs/ROADMAP.md`
- `docs/MVP2/README.md` for the completed MVP2 contract
- `docs/HANDOFF/SESSION-RESUME.md` for the current handoff

If code and docs diverge, prefer small changes and resolve the mismatch before broad architecture updates.

## Key Reminders

- MVP1 and **MVP2: Base File Manager Hardening** are complete. MVP3's Lua-first
	extension foundation is selected under ADR-026; follow the current handoff
	and capability-boundary sequence before exposing any `tycho.*` API.
- ADR-018 File Lister delivery is complete. Treat future File Lister
  enhancements as a separate work effort with a new plan and acceptance scope.
- Core stack: Tauri 2, Rust, SolidJS, TypeScript, Vite, Bun.
- Default styling system: Tailwind CSS.
- Prefer app-owned components; if accessible UI primitives are needed, prefer a small layer such as `kobalte` wrapped in Tycho-owned components.
- MVP2 theme extensions are declarative-only. Do not add extension-code
	execution or begin the MVP3 plugin runtime incidentally;
	`@codingame/monaco-vscode-api` remains the intended MVP3 direction.

## Pull Request Expectations

- Include a short explanation of what changed and why.
- Call out risks and follow-up items.
- Update relevant docs in `docs/` when behavior, status, or architecture changes.
