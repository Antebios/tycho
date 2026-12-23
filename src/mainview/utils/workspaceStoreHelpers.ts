import {
  normalizeFavorites,
  normalizeRecentLocations,
  type FavoriteEntry,
} from "./explorerFavoritesHelpers";
import {
  normalizeHiddenLibraryIds,
  normalizeLibraries,
  type LibraryEntry,
} from "./explorerLibrariesHelpers";
import {
  createDefaultListerPresentationState,
  normalizeListerPresentationState,
  type ListerPresentationState,
} from "./listerPresentationHelpers";
import { normalizeExplorerSourceId } from "./explorerNavigationHelpers";
import {
  normalizeSavedTabGroups,
  type SavedTabGroup,
} from "./tabGroupHelpers";

/** Legacy path-keyed state retained only as a v0-v4 migration input. */
export interface TabViewState {
  sortBy: string;
  sortAsc: boolean;
  filterText: string;
}

export const DEFAULT_TAB_VIEW_STATE: TabViewState = {
  sortBy: "name",
  sortAsc: true,
  filterText: "",
};

export interface SerializedDirectoryTab {
  id: string;
  path: string;
  presentation: ListerPresentationState;
  explorerSourceId: string | null;
}

export interface SerializedSplitWorkspace {
  orientation: "vertical" | "horizontal";
  splitRatio: number;
  focusedPane: "primary" | "secondary";
  tabs: SerializedDirectoryTab[];
  activeTabId: string | null;
}

export interface WorkspaceSnapshot {
  version: number;
  tabs: SerializedDirectoryTab[];
  activeTabId: string | null;
  selectedPath: string | null;
  favorites: FavoriteEntry[];
  recentLocations: string[];
  libraries: LibraryEntry[];
  hiddenLibraryIds: string[];
  /** enabled is only a migration hint for pre-docking v9 workspaces. */
  libraryPanel: { enabled: boolean; selectedId: string | null };
  split: SerializedSplitWorkspace | null;
  tabGroups: SavedTabGroup[];
}

export interface WorkspaceNormalizationOptions {
  /** Supplies profile-aware defaults while migrating legacy path-only tabs. */
  createTabPresentation?: (path: string) => ListerPresentationState;
}

export const WORKSPACE_STATE_VERSION = 9;

const MIN_SPLIT_RATIO = 0.15;
const MAX_SPLIT_RATIO = 0.85;

function normalizePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readSnapshotVersion(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const normalized = Math.trunc(value);
  return normalized >= 0 ? normalized : null;
}

function normalizeTabViewState(value: unknown): TabViewState {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_TAB_VIEW_STATE };
  }
  const candidate = value as Partial<TabViewState>;
  return {
    sortBy:
      typeof candidate.sortBy === "string" && candidate.sortBy.trim().length > 0
        ? candidate.sortBy.trim()
        : DEFAULT_TAB_VIEW_STATE.sortBy,
    sortAsc:
      typeof candidate.sortAsc === "boolean"
        ? candidate.sortAsc
        : DEFAULT_TAB_VIEW_STATE.sortAsc,
    filterText:
      typeof candidate.filterText === "string"
        ? candidate.filterText
        : DEFAULT_TAB_VIEW_STATE.filterText,
  };
}

function normalizeTabViewStateMap(
  value: unknown,
): Record<string, TabViewState> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, TabViewState> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const path = normalizePath(key);
    if (path) result[path] = normalizeTabViewState(entry);
  }
  return result;
}

function createUniqueTabId(
  requested: unknown,
  seen: Set<string>,
  sequence: { value: number },
): string {
  const normalized = normalizeId(requested);
  if (normalized && !seen.has(normalized)) {
    seen.add(normalized);
    return normalized;
  }

  let generated: string;
  do {
    sequence.value += 1;
    generated = `tab-${sequence.value}`;
  } while (seen.has(generated));
  seen.add(generated);
  return generated;
}

function defaultPresentation(
  path: string,
  options?: WorkspaceNormalizationOptions,
): ListerPresentationState {
  return (
    options?.createTabPresentation?.(path) ??
    createDefaultListerPresentationState()
  );
}

function normalizeSerializedTabs(
  value: unknown,
  options?: WorkspaceNormalizationOptions,
  seen = new Set<string>(),
  sequence = { value: 0 },
): SerializedDirectoryTab[] {
  if (!Array.isArray(value)) return [];
  const tabs: SerializedDirectoryTab[] = [];

  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const candidate = entry as Partial<SerializedDirectoryTab>;
    const path = normalizePath(candidate.path);
    if (!path) continue;
    tabs.push({
      id: createUniqueTabId(candidate.id, seen, sequence),
      path,
      presentation: normalizeListerPresentationState(
        candidate.presentation,
        defaultPresentation(path, options),
      ),
      explorerSourceId: normalizeExplorerSourceId(candidate.explorerSourceId),
    });
  }
  return tabs;
}

function normalizeSplitWorkspace(
  value: unknown,
  primaryTabs: SerializedDirectoryTab[],
  options?: WorkspaceNormalizationOptions,
): SerializedSplitWorkspace | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (
    candidate.orientation !== "vertical" &&
    candidate.orientation !== "horizontal"
  ) {
    return null;
  }

  const seen = new Set(primaryTabs.map((tab) => tab.id));
  const sequence = { value: 0 };
  const tabs = normalizeSerializedTabs(
    candidate.tabs,
    options,
    seen,
    sequence,
  );
  if (tabs.length === 0) return null;

  const requestedActiveId = normalizeId(candidate.activeTabId);
  const activeTabId =
    requestedActiveId && tabs.some((tab) => tab.id === requestedActiveId)
      ? requestedActiveId
      : tabs[0]!.id;
  const ratio =
    typeof candidate.splitRatio === "number" &&
    Number.isFinite(candidate.splitRatio)
      ? candidate.splitRatio
      : 0.5;

  return {
    orientation: candidate.orientation,
    splitRatio: Math.min(MAX_SPLIT_RATIO, Math.max(MIN_SPLIT_RATIO, ratio)),
    focusedPane:
      candidate.focusedPane === "secondary" ? "secondary" : "primary",
    tabs,
    activeTabId,
  };
}

function normalizeLegacyTabs(
  candidate: Record<string, unknown>,
  options?: WorkspaceNormalizationOptions,
): SerializedDirectoryTab[] {
  const seenPaths = new Set<string>();
  const paths = Array.isArray(candidate.openPaths)
    ? candidate.openPaths.map(normalizePath).filter((path): path is string => {
        if (!path || seenPaths.has(path)) return false;
        seenPaths.add(path);
        return true;
      })
    : [];
  const legacyViewState = normalizeTabViewStateMap(candidate.tabViewState);

  return paths.map((path, index) => {
    const seed = defaultPresentation(path, options);
    const legacy = legacyViewState[path];
    return {
      id: `tab-${index + 1}`,
      path,
      presentation: normalizeListerPresentationState(
        legacy
          ? {
              ...seed,
              sortBy: legacy.sortBy,
              sortAsc: legacy.sortAsc,
              filterText: legacy.filterText,
            }
          : seed,
        seed,
      ),
      explorerSourceId: null,
    };
  });
}

function migrateThroughV4(
  value: Record<string, unknown>,
  initialVersion: number,
): Record<string, unknown> {
  let migrated = { ...value };
  let version = initialVersion;
  if (version < 1) {
    migrated = { ...migrated, version: 1 };
    version = 1;
  }
  if (version < 2) {
    migrated = { ...migrated, version: 2 };
    version = 2;
  }
  if (version < 3) {
    migrated = {
      ...migrated,
      version: 3,
      favorites: migrated.favorites ?? [],
      recentLocations: migrated.recentLocations ?? [],
    };
    version = 3;
  }
  if (version < 4) {
    migrated = {
      ...migrated,
      version: 4,
      libraries: migrated.libraries ?? [],
      hiddenLibraryIds: migrated.hiddenLibraryIds ?? [],
    };
  }
  return migrated;
}

export function createDefaultWorkspaceSnapshot(): WorkspaceSnapshot {
  return {
    version: WORKSPACE_STATE_VERSION,
    tabs: [],
    activeTabId: null,
    selectedPath: null,
    favorites: [],
    recentLocations: [],
    libraries: [],
    hiddenLibraryIds: [],
    libraryPanel: { enabled: false, selectedId: null },
    split: null,
    tabGroups: [],
  };
}

export function normalizeWorkspaceSnapshot(
  value: unknown,
  options?: WorkspaceNormalizationOptions,
): WorkspaceSnapshot {
  const fallback = createDefaultWorkspaceSnapshot();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const raw = value as Record<string, unknown>;
  const initialVersion = readSnapshotVersion(raw.version) ?? 0;
  if (initialVersion > WORKSPACE_STATE_VERSION) return fallback;

  const candidate =
    initialVersion < 5 ? migrateThroughV4(raw, initialVersion) : raw;
  const tabs =
    initialVersion < 5
      ? normalizeLegacyTabs(candidate, options)
      : normalizeSerializedTabs(candidate.tabs, options);

  const requestedActiveId =
    initialVersion < 5
      ? (() => {
          const activePath = normalizePath(candidate.activePath);
          return tabs.find((tab) => tab.path === activePath)?.id ?? null;
        })()
      : normalizeId(candidate.activeTabId);
  const activeTabId =
    requestedActiveId && tabs.some((tab) => tab.id === requestedActiveId)
      ? requestedActiveId
      : (tabs[0]?.id ?? null);
  const activePath = tabs.find((tab) => tab.id === activeTabId)?.path ?? null;
  const selectedPath = normalizePath(candidate.selectedPath) ?? activePath;
  const hiddenLibraryIds = normalizeHiddenLibraryIds(candidate.hiddenLibraryIds);
  const panel = candidate.libraryPanel as Partial<WorkspaceSnapshot["libraryPanel"]> | null;
  const selectedId = normalizeId(panel?.selectedId);

  return {
    version: WORKSPACE_STATE_VERSION,
    tabs,
    activeTabId,
    selectedPath,
    favorites: normalizeFavorites(candidate.favorites),
    recentLocations: normalizeRecentLocations(candidate.recentLocations),
    libraries: normalizeLibraries(candidate.libraries),
    hiddenLibraryIds,
    // Platform IDs may not be discoverable until the Explorer catalog loads.
    libraryPanel: {
      enabled: panel?.enabled === true,
      selectedId: selectedId && !hiddenLibraryIds.includes(selectedId) ? selectedId : null,
    },
    split:
      initialVersion < 6
        ? null
        : normalizeSplitWorkspace(candidate.split, tabs, options),
    tabGroups: normalizeSavedTabGroups(candidate.tabGroups, options),
  };
}
