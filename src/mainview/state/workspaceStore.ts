import { createSignal } from "solid-js";
import { compareCraftWorkspace } from "./compareCraftWorkspace";
import { createStore } from "solid-js/store";
import type { ComparisonFamily } from "../utils/comparisonActions";
import { normalizeComparisonLibrary, type SavedComparison } from "../utils/comparisonLibrary";
import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  type SerializedDirectoryTab,
  type SerializedSplitWorkspace,
  type WorkspaceSnapshot,
} from "../utils/workspaceStoreHelpers";
import {
  createDefaultWorkspaceProfilesState,
  duplicateWorkspaceProfile,
  ensureDefaultWorkspaceProfile,
  getWorkspaceProfileNames,
  normalizeProfileName,
  normalizeWorkspaceProfilesState,
  parseImportedProfile,
  removeWorkspaceProfile,
  renameWorkspaceProfile,
  serializeProfileForExport,
  setActiveProfileName,
  setProfileAppearance,
  setProfileSettings,
  upsertWorkspaceProfile,
  withWorkspaceLibraries,
  type WorkspaceProfile,
  type WorkspaceProfilesState,
} from "../utils/workspaceProfilesHelpers";
import {
  toggleFavorite,
  removeFavoriteById,
  setFavoriteHotkey,
  pushRecentLocation,
} from "../utils/explorerFavoritesHelpers";
import {
  addLibraryMembers,
  createLibrary,
  removeLibrary,
  removeLibraryMember,
  renameLibrary,
  toggleHiddenLibrary,
  type LibraryEntry,
  type LibrarySeed,
} from "../utils/explorerLibrariesHelpers";
import { createDefaultSettingsSnapshot } from "../utils/settingsStoreHelpers";
import { createDefaultListerPresentationState } from "../utils/listerPresentationHelpers";
import {
  deleteProfileFolderVisitHistory,
  moveProfileFolderVisitHistory,
  readProfileFolderVisitHistory,
  recordProfileFolderVisit,
} from "../utils/goToAnythingHelpers";
import { settingsStore } from "./settingsStore";
import {
  createSavedTabGroup,
  normalizeSavedTabGroups,
  removeSavedTab,
  removeSavedTabGroup,
  renameSavedTabGroup,
  type SavedTabGroup,
  type SavedTabSnapshot,
} from "../utils/tabGroupHelpers";

const STORAGE_KEY = "tycho:workspace-state";
const PROFILES_STORAGE_KEY = "tycho:workspace-profiles";

function normalizeWorkspaceWithCurrentSettings(value: unknown) {
  return normalizeWorkspaceSnapshot(value, {
    createTabPresentation: (path) =>
      createDefaultListerPresentationState({
        viewMode: settingsStore.getViewModeForPath(path),
        itemSeparation: settingsStore.state.newTabItemSeparation,
        columns: settingsStore.state.fileListColumns,
      }),
  });
}

function readStoredWorkspaceState(): WorkspaceSnapshot {
  if (typeof localStorage === "undefined") {
    return createDefaultWorkspaceSnapshot();
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createDefaultWorkspaceSnapshot();
  }

  try {
    return normalizeWorkspaceWithCurrentSettings(JSON.parse(raw));
  } catch {
    return createDefaultWorkspaceSnapshot();
  }
}

function readStoredWorkspaceProfilesState(): WorkspaceProfilesState {
  const ensureDefault = (profilesState: WorkspaceProfilesState) =>
    ensureDefaultWorkspaceProfile(
      profilesState,
      normalizeWorkspaceWithCurrentSettings(state),
      settingsStore.snapshot(),
      currentTimestamp(),
    );

  if (typeof localStorage === "undefined") {
    return ensureDefault(createDefaultWorkspaceProfilesState());
  }

  const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
  if (!raw) {
    return ensureDefault(createDefaultWorkspaceProfilesState());
  }

  try {
    return ensureDefault(
      normalizeWorkspaceProfilesState(
        JSON.parse(raw),
        settingsStore.snapshot(),
      ),
    );
  } catch {
    return ensureDefault(createDefaultWorkspaceProfilesState());
  }
}

const [state, setState] = createStore<WorkspaceSnapshot>(
  readStoredWorkspaceState(),
);
const [profilesState, setProfilesState] = createStore<WorkspaceProfilesState>(
  readStoredWorkspaceProfilesState(),
);
// Session-only modes follow profile renames but never enter any serialized snapshot.
const [comparisonModes, setComparisonModes] = createSignal(new Map<string | null, ComparisonFamily>());

const startupProfile = profilesState.activeProfileName
  ? profilesState.profiles[profilesState.activeProfileName]
  : undefined;
if (startupProfile) {
  settingsStore.replaceSnapshot(startupProfile.settingsSnapshot);
}

// Persist the normalized form immediately so legacy profiles adopt the
// current settings snapshot exactly once rather than on every launch.
if (typeof localStorage !== "undefined") {
  localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profilesState));
}

let filterSave: ReturnType<typeof setTimeout> | undefined;

function persist() {
  clearTimeout(filterSave);
  filterSave = undefined;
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

function persistLibraries() {
  persist();
  const name = profilesState.activeProfileName;
  if (!name) return;
  const profile = profilesState.profiles[name];
  if (!profile) return;
  setProfilesState("profiles", name, withWorkspaceLibraries(profile, state, currentTimestamp()));
  persistProfiles();
}

function currentTimestamp(): string {
  return new Date().toISOString();
}

function createGroupId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    `tab-group-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function setTabGroups(tabGroups: SavedTabGroup[]) {
  const normalizedGroups = normalizeSavedTabGroups(tabGroups);
  setState("tabGroups", normalizedGroups);
  persist();

  const activeProfileName = profilesState.activeProfileName;
  const activeProfile = activeProfileName
    ? profilesState.profiles[activeProfileName]
    : undefined;
  if (!activeProfileName || !activeProfile) return;
  setProfilesState("profiles", activeProfileName, {
    ...activeProfile,
    snapshot: normalizeWorkspaceWithCurrentSettings({
      ...activeProfile.snapshot,
      tabGroups: normalizedGroups,
    }),
    updatedAt: currentTimestamp(),
  });
  persistProfiles();
}

export const workspaceStore = {
  state,
  profilesState,

  stageFilter(pane: "primary" | "secondary", tabId: string, text: string): boolean {
    const tabs = pane === "primary" ? state.tabs : state.split?.tabs;
    const index = tabs?.findIndex((tab) => tab.id === tabId) ?? -1;
    if (index < 0) return false;
    if (pane === "primary") setState("tabs", index, "presentation", "filterText", text);
    else setState("split", "tabs", index, "presentation", "filterText", text);
    clearTimeout(filterSave);
    filterSave = setTimeout(persist, 200);
    return true;
  },

  flushFilter() {
    if (filterSave !== undefined) persist();
  },

  setSnapshot(snapshot: WorkspaceSnapshot) {
    const normalized = normalizeWorkspaceWithCurrentSettings(snapshot);
    setState(normalized);
    persist();
    return normalized;
  },

  setTabs(tabs: SerializedDirectoryTab[], activeTabId: string | null) {
    const normalized = normalizeWorkspaceWithCurrentSettings({
      ...state,
      tabs,
      activeTabId,
      selectedPath: state.selectedPath,
    });
    setState(normalized);
    persist();
  },

  setSplit(split: SerializedSplitWorkspace | null) {
    const normalized = normalizeWorkspaceWithCurrentSettings({
      ...state,
      split,
    });
    setState(normalized);
    persist();
  },

  setSelectedPath(selectedPath: string | null) {
    const normalized = normalizeWorkspaceWithCurrentSettings({
      ...state,
      selectedPath,
    });
    setState(normalized);
    persist();
  },

  createTabGroup(
    name: string,
    tabs: SavedTabSnapshot[],
    activeTabIndex: number,
  ): SavedTabGroup | null {
    const timestamp = currentTimestamp();
    const group = createSavedTabGroup(state.tabGroups, {
      id: createGroupId(),
      name,
      tabs,
      activeTabIndex,
      timestamp,
    });
    if (!group) return null;
    setTabGroups([...state.tabGroups, group]);
    return group;
  },

  renameTabGroup(id: string, name: string): boolean {
    const next = renameSavedTabGroup(
      state.tabGroups,
      id,
      name,
      currentTimestamp(),
    );
    if (!next) return false;
    setTabGroups(next);
    return true;
  },

  removeTabGroup(id: string) {
    setTabGroups(removeSavedTabGroup(state.tabGroups, id));
  },

  removeTabFromGroup(groupId: string, tabIndex: number): boolean {
    const next = removeSavedTab(
      state.tabGroups,
      groupId,
      tabIndex,
      currentTimestamp(),
    );
    if (!next) return false;
    setTabGroups(next);
    return true;
  },

  refreshTabGroup(
    groupId: string,
    tabs: SavedTabSnapshot[],
    activeTabIndex: number,
  ): boolean {
    const normalized = normalizeSavedTabGroups([
      {
        ...(state.tabGroups.find((group) => group.id === groupId) ?? {}),
        tabs,
        activeTabIndex,
        updatedAt: currentTimestamp(),
      },
    ])[0];
    if (!normalized) return false;
    setTabGroups(
      state.tabGroups.map((group) =>
        group.id === groupId ? normalized : group,
      ),
    );
    return true;
  },

  toggleFavorite(path: string, label: string) {
    setState("favorites", toggleFavorite(state.favorites, path, label));
    persist();
  },

  removeFavorite(id: string) {
    setState("favorites", removeFavoriteById(state.favorites, id));
    persist();
  },

  /** Rejects reserved or duplicate hotkeys without changing the favorites. */
  setFavoriteHotkey(
    id: string,
    hotkey: string | null,
  ): { conflict: string | null; reserved: boolean } {
    const result = setFavoriteHotkey(state.favorites, id, hotkey);
    if (result.conflict) {
      return { conflict: result.conflict, reserved: false };
    }
    if (result.reserved) {
      return { conflict: null, reserved: true };
    }
    setState("favorites", result.favorites);
    persist();
    return { conflict: null, reserved: false };
  },

  recordRecentLocation(path: string) {
    setState(
      "recentLocations",
      pushRecentLocation(state.recentLocations, path),
    );
    recordProfileFolderVisit(
      profilesState.activeProfileName ?? "Default",
      path,
    );
    persist();
  },

  getFolderVisitHistory() {
    return readProfileFolderVisitHistory(
      profilesState.activeProfileName ?? "Default",
    );
  },

  selectLibrary(selectedId: string) {
    setState("libraryPanel", "selectedId", selectedId);
    persistLibraries();
  },

  /**
   * Creates a library. Returns the new entry, or `null` when the label was
   * blank or already taken (the caller surfaces the conflict).
   */
  createLibrary(label: string, members: string[] = []): LibraryEntry | null {
    const result = createLibrary(state.libraries, label, members);
    if (!result.entry) return null;
    setState("libraries", result.libraries);
    persistLibraries();
    return result.entry;
  },

  /** Returns false when another library already uses that label. */
  renameLibrary(id: string, label: string): boolean {
    const result = renameLibrary(state.libraries, id, label);
    if (result.conflict) return false;
    setState("libraries", result.libraries);
    persistLibraries();
    return true;
  },

  removeLibrary(id: string) {
    setState("libraries", removeLibrary(state.libraries, id));
    if (state.libraryPanel.selectedId === id) setState("libraryPanel", "selectedId", null);
    persistLibraries();
  },

  /**
   * Returns how many paths were actually added (duplicates are ignored).
   *
   * `seed` adopts a platform-discovered library that has never been edited:
   * the entry is created on the spot, pre-populated with the folder the
   * platform resolved, so the row keeps showing what it showed before.
   */
  addToLibrary(id: string, paths: string[], seed?: LibrarySeed): number {
    const result = addLibraryMembers(state.libraries, id, paths, seed);
    if (result.added === 0) return 0;
    setState("libraries", result.libraries);
    persistLibraries();
    return result.added;
  },

  removeFromLibrary(id: string, path: string, seed?: LibrarySeed) {
    const libraries = seed && !state.libraries.some((item) => item.id === id)
      ? [...state.libraries, { id, ...seed }]
      : state.libraries;
    setState("libraries", removeLibraryMember(libraries, id, path));
    persistLibraries();
  },

  /** Hides or restores a platform-discovered library row. */
  toggleHiddenLibrary(id: string) {
    setState(
      "hiddenLibraryIds",
      toggleHiddenLibrary(state.hiddenLibraryIds, id),
    );
    if (state.libraryPanel.selectedId === id) setState("libraryPanel", "selectedId", null);
    persistLibraries();
  },

  restoreHiddenLibraries() {
    setState("hiddenLibraryIds", []);
    persistLibraries();
  },

  listProfiles() {
    return getWorkspaceProfileNames({
      profiles: { ...profilesState.profiles },
      activeProfileName: profilesState.activeProfileName,
    });
  },

  /** Full profile records (name/appearance/updatedAt), sorted by name, for UI listing. */
  listProfileRecords(): WorkspaceProfile[] {
    return workspaceStore
      .listProfiles()
      .map((name) => profilesState.profiles[name])
      .filter((p): p is WorkspaceProfile => Boolean(p));
  },

  getActiveProfileName(): string | null {
    return profilesState.activeProfileName;
  },

  comparisonLibrary(): SavedComparison[] {
    const name = profilesState.activeProfileName;
    return (name && profilesState.profiles[name]?.comparisonLibrary) || [];
  },

  saveComparisonLibrary(entries: SavedComparison[]) {
    const name = profilesState.activeProfileName;
    if (!name || !profilesState.profiles[name]) throw new Error("Select a workspace profile first.");
    const comparisonLibrary = normalizeComparisonLibrary(entries);
    if (comparisonLibrary.length !== entries.length) throw new Error("Only valid local comparisons can be saved.");
    const profile = { ...profilesState.profiles[name], comparisonLibrary, updatedAt: currentTimestamp() };
    const next = { ...profilesState, profiles: { ...profilesState.profiles, [name]: profile } };
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
    setProfilesState("profiles", name, profile);
  },

  sessionComparisonMode() {
    return comparisonModes().get(profilesState.activeProfileName);
  },

  setSessionComparisonMode(mode: ComparisonFamily | null) {
    const next = new Map(comparisonModes());
    if (mode) next.set(profilesState.activeProfileName, mode);
    else next.delete(profilesState.activeProfileName);
    setComparisonModes(next);
  },

  setActiveProfile(name: string | null) {
    setProfilesState(setActiveProfileName(profilesState, name));
    persistProfiles();
  },

  saveProfile(name: string) {
    const normalizedName = normalizeProfileName(name);
    if (normalizedName !== profilesState.activeProfileName && !compareCraftWorkspace.canReset()) return null;
    if (!normalizedName) {
      return null;
    }

    const nextProfiles = upsertWorkspaceProfile(
      {
        profiles: { ...profilesState.profiles },
        activeProfileName: profilesState.activeProfileName,
      },
      normalizedName,
      normalizeWorkspaceWithCurrentSettings(state),
      currentTimestamp(),
      undefined,
      settingsStore.snapshot(),
    );
    setProfilesState(setActiveProfileName(nextProfiles, normalizedName));
    persistProfiles();
    return normalizedName;
  },

  loadProfile(name: string) {
    const normalizedName = normalizeProfileName(name);
    if (normalizedName !== profilesState.activeProfileName && !compareCraftWorkspace.canReset()) return null;
    if (!normalizedName) {
      return null;
    }

    const profile = profilesState.profiles[normalizedName];
    if (!profile) {
      return null;
    }

    workspaceStore.flushFilter();
    setProfilesState(setActiveProfileName(profilesState, normalizedName));
    persistProfiles();
    settingsStore.replaceSnapshot(profile.settingsSnapshot);
    return workspaceStore.setSnapshot(profile.snapshot);
  },

  /** Creates a new profile from a blank workspace snapshot, without touching the live workspace. */
  saveEmptyProfile(name: string) {
    const normalizedName = normalizeProfileName(name);
    if (!normalizedName || profilesState.profiles[normalizedName]) {
      return null;
    }

    const nextProfiles = upsertWorkspaceProfile(
      profilesState,
      normalizedName,
      createDefaultWorkspaceSnapshot(),
      currentTimestamp(),
      undefined,
      createDefaultSettingsSnapshot(),
    );
    setProfilesState(nextProfiles);
    persistProfiles();
    return normalizedName;
  },

  /**
   * Deletes a profile. If it was the active one, falls back to another
   * remaining profile's name (caller is responsible for actually loading
   * that profile's snapshot if desired) rather than leaving a dangling
   * active-profile reference.
   */
  deleteProfile(name: string): {
    deleted: boolean;
    fallbackProfile: string | null;
  } {
    const normalizedName = normalizeProfileName(name);
    if (!normalizedName || !profilesState.profiles[normalizedName]) {
      return { deleted: false, fallbackProfile: null };
    }

    const wasActive = profilesState.activeProfileName === normalizedName;
    if (wasActive && !compareCraftWorkspace.canReset()) return { deleted: false, fallbackProfile: null };
    const nextProfiles = removeWorkspaceProfile(profilesState, normalizedName);
    setProfilesState(nextProfiles);
    persistProfiles();
    deleteProfileFolderVisitHistory(normalizedName);
    const modes = new Map(comparisonModes());
    if (modes.delete(normalizedName)) setComparisonModes(modes);

    const remaining = getWorkspaceProfileNames(nextProfiles);
    const fallbackProfile = wasActive ? (remaining[0] ?? null) : null;
    if (fallbackProfile) {
      workspaceStore.setActiveProfile(fallbackProfile);
    }

    return { deleted: true, fallbackProfile };
  },

  renameProfile(oldName: string, newName: string): string | null {
    if (normalizeProfileName(oldName) === profilesState.activeProfileName && !compareCraftWorkspace.canReset()) return null;
    const before = profilesState.profiles;
    const nextState = renameWorkspaceProfile(profilesState, oldName, newName);
    if (nextState.profiles === before) {
      return null;
    }
    setProfilesState(nextState);
    persistProfiles();
    const normalizedNewName = normalizeProfileName(newName);
    if (normalizedNewName) {
      moveProfileFolderVisitHistory(oldName, normalizedNewName);
      const previous = normalizeProfileName(oldName);
      const mode = comparisonModes().get(previous);
      if (mode) {
        const next = new Map(comparisonModes());
        next.delete(previous);
        setComparisonModes(next.set(normalizedNewName, mode));
      }
    }
    return normalizedNewName;
  },

  duplicateProfile(sourceName: string, newName: string): string | null {
    const before = profilesState.profiles;
    const nextState = duplicateWorkspaceProfile(
      profilesState,
      sourceName,
      newName,
      currentTimestamp(),
    );
    if (nextState.profiles === before) {
      return null;
    }
    setProfilesState(nextState);
    persistProfiles();
    return normalizeProfileName(newName);
  },

  setProfileAppearance(
    name: string,
    appearance: { accentColor?: string; icon?: string },
  ) {
    setProfilesState(setProfileAppearance(profilesState, name, appearance));
    persistProfiles();
  },

  exportProfile(name: string): string | null {
    const normalizedName = normalizeProfileName(name);
    const profile = normalizedName
      ? profilesState.profiles[normalizedName]
      : undefined;
    if (!profile) {
      return null;
    }
    return serializeProfileForExport(profile);
  },

  /** Imports a previously-exported profile JSON string. Returns the profile name on success. */
  importProfile(json: string): string | null {
    const parsed = parseImportedProfile(json, settingsStore.snapshot());
    if (!parsed) {
      return null;
    }

    // Avoid clobbering an existing profile of the same name on import.
    let name = parsed.name;
    let suffix = 2;
    while (profilesState.profiles[name]) {
      name = `${parsed.name} (${suffix})`;
      suffix += 1;
    }

    const nextProfiles = upsertWorkspaceProfile(
      profilesState,
      name,
      parsed.snapshot,
      currentTimestamp(),
      { accentColor: parsed.accentColor, icon: parsed.icon },
      parsed.settingsSnapshot,
    );
    setProfilesState(nextProfiles);
    persistProfiles();
    return name;
  },
};

settingsStore.subscribe((snapshot) => {
  const activeProfileName = profilesState.activeProfileName;
  if (!activeProfileName) return;
  const next = setProfileSettings(profilesState, activeProfileName, snapshot);
  if (typeof localStorage !== "undefined") localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
  setProfilesState(next);
});
