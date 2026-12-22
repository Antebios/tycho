# Keybinding Service And Keymaps (Alpha UX R15)

> **Workstream status:** ACCEPTED. The owner reported passing
> [checks](../MANUAL-TESTING.md#alpha-ux-r15-keybinding-service) on Windows
> and Linux on December 21, 2026.
> Adopted November 5, 2026.
> [ADR-030](../DECISIONS.md#adr-030-one-keybinding-service-dispatches-commands-by-context)
> was decided November 26, 2026, with the **Unreleased Keymap Amendment**:
> Tycho is unreleased, so any current shortcut may change. The owner approves
> the [proposed keymap tables](#proposed-vs-code-keymap-default) before
> dispatch moves to the service. The
> prerequisite R20 pane controller is done and its plan is retired (see
> [HISTORY](../HISTORY.md)). **Order (owner, November 26):** R15 starts after
> the Alpha UX [Render Parity](ALPHA-UX-REVIEW.md#render-parity) items and
> comes before R22 [Pane Action Bar](PANE-ACTION-BAR.md).

## Goal

One keybinding service dispatches every shortcut by context, so menus and the
palette always show the real binding. Users can switch between the VS Code
(default) and Commander keymaps and rebind any command per profile.

## Finding: Displayed Bindings Are Not All Real (November 26)

Command `keybinding` strings are display-only. Most chords work because
`WorkspaceShell`, the palette, or the pane key handler also handle them by
hand. Three never did, according to the code and its Git history:

| Shown as | Command | Where it is advertised |
| --- | --- | --- |
| `Ctrl+B` | `view.toggleLeftPanel` | View menu, palette, User Manual |
| `Ctrl+J` | `view.toggleBottomPanel` | View menu, palette, User Manual |
| `F5` | `file.refresh` | File menu, path-row Refresh tooltip, User Manual |

The service dispatches from the same data the UI displays, so a binding
can't be shown without working.

## Inventory (November 26, 2026)

### Where Keys Are Handled Today

| Source | Keys | Notes |
| --- | --- | --- |
| Command `keybinding` strings | 26 strings in `registerDefaultCommands.ts` | Display only. Menus, Go to Anything, toolbar and title-bar tooltips, the Command Center, the status bar, and the Keyboard Shortcuts dialog show them. |
| `WorkspaceShell` capture handler | Directory Hotlist `Ctrl+Alt+<key>`, `Ctrl+L`, `Ctrl+Alt+B`, `Ctrl+,`, `` Ctrl+` ``, `Ctrl+Shift+O`, `Ctrl+Z`, `Ctrl+Shift+Z`, `Ctrl+Y`, `Ctrl+W`, `Ctrl+T`, `Ctrl+Shift+T`, `Ctrl+N`, `Ctrl+Shift+N`, `Ctrl+H`, `Ctrl+Tab`, and `Ctrl+Shift+Tab`. Printable keys feed type-ahead while the pointer hovers a pane. | Only `Ctrl+L` skips text fields and dialogs. |
| Go to Anything capture handler | `Ctrl+P`, `Ctrl+Shift+P` | Works in the terminal (ADR-029) and stops propagation. |
| Pane key handler (both panes) | `Ctrl+L`, `Alt+↓`, `Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+A`, `F2`, `Delete`, `Shift+Delete`, `Escape`, `Enter`, `Backspace`, `Alt+↑`, `Alt+←`, `Alt+→`, `Ctrl+Space`, and the arrows, `Home`, `End`, `PageUp`, and `PageDown`, alone or with `Shift` or `Ctrl`. Tree view adds `←`, `→`, `Enter`, and `Ctrl+Space`. | Ignores keys from inputs. |
| Widget-local keys | Menus, dialogs, selects, popovers, the Go to Anything and quick-pick lists, dock tab strips, the Explorer tree (arrows, `Home`, `End`, `Enter`, `Space`, `*`, `Ctrl+A`, `F2`, `Delete`, and type-ahead), the path field (`Tab` completion), and dragging (`Escape` cancels) | Unchanged. File-list bindings never fire in them. |
| Hard-coded labels | Path-row tooltips "Back (Alt+Left)", "Forward (Alt+Right)", "Up (Alt+Up)", "Refresh (F5)", and the path menu's "Edit Path (Ctrl+L)" | Move to the service's labels. |

### Problems Found

1. **Display-only bindings:** `Ctrl+B`, `Ctrl+J`, and `F5` were never
   handled. `Alt+F4` (Quit) works only where the window manager closes
   windows with it, which Hyprland does not.
2. **Text fields and the terminal lose keys.** The shell handler runs
   before the focused element and ignores what has focus. `Ctrl+Z`,
   `Ctrl+Y`, `Ctrl+W`, `Ctrl+T`, `Ctrl+N`, `Ctrl+H`, `Ctrl+Shift+O`,
   `Ctrl+,`, `` Ctrl+` ``, `Ctrl+Alt+B`, and the Hotlist run Tycho commands
   while a rename field, the path field, Search, or the terminal has focus.
   - Text fields lose their own undo.
   - The handler only prevents the default, and xterm ignores that. The
     shell gets the key too: `Ctrl+Z` undoes a file operation **and**
     suspends the shell's job.
3. **AltGr:** Windows reports AltGr as `Ctrl+Alt`, so the Hotlist and
   `Ctrl+Alt+B` can swallow typed characters. Examples are `@` and `€`
   (German `AltGr+Q` and `AltGr+E`) and `{` (Hungarian `AltGr+B`).
4. **Type-ahead follows the pointer only:** typing into a focused pane does
   nothing unless the pointer also hovers it.
5. **Webview accelerators:** WebView2 reloads on `F5` and `Ctrl+R`, searches
   on `Ctrl+F` and `F3`, offers caret browsing on `F7`, and can open
   Downloads on `Ctrl+J`. Tycho consumes only `Ctrl+P`. Tauri does not
   expose WebView2's accelerator switch yet
   ([tauri#16306](https://github.com/tauri-apps/tauri/issues/16306)), so the
   service consumes these keys itself. WebKitGTK has no browser UI; the
   cut-over re-checks it manually.
6. **Manual gaps:** the User Manual omits `Ctrl+N`, `Ctrl+P`, `Ctrl+H`, and
   `Ctrl+Shift+T`. `Ctrl+Shift+O` has no mnemonic; in VS Code it is Go to
   Symbol.

## Proposed VS Code Keymap (Default)

**Adopted November 26 (owner delegated; review before commit).** "Outside inputs" means focus is not in a text
field, the terminal, or a dialog. Every action that has a shortcut today
keeps one. On macOS, `Ctrl` chords use `Cmd`, except `` Ctrl+` ``,
`Ctrl+Tab`, `Ctrl+Space`, and the Hotlist; Toggle Hidden Items is
`Cmd+Shift+.` as in Finder.

### Application And Layout

| Action | Today | Proposed | Works | Reason |
| --- | --- | --- | --- | --- |
| Go to Anything | `Ctrl+P` | `Ctrl+P` | Everywhere except dialogs | VS Code Quick Open; ADR-029 keeps it in the terminal |
| Show All Commands | `Ctrl+Shift+P` | `Ctrl+Shift+P`, `F1` | `Ctrl+Shift+P` everywhere except dialogs; `F1` outside inputs | VS Code; `F1` is its second binding |
| Open Settings | `Ctrl+,` | `Ctrl+,` | Outside the terminal and dialogs | VS Code |
| Toggle Primary Side Bar | `Ctrl+B` (display only) | `Ctrl+B` | Outside the terminal and dialogs | VS Code; the terminal keeps `Ctrl+B` (the tmux prefix) |
| Toggle Secondary Side Bar | `Ctrl+Alt+B` | `Ctrl+Alt+B` | Same; never from AltGr | VS Code |
| Toggle Panel | `Ctrl+J` (display only) | `Ctrl+J` | Everywhere except dialogs | Must close the panel after Terminal takes focus; also blocks WebView2's Downloads |
| Toggle Terminal | `` Ctrl+` `` | `` Ctrl+` `` | Everywhere except dialogs | VS Code; it must work from the terminal |
| Toggle Split Pane | — | `Ctrl+\` | Outside inputs | VS Code Split Editor |
| Focus Other Pane | `Ctrl+Shift+O` | `F6` | Split view, outside inputs | VS Code's `F6` moves between parts |
| Focus First / Second Pane | — | `Ctrl+1` / `Ctrl+2` | Outside inputs; `Ctrl+2` splits first if needed | VS Code focuses editor groups 1 and 2 |
| Quit | `Alt+F4` (by the OS, Windows only) | Windows `Alt+F4`; Linux `Ctrl+Q`; macOS `Cmd+Q` | Everywhere | VS Code's Quit on each platform |

### Navigation

| Action | Today | Proposed | Works | Reason |
| --- | --- | --- | --- | --- |
| Back / Forward | `Alt+←` / `Alt+→` (file list) | Same | Outside inputs | Explorer, browsers, and VS Code |
| Up | `Alt+↑`, `Backspace` (file list) | Same | `Alt+↑` outside inputs; `Backspace` in the file list | Explorer |
| Home | — | `Alt+Home` | Outside inputs | Nautilus and browsers |
| Go to Path | `Ctrl+L` | `Ctrl+L` | Outside inputs; the terminal keeps it to clear the screen | Explorer and browsers |
| Refresh | `F5` (display only) | `F5`, `Ctrl+R` | Outside inputs | Explorer; `Ctrl+R` then never reloads the webview |
| Folder list | `Alt+↓` | Same | File list | |
| Open | `Enter` | Same | File list | |
| Directory Hotlist | `Ctrl+Alt+<key>` | Same | Outside inputs; never from AltGr | Render 02 |
| Type-ahead find | Printable keys while the pointer hovers a pane | Printable keys while hovering or with file-list focus | | Keyboard-first |

### Tabs

| Action | Today | Proposed | Works | Reason |
| --- | --- | --- | --- | --- |
| New Tab | `Ctrl+T` | Same | Outside inputs | Browsers |
| Close Tab | `Ctrl+W` | Same | Outside inputs | VS Code; shells use `Ctrl+W` |
| Reopen Closed Tab | `Ctrl+Shift+T` | Same | Outside inputs | VS Code and browsers |
| Next / Previous Tab | `Ctrl+Tab` / `Ctrl+Shift+Tab` | Same | Outside inputs | VS Code and browsers. VS Code's `Ctrl+PageDown` / `Ctrl+PageUp` stay with R6's cursor-only paging |
| Tab 1–9 | — | `Alt+1` to `Alt+9` | Outside inputs | VS Code on Windows and Linux |

### Files And Editing

| Action | Today | Proposed | Works | Reason |
| --- | --- | --- | --- | --- |
| New File | `Ctrl+N` | Same | Outside inputs | VS Code |
| New Folder | `Ctrl+Shift+N` | Same | Outside inputs | Windows Explorer |
| Rename | `F2` | Same | File list | |
| Delete / Delete Permanently | `Delete` / `Shift+Delete` | Same | File list | Explorer |
| Copy / Cut / Paste | `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | Same | File list | |
| Copy Path | — | `Shift+Alt+C` | File list | VS Code Copy Path |
| Undo | `Ctrl+Z` | Same | Outside inputs | Text fields keep their own undo |
| Redo | `Ctrl+Shift+Z`, `Ctrl+Y` | Both; menus show `Ctrl+Y` on Windows and `Ctrl+Shift+Z` elsewhere | Outside inputs | VS Code on each platform |
| Copy To…, Move To…, Swap Panes, Mirror Folder | — | None | | Render 04 leaves them to the toolbar, the Edit menu, and Go to Anything in this keymap |

### Selection And View

| Action | Today | Proposed | Works | Reason |
| --- | --- | --- | --- | --- |
| Select All / Clear Selection | `Ctrl+A` / `Escape` | Same | File list | |
| Toggle the cursor item | `Ctrl+Space` | Same | File list | Flagged in the dialog: fcitx5 and IBus use `Ctrl+Space` |
| Extend / move the cursor only | `Shift` / `Ctrl` with the arrows, `Home`, `End`, `PageUp`, `PageDown` | Same | File list | |
| Toggle Hidden Items | `Ctrl+H` | Same | Outside inputs | GTK file managers; shells use `Ctrl+H` as Backspace |

### Consumed Webview Keys

Unless a binding uses them, these keys do nothing, so they can never reload,
print, search, or navigate the webview: `F3`, `F5`, `F6`, `F7`, `Ctrl+F`,
`Ctrl+G`, `Ctrl+Shift+G`, `Ctrl+J`, `Ctrl+O`, `Ctrl+P`, `Ctrl+R`,
`Ctrl+Shift+R`, `Ctrl+S`, `Ctrl+U`, and the keyboard's Back, Forward,
Refresh, and Search keys. Outside text fields, `Alt+←` and `Alt+→` are also
consumed; macOS fields use them to move by word. The terminal still receives
every key; consuming only stops the webview. Developer-tools keys stay
available in debug builds.

## Proposed Commander Keymap

**Adopted November 26 (owner delegated; review before commit).** An optional preset that follows render 04.
Everything not listed works as in the VS Code keymap.

| Key | Commander | VS Code keymap |
| --- | --- | --- |
| `F1` | User Manual | Show All Commands |
| `F2` | Rename | Rename |
| `F3` / `Shift+F3` | View: opens Preview (Quick Look after R18) / Open With… | — |
| `F4` / `Shift+F4` | Edit: open with the default app / New File | — |
| `F5` / `Shift+F5` | Copy To… / Copy Here (duplicate) | Refresh / — |
| `F6` / `Shift+F6` | Move To… / Rename in place | Focus Other Pane / — |
| `F7` | New Folder | — |
| `F8` / `Shift+F8` | Delete / Delete Permanently | — |
| `F9` | Terminal Here | — |
| `Tab` / `Shift+Tab` | Focus Other Pane (file list, split view) | Moves focus |
| `Ctrl+U` | Swap Panes | — |
| `Insert` | Mark the cursor item and move down | — |
| `Space` | Mark or unmark the cursor item | Type-ahead |
| `Ctrl+R` | Refresh (`F5` is Copy) | Refresh |
| `Num +` / `Num *` | Select by Pattern… / Invert Selection | — |
| Arrows, `Home`, `End`, `PageUp`, `PageDown` | Move the cursor; marks stay | Move and select |
| `Shift` with those keys | Mark while moving | Extend the selection |

Commander behavior (render 04):

- Marked items are amber; the cursor keeps its outline. The footer says
  "N marked".
- Commands act on the marked items, or on the cursor item when nothing is
  marked.
- The status bar names the keymap.
- The function-key bar shows `F2`–`F9`, `Tab`, and `Ctrl+U`, and its Shift
  layer while `Shift` is held. Clicking a key runs its command.

## Service Rules

- **Chords:** letters match the typed character, so `Ctrl+C` follows the
  layout. A non-Latin layout falls back to the physical key. Digits,
  punctuation, and the numeric keypad match the physical key, as
  `` Ctrl+` `` does today. `Mod` is `Ctrl`, or `Cmd` on macOS. Chord
  sequences such as VS Code's `Ctrl+K Ctrl+S` are out of scope for v1.
- **Contexts:** `textInputFocus`, `terminalFocus`, `inputFocus` (either of
  those), `dialogOpen`, `listFocus`, `paneFocus` (`primary` or
  `secondary`), `treeView`, and `splitView`. A `when` expression supports
  `&&`, `||`, `!`, parentheses, and `==` or `!=`.
- **Precedence:** user overrides beat the preset, and a later binding beats
  an earlier one. A matching binding consumes the key even when its command
  is unavailable, so `F5` never falls through to a reload.
- **Never dispatched:** IME composition, AltGr characters, and keys typed
  into an open menu.

The service owns these rules; the presets are data with table-driven tests.

## Work Order

1. ~~**Decide ADR-030** (owner).~~ Done November 26, 2026, with the
   Unreleased Keymap Amendment.
2. **Inventory and redesign** (owner checkpoint). The inventory and the
   proposed tables are above (November 26).
   - **Checkpoint (November 26):** the owner was unavailable and delegated
     the choice. The agent adopted both tables as proposed. The function-key
     bar is **Auto**: shown with the Commander keymap, hidden with VS Code.
     The status bar names the keymap only when it is not the default. The
     owner reviews the result before committing; every chord is data in
     `src/mainview/utils/keybindings/presets.ts`.
   - List every shortcut:
     - registered `keybinding` strings;
     - `WorkspaceShell`'s global handler, including the Directory Hotlist,
       type-ahead resets, and tab keys;
     - the palette's `Ctrl+P` handler;
     - the pane key handler and Tree keys;
     - the terminal, menus, and dialogs.
   - Record each shortcut's behavior and whether it is dispatched or only
     displayed.
   - Audit the webview's built-in accelerators: WebView2 and WebKitGTK
     reload, find, print, and caret browsing.
   - Propose the **VS Code** default and **Commander** keymaps as tables of
     current and proposed chords, each with a reason.
   - The owner approves the tables. They become the presets and the
     regression tests.
3. ~~**Service core.**~~ Done November 26: chord normalization, the `when`
   parser, context keys, precedence and conflicts, with table-driven tests
   of both keymaps.
4. ~~**Pane commands.**~~ Done November 26. The pane handler keeps cursor
   movement and Tree arrows; open, toggle, mark and move down, the folder
   list, and the selection are pane actions behind commands.
5. ~~**Dispatch cut-over.**~~ Done November 26. `WorkspaceShell`'s and the
   palette's hand-written handlers are gone. Menus, Go to Anything,
   toolbars, title-bar toggles, path-row tooltips, and the dialog show the
   effective binding, and the E2E specs use the new chords.
6. ~~**Commander preset.**~~ Done November 26, with View, Open With, Edit,
   Duplicate, Delete Permanently, and Mark and Move Down. Marks are amber,
   the footer counts them, and Escape keeps the cursor. R22's pane commands
   (November 26) can be bound in Keyboard Shortcuts; neither keymap binds
   them, because their arrows are absolute while F5 and F6 act from the
   focused pane.
7. ~~**Rebinding UI.**~~ Done November 26. Keyboard Shortcuts searches,
   records, removes, and resets, and shows conflicts, reserved chords, and
   compositor and IME warnings. Overrides are per profile and exported with
   it.
8. ~~**Function-key bar.**~~ Done November 26: **Auto** (with Commander),
   **Always**, or **Never**, with a Shift layer.
9. **Docs and platform checks.** The User Manual, ARCHITECTURE, and
   MANUAL-TESTING are updated (November 26). The
   [manual checks](../MANUAL-TESTING.md#alpha-ux-r15-keybinding-service) on
   Windows and Linux passed December 21. The terminal-focus fix is
   tracked under Render Parity G2. macOS is a release gate.

## Acceptance

Automated checks passed November 26 (Vitest and Playwright on Linux).
The owner confirmed the manual checks on both platforms December 21.

- [x] The adopted VS Code and Commander tables pass as table-driven tests.
      Every action that had a shortcut keeps one.
- [x] Every binding shown in a menu, the palette, a tooltip, or the manual
      works, including `Ctrl+B`, `Ctrl+J`, and `F5`.
- [x] No webview accelerator reloads, prints, or opens find over Tycho
      *(manual: WebView2 and WebKitGTK)*.
- [x] Commander keys work in both panes, with Tab switching panes.
- [x] A user override persists per profile, exports, and wins over the
      preset; conflicts are shown before saving.
- [x] Text fields and the terminal keep their native keys *(manual: the
      Terminal and IME parts)*.
- [x] Manual checks pass on Windows and Linux; macOS stays a release gate.
