# Task index

Start with [status](../STATUS.md) and [guardrails](CODING-GUARDRAILS.md).
The rest is a lookup table, not a reading list.

| Task | Relevant source |
| --- | --- |
| Setup, scripts, review | [Workflow](WORKFLOW.md), [commands](../SCRIPT-COMMANDS.md) |
| Resume validation or check blockers | [Handoff](../HANDOFF/SESSION-RESUME.md), [manual tests](../MANUAL-TESTING.md) |
| UI, native commands or persistence | [Architecture](../ARCHITECTURE.md) and relevant [ADRs](../DECISIONS.md) |
| Dependencies or CI | [Tool choices](../DEVELOPMENT-TOOLS.md), [pipelines](../CI_CD_PIPELINE.md) |
| User-facing change | [Manual topics](../manual/index.md), [authoring](../MANUAL-PUBLISHING.md) |
| Appearance or theme extensions | [Theming](../THEMING.md) |
| Milestones or deferred scope | [Roadmap](../ROADMAP.md), [active work](../README.md#delivery-and-scope) |
| Retired material | [History](../HISTORY.md), then Git history if needed |

`src/mainview/` owns the Solid UI and stores, `src-tauri/` owns native
services, and `packages/solid-tree/` is the reusable headless tree.
