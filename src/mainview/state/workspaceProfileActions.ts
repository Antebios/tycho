import { type WorkspaceSnapshot } from "../utils/workspaceStoreHelpers";
import { type WorkspaceProfile } from "../utils/workspaceProfilesHelpers";
import { directoryTabsStore } from "./directoryTabsStore";
import { explorerStore } from "./explorerStore";
import { fileListActions } from "./fileListStore";
import { paneStore } from "./paneStore";
import { settingsStore } from "./settingsStore";
import { workspaceStore } from "./workspaceStore";

function applyWorkspaceSnapshot(snapshot: WorkspaceSnapshot) {
  directoryTabsStore.restoreFromWorkspaceSnapshot(snapshot);
  explorerStore.restoreFromWorkspaceSnapshot(snapshot);
  paneStore.restoreWorkspace(
    snapshot,
    settingsStore.state.restoreSplitWorkspace,
  );

  const path =
    snapshot.selectedPath ??
    snapshot.tabs.find((tab) => tab.id === snapshot.activeTabId)?.path ??
    null;
  if (path) {
    fileListActions.restoreTabViewState();
    return;
  }

  fileListActions.resetViewState();
}

export const workspaceProfileActions = {
  listProfiles() {
    return workspaceStore.listProfiles();
  },

  listProfileRecords(): WorkspaceProfile[] {
    return workspaceStore.listProfileRecords();
  },

  getActiveProfileName(): string | null {
    return workspaceStore.getActiveProfileName();
  },

  saveProfile(name: string) {
    return workspaceStore.saveProfile(name);
  },

  /** "New Profile from Current State" (§4) — alias of saveProfile, named for clarity at call sites. */
  createProfileFromCurrentState(name: string) {
    return workspaceStore.saveProfile(name);
  },

  /** "New Empty Profile" (§4) — creates a profile from a blank workspace snapshot without touching the live workspace. */
  createEmptyProfile(name: string) {
    return workspaceStore.saveEmptyProfile(name);
  },

  loadProfile(name: string) {
    const snapshot = workspaceStore.loadProfile(name);
    if (!snapshot) {
      return null;
    }

    applyWorkspaceSnapshot(snapshot);
    return snapshot;
  },

  /** Switches the active profile and loads its snapshot into the live workspace. */
  switchToProfile(name: string) {
    return workspaceProfileActions.loadProfile(name);
  },

  deleteProfile(name: string) {
    const result = workspaceStore.deleteProfile(name);
    if (result.deleted && result.fallbackProfile) {
      workspaceProfileActions.loadProfile(result.fallbackProfile);
    }
    return result;
  },

  renameProfile(oldName: string, newName: string) {
    return workspaceStore.renameProfile(oldName, newName);
  },

  duplicateProfile(sourceName: string, newName: string) {
    return workspaceStore.duplicateProfile(sourceName, newName);
  },

  setProfileAppearance(
    name: string,
    appearance: { accentColor?: string; icon?: string },
  ) {
    workspaceStore.setProfileAppearance(name, appearance);
  },

  exportProfile(name: string) {
    return workspaceStore.exportProfile(name);
  },

  importProfile(json: string) {
    return workspaceStore.importProfile(json);
  },
};
