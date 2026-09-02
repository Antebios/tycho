import type { FileEntry } from "../../types/tauri.types";
import { validateLeafName } from "./fileListViewHelpers";

export type BatchRenameCase = "preserve" | "upper" | "lower" | "title";
export type BatchRenameNumberPosition = "prefix" | "suffix";

export interface BatchRenameOptions {
  find: string;
  replace: string;
  useRegex: boolean;
  caseTransform: BatchRenameCase;
  numbering: {
    enabled: boolean;
    start: number;
    padding: number;
    position: BatchRenameNumberPosition;
    separator: string;
  };
}

export interface BatchRenamePreviewItem {
  entry: FileEntry;
  nextName: string;
}

export interface BatchRenamePlan {
  items: BatchRenamePreviewItem[];
  errors: string[];
  hasChanges: boolean;
}

export const DEFAULT_BATCH_RENAME_OPTIONS: BatchRenameOptions = {
  find: "",
  replace: "",
  useRegex: false,
  caseTransform: "preserve",
  numbering: {
    enabled: false,
    start: 1,
    padding: 0,
    position: "suffix",
    separator: "",
  },
};

function toTitleCase(value: string): string {
  return value.replace(
    /\S+/g,
    (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
  );
}

function applyCaseTransform(value: string, transform: BatchRenameCase): string {
  switch (transform) {
    case "upper":
      return value.toUpperCase();
    case "lower":
      return value.toLowerCase();
    case "title":
      return toTitleCase(value);
    default:
      return value;
  }
}

function normalizeNumber(
  value: number,
  fallback: number,
  minimum: number,
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(minimum, Math.floor(value));
}

/**
 * Computes names only. The caller is responsible for execution, keeping all
 * filesystem mutations on the existing typed rename IPC boundary.
 */
export function createBatchRenamePlan(
  entries: readonly FileEntry[],
  siblingEntries: readonly FileEntry[],
  options: BatchRenameOptions,
): BatchRenamePlan {
  const errors: string[] = [];
  let matcher: RegExp | null = null;

  if (options.useRegex && options.find) {
    try {
      matcher = new RegExp(options.find, "g");
    } catch {
      return {
        items: [],
        errors: ["The regular expression is invalid."],
        hasChanges: false,
      };
    }
  }

  const start = normalizeNumber(options.numbering.start, 1, 0);
  const padding = normalizeNumber(options.numbering.padding, 0, 0);
  const selectedPaths = new Set(entries.map((entry) => entry.path));
  const selectedNames = new Set(
    entries.map((entry) => entry.name.toLocaleLowerCase()),
  );
  const occupiedNames = new Set(
    siblingEntries
      .filter((entry) => !selectedPaths.has(entry.path))
      .map((entry) => entry.name.toLocaleLowerCase()),
  );

  const items = entries.map((entry, index) => {
    let nextName = entry.name;
    if (options.find) {
      if (matcher) {
        matcher.lastIndex = 0;
        nextName = nextName.replace(matcher, options.replace);
      } else {
        nextName = nextName.replace(options.find, options.replace);
      }
    }
    nextName = applyCaseTransform(nextName, options.caseTransform);
    if (options.numbering.enabled) {
      const number = String(start + index).padStart(padding, "0");
      nextName =
        options.numbering.position === "prefix"
          ? `${number}${options.numbering.separator}${nextName}`
          : `${nextName}${options.numbering.separator}${number}`;
    }
    return { entry, nextName };
  });

  const targets = new Map<string, BatchRenamePreviewItem[]>();
  for (const item of items) {
    const validation = validateLeafName(item.nextName);
    if (!validation.ok) {
      errors.push(`“${item.entry.name}”: ${validation.message}`);
      continue;
    }
    const normalizedName = validation.name.toLocaleLowerCase();
    const duplicates = targets.get(normalizedName) ?? [];
    duplicates.push(item);
    targets.set(normalizedName, duplicates);
    if (occupiedNames.has(normalizedName)) {
      errors.push(`“${validation.name}” already exists in this folder.`);
    }
    if (
      normalizedName !== item.entry.name.toLocaleLowerCase() &&
      selectedNames.has(normalizedName)
    ) {
      errors.push(
        `“${validation.name}” is currently used by another selected item.`,
      );
    }
  }

  for (const [name, duplicateItems] of targets) {
    if (duplicateItems.length > 1) {
      errors.push(
        `“${duplicateItems[0]?.nextName ?? name}” is produced more than once.`,
      );
    }
  }

  return {
    items,
    errors: [...new Set(errors)],
    hasChanges: items.some((item) => item.nextName !== item.entry.name),
  };
}
