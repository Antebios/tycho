import { JSX, Show, createMemo, createSignal, onCleanup } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  fileListStore,
  filteredAndSortedEntries,
} from "../../state/fileListStore";
import { isTauriRuntime } from "../../utils/tauri";
import { formatSize } from "../../utils/formatters";
import { formatEntryDate as formatModified } from "../../state/dateDisplay";
import type { FolderSummary } from "../../../types/tauri.types";

/**
 * Side-panel "Details" module (§6 Metadata Panel): shows path, size,
 * timestamps, and read-only attribute for the primary pane's current
 * selection. Folder sizes are computed on-demand (recursive walk can be
 * slow on large trees) via the cancellable `compute_path_metadata`
 * backend command, mirroring the pattern already used by `PreviewView`.
 */
export function DetailsView(): JSX.Element {
  const selectedEntries = createMemo(() => {
    const entries = filteredAndSortedEntries();
    return fileListStore.selectedIndices
      .map((index) => entries[index])
      .filter((entry): entry is (typeof entries)[number] => entry != null);
  });

  // Per-path folder-size computation state, keyed by path, so switching
  // selection doesn't lose an in-flight/completed calculation and multiple
  // folders in a multi-select can each be calculated independently.
  const [summaries, setSummaries] = createSignal<Record<string, FolderSummary>>(
    {},
  );
  const [pending, setPending] = createSignal<Record<string, boolean>>({});
  let requestCounter = 0;
  const activeRequestIds = new Map<string, string>();

  async function calculateSize(path: string) {
    if (!isTauriRuntime()) return;
    const requestId = `details-${path}-${requestCounter++}`;
    activeRequestIds.set(path, requestId);
    setPending((prev) => ({ ...prev, [path]: true }));
    try {
      const summary = await invoke<FolderSummary>("compute_path_metadata", {
        path,
        requestId,
      });
      setSummaries((prev) => ({ ...prev, [path]: summary }));
    } catch {
      // Best-effort: leave no summary on failure; user can retry.
    } finally {
      setPending((prev) => ({ ...prev, [path]: false }));
      activeRequestIds.delete(path);
    }
  }

  function cancelSize(path: string) {
    const requestId = activeRequestIds.get(path);
    if (!requestId || !isTauriRuntime()) return;
    void invoke("cancel_path_metadata", { requestId });
  }

  onCleanup(() => {
    for (const [path, requestId] of activeRequestIds) {
      void invoke("cancel_path_metadata", { requestId });
      activeRequestIds.delete(path);
    }
  });

  const multiSelectStats = createMemo(() => {
    const entries = selectedEntries();
    const fileCount = entries.filter((e) => !e.isDirectory).length;
    const dirCount = entries.filter((e) => e.isDirectory).length;
    const knownSize = entries.reduce((sum, entry) => {
      if (!entry.isDirectory) return sum + entry.size;
      const summary = summaries()[entry.path];
      return sum + (summary ? summary.totalSize : 0);
    }, 0);
    const allFoldersCalculated = entries
      .filter((e) => e.isDirectory)
      .every((e) => summaries()[e.path] != null);
    return { fileCount, dirCount, knownSize, allFoldersCalculated };
  });

  return (
    <div class="details-panel">
      <Show
        when={isTauriRuntime()}
        fallback={
          <div class="panel-placeholder">
            <div class="panel-placeholder-text">
              Details are only available in the desktop app.
            </div>
          </div>
        }
      >
        <Show
          when={selectedEntries().length > 0}
          fallback={
            <div class="panel-placeholder">
              <div class="panel-placeholder-text">
                Select a file or folder to see its details here.
              </div>
            </div>
          }
        >
          <Show
            when={selectedEntries().length === 1}
            fallback={
              <div class="details-panel-content">
                <h3 class="details-panel-title">
                  {selectedEntries().length} items selected
                </h3>
                <dl class="details-panel-fields">
                  <dt>Files</dt>
                  <dd>{multiSelectStats().fileCount}</dd>
                  <dt>Folders</dt>
                  <dd>{multiSelectStats().dirCount}</dd>
                  <dt>Total size</dt>
                  <dd>
                    {formatSize(multiSelectStats().knownSize)}
                    <Show when={!multiSelectStats().allFoldersCalculated}>
                      {" "}
                      (partial — some folder sizes not yet calculated)
                    </Show>
                  </dd>
                </dl>
                <Show when={multiSelectStats().dirCount > 0}>
                  <button
                    type="button"
                    class="details-panel-calc-btn"
                    onClick={() => {
                      for (const entry of selectedEntries()) {
                        if (entry.isDirectory && !summaries()[entry.path]) {
                          void calculateSize(entry.path);
                        }
                      }
                    }}
                  >
                    Calculate Folder Sizes
                  </button>
                </Show>
              </div>
            }
          >
            {(() => {
              const entry = () => selectedEntries()[0];
              return (
                <div class="details-panel-content">
                  <h3 class="details-panel-title" title={entry().path}>
                    {entry().name}
                  </h3>
                  <dl class="details-panel-fields">
                    <dt>Path</dt>
                    <dd class="details-panel-path" title={entry().path}>
                      {entry().path}
                    </dd>
                    <dt>Type</dt>
                    <dd>{entry().isDirectory ? "Folder" : "File"}</dd>
                    <dt>Size</dt>
                    <dd>
                      <Show
                        when={!entry().isDirectory}
                        fallback={
                          <Show
                            when={summaries()[entry().path]}
                            fallback={
                              <Show
                                when={pending()[entry().path]}
                                fallback={
                                  <button
                                    type="button"
                                    class="details-panel-calc-btn"
                                    onClick={() =>
                                      void calculateSize(entry().path)
                                    }
                                  >
                                    Calculate Size
                                  </button>
                                }
                              >
                                <span class="details-panel-calculating">
                                  Calculating…
                                  <button
                                    type="button"
                                    class="details-panel-cancel-btn"
                                    onClick={() => cancelSize(entry().path)}
                                  >
                                    Cancel
                                  </button>
                                </span>
                              </Show>
                            }
                          >
                            {(summary) => (
                              <>
                                {formatSize(summary().totalSize)}
                                <Show when={summary().cancelled}>
                                  {" "}
                                  (cancelled — partial result)
                                </Show>
                              </>
                            )}
                          </Show>
                        }
                      >
                        {formatSize(entry().size)}
                      </Show>
                    </dd>
                    <Show when={entry().isDirectory && summaries()[entry().path]}>
                      <dt>Contents</dt>
                      <dd>
                        {summaries()[entry().path]!.fileCount} files,{" "}
                        {summaries()[entry().path]!.dirCount} folders
                      </dd>
                    </Show>
                    <dt>Created</dt>
                    <dd>{formatModified(entry().created)}</dd>
                    <dt>Modified</dt>
                    <dd>{formatModified(entry().modified)}</dd>
                    <dt>Accessed</dt>
                    <dd>{formatModified(entry().accessed)}</dd>
                    <dt>Attributes</dt>
                    <dd>{entry().attributes ?? (entry().readonly ? "Read-only" : "—")}</dd>
                  </dl>
                </div>
              );
            })()}
          </Show>
        </Show>
      </Show>
    </div>
  );
}
