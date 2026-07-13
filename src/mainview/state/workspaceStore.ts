import { createStore } from "solid-js/store";
import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  type TabViewState,
  type WorkspaceSnapshot,
} from "../utils/workspaceStoreHelpers";
import {
  createDefaultWorkspaceProfilesState,
  getWorkspaceProfileNames,
  normalizeProfileName,
  normalizeWorkspaceProfilesState,
  removeWorkspaceProfile,
  upsertWorkspaceProfile,
  type WorkspaceProfilesState,
} from "../utils/workspaceProfilesHelpers";

const STORAGE_KEY = "tycho:workspace-state";
const PROFILES_STORAGE_KEY = "tycho:workspace-profiles";

function readStoredWorkspaceState(): WorkspaceSnapshot {
  if (typeof localStorage === "undefined") {
    return createDefaultWorkspaceSnapshot();
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createDefaultWorkspaceSnapshot();
  }

  try {
    return normalizeWorkspaceSnapshot(JSON.parse(raw));
  } catch {
    return createDefaultWorkspaceSnapshot();
  }
}

function readStoredWorkspaceProfilesState(): WorkspaceProfilesState {
  if (typeof localStorage === "undefined") {
    return createDefaultWorkspaceProfilesState();
  }

  const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
  if (!raw) {
    return createDefaultWorkspaceProfilesState();
  }

  try {
    return normalizeWorkspaceProfilesState(JSON.parse(raw));
  } catch {
    return createDefaultWorkspaceProfilesState();
  }
}

const [state, setState] = createStore<WorkspaceSnapshot>(
  readStoredWorkspaceState(),
);
const [profilesState, setProfilesState] = createStore<WorkspaceProfilesState>(
  readStoredWorkspaceProfilesState(),
);

function persist() {
  if (typeof localStorage === "undefined") {
    return;
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function persistProfiles() {
  if (typeof localStorage === "undefined") {
    return;
  }

  localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profilesState));
}

function currentTimestamp(): string {
  return new Date().toISOString();
}

export const workspaceStore = {
  state,
  profilesState,

  setSnapshot(snapshot: WorkspaceSnapshot) {
    const normalized = normalizeWorkspaceSnapshot(snapshot);
    setState(normalized);
    persist();
    return normalized;
  },

  setTabs(openPaths: string[], activePath: string | null) {
    const normalized = normalizeWorkspaceSnapshot({
      ...state,
      openPaths,
      activePath,
      selectedPath: state.selectedPath,
    });

    // Preserve the existing tabViewState reference to avoid spurious reactive updates
    setState({ ...normalized, tabViewState: state.tabViewState });
    persist();
  },

  setSelectedPath(selectedPath: string | null) {
    const normalized = normalizeWorkspaceSnapshot({
      ...state,
      selectedPath,
    });

    // Preserve the existing tabViewState reference to avoid spurious reactive updates
    setState({ ...normalized, tabViewState: state.tabViewState });
    persist();
  },

  setTabViewState(path: string, tabState: TabViewState) {
    const tabViewState = { ...state.tabViewState, [path]: tabState };
    setState("tabViewState", tabViewState);
    persist();
  },

  listProfiles() {
    return getWorkspaceProfileNames({
      profiles: { ...profilesState.profiles },
    });
  },

  saveProfile(name: string) {
    const normalizedName = normalizeProfileName(name);
    if (!normalizedName) {
      return null;
    }

    const nextProfiles = upsertWorkspaceProfile(
      { profiles: { ...profilesState.profiles } },
      normalizedName,
      normalizeWorkspaceSnapshot(state),
      currentTimestamp(),
    );
    setProfilesState(nextProfiles);
    persistProfiles();
    return normalizedName;
  },

  loadProfile(name: string) {
    const normalizedName = normalizeProfileName(name);
    if (!normalizedName) {
      return null;
    }

    const profile = profilesState.profiles[normalizedName];
    if (!profile) {
      return null;
    }

    return workspaceStore.setSnapshot(profile.snapshot);
  },

  deleteProfile(name: string) {
    const normalizedName = normalizeProfileName(name);
    if (!normalizedName || !profilesState.profiles[normalizedName]) {
      return false;
    }

    const nextProfiles = removeWorkspaceProfile(
      { profiles: { ...profilesState.profiles } },
      normalizedName,
    );
    setProfilesState(nextProfiles);
    persistProfiles();
    return true;
  },
};
