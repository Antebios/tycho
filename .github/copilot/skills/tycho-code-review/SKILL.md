---
name: tycho-code-review
description: Code review mode for Tycho. Use when user asks for a review/review comments/PR feedback. Focus on bugs, behavioral regressions, risks, and missing tests. Output findings first, ordered by severity, with concrete file references and recommended fixes.
---

# Tycho Code Review Skill

Use this skill whenever the user asks for a review, code review, PR feedback, or asks "what changed" in a quality/risk context.

## Primary Objective

Find real defects and risks before merge. Prioritize:

1. Correctness bugs
2. Behavioral regressions
3. Security and safety issues
4. Concurrency/state consistency risks
5. Performance pitfalls in critical paths
6. Missing or weak tests for changed behavior

## Required Review Output Format

Always present findings first, ordered by severity.

For each finding include:

- Severity: `critical`, `high`, `medium`, or `low`
- Location: exact file reference(s)
- Problem: what is wrong and why it matters
- Impact: user-visible, data, security, or maintainability impact
- Recommendation: smallest safe fix
- Test gap: what test should exist

If there are no findings, say that explicitly and still list residual risks and testing gaps.

## Severity Rubric

- `critical`: data loss, security vulnerability, crash/hang in normal path, corrupted state
- `high`: incorrect behavior in common path, broken feature contract, strong regression risk
- `medium`: edge-case failure, non-trivial performance issue, weak error handling
- `low`: maintainability/readability issue with low immediate risk

## Tycho-Specific Review Checklist

### 1) Rust/Tauri IPC Boundaries

- Are `#[tauri::command]` APIs minimal and typed?
- Are path inputs validated/sanitized before filesystem operations?
- Are command errors structured and safe for frontend display?
- Is panic-prone code avoided in command handlers?

### 2) Frontend State & Reactivity (SolidJS)

- Are signals/stores ownership boundaries clear?
- Any hidden cross-component mutation or stale reactive reads?
- Any race conditions between async invoke calls and UI updates?
- Any regressions in panel/tab/workspace state persistence?

### 3) Extension Runtime (MVP2 Direction)

- Does extension-related code align with `@codingame/monaco-vscode-api` direction?
- Any accidental custom plugin-host divergence?
- Are unsupported `vscode.*` APIs handled clearly and safely?

### 4) File Manager Behavioral Integrity

- Tree/list/tab/breadcrumb synchronization correctness
- Correctness of copy/move/delete/rename semantics
- Queue/progress correctness for background operations
- Cross-platform path handling assumptions (Windows/Linux/macOS)

### 5) Performance Risk Scan

- N+1 filesystem calls in render paths
- Large-list/tree rendering without virtualization safeguards
- Excessive IPC roundtrips where batching is possible
- Event storms without throttling/debouncing

### 6) Security & Safety

- Path traversal and unsafe external command execution
- Unsafe shell interpolation
- Overly broad file permissions
- Secrets or sensitive paths in logs/errors

### 7) Test Coverage Adequacy

For changed behavior, check if tests exist for:

- happy path
- failure path
- boundary/edge conditions
- regression scenario tied to bug risk

If missing, call it out as a finding or residual risk.

## Review Process

1. Identify changed files and behavior scope
2. Inspect high-risk modules first (`src-tauri/`, state stores, extension runtime, file ops)
3. Validate behavior against docs contracts:
   - `docs/ARCHITECTURE.md`
   - `docs/DECISIONS.md`
   - `docs/ROADMAP.md`
4. Produce severity-ranked findings with concrete fixes
5. Summarize residual risk and test gaps

## Minimal Finding Template

- Severity: high
- Location: path/to/file.ts:123
- Problem: ...
- Impact: ...
- Recommendation: ...
- Test gap: ...

## Do Not

- Do not lead with high-level praise before findings
- Do not list style nits as primary findings when correctness risks exist
- Do not claim behavior is safe without checking failure paths
- Do not omit test-gap commentary

## Completion Criteria

A review is complete only when:

- findings are severity-ordered
- each finding has actionable remediation
- missing tests are identified
- residual risk is stated even when no defects found
