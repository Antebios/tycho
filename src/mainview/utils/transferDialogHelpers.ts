import { formatSize } from "./formatters";
import type { ConflictPolicy } from "../../types/tauri.types";

export interface TransferSource {
  name: string;
  isDirectory: boolean;
  /** Bytes. A folder has a size only after Calculate Folder Sizes. */
  size?: number;
}

/** How the Copy To / Move To dialog resolves existing names (Alpha UX render 04). */
export type TransferConflictChoice = "ask" | ConflictPolicy;

export const TRANSFER_CONFLICT_CHOICES: ReadonlyArray<{
  value: TransferConflictChoice;
  label: string;
}> = [
  { value: "ask", label: "Ask each time" },
  { value: "skip", label: "Skip" },
  { value: "autoRename", label: "Keep both" },
  { value: "overwrite", label: "Overwrite" },
];

export interface TransferSourceSummary {
  shownNames: string[];
  hiddenCount: number;
  sizeLabel: string;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Names to show as chips, plus the total size, noting folders without a calculated size. */
export function summarizeTransferSources(
  sources: readonly TransferSource[],
  maxNames = 4,
): TransferSourceSummary {
  const knownBytes = sources.reduce((sum, source) => sum + (source.size ?? 0), 0);
  const unsized = sources.filter((source) => source.isDirectory && source.size === undefined).length;
  let sizeLabel = formatSize(knownBytes);
  if (unsized > 0) {
    sizeLabel =
      unsized === sources.length
        ? `${plural(unsized, "folder")}, size not calculated`
        : `${sizeLabel} + ${plural(unsized, "folder")}`;
  }
  return {
    shownNames: sources.slice(0, maxNames).map((source) => source.name),
    hiddenCount: Math.max(0, sources.length - maxNames),
    sizeLabel,
  };
}
