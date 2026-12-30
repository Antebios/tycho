import { Show, createEffect, createMemo, createSignal, on, onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type { FileEntry } from "../../../types/tauri.types";
import { computeSelectionSummary, formatStatusBarSize } from "../../utils/statusBarHelpers";
import { keybindingService } from "../../state/keybindingService";
import { COLUMN_LABELS, type ColumnLayoutController } from "../../utils/columnLayoutController";

interface VolumeSpace {
  totalBytes: number;
  freeBytes: number;
}

interface PaneFooterProps {
  /** The pane's visible entries; selection indices refer to this list. */
  entries: FileEntry[];
  listing: FileEntry[];
  selectedIndices: number[];
  path: string;
  columns?: ColumnLayoutController;
  children?: JSX.Element;
}

/** Per-pane counts, selected size, and free space (Alpha UX R9). */
export function PaneFooter(props: PaneFooterProps): JSX.Element {
  const [space, setSpace] = createSignal<VolumeSpace | null>(null);
  let request = 0;
  onCleanup(() => {
    request += 1;
  });

  createEffect(
    on(
      () => [props.path, props.listing] as const,
      ([path]) => {
        const token = ++request;
        if (!path) {
          setSpace(null);
          return;
        }
        invoke<VolumeSpace>("get_volume_space", { path })
          .then((result) => {
            if (token === request) setSpace(result);
          })
          .catch(() => {
            if (token === request) setSpace(null);
          });
      },
    ),
  );

  const summary = createMemo(() =>
    computeSelectionSummary(props.entries, props.selectedIndices),
  );

  return (
    <div class="file-list-footer">
      <span class="file-list-footer-summary">
        {summary().totalCount} item{summary().totalCount !== 1 ? "s" : ""}
        <Show when={summary().selectedCount > 0}>
          {` · ${summary().selectedCount} ${
            keybindingService.preset().cursorModel === "mark" ? "marked" : "selected"
          }`}
          <Show when={summary().selectedSize > 0}>
            {` (${formatStatusBarSize(summary().selectedSize)})`}
          </Show>
        </Show>
      </span>
      {props.children}
      <Show when={props.columns}>
        {(columns) => (
          <Show when={columns().manualWidths() || columns().tucked().length}>
            <button
              type="button"
              class="file-list-fit-columns"
              title={
                columns().manualWidths()
                  ? "Fit columns to this pane"
                  : `Tucked: ${columns().tucked().map((key) => COLUMN_LABELS[key]).join(", ")}. Use manual widths and scroll`
              }
              aria-label={
                columns().manualWidths()
                  ? "Fit columns to this pane"
                  : `${columns().tucked().length} tucked columns. Use manual widths and scroll`
              }
              onClick={() => columns().setManualWidths(!columns().manualWidths())}
            >
              {columns().manualWidths() ? "Fit" : `+${columns().tucked().length} cols`}
            </button>
          </Show>
        )}
      </Show>
      <Show when={space()}>
        {(volume) => (
          <span
            class="file-list-footer-space"
            title={`${formatStatusBarSize(volume().freeBytes)} free of ${formatStatusBarSize(volume().totalBytes)}`}
          >
            {formatStatusBarSize(volume().freeBytes)} free
          </span>
        )}
      </Show>
    </div>
  );
}
