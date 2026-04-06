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
- `docs/MVP1/README.md` while MVP1 is active

If code and docs diverge, prefer small changes and resolve the mismatch before broad architecture updates.

## Key Reminders

- Tycho is currently still in MVP1.
- MVP1 Stage 1, the workspace shell foundation, is still in progress and should be treated as active work.
- Core stack: Tauri 2, Rust, SolidJS, TypeScript, Vite, Bun.
- Default styling system: Tailwind CSS.
- Prefer app-owned components; if accessible UI primitives are needed, prefer a small layer such as `kobalte` wrapped in Tycho-owned components.
- Do not design a custom plugin API for MVP2 when `@codingame/monaco-vscode-api` is the intended direction.

## Pull Request Expectations

- Include a short explanation of what changed and why.
- Call out risks and follow-up items.
- Update relevant docs in `docs/` when behavior, status, or architecture changes.
