import {
  JSX,
  Show,
  createMemo,
  createSignal,
  createEffect,
  onCleanup,
} from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { focusedCursorEntry } from "../../state/focusedPaneSelection";
import { isTauriRuntime } from "../../utils/tauri";
import type { FileEntry, FilePreview } from "../../../types/tauri.types";

/**
 * Side-panel "Preview" module: shows a live preview (image, text, markdown,
 * or basic audio/video playback) of the focused pane's currently selected
 * file. Backed by the `read_file_preview` Tauri command, which returns
 * inline content/base64 data rather than relying on the asset protocol, so
 * no extra capability scope is required.
 */
export function PreviewView(): JSX.Element {
  const entry = createMemo(focusedCursorEntry);
  return <BoundedPreview entry={entry()} />;
}

/** Independent reader per preview surface. A change invalidates both a
 * pending debounce and an in-flight native read, including A → B → A. */
export function BoundedPreview(props: {
  entry: Pick<FileEntry, "name" | "path" | "isDirectory"> | null;
}): JSX.Element {
  const selectedEntry = () => props.entry;

  // Debounce which path actually gets fetched. Selection can change several
  // times in quick succession without the user settling on any one of them
  // — most notably hover type-ahead (typeAheadState.ts) cycling through a
  // match for each buffered character — and previously every one of those
  // transient selections fired a full read_file_preview IPC round trip
  // (disk read + base64 encode + DOMPurify/marked parsing on the main
  // thread). If one of those transient matches happened to be a large
  // file, that alone was enough to make the whole app feel like it had
  // frozen. Only fetch once the selection has been stable for a short
  // beat.
  const PREVIEW_DEBOUNCE_MS = 150;
  const [preview, setPreview] = createSignal<FilePreview>();
  createEffect(() => {
    const entry = selectedEntry();
    setPreview(undefined);
    if (!isTauriRuntime() || !entry || entry.isDirectory) return;
    const path = entry.path;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await invoke<FilePreview>("read_file_preview", { path });
        if (active) setPreview(result);
      } catch (error) {
        if (!active) return;
        const reason = /not found|no such file|missing|cannot find/i.test(String(error))
          ? "File is missing."
          : `Couldn't load preview: ${String(error)}`;
        setPreview({ kind: "unsupported", reason });
      }
    }, PREVIEW_DEBOUNCE_MS);
    onCleanup(() => {
      active = false;
      clearTimeout(timer);
    });
  });

  // Rendered synchronously from the already-fetched markdown content — no
  // extra IPC round trip. Sanitized with DOMPurify since this renders
  // arbitrary local file content as HTML.
  const renderedMarkdown = (content: string) =>
    DOMPurify.sanitize(marked.parse(content, { async: false }) as string);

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
                <div class="panel-placeholder" role="status">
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
              <Show when={!preview()}>
                <div class="panel-placeholder" role="status">
                  <div class="panel-placeholder-text">Loading preview…</div>
                </div>
              </Show>
              <Show when={preview()}>
                {(result) => (
                  <>
                    <Show when={result().kind === "image"}>
                      <div class="preview-image-wrap">
                        <img
                          class="preview-image"
                          src={
                            (result() as { kind: "image"; dataUrl: string })
                              .dataUrl
                          }
                          alt={entry().name}
                        />
                      </div>
                    </Show>
                    <Show when={result().kind === "text"}>
                      <pre class="preview-text">
                        {
                          (result() as { kind: "text"; content: string })
                            .content
                        }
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
                    <Show when={result().kind === "markdown"}>
                      <div
                        class="preview-markdown"
                        // eslint-disable-next-line solid/no-innerhtml -- content is DOMPurify-sanitized above
                        innerHTML={renderedMarkdown(
                          (result() as { kind: "markdown"; content: string })
                            .content,
                        )}
                      />
                      <Show
                        when={
                          (result() as { kind: "markdown"; truncated: boolean })
                            .truncated
                        }
                      >
                        <div class="preview-truncated-note">
                          Preview truncated to the first 64 KB.
                        </div>
                      </Show>
                    </Show>
                    <Show when={result().kind === "media"}>
                      {(() => {
                        const media = result() as {
                          kind: "media";
                          dataUrl: string;
                          mediaKind: "audio" | "video";
                        };
                        return (
                          <div class="preview-media-wrap">
                            <Show when={media.mediaKind === "video"}>
                              <video
                                class="preview-video"
                                src={media.dataUrl}
                                controls
                              />
                            </Show>
                            <Show when={media.mediaKind === "audio"}>
                              <audio
                                class="preview-audio"
                                src={media.dataUrl}
                                controls
                              />
                            </Show>
                          </div>
                        );
                      })()}
                    </Show>
                    <Show when={result().kind === "unsupported"}>
                      <div class="panel-placeholder" role="status">
                        <div class="panel-placeholder-text">
                          {
                            (
                              result() as {
                                kind: "unsupported";
                                reason: string;
                              }
                            ).reason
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
