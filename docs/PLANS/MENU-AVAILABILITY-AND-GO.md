# Menu Availability And Go

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
>
> Adopted October 13, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md)
> as R4 (finding F6). Aligns the code with
> [MVP2 §1](../MVP2/README.md), which already says unavailable menu items
> render disabled. No ADR change. Implement after
> [Keyboard Basics](KEYBOARD-BASICS.md), which adds the pane navigation
> actions the Go menu runs.

## Scope

### Greyed Items

- [DropdownMenu.tsx](../../src/mainview/components/DropdownMenu.tsx#L109-L111)
  lists every command in its category, in registration order, and renders a
  command whose `when` returns false with `aria-disabled="true"` and muted
  styling. Clicking or `Enter` on it does nothing; arrow keys skip it.
- Shortcut hints stay visible on disabled items.
- The Command Palette keeps listing only enabled commands
  ([`listEnabledCommands`](../../src/mainview/utils/commandRegistryHelpers.ts#L43)).
- The View menu's grouped submenus apply the same rule.

### Go Menu

New `Go` category commands that act on the focused pane:

| Item | Shortcut | Available when |
| --- | --- | --- |
| Back | `Alt+←` | The pane can go back |
| Forward | `Alt+→` | The pane can go forward |
| Up | `Alt+↑` | The folder has a parent |
| Home | — | Always; navigates to the user's home folder |
| Go to Path… | `Ctrl+L` | A pane is registered |
| Recent ▸ | — | Recent folders exist |
| Favorites ▸ | — | Favorites exist |

- **Go to Anything** is added when R8 exists; it is not shown before then.
- Recent and Favorites submenus reuse the View menu's submenu keyboard
  model (`Right` opens, `Left` closes). Their entries are generated from
  existing stores, not registered as palette commands.

## Work Order

1. Disabled rendering and keyboard skipping in `DropdownMenu`, with unit
   tests for the skip logic in `dropdownMenuHelpers`.
2. `Go` commands in
   [registerDefaultCommands.ts](../../src/mainview/state/registerDefaultCommands.ts)
   backed by the focused pane's navigation actions.
3. Recent and Favorites submenus.
4. E2E: a disabled Edit item is visible and inert; Go → Up, Back, and Go to
   Path work in both panes. Update [USER-MANUAL](../USER-MANUAL.md), the
   MVP2 §1 note in the review's documentation-debt list, and STATUS.

## Acceptance

- Every menu shows its full command list; unavailable items are greyed,
  inert, and skipped by arrow keys.
- The Go menu is populated and acts on the focused pane.
- The Command Palette is unchanged.

## Implementation Notes (October 14, 2026)

- [DropdownMenu.tsx](../../src/mainview/components/DropdownMenu.tsx) now
  builds one menu model of items and submenus for every category, so the View
  groups, the Go submenus, and plain menus share rendering and the keyboard
  model (`moveEnabledHighlightIndex`). A submenu with no items is greyed.
- Go commands (`go.back`, `go.forward`, `go.up`, `go.home`, `go.toPath`) run
  through `paneNavigationHandlers.focused()`. **Home** asks Rust's existing
  `get_home_directory` command; web mode uses `/`.
- **Recent** lists up to 15 recent locations by folder name (full path as the
  tooltip); **Favorites** lists up to 15 favorites with their hotlist keys.
- The Command Palette still lists only available commands.

## Validation Record

Windows 11, October 14, 2026: covered by the Keyboard Basics record — all
223 Edge E2E tests pass, including greyed Edit items and Go menu navigation
in both panes. The owner's manual pass in the Windows desktop build
succeeded the same day. The Linux pass is pending.
