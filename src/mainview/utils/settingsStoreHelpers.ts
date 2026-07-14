export type DensityPreset = "compact" | "comfortable" | "spacious";
export type ViewMode = "list" | "tree" | "icon" | "grid";

export const DEFAULT_DENSITY: DensityPreset = "compact";
export const DEFAULT_VIEW_MODE: ViewMode = "list";

export interface SettingsSnapshot {
  version: number;
  density: DensityPreset;
  /** Per-directory-tab view mode, keyed by directory path (mirrors workspaceStore.tabViewState). */
  viewModeByPath: Record<string, ViewMode>;
}

export const SETTINGS_STATE_VERSION = 1;

function isDensityPreset(value: unknown): value is DensityPreset {
  return value === "compact" || value === "comfortable" || value === "spacious";
}

function isViewMode(value: unknown): value is ViewMode {
  return (
    value === "list" ||
    value === "tree" ||
    value === "icon" ||
    value === "grid"
  );
}

function normalizeViewModeByPath(value: unknown): Record<string, ViewMode> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const result: Record<string, ViewMode> = {};
  for (const [key, entry] of Object.entries(
    value as Record<string, unknown>,
  )) {
    const trimmedKey = key.trim();
    if (trimmedKey.length > 0 && isViewMode(entry)) {
      result[trimmedKey] = entry;
    }
  }
  return result;
}

export function createDefaultSettingsSnapshot(): SettingsSnapshot {
  return {
    version: SETTINGS_STATE_VERSION,
    density: DEFAULT_DENSITY,
    viewModeByPath: {},
  };
}

/**
 * Normalizes an arbitrary (e.g. deserialized localStorage) value into a valid
 * SettingsSnapshot, falling back to defaults for any invalid/missing field.
 * Follows the same defensive-normalization convention as
 * workspaceStoreHelpers.normalizeWorkspaceSnapshot.
 */
export function normalizeSettingsSnapshot(value: unknown): SettingsSnapshot {
  const fallback = createDefaultSettingsSnapshot();
  if (!value || typeof value !== "object") {
    return fallback;
  }

  const candidate = value as Partial<SettingsSnapshot>;
  const density = isDensityPreset(candidate.density)
    ? candidate.density
    : fallback.density;
  const viewModeByPath = normalizeViewModeByPath(candidate.viewModeByPath);

  return {
    version: SETTINGS_STATE_VERSION,
    density,
    viewModeByPath,
  };
}

export function setViewModeForPath(
  snapshot: SettingsSnapshot,
  path: string,
  mode: ViewMode,
): SettingsSnapshot {
  return {
    ...snapshot,
    viewModeByPath: { ...snapshot.viewModeByPath, [path]: mode },
  };
}

export function getViewModeForPath(
  snapshot: SettingsSnapshot,
  path: string | null,
): ViewMode {
  if (!path) return DEFAULT_VIEW_MODE;
  return snapshot.viewModeByPath[path] ?? DEFAULT_VIEW_MODE;
}
