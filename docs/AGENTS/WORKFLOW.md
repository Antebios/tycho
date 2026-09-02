# Workflow

## Read First

Before making non-trivial changes, review:

1. [../STATUS.md](../STATUS.md)
2. [../ARCHITECTURE.md](../ARCHITECTURE.md)
3. [../DECISIONS.md](../DECISIONS.md)
4. [../DEVELOPMENT-TOOLS.md](../DEVELOPMENT-TOOLS.md)
5. Milestone-specific docs such as [../MVP1/README.md](../MVP1/README.md)

## Build And Validation

Preferred commands:

```bash
bun install
bun run dev
bun run build
bun run tauri dev
bun run tauri build
```

For visible desktop validation, follow the **Interactive Desktop Validation**
protocol in [CODING-GUARDRAILS.md](CODING-GUARDRAILS.md). Announce the popup
and intended action first; explicitly hand off only interactions that require
user judgement or environment-specific confirmation.

For frontend behavior that can run in web mode, prefer focused Playwright
coverage during implementation, including screenshot assertions when layout or
visual overflow is part of the change. Use manual desktop validation only for
native Tauri or platform-Shell behavior that Playwright cannot exercise.

## Change Rules

- Keep changes scoped to the user request
- Do not introduce large new frameworks without documented justification
- Update docs when implementation changes architecture, scope, or workflow
- Prefer shared markdown documentation over agent-specific restatements

## Review Heuristics

- Check milestone fit first: MVP1 work should not drift into MVP3
- Keep Rust/native responsibilities separate from frontend orchestration
- Prefer app-owned APIs around any new dependency
- Record repeated package decisions in [../DEVELOPMENT-TOOLS.md](../DEVELOPMENT-TOOLS.md)
