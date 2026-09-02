import type { ProductIconId } from "./productIconIds";

export type MainToolbarCommandId =
  | "file.newFile"
  | "file.newFolder"
  | "file.refresh"
  | "edit.rename"
  | "edit.delete"
  | "edit.copy"
  | "edit.cut"
  | "edit.paste"
  | "view.toggleSplit";

export interface MainToolbarCommandMeta {
  id: MainToolbarCommandId;
  label: string;
  icon: ProductIconId;
}

export const MAIN_TOOLBAR_COMMANDS = [
  { id: "file.newFile", label: "New File", icon: "new-file" },
  { id: "file.newFolder", label: "New Folder", icon: "new-folder" },
  { id: "file.refresh", label: "Refresh", icon: "refresh" },
  { id: "edit.rename", label: "Rename", icon: "edit" },
  { id: "edit.delete", label: "Delete", icon: "trash" },
  { id: "edit.copy", label: "Copy", icon: "copy" },
  { id: "edit.cut", label: "Cut", icon: "tycho.cut" },
  { id: "edit.paste", label: "Paste", icon: "tycho.paste" },
  { id: "view.toggleSplit", label: "Toggle Split", icon: "split-vertical" },
] as const satisfies readonly MainToolbarCommandMeta[];

export type MainToolbarDisplayMode = "icon-only" | "icon-label";

export interface MainToolbarConfig {
  enabled: boolean;
  displayMode: MainToolbarDisplayMode;
  /** Full ordering, including hidden commands, so a re-enabled control returns in place. */
  order: MainToolbarCommandId[];
  hidden: MainToolbarCommandId[];
}

export function createDefaultMainToolbarConfig(): MainToolbarConfig {
  return {
    enabled: true,
    displayMode: "icon-only",
    order: MAIN_TOOLBAR_COMMANDS.map((command) => command.id),
    hidden: [],
  };
}

function isMainToolbarCommandId(value: unknown): value is MainToolbarCommandId {
  return (
    typeof value === "string" &&
    MAIN_TOOLBAR_COMMANDS.some((command) => command.id === value)
  );
}

export function normalizeMainToolbarConfig(value: unknown): MainToolbarConfig {
  const fallback = createDefaultMainToolbarConfig();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const candidate = value as Partial<MainToolbarConfig>;
  const seen = new Set<MainToolbarCommandId>();
  const order: MainToolbarCommandId[] = [];
  if (Array.isArray(candidate.order)) {
    for (const commandId of candidate.order) {
      if (isMainToolbarCommandId(commandId) && !seen.has(commandId)) {
        seen.add(commandId);
        order.push(commandId);
      }
    }
  }
  for (const command of MAIN_TOOLBAR_COMMANDS) {
    if (!seen.has(command.id)) order.push(command.id);
  }

  const hidden = Array.isArray(candidate.hidden)
    ? [...new Set(candidate.hidden.filter(isMainToolbarCommandId))]
    : [];

  return {
    enabled:
      typeof candidate.enabled === "boolean"
        ? candidate.enabled
        : fallback.enabled,
    displayMode:
      candidate.displayMode === "icon-label" ||
      candidate.displayMode === "icon-only"
        ? candidate.displayMode
        : fallback.displayMode,
    order,
    hidden,
  };
}

export function visibleMainToolbarCommands(
  config: MainToolbarConfig,
): MainToolbarCommandId[] {
  const hidden = new Set(config.hidden);
  return config.order.filter((commandId) => !hidden.has(commandId));
}

export function toggleMainToolbarCommand(
  config: MainToolbarConfig,
  commandId: MainToolbarCommandId,
): MainToolbarConfig {
  const isHidden = config.hidden.includes(commandId);
  return {
    ...config,
    hidden: isHidden
      ? config.hidden.filter((id) => id !== commandId)
      : [...config.hidden, commandId],
  };
}

export function moveMainToolbarCommand(
  config: MainToolbarConfig,
  commandId: MainToolbarCommandId,
  direction: "up" | "down",
): MainToolbarConfig {
  const index = config.order.indexOf(commandId);
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || targetIndex < 0 || targetIndex >= config.order.length) {
    return config;
  }

  const order = [...config.order];
  [order[index], order[targetIndex]] = [order[targetIndex], order[index]];
  return { ...config, order };
}
