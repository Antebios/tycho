import { createStore } from "solid-js/store";
import type { WorkspaceSnapshot } from "../utils/workspaceStoreHelpers";
import { workspaceStore } from "./workspaceStore";

export type DirectoryTab = {
  id: string;
  path: string;
  label: string;
};

type DirectoryTabsState = {
  tabs: DirectoryTab[];
  activeTabId: string | null;
};

let tabSequence = 0;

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

function makeTab(path: string): DirectoryTab {
  tabSequence += 1;
  return {
    id: `tab-${tabSequence}`,
    path,
    label: getPathLabel(path),
  };
}

function buildInitialState(): DirectoryTabsState {
  const tabs = workspaceStore.state.openPaths.map((path) => makeTab(path));
  const activeTab = tabs.find(
    (tab) => tab.path === workspaceStore.state.activePath,
  );
  return {
    tabs,
    activeTabId: activeTab?.id ?? tabs[0]?.id ?? null,
  };
}

const [state, setState] = createStore<DirectoryTabsState>(buildInitialState());

function persistWorkspaceTabs() {
  const activeTab =
    state.tabs.find((tab) => tab.id === state.activeTabId) ?? null;
  workspaceStore.setTabs(
    state.tabs.map((tab) => tab.path),
    activeTab?.path ?? null,
  );
}

export const directoryTabsStore = {
  state,

  restoreFromWorkspaceSnapshot(snapshot: WorkspaceSnapshot) {
    const tabs = snapshot.openPaths.map((path) => makeTab(path));
    const activeTab = tabs.find((tab) => tab.path === snapshot.activePath);
    setState({
      tabs,
      activeTabId: activeTab?.id ?? tabs[0]?.id ?? null,
    });
  },

  openTab(path: string) {
    const nextTab = makeTab(path);
    setState((prev) => ({
      tabs: [...prev.tabs, nextTab],
      activeTabId: nextTab.id,
    }));
    persistWorkspaceTabs();
    return nextTab;
  },

  /**
   * Updates the active tab's path and label in place.
   * If there is no active tab, creates one.
   */
  updateActiveTab(path: string) {
    const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
    if (activeTab) {
      if (activeTab.path !== path) {
        setState("tabs", (tab) => tab.id === activeTab.id, {
          path,
          label: getPathLabel(path),
        });
        persistWorkspaceTabs();
      }
      return;
    }
    // No active tab yet — create one.
    const nextTab = makeTab(path);
    setState((prev) => ({
      tabs: [...prev.tabs, nextTab],
      activeTabId: nextTab.id,
    }));
    persistWorkspaceTabs();
  },

  ensureTab(path: string) {
    const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
    if (activeTab?.path === path) {
      return;
    }

    const existing = state.tabs.find((tab) => tab.path === path);
    if (existing) {
      setState({ activeTabId: existing.id });
      persistWorkspaceTabs();
      return;
    }

    const nextTab = makeTab(path);
    setState((prev) => ({
      tabs: [...prev.tabs, nextTab],
      activeTabId: nextTab.id,
    }));
    persistWorkspaceTabs();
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
    persistWorkspaceTabs();
  },

  closeTab(tabId: string): string | null {
    const idx = state.tabs.findIndex((tab) => tab.id === tabId);
    if (idx === -1) {
      return null;
    }

    // Keep at least one tab so workspace always has an active directory context.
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
    persistWorkspaceTabs();

    return nextTabs.find((tab) => tab.id === nextActiveId)?.path ?? null;
  },

  reorderTabs(sourceTabId: string, targetTabId: string) {
    directoryTabsStore.reorderTabsWithPosition(
      sourceTabId,
      targetTabId,
      "before",
    );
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
    persistWorkspaceTabs();
  },
};
