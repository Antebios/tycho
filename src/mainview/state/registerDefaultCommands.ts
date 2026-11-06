import { createEffect } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { commandRegistry } from "./commandRegistry";
import { paneCommandHandlers } from "./paneCommandHandlers";
import { paneNavigationHandlers } from "./paneNavigationHandlers";
import { selectByPatternDialogState } from "./selectByPatternDialogState";
import { transferDialogState } from "./transferDialogState";
import { detectDeveloperTools, openInVSCode, vscodePath } from "../utils/developerTools";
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

let registered = false;
let profileCommandsWired = false;
const PROFILE_SWITCH_COMMAND_PREFIX = "profile.switchTo:";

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
  void detectDeveloperTools();

  const pane = () => paneCommandHandlers.handlers();
  const openTransferDialog = (kind: "copy" | "cut") => {
    const handlers = pane();
    const sourcePaths = handlers?.selectedPaths() ?? [];
    if (!handlers || sourcePaths.length === 0) return;
    transferDialogState.open({
      kind,
      sourcePaths,
      destination: handlers.transferDestination() ?? "",
    });
  };
  const focusedPane = () =>
    paneStore.state.orientation !== "single" &&
    paneStore.state.focusedPane === "secondary"
      ? "secondary" as const
      : "primary" as const;

  commandRegistry.registerAll([
    // ---- File ----
    {
      id: "file.newFile",
      label: "New File",
      category: "File",
      keybinding: "Ctrl+N",
      when: () => pane() !== null,
      handler: () => pane()?.newFile(),
    },
    {
      id: "file.newFolder",
      label: "New Folder",
      category: "File",
      keybinding: "Ctrl+Shift+N",
      when: () => pane() !== null,
      handler: () => pane()?.newFolder(),
    },
    {
      id: "file.refresh",
      label: "Refresh",
      category: "File",
      keybinding: "F5",
      when: () => pane() !== null,
      handler: () => pane()?.refresh(),
    },
    {
      id: "file.quit",
      label: "Quit",
      category: "File",
      keybinding: "Alt+F4",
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
      keybinding: "Ctrl+Z",
      when: () => activityHistoryStore.canUndo(),
      handler: () => void activityHistoryStore.undo(),
    },
    {
      id: "edit.redo",
      label: "Redo",
      category: "Edit",
      keybinding: "Ctrl+Shift+Z",
      when: () => activityHistoryStore.canRedo(),
      handler: () => void activityHistoryStore.redo(),
    },
    {
      id: "edit.rename",
      label: "Rename",
      category: "Edit",
      keybinding: "F2",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.renameFocused(),
    },
    {
      id: "edit.delete",
      label: "Delete",
      category: "Edit",
      keybinding: "Delete",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.deleteSelected(),
    },
    {
      id: "edit.copy",
      label: "Copy",
      category: "Edit",
      keybinding: "Ctrl+C",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.copySelected(),
    },
    {
      id: "edit.cut",
      label: "Cut",
      category: "Edit",
      keybinding: "Ctrl+X",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.cutSelected(),
    },
    {
      id: "edit.paste",
      label: "Paste",
      category: "Edit",
      keybinding: "Ctrl+V",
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
      keybinding: "Ctrl+A",
      when: () => pane() !== null,
      handler: () => pane()?.selectAll(),
    },
    {
      id: "selection.clear",
      label: "Clear Selection",
      category: "Selection",
      when: () => pane()?.hasSelection() ?? false,
      handler: () => pane()?.clearSelection(),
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
      id: "selection.byPattern",
      label: "Select by Pattern...",
      category: "Selection",
      when: () => pane()?.hasEntries() ?? false,
      handler: () => selectByPatternDialogState.open(),
    },

    // ---- Go (Alpha UX R4): act on the focused pane ----
    {
      id: "go.toAnything",
      label: "Go to Anything...",
      category: "Go",
      keybinding: "Ctrl+P",
      handler: () => commandPaletteState.open(),
    },
    {
      id: "go.back",
      label: "Back",
      category: "Go",
      keybinding: "Alt+Left",
      when: () => paneNavigationHandlers.focused()?.canGoBack() ?? false,
      handler: () => paneNavigationHandlers.focused()?.back(),
    },
    {
      id: "go.forward",
      label: "Forward",
      category: "Go",
      keybinding: "Alt+Right",
      when: () => paneNavigationHandlers.focused()?.canGoForward() ?? false,
      handler: () => paneNavigationHandlers.focused()?.forward(),
    },
    {
      id: "go.up",
      label: "Up",
      category: "Go",
      keybinding: "Alt+Up",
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
      keybinding: "Ctrl+L",
      when: () => paneNavigationHandlers.focused() !== undefined,
      handler: () => paneNavigationHandlers.focused()?.editPath(),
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
      keybinding: "Ctrl+Shift+T",
      handler: () => paneStore.reopenClosedTab(focusedPane()),
    },

    // ---- View ----
    {
      id: "view.toggleLeftPanel",
      label: "Toggle Primary Side Bar",
      category: "View",
      keybinding: "Ctrl+B",
      handler: () => panelStore.toggleCollapse("left-sidebar"),
    },
    {
      id: "view.toggleRightPanel",
      label: "Toggle Secondary Side Bar",
      category: "View",
      keybinding: "Ctrl+Alt+B",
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
      keybinding: "Ctrl+J",
      handler: () => panelStore.toggleCollapse("bottom"),
    },
    {
      id: "view.toggleTerminal",
      label: "Toggle Terminal",
      category: "View",
      keybinding: "Ctrl+`",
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
      keybinding: "Ctrl+Shift+O",
      when: () => pane()?.isSplit() ?? false,
      handler: () => pane()?.focusOtherPane(),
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
      keybinding: "Ctrl+H",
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
      keybinding: "Ctrl+,",
      handler: () => settingsDialogState.open(),
    },
    {
      id: "appearance.openSettings",
      label: "Open Appearance Settings",
      category: "View",
      handler: () => settingsDialogState.open("appearance"),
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
      keybinding: "Ctrl+Shift+P",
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
