import { createMemo, createRoot, createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type {
  ComparedEntry,
  DirectoryComparison,
  EntryComparison,
} from "../../types/tauri.types";
import { getParentPath } from "../utils/fileListViewHelpers";
import { isTauriRuntime } from "../utils/tauri";
import { toastStore } from "./toastStore";

// Compare Folders (Alpha UX R22): one level, results shown as row marks in
// both panes until exit, navigation, or refresh.

export type ComparePane = "primary" | "secondary";

/** Matches the Rust side: case-insensitive names on Windows and macOS. */
function nameKey(name: string): string {
  const platform = typeof navigator === "undefined" ? "" : navigator.platform.toLowerCase();
  return platform.includes("win") || platform.includes("mac") ? name.toLowerCase() : name;
}

function samePath(left: string | null, right: string | null): boolean {
  const normalize = (value: string | null) => (value ?? "").replace(/\\/g, "/").replace(/\/+$/, "");
  return normalize(left) === normalize(right);
}

export interface ComparisonCounts {
  different: number;
  leftOnly: number;
  rightOnly: number;
  identical: number;
}

export function countComparison(entries: readonly ComparedEntry[]): ComparisonCounts {
  const counts: ComparisonCounts = { different: 0, leftOnly: 0, rightOnly: 0, identical: 0 };
  for (const entry of entries) counts[entry.status] += 1;
  return counts;
}

/** Names to select in each pane for Select differences. */
export function differenceNames(entries: readonly ComparedEntry[]): { left: string[]; right: string[] } {
  return {
    left: entries.filter((e) => e.status === "different" || e.status === "leftOnly").map((e) => e.name),
    right: entries.filter((e) => e.status === "different" || e.status === "rightOnly").map((e) => e.name),
  };
}

/** Files that Copy newer → (or ←) would copy: different, newer on the source side, or only there. */
export function newerNames(entries: readonly ComparedEntry[], from: "left" | "right"): string[] {
  const only: EntryComparison = from === "left" ? "leftOnly" : "rightOnly";
  return entries
    .filter((entry) => !entry.isDirectory)
    .filter((entry) => entry.status === only || (entry.status === "different" && entry.newer === from))
    .map((entry) => entry.name);
}

const [result, setResult] = createSignal<DirectoryComparison | null>(null);
const [running, setRunning] = createSignal(false);
const [contentCompare, setContentCompare] = createSignal(false);
const [hideIdentical, setHideIdentical] = createSignal(false);
const [summaryOpen, setSummaryOpen] = createSignal(false);
let activeComparison: string | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

/** How long a burst of folder reloads settles before the comparison re-runs. */
const REFRESH_DELAY_MS = 250;

function cancelRefresh(): void {
  if (refreshTimer !== undefined) clearTimeout(refreshTimer);
  refreshTimer = undefined;
}

function cancelActive(): void {
  if (activeComparison) void invoke("cancel_directory_comparison", { comparisonId: activeComparison });
  activeComparison = null;
}

/**
 * Runs one comparison. A quiet run refreshes results already on screen: the
 * old marks stay until the new ones arrive, and the summary is left as it is.
 */
async function run(leftPath: string, rightPath: string, content: boolean, quiet: boolean, current?: () => boolean) {
  cancelRefresh();
  cancelActive();
  const comparisonId = crypto.randomUUID();
  activeComparison = comparisonId;
  if (!quiet) {
    setContentCompare(content);
    setRunning(true);
    // Open at once so a slow comparison shows progress and can be cancelled.
    setSummaryOpen(true);
  }
  try {
    const comparison = await invoke<DirectoryComparison>("compare_directories", {
      request: { comparisonId, leftPath, rightPath, content },
    });
    if (activeComparison !== comparisonId) return;
    if (current && !current()) {
      setSummaryOpen(false);
      return;
    }
    setResult(comparison);
    if (quiet) return;
    setSummaryOpen(true);
    if (comparison.truncated) {
      toastStore.show({
        message: "Only the first 50,000 items on each side were compared.",
        variant: "warning",
      });
    }
    return comparison;
  } catch (error) {
    if (activeComparison !== comparisonId) return;
    toastStore.show({ message: error instanceof Error ? error.message : String(error), variant: "error" });
    if (quiet) {
      // Results that could not be refreshed no longer describe the folders.
      setResult(null);
      setSummaryOpen(false);
    } else if (!result()) {
      setSummaryOpen(false);
    }
  } finally {
    if (activeComparison === comparisonId) {
      activeComparison = null;
      setRunning(false);
    }
  }
}

const byName = createRoot(() =>
  createMemo(() => {
    const current = result();
    return new Map((current?.entries ?? []).map((entry) => [nameKey(entry.name), entry]));
  }),
);

export const folderComparisonStore = {
  result,
  running,
  contentCompare,
  hideIdentical,
  summaryOpen,
  setSummaryOpen,
  setHideIdentical,

  counts: () => countComparison(result()?.entries ?? []),

  /** The mark for an entry, only for top-level rows of the compared folders. */
  statusFor(pane: ComparePane, path: string, name: string): EntryComparison | undefined {
    const current = result();
    if (!current) return undefined;
    const folder = pane === "primary" ? current.leftPath : current.rightPath;
    if (!samePath(getParentPath(path), folder)) return undefined;
    const entry = byName().get(nameKey(name));
    if (!entry) return undefined;
    // An entry only on one side never appears in the other pane anyway.
    return entry.status;
  },

  async compare(leftPath: string, rightPath: string, content = contentCompare(), current?: () => boolean) {
    if (!isTauriRuntime()) {
      toastStore.show({ message: "Compare Folders is available in the desktop app.", variant: "warning" });
      return;
    }
    return run(leftPath, rightPath, content, false, current);
  },

  /**
   * Either compared folder reloaded, for example after Copy newer or an
   * external change. Re-runs quietly once the reloads settle, so the marks
   * never describe files that have changed.
   */
  listingsChanged(): void {
    if (!result() || running()) return;
    cancelRefresh();
    refreshTimer = setTimeout(() => {
      refreshTimer = undefined;
      const current = result();
      if (current && !running()) void run(current.leftPath, current.rightPath, contentCompare(), true);
    }, REFRESH_DELAY_MS);
  },

  /** Re-runs the comparison with or without content checks. */
  setContentCompare(content: boolean): void {
    const current = result();
    setContentCompare(content);
    if (current) void folderComparisonStore.compare(current.leftPath, current.rightPath, content);
  },

  /** Clears results unless they still describe these two folders. */
  keepIfCurrent(leftPath: string | null, rightPath: string | null): void {
    const current = result();
    if (current && (!samePath(current.leftPath, leftPath) || !samePath(current.rightPath, rightPath))) {
      folderComparisonStore.clear();
    }
  },

  clear(): void {
    cancelRefresh();
    cancelActive();
    setRunning(false);
    setResult(null);
    setHideIdentical(false);
    setSummaryOpen(false);
  },
};
