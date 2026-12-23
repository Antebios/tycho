import { formatSize } from "./formatters";
import type {
  ArchiveConflict,
  ArchiveConflictDecision,
  ConflictPolicy,
  FileTransferConflict,
} from "../../types/tauri.types";

export type ConflictPair = FileTransferConflict | ArchiveConflict;
export type PairDecision = { pair: ConflictPair; policy: ConflictPolicy };
export type ConflictReview = {
  kind: "copy" | "cut" | "extract";
  pairs: readonly ConflictPair[];
};

export function isMerge(pair: ConflictPair): boolean {
  return "relativePath" in pair && pair.sourceIsDir && pair.targetIsDir;
}

export function canOverwrite(pair: ConflictPair): boolean {
  if (pair.sameFile) return false;
  return "relativePath" in pair
    ? pair.sourceIsDir === pair.targetIsDir
    : !pair.overwriteBlocked;
}

/** Pure review step. A folder Skip/Keep Both settles its whole ZIP subtree.
 * Never repeat an overwrite onto a protected item or turn Merge into Replace. */
export function stageDecision(
  pairs: readonly ConflictPair[],
  index: number,
  policy: ConflictPolicy,
  repeat: boolean,
): { next: number; decisions: PairDecision[] } {
  let next = index;
  const decisions: PairDecision[] = [];
  do {
    const pair = pairs[next];
    if (policy === "overwrite" &&
      (!canOverwrite(pair) || (next !== index && isMerge(pair)))) break;
    decisions.push({ pair, policy });
    next++;
    if ("relativePath" in pair && pair.sourceIsDir && policy !== "overwrite") {
      const prefix = `${pair.relativePath}/`;
      while (next < pairs.length) {
        const child = pairs[next];
        if (!("relativePath" in child) || !child.relativePath.startsWith(prefix)) break;
        next++;
      }
    }
    if (policy === "overwrite" && isMerge(pair)) break;
  } while (repeat && next < pairs.length);
  return { next, decisions };
}

export function archiveDecisions(decisions: PairDecision[]): ArchiveConflictDecision[] {
  return decisions.map(({ pair, policy }) => {
    if (!("relativePath" in pair)) throw new Error("Missing archive entry");
    return {
      relativePath: pair.relativePath,
      policy: policy === "overwrite" ? "replace" : policy === "autoRename" ? "keepBoth" : "skip",
    };
  });
}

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
