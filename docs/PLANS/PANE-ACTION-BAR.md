# Pane Action Bar

> **Workstream status:** ACCEPTED (Alpha UX R22). The owner reported passing
> [checks](../MANUAL-TESTING.md#alpha-ux-r22-pane-action-bar) on Windows
> and Linux on December 21, 2026. Step 1, the
> ADR-027 amendment in [DECISIONS](../DECISIONS.md), was done November 5.
> The open questions below were answered November 26, 2026. **Order (owner,
> November 26):** built after R15 [Keybinding Service](KEYBINDING-SERVICE.md),
> so the new pane commands get their shortcuts from the keybinding service
> from the start. See [Implementation Notes](#implementation-notes) for the
> choices made while building it.
>
> Drafted October 15, 2026 at the owner's request as
> [R22](ALPHA-UX-REVIEW.md#recommendations) and adopted November 5, 2026.
> Render:
> [06 Pane Action Bar](../renderings/12-Alpha-UX-Review/06-Pane-Action-Bar/).

## Problem

Split view has actions that only make sense between two panes: copy or move
in a visible direction, compare the two folders, compare one file from each
side, and run a tool such as Beyond Compare on both. Today they live in the
main toolbar and menus, where their direction depends on which pane has
focus, and there is no comparison at all. ADR-027 allows one application
toolbar, and its contained runner closes long-lived GUI tools such as Beyond
Compare at the timeout.

## Scope

### The bar

- A toolbar between the panes, shown only in split view. It replaces the
  6 px splitter with a 34 px strip (32 px in a horizontal split) and remains
  the resize handle.
- Vertical between side-by-side panes, horizontal between stacked panes.
  Directional icons rotate with the orientation.
- Icon-only with tooltips that name the destination. Overflow goes into a
  trailing **More** menu that also offers **Customize…**.
- Arrows are absolute: `→`/`↓` always means from the left (top) pane to the
  right (bottom) pane, regardless of focus.

### Default buttons (fresh profiles)

| Group | Commands |
| --- | --- |
| Transfer | `panes.copyForward` (Copy →), `panes.copyBack` (Copy ←), `panes.moveForward`, `panes.moveBack` |
| Panes | `view.swapPanes`, `view.mirrorPane` |
| Compare | `panes.compareFolders`, `panes.compareFiles`, `panes.selectSameNames`, `panes.synchronize` (unavailable until the MVP4 File Operation Queue) |

Transfers run without a dialog through the existing `transferIntoDirectory`
pipeline (conflict dialog, undo, toasts). The commands also appear in the
Command Palette, so R15's Commander keymap can bind F5/F6 to them.

### Compare Folders

- Rust `compare_directories(left, right, options)` compares one level by
  name, size, and modified time, with optional streamed content hashing.
  Bounded (first 50,000 entries per side), cancellable, and validated like
  other path commands.
- Results decorate both panes: **different**, **left only**, **right only**,
  and **identical**, each with its own row color and legend. A summary
  popover offers **Hide identical**, **Select differences**, and **Copy newer →/←**.
- **Exit comparison** in the summary or **Exit Folder Comparison** in the
  Command Palette clears the marks and resets **Hide identical items**
  without changing folders or selections. Closing just the summary keeps
  the comparison active. Navigation and Refresh also clear the results.

### Compare Files

- Needs exactly one selected file in each pane. Rust `compare_files(a, b)`
  reports identical or different (size, then streamed hash). A configured
  diff tool from the bar (for example Beyond Compare) shows the visual diff.

### Settings → Pane Action Bar (new Interface category)

- **Show the pane action bar in split view** (default on for fresh profiles).
- **Show labels next to icons** (horizontal split only).
- **Buttons:** the same editor as Main Toolbar Settings, reused, not copied:
  add a Tycho command, add an executable, add a separator or menu; reorder,
  enable or disable, remove; **Reset to Defaults**; import and export JSON.
- Executable buttons offer the template variables below, preview the
  expanded arguments, choose **Launch: Wait for exit / Open and keep
  running**, and require local approval as in ADR-027.
- Settings search indexes the category and its main controls.

### Template variables for two panes

Added to both toolbars; empty or unavailable when the view is not split.

| Variable | Kind | Value |
| --- | --- | --- |
| `${leftPath}` / `${rightPath}` | scalar path | Left (top) and right (bottom) pane folders |
| `${otherSelectedPath}` | scalar path | First selected item in the other pane |
| `${otherSelectedPaths}` | list | All selected items in the other pane |
| `${leftSelectedPaths}` / `${rightSelectedPaths}` | list | Selections by position |

### Beyond Compare examples (custom buttons, not shipped)

| Button | Executable (Windows) | Arguments | Launch |
| --- | --- | --- | --- |
| Compare folders | `C:\Program Files\Beyond Compare 5\BCompare.exe` | `${leftPath}` `${rightPath}` | Open and keep running |
| Compare selected files | same | `${leftSelectedPaths}` `${rightSelectedPaths}` | Open and keep running |
| Sync session | same | `/sync` `${leftPath}` `${rightPath}` | Open and keep running |

On Linux the executable is typically `/usr/bin/bcompare`. Tycho never
detects or ships Beyond Compare; the user picks the executable and approves
it once per profile.

## Proposed ADR-027 Amendment

> ### Pane Action Bar And Detached Executable Amendment (proposed October 15, 2026)
>
> **Second surface.** In addition to the main toolbar, Tycho may render one
> **pane action bar** between the two file panes while the view is split. It
> uses schema version 1 unchanged — the same item kinds, validation, menu
> depth, and Tycho-command, plugin-command, and executable actions — with its
> own limit of 64 items. It is stored per profile beside the main toolbar
> configuration and is never rendered in single-pane view. No other toolbar
> surface is allowed without a further amendment.
>
> **Trust is per surface.** Local approvals are keyed by profile, surface
> (`mainToolbar` or `paneActionBar`), item ID, launch mode, and canonical
> executable identity. Existing approvals migrate as `mainToolbar` and
> `contained`. Profile export still excludes all approvals.
>
> **Two-pane context.** The action context gains the other pane's folder and
> selection. Rust revalidates that each pane's selected paths belong to that
> pane's folder, and adds `leftPath`, `rightPath`, `otherSelectedPath`,
> `otherSelectedPaths`, `leftSelectedPaths`, and `rightSelectedPaths` to
> template expansion. They expand only when the view is split; otherwise an
> action that uses them is unavailable.
>
> **Detached launch for configured executables.** An executable action may
> declare `launch: "detached"` (default `"contained"`). A detached action
> still uses Rust-owned template expansion, a direct process API without a
> shell, revalidated paths, and local approval, but runs with null standard
> streams, outside the Job Object or process group, without a timeout or
> cancellation; Tycho reaps only the launcher. Changing the launch mode
> revokes the approval. Lua callers may not request detached launch.
>
> **Consequences.** `toolbar_contracts` gains the surface, launch mode, and
> two-pane context; the frontend reuses one toolbar editor for both
> surfaces; the R10 Detached Launch Amendment for Open in VS Code becomes a
> special case of this rule.

## Work Order

1. ~~Owner adopts R22 and the amendment text above; record it in
   [DECISIONS](../DECISIONS.md) under ADR-027.~~ Done November 5, 2026.
2. ~~Rust contracts: surface-keyed approvals with migration, `launch` mode,
   two-pane context and variables, detached runner path; tests for each.~~
   Done November 26.
3. ~~Pane commands (`panes.copyForward` … `panes.selectSameNames`) over the
   existing transfer pipeline, registered with the R15 keybinding service and
   its keymap data; unit and E2E tests.~~ Done November 26. The commands are
   in the palette and Keyboard Shortcuts, with no default chords (see
   [Implementation Notes](#implementation-notes)).
4. ~~`PaneActionBar` component replacing the splitter in both orientations,
   with overflow, resize, keyboard navigation, and accessible names.~~ Done
   November 26.
5. ~~Settings → Pane Action Bar: enable toggles and the shared toolbar editor
   parameterized by surface; search index entries.~~ Done November 26.
6. ~~Compare Folders: Rust `compare_directories`, pane decorations, popover,
   and clearing rules. Compare Files: Rust `compare_files`.~~ Done
   November 26.
7. USER-MANUAL, ARCHITECTURE, STATUS, and MANUAL-TESTING are updated
   (November 26). Windows and Linux passed including **Exit comparison**
   ([checklist](../MANUAL-TESTING.md#alpha-ux-r22-pane-action-bar)).

## Acceptance

Automated checks passed November 26 (Rust, Vitest, and Playwright on Linux).
The owner confirmed the manual checks on both platforms December 21.

- [x] The bar appears only in split view, follows the orientation, and still
      resizes the panes. *(manual: resize by dragging a gap)*
- [x] Arrow buttons move or copy in the arrow's direction whatever pane has
      focus, with conflict handling and undo. *(manual: undo)*
- [x] Compare Folders marks all four states in both panes and clears on
      navigation; Select differences and Hide identical work.
- [x] Settings can hide the bar and add, reorder, disable, and remove
      buttons *(automated)*; a Beyond Compare button with
      `${leftPath} ${rightPath}` and **Open and keep running** asks for
      approval once and keeps Beyond Compare open past the timeout
      *(manual)*.
- [x] Main-toolbar approvals keep working after the trust-store migration.
      *(Rust tests cover the migration; manual: an existing Open in VS Code
      or custom executable approval still runs without asking again.)*

## Implementation Notes

Recorded November 26, 2026 for the owner's review before commit.

- **Where it lives.** The bar is `PaneActionBar.tsx`, mounted by
  `FileListView` in place of the splitter. Gaps between buttons resize the
  panes. `CompareSummary.tsx` is the popover and
  `state/folderComparisonStore.ts` holds the results. Settings uses
  `PaneActionBarSettings.tsx` and the shared `ToolbarItemsEditor.tsx`, which
  Main Toolbar Settings now uses too. In Rust, `folder_compare.rs` compares;
  `toolbar_contracts.rs`, `toolbar_execution.rs`, and `process_execution.rs`
  carry the surface, launch mode, two-pane context, and detached runner.
- **No default shortcuts.** Neither keymap binds the pane commands. Their
  arrows are absolute, while Commander's F5 and F6 copy or move from the
  focused pane. Render 06's "F5" tooltip shows that focused-pane Copy. A
  tooltip names a shortcut once the user binds one in Keyboard Shortcuts.
- **Transfers** need a selection on the source side and go through
  `transferIntoDirectory`: the conflict dialog, undo, and toasts.
- **Compare Folders** compares one level, by name, size, and modified time.
  - Names are case-insensitive on Windows and macOS.
  - Times within 2 seconds count as equal, for FAT and network shares.
  - A folder on both sides counts as identical until recursion arrives with
    the MVP4 queue. A file and a folder with the same name differ.
  - **Also compare content** compares the bytes of same-size files.
  - Each side is capped at 50,000 entries. The popover opens at once with
    **Comparing…** and **Cancel**; changing either folder also cancels.
  - Results clear when either pane changes folder (including Swap and
    Mirror) and on Refresh. When either folder reloads for another reason,
    such as Copy newer, another file operation, or an external change, the
    comparison re-runs quietly and the marks update.
- **Copy newer →/←** copies files that are newer on the source side or
  exist only there, through the same conflict dialog. The summary offers
  both directions; render 06 shows only →.
- **Compare Files** reports identical, or different by size or content, in
  a toast. A configured executable such as Beyond Compare shows the diff.
- **Approvals** are keyed by profile, surface, item, launch mode, and
  executable. Older approvals migrate as main toolbar and contained, and
  changing the launch mode asks again. Open in VS Code now uses the same
  detached runner.
- **Two-pane variables** expand only in split view. A main-toolbar button
  that uses them is unavailable in one pane.
- **Render differences, by design:**
  - separate mark colors, as this plan specifies; the render used amber for
    all;
  - shipped product icons instead of the render's custom glyphs;
  - Settings reuses the Main Toolbar editor ("reused, not copied") instead
    of the render's list;
  - the render's Beyond Compare buttons are examples and are not shipped.

## Platform Gates

- Linux: horizontal and vertical bars in WebKitGTK; a detached `bcompare` or
  `meld` launch from a Hyprland session.
- macOS: blocked behind the real-Mac gate like other toolbar process work.

## Open Questions

All three were answered by the owner on November 26, 2026.

1. *Should the bar be on by default for fresh profiles, or opt-in?*
   **Resolved:** on by default for fresh profiles; Settings can hide it.
2. *With the bar present, should Copy To… and Move To… leave the default
   main toolbar?* **Resolved:** no; they stay. The bar exists only in split
   view, and the toolbar buttons are the single-pane route.
3. *Should Compare Folders recurse into subfolders in a first version, or
   stay one level until the MVP4 queue?* **Resolved:** one level in v1.
   Recursion waits for the MVP4 File Operation Queue.
