import {
  Show,
  For,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  untrack,
} from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  fileListStore,
  fileListActions,
  activeFileListPresentation,
  presentedFileListEntries,
  treeFileListEntries,
  filteredAndSortedEntries,
  resolveTypeAheadMatch,
  formatSize,
  formatModified,
  type SortBy,
} from "../../state/fileListStore";
import {
  explorerStore,
  fileListNavigation,
} from "../../state/explorerStore";
import {
  VIRTUAL_TRASH_PATH,
  parseLibraryVirtualPath,
} from "../../utils/virtualLocations";
import {
  findLibraryById,
  libraryMenuTargets,
  mergeLibrarySection,
  type LibraryMenuTarget,
} from "../../utils/explorerLibrariesHelpers";
import { isPathFavorited } from "../../utils/explorerFavoritesHelpers";
import { FileIcon } from "../FileIcon";
import {
  ThumbnailPreview,
  ThumbnailSizeControl,
  thumbnailCanvasStyle,
} from "./ThumbnailView";
import { ProductIcon } from "../ProductIcon";
import { ContextualHelpButton } from "../ContextualHelpButton";
import { ActionMenu } from "../ActionMenu";
import { ListerChrome } from "../ListerChrome";
import { BreadcrumbTrail, createPathCompletion } from "./BreadcrumbTrail";
import { PaneFooter } from "./PaneFooter";
import { ListerSectionHeader } from "../ListerSectionHeader";
import { ListerTableSectionHeader } from "../ListerTableSectionHeader";
import { workspaceStore } from "../../state/workspaceStore";
import { directoryTabsStore } from "../../state/directoryTabsStore";
import { paneStore } from "../../state/paneStore";
import { tabGroupUiState } from "../../state/tabGroupUiState";
import { TabActionsButton } from "../TabGroupUi";
import { tabDragState, resolveTabDropPreview } from "../../state/tabDragState";
import { fileDragState, type FileDropTarget } from "../../state/fileDragState";
import { typeAheadState } from "../../state/typeAheadState";
import { SplitPaneView } from "./SplitPaneView";
import {
  settingsStore,
  type ViewMode,
} from "../../state/settingsStore";
import { fileOperationCommands, restoreFromTrash } from "../../state/fileOperationCommands";
import {
  cancelArchiveOperation,
  createArchiveRequestId,
  executeArchiveOperation,
  inspectArchiveConflicts,
  listenToArchiveProgress,
  selectArchiveDestination,
} from "../../state/archiveCommands";
import {
  getOpenWithOptions,
  openWithApplication,
  openWithDefaultApplication,
} from "../../state/openWithCommands";
import { activityHistoryStore } from "../../state/activityHistoryStore";
import { toastStore } from "../../state/toastStore";
import { paneCommandHandlers } from "../../state/paneCommandHandlers";
import { panelStore } from "../../state/panelStore";
import {
  getVisibleDirectoryWatchPaths,
  listenToDirectoryChanges,
  syncVisibleDirectoryWatches,
} from "../../state/directoryWatcherStore";
import {
  beginDirectoryLoad,
  invalidateDirectoryLoad,
  isCurrentDirectoryLoad,
} from "../../state/directoryLoadCoordinator";
import { isTauriRuntime } from "../../utils/tauri";
import {
  consumeMarqueeClick,
  isFileDragStart,
  startMarqueeSelection,
} from "../../utils/marqueeSelection";
import {
  buildChildPath,
  validateLeafName,
  buildErrorFeedbackMessage as buildErrorFeedbackMessagePure,
  buildPasteSuccessMessage,
  buildBreadcrumbSegments,
  inferFileType,
  suppressMiddleClickAutoscroll,
} from "../../utils/fileListViewHelpers";
import { sortEntries } from "../../utils/fileListStoreHelpers";
import {
  measurePageStep,
  parentDirectory,
  resolvePaneKey,
} from "../../utils/paneKeyboard";
import { paneNavigationHandlers } from "../../state/paneNavigationHandlers";
import {
  invertSelection,
  selectByPattern,
  selectSameExtension,
} from "../../utils/selectionTools";
import {
  createListerTreeItems,
  type ListerItemSeparation,
  type ListerTreeItem,
} from "../../utils/listerPresentationHelpers";
import {
  createColumnLayoutController,
  COLUMN_LABELS,
  type ColumnKey,
} from "../../utils/columnLayoutController";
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
  createBatchRenamePlan,
  DEFAULT_BATCH_RENAME_OPTIONS,
  getBatchRenameChangedParts,
  type BatchRenameOptions,
  type BatchRenamePreviewItem,
} from "../../utils/batchRenamePlanner";
import { trapModalFocus } from "../../utils/modalFocusHelpers";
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
import type {
  DirectoryListing,
  ExternalFileDragResult,
  FileEntry,
  FileOperationRequest,
  FileOperationResponse,
  ConflictPolicy,
  OpenWithOptions,
} from "../../../types/tauri.types";
import "./FileListView.css";


type OperationFeedback = {
  kind: "success" | "error" | "info";
  message: string;
};

type OperationDialogState =
  | {
      kind: "rename";
      entry: FileEntry;
    }
  | {
      kind: "delete";
      entries: FileEntry[];
      /** True for "Delete Permanently" — bypasses the OS trash, irreversible. */
      permanent?: boolean;
    }
  | {
      kind: "newFile" | "newFolder";
      directory: string;
    }
  | {
      kind: "batchRename";
      entries: FileEntry[];
    };

type OpenWithDialogState = {
  entry: FileEntry;
  options: OpenWithOptions;
};

function getFileExtension(name: string): string | null {
  const separator = name.lastIndexOf(".");
  if (separator <= 0 || separator === name.length - 1) return null;
  return name.slice(separator + 1).toLowerCase();
}

type FileOperationRunOptions = {
  optimisticApply?: () => (() => void) | null;
  successMessage?: string | ((response: FileOperationResponse) => string);
};

/**
 * Pre-flight conflict resolution for bulk paste (copy/cut) into the
 * currently displayed directory (MVP2 Phase 4, §3). "Keep Both" reuses the
 * existing silent auto-rename behavior with an explicit label.
 */
type ConflictChoice = "overwrite" | "autoRename" | "skip" | "cancel";

type ConflictDialogState = {
  kind: "copy" | "cut" | "extract";
  conflictNames: string[];
};

export function FileListView(): JSX.Element {
  const columnLayout = createColumnLayoutController({
    initialOrder: activeFileListPresentation().columns,
    onOrderChange: (columns) => {
      const activeTabId = directoryTabsStore.state.activeTabId;
      if (activeTabId) {
        directoryTabsStore.updateTabPresentation(activeTabId, { columns });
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

  // Columns belong to the active tab; global settings only seed newly created
  // tabs. Switching tabs must therefore restore the tab's own order.
  createEffect(() => {
    setColumnOrder([...activeFileListPresentation().columns]);
  });

  const [isPathEditMode, setIsPathEditMode] = createSignal(false);
  const [pathDraft, setPathDraft] = createSignal("");
  const completePathDraft = createPathCompletion(pathDraft, setPathDraft);
  let breadcrumbTrail: { openCurrentFolderList: () => void } | undefined;
  const [pathRowMenu, setPathRowMenu] = createSignal<PathRowMenuTarget | null>(
    null,
  );

  /**
   * View-mode (List/Tree/Icon/Grid) is per-tab (see directoryTabsStore),
   * not per-path — so two tabs/panes pointed at the same directory don't
   * fight over a single global setting. Falls back to "list" if there's no
   * active tab yet.
   */
  const activeViewMode = () => directoryTabsStore.getActiveViewMode();
  const setActiveViewMode = (mode: ViewMode) => {
    const activeTabId = directoryTabsStore.state.activeTabId;
    if (activeTabId) directoryTabsStore.setTabViewMode(activeTabId, mode);
  };
  const [draggingTabId, setDraggingTabId] = createSignal<string | null>(null);
  type TabDragGhost = {
    label: string;
    x: number;
    y: number;
    width: number;
  };
  // The shared cross-pane drop preview (see tabDragState.ts) — `pane`
  // indicates whether the resolved drop target is in this (primary) pane
  // or the secondary split pane.
  const [tabDropPreview, setTabDropPreview] = createSignal<
    ReturnType<typeof resolveTabDropPreview>
  >(null);
  const [tabDragGhost, setTabDragGhost] = createSignal<TabDragGhost | null>(
    null,
  );
  const [operationFeedback, setOperationFeedback] =
    createSignal<OperationFeedback | null>(null);
  const [operationDialog, setOperationDialog] =
    createSignal<OperationDialogState | null>(null);
  const [openWithDialog, setOpenWithDialog] =
    createSignal<OpenWithDialogState | null>(null);
  const [selectedOpenWithApplicationId, setSelectedOpenWithApplicationId] =
    createSignal("");
  const [rememberOpenWith, setRememberOpenWith] = createSignal(false);
  const [operationDialogName, setOperationDialogName] = createSignal("");
  const [batchRenameOptions, setBatchRenameOptions] =
    createSignal<BatchRenameOptions>({
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      insertion: { ...DEFAULT_BATCH_RENAME_OPTIONS.insertion },
      numbering: { ...DEFAULT_BATCH_RENAME_OPTIONS.numbering },
    });
  const [isOperationDialogSubmitting, setIsOperationDialogSubmitting] =
    createSignal(false);
  const [conflictDialog, setConflictDialog] =
    createSignal<ConflictDialogState | null>(null);
  let conflictResolve: ((choice: ConflictChoice) => void) | null = null;

  let operationFeedbackTimeout: number | undefined;
  let disposeDirectoryChanges: (() => void) | null = null;
  let directoryWatcherDisposed = false;
  let directoryWatcherWarningVisible = false;

  onCleanup(() => {
    cancelProviderRequest?.();
    columnLayout.dispose();
    if (operationFeedbackTimeout !== undefined) {
      window.clearTimeout(operationFeedbackTimeout);
    }
    directoryWatcherDisposed = true;
    disposeDirectoryChanges?.();
    void syncVisibleDirectoryWatches([]).catch(() => undefined);
  });


  let containerRef!: HTMLDivElement;
  let tbodyRef!: HTMLTableSectionElement;
  let splitZoneRef: HTMLDivElement | undefined;
  let breadcrumbInputRef: HTMLInputElement | undefined;
  let operationDialogRef: HTMLDivElement | undefined;
  let openWithDialogRef: HTMLDivElement | undefined;
  let conflictDialogRef: HTMLDivElement | undefined;
  let operationDialogInputRef: HTMLInputElement | undefined;
  let batchReplaceInputRef: HTMLInputElement | undefined;
  let operationDialogConfirmRef: HTMLButtonElement | undefined;
  const [selectionMarquee, setSelectionMarquee] = createSignal<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null>(null);

  const primaryPaneElement = () =>
    containerRef?.querySelector<HTMLElement>('[data-pane="primary"]') ?? undefined;

  const scrollRowIntoView = (index: number) => {
    const row = primaryPaneElement()?.querySelector<HTMLElement>(
      `[data-row-index="${index}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  };

  const handleRowClick = (e: MouseEvent, index: number, entry: FileEntry) => {
    if (fileDragState.consumeClick("primary") || consumeMarqueeClick()) return;
    if ((e.ctrlKey || e.metaKey) && entry.isDirectory) {
      e.preventDefault();
      const newTab = directoryTabsStore.openTab(entry.path);
      directoryTabsStore.activateTab(newTab.id);
      fileListNavigation.navigate(entry.path);
      return;
    }
    if (e.shiftKey) {
      e.preventDefault();
      fileListActions.selectRange(index);
    } else if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      fileListActions.toggleEntrySelection(index);
    } else {
      fileListActions.selectEntry(index);
    }
    containerRef?.focus({ preventScroll: true });
  };

  const beginFileDrag = (
    event: PointerEvent,
    entry: FileEntry,
    index: number,
  ) => {
    if (!isFileDragStart(event.target, settingsStore.state.fileDragFromWholeRow)) {
      return;
    }
    const selected = isRowSelected(index) ? getSelectedEntries() : [entry];
    // Every drag starts as an in-app drag so the ghost is always visible.
    // `fileDragState` promotes it to a native OS drag when the pointer leaves
    // the window, or as soon as Alt is held.
    fileDragState.begin(event, {
      sourcePane: "primary",
      sourceDirectory: explorerStore.state.selectedPath ?? "",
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

  /** True when `index` is part of the current (possibly multi-row) selection. */
  const isRowSelected = (index: number) =>
    fileListStore.selectedIndices.includes(index);
  const cursorAttr = (index: number) =>
    fileListStore.selectedIndex === index ? "true" : undefined;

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
      paneStore.setFocusedPane("primary");
      typeAheadState.reset();
      containerRef?.focus({ preventScroll: true });
    }
    window.getSelection()?.removeAllRanges();
    startMarqueeSelection({
      event,
      container: event.currentTarget as HTMLElement,
      baseline: fileListStore.selectedIndices,
      onRect: setSelectionMarquee,
      onSelect: fileListActions.selectEntries,
      onStationaryRelease: () => {
        if (!startedOnRow) fileListActions.clearSelection();
      },
    });
  };

  const renderPrimaryFooter = (children?: JSX.Element) => (
    <PaneFooter
      entries={
        activeViewMode() === "tree" ? treeFileListEntries() : filteredAndSortedEntries()
      }
      selectedIndices={fileListStore.selectedIndices}
      path={explorerStore.state.selectedPath ?? ""}
    >
      {children}
    </PaneFooter>
  );

  /** All currently selected entries, in visible list order. */
  const getSelectedEntries = (): FileEntry[] => {
    const entries =
      activeViewMode() === "tree"
        ? treeFileListEntries()
        : filteredAndSortedEntries();
    return fileListStore.selectedIndices
      .map((i) => entries[i])
      .filter((e): e is FileEntry => Boolean(e));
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
      fileListActions.setFilterText("");
      fileListNavigation.navigate(entry.path);
      return;
    }
    void openFileWithPreferredApplication(entry);
  };

  // -------------------------------------------------------------------------
  // Tree view mode (§14 follow-up): expandable rows within the file lister's
  // "Tree" view, distinct from the Explorer sidebar tree. Each directory row
  // shows a twisty that lazily loads and expands its children in place, with
  // the same sortable/resizable metadata columns as List view.
  //
  // Selection model note: `fileListStore.selectedIndex` indexes into the
  // flat top-level `filteredAndSortedEntries()` array everywhere else in
  // this file (List/Grid/Icon views, keyboard nav, Details/Preview/Status
  // bar panels). Nested tree rows aren't part of that array, so they can't
  // be represented by it without a much larger refactor. Top-level tree rows
  // keep full selection support (same index-based model, nothing changes
  // for them). Nested rows get a separate, simpler local highlight signal
  // plus full context-menu support (rename/delete/copy/cut/paste, which all
  // operate on the `FileEntry` object directly, not an index) — clicking or
  // right-clicking a nested row clears the top-level selection first so
  // stale selections can't leak into bulk actions on the wrong entries.
  const [treeExpandedPaths, setTreeExpandedPaths] = createSignal<Set<string>>(
    new Set(),
  );
  const [treeChildrenCache, setTreeChildrenCache] = createSignal<
    Record<string, FileEntry[]>
  >({});
  const [treeLoadingPaths, setTreeLoadingPaths] = createSignal<Set<string>>(
    new Set(),
  );
  const [treeHighlightedPath, setTreeHighlightedPath] = createSignal<
    string | null
  >(null);
  // Tree view keyboard cursor after Ctrl+Arrow; null means it follows the selection.
  const [treeCursorPath, setTreeCursorPath] = createSignal<string | null>(null);
  const [treeAnnouncement, setTreeAnnouncement] = createSignal("");

  // Collapse/reset all tree state whenever the displayed directory changes —
  // stale expanded paths/cached children from a different directory would
  // otherwise linger (and could even collide by path with entries in the
  // new directory).
  createEffect(() => {
    void explorerStore.state.selectedPath;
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
                activeFileListPresentation().sortBy,
                activeFileListPresentation().sortAsc,
              ),
              depth + 2,
              false,
            );
          }
        }
      });
    };
    walk(
      explorerStore.state.selectedPath ?? "",
      treeFileListEntries(),
      0,
      true,
    );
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

  const handleTreeRowClick = (
    e: MouseEvent,
    row: TreeRow,
  ) => {
    if (row.type === "group") return;
    setTreeCursorPath(null);
    if (row.topLevelIndex >= 0) {
      setTreeHighlightedPath(null);
      handleRowClick(e, row.topLevelIndex, row.entry);
      return;
    }
    if (consumeMarqueeClick()) return;
    // Nested row: no multi-select/shift-range support yet (see note above) —
    // clear the top-level selection so Details/Preview/bulk actions don't
    // keep referencing a stale top-level row while a nested row looks
    // highlighted.
    fileListActions.clearSelection();
    setTreeHighlightedPath(row.entry.path);
    containerRef?.focus({ preventScroll: true });
  };

  const handleTreeRowContextMenu = (e: MouseEvent, row: TreeRow) => {
    if (row.type === "group") {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (row.topLevelIndex >= 0) {
      handleRowContextMenu(e, row.entry, row.topLevelIndex);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    setBackgroundContextMenu(null);
    fileListActions.clearSelection();
    setTreeHighlightedPath(row.entry.path);
    setFileContextMenu({
      entry: row.entry,
      x: e.clientX,
      y: e.clientY,
      modifiers: {
        alt: e.altKey,
        control: e.ctrlKey,
        meta: e.metaKey,
        shift: e.shiftKey,
      },
    });
    cancelProviderRequest?.();
    setProviderResults([]);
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
      createFileActionContext({
        entries: [row.entry],
        containingDirectory: currentPath(),
        screenPosition: { x: e.clientX, y: e.clientY },
        modifiers: {
          alt: e.altKey,
          control: e.ctrlKey,
          meta: e.metaKey,
          shift: e.shiftKey,
        },
      }),
      providers,
      setProviderResults,
    );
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

  /** Scrolls a tree row into view by its entry path (works for nested rows
   * too, unlike `scrollRowIntoView`, which keys off `data-row-index` — a
   * value that's `-1` and thus ambiguous for every nested row). */
  const scrollTreeRowIntoView = (path: string) => {
    if (typeof CSS === "undefined" || !CSS.escape) return;
    const row = tbodyRef?.querySelector<HTMLTableRowElement>(
      `tr[data-row-path="${CSS.escape(path)}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  };

  /** Index of the currently active row within `rows` (Tree view's flattened
   * row list), derived from whichever selection concept is currently active:
   * `treeHighlightedPath` for a nested row, or `fileListStore.selectedIndex`
   * for a top-level row. Returns null when nothing is selected/highlighted
   * or it's no longer present in `rows` (e.g. its parent got collapsed). */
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
    const selected = fileListStore.selectedIndex;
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

  /** Selects/highlights the row at `idx` in Tree view's flattened row list,
   * using the same top-level-vs-nested split as click handling. */
  const selectTreeRowAt = (rows: TreeRow[], idx: number) => {
    const row = rows[idx];
    if (!row || row.type === "group") return;
    setTreeCursorPath(null);
    if (row.topLevelIndex >= 0) {
      setTreeHighlightedPath(null);
      fileListActions.selectEntry(row.topLevelIndex);
    } else {
      fileListActions.clearSelection();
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
    if (row.topLevelIndex >= 0) fileListActions.moveCursor(row.topLevelIndex);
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
    if (isEnter) {
      handleRowDblClick(row.entry);
    } else if (row.topLevelIndex >= 0) {
      setTreeHighlightedPath(null);
      fileListActions.moveCursor(row.topLevelIndex);
      fileListActions.toggleCursorSelection();
    } else if (treeHighlightedPath() === row.entry.path) {
      setTreeHighlightedPath(null);
    } else {
      // Nested rows support only a single highlight, as with clicks.
      fileListActions.clearSelection();
      setTreeHighlightedPath(row.entry.path);
    }
    return true;
  };

  const loadDirectoryEntries = (
    path: string,
    mode: "foreground" | "background" = "foreground",
  ) => {
    const generation = beginDirectoryLoad(fileListActions);
    if (!isTauriRuntime()) {
      fileListActions.setEntries([]);
      return Promise.resolve();
    }

    if (mode === "foreground") {
      fileListActions.setLoading(true);
    }

    // A library has no directory behind it: it is an explicit list of paths,
    // which `list_paths` stats individually (skipping ones that have since
    // been moved or deleted).
    const libraryId = parseLibraryVirtualPath(path);
    if (libraryId) {
      const library = findLibraryById(
        workspaceStore.state.libraries,
        libraryId,
      );
      return invoke<DirectoryListing>("list_paths", {
        paths: library?.members ?? [],
      })
        .then((result) => {
          if (
            isCurrentDirectoryLoad(fileListActions, generation) &&
            explorerStore.state.selectedPath === path
          ) {
            if (mode === "foreground") {
              fileListActions.setEntries(result.entries);
            } else {
              fileListActions.reconcileEntries(result.entries);
            }
          }
        })
        .catch((err) => {
          if (
            isCurrentDirectoryLoad(fileListActions, generation) &&
            explorerStore.state.selectedPath === path
          ) {
            fileListActions.setError(String(err));
          }
        });
    }

    const command =
      path === VIRTUAL_TRASH_PATH ? "list_trash" : "list_directory";
    const args = path === VIRTUAL_TRASH_PATH ? undefined : { path };
    return invoke<DirectoryListing>(command, args)
      .then((result) => {
        if (
          isCurrentDirectoryLoad(fileListActions, generation) &&
          explorerStore.state.selectedPath === path
        ) {
          if (mode === "foreground") {
            fileListActions.setEntries(result.entries);
          } else {
            fileListActions.reconcileEntries(result.entries);
          }
        }
      })
      .catch((err) => {
        if (
          isCurrentDirectoryLoad(fileListActions, generation) &&
          explorerStore.state.selectedPath === path
        ) {
          fileListActions.setError(String(err));
        }
      });
  };

  const loadSecondaryDirectoryEntries = (
    path: string,
    mode: "foreground" | "background" = "foreground",
  ) => {
    const secondary = paneStore.getSecondaryController();
    const generation = beginDirectoryLoad(secondary.actions);
    if (mode === "foreground") {
      secondary.actions.setLoading(true);
    }
    return invoke<DirectoryListing>("list_directory", { path })
      .then((result) => {
        if (
          isCurrentDirectoryLoad(secondary.actions, generation) &&
          paneStore.state.orientation !== "single" &&
          paneStore.state.secondaryPath === path
        ) {
          if (mode === "foreground") {
            secondary.actions.setEntries(result.entries);
          } else {
            secondary.actions.reconcileEntries(result.entries);
          }
        }
      })
      .catch((error) => {
        if (
          isCurrentDirectoryLoad(secondary.actions, generation) &&
          paneStore.state.orientation !== "single" &&
          paneStore.state.secondaryPath === path
        ) {
          secondary.actions.setError(String(error));
        }
      });
  };

  const refreshActiveDirectory = () => {
    const requests: Promise<unknown>[] = [];
    const primaryPath = explorerStore.state.selectedPath;
    if (primaryPath) {
      requests.push(loadDirectoryEntries(primaryPath, "background"));
    }

    const secondaryPath = paneStore.state.secondaryPath;
    if (paneStore.state.orientation !== "single" && secondaryPath) {
      requests.push(loadSecondaryDirectoryEntries(secondaryPath, "background"));
    }
    return Promise.all(requests).then(() => undefined);
  };

  const showDirectoryWatcherWarning = () => {
    if (directoryWatcherWarningVisible) return;
    directoryWatcherWarningVisible = true;
    toastStore.show({
      message:
        "Automatic folder refresh is unavailable. Use Refresh to update the file list.",
      variant: "error",
    });
  };

  onMount(() => {
    void listenToDirectoryChanges(({ paths }) => {
      const primaryPath = explorerStore.state.selectedPath;
      if (primaryPath && paths.includes(primaryPath)) {
        void loadDirectoryEntries(primaryPath, "background");
      }

      const secondaryPath = paneStore.state.secondaryPath;
      if (
        paneStore.state.orientation !== "single" &&
        secondaryPath &&
        paths.includes(secondaryPath)
      ) {
        void loadSecondaryDirectoryEntries(secondaryPath, "background");
      }
    })
      .then((dispose) => {
        if (directoryWatcherDisposed) {
          dispose();
        } else {
          disposeDirectoryChanges = dispose;
        }
      })
      .catch(showDirectoryWatcherWarning);
  });

  createEffect(() => {
    const paths = getVisibleDirectoryWatchPaths({
      primaryPath: explorerStore.state.selectedPath,
      secondaryPath: paneStore.state.secondaryPath,
      splitVisible: paneStore.state.orientation !== "single",
    });
    void syncVisibleDirectoryWatches(paths)
      .then((result) => {
        if (result.unavailablePaths.length > 0) {
          showDirectoryWatcherWarning();
        } else {
          directoryWatcherWarningVisible = false;
        }
      })
      .catch(showDirectoryWatcherWarning);
  });

  const restoreTrashEntry = async (entry: FileEntry) => {
    if (!entry.isTrashed || !entry.trashId) return;
    try {
      await invoke("restore_trash_item", { trashId: entry.trashId });
      await refreshActiveDirectory();
      toastStore.show({
        message: `Restored ${entry.name} to ${entry.originalPath ?? "its original location"}`,
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Couldn't restore ${entry.name}: ${String(error)}`,
        variant: "error",
      });
    }
  };

  const setTimedOperationFeedback = (next: OperationFeedback | null) => {
    setOperationFeedback(next);
    if (operationFeedbackTimeout !== undefined) {
      window.clearTimeout(operationFeedbackTimeout);
    }
    if (next) {
      operationFeedbackTimeout = window.setTimeout(() => {
        setOperationFeedback(null);
      }, 2400);
    }
  };

  const validateOperationName = (value: string): string | null => {
    const result = validateLeafName(value);
    if (!result.ok) {
      setTimedOperationFeedback({ kind: "error", message: result.message });
      return null;
    }
    return result.name;
  };

  const selectEntryByPath = (path: string | null | undefined) => {
    if (!path) return;
    const index = filteredAndSortedEntries().findIndex(
      (entry) => entry.path === path,
    );
    if (index >= 0) {
      fileListActions.selectEntry(index);
      queueMicrotask(() => scrollRowIntoView(index));
    }
  };

  const buildErrorFeedbackMessage = buildErrorFeedbackMessagePure;

  /**
   * Builds the undo/redo closures for a completed single-item file
   * operation, used to feed the unified activity-history / undo-redo store
   * (MVP2 Phase 4, §3/§10). Best-effort: undo/redo re-issue the inverse/
   * original command rather than tracking a full transaction log, matching
   * the level of fidelity most file managers offer (e.g. redoing a copy
   * re-copies to the same target directory, which may re-trigger the
   * conflict policy rather than restoring the exact original copy).
   */
  const buildOperationUndoRedo = (
    operation: FileOperationRequest,
    response: FileOperationResponse,
  ): { undo?: () => Promise<void>; redo?: () => Promise<void> } => {
    switch (operation.kind) {
      case "rename": {
        const newPath = response.targetPath ?? operation.path;
        const oldLeaf = operation.path.split(/[/\\]/).pop() ?? operation.path;
        const newLeaf = response.targetPath?.split(/[/\\]/).pop() ?? operation.newName;
        return {
          undo: async () => {
            const result = await fileOperationCommands.rename(newPath, oldLeaf);
            if (!result.success) throw new Error(result.error ?? "Rename undo failed");
            await refreshActiveDirectory();
          },
          redo: async () => {
            const result = await fileOperationCommands.rename(operation.path, newLeaf);
            if (!result.success) throw new Error(result.error ?? "Rename redo failed");
            await refreshActiveDirectory();
          },
        };
      }
      case "delete": {
        const originalPath = operation.path;
        return {
          undo: async () => {
            await restoreFromTrash(originalPath);
            await refreshActiveDirectory();
          },
          redo: async () => {
            const result = await fileOperationCommands.delete(originalPath);
            if (!result.success) throw new Error(result.error ?? "Delete redo failed");
            await refreshActiveDirectory();
          },
        };
      }
      case "newFile":
      case "newFolder": {
        const targetPath = response.targetPath;
        if (!targetPath) return {};
        return {
          undo: async () => {
            const result = await fileOperationCommands.permanentDelete(targetPath);
            if (!result.success) throw new Error(result.error ?? "Create undo failed");
            await refreshActiveDirectory();
          },
          redo: async () => {
            const result =
              operation.kind === "newFile"
                ? await fileOperationCommands.newFile(operation.directory, operation.name)
                : await fileOperationCommands.newFolder(operation.directory, operation.name);
            if (!result.success) throw new Error(result.error ?? "Create redo failed");
            await refreshActiveDirectory();
          },
        };
      }
      case "copy": {
        const targetPath = response.targetPath;
        if (!targetPath || response.skipped) return {};
        return {
          undo: async () => {
            const result = await fileOperationCommands.permanentDelete(targetPath);
            if (!result.success) throw new Error(result.error ?? "Copy undo failed");
            await refreshActiveDirectory();
          },
          redo: async () => {
            const result = await fileOperationCommands.copy(
              operation.sourcePath,
              operation.targetDirectory,
            );
            if (!result.success) throw new Error(result.error ?? "Copy redo failed");
            await refreshActiveDirectory();
          },
        };
      }
      case "cut": {
        const targetPath = response.targetPath;
        if (!targetPath || response.skipped) return {};
        const originalSourcePath = operation.sourcePath;
        const originalSourceDir = originalSourcePath
          .split(/[/\\]/)
          .slice(0, -1)
          .join("/");
        return {
          undo: async () => {
            const result = await fileOperationCommands.cut(targetPath, originalSourceDir);
            if (!result.success) throw new Error(result.error ?? "Move undo failed");
            await refreshActiveDirectory();
          },
          redo: async () => {
            const result = await fileOperationCommands.cut(
              originalSourcePath,
              operation.targetDirectory,
            );
            if (!result.success) throw new Error(result.error ?? "Move redo failed");
            await refreshActiveDirectory();
          },
        };
      }
      default:
        return {};
    }
  };

  const applyOptimisticDelete = (entries: FileEntry[]): (() => void) => {
    const previousEntries = [...fileListStore.entries];
    const previousSelectedIndex = fileListStore.selectedIndex;
    const deletedPaths = new Set(entries.map((e) => e.path));
    const nextEntries = previousEntries.filter(
      (item) => !deletedPaths.has(item.path),
    );

    fileListActions.setEntries(nextEntries);
    if (nextEntries.length > 0 && previousSelectedIndex !== null) {
      const nextIndex = Math.max(
        0,
        Math.min(previousSelectedIndex, nextEntries.length - 1),
      );
      fileListActions.selectEntry(nextIndex);
      queueMicrotask(() => scrollRowIntoView(nextIndex));
    }

    return () => {
      fileListActions.setEntries(previousEntries);
      if (
        previousSelectedIndex !== null &&
        previousSelectedIndex >= 0 &&
        previousSelectedIndex < previousEntries.length
      ) {
        fileListActions.selectEntry(previousSelectedIndex);
        queueMicrotask(() => scrollRowIntoView(previousSelectedIndex));
      }
    };
  };

  const applyOptimisticCreate = (
    directory: string,
    name: string,
    isDirectory: boolean,
  ): (() => void) | null => {
    if (explorerStore.state.selectedPath !== directory) {
      return null;
    }

    const previousEntries = [...fileListStore.entries];
    const previousSelectedIndex = fileListStore.selectedIndex;
    const optimisticPath = buildChildPath(directory, name);

    if (previousEntries.some((entry) => entry.path === optimisticPath)) {
      return null;
    }

    const optimisticEntry: FileEntry = {
      name,
      path: optimisticPath,
      isDirectory,
      hidden: false,
      size: 0,
      modified: Math.floor(Date.now() / 1000),
      created: Math.floor(Date.now() / 1000),
      accessed: Math.floor(Date.now() / 1000),
      readonly: false,
    };

    fileListActions.setEntries([...previousEntries, optimisticEntry]);
    selectEntryByPath(optimisticPath);

    return () => {
      fileListActions.setEntries(previousEntries);
      if (
        previousSelectedIndex !== null &&
        previousSelectedIndex >= 0 &&
        previousSelectedIndex < previousEntries.length
      ) {
        fileListActions.selectEntry(previousSelectedIndex);
        queueMicrotask(() => scrollRowIntoView(previousSelectedIndex));
      }
    };
  };

  const runFileOperation = async (
    operation: FileOperationRequest,
    options?: FileOperationRunOptions,
  ): Promise<FileOperationResponse> => {
    const rollback = options?.optimisticApply?.() ?? null;

    let response;
    switch (operation.kind) {
      case "rename":
        response = await fileOperationCommands.rename(
          operation.path,
          operation.newName,
        );
        break;
      case "delete":
        response = await fileOperationCommands.delete(operation.path);
        break;
      case "newFile":
        response = await fileOperationCommands.newFile(
          operation.directory,
          operation.name,
        );
        break;
      case "newFolder":
        response = await fileOperationCommands.newFolder(
          operation.directory,
          operation.name,
        );
        break;
      case "copy":
        response = await fileOperationCommands.copy(
          operation.sourcePath,
          operation.targetDirectory,
        );
        break;
      case "cut":
        response = await fileOperationCommands.cut(
          operation.sourcePath,
          operation.targetDirectory,
        );
        break;
      default:
        response = {
          success: false,
          skipped: false,
          operation: "unknown",
          sourcePath: null,
          targetPath: null,
          error: "Unsupported file operation",
        };
        break;
    }

    if (!response.success) {
      rollback?.();
      await refreshActiveDirectory();
      const errorMessage = buildErrorFeedbackMessage(response, operation);
      setTimedOperationFeedback({
        kind: "error",
        message: errorMessage,
      });
      activityHistoryStore.record({
        message: errorMessage,
        variant: "error",
      });
      return response;
    }

    await refreshActiveDirectory();
    selectEntryByPath(response.targetPath ?? response.sourcePath);
    const successMessage =
      typeof options?.successMessage === "function"
        ? options.successMessage(response)
        : options?.successMessage;
    const finalMessage =
      successMessage ?? `${response.operation} completed successfully.`;
    setTimedOperationFeedback({
      kind: "success",
      message: finalMessage,
    });
    if (!response.skipped) {
      const { undo, redo } = buildOperationUndoRedo(operation, response);
      activityHistoryStore.record({
        message: finalMessage,
        variant: "success",
        undo,
        redo,
      });
    }
    return response;
  };

  /**
   * Runs delete across one or more entries sequentially (rather than
   * `Promise.all`) so a large multi-select delete can show real "N of M"
   * progress and be cancelled mid-flight — items already processed before
   * a cancel stay deleted; anything not yet reached is skipped. Reuses the
   * same single-item `fileOperationCommands.delete`/`permanentDelete`
   * handlers used by the rename/copy/cut/new-file/new-folder flows above.
   * `permanent` bypasses the OS trash entirely (irreversible — no undo is
   * recorded in that case).
   */
  const runBulkDelete = async (
    entries: FileEntry[],
    permanent = false,
  ): Promise<void> => {
    if (entries.length === 0) return;

    const rollback = applyOptimisticDelete(entries);
    const command = permanent
      ? fileOperationCommands.permanentDelete
      : fileOperationCommands.delete;

    let cancelled = false;
    let progressToastId: string | null = null;
    if (entries.length > 1) {
      progressToastId = toastStore.show({
        message: `Deleting 0 of ${entries.length} items…`,
        variant: "info",
        durationMs: null,
        action: {
          label: "Cancel",
          onAction: () => {
            cancelled = true;
          },
        },
      });
    }

    const results: FileOperationResponse[] = [];
    const processedEntries: FileEntry[] = [];
    for (const entry of entries) {
      if (cancelled) break;
      results.push(await command(entry.path));
      processedEntries.push(entry);
      if (progressToastId) {
        toastStore.dismiss(progressToastId);
        if (!cancelled && processedEntries.length < entries.length) {
          progressToastId = toastStore.show({
            message: `Deleting ${processedEntries.length} of ${entries.length} items…`,
            variant: "info",
            durationMs: null,
            action: {
              label: "Cancel",
              onAction: () => {
                cancelled = true;
              },
            },
          });
        } else {
          progressToastId = null;
        }
      }
    }
    if (progressToastId) {
      toastStore.dismiss(progressToastId);
    }

    const failures = results.filter((r) => !r.success);
    const succeeded = processedEntries.filter(
      (_entry, index) => results[index]?.success,
    );

    if (failures.length > 0 || cancelled) {
      rollback();
      await refreshActiveDirectory();
      const message = cancelled
        ? `Delete cancelled after ${succeeded.length} of ${entries.length} items.`
        : failures.length === results.length
          ? `Failed to delete ${failures.length === 1 ? "item" : `${failures.length} items`}: ${failures[0].error ?? "unknown error"}`
          : `Deleted ${succeeded.length} of ${entries.length} items — ${failures.length} failed.`;
      setTimedOperationFeedback({ kind: cancelled ? "info" : "error", message });
      activityHistoryStore.record({
        message,
        variant: cancelled ? "info" : "error",
      });
      return;
    }

    await refreshActiveDirectory();
    fileListActions.clearSelection();
    const successMessage =
      entries.length === 1
        ? `Deleted ${entries[0].name}`
        : `Deleted ${entries.length} items`;
    setTimedOperationFeedback({
      kind: "success",
      message: successMessage,
    });

    const deletedPaths = succeeded.map((entry) => entry.path);
    activityHistoryStore.record({
      message: successMessage,
      variant: "success",
      undo: permanent
        ? undefined
        : async () => {
            const restoreResults = await Promise.allSettled(
              deletedPaths.map((path) => restoreFromTrash(path)),
            );
            const anyFailed = restoreResults.some((r) => r.status === "rejected");
            await refreshActiveDirectory();
            if (anyFailed) {
              throw new Error("One or more items could not be restored from trash");
            }
          },
      redo: permanent
        ? undefined
        : async () => {
            await Promise.all(deletedPaths.map((path) => fileOperationCommands.delete(path)));
            await refreshActiveDirectory();
          },
    });
  };

  type FileContextMenuState = {
    entry: FileEntry;
    x: number;
    y: number;
    modifiers: {
      alt: boolean;
      control: boolean;
      meta: boolean;
      shift: boolean;
    };
  } | null;
  type BackgroundContextMenuState = {
    directory: string;
    x: number;
    y: number;
  } | null;
  type TabStripContextMenuState = {
    tabId: string;
    x: number;
    y: number;
  } | null;
  const [fileContextMenu, setFileContextMenu] =
    createSignal<FileContextMenuState>(null);
  const [providerResults, setProviderResults] = createSignal<
    ProviderActionResult[]
  >([]);
  const providerRequestCoordinator = new ProviderRequestCoordinator();
  let cancelProviderRequest: (() => void) | null = null;
  let nativeContextMenuRequest = 0;
  const [backgroundContextMenu, setBackgroundContextMenu] =
    createSignal<BackgroundContextMenuState>(null);
  const [tabStripContextMenu, setTabStripContextMenu] =
    createSignal<TabStripContextMenuState>(null);
  /** Whether the inline "Add to Library" group in the file menu is expanded. */
  const [addToLibraryOpen, setAddToLibraryOpen] = createSignal(false);
  type ClipboardOperation = {
    kind: "copy" | "cut";
    sourcePaths: string[];
  };
  const [clipboardOperation, setClipboardOperation] =
    createSignal<ClipboardOperation | null>(null);

  const quickAccessLabel = (): string =>
    explorerStore.state.sections.find((section) => section.id === "favorites")
      ?.label ?? "Favorites";

  const restorePrimaryPaneFocus = () => {
    paneStore.setFocusedPane("primary");
    queueMicrotask(() => containerRef?.focus({ preventScroll: true }));
  };

  const handleRowContextMenu = (
    e: MouseEvent,
    entry: FileEntry,
    index: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    // Right-click focuses its pane, so the shared pane-scoped commands the
    // menu delegates to resolve against the pane the user pointed at.
    paneStore.setFocusedPane("primary");
    setBackgroundContextMenu(null);
    // Right-clicking a row outside the current multi-selection collapses the
    // selection to just that row (standard file-manager behavior). Right-
    // clicking a row that's already part of the selection preserves it so
    // bulk actions (copy/cut/delete) apply to the whole selection.
    if (!isRowSelected(index)) {
      fileListActions.selectEntry(index);
    }
    const modifiers = {
      alt: e.altKey,
      control: e.ctrlKey,
      meta: e.metaKey,
      shift: e.shiftKey,
    };
    const menuState = { entry, x: e.clientX, y: e.clientY, modifiers };
    const requestId = ++nativeContextMenuRequest;

    cancelProviderRequest?.();
    setProviderResults([]);
    const selected = getSelectedEntries();
    const entries = selected.length > 0 ? selected : [entry];
    const context = createFileActionContext({
      entries,
      containingDirectory: currentPath(),
      screenPosition: { x: e.clientX, y: e.clientY },
      modifiers,
    });
    if (isWindowsNativeMenuEnabled(settingsStore.state.contextMenu)) {
      const tychoActions = getWindowsNativeTychoActions(
        createTychoRowActions({
          selectionCount: fileListStore.selectedIndices.length,
          isDirectory: entry.isDirectory,
          isTrashed: Boolean(entry.isTrashed),
          canPaste: canPaste(),
          canExtractZip:
            selected.length === 1 &&
            !entry.isDirectory &&
            !entry.isTrashed &&
            entry.name.toLowerCase().endsWith(".zip"),
          generatedExtractFolderName: createGeneratedExtractFolderName(
            entry.name,
            fileListStore.entries.map((candidate) => candidate.name),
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
            setFileContextMenu(menuState);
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
          setFileContextMenu(null);
          return invokeWindowsShellMenu(
            nativeMenuAction,
            context,
            trace,
            tychoActions.map((action) => action.id),
          ).then(async (result) => {
            if (result?.outcome === "invoked") {
              await refreshActiveDirectory();
              return;
            }
            if (result?.outcome !== "tychoCommand" || !result.tychoCommandId) {
              restorePrimaryPaneFocus();
              return;
            }

            const tychoAction = tychoActions.find(
              (action) => action.id === result.tychoCommandId,
            );
            if (!tychoAction) {
              restorePrimaryPaneFocus();
              return;
            }
            setFileContextMenu(menuState);
            invokeRowMenuAction(tychoAction);
          });
        })
        .catch(() => {
          if (requestId === nativeContextMenuRequest) {
            setFileContextMenu(menuState);
          }
        });
      return;
    }
    setFileContextMenu(menuState);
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

  const handleBackgroundContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest(".file-list-row")) return;

    const directory = currentPath();
    if (!directory) return;

    e.preventDefault();
    e.stopPropagation();
    setFileContextMenu(null);
    setBackgroundContextMenu({ directory, x: e.clientX, y: e.clientY });
  };

  const handleTabStripContextMenu = (tabId: string, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFileContextMenu(null);
    setBackgroundContextMenu(null);
    setTabStripContextMenu({ tabId, x: e.clientX, y: e.clientY });
  };

  /** Moves a tab to the secondary pane via the tab-strip context menu (appends to the end — no drop-position gesture here). */
  const moveTabToSecondaryPane = (tabId: string) => {
    paneStore.moveTabAcrossPanes(tabId, "primary", "secondary", null, "after");
    setTabStripContextMenu(null);
  };

  const dismissContextMenus = () => {
    cancelProviderRequest?.();
    cancelProviderRequest = null;
    setProviderResults([]);
    setFileContextMenu(null);
    setBackgroundContextMenu(null);
    setTabStripContextMenu(null);
    setAddToLibraryOpen(false);
  };

  /** Library currently being browsed, when the active path is a library. */
  const activeLibraryId = (): string | null =>
    parseLibraryVirtualPath(explorerStore.state.selectedPath ?? "");

  /**
   * Every library the selection can be added to, platform-discovered ones
   * included — adding to one of those adopts it into user-editable state.
   */
  const libraryTargets = (): LibraryMenuTarget[] =>
    libraryMenuTargets(
      mergeLibrarySection(
        explorerStore.state.platformLibraries,
        workspaceStore.state.libraries,
        workspaceStore.state.hiddenLibraryIds,
      ),
    );

  const addSelectionToLibrary = (target: LibraryMenuTarget) => {
    const current = fileContextMenu();
    if (!current) return;
    const selected = getSelectedEntries();
    const entries = selected.length > 0 ? selected : [current.entry];
    const added = workspaceStore.addToLibrary(
      target.id,
      entries.map((entry) => entry.path),
      target.seed,
    );
    dismissContextMenus();
    toastStore.show({
      variant: added > 0 ? "success" : "info",
      message:
        added > 0
          ? `Added ${added} item${added === 1 ? "" : "s"} to ${target.label}.`
          : `Already in ${target.label}.`,
      durationMs: 3000,
    });
  };

  const removeSelectionFromLibrary = (libraryId: string) => {
    const current = fileContextMenu();
    if (!current) return;
    const selected = getSelectedEntries();
    const entries = selected.length > 0 ? selected : [current.entry];
    for (const entry of entries) {
      workspaceStore.removeFromLibrary(libraryId, entry.path);
    }
    dismissContextMenus();
    void refreshActiveDirectory();
    toastStore.show({
      variant: "info",
      message: `Removed ${entries.length} item${entries.length === 1 ? "" : "s"} from the library. Nothing was deleted.`,
      durationMs: 4000,
    });
  };

  const closeOperationDialog = (force = false) => {
    if (isOperationDialogSubmitting() && !force) {
      return;
    }

    setOperationDialog(null);
    setOperationDialogName("");
    queueMicrotask(() => containerRef?.focus({ preventScroll: true }));
  };

  const openRenameDialog = (entry: FileEntry) => {
    setOperationDialog({ kind: "rename", entry });
    setOperationDialogName(entry.name);
  };

  const openOpenWithDialog = async (entry: FileEntry) => {
    dismissContextMenus();
    if (!isTauriRuntime()) {
      toastStore.show({
        message: "Open With is available in the desktop app.",
        variant: "info",
      });
      return;
    }

    try {
      const options = await getOpenWithOptions(entry.path);
      if (!options.supported) {
        toastStore.show({
          message:
            "Choosing an application is not available on this platform yet.",
          variant: "info",
        });
        return;
      }
      if (options.applications.length === 0) {
        toastStore.show({
          message: `No registered applications can open ${entry.name}.`,
          variant: "info",
        });
        return;
      }

      const extension = getFileExtension(entry.name);
      const remembered = extension
        ? settingsStore.state.openWithAssociations[extension]
        : undefined;
      const selected = options.applications.some(
        (application) => application.id === remembered?.applicationId,
      )
        ? remembered!.applicationId
        : (options.applications.find((application) => application.isDefault)
            ?.id ?? options.applications[0].id);
      setSelectedOpenWithApplicationId(selected);
      setRememberOpenWith(Boolean(remembered && extension));
      setOpenWithDialog({ entry, options });
    } catch (error) {
      toastStore.show({
        message: `Couldn't find applications for ${entry.name}: ${String(error)}`,
        variant: "error",
      });
    }
  };

  const submitOpenWithDialog = async () => {
    const dialog = openWithDialog();
    if (!dialog) return;
    const application = dialog.options.applications.find(
      (candidate) => candidate.id === selectedOpenWithApplicationId(),
    );
    if (!application) return;

    try {
      await openWithApplication(dialog.entry.path, application.id);
      const extension = getFileExtension(dialog.entry.name);
      if (rememberOpenWith() && extension) {
        settingsStore.setOpenWithAssociation(extension, {
          applicationId: application.id,
          applicationName: application.name,
        });
      }
      toastStore.show({
        message: `Opened ${dialog.entry.name} with ${application.name}.`,
        variant: "success",
      });
      setOpenWithDialog(null);
    } catch (error) {
      toastStore.show({
        message: `Couldn't open ${dialog.entry.name}: ${String(error)}`,
        variant: "error",
      });
    }
  };

  const batchRenamePlan = createMemo(() => {
    const dialog = operationDialog();
    if (dialog?.kind !== "batchRename") return null;
    return createBatchRenamePlan(
      dialog.entries,
      fileListStore.entries,
      batchRenameOptions(),
    );
  });

  const openBatchRenameDialog = (entries: FileEntry[]) => {
    if (entries.length < 2) return;
    setBatchRenameOptions({
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      insertion: { ...DEFAULT_BATCH_RENAME_OPTIONS.insertion },
      numbering: { ...DEFAULT_BATCH_RENAME_OPTIONS.numbering },
    });
    setOperationDialog({ kind: "batchRename", entries });
  };

  const batchRenameInsertionExample = () => {
    const dialog = operationDialog();
    if (dialog?.kind !== "batchRename" || dialog.entries.length === 0) {
      return "";
    }
    const entry = dialog.entries[0];
    const options = batchRenameOptions();
    const example = createBatchRenamePlan([entry], [entry], {
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      insertion: {
        text: options.insertion.text || "_text",
        position: options.insertion.position,
      },
      numbering: { ...DEFAULT_BATCH_RENAME_OPTIONS.numbering },
    }).items[0];
    return example ? `${entry.name} → ${example.nextName}` : "";
  };

  const insertBatchRenameReplacementToken = (token: string) => {
    const current = batchRenameOptions().replace;
    const selectionStart = batchReplaceInputRef?.selectionStart ?? current.length;
    const selectionEnd = batchReplaceInputRef?.selectionEnd ?? selectionStart;
    const next = `${current.slice(0, selectionStart)}${token}${current.slice(selectionEnd)}`;
    const nextCaret = selectionStart + token.length;
    setBatchRenameOptions((options) => ({ ...options, replace: next }));
    queueMicrotask(() => {
      batchReplaceInputRef?.focus();
      batchReplaceInputRef?.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const openDeleteDialog = (entries: FileEntry[], permanent = false) => {
    if (entries.length === 0) return;
    setOperationDialog({ kind: "delete", entries, permanent });
    setOperationDialogName(entries[0].name);
  };

  const runBatchRename = async (
    items: readonly BatchRenamePreviewItem[],
  ): Promise<void> => {
    const changedItems = items.filter(
      (item) => item.nextName !== item.entry.name,
    );
    const completed: Array<{
      item: BatchRenamePreviewItem;
      targetPath: string;
    }> = [];

    for (const item of changedItems) {
      const response = await fileOperationCommands.rename(
        item.entry.path,
        item.nextName,
      );
      if (!response.success || !response.targetPath) {
        for (const successful of [...completed].reverse()) {
          await fileOperationCommands.rename(
            successful.targetPath,
            successful.item.entry.name,
          );
        }
        await refreshActiveDirectory();
        const message = response.error ?? "Batch rename failed.";
        setTimedOperationFeedback({ kind: "error", message });
        activityHistoryStore.record({ message, variant: "error" });
        return;
      }
      completed.push({ item, targetPath: response.targetPath });
    }

    await refreshActiveDirectory();
    const message = `Renamed ${completed.length} item${completed.length === 1 ? "" : "s"}.`;
    setTimedOperationFeedback({ kind: "success", message });
    activityHistoryStore.record({
      message,
      variant: "success",
      undo: async () => {
        for (const successful of [...completed].reverse()) {
          const result = await fileOperationCommands.rename(
            successful.targetPath,
            successful.item.entry.name,
          );
          if (!result.success)
            throw new Error(result.error ?? "Batch rename undo failed");
        }
        await refreshActiveDirectory();
      },
      redo: async () => {
        for (const successful of completed) {
          const result = await fileOperationCommands.rename(
            successful.item.entry.path,
            successful.item.nextName,
          );
          if (!result.success)
            throw new Error(result.error ?? "Batch rename redo failed");
        }
        await refreshActiveDirectory();
      },
    });
  };

  const openCreateDialog = (
    kind: "newFile" | "newFolder",
    directory: string,
  ) => {
    setOperationDialog({ kind, directory });
    setOperationDialogName(kind === "newFile" ? "untitled.txt" : "New Folder");
  };

  const submitOperationDialog = async () => {
    const dialog = operationDialog();
    if (!dialog || isOperationDialogSubmitting()) {
      return;
    }

    // Guard against submitting with invalid state (e.g. Enter pressed while
    // inline validation shows an error). The confirm button is already disabled
    // in this state, but Enter on the dialog element bypasses that guard.
    if (!operationDialogCanSubmit()) {
      return;
    }

    setIsOperationDialogSubmitting(true);
    try {
      if (dialog.kind === "batchRename") {
        const plan = batchRenamePlan();
        if (!plan || plan.errors.length > 0 || !plan.hasChanges) return;
        await runBatchRename(plan.items);
        closeOperationDialog(true);
        return;
      }

      if (dialog.kind === "rename") {
        const nextName = validateOperationName(operationDialogName());
        if (!nextName) {
          return;
        }

        if (nextName === dialog.entry.name) {
          closeOperationDialog(true);
          return;
        }

        await runFileOperation(
          {
            kind: "rename",
            path: dialog.entry.path,
            newName: nextName,
          },
          {
            successMessage: `Renamed to ${nextName}`,
          },
        );
        closeOperationDialog(true);
        return;
      }

      if (dialog.kind === "delete") {
        await runBulkDelete(dialog.entries, dialog.permanent ?? false);
        closeOperationDialog(true);
        return;
      }

      const nextName = validateOperationName(operationDialogName());
      if (!nextName) {
        return;
      }

      await runFileOperation(
        {
          kind: dialog.kind,
          directory: dialog.directory,
          name: nextName,
        },
        {
          optimisticApply: () =>
            applyOptimisticCreate(
              dialog.directory,
              nextName,
              dialog.kind === "newFolder",
            ),
          successMessage:
            dialog.kind === "newFile"
              ? `Created file ${nextName}`
              : `Created folder ${nextName}`,
        },
      );
      closeOperationDialog(true);
    } finally {
      setIsOperationDialogSubmitting(false);
    }
  };

  const operationDialogTitle = () => {
    const dialog = operationDialog();
    if (!dialog) return "";
    if (dialog.kind === "batchRename") return "Batch Rename";
    if (dialog.kind === "rename") return "Rename";
    if (dialog.kind === "delete") return "Delete";
    return dialog.kind === "newFile" ? "New File" : "New Folder";
  };

  const operationDialogConfirmLabel = () => {
    if (isOperationDialogSubmitting()) {
      return "Working...";
    }

    const dialog = operationDialog();
    if (!dialog) return "Confirm";
    if (dialog.kind === "batchRename") return "Rename Items";
    if (dialog.kind === "delete") return "Delete";
    if (dialog.kind === "rename") return "Rename";
    return "Create";
  };

  const operationDialogAriaLabel = () => {
    const dialog = operationDialog();
    if (!dialog) return "File operation";
    if (dialog.kind === "batchRename") return "Batch rename selected items";
    if (dialog.kind === "rename") return "Rename item";
    if (dialog.kind === "delete") return "Delete item";
    return dialog.kind === "newFile" ? "Create new file" : "Create new folder";
  };

  const operationDialogDeleteMessage = () => {
    const dialog = operationDialog();
    if (!dialog || dialog.kind !== "delete") {
      return "";
    }

    const verb = dialog.permanent ? "Permanently delete" : "Delete";
    if (dialog.entries.length === 1) {
      const entry = dialog.entries[0];
      return `${verb} ${entry.isDirectory ? "folder" : "file"} "${entry.name}"?`;
    }

    return `${verb} ${dialog.entries.length} selected items?`;
  };

  const operationDialogDescription = () => {
    const dialog = operationDialog();
    if (!dialog) return "";
    if (dialog.kind === "batchRename") {
      return "Configure a preview, resolve every conflict, then rename the selected items as one undoable operation.";
    }
    if (dialog.kind === "rename") {
      return "Choose a new name for the selected item.";
    }
    if (dialog.kind === "delete") {
      return dialog.permanent
        ? "This action permanently removes the item from disk, bypassing the trash. It cannot be undone."
        : "This moves the item to the trash — it can be restored from there, or undone from the toast/activity history.";
    }
    return dialog.kind === "newFile"
      ? "Create a new file in the current directory."
      : "Create a new folder in the current directory.";
  };

  const operationDialogCanSubmit = () => {
    if (isOperationDialogSubmitting()) {
      return false;
    }

    const dialog = operationDialog();
    if (!dialog) {
      return false;
    }

    if (dialog.kind === "batchRename") {
      const plan = batchRenamePlan();
      return Boolean(plan?.hasChanges && plan.errors.length === 0);
    }

    if (dialog.kind === "delete") {
      return true;
    }

    const nextName = validateLeafName(operationDialogName());
    if (!nextName.ok) {
      return false;
    }

    if (dialog.kind === "rename") {
      return nextName.name !== dialog.entry.name;
    }

    return true;
  };

  const operationDialogNameValidationMessage = () => {
    const dialog = operationDialog();
    if (!dialog || dialog.kind === "delete" || dialog.kind === "batchRename") {
      return "";
    }

    const result = validateLeafName(operationDialogName());
    if (!result.ok) {
      return result.message;
    }

    if (dialog.kind === "rename" && result.name === dialog.entry.name) {
      return "Name is unchanged.";
    }

    return "";
  };

  const operationDialogNamePlaceholder = () => {
    const dialog = operationDialog();
    if (!dialog || dialog.kind === "delete" || dialog.kind === "batchRename") {
      return "";
    }

    if (dialog.kind === "rename") {
      return dialog.entry.name;
    }

    return dialog.kind === "newFile" ? "untitled.txt" : "New Folder";
  };

  const operationDialogIsDanger = () => {
    const dialog = operationDialog();
    return dialog?.kind === "delete";
  };

  const openRowInNewTab = (path: string) => {
    const newTab = directoryTabsStore.openTab(path);
    directoryTabsStore.activateTab(newTab.id);
    fileListNavigation.navigate(path);
    setFileContextMenu(null);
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
    paneStore.setFocusedPane("primary");
    openRowInNewTab(path);
  };

  const getSelectedEntry = () => {
    const current = fileListStore.selectedIndex;
    const entries = filteredAndSortedEntries();
    if (current === null || !entries[current]) {
      return null;
    }
    return entries[current];
  };

  const renameEntry = (entry: FileEntry) => {
    openRenameDialog(entry);
  };

  const deleteEntries = (entries: FileEntry[]) => {
    openDeleteDialog(entries, false);
  };

  const deleteEntriesPermanently = (entries: FileEntry[]) => {
    openDeleteDialog(entries, true);
  };

  const renameEntryFromContext = () => {
    const current = fileContextMenu();
    if (!current) return;
    // Rename is a single-item action — no-op when multiple rows are selected.
    if (fileListStore.selectedIndices.length > 1) return;
    dismissContextMenus();
    renameEntry(current.entry);
  };

  const batchRenameEntriesFromContext = () => {
    const current = fileContextMenu();
    if (!current) return;
    const selected = getSelectedEntries();
    dismissContextMenus();
    openBatchRenameDialog(selected.length > 1 ? selected : [current.entry]);
  };

  const deleteEntryFromContext = () => {
    const current = fileContextMenu();
    if (!current) return;
    const selected = getSelectedEntries();
    dismissContextMenus();
    deleteEntries(selected.length > 0 ? selected : [current.entry]);
  };

  const deleteEntryPermanentlyFromContext = () => {
    const current = fileContextMenu();
    if (!current) return;
    const selected = getSelectedEntries();
    dismissContextMenus();
    deleteEntriesPermanently(selected.length > 0 ? selected : [current.entry]);
  };

  const queueClipboardOperation = (kind: "copy" | "cut") => {
    const current = fileContextMenu();
    if (!current) return;

    const selected = getSelectedEntries();
    const entries = selected.length > 0 ? selected : [current.entry];

    queueClipboardEntries(kind, entries);
    dismissContextMenus();
  };

  const queueClipboardEntries = (
    kind: "copy" | "cut",
    entries: FileEntry[],
  ) => {
    if (entries.length === 0) return;
    setClipboardOperation({
      kind,
      sourcePaths: entries.map((entry) => entry.path),
    });
    setTimedOperationFeedback({
      kind: "info",
      message:
        entries.length === 1
          ? `${kind === "copy" ? "Copied" : "Cut"} ${entries[0].name}`
          : `${kind === "copy" ? "Copied" : "Cut"} ${entries.length} items`,
    });
  };

  const resolveConflicts = (
    kind: ConflictDialogState["kind"],
    conflictNames: string[],
  ): Promise<ConflictChoice> => {
    return new Promise((resolve) => {
      conflictResolve = resolve;
      setConflictDialog({ kind, conflictNames });
    });
  };

  const chooseConflictResolution = (choice: ConflictChoice) => {
    setConflictDialog(null);
    conflictResolve?.(choice);
    conflictResolve = null;
  };

  const transferIntoDirectory = async (
    kind: "copy" | "cut",
    sourcePaths: string[],
    targetDirectory: string,
    targetPane: "primary" | "secondary" = "primary",
  ) => {
    if (sourcePaths.length === 0) return;

    const normalize = (value: string) =>
      value.replace(/\\/g, "/").replace(/\/+$/, "");
    const normalizedTarget = normalize(targetDirectory);
    const conflictingSource = sourcePaths.find((sourcePath) => {
      const normalizedSource = normalize(sourcePath);
      return (
        normalizedTarget === normalizedSource ||
        normalizedTarget.startsWith(`${normalizedSource}/`)
      );
    });
    if (conflictingSource) {
      setTimedOperationFeedback({
        kind: "error",
        message: "Cannot paste into the same path or its child path.",
      });
      return;
    }

    // Use whichever pane owns the destination when its displayed directory
    // is the target. Folder-row targets retain the backend's safe auto-rename
    // fallback because their children are not necessarily loaded.
    let conflictPolicy: ConflictPolicy | undefined;
    const displayedTarget =
      targetPane === "primary"
        ? explorerStore.state.selectedPath
        : paneStore.state.secondaryPath;
    if (normalizedTarget === normalize(displayedTarget ?? "")) {
      const targetEntries =
        targetPane === "primary"
          ? fileListStore.entries
          : paneStore.getSecondaryController().state.entries;
      const existingNames = new Set(targetEntries.map((e) => e.name));
      const conflictNames = sourcePaths
        .map((sourcePath) => sourcePath.split(/[/\\]/).pop() ?? sourcePath)
        .filter((name) => existingNames.has(name));
      if (conflictNames.length > 0) {
        const choice = await resolveConflicts(kind, conflictNames);
        if (choice === "cancel") return;
        conflictPolicy = choice;
      }
    }

    dismissContextMenus();

    // Bulk paste runs the same single-path copy/cut command handlers used
    // by the single-item flow, once per selected source path.
    const command =
      kind === "copy" ? fileOperationCommands.copy : fileOperationCommands.cut;
    // Run a batch in order. Besides making results deterministic, this lets
    // each Keep Both operation observe the filename allocated by the prior
    // item (`name`, `name (1)`, `name (2)`, …) instead of racing multiple
    // filesystem checks for the same available suffix.
    const results: FileOperationResponse[] = [];
    for (const sourcePath of sourcePaths) {
      results.push(await command(sourcePath, targetDirectory, conflictPolicy));
    }
    const failures = results.filter((r) => !r.success);

    await refreshActiveDirectory();

    let successMessage: string | null = null;
    if (failures.length > 0) {
      setTimedOperationFeedback({
        kind: "error",
        message:
          failures.length === results.length
            ? `Failed to ${kind === "copy" ? "copy" : "move"}: ${failures[0].error ?? "unknown error"}`
            : `${kind === "copy" ? "Copied" : "Moved"} ${results.length - failures.length} of ${results.length} items — ${failures.length} failed.`,
      });
    } else if (results.length === 1) {
      successMessage = buildPasteSuccessMessage(
        kind,
        sourcePaths[0],
        results[0].targetPath,
      );
      setTimedOperationFeedback({
        kind: "success",
        message: successMessage,
      });
      selectEntryByPath(results[0].targetPath ?? results[0].sourcePath);
    } else {
      successMessage = `${kind === "copy" ? "Copied" : "Moved"} ${results.length} items`;
      setTimedOperationFeedback({
        kind: "success",
        message: successMessage,
      });
    }

    // Additively record a combined activity-history entry for the whole
    // batch (undo/redo built from the same per-item logic as
    // `buildOperationUndoRedo`, applied across every successful,
    // non-skipped item in the batch).
    if (successMessage) {
      const successfulOps = sourcePaths
        .map((sourcePath, index) => ({
          request:
            kind === "copy"
              ? ({
                  kind: "copy" as const,
                  sourcePath,
                  targetDirectory,
                  conflictPolicy,
                } satisfies FileOperationRequest)
              : ({
                  kind: "cut" as const,
                  sourcePath,
                  targetDirectory,
                  conflictPolicy,
                } satisfies FileOperationRequest),
          response: results[index],
        }))
        .filter(({ response }) => response.success && !response.skipped);

      if (successfulOps.length > 0) {
        const perItem = successfulOps.map(({ request, response }) =>
          buildOperationUndoRedo(request, response),
        );
        activityHistoryStore.record({
          message: successMessage,
          variant: "success",
          undo: async () => {
            const outcomes = await Promise.allSettled(
              perItem.map((item) => item.undo?.() ?? Promise.resolve()),
            );
            const anyFailed = outcomes.some((o) => o.status === "rejected");
            if (anyFailed) {
              throw new Error("One or more pasted items could not be undone");
            }
          },
          redo: async () => {
            await Promise.all(
              perItem.map((item) => item.redo?.() ?? Promise.resolve()),
            );
          },
        });
      }
    }

    if (kind === "cut" && failures.length < results.length) {
      setClipboardOperation(null);
    }
  };

  const pasteIntoDirectory = async (
    targetDirectory: string,
    targetPane: "primary" | "secondary" = paneStore.state.focusedPane,
  ) => {
    const op = clipboardOperation();
    if (!op) return;
    await transferIntoDirectory(
      op.kind,
      op.sourcePaths,
      targetDirectory,
      targetPane,
    );
  };

  const disposeFileDrop = fileDragState.configure(
    async (drag, target: FileDropTarget) => {
      // A completed drop makes its destination the active pane so subsequent
      // keyboard and toolbar actions naturally continue where the user just
      // moved/copied the files.
      paneStore.setFocusedPane(target.pane);
      await transferIntoDirectory(
        drag.operation === "copy" ? "copy" : "cut",
        drag.entries.map((entry) => entry.path),
        target.directory,
        target.pane,
      );
    },
  );
  onCleanup(disposeFileDrop);

  // Spring-loaded folders: resting the pointer on a folder mid-drag opens it so
  // nested destinations are reachable without dropping and starting over. Tree
  // view expands the row in place (the surrounding rows stay put, which is the
  // whole point of that view); every other view mode navigates the pane, which
  // is what double-clicking the same row would have done.
  const disposeHoverExpand = fileDragState.configureHoverExpand(
    "primary",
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

      fileListActions.setFilterText("");
      fileListNavigation.navigate(directory);
    },
  );
  onCleanup(disposeHoverExpand);

  // Registered only under Tauri: without a native drag source there is nothing
  // to hand off to, and the drag should simply stay inside the app.
  if (isTauriRuntime()) {
    const disposeOsFileDrag = fileDragState.configureOsDrag(async (paths) => {
      if (paths.length === 0) return;
      try {
        const result = await invoke<ExternalFileDragResult>(
          "start_external_file_drag",
          { paths },
        );
        if (result.outcome === "unsupported" && result.message) {
          toastStore.show({ message: result.message, variant: "info" });
        }
        if (result.outcome === "cancelled") {
          toastStore.show({
            message: "File drag cancelled.",
            variant: "info",
          });
        }
      } catch (error) {
        toastStore.show({
          message: `Couldn't start file drag: ${String(error)}`,
          variant: "error",
        });
      }
    });
    onCleanup(disposeOsFileDrag);

    // Drops coming *into* Tycho from Explorer or any other application.
    //
    // Tauri owns the webview's `IDropTarget` whenever `dragDropEnabled` is on
    // (the default), which means the DOM never sees `dragover`/`drop` for
    // OS-originated drags -- they surface only through this event. Without the
    // listener a drop from Explorer is silently swallowed, which is exactly
    // what "cannot drag from Windows Explorer into Tycho" looks like.
    //
    // `event.position` is in *physical* pixels, so it has to be scaled down by
    // the device pixel ratio before it can be matched against CSS coordinates
    // with `document.elementFromPoint`.
    const toCssPoint = (position: { x: number; y: number }) => {
      const ratio = window.devicePixelRatio || 1;
      return { x: position.x / ratio, y: position.y / ratio };
    };

    let disposeExternalDrop: (() => void) | undefined;
    try {
      void getCurrentWebview()
        .onDragDropEvent((event) => {
          const payload = event.payload;

          if (payload.type === "over") {
            const { x, y } = toCssPoint(payload.position);
            fileDragState.previewExternalDrop(x, y, []);
            return;
          }

          if (payload.type === "leave") {
            fileDragState.clearExternalDrop();
            return;
          }

          if (payload.type !== "drop") return;

          const { x, y } = toCssPoint(payload.position);
          const target = fileDragState.previewExternalDrop(x, y, payload.paths);
          fileDragState.clearExternalDrop();

          if (!target || payload.paths.length === 0) return;

          // Dragging in from another application always copies: the source app
          // still owns its files and we must not delete anything on its behalf.
          paneStore.setFocusedPane(target.pane);
          void transferIntoDirectory(
            "copy",
            payload.paths,
            target.directory,
            target.pane,
          );
        })
        .then((unlisten) => {
          disposeExternalDrop = unlisten;
        })
        .catch(() => {
          // Host without a usable drag-drop channel: in-app drag and drop still
          // works, only drops originating outside Tycho are unavailable.
        });
    } catch {
      // `getCurrentWebview()` throws when the host exposes no webview metadata
      // (test harnesses, embedded shells). Never let that take down the pane.
    }
    onCleanup(() => {
      fileDragState.clearExternalDrop();
      disposeExternalDrop?.();
    });
  }


  const pasteInBackground = async () => {
    const current = backgroundContextMenu();
    if (!current) return;
    await pasteIntoDirectory(current.directory);
  };
  const canPaste = () => clipboardOperation() !== null;

  const createInBackground = (kind: "newFile" | "newFolder") => {
    const current = backgroundContextMenu();
    if (!current) return;

    dismissContextMenus();
    openCreateDialog(kind, current.directory);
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
          enabled: canPaste(),
          pinEligible: false,
          rankEligible: false,
        },
      ],
    });

  const invokeBackgroundMenuAction = (action: ActionDescriptor) => {
    switch (action.id) {
      case "tycho.new-file":
        createInBackground("newFile");
        break;
      case "tycho.new-folder":
        createInBackground("newFolder");
        break;
      case "tycho.paste":
        void pasteInBackground();
        break;
    }
  };

  // ---------------------------------------------------------------------
  // Menu bar / command palette / toolbar routing (MVP2 Phase 2).
  // Thin wrappers around the handlers above that act on the current
  // selection/directory directly, rather than a right-click's captured
  // context-menu target — these are what gets registered into
  // `paneCommandHandlers` below so global chrome never duplicates this
  // pane's file-operation logic.
  // ---------------------------------------------------------------------
  const currentDirectory = () => explorerStore.state.selectedPath;

  /**
   * The selected entries of whichever pane the user last interacted with.
   *
   * This component is the sole registrant of `paneCommandHandlers`, so every
   * app-wide entry point (menu bar, command palette, main toolbar, global
   * keyboard shortcuts) funnels through the commands below. Resolving the pane
   * here — instead of assuming the primary pane — is what makes Delete, F2,
   * Ctrl+A and friends act on the split pane when it has focus, rather than
   * silently mutating the primary pane behind the user's back.
   */
  const focusedPaneSelection = (): FileEntry[] => {
    if (paneStore.state.focusedPane !== "secondary") {
      return getSelectedEntries();
    }
    const secondary = paneStore.getSecondaryController();
    const entries = secondary.filteredAndSortedEntries();
    return secondary.state.selectedIndices
      .map((index) => entries[index])
      .filter((entry): entry is FileEntry => Boolean(entry));
  };

  const focusedPaneDirectory = (): string | null =>
    paneStore.state.focusedPane === "secondary"
      ? paneStore.state.secondaryPath
      : currentDirectory();

  const newFileCommand = () => {
    const directory = focusedPaneDirectory();
    if (directory) openCreateDialog("newFile", directory);
  };

  const newFolderCommand = () => {
    const directory = focusedPaneDirectory();
    if (directory) openCreateDialog("newFolder", directory);
  };

  const renameSelectedCommand = () => {
    const selected = focusedPaneSelection();
    if (selected.length === 1) renameEntry(selected[0]);
  };

  const batchRenameSelectedCommand = () => {
    const selected = focusedPaneSelection();
    if (selected.length > 1) openBatchRenameDialog(selected);
  };

  const openWithSelectedCommand = () => {
    const selected = focusedPaneSelection();
    const [entry] = selected;
    if (selected.length === 1 && !entry.isDirectory && !entry.isTrashed) {
      void openOpenWithDialog(entry);
    }
  };

  const runArchiveOperation = async (
    operation: import("../../../types/tauri.types").ArchiveOperationRequest,
    progressLabel: string,
    successMessage: (result: import("../../../types/tauri.types").ArchiveOperationResponse) => string,
  ) => {
    const requestId = createArchiveRequestId();
    let progressToastId: string | null = null;
    let unlisten: (() => void) | null = null;
    const showProgress = (message: string) => {
      if (progressToastId) toastStore.dismiss(progressToastId);
      progressToastId = toastStore.show({
        message,
        variant: "info",
        durationMs: null,
        action: {
          label: "Cancel",
          onAction: () => {
            void cancelArchiveOperation(requestId);
          },
        },
      });
    };

    try {
      unlisten = await listenToArchiveProgress((progress) => {
        if (progress.requestId !== requestId) return;
        const entryProgress = progress.totalEntries === null
          ? `${progress.completedEntries} items`
          : `${progress.completedEntries} of ${progress.totalEntries} items`;
        const byteProgress = progress.processedBytes > 0
          ? `, ${formatSize(progress.processedBytes)}`
          : "";
        showProgress(`${progressLabel} ${entryProgress}${byteProgress}...`);
      });
      showProgress(`${progressLabel}...`);
      const result = await executeArchiveOperation(operation, requestId);
      if (progressToastId) {
        toastStore.dismiss(progressToastId);
        progressToastId = null;
      }
      if (result.cancelled) {
        toastStore.show({
          message: `${progressLabel} cancelled.`,
          variant: "info",
        });
        return;
      }
      await refreshActiveDirectory();
      toastStore.show({
        message: successMessage(result),
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `${progressLabel} failed: ${String(error)}`,
        variant: "error",
      });
    } finally {
      unlisten?.();
      if (progressToastId) toastStore.dismiss(progressToastId);
    }
  };

  const extractSelectedArchiveCommand = async (
    target: "here" | "picker" | "generated",
  ) => {
    const selected = focusedPaneSelection();
    const [archive] = selected;
    if (
      selected.length !== 1 ||
      archive.isDirectory ||
      archive.isTrashed ||
      !archive.name.toLowerCase().endsWith(".zip") ||
      !isTauriRuntime()
    ) {
      return;
    }
    try {
      if (target === "generated") {
        await runArchiveOperation(
          { kind: "extractToFolder", archivePath: archive.path },
          `Extracting ${archive.name}`,
          () => `Extracted ${archive.name}`,
        );
        return;
      }

      const destinationDirectory =
        target === "picker"
          ? (await selectArchiveDestination(
              focusedPaneDirectory() ?? archive.path,
            )) ?? undefined
          : undefined;
      if (target === "picker" && !destinationDirectory) return;

      const inspection = await inspectArchiveConflicts(
        archive.path,
        destinationDirectory,
      );
      let conflictPolicy: import("../../../types/tauri.types").ArchiveConflictPolicy =
        "keepBoth";
      if (inspection.conflictNames.length > 0) {
        const choice = await resolveConflicts("extract", inspection.conflictNames);
        if (choice === "cancel") return;
        conflictPolicy =
          choice === "autoRename"
            ? "keepBoth"
            : choice === "overwrite"
              ? "replace"
              : "skip";
      }
      await runArchiveOperation(
        destinationDirectory
          ? {
              kind: "extractToDirectory",
              archivePath: archive.path,
              destinationDirectory,
              conflictPolicy,
            }
          : {
              kind: "extractHere",
              archivePath: archive.path,
              conflictPolicy,
            },
        `Extracting ${archive.name}`,
        () =>
          inspection.conflictNames.length === 0
            ? `Extracted ${archive.name}`
            : conflictPolicy === "keepBoth"
              ? `Extracted ${archive.name}; kept both copies`
              : conflictPolicy === "replace"
                ? `Extracted ${archive.name}; replaced conflicting items`
                : `Extracted ${archive.name}; skipped conflicting items`,
      );
    } catch (error) {
      toastStore.show({
        message: `Couldn't inspect ${archive.name}: ${String(error)}`,
        variant: "error",
      });
    }
  };

  const compressSelectedToZipCommand = async () => {
    const selected = focusedPaneSelection();
    const destinationDirectory = focusedPaneDirectory();
    if (
      selected.length === 0 ||
      selected.some((entry) => entry.isTrashed) ||
      !destinationDirectory ||
      !isTauriRuntime()
    ) {
      return;
    }
    await runArchiveOperation(
      {
        kind: "compressToZip",
        sourcePaths: selected.map((entry) => entry.path),
        destinationDirectory,
      },
      "Compressing selection",
      (result) =>
        `Created ${result.targetPath.split(/[\\/]/).pop() ?? "ZIP archive"}`,
    );
  };

  const deleteSelectedCommand = () => {
    const selected = focusedPaneSelection();
    if (selected.length > 0) deleteEntries(selected);
  };

  const deleteSelectedPermanentlyCommand = () => {
    const selected = focusedPaneSelection();
    if (selected.length > 0) deleteEntriesPermanently(selected);
  };

  const clipboardCommand = (kind: "copy" | "cut") => {
    const selected = focusedPaneSelection();
    if (selected.length === 0) return;
    queueClipboardEntries(kind, selected);
  };

  const pasteCommand = () => {
    const targetPane = paneStore.state.focusedPane;
    const directory = focusedPaneDirectory();
    if (directory) void pasteIntoDirectory(directory, targetPane);
  };

  const selectAllCommand = () => {
    if (paneStore.state.focusedPane === "secondary") {
      const secondary = paneStore.getSecondaryController();
      secondary.actions.selectAll(secondary.filteredAndSortedEntries().length);
      return;
    }
    fileListActions.selectAll(filteredAndSortedEntries().length);
  };

  const clearSelectionCommand = () => {
    if (paneStore.state.focusedPane === "secondary") {
      paneStore.getSecondaryController().actions.clearSelection();
      return;
    }
    fileListActions.clearSelection();
  };

  /** Visible entries, selection, and setter of the focused pane, in selection-index order. */
  const focusedSelectionTarget = () => {
    if (
      paneStore.state.orientation !== "single" &&
      paneStore.state.focusedPane === "secondary"
    ) {
      const secondary = paneStore.getSecondaryController();
      const tree = paneStore.getSecondaryTabs().getActiveViewMode() === "tree";
      return {
        entries: tree ? secondary.treeEntries() : secondary.filteredAndSortedEntries(),
        selected: secondary.state.selectedIndices,
        select: secondary.actions.selectEntries,
      };
    }
    return {
      entries:
        activeViewMode() === "tree" ? treeFileListEntries() : filteredAndSortedEntries(),
      selected: fileListStore.selectedIndices,
      select: fileListActions.selectEntries,
    };
  };

  const invertSelectionCommand = () => {
    const target = focusedSelectionTarget();
    target.select(invertSelection(target.entries.length, target.selected));
  };

  const selectSameExtensionCommand = () => {
    const target = focusedSelectionTarget();
    target.select(selectSameExtension(target.entries, target.selected));
  };

  const selectByPatternCommand = (pattern: string, addToSelection: boolean) => {
    const target = focusedSelectionTarget();
    const matches = selectByPattern(target.entries, pattern, []);
    if (matches === null) return null;
    // Leave the selection untouched when nothing matches so the dialog can report it.
    if (matches.length === 0) return 0;
    target.select(
      addToSelection ? selectByPattern(target.entries, pattern, target.selected) ?? matches : matches,
    );
    return matches.length;
  };

  const setFocusedPaneViewMode = (mode: ViewMode) => {
    if (paneStore.state.focusedPane === "secondary") {
      const secondaryTabs = paneStore.getSecondaryTabs();
      const activeTabId = secondaryTabs.state.activeTabId;
      if (activeTabId) secondaryTabs.setTabViewMode(activeTabId, mode);
      return;
    }
    setActiveViewMode(mode);
  };

  const setFocusedPaneSortBy = (sortBy: SortBy) => {
    if (paneStore.state.focusedPane === "secondary") {
      paneStore.getSecondaryController().actions.setSortBy(sortBy);
      return;
    }
    fileListActions.setSortBy(sortBy);
  };

  const toggleFocusedPaneSortDirection = () => {
    if (paneStore.state.focusedPane === "secondary") {
      paneStore.getSecondaryController().actions.toggleSortDir();
      return;
    }
    fileListActions.toggleSortDir();
  };

  const setFocusedPaneItemSeparation = (
    itemSeparation: ListerItemSeparation,
  ) => {
    if (paneStore.state.focusedPane === "secondary") {
      paneStore.getSecondaryController().actions.setItemSeparation(itemSeparation);
      return;
    }
    fileListActions.setItemSeparation(itemSeparation);
  };

  const toggleFocusedPaneShowHidden = () => {
    if (paneStore.state.focusedPane === "secondary") {
      paneStore.getSecondaryController().actions.toggleShowHidden();
      return;
    }
    fileListActions.toggleShowHidden();
  };

  const isSplitLayout = () => paneStore.state.orientation !== "single";
  const focusedIsSecondary = () =>
    isSplitLayout() && paneStore.state.focusedPane === "secondary";

  const transferDestination = (): string | null => {
    if (!isSplitLayout()) return currentDirectory();
    return focusedIsSecondary() ? currentDirectory() : paneStore.state.secondaryPath;
  };

  const transferTo = async (
    kind: "copy" | "cut",
    sourcePaths: string[],
    destination: string,
  ) => {
    const normalize = (value: string | null) =>
      (value ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
    const targetPane =
      isSplitLayout() && normalize(destination) === normalize(paneStore.state.secondaryPath)
        ? "secondary"
        : "primary";
    await transferIntoDirectory(kind, sourcePaths, destination, targetPane);
  };

  const swapPanes = () => {
    const primary = currentDirectory();
    const secondary = paneStore.state.secondaryPath;
    if (!isSplitLayout() || !primary || !secondary || primary === secondary) return;
    fileListActions.setFilterText("");
    fileListNavigation.navigate(secondary);
    paneStore.getSecondaryController().actions.setFilterText("");
    paneStore.navigateSecondary(primary);
  };

  const mirrorToOtherPane = () => {
    const directory = focusedPaneDirectory();
    if (!isSplitLayout() || !directory) return;
    if (focusedIsSecondary()) {
      fileListActions.setFilterText("");
      fileListNavigation.navigate(directory);
    } else {
      paneStore.getSecondaryController().actions.setFilterText("");
      paneStore.navigateSecondary(directory);
    }
  };

  const focusOtherPane = () => {
    if (!isSplitLayout()) return;
    const other = focusedIsSecondary() ? "primary" : "secondary";
    paneStore.setFocusedPane(other);
    const target =
      other === "secondary"
        ? containerRef?.querySelector<HTMLElement>('[data-pane="secondary"]')
        : containerRef;
    target?.focus();
  };

  onMount(() => {
    const commands = {
      newFile: newFileCommand,
      newFolder: newFolderCommand,
      renameFocused: renameSelectedCommand,
      batchRenameSelected: batchRenameSelectedCommand,
      openWithFocused: openWithSelectedCommand,
      extractSelectedArchive: (target: "here" | "picker" | "generated") =>
        void extractSelectedArchiveCommand(target),
      compressSelectedToZip: () => void compressSelectedToZipCommand(),
      deleteSelected: deleteSelectedCommand,
      deleteSelectedPermanently: deleteSelectedPermanentlyCommand,
      copySelected: () => clipboardCommand("copy"),
      cutSelected: () => clipboardCommand("cut"),
      paste: pasteCommand,
      canPaste,
      hasSelection: () => focusedPaneSelection().length > 0,
      refresh: () => void refreshActiveDirectory(),
      selectAll: selectAllCommand,
      clearSelection: clearSelectionCommand,
      hasEntries: () => focusedSelectionTarget().entries.length > 0,
      invertSelection: invertSelectionCommand,
      selectSameExtension: selectSameExtensionCommand,
      selectByPattern: selectByPatternCommand,
      copyPath: (variant: "absolute" | "relative" | "name") =>
        void copySelectedEntriesPath(variant),
      setViewMode: setFocusedPaneViewMode,
      setSortBy: setFocusedPaneSortBy,
      toggleSortDir: toggleFocusedPaneSortDirection,
      setItemSeparation: setFocusedPaneItemSeparation,
      toggleShowHidden: toggleFocusedPaneShowHidden,
      isSplit: isSplitLayout,
      focusedDirectory: focusedPaneDirectory,
      selectedPaths: () => focusedPaneSelection().map((entry) => entry.path),
      transferDestination,
      transferTo,
      swapPanes,
      mirrorToOtherPane,
      focusOtherPane,
    };
    paneCommandHandlers.register(commands);
    onCleanup(() => paneCommandHandlers.unregister(commands));
  });

  onMount(() => {
    window.addEventListener("click", dismissContextMenus);
    window.addEventListener("contextmenu", dismissContextMenus, true);
  });
  onCleanup(() => {
    window.removeEventListener("click", dismissContextMenus);
    window.removeEventListener("contextmenu", dismissContextMenus, true);
  });

  const handleContainerKeyDown = (e: KeyboardEvent) => {
    // Ctrl+L: focus breadcrumb / enter path edit mode (local to file list)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
      e.preventDefault();
      if (isPathEditMode() && breadcrumbInputRef) {
        breadcrumbInputRef.focus();
        breadcrumbInputRef.select();
        return;
      }
      enterPathEditMode();
      return;
    }

    // Keep keyboard routing inside the modal while an operation dialog is open.
    if (operationDialog()) {
      return;
    }

    // Don't intercept when focus is inside the search input
    if ((e.target as HTMLElement).tagName === "INPUT") return;

    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === "ArrowDown") {
      e.preventDefault();
      breadcrumbTrail?.openCurrentFolderList();
      return;
    }
    // A focused button or select handles its own Enter/Space.
    if (
      (e.key === "Enter" || e.key === " ") &&
      (e.target as HTMLElement).closest("button, select, textarea")
    ) {
      return;
    }

    const entries = filteredAndSortedEntries();
    const current = fileListStore.selectedIndex;

    if (handleTreeCursorKey(e)) return;

    // Tree view: Up/Down move the active row within the flattened
    // (expanded-aware) tree row list; Right/Left expand/collapse the
    // active directory node (no-op on files, or if already
    // expanded/collapsed respectively). Handled separately from the
    // generic ArrowUp/ArrowDown case below, since that one only knows
    // about the flat top-level `entries` array, not nested tree rows.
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

      // ArrowRight / ArrowLeft: expand/collapse the active directory node.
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

    if ((e.ctrlKey || e.metaKey) && (e.key === "c" || e.key === "C")) {
      const selected = getSelectedEntries();
      if (selected.length > 0) {
        e.preventDefault();
        setClipboardOperation({
          kind: "copy",
          sourcePaths: selected.map((entry) => entry.path),
        });
        setTimedOperationFeedback({
          kind: "info",
          message:
            selected.length === 1
              ? `Copied ${selected[0].name}`
              : `Copied ${selected.length} items`,
        });
        dismissContextMenus();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && (e.key === "x" || e.key === "X")) {
      const selected = getSelectedEntries();
      if (selected.length > 0) {
        e.preventDefault();
        setClipboardOperation({
          kind: "cut",
          sourcePaths: selected.map((entry) => entry.path),
        });
        setTimedOperationFeedback({
          kind: "info",
          message:
            selected.length === 1
              ? `Cut ${selected[0].name}`
              : `Cut ${selected.length} items`,
        });
        dismissContextMenus();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && (e.key === "v" || e.key === "V")) {
      const directory = currentPath();
      if (directory && canPaste()) {
        e.preventDefault();
        void pasteIntoDirectory(directory, "primary");
      }
      return;
    }

    if (e.key === "F2") {
      // Rename is a single-item action — no-op when multiple rows are selected.
      if (fileListStore.selectedIndices.length > 1) return;
      const selected = getSelectedEntry();
      if (selected) {
        e.preventDefault();
        renameEntry(selected);
      }
      return;
    }

    if (e.key === "Delete") {
      const selected = getSelectedEntries();
      if (selected.length > 0) {
        e.preventDefault();
        deleteEntries(selected);
      }
      return;
    }

    if (entries.length > 0 && (e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) {
      e.preventDefault();
      fileListActions.selectAll(entries.length);
      return;
    }

    if (e.key === "Escape") {
      fileListActions.clearSelection();
      return;
    }

    const action = resolvePaneKey(
      e,
      current,
      entries.length,
      e.key === "PageUp" || e.key === "PageDown"
        ? measurePageStep(primaryPaneElement())
        : 1,
    );
    if (!action) return;
    e.preventDefault();
    switch (action.kind) {
      case "move":
        if (action.mode === "extend") fileListActions.selectRange(action.index);
        else if (action.mode === "cursor") fileListActions.moveCursor(action.index);
        else fileListActions.selectEntry(action.index);
        scrollRowIntoView(action.index);
        break;
      case "toggleCursor":
        fileListActions.toggleCursorSelection();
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

  // Hover type-ahead find: react to new characters buffered while this
  // pane is the hovered one (see typeAheadState.ts), select the first
  // matching visible entry, and scroll it into view. Tracks `version`
  // (not just `buffer`) so retyping the same effective prefix after a
  // reset still re-triggers even if the buffer's string value repeats.
  // `matched` is fed back into typeAheadState so the status bar can show
  // "no match" feedback instead of typing silently doing nothing.
  //
  // IMPORTANT: `fileListStore.selectedIndex` is read via `untrack` here,
  // not reactively. `resolveTypeAheadMatch` uses the current selection as
  // the "search after this index" anchor so repeated presses of the same
  // key can cycle through multiple matches — but this effect *also* calls
  // `selectEntry`, which writes that same `selectedIndex`. If it were read
  // reactively, that write would re-trigger this very effect (still the
  // same buffer/version), which would resolve the *next* match after the
  // new index, select it, retrigger again, and so on — an infinite loop
  // that ping-pongs the selection between every entry sharing that prefix
  // (e.g. buffer "e" matching both "electrobun-..." and "esxi") and pegs
  // the main thread, which is exactly what looked like a freeze.
  createEffect(() => {
    void typeAheadState.state.version;
    if (typeAheadState.state.hoveredPane !== "primary") return;
    const buffer = typeAheadState.state.buffer;
    if (!buffer) return;
    const entries = filteredAndSortedEntries();
    const match = resolveTypeAheadMatch(
      entries,
      buffer,
      untrack(() => fileListStore.selectedIndex),
    );
    typeAheadState.setMatched(match !== null);
    if (match !== null) {
      fileListActions.selectEntry(match);
      scrollRowIntoView(match);
    }
  });

  // Reactive auto-load: re-runs whenever explorerStore.state.selectedPath changes.
  // Runs unconditionally so the effect is always tracked reactively. IPC is only
  // invoked when running inside Tauri; the web build shows an empty/hint state.
  // Avoid async/await inside createEffect — use .then/.catch so Solid tracks the
  // synchronous reactive read before any suspension point.
  createEffect(() => {
    const path = explorerStore.state.selectedPath;
    if (!path || !isTauriRuntime()) {
      invalidateDirectoryLoad(fileListActions);
      fileListActions.setEntries([]);
      return;
    }
    if (path !== VIRTUAL_TRASH_PATH) {
      untrack(() => fileListActions.restoreTabViewState());
    }
    void loadDirectoryEntries(path);
  });

  // Keep tabs synchronized with whichever directory is currently active.
  // NOTE: tab sync is now handled synchronously inside explorerStore.selectPath,
  // which calls directoryTabsStore.ensureTab whenever a path is selected.
  // There is intentionally no reactive createEffect here to avoid feedback loops.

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
    void scheduleSort(() => fileListActions.setSortBy(sortBy));
  };

  const toggleSortDirection = () => {
    void scheduleSort(() => fileListActions.toggleSortDir());
  };

  const handleSort = (column: SortBy) => {
    if (consumeSortClickSuppression()) {
      return;
    }
    void scheduleSort(() => {
      if (activeFileListPresentation().sortBy === column) {
        fileListActions.toggleSortDir();
      } else {
        fileListActions.setSortBy(column);
      }
    });
  };

  const sectionRowIndex = (sectionIndex: number, entryIndex: number) =>
    presentedFileListEntries()
      .sections.slice(0, sectionIndex)
      .reduce((total, section) => total + section.entries.length, 0) + entryIndex;

  const isSectionCollapsed = (kind: "directories" | "files" | "items") =>
    kind !== "items" &&
    activeFileListPresentation().itemSeparation === "sections" &&
    activeFileListPresentation().collapsedSections[kind];

  const toggleSectionCollapsed = (kind: "directories" | "files" | "items") => {
    if (kind !== "items") {
      fileListActions.toggleSectionCollapsed(kind);
    }
  };

  const sortArrow = (column: SortBy) =>
    activeFileListPresentation().sortBy === column ? (
      <span class="file-list-sort-arrow">
        {activeFileListPresentation().sortAsc ? "↑" : "↓"}
      </span>
    ) : null;

  let suppressNextTabClick = false;
  const tabRefs: Record<string, HTMLButtonElement> = {};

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

  const currentPath = () => explorerStore.state.selectedPath ?? "";

  const breadcrumbSegments = () => {
    const path = currentPath();
    return path ? buildBreadcrumbSegments(path) : [];
  };

  const handleBreadcrumbClick = (path: string) => {
    fileListNavigation.navigate(path);
  };

  /** Back/forward/reload — see directoryTabsStore for the per-tab history model. */
  const canGoBack = () => directoryTabsStore.canGoBack();
  const canGoForward = () => directoryTabsStore.canGoForward();

  const goBack = () => {
    const path = directoryTabsStore.goBack();
    if (path !== null) fileListNavigation.navigate(path, { recordHistory: false });
  };

  const goForward = () => {
    const path = directoryTabsStore.goForward();
    if (path !== null) fileListNavigation.navigate(path, { recordHistory: false });
  };

  // After Up, the folder just left becomes the cursor item once the parent loads.
  let pendingUpCursor: { parent: string; child: string } | null = null;
  const canGoUp = () => parentDirectory(currentPath()) !== null;
  const goUp = () => {
    const child = currentPath();
    const parent = parentDirectory(child);
    if (!parent) return;
    pendingUpCursor = { parent, child };
    fileListActions.setFilterText("");
    fileListNavigation.navigate(parent);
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
    fileListActions.selectEntry(index);
    queueMicrotask(() => scrollRowIntoView(index));
  });
  onCleanup(
    paneNavigationHandlers.register("primary", {
      canGoBack,
      canGoForward,
      canGoUp,
      back: goBack,
      forward: goForward,
      up: goUp,
      editPath: () => {
        paneStore.setFocusedPane("primary");
        enterPathEditMode();
      },
      navigate: (path) => {
        fileListActions.setFilterText("");
        fileListNavigation.navigate(path);
      },
    }),
  );

  const reload = () => {
    void refreshActiveDirectory();
  };

  const handleTabClick = (tabId: string) => {
    if (suppressNextTabClick) {
      suppressNextTabClick = false;
      return;
    }
    const tab = directoryTabsStore.state.tabs.find((item) => item.id === tabId);
    if (!tab) {
      console.warn(`[FileListView] Tab click on non-existent tab: ${tabId}`);
      return;
    }
    // Activate first, ensuring tab state is valid; then navigate
    directoryTabsStore.activateTab(tabId);
    // Only navigate if the tab path differs from current selection
    // This prevents unnecessary re-entry during rapid clicks
    if (tab.path !== explorerStore.state.selectedPath) {
      fileListNavigation.navigate(tab.path);
    }
  };

  const openNewTabAtCurrentPath = () => {
    const path = explorerStore.state.selectedPath ?? "/";
    const newTab = directoryTabsStore.openTab(path);
    directoryTabsStore.activateTab(newTab.id);
  };

  const handleTabClose = (tabId: string, event: MouseEvent) => {
    event.stopPropagation();
    paneStore.closeTab("primary", tabId);
  };

  let dragStartX = 0;
  let isDragThresholdMet = false;

  const handleTabMouseDown = (tabId: string, event: MouseEvent) => {
    if (directoryTabsStore.state.tabs.length === 0) return;
    if ((event.target as HTMLElement).closest(".file-list-tab-close")) {
      return;
    }

    dragStartX = event.clientX;
    isDragThresholdMet = false;
    setDraggingTabId(tabId);
    tabDragState.start({ tabId, sourcePane: "primary" });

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
        label:
          directoryTabsStore.state.tabs.find((tab) => tab.id === tabId)
            ?.label ?? "Tab",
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
          if (preview.pane === "primary") {
            if (preview.targetTabId) {
              directoryTabsStore.reorderTabsWithPosition(
                tabId,
                preview.targetTabId,
                preview.position,
              );
            }
          } else {
            paneStore.moveTabAcrossPanes(
              tabId,
              "primary",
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

  const copyTextToClipboard = (text: string) =>
    void copyTextWithToast(text, copyPathSuccessMessage(text));

  // Copy Path / Copy Relative Path / Copy as Name for the current row
  // context-menu selection (§16). Multi-selection joins one path per line.
  const copySelectionPathFromContext = async (variant: CopyPathVariant) => {
    const current = fileContextMenu();
    if (!current) return;
    const selected = getSelectedEntries();
    const entries = selected.length > 0 ? selected : [current.entry];
    dismissContextMenus();

    const text = buildCopyPathText(entries, variant, currentPath());
    if (!text) return;
    copyTextToClipboard(text);
  };

  // Same as above, but driven by the current file-list selection rather
  // than a context menu — used by the Edit menu / command palette entries.
  const copySelectedEntriesPath = async (variant: CopyPathVariant) => {
    const isSecondary = paneStore.state.focusedPane === "secondary";
    const entries = focusedPaneSelection();

    // Relative paths are relative to the pane's own directory, so the base
    // has to follow the focused pane too.
    const base = isSecondary
      ? (paneStore.state.secondaryPath ?? "")
      : currentPath();
    if (entries.length === 0) {
      // With nothing selected, Copy Path copies the focused pane's folder.
      if (variant === "absolute" && base) copyTextToClipboard(base);
      return;
    }
    const text = buildCopyPathText(entries, variant, base);
    if (!text) return;
    copyTextToClipboard(text);
  };

  const rowMenuActions = (): ActionDescriptor[] => {
    const current = fileContextMenu();
    if (!current) return [];
    const selected = getSelectedEntries();
    return buildActionMenuModel({
      tychoActions: createTychoRowActions({
        selectionCount: fileListStore.selectedIndices.length,
        isDirectory: current.entry.isDirectory,
        isTrashed: Boolean(current.entry.isTrashed),
        canPaste: canPaste(),
        canExtractZip:
          selected.length === 1 &&
          !current.entry.isDirectory &&
          !current.entry.isTrashed &&
          current.entry.name.toLowerCase().endsWith(".zip"),
        generatedExtractFolderName: createGeneratedExtractFolderName(
          current.entry.name,
          fileListStore.entries.map((entry) => entry.name),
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
    const current = fileContextMenu();
    if (!current) return;

    if (
      action.providerId === "kde-services" &&
      action.invocationToken &&
      action.enabled
    ) {
      const selected = getSelectedEntries();
      const entries = selected.length > 0 ? selected : [current.entry];
      cancelProviderRequest?.();
      cancelProviderRequest = null;
      setProviderResults([]);
      setFileContextMenu(null);
      void invokeKdeServiceAction(
        action,
        entries.map((entry) => entry.path),
      )
        .then(async (result) => {
          if (result?.outcome === "invoked") {
            await refreshActiveDirectory();
            return;
          }
          restorePrimaryPaneFocus();
          if (result?.message) {
            toastStore.show({ message: result.message, variant: "info" });
          }
        })
        .catch((error) => {
          restorePrimaryPaneFocus();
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
      const selected = getSelectedEntries();
      const entries = selected.length > 0 ? selected : [current.entry];
      cancelProviderRequest?.();
      cancelProviderRequest = null;
      setProviderResults([]);
      setFileContextMenu(null);
      void invokeGnomeGioAction(
        action,
        entries.map((entry) => entry.path),
      )
        .then(async (result) => {
          if (result?.outcome === "invoked") {
            await refreshActiveDirectory();
            return;
          }
          restorePrimaryPaneFocus();
          if (result?.message) {
            toastStore.show({ message: result.message, variant: "info" });
          }
        })
        .catch((error) => {
          restorePrimaryPaneFocus();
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
      const selected = getSelectedEntries();
      const entries = selected.length > 0 ? selected : [current.entry];
      const trace = activation
        ? createWindowsShellTrace(activation, entries.length, "context-menu")
        : null;
      dismissContextMenus();
      void invokeWindowsShellMenuAction(action, entries.map((entry) => entry.path), trace)
        .then(async (result) => {
          if (result?.outcome === "invoked") {
            await refreshActiveDirectory();
            return;
          }
          restorePrimaryPaneFocus();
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
          restorePrimaryPaneFocus();
          toastStore.show({
            message: `System action couldn't run: ${String(error)}`,
            variant: "error",
          });
        });
      return;
    }

    if (action.kind === "nativeMenu") {
      const selected = getSelectedEntries();
      const entries = selected.length > 0 ? selected : [current.entry];
      const context = createFileActionContext({
        entries,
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
        ? createWindowsShellTrace(activation, entries.length, context.surface)
        : null;
      dismissContextMenus();
      void invokeWindowsShellMenu(action, context, trace)
        .then(async (result) => {
          if (result?.outcome === "invoked") {
            await refreshActiveDirectory();
            return;
          }
          restorePrimaryPaneFocus();
        })
        .catch((error) => {
          restorePrimaryPaneFocus();
          toastStore.show({
            message: `System actions couldn't open: ${String(error)}`,
            variant: "error",
          });
        });
      return;
    }

    switch (action.id) {
      case "tycho.restore":
        void restoreTrashEntry(current.entry);
        break;
      case "tycho.open-with":
        void openOpenWithDialog(current.entry);
        break;
      case "tycho.open-in-new-tab":
        openRowInNewTab(current.entry.path);
        break;
      case "tycho.add-to-quick-access":
      case "tycho.remove-from-quick-access":
        workspaceStore.toggleFavorite(current.entry.path, current.entry.name);
        dismissContextMenus();
        break;
      case "tycho.extract-here":
        void extractSelectedArchiveCommand("here");
        break;
      case "tycho.extract-to-picker":
        void extractSelectedArchiveCommand("picker");
        break;
      case "tycho.extract-to-generated":
        void extractSelectedArchiveCommand("generated");
        break;
      case "tycho.compress-to-zip":
        void compressSelectedToZipCommand();
        break;
      case "tycho.copy":
        queueClipboardOperation("copy");
        break;
      case "tycho.cut":
        queueClipboardOperation("cut");
        break;
      case "tycho.paste-into-folder":
        void pasteIntoDirectory(current.entry.path);
        break;
      case "tycho.rename":
        renameEntryFromContext();
        break;
      case "tycho.batch-rename":
        batchRenameEntriesFromContext();
        break;
      case "tycho.delete":
        deleteEntryFromContext();
        break;
      case "tycho.permanent-delete":
        deleteEntryPermanentlyFromContext();
        break;
      case "tycho.copy-path":
        void copySelectionPathFromContext("absolute");
        break;
      case "tycho.copy-relative-path":
        void copySelectionPathFromContext("relative");
        break;
      case "tycho.copy-as-name":
        void copySelectionPathFromContext("name");
        break;
    }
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
    fileListActions.setFilterText("");
    fileListNavigation.navigate(nextPath);
  };

  const handleBreadcrumbAreaClick: JSX.EventHandler<HTMLElement, MouseEvent> = (
    event,
  ) => {
    const target = event.target as HTMLElement;
    if (
      target.closest(".file-list-breadcrumb-segment") ||
      target.closest(".file-list-breadcrumb-chevron") ||
      target.closest(".breadcrumb-folder-menu") ||
      target.closest(".file-list-breadcrumb-copy") ||
      target.closest(".file-list-breadcrumb-input")
    ) {
      return;
    }
    enterPathEditMode();
  };

  const handleBreadcrumbContextMenu: JSX.EventHandler<HTMLElement, MouseEvent> = (
    event,
  ) => {
    const target = event.target as HTMLElement;
    // The edit field keeps the native text menu for cut/paste.
    if (target.closest(".file-list-breadcrumb-input, .breadcrumb-folder-menu")) return;
    const segments = breadcrumbSegments();
    const crumb = target.closest<HTMLElement>("[data-crumb-index]");
    const segment =
      segments[crumb ? Number(crumb.dataset.crumbIndex) : segments.length - 1];
    if (!segment) return;
    event.preventDefault();
    event.stopPropagation();
    dismissContextMenus();
    paneStore.setFocusedPane("primary");
    setPathRowMenu({
      x: event.clientX,
      y: event.clientY,
      path: crumb ? trimTrailingSeparator(segment.path) : currentPath(),
      name: segment.label,
    });
  };

  createEffect(() => {
    if (isPathEditMode() && breadcrumbInputRef) {
      breadcrumbInputRef.focus();
      breadcrumbInputRef.select();
    }
  });

  createEffect(() => {
    const dialog = operationDialog();
    if (!dialog) {
      return;
    }

    queueMicrotask(() => {
      if (dialog.kind === "delete") {
        operationDialogConfirmRef?.focus();
        return;
      }

      operationDialogInputRef?.focus();
      operationDialogInputRef?.select();
    });
  });

  const handleSplitterMouseDown = (event: MouseEvent) => {
    if (!splitZoneRef) return;
    event.preventDefault();

    const orientation = paneStore.state.orientation;
    const rect = splitZoneRef.getBoundingClientRect();
    const isVertical = orientation === "vertical";

    document.body.style.cursor = isVertical ? "col-resize" : "row-resize";
    document.body.style.userSelect = "none";

    const handlePointerMove = (moveEvent: MouseEvent) => {
      const ratio = isVertical
        ? (moveEvent.clientX - rect.left) / rect.width
        : (moveEvent.clientY - rect.top) / rect.height;
      paneStore.setSplitRatio(ratio);
    };

    const handlePointerUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("mouseup", handlePointerUp);
    };

    window.addEventListener("mousemove", handlePointerMove);
    window.addEventListener("mouseup", handlePointerUp);
  };

  return (
    <div
      ref={containerRef}
      class="file-list-container"
      classList={{
        "is-loading": fileListStore.isLoading,
        "is-sorting": isSorting(),
      }}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      style={{
        "--file-pane-feedback-color":
          settingsStore.state.paneFeedbackColor ?? "var(--theme-accent)",
      }}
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
        {fileListStore.listerAnnouncement}
      </div>
      <Show when={fileContextMenu() !== null}>
        <ActionMenu
          actions={rowMenuActions()}
          position={fileContextMenu()!}
          onInvoke={invokeRowMenuAction}
          onDismiss={dismissContextMenus}
        >
          <Show when={fileContextMenu()!.entry.isTrashed}>
            <li class="tree-context-menu-item" aria-hidden="true">
              Original location: {fileContextMenu()!.entry.originalPath ?? "Unknown"}
            </li>
          </Show>
          <Show when={!fileContextMenu()!.entry.isTrashed}>
            <Show when={activeLibraryId()}>
              {(libraryId) => (
                <li
                  role="menuitem"
                  class="tree-context-menu-item"
                  onClick={() => removeSelectionFromLibrary(libraryId())}
                >
                  Remove from Library
                </li>
              )}
            </Show>
            <li
              role="menuitem"
              aria-haspopup="true"
              aria-expanded={addToLibraryOpen()}
              class="tree-context-menu-item tree-context-menu-item--expandable"
              onClick={(event) => {
                event.stopPropagation();
                setAddToLibraryOpen((open) => !open);
              }}
            >
              Add to Library
              <span aria-hidden="true">{addToLibraryOpen() ? "▾" : "▸"}</span>
            </li>
            <Show when={addToLibraryOpen()}>
              <For each={libraryTargets()}>
                {(target) => (
                  <li
                    role="menuitem"
                    class="tree-context-menu-item tree-context-menu-item--nested"
                    onClick={() => addSelectionToLibrary(target)}
                  >
                    {target.label}
                  </li>
                )}
              </For>
              <Show when={libraryTargets().length === 0}>
                <li class="tree-context-menu-item tree-context-menu-item--nested tree-context-menu-item--hint">
                  No libraries yet — create one in the Explorer.
                </li>
              </Show>
            </Show>
            <li class="tree-context-menu-separator" role="separator" />
            <li
              role="menuitem"
              class="tree-context-menu-item"
              onClick={() =>
                panelStore.setActiveDockModule(
                  panelStore.state.moduleDock.details,
                  "details",
                )
              }
            >
              Properties
            </li>
          </Show>
        </ActionMenu>
      </Show>

      <Show when={backgroundContextMenu() !== null}>
        <ActionMenu
          actions={backgroundMenuActions()}
          position={backgroundContextMenu()!}
          onInvoke={invokeBackgroundMenuAction}
          onDismiss={dismissContextMenus}
        />
      </Show>

      <Show
        when={tabStripContextMenu() !== null}
      >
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
            onClick={() => {
              paneStore.closeTab("primary", tabStripContextMenu()!.tabId);
              setTabStripContextMenu(null);
            }}
          >
            Close
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => {
              paneStore.closeOtherTabs("primary", tabStripContextMenu()!.tabId);
              setTabStripContextMenu(null);
            }}
          >
            Close Others
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => {
              paneStore.closeTabsToRight("primary", tabStripContextMenu()!.tabId);
              setTabStripContextMenu(null);
            }}
          >
            Close to the Right
          </li>
          <Show when={paneStore.state.orientation !== "single"}>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => moveTabToSecondaryPane(tabStripContextMenu()!.tabId)}
          >
            Move to Secondary Pane
          </li>
          </Show>
        </ul>
      </Show>

      <Show when={columnDragGhost() !== null}>
        <div
          class="file-list-column-drag-ghost"
          aria-hidden="true"
          style={{
            left: `${columnDragGhost()!.x}px`,
            top: `${columnDragGhost()!.y}px`,
            width: `${Math.max(120, columnDragGhost()!.width)}px`,
          }}
        >
          {columnDragGhost()!.label}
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

      <div
        ref={splitZoneRef}
        class="split-zone"
        classList={{
          vertical: paneStore.state.orientation === "vertical",
          horizontal: paneStore.state.orientation === "horizontal",
        }}
        style={
          paneStore.state.orientation === "vertical"
            ? {
                "grid-template-columns": `minmax(0, ${paneStore.state.splitRatio}fr) 6px minmax(0, ${1 - paneStore.state.splitRatio}fr)`,
              }
            : paneStore.state.orientation === "horizontal"
              ? {
                  "grid-template-rows": `minmax(0, ${paneStore.state.splitRatio}fr) 6px minmax(0, ${1 - paneStore.state.splitRatio}fr)`,
                }
              : undefined
        }
      >
        <section
          class="pane"
          data-pane="primary"
          data-pane-active={
            paneStore.state.focusedPane === "primary" ? "true" : "false"
          }
          data-drop-active={
            fileDragState.preview()?.pane === "primary" ? "true" : "false"
          }
          data-file-pane-root={explorerStore.state.selectedPath ?? ""}
          classList={{
            active: paneStore.state.orientation === "single",
            "has-inspector-rail":
              settingsStore.state.listerControlLayout === "inspector",
            "is-focused-pane":
              isPaneFeedbackVisible() &&
              paneStore.state.focusedPane === "primary",
            "is-file-pane-drop-target":
              isPaneFeedbackVisible() &&
              fileDragState.preview()?.pane === "primary",
          }}
          onMouseDown={(event) => {
            suppressMiddleClickAutoscroll(event);
            paneStore.setFocusedPane("primary");
            typeAheadState.reset();
          }}
          onAuxClick={handlePaneAuxClick}
          onMouseEnter={() => typeAheadState.setHoveredPane("primary")}
        >
          <Show
            when={
              isPaneFeedbackVisible() &&
              fileDragState.preview()?.pane === "primary"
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
                <small>Primary pane will accept the drop</small>
              </span>
            </div>
          </Show>

          <Show when={operationFeedback() !== null}>
            <div
              class="visually-hidden"
              data-operation-feedback
              role={operationFeedback()!.kind === "error" ? "alert" : "status"}
              aria-live={
                operationFeedback()!.kind === "error" ? "assertive" : "polite"
              }
            >
              {operationFeedback()!.message}
            </div>
          </Show>

          <Show when={explorerStore.state.selectedPath === VIRTUAL_TRASH_PATH}>
            <div
              class="file-list-operation-feedback file-list-operation-feedback-info"
              role="status"
            >
              Trash is virtual. Select an item and choose Restore to return it
              to its original location.
            </div>
          </Show>

          <Show when={operationDialog() !== null}>
            <div
              class="file-list-operation-dialog-overlay"
              classList={{
                "file-list-operation-dialog-overlay-batch-rename":
                  operationDialog()?.kind === "batchRename",
              }}
              role="presentation"
            >
              <div
                ref={(el) => {
                  operationDialogRef = el;
                }}
                class="file-list-operation-dialog"
                classList={{
                  "file-list-operation-dialog-batch-rename":
                    operationDialog()?.kind === "batchRename",
                }}
                role="dialog"
                aria-modal="true"
                aria-label={operationDialogAriaLabel()}
                aria-describedby="op-dialog-description"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    closeOperationDialog();
                    return;
                  }

                  if (e.key === "Enter") {
                    e.preventDefault();
                    void submitOperationDialog();
                    return;
                  }

                  if (e.key === "Tab" && operationDialogRef) {
                    const focusable = Array.from(
                      operationDialogRef.querySelectorAll<HTMLElement>(
                        "button:not([disabled]), input:not([disabled]), select:not([disabled])",
                      ),
                    );
                    if (focusable.length === 0) return;
                    const currentIndex = focusable.indexOf(
                      document.activeElement as HTMLElement,
                    );
                    e.preventDefault();
                    if (e.shiftKey) {
                      const prevIndex =
                        currentIndex <= 0
                          ? focusable.length - 1
                          : currentIndex - 1;
                      focusable[prevIndex].focus();
                    } else {
                      const nextIndex =
                        currentIndex >= focusable.length - 1
                          ? 0
                          : currentIndex + 1;
                      focusable[nextIndex].focus();
                    }
                  }
                }}
              >
                <div class="file-list-operation-dialog-heading">
                  <div class="file-list-operation-dialog-title">
                    {operationDialogTitle()}
                  </div>
                  <ContextualHelpButton
                    topicId="working-with-files"
                    label={`Open ${operationDialogTitle()} help`}
                  />
                </div>

                <p
                  id="op-dialog-description"
                  class="file-list-operation-dialog-description"
                >
                  {operationDialogDescription()}
                </p>

                <Show when={operationDialog()!.kind === "delete"}>
                  <p class="file-list-operation-dialog-message danger">
                    {operationDialogDeleteMessage()}
                  </p>
                </Show>

                <Show when={operationDialog()!.kind === "batchRename"}>
                  <div class="file-list-batch-rename-controls">
                    <fieldset class="file-list-batch-rename-section">
                      <legend>Insert text</legend>
                      <input
                        ref={(el) => {
                          operationDialogInputRef = el;
                        }}
                        id="batch-insert-input"
                        class="file-list-operation-dialog-input"
                        value={batchRenameOptions().insertion.text}
                        placeholder="_processed"
                        aria-label="Text to insert"
                        onInput={(event) =>
                          setBatchRenameOptions((current) => ({
                            ...current,
                            insertion: {
                              ...current.insertion,
                              text: event.currentTarget.value,
                            },
                          }))
                        }
                      />
                      <div
                        class="file-list-batch-rename-position"
                        role="radiogroup"
                        aria-label="Insert position"
                      >
                        <For
                          each={[
                            ["prefix", "Beginning"],
                            ["beforeExtension", "Before extension"],
                            ["suffix", "End"],
                          ] as const}
                        >
                          {([position, label]) => (
                            <label>
                              <input
                                type="radio"
                                name="batch-insert-position"
                                value={position}
                                checked={
                                  batchRenameOptions().insertion.position ===
                                  position
                                }
                                onChange={() =>
                                  setBatchRenameOptions((current) => ({
                                    ...current,
                                    insertion: {
                                      ...current.insertion,
                                      position,
                                    },
                                  }))
                                }
                              />
                              <span>{label}</span>
                            </label>
                          )}
                        </For>
                      </div>
                      <div class="file-list-batch-rename-example">
                        Example: {batchRenameInsertionExample()}
                      </div>
                    </fieldset>

                    <fieldset class="file-list-batch-rename-section">
                      <legend>Find and replace</legend>
                      <label
                        class="file-list-operation-dialog-label"
                        for="batch-find-input"
                      >
                        Find
                      </label>
                      <input
                        id="batch-find-input"
                        class="file-list-operation-dialog-input"
                        value={batchRenameOptions().find}
                        onInput={(event) =>
                          setBatchRenameOptions((current) => ({
                            ...current,
                            find: event.currentTarget.value,
                          }))
                        }
                      />
                      <label
                        class="file-list-operation-dialog-label"
                        for="batch-replace-input"
                      >
                        Replace with
                      </label>
                      <input
                        ref={(el) => {
                          batchReplaceInputRef = el;
                        }}
                        id="batch-replace-input"
                        class="file-list-operation-dialog-input"
                        value={batchRenameOptions().replace}
                        onInput={(event) =>
                          setBatchRenameOptions((current) => ({
                            ...current,
                            replace: event.currentTarget.value,
                          }))
                        }
                      />
                      <label class="file-list-batch-rename-check">
                        <input
                          type="checkbox"
                          checked={batchRenameOptions().useRegex}
                          onChange={(event) =>
                            setBatchRenameOptions((current) => ({
                              ...current,
                              useRegex: event.currentTarget.checked,
                            }))
                          }
                        />
                        Use regular expression
                      </label>
                      <Show when={batchRenameOptions().useRegex}>
                        <div class="file-list-batch-rename-regex-help">
                          <span>
                            Parentheses capture text. Insert a capture in the
                            replacement:
                          </span>
                          <div class="file-list-batch-rename-tokens">
                            <For each={["$1", "$2"]}>
                              {(token) => (
                                <button
                                  type="button"
                                  title={`Insert ${token} at the replacement cursor`}
                                  onClick={() =>
                                    insertBatchRenameReplacementToken(token)
                                  }
                                >
                                  {token}
                                </button>
                              )}
                            </For>
                          </div>
                        </div>
                      </Show>
                    </fieldset>
                    <label
                      class="file-list-operation-dialog-label"
                      for="batch-case-select"
                    >
                      Case
                    </label>
                    <select
                      id="batch-case-select"
                      class="file-list-operation-dialog-input"
                      value={batchRenameOptions().caseTransform}
                      onChange={(event) =>
                        setBatchRenameOptions((current) => ({
                          ...current,
                          caseTransform: event.currentTarget
                            .value as BatchRenameOptions["caseTransform"],
                        }))
                      }
                    >
                      <option value="preserve">Preserve</option>
                      <option value="upper">Upper case</option>
                      <option value="lower">Lower case</option>
                      <option value="title">Title Case</option>
                    </select>
                    <label class="file-list-batch-rename-check">
                      <input
                        type="checkbox"
                        checked={batchRenameOptions().numbering.enabled}
                        onChange={(event) =>
                          setBatchRenameOptions((current) => ({
                            ...current,
                            numbering: {
                              ...current.numbering,
                              enabled: event.currentTarget.checked,
                            },
                          }))
                        }
                      />
                      Add sequential number
                    </label>
                    <Show when={batchRenameOptions().numbering.enabled}>
                      <div class="file-list-batch-rename-numbering">
                        <label>
                          Start
                          <input
                            type="number"
                            min="0"
                            value={batchRenameOptions().numbering.start}
                            onInput={(event) =>
                              setBatchRenameOptions((current) => ({
                                ...current,
                                numbering: {
                                  ...current.numbering,
                                  start: Number(event.currentTarget.value),
                                },
                              }))
                            }
                          />
                        </label>
                        <label>
                          Padding
                          <input
                            type="number"
                            min="0"
                            value={batchRenameOptions().numbering.padding}
                            onInput={(event) =>
                              setBatchRenameOptions((current) => ({
                                ...current,
                                numbering: {
                                  ...current.numbering,
                                  padding: Number(event.currentTarget.value),
                                },
                              }))
                            }
                          />
                        </label>
                        <label>
                          Separator
                          <input
                            value={batchRenameOptions().numbering.separator}
                            onInput={(event) =>
                              setBatchRenameOptions((current) => ({
                                ...current,
                                numbering: {
                                  ...current.numbering,
                                  separator: event.currentTarget.value,
                                },
                              }))
                            }
                            placeholder="None"
                            aria-label="Number separator"
                          />
                        </label>
                        <label>
                          Position
                          <select
                            value={batchRenameOptions().numbering.position}
                            onChange={(event) =>
                              setBatchRenameOptions((current) => ({
                                ...current,
                                numbering: {
                                  ...current.numbering,
                                  position: event.currentTarget
                                    .value as BatchRenameOptions["numbering"]["position"],
                                },
                              }))
                            }
                          >
                            <option value="prefix">Before name</option>
                            <option value="suffix">After name</option>
                          </select>
                        </label>
                      </div>
                    </Show>
                    <Show when={batchRenamePlan()?.errors.length}>
                      <ul class="file-list-batch-rename-errors" role="alert">
                        <For each={batchRenamePlan()!.errors}>
                          {(error) => <li>{error}</li>}
                        </For>
                      </ul>
                    </Show>
                    <div
                      class="file-list-batch-rename-preview"
                      aria-label="Rename preview"
                    >
                      <For each={batchRenamePlan()?.items ?? []}>
                        {(item) => {
                          const parts = () =>
                            getBatchRenameChangedParts(
                              item.entry.name,
                              item.nextName,
                            );
                          return (
                            <div>
                              <span title={item.entry.name}>
                                {item.entry.name}
                              </span>
                              <span aria-hidden="true">→</span>
                              <strong title={item.nextName}>
                                {parts().prefix}
                                <Show when={parts().changed}>
                                  <mark>{parts().changed}</mark>
                                </Show>
                                {parts().suffix}
                              </strong>
                            </div>
                          );
                        }}
                      </For>
                    </div>
                  </div>
                </Show>

                <Show
                  when={
                    operationDialog()!.kind !== "delete" &&
                    operationDialog()!.kind !== "batchRename"
                  }
                >
                  <label
                    class="file-list-operation-dialog-label"
                    for="op-name-input"
                  >
                    Name
                  </label>
                  <input
                    ref={(el) => {
                      operationDialogInputRef = el;
                    }}
                    id="op-name-input"
                    class="file-list-operation-dialog-input"
                    value={operationDialogName()}
                    placeholder={operationDialogNamePlaceholder()}
                    onInput={(e) =>
                      setOperationDialogName(
                        (e.target as HTMLInputElement).value,
                      )
                    }
                    aria-label="Operation name"
                    aria-invalid={
                      operationDialogNameValidationMessage() ? "true" : "false"
                    }
                  />
                  <Show when={operationDialogNameValidationMessage()}>
                    <p
                      class="file-list-operation-dialog-validation"
                      role="status"
                    >
                      {operationDialogNameValidationMessage()}
                    </p>
                  </Show>
                </Show>

                <div class="file-list-operation-dialog-actions">
                  <button
                    type="button"
                    class="file-list-op-dialog-cancel"
                    onClick={() => closeOperationDialog()}
                    disabled={isOperationDialogSubmitting()}
                  >
                    Cancel
                  </button>
                  <button
                    ref={(el) => {
                      operationDialogConfirmRef = el;
                    }}
                    type="button"
                    class={`file-list-op-dialog-confirm${operationDialogIsDanger() ? " danger" : ""}`}
                    onClick={() => void submitOperationDialog()}
                    disabled={!operationDialogCanSubmit()}
                  >
                    {operationDialogConfirmLabel()}
                  </button>
                </div>
              </div>
            </div>
          </Show>

          <Show when={openWithDialog() !== null}>
            <div
              class="file-list-operation-dialog-overlay"
              role="presentation"
            >
              <div
                ref={(element) => {
                  openWithDialogRef = element;
                }}
                class="file-list-operation-dialog"
                role="dialog"
                aria-modal="true"
                aria-label={`Open ${openWithDialog()!.entry.name} with an application`}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setOpenWithDialog(null);
                    return;
                  }
                  trapModalFocus(event, openWithDialogRef);
                }}
              >
                <div class="file-list-operation-dialog-heading">
                  <div class="file-list-operation-dialog-title">Open With</div>
                  <ContextualHelpButton
                    topicId="working-with-files"
                    label="Open Open With help"
                  />
                </div>
                <p class="file-list-operation-dialog-description">
                  Choose an application for this file. Remembered choices apply
                  only within this Tycho profile.
                </p>
                <div
                  class="file-list-open-with-options"
                  role="radiogroup"
                  aria-label="Applications"
                >
                  <For each={openWithDialog()!.options.applications}>
                    {(application) => (
                      <label class="file-list-open-with-option">
                        <input
                          type="radio"
                          name="open-with-application"
                          checked={
                            selectedOpenWithApplicationId() === application.id
                          }
                          onChange={() =>
                            setSelectedOpenWithApplicationId(application.id)
                          }
                        />
                        <span>{application.name}</span>
                        <Show when={application.isDefault}>
                          <small>System default</small>
                        </Show>
                      </label>
                    )}
                  </For>
                </div>
                <Show when={getFileExtension(openWithDialog()!.entry.name)}>
                  <label class="file-list-open-with-remember">
                    <input
                      type="checkbox"
                      checked={rememberOpenWith()}
                      onChange={(event) =>
                        setRememberOpenWith(event.currentTarget.checked)
                      }
                    />
                    Remember for .
                    {getFileExtension(openWithDialog()!.entry.name)} files in
                    this profile
                  </label>
                </Show>
                <div class="file-list-operation-dialog-actions">
                  <button
                    type="button"
                    class="file-list-op-dialog-cancel"
                    onClick={() => setOpenWithDialog(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    class="file-list-op-dialog-confirm"
                    onClick={() => void submitOpenWithDialog()}
                  >
                    Open
                  </button>
                </div>
              </div>
            </div>
          </Show>

          <Show when={conflictDialog() !== null}>
            <div
              class="file-list-operation-dialog-overlay"
              role="presentation"
            >
              <div
                ref={(element) => {
                  conflictDialogRef = element;
                }}
                class="file-list-operation-dialog"
                role="dialog"
                aria-modal="true"
                aria-label="Resolve name conflicts"
                aria-describedby="conflict-dialog-description"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    chooseConflictResolution("cancel");
                    return;
                  }
                  trapModalFocus(e, conflictDialogRef);
                }}
              >
                <div class="file-list-operation-dialog-heading">
                  <div class="file-list-operation-dialog-title">
                    {conflictDialog()!.conflictNames.length === 1
                      ? "Name conflict"
                      : `${conflictDialog()!.conflictNames.length} name conflicts`}
                  </div>
                  <ContextualHelpButton
                    topicId="working-with-files"
                    label="Open Name Conflict help"
                  />
                </div>
                <p
                  id="conflict-dialog-description"
                  class="file-list-operation-dialog-description"
                >
                  {conflictDialog()!.conflictNames.length === 1
                    ? `"${conflictDialog()!.conflictNames[0]}" already exists in this folder.`
                    : `${conflictDialog()!.conflictNames.length} items already exist in this folder: ${conflictDialog()!.conflictNames.slice(0, 3).join(", ")}${conflictDialog()!.conflictNames.length > 3 ? ", …" : ""}`}{" "}
                  What should happen to{" "}
                  {conflictDialog()!.conflictNames.length === 1 ? "it" : "them"}
                  ?
                </p>
                <div class="file-list-operation-dialog-actions">
                  <button
                    type="button"
                    class="file-list-op-dialog-cancel"
                    onClick={() => chooseConflictResolution("cancel")}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    class="file-list-op-dialog-cancel"
                    onClick={() => chooseConflictResolution("skip")}
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    class="file-list-op-dialog-cancel"
                    onClick={() => chooseConflictResolution("autoRename")}
                  >
                    Keep Both
                  </button>
                  <button
                    type="button"
                    class="file-list-op-dialog-confirm danger"
                    onClick={() => chooseConflictResolution("overwrite")}
                  >
                    {conflictDialog()!.kind === "extract" ? "Replace" : "Overwrite"}
                  </button>
                </div>
              </div>
            </div>
          </Show>

          <Show when={settingsStore.state.listerControlLayout === "inspector"}>
            <ListerChrome
              surface="rail"
              activeMode={activeViewMode()}
              activeSort={activeFileListPresentation().sortBy}
              sortAscending={activeFileListPresentation().sortAsc}
              itemSeparation={activeFileListPresentation().itemSeparation}
              showHidden={activeFileListPresentation().showHidden}
              filterText={activeFileListPresentation().filterText}
              columns={activeFileListPresentation().columns}
              ariaLabel="Content view mode"
              layout="inspector"
              visibility={settingsStore.state.listerControlVisibility}
              onActivate={() => paneStore.setFocusedPane("primary")}
              onModeChange={setActiveViewMode}
              onSortChange={setSortBy}
              onToggleSortDirection={toggleSortDirection}
              onItemSeparationChange={fileListActions.setItemSeparation}
              onToggleShowHidden={fileListActions.toggleShowHidden}
              onFilterChange={fileListActions.setFilterText}
              onColumnsChange={(columns) => {
                const activeTabId = directoryTabsStore.state.activeTabId;
                if (activeTabId) {
                  directoryTabsStore.updateTabPresentation(activeTabId, {
                    columns,
                  });
                }
              }}
            />
          </Show>

          <Show when={directoryTabsStore.state.tabs.length > 0}>
            <div
              class="file-list-tabs"
              classList={{
                "is-cross-pane-drop-target":
                  tabDragState.current()?.sourcePane === "secondary" &&
                  tabDropPreview()?.pane === "primary",
              }}
              role="tablist"
              aria-label="Open directories"
              onContextMenu={(event) => {
                if ((event.target as HTMLElement).closest(".file-list-tab")) return;
                event.preventDefault();
                tabGroupUiState.openMenu("primary", event.clientX, event.clientY);
              }}
            >
              <For each={directoryTabsStore.state.tabs}>
                {(tab) => {
                  const isActive = () =>
                    directoryTabsStore.state.activeTabId === tab.id;
                  const canClose = () =>
                    directoryTabsStore.state.tabs.length > 1 ||
                    paneStore.state.orientation !== "single";
                  const isDragging = () => draggingTabId() === tab.id;
                  const isDropBefore = () =>
                    tabDropPreview()?.pane === "primary" &&
                    tabDropPreview()?.targetTabId === tab.id &&
                    tabDropPreview()?.position === "before";
                  const isDropAfter = () =>
                    tabDropPreview()?.pane === "primary" &&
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
                class="file-list-tab-add"
                title="New tab"
                aria-label="New primary tab"
                onClick={openNewTabAtCurrentPath}
              >
                +
              </button>
              <Show when={settingsStore.state.showTabActionsButton}>
                <TabActionsButton pane="primary" />
              </Show>
            </div>
          </Show>

          <Show when={breadcrumbSegments().length > 0}>
            <nav
              class="file-list-breadcrumb"
              aria-label="Current directory path"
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
                      void completePathDraft(e);
                    }}
                    aria-label="Edit current path"
                  />
                }
              >
                <BreadcrumbTrail
                  segments={breadcrumbSegments()}
                  onNavigate={handleBreadcrumbClick}
                  onCopy={() => copyTextToClipboard(currentPath())}
                  onReady={(api) => {
                    breadcrumbTrail = api;
                  }}
                />
              </Show>

              <Show
                when={settingsStore.state.listerControlLayout !== "inspector"}
              >
                <ListerChrome
                  activeMode={activeViewMode()}
                  activeSort={activeFileListPresentation().sortBy}
                  sortAscending={activeFileListPresentation().sortAsc}
                  itemSeparation={activeFileListPresentation().itemSeparation}
                  showHidden={activeFileListPresentation().showHidden}
                  filterText={activeFileListPresentation().filterText}
                  columns={activeFileListPresentation().columns}
                  ariaLabel="Content view mode"
                  layout={settingsStore.state.listerControlLayout}
                  visibility={settingsStore.state.listerControlVisibility}
                  onActivate={() => paneStore.setFocusedPane("primary")}
                  onModeChange={setActiveViewMode}
                  onSortChange={setSortBy}
                  onToggleSortDirection={toggleSortDirection}
                  onItemSeparationChange={fileListActions.setItemSeparation}
                  onToggleShowHidden={fileListActions.toggleShowHidden}
                  onFilterChange={fileListActions.setFilterText}
                  onColumnsChange={(columns) => {
                    const activeTabId = directoryTabsStore.state.activeTabId;
                    if (activeTabId) {
                      directoryTabsStore.updateTabPresentation(activeTabId, {
                        columns,
                      });
                    }
                  }}
                />
              </Show>

            </nav>
          </Show>
          <Show when={pathRowMenu()}>
            {(target) => (
              <PathRowContextMenu
                target={target()}
                quickAccessLabel={quickAccessLabel()}
                isFavorited={isPathFavorited(
                  workspaceStore.state.favorites,
                  target().path,
                )}
                onCopy={copyTextToClipboard}
                onEditPath={(path) => enterPathEditMode(path)}
                onToggleFavorite={(path, name) =>
                  workspaceStore.toggleFavorite(path, name)
                }
                onDismiss={() => setPathRowMenu(null)}
              />
            )}
          </Show>
          <Show when={activeViewMode() === "icon"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading" role="status">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error" role="alert">
                <ProductIcon
                  icon="warning"
                  size={40}
                  class="file-list-error-icon"
                />
                <div class="file-list-error-title">
                  Failed to load directory
                </div>
                <div class="file-list-error-message">
                  {fileListStore.loadError}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length === 0
              }
            >
              <div class="file-list-empty" role="status">
                <ProductIcon
                  icon={
                    fileListStore.entries.length === 0 ? "folder" : "search"
                  }
                  size={48}
                  class="file-list-empty-icon"
                />
                <div class="file-list-empty-title">
                  {fileListStore.entries.length === 0
                    ? explorerStore.state.selectedPath === VIRTUAL_TRASH_PATH
                      ? "Trash is empty"
                      : "No files"
                    : "No matches"}
                </div>
                <div class="file-list-empty-hint">
                  {fileListStore.entries.length === 0
                    ? explorerStore.state.selectedPath
                      ? explorerStore.state.selectedPath === VIRTUAL_TRASH_PATH
                        ? "Deleted items will appear here."
                        : isTauriRuntime()
                          ? "This directory is empty"
                          : "File listing only available in Tauri desktop app"
                      : "Select a directory to view files"
                    : `No files match the filter pattern "${activeFileListPresentation().filterText}"`}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length > 0
              }
            >
              <div
                class="icon-canvas-wrap"
                onContextMenu={handleBackgroundContextMenu}
                onPointerDown={handleMarqueePointerDown}
              >
                <For each={presentedFileListEntries().sections}>
                  {(section, sectionIndex) => (
                    <section class="lister-section-content">
                      <Show
                        when={
                          activeFileListPresentation().itemSeparation ===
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
                                  data-row-index={index()}
                                  data-file-entry
                                  data-file-drag-handle
                                  data-file-path={entry.path}
                                  data-file-directory={entry.isDirectory}
                                  aria-selected={isRowSelected(index())}
                                  data-cursor={cursorAttr(index())}
                                  class={`icon-item${
                                    isRowSelected(index()) ? " selected" : ""
                                  }${entry.isDirectory ? " is-directory" : ""}`}
                                  classList={{
                                    "is-file-drop-target": isFileDropTarget(
                                      entry.path,
                                    ),
                                    "is-file-dragging": isDraggedFile(
                                      entry.path,
                                    ),
                                  }}
                                  onPointerDown={(e) =>
                                    beginFileDrag(e, entry, index())
                                  }
                                  onClick={(e) =>
                                    handleRowClick(e, index(), entry)
                                  }
                                  onDblClick={() => handleRowDblClick(entry)}
                                  onContextMenu={(e) =>
                                    handleRowContextMenu(e, entry, index())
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
              {renderPrimaryFooter()}
            </Show>
          </Show>

          <Show when={activeViewMode() === "grid"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading" role="status">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error" role="alert">
                <ProductIcon
                  icon="warning"
                  size={40}
                  class="file-list-error-icon"
                />
                <div class="file-list-error-title">
                  Failed to load directory
                </div>
                <div class="file-list-error-message">
                  {fileListStore.loadError}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length === 0
              }
            >
              <div class="file-list-empty" role="status">
                <ProductIcon
                  icon={
                    fileListStore.entries.length === 0 ? "folder" : "search"
                  }
                  size={48}
                  class="file-list-empty-icon"
                />
                <div class="file-list-empty-title">
                  {fileListStore.entries.length === 0
                    ? "No files"
                    : "No matches"}
                </div>
                <div class="file-list-empty-hint">
                  {fileListStore.entries.length === 0
                    ? explorerStore.state.selectedPath
                      ? isTauriRuntime()
                        ? "This directory is empty"
                        : "File listing only available in Tauri desktop app"
                      : "Select a directory to view files"
                    : `No files match the filter pattern "${activeFileListPresentation().filterText}"`}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length > 0
              }
            >
              <div
                class="grid-canvas-wrap"
                onContextMenu={handleBackgroundContextMenu}
                onPointerDown={handleMarqueePointerDown}
              >
                <For each={presentedFileListEntries().sections}>
                  {(section, sectionIndex) => (
                    <section class="lister-section-content">
                      <Show
                        when={
                          activeFileListPresentation().itemSeparation ===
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
                                  data-row-index={index()}
                                  data-file-entry
                                  data-file-drag-handle
                                  data-file-path={entry.path}
                                  data-file-directory={entry.isDirectory}
                                  aria-selected={isRowSelected(index())}
                                  data-cursor={cursorAttr(index())}
                                  class={`grid-card${
                                    isRowSelected(index()) ? " selected" : ""
                                  }${entry.isDirectory ? " is-directory" : ""}`}
                                  classList={{
                                    "is-file-drop-target": isFileDropTarget(
                                      entry.path,
                                    ),
                                    "is-file-dragging": isDraggedFile(
                                      entry.path,
                                    ),
                                  }}
                                  onPointerDown={(e) =>
                                    beginFileDrag(e, entry, index())
                                  }
                                  onClick={(e) =>
                                    handleRowClick(e, index(), entry)
                                  }
                                  onDblClick={() => handleRowDblClick(entry)}
                                  onContextMenu={(e) =>
                                    handleRowContextMenu(e, entry, index())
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
                                    <span class="grid-thumb-badge">
                                      {entry.isDirectory
                                        ? "folder"
                                        : inferFileType(entry.name)}
                                    </span>
                                  </div>
                                  <div
                                    class="grid-card-title"
                                    title={entry.name}
                                  >
                                    {entry.name}
                                  </div>
                                  <div class="grid-card-meta">
                                    <div>
                                      {entry.isDirectory
                                        ? "Folder"
                                        : formatSize(entry.size)}
                                    </div>
                                    <div>
                                      Modified {formatModified(entry.modified)}
                                    </div>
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
              {renderPrimaryFooter()}
            </Show>
          </Show>

          <Show when={activeViewMode() === "thumbnail"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading" role="status">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error" role="alert">
                <ProductIcon
                  icon="warning"
                  size={40}
                  class="file-list-error-icon"
                />
                <div class="file-list-error-title">
                  Failed to load directory
                </div>
                <div class="file-list-error-message">
                  {fileListStore.loadError}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length === 0
              }
            >
              <div class="file-list-empty" role="status">
                <ProductIcon
                  icon={
                    fileListStore.entries.length === 0 ? "folder" : "search"
                  }
                  size={48}
                  class="file-list-empty-icon"
                />
                <div class="file-list-empty-title">
                  {fileListStore.entries.length === 0
                    ? "No files"
                    : "No matches"}
                </div>
                <div class="file-list-empty-hint">
                  {fileListStore.entries.length === 0
                    ? explorerStore.state.selectedPath
                      ? isTauriRuntime()
                        ? "This directory is empty"
                        : "File listing only available in Tauri desktop app"
                      : "Select a directory to view files"
                    : `No files match the filter pattern "${activeFileListPresentation().filterText}"`}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length > 0
              }
            >
              <div
                class="thumbnail-canvas-wrap"
                style={thumbnailCanvasStyle()}
                onContextMenu={handleBackgroundContextMenu}
                onPointerDown={handleMarqueePointerDown}
              >
                <For each={presentedFileListEntries().sections}>
                  {(section, sectionIndex) => (
                    <section class="lister-section-content">
                      <Show
                        when={
                          activeFileListPresentation().itemSeparation ===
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
                                  data-row-index={index()}
                                  data-file-entry
                                  data-file-drag-handle
                                  data-file-path={entry.path}
                                  data-file-directory={entry.isDirectory}
                                  aria-selected={isRowSelected(index())}
                                  data-cursor={cursorAttr(index())}
                                  class={`thumbnail-card${
                                    isRowSelected(index()) ? " selected" : ""
                                  }${entry.isDirectory ? " is-directory" : ""}`}
                                  classList={{
                                    "is-file-drop-target": isFileDropTarget(
                                      entry.path,
                                    ),
                                    "is-file-dragging": isDraggedFile(
                                      entry.path,
                                    ),
                                  }}
                                  onPointerDown={(e) =>
                                    beginFileDrag(e, entry, index())
                                  }
                                  onClick={(e) =>
                                    handleRowClick(e, index(), entry)
                                  }
                                  onDblClick={() => handleRowDblClick(entry)}
                                  onContextMenu={(e) =>
                                    handleRowContextMenu(e, entry, index())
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
              {renderPrimaryFooter(<ThumbnailSizeControl />)}
            </Show>
          </Show>

          <Show when={activeViewMode() === "tree"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading" role="status">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error" role="alert">
                <ProductIcon
                  icon="warning"
                  size={40}
                  class="file-list-error-icon"
                />
                <div class="file-list-error-title">
                  Failed to load directory
                </div>
                <div class="file-list-error-message">
                  {fileListStore.loadError}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length === 0
              }
            >
              <div class="file-list-empty" role="status">
                <ProductIcon
                  icon={
                    fileListStore.entries.length === 0 ? "folder" : "search"
                  }
                  size={48}
                  class="file-list-empty-icon"
                />
                <div class="file-list-empty-title">
                  {fileListStore.entries.length === 0
                    ? "No files"
                    : "No matches"}
                </div>
                <div class="file-list-empty-hint">
                  {fileListStore.entries.length === 0
                    ? explorerStore.state.selectedPath
                      ? isTauriRuntime()
                        ? "This directory is empty"
                        : "File listing only available in Tauri desktop app"
                      : "Select a directory to view files"
                    : `No files match the filter pattern "${activeFileListPresentation().filterText}"`}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                filteredAndSortedEntries().length > 0
              }
            >
              <div
                class="file-list-table-wrap content-tree-wrap"
                onContextMenu={handleBackgroundContextMenu}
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
                                onMouseDown={(event) =>
                                  beginResize(column, event)
                                }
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
                            onContextMenu={(e) =>
                              handleTreeRowContextMenu(e, row)
                            }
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
                            onPointerDown={(e) =>
                              beginFileDrag(e, row.entry, row.topLevelIndex)
                            }
                            onClick={(e) => handleTreeRowClick(e, row)}
                            onDblClick={() => handleRowDblClick(row.entry)}
                            onContextMenu={(e) =>
                              handleTreeRowContextMenu(e, row)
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
              {renderPrimaryFooter()}
            </Show>
          </Show>

          <Show when={activeViewMode() === "list"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading" role="status">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error" role="alert">
                <ProductIcon
                  icon="warning"
                  size={40}
                  class="file-list-error-icon"
                />
                <div class="file-list-error-title">
                  Failed to load directory
                </div>
                <div class="file-list-error-message">
                  {fileListStore.loadError}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                fileListStore.entries.length === 0
              }
            >
              <div class="file-list-empty" role="status">
                <ProductIcon
                  icon="folder"
                  size={48}
                  class="file-list-empty-icon"
                />
                <div class="file-list-empty-title">
                  {explorerStore.state.selectedPath === VIRTUAL_TRASH_PATH
                    ? "Trash is empty"
                    : activeLibraryId()
                      ? "This library is empty"
                      : "No files"}
                </div>
                <div class="file-list-empty-hint">
                  {explorerStore.state.selectedPath
                    ? explorerStore.state.selectedPath === VIRTUAL_TRASH_PATH
                      ? "Deleted items will appear here."
                      : activeLibraryId()
                        ? "Right-click any file or folder and choose Add to Library."
                        : isTauriRuntime()
                          ? "This directory is empty"
                          : "File listing only available in Tauri desktop app"
                    : "Select a directory to view files"}
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                fileListStore.entries.length > 0 &&
                filteredAndSortedEntries().length === 0
              }
            >
              <div class="file-list-empty">
                <ProductIcon
                  icon="search"
                  size={48}
                  class="file-list-empty-icon"
                />
                <div class="file-list-empty-title">No matches</div>
                <div class="file-list-empty-hint">
                  No files match the filter pattern "
                  {activeFileListPresentation().filterText}"
                </div>
              </div>
            </Show>

            <Show
              when={
                !fileListStore.isLoading &&
                !fileListStore.loadError &&
                fileListStore.entries.length > 0 &&
                filteredAndSortedEntries().length > 0
              }
            >
              <div
                class="file-list-table-wrap"
                onContextMenu={handleBackgroundContextMenu}
                onPointerDown={handleMarqueePointerDown}
              >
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
                                onMouseDown={(event) =>
                                  beginResize(column, event)
                                }
                              />
                            </th>
                          );
                        }}
                      </For>
                    </tr>
                  </thead>
                  <tbody ref={tbodyRef}>
                    <For each={presentedFileListEntries().sections}>
                      {(section, sectionIndex) => (
                        <>
                          <Show
                            when={
                              activeFileListPresentation().itemSeparation ===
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
                                  activeFileListPresentation().sortBy
                                ]
                              }
                              sortAscending={
                                activeFileListPresentation().sortAsc
                              }
                              onToggle={() =>
                                toggleSectionCollapsed(section.kind)
                              }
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
                                    data-row-index={index()}
                                    data-file-entry
                                    data-file-path={entry.path}
                                    data-file-directory={entry.isDirectory}
                                    aria-selected={isRowSelected(index())}
                                    data-cursor={cursorAttr(index())}
                                    class={`file-list-row${
                                      isRowSelected(index()) ? " selected" : ""
                                    }${entry.isDirectory ? " is-directory" : ""}`}
                                    classList={{
                                      "is-file-drop-target": isFileDropTarget(
                                        entry.path,
                                      ),
                                      "is-file-dragging": isDraggedFile(
                                        entry.path,
                                      ),
                                    }}
                                    onPointerDown={(e) =>
                                      beginFileDrag(e, entry, index())
                                    }
                                    onClick={(e) =>
                                      handleRowClick(e, index(), entry)
                                    }
                                    onDblClick={() => handleRowDblClick(entry)}
                                    onContextMenu={(e) =>
                                      handleRowContextMenu(e, entry, index())
                                    }
                                  >
                                    <For each={columnOrder()}>
                                      {(column) =>
                                        renderEntryCell(column, entry)
                                      }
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
              {renderPrimaryFooter()}
            </Show>
          </Show>

          <Show when={fileDragState.current() !== null}>
            <div
              class="file-drag-ghost"
              style={{
                left: `${fileDragState.current()!.x + 14}px`,
                top: `${fileDragState.current()!.y + 14}px`,
              }}
            >
              <span>
                {fileDragState.current()!.operation === "copy" ? "+" : "↪"}
              </span>
              {fileDragState.current()!.entries.length === 1
                ? fileDragState.current()!.entries[0].name
                : `${fileDragState.current()!.entries.length} items`}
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
        </section>

        <Show when={paneStore.state.orientation !== "single"}>
          <div
            class="splitter"
            classList={{
              vertical: paneStore.state.orientation === "vertical",
              horizontal: paneStore.state.orientation === "horizontal",
            }}
            onMouseDown={handleSplitterMouseDown}
          />
          <SplitPaneView
            onQueueClipboard={queueClipboardEntries}
            onPaste={(targetDirectory) =>
              void pasteIntoDirectory(targetDirectory, "secondary")
            }
            canPaste={canPaste}
          />
        </Show>
      </div>
    </div>
  );
}
