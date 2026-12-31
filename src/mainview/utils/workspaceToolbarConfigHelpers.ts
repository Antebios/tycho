import {
  isValidMainToolbarConfig,
  paneActionBarItemCount,
  type MainToolbarConfig,
  type MainToolbarItem,
  type MainToolbarButtonItem,
} from "./mainToolbarConfigHelpers";
import type { ProductIconId } from "./productIconIds";

export type WorkspaceToolbarGroupId =
  | "controlLayout"
  | "controlVisibility"
  | "newTabOrganization"
  | "density";

export const WORKSPACE_TOOLBAR_GROUPS: ReadonlyArray<{
  id: WorkspaceToolbarGroupId;
  label: string;
  icon: ProductIconId;
}> = [
  { id: "controlLayout", label: "Control layout", icon: "layout" },
  { id: "controlVisibility", label: "Control visibility", icon: "eye" },
  { id: "newTabOrganization", label: "New-tab organization", icon: "multiple-windows" },
  { id: "density", label: "Density", icon: "list-flat" },
];

export interface WorkspaceToolbarConfig {
  enabled: boolean;
  hidden: WorkspaceToolbarGroupId[];
  schemaVersion?: 2;
  displayMode?: MainToolbarConfig["displayMode"];
  items?: Array<MainToolbarItem | { kind: "group"; id: WorkspaceToolbarGroupId }>;
}

const defaultOrder: WorkspaceToolbarGroupId[] = [
  "density",
  "controlLayout",
  "controlVisibility",
  "newTabOrganization",
];

// Persist only group slots, not the presentation metadata or command IDs.
function groupRow(id: WorkspaceToolbarGroupId, hidden: WorkspaceToolbarGroupId[]): MainToolbarButtonItem {
  const group = WORKSPACE_TOOLBAR_GROUPS.find((entry) => entry.id === id)!;
  return {
    kind: "button",
    id: `group.${id}`,
    enabled: !hidden.includes(id),
    label: group.label,
    icon: group.icon,
    action: { kind: "tychoCommand", commandId: `group.${id}` },
  };
}

export function workspaceGroup(item: MainToolbarItem) {
  return defaultOrder.find((id) => item.id === `group.${id}`);
}

export function workspaceLayout(config: WorkspaceToolbarConfig): MainToolbarConfig {
  return {
    schemaVersion: 2,
    enabled: config.enabled,
    displayMode: config.displayMode ?? "iconOnly",
    items:
      config.items?.map((item) => (item.kind === "group" ? groupRow(item.id, config.hidden) : item)) ??
      defaultOrder.map((id) => groupRow(id, config.hidden)),
  };
}

export function saveWorkspaceLayout(config: MainToolbarConfig): WorkspaceToolbarConfig {
  const hidden: WorkspaceToolbarGroupId[] = [];
  const items: WorkspaceToolbarConfig["items"] = config.items.map((item) => {
    const id = workspaceGroup(item);
    if (!id) return item;
    if (item.kind === "button" && !item.enabled) hidden.push(id);
    return { kind: "group", id };
  });
  return { schemaVersion: 2, enabled: config.enabled, displayMode: config.displayMode, hidden, items };
}

export function createDefaultWorkspaceToolbarConfig(): WorkspaceToolbarConfig {
  return { enabled: false, hidden: [] };
}

function isWorkspaceToolbarGroupId(value: unknown): value is WorkspaceToolbarGroupId {
  return typeof value === "string" && WORKSPACE_TOOLBAR_GROUPS.some((group) => group.id === value);
}

export function normalizeWorkspaceToolbarConfig(value: unknown): WorkspaceToolbarConfig {
  const fallback = createDefaultWorkspaceToolbarConfig();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const candidate = value as Partial<WorkspaceToolbarConfig>;
  const hidden = Array.isArray(candidate.hidden)
    ? [...new Set(candidate.hidden.filter(isWorkspaceToolbarGroupId))]
    : fallback.hidden;

  const basic = {
    enabled: typeof candidate.enabled === "boolean" ? candidate.enabled : fallback.enabled,
    hidden,
  };
  if (candidate.schemaVersion !== 2 || !Array.isArray(candidate.items)) return basic;
  const groups = new Set<WorkspaceToolbarGroupId>();
  const items: MainToolbarItem[] = [];
  for (const item of candidate.items) {
    if (!item || typeof item !== "object") return basic;
    if (item.kind === "group") {
      if (!isWorkspaceToolbarGroupId(item.id) || groups.has(item.id)) return basic;
      groups.add(item.id);
    } else items.push(item);
  }
  const actions = { schemaVersion: 2, enabled: basic.enabled, displayMode: candidate.displayMode, items };
  if (groups.size !== 4 || !isValidMainToolbarConfig(actions) || paneActionBarItemCount(actions) > 64)
    return basic;
  const collides = (item: MainToolbarItem): boolean =>
    Boolean(workspaceGroup(item)) || (item.kind === "menu" && item.children.some(collides));
  if (items.some(collides)) return basic;
  return {
    ...basic,
    schemaVersion: 2,
    displayMode: actions.displayMode,
    items: candidate.items.map((item) => (item.kind === "group" ? { kind: "group", id: item.id } : item)),
  };
}

export function visibleWorkspaceToolbarGroups(config: WorkspaceToolbarConfig): WorkspaceToolbarGroupId[] {
  if (!config.enabled) return [];
  const hidden = new Set(config.hidden);
  return WORKSPACE_TOOLBAR_GROUPS.map((group) => group.id).filter((id) => !hidden.has(id));
}

export function toggleWorkspaceToolbarGroup(
  config: WorkspaceToolbarConfig,
  groupId: WorkspaceToolbarGroupId,
): WorkspaceToolbarConfig {
  const isHidden = config.hidden.includes(groupId);
  return {
    ...config,
    hidden: isHidden ? config.hidden.filter((id) => id !== groupId) : [...config.hidden, groupId],
  };
}
