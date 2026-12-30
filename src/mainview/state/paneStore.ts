import { createStore } from "solid-js/store";
import {
  createFileListController,
  type FileListController,
} from "./fileListStore";
import {
  createDirectoryTabsController,
  directoryTabsStore,
  type DirectoryTab,
  type DirectoryTabsController,
  type TabNavigationOptions,
} from "./directoryTabsStore";
import { explorerStore, fileListNavigation } from "./explorerStore";
import { resolvePaneEmptiedAction } from "./directoryTabsStoreHelpers";
import type { PaneId } from "./tabDragState";
import type {
  SerializedSplitWorkspace,
  WorkspaceSnapshot,
} from "../utils/workspaceStoreHelpers";
import { settingsStore } from "./settingsStore";
import { workspaceStore } from "./workspaceStore";
import { closedTabsStore } from "./closedTabsStore";
import type { SavedTabGroup, SavedTabSnapshot } from "../utils/tabGroupHelpers";

export type PaneOrientation = "single" | "vertical" | "horizontal";
export type FocusedPane = "primary" | "secondary";

const MIN_SPLIT_RATIO = 0.15;
const MAX_SPLIT_RATIO = 0.85;

interface PaneState {
  orientation: PaneOrientation;
  secondaryPath: string | null;
  /**
   * Which pane last had user focus/interaction. Drives the global toolbar's
   * search box (and any other "act on the active tab" global controls) so
   * they target whichever pane's tab the user is actually working in.
   */
  focusedPane: FocusedPane;
  /**
   * Fraction (0..1) of the split-zone's width (vertical split) or height
   * (horizontal split) given to the primary pane; the secondary pane gets
   * the remainder. Dragged live via the splitter handle — see
   * FileListView.tsx's split-zone/`.splitter` element.
   */
  splitRatio: number;
}

const [state, setState] = createStore<PaneState>({
  orientation: "single",
  secondaryPath: null,
  focusedPane: "primary",
  splitRatio: 0.5,
});

/**
 * Independent file-list controller for the secondary (split) pane. Created
 * lazily on first split so the primary pane's behavior/performance is
 * unaffected when no split is active.
 */
let secondaryController: FileListController | null = null;

function getSecondaryController(): FileListController {
  if (!secondaryController) {
    secondaryController = createFileListController(
      {
        getActivePresentation: () =>
          getSecondaryTabs().getActivePresentation(),
        updateActivePresentation: (update) => {
          const tabs = getSecondaryTabs();
          const tabId = tabs.state.activeTabId;
          if (tabId) tabs.updateTabPresentation(tabId, update);
        },
      },
    );
  }
  return secondaryController;
}

/**
 * Independent tab strip for the secondary pane. Its serialized state is
 * persisted with the workspace whenever the split is active.
 */
let secondaryTabs: DirectoryTabsController | null = null;

function serializeSplitWorkspace(): SerializedSplitWorkspace | null {
  if (state.orientation === "single" || !secondaryTabs) return null;
  const tabs = secondaryTabs.serializeTabs();
  if (tabs.length === 0) return null;
  return {
    orientation: state.orientation,
    splitRatio: state.splitRatio,
    focusedPane: state.focusedPane,
    tabs,
    activeTabId: secondaryTabs.state.activeTabId,
  };
}

function persistSplitWorkspace() {
  workspaceStore.setSplit(serializeSplitWorkspace());
}

function getSecondaryTabs(): DirectoryTabsController {
  if (!secondaryTabs) {
    secondaryTabs = createDirectoryTabsController([], null, (tabsState, filterTab) => {
      if (filterTab && workspaceStore.stageFilter("secondary", filterTab.id, filterTab.presentation.filterText)) return;
      const activeTab = tabsState.tabs.find(
        (tab) => tab.id === tabsState.activeTabId,
      );
      setState("secondaryPath", activeTab?.path ?? null);
      persistSplitWorkspace();
    });
  }
  return secondaryTabs;
}

function ensureSecondaryTabsSeeded(initialPath: string | null) {
  const tabs = getSecondaryTabs();
  if (tabs.state.tabs.length === 0 && initialPath) {
    const primaryTab = directoryTabsStore.state.tabs.find(
      (tab) => tab.id === directoryTabsStore.state.activeTabId,
    );
    tabs.openTab(initialPath, {
      explorerSourceId: primaryTab?.explorerSourceId ?? null,
    });
  }
}

function getTabsForPane(pane: PaneId): DirectoryTabsController {
  return pane === "primary" ? directoryTabsStore : getSecondaryTabs();
}

function snapshotTab(tab: DirectoryTab): SavedTabSnapshot {
  return {
    path: tab.path,
    presentation: tab.presentation,
    explorerSourceId: tab.explorerSourceId,
  };
}

function snapshotPane(pane: PaneId): {
  tabs: SavedTabSnapshot[];
  activeTabIndex: number;
} {
  const controller = getTabsForPane(pane);
  return {
    tabs: controller.state.tabs.map(snapshotTab),
    activeTabIndex: Math.max(
      0,
      controller.state.tabs.findIndex(
        (tab) => tab.id === controller.state.activeTabId,
      ),
    ),
  };
}

export const paneStore = {
  state,

  /** Returns the secondary pane's independent file-list controller. */
  getSecondaryController,

  /** Returns the secondary pane's independent directory-tabs controller. */
  getSecondaryTabs,

  getTabsForPane,

  saveTabGroup(name: string, pane: PaneId): SavedTabGroup | null {
    const snapshot = snapshotPane(pane);
    return workspaceStore.createTabGroup(
      name,
      snapshot.tabs,
      snapshot.activeTabIndex,
    );
  },

  refreshTabGroup(groupId: string, pane: PaneId): boolean {
    const snapshot = snapshotPane(pane);
    return workspaceStore.refreshTabGroup(
      groupId,
      snapshot.tabs,
      snapshot.activeTabIndex,
    );
  },

  openTabGroup(
    groupId: string,
    pane: PaneId,
    mode: "add" | "replace" = "add",
  ): boolean {
    const group = workspaceStore.state.tabGroups.find(
      (candidate) => candidate.id === groupId,
    );
    if (!group) return false;
    if (pane === "secondary" && state.orientation === "single") {
      paneStore.splitVertical(null);
    }
    const controller = getTabsForPane(pane);
    if (mode === "replace") {
      const displaced = controller.replaceWithSavedTabs(
        group.tabs,
        group.activeTabIndex,
      );
      closedTabsStore.record(pane, displaced.map(snapshotTab));
    } else {
      controller.appendSavedTabs(group.tabs, group.activeTabIndex);
    }
    paneStore.setFocusedPane(pane);
    if (pane === "primary") syncPrimaryNavigation();
    return true;
  },

  saveAndCloseTabGroup(name: string, pane: PaneId): SavedTabGroup | null {
    const group = paneStore.saveTabGroup(name, pane);
    if (!group) return null;

    if (pane === "secondary") {
      paneStore.closeSplit();
      return group;
    }
    if (state.orientation !== "single") {
      const secondary = getSecondaryTabs();
      directoryTabsStore.replaceAll(
        secondary.state.tabs,
        secondary.state.activeTabId,
      );
      secondary.replaceAll([], null);
      setState({
        secondaryPath: null,
        orientation: "single",
        focusedPane: "primary",
        splitRatio: 0.5,
      });
      syncPrimaryNavigation();
      persistSplitWorkspace();
      return group;
    }

    const activeTab = directoryTabsStore.state.tabs.find(
      (tab) => tab.id === directoryTabsStore.state.activeTabId,
    ) ?? directoryTabsStore.state.tabs[0];
    if (activeTab) directoryTabsStore.replaceAll([activeTab], activeTab.id);
    return group;
  },

  closeTab(pane: PaneId, tabId: string): boolean {
    const controller = getTabsForPane(pane);
    const tab = controller.state.tabs.find((candidate) => candidate.id === tabId);
    if (!tab) return false;
    if (pane === "primary" && state.orientation === "single" && controller.state.tabs.length === 1) {
      return false;
    }
    closedTabsStore.record(pane, [snapshotTab(tab)]);
    if (pane === "secondary" && controller.state.tabs.length === 1) {
      paneStore.closeSplit();
    } else if (pane === "primary" && controller.state.tabs.length === 1) {
      paneStore.closeLastPrimaryTab(tabId);
    } else {
      controller.closeTab(tabId);
      if (pane === "primary") syncPrimaryNavigation();
    }
    return true;
  },

  closeOtherTabs(pane: PaneId, tabId: string): boolean {
    const controller = getTabsForPane(pane);
    const retained = controller.state.tabs.find((tab) => tab.id === tabId);
    if (!retained) return false;
    const removed = controller.state.tabs.filter((tab) => tab.id !== tabId);
    if (removed.length === 0) return false;
    closedTabsStore.record(pane, removed.map(snapshotTab));
    controller.replaceAll([retained], retained.id);
    if (pane === "primary") syncPrimaryNavigation();
    return true;
  },

  closeTabsToRight(pane: PaneId, tabId: string): boolean {
    const controller = getTabsForPane(pane);
    const index = controller.state.tabs.findIndex((tab) => tab.id === tabId);
    if (index < 0 || index === controller.state.tabs.length - 1) return false;
    const retained = controller.state.tabs.slice(0, index + 1);
    const removed = controller.state.tabs.slice(index + 1);
    closedTabsStore.record(pane, removed.map(snapshotTab));
    const activeTabId = retained.some((tab) => tab.id === controller.state.activeTabId)
      ? controller.state.activeTabId
      : tabId;
    controller.replaceAll(retained, activeTabId);
    if (pane === "primary") syncPrimaryNavigation();
    return true;
  },

  reopenClosedTab(pane: PaneId): boolean {
    const entry = closedTabsStore.takeLatest(pane);
    if (!entry) return false;
    if (pane === "secondary" && state.orientation === "single") {
      paneStore.splitVertical(null);
    }
    getTabsForPane(pane).appendSavedTabs([entry.tab], 0);
    paneStore.setFocusedPane(pane);
    if (pane === "primary") syncPrimaryNavigation();
    return true;
  },

  /** Applies global Settings column visibility/order without creating a split pane. */
  setOpenTabColumns(columns: Parameters<DirectoryTabsController["setAllTabColumns"]>[0]) {
    directoryTabsStore.setAllTabColumns(columns);
    secondaryTabs?.setAllTabColumns(columns);
  },

  splitVertical(initialPath: string | null) {
    ensureSecondaryTabsSeeded(initialPath);
    const activePath =
      getSecondaryTabs().state.tabs.find(
        (tab) => tab.id === getSecondaryTabs().state.activeTabId,
      )?.path ?? initialPath;
    if (state.orientation === "single") {
      setState({ orientation: "vertical", secondaryPath: activePath });
    } else {
      setState("orientation", "vertical");
    }
    persistSplitWorkspace();
  },

  splitHorizontal(initialPath: string | null) {
    ensureSecondaryTabsSeeded(initialPath);
    const activePath =
      getSecondaryTabs().state.tabs.find(
        (tab) => tab.id === getSecondaryTabs().state.activeTabId,
      )?.path ?? initialPath;
    if (state.orientation === "single") {
      setState({ orientation: "horizontal", secondaryPath: activePath });
    } else {
      setState("orientation", "horizontal");
    }
    persistSplitWorkspace();
  },

  closeSplit() {
    setState({
      orientation: "single",
      secondaryPath: null,
      focusedPane: "primary",
      splitRatio: 0.5,
    });
    secondaryTabs?.replaceAll([], null);
    persistSplitWorkspace();
  },

  /** Records which pane (primary or secondary) last had user focus/interaction. */
  setFocusedPane(pane: FocusedPane) {
    if (state.focusedPane !== pane) {
      setState({ focusedPane: pane });
      persistSplitWorkspace();
    }
  },

  /** Updates the primary/secondary split ratio while dragging the splitter handle. */
  setSplitRatio(ratio: number) {
    const clamped = Math.min(
      MAX_SPLIT_RATIO,
      Math.max(MIN_SPLIT_RATIO, ratio),
    );
    setState("splitRatio", clamped);
  },

  finishSplitResize: persistSplitWorkspace,

  restoreWorkspace(snapshot: WorkspaceSnapshot, restoreSplit: boolean) {
    const split = restoreSplit ? snapshot.split : null;
    if (!split) {
      paneStore.closeSplit();
      return;
    }

    setState({
      orientation: split.orientation,
      secondaryPath: null,
      focusedPane: split.focusedPane,
      splitRatio: split.splitRatio,
    });
    getSecondaryTabs().restoreSerializedTabs(split.tabs, split.activeTabId);
    const activeTab = getSecondaryTabs().state.tabs.find(
      (tab) => tab.id === getSecondaryTabs().state.activeTabId,
    );
    setState("secondaryPath", activeTab?.path ?? null);
    persistSplitWorkspace();
  },

  /**
   * Navigate the secondary pane's active tab to a new directory. Pass
   * `{ recordHistory: false }` for back/forward navigation, which has
   * already updated the active tab's history itself.
   */
  navigateSecondary(path: string, options?: TabNavigationOptions) {
    getSecondaryTabs().updateActiveTab(path, options);
    explorerStore.selectSecondaryPath(path);
    const activeTab = getSecondaryTabs().state.tabs.find(
      (tab) => tab.id === getSecondaryTabs().state.activeTabId,
    );
    if (activeTab) {
      fileListNavigation.request({
        pane: "secondary",
        tabId: activeTab.id,
        path: activeTab.path,
        explorerSourceId: activeTab.explorerSourceId,
      });
    }
  },

  /**
   * Moves a tab from `sourcePane` to `targetPane`, inserting it at a
   * position relative to `atTabId` (or appended to the end if `atTabId` is
   * null — used by the context-menu "Move to other pane" action, which has
   * no drop-position gesture). Shared by both the drag-and-drop drop
   * handler and the context-menu action so both entry points behave
   * identically.
   *
   * If the source pane becomes empty as a result:
   * - Secondary emptied → the split closes; primary is unaffected.
   * - Primary emptied (only possible when it had exactly one tab) →
   *   secondary's tabs are promoted into the primary store (which stays the
   *   one singleton that persistence/shortcuts/breadcrumb sync hardcode
   *   against), secondary is reset to empty, and the split closes.
   */
  moveTabAcrossPanes(
    tabId: string,
    sourcePane: PaneId,
    targetPane: PaneId,
    atTabId: string | null,
    position: "before" | "after",
  ) {
    if (sourcePane === targetPane) return;

    const sourceController =
      sourcePane === "primary" ? directoryTabsStore : getSecondaryTabs();
    const targetController =
      targetPane === "primary" ? directoryTabsStore : getSecondaryTabs();

    const removed = sourceController.removeTabRaw(tabId);
    if (!removed) return;

    targetController.insertTabRaw(removed, atTabId, position);

    if (sourcePane === "primary" || targetPane === "primary") {
      syncPrimaryNavigation();
    }

    const remainingCount = sourceController.state.tabs.length;
    const action = resolvePaneEmptiedAction(sourcePane, remainingCount);

    if (action === "close-split") {
      setState({
        orientation: "single",
        focusedPane: "primary",
        splitRatio: 0.5,
      });
      persistSplitWorkspace();
    } else if (action === "promote-secondary") {
      const secondary = getSecondaryTabs();
      directoryTabsStore.replaceAll(
        secondary.state.tabs,
        secondary.state.activeTabId,
      );
      secondary.replaceAll([], null);
      setState({
        secondaryPath: null,
        orientation: "single",
        focusedPane: "primary",
        splitRatio: 0.5,
      });
      syncPrimaryNavigation();
      persistSplitWorkspace();
    }
  },

  /**
   * Closes the primary pane's last remaining tab while a split is active.
   * Unlike `moveTabAcrossPanes`, the closed tab is discarded (not inserted
   * into secondary) — this mirrors the "promote-secondary" branch above,
   * but for the explicit close (×) action rather than a drag/context-menu
   * move. Secondary's tabs become the new (sole) primary tabs and the
   * split closes.
   */
  closeLastPrimaryTab(tabId: string) {
    if (state.orientation === "single") return;
    if (directoryTabsStore.state.tabs.length !== 1) return;

    const removed = directoryTabsStore.removeTabRaw(tabId);
    if (!removed) return;

    const secondary = getSecondaryTabs();
    directoryTabsStore.replaceAll(
      secondary.state.tabs,
      secondary.state.activeTabId,
    );
    secondary.replaceAll([], null);
    setState({
      secondaryPath: null,
      orientation: "single",
      focusedPane: "primary",
      splitRatio: 0.5,
    });
    syncPrimaryNavigation();
    persistSplitWorkspace();
  },
};

paneStore.restoreWorkspace(
  workspaceStore.state,
  settingsStore.state.restoreSplitWorkspace,
);

/**
 * Keeps the primary pane's visible file list (driven by
 * `explorerStore.state.selectedPath`) in sync with `directoryTabsStore`'s
 * active tab after a cross-pane move — mirrors the same sync FileListView
 * already performs on tab click/close, needed because (unlike the
 * secondary pane) the primary pane doesn't auto-sync its content from its
 * tabs controller.
 */
function syncPrimaryNavigation() {
  const activeTab = directoryTabsStore.state.tabs.find(
    (tab) => tab.id === directoryTabsStore.state.activeTabId,
  );
  if (activeTab && activeTab.path !== explorerStore.state.selectedPath) {
    fileListNavigation.navigate(activeTab.path);
  }
}
