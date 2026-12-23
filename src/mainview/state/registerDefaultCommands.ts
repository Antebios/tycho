import { createEffect } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { commandRegistry } from "./commandRegistry";
import { paneCommandHandlers } from "./paneCommandHandlers";
import { paneNavigationHandlers } from "./paneNavigationHandlers";
import { selectByPatternDialogState } from "./selectByPatternDialogState";
import { transferDialogState } from "./transferDialogState";
import { openInVSCode, vscodePath } from "../utils/developerTools";
import { toastStore } from "./toastStore";
import { panelStore } from "./panelStore";
import { paneStore } from "./paneStore";
import { explorerStore } from "./explorerStore";
import { settingsStore } from "./settingsStore";
import { settingsDialogState } from "./settingsDialogState";
import { commandPaletteState } from "./commandPaletteState";
import { keyboardShortcutsDialogState } from "./keyboardShortcutsDialogState";
import { aboutDialogState } from "./aboutDialogState";
import { userManualDialogState } from "./userManualDialogState";
import { terminalStore } from "./terminalStore";
import { activityHistoryStore } from "./activityHistoryStore";
import { workspaceStore } from "./workspaceStore";
import { workspaceProfileActions } from "./workspaceProfileActions";
import { manageProfilesDialogState } from "./manageProfilesDialogState";
import { isTauriRuntime } from "../utils/tauri";
import { appearanceStore } from "./appearanceStore";
import { tabGroupUiState } from "./tabGroupUiState";
import { layoutPopoverState } from "./layoutPopoverState";
import { focusedSelectedEntries } from "./focusedPaneSelection";
import { folderSizeStore } from "./folderSizeStore";
import { getPathLeaf } from "../utils/fileListViewHelpers";
import { openColorThemePicker, openIconThemePicker } from "./themePickers";
import { paneKeyActions } from "./paneKeyActions";
import { folderComparisonStore } from "./folderComparisonStore";
import { selectionReview } from "./selectionReview";
import type { FileComparison } from "../../types/tauri.types";
import {
  activateFocusedTab,
  closeFocusedTab,
  cycleFocusedTabs,
  focusedPaneTabCount,
  newTabInFocusedPane,
} from "./tabCommands";

let registered = false;
let profileCommandsWired = false;
const PROFILE_SWITCH_COMMAND_PREFIX = "profile.switchTo:";

/** Focuses the secondary pane once a new split has rendered it. */
function focusSecondaryWhenMounted(attempt = 0): void {
  const handlers = paneCommandHandlers.handlers();
  if (handlers?.isSplit() && document.querySelector('[data-pane="secondary"]')) {
    handlers.focusPane("secondary");
    return;
  }
  if (attempt < 20) requestAnimationFrame(() => focusSecondaryWhenMounted(attempt + 1));
}

async function goHome(): Promise<void> {
  const navigation = paneNavigationHandlers.focused();
  if (!navigation) return;
  if (!isTauriRuntime()) {
    navigation.navigate("/");
    return;
  }
  try {
    navigation.navigate(await invoke<string>("get_home_directory"));
  } catch (error) {
    toastStore.show({
      message: `Couldn't find the home folder: ${String(error)}`,
      variant: "error",
    });
  }
}

/**
 * Registers MVP2's default command set into the shared `commandRegistry`
 * (menu bar / command palette / main toolbar all read from here — see
 * `docs/MVP2/README.md` §1, §8, §12). Call once at app startup.
 *
 * File/Edit commands delegate to `paneCommandHandlers`, populated by the
 * primary `FileListView` on mount; their `when` predicate disables them
 * (hidden from the palette, greyed in menus) whenever no pane has
 * registered yet, e.g. during initial load.
 */
export function registerDefaultCommands(): void {
  if (registered) return;
  registered = true;

  const pane = () => paneCommandHandlers.handlers();
  const openTransferDialog = (kind: "copy" | "cut") => {
    const handlers = pane();
    const sourcePaths = handlers?.selectedPaths() ?? [];
    if (!handlers || sourcePaths.length === 0) return;
    const entries = new Map(
      (paneKeyActions.focused()?.selectedEntries() ?? focusedSelectedEntries()).map((entry) => [
        entry.path,
        entry,
      ]),
    );
    transferDialogState.open({
      kind,
      sourcePaths,
      sources: sourcePaths.map((path) => {
        const entry = entries.get(path);
        const isDirectory = entry?.isDirectory ?? false;
        return {
          name: entry?.name ?? getPathLeaf(path),
          isDirectory,
          size: isDirectory ? folderSizeStore.size(path) : entry?.size,
        };
      }),
      destination: handlers.transferDestination() ?? "",
    });
  };
  const focusedPane = () =>
    paneStore.state.orientation !== "single" &&
    paneStore.state.focusedPane === "secondary"
      ? "secondary" as const
      : "primary" as const;
  const sideSelection = (side: "primary" | "secondary") =>
    paneKeyActions.forPane(side)?.selectedEntries() ?? [];
  /** Compare Files needs exactly one selected file in each pane. */
  const singleFilePair = (): [string, string] | null => {
    if (!pane()?.isSplit()) return null;
    const [left, ...restLeft] = sideSelection("primary");
    const [right, ...restRight] = sideSelection("secondary");
    if (!left || !right || restLeft.length > 0 || restRight.length > 0) return null;
    return left.isDirectory || right.isDirectory ? null : [left.path, right.path];
  };
  const compareSelectedFiles = async () => {
    const pair = singleFilePair();
    if (!pair) return;
    if (!isTauriRuntime()) {
      toastStore.show({ message: "Compare Files is available in the desktop app.", variant: "warning" });
      return;
    }
    try {
      const result = await invoke<FileComparison>("compare_files", {
        leftPath: pair[0],
        rightPath: pair[1],
      });
      toastStore.show({
        message: result.identical
          ? "The files are identical."
          : result.difference === "size"
            ? "The files differ in size."
            : "The files have the same size but different content.",
        variant: result.identical ? "success" : "info",
      });
    } catch (error) {
      toastStore.show({ message: error instanceof Error ? error.message : String(error), variant: "error" });
    }
  };

  commandRegistry.registerAll([
    // ---- File ----
    {
      id: "file.newFile",
      label: "New File",
      category: "File",
      when: () => pane() !== null,
      handler: () => pane()?.newFile(),
    },
    {
      id: "file.newFolder",
      label: "New Folder",
      category: "File",
      when: () => pane() !== null,
      handler: () => pane()?.newFolder(),
    },
    {
      id: "file.refresh",
      label: "Refresh",
      category: "File",
      when: () => pane() !== null,
      handler: () => {
        folderComparisonStore.clear();
        pane()?.refresh();
      },
    },
    {
      id: "list.open",
      label: "Open",
      category: "File",
      when: () => paneKeyActions.focused() !== undefined,
      handler: () => paneKeyActions.focused()?.openCursor(),
    },
    {
      // Commander F3 keeps its docked Preview binding.
      id: "file.view",
      label: "View",
      category: "File",
      handler: () => panelStore.openModule("preview"),
    },
    {
      id: "file.reviewSelection",
      label: "Review selection",
      category: "File",
      when: selectionReview.canOpen,
      handler: () => selectionReview.open(),
    },
    {
      id: "file.openWith",
      label: "Open With...",
      category: "File",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.openWithFocused(),
    },
    {
      id: "file.edit",
      label: "Edit",
      category: "File",
      when: () => paneKeyActions.focused() !== undefined,
      handler: () => paneKeyActions.focused()?.editCursor(),
    },
    {
      id: "file.quit",
      label: "Quit",
      category: "File",
      handler: () => {
        if (isTauriRuntime()) {
          return void import("@tauri-apps/api/window").then(
            ({ getCurrentWindow }) => getCurrentWindow().close(),
          );
        }
        window.close();
      },
    },

    // ---- Edit ----
    {
      id: "edit.undo",
      label: "Undo",
      category: "Edit",
      when: () => activityHistoryStore.canUndo(),
      handler: () => void activityHistoryStore.undo(),
    },
    {
      id: "edit.redo",
      label: "Redo",
      category: "Edit",
      when: () => activityHistoryStore.canRedo(),
      handler: () => void activityHistoryStore.redo(),
    },
    {
      id: "edit.rename",
      label: "Rename",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      // Several items open Batch Rename, as render 04's Edit menu shows.
      handler: () => {
        const handlers = pane();
        if ((handlers?.selectedPaths().length ?? 0) > 1) handlers?.batchRenameSelected();
        else handlers?.renameFocused();
      },
    },
    {
      id: "edit.delete",
      label: "Delete",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.deleteSelected(),
    },
    {
      id: "edit.deletePermanently",
      label: "Delete Permanently",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.deleteSelectedPermanently(),
    },
    {
      id: "edit.copy",
      label: "Copy",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.copySelected(),
    },
    {
      id: "edit.cut",
      label: "Cut",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.cutSelected(),
    },
    {
      id: "edit.paste",
      label: "Paste",
      category: "Edit",
      when: () => pane()?.canPaste() ?? false,
      handler: () => pane()?.paste(),
    },
    {
      id: "edit.copyTo",
      label: "Copy To...",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => openTransferDialog("copy"),
    },
    {
      id: "edit.moveTo",
      label: "Move To...",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => openTransferDialog("cut"),
    },
    {
      // Commander Shift+F5: copies into the same folder under Keep Both names.
      id: "edit.duplicate",
      label: "Duplicate",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => {
        const handlers = pane();
        const directory = handlers?.focusedDirectory();
        const paths = handlers?.selectedPaths() ?? [];
        if (handlers && directory && paths.length > 0) {
          void handlers.transferTo("copy", paths, directory, "autoRename");
        }
      },
    },
    {
      id: "edit.copyPath",
      label: "Copy Path",
      category: "Edit",
      // With nothing selected, the pane copies its own folder.
      when: () => pane() !== null,
      handler: () => pane()?.copyPath("absolute"),
    },
    {
      id: "edit.copyRelativePath",
      label: "Copy Relative Path",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.copyPath("relative"),
    },
    {
      id: "edit.copyAsName",
      label: "Copy as Name",
      category: "Edit",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.copyPath("name"),
    },

    // ---- Selection ----
    {
      id: "selection.selectAll",
      label: "Select All",
      category: "Selection",
      when: () => pane() !== null,
      handler: () => pane()?.selectAll(),
    },
    {
      id: "selection.clear",
      label: "Clear Selection",
      category: "Selection",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => {
        const actions = paneKeyActions.focused();
        if (actions) actions.clearSelection();
        else pane()?.clearSelection();
      },
    },
    {
      id: "selection.invert",
      label: "Invert Selection",
      category: "Selection",
      when: () => pane()?.hasEntries() ?? false,
      handler: () => pane()?.invertSelection(),
    },
    {
      id: "selection.sameExtension",
      label: "Select Same Extension",
      category: "Selection",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.selectSameExtension(),
    },
    {
      id: "selection.restore",
      label: "Restore selection",
      category: "Selection",
      when: selectionReview.canRestore,
      handler: () => void selectionReview.restore(),
    },
    {
      id: "selection.byPattern",
      label: "Select by Pattern...",
      category: "Selection",
      when: () => pane()?.hasEntries() ?? false,
      handler: () => selectByPatternDialogState.open(),
    },
    {
      id: "selection.toggleCursor",
      label: "Toggle Cursor Item",
      category: "Selection",
      when: () => paneKeyActions.focused() !== undefined,
      handler: () => paneKeyActions.focused()?.toggleCursor(),
    },
    {
      id: "selection.markAndMoveDown",
      label: "Mark and Move Down",
      category: "Selection",
      when: () => paneKeyActions.focused() !== undefined,
      handler: () => paneKeyActions.focused()?.markAndMoveDown(),
    },

    // ---- Go (Alpha UX R4): act on the focused pane ----
    {
      id: "go.toAnything",
      label: "Go to Anything...",
      category: "Go",
      handler: () => commandPaletteState.open(),
    },
    {
      id: "go.back",
      label: "Back",
      category: "Go",
      when: () => paneNavigationHandlers.focused()?.canGoBack() ?? false,
      handler: () => paneNavigationHandlers.focused()?.back(),
    },
    {
      id: "go.forward",
      label: "Forward",
      category: "Go",
      when: () => paneNavigationHandlers.focused()?.canGoForward() ?? false,
      handler: () => paneNavigationHandlers.focused()?.forward(),
    },
    {
      id: "go.up",
      label: "Up",
      category: "Go",
      when: () => paneNavigationHandlers.focused()?.canGoUp() ?? false,
      handler: () => paneNavigationHandlers.focused()?.up(),
    },
    {
      id: "go.home",
      label: "Home",
      category: "Go",
      when: () => paneNavigationHandlers.focused() !== undefined,
      handler: () => void goHome(),
    },
    {
      id: "go.toPath",
      label: "Go to Path...",
      category: "Go",
      when: () => paneNavigationHandlers.focused() !== undefined,
      handler: () => paneNavigationHandlers.focused()?.editPath(),
    },
    {
      id: "go.openFolderList",
      label: "Show Subfolders",
      category: "Go",
      when: () => paneKeyActions.focused() !== undefined,
      handler: () => paneKeyActions.focused()?.openFolderList(),
    },

    // ---- Panes (Alpha UX R22): absolute directions, whatever pane has focus ----
    ...(
      [
        ["panes.copyForward", "Copy →", "copy", "forward"],
        ["panes.copyBack", "Copy ←", "copy", "back"],
        ["panes.moveForward", "Move →", "cut", "forward"],
        ["panes.moveBack", "Move ←", "cut", "back"],
      ] as const
    ).map(([id, label, kind, direction]) => ({
      id,
      label,
      category: "Panes",
      when: () => (pane()?.isSplit() ?? false) && sideSelection(direction === "forward" ? "primary" : "secondary").length > 0,
      handler: () => pane()?.transferBetweenPanes(kind, direction),
    })),
    {
      id: "panes.compareFolders",
      label: "Compare Folders",
      category: "Panes",
      when: () => Boolean(pane()?.paneDirectory("primary") && pane()?.paneDirectory("secondary")),
      handler: () => {
        const left = pane()?.paneDirectory("primary");
        const right = pane()?.paneDirectory("secondary");
        if (left && right) void folderComparisonStore.compare(left, right);
      },
    },
    {
      id: "panes.exitComparison",
      label: "Exit Folder Comparison",
      category: "Panes",
      when: () => folderComparisonStore.result() !== null,
      handler: () => folderComparisonStore.clear(),
    },
    {
      id: "panes.compareFiles",
      label: "Compare Files",
      category: "Panes",
      when: () => singleFilePair() !== null,
      handler: () => void compareSelectedFiles(),
    },
    {
      id: "panes.selectSameNames",
      label: "Select Same Names",
      category: "Panes",
      when: () => pane()?.isSplit() ?? false,
      handler: () => pane()?.selectSameNames(),
    },
    {
      id: "panes.customizeActionBar",
      label: "Customize Pane Action Bar…",
      category: "Panes",
      handler: () => settingsDialogState.open("paneActionBar"),
    },
    {
      // Waits for the MVP4 File Operation Queue; shown so the bar's layout is stable.
      id: "panes.synchronize",
      label: "Synchronize… (MVP4)",
      category: "Panes",
      when: () => false,
      handler: () => {},
    },

    // ---- Terminal (§2) ----
    {
      id: "terminal.openHere",
      label: "Terminal Here",
      category: "Terminal",
      when: () => Boolean(pane()?.focusedDirectory()),
      handler: () => {
        const directory = pane()?.focusedDirectory();
        if (!directory) return;
        const profile = settingsStore.getActiveTerminalProfile();
        void terminalStore
          .openTab(directory, { shellPath: profile.shellPath, shellArgs: profile.shellArgs })
          .then(() => {
            panelStore.openModule("tasks");
            requestAnimationFrame(() =>
              document.querySelector<HTMLElement>(".xterm-helper-textarea")?.focus(),
            );
          });
      },
    },
    {
      id: "developer.openInVSCode",
      label: "Open in VS Code",
      category: "Developer",
      when: () => vscodePath() !== null && Boolean(pane()?.focusedDirectory()),
      visible: () => vscodePath() !== null,
      handler: () => {
        const directory = pane()?.focusedDirectory();
        if (directory) void openInVSCode(directory);
      },
    },
    {
      id: "terminal.new",
      label: "New Terminal",
      category: "Terminal",
      handler: () => {
        const profile = settingsStore.getActiveTerminalProfile();
        return void terminalStore.openTab(explorerStore.state.selectedPath, {
          shellPath: profile.shellPath,
          shellArgs: profile.shellArgs,
        });
      },
    },

    // ---- Tab Groups ----
    {
      id: "tabs.saveGroup",
      label: "Save Tab Group...",
      category: "Tabs",
      handler: () => tabGroupUiState.openDialog("save", focusedPane()),
    },
    {
      id: "tabs.saveGroupAndClose",
      label: "Save Tab Group and Close...",
      category: "Tabs",
      handler: () =>
        tabGroupUiState.openDialog("save-and-close", focusedPane()),
    },
    {
      id: "tabs.openGroup",
      label: "Open Saved Tab Group...",
      category: "Tabs",
      when: () => workspaceStore.state.tabGroups.length > 0,
      handler: () => tabGroupUiState.openDialog("open", focusedPane()),
    },
    {
      id: "tabs.reopenClosed",
      label: "Reopen Closed Tab",
      category: "Tabs",
      handler: () => paneStore.reopenClosedTab(focusedPane()),
    },
    { id: "tabs.new", label: "New Tab", category: "Tabs", handler: newTabInFocusedPane },
    { id: "tabs.close", label: "Close Tab", category: "Tabs", handler: closeFocusedTab },
    {
      id: "tabs.next",
      label: "Next Tab",
      category: "Tabs",
      when: () => focusedPaneTabCount() > 1,
      handler: () => cycleFocusedTabs(1),
    },
    {
      id: "tabs.previous",
      label: "Previous Tab",
      category: "Tabs",
      when: () => focusedPaneTabCount() > 1,
      handler: () => cycleFocusedTabs(-1),
    },
    ...Array.from({ length: 9 }, (_, index) => ({
      id: `tabs.goTo${index + 1}`,
      label: `Go to Tab ${index + 1}`,
      category: "Tabs",
      when: () => focusedPaneTabCount() > index,
      handler: () => activateFocusedTab(index),
    })),

    // ---- View ----
    {
      id: "view.toggleLibraryPanel",
      label: "Toggle Library Panel",
      category: "View",
      handler: () => panelStore.toggleModule("library"),
    },
    {
      id: "view.toggleLeftPanel",
      label: "Toggle Primary Side Bar",
      category: "View",
      handler: () => panelStore.toggleCollapse("left-sidebar"),
    },
    {
      id: "view.toggleRightPanel",
      label: "Toggle Secondary Side Bar",
      category: "View",
      handler: () => panelStore.toggleCollapse("right-sidebar"),
    },
    {
      id: "view.openLayoutPopover",
      label: "Layout…",
      category: "View",
      handler: () => layoutPopoverState.open(),
    },
    {
      id: "view.toggleBottomPanel",
      label: "Toggle Panel",
      category: "View",
      handler: () => panelStore.toggleCollapse("bottom"),
    },
    {
      id: "view.toggleTerminal",
      label: "Toggle Terminal",
      category: "View",
      handler: () => {
        panelStore.toggleModule("tasks");
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>(".xterm-helper-textarea")
            ?.focus(),
        );
      },
    },
    {
      id: "view.toggleSplit",
      label: "Toggle Split Pane",
      category: "View",
      handler: () =>
        paneStore.state.orientation === "single"
          ? paneStore.splitVertical(explorerStore.state.selectedPath)
          : paneStore.closeSplit(),
    },
    {
      id: "view.calculateFolderSizes",
      label: "File Lister: Calculate Folder Sizes",
      category: "View",
      when: () => pane()?.hasEntries() ?? false,
      handler: () => pane()?.calculateFolderSizes(),
    },
    {
      id: "view.swapPanes",
      label: "Swap Panes",
      category: "View",
      when: () => pane()?.isSplit() ?? false,
      handler: () => pane()?.swapPanes(),
    },
    {
      id: "view.mirrorPane",
      label: "Mirror Folder to Other Pane",
      category: "View",
      when: () => pane()?.isSplit() ?? false,
      handler: () => pane()?.mirrorToOtherPane(),
    },
    {
      id: "view.focusOtherPane",
      label: "Focus Other Pane",
      category: "View",
      when: () => pane()?.isSplit() ?? false,
      handler: () => pane()?.focusOtherPane(),
    },
    {
      id: "view.focusPrimaryPane",
      label: "Focus First Pane",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.focusPane("primary"),
    },
    {
      // Like VS Code's Ctrl+2, it splits first when there is one pane.
      id: "view.focusSecondaryPane",
      label: "Focus Second Pane",
      category: "View",
      when: () => pane() !== null,
      handler: () => {
        if (pane()?.isSplit()) {
          pane()?.focusPane("secondary");
          return;
        }
        paneStore.splitVertical(explorerStore.state.selectedPath);
        focusSecondaryWhenMounted();
      },
    },
    {
      id: "view.toggleMainToolbar",
      label: "Toggle Main Toolbar",
      category: "View",
      handler: () =>
        settingsStore.setMainToolbarEnabled(
          !settingsStore.state.mainToolbarConfig.enabled,
        ),
    },
    {
      id: "view.fileLister.list",
      label: "File Lister: List View",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setViewMode("list"),
    },
    {
      id: "view.fileLister.tree",
      label: "File Lister: Tree View",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setViewMode("tree"),
    },
    {
      id: "view.fileLister.icon",
      label: "File Lister: Icon View",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setViewMode("icon"),
    },
    {
      id: "view.fileLister.grid",
      label: "File Lister: Grid View",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setViewMode("grid"),
    },
    {
      id: "view.fileLister.thumbnail",
      label: "File Lister: Thumbnail View",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setViewMode("thumbnail"),
    },
    {
      id: "view.fileLister.sortByName",
      label: "File Lister: Sort by Name",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setSortBy("name"),
    },
    {
      id: "view.fileLister.sortByModified",
      label: "File Lister: Sort by Modified",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setSortBy("modified"),
    },
    {
      id: "view.fileLister.sortBySize",
      label: "File Lister: Sort by Size",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setSortBy("size"),
    },
    {
      id: "view.fileLister.sortByType",
      label: "File Lister: Sort by Type",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setSortBy("type"),
    },
    {
      id: "view.fileLister.sortByCreated",
      label: "File Lister: Sort by Created",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setSortBy("created"),
    },
    {
      id: "view.fileLister.sortByAccessed",
      label: "File Lister: Sort by Accessed",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setSortBy("accessed"),
    },
    {
      id: "view.fileLister.sortByAttributes",
      label: "File Lister: Sort by Attributes",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setSortBy("attributes"),
    },
    {
      id: "view.fileLister.toggleSortDirection",
      label: "File Lister: Toggle Sort Direction",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.toggleSortDir(),
    },
    {
      id: "view.fileLister.organizeSections",
      label: "File Lister: Organize in Sections",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setItemSeparation("sections"),
    },
    {
      id: "view.fileLister.organizeFoldersFirst",
      label: "File Lister: Organize Folders First",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setItemSeparation("folders-first"),
    },
    {
      id: "view.fileLister.organizeMixed",
      label: "File Lister: Organize Mixed",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setItemSeparation("mixed"),
    },
    {
      id: "view.fileLister.organizeFilesFirst",
      label: "File Lister: Organize Files First",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.setItemSeparation("files-first"),
    },
    {
      id: "view.fileLister.toggleHiddenItems",
      label: "File Lister: Toggle Hidden Items",
      category: "View",
      when: () => pane() !== null,
      handler: () => pane()?.toggleShowHidden(),
    },
    {
      id: "view.densityCompact",
      label: "Density: Compact",
      category: "View",
      handler: () => settingsStore.setDensity("compact"),
    },
    {
      id: "view.densityComfortable",
      label: "Density: Comfortable",
      category: "View",
      handler: () => settingsStore.setDensity("comfortable"),
    },
    {
      id: "view.densitySpacious",
      label: "Density: Spacious",
      category: "View",
      handler: () => settingsStore.setDensity("spacious"),
    },
    {
      id: "view.controlLayout.clean",
      label: "Control Layout: Clean",
      category: "View",
      handler: () => settingsStore.setListerControlLayout("clean"),
    },
    {
      id: "view.controlLayout.balanced",
      label: "Control Layout: Balanced",
      category: "View",
      handler: () => settingsStore.setListerControlLayout("balanced"),
    },
    {
      id: "view.controlLayout.sectionFocus",
      label: "Control Layout: Section Focus",
      category: "View",
      handler: () => settingsStore.setListerControlLayout("section-focus"),
    },
    {
      id: "view.controlLayout.inspector",
      label: "Control Layout: Inspector",
      category: "View",
      handler: () => settingsStore.setListerControlLayout("inspector"),
    },
    {
      id: "view.controlVisibility.minimal",
      label: "Control Visibility: Minimal",
      category: "View",
      handler: () => settingsStore.setListerControlVisibility("minimal"),
    },
    {
      id: "view.controlVisibility.standard",
      label: "Control Visibility: Standard",
      category: "View",
      handler: () => settingsStore.setListerControlVisibility("standard"),
    },
    {
      id: "view.controlVisibility.expanded",
      label: "Control Visibility: Expanded",
      category: "View",
      handler: () => settingsStore.setListerControlVisibility("expanded"),
    },
    {
      id: "view.newTabs.sections",
      label: "New-tab Organization: Sections",
      category: "View",
      handler: () => settingsStore.setNewTabItemSeparation("sections"),
    },
    {
      id: "view.newTabs.foldersFirst",
      label: "New-tab Organization: Folders First",
      category: "View",
      handler: () => settingsStore.setNewTabItemSeparation("folders-first"),
    },
    {
      id: "view.newTabs.mixed",
      label: "New-tab Organization: Mixed",
      category: "View",
      handler: () => settingsStore.setNewTabItemSeparation("mixed"),
    },
    {
      id: "view.newTabs.filesFirst",
      label: "New-tab Organization: Files First",
      category: "View",
      handler: () => settingsStore.setNewTabItemSeparation("files-first"),
    },
    {
      id: "view.openSettings",
      label: "Open Settings",
      category: "View",
      handler: () => settingsDialogState.open(),
    },
    {
      id: "appearance.openSettings",
      label: "Open Appearance Settings",
      category: "View",
      handler: () => settingsDialogState.open("appearance"),
    },
    {
      id: "appearance.pickColorTheme",
      label: "Select Color Theme…",
      category: "View",
      handler: () => openColorThemePicker(),
    },
    {
      id: "appearance.pickFileIconTheme",
      label: "Select File Icon Theme…",
      category: "View",
      handler: () => openIconThemePicker("file"),
    },
    {
      id: "appearance.pickProductIconTheme",
      label: "Select Product Icon Theme…",
      category: "View",
      handler: () => openIconThemePicker("product"),
    },
    {
      id: "appearance.nextTheme",
      label: "Select Next Color Theme",
      category: "View",
      handler: () => appearanceStore.selectNextTychoTheme(),
    },
    {
      id: "appearance.refreshExternalSource",
      label: "Refresh External Theme",
      category: "View",
      when: () => settingsStore.state.appearance.source === "omarchy",
      handler: () => void appearanceStore.refreshExternalSource(),
    },
    {
      id: "view.openCommandPalette",
      label: "Show All Commands",
      category: "View",
      handler: () => commandPaletteState.open(">"),
    },
    {
      id: "help.userManual",
      label: "User Manual",
      category: "Help",
      handler: () => userManualDialogState.open(),
    },
    {
      id: "help.keyboardShortcuts",
      label: "Keyboard Shortcuts",
      category: "Help",
      handler: () => keyboardShortcutsDialogState.open(),
    },
    {
      id: "help.about",
      label: "About",
      category: "Help",
      handler: () => aboutDialogState.open(),
    },

    // ---- Workspace Profiles (§4) ----
    {
      id: "profile.manage",
      label: "Manage Profiles...",
      category: "Profile",
      handler: () => manageProfilesDialogState.open(),
    },
    {
      id: "profile.newFromCurrentState",
      label: "New Profile from Current State...",
      category: "Profile",
      handler: () => {
        const name = window.prompt("New profile name (from current state):");
        if (name && name.trim()) {
          workspaceProfileActions.createProfileFromCurrentState(name.trim());
        }
      },
    },
    {
      id: "profile.newEmpty",
      label: "New Empty Profile...",
      category: "Profile",
      handler: () => {
        const name = window.prompt("New empty profile name:");
        if (name && name.trim()) {
          workspaceProfileActions.createEmptyProfile(name.trim());
        }
      },
    },
  ]);

  wireDynamicProfileSwitchCommands();
}

/**
 * Registers/re-registers one "Switch to Profile: <name>" command per saved
 * profile, so the Command Palette doubles as a keyboard-only quick-switcher
 * (§4's "quick-switch keyboard shortcut" acceptance criterion). Re-runs
 * whenever the profile list changes; stale commands (renamed/deleted
 * profiles) are unregistered first so the palette never shows ghosts.
 */
function wireDynamicProfileSwitchCommands(): void {
  if (profileCommandsWired) return;
  profileCommandsWired = true;

  let previousIds: string[] = [];

  createEffect(() => {
    const names = workspaceStore.listProfiles();
    const activeName = workspaceStore.getActiveProfileName();

    for (const id of previousIds) {
      commandRegistry.unregister(id);
    }

    previousIds = names.map((name) => `${PROFILE_SWITCH_COMMAND_PREFIX}${name}`);

    commandRegistry.registerAll(
      names.map((name) => ({
        id: `${PROFILE_SWITCH_COMMAND_PREFIX}${name}`,
        label:
          name === activeName
            ? `Switch to Profile: ${name} (active)`
            : `Switch to Profile: ${name}`,
        category: "Profile",
        handler: () => workspaceProfileActions.switchToProfile(name),
      })),
    );
  });
}
