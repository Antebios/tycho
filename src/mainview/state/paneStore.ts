import { createStore } from "solid-js/store";
import {
  createFileListController,
  type FileListController,
} from "./fileListStore";
import {
  createDirectoryTabsController,
  directoryTabsStore,
  type DirectoryTabsController,
} from "./directoryTabsStore";
import { explorerStore, fileListNavigation } from "./explorerStore";
import { resolvePaneEmptiedAction } from "./directoryTabsStoreHelpers";
import type { PaneId } from "./tabDragState";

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
    setState({ orientation: "single", focusedPane: "primary", splitRatio: 0.5 });
  },

  /** Records which pane (primary or secondary) last had user focus/interaction. */
  setFocusedPane(pane: FocusedPane) {
    if (state.focusedPane !== pane) setState({ focusedPane: pane });
  },

  /** Updates the primary/secondary split ratio while dragging the splitter handle. */
  setSplitRatio(ratio: number) {
    const clamped = Math.min(
      MAX_SPLIT_RATIO,
      Math.max(MIN_SPLIT_RATIO, ratio),
    );
    setState("splitRatio", clamped);
  },

  /**
   * Navigate the secondary pane's active tab to a new directory. Pass
   * `{ recordHistory: false }` for back/forward navigation, which has
   * already updated the active tab's history itself.
   */
  navigateSecondary(path: string, options?: { recordHistory?: boolean }) {
    getSecondaryTabs().updateActiveTab(path, options);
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
  },
};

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
