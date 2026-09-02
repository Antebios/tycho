import type { FileEntry } from "../../types/tauri.types";
import { inferFileType } from "./fileListViewHelpers";
import type { ActionContext } from "./actionProviderTypes";

export interface CreateFileActionContextOptions {
  entries: readonly FileEntry[];
  containingDirectory: string;
  screenPosition: { x: number; y: number } | null;
  modifiers: ActionContext["modifiers"];
}

export function createFileActionContext({
  entries,
  containingDirectory,
  screenPosition,
  modifiers,
}: CreateFileActionContextOptions): ActionContext {
  const directoryCount = entries.filter((entry) => entry.isDirectory).length;
  const selectionKind =
    directoryCount === entries.length
      ? "directories"
      : directoryCount === 0
        ? "files"
        : "mixed";

  return {
    selectedPaths: entries.map((entry) => entry.path),
    containingDirectory,
    selectionKind,
    contentTypes: [...new Set(entries.map((entry) =>
      entry.isDirectory ? "Directory" : inferFileType(entry.name),
    ))],
    surface: "context-menu",
    screenPosition,
    modifiers,
  };
}