# Contributing to Tycho

Thank you for your interest in contributing to Tycho!

## Contributor License Agreement (CLA)

All contributors must sign or accept the [Contributor License Agreement (CLA)](CLA.md) before their contributions can be merged.

### Why does Tycho require a CLA?

> **Tycho Tauri is GPL-3.0-only for the community. The CLA ensures I can offer a commercial license in the future while keeping the project fully open‑source.**

Under the dual-licensing model:

- **Open-source community:** The full Tycho codebase is free and open-source software licensed under the GNU General Public License v3.0 (version 3 only).
- **Future commercial licensing:** The CLA grants Richard Nunez (the project maintainer) the necessary rights to offer commercial, non-copyleft licenses to enterprises or organizations that require them, while preserving the project's open-source GPL-3.0-only status for everyone else.

## How to Contribute

1. **Check Existing Issues:** Before starting new work, search the issue tracker or create a new issue to discuss proposed changes or bug fixes.
2. **Fork and Branch:** Create a feature branch off `main` for your changes.
3. **Follow Coding Standards:**
   - Adhere to existing code patterns (SolidJS, TypeScript, Rust/Tauri).
   - Follow the [guardrails](docs/AGENTS/CODING-GUARDRAILS.md) and [quick start](docs/QUICK-START.md).
   - Update the [shared manual topics](docs/MANUAL-PUBLISHING.md) for user-visible changes.
4. **Accept the CLA:** Ensure you have reviewed and accepted [CLA.md](CLA.md) when submitting your Pull Request.
5. **Validate:** Run `bun run typecheck` and the relevant [checks](docs/SCRIPT-COMMANDS.md).
   Use `bun run test` for the combined Rust, solid-tree, Vitest and Playwright
   suites. Report platform-specific checks you could not run.
6. **Submit a Pull Request:** Provide a concise explanation of what changed, why, and any follow-up items.

## License Exceptions

The reusable `@tycho/solid-tree` package in `packages/solid-tree/` is separately licensed under the MIT License. Contributions to `@tycho/solid-tree` are accepted under the MIT License terms.
