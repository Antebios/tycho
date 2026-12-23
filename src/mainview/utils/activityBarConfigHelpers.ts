// Pure, framework-free logic for MVP2 Phase 5's customizable Activity Bar
// (§11): hide/unhide, reorder, and icon selection for each left-gutter
// module, plus a "reset to defaults" recovery path. Kept dependency-free so
// it can be unit tested directly in Vitest (see the solid-js store
// testability note in panelStoreHelpers.ts).

import { MODULE_IDS, type ModuleDock, type ModuleId } from "../state/panelStoreHelpers";
import type { ProductIconId } from "./productIconIds";

export interface ActivityBarModuleMeta {
  id: ModuleId;
  label: string;
  defaultIcon: ProductIconId;
}

/** Static label/default-icon metadata for every customizable module. */
export const ACTIVITY_BAR_MODULE_META: Record<ModuleId, ActivityBarModuleMeta> = {
  "file-tree": { id: "file-tree", label: "Explorer", defaultIcon: "folder-opened" },
  search: { id: "search", label: "Search", defaultIcon: "search" },
  git: { id: "git", label: "Git", defaultIcon: "source-control" },
  details: { id: "details", label: "Details", defaultIcon: "info" },
  preview: { id: "preview", label: "Preview", defaultIcon: "eye" },
  library: { id: "library", label: "Library", defaultIcon: "library" },
  tasks: { id: "tasks", label: "Terminal", defaultIcon: "terminal" },
  history: { id: "history", label: "Activity History", defaultIcon: "history" },
  help: { id: "help", label: "Help", defaultIcon: "question" },
};

/**
 * Small, curated built-in icon set users can reassign to any module — kept
 * intentionally short (not an arbitrary icon picker) per the §11 scope note.
 */
export const ACTIVITY_BAR_ICON_CHOICES: ProductIconId[] = [
  "folder-opened",
  "search",
  "source-control",
  "info",
  "eye",
  "library",
  "terminal",
  "history",
  "question",
  "star-full",
  "bookmark",
  "extensions",
  "layout",
  "list-flat",
  "list-tree",
  "tools",
  "file",
];

/**
 * Icon choices persisted before the icon-theme migration were Material
 * Symbols ligature names. Map the ones we used to their codicon equivalent
 * so an existing user keeps the icon they picked instead of silently
 * reverting to the module default.
 */
const LEGACY_ICON_TOKENS: Record<string, ProductIconId> = {
  folder_open: "folder-opened",
  search: "search",
  account_tree: "source-control",
  info: "info",
  visibility: "eye",
  terminal: "terminal",
  history: "history",
  star: "star-full",
  bookmark: "bookmark",
  apps: "extensions",
  dashboard: "layout",
  list: "list-flat",
  grid_view: "layout",
  tune: "tools",
  description: "file",
};

export interface ActivityBarConfig {
  /** Full ordering of every module id (hidden modules stay in the list so
   * their position is preserved if the user unhides them later). */
  order: ModuleId[];
  hidden: ModuleId[];
  icons: Partial<Record<ModuleId, ProductIconId>>;
}

export function createDefaultActivityBarConfig(): ActivityBarConfig {
  return {
    order: [...MODULE_IDS],
    // Git is a placeholder until the MVP3 Git plugin exists.
    hidden: ["git"],
    icons: {},
  };
}

function isModuleId(value: unknown): value is ModuleId {
  return typeof value === "string" && (MODULE_IDS as string[]).includes(value);
}

/**
 * Normalizes an arbitrary (e.g. deserialized localStorage) value into a
 * valid ActivityBarConfig — self-heals missing/renamed/duplicate module ids
 * so a stale or hand-edited config never crashes the app.
 */
export function normalizeActivityBarConfig(value: unknown): ActivityBarConfig {
  const defaults = createDefaultActivityBarConfig();
  const candidate = value as Partial<ActivityBarConfig> | null | undefined;
  if (!candidate || typeof candidate !== "object") {
    return defaults;
  }

  const seen = new Set<ModuleId>();
  const order: ModuleId[] = [];
  if (Array.isArray(candidate.order)) {
    for (const entry of candidate.order) {
      if (isModuleId(entry) && !seen.has(entry)) {
        seen.add(entry);
        order.push(entry);
      }
    }
  }
  // Append any module ids missing from the persisted order (e.g. a module
  // added in a later app version) in their default order.
  for (const id of MODULE_IDS) {
    if (!seen.has(id)) {
      order.push(id);
    }
  }

  const hidden = Array.isArray(candidate.hidden)
    ? candidate.hidden.filter(isModuleId)
    : defaults.hidden;

  const icons: ActivityBarConfig["icons"] = {};
  if (candidate.icons && typeof candidate.icons === "object") {
    for (const [key, iconValue] of Object.entries(candidate.icons)) {
      if (!isModuleId(key) || typeof iconValue !== "string") {
        continue;
      }
      const migrated = LEGACY_ICON_TOKENS[iconValue];
      if (migrated) {
        icons[key] = migrated;
      } else if (
        (ACTIVITY_BAR_ICON_CHOICES as string[]).includes(iconValue)
      ) {
        icons[key] = iconValue as ProductIconId;
      }
    }
  }

  return { order, hidden, icons };
}

/** Returns the icon to render for a module (a user override, or its default). */
export function resolveActivityBarIcon(
  config: ActivityBarConfig,
  moduleId: ModuleId,
): ProductIconId {
  return config.icons[moduleId] ?? ACTIVITY_BAR_MODULE_META[moduleId].defaultIcon;
}

/** The visible (non-hidden), ordered module list — what the ActivityBar renders. */
export function visibleActivityBarModules(config: ActivityBarConfig): ModuleId[] {
  const hiddenSet = new Set(config.hidden);
  return config.order.filter((id) => !hiddenSet.has(id));
}

export function toggleActivityBarModuleHidden(
  config: ActivityBarConfig,
  moduleId: ModuleId,
): ActivityBarConfig {
  const isHidden = config.hidden.includes(moduleId);
  return {
    ...config,
    hidden: isHidden
      ? config.hidden.filter((id) => id !== moduleId)
      : [...config.hidden, moduleId],
  };
}

export function setActivityBarIcon(
  config: ActivityBarConfig,
  moduleId: ModuleId,
  icon: ProductIconId,
): ActivityBarConfig {
  return { ...config, icons: { ...config.icons, [moduleId]: icon } };
}

/** Moves a module one position up/down within the full order list. */
export function moveActivityBarModule(
  config: ActivityBarConfig,
  moduleId: ModuleId,
  direction: "up" | "down",
): ActivityBarConfig {
  const index = config.order.indexOf(moduleId);
  if (index === -1) return config;
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= config.order.length) return config;

  const nextOrder = [...config.order];
  [nextOrder[index], nextOrder[targetIndex]] = [
    nextOrder[targetIndex],
    nextOrder[index],
  ];
  return { ...config, order: nextOrder };
}

/** Activity Bar groups follow the dock a module opens in (Alpha UX R19). */
export const ACTIVITY_BAR_DOCK_GROUPS: ReadonlyArray<{ dock: ModuleDock; label: string }> = [
  { dock: "left", label: "Primary side bar" },
  { dock: "right", label: "Secondary side bar" },
  { dock: "bottom", label: "Panel" },
];

export interface ActivityBarDockGroup {
  dock: ModuleDock;
  label: string;
  modules: ModuleId[];
}

/**
 * Groups visible modules by their current dock, in Primary, Secondary, then
 * Bottom order, keeping the configured order within each group. Empty groups
 * are omitted.
 */
export function groupActivityBarModules(
  visible: readonly ModuleId[],
  moduleDock: Readonly<Record<ModuleId, ModuleDock>>,
): ActivityBarDockGroup[] {
  return ACTIVITY_BAR_DOCK_GROUPS.map(({ dock, label }) => ({
    dock,
    label,
    modules: visible.filter((moduleId) => moduleDock[moduleId] === dock),
  })).filter((group) => group.modules.length > 0);
}

/**
 * Moves a module up or down past its neighbor in `peers` (for example, the
 * visible modules in its Activity Bar group), keeping every other module's
 * position in the full order.
 */
export function moveActivityBarModuleAmong(
  config: ActivityBarConfig,
  moduleId: ModuleId,
  direction: "up" | "down",
  peers: readonly ModuleId[],
): ActivityBarConfig {
  const peerIndex = peers.indexOf(moduleId);
  const neighbor = peers[direction === "up" ? peerIndex - 1 : peerIndex + 1];
  if (peerIndex === -1 || neighbor === undefined) return config;
  const index = config.order.indexOf(moduleId);
  const neighborIndex = config.order.indexOf(neighbor);
  if (index === -1 || neighborIndex === -1) return config;
  const nextOrder = [...config.order];
  [nextOrder[index], nextOrder[neighborIndex]] = [nextOrder[neighborIndex], nextOrder[index]];
  return { ...config, order: nextOrder };
}
