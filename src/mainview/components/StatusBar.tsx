import { JSX, Show, createMemo } from "solid-js";
import {
  activeFileListPresentation,
  fileListStore,
} from "../state/fileListStore";
import { paneStore } from "../state/paneStore";
import { directoryTabsStore } from "../state/directoryTabsStore";
import { settingsStore } from "../state/settingsStore";
import { toastStore } from "../state/toastStore";
import { typeAheadState } from "../state/typeAheadState";
import { workspaceStore } from "../state/workspaceStore";
import {
  computeSelectionSummary,
  formatSortLabel,
  formatStatusBarSize,
} from "../utils/statusBarHelpers";
import { ProductIcon } from "./ProductIcon";

function isSecondaryFocused(): boolean {
  return (
    paneStore.state.orientation !== "single" &&
    paneStore.state.focusedPane === "secondary"
  );
}

/**
 * Segmented status bar (§13). Global segments (activity, profile) are on by
 * default; the focused-pane selection and sort/view segments are optional
 * because each pane footer shows its own counts and free space (Alpha UX
 * R9). Git status awaits the MVP3 Git plugin.
 */
export function StatusBar(): JSX.Element {
  const focusedListState = () =>
    isSecondaryFocused() ? paneStore.getSecondaryController().state : fileListStore;

  const selectionSummary = createMemo(() => {
    const state = focusedListState();
    return computeSelectionSummary(state.entries, state.selectedIndices);
  });

  const sortLabel = createMemo(() => {
    const presentation = isSecondaryFocused()
      ? paneStore.getSecondaryController().activePresentation()
      : activeFileListPresentation();
    return formatSortLabel(presentation.sortBy, presentation.sortAsc);
  });

  const viewModeLabel = createMemo(() => {
    const tabs = isSecondaryFocused()
      ? paneStore.getSecondaryTabs()
      : directoryTabsStore;
    const mode = tabs.getActiveViewMode();
    return mode.charAt(0).toUpperCase() + mode.slice(1);
  });

  const activeToastCount = () => toastStore.toasts().length;

  const segments = () => settingsStore.state.statusBarSegments;

  return (
    <footer class="status-bar">
      <Show when={typeAheadState.state.buffer !== ""}>
        <div
          class="status-item status-item-type-ahead"
          classList={{ "is-no-match": !typeAheadState.state.matched }}
          title={
            typeAheadState.state.matched
              ? "Type-ahead find (current directory only)"
              : "Type-ahead find: no match in current directory"
          }
        >
          <ProductIcon icon="search" class="status-item-icon" />
          <span class="status-item-value">
            Find: "{typeAheadState.state.buffer}"
            <Show when={!typeAheadState.state.matched}> (no match)</Show>
          </span>
        </div>
      </Show>

      <Show when={segments().selection}>
        <div class="status-item">
          <ProductIcon icon="checklist" class="status-item-icon" />
          <span class="status-item-value">
            <Show
              when={selectionSummary().selectedCount > 0}
              fallback={`${selectionSummary().totalCount} item${
                selectionSummary().totalCount !== 1 ? "s" : ""
              }`}
            >
              {selectionSummary().selectedCount} of{" "}
              {selectionSummary().totalCount} selected
              <Show when={selectionSummary().selectedSize > 0}>
                {" "}({formatStatusBarSize(selectionSummary().selectedSize)})
              </Show>
            </Show>
          </span>
        </div>
      </Show>

      <Show when={segments().sortView}>
        <div class="status-item">
          <ProductIcon icon="sort-precedence" class="status-item-icon" />
          <span class="status-item-value">{sortLabel()}</span>
        </div>
        <div class="status-item">
          <ProductIcon icon="layout" class="status-item-icon" />
          <span class="status-item-value">{viewModeLabel()} view</span>
        </div>
      </Show>

      <Show when={segments().activity}>
        <div class="status-item">
          <ProductIcon icon="bell" class="status-item-icon" />
          <span class="status-item-value">
            {activeToastCount() > 0
              ? `${activeToastCount()} active`
              : "Idle"}
          </span>
        </div>
      </Show>

      <Show when={segments().profile}>
        <div class="status-item" title="Active workspace profile">
          <ProductIcon icon="account" class="status-item-icon" />
          <span class="status-item-value">
            {workspaceStore.getActiveProfileName() ?? "Default profile"}
          </span>
        </div>
      </Show>

      <Show when={segments().git}>
        <div class="status-item" title="Git status not yet available">
          <ProductIcon icon="source-control" class="status-item-icon" />
          <span class="status-item-value">—</span>
        </div>
      </Show>
    </footer>
  );
}
