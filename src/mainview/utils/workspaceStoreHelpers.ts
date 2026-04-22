export interface WorkspaceSnapshot {
  version: number;
  openPaths: string[];
  activePath: string | null;
  selectedPath: string | null;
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

  const version =
    typeof candidate.version === "number" && Number.isFinite(candidate.version)
      ? candidate.version
      : WORKSPACE_STATE_VERSION;

  return {
    version,
    openPaths,
    activePath,
    selectedPath,
  };
}
