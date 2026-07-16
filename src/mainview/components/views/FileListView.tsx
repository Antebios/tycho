import {
  Show,
  For,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  untrack,
} from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  fileListStore,
  fileListActions,
  filteredAndSortedEntries,
  getNextSelectionIndex,
  formatSize,
  formatModified,
  type SortBy,
} from "../../state/fileListStore";
import { explorerStore, fileListNavigation } from "../../state/explorerStore";
import { directoryTabsStore } from "../../state/directoryTabsStore";
import { paneStore } from "../../state/paneStore";
import { SplitPaneView } from "./SplitPaneView";
import {
  settingsStore,
  type DensityPreset,
  type ViewMode,
} from "../../state/settingsStore";
import { fileOperationCommands } from "../../state/fileOperationCommands";
import { isTauriRuntime } from "../../utils/tauri";
import {
  buildChildPath,
  validateLeafName,
  buildErrorFeedbackMessage as buildErrorFeedbackMessagePure,
  buildPasteSuccessMessage,
  buildBreadcrumbSegments,
} from "../../utils/fileListViewHelpers";
import type {
  DirectoryListing,
  FileEntry,
  FileOperationRequest,
  FileOperationResponse,
} from "../../../types/tauri.types";
import "./FileListView.css";

function inferFileType(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (!ext) return "File";
  const typeMap: Record<string, string> = {
    txt: "Text",
    md: "Markdown",
    json: "JSON",
    js: "JS",
    ts: "TypeScript",
    tsx: "TSX",
    jsx: "JSX",
    css: "CSS",
    html: "HTML",
    png: "Image",
    jpg: "Image",
    jpeg: "Image",
    gif: "Image",
    svg: "Image",
    pdf: "PDF",
    zip: "Archive",
    tar: "Archive",
    gz: "Archive",
  };
  return typeMap[ext] || ext.toUpperCase();
}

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
      entry: FileEntry;
    }
  | {
      kind: "newFile" | "newFolder";
      directory: string;
    };

type FileOperationRunOptions = {
  optimisticApply?: () => (() => void) | null;
  successMessage?: string | ((response: FileOperationResponse) => string);
};

export function FileListView(): JSX.Element {
  type ColumnKey = SortBy;
  const DEFAULT_COLUMN_ORDER: ColumnKey[] = [
    "name",
    "type",
    "modified",
    "size",
  ];
  const COLUMN_LABELS: Record<ColumnKey, string> = {
    name: "Name",
    type: "Type",
    modified: "Modified",
    size: "Size",
  };
  const MIN_COLUMN_WIDTH: Record<ColumnKey, number> = {
    name: 160,
    type: 100,
    modified: 140,
    size: 90,
  };

  const [columnWidths, setColumnWidths] = createSignal<
    Record<ColumnKey, number>
  >({
    name: 420,
    type: 170,
    modified: 220,
    size: 110,
  });
  const [isPathEditMode, setIsPathEditMode] = createSignal(false);
  const [pathDraft, setPathDraft] = createSignal("");
  const [copyState, setCopyState] = createSignal<"idle" | "copied" | "error">(
    "idle",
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
  const [columnOrder, setColumnOrder] =
    createSignal<ColumnKey[]>(DEFAULT_COLUMN_ORDER);
  const [draggingColumn, setDraggingColumn] = createSignal<ColumnKey | null>(
    null,
  );
  type ColumnDropPreview = { target: ColumnKey; position: "before" | "after" };
  type ColumnDragGhost = {
    label: string;
    x: number;
    y: number;
    width: number;
  };
  const [columnDropPreview, setColumnDropPreview] =
    createSignal<ColumnDropPreview | null>(null);
  const [columnDragGhost, setColumnDragGhost] =
    createSignal<ColumnDragGhost | null>(null);
  const [draggingTabId, setDraggingTabId] = createSignal<string | null>(null);
  type TabDropPreview = { targetId: string; position: "before" | "after" };
  type TabDragGhost = {
    label: string;
    x: number;
    y: number;
    width: number;
  };
  const [tabDropPreview, setTabDropPreview] =
    createSignal<TabDropPreview | null>(null);
  const [tabDragGhost, setTabDragGhost] = createSignal<TabDragGhost | null>(
    null,
  );
  const [operationFeedback, setOperationFeedback] =
    createSignal<OperationFeedback | null>(null);
  const [operationDialog, setOperationDialog] =
    createSignal<OperationDialogState | null>(null);
  const [operationDialogName, setOperationDialogName] = createSignal("");
  const [isOperationDialogSubmitting, setIsOperationDialogSubmitting] =
    createSignal(false);

  let removeResizeListeners: (() => void) | null = null;
  let copyStateTimeout: number | undefined;
  let operationFeedbackTimeout: number | undefined;

  const beginResize = (column: ColumnKey, event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = columnWidths()[column];

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handlePointerMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const nextWidth = Math.max(MIN_COLUMN_WIDTH[column], startWidth + delta);
      setColumnWidths((prev) => ({ ...prev, [column]: nextWidth }));
    };

    const handlePointerUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("mouseup", handlePointerUp);
      removeResizeListeners = null;
    };

    window.addEventListener("mousemove", handlePointerMove);
    window.addEventListener("mouseup", handlePointerUp);

    removeResizeListeners = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("mouseup", handlePointerUp);
    };
  };

  onCleanup(() => {
    removeResizeListeners?.();
    if (copyStateTimeout !== undefined) {
      window.clearTimeout(copyStateTimeout);
    }
    if (operationFeedbackTimeout !== undefined) {
      window.clearTimeout(operationFeedbackTimeout);
    }
  });

  let containerRef!: HTMLDivElement;
  let tbodyRef!: HTMLTableSectionElement;
  let breadcrumbInputRef: HTMLInputElement | undefined;
  let operationDialogRef: HTMLDivElement | undefined;
  let operationDialogInputRef: HTMLInputElement | undefined;
  let operationDialogConfirmRef: HTMLButtonElement | undefined;

  const scrollRowIntoView = (index: number) => {
    const row = tbodyRef?.querySelector<HTMLTableRowElement>(
      `tr[data-row-index="${index}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  };

  const handleRowClick = (e: MouseEvent, index: number, entry: FileEntry) => {
    if ((e.ctrlKey || e.metaKey) && entry.isDirectory) {
      e.preventDefault();
      const newTab = directoryTabsStore.openTab(entry.path);
      directoryTabsStore.activateTab(newTab.id);
      fileListNavigation.navigate(entry.path);
      return;
    }
    fileListActions.selectEntry(index);
    containerRef?.focus({ preventScroll: true });
  };

  const handleRowDblClick = (entry: FileEntry) => {
    if (entry.isDirectory) {
      fileListActions.setFilterText("");
      fileListNavigation.navigate(entry.path);
    }
  };

  const loadDirectoryEntries = (path: string) => {
    if (!isTauriRuntime()) {
      fileListActions.setEntries([]);
      return Promise.resolve();
    }

    fileListActions.setLoading(true);
    return invoke<DirectoryListing>("list_directory", { path })
      .then((result) => fileListActions.setEntries(result.entries))
      .catch((err) => fileListActions.setError(String(err)));
  };

  const refreshActiveDirectory = () => {
    const path = explorerStore.state.selectedPath;
    if (!path) return Promise.resolve();
    return loadDirectoryEntries(path);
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

  const applyOptimisticDelete = (entry: FileEntry): (() => void) => {
    const previousEntries = [...fileListStore.entries];
    const previousSelectedIndex = fileListStore.selectedIndex;
    const nextEntries = previousEntries.filter(
      (item) => item.path !== entry.path,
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
      size: 0,
      modified: Math.floor(Date.now() / 1000),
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
      setTimedOperationFeedback({
        kind: "error",
        message: buildErrorFeedbackMessage(response, operation),
      });
      return response;
    }

    await refreshActiveDirectory();
    selectEntryByPath(response.targetPath ?? response.sourcePath);
    const successMessage =
      typeof options?.successMessage === "function"
        ? options.successMessage(response)
        : options?.successMessage;
    setTimedOperationFeedback({
      kind: "success",
      message:
        successMessage ?? `${response.operation} completed successfully.`,
    });
    return response;
  };

  type FileContextMenuState = { entry: FileEntry; x: number; y: number } | null;
  type BackgroundContextMenuState = {
    directory: string;
    x: number;
    y: number;
  } | null;
  const [fileContextMenu, setFileContextMenu] =
    createSignal<FileContextMenuState>(null);
  const [backgroundContextMenu, setBackgroundContextMenu] =
    createSignal<BackgroundContextMenuState>(null);
  type ClipboardOperation = {
    kind: "copy" | "cut";
    sourcePath: string;
  };
  const [clipboardOperation, setClipboardOperation] =
    createSignal<ClipboardOperation | null>(null);

  const handleRowContextMenu = (e: MouseEvent, entry: FileEntry) => {
    e.preventDefault();
    e.stopPropagation();
    setBackgroundContextMenu(null);
    setFileContextMenu({ entry, x: e.clientX, y: e.clientY });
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

  const dismissContextMenus = () => {
    setFileContextMenu(null);
    setBackgroundContextMenu(null);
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

  const openDeleteDialog = (entry: FileEntry) => {
    setOperationDialog({ kind: "delete", entry });
    setOperationDialogName(entry.name);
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
        await runFileOperation(
          { kind: "delete", path: dialog.entry.path },
          {
            optimisticApply: () => applyOptimisticDelete(dialog.entry),
            successMessage: `Deleted ${dialog.entry.name}`,
          },
        );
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
    if (dialog.kind === "delete") return "Delete";
    if (dialog.kind === "rename") return "Rename";
    return "Create";
  };

  const operationDialogAriaLabel = () => {
    const dialog = operationDialog();
    if (!dialog) return "File operation";
    if (dialog.kind === "rename") return "Rename item";
    if (dialog.kind === "delete") return "Delete item";
    return dialog.kind === "newFile" ? "Create new file" : "Create new folder";
  };

  const operationDialogDeleteMessage = () => {
    const dialog = operationDialog();
    if (!dialog || dialog.kind !== "delete") {
      return "";
    }

    return `Delete ${dialog.entry.isDirectory ? "folder" : "file"} "${dialog.entry.name}"?`;
  };

  const operationDialogDescription = () => {
    const dialog = operationDialog();
    if (!dialog) return "";
    if (dialog.kind === "rename") {
      return "Choose a new name for the selected item.";
    }
    if (dialog.kind === "delete") {
      return "This action removes the item from disk and cannot be undone.";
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
    if (!dialog || dialog.kind === "delete") {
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
    if (!dialog || dialog.kind === "delete") {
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

  const deleteEntry = (entry: FileEntry) => {
    openDeleteDialog(entry);
  };

  const renameEntryFromContext = () => {
    const current = fileContextMenu();
    if (!current) return;
    dismissContextMenus();
    renameEntry(current.entry);
  };

  const deleteEntryFromContext = () => {
    const current = fileContextMenu();
    if (!current) return;
    dismissContextMenus();
    deleteEntry(current.entry);
  };

  const queueClipboardOperation = (kind: "copy" | "cut") => {
    const current = fileContextMenu();
    if (!current) return;

    setClipboardOperation({
      kind,
      sourcePath: current.entry.path,
    });
    setTimedOperationFeedback({
      kind: "info",
      message: `${kind === "copy" ? "Copied" : "Cut"} ${current.entry.name}`,
    });
    dismissContextMenus();
  };

  const pasteIntoDirectory = async (targetDirectory: string) => {
    const op = clipboardOperation();
    if (!op) return;

    const normalize = (value: string) =>
      value.replace(/\\/g, "/").replace(/\/+$/, "");
    const normalizedSource = normalize(op.sourcePath);
    const normalizedTarget = normalize(targetDirectory);
    if (
      normalizedTarget === normalizedSource ||
      normalizedTarget.startsWith(`${normalizedSource}/`)
    ) {
      setTimedOperationFeedback({
        kind: "error",
        message: "Cannot paste into the same path or its child path.",
      });
      return;
    }

    dismissContextMenus();
    const result = await runFileOperation(
      {
        kind: op.kind,
        sourcePath: op.sourcePath,
        targetDirectory,
      },
      {
        successMessage: (response) =>
          buildPasteSuccessMessage(op.kind, op.sourcePath, response.targetPath),
      },
    );

    if (result.success && op.kind === "cut") {
      setClipboardOperation(null);
    }
  };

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

    const entries = filteredAndSortedEntries();
    const current = fileListStore.selectedIndex;

    if ((e.ctrlKey || e.metaKey) && (e.key === "c" || e.key === "C")) {
      if (current !== null && entries[current]) {
        e.preventDefault();
        setClipboardOperation({
          kind: "copy",
          sourcePath: entries[current].path,
        });
        setTimedOperationFeedback({
          kind: "info",
          message: `Copied ${entries[current].name}`,
        });
        dismissContextMenus();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && (e.key === "x" || e.key === "X")) {
      if (current !== null && entries[current]) {
        e.preventDefault();
        setClipboardOperation({
          kind: "cut",
          sourcePath: entries[current].path,
        });
        setTimedOperationFeedback({
          kind: "info",
          message: `Cut ${entries[current].name}`,
        });
        dismissContextMenus();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && (e.key === "v" || e.key === "V")) {
      const directory = currentPath();
      if (directory && canPaste()) {
        e.preventDefault();
        void pasteIntoDirectory(directory);
      }
      return;
    }

    if (e.key === "F2") {
      const selected = getSelectedEntry();
      if (selected) {
        e.preventDefault();
        renameEntry(selected);
      }
      return;
    }

    if (e.key === "Delete") {
      const selected = getSelectedEntry();
      if (selected) {
        e.preventDefault();
        deleteEntry(selected);
      }
      return;
    }

    if (entries.length === 0) return;

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        const next = getNextSelectionIndex(
          current,
          entries.length,
          "ArrowDown",
        );
        if (next !== null) {
          fileListActions.selectEntry(next);
          scrollRowIntoView(next);
        }
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        const prev = getNextSelectionIndex(current, entries.length, "ArrowUp");
        if (prev !== null) {
          fileListActions.selectEntry(prev);
          scrollRowIntoView(prev);
        }
        break;
      }
      case "Home": {
        e.preventDefault();
        const home = getNextSelectionIndex(current, entries.length, "Home");
        if (home !== null) {
          fileListActions.selectEntry(home);
          scrollRowIntoView(home);
        }
        break;
      }
      case "End": {
        e.preventDefault();
        const end = getNextSelectionIndex(current, entries.length, "End");
        if (end !== null) {
          fileListActions.selectEntry(end);
          scrollRowIntoView(end);
        }
        break;
      }
      case "Enter": {
        if (current !== null) {
          e.preventDefault();
          const entry = entries[current];
          if (entry?.isDirectory) {
            fileListActions.setFilterText("");
            fileListNavigation.navigate(entry.path);
          }
        }
        break;
      }
      case "Escape": {
        fileListActions.selectEntry(null);
        break;
      }
    }
  };

  // Reactive auto-load: re-runs whenever explorerStore.state.selectedPath changes.
  // Runs unconditionally so the effect is always tracked reactively. IPC is only
  // invoked when running inside Tauri; the web build shows an empty/hint state.
  // Avoid async/await inside createEffect — use .then/.catch so Solid tracks the
  // synchronous reactive read before any suspension point.
  createEffect(() => {
    const path = explorerStore.state.selectedPath;
    if (!path || !isTauriRuntime()) {
      fileListActions.setEntries([]);
      return;
    }
    untrack(() => fileListActions.restoreTabViewState(path));
    void loadDirectoryEntries(path);
  });

  // Keep tabs synchronized with whichever directory is currently active.
  // NOTE: tab sync is now handled synchronously inside explorerStore.selectPath,
  // which calls directoryTabsStore.ensureTab whenever a path is selected.
  // There is intentionally no reactive createEffect here to avoid feedback loops.

  const handleSort = (column: SortBy) => {
    if (suppressNextSortClick) {
      suppressNextSortClick = false;
      return;
    }
    if (fileListStore.sortBy === column) {
      fileListActions.toggleSortDir();
    } else {
      fileListActions.setSortBy(column);
    }
  };

  const sortArrow = (column: SortBy) =>
    fileListStore.sortBy === column ? (
      <span class="file-list-sort-arrow">
        {fileListStore.sortAsc ? "↑" : "↓"}
      </span>
    ) : null;

  let columnDragStartX = 0;
  let isColumnDragThresholdMet = false;
  let suppressNextSortClick = false;
  const columnHeaderRefs: Partial<Record<ColumnKey, HTMLTableCellElement>> = {};
  let suppressNextTabClick = false;
  const tabRefs: Record<string, HTMLButtonElement> = {};

  const getColumnDropPreview = (
    sourceColumn: ColumnKey,
    clientX: number,
  ): ColumnDropPreview | null => {
    const order = columnOrder();
    if (order.length === 0) return null;

    const refs = order
      .map((column) => ({ column, el: columnHeaderRefs[column] }))
      .filter((item): item is { column: ColumnKey; el: HTMLTableCellElement } =>
        Boolean(item.el),
      );

    if (refs.length === 0) return null;

    const first = refs[0];
    const last = refs[refs.length - 1];
    const firstRect = first.el.getBoundingClientRect();
    const lastRect = last.el.getBoundingClientRect();

    if (clientX <= firstRect.left) {
      return { target: first.column, position: "before" };
    }
    if (clientX >= lastRect.right) {
      return { target: last.column, position: "after" };
    }

    for (const { column, el } of refs) {
      const rect = el.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right) continue;
      if (column === sourceColumn) return null;
      return {
        target: column,
        position: clientX < rect.left + rect.width / 2 ? "before" : "after",
      };
    }

    return null;
  };

  const applyColumnReorder = (
    sourceColumn: ColumnKey,
    preview: ColumnDropPreview,
  ) => {
    setColumnOrder((prev) => {
      const sourceIndex = prev.indexOf(sourceColumn);
      const targetIndex = prev.indexOf(preview.target);
      if (sourceIndex === -1 || targetIndex === -1) {
        return prev;
      }

      const next = [...prev];
      next.splice(sourceIndex, 1);
      const insertionBase = next.indexOf(preview.target);
      const insertionIndex =
        preview.position === "after" ? insertionBase + 1 : insertionBase;
      next.splice(insertionIndex, 0, sourceColumn);
      return next;
    });
  };

  const handleColumnMouseDown = (column: ColumnKey, event: MouseEvent) => {
    if ((event.target as HTMLElement).closest(".file-list-resize-handle")) {
      return;
    }

    columnDragStartX = event.clientX;
    isColumnDragThresholdMet = false;
    setDraggingColumn(column);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const distance = Math.abs(moveEvent.clientX - columnDragStartX);
      if (distance > 5 && !isColumnDragThresholdMet) {
        isColumnDragThresholdMet = true;
      }

      if (!isColumnDragThresholdMet) {
        return;
      }

      setColumnDropPreview(getColumnDropPreview(column, moveEvent.clientX));
      setColumnDragGhost({
        label: COLUMN_LABELS[column],
        x: moveEvent.clientX + 14,
        y: moveEvent.clientY + 10,
        width: columnHeaderRefs[column]?.getBoundingClientRect().width ?? 140,
      });
    };

    const handleMouseUp = () => {
      if (isColumnDragThresholdMet) {
        suppressNextSortClick = true;
        const preview = columnDropPreview();
        if (preview) {
          applyColumnReorder(column, preview);
        }
        window.setTimeout(() => {
          suppressNextSortClick = false;
        }, 0);
      }

      setDraggingColumn(null);
      setColumnDropPreview(null);
      setColumnDragGhost(null);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const renderEntryCell = (column: ColumnKey, entry: FileEntry) => {
    switch (column) {
      case "name":
        return (
          <td class="file-list-cell file-list-cell-name">
            <span class="file-list-icon">
              {entry.isDirectory ? "📁" : "📄"}
            </span>
            <span class="file-list-name">{entry.name}</span>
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
      default:
        return null;
    }
  };

  const currentPath = () => explorerStore.state.selectedPath ?? "";

  /**
   * The global toolbar's search box applies to whichever pane's active tab
   * last had focus (see paneStore.state.focusedPane) — falls back to the
   * primary pane whenever there's no split (or focus hasn't moved yet).
   */
  const isSecondaryFocused = () =>
    paneStore.state.orientation !== "single" &&
    paneStore.state.focusedPane === "secondary";

  const activeFilterText = () =>
    isSecondaryFocused()
      ? paneStore.getSecondaryController().state.filterText
      : fileListStore.filterText;

  const setActiveFilterText = (value: string) => {
    if (isSecondaryFocused()) {
      paneStore.getSecondaryController().actions.setFilterText(value);
    } else {
      fileListActions.setFilterText(value);
    }
  };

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

  const handleTabClose = (tabId: string, event: MouseEvent) => {
    event.stopPropagation();
    const wasActive = directoryTabsStore.state.activeTabId === tabId;
    directoryTabsStore.closeTab(tabId);

    // After close, sync explorer selection to new active tab if tab was active
    if (wasActive) {
      const nextActiveTab = directoryTabsStore.state.tabs.find(
        (tab) => tab.id === directoryTabsStore.state.activeTabId,
      );
      if (
        nextActiveTab &&
        nextActiveTab.path !== explorerStore.state.selectedPath
      ) {
        fileListNavigation.navigate(nextActiveTab.path);
      }
    }
  };

  let dragStartX = 0;
  let isDragThresholdMet = false;

  const getTabDropPreview = (
    sourceTabId: string,
    clientX: number,
  ): TabDropPreview | null => {
    const tabs = directoryTabsStore.state.tabs;
    if (tabs.length === 0) return null;

    const refs = tabs
      .map((tab) => ({ id: tab.id, el: tabRefs[tab.id] }))
      .filter((item): item is { id: string; el: HTMLButtonElement } =>
        Boolean(item.el),
      );

    if (refs.length === 0) return null;

    const first = refs[0];
    const last = refs[refs.length - 1];
    const firstRect = first.el.getBoundingClientRect();
    const lastRect = last.el.getBoundingClientRect();

    if (clientX <= firstRect.left) {
      return { targetId: first.id, position: "before" };
    }
    if (clientX >= lastRect.right) {
      return { targetId: last.id, position: "after" };
    }

    for (const { id, el } of refs) {
      const rect = el.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right) continue;
      if (id === sourceTabId) return null;

      return {
        targetId: id,
        position: clientX < rect.left + rect.width / 2 ? "before" : "after",
      };
    }

    return null;
  };

  const handleTabMouseDown = (tabId: string, event: MouseEvent) => {
    if (directoryTabsStore.state.tabs.length <= 1) return;
    if ((event.target as HTMLElement).closest(".file-list-tab-close")) return;

    dragStartX = event.clientX;
    isDragThresholdMet = false;
    setDraggingTabId(tabId);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const distance = Math.abs(moveEvent.clientX - dragStartX);
      if (distance > 5 && !isDragThresholdMet) {
        isDragThresholdMet = true;
      }

      if (!isDragThresholdMet) {
        return;
      }

      setTabDropPreview(getTabDropPreview(tabId, moveEvent.clientX));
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
          directoryTabsStore.reorderTabsWithPosition(
            tabId,
            preview.targetId,
            preview.position,
          );
        }
        window.setTimeout(() => {
          suppressNextTabClick = false;
        }, 0);
      }

      setDraggingTabId(null);
      setTabDropPreview(null);
      setTabDragGhost(null);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const setCopyFeedback = (state: "idle" | "copied" | "error") => {
    setCopyState(state);
    if (copyStateTimeout !== undefined) {
      window.clearTimeout(copyStateTimeout);
    }
    if (state !== "idle") {
      copyStateTimeout = window.setTimeout(() => setCopyState("idle"), 1400);
    }
  };

  const copyPathToClipboard = async () => {
    const path = currentPath();
    if (!path) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(path);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = path;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopyFeedback("copied");
    } catch {
      setCopyFeedback("error");
    }
  };

  const enterPathEditMode = () => {
    const path = currentPath();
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
      target.closest(".file-list-breadcrumb-action") ||
      target.closest(".file-list-breadcrumb-input")
    ) {
      return;
    }
    enterPathEditMode();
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

  return (
    <div
      ref={containerRef}
      class="file-list-container"
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
    >
      <Show when={fileContextMenu() !== null}>
        <ul
          class="tree-context-menu"
          role="menu"
          style={{
            left: `${fileContextMenu()!.x}px`,
            top: `${fileContextMenu()!.y}px`,
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Show when={fileContextMenu()!.entry.isDirectory}>
            <li
              role="menuitem"
              class="tree-context-menu-item"
              onClick={() => openRowInNewTab(fileContextMenu()!.entry.path)}
            >
              Open in New Tab
            </li>
          </Show>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => queueClipboardOperation("copy")}
          >
            Copy
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => queueClipboardOperation("cut")}
          >
            Cut
          </li>
          <Show when={fileContextMenu()!.entry.isDirectory}>
            <li
              role="menuitem"
              class="tree-context-menu-item"
              aria-disabled={!canPaste()}
              style={
                !canPaste()
                  ? { opacity: "0.5", "pointer-events": "none" }
                  : undefined
              }
              onClick={() =>
                void pasteIntoDirectory(fileContextMenu()!.entry.path)
              }
            >
              Paste Into Folder
            </li>
          </Show>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => void renameEntryFromContext()}
          >
            Rename
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => void deleteEntryFromContext()}
          >
            Delete
          </li>
        </ul>
      </Show>

      <Show when={backgroundContextMenu() !== null}>
        <ul
          class="tree-context-menu"
          role="menu"
          style={{
            left: `${backgroundContextMenu()!.x}px`,
            top: `${backgroundContextMenu()!.y}px`,
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => void createInBackground("newFile")}
          >
            New File
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => void createInBackground("newFolder")}
          >
            New Folder
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            aria-disabled={!canPaste()}
            style={
              !canPaste()
                ? { opacity: "0.5", "pointer-events": "none" }
                : undefined
            }
            onClick={() => void pasteInBackground()}
          >
            Paste
          </li>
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

      <div class="global-toolbar" role="toolbar" aria-label="Workspace display controls">
        <div class="density-selector" role="group" aria-label="Row density">
          <For
            each={
              [
                { value: "compact", label: "Compact", short: "Cp" },
                { value: "comfortable", label: "Comfortable", short: "Cf" },
                { value: "spacious", label: "Spacious", short: "Sp" },
              ] as { value: DensityPreset; label: string; short: string }[]
            }
          >
            {(preset) => (
              <button
                type="button"
                class="density-btn"
                classList={{
                  "is-active": settingsStore.state.density === preset.value,
                }}
                aria-pressed={settingsStore.state.density === preset.value}
                title={`${preset.label} density`}
                onClick={() => settingsStore.setDensity(preset.value)}
              >
                {preset.short}
              </button>
            )}
          </For>
        </div>
        <input
          type="text"
          class="file-list-search-input global-toolbar-search"
          placeholder="Filter by regex (e.g., '^.*\\.ts$' for TypeScript files)"
          value={activeFilterText()}
          onInput={(e) =>
            setActiveFilterText((e.target as HTMLInputElement).value)
          }
        />
        {activeFilterText() && (
          <button
            type="button"
            class="file-list-search-clear"
            title="Clear search"
            onClick={() => setActiveFilterText("")}
          >
            ✕
          </button>
        )}
        <div class="split-selector" role="group" aria-label="Split view">
          <button
            type="button"
            class="split-btn"
            classList={{
              "is-active": paneStore.state.orientation === "vertical",
            }}
            aria-pressed={paneStore.state.orientation === "vertical"}
            title="Split vertically"
            onClick={() =>
              paneStore.state.orientation === "vertical"
                ? paneStore.closeSplit()
                : paneStore.splitVertical(explorerStore.state.selectedPath)
            }
          >
            ⬓
          </button>
          <button
            type="button"
            class="split-btn"
            classList={{
              "is-active": paneStore.state.orientation === "horizontal",
            }}
            aria-pressed={paneStore.state.orientation === "horizontal"}
            title="Split horizontally"
            onClick={() =>
              paneStore.state.orientation === "horizontal"
                ? paneStore.closeSplit()
                : paneStore.splitHorizontal(
                    explorerStore.state.selectedPath,
                  )
            }
          >
            ▤
          </button>
        </div>
      </div>

      <div
        class="split-zone"
        classList={{
          vertical: paneStore.state.orientation === "vertical",
          horizontal: paneStore.state.orientation === "horizontal",
        }}
      >
        <section
          class="pane"
          classList={{ active: paneStore.state.orientation === "single" }}
          onMouseDown={() => paneStore.setFocusedPane("primary")}
        >


          <Show when={operationFeedback() !== null}>
            <div
              class={`file-list-operation-feedback file-list-operation-feedback-${operationFeedback()!.kind}`}
              role={operationFeedback()!.kind === "error" ? "alert" : "status"}
              aria-live={
                operationFeedback()!.kind === "error" ? "assertive" : "polite"
              }
            >
              {operationFeedback()!.message}
            </div>
          </Show>

          <Show when={operationDialog() !== null}>
            <div
              class="file-list-operation-dialog-overlay"
              role="presentation"
              onClick={() => closeOperationDialog()}
            >
              <div
                ref={(el) => {
                  operationDialogRef = el;
                }}
                class="file-list-operation-dialog"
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
                        "button:not([disabled]), input:not([disabled])",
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
                <div class="file-list-operation-dialog-title">
                  {operationDialogTitle()}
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

                <Show when={operationDialog()!.kind !== "delete"}>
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

          <Show when={directoryTabsStore.state.tabs.length > 0}>
            <div
              class="file-list-tabs"
              role="tablist"
              aria-label="Open directories"
            >
              <For each={directoryTabsStore.state.tabs}>
                {(tab) => {
                  const isActive = () =>
                    directoryTabsStore.state.activeTabId === tab.id;
                  const canClose = () =>
                    directoryTabsStore.state.tabs.length > 1;
                  const isDragging = () => draggingTabId() === tab.id;
                  const isDropBefore = () =>
                    tabDropPreview()?.targetId === tab.id &&
                    tabDropPreview()?.position === "before";
                  const isDropAfter = () =>
                    tabDropPreview()?.targetId === tab.id &&
                    tabDropPreview()?.position === "after";
                  return (
                    <button
                      ref={(el) => {
                        tabRefs[tab.id] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isActive()}
                      class={`file-list-tab${isActive() ? " is-active" : ""}${isDragging() ? " is-dragging" : ""}${isDropBefore() ? " is-drop-before" : ""}${isDropAfter() ? " is-drop-after" : ""}`}
                      onClick={() => handleTabClick(tab.id)}
                      onMouseDown={(event) => handleTabMouseDown(tab.id, event)}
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
            </div>
          </Show>

          <Show when={breadcrumbSegments().length > 0}>
            <nav
              class="file-list-breadcrumb"
              aria-label="Current directory path"
              onClick={handleBreadcrumbAreaClick}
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
                  title="Back"
                  aria-label="Back"
                  onClick={goBack}
                >
                  ‹
                </button>
                <button
                  type="button"
                  class="pane-nav-btn"
                  disabled={!canGoForward()}
                  title="Forward"
                  aria-label="Forward"
                  onClick={goForward}
                >
                  ›
                </button>
                <button
                  type="button"
                  class="pane-nav-btn"
                  title="Reload"
                  aria-label="Reload"
                  onClick={reload}
                >
                  ⟳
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
                </div>
              </Show>

              <div
                class="viewmode-selector"
                role="group"
                aria-label="Content view mode"
                onClick={(e) => e.stopPropagation()}
              >
                <For
                  each={
                    [
                      { value: "list", label: "List" },
                      { value: "tree", label: "Tree" },
                      { value: "icon", label: "Icon" },
                      { value: "grid", label: "Grid" },
                    ] as { value: ViewMode; label: string }[]
                  }
                >
                  {(mode) => (
                    <button
                      type="button"
                      class="viewmode-btn"
                      classList={{
                        "is-active": activeViewMode() === mode.value,
                      }}
                      aria-pressed={activeViewMode() === mode.value}
                      title={`${mode.label} view`}
                      onClick={() => setActiveViewMode(mode.value)}
                    >
                      {mode.label}
                    </button>
                  )}
                </For>
              </div>

              <Show when={settingsStore.state.showPathActionButtons}>
                <div class="file-list-breadcrumb-actions">
                  <button
                    type="button"
                    class="file-list-breadcrumb-action"
                    onClick={() => void copyPathToClipboard()}
                    title="Copy full path"
                  >
                    {copyState() === "copied"
                      ? "Copied"
                      : copyState() === "error"
                        ? "Copy failed"
                        : "Copy Path"}
                  </button>
                  <button
                    type="button"
                    class="file-list-breadcrumb-action"
                    onClick={enterPathEditMode}
                    title="Edit full path"
                  >
                    Edit Path
                  </button>
                </div>
              </Show>
            </nav>
          </Show>
          <Show when={activeViewMode() === "icon"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error">
                <div class="file-list-error-icon">⚠️</div>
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
              <div class="file-list-empty">
                <div class="file-list-empty-icon">
                  {fileListStore.entries.length === 0 ? "📁" : "🔍"}
                </div>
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
                    : `No files match the filter pattern "${fileListStore.filterText}"`}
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
              >
                <div class="icon-canvas">
                  <For each={filteredAndSortedEntries()}>
                    {(entry, index) => (
                      <div
                        data-row-index={index()}
                        aria-selected={fileListStore.selectedIndex === index()}
                        class={`icon-item${
                          fileListStore.selectedIndex === index()
                            ? " selected"
                            : ""
                        }${entry.isDirectory ? " is-directory" : ""}`}
                        onClick={(e) => handleRowClick(e, index(), entry)}
                        onDblClick={() => handleRowDblClick(entry)}
                        onContextMenu={(e) => handleRowContextMenu(e, entry)}
                      >
                        <div
                          class={`file-glyph${entry.isDirectory ? " folder" : ""}`}
                        >
                          {entry.isDirectory ? "📁" : "📄"}
                        </div>
                        <div class="item-name" title={entry.name}>
                          {entry.name}
                        </div>
                        <div class="item-meta">
                          {entry.isDirectory ? "—" : formatSize(entry.size)}
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </div>
              <div class="file-list-footer">
                {filteredAndSortedEntries().length} item
                {filteredAndSortedEntries().length !== 1 ? "s" : ""}
                {fileListStore.selectedIndex !== null ? " · 1 selected" : ""}
              </div>
            </Show>
          </Show>

          <Show when={activeViewMode() === "grid"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error">
                <div class="file-list-error-icon">⚠️</div>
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
              <div class="file-list-empty">
                <div class="file-list-empty-icon">
                  {fileListStore.entries.length === 0 ? "📁" : "🔍"}
                </div>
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
                    : `No files match the filter pattern "${fileListStore.filterText}"`}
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
              >
                <div class="grid-canvas">
                  <For each={filteredAndSortedEntries()}>
                    {(entry, index) => (
                      <div
                        data-row-index={index()}
                        aria-selected={fileListStore.selectedIndex === index()}
                        class={`grid-card${
                          fileListStore.selectedIndex === index()
                            ? " selected"
                            : ""
                        }${entry.isDirectory ? " is-directory" : ""}`}
                        onClick={(e) => handleRowClick(e, index(), entry)}
                        onDblClick={() => handleRowDblClick(entry)}
                        onContextMenu={(e) => handleRowContextMenu(e, entry)}
                      >
                        <div
                          class={`grid-thumb${entry.isDirectory ? " folder" : ""}`}
                        >
                          <span class="grid-thumb-glyph">
                            {entry.isDirectory ? "📁" : "📄"}
                          </span>
                          <span class="grid-thumb-badge">
                            {entry.isDirectory
                              ? "folder"
                              : inferFileType(entry.name)}
                          </span>
                        </div>
                        <div class="grid-card-title" title={entry.name}>
                          {entry.name}
                        </div>
                        <div class="grid-card-meta">
                          <div>
                            {entry.isDirectory
                              ? "Folder"
                              : formatSize(entry.size)}
                          </div>
                          <div>Modified {formatModified(entry.modified)}</div>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </div>
              <div class="file-list-footer">
                {filteredAndSortedEntries().length} item
                {filteredAndSortedEntries().length !== 1 ? "s" : ""}
                {fileListStore.selectedIndex !== null ? " · 1 selected" : ""}
              </div>
            </Show>
          </Show>

          <Show when={activeViewMode() === "tree"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error">
                <div class="file-list-error-icon">⚠️</div>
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
              <div class="file-list-empty">
                <div class="file-list-empty-icon">
                  {fileListStore.entries.length === 0 ? "📁" : "🔍"}
                </div>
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
                    : `No files match the filter pattern "${fileListStore.filterText}"`}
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
                class="content-tree-wrap"
                onContextMenu={handleBackgroundContextMenu}
              >
                <For each={filteredAndSortedEntries()}>
                  {(entry, index) => (
                    <div
                      data-row-index={index()}
                      aria-selected={fileListStore.selectedIndex === index()}
                      class={`content-tree-row${
                        fileListStore.selectedIndex === index()
                          ? " selected"
                          : ""
                      }${entry.isDirectory ? " is-directory" : ""}`}
                      onClick={(e) => handleRowClick(e, index(), entry)}
                      onDblClick={() => handleRowDblClick(entry)}
                      onContextMenu={(e) => handleRowContextMenu(e, entry)}
                    >
                      <span class="content-tree-twisty" aria-hidden="true">
                        {entry.isDirectory ? "▸" : ""}
                      </span>
                      <span class="content-tree-icon" aria-hidden="true">
                        {entry.isDirectory ? "📁" : "📄"}
                      </span>
                      <span class="content-tree-name">{entry.name}</span>
                    </div>
                  )}
                </For>
              </div>
              <div class="file-list-footer">
                {filteredAndSortedEntries().length} item
                {filteredAndSortedEntries().length !== 1 ? "s" : ""}
                {fileListStore.selectedIndex !== null ? " · 1 selected" : ""}
              </div>
            </Show>
          </Show>

          <Show when={activeViewMode() === "list"}>
            <Show when={fileListStore.isLoading}>
              <div class="file-list-loading">
                <div class="file-list-spinner" />
                <div class="file-list-loading-text">Loading...</div>
              </div>
            </Show>

            <Show when={fileListStore.loadError}>
              <div class="file-list-error">
                <div class="file-list-error-icon">⚠️</div>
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
              <div class="file-list-empty">
                <div class="file-list-empty-icon">📁</div>
                <div class="file-list-empty-title">No files</div>
                <div class="file-list-empty-hint">
                  {explorerStore.state.selectedPath
                    ? isTauriRuntime()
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
                <div class="file-list-empty-icon">🔍</div>
                <div class="file-list-empty-title">No matches</div>
                <div class="file-list-empty-hint">
                  No files match the filter pattern "{fileListStore.filterText}"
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
                              ref={(el) => {
                                columnHeaderRefs[column] = el;
                              }}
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
                    <For each={filteredAndSortedEntries()}>
                      {(entry, index) => (
                        <tr
                          data-row-index={index()}
                          aria-selected={
                            fileListStore.selectedIndex === index()
                          }
                          class={`file-list-row${
                            fileListStore.selectedIndex === index()
                              ? " selected"
                              : ""
                          }${entry.isDirectory ? " is-directory" : ""}`}
                          onClick={(e) => handleRowClick(e, index(), entry)}
                          onDblClick={() => handleRowDblClick(entry)}
                          onContextMenu={(e) => handleRowContextMenu(e, entry)}
                        >
                          <For each={columnOrder()}>
                            {(column) => renderEntryCell(column, entry)}
                          </For>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
              </div>
              <div class="file-list-footer">
                {filteredAndSortedEntries().length} item
                {filteredAndSortedEntries().length !== 1 ? "s" : ""}
                {fileListStore.selectedIndex !== null ? " · 1 selected" : ""}
              </div>
            </Show>
          </Show>
        </section>

        <Show when={paneStore.state.orientation !== "single"}>
          <div
            class="splitter"
            classList={{
              vertical: paneStore.state.orientation === "vertical",
              horizontal: paneStore.state.orientation === "horizontal",
            }}
          />
          <SplitPaneView />
        </Show>
      </div>
    </div>
  );
}
