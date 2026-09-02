// Pure, framework-free logic for MVP2 Phase 5's segmented Status Bar
// (§13): computing the "focused pane" selection summary and sort/view
// labels from a FileListController-shaped state. Kept dependency-free so
// it can be unit tested directly in Vitest.

import type { FileEntry } from "../../types/tauri.types";
import type { SortBy } from "../state/fileListStore";

export interface SelectionSummary {
  selectedCount: number;
  totalCount: number;
  selectedSize: number;
}

/** Computes the selection summary (count + total size of selected files) for a pane. */
export function computeSelectionSummary(
  entries: FileEntry[],
  selectedIndices: number[],
): SelectionSummary {
  let selectedSize = 0;
  for (const index of selectedIndices) {
    const entry = entries[index];
    if (entry && !entry.isDirectory) {
      selectedSize += entry.size;
    }
  }
  return {
    selectedCount: selectedIndices.length,
    totalCount: entries.length,
    selectedSize,
  };
}

const SORT_BY_LABELS: Record<SortBy, string> = {
  name: "Name",
  modified: "Modified",
  size: "Size",
  type: "Type",
  created: "Created",
  accessed: "Accessed",
  attributes: "Attributes",
};

/** Human-readable label for the current sort order, e.g. "Name ↑". */
export function formatSortLabel(sortBy: SortBy, sortAsc: boolean): string {
  return `${SORT_BY_LABELS[sortBy]} ${sortAsc ? "\u2191" : "\u2193"}`;
}

/** Formats a byte count using the same units convention as the file list. */
export function formatStatusBarSize(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const precision = unitIndex === 0 ? 0 : 1;
  return `${value.toFixed(precision)} ${units[unitIndex]}`;
}
