# Implementation Readiness Checklist

> **Template status:** This is a reusable gate for future milestones, not a
> source of current implementation status. MVP2 entry is historical and
> complete. Use [../STATUS.md](../STATUS.md) for current delivery state and
> [../ROADMAP.md](../ROADMAP.md) for future scope.

Copy and tailor this checklist before entering MVP3, MVP4, MVP5, or another
major phase. Replace example metrics, commands, staffing assumptions, and
deliverables with the verified baseline at that time.

## Scope And Product Gate

- [ ] The preceding milestone is complete or its exceptions are documented.
- [ ] The new milestone has explicit goals, non-goals, acceptance criteria,
  risks, and deferrals.
- [ ] User-facing success criteria are measurable.
- [ ] Cross-platform support and exclusions are explicit.
- [ ] Work does not silently absorb deferred scope from another milestone.

## Architecture Gate

- [ ] Affected frontend, Rust/native, persistence, and IPC ownership is mapped.
- [ ] New native capabilities use small typed command boundaries.
- [ ] Security and path-validation requirements are documented.
- [ ] Data migrations and backward compatibility are planned.
- [ ] New dependencies follow [../DEVELOPMENT-TOOLS.md](../DEVELOPMENT-TOOLS.md)
  and any major decision has an ADR.
- [ ] Prototype or research results resolve the highest-risk unknowns.

## Implementation Gate

- [ ] The current branch builds and its existing test suite passes.
- [ ] Tasks are small, ordered, reviewable, and mapped to acceptance criteria.
- [ ] Test strategy covers unit, native, integration, E2E, and manual platform
  validation where applicable.
- [ ] Rollback or safe fallback behavior is defined for risky changes.
- [ ] Required environments, hardware, credentials, and maintainers are
  available.

## Documentation Gate

- [ ] [../STATUS.md](../STATUS.md) identifies the active milestone.
- [ ] The milestone document contains the approved scope and phase order.
- [ ] [../ARCHITECTURE.md](../ARCHITECTURE.md) and
  [../DECISIONS.md](../DECISIONS.md) reflect new contracts.
- [ ] User-visible behavior has a documentation owner.
- [ ] The current handoff describes only active work; retired detail remains in
  Git history.

## Release Gate

- [ ] Type checking, builds, tests, linting, and `git diff --check` are clean.
- [ ] Accessibility and keyboard workflows have been exercised.
- [ ] Supported platforms have completed automated and required manual checks.
- [ ] Packaging, upgrade, and smoke-test paths have been verified.
- [ ] Known limitations and follow-up work are recorded without being presented
  as delivered.
- [ ] [../STATUS.md](../STATUS.md), the user manual, and the session handoff are
  updated with final evidence.

## Historical Note: MVP2 Entry

MVP2 began in July 2026 after MVP1 completion. Its command registry, terminal,
trash/history, workspace-profile, settings, Explorer, metadata, preview,
split-pane, and declarative-theme foundations are implemented. The old
partially checked MVP2 entry ledger was retired because it no longer described
the delivered milestone.
