import { createStore } from "solid-js/store";
import {
  createFileListController,
  type FileListController,
} from "./fileListStore";
import {
  createDirectoryTabsController,
  type DirectoryTabsController,
} from "./directoryTabsStore";

export type PaneOrientation = "single" | "vertical" | "horizontal";
export type FocusedPane = "primary" | "secondary";

interface PaneState {
  orientation: PaneOrientation;
  secondaryPath: string | null;
  /**
   * Which pane last had user focus/interaction. Drives the global toolbar's
   * search box (and any other "act on the active tab" global controls) so
   * they target whichever pane's tab the user is actually working in.
   */
  focusedPane: FocusedPane;
}

const [state, setState] = createStore<PaneState>({
  orientation: "single",
  secondaryPath: null,
  focusedPane: "primary",
});

/**
 * Independent file-list controller for the secondary (split) pane. Created
 * lazily on first split so the primary pane's behavior/performance is
 * unaffected when no split is active.
 */
let secondaryController: FileListController | null = null;

function getSecondaryController(): FileListController {
  if (!secondaryController) {
    secondaryController = createFileListController(() => state.secondaryPath);
  }
  return secondaryController;
}

/**
 * Independent tab strip for the secondary pane. Session-only — unlike the
 * primary pane's tabs, these are NOT persisted to the workspace snapshot in
 * this pass, so they reset when the split is closed or the app restarts.
 */
let secondaryTabs: DirectoryTabsController | null = null;

function getSecondaryTabs(): DirectoryTabsController {
  if (!secondaryTabs) {
    secondaryTabs = createDirectoryTabsController([], null, (tabsState) => {
      const activeTab = tabsState.tabs.find(
        (tab) => tab.id === tabsState.activeTabId,
      );
      setState("secondaryPath", activeTab?.path ?? null);
    });
  }
  return secondaryTabs;
}

function ensureSecondaryTabsSeeded(initialPath: string | null) {
  const tabs = getSecondaryTabs();
  if (tabs.state.tabs.length === 0 && initialPath) {
    tabs.openTab(initialPath);
  }
}

export const paneStore = {
  state,

  /** Returns the secondary pane's independent file-list controller. */
  getSecondaryController,

  /** Returns the secondary pane's independent directory-tabs controller. */
  getSecondaryTabs,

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
  },

  closeSplit() {
    setState({ orientation: "single", focusedPane: "primary" });
  },

  /** Records which pane (primary or secondary) last had user focus/interaction. */
  setFocusedPane(pane: FocusedPane) {
    if (state.focusedPane !== pane) setState({ focusedPane: pane });
  },

  /**
   * Navigate the secondary pane's active tab to a new directory. Pass
   * `{ recordHistory: false }` for back/forward navigation, which has
   * already updated the active tab's history itself.
   */
  navigateSecondary(path: string, options?: { recordHistory?: boolean }) {
    getSecondaryTabs().updateActiveTab(path, options);
  },
};
