import type { DockTabLabels, FolderSizeMode } from "../utils/settingsStoreHelpers";
import type { DateFormat } from "../utils/dateFormat";
import { normalizeComparisonSettings, type ComparisonSettings } from "../utils/comparisonActions";
import type { FunctionKeyBarMode } from "../utils/keybindings/keyboardSettings";
import type { UserKeyBinding } from "../utils/keybindings/keymap";
import type { KeymapPresetId } from "../utils/keybindings/presets";
import { createStore, reconcile } from "solid-js/store";
import {
  clampThumbnailSize,
  createDefaultSettingsSnapshot,
  createDefaultIconThemeSettings,
  getViewModeForPath,
  normalizeExtensionRegistryUrl,
  normalizeSettingsSnapshot,
  setViewModeForPath,
  MAX_ACTIVITY_HISTORY_RETENTION,
  MIN_ACTIVITY_HISTORY_RETENTION,
  type DensityPreset,
  type MainToolbarPlacement,
  type WindowControlsMode,
  type GoToAnythingSourceSettings,
  type SettingsSnapshot,
  type ViewMode,
  type OpenWithAssociation,
  type StatusBarSegmentId,
  type TerminalProfile,
} from "../utils/settingsStoreHelpers";
import type {
  ListerControlLayout,
  ListerControlVisibility,
  ListerItemSeparation,
} from "../utils/listerPresentationHelpers";
import type { ExplorerTreeFollowMode } from "../utils/explorerNavigationHelpers";
import {
  createDefaultExplorerSectionConfig,
  dropExplorerSection,
  moveExplorerSection,
  toggleExplorerSectionHidden,
  type ExplorerSectionDropPosition,
} from "../utils/explorerSectionConfigHelpers";
import type {
  AppearanceSettings,
  RadiusPreset,
  ThemeSource,
} from "../utils/themeHelpers";
import { normalizeHexColor } from "../utils/themeHelpers";
import {
  moveActivityBarModule,
  moveActivityBarModuleAmong,
  setActivityBarIcon,
  toggleActivityBarModuleHidden,
  createDefaultActivityBarConfig,
} from "../utils/activityBarConfigHelpers";
import type { ProductIconId } from "../utils/productIconIds";
import {
  createDefaultFileListColumns,
  toggleFileListColumn,
  moveFileListColumn,
} from "../utils/fileListColumnsHelpers";
import {
  addMainToolbarItem,
  createDefaultMainToolbarConfig,
  createDefaultPaneActionBarConfig,
  duplicateMainToolbarItem,
  moveMainToolbarItem,
  normalizeMainToolbarConfig,
  normalizePaneActionBarConfig,
  removeMainToolbarItem,
  updateMainToolbarItem,
  type MainToolbarConfig,
  type MainToolbarDisplayMode,
  type MainToolbarItem,
} from "../utils/mainToolbarConfigHelpers";
import {
  createDefaultWorkspaceToolbarConfig,
  toggleWorkspaceToolbarGroup,
  type WorkspaceToolbarGroupId,
} from "../utils/workspaceToolbarConfigHelpers";
import type { ColumnKey } from "../utils/columnLayoutController";
import type { ModuleId } from "./panelStoreHelpers";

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
const listeners = new Set<(snapshot: SettingsSnapshot) => void>();

function persist() {
  if (typeof localStorage === "undefined") {
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const snapshot = normalizeSettingsSnapshot(JSON.parse(JSON.stringify(state)));
  for (const listener of listeners) listener(snapshot);
}

export const settingsStore = {
  state,

  applyToolbars(changes: Pick<SettingsSnapshot, "mainToolbarConfig" | "workspaceToolbarConfig" |
    "paneActionBarConfig" | "mainToolbarPlacement" | "windowControlsMode">) {
    const next = { ...settingsStore.snapshot(), ...changes };
    const previous = localStorage.getItem(STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    try {
      for (const listener of listeners) listener(next);
      setState(changes);
    } catch (error) {
      if (previous===null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, previous);
      throw error;
    }
  },

  snapshot(): SettingsSnapshot {
    return normalizeSettingsSnapshot(JSON.parse(JSON.stringify(state)));
  },

  subscribe(listener: (snapshot: SettingsSnapshot) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Atomically replaces every setting when a workspace profile is loaded. */
  replaceSnapshot(snapshot: unknown) {
    setState(reconcile(normalizeSettingsSnapshot(snapshot)));
    persist();
  },

  setDensity(density: DensityPreset) {
    setState({ density });
    persist();
  },

  setListerControlLayout(listerControlLayout: ListerControlLayout) {
    setState({ listerControlLayout });
    persist();
  },

  setListerControlVisibility(listerControlVisibility: ListerControlVisibility) {
    setState({ listerControlVisibility });
    persist();
  },

  setNewTabItemSeparation(newTabItemSeparation: ListerItemSeparation) {
    setState({ newTabItemSeparation });
    persist();
  },

  setShowTabActionsButton(showTabActionsButton: boolean) {
    setState({ showTabActionsButton });
    persist();
  },

  setContextMenuExperience(
    experience: SettingsSnapshot["contextMenu"]["experience"],
  ) {
    setState("contextMenu", "experience", experience);
    persist();
  },

  setContextMenuProviderSource(
    providerId: keyof SettingsSnapshot["contextMenu"]["providerSources"],
    enabled: boolean,
  ) {
    if (providerId === "tycho") return;
    setState("contextMenu", "providerSources", providerId, enabled);
    persist();
  },

  setContextMenuProviderPresentation(
    providerId: keyof SettingsSnapshot["contextMenu"]["providerPresentations"],
    presentation: SettingsSnapshot["contextMenu"]["providerPresentations"][typeof providerId],
  ) {
    setState("contextMenu", "providerPresentations", providerId, presentation);
    persist();
  },

  setContextMenuPromotedActionLimit(limit: number) {
    if (!Number.isInteger(limit) || limit < 0 || limit > 5) return;
    setState("contextMenu", "promotedActionLimit", limit);
    persist();
  },

  setThemeSource(source: ThemeSource) {
    setState("appearance", "source", source);
    persist();
  },

  setThemeId(themeId: string) {
    const normalized = themeId.trim();
    if (!normalized) return;
    setState("appearance", "themeId", normalized);
    persist();
  },

  setUiFontFamily(value: string | null) {
    const normalized = value?.trim() || null;
    setState("appearance", "uiFontFamily", normalized);
    persist();
  },

  setMonospaceFontFamily(value: string | null) {
    const normalized = value?.trim() || null;
    setState("appearance", "monospaceFontFamily", normalized);
    persist();
  },

  setRadiusPreset(radiusPreset: RadiusPreset) {
    setState("appearance", "radiusPreset", radiusPreset);
    persist();
  },

  setAppearance(appearance: AppearanceSettings) {
    setState("appearance", appearance);
    persist();
  },

  resetAppearance() {
    setState("appearance", createDefaultSettingsSnapshot().appearance);
    persist();
  },

  setFileIconTheme(id: string) {
    const normalized = id.trim();
    if (!normalized) return;
    setState("iconTheme", "fileIconThemeId", normalized);
    persist();
  },

  setProductIconTheme(id: string) {
    const normalized = id.trim();
    if (!normalized) return;
    setState("iconTheme", "productIconThemeId", normalized);
    persist();
  },

  resetIconTheme() {
    setState("iconTheme", createDefaultIconThemeSettings());
    persist();
  },

  setExtensionRegistryEnabled(enabled: boolean) {
    setState("extensionRegistry", "enabled", enabled);
    persist();
  },

  setExtensionRegistryUrl(url: string) {
    setState("extensionRegistry", "url", normalizeExtensionRegistryUrl(url));
    persist();
  },

  setOpenWithAssociation(extension: string, association: OpenWithAssociation) {
    const normalizedExtension = extension
      .trim()
      .toLowerCase()
      .replace(/^\.+/, "");
    if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(normalizedExtension)) return;
    const applicationId = association.applicationId.trim();
    const applicationName = association.applicationName.trim();
    if (!applicationId || !applicationName) return;
    setState("openWithAssociations", normalizedExtension, {
      applicationId,
      applicationName,
    });
    persist();
  },

  clearOpenWithAssociation(extension: string) {
    const normalizedExtension = extension
      .trim()
      .toLowerCase()
      .replace(/^\.+/, "");
    if (
      !normalizedExtension ||
      !(normalizedExtension in state.openWithAssociations)
    ) {
      return;
    }
    const { [normalizedExtension]: _clearedAssociation, ...remaining } =
      state.openWithAssociations;
    setState("openWithAssociations", remaining);
    persist();
  },

  setShowSplitCloseButton(value: boolean) {
    setState({ showSplitCloseButton: value });
    persist();
  },

  setRestoreSplitWorkspace(value: boolean) {
    setState({ restoreSplitWorkspace: value });
    persist();
  },

  setPaneFeedbackEnabled(value: boolean) {
    setState({ paneFeedbackEnabled: value });
    persist();
  },

  setFileDragFromWholeRow(value: boolean) {
    setState({ fileDragFromWholeRow: value });
    persist();
  },

  setPaneFeedbackColor(value: string | null) {
    setState({ paneFeedbackColor: normalizeHexColor(value) });
    persist();
  },

  setTerminalShellPath(value: string | null) {
    const trimmed = value?.trim() ?? "";
    setState({ terminalShellPath: trimmed.length > 0 ? trimmed : null });
    persist();
  },

  setActiveTerminalProfile(id: string) {
    if (!state.terminalProfiles.some((profile) => profile.id === id)) {
      return;
    }
    setState({ activeTerminalProfileId: id });
    persist();
  },

  addTerminalProfile(profile: TerminalProfile) {
    const id = profile.id.trim();
    const name = profile.name.trim();
    if (id.length === 0 || name.length === 0) {
      return;
    }
    if (state.terminalProfiles.some((existing) => existing.id === id)) {
      return;
    }
    setState({
      terminalProfiles: [
        ...state.terminalProfiles,
        {
          id,
          name,
          shellPath: profile.shellPath?.trim() || null,
          shellArgs: profile.shellArgs,
        },
      ],
      activeTerminalProfileId: id,
    });
    persist();
  },

  updateTerminalProfile(id: string, patch: Partial<TerminalProfile>) {
    const index = state.terminalProfiles.findIndex(
      (profile) => profile.id === id,
    );
    if (index < 0) {
      return;
    }
    const current = state.terminalProfiles[index];
    const nextId = (patch.id ?? current.id).trim();
    const nextName = (patch.name ?? current.name).trim();
    if (nextId.length === 0 || nextName.length === 0) {
      return;
    }
    if (
      nextId !== id &&
      state.terminalProfiles.some((profile) => profile.id === nextId)
    ) {
      return;
    }
    const nextProfiles = [...state.terminalProfiles];
    nextProfiles[index] = {
      id: nextId,
      name: nextName,
      shellPath: (patch.shellPath ?? current.shellPath)?.trim() || null,
      shellArgs: patch.shellArgs ?? current.shellArgs,
    };
    setState({ terminalProfiles: nextProfiles });
    if (state.activeTerminalProfileId === id) {
      setState({ activeTerminalProfileId: nextId });
    }
    persist();
  },

  removeTerminalProfile(id: string) {
    if (state.terminalProfiles.length <= 1) {
      return;
    }
    if (!state.terminalProfiles.some((profile) => profile.id === id)) {
      return;
    }
    const nextProfiles = state.terminalProfiles.filter(
      (profile) => profile.id !== id,
    );
    const nextActive =
      state.activeTerminalProfileId === id
        ? (nextProfiles[0]?.id ?? "")
        : state.activeTerminalProfileId;
    setState({
      terminalProfiles: nextProfiles,
      activeTerminalProfileId: nextActive,
    });
    persist();
  },

  getActiveTerminalProfile(): TerminalProfile {
    return (
      state.terminalProfiles.find(
        (profile) => profile.id === state.activeTerminalProfileId,
      ) ?? state.terminalProfiles[0]
    );
  },

  setTerminalFontSize(value: number) {
    const clamped = Math.min(Math.max(Math.round(value), 8), 32);
    setState({ terminalFontSize: clamped });
    persist();
  },

  setThumbnailSize(value: number) {
    setState({ thumbnailSize: clampThumbnailSize(value) });
    persist();
  },

  setCloseTerminalPanelWhenEmpty(value: boolean) {
    setState({ closeTerminalPanelWhenEmpty: value });
    persist();
  },

  setTerminalFontFamily(value: string | null) {
    const trimmed = value?.trim() ?? "";
    setState({ terminalFontFamily: trimmed.length > 0 ? trimmed : null });
    persist();
  },

  setTerminalLineHeight(value: number) {
    const clamped = Math.min(Math.max(value, 0.8), 2.0);
    setState({ terminalLineHeight: clamped });
    persist();
  },

  setActivityHistoryRetention(value: number) {
    const clamped = Math.min(
      Math.max(Math.round(value), MIN_ACTIVITY_HISTORY_RETENTION),
      MAX_ACTIVITY_HISTORY_RETENTION,
    );
    setState({ activityHistoryRetention: clamped });
    persist();
  },

  toggleActivityBarModuleHidden(moduleId: ModuleId) {
    setState({
      activityBarConfig: toggleActivityBarModuleHidden(
        state.activityBarConfig,
        moduleId,
      ),
    });
    persist();
  },

  moveActivityBarModule(
    moduleId: ModuleId,
    direction: "up" | "down",
    peers?: readonly ModuleId[],
  ) {
    setState({
      activityBarConfig: peers
        ? moveActivityBarModuleAmong(state.activityBarConfig, moduleId, direction, peers)
        : moveActivityBarModule(state.activityBarConfig, moduleId, direction),
    });
    persist();
  },

  setActivityBarIcon(moduleId: ModuleId, icon: ProductIconId) {
    setState({
      activityBarConfig: setActivityBarIcon(
        state.activityBarConfig,
        moduleId,
        icon,
      ),
    });
    persist();
  },

  resetActivityBarConfig() {
    setState({ activityBarConfig: createDefaultActivityBarConfig() });
    persist();
  },

  setMainToolbarEnabled(enabled: boolean) {
    setState("mainToolbarConfig", "enabled", enabled);
    persist();
  },

  setPanelVisibility(changes: Partial<SettingsSnapshot["panelVisibility"]>) {
    setState("panelVisibility", changes);
    persist();
  },

  setDockTabLabels(dockTabLabels: DockTabLabels) {
    setState({ dockTabLabels });
    persist();
  },

  setFolderSizeMode(folderSizeMode: FolderSizeMode) {
    setState({ folderSizeMode });
    persist();
  },

  setDateFormat(dateFormat: DateFormat) {
    setState({ dateFormat });
    persist();
  },

  setKeymap(keymap: KeymapPresetId) {
    setState({ keymap });
    persist();
  },

  setKeybindingOverrides(keybindingOverrides: UserKeyBinding[]) {
    setState("keybindingOverrides", reconcile(keybindingOverrides));
    persist();
  },

  setFunctionKeyBar(functionKeyBar: FunctionKeyBarMode) {
    setState({ functionKeyBar });
    persist();
  },

  setMainToolbarPlacement(placement: MainToolbarPlacement) {
    setState("mainToolbarPlacement", placement);
    persist();
  },

  setWindowControlsMode(windowControlsMode: WindowControlsMode) {
    setState({ windowControlsMode });
    persist();
  },

  setGoToAnythingSourceEnabled(
    source: keyof GoToAnythingSourceSettings,
    enabled: boolean,
  ) {
    setState("goToAnythingSources", source, enabled);
    persist();
  },

  setMainToolbarDisplayMode(displayMode: MainToolbarDisplayMode) {
    setState("mainToolbarConfig", "displayMode", displayMode);
    persist();
  },

  setMainToolbarConfig(config: MainToolbarConfig) {
    setState({ mainToolbarConfig: normalizeMainToolbarConfig(config) });
    persist();
  },

  addMainToolbarItem(parentId: string | null, item: MainToolbarItem) {
    setState({
      mainToolbarConfig: addMainToolbarItem(state.mainToolbarConfig, parentId, item),
    });
    persist();
  },

  updateMainToolbarItem(
    itemId: string,
    updater: (item: MainToolbarItem) => MainToolbarItem,
  ) {
    setState({
      mainToolbarConfig: updateMainToolbarItem(
        state.mainToolbarConfig,
        itemId,
        updater,
      ),
    });
    persist();
  },

  moveMainToolbarItem(itemId: string, direction: "up" | "down") {
    setState({
      mainToolbarConfig: moveMainToolbarItem(
        state.mainToolbarConfig,
        itemId,
        direction,
      ),
    });
    persist();
  },

  duplicateMainToolbarItem(itemId: string) {
    setState({
      mainToolbarConfig: duplicateMainToolbarItem(
        state.mainToolbarConfig,
        itemId,
      ),
    });
    persist();
  },

  removeMainToolbarItem(itemId: string) {
    setState({
      mainToolbarConfig: removeMainToolbarItem(
        state.mainToolbarConfig,
        itemId,
      ),
    });
    persist();
  },

  resetMainToolbarConfig() {
    setState({ mainToolbarConfig: createDefaultMainToolbarConfig() });
    persist();
  },

  setComparison(value: ComparisonSettings) {
    setState("comparison", reconcile(normalizeComparisonSettings(value)));
    persist();
  },

  setPaneActionBarConfig(config: MainToolbarConfig) {
    setState({ paneActionBarConfig: normalizePaneActionBarConfig(config) });
    persist();
  },

  setPaneActionBarEnabled(enabled: boolean) {
    setState("paneActionBarConfig", "enabled", enabled);
    persist();
  },

  setPaneActionBarDisplayMode(displayMode: MainToolbarDisplayMode) {
    setState("paneActionBarConfig", "displayMode", displayMode);
    persist();
  },

  resetPaneActionBarConfig() {
    setState({ paneActionBarConfig: createDefaultPaneActionBarConfig() });
    persist();
  },

  setWorkspaceToolbarEnabled(enabled: boolean) {
    setState("workspaceToolbarConfig", "enabled", enabled);
    persist();
  },

  toggleWorkspaceToolbarGroup(groupId: WorkspaceToolbarGroupId) {
    setState({
      workspaceToolbarConfig: toggleWorkspaceToolbarGroup(
        state.workspaceToolbarConfig,
        groupId,
      ),
    });
    persist();
  },

  resetWorkspaceToolbarConfig() {
    setState({ workspaceToolbarConfig: createDefaultWorkspaceToolbarConfig() });
    persist();
  },

  setExplorerTreeFollowMode(mode: ExplorerTreeFollowMode) {
    setState({ explorerTreeFollowMode: mode });
    persist();
  },

  setExplorerTreeScrollIntoView(enabled: boolean) {
    setState({ explorerTreeScrollIntoView: enabled });
    persist();
  },

  toggleExplorerSectionHidden(sectionId: string) {
    setState({
      explorerSectionConfig: toggleExplorerSectionHidden(
        state.explorerSectionConfig,
        sectionId,
      ),
    });
    persist();
  },

  moveExplorerSection(
    catalogIds: readonly string[],
    sectionId: string,
    direction: "up" | "down",
  ) {
    setState({
      explorerSectionConfig: moveExplorerSection(
        state.explorerSectionConfig,
        catalogIds,
        sectionId,
        direction,
      ),
    });
    persist();
  },

  dropExplorerSection(
    catalogIds: readonly string[],
    sectionId: string,
    targetSectionId: string,
    position: ExplorerSectionDropPosition,
  ) {
    setState({
      explorerSectionConfig: dropExplorerSection(
        state.explorerSectionConfig,
        catalogIds,
        sectionId,
        targetSectionId,
        position,
      ),
    });
    persist();
  },

  resetExplorerSectionConfig() {
    setState({ explorerSectionConfig: createDefaultExplorerSectionConfig() });
    persist();
  },

  setStatusBarSegmentVisible(segment: StatusBarSegmentId, visible: boolean) {
    setState({
      statusBarSegments: { ...state.statusBarSegments, [segment]: visible },
    });
    persist();
  },

  toggleFileListColumn(column: ColumnKey) {
    setState({
      fileListColumns: toggleFileListColumn(state.fileListColumns, column),
    });
    persist();
  },

  moveFileListColumn(column: ColumnKey, direction: "up" | "down") {
    setState({
      fileListColumns: moveFileListColumn(
        state.fileListColumns,
        column,
        direction,
      ),
    });
    persist();
  },

  setFileListColumnOrder(columns: ColumnKey[]) {
    setState({ fileListColumns: columns });
    persist();
  },

  resetFileListColumns() {
    setState({ fileListColumns: createDefaultFileListColumns() });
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
export type {
  ListerControlLayout,
  ListerControlVisibility,
  ListerItemSeparation,
} from "../utils/listerPresentationHelpers";
export type { WorkspaceToolbarGroupId } from "../utils/workspaceToolbarConfigHelpers";
