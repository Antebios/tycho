import { Show, For, createEffect, createSignal, onCleanup, untrack } from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { paneStore } from "../../state/paneStore";
import { tabGroupUiState } from "../../state/tabGroupUiState";
import { TabActionsButton } from "../TabGroupUi";
import {
  beginDirectoryLoad,
  invalidateDirectoryLoad,
  isCurrentDirectoryLoad,
} from "../../state/directoryLoadCoordinator";
import { tabDragState, resolveTabDropPreview } from "../../state/tabDragState";
import { fileDragState } from "../../state/fileDragState";
import { typeAheadState } from "../../state/typeAheadState";
import { toastStore } from "../../state/toastStore";
import { paneCommandHandlers } from "../../state/paneCommandHandlers";
import { panelStore } from "../../state/panelStore";
import { explorerStore } from "../../state/explorerStore";
import { workspaceStore } from "../../state/workspaceStore";
import {
  formatSize,
  formatModified,
  resolveTypeAheadMatch,
  type SortBy,
} from "../../state/fileListStore";
import { sortEntries } from "../../utils/fileListStoreHelpers";
import {
  measurePageStep,
  parentDirectory,
  resolvePaneKey,
} from "../../utils/paneKeyboard";
import { paneNavigationHandlers } from "../../state/paneNavigationHandlers";
import { settingsStore, type ViewMode } from "../../state/settingsStore";
import {
  openWithApplication,
  openWithDefaultApplication,
} from "../../state/openWithCommands";
import {
  buildBreadcrumbSegments,
  inferFileType,
  suppressMiddleClickAutoscroll,
} from "../../utils/fileListViewHelpers";
import {
  createColumnLayoutController,
  COLUMN_LABELS,
  DEFAULT_COLUMN_WIDTHS,
  type ColumnKey,
} from "../../utils/columnLayoutController";
import { isTauriRuntime } from "../../utils/tauri";
import {
  consumeMarqueeClick,
  isFileDragStart,
  startMarqueeSelection,
} from "../../utils/marqueeSelection";
import { FileIcon } from "../FileIcon";
import {
  ThumbnailPreview,
  ThumbnailSizeControl,
  thumbnailCanvasStyle,
} from "./ThumbnailView";
import { ProductIcon } from "../ProductIcon";
import { ActionMenu } from "../ActionMenu";
import { ListerChrome } from "../ListerChrome";
import { ListerSectionHeader } from "../ListerSectionHeader";
import { ListerTableSectionHeader } from "../ListerTableSectionHeader";
import {
  buildCopyPathText,
  trimTrailingSeparator,
  type CopyPathVariant,
} from "../../utils/copyPathHelpers";
import {
  copyPathSuccessMessage,
  copyTextWithToast,
} from "../../utils/pathClipboard";
import {
  PathRowContextMenu,
  type PathRowMenuTarget,
} from "./PathRowContextMenu";
import {
  createListerTreeItems,
  type ListerTreeItem,
} from "../../utils/listerPresentationHelpers";
import {
  buildActionMenuModel,
  ProviderRequestCoordinator,
  type ProviderActionResult,
} from "../../utils/actionBroker";
import type { ActionDescriptor } from "../../utils/actionProviderTypes";
import { createFileActionContext } from "../../utils/actionContextHelpers";
import {
  createGeneratedExtractFolderName,
  createTychoRowActions,
} from "../../utils/tychoActionProvider";
import { isPathFavorited } from "../../utils/explorerFavoritesHelpers";
import {
  getWindowsNativeTychoActions,
  getWindowsShellNativeMenuAction,
  isWindowsShellProviderEnabled,
  isWindowsNativeMenuEnabled,
  createWindowsShellTrace,
  invokeWindowsShellMenuAction,
  invokeWindowsShellMenu,
  windowsShellProvider,
} from "../../utils/windowsShellProvider";
import {
  gnomeGioProvider,
  invokeGnomeGioAction,
  isGnomeGioProviderEnabled,
} from "../../utils/gnomeGioProvider";
import {
  invokeKdeServiceAction,
  isKdeServiceProviderEnabled,
  kdeServiceProvider,
} from "../../utils/kdeServiceProvider";
import type { DirectoryListing, FileEntry } from "../../../types/tauri.types";

/**
 * Secondary pane rendered when the workspace content area is split
 * (horizontal or vertical). Fully independent navigation, sort, filter,
 * view-mode switching, back/forward history, AND its own tab strip —
 * separate from the primary pane — using its own path and
 * fileListStore/directoryTabs controllers (see
 * paneStore.getSecondaryController() / getSecondaryTabs()).
 *
 * Deliberately mirrors FileListView's chrome (tab strip, then breadcrumb +
 * nav buttons + view-mode toggles [+ optional Copy/Edit Path]) so both
 * panes look and behave identically — the only secondary-only addition is
 * the (opt-in, off by default) "close split" button. The List-mode table
 * also mirrors the primary pane's sortable/resizable/reorderable columns
 * (see ../../utils/columnLayoutController.ts), rather than a stripped-down
 * fixed-width table.
 *
 * Scope note: file clipboard shortcuts and file drag-and-drop are shared
 * across both panes. Other mutation commands remain anchored in the primary
 * pane. Its tabs are session-only
 * (not persisted to the workspace snapshot across app restarts), unlike the
 * primary pane's tabs.
 */
type SplitPaneViewProps = {
  onQueueClipboard: (kind: "copy" | "cut", entries: FileEntry[]) => void;
  onPaste: (targetDirectory: string) => void;
  canPaste: () => boolean;
};

function getFileExtension(name: string): string | null {
  const separator = name.lastIndexOf(".");
  if (separator <= 0 || separator === name.length - 1) return null;
  return name.slice(separator + 1).toLowerCase();
}

export function SplitPaneView(props: SplitPaneViewProps): JSX.Element {
  const controller = paneStore.getSecondaryController();
  const { state, actions, filteredAndSortedEntries, presentedEntries } = controller;
  const tabs = paneStore.getSecondaryTabs();

  const quickAccessLabel = (): string =>
    explorerStore.state.sections.find((section) => section.id === "favorites")
      ?.label ?? "Favorites";

  const columnLayout = createColumnLayoutController({
    // Slightly narrower defaults than the primary pane, since a split pane
    // typically has less horizontal room to work with.
    defaultWidths: {
      ...DEFAULT_COLUMN_WIDTHS,
      name: 240,
      modified: 170,
    },
    initialOrder: controller.activePresentation().columns,
    onOrderChange: (columns) => {
      const activeTabId = tabs.state.activeTabId;
      if (activeTabId) {
        tabs.updateTabPresentation(activeTabId, { columns });
      }
    },
  });
  const {
    columnOrder,
    setColumnOrder,
    columnWidths,
    draggingColumn,
    columnDropPreview,
    columnDragGhost,
    setColumnHeaderRef,
    beginResize,
    handleColumnMouseDown,
    consumeSortClickSuppression,
  } = columnLayout;
  onCleanup(() => {
    cancelProviderRequest?.();
    columnLayout.dispose();
  });

  // Columns belong to the active tab; global settings only seed newly created
  // tabs. Switching tabs must therefore restore the tab's own order.
  createEffect(() => {
    setColumnOrder([...controller.activePresentation().columns]);
  });

  const [isSorting, setIsSorting] = createSignal(false);

  const scheduleSort = async (sort: () => void) => {
    if (isSorting()) {
      return;
    }
    setIsSorting(true);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    sort();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    setIsSorting(false);
  };

  const setSortBy = (sortBy: SortBy) => {
    void scheduleSort(() => actions.setSortBy(sortBy));
  };

  const toggleSortDirection = () => {
    void scheduleSort(() => actions.toggleSortDir());
  };

  const handleSort = (column: SortBy) => {
    if (consumeSortClickSuppression()) {
      return;
    }
    void scheduleSort(() => {
      if (controller.activePresentation().sortBy === column) {
        actions.toggleSortDir();
      } else {
        actions.setSortBy(column);
      }
    });
  };

  const sortArrow = (column: SortBy) =>
    controller.activePresentation().sortBy === column ? (
      <span class="file-list-sort-arrow">{controller.activePresentation().sortAsc ? "↑" : "↓"}</span>
    ) : null;

  const sectionRowIndex = (sectionIndex: number, entryIndex: number) =>
    presentedEntries()
      .sections.slice(0, sectionIndex)
      .reduce((total, section) => total + section.entries.length, 0) + entryIndex;

  const isSectionCollapsed = (kind: "directories" | "files" | "items") =>
    kind !== "items" &&
    controller.activePresentation().itemSeparation === "sections" &&
    controller.activePresentation().collapsedSections[kind];

  const toggleSectionCollapsed = (kind: "directories" | "files" | "items") => {
    if (kind !== "items") {
      actions.toggleSectionCollapsed(kind);
    }
  };

  const renderEntryCell = (column: ColumnKey, entry: FileEntry) => {
    switch (column) {
      case "name":
        return (
          <td class="file-list-cell file-list-cell-name">
            <span class="file-list-drag-handle" data-file-drag-handle>
              <FileIcon
                name={entry.name}
                isDirectory={entry.isDirectory}
                size={14}
                class="file-list-icon"
              />
              <span class="file-list-name">{entry.name}</span>
            </span>
          </td>
        );
      case "type":
        return (
          <td class="file-list-cell file-list-cell-type">
            {entry.isDirectory ? "Folder" : inferFileType(entry.name)}
          </td>
        );
      case "modified":
        return (
          <td class="file-list-cell file-list-cell-modified">
            {formatModified(entry.modified)}
          </td>
        );
      case "size":
        return (
          <td class="file-list-cell file-list-cell-size">
            {entry.isDirectory ? "—" : formatSize(entry.size)}
          </td>
        );
      case "created":
        return (
          <td class="file-list-cell file-list-cell-created">
            {entry.created ? formatModified(entry.created) : "—"}
          </td>
        );
      case "accessed":
        return (
          <td class="file-list-cell file-list-cell-accessed">
            {entry.accessed ? formatModified(entry.accessed) : "—"}
          </td>
        );
      case "attributes":
        return (
          <td class="file-list-cell file-list-cell-attributes">
            {entry.attributes ?? (entry.readonly ? "Read-only" : "—")}
          </td>
        );
      default:
        return null;
    }
  };

  const [isPathEditMode, setIsPathEditMode] = createSignal(false);
  const [pathDraft, setPathDraft] = createSignal("");
  const [pathRowMenu, setPathRowMenu] = createSignal<PathRowMenuTarget | null>(
    null,
  );
  const [tabContextMenu, setTabContextMenu] = createSignal<{
    x: number;
    y: number;
    entry: FileEntry;
    selectedEntries: FileEntry[];
    selectedPaths: string[];
    modifiers: {
      alt: boolean;
      control: boolean;
      meta: boolean;
      shift: boolean;
    };
  } | null>(null);
  const [providerResults, setProviderResults] = createSignal<
    ProviderActionResult[]
  >([]);
  const providerRequestCoordinator = new ProviderRequestCoordinator();
  let cancelProviderRequest: (() => void) | null = null;
  let nativeContextMenuRequest = 0;
  const [tabStripContextMenu, setTabStripContextMenu] = createSignal<{
    x: number;
    y: number;
    tabId: string;
  } | null>(null);
  const [backgroundContextMenu, setBackgroundContextMenu] = createSignal<{
    x: number;
    y: number;
    directory: string;
  } | null>(null);
  const [selectionMarquee, setSelectionMarquee] = createSignal<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null>(null);
  const [draggingTabId, setDraggingTabId] = createSignal<string | null>(null);
  const [tabDropPreview, setTabDropPreview] =
    createSignal<ReturnType<typeof resolveTabDropPreview>>(null);
  const [tabDragGhost, setTabDragGhost] = createSignal<{
    label: string;
    x: number;
    y: number;
    width: number;
  } | null>(null);
  const tabRefs: Record<string, HTMLButtonElement> = {};

  const currentPath = () => paneStore.state.secondaryPath ?? "";

  const breadcrumbSegments = () => {
    const path = currentPath();
    return path ? buildBreadcrumbSegments(path) : [];
  };

  /** Per-tab view mode (see directoryTabsStore) — independent of the primary pane. */
  const activeViewMode = (): ViewMode => tabs.getActiveViewMode();

  const setActiveViewMode = (mode: ViewMode) => {
    const activeTabId = tabs.state.activeTabId;
    if (activeTabId) tabs.setTabViewMode(activeTabId, mode);
  };

  const loadDirectory = (
    path: string,
    mode: "foreground" | "background" = "foreground",
  ) => {
    const generation = beginDirectoryLoad(actions);
    if (!isTauriRuntime()) {
      actions.setEntries([]);
      return;
    }
    if (mode === "foreground") {
      actions.setLoading(true);
    }
    invoke<DirectoryListing>("list_directory", { path })
      .then((result) => {
        if (
          isCurrentDirectoryLoad(actions, generation) &&
          currentPath() === path
        ) {
          if (mode === "foreground") {
            actions.setEntries(result.entries);
          } else {
            actions.reconcileEntries(result.entries);
          }
        }
      })
      .catch((err) => {
        if (
          isCurrentDirectoryLoad(actions, generation) &&
          currentPath() === path
        ) {
          actions.setError(String(err));
        }
      });
  };

  createEffect(() => {
    const path = currentPath();
    // Reset any in-progress path-edit draft whenever the resolved path
    // changes (via Enter/breadcrumb navigation OR switching tabs) so the
    // input always reflects the active tab's real path instead of stale
    // text left over from editing a different tab.
    setPathDraft("");
    if (!path) {
      invalidateDirectoryLoad(actions);
      actions.setEntries([]);
      return;
    }
    // untrack: restoreTabViewState reads state.filterText/sortBy/sortAsc to
    // decide whether anything changed. Without untrack(), this effect would
    // (re-)subscribe to those fields too and re-fire on every filter
    // keystroke, clobbering the just-typed filter text back to whatever was
    // last persisted (see FileListView.tsx's matching effect for the same
    // fix on the primary pane).
    untrack(() => actions.restoreTabViewState());
    loadDirectory(path);
  });

  const handleRowClick = (
    event: MouseEvent,
    index: number,
    _entry: FileEntry,
  ) => {
    if (fileDragState.consumeClick("secondary") || consumeMarqueeClick()) return;
    if (event.shiftKey) {
      actions.selectRange(index);
    } else if (event.ctrlKey || event.metaKey) {
      actions.toggleEntrySelection(index);
    } else {
      actions.selectEntry(index);
    }
  };

  const isRowSelected = (index: number) =>
    state.selectedIndices.includes(index);
  const cursorAttr = (index: number) =>
    state.selectedIndex === index ? "true" : undefined;

  const handleMarqueePointerDown = (event: PointerEvent) => {
    const target = event.target as Element;
    if (
      event.button !== 0 ||
      target.closest("button, input") ||
      isFileDragStart(target, settingsStore.state.fileDragFromWholeRow)
    ) {
      return;
    }

    const startedOnRow = target.closest("[data-file-entry]") !== null;
    if (!startedOnRow) {
      event.preventDefault();
      // preventDefault suppresses mousedown, so take focus here instead.
      paneStore.setFocusedPane("secondary");
      typeAheadState.reset();
      containerRef?.focus({ preventScroll: true });
    }
    window.getSelection()?.removeAllRanges();
    startMarqueeSelection({
      event,
      container: event.currentTarget as HTMLElement,
      baseline: state.selectedIndices,
      onRect: setSelectionMarquee,
      onSelect: actions.selectEntries,
      onStationaryRelease: () => {
        if (!startedOnRow) actions.clearSelection();
      },
    });
  };

  const beginFileDrag = (
    event: PointerEvent,
    entry: FileEntry,
    index: number,
  ) => {
    if (!isFileDragStart(event.target, settingsStore.state.fileDragFromWholeRow)) {
      return;
    }
    const selected = state.selectedIndices.includes(index)
      ? state.selectedIndices
          .map((selectedIndex) => filteredAndSortedEntries()[selectedIndex])
          .filter((item): item is FileEntry => Boolean(item))
      : [entry];
    fileDragState.begin(event, {
      sourcePane: "secondary",
      sourceDirectory: currentPath(),
      entries: selected,
      operation: event.ctrlKey || event.metaKey ? "copy" : "move",
    });
  };

  const isPaneFeedbackVisible = () =>
    paneStore.state.orientation !== "single" &&
    settingsStore.state.paneFeedbackEnabled;
  const isFileDropTarget = (path: string) =>
    isPaneFeedbackVisible() && fileDragState.preview()?.directory === path;
  const isDraggedFile = (path: string) =>
    fileDragState.current()?.entries.some((entry) => entry.path === path) ??
    false;

  const restoreSecondaryPaneFocus = () => {
    paneStore.setFocusedPane("secondary");
    queueMicrotask(() => containerRef?.focus({ preventScroll: true }));
  };

  const openFileWithPreferredApplication = async (entry: FileEntry) => {
    if (!isTauriRuntime()) return;
    const extension = getFileExtension(entry.name);
    const remembered = extension
      ? settingsStore.state.openWithAssociations[extension]
      : undefined;
    try {
      if (remembered) {
        await openWithApplication(entry.path, remembered.applicationId);
      } else {
        await openWithDefaultApplication(entry.path);
      }
    } catch (error) {
      toastStore.show({
        message: `Couldn't open ${entry.name}: ${String(error)}`,
        variant: "error",
      });
    }
  };

  const handleRowDblClick = (entry: FileEntry) => {
    if (entry.isTrashed) return;
    if (entry.isDirectory) {
      actions.setFilterText("");
      paneStore.navigateSecondary(entry.path);
      return;
    }
    void openFileWithPreferredApplication(entry);
  };

  const handleRowContextMenu = (e: MouseEvent, entry: FileEntry) => {
    e.preventDefault();
    e.stopPropagation();
    setBackgroundContextMenu(null);
    // Right-click focuses this pane and, when the row sits outside the current
    // selection, collapses the selection onto it. Both matter because the menu
    // below delegates to `paneCommandHandlers`, which resolves its target from
    // `paneStore.state.focusedPane` — without this, a right-click here would
    // act on the primary pane.
    paneStore.setFocusedPane("secondary");
    const index = filteredAndSortedEntries().findIndex(
      (candidate) => candidate.path === entry.path,
    );
    if (index >= 0 && !state.selectedIndices.includes(index)) {
      actions.selectEntry(index);
    }
    const modifiers = {
      alt: e.altKey,
      control: e.ctrlKey,
      meta: e.metaKey,
      shift: e.shiftKey,
    };
    const requestId = ++nativeContextMenuRequest;

    cancelProviderRequest?.();
    setProviderResults([]);
    const selected = state.selectedIndices
      .map((selectedIndex) => filteredAndSortedEntries()[selectedIndex])
      .filter((candidate): candidate is FileEntry => Boolean(candidate));
    const entries = selected.length > 0 ? selected : [entry];
    const menuState = {
      x: e.clientX,
      y: e.clientY,
      entry,
      selectedEntries: entries,
      selectedPaths: entries.map((candidate) => candidate.path),
      modifiers,
    };
    const context = createFileActionContext({
      entries,
      containingDirectory: currentPath(),
      screenPosition: { x: e.clientX, y: e.clientY },
      modifiers,
    });
    if (isWindowsNativeMenuEnabled(settingsStore.state.contextMenu)) {
      const tychoActions = getWindowsNativeTychoActions(
        createTychoRowActions({
          selectionCount: state.selectedIndices.length,
          isDirectory: entry.isDirectory,
          isTrashed: Boolean(entry.isTrashed),
          canPaste: props.canPaste(),
          canExtractZip:
            selected.length === 1 &&
            !entry.isDirectory &&
            !entry.isTrashed &&
            entry.name.toLowerCase().endsWith(".zip"),
          generatedExtractFolderName: createGeneratedExtractFolderName(
            entry.name,
            state.entries.map((candidate) => candidate.name),
          ),
          canCompress: selected.length > 0 && !selected.some((candidate) => candidate.isTrashed),
          quickAccessLabel: quickAccessLabel(),
          isInQuickAccess: isPathFavorited(
            workspaceStore.state.favorites,
            entry.path,
          ),
        }),
      );
      void getWindowsShellNativeMenuAction(
        context,
        new AbortController().signal,
      ).then((nativeMenuAction) => {
          if (requestId !== nativeContextMenuRequest) return;
          if (!nativeMenuAction) {
            setTabContextMenu(menuState);
            return;
          }
          const trace = createWindowsShellTrace(
            {
              shift: e.shiftKey,
              pointerDownShift: e.shiftKey,
              clickShift: e.shiftKey,
            },
            entries.length,
            context.surface,
          );
          setTabContextMenu(null);
          return invokeWindowsShellMenu(
            nativeMenuAction,
            context,
            trace,
            tychoActions.map((action) => action.id),
          ).then((result) => {
            if (result?.outcome === "invoked") {
              const path = currentPath();
              if (path) loadDirectory(path, "background");
              return;
            }
            if (result?.outcome !== "tychoCommand" || !result.tychoCommandId) {
              restoreSecondaryPaneFocus();
              return;
            }

            const tychoAction = tychoActions.find(
              (action) => action.id === result.tychoCommandId,
            );
            if (!tychoAction) {
              restoreSecondaryPaneFocus();
              return;
            }
            setTabContextMenu(menuState);
            invokeRowMenuAction(tychoAction);
          });
        })
        .catch(() => {
          if (requestId === nativeContextMenuRequest) {
            setTabContextMenu(menuState);
          }
        });
      return;
    }
    setTabContextMenu(menuState);
    const providers = [
      ...(isWindowsShellProviderEnabled(settingsStore.state.contextMenu)
        ? [windowsShellProvider]
        : []),
      ...(isGnomeGioProviderEnabled(settingsStore.state.contextMenu)
        ? [gnomeGioProvider]
        : []),
      ...(isKdeServiceProviderEnabled(settingsStore.state.contextMenu)
        ? [kdeServiceProvider]
        : []),
    ];
    if (providers.length === 0) {
      return;
    }
    cancelProviderRequest = providerRequestCoordinator.request(
      context,
      providers,
      setProviderResults,
    );
  };

  /**
   * Runs one of the shared, pane-scoped file commands registered by
   * FileListView. The secondary pane deliberately does not own its own
   * rename/delete dialogs — routing through the single registry keeps both
   * panes on identical operation, undo, and refresh behavior.
   */
  const runPaneCommand = (
    run: (commands: NonNullable<ReturnType<typeof paneCommandHandlers.handlers>>) => void,
  ) => {
    const commands = paneCommandHandlers.handlers();
    if (!commands) return;
    paneStore.setFocusedPane("secondary");
    setTabContextMenu(null);
    run(commands);
  };

  const rowMenuActions = (): ActionDescriptor[] => {
    const current = tabContextMenu();
    if (!current) return [];
    const selected = state.selectedIndices
      .map((index) => filteredAndSortedEntries()[index])
      .filter((entry): entry is FileEntry => Boolean(entry));
    return buildActionMenuModel({
      tychoActions: createTychoRowActions({
        selectionCount: state.selectedIndices.length,
        isDirectory: current.entry.isDirectory,
        isTrashed: Boolean(current.entry.isTrashed),
        canPaste: props.canPaste(),
        canExtractZip:
          selected.length === 1 &&
          !current.entry.isDirectory &&
          !current.entry.isTrashed &&
          current.entry.name.toLowerCase().endsWith(".zip"),
        generatedExtractFolderName: createGeneratedExtractFolderName(
          current.entry.name,
          state.entries.map((entry) => entry.name),
        ),
        canCompress: selected.length > 0 && !selected.some((entry) => entry.isTrashed),
        quickAccessLabel: quickAccessLabel(),
        isInQuickAccess: isPathFavorited(
          workspaceStore.state.favorites,
          current.entry.path,
        ),
      }),
      providerResults: providerResults(),
    });
  };

  const invokeRowMenuAction = (
    action: ActionDescriptor,
    activation?: { shift: boolean; pointerDownShift: boolean; clickShift: boolean },
  ) => {
    const current = tabContextMenu();
    if (!current) return;

    if (
      action.providerId === "kde-services" &&
      action.invocationToken &&
      action.enabled
    ) {
      cancelProviderRequest?.();
      cancelProviderRequest = null;
      setProviderResults([]);
      setTabContextMenu(null);
      void invokeKdeServiceAction(action, current.selectedPaths)
        .then((result) => {
          if (result?.outcome === "invoked") {
            const path = currentPath();
            if (path) loadDirectory(path, "background");
            return;
          }
          restoreSecondaryPaneFocus();
          if (result?.message) {
            toastStore.show({ message: result.message, variant: "info" });
          }
        })
        .catch((error) => {
          restoreSecondaryPaneFocus();
          toastStore.show({
            message: `KDE service action couldn't run: ${String(error)}`,
            variant: "error",
          });
        });
      return;
    }

    if (
      action.providerId === "gnome-gio" &&
      action.invocationToken &&
      action.enabled
    ) {
      cancelProviderRequest?.();
      cancelProviderRequest = null;
      setProviderResults([]);
      setTabContextMenu(null);
      void invokeGnomeGioAction(action, current.selectedPaths)
        .then((result) => {
          if (result?.outcome === "invoked") {
            const path = currentPath();
            if (path) loadDirectory(path, "background");
            return;
          }
          restoreSecondaryPaneFocus();
          if (result?.message) {
            toastStore.show({ message: result.message, variant: "info" });
          }
        })
        .catch((error) => {
          restoreSecondaryPaneFocus();
          toastStore.show({
            message: `Open With action couldn't run: ${String(error)}`,
            variant: "error",
          });
        });
      return;
    }

    if (
      action.providerId === "windows-shell" &&
      action.invocationToken &&
      action.enabled
    ) {
      const trace = activation
        ? createWindowsShellTrace(
            activation,
            current.selectedPaths.length,
            "context-menu",
          )
        : null;
      cancelProviderRequest?.();
      cancelProviderRequest = null;
      setProviderResults([]);
      setTabContextMenu(null);
      void invokeWindowsShellMenuAction(action, current.selectedPaths, trace)
        .then((result) => {
          if (result?.outcome === "invoked") {
            const path = currentPath();
            if (path) loadDirectory(path, "background");
            return;
          }
          restoreSecondaryPaneFocus();
          if (result?.outcome === "unavailable") {
            toastStore.show({
              message:
                result.message ??
                "This system action is no longer available. Open the menu again.",
              variant: "info",
            });
          }
        })
        .catch((error) => {
          restoreSecondaryPaneFocus();
          toastStore.show({
            message: `System action couldn't run: ${String(error)}`,
            variant: "error",
          });
        });
      return;
    }

    if (action.kind === "nativeMenu") {
      const context = createFileActionContext({
        entries: current.selectedEntries,
        containingDirectory: currentPath(),
        screenPosition: { x: current.x, y: current.y },
        modifiers: {
          ...current.modifiers,
          // Windows extended verbs depend on Shift at menu-item activation,
          // which may differ from the modifier state that opened Tycho's menu.
          shift: activation?.shift ?? current.modifiers.shift,
        },
      });
      const trace = activation
        ? createWindowsShellTrace(
            activation,
            current.selectedEntries.length,
            context.surface,
          )
        : null;
      cancelProviderRequest?.();
      cancelProviderRequest = null;
      setProviderResults([]);
      setTabContextMenu(null);
      void invokeWindowsShellMenu(action, context, trace)
        .then((result) => {
          if (result?.outcome === "invoked") {
            const path = currentPath();
            if (path) loadDirectory(path, "background");
            return;
          }
          restoreSecondaryPaneFocus();
        })
        .catch((error) => {
          restoreSecondaryPaneFocus();
          toastStore.show({
            message: `System actions couldn't open: ${String(error)}`,
            variant: "error",
          });
        });
      return;
    }

    switch (action.id) {
      case "tycho.open-in-new-tab":
        openEntryInNewTab(current.entry);
        break;
      case "tycho.add-to-quick-access":
      case "tycho.remove-from-quick-access":
        workspaceStore.toggleFavorite(current.entry.path, current.entry.name);
        setTabContextMenu(null);
        break;
      case "tycho.extract-here":
        runPaneCommand((commands) => commands.extractSelectedArchive("here"));
        break;
      case "tycho.extract-to-picker":
        runPaneCommand((commands) => commands.extractSelectedArchive("picker"));
        break;
      case "tycho.extract-to-generated":
        runPaneCommand((commands) => commands.extractSelectedArchive("generated"));
        break;
      case "tycho.compress-to-zip":
        runPaneCommand((commands) => commands.compressSelectedToZip());
        break;
      case "tycho.copy":
        runPaneCommand((commands) => commands.copySelected());
        break;
      case "tycho.cut":
        runPaneCommand((commands) => commands.cutSelected());
        break;
      case "tycho.paste-into-folder":
        setTabContextMenu(null);
        paneStore.setFocusedPane("secondary");
        props.onPaste(current.entry.path);
        break;
      case "tycho.rename":
        runPaneCommand((commands) => commands.renameFocused());
        break;
      case "tycho.batch-rename":
        runPaneCommand((commands) => commands.batchRenameSelected());
        break;
      case "tycho.open-with":
        runPaneCommand((commands) => commands.openWithFocused());
        break;
      case "tycho.delete":
        runPaneCommand((commands) => commands.deleteSelected());
        break;
      case "tycho.permanent-delete":
        runPaneCommand((commands) => commands.deleteSelectedPermanently());
        break;
      case "tycho.copy-path":
        void copyRowPathFromContext("absolute");
        break;
      case "tycho.copy-relative-path":
        void copyRowPathFromContext("relative");
        break;
      case "tycho.copy-as-name":
        void copyRowPathFromContext("name");
        break;
    }
  };

  // -------------------------------------------------------------------------
  // Tree view mode: mirrors the primary pane's Tree View fix in
  // FileListView.tsx — functional expand/collapse with lazily-loaded
  // children, plus the same metadata columns as List view. See that file's
  // comments for the full selection-model rationale; the short version:
  // `state.selectedIndex` only indexes the shared top-level
  // `filteredAndSortedEntries()` array, so top-level tree rows keep that
  // existing index-based selection unchanged, while nested (expanded
  // child) rows get a separate local highlight signal
  // (`treeHighlightedPath`). Unlike the primary pane, this pane's
  // right-click menu (`tabContextMenu`, "Open in new tab") is already
  // entry-object-based with no bulk/multi-select fallback to worry about,
  // so nested rows can reuse `handleRowContextMenu` as-is.
  const [treeExpandedPaths, setTreeExpandedPaths] = createSignal<Set<string>>(
    new Set<string>(),
  );
  const [treeChildrenCache, setTreeChildrenCache] = createSignal<
    Record<string, FileEntry[]>
  >({});
  const [treeLoadingPaths, setTreeLoadingPaths] = createSignal<Set<string>>(
    new Set<string>(),
  );
  const [treeHighlightedPath, setTreeHighlightedPath] = createSignal<
    string | null
  >(null);
  // Tree view keyboard cursor after Ctrl+Arrow; null means it follows the selection.
  const [treeCursorPath, setTreeCursorPath] = createSignal<string | null>(null);
  const [treeAnnouncement, setTreeAnnouncement] = createSignal("");

  createEffect(() => {
    void currentPath();
    setTreeExpandedPaths(new Set<string>());
    setTreeChildrenCache({});
    setTreeLoadingPaths(new Set<string>());
    setTreeHighlightedPath(null);
    setTreeCursorPath(null);
    setTreeAnnouncement("");
  });

  const toggleTreeExpand = async (entry: FileEntry) => {
    if (!entry.isDirectory) return;
    const path = entry.path;

    if (treeExpandedPaths().has(path)) {
      setTreeExpandedPaths((prev) => {
        const next = new Set(prev);
        next.delete(path);
        return next;
      });
      setTreeAnnouncement(`Collapsed ${entry.name}`);
      return;
    }

    setTreeExpandedPaths((prev) => new Set(prev).add(path));
    setTreeAnnouncement(`Expanded ${entry.name}`);

    if (treeChildrenCache()[path] !== undefined || !isTauriRuntime()) {
      return;
    }

    setTreeLoadingPaths((prev) => new Set(prev).add(path));
    try {
      const listing = await invoke<DirectoryListing>("list_directory", {
        path,
      });
      setTreeChildrenCache((prev) => ({ ...prev, [path]: listing.entries }));
    } catch (error) {
      setTreeChildrenCache((prev) => ({ ...prev, [path]: [] }));
      toastStore.show({
        message: `Couldn't read "${entry.name}": ${String(error)}`,
        variant: "error",
      });
    } finally {
      setTreeLoadingPaths((prev) => {
        const next = new Set(prev);
        next.delete(path);
        return next;
      });
    }
  };

  type TreeRow =
    | (Extract<ListerTreeItem, { type: "group" }> & {
        depth: number;
      })
    | (Extract<ListerTreeItem, { type: "entry" }> & {
        depth: number;
        /** Index into `filteredAndSortedEntries()` for top-level rows, or -1 for nested rows. */
        topLevelIndex: number;
      });

  const treeRows = (): TreeRow[] => {
    const rows: TreeRow[] = [];
    const expanded = treeExpandedPaths();
    const cache = treeChildrenCache();

    const walk = (
      parentPath: string,
      entries: FileEntry[],
      depth: number,
      isTopLevel: boolean,
    ) => {
      createListerTreeItems(parentPath, entries).forEach((item) => {
        if (item.type === "group") {
          rows.push({ ...item, depth });
          return;
        }

        const entryIndex = entries.indexOf(item.entry);
        rows.push({
          ...item,
          depth: depth + 1,
          topLevelIndex: isTopLevel ? entryIndex : -1,
        });
        const { entry } = item;
        if (entry.isDirectory && expanded.has(entry.path)) {
          const children = cache[entry.path];
          if (children) {
            walk(
              entry.path,
              sortEntries(
                children,
                controller.activePresentation().sortBy,
                controller.activePresentation().sortAsc,
              ),
              depth + 2,
              false,
            );
          }
        }
      });
    };
    walk(currentPath(), controller.treeEntries(), 0, true);
    return rows;
  };

  const isTreeRowSelected = (row: TreeRow) =>
    row.type === "entry" && row.topLevelIndex >= 0
      ? isRowSelected(row.topLevelIndex)
      : row.type === "entry" && treeHighlightedPath() === row.entry.path;

  const treeCursorAttr = (row: Extract<TreeRow, { type: "entry" }>) => {
    const cursorPath = treeCursorPath();
    if (cursorPath === null) return cursorAttr(row.topLevelIndex);
    return cursorPath === row.entry.path ? "true" : undefined;
  };

  // Spring-loaded folders for this pane — mirrors the primary pane: tree view
  // expands the hovered row in place, every other view mode navigates into it.
  const disposeHoverExpand = fileDragState.configureHoverExpand(
    "secondary",
    (directory) => {
      if (activeViewMode() === "tree") {
        const row = treeRows().find(
          (candidate) =>
            candidate.type === "entry" && candidate.entry.path === directory,
        );
        if (row?.type === "entry" && !treeExpandedPaths().has(directory)) {
          void toggleTreeExpand(row.entry);
        }
        return;
      }

      actions.setFilterText("");
      paneStore.navigateSecondary(directory);
    },
  );
  onCleanup(disposeHoverExpand);

  const handleTreeRowClick = (event: MouseEvent, row: TreeRow) => {
    if (row.type === "group") return;
    if (fileDragState.consumeClick("secondary")) return;
    setTreeCursorPath(null);
    if (row.topLevelIndex >= 0) {
      setTreeHighlightedPath(null);
      handleRowClick(event, row.topLevelIndex, row.entry);
      return;
    }
    if (consumeMarqueeClick()) return;
    actions.clearSelection();
    setTreeHighlightedPath(row.entry.path);
  };

  const handleTreeGroupContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const renderTreeNameCell = (row: TreeRow) => {
    if (row.type === "group") {
      return (
        <td
          class="content-tree-group-cell"
          colSpan={columnOrder().length}
        >
          <span
            class="content-tree-indent"
            style={{ width: `${row.depth * 16}px` }}
            aria-hidden="true"
          />
          <span class="content-tree-group-label">{row.label}</span>
          <span class="content-tree-group-count">{row.count}</span>
        </td>
      );
    }
    const isExpanded = () => treeExpandedPaths().has(row.entry.path);
    const isLoading = () => treeLoadingPaths().has(row.entry.path);
    return (
      <td class="file-list-cell file-list-cell-name">
        <span
          class="content-tree-indent"
          style={{ width: `${row.depth * 16}px` }}
          aria-hidden="true"
        />
        <Show
          when={row.entry.isDirectory}
          fallback={<span class="content-tree-twisty" aria-hidden="true" />}
        >
          <button
            type="button"
            class="content-tree-twisty"
            classList={{ "is-expanded": isExpanded() }}
            aria-label={`${isExpanded() ? "Collapse" : "Expand"} ${row.entry.name}`}
            aria-expanded={isExpanded()}
            onClick={(e) => {
              e.stopPropagation();
              void toggleTreeExpand(row.entry);
            }}
          >
            {isLoading() ? "…" : isExpanded() ? "▾" : "▸"}
          </button>
        </Show>
        <span class="file-list-drag-handle" data-file-drag-handle>
          <FileIcon
            name={row.entry.name}
            isDirectory={row.entry.isDirectory}
            size={14}
            class="file-list-icon"
          />
          <span class="file-list-name">{row.entry.name}</span>
        </span>
      </td>
    );
  };

  const openEntryInNewTab = (entry: FileEntry) => {
    const newTab = tabs.openTab(entry.path);
    tabs.activateTab(newTab.id);
    setTabContextMenu(null);
  };

  const handlePaneAuxClick = (event: MouseEvent) => {
    if (event.button !== 1) return;
    const entry = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-file-entry]",
    );
    if (entry?.dataset.fileDirectory !== "true") return;
    const path = entry.dataset.filePath;
    if (!path) return;

    event.preventDefault();
    event.stopPropagation();
    paneStore.setFocusedPane("secondary");
    const newTab = tabs.openTab(path);
    tabs.activateTab(newTab.id);
  };

  const handleBreadcrumbClick = (path: string) => {
    paneStore.navigateSecondary(path);
  };

  /** Back/forward/reload — see directoryTabsStore for the per-tab history model. */
  const canGoBack = () => tabs.canGoBack();
  const canGoForward = () => tabs.canGoForward();

  const goBack = () => {
    const path = tabs.goBack();
    if (path !== null)
      paneStore.navigateSecondary(path, { recordHistory: false });
  };

  const goForward = () => {
    const path = tabs.goForward();
    if (path !== null)
      paneStore.navigateSecondary(path, { recordHistory: false });
  };

  // After Up, the folder just left becomes the cursor item once the parent loads.
  let pendingUpCursor: { parent: string; child: string } | null = null;
  const canGoUp = () => parentDirectory(currentPath()) !== null;
  const goUp = () => {
    const child = currentPath();
    const parent = parentDirectory(child);
    if (!parent) return;
    pendingUpCursor = { parent, child };
    actions.setFilterText("");
    paneStore.navigateSecondary(parent);
  };
  createEffect(() => {
    const entries = filteredAndSortedEntries();
    const pending = pendingUpCursor;
    if (!pending) return;
    if (currentPath() !== pending.parent) return;
    const index = entries.findIndex(
      (entry) => trimTrailingSeparator(entry.path) === trimTrailingSeparator(pending.child),
    );
    if (index < 0) return;
    pendingUpCursor = null;
    actions.selectEntry(index);
    queueMicrotask(() => scrollRowIntoView(index));
  });
  onCleanup(
    paneNavigationHandlers.register("secondary", {
      canGoBack,
      canGoForward,
      canGoUp,
      back: goBack,
      forward: goForward,
      up: goUp,
      editPath: () => {
        paneStore.setFocusedPane("secondary");
        enterPathEditMode();
      },
      navigate: (path) => {
        actions.setFilterText("");
        paneStore.navigateSecondary(path);
      },
    }),
  );

  const reload = () => {
    const path = currentPath();
    if (path) loadDirectory(path, "background");
  };

  const copyTextToClipboard = (text: string) =>
    void copyTextWithToast(text, copyPathSuccessMessage(text));

  // Copy Path / Copy Relative Path / Copy as Name for the row that opened
  // the tab-strip context menu (§16). Secondary pane doesn't support
  // multi-select today, so this always operates on the single entry.
  const copyRowPathFromContext = async (variant: CopyPathVariant) => {
    const current = tabContextMenu();
    if (!current) return;
    setTabContextMenu(null);

    const selected = getSelectedEntries();
    const entries = selected.length > 0 ? selected : [current.entry];
    const text = buildCopyPathText(entries, variant, currentPath());
    if (!text) return;
    copyTextToClipboard(text);
  };

  const enterPathEditMode = (path: string = currentPath()) => {
    if (!path) return;
    setPathDraft(path);
    setIsPathEditMode(true);
  };

  const exitPathEditMode = () => {
    setIsPathEditMode(false);
  };

  const applyPathDraft = () => {
    const nextPath = pathDraft().trim();
    setIsPathEditMode(false);
    if (!nextPath || nextPath === currentPath()) return;
    actions.setFilterText("");
    paneStore.navigateSecondary(nextPath);
  };

  const handleBreadcrumbAreaClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (
      target.closest(".file-list-breadcrumb-segment") ||
      target.closest(".file-list-breadcrumb-copy") ||
      target.closest(".file-list-breadcrumb-input") ||
      target.closest(".pane-nav-buttons") ||
      target.closest(".viewmode-selector")
    ) {
      return;
    }
    enterPathEditMode();
  };

  const handleBreadcrumbContextMenu = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    // The edit field keeps the native text menu for cut/paste.
    if (target.closest(".file-list-breadcrumb-input")) return;
    const segments = breadcrumbSegments();
    const crumb = target.closest<HTMLElement>("[data-crumb-index]");
    const segment =
      segments[crumb ? Number(crumb.dataset.crumbIndex) : segments.length - 1];
    if (!segment) return;
    event.preventDefault();
    event.stopPropagation();
    paneStore.setFocusedPane("secondary");
    setTabContextMenu(null);
    setTabStripContextMenu(null);
    setBackgroundContextMenu(null);
    setPathRowMenu({
      x: event.clientX,
      y: event.clientY,
      path: crumb ? trimTrailingSeparator(segment.path) : currentPath(),
      name: segment.label,
    });
  };

  let breadcrumbInputRef: HTMLInputElement | undefined;
  let tbodyRef!: HTMLTableSectionElement;
  let containerRef!: HTMLElement;

  const scrollRowIntoView = (index: number) => {
    const row = containerRef?.querySelector<HTMLElement>(
      `[data-row-index="${index}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  };

  /** Scrolls a tree row into view by entry path (works for nested rows too,
   * unlike `scrollRowIntoView`, which keys off `data-row-index` — a value
   * that's `-1` and thus ambiguous for every nested row). */
  const scrollTreeRowIntoView = (path: string) => {
    if (typeof CSS === "undefined" || !CSS.escape) return;
    const row = tbodyRef?.querySelector<HTMLTableRowElement>(
      `tr[data-row-path="${CSS.escape(path)}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  };

  /** Index of the currently active row within `rows` (Tree view's flattened
   * row list) — see FileListView.tsx's `treeActiveRowIndex` for the full
   * rationale behind the top-level-index-vs-nested-highlight split. */
  const treeActiveRowIndex = (rows: TreeRow[]): number | null => {
    const cursorPath = treeCursorPath();
    if (cursorPath !== null) {
      const idx = rows.findIndex(
        (row) => row.type === "entry" && row.entry.path === cursorPath,
      );
      if (idx >= 0) return idx;
    }
    const highlighted = treeHighlightedPath();
    if (highlighted !== null) {
      const idx = rows.findIndex(
        (row) => row.type === "entry" && row.entry.path === highlighted,
      );
      return idx >= 0 ? idx : null;
    }
    const selected = state.selectedIndex;
    if (selected === null) return null;
    const idx = rows.findIndex(
      (row) => row.type === "entry" && row.topLevelIndex === selected,
    );
    return idx >= 0 ? idx : null;
  };

  const findTreeEntryRowIndex = (
    rows: TreeRow[],
    startIndex: number,
    direction: 1 | -1,
  ): number | null => {
    for (
      let index = startIndex;
      index >= 0 && index < rows.length;
      index += direction
    ) {
      if (rows[index]?.type === "entry") return index;
    }
    return null;
  };

  /** Selects/highlights the row at `idx` in Tree view's flattened row list. */
  const selectTreeRowAt = (rows: TreeRow[], idx: number) => {
    const row = rows[idx];
    if (!row || row.type === "group") return;
    setTreeCursorPath(null);
    if (row.topLevelIndex >= 0) {
      setTreeHighlightedPath(null);
      actions.selectEntry(row.topLevelIndex);
    } else {
      actions.clearSelection();
      setTreeHighlightedPath(row.entry.path);
    }
    scrollTreeRowIntoView(row.entry.path);
    setTreeAnnouncement(`Selected ${row.entry.name}`);
  };

  /** Ctrl+Arrow in Tree view: moves the keyboard cursor, leaving the selection. */
  const moveTreeCursorTo = (rows: TreeRow[], idx: number) => {
    const row = rows[idx];
    if (!row || row.type === "group") return;
    setTreeCursorPath(row.entry.path);
    if (row.topLevelIndex >= 0) actions.moveCursor(row.topLevelIndex);
    scrollTreeRowIntoView(row.entry.path);
    setTreeAnnouncement(`Cursor on ${row.entry.name}`);
  };

  /** Tree view Enter and Ctrl+Space act on the cursor row, nested or not. */
  const handleTreeCursorKey = (e: KeyboardEvent): boolean => {
    if (activeViewMode() !== "tree" || e.altKey || e.shiftKey) return false;
    const mod = e.ctrlKey || e.metaKey;
    const isEnter = e.key === "Enter" && !mod;
    const isToggle = e.key === " " && mod;
    if (!isEnter && !isToggle) return false;
    const rows = treeRows();
    const idx = treeActiveRowIndex(rows);
    const row = idx === null ? undefined : rows[idx];
    if (!row || row.type !== "entry") return false;
    e.preventDefault();
    e.stopPropagation();
    if (isEnter) {
      handleRowDblClick(row.entry);
    } else if (row.topLevelIndex >= 0) {
      setTreeHighlightedPath(null);
      actions.moveCursor(row.topLevelIndex);
      actions.toggleCursorSelection();
    } else if (treeHighlightedPath() === row.entry.path) {
      setTreeHighlightedPath(null);
    } else {
      // Nested rows support only a single highlight, as with clicks.
      actions.clearSelection();
      setTreeHighlightedPath(row.entry.path);
    }
    return true;
  };

  const getSelectedEntries = (): FileEntry[] => {
    const highlightedPath = treeHighlightedPath();
    if (activeViewMode() === "tree" && highlightedPath) {
      const highlighted = treeRows().find(
        (row) => row.type === "entry" && row.entry.path === highlightedPath,
      );
      return highlighted?.type === "entry" ? [highlighted.entry] : [];
    }

    const entries =
      activeViewMode() === "tree"
        ? controller.treeEntries()
        : filteredAndSortedEntries();
    return state.selectedIndices
      .map((index) => entries[index])
      .filter((entry): entry is FileEntry => Boolean(entry));
  };

  /**
   * Keyboard navigation and pane-local clipboard routing. Clipboard events
   * stop here so they cannot bubble into FileListView's primary-pane handler.
   */
  const handleContainerKeyDown = (e: KeyboardEvent) => {
    // Ctrl+L: path edit for this pane; stop it reaching the primary pane's handler.
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      e.stopPropagation();
      paneStore.setFocusedPane("secondary");
      if (isPathEditMode() && breadcrumbInputRef) {
        breadcrumbInputRef.focus();
        breadcrumbInputRef.select();
        return;
      }
      enterPathEditMode();
      return;
    }

    if ((e.target as HTMLElement).tagName === "INPUT") return;
    // A focused button or select handles its own Enter/Space.
    if (
      (e.key === "Enter" || e.key === " ") &&
      (e.target as HTMLElement).closest("button, select, textarea")
    ) {
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
      e.stopPropagation();
      const selected = getSelectedEntries();
      if (selected.length > 0) {
        e.preventDefault();
        props.onQueueClipboard("copy", selected);
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "x") {
      e.stopPropagation();
      const selected = getSelectedEntries();
      if (selected.length > 0) {
        e.preventDefault();
        props.onQueueClipboard("cut", selected);
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
      e.stopPropagation();
      const targetDirectory = currentPath();
      if (targetDirectory && props.canPaste()) {
        e.preventDefault();
        props.onPaste(targetDirectory);
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.stopPropagation();
      const entries = filteredAndSortedEntries();
      if (entries.length > 0) {
        e.preventDefault();
        actions.selectAll(entries.length);
      }
      return;
    }

    // Rename / Delete are routed to the shared pane-scoped command registry
    // so they act on this pane instead of the primary one. `stopPropagation`
    // keeps WorkspaceShell's global binding from firing the same command a
    // second time.
    if (e.key === "F2" || e.key === "Delete") {
      e.stopPropagation();
      const selected = getSelectedEntries();
      if (selected.length === 0) return;
      e.preventDefault();
      if (e.key === "F2") {
        runPaneCommand((commands) => commands.renameFocused());
      } else if (e.shiftKey) {
        runPaneCommand((commands) => commands.deleteSelectedPermanently());
      } else {
        runPaneCommand((commands) => commands.deleteSelected());
      }
      return;
    }

    if (handleTreeCursorKey(e)) return;

    // Tree view: Up/Down move within the flattened (expansion-aware) tree
    // row list; Right/Left expand/collapse the active directory node
    // (no-op on files, or if already expanded/collapsed). See
    // FileListView.tsx's matching block for the full rationale.
    if (
      activeViewMode() === "tree" &&
      !e.altKey &&
      (e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight")
    ) {
      const rows = treeRows();
      if (rows.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const activeIdx = treeActiveRowIndex(rows);

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const direction = e.key === "ArrowDown" ? 1 : -1;
        let startIndex: number;
        if (activeIdx === null) {
          startIndex = direction === 1 ? 0 : rows.length - 1;
        } else {
          startIndex = activeIdx + direction;
        }
        const nextIdx = findTreeEntryRowIndex(rows, startIndex, direction);
        if (nextIdx === null) return;
        if (e.ctrlKey || e.metaKey) moveTreeCursorTo(rows, nextIdx);
        else selectTreeRowAt(rows, nextIdx);
        return;
      }

      if (activeIdx !== null) {
        const row = rows[activeIdx];
        if (row?.type === "entry" && row.entry.isDirectory) {
          const isExpanded = treeExpandedPaths().has(row.entry.path);
          if (e.key === "ArrowRight" && !isExpanded) {
            void toggleTreeExpand(row.entry);
          } else if (e.key === "ArrowLeft" && isExpanded) {
            void toggleTreeExpand(row.entry);
          }
        }
      }
      return;
    }

    const entries = filteredAndSortedEntries();
    const current = state.selectedIndex;

    if (e.key === "Escape") {
      e.stopPropagation();
      actions.selectEntry(null);
      return;
    }

    const action = resolvePaneKey(
      e,
      current,
      entries.length,
      e.key === "PageUp" || e.key === "PageDown"
        ? measurePageStep(containerRef)
        : 1,
    );
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    switch (action.kind) {
      case "move":
        if (action.mode === "extend") actions.selectRange(action.index);
        else if (action.mode === "cursor") actions.moveCursor(action.index);
        else actions.selectEntry(action.index);
        scrollRowIntoView(action.index);
        break;
      case "toggleCursor":
        actions.toggleCursorSelection();
        break;
      case "open": {
        const entry = current === null ? undefined : entries[current];
        if (entry) handleRowDblClick(entry);
        break;
      }
      case "parent":
        goUp();
        break;
      case "back":
        goBack();
        break;
      case "forward":
        goForward();
        break;
    }
  };

  // Hover type-ahead find: mirrors the primary pane's effect in
  // FileListView.tsx — reacts to buffered characters while this pane is
  // the hovered one, selects the first matching visible entry, and
  // scrolls it into view.
  //
  // `state.selectedIndex` is read via `untrack` for the same reason as the
  // primary pane (see FileListView.tsx): this effect also writes that same
  // value via `actions.selectEntry`, so a reactive read would re-trigger
  // itself on its own write and ping-pong the selection between every
  // entry sharing the typed prefix, pegging the main thread indefinitely.
  createEffect(() => {
    void typeAheadState.state.version;
    if (typeAheadState.state.hoveredPane !== "secondary") return;
    const buffer = typeAheadState.state.buffer;
    if (!buffer) return;
    const entries = filteredAndSortedEntries();
    const match = resolveTypeAheadMatch(
      entries,
      buffer,
      untrack(() => state.selectedIndex),
    );
    typeAheadState.setMatched(match !== null);
    if (match !== null) {
      actions.selectEntry(match);
      scrollRowIntoView(match);
    }
  });

  createEffect(() => {
    if (isPathEditMode() && breadcrumbInputRef) {
      breadcrumbInputRef.focus();
      breadcrumbInputRef.select();
    }
  });

  const handleTabClick = (tabId: string) => {
    if (suppressNextTabClick) {
      suppressNextTabClick = false;
      return;
    }
    tabs.activateTab(tabId);
  };

  const handleTabClose = (tabId: string, e: MouseEvent) => {
    e.stopPropagation();
    paneStore.closeTab("secondary", tabId);
  };

  const handleTabStripContextMenu = (tabId: string, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTabContextMenu(null);
    setTabStripContextMenu({ tabId, x: e.clientX, y: e.clientY });
  };

  const backgroundMenuActions = (): ActionDescriptor[] =>
    buildActionMenuModel({
      tychoActions: [
        {
          id: "tycho.new-file",
          providerId: "tycho",
          title: "New File",
          kind: "command",
          enabled: true,
          pinEligible: false,
          rankEligible: false,
        },
        {
          id: "tycho.new-folder",
          providerId: "tycho",
          title: "New Folder",
          kind: "command",
          enabled: true,
          pinEligible: false,
          rankEligible: false,
        },
        {
          id: "tycho.paste",
          providerId: "tycho",
          title: "Paste",
          kind: "command",
          enabled: props.canPaste(),
          pinEligible: false,
          rankEligible: false,
        },
      ],
    });

  const invokeBackgroundMenuAction = (action: ActionDescriptor) => {
    const current = backgroundContextMenu();
    if (!current) return;

    switch (action.id) {
      case "tycho.new-file":
        setBackgroundContextMenu(null);
        paneStore.setFocusedPane("secondary");
        paneCommandHandlers.handlers()?.newFile();
        break;
      case "tycho.new-folder":
        setBackgroundContextMenu(null);
        paneStore.setFocusedPane("secondary");
        paneCommandHandlers.handlers()?.newFolder();
        break;
      case "tycho.paste":
        setBackgroundContextMenu(null);
        paneStore.setFocusedPane("secondary");
        props.onPaste(current.directory);
        break;
    }
  };

  /** Moves a tab to the primary pane via the tab-strip context menu (appends to the end — no drop-position gesture here). */
  const moveTabToPrimaryPane = (tabId: string) => {
    paneStore.moveTabAcrossPanes(tabId, "secondary", "primary", null, "after");
    setTabStripContextMenu(null);
  };

  let dragStartX = 0;
  let isDragThresholdMet = false;
  let suppressNextTabClick = false;

  const handleTabMouseDown = (tabId: string, event: MouseEvent) => {
    if (tabs.state.tabs.length === 0) return;
    if ((event.target as HTMLElement).closest(".file-list-tab-close")) return;

    dragStartX = event.clientX;
    isDragThresholdMet = false;
    setDraggingTabId(tabId);
    tabDragState.start({ tabId, sourcePane: "secondary" });

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const distance = Math.abs(moveEvent.clientX - dragStartX);
      if (distance > 5 && !isDragThresholdMet) {
        isDragThresholdMet = true;
      }

      if (!isDragThresholdMet) {
        return;
      }

      const preview = resolveTabDropPreview(
        moveEvent.clientX,
        moveEvent.clientY,
        tabId,
      );
      setTabDropPreview(preview);
      tabDragState.setPreview(preview);
      setTabDragGhost({
        label: tabs.state.tabs.find((tab) => tab.id === tabId)?.label ?? "Tab",
        x: moveEvent.clientX + 14,
        y: moveEvent.clientY + 10,
        width: tabRefs[tabId]?.getBoundingClientRect().width ?? 160,
      });
    };

    const handleMouseUp = () => {
      if (isDragThresholdMet) {
        suppressNextTabClick = true;
        const preview = tabDropPreview();
        if (preview) {
          if (preview.pane === "secondary") {
            if (preview.targetTabId) {
              tabs.reorderTabsWithPosition(
                tabId,
                preview.targetTabId,
                preview.position,
              );
            }
          } else {
            paneStore.moveTabAcrossPanes(
              tabId,
              "secondary",
              preview.pane,
              preview.targetTabId,
              preview.position,
            );
          }
        }
        window.setTimeout(() => {
          suppressNextTabClick = false;
        }, 0);
      }

      setDraggingTabId(null);
      setTabDropPreview(null);
      setTabDragGhost(null);
      tabDragState.end();
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const openNewTabAtCurrentPath = () => {
    const path = currentPath();
    const newTab = tabs.openTab(path || "/");
    tabs.activateTab(newTab.id);
  };

  return (
    <section
      ref={containerRef}
      class="pane split-pane"
      data-pane="secondary"
      data-pane-active={
        paneStore.state.focusedPane === "secondary" ? "true" : "false"
      }
      data-drop-active={
        fileDragState.preview()?.pane === "secondary" ? "true" : "false"
      }
      data-file-pane-root={currentPath()}
      classList={{
        "is-loading": state.isLoading,
        "is-sorting": isSorting(),
        "has-inspector-rail":
          settingsStore.state.listerControlLayout === "inspector",
        "is-focused-pane":
          isPaneFeedbackVisible() &&
          paneStore.state.focusedPane === "secondary",
        "is-file-pane-drop-target":
          isPaneFeedbackVisible() &&
          fileDragState.preview()?.pane === "secondary",
      }}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      onClick={() => {
        setTabContextMenu(null);
        setTabStripContextMenu(null);
        setBackgroundContextMenu(null);
      }}
      onContextMenu={(event) => {
        // Empty-space right-click: create/paste into this pane's directory.
        // Row right-clicks call `stopPropagation` upstream, so anything that
        // reaches here is genuinely background.
        const target = event.target as HTMLElement;
        if (target.closest(".file-list-row, .file-list-tab, button, input")) {
          return;
        }
        const directory = currentPath();
        if (!directory) return;
        event.preventDefault();
        paneStore.setFocusedPane("secondary");
        setTabContextMenu(null);
        setTabStripContextMenu(null);
        setBackgroundContextMenu({
          x: event.clientX,
          y: event.clientY,
          directory,
        });
      }}
      onMouseDown={(event) => {
        suppressMiddleClickAutoscroll(event);
        paneStore.setFocusedPane("secondary");
        typeAheadState.reset();
        const target = event.target as HTMLElement;
        if (
          !target.closest(
            "button, input, textarea, select, [contenteditable='true']",
          )
        ) {
          containerRef.focus({ preventScroll: true });
        }
      }}
      onAuxClick={handlePaneAuxClick}
      onMouseEnter={() => typeAheadState.setHoveredPane("secondary")}
    >
      <div
        class="visually-hidden"
        data-tree-announcement
        role="status"
        aria-live="polite"
      >
        {treeAnnouncement()}
      </div>
      <div
        class="visually-hidden"
        data-lister-announcement
        role="status"
        aria-live="polite"
      >
        {controller.state.listerAnnouncement}
      </div>
      <Show
        when={
          isPaneFeedbackVisible() &&
          fileDragState.preview()?.pane === "secondary"
        }
      >
        <div class="file-pane-drop-feedback" aria-hidden="true">
          <span class="file-pane-drop-feedback-icon">
            {fileDragState.current()?.operation === "copy" ? "+" : "↪"}
          </span>
          <span class="file-pane-drop-feedback-copy">
            <strong>
              {fileDragState.current()?.operation === "copy"
                ? "Copy here"
                : "Move here"}
            </strong>
            <small>Secondary pane will accept the drop</small>
          </span>
        </div>
      </Show>

      <Show when={tabContextMenu() !== null}>
        <ActionMenu
          actions={rowMenuActions()}
          position={tabContextMenu()!}
          onInvoke={invokeRowMenuAction}
          onDismiss={() => {
            cancelProviderRequest?.();
            cancelProviderRequest = null;
            setProviderResults([]);
            setTabContextMenu(null);
          }}
        >
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => {
              paneStore.closeTab("secondary", tabStripContextMenu()!.tabId);
              setTabStripContextMenu(null);
            }}
          >
            Close
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => {
              paneStore.closeOtherTabs("secondary", tabStripContextMenu()!.tabId);
              setTabStripContextMenu(null);
            }}
          >
            Close Others
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => {
              paneStore.closeTabsToRight("secondary", tabStripContextMenu()!.tabId);
              setTabStripContextMenu(null);
            }}
          >
            Close to the Right
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => {
              setTabContextMenu(null);
              panelStore.setActiveDockModule(
                panelStore.state.moduleDock.details,
                "details",
              );
            }}
          >
            Properties
          </li>
        </ActionMenu>
      </Show>

      <Show when={tabStripContextMenu() !== null}>
        <ul
          class="tree-context-menu"
          role="menu"
          style={{
            left: `${tabStripContextMenu()!.x}px`,
            top: `${tabStripContextMenu()!.y}px`,
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => moveTabToPrimaryPane(tabStripContextMenu()!.tabId)}
          >
            Move to Primary Pane
          </li>
        </ul>
      </Show>

      <Show when={backgroundContextMenu() !== null}>
        <ActionMenu
          actions={backgroundMenuActions()}
          position={backgroundContextMenu()!}
          onInvoke={invokeBackgroundMenuAction}
          onDismiss={() => setBackgroundContextMenu(null)}
        />
      </Show>

      <Show when={settingsStore.state.listerControlLayout === "inspector"}>
        <ListerChrome
          surface="rail"
          activeMode={activeViewMode()}
          activeSort={controller.activePresentation().sortBy}
          sortAscending={controller.activePresentation().sortAsc}
          itemSeparation={controller.activePresentation().itemSeparation}
          showHidden={controller.activePresentation().showHidden}
          filterText={controller.activePresentation().filterText}
          columns={controller.activePresentation().columns}
          ariaLabel="Split pane content view mode"
          layout="inspector"
          visibility={settingsStore.state.listerControlVisibility}
          onActivate={() => paneStore.setFocusedPane("secondary")}
          onModeChange={setActiveViewMode}
          onSortChange={setSortBy}
          onToggleSortDirection={toggleSortDirection}
          onItemSeparationChange={actions.setItemSeparation}
          onToggleShowHidden={actions.toggleShowHidden}
          onFilterChange={actions.setFilterText}
          onColumnsChange={(columns) => {
            const activeTabId = tabs.state.activeTabId;
            if (activeTabId) {
              tabs.updateTabPresentation(activeTabId, { columns });
            }
          }}
        />
      </Show>

      <Show when={tabs.state.tabs.length > 0}>
        <div
          class="file-list-tabs split-pane-tabs"
          classList={{
            "is-cross-pane-drop-target":
              tabDragState.current()?.sourcePane === "primary" &&
              tabDropPreview()?.pane === "secondary",
          }}
          role="tablist"
          aria-label="Split pane open directories"
          onContextMenu={(event) => {
            if ((event.target as HTMLElement).closest(".file-list-tab")) return;
            event.preventDefault();
            tabGroupUiState.openMenu("secondary", event.clientX, event.clientY);
          }}
        >
          <For each={tabs.state.tabs}>
            {(tab) => {
              const isActive = () => tabs.state.activeTabId === tab.id;
              // Unlike the primary pane, the secondary pane's last tab still
              // shows its close button — closing it closes the whole split.
              const canClose = () => true;
              const isDragging = () => draggingTabId() === tab.id;
              const isDropBefore = () =>
                tabDropPreview()?.pane === "secondary" &&
                tabDropPreview()?.targetTabId === tab.id &&
                tabDropPreview()?.position === "before";
              const isDropAfter = () =>
                tabDropPreview()?.pane === "secondary" &&
                tabDropPreview()?.targetTabId === tab.id &&
                tabDropPreview()?.position === "after";
              return (
                <button
                  ref={(el) => {
                    tabRefs[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive()}
                  data-tab-id={tab.id}
                  class={`file-list-tab${isActive() ? " is-active" : ""}${isDragging() ? " is-dragging" : ""}${isDropBefore() ? " is-drop-before" : ""}${isDropAfter() ? " is-drop-after" : ""}`}
                  onClick={() => handleTabClick(tab.id)}
                  onMouseDown={(event) => handleTabMouseDown(tab.id, event)}
                  onContextMenu={(event) =>
                    handleTabStripContextMenu(tab.id, event)
                  }
                  title={tab.path}
                >
                  <span class="file-list-tab-label" draggable={false}>
                    {tab.label}
                  </span>
                  <Show when={canClose()}>
                    <span
                      class="file-list-tab-close"
                      role="button"
                      draggable={false}
                      aria-label={`Close ${tab.label} tab`}
                      onClick={(event) => handleTabClose(tab.id, event)}
                    >
                      ×
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>
          <button
            type="button"
            class="file-list-tab-add split-pane-tab-add"
            title="New tab"
            aria-label="New secondary tab"
            onClick={openNewTabAtCurrentPath}
          >
            +
          </button>
          <Show when={settingsStore.state.showTabActionsButton}>
            <TabActionsButton pane="secondary" />
          </Show>
        </div>
      </Show>

      <Show when={tabDragGhost() !== null}>
        <div
          class="file-list-tab-drag-ghost"
          aria-hidden="true"
          style={{
            left: `${tabDragGhost()!.x}px`,
            top: `${tabDragGhost()!.y}px`,
            width: `${Math.max(130, tabDragGhost()!.width)}px`,
          }}
        >
          {tabDragGhost()!.label}
        </div>
      </Show>

      <Show when={selectionMarquee()}>
        {(marquee) => (
          <div
            class="file-list-selection-marquee"
            aria-hidden="true"
            style={{
              left: `${Math.min(marquee().startX, marquee().endX)}px`,
              top: `${Math.min(marquee().startY, marquee().endY)}px`,
              width: `${Math.abs(marquee().endX - marquee().startX)}px`,
              height: `${Math.abs(marquee().endY - marquee().startY)}px`,
            }}
          />
        )}
      </Show>

      <Show when={breadcrumbSegments().length > 0}>
        <nav
          class="file-list-breadcrumb"
          aria-label="Split pane current directory path"
          onClick={handleBreadcrumbAreaClick}
          onContextMenu={handleBreadcrumbContextMenu}
        >
          <div
            class="pane-nav-buttons"
            role="group"
            aria-label="Navigation history"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              class="pane-nav-btn"
              disabled={!canGoBack()}
              title="Back (Alt+Left)"
              aria-label="Back"
              onClick={goBack}
            >
              <ProductIcon icon="arrow-left" />
            </button>
            <button
              type="button"
              class="pane-nav-btn"
              disabled={!canGoForward()}
              title="Forward (Alt+Right)"
              aria-label="Forward"
              onClick={goForward}
            >
              <ProductIcon icon="arrow-right" />
            </button>
            <button
              type="button"
              class="pane-nav-btn"
              disabled={!canGoUp()}
              title="Up (Alt+Up)"
              aria-label="Up"
              onClick={goUp}
            >
              <ProductIcon icon="arrow-up" />
            </button>
            <button
              type="button"
              class="pane-nav-btn"
              title="Refresh (F5)"
              aria-label="Refresh"
              onClick={reload}
            >
              <ProductIcon icon="refresh" />
            </button>
          </div>

          <Show
            when={!isPathEditMode()}
            fallback={
              <input
                ref={(el) => {
                  breadcrumbInputRef = el;
                }}
                type="text"
                class="file-list-breadcrumb-input"
                value={pathDraft()}
                onInput={(e) =>
                  setPathDraft((e.target as HTMLInputElement).value)
                }
                onFocus={(e) => e.currentTarget.select()}
                onBlur={exitPathEditMode}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyPathDraft();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    exitPathEditMode();
                  }
                }}
                aria-label="Edit current path"
              />
            }
          >
            <div class="file-list-breadcrumb-trail">
              <For each={breadcrumbSegments()}>
                {(segment, index) => {
                  const isLast = () =>
                    index() === breadcrumbSegments().length - 1;
                  return (
                    <>
                      <button
                        type="button"
                        class={`file-list-breadcrumb-segment${isLast() ? " is-current" : ""}`}
                        disabled={isLast()}
                        data-crumb-index={index()}
                        onClick={() => handleBreadcrumbClick(segment.path)}
                        title={segment.path}
                        aria-label={`Navigate to ${segment.path}`}
                      >
                        {segment.label}
                      </button>
                      <Show when={!isLast()}>
                        <span
                          class="file-list-breadcrumb-sep"
                          aria-hidden="true"
                        >
                          /
                        </span>
                      </Show>
                    </>
                  );
                }}
              </For>
              <button
                type="button"
                class="file-list-breadcrumb-copy"
                title="Copy Path"
                aria-label="Copy Path"
                onClick={() => copyTextToClipboard(currentPath())}
              >
                <ProductIcon icon="copy" />
              </button>
            </div>
          </Show>

          <Show when={settingsStore.state.listerControlLayout !== "inspector"}>
            <ListerChrome
              activeMode={activeViewMode()}
              activeSort={controller.activePresentation().sortBy}
              sortAscending={controller.activePresentation().sortAsc}
              itemSeparation={controller.activePresentation().itemSeparation}
              showHidden={controller.activePresentation().showHidden}
              filterText={controller.activePresentation().filterText}
              columns={controller.activePresentation().columns}
              ariaLabel="Split pane content view mode"
              layout={settingsStore.state.listerControlLayout}
              visibility={settingsStore.state.listerControlVisibility}
              onActivate={() => paneStore.setFocusedPane("secondary")}
              onModeChange={setActiveViewMode}
              onSortChange={setSortBy}
              onToggleSortDirection={toggleSortDirection}
              onItemSeparationChange={actions.setItemSeparation}
              onToggleShowHidden={actions.toggleShowHidden}
              onFilterChange={actions.setFilterText}
              onColumnsChange={(columns) => {
                const activeTabId = tabs.state.activeTabId;
                if (activeTabId) {
                  tabs.updateTabPresentation(activeTabId, { columns });
                }
              }}
            />
          </Show>

          <Show when={settingsStore.state.showSplitCloseButton}>
            <button
              type="button"
              class="split-pane-close-btn"
              title="Close split"
              onClick={() => paneStore.closeSplit()}
            >
              ✕
            </button>
          </Show>
        </nav>
      </Show>
      <Show when={pathRowMenu()}>
        {(target) => (
          <PathRowContextMenu
            target={target()}
            onCopy={copyTextToClipboard}
            onEditPath={(path) => enterPathEditMode(path)}
            onDismiss={() => setPathRowMenu(null)}
          />
        )}
      </Show>

      <Show when={state.isLoading}>
        <div class="file-list-loading" role="status">
          <div class="file-list-spinner" />
          <div class="file-list-loading-text">Loading...</div>
        </div>
      </Show>

      <Show when={state.loadError}>
        <div class="file-list-error" role="alert">
          <ProductIcon icon="warning" size={40} class="file-list-error-icon" />
          <div class="file-list-error-title">Failed to load directory</div>
          <div class="file-list-error-message">{state.loadError}</div>
        </div>
      </Show>

      <Show
        when={
          !state.isLoading &&
          !state.loadError &&
          filteredAndSortedEntries().length === 0
        }
      >
        <div class="file-list-empty" role="status">
          <ProductIcon
            icon={state.entries.length === 0 ? "folder" : "search"}
            size={48}
            class="file-list-empty-icon"
          />
          <div class="file-list-empty-title">
            {state.entries.length === 0 ? "No files" : "No matches"}
          </div>
          <div class="file-list-empty-hint">
            {state.entries.length === 0
              ? currentPath()
                ? isTauriRuntime()
                  ? "This directory is empty"
                  : "File listing only available in Tauri desktop app"
                : "Enter a path above to browse"
              : `No files match the filter pattern "${controller.activePresentation().filterText}"`}
          </div>
        </div>
      </Show>

      <Show
        when={
          !state.isLoading &&
          !state.loadError &&
          filteredAndSortedEntries().length > 0
        }
      >
        <Show when={activeViewMode() === "icon"}>
          <div class="icon-canvas-wrap" onPointerDown={handleMarqueePointerDown}>
            <For each={presentedEntries().sections}>
              {(section, sectionIndex) => (
                <section class="lister-section-content">
                  <Show
                    when={
                      controller.activePresentation().itemSeparation ===
                      "sections"
                    }
                  >
                    <ListerSectionHeader
                      section={section}
                      collapsed={isSectionCollapsed(section.kind)}
                      onToggle={() => toggleSectionCollapsed(section.kind)}
                    />
                  </Show>
                  <Show when={!isSectionCollapsed(section.kind)}>
                    <div class="icon-canvas">
                      <For each={section.entries}>
                        {({ entry }, entryIndex) => {
                          const index = () =>
                            sectionRowIndex(sectionIndex(), entryIndex());
                          return (
                            <div
                              data-cursor={cursorAttr(index())}
                              class={`icon-item${
                                isRowSelected(index()) ? " selected" : ""
                              }${entry.isDirectory ? " is-directory" : ""}`}
                              data-row-index={index()}
                              data-file-entry
                              data-file-drag-handle
                              data-file-path={entry.path}
                              data-file-directory={entry.isDirectory}
                              classList={{
                                "is-file-drop-target": isFileDropTarget(
                                  entry.path,
                                ),
                                "is-file-dragging": isDraggedFile(entry.path),
                              }}
                              onPointerDown={(event) =>
                                beginFileDrag(event, entry, index())
                              }
                              onClick={(event) =>
                                handleRowClick(event, index(), entry)
                              }
                              onDblClick={() => handleRowDblClick(entry)}
                              onContextMenu={(e) =>
                                handleRowContextMenu(e, entry)
                              }
                            >
                              <div
                                class={`file-glyph${entry.isDirectory ? " folder" : ""}`}
                              >
                                <FileIcon
                                  name={entry.name}
                                  isDirectory={entry.isDirectory}
                                  size={32}
                                />
                              </div>
                              <div class="item-name" title={entry.name}>
                                {entry.name}
                              </div>
                              <div class="item-meta">
                                {entry.isDirectory
                                  ? "—"
                                  : formatSize(entry.size)}
                              </div>
                            </div>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                </section>
              )}
            </For>
          </div>
        </Show>

        <Show when={activeViewMode() === "grid"}>
          <div class="grid-canvas-wrap" onPointerDown={handleMarqueePointerDown}>
            <For each={presentedEntries().sections}>
              {(section, sectionIndex) => (
                <section class="lister-section-content">
                  <Show
                    when={
                      controller.activePresentation().itemSeparation ===
                      "sections"
                    }
                  >
                    <ListerSectionHeader
                      section={section}
                      collapsed={isSectionCollapsed(section.kind)}
                      onToggle={() => toggleSectionCollapsed(section.kind)}
                    />
                  </Show>
                  <Show when={!isSectionCollapsed(section.kind)}>
                    <div class="grid-canvas">
                      <For each={section.entries}>
                        {({ entry }, entryIndex) => {
                          const index = () =>
                            sectionRowIndex(sectionIndex(), entryIndex());
                          return (
                            <div
                              data-cursor={cursorAttr(index())}
                              class={`grid-card${
                                isRowSelected(index()) ? " selected" : ""
                              }${entry.isDirectory ? " is-directory" : ""}`}
                              data-row-index={index()}
                              data-file-entry
                              data-file-drag-handle
                              data-file-path={entry.path}
                              data-file-directory={entry.isDirectory}
                              classList={{
                                "is-file-drop-target": isFileDropTarget(
                                  entry.path,
                                ),
                                "is-file-dragging": isDraggedFile(entry.path),
                              }}
                              onPointerDown={(event) =>
                                beginFileDrag(event, entry, index())
                              }
                              onClick={(event) =>
                                handleRowClick(event, index(), entry)
                              }
                              onDblClick={() => handleRowDblClick(entry)}
                              onContextMenu={(e) =>
                                handleRowContextMenu(e, entry)
                              }
                            >
                              <div
                                class={`grid-thumb${entry.isDirectory ? " folder" : ""}`}
                              >
                                <FileIcon
                                  name={entry.name}
                                  isDirectory={entry.isDirectory}
                                  size={44}
                                  class="grid-thumb-glyph"
                                />
                              </div>
                              <div class="card-title" title={entry.name}>
                                {entry.name}
                              </div>
                              <div class="card-meta">
                                {entry.isDirectory
                                  ? "Folder"
                                  : formatSize(entry.size)}
                                {" · "}
                                {formatModified(entry.modified)}
                              </div>
                            </div>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                </section>
              )}
            </For>
          </div>
        </Show>

        <Show when={activeViewMode() === "thumbnail"}>
          <div
            class="thumbnail-canvas-wrap"
            style={thumbnailCanvasStyle()}
            onPointerDown={handleMarqueePointerDown}
          >
            <For each={presentedEntries().sections}>
              {(section, sectionIndex) => (
                <section class="lister-section-content">
                  <Show
                    when={
                      controller.activePresentation().itemSeparation ===
                      "sections"
                    }
                  >
                    <ListerSectionHeader
                      section={section}
                      collapsed={isSectionCollapsed(section.kind)}
                      onToggle={() => toggleSectionCollapsed(section.kind)}
                    />
                  </Show>
                  <Show when={!isSectionCollapsed(section.kind)}>
                    <div class="thumbnail-canvas">
                      <For each={section.entries}>
                        {({ entry }, entryIndex) => {
                          const index = () =>
                            sectionRowIndex(sectionIndex(), entryIndex());
                          return (
                            <div
                              data-cursor={cursorAttr(index())}
                              class={`thumbnail-card${
                                isRowSelected(index()) ? " selected" : ""
                              }${entry.isDirectory ? " is-directory" : ""}`}
                              data-row-index={index()}
                              data-file-entry
                              data-file-drag-handle
                              data-file-path={entry.path}
                              data-file-directory={entry.isDirectory}
                              classList={{
                                "is-file-drop-target": isFileDropTarget(
                                  entry.path,
                                ),
                                "is-file-dragging": isDraggedFile(entry.path),
                              }}
                              onPointerDown={(event) =>
                                beginFileDrag(event, entry, index())
                              }
                              onClick={(event) =>
                                handleRowClick(event, index(), entry)
                              }
                              onDblClick={() => handleRowDblClick(entry)}
                              onContextMenu={(e) =>
                                handleRowContextMenu(e, entry)
                              }
                            >
                              <ThumbnailPreview entry={entry} />
                              <div
                                class="thumbnail-card-title"
                                title={entry.name}
                              >
                                {entry.name}
                              </div>
                            </div>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                </section>
              )}
            </For>
          </div>
        </Show>

        <Show when={activeViewMode() === "tree"}>
          <div
            class="file-list-table-wrap content-tree-wrap"
            onPointerDown={handleMarqueePointerDown}
          >
            <table class="file-list-table" aria-label="File tree">
              <colgroup>
                <For each={columnOrder()}>
                  {(column) => (
                    <col style={{ width: `${columnWidths()[column]}px` }} />
                  )}
                </For>
              </colgroup>
              <thead>
                <tr class="file-list-header-row">
                  <For each={columnOrder()}>
                    {(column) => {
                      const isDragging = () => draggingColumn() === column;
                      const isDropBefore = () =>
                        columnDropPreview()?.target === column &&
                        columnDropPreview()?.position === "before";
                      const isDropAfter = () =>
                        columnDropPreview()?.target === column &&
                        columnDropPreview()?.position === "after";
                      return (
                        <th
                          ref={(el) => setColumnHeaderRef(column, el)}
                          class={`file-list-column file-list-column-${column}${isDragging() ? " is-dragging" : ""}${isDropBefore() ? " is-drop-before" : ""}${isDropAfter() ? " is-drop-after" : ""}`}
                          onMouseDown={(event) =>
                            handleColumnMouseDown(column, event)
                          }
                        >
                          <button
                            type="button"
                            class={`file-list-column-btn${column === "size" ? " file-list-column-btn-size" : ""}`}
                            onClick={() => handleSort(column)}
                          >
                            <span class="file-list-column-label">
                              {COLUMN_LABELS[column]}
                            </span>
                            {sortArrow(column)}
                          </button>
                          <div
                            class="file-list-resize-handle"
                            role="separator"
                            aria-orientation="vertical"
                            onMouseDown={(event) => beginResize(column, event)}
                          />
                        </th>
                      );
                    }}
                  </For>
                </tr>
              </thead>
              <tbody ref={tbodyRef}>
                <For each={treeRows()}>
                  {(row) =>
                    row.type === "group" ? (
                      <tr
                        class="content-tree-group-row"
                        role="row"
                        data-tree-group={row.group}
                        data-tree-depth={row.depth}
                        aria-label={`${row.label}: ${row.count} ${row.count === 1 ? "item" : "items"}`}
                        onContextMenu={handleTreeGroupContextMenu}
                      >
                        {renderTreeNameCell(row)}
                      </tr>
                    ) : (
                      <tr
                        data-row-index={row.topLevelIndex}
                        data-row-path={row.entry.path}
                        data-tree-depth={row.depth}
                        data-file-entry
                        data-file-path={row.entry.path}
                        data-file-directory={row.entry.isDirectory}
                        aria-level={row.depth + 1}
                        aria-expanded={
                          row.entry.isDirectory
                            ? treeExpandedPaths().has(row.entry.path)
                            : undefined
                        }
                        aria-selected={isTreeRowSelected(row)}
                        data-cursor={treeCursorAttr(row)}
                        class={`file-list-row content-tree-row${
                          isTreeRowSelected(row) ? " selected" : ""
                        }${row.entry.isDirectory ? " is-directory" : ""}`}
                        classList={{
                          "is-file-drop-target": isFileDropTarget(
                            row.entry.path,
                          ),
                          "is-file-dragging": isDraggedFile(row.entry.path),
                        }}
                        onPointerDown={(event) =>
                          beginFileDrag(event, row.entry, row.topLevelIndex)
                        }
                        onClick={(event) => handleTreeRowClick(event, row)}
                        onDblClick={() => handleRowDblClick(row.entry)}
                        onContextMenu={(e) =>
                          handleRowContextMenu(e, row.entry)
                        }
                      >
                        <For each={columnOrder()}>
                          {(column) =>
                            column === "name"
                              ? renderTreeNameCell(row)
                              : renderEntryCell(column, row.entry)
                          }
                        </For>
                      </tr>
                    )
                  }
                </For>
              </tbody>
            </table>
          </div>
        </Show>

        <Show when={activeViewMode() === "list"}>
          <div class="file-list-table-wrap" onPointerDown={handleMarqueePointerDown}>
            <table class="file-list-table">
              <colgroup>
                <For each={columnOrder()}>
                  {(column) => (
                    <col style={{ width: `${columnWidths()[column]}px` }} />
                  )}
                </For>
              </colgroup>
              <thead>
                <tr class="file-list-header-row">
                  <For each={columnOrder()}>
                    {(column) => {
                      const isDragging = () => draggingColumn() === column;
                      const isDropBefore = () =>
                        columnDropPreview()?.target === column &&
                        columnDropPreview()?.position === "before";
                      const isDropAfter = () =>
                        columnDropPreview()?.target === column &&
                        columnDropPreview()?.position === "after";
                      return (
                        <th
                          ref={(el) => setColumnHeaderRef(column, el)}
                          class={`file-list-column file-list-column-${column}${isDragging() ? " is-dragging" : ""}${isDropBefore() ? " is-drop-before" : ""}${isDropAfter() ? " is-drop-after" : ""}`}
                          onMouseDown={(event) =>
                            handleColumnMouseDown(column, event)
                          }
                        >
                          <button
                            type="button"
                            class={`file-list-column-btn${column === "size" ? " file-list-column-btn-size" : ""}`}
                            onClick={() => handleSort(column)}
                          >
                            <span class="file-list-column-label">
                              {COLUMN_LABELS[column]}
                            </span>
                            {sortArrow(column)}
                          </button>
                          <div
                            class="file-list-resize-handle"
                            role="separator"
                            aria-orientation="vertical"
                            onMouseDown={(event) => beginResize(column, event)}
                          />
                        </th>
                      );
                    }}
                  </For>
                </tr>
              </thead>
              <tbody ref={tbodyRef}>
                <For each={presentedEntries().sections}>
                  {(section, sectionIndex) => (
                    <>
                      <Show
                        when={
                          controller.activePresentation().itemSeparation ===
                          "sections"
                        }
                      >
                        <ListerTableSectionHeader
                          section={section}
                          columnCount={columnOrder().length}
                          collapsed={isSectionCollapsed(section.kind)}
                          prominent={
                            settingsStore.state.listerControlLayout ===
                            "section-focus"
                          }
                          sortLabel={
                            COLUMN_LABELS[
                              controller.activePresentation().sortBy
                            ]
                          }
                          sortAscending={
                            controller.activePresentation().sortAsc
                          }
                          onToggle={() => toggleSectionCollapsed(section.kind)}
                          onToggleSortDirection={toggleSortDirection}
                        />
                      </Show>
                      <Show when={!isSectionCollapsed(section.kind)}>
                        <For each={section.entries}>
                          {({ entry }, entryIndex) => {
                            const index = () =>
                              sectionRowIndex(sectionIndex(), entryIndex());
                            return (
                              <tr
                                data-cursor={cursorAttr(index())}
                                class={`file-list-row${
                                  isRowSelected(index()) ? " selected" : ""
                                }${entry.isDirectory ? " is-directory" : ""}`}
                                data-row-index={index()}
                                data-file-entry
                                data-file-path={entry.path}
                                data-file-directory={entry.isDirectory}
                                classList={{
                                  "is-file-drop-target": isFileDropTarget(
                                    entry.path,
                                  ),
                                  "is-file-dragging": isDraggedFile(entry.path),
                                }}
                                onPointerDown={(event) =>
                                  beginFileDrag(event, entry, index())
                                }
                                onClick={(event) =>
                                  handleRowClick(event, index(), entry)
                                }
                                onDblClick={() => handleRowDblClick(entry)}
                                onContextMenu={(e) =>
                                  handleRowContextMenu(e, entry)
                                }
                              >
                                <For each={columnOrder()}>
                                  {(column) => renderEntryCell(column, entry)}
                                </For>
                              </tr>
                            );
                          }}
                        </For>
                      </Show>
                    </>
                  )}
                </For>
              </tbody>
            </table>
          </div>

          <Show when={columnDragGhost() !== null}>
            <div
              class="file-list-column-drag-ghost"
              style={{
                left: `${columnDragGhost()!.x}px`,
                top: `${columnDragGhost()!.y}px`,
                width: `${Math.max(120, columnDragGhost()!.width)}px`,
              }}
            >
              {columnDragGhost()!.label}
            </div>
          </Show>
        </Show>

        <div class="file-list-footer">
          {filteredAndSortedEntries().length} item
          {filteredAndSortedEntries().length !== 1 ? "s" : ""}
          {state.selectedIndices.length > 0
            ? ` · ${state.selectedIndices.length} selected`
            : ""}
          <Show when={activeViewMode() === "thumbnail"}>
            <ThumbnailSizeControl />
          </Show>
        </div>
      </Show>
    </section>
  );
}
