import { createStore } from "solid-js/store";
import { invoke } from "@tauri-apps/api/core";
import type {
  SearchContentMatch,
  SearchEntryType,
  SearchMode,
  SearchNameMatch,
  SearchRequest,
  SearchResponse,
} from "../../types/tauri.types";
import { explorerStore, fileListNavigation } from "./explorerStore";
import { paneStore } from "./paneStore";
import {
  fileListActions,
  filteredAndSortedEntries,
} from "./fileListStore";
import { isSecondaryFilterFocused } from "./activePaneFilter";
import { isTauriRuntime } from "../utils/tauri";
import { getParentPath } from "../utils/fileListViewHelpers";
import {
  parseDateToEpochSeconds,
  parseSizeToBytes,
  type SizeUnit,
} from "../utils/searchFilterHelpers";
import type { FileEntry } from "../../types/tauri.types";

export type SearchStatus = "idle" | "loading" | "success" | "error";

export interface AdvancedSearchState {
  isOpen: boolean;
  /** Content search text — always visible; combined with `namePattern` if both are set. */
  query: string;
  /** Filename pattern — always visible; combined with `query` if both are set. */
  namePattern: string;
  /**
   * Derived automatically from whether `query`/`namePattern` are populated
   * (see `deriveSearchMode`) — there is no user-facing mode toggle. Kept in
   * state (rather than recomputed at render time) so result rendering always
   * matches the mode of the last *executed* search, not the current field
   * values, which may have changed since the debounced search fired.
   */
  mode: SearchMode;
  useRegex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
  includeSubdirectories: boolean;
  status: SearchStatus;
  errorMessage: string | null;
  results: SearchResponse | null;
  /** Root path the current `results` were searched under; needed to build the tree view. */
  resultsRoot: string | null;
  /** Display results nested by folder hierarchy instead of a flat list. */
  viewAsTree: boolean;
  /** Metadata filters — all optional/off by default (see docs/STATUS.md). */
  entryType: SearchEntryType;
  minSizeValue: string;
  maxSizeValue: string;
  sizeUnit: SizeUnit;
  modifiedAfter: string;
  modifiedBefore: string;
  createdAfter: string;
  createdBefore: string;
}

function initialAdvancedSearchState(): AdvancedSearchState {
  return {
    isOpen: false,
    query: "",
    namePattern: "",
    mode: "name",
    useRegex: false,
    caseSensitive: false,
    wholeWord: false,
    includeSubdirectories: false,
    status: "idle",
    errorMessage: null,
    results: null,
    resultsRoot: null,
    viewAsTree: false,
    entryType: "any",
    minSizeValue: "",
    maxSizeValue: "",
    sizeUnit: "MB",
    modifiedAfter: "",
    modifiedBefore: "",
    createdAfter: "",
    createdBefore: "",
  };
}

const [state, setState] = createStore<AdvancedSearchState>(
  initialAdvancedSearchState(),
);

const SEARCH_DEBOUNCE_MS = 350;
let debounceTimer: ReturnType<typeof setTimeout> | undefined;
let searchToken = 0;
let activeSearchId: string | undefined;

function supersedeSearch() {
  searchToken++;
  const requestId = activeSearchId;
  activeSearchId = undefined;
  if (requestId) {
    void invoke<boolean>("cancel_workspace_search", { requestId }).catch((error: unknown) => {
      console.warn("Could not cancel the previous workspace search.", error);
    });
  }
}

/** Root directory advanced search runs against: whichever pane is focused. */
function getSearchRoot(): string | null {
  return isSecondaryFilterFocused()
    ? paneStore.state.secondaryPath
    : explorerStore.state.selectedPath;
}

/**
 * True when any metadata filter is set, letting a blank query still run a
 * "browse by metadata only" search (e.g. "everything modified today")
 * instead of being treated as "nothing to search for".
 */
function hasMetadataFilters(): boolean {
  return (
    state.entryType !== "any" ||
    parseSizeToBytes(state.minSizeValue, state.sizeUnit) !== undefined ||
    parseSizeToBytes(state.maxSizeValue, state.sizeUnit) !== undefined ||
    state.modifiedAfter !== "" ||
    state.modifiedBefore !== "" ||
    state.createdAfter !== "" ||
    state.createdBefore !== ""
  );
}

/**
 * Derives which search mode to run, and how to map the two always-visible
 * fields (`query` = content text, `namePattern` = filename pattern) onto the
 * backend's request shape, purely from which fields are populated:
 *  - both set     -> "combined" (content search narrowed by filename)
 *  - only namePattern -> "name" (the backend's Name mode filters via `query`,
 *                        so the filename text is sent as `query`)
 *  - only query   -> "content"
 *  - neither set  -> "name" with a blank query, i.e. browse-by-metadata-only
 *                    (entry type/size/date filters), matching everything.
 */
function deriveSearchRequestFields(
  contentQuery: string,
  namePattern: string,
): { mode: SearchMode; query: string; namePattern: string | undefined } {
  if (contentQuery && namePattern) {
    return { mode: "combined", query: contentQuery, namePattern };
  }
  if (namePattern) {
    return { mode: "name", query: namePattern, namePattern: undefined };
  }
  if (contentQuery) {
    return { mode: "content", query: contentQuery, namePattern: undefined };
  }
  return { mode: "name", query: "", namePattern: undefined };
}

async function performSearch(): Promise<void> {
  const root = getSearchRoot();
  const contentQuery = state.query.trim();
  const namePattern = state.namePattern.trim();
  const isQueryEmpty = !contentQuery && !namePattern;
  supersedeSearch();
  const token = searchToken;

  if (!root || (isQueryEmpty && !hasMetadataFilters())) {
    setState({
      status: "idle",
      results: null,
      resultsRoot: null,
      errorMessage: null,
    });
    return;
  }

  if (!isTauriRuntime()) {
    setState({
      status: "error",
      errorMessage: "Search is only available in the desktop app.",
      results: null,
      resultsRoot: null,
    });
    return;
  }

  const requestFields = deriveSearchRequestFields(contentQuery, namePattern);
  setState({ status: "loading", errorMessage: null, mode: requestFields.mode });

  const request: SearchRequest = {
    rootPath: root,
    query: requestFields.query,
    mode: requestFields.mode,
    useRegex: state.useRegex,
    caseSensitive: state.caseSensitive,
    wholeWord: state.wholeWord,
    includeSubdirectories: state.includeSubdirectories,
    namePattern: requestFields.namePattern,
    entryType: state.entryType,
    minSize: parseSizeToBytes(state.minSizeValue, state.sizeUnit),
    maxSize: parseSizeToBytes(state.maxSizeValue, state.sizeUnit),
    modifiedAfter: parseDateToEpochSeconds(state.modifiedAfter, "start"),
    modifiedBefore: parseDateToEpochSeconds(state.modifiedBefore, "end"),
    createdAfter: parseDateToEpochSeconds(state.createdAfter, "start"),
    createdBefore: parseDateToEpochSeconds(state.createdBefore, "end"),
  };

  try {
    activeSearchId = crypto.randomUUID();
    const response = await invoke<SearchResponse>("search_workspace", {
      request,
      requestId: activeSearchId,
    });
    if (token !== searchToken) return; // superseded by a newer search
    setState({
      status: "success",
      results: response,
      resultsRoot: root,
      errorMessage: null,
    });
  } catch (err) {
    if (token !== searchToken) return;
    setState({
      status: "error",
      errorMessage: err instanceof Error ? err.message : String(err),
      results: null,
      resultsRoot: null,
    });
  } finally {
    if (token === searchToken) activeSearchId = undefined;
  }
}

function scheduleSearch() {
  supersedeSearch();
  if (debounceTimer !== undefined) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void performSearch();
  }, SEARCH_DEBOUNCE_MS);
}

/**
 * Selects `targetPath` once it appears in the (async) loaded entries list,
 * retrying briefly since navigation triggers an async directory load.
 * Gives up silently after a short window (e.g. the file was moved/deleted
 * between search and click). Takes plain entries/selectEntry rather than a
 * full `FileListController` so both the primary singleton export and the
 * secondary pane's controller instance can share this helper.
 */
function selectPathWhenLoaded(
  getEntries: () => FileEntry[],
  selectEntry: (index: number | null) => void,
  targetPath: string,
  attemptsLeft = 30,
) {
  const index = getEntries().findIndex((entry) => entry.path === targetPath);
  if (index >= 0) {
    selectEntry(index);
    return;
  }
  if (attemptsLeft <= 0) return;
  setTimeout(
    () =>
      selectPathWhenLoaded(getEntries, selectEntry, targetPath, attemptsLeft - 1),
    100,
  );
}

/**
 * Navigates the currently focused pane to a search result and selects it:
 * directories are opened directly; files navigate to their parent folder
 * and select the file once its listing loads. Tycho has no in-app code
 * editor, so file results don't jump to a line — the Preview panel already
 * shows the selected file's content.
 */
function openResult(path: string, isDirectory: boolean) {
  const targetPath = isDirectory ? path : getParentPath(path);
  const targetName = isDirectory ? null : path;

  if (isSecondaryFilterFocused()) {
    paneStore.navigateSecondary(targetPath);
    if (targetName) {
      const controller = paneStore.getSecondaryController();
      // `selectedIndex` indexes into the filtered+sorted list the file
      // lister actually renders, not the raw load-order `entries` array —
      // using the raw array here would select the wrong row whenever
      // load order differs from display order.
      selectPathWhenLoaded(
        controller.filteredAndSortedEntries,
        controller.actions.selectEntry,
        targetName,
      );
    }
  } else {
    fileListNavigation.navigate(targetPath);
    if (targetName) {
      selectPathWhenLoaded(
        filteredAndSortedEntries,
        fileListActions.selectEntry,
        targetName,
      );
    }
  }
}

export const searchStore = {
  state,
  toggleAdvancedOpen: () => setState("isOpen", (value) => !value),
  setQuery: (query: string) => {
    setState("query", query);
    scheduleSearch();
  },
  setNamePattern: (namePattern: string) => {
    setState("namePattern", namePattern);
    scheduleSearch();
  },
  setUseRegex: (value: boolean) => {
    setState("useRegex", value);
  },
  setCaseSensitive: (value: boolean) => {
    setState("caseSensitive", value);
  },
  setWholeWord: (value: boolean) => {
    setState("wholeWord", value);
  },
  setIncludeSubdirectories: (value: boolean) => {
    setState("includeSubdirectories", value);
  },
  setViewAsTree: (value: boolean) => {
    // Display-only toggle — no need to re-run the search.
    setState("viewAsTree", value);
  },
  setEntryType: (value: SearchEntryType) => {
    setState("entryType", value);
  },
  setMinSizeValue: (value: string) => {
    setState("minSizeValue", value);
  },
  setMaxSizeValue: (value: string) => {
    setState("maxSizeValue", value);
  },
  setSizeUnit: (value: SizeUnit) => {
    setState("sizeUnit", value);
  },
  setModifiedAfter: (value: string) => {
    setState("modifiedAfter", value);
  },
  setModifiedBefore: (value: string) => {
    setState("modifiedBefore", value);
  },
  setCreatedAfter: (value: string) => {
    setState("createdAfter", value);
  },
  setCreatedBefore: (value: string) => {
    setState("createdBefore", value);
  },
  clearMetadataFilters: () => {
    setState({
      entryType: "any",
      minSizeValue: "",
      maxSizeValue: "",
      modifiedAfter: "",
      modifiedBefore: "",
      createdAfter: "",
      createdBefore: "",
    });
  },
  runSearch: () => {
    if (debounceTimer !== undefined) clearTimeout(debounceTimer);
    void performSearch();
  },
  clear: () => {
    if (debounceTimer !== undefined) clearTimeout(debounceTimer);
    supersedeSearch();
    setState({
      query: "",
      namePattern: "",
      results: null,
      resultsRoot: null,
      status: "idle",
      errorMessage: null,
    });
  },
  openResult,
};

export type { SearchNameMatch, SearchContentMatch };
