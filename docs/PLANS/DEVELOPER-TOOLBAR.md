# Developer Toolbar

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
>
> October 15, 2026: the contained ADR-027 runner would close a GUI editor at
> its timeout, so the owner chose an ADR-027 **Detached Launch Amendment**
> (see [DECISIONS](../DECISIONS.md)) for Open in VS Code.
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R10 (finding F11). Fifth P1 group; depends on
> [Dual-Pane Commands](DUAL-PANE-COMMANDS.md) for Copy To, Move To, and Swap.
> The ADR-027 approval flow is unchanged.

## Scope

New default main-toolbar items for fresh profiles (stored toolbars keep
their items; **Reset to Defaults** applies the new set):

New Folder · New File | Copy To… · Move To… | Terminal Here | Open in VS
Code (suggested) | Rename · Delete | Split control · Swap

The Split control is the Single / Vertical / Horizontal segmented control
added by Alpha UX R7; it is not a configurable toolbar item in fresh profiles.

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

## Implementation Notes (October 15, 2026)

- Rust `developer_tools.rs`: `detect_vscode` and `open_in_vscode` (detects
  again, checks the existing approval store through
  `toolbar_execution::is_executable_approved`, canonicalizes the folder, and
  launches detached). Windows also accepts a machine-wide install after the
  per-user one. Tests cover detection order, `PATH` executables, and the
  serialized outcomes.
- The toolbar item is a Tycho-command button (`developer.openInVSCode`) rather
  than a configured executable, so the default config never stores a
  machine-specific path. A new command `visible` predicate hides its button
  while VS Code is not detected; approval uses the fixed item ID
  `suggested.openInVSCode` through `ExecutableApprovalDialog.tsx`.
- `terminal.openHere` opens a terminal tab in the focused pane's folder and
  shows the Terminal module.
- `createDefaultMainToolbarConfig` uses the new layout with four separators;
  legacy flat-config migration keeps only the nine original commands. Swap
  Panes uses the `git-compare` icon because `sync` looked like Refresh.
- Refresh left the default toolbar; the archive E2E helper now refreshes
  through **File → Refresh**.
- E2E: `tests/e2e/developer-toolbar.spec.ts` (defaults and hidden VS Code,
  approval cancel/allow/reuse, Terminal Here).
- Validation: typecheck, 807 unit tests (only the known Lua store suites
  fail), production build, 232 Rust tests, clippy, and all 245 Edge E2E
  tests pass. The owner's Windows manual pass succeeded on October 15.
