import {
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  Show,
  type JSX,
} from "solid-js";
import type { FileEntry } from "../../../types/tauri.types";
import { settingsStore } from "../../state/settingsStore";
import {
  MAX_THUMBNAIL_SIZE,
  MIN_THUMBNAIL_SIZE,
} from "../../utils/settingsStoreHelpers";
import { findDragScrollContainer } from "../../state/fileDragState";
import {
  isThumbnailCandidate,
  thumbnailQueue,
} from "../../utils/thumbnailLoader";
import { FileIcon } from "../FileIcon";

export function thumbnailCanvasStyle(): JSX.CSSProperties {
  return { "--thumb-size": `${settingsStore.state.thumbnailSize}px` };
}

export function ThumbnailPreview(props: { entry: FileEntry; iconSize?: number }): JSX.Element {
  let ref: HTMLDivElement | undefined;
  const [visible, setVisible] = createSignal(false);
  const [dataUrl, setDataUrl] = createSignal<string | null>(null);
  const canPreview = () =>
    !props.entry.isDirectory &&
    !props.entry.isTrashed &&
    isThumbnailCandidate(props.entry.name);
  let loadedKey: string | null = null;

  onMount(() => {
    if (!canPreview() || !ref) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) setVisible(record.isIntersecting);
      },
      { root: findDragScrollContainer(ref.parentElement), rootMargin: "200px" },
    );
    observer.observe(ref);
    onCleanup(() => observer.disconnect());
  });

  createEffect(() => {
    if (!canPreview() || !visible()) return;
    const path = props.entry.path;
    const key = `${path}\u0000${props.entry.modified}\u0000${props.entry.size}`;
    if (loadedKey === key) return;
    const request = thumbnailQueue.request(path);
    let current = true;
    void request.promise.then((result) => {
      if (!current || result === null) return;
      loadedKey = key;
      setDataUrl(result.kind === "image" ? result.dataUrl : null);
    });
    onCleanup(() => {
      current = false;
      request.cancel();
    });
  });

  return (
    <div
      ref={ref}
      class="thumbnail-preview"
      classList={{
        folder: props.entry.isDirectory,
        "has-image": dataUrl() !== null,
      }}
    >
      <Show
        when={dataUrl()}
        fallback={
          <FileIcon
            name={props.entry.name}
            isDirectory={props.entry.isDirectory}
            size={props.iconSize ?? Math.round(settingsStore.state.thumbnailSize / 2)}
            class="thumbnail-preview-glyph"
          />
        }
      >
        {(url) => (
          <img
            class="thumbnail-preview-image"
            src={url()}
            alt=""
            draggable={false}
            decoding="async"
            onError={() => setDataUrl(null)}
          />
        )}
      </Show>
    </div>
  );
}

export function ThumbnailSizeControl(): JSX.Element {
  return (
    <label
      class="thumbnail-size-control"
      title="Thumbnail size"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <input
        type="range"
        aria-label="Thumbnail size"
        min={MIN_THUMBNAIL_SIZE}
        max={MAX_THUMBNAIL_SIZE}
        step={8}
        value={settingsStore.state.thumbnailSize}
        aria-valuetext={`${settingsStore.state.thumbnailSize} pixels`}
        onInput={(event) =>
          settingsStore.setThumbnailSize(Number(event.currentTarget.value))
        }
      />
    </label>
  );
}
