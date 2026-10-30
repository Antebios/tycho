# Layout Popover

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R7 (finding F3), with Open Questions 1 and 3 resolved. Sixth P1 group.
> **Amends ADR-023** in [DECISIONS](../DECISIONS.md); write that amendment
> before any code.

## Scope

- **Workspace display toolbar row off by default** for fresh profiles.
  Control Layout, Control Visibility, Density, and New-tab Organization move
  into a **Layout** popover (title-bar button and **Manage → Layout…**, which
  R21 left hidden until now) and the View menu. Stored profiles keep their
  row setting.
- **Split** becomes a segmented control (Single · Vertical · Horizontal) at
  the end of the main toolbar.
- **Toolbar placement setting** (Open Question 3): **Separate row**
  (default) or **Compact — in the title bar**, which renders the main
  toolbar in the title bar's spacer and removes its 32 px row.
- **`Ctrl+Alt+B`** toggles the Secondary side bar (Open Question 1); `B` is
  reserved in the Directory Hotlist, and an existing `B` hotkey is reported
  once and cleared.
- Revisit the split-pane close toggle (R21 note) once Split is in the
  toolbar.

## Work Order

1. ADR-023 amendment.
2. Layout popover component and Manage → Layout….
3. Workspace row default, Split segmented control, toolbar placement
   setting and compact title-bar mode.
4. `Ctrl+Alt+B` and hotlist reservation with migration.
5. E2E, visual baselines, USER-MANUAL, STATUS.

## Acceptance

- A fresh profile has no workspace display row; every control it held is
  reachable from the Layout popover and the View menu.
- Compact mode places the toolbar in the title bar without losing window
  dragging or menu access.

## Implementation Notes (October 16, 2026)

- ADR-023's Layout Popover Amendment was written before code changes; see
  [DECISIONS](../DECISIONS.md#layout-popover-amendment-october-16-2026).
- Fresh profiles hide the workspace display row. Explicit saved
  `workspaceToolbarConfig.enabled` choices remain intact; missing values use
  the new hidden default. The Layout button and **View** menu expose the four
  workspace settings even when the row is hidden.
- **Manage → Layout…** opens the same popover. The View menu has direct
  commands for control layout, control visibility, new-tab organization, and
  density.
- The main toolbar has a final Single / Vertical / Horizontal segmented
  control; the duplicate Toggle Split item was removed from fresh defaults.
- **Settings → Main Toolbar → Toolbar placement** selects Separate row or
  Compact — in the title bar. Compact mode puts the icon-only toolbar before
  an empty draggable spacer so the menu and window dragging remain available.
- `Ctrl+Alt+B` toggles the Secondary side bar. Favorites cannot claim this
  key; legacy assignments are cleared and produce one persistent migration
  notice.
- Settings schema is v22. Four lister layout baselines were refreshed because
  hiding the workspace row gives the file list 30 px more height.
- Automated validation: typecheck, production build, all 248 Edge E2E tests,
  and the complete unit-test suite pass (owner-confirmed October 16).
- The owner's Windows manual acceptance succeeded October 16. Linux
  validation remains pending.

## Windows Manual Acceptance

- [x] In a fresh profile, confirm the workspace display row is hidden and the
      Layout title-bar button remains visible.
- [x] Open Layout and change Control Layout, Control Visibility, New-tab
      Organization, and Density; verify each change applies, including the
      New-tab setting on a newly opened tab.
- [x] Open **View → Layout** and **View → Workspace**; verify Layout opens
      the popover and direct commands change the corresponding settings.
- [x] Open **Manage → Layout…** and verify it opens the same popover.
- [x] In Settings → File Lister, enable the workspace toolbar row and hide
      groups; verify the saved row choice persists after restart/profile
      switch and the Layout popover still exposes every setting.
- [x] Use the main-toolbar Single, Vertical, and Horizontal segments. Verify
      each sets the expected pane arrangement and that Swap Panes remains
      separate.
- [x] Set **Settings → Main Toolbar → Toolbar placement** to Compact — in the
      title bar. Verify the separate row disappears, toolbar actions and menu
      access work, and double-clicking the empty title-bar area still
      maximizes/restores the window. Switch back to Separate row.
- [x] Press `Ctrl+Alt+B` to open and close the Secondary side bar. Assign a
      Favorite shortcut and verify `B` is rejected with a clear message.
- [x] If an existing profile has `Ctrl+Alt+B` assigned to a Favorite, verify
      it is cleared and the migration notice appears only once.
- [x] Check narrow-window behavior and readability with the active dark theme.
