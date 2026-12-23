import { createStore } from "solid-js/store";
import { createEffect, createMemo, createRoot } from "solid-js";
import type { FileEntry } from "../../types/tauri.types";
import { explorerStore } from "./explorerStore";
import { directoryTabsStore } from "./directoryTabsStore";
import { filterOptionsStore } from "./filterOptionsStore";
import {
  createDefaultListerPresentationState,
  prepareListerEntries,
  filterListerEntries,
  type ListerItemSeparation,
  type PresentedListerEntries,
  type ListerPresentationState,
} from "../utils/listerPresentationHelpers";
import {
  sortEntries,
  computeRangeSelection,
  computeToggleSelection,
  reconcileFileEntries,
  type SortBy,
} from "../utils/fileListStoreHelpers";

export type { SortBy };

export interface FileListState {
  entries: FileEntry[];
  /** The focused/active row (cursor) — target for keyboard nav, rename, and single-item actions. Usually selected; Ctrl+Arrow can move it off the selection. */
  selectedIndex: number | null;
  /** Full multi-selection. Includes `selectedIndex` except after a Ctrl+Arrow cursor move. */
  selectedIndices: number[];
  /** Anchor row for Shift range-select; set on plain (non-shift) selection changes. */
  selectionAnchor: number | null;
  isLoading: boolean;
  loadError: string | null;
  listerAnnouncement: string;
}

function initialFileListState(): FileListState {
  return {
    entries: [],
    selectedIndex: null,
    selectedIndices: [],
    selectionAnchor: null,
    isLoading: false,
    loadError: null,
    listerAnnouncement: "",
  };
}

export interface FileListController {
  state: FileListState;
  actions: {
    setEntries: (entries: FileEntry[]) => void;
    reconcileEntries: (entries: FileEntry[]) => void;
    setSortBy: (sortBy: SortBy) => void;
    toggleSortDir: () => void;
    selectEntry: (index: number | null) => void;
    toggleEntrySelection: (index: number) => void;
    moveCursor: (index: number) => void;
    toggleCursorSelection: () => void;
    selectRange: (toIndex: number) => void;
    selectEntries: (indices: number[]) => void;
    restoreSelection: (
      entries: readonly FileEntry[],
      paths: ReadonlySet<string>,
      cursor: string | null,
      isVisible: (entry: FileEntry) => boolean,
    ) => number;
    selectAll: (count: number) => void;
    clearSelection: () => void;
    setLoading: (isLoading: boolean) => void;
    setError: (error: string) => void;
    setFilterText: (filterText: string) => void;
    setItemSeparation: (itemSeparation: ListerItemSeparation) => void;
    toggleShowHidden: () => void;
    toggleSectionCollapsed: (section: "directories" | "files") => void;
    resetViewState: () => void;
    restoreTabViewState: () => void;
  };
  activePresentation: () => ListerPresentationState;
  presentedEntries: () => PresentedListerEntries;
  sortedEntries: () => FileEntry[];
  filteredAndSortedEntries: () => FileEntry[];
  treeEntries: () => FileEntry[];
}

export interface FileListPresentationCallbacks {
  getActivePresentation: () => ListerPresentationState | null;
  updateActivePresentation: (
    update: Partial<ListerPresentationState>,
  ) => void;
}

/**
 * Creates an independent file-list controller (state + actions) bound to the
 * active tab's presentation callbacks. Entries, loading, errors, and
 * selection remain controller-local; only tab presentation is shared through
 * the callbacks.
 */
export function createFileListController(
  presentation: FileListPresentationCallbacks,
): FileListController {
  const [state, setState] = createStore<FileListState>(initialFileListState());

  function activePresentation(): ListerPresentationState {
    return presentation.getActivePresentation() ?? createDefaultListerPresentationState();
  }

  // Both pane controllers outlive their views. Share a single projection with
  // the footer, selection commands and side panels, even after a pane remount.
  const { presentedEntries, filteredAndSortedEntries, treeEntries } = createRoot(() => {
    const prepared = createMemo(() => prepareListerEntries(state.entries, activePresentation()));
    const presentedEntries = createMemo(() =>
      filterListerEntries(prepared(), activePresentation(), filterOptionsStore.state),
    );
    const treeEntries = createMemo(() => presentedEntries().mixedEntries.map((item) => item.entry));
    const filteredAndSortedEntries = createMemo(() =>
      activePresentation().viewMode === "tree"
        ? treeEntries()
        : presentedEntries().flatEntries.map((item) => item.entry),
    );
    return { presentedEntries, filteredAndSortedEntries, treeEntries };
  });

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

    reconcileEntries: (entries) => {
      const previousVisibleEntries = filteredAndSortedEntries();
      const focusedPath =
        state.selectedIndex === null
          ? null
          : previousVisibleEntries[state.selectedIndex]?.path ?? null;
      const selectedPaths = new Set(
        state.selectedIndices
          .map((index) => previousVisibleEntries[index]?.path)
          .filter((path): path is string => Boolean(path)),
      );
      const anchorPath =
        state.selectionAnchor === null
          ? null
          : previousVisibleEntries[state.selectionAnchor]?.path ?? null;

      setState({
        entries: reconcileFileEntries(state.entries, entries),
        isLoading: false,
        loadError: null,
      });

      const nextVisibleEntries = filteredAndSortedEntries();
      const indexByPath = new Map(
        nextVisibleEntries.map((entry, index) => [entry.path, index]),
      );
      const selectedIndices = [...selectedPaths]
        .map((path) => indexByPath.get(path))
        .filter((index): index is number => index !== undefined)
        .sort((left, right) => left - right);
      const selectedIndex =
        (focusedPath === null ? undefined : indexByPath.get(focusedPath)) ??
        selectedIndices[selectedIndices.length - 1] ??
        null;
      const selectionAnchor =
        (anchorPath === null ? undefined : indexByPath.get(anchorPath)) ??
        selectedIndex;

      setState({ selectedIndex, selectedIndices, selectionAnchor });
    },

    setSortBy: (sortBy) => {
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      presentation.updateActivePresentation({ sortBy, sortAsc: true });
    },

    toggleSortDir: () => {
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      presentation.updateActivePresentation({ sortAsc: !activePresentation().sortAsc });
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

    moveCursor: (index) => {
      setState({ selectedIndex: index });
    },

    toggleCursorSelection: () => {
      setState((prev) => {
        const cursor = prev.selectedIndex;
        if (cursor === null) return {};
        const selectedIndices = prev.selectedIndices.includes(cursor)
          ? prev.selectedIndices.filter((index) => index !== cursor)
          : [...prev.selectedIndices, cursor].sort((left, right) => left - right);
        return { selectedIndices, selectionAnchor: cursor };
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

    selectEntries: (indices) => {
      const selectedIndices = [...new Set(indices)].sort((left, right) => left - right);
      const selectedIndex = selectedIndices[selectedIndices.length - 1] ?? null;
      setState({
        selectedIndices,
        selectedIndex,
        selectionAnchor: selectedIndex,
      });
    },

    restoreSelection(entries, paths, cursor, isVisible) {
      const selectedIndices: number[] = [];
      let selectedIndex: number | null = null;
      entries.forEach((entry, index) => {
        if (!paths.has(entry.path) && cursor !== entry.path) return;
        if (!isVisible(entry)) return;
        if (paths.has(entry.path)) selectedIndices.push(index);
        if (cursor === entry.path) selectedIndex = index;
      });
      // The Commander cursor can be outside the marks.
      const anchor = selectedIndices[selectedIndices.length - 1] ?? null;
      setState({ selectedIndices, selectedIndex: selectedIndex ?? anchor, selectionAnchor: anchor });
      return selectedIndices.length;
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
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
    },

    setLoading: (isLoading) => {
      setState({ isLoading, loadError: null, entries: [] });
    },

    setError: (error) => {
      setState({ loadError: error, isLoading: false, entries: [] });
    },

    setFilterText: (filterText) => {
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      presentation.updateActivePresentation({ filterText });
    },

    setItemSeparation: (itemSeparation) => {
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      presentation.updateActivePresentation({ itemSeparation });
    },

    toggleShowHidden: () => {
      const willShowHidden = !activePresentation().showHidden;
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
        listerAnnouncement: willShowHidden
          ? "Hidden items shown"
          : "Hidden items hidden",
      });
      presentation.updateActivePresentation({ showHidden: willShowHidden });
    },

    toggleSectionCollapsed: (section) => {
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      const collapsedSections = activePresentation().collapsedSections;
      presentation.updateActivePresentation({
        collapsedSections: {
          ...collapsedSections,
          [section]: !collapsedSections[section],
        },
      });
    },

    resetViewState: () => {
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
      presentation.updateActivePresentation({
        sortBy: "name",
        sortAsc: true,
        filterText: "",
      });
    },

    restoreTabViewState: () => {
      setState({
        selectedIndex: null,
        selectedIndices: [],
        selectionAnchor: null,
      });
    },
  };

  return {
    state,
    actions,
    activePresentation,
    presentedEntries,
    sortedEntries: () =>
      sortEntries(
        state.entries,
        activePresentation().sortBy,
        activePresentation().sortAsc,
      ),
    filteredAndSortedEntries,
    treeEntries,
  };
}

// ---------------------------------------------------------------------------
// Primary (singleton) controller — bound to the global explorer selection.
// Preserved as named exports for backward compatibility with existing
// consumers (FileListView, workspaceProfileActions).
// ---------------------------------------------------------------------------

const primaryController = createFileListController(
  {
    getActivePresentation: directoryTabsStore.getActivePresentation,
    updateActivePresentation: (update) => {
      const tabId = directoryTabsStore.state.activeTabId;
      if (tabId) directoryTabsStore.updateTabPresentation(tabId, update);
    },
  },
);

export const fileListStore = primaryController.state;
export const fileListActions = primaryController.actions;
export const activeFileListPresentation = primaryController.activePresentation;
export const presentedFileListEntries = primaryController.presentedEntries;

/** Sorted entries based on current sort column and direction */
export const sortedEntries = primaryController.sortedEntries;

/**
 * Filter entries based on regex pattern, then sort by current sort column.
 * Builds regex dynamically from filter text. If regex is invalid, shows all entries.
 */
export const filteredAndSortedEntries =
  primaryController.filteredAndSortedEntries;

/** Tree mode deliberately remains ungrouped until synthetic tree groups arrive in Phase 8. */
export const treeFileListEntries = primaryController.treeEntries;

export { formatSize } from "../utils/formatters";
export { formatEntryDate as formatModified } from "./dateDisplay";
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
