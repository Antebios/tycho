import { normalizeComparisonLibrary, type SavedComparison } from "./comparisonLibrary";
import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  type WorkspaceSnapshot,
} from "./workspaceStoreHelpers";
import {
  createDefaultSettingsSnapshot,
  getViewModeForPath,
  normalizeSettingsSnapshot,
  type SettingsSnapshot,
} from "./settingsStoreHelpers";
import { createDefaultListerPresentationState } from "./listerPresentationHelpers";
import type { ProductIconId } from "./productIconIds";

/** Curated accent colors offered in the profile appearance picker (§4). */
export const PROFILE_ACCENT_COLORS = [
  "#4f8cff",
  "#3fb27f",
  "#e0a63a",
  "#e05c5c",
  "#a463e0",
  "#3ac0c0",
  "#e0729e",
  "#8a8f98",
] as const;

/** Curated icon glyphs (product icon IDs) for profile identification. */
export const PROFILE_ICONS = [
  "person",
  "briefcase",
  "code",
  "beaker",
  "symbol-color",
  "rocket",
  "home",
  "star-full",
] as const satisfies readonly ProductIconId[];

/**
 * Profile icons persisted before the icon-theme migration were Material
 * Symbols ligature names; map them so an existing profile keeps its glyph.
 */
const LEGACY_PROFILE_ICONS: Record<string, ProductIconId> = {
  person: "person",
  work: "briefcase",
  code: "code",
  science: "beaker",
  palette: "symbol-color",
  rocket_launch: "rocket",
  home: "home",
  star: "star-full",
};

export const DEFAULT_PROFILE_ACCENT_COLOR: string = PROFILE_ACCENT_COLORS[0];
export const DEFAULT_PROFILE_ICON: ProductIconId = PROFILE_ICONS[0];
export const DEFAULT_WORKSPACE_PROFILE_NAME = "Default";

export interface WorkspaceProfile {
  comparisonLibrary?: SavedComparison[];
  name: string;
  snapshot: WorkspaceSnapshot;
  updatedAt: string;
  accentColor: string;
  icon: ProductIconId;
  settingsSnapshot: SettingsSnapshot;
}

export interface WorkspaceProfilesState {
  profiles: Record<string, WorkspaceProfile>;
  /** Name of the profile currently considered "active" (last saved/loaded/switched to). */
  activeProfileName: string | null;
}

/** Persist Library edits without implicitly saving the profile's live tabs. */
export function withWorkspaceLibraries(
  profile: WorkspaceProfile,
  { libraries, hiddenLibraryIds, libraryPanel }: WorkspaceSnapshot,
  updatedAt: string,
): WorkspaceProfile {
  return {
    ...profile,
    updatedAt,
    snapshot: { ...profile.snapshot, libraries, hiddenLibraryIds, libraryPanel },
  };
}

function normalizeWorkspaceForSettings(
  value: unknown,
  settings: SettingsSnapshot,
): WorkspaceSnapshot {
  return normalizeWorkspaceSnapshot(value, {
    createTabPresentation: (path) =>
      createDefaultListerPresentationState({
        viewMode: getViewModeForPath(settings, path),
        itemSeparation: settings.newTabItemSeparation,
        columns: settings.fileListColumns,
      }),
  });
}

export function normalizeProfileName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeUpdatedAt(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeAccentColor(value: unknown): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : DEFAULT_PROFILE_ACCENT_COLOR;
}

function normalizeIcon(value: unknown): ProductIconId {
  if (typeof value !== "string") {
    return DEFAULT_PROFILE_ICON;
  }
  const trimmed = value.trim();
  if ((PROFILE_ICONS as readonly string[]).includes(trimmed)) {
    return trimmed as ProductIconId;
  }
  return LEGACY_PROFILE_ICONS[trimmed] ?? DEFAULT_PROFILE_ICON;
}

export function createDefaultWorkspaceProfilesState(): WorkspaceProfilesState {
  return { profiles: {}, activeProfileName: null };
}

export function ensureDefaultWorkspaceProfile(
  state: WorkspaceProfilesState,
  snapshot: WorkspaceSnapshot = createDefaultWorkspaceSnapshot(),
  settingsSnapshot: SettingsSnapshot = createDefaultSettingsSnapshot(),
  updatedAt = "",
): WorkspaceProfilesState {
  if (Object.keys(state.profiles).length > 0) {
    return state;
  }

  const withDefault = upsertWorkspaceProfile(
    state,
    DEFAULT_WORKSPACE_PROFILE_NAME,
    snapshot,
    updatedAt,
    undefined,
    settingsSnapshot,
  );
  return setActiveProfileName(withDefault, DEFAULT_WORKSPACE_PROFILE_NAME);
}

export function normalizeWorkspaceProfilesState(
  value: unknown,
  legacySettings: SettingsSnapshot = createDefaultSettingsSnapshot(),
): WorkspaceProfilesState {
  if (!value || typeof value !== "object") {
    return createDefaultWorkspaceProfilesState();
  }

  const candidate = value as Partial<WorkspaceProfilesState>;
  const rawProfiles = candidate.profiles;
  if (
    !rawProfiles ||
    typeof rawProfiles !== "object" ||
    Array.isArray(rawProfiles)
  ) {
    return createDefaultWorkspaceProfilesState();
  }

  const profiles: Record<string, WorkspaceProfile> = {};
  for (const [rawName, rawProfile] of Object.entries(
    rawProfiles as Record<string, unknown>,
  )) {
    const name = normalizeProfileName(rawName);
    if (!name || !rawProfile || typeof rawProfile !== "object") {
      continue;
    }

    const candidateProfile = rawProfile as Partial<WorkspaceProfile>;
    const settingsSnapshot = normalizeSettingsSnapshot(
      candidateProfile.settingsSnapshot ?? legacySettings,
    );
    const snapshot = normalizeWorkspaceForSettings(
      candidateProfile.snapshot ?? createDefaultWorkspaceSnapshot(),
      settingsSnapshot,
    );

    profiles[name] = {
      name,
      comparisonLibrary: normalizeComparisonLibrary(candidateProfile.comparisonLibrary),
      snapshot,
      updatedAt: normalizeUpdatedAt(candidateProfile.updatedAt),
      accentColor: normalizeAccentColor(candidateProfile.accentColor),
      icon: normalizeIcon(candidateProfile.icon),
      settingsSnapshot,
    };
  }

  const activeProfileName = normalizeProfileName(candidate.activeProfileName);
  return {
    profiles,
    activeProfileName:
      activeProfileName && profiles[activeProfileName]
        ? activeProfileName
        : null,
  };
}

export function upsertWorkspaceProfile(
  state: WorkspaceProfilesState,
  name: string,
  snapshot: WorkspaceSnapshot,
  updatedAt: string,
  appearance?: { accentColor?: string; icon?: string },
  settingsSnapshot?: SettingsSnapshot,
): WorkspaceProfilesState {
  const normalizedName = normalizeProfileName(name);
  if (!normalizedName) {
    return state;
  }

  const existing = state.profiles[normalizedName];
  const normalizedSettings = normalizeSettingsSnapshot(
    settingsSnapshot ??
      existing?.settingsSnapshot ??
      createDefaultSettingsSnapshot(),
  );

  return {
    ...state,
    profiles: {
      ...state.profiles,
      [normalizedName]: {
        name: normalizedName,
        comparisonLibrary: existing?.comparisonLibrary ?? [],
        snapshot: normalizeWorkspaceForSettings(snapshot, normalizedSettings),
        updatedAt: normalizeUpdatedAt(updatedAt),
        accentColor: normalizeAccentColor(
          appearance?.accentColor ?? existing?.accentColor,
        ),
        icon: normalizeIcon(appearance?.icon ?? existing?.icon),
        settingsSnapshot: normalizedSettings,
      },
    },
  };
}

export function removeWorkspaceProfile(
  state: WorkspaceProfilesState,
  name: string,
): WorkspaceProfilesState {
  const normalizedName = normalizeProfileName(name);
  if (!normalizedName || !state.profiles[normalizedName]) {
    return state;
  }

  const nextProfiles = { ...state.profiles };
  delete nextProfiles[normalizedName];

  return {
    profiles: nextProfiles,
    activeProfileName:
      state.activeProfileName === normalizedName ? null : state.activeProfileName,
  };
}

/**
 * Renames a profile in place, preserving its snapshot/appearance/updatedAt.
 * Fails (returns the input state unchanged) if the source doesn't exist,
 * the new name is invalid, or a profile already exists under the new name.
 */
export function renameWorkspaceProfile(
  state: WorkspaceProfilesState,
  oldName: string,
  newName: string,
): WorkspaceProfilesState {
  const normalizedOld = normalizeProfileName(oldName);
  const normalizedNew = normalizeProfileName(newName);
  const existing = normalizedOld ? state.profiles[normalizedOld] : undefined;

  if (
    !normalizedOld ||
    !normalizedNew ||
    !existing ||
    (normalizedNew !== normalizedOld && state.profiles[normalizedNew])
  ) {
    return state;
  }

  if (normalizedNew === normalizedOld) {
    return state;
  }

  const nextProfiles = { ...state.profiles };
  delete nextProfiles[normalizedOld];
  nextProfiles[normalizedNew] = { ...existing, name: normalizedNew };

  return {
    profiles: nextProfiles,
    activeProfileName:
      state.activeProfileName === normalizedOld
        ? normalizedNew
        : state.activeProfileName,
  };
}

/**
 * Duplicates an existing profile under a new name (deep-copies its
 * snapshot). Fails if the source doesn't exist, the new name is invalid,
 * or a profile already exists under the new name.
 */
export function duplicateWorkspaceProfile(
  state: WorkspaceProfilesState,
  sourceName: string,
  newName: string,
  updatedAt: string,
): WorkspaceProfilesState {
  const normalizedSource = normalizeProfileName(sourceName);
  const normalizedNew = normalizeProfileName(newName);
  const source = normalizedSource ? state.profiles[normalizedSource] : undefined;

  if (
    !normalizedSource ||
    !normalizedNew ||
    !source ||
    state.profiles[normalizedNew]
  ) {
    return state;
  }

  return {
    ...state,
    profiles: {
      ...state.profiles,
      [normalizedNew]: {
        name: normalizedNew,
        snapshot: JSON.parse(JSON.stringify(source.snapshot)),
        updatedAt,
        accentColor: source.accentColor,
        icon: source.icon,
        settingsSnapshot: JSON.parse(JSON.stringify(source.settingsSnapshot)),
      },
    },
  };
}

export function setActiveProfileName(
  state: WorkspaceProfilesState,
  name: string | null,
): WorkspaceProfilesState {
  const normalizedName = name ? normalizeProfileName(name) : null;
  if (normalizedName && !state.profiles[normalizedName]) {
    return state;
  }
  return { ...state, activeProfileName: normalizedName };
}

export function setProfileAppearance(
  state: WorkspaceProfilesState,
  name: string,
  appearance: { accentColor?: string; icon?: string },
): WorkspaceProfilesState {
  const normalizedName = normalizeProfileName(name);
  const existing = normalizedName ? state.profiles[normalizedName] : undefined;
  if (!normalizedName || !existing) {
    return state;
  }

  return {
    ...state,
    profiles: {
      ...state.profiles,
      [normalizedName]: {
        ...existing,
        accentColor: normalizeAccentColor(
          appearance.accentColor ?? existing.accentColor,
        ),
        icon: normalizeIcon(appearance.icon ?? existing.icon),
      },
    },
  };
}

export function setProfileSettings(
  state: WorkspaceProfilesState,
  name: string,
  settingsSnapshot: SettingsSnapshot,
): WorkspaceProfilesState {
  const normalizedName = normalizeProfileName(name);
  const existing = normalizedName ? state.profiles[normalizedName] : undefined;
  if (!normalizedName || !existing) return state;
  return {
    ...state,
    profiles: {
      ...state.profiles,
      [normalizedName]: {
        ...existing,
        settingsSnapshot: normalizeSettingsSnapshot(settingsSnapshot),
      },
    },
  };
}

export function getWorkspaceProfileNames(
  state: WorkspaceProfilesState,
): string[] {
  return Object.keys(state.profiles).sort((left, right) =>
    left.localeCompare(right),
  );
}

/** Serializes a single profile to a shareable JSON string (§4 export). */
export function serializeProfileForExport(profile: WorkspaceProfile): string {
  return JSON.stringify(
    {
      formatVersion: 2,
      name: profile.name,
      snapshot: profile.snapshot,
      accentColor: profile.accentColor,
      icon: profile.icon,
      settingsSnapshot: profile.settingsSnapshot,
    },
    null,
    2,
  );
}

/**
 * Parses a previously-exported profile JSON string. Returns `null` if the
 * JSON is malformed or missing required fields; tolerant of unknown/missing
 * optional fields (falls back to defaults), mirroring
 * `normalizeWorkspaceProfilesState`'s general tolerance for legacy/foreign
 * data.
 */
export function parseImportedProfile(
  json: string,
  legacySettings: SettingsSnapshot = createDefaultSettingsSnapshot(),
): {
  name: string;
  snapshot: WorkspaceSnapshot;
  accentColor: string;
  icon: ProductIconId;
  settingsSnapshot: SettingsSnapshot;
} | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") {
    return null;
  }

  const candidate = parsed as Record<string, unknown>;
  const name = normalizeProfileName(candidate.name);
  if (!name || !candidate.snapshot) {
    return null;
  }

  const settingsSnapshot = normalizeSettingsSnapshot(
    candidate.settingsSnapshot ?? legacySettings,
  );

  return {
    name,
    snapshot: normalizeWorkspaceForSettings(
      candidate.snapshot,
      settingsSnapshot,
    ),
    accentColor: normalizeAccentColor(candidate.accentColor),
    icon: normalizeIcon(candidate.icon),
    settingsSnapshot,
  };
}
