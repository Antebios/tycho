# Agent Context Index

This folder contains the shared markdown context that all coding agents should use before making non-trivial changes.

Use these files in order:

1. [../STATUS.md](../STATUS.md) for current milestone and active implementation state
2. [PROJECT-SUMMARY.md](PROJECT-SUMMARY.md) for stack, repo layout, and scope
3. [CURRENT-STATE.md](CURRENT-STATE.md) for MVP1-specific implementation guidance
4. [CODING-GUARDRAILS.md](CODING-GUARDRAILS.md) for engineering rules
5. [WORKFLOW.md](WORKFLOW.md) for build, validation, and doc-update expectations

Related source-of-truth docs:

- [../ARCHITECTURE.md](../ARCHITECTURE.md)
- [../DECISIONS.md](../DECISIONS.md)
- [../DEVELOPMENT-TOOLS.md](../DEVELOPMENT-TOOLS.md)
- [../ROADMAP.md](../ROADMAP.md)
- [../MVP1/README.md](../MVP1/README.md)

Agent-specific files such as [../../AGENTS.md](../../AGENTS.md) and [../../.github/copilot-instructions.md](../../.github/copilot-instructions.md) should remain thin adapters that point here instead of duplicating project truth.