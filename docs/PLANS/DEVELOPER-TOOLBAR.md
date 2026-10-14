# Developer Toolbar

> **Workstream status:** PLANNED — NOT STARTED
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R10 (finding F11). Fifth P1 group; depends on
> [Dual-Pane Commands](DUAL-PANE-COMMANDS.md) for Copy To, Move To, and Swap.
> The ADR-027 approval flow is unchanged.

## Scope

New default main-toolbar items for fresh profiles (stored toolbars keep
their items; **Reset to Defaults** applies the new set):

New Folder · New File | Copy To… · Move To… | Terminal Here | Open in VS
Code (suggested) | Rename · Delete | Split · Swap

- **Terminal Here** opens the built-in terminal at the focused pane's folder.
- **Open in VS Code** is a suggested executable item: Rust detects a
  per-user install (`%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe` on
  Windows, `code` on `PATH` on Linux and macOS) and the item asks for the
  one-time local approval ADR-027 requires before the first launch. When
  no install is found the item is hidden, not broken.

## Work Order

1. Rust detection command with tests; no new capability beyond ADR-027.
2. `MAIN_TOOLBAR_COMMANDS` defaults and the suggested executable item.
3. Terminal Here command.
4. E2E for defaults and the approval prompt (mocked); USER-MANUAL; STATUS.

## Acceptance

- A fresh profile shows the new toolbar; existing profiles are unchanged.
- Open in VS Code launches only after approval and only when installed.
