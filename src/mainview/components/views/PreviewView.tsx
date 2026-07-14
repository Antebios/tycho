import { JSX, Show, createMemo, createResource } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { fileListStore, filteredAndSortedEntries } from "../../state/fileListStore";
import { isTauriRuntime } from "../../utils/tauri";
import type { FilePreview } from "../../../types/tauri.types";

/**
 * Side-panel "Preview" module: shows a live preview (image or text) of the
 * primary pane's currently selected file. Backed by the `read_file_preview`
 * Tauri command, which returns inline content/base64 data rather than
 * relying on the asset protocol, so no extra capability scope is required.
 */
export function PreviewView(): JSX.Element {
  const selectedEntry = createMemo(() => {
    const index = fileListStore.selectedIndex;
    if (index === null) return null;
    return filteredAndSortedEntries()[index] ?? null;
  });

  const [preview] = createResource(
    () => (isTauriRuntime() ? selectedEntry()?.path : undefined),
    async (path: string) => {
      return invoke<FilePreview>("read_file_preview", { path });
    },
  );

  return (
    <div class="preview-panel">
      <Show
        when={isTauriRuntime()}
        fallback={
          <div class="panel-placeholder">
            <div class="panel-placeholder-text">
              Preview is only available in the desktop app.
            </div>
          </div>
        }
      >
        <Show
          when={selectedEntry()}
          fallback={
            <div class="panel-placeholder">
              <div class="panel-placeholder-text">
                Select a file to preview it here.
              </div>
            </div>
          }
        >
          {(entry) => (
            <Show
              when={!entry().isDirectory}
              fallback={
                <div class="panel-placeholder">
                  <div class="panel-placeholder-text">
                    Directories don't have a preview.
                  </div>
                </div>
              }
            >
              <div class="preview-header">
                <span class="preview-name" title={entry().path}>
                  {entry().name}
                </span>
              </div>
              <Show when={preview.loading}>
                <div class="panel-placeholder">
                  <div class="panel-placeholder-text">Loading preview…</div>
                </div>
              </Show>
              <Show when={preview.error}>
                <div class="panel-placeholder">
                  <div class="panel-placeholder-text">
                    Couldn't load preview: {String(preview.error)}
                  </div>
                </div>
              </Show>
              <Show when={!preview.loading && !preview.error && preview()}>
                {(result) => (
                  <>
                    <Show when={result().kind === "image"}>
                      <div class="preview-image-wrap">
                        <img
                          class="preview-image"
                          src={(result() as { kind: "image"; dataUrl: string }).dataUrl}
                          alt={entry().name}
                        />
                      </div>
                    </Show>
                    <Show when={result().kind === "text"}>
                      <pre class="preview-text">
                        {(result() as { kind: "text"; content: string }).content}
                      </pre>
                      <Show
                        when={
                          (result() as { kind: "text"; truncated: boolean })
                            .truncated
                        }
                      >
                        <div class="preview-truncated-note">
                          Preview truncated to the first 64 KB.
                        </div>
                      </Show>
                    </Show>
                    <Show when={result().kind === "unsupported"}>
                      <div class="panel-placeholder">
                        <div class="panel-placeholder-text">
                          {
                            (result() as { kind: "unsupported"; reason: string })
                              .reason
                          }
                        </div>
                      </div>
                    </Show>
                  </>
                )}
              </Show>
            </Show>
          )}
        </Show>
      </Show>
    </div>
  );
}
