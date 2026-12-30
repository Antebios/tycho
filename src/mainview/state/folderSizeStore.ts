import { createStore } from "solid-js/store";
import { invoke } from "@tauri-apps/api/core";
import type { FolderSummary } from "../../types/tauri.types";
import { formatSize } from "../utils/formatters";
import { isTauriRuntime } from "../utils/tauri";

/**
 * Folder sizes calculated on demand for the Size column (Alpha UX R17).
 * Uses the cancellable recursive `compute_path_metadata` command, at most two
 * at a time. Results are session snapshots keyed by path; recalculating a
 * folder replaces its value.
 */
const MAX_CONCURRENT = 2;

const [state, setState] = createStore<{
  sizes: Record<string, number>;
  pending: Record<string, boolean>;
}>({ sizes: {}, pending: {} });

const queue: string[] = [];
const active = new Map<string, string>();
/** Paths queued by automatic calculation; a later manual request removes them. */
const automatic = new Set<string>();
let requestCounter = 0;

async function run(path: string) {
  const requestId = `folder-size-${requestCounter++}`;
  active.set(path, requestId);
  try {
    const summary = await invoke<FolderSummary>("compute_path_metadata", { path, requestId });
    if (!summary.cancelled) setState("sizes", path, summary.totalSize);
  } catch {
    // Best effort: the cell keeps its previous value and can be recalculated.
  } finally {
    active.delete(path);
    automatic.delete(path);
    setState("pending", path, false);
    pump();
  }
}

function pump() {
  while (active.size < MAX_CONCURRENT && queue.length > 0) {
    void run(queue.shift()!);
  }
}

export const folderSizeStore = {
  state,

  /** Queues `paths` for calculation, skipping ones already pending. */
  calculate(paths: readonly string[]) {
    if (!isTauriRuntime()) return;
    for (const path of paths) {
      automatic.delete(path);
      if (state.pending[path]) continue;
      setState("pending", path, true);
      queue.push(path);
    }
    pump();
  },

  /**
   * Calculates one folder automatically (selection or hover), but only when
   * its size is unknown. Any earlier automatic request is cancelled first;
   * manual requests are never cancelled here.
   */
  calculateAutomatically(path: string) {
    if (!isTauriRuntime() || path.startsWith("tycho:")) return;
    folderSizeStore.cancelAutomatic(path);
    if (state.sizes[path] !== undefined || state.pending[path]) return;
    automatic.add(path);
    setState("pending", path, true);
    queue.push(path);
    pump();
  },

  /** Cancels automatic requests, except for `keep`. */
  cancelAutomatic(keep?: string) {
    const targets = [...automatic].filter((path) => path !== keep);
    for (const path of targets) automatic.delete(path);
    if (targets.length > 0) folderSizeStore.cancel(targets);
  },

  /** Stops queued and running calculations for `paths`, or all when omitted. */
  cancel(paths?: readonly string[]) {
    const targets = new Set(paths ?? [...queue, ...active.keys()]);
    for (let index = queue.length - 1; index >= 0; index -= 1) {
      if (targets.has(queue[index])) {
        setState("pending", queue[index], false);
        queue.splice(index, 1);
      }
    }
    for (const [path, requestId] of active) {
      if (targets.has(path)) void invoke("cancel_path_metadata", { requestId });
    }
  },

  /** Size column text for a folder: its calculated size, "…" while pending, else "—". */
  label(path: string): string {
    if (state.pending[path]) return "…";
    const size = state.sizes[path];
    return size === undefined ? "—" : formatSize(size);
  },

  /** Calculated size in bytes, if known. */
  size(path: string): number | undefined {
    return state.sizes[path];
  },
};
