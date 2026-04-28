import { type WorkspaceSnapshot } from "../utils/workspaceStoreHelpers";
import { directoryTabsStore } from "./directoryTabsStore";
import { explorerStore } from "./explorerStore";
import { fileListActions } from "./fileListStore";
import { workspaceStore } from "./workspaceStore";

function applyWorkspaceSnapshot(snapshot: WorkspaceSnapshot) {
  directoryTabsStore.restoreFromWorkspaceSnapshot(snapshot);
  explorerStore.restoreFromWorkspaceSnapshot(snapshot);

  const path = snapshot.selectedPath ?? snapshot.activePath;
  if (path) {
    fileListActions.restoreTabViewState(path);
    return;
  }

  fileListActions.resetViewState();
}

export const workspaceProfileActions = {
  listProfiles() {
    return workspaceStore.listProfiles();
  },

  saveProfile(name: string) {
    return workspaceStore.saveProfile(name);
  },

  loadProfile(name: string) {
    const snapshot = workspaceStore.loadProfile(name);
    if (!snapshot) {
      return null;
    }

    applyWorkspaceSnapshot(snapshot);
    return snapshot;
  },

  deleteProfile(name: string) {
    return workspaceStore.deleteProfile(name);
  },
};
