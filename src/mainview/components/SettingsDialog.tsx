import {
  For,
  JSX,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
} from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  settingsDialogState,
  type SettingsCategory,
  type SettingsDialogSize,
} from "../state/settingsDialogState";
import { DATE_FORMATS } from "../utils/dateFormat";
import { settingsStore } from "../state/settingsStore";
import { workspaceStore } from "../state/workspaceStore";
import { explorerStore } from "../state/explorerStore";
import { paneStore } from "../state/paneStore";
import { appearanceStore } from "../state/appearanceStore";
import { extensionStore } from "../state/extensionStore";
import { personalLuaStore } from "../state/personalLuaStore";
import { packagedLuaStore } from "../state/packagedLuaStore";
import {
  OPEN_VSX_CATEGORIES,
  openVsxStore,
  type OpenVsxCategory,
} from "../state/openVsxStore";
import { DENSE_POWER_USER_THEME } from "../utils/builtinThemes";
import { isTauriRuntime } from "../utils/tauri";
import {
  searchSettings,
  type SettingsSearchEntry,
} from "../utils/settingsSearchIndex";
import { toastStore } from "../state/toastStore";
import { Select } from "./Select";
import { keyboardShortcutsDialogState } from "../state/keyboardShortcutsDialogState";
import type { FunctionKeyBarMode } from "../utils/keybindings/keyboardSettings";
import type { KeymapPresetId } from "../utils/keybindings/presets";
import { ProductIcon } from "./ProductIcon";
import { FileIcon } from "./FileIcon";
import { isProductIconId } from "../utils/productIconIds";
import {
  availableFileIconThemes,
  availableProductIconThemes,
  iconThemeStore,
  NO_ICON_THEME_ID,
} from "../state/iconThemeStore";
import {
  ACTIVITY_BAR_ICON_CHOICES,
  ACTIVITY_BAR_MODULE_META,
  resolveActivityBarIcon,
} from "../utils/activityBarConfigHelpers";
import {
  WORKSPACE_TOOLBAR_GROUPS,
  type WorkspaceToolbarGroupId,
} from "../utils/workspaceToolbarConfigHelpers";
import {
  DOCK_TAB_LABEL_OPTIONS,
  STATUS_BAR_SEGMENT_IDS,
  type TerminalProfile,
  type StatusBarSegmentId,
} from "../utils/settingsStoreHelpers";
import { COLUMN_LABELS, type ColumnKey } from "../utils/columnLayoutController";
import {
  ALL_COLUMN_KEYS,
  createDefaultFileListColumns,
  moveFileListColumn,
  toggleFileListColumn,
} from "../utils/fileListColumnsHelpers";
import type {
  ListerControlLayout,
  ListerControlVisibility,
  ListerItemSeparation,
} from "../utils/listerPresentationHelpers";
import {
  ACTION_PROVIDER_IDS,
  type ActionProviderId,
} from "../utils/settingsStoreHelpers";
import type {
  ContextMenuExperience,
  ProviderPresentationOverride,
} from "../utils/actionProviderTypes";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import type {
  DiagnosticsInfo,
  LinuxActionProviderStatus,
} from "../../types/tauri.types";
import {
  getDiagnosticsInfo,
  openLogsFolder,
} from "../state/diagnosticsCommands";
import {
  resolveExplorerSectionOrder,
  type ExplorerSectionDropPosition,
} from "../utils/explorerSectionConfigHelpers";
import { TabGroupsSettings } from "./TabGroupsSettings";
import { MainToolbarSettings } from "./MainToolbarSettings";
import { PaneActionBarSettings } from "./PaneActionBarSettings";
import { ComparisonSettings } from "./ComparisonSettings";
import { ContextualHelpButton } from "./ContextualHelpButton";

/**
 * Settings dialog shell for MVP2. Currently hosts the "General" category
 * (migrated from the ActivityBar's quick settings popover). Later MVP2
 * phases register their own preferences here (terminal shell/font, Open
 * With associations, activity history retention, toolbar/activity-bar
 * customization, etc.) rather than each inventing a separate surface.
 */
const categories: ReadonlyArray<{
  id: SettingsCategory;
  label: string;
  group: "Workspace" | "Interface" | "Advanced";
  icon:
    | "gear"
    | "key"
    | "color-mode"
    | "terminal"
    | "tools"
    | "layout"
    | "layout-sidebar-left"
    | "output"
    | "list-selection"
    | "list-tree"
    | "extensions";
}> = [
  { id: "general", label: "General", group: "Workspace", icon: "gear" },
  { id: "keyboard", label: "Keyboard", group: "Workspace", icon: "key" },
  { id: "comparison", label: "Comparison", group: "Workspace", icon: "layout" },
  {
    id: "appearance",
    label: "Appearance",
    group: "Interface",
    icon: "color-mode",
  },
  {
    id: "activityBar",
    label: "Activity Bar",
    group: "Interface",
    icon: "layout-sidebar-left",
  },
  {
    id: "explorer",
    label: "Explorer",
    group: "Interface",
    icon: "list-tree",
  },
  {
    id: "mainToolbar",
    label: "Main Toolbar",
    group: "Interface",
    icon: "layout",
  },
  {
    id: "paneActionBar",
    label: "Pane Action Bar",
    group: "Interface",
    icon: "layout",
  },
  { id: "statusBar", label: "Status Bar", group: "Interface", icon: "output" },
  {
    id: "fileListColumns",
    label: "File List Columns",
    group: "Interface",
    icon: "list-selection",
  },
  {
    id: "fileLister",
    label: "File Lister",
    group: "Interface",
    icon: "list-tree",
  },
  {
    id: "tabGroups",
    label: "Tab Groups",
    group: "Workspace",
    icon: "layout",
  },
  {
    id: "contextMenu",
    label: "Context Menu",
    group: "Interface",
    icon: "list-selection",
  },
  { id: "terminal", label: "Terminal", group: "Workspace", icon: "terminal" },
  {
    id: "fileOps",
    label: "File Operations",
    group: "Workspace",
    icon: "tools",
  },
  {
    id: "extensions",
    label: "Extensions",
    group: "Advanced",
    icon: "extensions",
  },
  {
    id: "diagnostics",
    label: "Diagnostics",
    group: "Advanced",
    icon: "output",
  },
];

const SETTINGS_HELP_TOPICS: Record<SettingsCategory, string> = {
  general: "customizing-the-layout",
  keyboard: "keyboard-reference",
  appearance: "appearance-and-themes",
  activityBar: "customizing-the-layout",
  explorer: "customizing-the-layout",
  mainToolbar: "commands-and-menus",
  paneActionBar: "tabs-and-split-panes",
  comparison: "comparecraft",
  statusBar: "customizing-the-layout",
  fileListColumns: "view-modes",
  fileLister: "view-modes",
  tabGroups: "tabs-and-split-panes",
  contextMenu: "commands-and-menus",
  terminal: "terminal",
  fileOps: "working-with-files",
  extensions: "extensions",
  diagnostics: "customizing-the-layout",
};

const CATEGORY_GROUPS = ["Workspace", "Interface", "Advanced"] as const;

const categoryLabel = (id: SettingsCategory) =>
  categories.find((category) => category.id === id)?.label ?? id;

/** First visible element whose own text contains `label`, widened to its control row. */
function findSettingElement(
  root: HTMLElement | undefined,
  label: string,
): HTMLElement | null {
  if (!root) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || !node.textContent?.includes(label)) continue;
    if (parent.closest(".visually-hidden")) continue;
    return (
      parent.closest<HTMLElement>(
        "label, fieldset, .settings-dialog-field, h3",
      ) ?? parent
    );
  }
  return null;
}

const CONTEXT_MENU_EXPERIENCES: ReadonlyArray<{
  value: ContextMenuExperience;
  label: string;
  description: string;
}> = [
  {
    value: "tycho-rendered",
    label: "Tycho rendered",
    description: "Tycho actions open immediately in one consistent menu.",
  },
  {
    value: "native",
    label: "Native",
    description: "Prefer operating-system provider actions when available.",
  },
  {
    value: "hybrid",
    label: "Hybrid",
    description: "Keep common Tycho actions first and append providers.",
  },
];

const CONTEXT_MENU_PROVIDER_LABELS: Record<ActionProviderId, string> = {
  tycho: "Tycho actions",
  "windows-shell": "Windows Shell",
  "kde-services": "KDE services",
  "gnome-gio": "GNOME services",
  "mac-services": "macOS services",
  plugin: "Plugin providers",
};

const CONTEXT_MENU_PRESENTATIONS: ReadonlyArray<{
  value: ProviderPresentationOverride;
  label: string;
}> = [
  { value: "inherit", label: "Use menu mode" },
  { value: "inline", label: "Inline" },
  { value: "submenu", label: "Submenu" },
  { value: "native", label: "Native" },
  { value: "hidden", label: "Hidden" },
];

function providerPresentationOptions(
  providerId: ActionProviderId,
): ReadonlyArray<{ value: ProviderPresentationOverride; label: string }> {
  if (providerId === "kde-services" || providerId === "gnome-gio") {
    return CONTEXT_MENU_PRESENTATIONS.filter(
      (option) => option.value !== "native",
    );
  }
  return CONTEXT_MENU_PRESENTATIONS;
}

const LISTER_LAYOUT_OPTIONS: ReadonlyArray<{
  value: ListerControlLayout;
  label: string;
  description: string;
}> = [
  {
    value: "clean",
    label: "Clean",
    description:
      "Compact View and Sort capsules open the complete options dialog.",
  },
  {
    value: "balanced",
    label: "Balanced",
    description: "Adaptive command bar keeps common controls visible.",
  },
  {
    value: "section-focus",
    label: "Section Focus",
    description: "Prominent section headers own their sort-direction action.",
  },
  {
    value: "inspector",
    label: "Inspector",
    description: "A slim side rail groups View, Organize and Utility buttons in every visibility mode.",
  },
];

const DENSITY_OPTIONS = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "spacious", label: "Spacious" },
] as const;

const RADIUS_OPTIONS = [
  { value: "square", label: "Square" },
  { value: "subtle", label: "Subtle" },
  { value: "rounded", label: "Rounded" },
] as const;

const KEYMAP_OPTIONS: ReadonlyArray<{ value: KeymapPresetId; label: string }> = [
  { value: "vscode", label: "VS Code" },
  { value: "commander", label: "Commander" },
];

const FUNCTION_KEY_BAR_OPTIONS: ReadonlyArray<{ value: FunctionKeyBarMode; label: string }> = [
  { value: "auto", label: "With Commander" },
  { value: "always", label: "Always" },
  { value: "never", label: "Never" },
];

const STATUS_BAR_SEGMENT_LABELS: Record<StatusBarSegmentId, string> = {
  profile: "Active workspace profile",
  operations: "File operations in progress",
  keymap: "Keymap name (when it is not VS Code)",
  goTo: "Go to Anything shortcut",
  activity: "Notifications (Activity History)",
  selection: "Selection summary (count + total size)",
  sortView: "Sort order / view mode indicators",
  git: "Git branch info",
};

function parseTerminalArgs(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function formatTerminalArgs(args: string[]): string {
  return args.join("\n");
}

function nextTerminalProfileId(existing: TerminalProfile[]): string {
  let index = existing.length + 1;
  while (existing.some((profile) => profile.id === `profile-${index}`)) {
    index += 1;
  }
  return `profile-${index}`;
}

// Representative file names for the icon-theme preview strip: a folder plus a
// spread of language/config types so a user can judge a theme's coverage at a
// glance without opening a project.
const ICON_PREVIEW_FILES: { name: string; isDirectory?: boolean }[] = [
  { name: "src", isDirectory: true },
  { name: "index.ts" },
  { name: "app.tsx" },
  { name: "main.rs" },
  { name: "style.css" },
  { name: "index.html" },
  { name: "data.json" },
  { name: "README.md" },
  { name: "Cargo.toml" },
  { name: "script.py" },
  { name: "image.png" },
  { name: ".gitignore" },
];

// A handful of chrome icons that appear across the activity bar / toolbar, used
// to preview the selected product icon theme.
const ICON_PREVIEW_PRODUCT_ICONS = [
  "files",
  "search",
  "source-control",
  "git-branch",
  "terminal",
  "extensions",
  "settings-gear",
] as const;

export function SettingsDialog(): JSX.Element | null {
  const activeCategory = settingsDialogState.activeCategory;
  const setActiveCategory = settingsDialogState.setActiveCategory;
  const [categoryQuery, setCategoryQuery] = createSignal("");
  const [gnomeGioStatus, setGnomeGioStatus] =
    createSignal<LinuxActionProviderStatus | null>(null);
  const [kdeServiceStatus, setKdeServiceStatus] =
    createSignal<LinuxActionProviderStatus | null>(null);
  const [diagnosticsInfo, setDiagnosticsInfo] =
    createSignal<DiagnosticsInfo | null>(null);
  const settingResults = createMemo(() => searchSettings(categoryQuery()));
  const [activeResultIndex, setActiveResultIndex] = createSignal(-1);
  const visibleCategories = createMemo(() => {
    const query = categoryQuery().trim().toLocaleLowerCase();
    if (query.length === 0) return categories;
    const matchedCategories = new Set(
      settingResults().map((entry) => entry.category),
    );
    return categories.filter(
      (category) =>
        category.label.toLocaleLowerCase().includes(query) ||
        matchedCategories.has(category.id),
    );
  });
  let settingsContentRef: HTMLDivElement | undefined;
  const [sectionHeadings, setSectionHeadings] = createSignal<HTMLElement[]>([]);
  createEffect(() => {
    if (!settingsDialogState.isOpen()) {
      setSectionHeadings([]);
      return;
    }
    const category = activeCategory();
    queueMicrotask(() => {
      if (category !== activeCategory() || !settingsContentRef?.isConnected) return;
      setSectionHeadings(Array.from(settingsContentRef.querySelectorAll<HTMLElement>("h3.settings-dialog-section-title")));
    });
  });
  let highlightTimer: number | undefined;

  const revealSetting = (entry: SettingsSearchEntry) => {
    setActiveCategory(entry.category);
    requestAnimationFrame(() => {
      const target = findSettingElement(settingsContentRef, entry.label);
      if (!target) return;
      target.scrollIntoView({ block: "center" });
      settingsContentRef
        ?.querySelectorAll(".settings-search-highlight")
        .forEach((element) =>
          element.classList.remove("settings-search-highlight"),
        );
      target.classList.add("settings-search-highlight");
      window.clearTimeout(highlightTimer);
      highlightTimer = window.setTimeout(
        () => target.classList.remove("settings-search-highlight"),
        2000,
      );
    });
  };
  onCleanup(() => window.clearTimeout(highlightTimer));

  const handleSearchKeyDown = (event: KeyboardEvent) => {
    const results = settingResults();
    if (results.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveResultIndex(
        (current) => (current + step + results.length) % results.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      revealSetting(results[Math.max(activeResultIndex(), 0)]);
    }
  };
  let themeFileInput: HTMLInputElement | undefined;
  let vsixFileInput: HTMLInputElement | undefined;
  let openVsxSearchQuery = "";
  let resizingDialog = false;
  let resizeStart:
    | { x: number; y: number; width: number; height: number }
    | undefined;
  let dialogRef: HTMLDivElement | undefined;
  let draggingDialog = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  const [dragPosition, setDragPosition] = createSignal(
    settingsDialogState.dialogPosition(),
  );
  const [liveDialogSize, setLiveDialogSize] =
    createSignal<SettingsDialogSize | null>(null);
  const [draggedExplorerSectionId, setDraggedExplorerSectionId] =
    createSignal<string | null>(null);
  const [explorerSectionDropPreview, setExplorerSectionDropPreview] =
    createSignal<{
      targetId: string;
      position: ExplorerSectionDropPosition;
    } | null>(null);
  const [explorerSectionDragGhost, setExplorerSectionDragGhost] = createSignal<{
    label: string;
    x: number;
    y: number;
  } | null>(null);
  let pendingExplorerSectionDrag:
    | {
        sectionId: string;
        label: string;
        startX: number;
        startY: number;
      }
    | undefined;

  const explorerSectionCatalogIds = () =>
    explorerStore.state.sections.map((section) => section.id);
  const orderedExplorerSections = createMemo(() => {
    const sectionsById = new Map(
      explorerStore.state.sections.map((section) => [section.id, section]),
    );
    return resolveExplorerSectionOrder(
      settingsStore.state.explorerSectionConfig,
      explorerSectionCatalogIds(),
    ).flatMap((sectionId) => {
      const section = sectionsById.get(sectionId);
      return section ? [section] : [];
    });
  });

  const resetExplorerSectionDrag = () => {
    pendingExplorerSectionDrag = undefined;
    setDraggedExplorerSectionId(null);
    setExplorerSectionDropPreview(null);
    setExplorerSectionDragGhost(null);
  };

  const updateExplorerSectionDropPreview = (clientX: number, clientY: number) => {
    const sectionId = draggedExplorerSectionId();
    const target = document
      .elementFromPoint(clientX, clientY)
      ?.closest<HTMLElement>("[data-explorer-section-row]");
    const targetId = target?.dataset.explorerSectionRow;
    if (!sectionId || !target || !targetId || targetId === sectionId) {
      setExplorerSectionDropPreview(null);
      return;
    }
    const bounds = target.getBoundingClientRect();
    setExplorerSectionDropPreview({
      targetId,
      position: clientY < bounds.top + bounds.height / 2 ? "before" : "after",
    });
  };

  const handleExplorerSectionPointerMove = (event: PointerEvent) => {
    const pending = pendingExplorerSectionDrag;
    if (!pending) return;
    if (
      !draggedExplorerSectionId() &&
      Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY) < 5
    ) {
      return;
    }
    if (!draggedExplorerSectionId()) {
      setDraggedExplorerSectionId(pending.sectionId);
    }
    setExplorerSectionDragGhost({
      label: pending.label,
      x: event.clientX,
      y: event.clientY,
    });
    updateExplorerSectionDropPreview(event.clientX, event.clientY);
  };

  const finishExplorerSectionDrag = () => {
    const sectionId = draggedExplorerSectionId();
    const preview = explorerSectionDropPreview();
    if (sectionId && preview) {
      settingsStore.dropExplorerSection(
        explorerSectionCatalogIds(),
        sectionId,
        preview.targetId,
        preview.position,
      );
    }
    resetExplorerSectionDrag();
  };

  const constrainDialogSize = (width: number, height: number) => {
    const maxWidth = window.innerWidth * 0.95;
    const maxHeight = window.innerHeight * 0.92;
    return {
      width: Math.max(Math.min(420, maxWidth), Math.min(width, maxWidth)),
      height: Math.max(Math.min(320, maxHeight), Math.min(height, maxHeight)),
    };
  };

  const finishDialogResize = (commit: boolean) => {
    if (commit) {
      const size = liveDialogSize();
      if (size) settingsDialogState.setDialogSize(size.width, size.height);
    }
    resizingDialog = false;
    resizeStart = undefined;
    setLiveDialogSize(null);
  };

  const clampDialogPosition = (x: number, y: number) => {
    if (!dialogRef || typeof window === "undefined") return { x, y };
    const bounds = dialogRef.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(x, window.innerWidth - bounds.width)),
      y: Math.max(0, Math.min(y, window.innerHeight - bounds.height)),
    };
  };

  createEffect(() => {
    if (settingsDialogState.isOpen()) {
      queueMicrotask(() => {
        const savedPosition = settingsDialogState.dialogPosition();
        setDragPosition(
          savedPosition
            ? clampDialogPosition(savedPosition.x, savedPosition.y)
            : null,
        );
        dialogRef
          ?.querySelector<HTMLElement>("[data-settings-dialog-initial-focus]")
          ?.focus();
      });
    }
  });

  createEffect(() => {
    if (!settingsDialogState.isOpen() || activeCategory() !== "contextMenu") {
      return;
    }
    if (!isTauriRuntime()) {
      setGnomeGioStatus(null);
      setKdeServiceStatus(null);
      return;
    }
    void invoke<LinuxActionProviderStatus>("get_gnome_gio_provider_status")
      .then(setGnomeGioStatus)
      .catch(() => setGnomeGioStatus(null));
    void invoke<LinuxActionProviderStatus>("get_kde_service_provider_status")
      .then(setKdeServiceStatus)
      .catch(() => setKdeServiceStatus(null));
  });

  createEffect(() => {
    if (!settingsDialogState.isOpen() || activeCategory() !== "diagnostics") {
      return;
    }
    if (!isTauriRuntime()) {
      setDiagnosticsInfo(null);
      return;
    }
    void getDiagnosticsInfo()
      .then(setDiagnosticsInfo)
      .catch(() => setDiagnosticsInfo(null));
  });

  const handleOpenLogsFolder = async () => {
    try {
      await openLogsFolder();
    } catch {
      toastStore.show({
        message: "Could not open the diagnostics folder.",
        variant: "error",
      });
    }
  };

  const resolvedPaneFeedbackColor = () => {
    // Keep this accessor reactive when the active theme/source changes.
    void appearanceStore.state.resolvedThemeId;
    if (settingsStore.state.paneFeedbackColor) {
      return settingsStore.state.paneFeedbackColor.slice(0, 7);
    }
    if (typeof document === "undefined") return "#58a6ff";
    const accent = getComputedStyle(document.documentElement)
      .getPropertyValue("--theme-accent")
      .trim();
    return /^#[0-9a-f]{6}$/i.test(accent) ? accent : "#58a6ff";
  };

  const selectedTerminalProfile = () =>
    settingsStore.state.terminalProfiles.find(
      (profile) => profile.id === settingsStore.state.activeTerminalProfileId,
    ) ?? settingsStore.state.terminalProfiles[0];

  const setOpenFileListColumns = (columns: ColumnKey[]) => {
    settingsStore.setFileListColumnOrder(columns);
    paneStore.setOpenTabColumns(columns);
  };

  const importTheme = async (file: File | undefined) => {
    if (!file) return;
    try {
      await appearanceStore.installTheme(await file.text());
      toastStore.show({
        message: `Installed theme “${file.name}”.`,
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Theme import failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    } finally {
      if (themeFileInput) themeFileInput.value = "";
    }
  };

  const installExtension = async (file: File | undefined) => {
    if (!file) return;
    try {
      const applied = await extensionStore.installFromVsixFile(file);
      toastStore.show({
        message:
          applied.length > 0
            ? `Installed and applied ${applied.join(", ")}.`
            : `Installed extension “${file.name}”.`,
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Extension install failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    } finally {
      if (vsixFileInput) vsixFileInput.value = "";
    }
  };

  const removeExtension = async (id: string, label: string) => {
    try {
      await extensionStore.remove(id);
      toastStore.show({
        message: `Removed extension “${label}”.`,
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Extension removal failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const setPersonalLuaEnabled = async (enabled: boolean) => {
    try {
      await personalLuaStore.setEnabled(enabled);
      toastStore.show({
        message: enabled
          ? "Personal init.lua loaded."
          : "Personal Lua disabled.",
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Personal Lua update failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const reloadPersonalLua = async () => {
    try {
      await personalLuaStore.reload();
      toastStore.show({
        message: "Personal init.lua reloaded.",
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Personal Lua reload failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const setPersonalLuaProcessAccess = async (approved: boolean) => {
    try {
      if (approved) await personalLuaStore.approveCapabilities();
      else await personalLuaStore.revokeCapabilities();
      toastStore.show({
        message: approved
          ? "Personal Lua process access approved."
          : "Personal Lua process access revoked.",
        variant: approved ? "success" : "warning",
      });
    } catch (error) {
      toastStore.show({
        message: `Personal Lua approval update failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const installLuaPlugin = async () => {
    try {
      await packagedLuaStore.install();
      toastStore.show({ message: "Lua plugin installed.", variant: "success" });
    } catch (error) {
      toastStore.show({
        message: `Lua plugin installation failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const setLuaPluginEnabled = async (pluginId: string, enabled: boolean) => {
    try {
      await packagedLuaStore.setEnabled(pluginId, enabled);
    } catch (error) {
      toastStore.show({
        message: `Lua plugin update failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const reloadLuaPlugin = async (pluginId: string) => {
    try {
      await packagedLuaStore.reload(pluginId);
    } catch (error) {
      toastStore.show({
        message: `Lua plugin reload failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const setLuaPluginProcessAccess = async (
    pluginId: string,
    approved: boolean,
  ) => {
    try {
      if (approved) await packagedLuaStore.approveCapabilities(pluginId);
      else await packagedLuaStore.revokeCapabilities(pluginId);
      toastStore.show({
        message: approved
          ? `${pluginId} process access approved.`
          : `${pluginId} process access revoked.`,
        variant: approved ? "success" : "warning",
      });
    } catch (error) {
      toastStore.show({
        message: `Lua plugin approval update failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const removeLuaPlugin = async (pluginId: string) => {
    try {
      await packagedLuaStore.remove(pluginId);
      toastStore.show({ message: "Lua plugin removed.", variant: "success" });
    } catch (error) {
      toastStore.show({
        message: `Lua plugin removal failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const installOpenVsxExtension = async (
    extension: (typeof openVsxStore.state.results)[number],
  ) => {
    try {
      const applied = await openVsxStore.install(extension);
      toastStore.show({
        message:
          applied.length > 0
            ? `Installed and applied ${applied.join(", ")}.`
            : `Installed extension “${extension.displayName}”.`,
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Open VSX installation failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  return (
    <Show when={settingsDialogState.isOpen()}>
      <div
        class="settings-dialog-overlay"
        onClick={(event) => {
          if (event.currentTarget === event.target) {
            settingsDialogState.close();
          }
        }}
      >
        <div
          ref={(element) => {
            dialogRef = element;
          }}
          class="settings-dialog"
          style={{
            width: liveDialogSize()
              ? `${liveDialogSize()!.width}px`
              : settingsDialogState.dialogSize()
                ? `min(${settingsDialogState.dialogSize()!.width}px, 95vw)`
                : undefined,
            height: liveDialogSize()
              ? `${liveDialogSize()!.height}px`
              : settingsDialogState.dialogSize()
                ? `min(${settingsDialogState.dialogSize()!.height}px, 92vh)`
                : undefined,
            position: dragPosition() ? "fixed" : undefined,
            left: dragPosition() ? `${dragPosition()!.x}px` : undefined,
            top: dragPosition() ? `${dragPosition()!.y}px` : undefined,
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.defaultPrevented) {
              event.preventDefault();
              settingsDialogState.close();
              return;
            }
            trapModalFocus(event, dialogRef);
          }}
        >
          <header
            class="settings-dialog-header"
            onPointerDown={(event) => {
              if (typeof window !== "undefined" && window.innerWidth <= 620) {
                return;
              }
              if (
                !event.currentTarget.contains(event.target as Node) ||
                (event.target as HTMLElement).closest("button") ||
                !dialogRef
              ) {
                return;
              }
              const bounds = dialogRef.getBoundingClientRect();
              draggingDialog = true;
              dragOffsetX = event.clientX - bounds.left;
              dragOffsetY = event.clientY - bounds.top;
              event.currentTarget.setPointerCapture(event.pointerId);
              event.preventDefault();
            }}
            onPointerMove={(event) => {
              if (!draggingDialog) return;
              setDragPosition(
                clampDialogPosition(
                  event.clientX - dragOffsetX,
                  event.clientY - dragOffsetY,
                ),
              );
            }}
            onPointerUp={(event) => {
              if (!draggingDialog) return;
              draggingDialog = false;
              event.currentTarget.releasePointerCapture(event.pointerId);
              const position = dragPosition();
              if (position) {
                settingsDialogState.setDialogPosition(position.x, position.y);
              }
            }}
          >
            <h2 class="settings-dialog-title">Settings</h2>
            <span class="settings-profile">Profile: {workspaceStore.getActiveProfileName() ?? "Default"}</span>
            <Show when={sectionHeadings().length > 1}>
              <div class="settings-section-jump">
                <Select
                  ariaLabel="Jump to section"
                  value=""
                  options={[
                    { value: "", label: "Jump to section", disabled: true },
                    ...sectionHeadings().map((heading, index) => ({
                      label: heading.textContent?.trim() ?? "",
                      value: String(index),
                    })),
                  ]}
                  onChange={(value) => {
                    const heading = sectionHeadings()[Number(value)];
                    if (!heading) return;
                    heading.tabIndex = -1;
                    heading.scrollIntoView({ block: "start" });
                    queueMicrotask(() => heading.focus({ preventScroll: true }));
                  }}
                />
              </div>
            </Show>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton
                topicId={SETTINGS_HELP_TOPICS[activeCategory()]}
                label="Open help for the active Settings category"
              />
              <button
                class="settings-dialog-reset-size"
                type="button"
                aria-label="Reset settings window size and position"
                title="Reset settings window size and position"
                onClick={() => {
                  settingsDialogState.resetDialogSize();
                  setDragPosition(null);
                }}
              >
                <ProductIcon icon="refresh" />
              </button>
              <button
                class="settings-dialog-close"
                type="button"
                data-settings-dialog-initial-focus
                aria-label="Close settings"
                onClick={() => settingsDialogState.close()}
              >
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>

          <button
            class="settings-dialog-resize-handle"
            type="button"
            aria-label="Resize settings window"
            title="Resize settings window"
            onPointerDown={(event) => {
              if (event.button !== 0 || !dialogRef) return;
              const bounds = dialogRef.getBoundingClientRect();
              resizingDialog = true;
              resizeStart = {
                x: event.clientX,
                y: event.clientY,
                width: bounds.width,
                height: bounds.height,
              };
              event.currentTarget.setPointerCapture(event.pointerId);
              event.preventDefault();
              event.stopPropagation();
            }}
            onPointerMove={(event) => {
              if (!resizingDialog || !resizeStart) return;
              setLiveDialogSize(
                constrainDialogSize(
                  resizeStart.width + event.clientX - resizeStart.x,
                  resizeStart.height + event.clientY - resizeStart.y,
                ),
              );
            }}
            onPointerUp={() => finishDialogResize(true)}
            onPointerCancel={() => finishDialogResize(false)}
            onKeyDown={(event) => {
              if (!event.key.startsWith("Arrow") || !dialogRef) return;
              event.preventDefault();
              const bounds = dialogRef.getBoundingClientRect();
              const step = event.shiftKey ? 64 : 16;
              const width =
                bounds.width +
                (event.key === "ArrowRight"
                  ? step
                  : event.key === "ArrowLeft"
                    ? -step
                    : 0);
              const height =
                bounds.height +
                (event.key === "ArrowDown"
                  ? step
                  : event.key === "ArrowUp"
                    ? -step
                    : 0);
              const size = constrainDialogSize(width, height);
              settingsDialogState.setDialogSize(size.width, size.height);
            }}
          />

          <div class="settings-dialog-body">
            <nav
              class="settings-dialog-categories"
              aria-label="Settings categories"
            >
              <label class="settings-dialog-category-search">
                <ProductIcon icon="search" size={15} />
                <input
                  type="search"
                  value={categoryQuery()}
                  placeholder="Search settings"
                  aria-label="Search settings"
                  role="combobox"
                  aria-expanded={settingResults().length > 0}
                  aria-controls="settings-search-results"
                  aria-activedescendant={
                    activeResultIndex() >= 0
                      ? `settings-search-result-${activeResultIndex()}`
                      : undefined
                  }
                  onInput={(event) => {
                    setCategoryQuery(event.currentTarget.value);
                    setActiveResultIndex(-1);
                  }}
                  onKeyDown={handleSearchKeyDown}
                />
              </label>
              <Show when={settingResults().length > 0}>
                <ul
                  id="settings-search-results"
                  class="settings-search-results"
                  role="listbox"
                  aria-label="Matching settings"
                >
                  <For each={settingResults()}>
                    {(entry, index) => (
                      <li
                        id={`settings-search-result-${index()}`}
                        role="option"
                        aria-selected={activeResultIndex() === index()}
                        class="settings-search-result"
                        classList={{
                          "is-active": activeResultIndex() === index(),
                        }}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setActiveResultIndex(index());
                          revealSetting(entry);
                        }}
                      >
                        <span class="settings-search-result-label">
                          {entry.label}
                        </span>
                        <span class="settings-search-result-category">
                          {categoryLabel(entry.category)}
                        </span>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
              <For each={CATEGORY_GROUPS}>
                {(group) => {
                  const groupedCategories = () =>
                    visibleCategories().filter(
                      (category) => category.group === group,
                    );
                  return (
                    <Show when={groupedCategories().length > 0}>
                      <div class="settings-dialog-category-group">
                        <div class="settings-dialog-category-group-label">
                          {group}
                        </div>
                        <For each={groupedCategories()}>
                          {(category) => (
                            <button
                              class={`settings-dialog-category${
                                activeCategory() === category.id
                                  ? " is-active"
                                  : ""
                              }`}
                              aria-current={
                                activeCategory() === category.id
                                  ? "page"
                                  : undefined
                              }
                              onClick={() => setActiveCategory(category.id)}
                            >
                              <ProductIcon icon={category.icon} size={16} />
                              <span>{category.label}</span>
                            </button>
                          )}
                        </For>
                      </div>
                    </Show>
                  );
                }}
              </For>
              <Show when={visibleCategories().length === 0}>
                <p class="settings-dialog-category-empty">No settings found.</p>
              </Show>
            </nav>

            <div class="settings-dialog-content" ref={settingsContentRef}>
              <Show when={activeCategory() === "general"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Go to Anything</h3>
                  <p class="settings-dialog-hint">
                    Choose which sources appear when you type @. These choices
                    are saved with this workspace profile.
                  </p>
                  <div class="settings-dialog-checkbox-grid">
                    <label class="settings-dialog-checkbox">
                      <input
                        type="checkbox"
                        checked={settingsStore.state.goToAnythingSources.favorites}
                        onChange={(event) =>
                          settingsStore.setGoToAnythingSourceEnabled(
                            "favorites",
                            event.currentTarget.checked,
                          )
                        }
                      />
                      Favorites and Quick Access
                    </label>
                    <label class="settings-dialog-checkbox">
                      <input
                        type="checkbox"
                        checked={settingsStore.state.goToAnythingSources.libraries}
                        onChange={(event) =>
                          settingsStore.setGoToAnythingSourceEnabled(
                            "libraries",
                            event.currentTarget.checked,
                          )
                        }
                      />
                      Libraries
                    </label>
                    <label class="settings-dialog-checkbox">
                      <input
                        type="checkbox"
                        checked={settingsStore.state.goToAnythingSources.tabGroups}
                        onChange={(event) =>
                          settingsStore.setGoToAnythingSourceEnabled(
                            "tabGroups",
                            event.currentTarget.checked,
                          )
                        }
                      />
                      Saved tab groups
                    </label>
                  </div>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Explorer navigation
                  </h3>
                  <div
                    class="lister-layout-options"
                    role="radiogroup"
                    aria-label="Explorer tree following"
                  >
                    <For
                      each={[
                        {
                          value: "keep-following" as const,
                          label: "Keep following",
                          description:
                            "Reopen the tab's source section on the next navigation.",
                        },
                        {
                          value: "respect-collapse" as const,
                          label: "Respect collapsed source",
                          description:
                            "Pause tree following until you expand the source section.",
                        },
                      ]}
                    >
                      {(option) => (
                        <label
                          class="lister-layout-option"
                          classList={{
                            "is-selected":
                              settingsStore.state.explorerTreeFollowMode ===
                              option.value,
                          }}
                        >
                          <input
                            type="radio"
                            name="explorer-tree-follow-mode"
                            value={option.value}
                            checked={
                              settingsStore.state.explorerTreeFollowMode ===
                              option.value
                            }
                            onChange={() =>
                              settingsStore.setExplorerTreeFollowMode(
                                option.value,
                              )
                            }
                          />
                          <span class="lister-layout-option-title">
                            {option.label}
                          </span>
                          <span class="lister-layout-option-description">
                            {option.description}
                          </span>
                        </label>
                      )}
                    </For>
                  </div>
                  <label class="settings-dialog-checkbox">
                    <input
                      type="checkbox"
                      checked={settingsStore.state.explorerTreeScrollIntoView}
                      onChange={(event) =>
                        settingsStore.setExplorerTreeScrollIntoView(
                          event.currentTarget.checked,
                        )
                      }
                    />
                    <span>
                      Scroll highlighted directory into the visible tree area
                    </span>
                  </label>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Pane display</h3>
                  <div class="settings-dialog-checkbox-grid">
                    <label class="settings-dialog-checkbox">
                      <input
                        type="checkbox"
                        checked={settingsStore.state.showSplitCloseButton}
                        onChange={(e) =>
                          settingsStore.setShowSplitCloseButton(
                            e.currentTarget.checked,
                          )
                        }
                      />
                      Show close button on split panes
                    </label>
                    <label class="settings-dialog-checkbox">
                      <input
                        type="checkbox"
                        checked={settingsStore.state.restoreSplitWorkspace}
                        onChange={(e) =>
                          settingsStore.setRestoreSplitWorkspace(
                            e.currentTarget.checked,
                          )
                        }
                      />
                      Restore split workspace when opening this profile
                    </label>
                  </div>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Pane feedback</h3>
                  <label class="settings-dialog-checkbox">
                    <input
                      type="checkbox"
                      checked={settingsStore.state.paneFeedbackEnabled}
                      onChange={(e) =>
                        settingsStore.setPaneFeedbackEnabled(
                          e.currentTarget.checked,
                        )
                      }
                    />
                    Highlight the active pane and drag destination
                  </label>
                  <p class="settings-dialog-hint">
                    Only shown while the file lister is split. The destination
                    callout remains hidden in single-pane mode.
                  </p>
                  <div class="pane-feedback-color-setting">
                    <label class="settings-dialog-field">
                      <span>Feedback color</span>
                      <input
                        type="color"
                        aria-label="Pane feedback color"
                        value={resolvedPaneFeedbackColor()}
                        onInput={(e) =>
                          settingsStore.setPaneFeedbackColor(
                            e.currentTarget.value,
                          )
                        }
                      />
                    </label>
                    <button
                      type="button"
                      class="settings-dialog-secondary-button"
                      disabled={settingsStore.state.paneFeedbackColor === null}
                      onClick={() => settingsStore.setPaneFeedbackColor(null)}
                    >
                      Use theme accent
                    </button>
                    <span class="pane-feedback-color-source">
                      {settingsStore.state.paneFeedbackColor
                        ? settingsStore.state.paneFeedbackColor
                        : "Theme accent"}
                    </span>
                  </div>
                </section>
              </Show>

              <Show when={activeCategory() === "tabGroups"}>
                <TabGroupsSettings />
              </Show>

              <Show when={activeCategory() === "appearance"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Color theme</h3>
                  <div class="settings-dialog-field-grid">
                    <label class="settings-dialog-field">
                      <span>Theme source</span>
                      <Select
                        ariaLabel="Theme source"
                        value={settingsStore.state.appearance.source}
                        options={[
                          { value: "tycho", label: "Tycho" },
                          { value: "system", label: "System" },
                          ...(appearanceStore.isOmarchyAvailable()
                            ? [{ value: "omarchy", label: "Omarchy" }]
                            : []),
                        ]}
                        onChange={(value) =>
                          settingsStore.setThemeSource(
                            value as "tycho" | "system" | "omarchy",
                          )
                        }
                      />
                    </label>
                    <Show
                      when={settingsStore.state.appearance.source === "tycho"}
                    >
                      <label class="settings-dialog-field">
                        <span>Theme</span>
                        <Select
                          ariaLabel="Tycho theme"
                          value={settingsStore.state.appearance.themeId}
                          options={appearanceStore.themes().map((theme) => ({
                            value: theme.id,
                            label: theme.name,
                          }))}
                          onChange={(value) => settingsStore.setThemeId(value)}
                        />
                      </label>
                    </Show>
                  </div>

                  <div
                    class="theme-preview-grid"
                    aria-label="Theme color preview"
                  >
                    <For
                      each={[
                        ["Surface", "--theme-surface"],
                        ["Panel", "--theme-surface-panel"],
                        ["Text", "--theme-text"],
                        ["Accent", "--theme-accent"],
                        ["Success", "--theme-success"],
                        ["Error", "--theme-error"],
                      ]}
                    >
                      {([label, color]) => (
                        <div class="theme-preview-swatch">
                          <span
                            style={{ background: `var(${color})` }}
                            aria-hidden="true"
                          />
                          {label}
                        </div>
                      )}
                    </For>
                  </div>

                  <Show
                    when={settingsStore.state.appearance.source === "system"}
                  >
                    <p class="settings-dialog-hint" role="status">
                      Following the operating system’s{" "}
                      {appearanceStore.state.systemAppearance} appearance.
                    </p>
                  </Show>
                  <Show
                    when={settingsStore.state.appearance.source === "omarchy"}
                  >
                    <div
                      class="settings-dialog-external-status"
                      aria-live="polite"
                    >
                      <span>
                        {appearanceStore.state.syncing
                          ? "Synchronizing Omarchy…"
                          : appearanceStore.state.externalTheme
                            ? `Following ${appearanceStore.state.externalTheme.activeThemeName}`
                            : "Using the System fallback"}
                      </span>
                      <button
                        type="button"
                        class="settings-dialog-secondary-button"
                        disabled={appearanceStore.state.syncing}
                        onClick={() =>
                          void appearanceStore.refreshExternalSource()
                        }
                      >
                        Refresh
                      </button>
                    </div>
                  </Show>
                  <Show when={appearanceStore.state.error}>
                    <p class="settings-dialog-error" role="status">
                      {appearanceStore.state.error}
                    </p>
                  </Show>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Icon theme</h3>
                  {iconThemeStore.state.revision && null}
                  <label class="settings-dialog-field">
                    <span>File icons</span>
                    <Select
                      ariaLabel="File icon theme"
                      value={settingsStore.state.iconTheme.fileIconThemeId}
                      options={[
                        { value: NO_ICON_THEME_ID, label: "None" },
                        ...availableFileIconThemes().map((theme) => ({
                          value: theme.id,
                          label: theme.label,
                        })),
                      ]}
                      onChange={(value) =>
                        settingsStore.setFileIconTheme(value)
                      }
                    />
                  </label>

                  <div
                    class="icon-theme-preview"
                    aria-label="File icon theme preview"
                  >
                    <For each={ICON_PREVIEW_FILES}>
                      {(entry) => (
                        <span class="icon-theme-preview-item">
                          <FileIcon
                            name={entry.name}
                            isDirectory={entry.isDirectory}
                            size={18}
                          />
                          <span class="icon-theme-preview-label">
                            {entry.name}
                          </span>
                        </span>
                      )}
                    </For>
                  </div>

                  <label class="settings-dialog-field">
                    <span>Product icons</span>
                    <Select
                      ariaLabel="Product icon theme"
                      value={settingsStore.state.iconTheme.productIconThemeId}
                      options={[
                        { value: NO_ICON_THEME_ID, label: "None" },
                        ...availableProductIconThemes().map((theme) => ({
                          value: theme.id,
                          label: theme.label,
                        })),
                      ]}
                      onChange={(value) =>
                        settingsStore.setProductIconTheme(value)
                      }
                    />
                  </label>

                  <div
                    class="icon-theme-preview icon-theme-preview-product"
                    aria-label="Product icon theme preview"
                  >
                    <For each={ICON_PREVIEW_PRODUCT_ICONS}>
                      {(icon) => (
                        <span class="icon-theme-preview-item">
                          <ProductIcon icon={icon} size={18} />
                        </span>
                      )}
                    </For>
                  </div>

                  <Show when={iconThemeStore.state.error}>
                    <p class="settings-dialog-error" role="status">
                      {iconThemeStore.state.error}
                    </p>
                  </Show>
                  <button
                    type="button"
                    class="settings-dialog-secondary-button"
                    onClick={() => settingsStore.resetIconTheme()}
                  >
                    Reset icon theme
                  </button>
                  <p class="settings-dialog-hint">
                    Icon themes are local, declarative artwork and cannot run
                    code.
                  </p>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Style</h3>
                  <div class="settings-dialog-field-grid">
                    <div class="settings-dialog-field">
                      <span>Layout density</span>
                      <div
                        class="settings-toggle-group appearance-style-toggle-group"
                        role="group"
                        aria-label="Appearance layout density"
                      >
                        <For each={DENSITY_OPTIONS}>
                          {(option) => (
                            <button
                              type="button"
                              class="settings-toggle-button"
                              aria-pressed={
                                settingsStore.state.density === option.value
                              }
                              onClick={() =>
                                settingsStore.setDensity(option.value)
                              }
                            >
                              {option.label}
                            </button>
                          )}
                        </For>
                      </div>
                    </div>
                    <div class="settings-dialog-field">
                      <span>Corner radius</span>
                      <div
                        class="settings-toggle-group appearance-style-toggle-group"
                        role="group"
                        aria-label="Corner radius"
                      >
                        <For each={RADIUS_OPTIONS}>
                          {(option) => (
                            <button
                              type="button"
                              class="settings-toggle-button"
                              aria-pressed={
                                settingsStore.state.appearance.radiusPreset ===
                                option.value
                              }
                              onClick={() =>
                                settingsStore.setRadiusPreset(option.value)
                              }
                            >
                              {option.label}
                            </button>
                          )}
                        </For>
                      </div>
                    </div>
                  </div>
                  <div class="settings-dialog-field-grid">
                    <label class="settings-dialog-field">
                      <span>UI font family</span>
                      <input
                        type="text"
                        value={
                          settingsStore.state.appearance.uiFontFamily ?? ""
                        }
                        placeholder="System default"
                        onInput={(event) =>
                          settingsStore.setUiFontFamily(
                            event.currentTarget.value,
                          )
                        }
                      />
                    </label>
                    <label class="settings-dialog-field">
                      <span>Monospace font family</span>
                      <input
                        type="text"
                        value={
                          settingsStore.state.appearance.monospaceFontFamily ??
                          ""
                        }
                        placeholder="System monospace"
                        onInput={(event) =>
                          settingsStore.setMonospaceFontFamily(
                            event.currentTarget.value,
                          )
                        }
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    class="settings-dialog-secondary-button"
                    onClick={() => settingsStore.resetAppearance()}
                  >
                    Reset appearance
                  </button>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Installed themes
                  </h3>
                  <Show
                    when={isTauriRuntime()}
                    fallback={
                      <p class="settings-dialog-hint">
                        Local theme packs are available in the desktop app.
                      </p>
                    }
                  >
                    <input
                      ref={themeFileInput}
                      class="visually-hidden"
                      type="file"
                      accept="application/json,.json"
                      aria-label="Choose theme JSON"
                      onChange={(event) =>
                        void importTheme(event.currentTarget.files?.[0])
                      }
                    />
                    <button
                      type="button"
                      class="settings-dialog-secondary-button"
                      onClick={() => themeFileInput?.click()}
                    >
                      Import theme…
                    </button>
                    <For each={appearanceStore.state.installedThemes}>
                      {(theme) => (
                        <div class="settings-dialog-installed-theme">
                          <span>{theme.name}</span>
                          <button
                            type="button"
                            class="settings-dialog-secondary-button"
                            onClick={() =>
                              void appearanceStore.removeTheme(theme.id)
                            }
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </For>
                  </Show>
                  <p class="settings-dialog-hint">
                    Built-in default: {DENSE_POWER_USER_THEME.name}. Theme packs
                    are local, declarative JSON and cannot run code.
                  </p>
                </section>
              </Show>

              <Show when={activeCategory() === "extensions"}>
                <section class="settings-dialog-section">
                  <Show when={isTauriRuntime()}>
                    <div class="settings-dialog-workflow-block">
                      <h3 class="settings-dialog-section-title">
                        Personal Lua
                      </h3>
                      <label class="settings-dialog-checkbox">
                        <input
                          type="checkbox"
                          checked={personalLuaStore.status().enabled}
                          onInput={(event) =>
                            void setPersonalLuaEnabled(
                              event.currentTarget.checked,
                            )
                          }
                        />
                        Enable local `lua/init.lua`
                      </label>
                      <p class="settings-dialog-hint">
                        {personalLuaStore.status().loaded
                          ? `${personalLuaStore.status().commandCount} command(s) loaded.`
                          : "Personal Lua is inactive."}
                      </p>
                      <Show
                        when={personalLuaStore
                          .status()
                          .requestedCapabilities.includes("processRun")}
                      >
                        <p class="settings-dialog-hint">
                          Process access can run arbitrary local executables
                          with arguments. Approval is stored only on this device
                          and is revoked when the requested capability set
                          changes.
                        </p>
                        <button
                          type="button"
                          class="settings-dialog-secondary-button"
                          onClick={() =>
                            void setPersonalLuaProcessAccess(
                              personalLuaStore.status().approvalRequired,
                            )
                          }
                        >
                          {personalLuaStore.status().approvalRequired
                            ? "Allow process access"
                            : "Revoke process access"}
                        </button>
                      </Show>
                      <Show when={personalLuaStore.error()}>
                        {(message) => (
                          <p class="settings-dialog-hint" role="status">
                            {message()}
                          </p>
                        )}
                      </Show>
                      <button
                        type="button"
                        class="settings-dialog-secondary-button"
                        disabled={!personalLuaStore.status().enabled}
                        onClick={() => void reloadPersonalLua()}
                      >
                        Reload
                      </button>
                    </div>
                    <div class="settings-dialog-workflow-block">
                      <h3 class="settings-dialog-section-title">Lua plugins</h3>
                      <button
                        type="button"
                        class="settings-dialog-secondary-button"
                        onClick={() => void installLuaPlugin()}
                      >
                        Install Lua plugin folder…
                      </button>
                      <For each={packagedLuaStore.plugins()}>
                        {(plugin) => (
                          <div class="settings-dialog-installed-theme">
                            <span>{plugin.id}</span>
                            <Show
                              when={plugin.requestedCapabilities.includes(
                                "processRun",
                              )}
                            >
                              <span class="settings-dialog-hint">
                                Can run arbitrary local executables
                              </span>
                              <button
                                type="button"
                                class="settings-dialog-secondary-button"
                                onClick={() =>
                                  void setLuaPluginProcessAccess(
                                    plugin.id,
                                    plugin.approvalRequired,
                                  )
                                }
                              >
                                {plugin.approvalRequired
                                  ? "Allow process access"
                                  : "Revoke process access"}
                              </button>
                            </Show>
                            <label class="settings-dialog-checkbox">
                              <input
                                type="checkbox"
                                checked={plugin.enabled}
                                onInput={(event) =>
                                  void setLuaPluginEnabled(
                                    plugin.id,
                                    event.currentTarget.checked,
                                  )
                                }
                              />
                              Enable
                            </label>
                            <button
                              type="button"
                              class="settings-dialog-secondary-button"
                              disabled={!plugin.enabled}
                              onClick={() => void reloadLuaPlugin(plugin.id)}
                            >
                              Reload
                            </button>
                            <button
                              type="button"
                              class="settings-dialog-secondary-button"
                              onClick={() => void removeLuaPlugin(plugin.id)}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </For>
                      <Show when={packagedLuaStore.error()}>
                        {(message) => (
                          <p class="settings-dialog-hint" role="status">
                            {message()}
                          </p>
                        )}
                      </Show>
                    </div>
                  </Show>
                  <h3 class="settings-dialog-section-title">
                    Installed extensions
                  </h3>
                  <Show
                    when={isTauriRuntime()}
                    fallback={
                      <p class="settings-dialog-hint">
                        Extensions can be installed in the desktop app.
                      </p>
                    }
                  >
                    <div class="settings-dialog-workflow-block">
                      <h3 class="settings-dialog-section-title">
                        Local installation
                      </h3>
                      <input
                        ref={vsixFileInput}
                        class="visually-hidden"
                        type="file"
                        accept=".vsix,application/zip"
                        aria-label="Choose extension VSIX"
                        onChange={(event) =>
                          void installExtension(event.currentTarget.files?.[0])
                        }
                      />
                      <button
                        type="button"
                        class="settings-dialog-secondary-button"
                        disabled={extensionStore.state.loading}
                        onClick={() => vsixFileInput?.click()}
                      >
                        Install from VSIX…
                      </button>
                      <p class="settings-dialog-hint">
                        Import a VS Code-compatible `.vsix` from this computer.
                      </p>
                    </div>
                    <h3 class="settings-dialog-section-title settings-dialog-section-title-spaced">
                      Open VSX registry
                    </h3>
                    <label class="settings-dialog-checkbox">
                      <input
                        type="checkbox"
                        checked={settingsStore.state.extensionRegistry.enabled}
                        onInput={(event) =>
                          settingsStore.setExtensionRegistryEnabled(
                            event.currentTarget.checked,
                          )
                        }
                      />
                      Enable extension browsing
                    </label>
                    <label class="settings-dialog-field">
                      <span>Registry origin</span>
                      <input
                        type="url"
                        value={settingsStore.state.extensionRegistry.url}
                        disabled={
                          !settingsStore.state.extensionRegistry.enabled
                        }
                        onChange={(event) =>
                          settingsStore.setExtensionRegistryUrl(
                            event.currentTarget.value,
                          )
                        }
                      />
                    </label>
                    <div class="settings-dialog-row settings-dialog-row-actions">
                      <label class="settings-dialog-field">
                        <span>Extension category</span>
                        <Select
                          ariaLabel="Open VSX extension category"
                          value={openVsxStore.state.category}
                          options={OPEN_VSX_CATEGORIES.map((category) => ({
                            value: category,
                            label: category,
                          }))}
                          disabled={
                            !settingsStore.state.extensionRegistry.enabled
                          }
                          onChange={(value) =>
                            openVsxStore.setCategory(value as OpenVsxCategory)
                          }
                        />
                      </label>
                      <label class="settings-dialog-field">
                        <span>Search extensions</span>
                        <input
                          type="search"
                          placeholder="Theme name or publisher"
                          disabled={
                            !settingsStore.state.extensionRegistry.enabled
                          }
                          onInput={(event) => {
                            openVsxSearchQuery = event.currentTarget.value;
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void openVsxStore.search(openVsxSearchQuery);
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        class="settings-dialog-secondary-button"
                        disabled={
                          !settingsStore.state.extensionRegistry.enabled ||
                          openVsxStore.state.searching
                        }
                        onClick={() =>
                          void openVsxStore.search(openVsxSearchQuery)
                        }
                      >
                        {openVsxStore.state.searching ? "Searching…" : "Search"}
                      </button>
                    </div>
                    <Show when={openVsxStore.state.error}>
                      <p class="settings-dialog-error" role="alert">
                        {openVsxStore.state.error}
                      </p>
                    </Show>
                    <Show when={openVsxStore.state.installingMessage}>
                      <p class="settings-dialog-hint" aria-live="polite">
                        {openVsxStore.state.installingMessage}
                      </p>
                    </Show>
                    <For each={openVsxStore.state.results}>
                      {(extension) => {
                        const id = () =>
                          `${extension.namespace}.${extension.name}-${extension.version}`;
                        return (
                          <div class="settings-dialog-installed-theme">
                            <span>
                              {extension.displayName} · {extension.namespace}
                              {` · ${extension.category}`}
                              <Show when={extension.license}>
                                {` · ${extension.license}`}
                              </Show>
                              <Show when={extension.downloadCount !== null}>
                                {` · ${extension.downloadCount?.toLocaleString()} downloads`}
                              </Show>
                            </span>
                            <button
                              type="button"
                              class="settings-dialog-secondary-button"
                              disabled={
                                openVsxStore.state.installingId !== null
                              }
                              onClick={() =>
                                void installOpenVsxExtension(extension)
                              }
                            >
                              {openVsxStore.state.installingId === id()
                                ? "Installing…"
                                : "Install"}
                            </button>
                          </div>
                        );
                      }}
                    </For>
                    <p class="settings-dialog-hint">
                      Downloads from Open VSX. HTTPS is required, except for a
                      local loopback registry.
                    </p>
                    <div class="settings-dialog-workflow-block">
                      <h3 class="settings-dialog-section-title">
                        Installed extensions
                      </h3>
                      <Show when={extensionStore.state.error}>
                        <p class="settings-dialog-hint" role="alert">
                          {extensionStore.state.error}
                        </p>
                      </Show>
                      <For each={extensionStore.state.installed}>
                        {(extension) => (
                          <div class="settings-dialog-installed-theme">
                            <span>
                              {extension.displayName ?? extension.name}
                              <Show
                                when={extension.contributes.themes.length > 0}
                              >
                                {" "}
                                · {extension.contributes.themes.length} theme(s)
                              </Show>
                              <Show
                                when={
                                  extension.contributes.iconThemes.length > 0 ||
                                  extension.contributes.productIconThemes
                                    .length > 0
                                }
                              >
                                {" "}
                                · icon set
                              </Show>
                            </span>
                            <button
                              type="button"
                              class="settings-dialog-secondary-button"
                              disabled={extensionStore.state.loading}
                              onClick={() =>
                                void removeExtension(
                                  extension.id,
                                  extension.displayName ?? extension.name,
                                )
                              }
                            >
                              Uninstall
                            </button>
                          </div>
                        )}
                      </For>
                      <Show when={extensionStore.state.installed.length === 0}>
                        <p class="settings-dialog-hint">
                          No extensions installed yet. Import a `.vsix` (for
                          example a VS Code color or icon theme) to add it here.
                        </p>
                      </Show>
                    </div>
                  </Show>
                  <p class="settings-dialog-hint">
                    Only declarative contributions (color themes, icon themes)
                    are applied. Extension code is never executed.
                  </p>
                </section>
              </Show>

              <Show when={activeCategory() === "terminal"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Panel behavior</h3>
                  <div class="settings-dialog-row">
                    <label class="settings-dialog-check">
                      <input
                        type="checkbox"
                        checked={
                          settingsStore.state.closeTerminalPanelWhenEmpty
                        }
                        onChange={(event) =>
                          settingsStore.setCloseTerminalPanelWhenEmpty(
                            event.currentTarget.checked,
                          )
                        }
                      />
                      <span>Close Terminal panel when the last tab closes</span>
                    </label>
                  </div>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Profiles</h3>
                  <div class="settings-dialog-row">
                    <label class="settings-dialog-field">
                      <span>Active terminal profile</span>
                      <Select
                        ariaLabel="Active terminal profile"
                        value={settingsStore.state.activeTerminalProfileId}
                        options={settingsStore.state.terminalProfiles.map(
                          (profile) => ({
                            value: profile.id,
                            label: profile.name,
                          }),
                        )}
                        onChange={(value) =>
                          settingsStore.setActiveTerminalProfile(value)
                        }
                      />
                    </label>
                  </div>
                  <div class="settings-dialog-row settings-dialog-row-actions">
                    <button
                      type="button"
                      class="settings-dialog-btn"
                      onClick={() => {
                        const id = nextTerminalProfileId(
                          settingsStore.state.terminalProfiles,
                        );
                        settingsStore.addTerminalProfile({
                          id,
                          name: `Profile ${settingsStore.state.terminalProfiles.length + 1}`,
                          shellPath: null,
                          shellArgs: [],
                        });
                      }}
                    >
                      New Profile
                    </button>
                    <button
                      type="button"
                      class="settings-dialog-btn"
                      disabled={
                        settingsStore.state.terminalProfiles.length <= 1
                      }
                      onClick={() => {
                        const profile = selectedTerminalProfile();
                        if (profile) {
                          settingsStore.removeTerminalProfile(profile.id);
                        }
                      }}
                    >
                      Delete Profile
                    </button>
                  </div>
                </section>

                <Show when={selectedTerminalProfile()}>
                  {(profile) => (
                    <section class="settings-dialog-section">
                      <h3 class="settings-dialog-section-title">
                        Profile Details
                      </h3>
                      <div class="settings-dialog-row">
                        <label class="settings-dialog-field">
                          <span>Profile name</span>
                          <input
                            type="text"
                            value={profile().name}
                            onChange={(e) =>
                              settingsStore.updateTerminalProfile(
                                profile().id,
                                {
                                  name: e.currentTarget.value,
                                },
                              )
                            }
                          />
                        </label>
                      </div>
                      <div class="settings-dialog-row">
                        <label class="settings-dialog-field">
                          <span>Shell executable (blank = system default)</span>
                          <input
                            type="text"
                            placeholder="powershell.exe"
                            value={profile().shellPath ?? ""}
                            onChange={(e) =>
                              settingsStore.updateTerminalProfile(
                                profile().id,
                                {
                                  shellPath: e.currentTarget.value,
                                },
                              )
                            }
                          />
                        </label>
                      </div>
                      <div class="settings-dialog-row">
                        <label class="settings-dialog-field">
                          <span>Shell arguments (one per line)</span>
                          <textarea
                            rows="4"
                            value={formatTerminalArgs(profile().shellArgs)}
                            onChange={(e) =>
                              settingsStore.updateTerminalProfile(
                                profile().id,
                                {
                                  shellArgs: parseTerminalArgs(
                                    e.currentTarget.value,
                                  ),
                                },
                              )
                            }
                          />
                        </label>
                      </div>
                      <p class="settings-dialog-hint">
                        New terminal tabs use the active profile. Keep built-in
                        PowerShell/Command Prompt and add your own shells (Git
                        Bash, WSL, dev prompts, etc.) as custom profiles.
                      </p>
                    </section>
                  )}
                </Show>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Appearance</h3>
                  <div class="settings-dialog-field-grid">
                    <label class="settings-dialog-field">
                      <span>Font size (px)</span>
                      <input
                        type="number"
                        min="8"
                        max="32"
                        value={settingsStore.state.terminalFontSize}
                        onChange={(e) =>
                          settingsStore.setTerminalFontSize(
                            Number(e.currentTarget.value),
                          )
                        }
                      />
                    </label>
                    <label class="settings-dialog-field">
                      <span>Font family (blank = built-in default)</span>
                      <input
                        type="text"
                        placeholder='ui-monospace, "Cascadia Code", monospace'
                        value={settingsStore.state.terminalFontFamily ?? ""}
                        onChange={(e) =>
                          settingsStore.setTerminalFontFamily(
                            e.currentTarget.value,
                          )
                        }
                      />
                    </label>
                    <label class="settings-dialog-field">
                      <span>Line height (0.8–2.0)</span>
                      <input
                        type="number"
                        min="0.8"
                        max="2.0"
                        step="0.05"
                        value={settingsStore.state.terminalLineHeight}
                        onChange={(e) =>
                          settingsStore.setTerminalLineHeight(
                            Number(e.currentTarget.value),
                          )
                        }
                      />
                    </label>
                  </div>
                </section>
              </Show>

              <Show when={activeCategory() === "fileOps"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Activity History
                  </h3>
                  <div class="settings-dialog-row">
                    <label class="settings-dialog-field">
                      <span>Number of entries to keep (5–500)</span>
                      <input
                        type="number"
                        min="5"
                        max="500"
                        value={settingsStore.state.activityHistoryRetention}
                        onChange={(e) =>
                          settingsStore.setActivityHistoryRetention(
                            Number(e.currentTarget.value),
                          )
                        }
                      />
                    </label>
                  </div>
                </section>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Remembered Open With
                  </h3>
                  <p class="settings-dialog-hint">
                    These choices apply only to the active workspace profile.
                  </p>
                  <For
                    each={Object.entries(
                      settingsStore.state.openWithAssociations,
                    ).sort(([left], [right]) => left.localeCompare(right))}
                  >
                    {([extension, association]) => (
                      <div class="settings-dialog-installed-theme">
                        <span>
                          .{extension} · {association.applicationName}
                        </span>
                        <button
                          type="button"
                          class="settings-dialog-secondary-button"
                          onClick={() =>
                            settingsStore.clearOpenWithAssociation(extension)
                          }
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </For>
                  <Show
                    when={
                      Object.keys(settingsStore.state.openWithAssociations)
                        .length === 0
                    }
                  >
                    <p class="settings-dialog-hint">
                      No application choices are remembered for this profile.
                    </p>
                  </Show>
                </section>
              </Show>

              <Show when={activeCategory() === "activityBar"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Activity Bar Modules
                  </h3>
                  <p class="settings-dialog-hint">
                    Show/hide, reorder, and change the icon for each left-gutter
                    module. Icons are grouped by their current dock.
                  </p>
                  <div class="settings-dialog-activitybar-list">
                    <For each={settingsStore.state.activityBarConfig.order}>
                      {(moduleId, index) => {
                        const meta = ACTIVITY_BAR_MODULE_META[moduleId];
                        const isHidden = () =>
                          settingsStore.state.activityBarConfig.hidden.includes(
                            moduleId,
                          );
                        return (
                          <div class="settings-dialog-activitybar-row">
                            <label class="settings-dialog-checkbox">
                              <input
                                type="checkbox"
                                checked={!isHidden()}
                                onChange={() =>
                                  settingsStore.toggleActivityBarModuleHidden(
                                    moduleId,
                                  )
                                }
                              />
                              {meta.label}
                            </label>
                            <Select
                              ariaLabel={`Icon for ${meta.label}`}
                              value={resolveActivityBarIcon(
                                settingsStore.state.activityBarConfig,
                                moduleId,
                              )}
                              options={ACTIVITY_BAR_ICON_CHOICES.map(
                                (icon) => ({ value: icon, label: icon }),
                              )}
                              onChange={(value) => {
                                if (isProductIconId(value)) {
                                  settingsStore.setActivityBarIcon(
                                    moduleId,
                                    value,
                                  );
                                }
                              }}
                            />
                            <button
                              type="button"
                              class="settings-dialog-icon-btn"
                              disabled={index() === 0}
                              aria-label={`Move ${meta.label} up`}
                              onClick={() => settingsStore.moveActivityBarModule(moduleId, "up")}
                            >
                              <ProductIcon icon="arrow-up" />
                            </button>
                            <button
                              type="button"
                              class="settings-dialog-icon-btn"
                              disabled={index() === settingsStore.state.activityBarConfig.order.length - 1}
                              aria-label={`Move ${meta.label} down`}
                              onClick={() => settingsStore.moveActivityBarModule(moduleId, "down")}
                            >
                              <ProductIcon icon="arrow-down" />
                            </button>
                          </div>
                        );
                      }}
                    </For>
                  </div>
                  <button
                    type="button"
                    class="settings-popover-more"
                    onClick={() => settingsStore.resetActivityBarConfig()}
                  >
                    Reset to Defaults
                  </button>
                </section>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Panel visibility</h3>
                  <p class="settings-dialog-hint">
                    Tucked sidebars return when space allows. Click a tucked icon to show it without closing the other sidebar.
                  </p>
                  <div class="grid gap-3">
                    <label class="settings-dialog-field">
                      <span>Narrow windows</span>
                      <Select
                        ariaLabel="Narrow windows"
                        value={settingsStore.state.panelVisibility.sidebarFit}
                        options={[
                          { value: "last", label: "Keep the last-opened sidebar" },
                          { value: "both", label: "Keep both sidebars open" },
                          { value: "folders", label: "Prioritize folder space" },
                        ]}
                        onChange={(sidebarFit) => {
                          if (sidebarFit === "last" || sidebarFit === "both" || sidebarFit === "folders") {
                            settingsStore.setPanelVisibility({ sidebarFit });
                          }
                        }}
                      />
                    </label>
                    <label class="settings-dialog-checkbox">
                      <input type="checkbox" checked={settingsStore.state.panelVisibility.tuckedIndicator}
                        onChange={(event) => settingsStore.setPanelVisibility({ tuckedIndicator: event.currentTarget.checked })} />
                      Mark tucked sidebars with a hollow dot in addition to the tooltip
                    </label>
                    <label class="settings-dialog-field">
                      <span>Collect button</span>
                      <Select
                        ariaLabel="Collect button"
                        value={settingsStore.state.panelVisibility.collect}
                        options={[
                          { value: "active", label: "For the active Library" },
                          { value: "visible", label: "Only when Library is visible" },
                        ]}
                        onChange={(collect) => {
                          if (collect === "active" || collect === "visible") settingsStore.setPanelVisibility({ collect });
                        }}
                      />
                    </label>
                    <label class="settings-dialog-field">
                      <span>Library membership diamonds</span>
                      <Select
                        ariaLabel="Library membership diamonds"
                        value={settingsStore.state.panelVisibility.diamonds}
                        options={[
                          { value: "active", label: "For the active Library" },
                          { value: "visible", label: "Only when Library is visible" },
                          { value: "never", label: "Never" },
                        ]}
                        onChange={(diamonds) => {
                          if (diamonds === "active" || diamonds === "visible" || diamonds === "never") {
                            settingsStore.setPanelVisibility({ diamonds });
                          }
                        }}
                      />
                    </label>
                  </div>
                </section>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Dock tab labels
                  </h3>
                  <p class="settings-dialog-hint">
                    How the Secondary side bar and Panel tabs show each
                    module. Icons use the Activity Bar icon; hover a tab to
                    see its name.
                  </p>
                  <div
                    class="lister-default-toggle-group"
                    role="radiogroup"
                    aria-label="Dock tab labels"
                  >
                    <For each={DOCK_TAB_LABEL_OPTIONS}>
                      {(option) => (
                        <label
                          class="lister-default-toggle"
                          title={option.description}
                        >
                          <input
                            type="radio"
                            name="dock-tab-labels"
                            value={option.value}
                            checked={
                              settingsStore.state.dockTabLabels === option.value
                            }
                            onChange={() =>
                              settingsStore.setDockTabLabels(option.value)
                            }
                          />
                          <span>{option.label}</span>
                        </label>
                      )}
                    </For>
                  </div>
                </section>
              </Show>

              <Show when={activeCategory() === "explorer"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Explorer Sections
                  </h3>
                  <p class="settings-dialog-hint">
                    Choose which sections appear in Explorer and arrange them
                    for this workspace profile.
                  </p>
                  <div class="settings-dialog-activitybar-list">
                    <For each={orderedExplorerSections()}>
                      {(section, index) => {
                        const isHidden = () =>
                          settingsStore.state.explorerSectionConfig.hidden.includes(
                            section.id,
                          );
                        const preview = () => explorerSectionDropPreview();
                        return (
                          <div
                            class="settings-dialog-activitybar-row settings-dialog-explorer-row"
                            classList={{
                              "is-dragging":
                                draggedExplorerSectionId() === section.id,
                              "is-drop-before":
                                preview()?.targetId === section.id &&
                                preview()?.position === "before",
                              "is-drop-after":
                                preview()?.targetId === section.id &&
                                preview()?.position === "after",
                            }}
                            data-explorer-section-row={section.id}
                          >
                            <button
                              type="button"
                              class="settings-dialog-section-drag-handle"
                              aria-label={`Drag ${section.label} to reorder`}
                              title={`Drag ${section.label} to reorder`}
                              onPointerDown={(event) => {
                                pendingExplorerSectionDrag = {
                                  sectionId: section.id,
                                  label: section.label,
                                  startX: event.clientX,
                                  startY: event.clientY,
                                };
                                event.currentTarget.setPointerCapture(
                                  event.pointerId,
                                );
                                event.preventDefault();
                              }}
                              onPointerMove={handleExplorerSectionPointerMove}
                              onPointerUp={(event) => {
                                finishExplorerSectionDrag();
                                if (
                                  event.currentTarget.hasPointerCapture(
                                    event.pointerId,
                                  )
                                ) {
                                  event.currentTarget.releasePointerCapture(
                                    event.pointerId,
                                  );
                                }
                              }}
                              onPointerCancel={resetExplorerSectionDrag}
                            >
                              <ProductIcon icon="grabber" />
                            </button>
                            <label class="settings-dialog-checkbox">
                              <input
                                type="checkbox"
                                checked={!isHidden()}
                                onChange={() =>
                                  settingsStore.toggleExplorerSectionHidden(
                                    section.id,
                                  )
                                }
                              />
                              {section.label}
                            </label>
                            <button
                              type="button"
                              class="settings-dialog-icon-btn"
                              disabled={index() === 0}
                              aria-label={`Move ${section.label} up`}
                              onClick={() =>
                                settingsStore.moveExplorerSection(
                                  explorerSectionCatalogIds(),
                                  section.id,
                                  "up",
                                )
                              }
                            >
                              <ProductIcon icon="arrow-up" />
                            </button>
                            <button
                              type="button"
                              class="settings-dialog-icon-btn"
                              disabled={
                                index() === orderedExplorerSections().length - 1
                              }
                              aria-label={`Move ${section.label} down`}
                              onClick={() =>
                                settingsStore.moveExplorerSection(
                                  explorerSectionCatalogIds(),
                                  section.id,
                                  "down",
                                )
                              }
                            >
                              <ProductIcon icon="arrow-down" />
                            </button>
                          </div>
                        );
                      }}
                    </For>
                  </div>
                  <button
                    type="button"
                    class="settings-popover-more"
                    onClick={() => settingsStore.resetExplorerSectionConfig()}
                  >
                    Reset to Defaults
                  </button>
                </section>
                <Show when={explorerSectionDragGhost()}>
                  {(ghost) => (
                    <div
                      class="settings-dialog-section-drag-ghost"
                      style={{
                        left: `${ghost().x + 12}px`,
                        top: `${ghost().y + 10}px`,
                      }}
                    >
                      <ProductIcon icon="grabber" />
                      <span>{ghost().label}</span>
                    </div>
                  )}
                </Show>
              </Show>

              <Show when={activeCategory() === "mainToolbar"}>
                <MainToolbarSettings />
              </Show>

              <Show when={activeCategory() === "paneActionBar"}>
                <PaneActionBarSettings />
              </Show>

              <Show when={activeCategory() === "comparison"}>
                <ComparisonSettings />
              </Show>

              <Show when={activeCategory() === "keyboard"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Keyboard</h3>
                  <p class="settings-dialog-hint">
                    One keymap supplies every shortcut. Text fields and the
                    Terminal keep their own keys.
                  </p>
                  <fieldset class="lister-default-option-group">
                    <legend class="visually-hidden">Keymap</legend>
                    <div class="lister-default-option-copy">
                      <strong>Keymap</strong>
                      <span>
                        VS Code is the default. Commander adds Total Commander
                        and Directory Opus keys: F5 Copy, F6 Move, Tab for the
                        other pane, and Insert or Space to mark.
                      </span>
                    </div>
                    <div class="lister-default-toggle-group" role="radiogroup" aria-label="Keymap">
                      <For each={KEYMAP_OPTIONS}>
                        {(option) => (
                          <label class="lister-default-toggle">
                            <input
                              type="radio"
                              name="keyboard-keymap"
                              value={option.value}
                              checked={settingsStore.state.keymap === option.value}
                              onChange={() => settingsStore.setKeymap(option.value)}
                            />
                            <span>{option.label}</span>
                          </label>
                        )}
                      </For>
                    </div>
                  </fieldset>
                  <fieldset class="lister-default-option-group">
                    <legend class="visually-hidden">Function-key bar</legend>
                    <div class="lister-default-option-copy">
                      <strong>Function-key bar</strong>
                      <span>
                        A clickable strip above the status bar that names
                        each function key. Hold Shift to see its Shift layer.
                      </span>
                    </div>
                    <div
                      class="lister-default-toggle-group"
                      role="radiogroup"
                      aria-label="Function-key bar"
                    >
                      <For each={FUNCTION_KEY_BAR_OPTIONS}>
                        {(option) => (
                          <label class="lister-default-toggle">
                            <input
                              type="radio"
                              name="keyboard-function-key-bar"
                              value={option.value}
                              checked={settingsStore.state.functionKeyBar === option.value}
                              onChange={() => settingsStore.setFunctionKeyBar(option.value)}
                            />
                            <span>{option.label}</span>
                          </label>
                        )}
                      </For>
                    </div>
                  </fieldset>
                  <div class="lister-default-option-group">
                    <div class="lister-default-option-copy">
                      <strong>Keyboard Shortcuts</strong>
                      <span>
                        Search every shortcut, record your own, and reset it
                        to the keymap's.
                      </span>
                    </div>
                    <button
                      type="button"
                      class="settings-dialog-secondary-button"
                      onClick={() => keyboardShortcutsDialogState.open()}
                    >
                      Edit Keyboard Shortcuts…
                    </button>
                  </div>
                </section>
              </Show>

              <Show when={activeCategory() === "statusBar"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Status Bar Segments
                  </h3>
                  <p class="settings-dialog-hint">
                    Choose which segments appear in the status bar. Each file
                    pane's footer already shows its item count, selection, and
                    free space; Git status is not yet implemented.
                  </p>
                  <div class="settings-dialog-checkbox-grid">
                    <For each={STATUS_BAR_SEGMENT_IDS}>
                      {(segment) => (
                        <label class="settings-dialog-checkbox">
                          <input
                            type="checkbox"
                            checked={
                              settingsStore.state.statusBarSegments[segment]
                            }
                            onChange={(e) =>
                              settingsStore.setStatusBarSegmentVisible(
                                segment,
                                e.currentTarget.checked,
                              )
                            }
                          />
                          {STATUS_BAR_SEGMENT_LABELS[segment]}
                        </label>
                      )}
                    </For>
                  </div>
                </section>
              </Show>

              <Show when={activeCategory() === "fileListColumns"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    File List Columns
                  </h3>
                  <p class="settings-dialog-hint">
                    Choose which columns appear in the file list and their
                    order. At least one column must remain visible.
                  </p>
                  <div class="settings-dialog-checkbox-grid">
                    <For each={ALL_COLUMN_KEYS}>
                      {(column: ColumnKey) => (
                        <label class="settings-dialog-checkbox">
                          <input
                            type="checkbox"
                            checked={settingsStore.state.fileListColumns.includes(
                              column,
                            )}
                            onChange={() =>
                              setOpenFileListColumns(
                                toggleFileListColumn(
                                  settingsStore.state.fileListColumns,
                                  column,
                                ),
                              )
                            }
                          />
                          {COLUMN_LABELS[column]}
                        </label>
                      )}
                    </For>
                  </div>

                  <h3 class="settings-dialog-section-title settings-dialog-section-title-spaced">
                    Column Order
                  </h3>
                  <div class="settings-dialog-activitybar-list">
                    <For each={settingsStore.state.fileListColumns}>
                      {(column, index) => (
                        <div class="settings-dialog-activitybar-row settings-dialog-toolbar-row">
                          <span>{COLUMN_LABELS[column]}</span>
                          <button
                            type="button"
                            class="settings-dialog-icon-btn"
                            disabled={index() === 0}
                            aria-label={`Move ${COLUMN_LABELS[column]} up`}
                            onClick={() =>
                              setOpenFileListColumns(
                                moveFileListColumn(
                                  settingsStore.state.fileListColumns,
                                  column,
                                  "up",
                                ),
                              )
                            }
                          >
                            <ProductIcon icon="arrow-up" />
                          </button>
                          <button
                            type="button"
                            class="settings-dialog-icon-btn"
                            disabled={
                              index() ===
                              settingsStore.state.fileListColumns.length - 1
                            }
                            aria-label={`Move ${COLUMN_LABELS[column]} down`}
                            onClick={() =>
                              setOpenFileListColumns(
                                moveFileListColumn(
                                  settingsStore.state.fileListColumns,
                                  column,
                                  "down",
                                ),
                              )
                            }
                          >
                            <ProductIcon icon="arrow-down" />
                          </button>
                        </div>
                      )}
                    </For>
                  </div>
                  <button
                    type="button"
                    class="settings-popover-more"
                    onClick={() =>
                      setOpenFileListColumns(createDefaultFileListColumns())
                    }
                  >
                    Reset to Defaults
                  </button>
                </section>
              </Show>

              <Show when={activeCategory() === "fileLister"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Mouse selection</h3>
                  <label class="settings-dialog-checkbox">
                    <input
                      type="checkbox"
                      checked={settingsStore.state.fileDragFromWholeRow}
                      onChange={(event) =>
                        settingsStore.setFileDragFromWholeRow(
                          event.currentTarget.checked,
                        )
                      }
                    />
                    Start file drags from anywhere on a row
                  </label>
                  <p class="settings-dialog-hint">
                    When off, drag a file by its icon or name; dragging from
                    other columns or empty space draws a selection rectangle.
                  </p>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Workspace toolbar
                  </h3>
                  <p class="settings-dialog-hint">
                    Optionally shows the workspace display controls in a row
                    above both File Listers. The Layout popover and View menu
                    keep these controls available when this row is hidden.
                  </p>
                  <label class="settings-dialog-checkbox">
                    <input
                      type="checkbox"
                      checked={
                        settingsStore.state.workspaceToolbarConfig.enabled
                      }
                      onChange={(event) =>
                        settingsStore.setWorkspaceToolbarEnabled(
                          event.currentTarget.checked,
                        )
                      }
                    />
                    Show workspace toolbar row
                  </label>
                  <div class="settings-dialog-activitybar-list">
                    <For each={WORKSPACE_TOOLBAR_GROUPS}>
                      {(group) => (
                        <label
                          class="settings-dialog-checkbox"
                          classList={{
                            "is-disabled":
                              !settingsStore.state.workspaceToolbarConfig
                                .enabled,
                          }}
                        >
                          <input
                            type="checkbox"
                            disabled={
                              !settingsStore.state.workspaceToolbarConfig
                                .enabled
                            }
                            checked={
                              !settingsStore.state.workspaceToolbarConfig.hidden.includes(
                                group.id,
                              )
                            }
                            onChange={() =>
                              settingsStore.toggleWorkspaceToolbarGroup(
                                group.id as WorkspaceToolbarGroupId,
                              )
                            }
                          />
                          {group.label}
                        </label>
                      )}
                    </For>
                  </div>
                  <button
                    type="button"
                    class="settings-popover-more"
                    onClick={() => settingsStore.resetWorkspaceToolbarConfig()}
                  >
                    Reset to Defaults
                  </button>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Control layout</h3>
                  <p class="settings-dialog-hint">
                    Changes apply immediately to both panes without changing the
                    active tab&apos;s view, sort, or organization state.
                  </p>
                  <div
                    class="lister-layout-options"
                    role="radiogroup"
                    aria-label="File lister control layout"
                  >
                    <For each={LISTER_LAYOUT_OPTIONS}>
                      {(layout) => (
                        <label
                          class="lister-layout-option"
                          classList={{
                            "is-selected":
                              settingsStore.state.listerControlLayout ===
                              layout.value,
                          }}
                        >
                          <input
                            type="radio"
                            name="file-lister-control-layout"
                            value={layout.value}
                            checked={
                              settingsStore.state.listerControlLayout ===
                              layout.value
                            }
                            onChange={() =>
                              settingsStore.setListerControlLayout(layout.value)
                            }
                          />
                          <span class="lister-layout-option-title">
                            {layout.label}
                          </span>
                          <span class="lister-layout-option-description">
                            {layout.description}
                          </span>
                          <span
                            class={`lister-layout-preview lister-layout-preview-${layout.value}`}
                            data-lister-layout-preview={layout.value}
                            aria-hidden="true"
                          >
                            <Show when={layout.value === "inspector"}>
                              <span
                                class="lister-layout-preview-rail"
                                data-lister-preview-part="rail"
                              >
                                <span class="lister-layout-preview-rail-handle" />
                                <span class="lister-layout-preview-rail-control" />
                                <span class="lister-layout-preview-rail-control" />
                                <span class="lister-layout-preview-rail-control" />
                              </span>
                            </Show>
                            <span class="lister-layout-preview-main">
                              <span class="lister-layout-preview-tabs" />
                              <Show when={layout.value === "clean"}>
                                <span
                                  class="lister-layout-preview-toolbar lister-layout-preview-capsules"
                                  data-lister-preview-part="capsules"
                                >
                                  <span class="lister-layout-preview-capsule lister-layout-preview-control-accent" />
                                  <span class="lister-layout-preview-capsule" />
                                </span>
                              </Show>
                              <Show when={layout.value === "balanced"}>
                                <span
                                  class="lister-layout-preview-toolbar"
                                  data-lister-preview-part="command-bar"
                                >
                                  <span class="lister-layout-preview-control lister-layout-preview-control-wide" />
                                  <span class="lister-layout-preview-control lister-layout-preview-control-accent" />
                                  <span class="lister-layout-preview-control" />
                                </span>
                              </Show>
                              <Show when={layout.value === "section-focus"}>
                                <span class="lister-layout-preview-toolbar">
                                  <span class="lister-layout-preview-control lister-layout-preview-control-wide lister-layout-preview-control-accent" />
                                  <span class="lister-layout-preview-control" />
                                </span>
                              </Show>
                              <span class="lister-layout-preview-content">
                                <span class="lister-layout-preview-section">
                                  <Show when={layout.value === "section-focus"}>
                                    <span
                                      class="lister-layout-preview-sort"
                                      data-lister-preview-part="section-sort"
                                    />
                                  </Show>
                                </span>
                                <span class="lister-layout-preview-row" />
                                <Show when={layout.value === "section-focus"}>
                                  <span class="lister-layout-preview-section">
                                    <span class="lister-layout-preview-sort" />
                                  </span>
                                </Show>
                                <span class="lister-layout-preview-row" />
                              </span>
                            </span>
                          </span>
                        </label>
                      )}
                    </For>
                  </div>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Defaults</h3>
                  <div class="lister-default-options">
                    <fieldset class="lister-default-option-group">
                      <legend class="visually-hidden">
                        Control visibility
                      </legend>
                      <div class="lister-default-option-copy">
                        <strong>Control visibility</strong>
                        <span>
                          Choose how many controls remain visible before moving
                          into the overflow menu.
                        </span>
                      </div>
                      <div
                        class="lister-default-toggle-group"
                        role="radiogroup"
                        aria-label="File lister control visibility"
                      >
                        <For
                          each={
                            [
                              { value: "minimal", label: "Minimal" },
                              { value: "standard", label: "Standard" },
                              { value: "expanded", label: "Expanded" },
                            ] as const
                          }
                        >
                          {(option) => (
                            <label class="lister-default-toggle">
                              <input
                                type="radio"
                                name="file-lister-control-visibility"
                                value={option.value}
                                checked={
                                  settingsStore.state
                                    .listerControlVisibility === option.value
                                }
                                onChange={() =>
                                  settingsStore.setListerControlVisibility(
                                    option.value as ListerControlVisibility,
                                  )
                                }
                              />
                              <span>{option.label}</span>
                            </label>
                          )}
                        </For>
                      </div>
                    </fieldset>
                    <fieldset class="lister-default-option-group">
                      <legend class="visually-hidden">
                        New-tab organization
                      </legend>
                      <div class="lister-default-option-copy">
                        <strong>New-tab organization</strong>
                        <span>
                          Sets the organization for new tabs; existing tabs keep
                          their own presentation state.
                        </span>
                      </div>
                      <div
                        class="lister-default-toggle-group"
                        role="radiogroup"
                        aria-label="New tab organization"
                      >
                        <For
                          each={
                            [
                              { value: "sections", label: "Sections" },
                              {
                                value: "folders-first",
                                label: "Folders first",
                              },
                              { value: "mixed", label: "Mixed" },
                              { value: "files-first", label: "Files first" },
                            ] as const
                          }
                        >
                          {(option) => (
                            <label class="lister-default-toggle">
                              <input
                                type="radio"
                                name="new-tab-organization"
                                value={option.value}
                                checked={
                                  settingsStore.state.newTabItemSeparation ===
                                  option.value
                                }
                                onChange={() =>
                                  settingsStore.setNewTabItemSeparation(
                                    option.value as ListerItemSeparation,
                                  )
                                }
                              />
                              <span>{option.label}</span>
                            </label>
                          )}
                        </For>
                      </div>
                    </fieldset>
                    <fieldset class="lister-default-option-group">
                      <legend class="visually-hidden">Folder sizes</legend>
                      <div class="lister-default-option-copy">
                        <strong>Folder sizes</strong>
                        <span>
                          When to calculate folder sizes for the Size column.
                          Automatic calculation reads every file inside the
                          folder, which can be slow on network and cloud
                          drives.
                        </span>
                      </div>
                      <div
                        class="lister-default-toggle-group"
                        role="radiogroup"
                        aria-label="Folder sizes"
                      >
                        <For
                          each={
                            [
                              { value: "manual", label: "On request" },
                              { value: "selection", label: "When selected" },
                              { value: "hover", label: "When selected or hovered" },
                            ] as const
                          }
                        >
                          {(option) => (
                            <label class="lister-default-toggle">
                              <input
                                type="radio"
                                name="file-lister-folder-sizes"
                                value={option.value}
                                checked={
                                  settingsStore.state.folderSizeMode === option.value
                                }
                                onChange={() =>
                                  settingsStore.setFolderSizeMode(option.value)
                                }
                              />
                              <span>{option.label}</span>
                            </label>
                          )}
                        </For>
                      </div>
                    </fieldset>
                    <fieldset class="lister-default-option-group">
                      <legend class="visually-hidden">Date format</legend>
                      <div class="lister-default-option-copy">
                        <strong>Date format</strong>
                        <span>
                          How Modified, Created, and Accessed dates appear in
                          file lists, Details, and Search.
                        </span>
                      </div>
                      <div
                        class="lister-default-toggle-group"
                        role="radiogroup"
                        aria-label="Date format"
                      >
                        <For each={DATE_FORMATS}>
                          {(option) => (
                            <label
                              class="lister-default-toggle"
                              title={`Example: ${option.example}`}
                            >
                              <input
                                type="radio"
                                name="file-lister-date-format"
                                value={option.value}
                                checked={
                                  settingsStore.state.dateFormat === option.value
                                }
                                onChange={() =>
                                  settingsStore.setDateFormat(option.value)
                                }
                              />
                              <span>{option.label}</span>
                            </label>
                          )}
                        </For>
                      </div>
                    </fieldset>
                    <fieldset class="lister-default-option-group">
                      <legend class="visually-hidden">Density</legend>
                      <div class="lister-default-option-copy">
                        <strong>Density</strong>
                        <span>
                          Adjusts row height, icon scale, and hit targets
                          immediately across the app, without changing the
                          layout.
                        </span>
                      </div>
                      <div
                        class="lister-default-toggle-group"
                        role="radiogroup"
                        aria-label="File lister density"
                      >
                        <For
                          each={
                            [
                              { value: "compact", label: "Compact" },
                              { value: "comfortable", label: "Comfortable" },
                              { value: "spacious", label: "Spacious" },
                            ] as const
                          }
                        >
                          {(option) => (
                            <label class="lister-default-toggle">
                              <input
                                type="radio"
                                name="file-lister-density"
                                value={option.value}
                                checked={
                                  settingsStore.state.density === option.value
                                }
                                onChange={() =>
                                  settingsStore.setDensity(option.value)
                                }
                              />
                              <span>{option.label}</span>
                            </label>
                          )}
                        </For>
                      </div>
                    </fieldset>
                  </div>
                  <p class="settings-dialog-hint">
                    File List Columns controls visible columns for new tabs;
                    open tabs retain their own column layout.
                  </p>
                </section>
              </Show>

              <Show when={activeCategory() === "contextMenu"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Menu experience</h3>
                  <p class="settings-dialog-hint">
                    Preferences are saved with this workspace profile. Until an
                    operating-system provider is available, every choice safely
                    falls back to Tycho-rendered actions.
                  </p>
                  <div
                    class="lister-layout-options"
                    role="radiogroup"
                    aria-label="Context menu experience"
                  >
                    <For each={CONTEXT_MENU_EXPERIENCES}>
                      {(experience) => (
                        <label
                          class="lister-layout-option"
                          classList={{
                            "is-selected":
                              settingsStore.state.contextMenu.experience ===
                              experience.value,
                          }}
                        >
                          <input
                            type="radio"
                            name="context-menu-experience"
                            value={experience.value}
                            checked={
                              settingsStore.state.contextMenu.experience ===
                              experience.value
                            }
                            onChange={() =>
                              settingsStore.setContextMenuExperience(
                                experience.value,
                              )
                            }
                          />
                          <span class="lister-layout-option-title">
                            {experience.label}
                          </span>
                          <span class="lister-layout-option-description">
                            {experience.description}
                          </span>
                        </label>
                      )}
                    </For>
                  </div>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">Providers</h3>
                  <p class="settings-dialog-hint">
                    Tycho actions are always enabled so file operations remain
                    available when another provider is unavailable.
                  </p>
                  <Show when={gnomeGioStatus() || kdeServiceStatus()}>
                    <p class="settings-dialog-hint" aria-live="polite">
                      GNOME services:{" "}
                      {gnomeGioStatus()?.available
                        ? "available"
                        : "unavailable"}
                      . KDE services:{" "}
                      {kdeServiceStatus()?.available
                        ? "available"
                        : "unavailable"}
                      .
                    </p>
                  </Show>
                  <For each={ACTION_PROVIDER_IDS}>
                    {(providerId) => (
                      <div class="settings-dialog-row">
                        <label class="settings-dialog-checkbox">
                          <input
                            type="checkbox"
                            checked={
                              settingsStore.state.contextMenu.providerSources[
                                providerId
                              ]
                            }
                            disabled={providerId === "tycho"}
                            onChange={(event) =>
                              settingsStore.setContextMenuProviderSource(
                                providerId,
                                event.currentTarget.checked,
                              )
                            }
                          />
                          {CONTEXT_MENU_PROVIDER_LABELS[providerId]}
                        </label>
                        <Select
                          ariaLabel={`${CONTEXT_MENU_PROVIDER_LABELS[providerId]} presentation`}
                          value={
                            settingsStore.state.contextMenu
                              .providerPresentations[providerId]
                          }
                          options={providerPresentationOptions(providerId)}
                          disabled={
                            providerId === "tycho" ||
                            !settingsStore.state.contextMenu.providerSources[
                              providerId
                            ]
                          }
                          onChange={(value) =>
                            settingsStore.setContextMenuProviderPresentation(
                              providerId,
                              value as ProviderPresentationOverride,
                            )
                          }
                        />
                      </div>
                    )}
                  </For>
                </section>

                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Promoted actions
                  </h3>
                  <label class="settings-dialog-field">
                    <span>
                      Provider actions available in the first menu (0–5)
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="5"
                      value={
                        settingsStore.state.contextMenu.promotedActionLimit
                      }
                      onChange={(event) =>
                        settingsStore.setContextMenuPromotedActionLimit(
                          Number(event.currentTarget.value),
                        )
                      }
                    />
                  </label>
                </section>
              </Show>

              <Show when={activeCategory() === "diagnostics"}>
                <section class="settings-dialog-section">
                  <h3 class="settings-dialog-section-title">
                    Local diagnostics
                  </h3>
                  <p class="settings-dialog-hint">
                    Tycho stores warning and error event codes locally. Logs are
                    never uploaded automatically and exclude file paths, names,
                    commands, credentials, exception messages, and stack traces.
                  </p>
                  <Show
                    when={diagnosticsInfo()}
                    fallback={
                      <p class="settings-dialog-hint">
                        Log details are available in the desktop app.
                      </p>
                    }
                  >
                    {(info) => (
                      <div class="settings-dialog-row">
                        <div>
                          <strong>{info().level}</strong>
                          <p class="settings-dialog-hint">
                            Up to {info().maxFiles} files,{" "}
                            {Math.round(info().maxFileSizeBytes / 1024 / 1024)}{" "}
                            MiB each
                          </p>
                          <p
                            class="settings-dialog-hint"
                            title={info().directory}
                          >
                            {info().directory}
                          </p>
                        </div>
                        <button
                          type="button"
                          class="settings-dialog-secondary-button"
                          onClick={() => void handleOpenLogsFolder()}
                        >
                          <ProductIcon icon="folder-opened" size={16} />
                          Open logs folder
                        </button>
                      </div>
                    )}
                  </Show>
                </section>
              </Show>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
}
