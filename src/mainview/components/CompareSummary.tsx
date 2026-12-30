import { Show, onCleanup, onMount, type JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { commandRegistry } from "../state/commandRegistry";
import {
  differenceNames,
  folderComparisonStore,
  newerNames,
} from "../state/folderComparisonStore";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import { ProductIcon } from "./ProductIcon";

const WIDTH = 300;

/**
 * Compare Folders summary (Alpha UX R22, render 06 `compare`): counts with
 * the row-mark legend, options, and the actions that act on the results.
 * Nothing is copied until the user chooses an action.
 */
export function CompareSummary(props: {
  anchor: () => HTMLElement | undefined;
  orientation: "vertical" | "horizontal";
}): JSX.Element {
  let panelRef: HTMLDivElement | undefined;
  const close = () => folderComparisonStore.setSummaryOpen(false);

  onMount(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!panelRef?.contains(target) && !target.closest('[data-command="panes.compareFolders"]')) close();
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    onCleanup(() => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
    });
  });

  const position = (): JSX.CSSProperties => {
    const anchor = props.anchor()?.getBoundingClientRect();
    if (!anchor) return { left: "50%" };
    const vertical = props.orientation === "vertical";
    const left = vertical ? anchor.left - WIDTH - 6 : anchor.left - 8;
    const top = vertical ? anchor.top - 8 : anchor.bottom + 6;
    return {
      left: `clamp(4px, ${left}px, 100vw - ${WIDTH + 4}px)`,
      "--compare-top": `clamp(4px, ${top}px, 100vh - 380px)`,
    };
  };

  const counts = () => folderComparisonStore.counts();
  const entries = () => folderComparisonStore.result()?.entries ?? [];
  const pane = () => paneCommandHandlers.handlers();
  const row = (dot: string, label: string, count: number) => (
    <li class="compare-summary-count">
      <span class="compare-summary-dot" style={{ background: dot }} />
      <span>{label}</span>
      <span class="compare-summary-number">{count}</span>
    </li>
  );

  return (
    <Portal>
      <div
        ref={panelRef}
        class="compare-summary"
        role="dialog"
        aria-label="Compare Folders"
        style={{ ...position(), width: `${WIDTH}px` }}
      >
        <header class="compare-summary-header">
          <span>Compare Folders</span>
          <button
            type="button"
            class="compare-summary-close"
            aria-label="Close summary"
            title="Close summary and keep comparison marks"
            onClick={close}
          >
            <ProductIcon icon="close" size={14} />
          </button>
        </header>
        <Show
          when={!folderComparisonStore.running()}
          fallback={
            <p class="compare-summary-note compare-summary-running" role="status">
              Comparing…
              <button type="button" class="settings-dialog-secondary-button" onClick={() => folderComparisonStore.clear()}>
                Cancel
              </button>
            </p>
          }
        >
          <ul class="compare-summary-counts">
            {row(
              "var(--dpu-yellow)",
              folderComparisonStore.contentCompare() ? "Different (size or content)" : "Different (size or date)",
              counts().different,
            )}
            {row("var(--dpu-accent)", "Only on the left", counts().leftOnly)}
            {row("var(--dpu-green)", "Only on the right", counts().rightOnly)}
            <li class="compare-summary-count is-muted">
              <span class="compare-summary-dot" />
              <span>Identical</span>
              <span class="compare-summary-number">{counts().identical}</span>
            </li>
          </ul>
        </Show>
        <label class="compare-summary-option is-fixed">
          <input type="checkbox" checked disabled />
          Compare by name, size, and date
        </label>
        <label class="compare-summary-option">
          <input
            type="checkbox"
            checked={folderComparisonStore.contentCompare()}
            onChange={(event) => folderComparisonStore.setContentCompare(event.currentTarget.checked)}
          />
          Also compare content (slower)
        </label>
        <label class="compare-summary-option">
          <input
            type="checkbox"
            checked={folderComparisonStore.hideIdentical()}
            onChange={(event) => folderComparisonStore.setHideIdentical(event.currentTarget.checked)}
          />
          Hide identical items
        </label>
        <div class="compare-summary-actions">
          <button
            type="button"
            class="settings-dialog-secondary-button"
            disabled={newerNames(entries(), "left").length === 0}
            onClick={() => pane()?.transferBetweenPanes("copy", "forward", newerNames(entries(), "left"))}
          >
            Copy newer {props.orientation === "vertical" ? "→" : "↓"}
          </button>
          <button
            type="button"
            class="settings-dialog-secondary-button"
            disabled={newerNames(entries(), "right").length === 0}
            onClick={() => pane()?.transferBetweenPanes("copy", "back", newerNames(entries(), "right"))}
          >
            Copy newer {props.orientation === "vertical" ? "←" : "↑"}
          </button>
          <button
            type="button"
            class="settings-dialog-secondary-button"
            disabled={counts().different + counts().leftOnly + counts().rightOnly === 0}
            onClick={() => {
              const names = differenceNames(entries());
              pane()?.selectNamesInPanes(names.left, names.right);
            }}
          >
            Select differences
          </button>
          <Show when={!folderComparisonStore.running()}>
            <button
              type="button"
              class="settings-dialog-secondary-button"
              onClick={() => commandRegistry.execute("panes.exitComparison")}
            >
              Exit comparison
            </button>
          </Show>
        </div>
        <Show when={folderComparisonStore.result()?.truncated}>
          <p class="compare-summary-note">Only the first 50,000 items on each side were compared.</p>
        </Show>
        <p class="compare-summary-note">
          Results are marks in both panes; nothing is copied until you act. Folders are compared one
          level deep. Synchronize waits for the MVP4 File Operation Queue.
        </p>
      </div>
    </Portal>
  );
}
