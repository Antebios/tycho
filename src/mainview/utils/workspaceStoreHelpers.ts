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

function normalizeTabViewState(value: unknown): TabViewState {
  if (!value || typeof value !== "object") {
    return { ...DEFAULT_TAB_VIEW_STATE };
  }

  const candidate = value as Partial<TabViewState>;
  const sortBy =
    typeof candidate.sortBy === "string" && candidate.sortBy.trim().length > 0
      ? candidate.sortBy.trim()
      : DEFAULT_TAB_VIEW_STATE.sortBy;
  const sortAsc =
    typeof candidate.sortAsc === "boolean"
      ? candidate.sortAsc
      : DEFAULT_TAB_VIEW_STATE.sortAsc;
  const filterText =
    typeof candidate.filterText === "string"
      ? candidate.filterText
      : DEFAULT_TAB_VIEW_STATE.filterText;

  return { sortBy, sortAsc, filterText };
}

function normalizeTabViewStateMap(
  value: unknown,
): Record<string, TabViewState> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const result: Record<string, TabViewState> = {};
  for (const [key, entry] of Object.entries(
    value as Record<string, unknown>,
  )) {
    const trimmedKey = key.trim();
    if (trimmedKey.length > 0) {
      result[trimmedKey] = normalizeTabViewState(entry);
    }
  }
  return result;
}

export interface WorkspaceSnapshot {
  version: number;
  openPaths: string[];
  activePath: string | null;
  selectedPath: string | null;
  tabViewState: Record<string, TabViewState>;
}

export const WORKSPACE_STATE_VERSION = 1;

function normalizePath(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function createDefaultWorkspaceSnapshot(): WorkspaceSnapshot {
  return {
    version: WORKSPACE_STATE_VERSION,
    openPaths: [],
    activePath: null,
    selectedPath: null,
    tabViewState: {},
  };
}

export function normalizeWorkspaceSnapshot(value: unknown): WorkspaceSnapshot {
  const fallback = createDefaultWorkspaceSnapshot();
  if (!value || typeof value !== "object") {
    return fallback;
  }

  const candidate = value as Partial<WorkspaceSnapshot>;
  const seen = new Set<string>();
  const openPaths = Array.isArray(candidate.openPaths)
    ? candidate.openPaths
        .map((entry) => normalizePath(entry))
        .filter((entry): entry is string => {
          if (!entry || seen.has(entry)) {
            return false;
          }
          seen.add(entry);
          return true;
        })
    : [];

  let activePath = normalizePath(candidate.activePath);
  if (activePath && !openPaths.includes(activePath)) {
    activePath = openPaths[0] ?? null;
  }
  if (!activePath) {
    activePath = openPaths[0] ?? null;
  }

  let selectedPath = normalizePath(candidate.selectedPath);
  if (!selectedPath) {
    selectedPath = activePath;
  }

  const tabViewState = normalizeTabViewStateMap(candidate.tabViewState);

  const version =
    typeof candidate.version === "number" && Number.isFinite(candidate.version)
      ? candidate.version
      : WORKSPACE_STATE_VERSION;

  return {
    version,
    openPaths,
    activePath,
    selectedPath,
    tabViewState,
  };
}
