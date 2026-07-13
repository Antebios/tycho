import { createStore } from "solid-js/store";
import { createEffect } from "solid-js";
import type { FileEntry } from "../../types/tauri.types";
import { explorerStore } from "./explorerStore";
import { workspaceStore } from "./workspaceStore";
import {
  sortEntries,
  filterAndSortEntries,
} from "../utils/fileListStoreHelpers";

export type SortBy = "name" | "modified" | "size" | "type";

export interface FileListState {
  entries: FileEntry[];
  sortBy: SortBy;
  sortAsc: boolean;
  selectedIndex: number | null;
  isLoading: boolean;
  loadError: string | null;
  filterText: string;
}

const initialState: FileListState = {
  entries: [],
  sortBy: "name",
  sortAsc: true,
  selectedIndex: null,
  isLoading: false,
  loadError: null,
  filterText: "",
};

export const [fileListStore, setFileListStore] =
  createStore<FileListState>(initialState);

function persistCurrentTabViewState() {
  const path = explorerStore.state.selectedPath;
  if (!path) return;
  workspaceStore.setTabViewState(path, {
    sortBy: fileListStore.sortBy,
    sortAsc: fileListStore.sortAsc,
    filterText: fileListStore.filterText,
  });
}

export const fileListActions = {
  /** Replace entire entries list (typically from IPC load) */
  setEntries: (entries: FileEntry[]) => {
    setFileListStore({
      entries,
      selectedIndex: null,
      isLoading: false,
      loadError: null,
    });
  },

  /** Change sort column */
  setSortBy: (sortBy: SortBy) => {
    setFileListStore({ sortBy, sortAsc: true, selectedIndex: null });
    persistCurrentTabViewState();
  },

  /** Toggle sort direction for current column */
  toggleSortDir: () => {
    setFileListStore((state) => ({ sortAsc: !state.sortAsc }));
    persistCurrentTabViewState();
  },

  /** Set selected row index */
  selectEntry: (index: number | null) => {
    setFileListStore({ selectedIndex: index });
  },

  /** Set loading state during IPC fetch */
  setLoading: (isLoading: boolean) => {
    setFileListStore({ isLoading, loadError: null, entries: [] });
  },

  /** Set error state */
  setError: (error: string) => {
    setFileListStore({ loadError: error, isLoading: false, entries: [] });
  },

  /** Set filter text for regex matching */
  setFilterText: (filterText: string) => {
    setFileListStore({ filterText, selectedIndex: null });
    persistCurrentTabViewState();
  },

  resetViewState: () => {
    setFileListStore({
      sortBy: "name",
      sortAsc: true,
      filterText: "",
      selectedIndex: null,
    });
  },

  /** Restore saved view state for the given directory path, or reset to defaults */
  restoreTabViewState: (path: string) => {
    const saved = workspaceStore.state.tabViewState[path];
    const validSortBy = (v: unknown): v is SortBy =>
      v === "name" || v === "modified" || v === "size" || v === "type";

    const targetSortBy =
      saved && validSortBy(saved.sortBy) ? saved.sortBy : "name";
    const targetSortAsc =
      saved && typeof saved.sortAsc === "boolean" ? saved.sortAsc : true;
    const targetFilterText =
      saved && typeof saved.filterText === "string" ? saved.filterText : "";

    // Skip the store write if nothing actually changes to avoid extra re-renders
    if (
      fileListStore.sortBy === targetSortBy &&
      fileListStore.sortAsc === targetSortAsc &&
      fileListStore.filterText === targetFilterText
    ) {
      return;
    }

    setFileListStore({
      sortBy: targetSortBy,
      sortAsc: targetSortAsc,
      filterText: targetFilterText,
      selectedIndex: null,
    });
  },
};

/** Sorted entries based on current sort column and direction */
export const sortedEntries = () => {
  const state = fileListStore;
  return sortEntries(state.entries, state.sortBy, state.sortAsc);
};

/**
 * Filter entries based on regex pattern, then sort by current sort column.
 * Builds regex dynamically from filter text. If regex is invalid, shows all entries.
 */
export const filteredAndSortedEntries = () => {
  const state = fileListStore;
  return filterAndSortEntries(
    state.entries,
    state.filterText,
    state.sortBy,
    state.sortAsc,
  );
};

export { formatSize, formatModified } from "../utils/formatters";
export { getNextSelectionIndex } from "../utils/fileListStoreHelpers";

/**
 * Auto-load file list when explorer's selected path changes.
 * Invokes list_directory IPC command via the provided loader function.
 */
export function setupFileListAutoLoad(
  loader: (path: string) => Promise<FileEntry[]>,
) {
  console.log("[setupFileListAutoLoad] Registering effect");
  createEffect(async () => {
    // Must access explorerStore.state.selectedPath (not explorerStore.selectedPath)
    // so SolidJS reactive tracking subscribes correctly to the store signal.
    const path = explorerStore.state.selectedPath;
    console.log("[setupFileListAutoLoad:effect] selectedPath:", path);
    if (!path) {
      fileListActions.setEntries([]);
      return;
    }

    fileListActions.setLoading(true);
    try {
      const entries = await loader(path);
      fileListActions.setEntries(entries);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      fileListActions.setError(message);
    }
  });
}
