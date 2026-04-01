# Agent Skills Guide (Tycho)

## Purpose

Define how AI agents should work in this repository so development stays consistent, safe, and aligned with the current project phase.

This document is execution-focused: how to route tasks, what to validate, and when to escalate.

## Current Phase Priority

1. Shell foundation correctness
2. State contract stability
3. Persistence + regression safety
4. Feature expansion

Agents must prioritize foundation stability over feature breadth.

## Agent Roles and Task Routing

### 1) Shell Foundation Agent

Use for:

- workspace shell layout
- panel state and behavior
- activity bar and sidebar contracts
- resize/collapse/dock interactions

Primary files:

- `src/mainview/state/panelStore.ts`
- `src/mainview/components/WorkspaceShell.tsx`
- `src/mainview/components/Panel.tsx`
- `src/mainview/components/ActivityBar.tsx`

### 2) UX Contract Agent

Use for:

- interaction model updates
- icon/toolbar/sidebar behavior rules
- accessibility and keyboard behavior definitions

Primary docs:

- `docs/WORKSPACE_SHELL_UX_CONTEXT.md`
- `docs/FEATURE_WISHLIST.md`

### 3) Git Feature Agent

Use for:

- first-party GitLens-style capabilities
- repository model and SCM actions
- source control panel behavior

Primary docs/code:

- `docs/FILE_MANAGER_PLUGIN_API.md`
- future `src/**/git*` modules

### 4) Tooling and Quality Agent

Use for:

- test/lint/build scripts
- dependency updates
- CI-friendly quality improvements

Primary docs:

- `docs/DEVELOPMENT_TOOLS.md`

## Task Categories and Execution Mode

### Use "Crawl" mode (default)

For:

- state contract changes
- shell behavior fixes
- docs and planning updates

Rules:

- smallest possible change set
- no speculative architecture expansion
- must pass local file-level error checks

### Use "Walk" mode

For:

- introducing a new view module
- adding persistence
- adding targeted tests for shell interactions

Rules:

- include acceptance criteria before implementation
- include regression checks for touched behavior

### Use "Run" mode

For:

- major subsystem additions (plugin host expansion, multi-model orchestration)

Rules:

- require explicit user confirmation
- require phased plan and rollback strategy

## Core Guardrails

### Do

- Keep shell behavior aligned to VS Code mental models where requested.
- Prefer single-source-of-truth state in `panelStore`.
- Reuse existing primitives before adding new layout structures.
- Keep work scoped to the user request and current phase.
- Update related docs when behavior contracts change.

### Do Not

- Introduce new shell regions without explicit approval.
- Break activity-to-view mapping semantics.
- Add hidden coupling between component local state and shell global state.
- Implement broad feature sets when foundation acceptance criteria are incomplete.

## Required Validation Checklist (Before Done)

1. File-level errors checked for all modified files.
2. Build passes if code paths were changed (`bun run build`).
3. No unrelated refactors included.
4. Behavior matches documented UX contracts.
5. If docs were changed, links and naming remain consistent.

## Escalation Rules

Ask the user before proceeding when:

- introducing net-new architecture beyond current phase
- changing major UX interaction patterns
- adding dependencies with significant lock-in implications
- making breaking changes to state contracts

Proceed without asking when:

- implementing requested scoped changes
- fixing errors directly caused by your edits
- updating docs to reflect implemented behavior

## Output Standards for Agents

### Progress updates

- short and concrete
- explain what is being changed and why
- report validation outcomes

### Final delivery

Include:

- what changed
- where it changed
- validation performed
- next recommended step (optional)

## Definition of Success for Agent Work

An agent task is successful when it:

- solves the requested problem,
- preserves foundation stability,
- passes relevant validations,
- and keeps the codebase aligned with phase priorities.
