import { createEffect, createRoot, on, onCleanup } from "solid-js";
import { focusedCursorEntry } from "./focusedPaneSelection";
import { folderSizeStore } from "./folderSizeStore";
import { settingsStore } from "./settingsStore";

/** A selection must settle this long before its folder size is calculated. */
export const SELECTION_SETTLE_MS = 400;
/** The pointer must rest on a folder this long before its size is calculated. */
export const HOVER_DWELL_MS = 600;

const FOLDER_SELECTOR = '[data-file-directory="true"][data-file-path]';

/**
 * Starts automatic folder-size calculation per the profile's Folder sizes
 * setting: the focused pane's selected folder ("selection"), and also a
 * folder under the pointer ("hover"). Returns a disposer.
 */
export function installFolderSizeAutomation(): () => void {
  return createRoot((dispose) => {
    const mode = () => settingsStore.state.folderSizeMode;

    createEffect(
      on([mode, () => focusedCursorEntry()?.path, () => focusedCursorEntry()?.isDirectory], () => {
        if (mode() === "manual") return;
        const entry = focusedCursorEntry();
        if (!entry?.isDirectory) return;
        const timer = setTimeout(
          () => folderSizeStore.calculateAutomatically(entry.path),
          SELECTION_SETTLE_MS,
        );
        onCleanup(() => clearTimeout(timer));
      }),
    );

    createEffect(() => {
      if (mode() !== "hover") return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let hovered: string | null = null;
      const handleOver = (event: PointerEvent) => {
        const folder = (event.target as Element | null)?.closest?.(FOLDER_SELECTOR);
        const path = folder?.getAttribute("data-file-path") ?? null;
        if (path === hovered) return;
        hovered = path;
        clearTimeout(timer);
        if (path) {
          timer = setTimeout(() => folderSizeStore.calculateAutomatically(path), HOVER_DWELL_MS);
        }
      };
      document.addEventListener("pointerover", handleOver);
      onCleanup(() => {
        clearTimeout(timer);
        document.removeEventListener("pointerover", handleOver);
      });
    });

    createEffect(
      on(mode, (current) => {
        if (current === "manual") folderSizeStore.cancelAutomatic();
      }),
    );

    return dispose;
  });
}
