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