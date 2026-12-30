import { isDateFormat, type DateFormat } from "./dateFormat";
import { defaultComparisonSettings, normalizeComparisonSettings, type ComparisonSettings } from "./comparisonActions";
import type { SidebarFit } from "../state/panelStoreHelpers";
import {
  isFunctionKeyBarMode,
  isKeymapPresetId,
  normalizeKeybindingOverrides,
  type FunctionKeyBarMode,
} from "./keybindings/keyboardSettings";
import type { UserKeyBinding } from "./keybindings/keymap";
import type { KeymapPresetId } from "./keybindings/presets";
import {
  isExplorerTreeFollowMode,
  type ExplorerTreeFollowMode,
} from "./explorerNavigationHelpers";
import {
  createDefaultExplorerSectionConfig,
  normalizeExplorerSectionConfig,
  type ExplorerSectionConfig,
} from "./explorerSectionConfigHelpers";

export type DensityPreset = "compact" | "comfortable" | "spacious";
export type ViewMode = "list" | "tree" | "icon" | "grid" | "thumbnail";
export type MainToolbarPlacement = "separate" | "titlebar";
export type WindowControlsMode = "auto" | "show" | "hide";

export interface TerminalProfile {
  id: string;
  name: string;
  shellPath: string | null;
  shellArgs: string[];
}

import {
  createDefaultActivityBarConfig,
  normalizeActivityBarConfig,
  type ActivityBarConfig,
} from "./activityBarConfigHelpers";
import {
  createDefaultFileListColumns,
  normalizeFileListColumns,
} from "./fileListColumnsHelpers";
import {
  createDefaultMainToolbarConfig,
  createDefaultPaneActionBarConfig,
  normalizeMainToolbarConfig,
  normalizePaneActionBarConfig,
  type MainToolbarConfig,
} from "./mainToolbarConfigHelpers";
import {
  createDefaultWorkspaceToolbarConfig,
  normalizeWorkspaceToolbarConfig,
  type WorkspaceToolbarConfig,
} from "./workspaceToolbarConfigHelpers";
import type { ColumnKey } from "./columnLayoutController";
import {
  DEFAULT_LISTER_CONTROL_LAYOUT,
  DEFAULT_LISTER_CONTROL_VISIBILITY,
  DEFAULT_LISTER_ITEM_SEPARATION,
  isListerControlLayout,
  isListerControlVisibility,
  isListerItemSeparation,
  type ListerControlLayout,
  type ListerControlVisibility,
  type ListerItemSeparation,
} from "./listerPresentationHelpers";
import { DEFAULT_THEME_ID, getBuiltinTheme } from "./builtinThemes";
import {
  normalizeHexColor,
  normalizeRadiusPreset,
  normalizeThemeSource,
  type AppearanceSettings,
} from "./themeHelpers";
import {
  DEFAULT_FILE_ICON_THEME_ID,
  DEFAULT_PRODUCT_ICON_THEME_ID,
} from "../iconThemes";
import {
  isContextMenuExperience,
  isProviderPresentationOverride,
  type ContextMenuExperience,
  type ProviderPresentationOverride,
} from "./actionProviderTypes";

/**
 * The two independent icon theme slots (file icons and product/UI icons),
 * mirroring the runtime `iconThemeStore`. Persisting the ids — rather than the
 * compiled themes — keeps the snapshot small and lets the store lazily load the
 * artwork on selection. `"none"` is a valid value for either slot.
 */
export interface IconThemeSettings {
  fileIconThemeId: string;
  productIconThemeId: string;
}

/** Registry access is opt-in and persisted as a trusted origin only. */
export interface ExtensionRegistrySettings {
  enabled: boolean;
  url: string;
}

export interface GoToAnythingSourceSettings {
  favorites: boolean;
  libraries: boolean;
  tabGroups: boolean;
}

export interface OpenWithAssociation {
  applicationId: string;
  applicationName: string;
}

export type OpenWithAssociations = Record<string, OpenWithAssociation>;

export const ACTION_PROVIDER_IDS = [
  "tycho",
  "windows-shell",
  "kde-services",
  "gnome-gio",
  "mac-services",
  "plugin",
] as const;

export type ActionProviderId = (typeof ACTION_PROVIDER_IDS)[number];

export interface ContextMenuSettings {
  experience: ContextMenuExperience;
  providerSources: Record<ActionProviderId, boolean>;
  providerPresentations: Record<ActionProviderId, ProviderPresentationOverride>;
  promotedActionLimit: number;
}

export const DEFAULT_DENSITY: DensityPreset = "compact";
export const DEFAULT_VIEW_MODE: ViewMode = "list";

/** When folder sizes are calculated automatically (Alpha UX R17). */
export type FolderSizeMode = "manual" | "selection" | "hover";

export function isFolderSizeMode(value: unknown): value is FolderSizeMode {
  return value === "manual" || value === "selection" || value === "hover";
}

export interface PanelVisibility {
  sidebarFit: SidebarFit;
  collect: "active" | "visible";
  diamonds: "active" | "visible" | "never";
  tuckedIndicator: boolean;
}

export type DockTabLabels = "auto" | "icons" | "text" | "both";

export const DOCK_TAB_LABEL_OPTIONS: readonly {
  value: DockTabLabels;
  label: string;
  description: string;
}[] = [
  { value: "auto", label: "Automatic", description: "Text when every tab fits; icons when the panel is narrow." },
  { value: "icons", label: "Icons", description: "Icons only; hover a tab to see its name." },
  { value: "text", label: "Text", description: "Names only." },
  { value: "both", label: "Icons and text", description: "An icon beside each name." },
];

export function isDockTabLabels(value: unknown): value is DockTabLabels {
  return value === "auto" || value === "icons" || value === "text" || value === "both";
}

export interface SettingsSnapshot {
  version: number;
  /** How Secondary and Panel dock tabs show each module. */
  dockTabLabels: DockTabLabels;
  panelVisibility: PanelVisibility;
  /** Folder sizes: only on request, or also when a folder is selected or hovered. */
  folderSizeMode: FolderSizeMode;
  /** How file listings show Modified, Created, and Accessed dates. */
  dateFormat: DateFormat;
  /** Keyboard shortcut preset (ADR-030). */
  keymap: KeymapPresetId;
  /** Shortcut overrides applied over the preset; exported with the profile. */
  keybindingOverrides: UserKeyBinding[];
  /** Function-key bar visibility; `auto` shows it with the Commander keymap. */
  functionKeyBar: FunctionKeyBarMode;
  /** Where the profile's main toolbar is rendered. */
  mainToolbarPlacement: MainToolbarPlacement;
  /** Linux custom window-control visibility preference. */
  windowControlsMode: WindowControlsMode;
  /** Per-profile visibility of source types shown by the Go to Anything @ prefix. */
  goToAnythingSources: GoToAnythingSourceSettings;
  explorerTreeFollowMode: ExplorerTreeFollowMode;
  /** Scrolls source-following Explorer highlights into the visible tree area. */
  explorerTreeScrollIntoView: boolean;
  /** Profile-owned visibility and ordering overrides for platform sections. */
  explorerSectionConfig: ExplorerSectionConfig;
  density: DensityPreset;
  /** Arrangement of the shared file-lister controls; never changes tab state. */
  listerControlLayout: ListerControlLayout;
  /** Amount of persistent lister chrome, independent from item density. */
  listerControlVisibility: ListerControlVisibility;
  /** Organization mode copied into tabs created after this setting changes. */
  newTabItemSeparation: ListerItemSeparation;
  /** Theme source, selected theme, and app-wide style preferences. */
  appearance: AppearanceSettings;
  /**
   * Selected file and product icon themes (icon-theming Phase 4). Independent
   * of the color `appearance` slot: picking a dark color theme must not swap
   * the user's icon set. Defaults to the Monochrome / Codicons built-ins.
   */
  iconTheme: IconThemeSettings;
  /** Optional Open VSX registry access for declarative theme extensions. */
  extensionRegistry: ExtensionRegistrySettings;
  /** Per-profile application overrides keyed by normalized file extension. */
  openWithAssociations: OpenWithAssociations;
  /** Provider choice and presentation preferences for file context menus. */
  contextMenu: ContextMenuSettings;
  /** Per-directory-tab view mode, keyed by directory path (mirrors workspaceStore.tabViewState). */
  viewModeByPath: Record<string, ViewMode>;
  /** Thumbnail view tile edge in CSS pixels, shared by every pane. */
  thumbnailSize: number;
  /** Shows the Tab actions ellipsis in both primary and secondary tab bars. */
  showTabActionsButton: boolean;
  /**
   * Whether the "✕ Close split" button is shown on split panes. Defaults to
   * off — closing a split is available via the global split toggle buttons,
   * so the per-pane close button is an opt-in convenience.
   */
  showSplitCloseButton: boolean;
  /** Restores split geometry and secondary tabs on startup/profile load. */
  restoreSplitWorkspace: boolean;
  /**
   * Shows focused-pane and valid drag-destination feedback while the file
   * lister is split. It is never rendered in single-pane mode.
   */
  paneFeedbackEnabled: boolean;
  /** Legacy mode: any part of a table row starts a file drag instead of a marquee. */
  fileDragFromWholeRow: boolean;
  /** Custom feedback color. `null` follows the active theme accent. */
  paneFeedbackColor: string | null;
  /**
   * Shell executable used by new terminal tabs (MVP2 Phase 3, §2). `null`
   * means "use the platform default" ($SHELL / COMSPEC), resolved on the
   * Rust side.
   */
  terminalShellPath: string | null;
  /**
   * User-defined terminal profiles (Windows Terminal style): each profile
   * captures an executable path and optional argument list.
   */
  terminalProfiles: TerminalProfile[];
  /** Active terminal profile id used for new terminal tabs. */
  activeTerminalProfileId: string;
  /** Font size (px) for the terminal panel's xterm.js instances. */
  terminalFontSize: number;
  /** Closes the active Terminal panel after its final terminal tab closes. */
  closeTerminalPanelWhenEmpty: boolean;
  /**
   * Font family for the terminal panel's xterm.js instances. `null` means
   * "use the built-in monospace stack" (ui-monospace/Cascadia Code/Source
   * Code Pro/Menlo/Consolas).
   */
  terminalFontFamily: string | null;
  /**
   * Line height multiplier for the terminal panel's xterm.js instances
   * (e.g. 1.0 = tight, 1.2 = default-ish, 1.5 = spacious). Lets users
   * counteract a font that renders visually "too spaced out".
   */
  terminalLineHeight: number;
  /**
   * How many entries the Activity History panel (MVP2 Phase 4, §10) keeps
   * before evicting the oldest. User-configurable in Settings.
   */
  activityHistoryRetention: number;
  /**
   * Left-gutter Activity Bar customization (MVP2 Phase 5, §11): per-module
   * hide/unhide, reorder, and icon override.
   */
  activityBarConfig: ActivityBarConfig;
  /** Profile-owned schema-v1 toolbar tree, actions, visibility, and display mode. */
  mainToolbarConfig: MainToolbarConfig;
  /** Pane Action Bar (Alpha UX R22): the same schema, shown between split panes. */
  paneActionBarConfig: MainToolbarConfig;
  comparison: ComparisonSettings;
  /**
   * Shell-level workspace display toolbar above both File Listers: Control
   * Layout, Control Visibility, New-tab Organization, Density, and Split.
   * Master enable plus independent group visibility; no reordering.
   */
  workspaceToolbarConfig: WorkspaceToolbarConfig;
  /**
   * Individually toggleable status-bar segments (MVP2 Phase 5, §13).
   * Missing keys use `DEFAULT_STATUS_BAR_SEGMENTS`.
   */
  statusBarSegments: StatusBarSegmentVisibility;
  /**
   * Visible file-list columns and their order (MVP2 Phase 7, §19). A
   * column not present in this list is hidden — order and visibility are
   * unified into one list. Defaults to the MVP1 baseline (Name, Type,
   * Modified, Size).
   */
  fileListColumns: ColumnKey[];
}

export type StatusBarSegmentId =
  | "selection"
  | "sortView"
  | "profile"
  | "operations"
  | "keymap"
  | "goTo"
  | "activity"
  | "git";

export type StatusBarSegmentVisibility = Record<StatusBarSegmentId, boolean>;

export const STATUS_BAR_SEGMENT_IDS: StatusBarSegmentId[] = [
  "profile",
  "operations",
  "keymap",
  "goTo",
  "activity",
  "selection",
  "sortView",
  "git",
];

// Pane footers carry per-pane counts (Alpha UX R9), so the status bar is
// global by default (render 02); stored choices still win, and segments added
// later start with these defaults.
export const DEFAULT_STATUS_BAR_SEGMENTS: StatusBarSegmentVisibility = {
  selection: false,
  sortView: false,
  profile: true,
  operations: true,
  // Shown only while a keymap other than the default is active (render 04).
  keymap: true,
  goTo: true,
  activity: true,
  // Off until the MVP3 Git plugin provides real data.
  git: false,
};

export const SETTINGS_STATE_VERSION = 25;
export const DEFAULT_EXTENSION_REGISTRY_URL = "https://open-vsx.org";
export const DEFAULT_TERMINAL_FONT_SIZE = 13;
export const DEFAULT_TERMINAL_FONT_FAMILY: string | null = null;
export const DEFAULT_TERMINAL_LINE_HEIGHT = 1.0;
export const MIN_TERMINAL_LINE_HEIGHT = 0.8;
export const MAX_TERMINAL_LINE_HEIGHT = 2.0;
export const TERMINAL_DEFAULT_FONT_STACK =
  'ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, monospace';
export const DEFAULT_ACTIVITY_HISTORY_RETENTION = 50;
export const MIN_ACTIVITY_HISTORY_RETENTION = 5;
export const MAX_ACTIVITY_HISTORY_RETENTION = 500;
export const DEFAULT_THUMBNAIL_SIZE = 128;
export const DEFAULT_MAIN_TOOLBAR_PLACEMENT: MainToolbarPlacement = "separate";
export const DEFAULT_WINDOW_CONTROLS_MODE: WindowControlsMode = "auto";
export const DEFAULT_GO_TO_ANYTHING_SOURCES: GoToAnythingSourceSettings = {
  favorites: true,
  libraries: true,
  tabGroups: true,
};
export const MIN_THUMBNAIL_SIZE = 64;
export const MAX_THUMBNAIL_SIZE = 256;

export function clampThumbnailSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_THUMBNAIL_SIZE;
  return Math.min(
    Math.max(Math.round(value), MIN_THUMBNAIL_SIZE),
    MAX_THUMBNAIL_SIZE,
  );
}

const REMOVED_WINDOWS_PRESET_PROFILE_IDS = new Set([
  "azure-cloud-shell",
  "git-bash",
  "wsl",
  "vs-dev-cmd",
  "vs-dev-pwsh",
]);

function isDensityPreset(value: unknown): value is DensityPreset {
  return value === "compact" || value === "comfortable" || value === "spacious";
}

function isViewMode(value: unknown): value is ViewMode {
  return (
    value === "list" ||
    value === "tree" ||
    value === "icon" ||
    value === "grid" ||
    value === "thumbnail"
  );
}

function isWindowsPlatform(): boolean {
  if (typeof navigator !== "undefined") {
    const userAgent =
      navigator.userAgent ||
      // Support future userAgentData-capable runtimes without widening the
      // app's TS lib target.
      ((navigator as unknown as { userAgentData?: { platform?: string } })
        .userAgentData?.platform ?? "");
    return /windows|win32|win64/i.test(userAgent);
  }
  // Fall back to Node's `process.platform` (e.g. Vitest's Node/happy-dom
  // environment) without requiring @types/node — `process` isn't part of
  // this app's browser-focused TS lib target.
  const nodeProcess = (globalThis as { process?: { platform?: string } })
    .process;
  if (nodeProcess) {
    return nodeProcess.platform === "win32";
  }
  return false;
}

function normalizeTerminalProfile(value: unknown): TerminalProfile | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const candidate = value as Partial<TerminalProfile>;
  const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
  const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
  const shellPathRaw =
    typeof candidate.shellPath === "string" ? candidate.shellPath.trim() : "";
  const shellPath = shellPathRaw.length > 0 ? shellPathRaw : null;
  const shellArgs = Array.isArray(candidate.shellArgs)
    ? candidate.shellArgs
        .filter((arg): arg is string => typeof arg === "string")
        .map((arg) => arg.trim())
        .filter((arg) => arg.length > 0)
    : [];
  if (id.length === 0 || name.length === 0) {
    return null;
  }
  return { id, name, shellPath, shellArgs };
}

export function createDefaultTerminalProfiles(): TerminalProfile[] {
  if (isWindowsPlatform()) {
    return [
      {
        id: "powershell",
        name: "PowerShell",
        shellPath: "powershell.exe",
        shellArgs: [],
      },
      {
        id: "cmd",
        name: "Command Prompt",
        shellPath: "cmd.exe",
        shellArgs: [],
      },
    ];
  }

  return [
    { id: "default", name: "Default Shell", shellPath: null, shellArgs: [] },
  ];
}

function normalizeTerminalProfiles(value: unknown): TerminalProfile[] {
  const fallback = createDefaultTerminalProfiles();
  if (!Array.isArray(value)) {
    return fallback;
  }
  const normalized = value
    .map((entry) => normalizeTerminalProfile(entry))
    .filter((entry): entry is TerminalProfile => entry !== null)
    .filter((entry) => !REMOVED_WINDOWS_PRESET_PROFILE_IDS.has(entry.id));

  const deduped: TerminalProfile[] = [];
  const seen = new Set<string>();
  for (const profile of normalized) {
    if (seen.has(profile.id)) continue;
    seen.add(profile.id);
    deduped.push(profile);
  }

  return deduped.length > 0 ? deduped : fallback;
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

export {
  type ActivityBarConfig,
  ACTIVITY_BAR_MODULE_META,
  ACTIVITY_BAR_ICON_CHOICES,
} from "./activityBarConfigHelpers";

export function createDefaultIconThemeSettings(): IconThemeSettings {
  return {
    fileIconThemeId: DEFAULT_FILE_ICON_THEME_ID,
    productIconThemeId: DEFAULT_PRODUCT_ICON_THEME_ID,
  };
}

export function createDefaultExtensionRegistrySettings(): ExtensionRegistrySettings {
  return {
    enabled: false,
    url: DEFAULT_EXTENSION_REGISTRY_URL,
  };
}

function isLoopbackHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "[::1]" ||
    normalized === "::1"
  );
}

/**
 * Normalize a configured registry to an origin. HTTPS is required except for
 * loopback HTTP, which supports local Open VSX instances and test servers.
 */
export function normalizeExtensionRegistryUrl(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    return DEFAULT_EXTENSION_REGISTRY_URL;
  }

  try {
    const url = new URL(value.trim());
    const isHttps = url.protocol === "https:";
    const isLoopbackHttp =
      url.protocol === "http:" && isLoopbackHost(url.hostname);
    if (
      (!isHttps && !isLoopbackHttp) ||
      url.pathname !== "/" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return DEFAULT_EXTENSION_REGISTRY_URL;
    }
    return url.origin;
  } catch {
    return DEFAULT_EXTENSION_REGISTRY_URL;
  }
}

export function normalizeExtensionRegistrySettings(
  value: unknown,
): ExtensionRegistrySettings {
  const fallback = createDefaultExtensionRegistrySettings();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }
  const candidate = value as Partial<ExtensionRegistrySettings>;
  return {
    enabled: typeof candidate.enabled === "boolean" ? candidate.enabled : fallback.enabled,
    url: normalizeExtensionRegistryUrl(candidate.url),
  };
}

/**
 * Normalize a persisted (or migrated) icon theme selection.
 *
 * A missing `iconTheme` block is the v9→v10 upgrade path: old snapshots had no
 * icon theme, so they default to the Monochrome / Codicons built-ins, which
 * match the pre-Phase-4 appearance and mean existing users see no change.
 *
 * Non-empty string ids are preserved even when they name a theme that is not
 * registered yet — an imported pack may not have loaded at normalization time.
 * The runtime store falls back safely if the id never resolves. This mirrors
 * how `appearance.themeId` tolerates installed color-theme ids.
 */
export function normalizeIconThemeSettings(value: unknown): IconThemeSettings {
  const fallback = createDefaultIconThemeSettings();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }
  const candidate = value as Partial<IconThemeSettings>;
  const fileIconThemeId =
    typeof candidate.fileIconThemeId === "string" &&
    candidate.fileIconThemeId.trim().length > 0
      ? candidate.fileIconThemeId.trim()
      : fallback.fileIconThemeId;
  const productIconThemeId =
    typeof candidate.productIconThemeId === "string" &&
    candidate.productIconThemeId.trim().length > 0
      ? candidate.productIconThemeId.trim()
      : fallback.productIconThemeId;
  return { fileIconThemeId, productIconThemeId };
}

export function createDefaultSettingsSnapshot(): SettingsSnapshot {
  const terminalProfiles = createDefaultTerminalProfiles();
  return {
    version: SETTINGS_STATE_VERSION,
    dockTabLabels: "auto",
    panelVisibility: { sidebarFit: "last", collect: "active", diamonds: "active", tuckedIndicator: true },
    folderSizeMode: "manual",
    dateFormat: "locale",
    keymap: "vscode",
    keybindingOverrides: [],
    functionKeyBar: "auto",
    mainToolbarPlacement: DEFAULT_MAIN_TOOLBAR_PLACEMENT,
    windowControlsMode: DEFAULT_WINDOW_CONTROLS_MODE,
    goToAnythingSources: { ...DEFAULT_GO_TO_ANYTHING_SOURCES },
    explorerTreeFollowMode: "keep-following",
    explorerTreeScrollIntoView: true,
    explorerSectionConfig: createDefaultExplorerSectionConfig(),
    density: DEFAULT_DENSITY,
    listerControlLayout: DEFAULT_LISTER_CONTROL_LAYOUT,
    listerControlVisibility: DEFAULT_LISTER_CONTROL_VISIBILITY,
    newTabItemSeparation: DEFAULT_LISTER_ITEM_SEPARATION,
    appearance: {
      source: "tycho",
      themeId: DEFAULT_THEME_ID,
      uiFontFamily: null,
      monospaceFontFamily: null,
      radiusPreset: "subtle",
    },
    iconTheme: createDefaultIconThemeSettings(),
    extensionRegistry: createDefaultExtensionRegistrySettings(),
    openWithAssociations: {},
    contextMenu: createDefaultContextMenuSettings(),
    viewModeByPath: {},
    thumbnailSize: DEFAULT_THUMBNAIL_SIZE,
    showTabActionsButton: true,
    showSplitCloseButton: false,
    restoreSplitWorkspace: true,
    paneFeedbackEnabled: true,
    fileDragFromWholeRow: false,
    paneFeedbackColor: null,
    terminalShellPath: null,
    terminalProfiles,
    activeTerminalProfileId: terminalProfiles[0].id,
    terminalFontSize: DEFAULT_TERMINAL_FONT_SIZE,
    closeTerminalPanelWhenEmpty: true,
    terminalFontFamily: DEFAULT_TERMINAL_FONT_FAMILY,
    terminalLineHeight: DEFAULT_TERMINAL_LINE_HEIGHT,
    activityHistoryRetention: DEFAULT_ACTIVITY_HISTORY_RETENTION,
    activityBarConfig: createDefaultActivityBarConfig(),
    mainToolbarConfig: createDefaultMainToolbarConfig(),
    paneActionBarConfig: createDefaultPaneActionBarConfig(),
    comparison: defaultComparisonSettings(),
    workspaceToolbarConfig: createDefaultWorkspaceToolbarConfig(),
    statusBarSegments: { ...DEFAULT_STATUS_BAR_SEGMENTS },
    fileListColumns: createDefaultFileListColumns(),
  };
}

/**
 * Normalizes an arbitrary (e.g. deserialized localStorage) value into a valid
 * SettingsSnapshot, falling back to defaults for any invalid/missing field.
 * Follows the same defensive-normalization convention as
 * workspaceStoreHelpers.normalizeWorkspaceSnapshot.
 */
function normalizeStatusBarSegments(value: unknown): StatusBarSegmentVisibility {
  const result: StatusBarSegmentVisibility = { ...DEFAULT_STATUS_BAR_SEGMENTS };
  if (!value || typeof value !== "object") {
    return result;
  }
  const candidate = value as Partial<StatusBarSegmentVisibility>;
  for (const id of STATUS_BAR_SEGMENT_IDS) {
    if (typeof candidate[id] === "boolean") {
      result[id] = candidate[id] as boolean;
    }
  }
  return result;
}

function normalizeOpenWithAssociations(value: unknown): OpenWithAssociations {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const associations: OpenWithAssociations = {};
  for (const [rawExtension, rawAssociation] of Object.entries(value)) {
    const extension = rawExtension.trim().toLowerCase().replace(/^\.+/, "");
    if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(extension)) continue;
    if (!rawAssociation || typeof rawAssociation !== "object") continue;
    const association = rawAssociation as Partial<OpenWithAssociation>;
    const applicationId = association.applicationId?.trim();
    const applicationName = association.applicationName?.trim();
    if (!applicationId || !applicationName) continue;
    associations[extension] = { applicationId, applicationName };
  }
  return associations;
}

export function createDefaultContextMenuSettings(): ContextMenuSettings {
  return {
    experience: "tycho-rendered",
    providerSources: {
      tycho: true,
      "windows-shell": true,
      "kde-services": true,
      "gnome-gio": true,
      "mac-services": true,
      plugin: false,
    },
    providerPresentations: {
      tycho: "inherit",
      "windows-shell": "inherit",
      "kde-services": "inherit",
      "gnome-gio": "inherit",
      "mac-services": "inherit",
      plugin: "hidden",
    },
    promotedActionLimit: 3,
  };
}

function normalizeContextMenuSettings(value: unknown): ContextMenuSettings {
  const fallback = createDefaultContextMenuSettings();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const candidate = value as Partial<ContextMenuSettings>;
  const providerSources = { ...fallback.providerSources };
  const providerPresentations = { ...fallback.providerPresentations };
  for (const providerId of ACTION_PROVIDER_IDS) {
    if (
      providerId !== "tycho" &&
      typeof candidate.providerSources?.[providerId] === "boolean"
    ) {
      providerSources[providerId] = candidate.providerSources[providerId];
    }
    const presentation = candidate.providerPresentations?.[providerId];
    if (isProviderPresentationOverride(presentation)) {
      providerPresentations[providerId] = presentation;
    }
  }

  return {
    experience: isContextMenuExperience(candidate.experience)
      ? candidate.experience
      : fallback.experience,
    providerSources,
    providerPresentations,
    promotedActionLimit:
      typeof candidate.promotedActionLimit === "number" &&
      Number.isFinite(candidate.promotedActionLimit) &&
      candidate.promotedActionLimit >= 0 &&
      candidate.promotedActionLimit <= 5
        ? Math.round(candidate.promotedActionLimit)
        : fallback.promotedActionLimit,
  };
}

function normalizeGoToAnythingSources(value: unknown): GoToAnythingSourceSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_GO_TO_ANYTHING_SOURCES };
  }
  const candidate = value as Partial<GoToAnythingSourceSettings>;
  return {
    favorites:
      typeof candidate.favorites === "boolean"
        ? candidate.favorites
        : DEFAULT_GO_TO_ANYTHING_SOURCES.favorites,
    libraries:
      typeof candidate.libraries === "boolean"
        ? candidate.libraries
        : DEFAULT_GO_TO_ANYTHING_SOURCES.libraries,
    tabGroups:
      typeof candidate.tabGroups === "boolean"
        ? candidate.tabGroups
        : DEFAULT_GO_TO_ANYTHING_SOURCES.tabGroups,
  };
}

export function normalizeSettingsSnapshot(value: unknown): SettingsSnapshot {
  const fallback = createDefaultSettingsSnapshot();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const candidate = value as Partial<SettingsSnapshot>;
  const visibility = candidate.panelVisibility;
  if (
    typeof candidate.version === "number" &&
    Number.isFinite(candidate.version) &&
    Math.trunc(candidate.version) > SETTINGS_STATE_VERSION
  ) {
    return fallback;
  }
  const density = isDensityPreset(candidate.density)
    ? candidate.density
    : fallback.density;
  const explorerTreeFollowMode = isExplorerTreeFollowMode(
    candidate.explorerTreeFollowMode,
  )
    ? candidate.explorerTreeFollowMode
    : fallback.explorerTreeFollowMode;
  const explorerTreeScrollIntoView =
    typeof candidate.explorerTreeScrollIntoView === "boolean"
      ? candidate.explorerTreeScrollIntoView
      : fallback.explorerTreeScrollIntoView;
  const listerControlLayout = isListerControlLayout(
    candidate.listerControlLayout,
  )
    ? candidate.listerControlLayout
    : fallback.listerControlLayout;
  const listerControlVisibility = isListerControlVisibility(
    candidate.listerControlVisibility,
  )
    ? candidate.listerControlVisibility
    : fallback.listerControlVisibility;
  const newTabItemSeparation = isListerItemSeparation(
    candidate.newTabItemSeparation,
  )
    ? candidate.newTabItemSeparation
    : fallback.newTabItemSeparation;
  const rawAppearance =
    candidate.appearance &&
    typeof candidate.appearance === "object" &&
    !Array.isArray(candidate.appearance)
      ? (candidate.appearance as Partial<AppearanceSettings>)
      : {};
  const requestedThemeId =
    typeof rawAppearance.themeId === "string"
      ? rawAppearance.themeId.trim()
      : "";
  const appearance: AppearanceSettings = {
    source: normalizeThemeSource(rawAppearance.source),
    // Preserve unknown IDs for installed themes and imported profiles. The
    // appearance registry resolves them safely or falls back at runtime.
    themeId:
      requestedThemeId.length > 0
        ? requestedThemeId
        : (getBuiltinTheme(fallback.appearance.themeId)?.id ??
          DEFAULT_THEME_ID),
    uiFontFamily:
      typeof rawAppearance.uiFontFamily === "string" &&
      rawAppearance.uiFontFamily.trim().length > 0
        ? rawAppearance.uiFontFamily.trim()
        : null,
    monospaceFontFamily:
      typeof rawAppearance.monospaceFontFamily === "string" &&
      rawAppearance.monospaceFontFamily.trim().length > 0
        ? rawAppearance.monospaceFontFamily.trim()
        : null,
    radiusPreset: normalizeRadiusPreset(rawAppearance.radiusPreset),
  };
  const iconTheme = normalizeIconThemeSettings(candidate.iconTheme);
  const extensionRegistry = normalizeExtensionRegistrySettings(
    candidate.extensionRegistry,
  );
  const openWithAssociations = normalizeOpenWithAssociations(
    candidate.openWithAssociations,
  );
  const contextMenu = normalizeContextMenuSettings(candidate.contextMenu);
  const viewModeByPath = normalizeViewModeByPath(candidate.viewModeByPath);
  const thumbnailSize =
    typeof candidate.thumbnailSize === "number"
      ? clampThumbnailSize(candidate.thumbnailSize)
      : fallback.thumbnailSize;
  const showTabActionsButton =
    typeof candidate.showTabActionsButton === "boolean"
      ? candidate.showTabActionsButton
      : fallback.showTabActionsButton;
  const showSplitCloseButton =
    typeof candidate.showSplitCloseButton === "boolean"
      ? candidate.showSplitCloseButton
      : fallback.showSplitCloseButton;
  const restoreSplitWorkspace =
    typeof candidate.restoreSplitWorkspace === "boolean"
      ? candidate.restoreSplitWorkspace
      : fallback.restoreSplitWorkspace;
  const paneFeedbackEnabled =
    typeof candidate.paneFeedbackEnabled === "boolean"
      ? candidate.paneFeedbackEnabled
      : fallback.paneFeedbackEnabled;
  const fileDragFromWholeRow =
    typeof candidate.fileDragFromWholeRow === "boolean"
      ? candidate.fileDragFromWholeRow
      : fallback.fileDragFromWholeRow;
  const paneFeedbackColor = normalizeHexColor(candidate.paneFeedbackColor);
  const terminalShellPath =
    typeof candidate.terminalShellPath === "string" &&
    candidate.terminalShellPath.trim().length > 0
      ? candidate.terminalShellPath
      : null;
  const terminalProfiles = normalizeTerminalProfiles(candidate.terminalProfiles);
  const activeTerminalProfileId =
    typeof candidate.activeTerminalProfileId === "string" &&
    terminalProfiles.some((profile) => profile.id === candidate.activeTerminalProfileId)
      ? candidate.activeTerminalProfileId
      : terminalProfiles[0].id;
  const terminalFontSize =
    typeof candidate.terminalFontSize === "number" &&
    Number.isFinite(candidate.terminalFontSize) &&
    candidate.terminalFontSize >= 8 &&
    candidate.terminalFontSize <= 32
      ? candidate.terminalFontSize
      : fallback.terminalFontSize;
  const closeTerminalPanelWhenEmpty =
    typeof candidate.closeTerminalPanelWhenEmpty === "boolean"
      ? candidate.closeTerminalPanelWhenEmpty
      : fallback.closeTerminalPanelWhenEmpty;
  const terminalFontFamily =
    typeof candidate.terminalFontFamily === "string" &&
    candidate.terminalFontFamily.trim().length > 0
      ? candidate.terminalFontFamily
      : null;
  const terminalLineHeight =
    typeof candidate.terminalLineHeight === "number" &&
    Number.isFinite(candidate.terminalLineHeight) &&
    candidate.terminalLineHeight >= MIN_TERMINAL_LINE_HEIGHT &&
    candidate.terminalLineHeight <= MAX_TERMINAL_LINE_HEIGHT
      ? candidate.terminalLineHeight
      : fallback.terminalLineHeight;
  const activityHistoryRetention =
    typeof candidate.activityHistoryRetention === "number" &&
    Number.isFinite(candidate.activityHistoryRetention) &&
    candidate.activityHistoryRetention >= MIN_ACTIVITY_HISTORY_RETENTION &&
    candidate.activityHistoryRetention <= MAX_ACTIVITY_HISTORY_RETENTION
      ? Math.round(candidate.activityHistoryRetention)
      : fallback.activityHistoryRetention;

  return {
    version: SETTINGS_STATE_VERSION,
    dockTabLabels: isDockTabLabels(candidate.dockTabLabels)
      ? candidate.dockTabLabels
      : fallback.dockTabLabels,
    panelVisibility: {
      sidebarFit: visibility?.sidebarFit === "both" || visibility?.sidebarFit === "folders"
        ? visibility.sidebarFit : fallback.panelVisibility.sidebarFit,
      collect: visibility?.collect === "visible" ? "visible" : fallback.panelVisibility.collect,
      diamonds: visibility?.diamonds === "visible" || visibility?.diamonds === "never"
        ? visibility.diamonds : fallback.panelVisibility.diamonds,
      tuckedIndicator: typeof visibility?.tuckedIndicator === "boolean"
        ? visibility.tuckedIndicator : fallback.panelVisibility.tuckedIndicator,
    },
    folderSizeMode: isFolderSizeMode(candidate.folderSizeMode)
      ? candidate.folderSizeMode
      : fallback.folderSizeMode,
    dateFormat: isDateFormat(candidate.dateFormat) ? candidate.dateFormat : fallback.dateFormat,
    keymap: isKeymapPresetId(candidate.keymap) ? candidate.keymap : fallback.keymap,
    keybindingOverrides: normalizeKeybindingOverrides(candidate.keybindingOverrides),
    functionKeyBar: isFunctionKeyBarMode(candidate.functionKeyBar)
      ? candidate.functionKeyBar
      : fallback.functionKeyBar,
    mainToolbarPlacement:
      candidate.mainToolbarPlacement === "titlebar" ||
      candidate.mainToolbarPlacement === "separate"
        ? candidate.mainToolbarPlacement
        : fallback.mainToolbarPlacement,
    windowControlsMode:
      candidate.windowControlsMode === "show" ||
      candidate.windowControlsMode === "hide" ||
      candidate.windowControlsMode === "auto"
        ? candidate.windowControlsMode
        : fallback.windowControlsMode,
    goToAnythingSources: normalizeGoToAnythingSources(
      candidate.goToAnythingSources,
    ),
    explorerTreeFollowMode,
    explorerTreeScrollIntoView,
    explorerSectionConfig: normalizeExplorerSectionConfig(
      candidate.explorerSectionConfig,
    ),
    density,
    listerControlLayout,
    listerControlVisibility,
    newTabItemSeparation,
    appearance,
    iconTheme,
    extensionRegistry,
    openWithAssociations,
    contextMenu,
    viewModeByPath,
    thumbnailSize,
    showTabActionsButton,
    showSplitCloseButton,
    restoreSplitWorkspace,
    paneFeedbackEnabled,
    fileDragFromWholeRow,
    paneFeedbackColor,
    terminalShellPath,
    terminalProfiles,
    activeTerminalProfileId,
    terminalFontSize,
    closeTerminalPanelWhenEmpty,
    terminalFontFamily,
    terminalLineHeight,
    activityHistoryRetention,
    activityBarConfig: normalizeActivityBarConfig(candidate.activityBarConfig),
    mainToolbarConfig: normalizeMainToolbarConfig(candidate.mainToolbarConfig),
    paneActionBarConfig: normalizePaneActionBarConfig(candidate.paneActionBarConfig),
    comparison: normalizeComparisonSettings(candidate.comparison),
    workspaceToolbarConfig: normalizeWorkspaceToolbarConfig(
      candidate.workspaceToolbarConfig,
    ),
    statusBarSegments: normalizeStatusBarSegments(candidate.statusBarSegments),
    fileListColumns: normalizeFileListColumns(candidate.fileListColumns),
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
