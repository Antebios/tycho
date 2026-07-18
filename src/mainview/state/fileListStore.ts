import { createStore } from "solid-js/store";
import { createEffect } from "solid-js";
import type { FileEntry } from "../../types/tauri.types";
import { explorerStore } from "./explorerStore";
import { workspaceStore } from "./workspaceStore";
import { filterOptionsStore } from "./filterOptionsStore";
import {
  sortEntries,
  filterAndSortEntries,
  computeRangeSelection,
  computeToggleSelection,
} from "../utils/fileListStoreHelpers";

export type SortBy = "name" | "modified" | "size" | "type";

export interface FileListState {
  entries: FileEntry[];
  sortBy: SortBy;
  sortAsc: boolean;
  /** The focused/active row — target for keyboard nav, rename, and single-item actions. */
  selectedIndex: number | null;
  /** Full multi-selection. Always includes `selectedIndex` when it is non-null. */
  selectedIndices: number[];
  /** Anchor row for Shift range-select; set on plain (non-shift) selection changes. */
  selectionAnchor: number | null;
  isLoading: boolean;
  loadError: string | null;
  filterText: string;
}

function initialFileListState(): FileListState {
  return {
    entries: [],
    sortBy: "name",
    sortAsc: true,
    selectedIndex: null,
    selectedIndices: [],
    selectionAnchor: null,
    isLoading: false,
    loadError: null,
    filterText: "",
  };
}

export interface FileListController {
  state: FileListState;
  actions: {
    setEntries: (entries: FileEntry[]) => void;
    setSortBy: (sortBy: SortBy) => void;
    toggleSortDir: () => void;
    selectEntry: (index: number | null) => void;
    toggleEntrySelection: (index: number) => void;
    selectRange: (toIndex: number) => void;
    selectAll: (count: number) => void;
    clearSelection: () => void;
    setLoading: (isLoading: boolean) => void;
    setError: (error: string) => void;
    setFilterText: (filterText: string) => void;
    resetViewState: () => void;
    restoreTabViewState: (path: string) => void;
  };
  sortedEntries: () => FileEntry[];
  filteredAndSortedEntries: () => FileEntry[];
}

/**
 * Creates an independent file-list controller (state + actions) bound to a
 * given path resolver. Used for the primary pane (bound to the global
 * explorer selection) and for split-pane secondary panes (bound to their own
 * independent path).
 */
export function createFileListController(
  getPersistPath: () => string | null,
): FileListController {
  const [state, setState] = createStore<FileListState>(
    initialFileListState(),
  );

  function persistCurrentTabViewState() {
    const path = getPersistPath();
    if (!path) return;
    workspaceStore.setTabViewState(path, {
      sortBy: state.sortBy,
      sortAsc: state.sortAsc,
      filterText: state.filterText,
    });
  }

  const actions: FileListController["actions"] = {
    setEntries: (entries) => {
      setState({
        entries,
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
        isLoading: false,
        loadError: null,
      });
    },

    setSortBy: (sortBy) => {
      setState({
        sortBy,
        sortAsc: true,
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      persistCurrentTabViewState();
    },

    toggleSortDir: () => {
      setState((prev) => ({ sortAsc: !prev.sortAsc }));
      persistCurrentTabViewState();
    },

    selectEntry: (index) => {
      setState({
        selectedIndex: index,
        selectedIndices: index === null ? [] : [index],
        selectionAnchor: index,
      });
    },

    toggleEntrySelection: (index) => {
      setState((prev) => {
        const { indices, focus } = computeToggleSelection(
          prev.selectedIndices,
          index,
        );
        return {
          selectedIndices: indices,
          selectedIndex: focus,
          selectionAnchor: index,
        };
      });
    },

    selectRange: (toIndex) => {
      setState((prev) => {
        const anchor = prev.selectionAnchor ?? prev.selectedIndex ?? toIndex;
        return {
          selectedIndices: computeRangeSelection(anchor, toIndex),
          selectedIndex: toIndex,
          selectionAnchor: anchor,
        };
      });
    },

    selectAll: (count) => {
      if (count <= 0) return;
      const range = Array.from({ length: count }, (_, i) => i);
      setState({
        selectedIndices: range,
        selectedIndex: range[range.length - 1],
        selectionAnchor: 0,
      });
    },

    clearSelection: () => {
      setState({ selectedIndex: null, selectedIndices: [], selectionAnchor: null });
    },

    setLoading: (isLoading) => {
      setState({ isLoading, loadError: null, entries: [] });
    },

    setError: (error) => {
      setState({ loadError: error, isLoading: false, entries: [] });
    },

    setFilterText: (filterText) => {
      setState({
        filterText,
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      persistCurrentTabViewState();
    },

    resetViewState: () => {
      setState({
        sortBy: "name",
        sortAsc: true,
        filterText: "",
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
    },

    restoreTabViewState: (path) => {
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
        state.sortBy === targetSortBy &&
        state.sortAsc === targetSortAsc &&
        state.filterText === targetFilterText
      ) {
        return;
      }

      setState({
        sortBy: targetSortBy,
        sortAsc: targetSortAsc,
        filterText: targetFilterText,
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
    },
  };

  return {
    state,
    actions,
    sortedEntries: () =>
      sortEntries(state.entries, state.sortBy, state.sortAsc),
    filteredAndSortedEntries: () =>
      filterAndSortEntries(
        state.entries,
        state.filterText,
        state.sortBy,
        state.sortAsc,
        filterOptionsStore.state,
      ),
  };
}

// ---------------------------------------------------------------------------
// Primary (singleton) controller — bound to the global explorer selection.
// Preserved as named exports for backward compatibility with existing
// consumers (FileListView, workspaceProfileActions).
// ---------------------------------------------------------------------------

const primaryController = createFileListController(
  () => explorerStore.state.selectedPath,
);

export const fileListStore = primaryController.state;
export const fileListActions = primaryController.actions;

/** Sorted entries based on current sort column and direction */
export const sortedEntries = primaryController.sortedEntries;

/**
 * Filter entries based on regex pattern, then sort by current sort column.
 * Builds regex dynamically from filter text. If regex is invalid, shows all entries.
 */
export const filteredAndSortedEntries =
  primaryController.filteredAndSortedEntries;

export { formatSize, formatModified } from "../utils/formatters";
export { getNextSelectionIndex } from "../utils/fileListStoreHelpers";
export { resolveTypeAheadMatch } from "../utils/fileListStoreHelpers";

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
