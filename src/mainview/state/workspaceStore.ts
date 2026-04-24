import { createStore } from "solid-js/store";
import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  type TabViewState,
  type WorkspaceSnapshot,
} from "../utils/workspaceStoreHelpers";

const STORAGE_KEY = "tycho:workspace-state";

function readStoredWorkspaceState(): WorkspaceSnapshot {
  if (typeof localStorage === "undefined") {
    return createDefaultWorkspaceSnapshot();
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createDefaultWorkspaceSnapshot();
  }

  try {
    return normalizeWorkspaceSnapshot(JSON.parse(raw));
  } catch {
    return createDefaultWorkspaceSnapshot();
  }
}

const [state, setState] = createStore<WorkspaceSnapshot>(
  readStoredWorkspaceState(),
);

function persist() {
  if (typeof localStorage === "undefined") {
    return;
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const workspaceStore = {
  state,

  setTabs(openPaths: string[], activePath: string | null) {
    const normalized = normalizeWorkspaceSnapshot({
      ...state,
      openPaths,
      activePath,
      selectedPath: state.selectedPath,
    });
      // Preserve the existing tabViewState reference to avoid spurious reactive updates
      setState({ ...normalized, tabViewState: state.tabViewState });
    persist();
  },

  setSelectedPath(selectedPath: string | null) {
    const normalized = normalizeWorkspaceSnapshot({
      ...state,
      selectedPath,
    });
      // Preserve the existing tabViewState reference to avoid spurious reactive updates
      setState({ ...normalized, tabViewState: state.tabViewState });
    persist();
  },

  setTabViewState(path: string, tabState: TabViewState) {
    const tabViewState = { ...state.tabViewState, [path]: tabState };
    setState("tabViewState", tabViewState);
    persist();
  },
};
