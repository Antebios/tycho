# Tycho 13 · Which workspace earns its space?

**Production amendment:** The study preserves the original narrow strip and
overlays. Tycho now uses a [movable Library tab](../../manual/03-navigating.md#optional-library-panel)
and [configurable sidebar fitting](../../manual/02-tour-of-the-interface.md#modules-and-docks) instead.

**Adopted design · December 22, 2026:** A **Folders first** is the default. B is the same workspace with the optional **Library panel** enabled. See the [production implementation plan](../../PLANS/ADAPTIVE-DUAL-PANE-WORKSPACE.md) for delivery status. The simulated linked terminal is not an available production shell integration.

**[Open the interactive study](index.html)** directly in a desktop browser. The files next to it must stay together. No install, server, network, native application or real files are needed. This is a design study, **not a change to Tycho** or a new delivery tracker.

### [Try the grouped Inspector](index.html#scene=Inspector+gutter)

Choose **Inspector gutter** in the scenario list or **Settings → File Lister → Control layout → Inspector**. Minimal, Standard and Expanded all keep the same **34 px gutter** alongside the tabs, path and file rows of each pane. The three markers follow the theme; the direct preview uses an amber accent like the owner's screenshot.

| Group | Controls |
| --- | --- |
| View | List, Tree, Icon, Grid, Thumbnail |
| Organize | Sections, Folders first, Mixed, Files first |
| Utility | Show/Hide hidden items, More presentation options |

Try **Files first** on the right and **Thumbnail** on the left. Tab through the controls or scroll the gutter in a short stacked pane. The controls affect only their own tab. This extends the app's existing Minimal grouping to every Inspector visibility setting in the study; the default lister layout is still Clean.

Choose **View → Library panel** or the books icon in the Activity Bar. The panel starts off and the study remembers the choice per fictional profile until reset. The A/B buttons are shortcuts for off/on. On narrow windows, select the vertical name/count strip to open the Library over the folders. Escape dismisses the overlay without disabling the panel.

[Wide Inspector](inspector.png) · [Inspector and Library at 720 × 480](inspector-library.png)

| Current replica | A · Folders first | B · Selection workbench |
| --- | --- | --- |
| [![Current at 960](tile-current.png)](tile-current.png) | [![A at 960](tile-a.png)](tile-a.png) | [![B at 960](tile-b.png)](tile-b.png) |
| Both side panels visible; 183 px per folder. | Panels available on demand; 439 px per folder. | A named Library strip; 420 px per folder. |

## Start with these comparisons

1. **Tile the window.** Choose **Two folders**, **Current**, then **960 × 864**. Open Preview from the left rail. Compare the size and date of `02 • Blue hour.jpg` on both sides. Switch to **A** without changing the selection. Preview now opens temporarily over the files; Escape returns to the list. Widen to 1536 to get the dock back. The trade-off: you can't continuously watch Preview while seeing both full lists at 960.
2. **Gather from multiple places.** Choose **B**, then **Gather files**. The three search hits have identical names but different origins. Choose **Collect results → Coast selects**. The count goes from four to six: one reference was already there. **Add selection** adds the three selected photos. Switch to 720 × 480 and open the named side strip. Removing a reference does not delete a file. Switch to A and open the same Library from Explorer.
3. **Make a consequential choice.** In A or B, choose **Name conflicts**. Skip the first, keep both copies of the second, and compare before overwriting the third. Decisions are staged until the last answer in this simulation. Cancel before then to discard the batch. Choose **Selection → Clear Selection**, then **Restore selection**. Compare this with **Edit → Undo**: only Undo changes files.
4. **Review without rearranging.** Choose **Preview selection**. Use left/right arrows and Escape. Check the original cursor and marks. For docked preview, use the eye on the Activity Bar instead. In **Compare folders**, close the summary to retain the marks; use **Exit comparison** to clear them.
5. **Try a paired terminal.** Choose **Linked terminal**, confirm the two named tabs, then enter `cd Exports` in the simulated terminal. Go up in the paired file pane. Change folders in the other pane. Only the chosen pair should follow. Unlink and try again. `ls`, `pwd` and `cd` use fictional data; there is no shell.
6. **Customize.** Choose **Toolbar studio**, select **+ Menu**, then **+ Button** to nest a command. Change the label, open contextual Help and return to the draft. Apply the item or dismiss the dialog without applying the draft. Right-click the main toolbar for focused customization. Try **Settings → Pane Action Bar** separately. In **Keyboard shortcuts**, record `Ctrl+P` for Rename to see the conflict, then cancel.

The top strip belongs to the study, not Tycho. Switch designs to keep the current state; **Reset** or changing scenario recreates the fictional workspace. Reload resets the study. **F10** hides/restores the strip. **Study controls** lets you turn experiments off individually, send browser-reserved keys and open a searchable **Review index**. Use the menus if your compositor intercepts a shortcut. Choose a design before resetting a scenario to see its own starting state.

## Why two alternatives are enough

**A tests folder-to-folder work.** It keeps the VS Code-style command center, existing keymaps, customization, pane directions and compact row height. A narrow window temporarily retracts the side docks instead of silently switching the split or changing your saved column widths. Name and Size take precedence, then Modified and Type. The footer reports tucked columns. Open presentation options for manual widths. Hover or focus an arrow to see which side supplies the files. Absolute transfer arrows still differ from the focused pane's Copy To / Move To.

**B tests working across many folders.** It reserves the right edge for a named set of references. The side panel and Explorer share the same Library, not a second basket. Origin paths disambiguate identical names. Small diamonds mark members in the lists. Its cost is real: at 1536 px with Explorer and no Preview, A gives each folder 597 px; B gives it 437. Keep the extra panel only if it replaces repeated navigation. Do not make it a permanent second Activity Bar.

A third shell would make it harder to tell whether a workflow or a layout helped. Compare both designs with the same switches, then change just one experiment. Keep the original keymaps, the shared toolbar editor and the distinction between closing a summary and ending comparison. Avoid a new shortcut convention or an additional permanent row.

## Workflows selected for production planning

| Decision | Borrowed idea and Tycho adaptation | What would justify it |
| --- | --- | --- |
| **Prioritize** | [Total Commander](https://www.ghisler.com/featurel.htm) overwrite previews → [compare incoming and existing versions](versions.png), including paths, size and date. Apply to the rest is opt-in. | You can choose the correct version without canceling to inspect the other folder. A newer timestamp alone never chooses Overwrite. |
| **Prioritize** | Total Commander's selection recall → [Restore selection](restore.png) for the last operation in the source tab. | Surviving items are reselected; missing or filtered items are reported. No automatic navigation or file changes. Especially valuable for Commander marks. |
| **Optional** | [Directory Opus collections](https://docs.dopus.com/doku.php?id=basic_concepts:virtual_file_system:file_collections) → [gather search results into Tycho Libraries](gather-b.png). | Useful if building sets across folders. Do not duplicate Libraries with a separate collection format. |
| **Temporary preview** | [Finder Quick Look](https://support.apple.com/guide/mac-help/preview-a-file-mchlgtd_prev01/mac) → [step through selected files](preview.png) with a temporary viewer. | Useful on a tile or in image-heavy folders. Preserve Space and F3. This does not close deferred R18. |
| **Opt-in, capability gated** | [Dolphin's terminal](https://docs.kde.org/trunk_kf6/en/dolphin/dolphin/dolphin.pdf) → [explicitly link two tabs](terminal.png), off by default. | Requires reliable shell-state handling before production. Never silently redirect a live terminal just because focus changed. |

The [VS Code workbench](https://code.visualstudio.com/docs/configure/custom-layout) and [Windows Quick access](https://www.microsoft.com/en-us/windows/tips/file-explorer) are familiarity checks. Tycho already has movable docks and Favorites. Keep them. For occasional settings changes, try [the toolbar draft preview](toolbar.png) and section jumps before reorganizing all 16 categories.

## Full-size comparison files

| Fixture | Current | A | B |
| --- | --- | --- | --- |
| Explorer + two folders, 1536 × 864 | [Current](folders-current.png) | [Folders first](folders-a.png) | [Workbench](folders-b.png) |
| Gathering from search, 1536 × 864 | [Current](gather-current.png) | [Folders first](gather-a.png) | [Workbench](gather-b.png) |
| Explorer and Preview requested, 960 × 864 | [Current](tile-current.png) | [Folders first](tile-a.png) | [Workbench](tile-b.png) |
| Minimum window, 720 × 480 | | | [Compact Library strip](minimum.png) |
| Inspector gutter | | [Wide](inspector.png) | [Minimum with Library](inspector-library.png) |

For a clean view on load, append `#design=b&scene=Gather+files&os=Omarchy&capture` to the local HTML URL. Design values: `current`, `a`, `b`. Platform values: `Windows+11`, `Omarchy`, `Linux`, `macOS`. Add `&light` for the light preset. Fixed viewports scale down to fit the browser. For actual-size comparisons use a large enough window and F10.

## Evidence and limits

The baseline is the checkout at `206dcfdeaf5c`, not the earlier [series 12](../12-Alpha-UX-Review/) artwork. The production frontend was built in memory and measured in Chromium with a fictional Tauri fixture based on the [dual-pane tests](../../../tests/e2e/dual-pane-commands.spec.ts). With default columns the primary and secondary tables requested 920 and 690 px. The [dock sizing helper](../../../src/mainview/state/panelStoreHelpers.ts) protects the **whole** center at 420 px. At 960 px that leaves `(420 − 20 − 34) / 2 = 183` px per folder. At 768 px the existing media rule hides both side docks and each folder grows to 333 px. That reversal is the strongest reason for further work.

| CSS viewport · equal split, Explorer and Preview requested | Measured Tycho | Current replica | A | B |
| --- | ---: | ---: | ---: | ---: |
| 1536 × 864 | 427 | 427 | 437 | 437 |
| 960 × 864 | 183 | 183 | 439 | 420 |
| 768 × 864 | 333 | 333 | 343 | 324 |
| 720 × 480 | 309 | 309 | 319 | 300 |

Values are pixels per file pane. In B, Preview is available over the Library rather than reserving a second right dock. On the **Two folders** fixture at 1536 × 864, the replica shows 26 complete primary rows versus 27 in A and B; at 720 × 480, 9 versus 10. These are fixture measurements, not user performance data. Settings measurements in the actual frontend showed no horizontal overflow in the default content container; File Lister used 4.2 content heights at minimum size. That warrants navigation aids, not a replacement settings system.

The [register](register.js) groups the interaction routes, settings, menu entries and shortcuts. The study is an independent HTML simulation, not a pixel-identical port. All images above are **renders of the simulation**. The manual is a condensed interaction guide. File operations, previews, provider lists, theme and plugin data, approvals, application launches, terminal responses, prompts and file choosers are illustrative fixtures. Import/export stays in memory; toolbar JSON is for study round trips, not production interchange. No real system files, external applications, scripts or registry services are accessed.

Offline Chromium checks exercised the three designs across four viewport sizes, four simulated platform presets and both themes (96 combinations), including opening all 16 Settings categories. Additional checks covered pointer and keyboard operation, conflicts, partial moves, undo/redo, reference gathering, previews, linked tabs, toolbar drafts, resizing and marquee selection. Route and control smoke checks are not exhaustive behavioral equivalence tests. Native dialog fidelity, window management, assistive technology and platform shortcut conflicts still require real desktops. In particular, macOS is **not** validated by this study.

Inspector geometry was checked across 288 combinations (three presentations, three visibility levels, four viewport sizes, four platform presets and two themes). In the minimum A + Library split, a 300 px pane leaves 266 px for the list after the gutter, with both Name and Size visible. The [Alpha tracker](../../PLANS/ALPHA-UX-REVIEW.md), R16/R18 delivery status and production settings remain unchanged.
