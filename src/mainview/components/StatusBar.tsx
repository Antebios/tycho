import { JSX, Show, createMemo } from "solid-js";
import {
  activeFileListPresentation,
  fileListStore,
} from "../state/fileListStore";
import { paneStore } from "../state/paneStore";
import { directoryTabsStore } from "../state/directoryTabsStore";
import { settingsStore } from "../state/settingsStore";
import { typeAheadState } from "../state/typeAheadState";
import { workspaceStore } from "../state/workspaceStore";
import { activityHistoryStore } from "../state/activityHistoryStore";
import { commandPaletteState } from "../state/commandPaletteState";
import { commandRegistry } from "../state/commandRegistry";
import { panelStore } from "../state/panelStore";
import { keybindingService } from "../state/keybindingService";
import { folderComparisonStore } from "../state/folderComparisonStore";
import { settingsDialogState } from "../state/settingsDialogState";
import {
  describeFileOperations,
  fileOperationActivity,
} from "../state/fileOperationActivity";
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
 * Segmented status bar (§13), global by default as in Alpha UX render 02:
 * profile and file operations on the left; the Go to Anything hint and the
 * notifications bell on the right. The focused-pane selection and sort/view
 * segments are optional because each pane footer shows its own counts and
 * free space (Alpha UX R9). Git status awaits the MVP3 Git plugin.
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

  const segments = () => settingsStore.state.statusBarSegments;
  const operationsRunning = () => fileOperationActivity.running().length > 0;
  const goToShortcut = () => commandRegistry.get("go.toAnything")?.keybinding;
  const unread = () => activityHistoryStore.unreadCount();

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

      <Show when={segments().profile}>
        <div class="status-item" title="Active workspace profile">
          <ProductIcon icon="account" class="status-item-icon" />
          <span class="status-item-value">
            {workspaceStore.getActiveProfileName() ?? "Default profile"}
          </span>
        </div>
      </Show>

      <Show when={!operationsRunning() && fileOperationActivity.transferHint()}>
        {(hint) => <span role="status" class="status-item status-transfer-hint" title={hint()}>{hint()}</span>}
      </Show>
      <Show when={segments().operations && (operationsRunning() || !fileOperationActivity.transferHint())}>
        <div
          class="status-item status-item-operations"
          classList={{ "is-running": operationsRunning() }}
          role="status"
        >
          <ProductIcon
            icon={operationsRunning() ? "sync" : "check"}
            class="status-item-icon"
          />
          <span class="status-item-value">
            {describeFileOperations(fileOperationActivity.running())}
          </span>
        </div>
      </Show>

      <Show when={folderComparisonStore.result()}>
        {(result) => {
          const differ = () => {
            const counts = folderComparisonStore.counts();
            return counts.different + counts.leftOnly + counts.rightOnly;
          };
          return (
            <button
              type="button"
              class="status-item status-item-button"
              title="Show the Compare Folders results"
              onClick={() => folderComparisonStore.setSummaryOpen(true)}
            >
              <ProductIcon icon="check" class="status-item-icon" />
              <span class="status-item-value">
                Compared {result().entries.length} items · {differ()} differ
              </span>
            </button>
          );
        }}
      </Show>

      <Show when={folderComparisonStore.result() && !folderComparisonStore.summaryOpen()}>
        <button
          type="button"
          class="status-item status-item-button"
          onClick={() => commandRegistry.execute("panes.exitComparison")}
        >
          Exit comparison
        </button>
      </Show>

      <Show when={segments().keymap && settingsStore.state.keymap !== "vscode"}>
        <button
          type="button"
          class="status-item status-item-button"
          title="Keymap: change it in Settings → Keyboard"
          onClick={() => settingsDialogState.open("keyboard")}
        >
          <ProductIcon icon="key" class="status-item-icon" />
          <span class="status-item-value">{keybindingService.preset().label} keymap</span>
        </button>
      </Show>

      <Show when={segments().git}>
        <div class="status-item" title="Git status not yet available">
          <ProductIcon icon="source-control" class="status-item-icon" />
          <span class="status-item-value">—</span>
        </div>
      </Show>

      <div class="status-bar-end">
        <Show when={segments().goTo}>
          <button
            type="button"
            class="status-item status-item-button"
            title="Go to Anything"
            onClick={() => commandPaletteState.open()}
          >
            <ProductIcon icon="search" class="status-item-icon" />
            <span class="status-item-value">
              {goToShortcut() ? `${goToShortcut()} Go to…` : "Go to…"}
            </span>
          </button>
        </Show>

        <Show when={segments().activity}>
          <button
            type="button"
            class="status-item status-item-button"
            title={unread() > 0 ? `${unread()} unread in Activity History` : "Activity History"}
            aria-label={unread() > 0 ? `Activity History, ${unread()} unread` : "Activity History"}
            onClick={() => panelStore.toggleModule("history")}
          >
            <ProductIcon icon="bell" class="status-item-icon" />
            <Show when={unread() > 0}>
              <span class="status-item-value">{Math.min(unread(), 99)}</span>
            </Show>
          </button>
        </Show>
      </div>
    </footer>
  );
}
