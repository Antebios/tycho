import type { ComparisonMode, FileEntry } from "../../types/tauri.types";
import type { ProductIconId } from "./productIconIds";

export const comparisonActions = {
  files: { label: "Compare Files", short: "Files", icon: "files", command: "compare.files" },
  folders: { label: "Compare Folders", short: "Folders", icon: "tycho.dual-pane", command: "panes.compareFolders" },
  quick: { label: "Quick Compare", short: "Quick", icon: "checklist", command: "panes.quickCompareFiles" },
  text: { label: "Compare as Text", short: "Text", icon: "file-code", command: "compare.text" },
  hex: { label: "Compare as Hex", short: "Hex", icon: "file-binary", command: "compare.hex" },
  table: { label: "Compare as Table", short: "Table", icon: "list-unordered", command: "compare.table" },
  picture: { label: "Compare as Picture", short: "Picture", icon: "file-media", command: "compare.picture" },
  patch: { label: "View Patch", short: "Patch", icon: "open-preview", command: "compare.patch" },
  across: { label: "Across Panes", short: "Across", icon: "tycho.dual-pane", command: "panes.compareFiles" },
  samePane: { label: "Two Selected Files", short: "Selected", icon: "files", command: "compare.samePane" },
  sameName: { label: "Same Name in Other Pane", short: "Same name", icon: "search", command: "compare.sameName" },
  mark: { label: "Mark for Comparison", short: "Mark", icon: "bookmark", command: "compare.mark" },
  marked: { label: "Compare With Marked File", short: "With mark", icon: "git-compare", command: "compare.marked" },
  pick: { label: "Choose Two Files…", short: "Choose", icon: "folder-opened", command: "compare.pick" },
  selectedFolders: { label: "Compare Selected Subfolders", short: "Subfolders", icon: "folder", command: "compare.selectedFolders" },
  pickFolders: { label: "Choose Two Folders…", short: "Pick folders", icon: "folder-opened", command: "compare.pickFolders" },
} as const satisfies Record<string, { label: string; short: string; icon: ProductIconId; command: string }>;

export type ComparisonAction = keyof typeof comparisonActions;
type FormatAction = Exclude<ComparisonMode, "auto">;

export function isFormatAction(action: ComparisonAction): action is FormatAction {
  return action === "text" || action === "hex" || action === "table" || action === "picture";
}

export function needsViewer(action: ComparisonAction) {
  return isFormatAction(action) || action === "patch";
}

export type ComparisonFamily = "files" | "folders" | "quick";
type Level = "light" | "standard" | "full";
export type FilePair = readonly [string, string];
export const MAX_TEXT_FILE_KIB = 8192;
export const MAX_TEXT_LINES = 100000;
export function validTextLimit(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max;
}

export interface ComparisonSettings {
  desktopFirst: boolean;
  textFileKiB: number;
  textLines: number;
  level: "recommended" | Level;
  placement: "inside" | "separate" | "remember";
  lastPlacement: "inside" | "separate";
  layout: "split" | "group";
  defaultAction: "smart" | "remember" | ComparisonFamily;
  memory: "session" | "profile";
  lastAction: ComparisonFamily | null;
  pins: ComparisonAction[];
  labels: boolean;
}

export function defaultComparisonSettings(): ComparisonSettings {
  return {
    level: "recommended", desktopFirst: true, placement: "inside", lastPlacement: "inside",
    textFileKiB: 2048, textLines: 25000,
    layout: "split", defaultAction: "smart", memory: "session",
    lastAction: null, pins: ["files", "folders", "quick"], labels: true,
  };
}

export function opensDetached(settings: ComparisonSettings): boolean {
  return settings.placement === "separate" ||
    (settings.placement === "remember" && settings.lastPlacement === "separate");
}

export function effectiveLevel(choice: ComparisonSettings["level"], available: Level): Level {
  if (choice === "light" || available === "light") return "light";
  if (choice === "standard" || available === "standard") return "standard";
  return "full";
}

export function isComparisonAction(value: unknown): value is ComparisonAction {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(comparisonActions, value);
}

export const comparisonActionIds = Object.keys(comparisonActions).filter(isComparisonAction);

export function visibleComparisonActions(actions: readonly ComparisonAction[], visual: boolean): ComparisonAction[] {
  if (visual) return [...actions];
  return [...new Set(actions.filter(id => !needsViewer(id)).map(id => id === "files" ? "quick" : id))];
}

function isFamily(value: unknown): value is ComparisonFamily {
  return value === "files" || value === "folders" || value === "quick";
}

export function normalizeComparisonSettings(value: unknown): ComparisonSettings {
  const defaults = defaultComparisonSettings();
  if (!value || typeof value !== "object") return defaults;
  const { level, placement, lastPlacement, layout, defaultAction, memory, lastAction, pins, labels, textFileKiB, textLines } = value as Partial<ComparisonSettings>;
  return {
    level: level === "light" || level === "standard" || level === "full" ? level : "recommended",
    desktopFirst: !("desktopFirst" in value) || value.desktopFirst !== false,
    textFileKiB: validTextLimit(textFileKiB, MAX_TEXT_FILE_KIB) ? textFileKiB : defaults.textFileKiB,
    textLines: validTextLimit(textLines, MAX_TEXT_LINES) ? textLines : defaults.textLines,
    placement: placement === "separate" || placement === "remember" ? placement : "inside",
    lastPlacement: lastPlacement === "separate" ? "separate" : "inside",
    layout: layout === "group" ? layout : "split",
    defaultAction: defaultAction === "remember" || isFamily(defaultAction) ? defaultAction : "smart",
    memory: memory === "profile" ? memory : "session",
    lastAction: memory === "profile" && defaultAction === "remember" && isFamily(lastAction) ? lastAction : null,
    pins: Array.isArray(pins) ? [...new Set(pins.filter(isComparisonAction))] : defaults.pins,
    labels: typeof labels === "boolean" ? labels : defaults.labels,
  };
}

type Entry = Pick<FileEntry, "path" | "isDirectory">;
export interface ComparisonInputs {
  left: readonly Entry[];
  right: readonly Entry[];
  focused: "primary" | "secondary";
  leftFolder: string | null;
  rightFolder: string | null;
}
export type ComparisonTarget =
  | { kind: "folders" }
  | { kind: "pair"; paths: FilePair }
  | { kind: "counterpart"; source: string; directory: string; sourceLeft: boolean };

export function singleFile(entries: readonly Entry[]) {
  return entries.length === 1 && !entries[0].isDirectory ? entries[0].path : undefined;
}

/** Selection arrays are in displayed order. Never search the filesystem during command enablement. */
export function resolveComparison(
  inputs: ComparisonInputs,
  action: ComparisonFamily | "smart" | "sameName" | "samePane" | "across" | FormatAction,
): ComparisonTarget | undefined {
  const { left, right, leftFolder, rightFolder, focused } = inputs;
  const folders = leftFolder && rightFolder ? { kind: "folders" as const } : undefined;
  if (action === "folders") return folders;
  const a = singleFile(left);
  const b = singleFile(right);
  const automatic = action === "smart" || action === "files" || action === "quick" || isFormatAction(action);
  if ((automatic || action === "across") && a && b) return { kind: "pair", paths: [a, b] };
  const entries = focused === "primary" ? left : right;
  if ((automatic || action === "samePane") && entries.length === 2 && entries.every(entry => !entry.isDirectory)) {
    return { kind: "pair", paths: [entries[0].path, entries[1].path] };
  }
  if (action === "sameName" || (automatic && left.length + right.length === 1)) {
    const sourceLeft = action === "sameName" ? focused === "primary" : Boolean(a);
    const source = sourceLeft ? a : b;
    const directory = sourceLeft ? rightFolder : leftFolder;
    if (source && directory) return { kind: "counterpart", source, directory, sourceLeft };
  }
  return action === "smart" ? folders : undefined;
}
