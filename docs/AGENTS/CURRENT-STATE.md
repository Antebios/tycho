# Current State

## MVP1 Reality

Treat MVP1 as in progress.

- Stage 1 shell foundation is complete enough to build on
- Stage 2 tree/navigation work is still ahead
- Stage 3 file-management UI work is still ahead
- Stage 4 persistence completion and restore behavior are still ahead

## Working Assumptions

- Some files still contain scaffold or placeholder code
- Existing docs in `docs/` are the source of truth over older material in `docs-old/`
- Shared agent context should live in markdown under `docs/`, not in vendor-specific instruction files

## What To Optimize For

- Clear IPC boundaries between SolidJS and Rust
- Predictable state ownership in the frontend
- Minimal dependency expansion during MVP1
- Documentation updates when behavior or scope changes

## Escalate Before

- Broad architecture rewrites
- Replacing core stack choices
- Starting MVP2 plugin-platform work during an MVP1 task
- Introducing a large UI component framework without a concrete need