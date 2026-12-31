import type { ProductIconId } from "./productIconIds";
import { isToolbarShortcut } from "./toolbarShortcuts";

export const MAIN_TOOLBAR_SCHEMA_VERSION = 2 as const;
const byteLength = (text: string) => new TextEncoder().encode(text).length;
const validSlot = (slot: string) => slot !== "primary" &&
  /^(primary|middle)(\+control)?(\+alt)?(\+shift)?(\+meta)?$/.test(slot);
export const MAX_MAIN_TOOLBAR_ITEMS = 256;
export const MAX_MAIN_TOOLBAR_MENU_DEPTH = 3;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
export const MAIN_TOOLBAR_TEMPLATE_VARIABLES = [
  { name: "activePath", cardinality: "scalar", path: true, description: "Directory shown by the focused pane" },
  { name: "sourcePath", cardinality: "scalar", path: true, description: "Directory shown by the action's source pane" },
  { name: "targetPath", cardinality: "scalar", path: true, description: "Directory shown by the other visible pane" },
  { name: "selectedPath", cardinality: "scalar", path: true, description: "First selected item" },
  { name: "selectedPaths", cardinality: "list", path: false, description: "All selected items as separate arguments" },
  { name: "selectedName", cardinality: "scalar", path: false, description: "Name of the first selected item" },
  { name: "selectedNames", cardinality: "list", path: false, description: "Names of all selected items as separate arguments" },
  { name: "selectionCount", cardinality: "scalar", path: false, description: "Number of selected items" },
  { name: "workspaceName", cardinality: "scalar", path: false, description: "Active workspace profile name" },
  { name: "modifierKeys", cardinality: "list", path: false, description: "Pressed modifier keys as separate arguments" },
  { name: "leftPath", cardinality: "scalar", path: true, description: "Left (top) pane folder; split view only" },
  { name: "rightPath", cardinality: "scalar", path: true, description: "Right (bottom) pane folder; split view only" },
  { name: "otherSelectedPath", cardinality: "scalar", path: true, description: "First selected item in the other pane; split view only" },
  { name: "otherSelectedPaths", cardinality: "list", path: false, description: "All selected items in the other pane; split view only" },
  { name: "leftSelectedPaths", cardinality: "list", path: false, description: "Selected items in the left (top) pane; split view only" },
  { name: "rightSelectedPaths", cardinality: "list", path: false, description: "Selected items in the right (bottom) pane; split view only" },
] as const;

/** Variables that need both panes; actions using them are unavailable in one pane. */
export const SPLIT_TEMPLATE_VARIABLES: ReadonlySet<string> = new Set([
  "leftPath", "rightPath", "otherSelectedPath", "otherSelectedPaths", "leftSelectedPaths", "rightSelectedPaths",
]);

const TEMPLATE_VARIABLES = new Map<string, "scalar" | "list">(
  MAIN_TOOLBAR_TEMPLATE_VARIABLES.map((variable) => [variable.name, variable.cardinality]),
);

export type MainToolbarCommandId =
  | "file.newFile" | "file.newFolder" | "file.refresh" | "edit.rename"
  | "edit.delete" | "edit.copy" | "edit.cut" | "edit.paste"
  | "view.toggleSplit" | "edit.copyTo" | "edit.moveTo" | "terminal.openHere"
  | "developer.openInVSCode" | "view.swapPanes";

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
  { id: "edit.copyTo", label: "Copy To…", icon: "files" },
  { id: "edit.moveTo", label: "Move To…", icon: "export" },
  { id: "terminal.openHere", label: "Terminal Here", icon: "terminal" },
  { id: "developer.openInVSCode", label: "Open in VS Code", icon: "code" },
  { id: "view.swapPanes", label: "Swap Panes", icon: "git-compare" },
] as const satisfies readonly MainToolbarCommandMeta[];

// Schema-less legacy toolbars only ever held these commands; migration must not add newer ones.
const LEGACY_MAIN_TOOLBAR_COMMAND_IDS: readonly MainToolbarCommandId[] = [
  "file.newFile", "file.newFolder", "file.refresh", "edit.rename", "edit.delete",
  "edit.copy", "edit.cut", "edit.paste", "view.toggleSplit",
];

/** Fresh-profile toolbar (Alpha UX R10); `null` marks a separator. */
const DEFAULT_MAIN_TOOLBAR_LAYOUT: ReadonlyArray<MainToolbarCommandId | null> = [
  "file.newFolder", "file.newFile", null,
  "edit.copyTo", "edit.moveTo", null,
  "terminal.openHere", "developer.openInVSCode", null,
  "edit.rename", "edit.delete", null,
  "view.swapPanes",
];

export type MainToolbarDisplayMode = "iconOnly" | "iconAndLabel";
export interface MainToolbarPlatformExecutables {
  windows?: string;
  linux?: string;
  macos?: string;
}
/** `detached` keeps a tool such as Beyond Compare running (ADR-027); absent means `contained`. */
export type MainToolbarLaunchMode = "contained" | "detached";
export type MainToolbarAction =
  | { kind: "folder" | "document"; path: string }
  | { kind: "tychoCommand"; commandId: string }
  | { kind: "executable"; executables: MainToolbarPlatformExecutables; arguments: string[]; workingDirectory: string | null; launch?: MainToolbarLaunchMode }
  | { kind: "pluginCommand"; commandId: string };
export interface MainToolbarButtonItem {
  kind: "button";
  id: string;
  label: string;
  icon: string | null;
  enabled: boolean;
  action: MainToolbarAction;
  tooltip?: string;
  displayMode?: MainToolbarDisplayMode | "textOnly";
  shortcut?: string;
  bindings?: Array<{ slot: string; action: MainToolbarAction }>;
}
export interface MainToolbarMenuItem {
  kind: "menu";
  id: string;
  label: string;
  icon: string | null;
  enabled: boolean;
  children: MainToolbarItem[];
}
export interface MainToolbarSeparatorItem { kind: "separator"; id: string }
export type MainToolbarItem = MainToolbarButtonItem | MainToolbarMenuItem | MainToolbarSeparatorItem;
export interface MainToolbarConfig {
  schemaVersion: typeof MAIN_TOOLBAR_SCHEMA_VERSION;
  enabled: boolean;
  displayMode: MainToolbarDisplayMode;
  items: MainToolbarItem[];
}
export interface MainToolbarValidationIssue {
  itemId: string | null;
  field: string;
  message: string;
  slot?: string;
}

function commandItem(command: MainToolbarCommandMeta): MainToolbarButtonItem {
  return {
    kind: "button", id: `command.${command.id}`, label: command.label,
    icon: command.icon, enabled: true,
    action: { kind: "tychoCommand", commandId: command.id },
  };
}

function commandMeta(id: MainToolbarCommandId): MainToolbarCommandMeta {
  return MAIN_TOOLBAR_COMMANDS.find((command) => command.id === id)!;
}

export function createDefaultMainToolbarConfig(): MainToolbarConfig {
  let separator = 0;
  return {
    schemaVersion: MAIN_TOOLBAR_SCHEMA_VERSION,
    enabled: true,
    displayMode: "iconOnly",
    items: DEFAULT_MAIN_TOOLBAR_LAYOUT.map((id): MainToolbarItem =>
      id === null
        ? { kind: "separator", id: `separator.default.${++separator}` }
        : commandItem(commandMeta(id)),
    ),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isMainToolbarCommandId(value: unknown): value is MainToolbarCommandId {
  return typeof value === "string" && LEGACY_MAIN_TOOLBAR_COMMAND_IDS.includes(value as MainToolbarCommandId);
}

function migrateLegacyMainToolbarConfig(candidate: Record<string, unknown>): MainToolbarConfig {
  const fallback = createDefaultMainToolbarConfig();
  const hidden = new Set(Array.isArray(candidate.hidden) ? candidate.hidden.filter(isMainToolbarCommandId) : []);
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
  for (const id of LEGACY_MAIN_TOOLBAR_COMMAND_IDS) if (!seen.has(id)) order.push(id);
  return {
    schemaVersion: MAIN_TOOLBAR_SCHEMA_VERSION,
    enabled: typeof candidate.enabled === "boolean" ? candidate.enabled : fallback.enabled,
    displayMode: candidate.displayMode === "icon-label" ? "iconAndLabel" : "iconOnly",
    items: order.filter((id) => !hidden.has(id)).map((id) => commandItem(commandMeta(id))),
  };
}

function normalizeIcon(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  return typeof value === "string" && IDENTIFIER_PATTERN.test(value) ? value : undefined;
}

function normalizeAction(value: unknown): MainToolbarAction | null {
  if (!isRecord(value) || typeof value.kind !== "string") return null;
  if (value.kind === "folder" || value.kind === "document") {
    return typeof value.path === "string" && validPath(value.path)
      ? { kind: value.kind, path: value.path } : null;
  }
  if (value.kind === "tychoCommand" || value.kind === "pluginCommand") {
    return typeof value.commandId === "string" && IDENTIFIER_PATTERN.test(value.commandId)
      ? { kind: value.kind, commandId: value.commandId }
      : null;
  }
  if (value.kind !== "executable" || !isRecord(value.executables)) return null;
  const executables: MainToolbarPlatformExecutables = {};
  for (const platform of ["windows", "linux", "macos"] as const) {
    const path = value.executables[platform];
    if (typeof path === "string" && validPath(path)) executables[platform] = path;
  }
  if (Object.keys(executables).length === 0) return null;
  const argumentsValue = Array.isArray(value.arguments)
    ? value.arguments.filter((argument): argument is string => typeof argument === "string" && byteLength(argument) <= 4 * 1024)
    : [];
  if (argumentsValue.length > 128) return null;
  const workingDirectory = value.workingDirectory === null || value.workingDirectory === undefined
    ? null
    : typeof value.workingDirectory === "string" && byteLength(value.workingDirectory) <= 4 * 1024
      ? value.workingDirectory
      : null;
  return value.launch === "detached"
    ? { kind: "executable", executables, arguments: argumentsValue, workingDirectory, launch: "detached" }
    : value.launch === "contained"
      ? { kind: "executable", executables, arguments: argumentsValue, workingDirectory, launch: "contained" }
      : { kind: "executable", executables, arguments: argumentsValue, workingDirectory };
}

function validPath(path: string) {
  return Boolean(path.trim()) && byteLength(path) <= 32768 && !/\p{Cc}/u.test(path);
}

function normalizeItems(values: unknown[], menuDepth: number, seenIds: Set<string>, count: { value: number }, legacy: boolean): MainToolbarItem[] {
  const items: MainToolbarItem[] = [];
  for (const value of values) {
    if (count.value >= MAX_MAIN_TOOLBAR_ITEMS || !isRecord(value)) break;
    const id = value.id;
    if (typeof id !== "string" || !IDENTIFIER_PATTERN.test(id) || seenIds.has(id)) continue;
    if (value.kind === "separator") {
      seenIds.add(id); count.value += 1; items.push({ kind: "separator", id }); continue;
    }
    const icon = normalizeIcon(value.icon);
    if ((value.kind !== "button" && value.kind !== "menu") || typeof value.label !== "string" || !value.label.trim() || byteLength(value.label) > 256 || /\p{Cc}/u.test(value.label) || icon === undefined) continue;
    if (value.kind === "button") {
      const action = normalizeAction(value.action);
      if (!action || (legacy && "path" in action)) continue;
      const bindings: NonNullable<MainToolbarButtonItem["bindings"]> = [];
      if (!legacy && Array.isArray(value.bindings)) {
        for (const entry of value.bindings) {
          if (!isRecord(entry) || typeof entry.slot !== "string" || !validSlot(entry.slot) ||
            bindings.some(binding => binding.slot === entry.slot)) continue;
          const target = normalizeAction(entry.action);
          if (target) bindings.push({ slot: entry.slot, action: target });
        }
      }
      seenIds.add(id); count.value += 1;
      const button: MainToolbarButtonItem = { kind: "button", id, label: value.label, icon,
        enabled: value.enabled !== false, action };
      if (bindings.length) button.bindings = bindings;
      if (!legacy) {
        if (typeof value.tooltip === "string" && validTooltip(value.tooltip)) button.tooltip = value.tooltip;
        if (value.displayMode === "iconOnly" || value.displayMode === "iconAndLabel" || value.displayMode === "textOnly")
          button.displayMode = value.displayMode;
        if (typeof value.shortcut === "string" && isToolbarShortcut(value.shortcut)) button.shortcut = value.shortcut;
      }
      items.push(button);
      continue;
    }
    if (menuDepth >= MAX_MAIN_TOOLBAR_MENU_DEPTH || !Array.isArray(value.children)) continue;
    seenIds.add(id); count.value += 1;
    items.push({ kind: "menu", id, label: value.label, icon, enabled: value.enabled !== false, children: normalizeItems(value.children, menuDepth + 1, seenIds, count, legacy) });
  }
  return items;
}

export function normalizeMainToolbarConfig(value: unknown): MainToolbarConfig {
  if (!isRecord(value)) return createDefaultMainToolbarConfig();
  if (value.schemaVersion === undefined) return migrateLegacyMainToolbarConfig(value);
  if (value.schemaVersion !== 1 && value.schemaVersion !== MAIN_TOOLBAR_SCHEMA_VERSION) return createDefaultMainToolbarConfig();
  return {
    schemaVersion: MAIN_TOOLBAR_SCHEMA_VERSION,
    enabled: typeof value.enabled === "boolean" ? value.enabled : true,
    displayMode: value.displayMode === "iconAndLabel" ? "iconAndLabel" : "iconOnly",
    items: Array.isArray(value.items) ? normalizeItems(value.items, 0, new Set(), { value: 0 }, value.schemaVersion === 1) : [],
  };
}

export function hasExactStructure(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length
      && left.every((value, index) => hasExactStructure(value, right[index]));
  }
  if (!isRecord(left) || !isRecord(right)) return false;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length
    && leftKeys.every((key) => Object.prototype.hasOwnProperty.call(right, key) && hasExactStructure(left[key], right[key]));
}

export function isValidMainToolbarConfig(value: unknown): value is MainToolbarConfig {
  if (!isRecord(value) || value.schemaVersion !== MAIN_TOOLBAR_SCHEMA_VERSION) return false;
  const normalized = normalizeMainToolbarConfig(value);
  return hasExactStructure(value, normalized) && validateMainToolbarConfig(normalized).length === 0;
}

function mapItems(items: MainToolbarItem[], itemId: string, mapper: (item: MainToolbarItem) => MainToolbarItem | null): { items: MainToolbarItem[]; changed: boolean } {
  let changed = false;
  const next: MainToolbarItem[] = [];
  for (const item of items) {
    if (item.id === itemId) {
      const mapped = mapper(item);
      if (mapped) next.push(mapped);
      changed = true;
    } else if (item.kind === "menu") {
      const nested = mapItems(item.children, itemId, mapper);
      next.push(nested.changed ? { ...item, children: nested.items } : item);
      changed ||= nested.changed;
    } else next.push(item);
  }
  return { items: changed ? next : items, changed };
}

export function updateMainToolbarItem(config: MainToolbarConfig, itemId: string, updater: (item: MainToolbarItem) => MainToolbarItem): MainToolbarConfig {
  const result = mapItems(config.items, itemId, updater);
  if (!result.changed) return config;
  const candidate = { ...config, items: result.items };
  return validateMainToolbarConfig(candidate).length === 0 ? candidate : config;
}

export function removeMainToolbarItem(config: MainToolbarConfig, itemId: string): MainToolbarConfig {
  const result = mapItems(config.items, itemId, () => null);
  return result.changed ? { ...config, items: result.items } : config;
}

function findItemDepth(items: MainToolbarItem[], itemId: string, depth = 0): number | null {
  for (const item of items) {
    if (item.id === itemId) return depth;
    if (item.kind === "menu") {
      const nested = findItemDepth(item.children, itemId, depth + 1);
      if (nested !== null) return nested;
    }
  }
  return null;
}

export function addMainToolbarItem(config: MainToolbarConfig, parentId: string | null, item: MainToolbarItem): MainToolbarConfig {
  const parentDepth = parentId === null ? -1 : findItemDepth(config.items, parentId);
  if (parentId !== null && (parentDepth === null || parentDepth >= MAX_MAIN_TOOLBAR_MENU_DEPTH - (item.kind === "menu" ? 1 : 0))) return config;
  const rawItems = parentId === null
    ? [...config.items, item]
    : mapItems(config.items, parentId, (parent) => parent.kind === "menu" ? { ...parent, children: [...parent.children, item] } : parent).items;
  const candidate = { ...config, items: rawItems };
  return isValidMainToolbarConfig(candidate) && rawItems !== config.items ? candidate : config;
}

function moveInTree(items: MainToolbarItem[], itemId: string, direction: "up" | "down"): { items: MainToolbarItem[]; changed: boolean } {
  const index = items.findIndex((item) => item.id === itemId);
  if (index >= 0) {
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return { items, changed: false };
    const next = [...items]; [next[index], next[target]] = [next[target], next[index]];
    return { items: next, changed: true };
  }
  for (let cursor = 0; cursor < items.length; cursor += 1) {
    const item = items[cursor];
    if (item.kind !== "menu") continue;
    const nested = moveInTree(item.children, itemId, direction);
    if (nested.changed) {
      const next = [...items]; next[cursor] = { ...item, children: nested.items };
      return { items: next, changed: true };
    }
  }
  return { items, changed: false };
}

export function moveMainToolbarItem(config: MainToolbarConfig, itemId: string, direction: "up" | "down"): MainToolbarConfig {
  const result = moveInTree(config.items, itemId, direction);
  return result.changed ? { ...config, items: result.items } : config;
}

function collectIds(items: MainToolbarItem[], ids = new Set<string>()): Set<string> {
  for (const item of items) {
    ids.add(item.id);
    if (item.kind === "menu") collectIds(item.children, ids);
  }
  return ids;
}

function uniqueId(base: string, ids: Set<string>): string {
  let suffix = 2;
  let candidate = `${base}.copy`;
  while (ids.has(candidate)) candidate = `${base}.copy${suffix++}`;
  ids.add(candidate);
  return candidate;
}

function cloneWithUniqueIds(item: MainToolbarItem, ids: Set<string>, root = true): MainToolbarItem {
  const id = uniqueId(item.id, ids);
  if (item.kind === "separator") return { ...item, id };
  if (item.kind === "button") return { ...item, id, label: root ? `${item.label} copy` : item.label };
  return { ...item, id, label: root ? `${item.label} copy` : item.label, children: item.children.map((child) => cloneWithUniqueIds(child, ids, false)) };
}

export function duplicateMainToolbarItem(config: MainToolbarConfig, itemId: string): MainToolbarConfig {
  const ids = collectIds(config.items);
  function duplicateIn(items: MainToolbarItem[]): MainToolbarItem[] | null {
    const index = items.findIndex((item) => item.id === itemId);
    if (index >= 0) {
      const next = [...items]; next.splice(index + 1, 0, cloneWithUniqueIds(items[index], ids)); return next;
    }
    for (let cursor = 0; cursor < items.length; cursor += 1) {
      const item = items[cursor];
      if (item.kind !== "menu") continue;
      const children = duplicateIn(item.children);
      if (children) { const next = [...items]; next[cursor] = { ...item, children }; return next; }
    }
    return null;
  }
  const items = duplicateIn(config.items);
  if (!items) return config;
  const candidate = { ...config, items };
  return validateMainToolbarConfig(candidate).length === 0 ? candidate : config;
}

function validateTemplate(source: string): { message: string | null; list: boolean } {
  if (byteLength(source) > 4 * 1024 || source.includes("\0")) return { message: "Templates cannot exceed 4096 bytes or contain NUL.", list: false };
  const segments: Array<"literal" | "scalar" | "list"> = [];
  let cursor = 0;
  let literal = false;
  while (cursor < source.length) {
    if (source.startsWith("$${", cursor)) { literal = true; cursor += 3; continue; }
    if (source.startsWith("${", cursor)) {
      if (literal) { segments.push("literal"); literal = false; }
      const closing = source.indexOf("}", cursor + 2);
      if (closing < 0) return { message: "Template variable is not closed.", list: false };
      const expression = source.slice(cursor + 2, closing);
      const separator = expression.indexOf(":-");
      const name = separator < 0 ? expression : expression.slice(0, separator);
      const fallback = separator < 0 ? undefined : expression.slice(separator + 2);
      const cardinality = TEMPLATE_VARIABLES.get(name);
      if (!cardinality) return { message: `Unknown template variable: ${name}.`, list: false };
      if (fallback === "") return { message: "Template fallback must not be empty.", list: false };
      if (cardinality === "list" && fallback !== undefined) return { message: "List variables do not support fallbacks.", list: true };
      segments.push(cardinality); cursor = closing + 1; continue;
    }
    literal = true; cursor += 1;
  }
  if (literal) segments.push("literal");
  const list = segments.includes("list");
  return { message: list && segments.length !== 1 ? "List variables must occupy a complete argument." : null, list };
}

function validTooltip(value: string) {
  return value.length > 0 && value.length <= 512 && !/\p{Cc}/u.test(value);
}

export function validateMainToolbarConfig(config: MainToolbarConfig): MainToolbarValidationIssue[] {
  const issues: MainToolbarValidationIssue[] = [];
  const ids = new Set<string>();
  let count = 0;
  function issue(itemId: string | null, field: string, message: string) { issues.push({ itemId, field, message }); }
  function validateItems(items: MainToolbarItem[], menuDepth: number) {
    for (const item of items) {
      count += 1;
      if (count > MAX_MAIN_TOOLBAR_ITEMS) { issue(null, "items", "Toolbar cannot contain more than 256 items."); return; }
      if (!IDENTIFIER_PATTERN.test(item.id) || ids.has(item.id)) issue(item.id, "id", "Item IDs must be valid and globally unique.");
      ids.add(item.id);
      if (item.kind === "separator") continue;
      if (!item.label.trim() || byteLength(item.label) > 256 || /\p{Cc}/u.test(item.label)) issue(item.id, "label", "Label must be 1-256 UTF-8 bytes without control characters.");
      if (item.icon !== null && !IDENTIFIER_PATTERN.test(item.icon)) issue(item.id, "icon", "Icon must be a supported identifier.");
      if (item.kind === "menu") {
        if (menuDepth >= MAX_MAIN_TOOLBAR_MENU_DEPTH) issue(item.id, "children", "Menus cannot exceed three levels.");
        else validateItems(item.children, menuDepth + 1);
        continue;
      }
      if (item.tooltip !== undefined && !validTooltip(item.tooltip))
        issue(item.id, "tooltip", "Use up to 512 characters without control characters for the tooltip.");
      if (item.shortcut !== undefined && !isToolbarShortcut(item.shortcut))
        issue(item.id, "shortcut", "Choose a valid keyboard shortcut.");
      const seen = new Set<string>();
      for (const { slot, action } of [{slot:"primary", action:item.action}, ...item.bindings ?? []]) {
        const report = (field: string, message: string) => {
          if (slot === "primary") issue(item.id, field, message);
          else issues.push({itemId:item.id, field, slot, message:`${slot}: ${message}`});
        };
        if (seen.has(slot) || (slot !== "primary" && !validSlot(slot))) report("bindings", "Choose a unique click combination.");
        seen.add(slot);
        if ("commandId" in action) {
          if (!IDENTIFIER_PATTERN.test(action.commandId)) report("action", "Choose a valid command.");
        } else if ("path" in action) {
          if (!validPath(action.path) || !/^(?:\/(?!\/)|[A-Za-z]:[\\/][^:]*$)/.test(action.path)) report("path", "Choose an absolute local path.");
        } else {
          const paths = Object.values(action.executables);
          if (!paths.some(Boolean)) report("executables", "Choose at least one platform executable.");
          if (paths.some(path => path !== undefined && !validPath(path))) report("executables", "Invalid executable path.");
          if (action.arguments.length > 128) report("arguments", "Use at most 128 arguments.");
          action.arguments.forEach((argument, index) => {
            const result = validateTemplate(argument);
            if (result.message) report("arguments", `Argument ${index + 1}: ${result.message}`);
          });
          if (action.workingDirectory !== null) {
            const result = validateTemplate(action.workingDirectory);
            if (result.message || result.list) report("workingDirectory", result.message ?? "Working directory templates must be scalar.");
          }
        }
      }
    }
  }
  validateItems(config.items, 0);
  return issues;
}

export type MainToolbarPreviewPlatform = "windows" | "linux" | "macos";

const PREVIEW_PATHS: Record<MainToolbarPreviewPlatform, { workspace: string; target: string; separator: string }> = {
  windows: { workspace: "C:\\Workspace", target: "D:\\Target", separator: "\\" },
  linux: { workspace: "/home/user/workspace", target: "/mnt/target", separator: "/" },
  macos: { workspace: "/Users/user/Workspace", target: "/Volumes/Target", separator: "/" },
};

/** Expands template variables with sample values that use the given platform's path style. */
export function previewMainToolbarTemplate(
  source: string,
  platform: MainToolbarPreviewPlatform = "windows",
): string {
  const { workspace, target, separator } = PREVIEW_PATHS[platform];
  const example = `${workspace}${separator}example.txt`;
  const notes = `${workspace}${separator}notes.md`;
  const samples: Record<string, string> = {
    activePath: workspace, sourcePath: workspace, targetPath: target,
    selectedPath: example, selectedPaths: `${example}, ${notes}`,
    selectedName: "example.txt", selectedNames: "example.txt, notes.md", selectionCount: "2",
    workspaceName: "Current workspace", modifierKeys: "Ctrl, Shift",
    leftPath: workspace, rightPath: target,
    otherSelectedPath: `${target}${separator}example.txt`,
    otherSelectedPaths: `${target}${separator}example.txt, ${target}${separator}notes.md`,
    leftSelectedPaths: example, rightSelectedPaths: `${target}${separator}example.txt`,
  };
  return source
    .replace(/\$\$\{/g, "\u0000")
    .replace(
      /\$\{([A-Za-z]+)(?::-[^}]*)?\}/g,
      (match: string, name: string) => samples[name] ?? match,
    )
    .replace(/\u0000/g, "${");
}

// ---- Pane Action Bar (Alpha UX R22; ADR-027 Pane Action Bar amendment) ----

/** The bar's own item limit under ADR-027. */
export const MAX_PANE_ACTION_BAR_ITEMS = 64;

/** Commands for the bar; the bar adds a direction arrow to transfer buttons. */
export const PANE_ACTION_BAR_COMMANDS = [
  { id: "panes.copyForward", label: "Copy →", icon: "copy" },
  { id: "panes.copyBack", label: "Copy ←", icon: "copy" },
  { id: "panes.moveForward", label: "Move →", icon: "export" },
  { id: "panes.moveBack", label: "Move ←", icon: "export" },
  { id: "view.swapPanes", label: "Swap Panes", icon: "git-compare" },
  { id: "view.mirrorPane", label: "Mirror Folder to Other Pane", icon: "multiple-windows" },
  { id: "panes.compareFolders", label: "Compare Folders", icon: "tycho.dual-pane" },
  { id: "panes.compareFiles", label: "Compare Files", icon: "files" },
  { id: "panes.selectSameNames", label: "Select Same Names", icon: "checklist" },
  { id: "panes.synchronize", label: "Synchronize…", icon: "sync" },
] as const satisfies readonly { id: string; label: string; icon: ProductIconId }[];

const DEFAULT_PANE_ACTION_BAR_LAYOUT: ReadonlyArray<(typeof PANE_ACTION_BAR_COMMANDS)[number]["id"] | null> = [
  "panes.copyForward", "panes.copyBack", "panes.moveForward", "panes.moveBack", null,
  "view.swapPanes", "view.mirrorPane", null,
  "panes.compareFolders", "panes.compareFiles", "panes.selectSameNames", "panes.synchronize",
];

/** Fresh profiles show the bar in split view (owner, November 26). */
export function createDefaultPaneActionBarConfig(): MainToolbarConfig {
  let separator = 0;
  return {
    schemaVersion: MAIN_TOOLBAR_SCHEMA_VERSION,
    enabled: true,
    displayMode: "iconOnly",
    items: DEFAULT_PANE_ACTION_BAR_LAYOUT.map((id): MainToolbarItem => {
      if (id === null) return { kind: "separator", id: `separator.pane.${++separator}` };
      const command = PANE_ACTION_BAR_COMMANDS.find((entry) => entry.id === id)!;
      return {
        kind: "button", id: `command.${command.id}`, label: command.label,
        icon: command.icon, enabled: true,
        action: { kind: "tychoCommand", commandId: command.id },
      };
    }),
  };
}

function countItems(items: MainToolbarItem[]): number {
  return items.reduce((total, item) => total + 1 + (item.kind === "menu" ? countItems(item.children) : 0), 0);
}

/** Like the main toolbar's normalization, with the bar's defaults and 64-item limit. */
export function normalizePaneActionBarConfig(value: unknown): MainToolbarConfig {
  if (!isRecord(value) || (value.schemaVersion !== 1 && value.schemaVersion !== MAIN_TOOLBAR_SCHEMA_VERSION)) {
    return createDefaultPaneActionBarConfig();
  }
  const normalized = normalizeMainToolbarConfig(value);
  return countItems(normalized.items) > MAX_PANE_ACTION_BAR_ITEMS ? createDefaultPaneActionBarConfig() : normalized;
}

export function paneActionBarItemCount(config: MainToolbarConfig): number {
  return countItems(config.items);
}

/** True when an executable action uses a two-pane variable. */
export function usesSplitVariables(action: MainToolbarAction): boolean {
  if (action.kind !== "executable") return false;
  const templates = [...action.arguments, action.workingDirectory ?? ""];
  return templates.some((template) =>
    [...template.matchAll(/\$\{([A-Za-z]+)(?::-[^}]*)?\}/g)].some((match) => SPLIT_TEMPLATE_VARIABLES.has(match[1])),
  );
}
