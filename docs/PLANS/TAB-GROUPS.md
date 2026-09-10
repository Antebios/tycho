# Saved Tab Groups Implementation Plan

> **Selected September 10, 2026.** This is a standalone post-MVP2 workflow
> enhancement. It does not reopen ADR-018 or begin the MVP3 plugin runtime.

> **Implementation status:** Phases 1-4 are complete. TypeScript, production
> build, diagnostics, and 700 frontend unit tests pass. Phase 5 documentation
> is complete, and the focused deterministic Edge save/restore/visibility
> workflow passes. Broader Edge and manual interaction acceptance remain.

## Goal

Let users save every directory tab in one pane as a named group, close those
saved tabs when desired, and later open the group in either pane. Restoring a
group appends by default; replacing a pane is an explicit action.

## UX Contract

- Saving captures all tabs in the invoking pane. Tab multi-selection is out of
  scope.
- Each tab bar has a visible-by-default **Tab actions** ellipsis button.
  Settings -> Tab Groups can hide that button in both tab bars.
- Hiding the ellipsis does not remove empty-strip right-click, command-palette,
  keyboard, or Settings access.
- Right-clicking tab-strip empty space opens pane actions: New Tab, save,
  save-and-close, open group, reopen closed tab, and applicable split actions.
- Right-clicking a tab also offers Close, Close Others, Close to the Right, and
  Move to Other Pane where applicable.
- Opening a saved group chooses Primary or Secondary and Add or Replace. Add is
  the default.
- Opening into an absent secondary pane creates a vertical split.
- `Ctrl+W` closes the active tab and `Ctrl+Shift+T` reopens the most recently
  closed tab in the focused pane.

## Persistence Contract

- Saved groups are profile-scoped and live in `WorkspaceSnapshot`; workspace
  schema v7 migrates to v8 with an empty group collection.
- A group stores a stable ID, unique trimmed name, ordered tab snapshots,
  active tab index, and created/updated timestamps.
- Tab snapshots preserve path, File Lister presentation, and Explorer source.
  Runtime tab IDs and navigation history are not persisted.
- Every restore creates fresh tab IDs, allowing repeated restores and the same
  group to be open in both panes.
- The ellipsis visibility preference is profile-scoped in `SettingsSnapshot`;
  settings schema v20 migrates to v21 with the button visible.
- Recently closed tabs are session-only and bounded to ten entries per pane.

## Pane Invariants

- A lone primary pane must retain one active tab because Tycho has no empty-pane
  state. Save-and-close removes the other saved tabs and reports that the final
  tab remains open.
- Saving and closing the secondary pane closes the split.
- Saving and closing primary while a split exists uses the existing secondary
  promotion rule.
- Save-and-close does not add entries to recent-closed history; the saved group
  is already its recovery path.
- Replace records displaced tabs as recently closed and updates navigation and
  Explorer following once after the atomic replacement.

## Phases

1. Add pure saved-group helpers, workspace/settings schema migrations, and unit
   tests.
2. Add fresh-ID bulk tab restore, pane orchestration, and session-only closed
   tab history.
3. Build shared tab-strip menus, the optional ellipsis, save/open dialogs, and
   focused-pane shortcuts.
4. Add Settings -> Tab Groups management: visibility preference, rename,
   delete, open in either pane, Add/Replace, refresh from pane, expandable path
   contents, individual removal, and recent-closed management.
5. Add focused unit and Edge E2E coverage, update maintained documentation, and
   complete the handoff.

## Validation

Run focused checks after each phase, then finish with:

```powershell
bun run typecheck
bun run test:ts
bunx playwright test tests/e2e/tab-groups.spec.ts --project=edge --workers=1
bun run build
git diff --check
```

Run the relevant existing split-pane, persistence, Settings, menu, and command
Edge specs with `--workers=1` before broadening. Headed or native Tauri
validation requires advance notice and user approval.

## Handoff Requirements

Keep `docs/HANDOFF/SESSION-RESUME.md` current throughout implementation. Record:

- completed and remaining phases;
- exact changed files and owning symbols;
- workspace/settings schema versions;
- decisions and pane invariants;
- validation commands, outcomes, and latest test counts;
- manual checks still owed and known issues;
- current branch and working-tree state.

Update `docs/STATUS.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`,
`docs/USER-MANUAL.md`, `docs/MANUAL-TESTING.md`, and `docs/ROADMAP.md` when the
implementation is complete.
