import { createStore } from "solid-js/store";
import { createEffect } from "solid-js";
import type { FileEntry } from "../../types/tauri.types";
import { explorerStore } from "./explorerStore";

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
  },

  /** Toggle sort direction for current column */
  toggleSortDir: () => {
    setFileListStore((state) => ({ sortAsc: !state.sortAsc }));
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
  },
};

/** Sorted entries based on current sort column and direction */
export const sortedEntries = () => {
  const state = fileListStore;
  const entries = [...state.entries];

  entries.sort((a, b) => {
    let aVal: string | number;
    let bVal: string | number;

    switch (state.sortBy) {
      case "name":
        aVal = a.name.toLowerCase();
        bVal = b.name.toLowerCase();
        break;
      case "modified":
        aVal = a.modified;
        bVal = b.modified;
        break;
      case "size":
        aVal = a.size;
        bVal = b.size;
        break;
      case "type":
        aVal = getFileType(a.name).toLowerCase();
        bVal = getFileType(b.name).toLowerCase();
        break;
      default:
        return 0;
    }

    if (typeof aVal === "string") {
      const cmp = aVal.localeCompare(bVal as string);
      return state.sortAsc ? cmp : -cmp;
    }

    const diff = (aVal as number) - (bVal as number);
    return state.sortAsc ? diff : -diff;
  });

  return entries;
};

/**
 * Filter entries based on regex pattern, then sort by current sort column.
 * Builds regex dynamically from filter text. If regex is invalid, shows all entries.
 */
export const filteredAndSortedEntries = () => {
  const state = fileListStore;
  let entries = [...state.entries];

  // Apply filter if text exists
  if (state.filterText.trim()) {
    try {
      const regex = new RegExp(state.filterText, "i"); // case-insensitive
      entries = entries.filter((entry) => regex.test(entry.name));
    } catch {
      // Invalid regex: show all entries
      // (user can fix their regex pattern)
    }
  }

  // Apply sort
  entries.sort((a, b) => {
    let aVal: string | number;
    let bVal: string | number;

    switch (state.sortBy) {
      case "name":
        aVal = a.name.toLowerCase();
        bVal = b.name.toLowerCase();
        break;
      case "modified":
        aVal = a.modified;
        bVal = b.modified;
        break;
      case "size":
        aVal = a.size;
        bVal = b.size;
        break;
      case "type":
        aVal = getFileType(a.name).toLowerCase();
        bVal = getFileType(b.name).toLowerCase();
        break;
      default:
        return 0;
    }

    if (typeof aVal === "string") {
      const cmp = aVal.localeCompare(bVal as string);
      return state.sortAsc ? cmp : -cmp;
    }

    const diff = (aVal as number) - (bVal as number);
    return state.sortAsc ? diff : -diff;
  });

  return entries;
};

/** Get file type from extension (e.g., "Folder", "Text File", "Image") */
function getFileType(name: string): string {
  if (name.endsWith("/")) return "Folder";

  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (!ext) return "File";

  const typeMap: Record<string, string> = {
    txt: "Text File",
    md: "Markdown",
    json: "JSON",
    js: "JavaScript",
    ts: "TypeScript",
    tsx: "TypeScript React",
    jsx: "JavaScript React",
    css: "CSS",
    html: "HTML",
    png: "Image",
    jpg: "Image",
    jpeg: "Image",
    gif: "Image",
    svg: "Image",
    pdf: "PDF",
    zip: "Archive",
    rar: "Archive",
    tar: "Archive",
    gz: "Archive",
  };

  return typeMap[ext] || `${ext.toUpperCase()} File`;
}

/** Format bytes to human-readable size (e.g., "2.5 MB") */
export function formatSize(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIdx = 0;

  while (size >= 1024 && unitIdx < units.length - 1) {
    size /= 1024;
    unitIdx++;
  }

  return `${size.toFixed(unitIdx === 0 ? 0 : 1)} ${units[unitIdx]}`;
}

/** Format timestamp to human-readable date (e.g., "Dec 1, 2024 2:30 PM") */
export function formatModified(timestamp: number): string {
  if (timestamp === 0) return "—";
  const date = new Date(timestamp * 1000);
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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
