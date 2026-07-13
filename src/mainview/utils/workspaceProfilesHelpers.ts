import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  type WorkspaceSnapshot,
} from "./workspaceStoreHelpers";

export interface WorkspaceProfile {
  name: string;
  snapshot: WorkspaceSnapshot;
  updatedAt: string;
}

export interface WorkspaceProfilesState {
  profiles: Record<string, WorkspaceProfile>;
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

export function createDefaultWorkspaceProfilesState(): WorkspaceProfilesState {
  return { profiles: {} };
}

export function normalizeWorkspaceProfilesState(
  value: unknown,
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
    const snapshot = normalizeWorkspaceSnapshot(
      candidateProfile.snapshot ?? createDefaultWorkspaceSnapshot(),
    );

    profiles[name] = {
      name,
      snapshot,
      updatedAt: normalizeUpdatedAt(candidateProfile.updatedAt),
    };
  }

  return { profiles };
}

export function upsertWorkspaceProfile(
  state: WorkspaceProfilesState,
  name: string,
  snapshot: WorkspaceSnapshot,
  updatedAt: string,
): WorkspaceProfilesState {
  const normalizedName = normalizeProfileName(name);
  if (!normalizedName) {
    return state;
  }

  return {
    profiles: {
      ...state.profiles,
      [normalizedName]: {
        name: normalizedName,
        snapshot: normalizeWorkspaceSnapshot(snapshot),
        updatedAt: normalizeUpdatedAt(updatedAt),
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
  return { profiles: nextProfiles };
}

export function getWorkspaceProfileNames(
  state: WorkspaceProfilesState,
): string[] {
  return Object.keys(state.profiles).sort((left, right) =>
    left.localeCompare(right),
  );
}
