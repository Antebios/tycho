import { createStore } from "solid-js/store";
import type {
  SerializedDirectoryTab,
  WorkspaceSnapshot,
} from "../utils/workspaceStoreHelpers";
import { workspaceStore } from "./workspaceStore";
import { settingsStore, type ViewMode } from "./settingsStore";
import {
  createDefaultListerPresentationState,
  normalizeListerPresentationState,
  type ListerPresentationState,
} from "../utils/listerPresentationHelpers";
import type { ColumnKey } from "../utils/columnLayoutController";
import {
  removeTabFromList,
  insertTabIntoList,
  resolveExplorerSourceId,
} from "./directoryTabsStoreHelpers";
import type { SavedTabSnapshot } from "../utils/tabGroupHelpers";

export type DirectoryTab = {
  id: string;
  path: string;
  label: string;
  /** Explorer section whose tree this tab follows, or null for no following. */
  explorerSourceId: string | null;
  /** Complete independent mode/sort/filter/grouping/column state. */
  presentation: ListerPresentationState;
  /**
   * Per-tab back/forward navigation history (paths visited via normal
   * navigation, not via goBack/goForward themselves). `historyIndex` points
   * at the current entry within `history`.
   */
  history: string[];
  historyIndex: number;
};

type DirectoryTabsState = {
  tabs: DirectoryTab[];
  activeTabId: string | null;
};

let tabSequence = 0;

function reserveTabId(id: string) {
  const match = /^tab-(\d+)$/.exec(id);
  if (match) tabSequence = Math.max(tabSequence, Number(match[1]));
}

function getPathLabel(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, "");
  if (!trimmed) return path;

  const normalized = trimmed.replace(/\\/g, "/");

  // Windows drive root like "C:" should remain "C:"
  if (/^[A-Za-z]:$/.test(normalized)) {
    return normalized;
  }

  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? trimmed;
}

export type TabNavigationOptions = {
  recordHistory?: boolean;
  explorerSourceId?: string | null;
};

function makeTab(path: string, explorerSourceId: string | null): DirectoryTab {
  tabSequence += 1;
  return {
    id: `tab-${tabSequence}`,
    path,
    label: getPathLabel(path),
    explorerSourceId,
    presentation: createDefaultListerPresentationState({
      viewMode: settingsStore.getViewModeForPath(path),
      itemSeparation: settingsStore.state.newTabItemSeparation,
      columns: settingsStore.state.fileListColumns,
    }),
    history: [path],
    historyIndex: 0,
  };
}

function restoreTab(tab: SerializedDirectoryTab): DirectoryTab {
  reserveTabId(tab.id);
  return {
    id: tab.id,
    path: tab.path,
    label: getPathLabel(tab.path),
    explorerSourceId: tab.explorerSourceId,
    presentation: normalizeListerPresentationState(tab.presentation),
    history: [tab.path],
    historyIndex: 0,
  };
}

function restoreSavedTab(tab: SavedTabSnapshot): DirectoryTab {
  const restored = makeTab(tab.path, tab.explorerSourceId);
  return {
    ...restored,
    presentation: normalizeListerPresentationState(tab.presentation),
  };
}

function serializeTab(tab: DirectoryTab): SerializedDirectoryTab {
  return {
    id: tab.id,
    path: tab.path,
    presentation: normalizeListerPresentationState(tab.presentation),
    explorerSourceId: tab.explorerSourceId,
  };
}

export interface DirectoryTabsController {
  state: DirectoryTabsState;
  restoreFromWorkspaceSnapshot: (snapshot: WorkspaceSnapshot) => void;
  restoreSerializedTabs: (
    tabs: SerializedDirectoryTab[],
    activeTabId: string | null,
  ) => void;
  serializeTabs: () => SerializedDirectoryTab[];
  appendSavedTabs: (
    tabs: SavedTabSnapshot[],
    activeTabIndex: number,
  ) => DirectoryTab[];
  replaceWithSavedTabs: (
    tabs: SavedTabSnapshot[],
    activeTabIndex: number,
  ) => DirectoryTab[];
  openTab: (path: string, options?: TabNavigationOptions) => DirectoryTab;
  updateActiveTab: (
    path: string,
    options?: TabNavigationOptions,
  ) => void;
  ensureTab: (path: string) => void;
  activateTab: (tabId: string) => void;
  closeTab: (tabId: string) => string | null;
  reorderTabs: (sourceTabId: string, targetTabId: string) => void;
  reorderTabsWithPosition: (
    sourceTabId: string,
    targetTabId: string,
    position: "before" | "after",
  ) => void;
  /** Sets the view mode for a specific tab, independent of any other tab. */
  setTabViewMode: (tabId: string, mode: ViewMode) => void;
  updateTabPresentation: (
    tabId: string,
    update:
      | Partial<ListerPresentationState>
      | ((current: ListerPresentationState) => ListerPresentationState),
  ) => void;
  /** Applies the global Settings column visibility/order to all open tabs. */
  setAllTabColumns: (columns: ColumnKey[]) => void;
  getActivePresentation: () => ListerPresentationState | null;
  /** Convenience getter for the active tab's view mode (defaults to "list"). */
  getActiveViewMode: () => ViewMode;
  /** Navigates the active tab back one step in its history. Returns the resulting path, or null if there's nowhere to go. */
  goBack: () => string | null;
  /** Navigates the active tab forward one step in its history. Returns the resulting path, or null if there's nowhere to go. */
  goForward: () => string | null;
  /** Whether the active tab can navigate back. */
  canGoBack: () => boolean;
  /** Whether the active tab can navigate forward. */
  canGoForward: () => boolean;
  /**
   * Removes `tabId` and returns the removed tab (or null if not found),
   * WITHOUT the "keep at least one tab" guard that `closeTab` enforces —
   * used by cross-pane tab moves, where a pane transiently reaching zero
   * tabs is expected and resolved by the caller (see paneStore's
   * `moveTabAcrossPanes`).
   */
  removeTabRaw: (tabId: string) => DirectoryTab | null;
  /**
   * Inserts an existing `DirectoryTab` object (preserving its id/viewMode/
   * history — unlike `openTab`, which always constructs a fresh tab) at a
   * position relative to `atTabId`, and activates it. Appends to the end if
   * `atTabId` is null or not found.
   */
  insertTabRaw: (
    tab: DirectoryTab,
    atTabId: string | null,
    position: "before" | "after",
  ) => void;
  /**
   * Bulk-replaces the controller's entire tab list and active tab id in one
   * shot. Used only for primary/secondary pane promotion when the primary
   * pane is emptied by a cross-pane tab move.
   */
  replaceAll: (tabs: DirectoryTab[], activeTabId: string | null) => void;
}

/**
 * Creates an independent directory-tabs controller (tab strip + active tab).
 * `onTabsChanged` is invoked after every mutation so callers can persist
 * state (e.g. the primary pane persists to the workspace snapshot) or react
 * to the new active path (e.g. driving a pane's file-list navigation).
 * Pass a no-op to opt out of persistence, as split-pane secondary tab
 * strips currently do (session-only, not restored across app restarts).
 */
export function createDirectoryTabsController(
  initialTabs: DirectoryTab[],
  initialActiveTabId: string | null,
  onTabsChanged: (state: DirectoryTabsState, filterTab?: DirectoryTab) => void,
): DirectoryTabsController {
  const [state, setState] = createStore<DirectoryTabsState>({
    tabs: initialTabs,
    activeTabId: initialActiveTabId,
  });

  function notify(filterTab?: DirectoryTab) {
    onTabsChanged(state, filterTab);
  }

  const controller: DirectoryTabsController = {
    state,

    restoreFromWorkspaceSnapshot(snapshot: WorkspaceSnapshot) {
      controller.restoreSerializedTabs(snapshot.tabs, snapshot.activeTabId);
    },

    restoreSerializedTabs(serializedTabs, activeTabId) {
      const tabs = serializedTabs.map(restoreTab);
      const activeTab = tabs.find((tab) => tab.id === activeTabId);
      setState({
        tabs,
        activeTabId: activeTab?.id ?? tabs[0]?.id ?? null,
      });
    },

    serializeTabs() {
      return state.tabs.map(serializeTab);
    },

    appendSavedTabs(savedTabs, activeTabIndex) {
      const restoredTabs = savedTabs.map(restoreSavedTab);
      if (restoredTabs.length === 0) return [];
      const activeTab =
        restoredTabs[Math.min(restoredTabs.length - 1, Math.max(0, activeTabIndex))];
      setState((previous) => ({
        tabs: [...previous.tabs, ...restoredTabs],
        activeTabId: activeTab?.id ?? previous.activeTabId,
      }));
      notify();
      return restoredTabs;
    },

    replaceWithSavedTabs(savedTabs, activeTabIndex) {
      const displacedTabs = [...state.tabs];
      const restoredTabs = savedTabs.map(restoreSavedTab);
      if (restoredTabs.length === 0) return [];
      const activeTab =
        restoredTabs[Math.min(restoredTabs.length - 1, Math.max(0, activeTabIndex))];
      setState({
        tabs: restoredTabs,
        activeTabId: activeTab?.id ?? restoredTabs[0]?.id ?? null,
      });
      notify();
      return displacedTabs;
    },

    openTab(path: string, options) {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      const explorerSourceId = resolveExplorerSourceId(
        activeTab?.explorerSourceId ?? null,
        options,
      );
      const nextTab = makeTab(path, explorerSourceId);
      setState((prev) => ({
        tabs: [...prev.tabs, nextTab],
        activeTabId: nextTab.id,
      }));
      notify();
      return nextTab;
    },

    /**
     * Updates the active tab's path and label in place, recording the new
     * path onto that tab's back/forward history (truncating any forward
     * entries) unless `options.recordHistory` is explicitly false — used by
     * goBack()/goForward() themselves, which have already updated history.
     * If there is no active tab, creates one.
     */
    updateActiveTab(path: string, options?: TabNavigationOptions) {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      if (activeTab) {
        const explorerSourceId = resolveExplorerSourceId(
          activeTab.explorerSourceId,
          options,
        );
        const sourceChanged = activeTab.explorerSourceId !== explorerSourceId;
        if (activeTab.path !== path || sourceChanged) {
          const recordHistory = options?.recordHistory !== false;
          if (activeTab.path !== path && recordHistory) {
            const truncated = activeTab.history.slice(
              0,
              activeTab.historyIndex + 1,
            );
            const nextHistory = [...truncated, path];
            setState("tabs", (tab) => tab.id === activeTab.id, {
              path,
              label: getPathLabel(path),
              explorerSourceId,
              history: nextHistory,
              historyIndex: nextHistory.length - 1,
            });
          } else {
            setState("tabs", (tab) => tab.id === activeTab.id, {
              path,
              label: getPathLabel(path),
              explorerSourceId,
            });
          }
          notify();
        }
        return;
      }
      // No active tab yet — create one.
      const nextTab = makeTab(
        path,
        resolveExplorerSourceId(null, options),
      );
      setState((prev) => ({
        tabs: [...prev.tabs, nextTab],
        activeTabId: nextTab.id,
      }));
      notify();
    },

    ensureTab(path: string) {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      if (activeTab?.path === path) {
        return;
      }

      const existing = state.tabs.find((tab) => tab.path === path);
      if (existing) {
        setState({ activeTabId: existing.id });
        notify();
        return;
      }

      const nextTab = makeTab(path, activeTab?.explorerSourceId ?? null);
      setState((prev) => ({
        tabs: [...prev.tabs, nextTab],
        activeTabId: nextTab.id,
      }));
      notify();
    },

    activateTab(tabId: string) {
      // Guard: verify tab exists before activation
      const targetTab = state.tabs.find((tab) => tab.id === tabId);
      if (!targetTab) {
        console.warn(
          `[Tab Store] Attempted to activate non-existent tab: ${tabId}`,
        );
        return;
      }
      // Guard: prevent redundant state updates
      if (state.activeTabId === tabId) {
        return;
      }
      setState({ activeTabId: tabId });
      notify();
    },

    closeTab(tabId: string): string | null {
      const idx = state.tabs.findIndex((tab) => tab.id === tabId);
      if (idx === -1) {
        return null;
      }

      // Keep at least one tab so the pane always has an active directory context.
      if (state.tabs.length === 1) {
        return state.tabs[0]?.path ?? null;
      }

      const wasActive = state.activeTabId === tabId;
      const nextTabs = state.tabs.filter((tab) => tab.id !== tabId);

      let nextActiveId = state.activeTabId;
      if (wasActive) {
        const fallback = nextTabs[idx] ?? nextTabs[idx - 1] ?? nextTabs[0];
        nextActiveId = fallback?.id ?? null;
      }

      setState({
        tabs: nextTabs,
        activeTabId: nextActiveId,
      });
      notify();

      return nextTabs.find((tab) => tab.id === nextActiveId)?.path ?? null;
    },

    reorderTabs(sourceTabId: string, targetTabId: string) {
      controller.reorderTabsWithPosition(sourceTabId, targetTabId, "before");
    },

    reorderTabsWithPosition(
      sourceTabId: string,
      targetTabId: string,
      position: "before" | "after",
    ) {
      if (sourceTabId === targetTabId) {
        return;
      }

      const sourceIndex = state.tabs.findIndex((tab) => tab.id === sourceTabId);
      const targetIndex = state.tabs.findIndex((tab) => tab.id === targetTabId);

      if (sourceIndex === -1 || targetIndex === -1) {
        return;
      }

      const nextTabs = [...state.tabs];
      const [moved] = nextTabs.splice(sourceIndex, 1);
      if (!moved) return;

      const adjustedTargetIndex = nextTabs.findIndex(
        (tab) => tab.id === targetTabId,
      );
      if (adjustedTargetIndex === -1) return;

      const insertIndex =
        position === "after" ? adjustedTargetIndex + 1 : adjustedTargetIndex;

      nextTabs.splice(insertIndex, 0, moved);
      setState({ tabs: nextTabs });
      notify();
    },

    setTabViewMode(tabId: string, mode: ViewMode) {
      const tab = state.tabs.find((t) => t.id === tabId);
      if (!tab || tab.presentation.viewMode === mode) return;
      setState("tabs", (t) => t.id === tabId, "presentation", "viewMode", mode);
      // Remember as the "last used" default for this path, for future tabs.
      settingsStore.setViewModeForPath(tab.path, mode);
      notify();
    },

    updateTabPresentation(tabId, update) {
      const tab = state.tabs.find((candidate) => candidate.id === tabId);
      if (!tab) return;
      const next = normalizeListerPresentationState(
        typeof update === "function"
          ? update(tab.presentation)
          : { ...tab.presentation, ...update },
        tab.presentation,
      );
      if (typeof update !== "function" && "filterText" in update && Object.keys(update).length === 1) {
        if (next.filterText === tab.presentation.filterText) return;
        setState("tabs", (candidate) => candidate.id === tabId, "presentation", "filterText", next.filterText);
        notify(tab);
        return;
      }
      setState(
        "tabs",
        (candidate) => candidate.id === tabId,
        "presentation",
        next,
      );
      notify();
    },

    setAllTabColumns(columns) {
      const nextColumns = [...columns];
      const hasChanges = state.tabs.some(
        (tab) =>
          tab.presentation.columns.length !== nextColumns.length ||
          tab.presentation.columns.some(
            (column, index) => column !== nextColumns[index],
          ),
      );
      if (!hasChanges) return;

      // Keep each live tab object (and its session-only selection) intact.
      setState("tabs", {}, "presentation", "columns", () => [...nextColumns]);
      notify();
    },

    getActivePresentation() {
      return (
        state.tabs.find((tab) => tab.id === state.activeTabId)?.presentation ??
        null
      );
    },

    getActiveViewMode(): ViewMode {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      return activeTab?.presentation.viewMode ?? "list";
    },

    goBack(): string | null {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      if (!activeTab || activeTab.historyIndex <= 0) return null;
      const nextIndex = activeTab.historyIndex - 1;
      const nextPath = activeTab.history[nextIndex];
      setState("tabs", (tab) => tab.id === activeTab.id, {
        path: nextPath,
        label: getPathLabel(nextPath),
        historyIndex: nextIndex,
      });
      notify();
      return nextPath;
    },

    goForward(): string | null {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      if (
        !activeTab ||
        activeTab.historyIndex >= activeTab.history.length - 1
      ) {
        return null;
      }
      const nextIndex = activeTab.historyIndex + 1;
      const nextPath = activeTab.history[nextIndex];
      setState("tabs", (tab) => tab.id === activeTab.id, {
        path: nextPath,
        label: getPathLabel(nextPath),
        historyIndex: nextIndex,
      });
      notify();
      return nextPath;
    },

    canGoBack(): boolean {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      return !!activeTab && activeTab.historyIndex > 0;
    },

    canGoForward(): boolean {
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      return (
        !!activeTab && activeTab.historyIndex < activeTab.history.length - 1
      );
    },

    removeTabRaw(tabId: string): DirectoryTab | null {
      const result = removeTabFromList(state.tabs, state.activeTabId, tabId);
      if (!result.removed) return null;
      setState({ tabs: result.tabs, activeTabId: result.activeTabId });
      notify();
      return result.removed;
    },

    insertTabRaw(
      tab: DirectoryTab,
      atTabId: string | null,
      position: "before" | "after",
    ) {
      const nextTabs = insertTabIntoList(state.tabs, tab, atTabId, position);
      setState({ tabs: nextTabs, activeTabId: tab.id });
      notify();
    },

    replaceAll(tabs: DirectoryTab[], activeTabId: string | null) {
      setState({ tabs, activeTabId });
      notify();
    },
  };

  return controller;
}

// ---------------------------------------------------------------------------
// Primary (singleton) controller — persists to the workspace snapshot.
// Preserved as a named export for backward compatibility with existing
// consumers (FileListView, WorkspaceShell, etc.).
// ---------------------------------------------------------------------------

function buildInitialPrimaryTabs(): {
  tabs: DirectoryTab[];
  activeTabId: string | null;
} {
  const tabs = workspaceStore.state.tabs.map(restoreTab);
  const activeTab = tabs.find(
    (tab) => tab.id === workspaceStore.state.activeTabId,
  );
  return {
    tabs,
    activeTabId: activeTab?.id ?? tabs[0]?.id ?? null,
  };
}

const initialPrimary = buildInitialPrimaryTabs();

function persistPrimaryWorkspaceTabs(state: DirectoryTabsState, filterTab?: DirectoryTab) {
  if (filterTab && workspaceStore.stageFilter("primary", filterTab.id, filterTab.presentation.filterText)) return;
  workspaceStore.setTabs(state.tabs.map(serializeTab), state.activeTabId);
}

export const directoryTabsStore = createDirectoryTabsController(
  initialPrimary.tabs,
  initialPrimary.activeTabId,
  persistPrimaryWorkspaceTabs,
);
