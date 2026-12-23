# Tycho Documentation

Tycho is a cross-platform, keyboard-first file manager for power users. It
uses Tauri 2 and Rust for native services, with SolidJS, TypeScript, Vite, Bun,
and Tailwind CSS for the desktop UI.

**Current milestone state:** MVP1 and MVP2 are complete. Select the next work
from [ROADMAP.md](ROADMAP.md); do not treat completed MVP2 delivery ledgers as
active plans.

## Start Here

- [STATUS.md](STATUS.md) — authoritative, dated implementation status
- [QUICK-START.md](QUICK-START.md) — local development setup
- [ARCHITECTURE.md](ARCHITECTURE.md) — system ownership and IPC boundaries
- [DECISIONS.md](DECISIONS.md) — architecture decision records
- [DEVELOPMENT-TOOLS.md](DEVELOPMENT-TOOLS.md) — approved tools and dependency
  choices
- [SCRIPT-COMMANDS.md](SCRIPT-COMMANDS.md) — scripts and validation commands

## Current References And Handoff

- [HANDOFF/SESSION-RESUME.md](HANDOFF/SESSION-RESUME.md) — current session
  briefing and carried-forward constraints
- [MANUAL-TESTING.md](MANUAL-TESTING.md) — maintained, checkbox-driven manual
  regression guide for File Lister presentation and Settings
- [MANUAL-PUBLISHING.md](MANUAL-PUBLISHING.md) — user-manual authoring and
  future publishing policy
- [THEMING.md](THEMING.md) — current appearance and extension-theme contract
- [USER-MANUAL.md](USER-MANUAL.md) — end-user behavior reference

## Agent Guidance

- [AGENTS/README.md](AGENTS/README.md) — shared agent context index
- [AGENTS/CODING-GUARDRAILS.md](AGENTS/CODING-GUARDRAILS.md) — implementation
  and test constraints
- [AGENTS/WORKFLOW.md](AGENTS/WORKFLOW.md) — expected development workflow

## Planning And Reference

- [ROADMAP.md](ROADMAP.md) — MVP2 through MVP5 boundaries and deferrals
- [CompareCraft integration](PLANS/COMPARECRAFT-INTEGRATION.md) — shared comparison engine, workbench and Tycho controls
- [MVP1/README.md](MVP1/README.md) — completed foundation milestone
- [MVP2/README.md](MVP2/README.md) — completed base-file-manager milestone
- [MVP3/README.md](MVP3/README.md), [MVP4/README.md](MVP4/README.md), and
  [MVP5/README.md](MVP5/README.md) — planned milestones
- [renderings/README.md](renderings/README.md) — retained visual references
- [HISTORY.md](HISTORY.md) — retired-document policy

## Documentation Ownership

Use [STATUS.md](STATUS.md) for current delivery state. Update the relevant
milestone, architecture, decision, or user-facing document with behavioral
changes. Historical session logs and stale planning reports belong in Git
history, not the active documentation tree.
