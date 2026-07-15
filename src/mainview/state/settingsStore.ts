import { createStore } from "solid-js/store";
import {
  createDefaultSettingsSnapshot,
  getViewModeForPath,
  normalizeSettingsSnapshot,
  setViewModeForPath,
  type DensityPreset,
  type SettingsSnapshot,
  type ViewMode,
} from "../utils/settingsStoreHelpers";

const STORAGE_KEY = "tycho:settings";

function readStoredSettings(): SettingsSnapshot {
  if (typeof localStorage === "undefined") {
    return createDefaultSettingsSnapshot();
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createDefaultSettingsSnapshot();
  }

  try {
    return normalizeSettingsSnapshot(JSON.parse(raw));
  } catch {
    return createDefaultSettingsSnapshot();
  }
}

const [state, setState] = createStore<SettingsSnapshot>(readStoredSettings());

function persist() {
  if (typeof localStorage === "undefined") {
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const settingsStore = {
  state,

  setDensity(density: DensityPreset) {
    setState({ density });
    persist();
  },

  setShowPathActionButtons(value: boolean) {
    setState({ showPathActionButtons: value });
    persist();
  },

  setShowSplitCloseButton(value: boolean) {
    setState({ showSplitCloseButton: value });
    persist();
  },

  setViewModeForPath(path: string, mode: ViewMode) {
    const next = setViewModeForPath(state, path, mode);
    setState({ viewModeByPath: next.viewModeByPath });
    persist();
  },

  getViewModeForPath(path: string | null): ViewMode {
    return getViewModeForPath(state, path);
  },
};

export type { DensityPreset, ViewMode } from "../utils/settingsStoreHelpers";
