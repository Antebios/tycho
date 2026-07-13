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

export const WORKSPACE_STATE_VERSION = 2;

function normalizePath(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readSnapshotVersion(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  const normalized = Math.trunc(value);
  if (normalized < 0) {
    return null;
  }

  return normalized;
}

function migrateLegacySnapshotV0(candidate: Record<string, unknown>) {
  return {
    ...candidate,
    version: 1,
  };
}

function migrateSnapshotV1ToV2(candidate: Record<string, unknown>) {
  return {
    ...candidate,
    version: 2,
  };
}

function migrateSnapshotToCurrentVersion(
  value: Record<string, unknown>,
): Record<string, unknown> | null {
  const initialVersion = readSnapshotVersion(value.version) ?? 0;
  if (initialVersion > WORKSPACE_STATE_VERSION) {
    return null;
  }

  let migrated = { ...value };
  let version = initialVersion;

  if (version < 1) {
    migrated = migrateLegacySnapshotV0(migrated);
    version = 1;
  }

  if (version < 2) {
    migrated = migrateSnapshotV1ToV2(migrated);
  }

  return migrated;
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

  const migrated = migrateSnapshotToCurrentVersion(
    value as Record<string, unknown>,
  );
  if (!migrated) {
    return fallback;
  }

  const candidate = migrated as Partial<WorkspaceSnapshot>;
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

  return {
    version: WORKSPACE_STATE_VERSION,
    openPaths,
    activePath,
    selectedPath,
    tabViewState,
  };
}
