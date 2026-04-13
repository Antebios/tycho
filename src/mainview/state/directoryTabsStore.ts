import { createStore } from "solid-js/store";

export type DirectoryTab = {
  id: string;
  path: string;
  label: string;
};

type DirectoryTabsState = {
  tabs: DirectoryTab[];
  activeTabId: string | null;
};

const [state, setState] = createStore<DirectoryTabsState>({
  tabs: [],
  activeTabId: null,
});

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
  return {
    id: path,
    path,
    label: getPathLabel(path),
  };
}

export const directoryTabsStore = {
  state,

  ensureTab(path: string) {
    const existing = state.tabs.find((tab) => tab.path === path);
    if (existing) {
      setState({ activeTabId: existing.id });
      return;
    }

    const nextTab = makeTab(path);
    setState((prev) => ({
      tabs: [...prev.tabs, nextTab],
      activeTabId: nextTab.id,
    }));
  },

  activateTab(tabId: string) {
    if (!state.tabs.some((tab) => tab.id === tabId)) {
      return;
    }
    setState({ activeTabId: tabId });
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

    return nextTabs.find((tab) => tab.id === nextActiveId)?.path ?? null;
  },
};
