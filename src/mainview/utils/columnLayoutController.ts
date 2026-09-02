import { createSignal } from "solid-js";
import type { SortBy } from "../state/fileListStore";

/**
 * Shared column layout (order/width/drag-reorder/resize) logic for the
 * file-list table, used by both the primary pane (FileListView) and the
 * split-pane secondary view (SplitPaneView) so their "List" view tables
 * behave identically — sortable + resizable + reorderable columns, rather
 * than the secondary pane having a stripped-down, fixed-width table.
 */

export type ColumnKey = SortBy;

/** Columns shown by default (MVP1 baseline). Additional columns below are
 * opt-in via Settings > File List Columns (§19), off by default so they
 * don't change existing behavior for users who don't opt in. */
export const DEFAULT_COLUMN_ORDER: ColumnKey[] = [
  "name",
  "type",
  "modified",
  "size",
];

/** New optional columns added in MVP2 §19, hidden by default. */
export const OPTIONAL_COLUMNS: ColumnKey[] = [
  "created",
  "accessed",
  "attributes",
];

export const COLUMN_LABELS: Record<ColumnKey, string> = {
  name: "Name",
  type: "Type",
  modified: "Modified",
  size: "Size",
  created: "Created",
  accessed: "Accessed",
  attributes: "Attributes",
};

export const MIN_COLUMN_WIDTH: Record<ColumnKey, number> = {
  name: 160,
  type: 100,
  modified: 140,
  size: 90,
  created: 140,
  accessed: 140,
  attributes: 90,
};

export const DEFAULT_COLUMN_WIDTHS: Record<ColumnKey, number> = {
  name: 420,
  type: 170,
  modified: 220,
  size: 110,
  created: 200,
  accessed: 200,
  attributes: 110,
};

export type ColumnDropPreview = {
  target: ColumnKey;
  position: "before" | "after";
};

export type ColumnDragGhost = {
  label: string;
  x: number;
  y: number;
  width: number;
};

export function createColumnLayoutController(options?: {
  /** Narrower default widths, e.g. for the secondary split pane. */
  defaultWidths?: Record<ColumnKey, number>;
  /** Initial visible columns + order, e.g. from settingsStore.state.fileListColumns. */
  initialOrder?: ColumnKey[];
  /** Called after a drag-reorder completes, so callers can persist the new order. */
  onOrderChange?: (order: ColumnKey[]) => void;
}) {
  const defaultWidths = options?.defaultWidths ?? DEFAULT_COLUMN_WIDTHS;

  const [columnWidths, setColumnWidths] = createSignal<
    Record<ColumnKey, number>
  >({ ...defaultWidths });
  const [columnOrder, setColumnOrder] = createSignal<ColumnKey[]>(
    options?.initialOrder ?? DEFAULT_COLUMN_ORDER,
  );
  const [draggingColumn, setDraggingColumn] = createSignal<ColumnKey | null>(
    null,
  );
  const [columnDropPreview, setColumnDropPreview] =
    createSignal<ColumnDropPreview | null>(null);
  const [columnDragGhost, setColumnDragGhost] =
    createSignal<ColumnDragGhost | null>(null);

  const columnHeaderRefs: Partial<Record<ColumnKey, HTMLTableCellElement>> =
    {};
  const setColumnHeaderRef = (column: ColumnKey, el: HTMLTableCellElement) => {
    columnHeaderRefs[column] = el;
  };

  let removeResizeListeners: (() => void) | null = null;
  let columnDragStartX = 0;
  let isColumnDragThresholdMet = false;
  let suppressNextSortClick = false;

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
      options?.onOrderChange?.(next);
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

  /**
   * Call at the top of a sort-click handler; returns true (and clears the
   * flag) if this click was actually the tail end of a column-reorder drag
   * and should NOT also toggle sort order.
   */
  const consumeSortClickSuppression = (): boolean => {
    if (suppressNextSortClick) {
      suppressNextSortClick = false;
      return true;
    }
    return false;
  };

  const dispose = () => {
    removeResizeListeners?.();
  };

  return {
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
    dispose,
  };
}

export type ColumnLayoutController = ReturnType<
  typeof createColumnLayoutController
>;
