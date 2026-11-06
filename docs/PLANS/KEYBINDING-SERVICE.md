# Keybinding Service And Keymaps (Alpha UX R15)

> **Workstream status:** ADOPTED November 5, 2026; waiting on
> [ADR-030](../DECISIONS.md#adr-030-one-keybinding-service-dispatches-commands-by-context),
> which is **Proposed**. No code starts until the owner decides ADR-030.
> Prerequisite R20 ([Pane Controller](PANE-CONTROLLER.md)) is done.

## Goal

One keybinding service dispatches every shortcut by context, so menus and the
palette always show the real binding. Users can switch between the VS Code
(default) and Commander keymaps and rebind any command per profile.

## Work Order

1. **Decide ADR-030** (owner).
2. **Inventory:** list every hand-written shortcut in `WorkspaceShell`, the
   pane key handler, the terminal, Go to Anything, and dialogs, with its
   current behavior. The inventory becomes the VS Code preset and the
   regression table.
3. **Service core:** chord normalization (`Mod`, physical F-keys), the `when`
   expression parser and evaluator, context-key publishing, and conflict
   resolution. Table-driven unit tests.
4. **Pane commands:** expose the R20 handler's actions as pane-scoped
   commands; the handler keeps unbound cursor movement.
5. **Migrate dispatch:** route `WorkspaceShell` and the panes through the
   service, one shortcut group at a time; the full E2E suite must stay green
   after each group.
6. **Commander preset:** F3–F8, Tab, Ctrl+U, Insert/Space, and Ctrl+R, mapped
   to Pane Action Bar commands (R22) where they exist.
7. **Rebinding UI:** search, record a chord, reset, and conflict and
   compositor/IME warnings in the Keyboard Shortcuts dialog; per-profile
   storage with export.
8. **Function-key bar** (optional, off by default).
9. **Docs:** USER-MANUAL keyboard reference and keymap section, ARCHITECTURE,
   MANUAL-TESTING; Windows, Linux (Hyprland, fcitx5), and macOS checks.

## Acceptance

- [ ] Every existing default shortcut behaves the same under the VS Code
      preset (the inventory table passes as tests).
- [ ] Commander keys work in both panes, with Tab switching panes.
- [ ] A user override persists per profile, exports, and wins over the preset;
      conflicts are shown before saving.
- [ ] Text fields and the terminal keep their native keys.
- [ ] Manual checks pass on Windows and Linux; macOS stays a release gate.
