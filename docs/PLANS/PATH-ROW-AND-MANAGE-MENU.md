# Path Row And Manage Menu

> **Workstream status:** WINDOWS ACCEPTED — LINUX VERIFICATION PENDING
>
> Adopted October 13, 2026 from the
> [Alpha UX Review](ALPHA-UX-REVIEW.md) as R5 and R21. The designs live in
> that review's [Adopted Designs](ALPHA-UX-REVIEW.md#adopted-designs)
> section; this plan owns the implementation order and acceptance. No ADR
> change.

## Scope

- **R5:** remove the text **Copy Path** and **Edit Path** buttons and the
  `showPathActionButtons` setting. Path editing stays on click and `Ctrl+L`
  in both panes; copying moves to a path-row context menu, `Ctrl+L` then
  `Ctrl+C`, **Edit → Copy Path** with nothing selected, and a copy icon that
  appears only on hover or keyboard focus.
- **R21:** the Activity Bar gear opens a VS Code-style **Manage** menu and
  moves below the profile switcher. The Pane display popover is retired.
- **October 16 follow-up:** the path context menu also pins its target folder
  to Tycho's Quick Access/Favorites, with the matching remove action when it
  is already pinned.

Owner decisions (October 13): gear at the very bottom (Open Question 5);
hover/focus copy icon (Open Question 6); `SETTINGS_STATE_VERSION` stays 21.

Out of scope here: icon Back/Forward/Up/Refresh buttons ship with
[Keyboard Basics](KEYBOARD-BASICS.md), which adds parent navigation; greyed
menu items in the menu bar ship with
[Menu Availability And Go](MENU-AVAILABILITY-AND-GO.md). The Manage menu
greys its own unavailable items now.

## Work Order

No route disappears before its replacement exists.

1. **Replacements**
   - [x] Secondary pane `Ctrl+L`: enter edit mode, or refocus and reselect
         the open field. It stops propagation so the primary pane does not
         also react.
   - [x] Shared clipboard helper
         ([pathClipboard.ts](../../src/mainview/utils/pathClipboard.ts)):
         every copy route in both panes reports success or failure through
         `toastStore`, replacing the `copyState` button relabel.
   - [x] `edit.copyPath` is available whenever a pane is registered and
         copies the focused pane's folder when nothing is selected.
   - [x] Path-row context menu on the path field, the breadcrumb area, and
         each crumb: **Copy Path**, **Copy as Name**, **Edit Path**.
   - [x] Breadcrumb context menu adds/removes its folder from Quick Access.
   - [x] Hover/focus copy icon at the right end of the path row.
2. **Removal**
   - [x] Buttons removed from both panes; `showPathActionButtons` removed
         from the settings store, helpers, Settings → General → Pane
         display, the gear popover, and the unit fixtures.
   - [x] `tab-groups.spec.ts` uses `Ctrl+L` instead of **Edit Path**.
3. **Manage menu**
   - [x] [ManageMenu.tsx](../../src/mainview/components/ManageMenu.tsx)
         replaces the popover; the gear is the last Activity Bar item.
   - [x] E2E steps that opened Settings through the gear use the shared
         [openSettings helper](../../tests/e2e/helpers/settings.ts).
4. **Docs and validation**
   - [x] [USER-MANUAL](../USER-MANUAL.md) and
         [MANUAL-TESTING](../MANUAL-TESTING.md); STATUS entry.
   - [x] `bun run typecheck`, `bun run test:ts`, `bun run build`,
         `bun run test:e2e` (Edge on Windows); results recorded below.
   - [ ] Linux: repeat the E2E pass with Chromium and a manual pass on
         Omarchy/Hyprland.

## Manage Menu Contract

| Item | Shortcut | Runs |
| --- | --- | --- |
| Command Palette… | `Ctrl+Shift+P` | `view.openCommandPalette` |
| Settings | `Ctrl+,` | `view.openSettings` |
| Keyboard Shortcuts | — | `help.keyboardShortcuts` |
| Extensions | — | Settings → Extensions |
| Themes… | — | Settings → Appearance (until theme pickers exist) |
| Manage Profiles… | — | `profile.manage` |

**Layout…** stays hidden until R7 exists. Keyboard: `Enter`/`Space`/click
toggles; arrows, `Home`, `End` move; `Escape` closes and refocuses the gear;
`Tab` or an outside click closes. The needs-action dot is deferred until a
concrete source (Lua approval, failed theme) is wired.

`Ctrl+,` was advertised on `view.openSettings` but had no key handler; the
global shortcut handler in
[WorkspaceShell.tsx](../../src/mainview/components/WorkspaceShell.tsx) now
binds it, so the menu is never the only route to Settings.

## Implementation Map

- [pathClipboard.ts](../../src/mainview/utils/pathClipboard.ts) — shared
  clipboard write and toast feedback.
- [PathRowContextMenu.tsx](../../src/mainview/components/views/PathRowContextMenu.tsx)
  — path-row menu on the shared `ActionMenu`; both panes resolve the target
  folder (a crumb, or the pane's folder) and use `trimTrailingSeparator`.
- [ManageMenu.tsx](../../src/mainview/components/ManageMenu.tsx) — the
  Manage menu; `moveEnabledHighlightIndex` in
  [dropdownMenuHelpers.ts](../../src/mainview/utils/dropdownMenuHelpers.ts)
  skips disabled items and is reusable for R4.
- Tests: [path-row-manage-menu.spec.ts](../../tests/e2e/path-row-manage-menu.spec.ts),
  the shared [openSettings helper](../../tests/e2e/helpers/settings.ts), and
  unit cases in `copyPathHelpers`, `dropdownMenuHelpers`, and
  `settingsStoreHelpers` tests.

## Acceptance

- Neither pane shows **Copy Path** or **Edit Path** buttons, and Settings has
  no option for them. A profile saved with the old setting loads without
  error.
- In both panes, clicking the empty breadcrumb area or pressing `Ctrl+L`
  opens path editing with the whole path selected; `Ctrl+C` then copies it.
- Right-clicking the path field or a crumb offers **Copy Path**, **Copy as
  Name**, and **Edit Path** for that folder.
- Right-clicking a breadcrumb folder adds it to Tycho's Quick Access/Favorites;
  when already pinned, the action removes it.
- **Edit → Copy Path** copies the focused pane's folder when nothing is
  selected, and the selected items' paths otherwise.
- Every copy route shows a success or failure toast.
- The gear opens the Manage menu with the items and keyboard behavior above;
  `Ctrl+,` still opens Settings directly.

## Validation Record

Windows 11, October 13, 2026:

- `bun run typecheck` and `bun run build` pass.
- Vitest: 761 of 765 pass; the 4 failures and 2 failed suites are the known
  pre-existing `settingsStoreHelpers` `help` expectations and the
  `packagedLuaStore`/`personalLuaStore` suites.
- Edge E2E: all 212 tests pass, including 9 new path-row and Manage menu
  tests. Three `lister-sections` layout baselines (Clean, Section Focus,
  Inspector) were refreshed; the only difference was the removed text
  buttons.
- Not yet done: the Linux E2E and manual pass.
- Desktop finding (owner, October 13): clicking empty list space did not
  focus that pane, so `Ctrl+L` went to the previously focused pane. The
  marquee `pointerdown` handler's `preventDefault()` suppresses `mousedown`,
  so neither the browser focus change nor the pane's `onMouseDown` ran. Both
  panes now take focus in that handler; a regression test covers it, and all
  213 Edge E2E tests pass.
- User-observed manual pass in the Windows desktop build (`bun run
  build:tauri`) succeeded on October 13, including the focus fix.
- Follow-up accepted by the owner on Windows October 16: breadcrumb folder
  context menus add and remove the target folder from Tycho Quick Access.
  Typecheck and all 12 focused Edge path-row tests pass; the E2E regression
  covers persisted pin/unpin behavior in both panes.

## Linux Verification Checklist

On Omarchy/Hyprland, with Chromium as described in
[Next Linux Session](../HANDOFF/SESSION-RESUME.md#next-linux-session):

- [ ] `bunx playwright test tests/e2e/path-row-manage-menu.spec.ts` passes.
- [ ] Desktop build: `Ctrl+L` in each pane, including after clicking empty
      list space; the path-row context menu, including on the current crumb;
      the hover copy icon; copy toasts.
- [ ] Manage menu opens beside the gear, works from the keyboard, and
      `Ctrl+,` opens Settings; confirm Hyprland does not bind `Ctrl+L` or
      `Ctrl+,`.
- [ ] Record the result here and in [STATUS](../STATUS.md), then retire this
      plan per [HISTORY](../HISTORY.md).
