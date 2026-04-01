/**
 * createTreeDnd — Drag-and-Drop addon for @tycho/solid-tree.
 *
 * Built on `@thisbeyond/solid-dnd` (optional peer dependency).
 * Wrap your tree(s) in `<DragDropProvider>` from that library and spread the
 * returned `providerProps` onto it.
 *
 * ### Basic usage
 *
 * ```tsx
 * import {
 *   DragDropProvider,
 *   DragDropSensors,
 *   createDraggable,
 *   createDroppable,
 * } from "@thisbeyond/solid-dnd";
 * import { createTreeDnd } from "@tycho/solid-tree";
 *
 * const dnd = createTreeDnd(tree, {
 *   onDrop: (sources, target) => moveNodes(sources, target),
 * });
 *
 * <DragDropProvider {...dnd.providerProps()}>
 *   <DragDropSensors />
 *   <VirtualTreeView
 *     state={tree}
 *     nodeRenderer={(vn) => {
 *       const draggable = createDraggable(vn.node.id);
 *       const droppable = createDroppable(vn.node.id);
 *       const indicator = dnd.dropIndicator();
 *       const isTarget  = indicator?.node.id === vn.node.id;
 *
 *       return (
 *         <div
 *           ref={mergeRefs(draggable.ref, droppable.ref)}
 *           {...draggable.dragActivators}
 *           style={{ opacity: dnd.isDragging(vn.node.id) ? 0.4 : 1 }}
 *         >
 *           <Show when={isTarget && indicator?.position === "before"}>
 *             <div class="drop-line" />
 *           </Show>
 *
 *           <div class={isTarget && indicator?.position === "into" ? "drop-into" : ""}>
 *             {vn.node.data.name}
 *           </div>
 *
 *           <Show when={isTarget && indicator?.position === "after"}>
 *             <div class="drop-line" />
 *           </Show>
 *         </div>
 *       );
 *     }}
 *   />
 * </DragDropProvider>
 * ```
 *
 * ### Cross-tree (dual-pane) usage
 *
 * ```tsx
 * const ctx   = createTreeDndContext();
 * const left  = createTreeDnd(leftState,  { context: ctx, onDrop: handleLeft });
 * const right = createTreeDnd(rightState, { context: ctx, onDrop: handleRight });
 *
 * // Wrap BOTH panes in a SINGLE <DragDropProvider>:
 * <DragDropProvider {...left.providerProps()}>
 *   <DragDropSensors />
 *   <LeftPane  dnd={left}  />
 *   <RightPane dnd={right} />
 * </DragDropProvider>
 * ```
 *
 * ### Drop-indicator zone layout
 *
 * ```
 * ┌─────────────────────────┐
 * │  ─── before line ───    │  ← top 25 % of row   → position = "before"
 * │  📁 Folder Name         │  ← middle 50 % (folder only) → "into"
 * │  ─── after line  ───    │  ← bottom 25 % of row → "after"
 * └─────────────────────────┘
 * ```
 *
 * For **leaf** nodes the middle zone also resolves to `"after"` (leaves
 * cannot hold children).
 */

import { createSignal, onCleanup } from "solid-js";
import type { DropTarget, TreeNode, TreeState } from "../core/types";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/**
 * Options passed to `createTreeDnd`.
 */
export type CreateTreeDndOptions<T> = {
  /**
   * Return `false` to prevent a node from being dragged.
   * Applied to every node in the drag set (for multi-select drags all
   * selected nodes must pass the check).
   */
  canDrag?: (node: TreeNode<T>) => boolean;

  /**
   * Return `false` to reject a candidate drop.
   * @param sources Nodes being dragged.
   * @param target  Target node + position.
   */
  canDrop?: (sources: TreeNode<T>[], target: DropTarget<T>) => boolean;

  /** Called when a valid drop completes. */
  onDrop: (sources: TreeNode<T>[], target: DropTarget<T>) => void;

  /**
   * Render a custom drag preview.
   * Consumers pass the rendered element to `<DragOverlay>` from
   * `@thisbeyond/solid-dnd` for a custom floating preview.
   *
   * `createTreeDnd` itself does not render anything — this callback merely
   * gives you the active node list so you can compute the preview elsewhere.
   */
  dragPreview?: (nodes: TreeNode<T>[]) => unknown;

  /**
   * Milliseconds to hover over a collapsed folder before it auto-expands.
   * @default 600
   */
  openFolderDelay?: number;

  /**
   * Shared DnD context for cross-tree (multi-pane) drag-and-drop.
   * Create once with `createTreeDndContext()` and pass the same value to
   * all `createTreeDnd` calls that should share a drag session.
   */
  context?: TreeDndContext;
};

/**
 * Opaque shared context for multi-pane / cross-tree DnD.
 * Created by `createTreeDndContext()`.
 */
export type TreeDndContext = {
  /** @internal */
  readonly _contextId: string;
  /** @internal Registry of all createTreeDnd instances sharing this context. */
  _instances: Array<{
    ownerContextId: string;
    getActiveDragIds: () => Set<string>;
    handleDragOver: (
      targetKey: string,
      draggableCenterY: number,
      droppableTop: number,
      droppableHeight: number,
    ) => void;
    handleDragEnd: () => void;
    clearDropIndicator: () => void;
  }>;
};

/**
 * Drop position relative to the target node.
 *
 * | Value    | Meaning                              |
 * |----------|--------------------------------------|
 * | `before` | Insert before (above) the node       |
 * | `into`   | Drop inside the node (folder/branch) |
 * | `after`  | Insert after (below) the node        |
 */
export type DropPosition = "before" | "into" | "after";

/**
 * Minimal shape of props accepted by `@thisbeyond/solid-dnd`'s
 * `<DragDropProvider>` that `createTreeDnd` fills in.
 *
 * Declared inline to avoid a hard compile-time dependency on
 * `@thisbeyond/solid-dnd` types (it is an optional peer dep).
 */
export type TreeDndProviderProps = {
  onDragStart?: (event: DndEvent) => void;
  onDragMove?: (event: DndEvent) => void;
  onDragOver?: (event: DndEvent) => void;
  onDragEnd?: (event: DndEvent) => void;
};

/** @internal Minimal shape of a solid-dnd drag event we depend on. */
export type DndEvent = {
  draggable: {
    id: string | number;
    layout: { center: { y: number } };
  };
  droppable?: {
    id: string | number;
    layout: { top: number; height: number };
  } | null;
};

/**
 * Return value of `createTreeDnd`.
 */
export type CreateTreeDndReturn<T> = {
  /**
   * Spread these props onto `<DragDropProvider>` from `@thisbeyond/solid-dnd`.
   *
   * ```tsx
   * <DragDropProvider {...dnd.providerProps()}>
   *   <DragDropSensors />
   *   ...
   * </DragDropProvider>
   * ```
   */
  providerProps: () => TreeDndProviderProps;

  /**
   * Reactive — the current hover drop target, or `null` when idle.
   * Use inside JSX to render before/into/after drop indicators.
   */
  dropIndicator: () => DropTarget<T> | null;

  /**
   * Returns `true` if the given node id is part of the current drag.
   * Reactive — call inside JSX (e.g. to dim dragged rows).
   */
  isDragging: (id: string) => boolean;

  /**
   * The full set of nodes being dragged.
   * Empty array when no drag is active.
   */
  activeDragNodes: () => TreeNode<T>[];
};

// ---------------------------------------------------------------------------
// createTreeDndContext
// ---------------------------------------------------------------------------

let _contextCounter = 0;

/**
 * Create a shared DnD context for cross-tree drag-and-drop.
 *
 * Pass the same context to multiple `createTreeDnd` calls (one per pane)
 * and wrap **all** tree containers inside a **single** `<DragDropProvider>`.
 *
 * ```tsx
 * const ctx   = createTreeDndContext();
 * const left  = createTreeDnd(leftTree,  { context: ctx, onDrop: handleLeft });
 * const right = createTreeDnd(rightTree, { context: ctx, onDrop: handleRight });
 *
 * // Use left.providerProps() for the shared DragDropProvider
 * <DragDropProvider {...left.providerProps()}>
 *   <DragDropSensors />
 *   ...
 * </DragDropProvider>
 * ```
 */
export function createTreeDndContext(): TreeDndContext {
  return {
    _contextId: `tree-dnd-ctx-${++_contextCounter}`,
    _instances: [],
  };
}

// ---------------------------------------------------------------------------
// Exported helper (also used internally + in tests)
// ---------------------------------------------------------------------------

/**
 * Compute the drop position from geometry.
 *
 * @param draggableCenterY  Y-center of the dragged element in viewport coords.
 * @param droppableTop      Top edge of the droppable row in viewport coords.
 * @param droppableHeight   Height of the droppable row in pixels.
 * @param isFolder          Whether the target node can hold children.
 * @returns "before" | "into" | "after"
 */
export function computeDropPosition(
  draggableCenterY: number,
  droppableTop: number,
  droppableHeight: number,
  isFolder: boolean,
): DropPosition {
  if (droppableHeight <= 0) return isFolder ? "into" : "after";
  const ratio = (draggableCenterY - droppableTop) / droppableHeight;
  if (ratio < 0.25) return "before";
  if (ratio > 0.75) return "after";
  return isFolder ? "into" : "after";
}

// ---------------------------------------------------------------------------
// createTreeDnd
// ---------------------------------------------------------------------------

/**
 * Drag-and-drop addon for a tree built with `createTreeState`.
 *
 * @template T Consumer-supplied node data type.
 */
export function createTreeDnd<T>(
  state: TreeState<T>,
  options: CreateTreeDndOptions<T>,
): CreateTreeDndReturn<T> {
  const openFolderDelay = options.openFolderDelay ?? 600;

  // ---- Reactive state ------------------------------------------------------

  /**
   * Set of node IDs being dragged.  `equals: false` ensures updates always
   * trigger dependents even when the Set reference doesn't change.
   */
  const [activeDragIds, setActiveDragIds] = createSignal<Set<string>>(
    new Set<string>(),
    { equals: false },
  );

  /** Current hover drop target. `null` = idle / no active drag. */
  const [dropTarget, setDropTarget] = createSignal<DropTarget<T> | null>(null);

  // ---- Hover-expand timer --------------------------------------------------

  let hoverTimer: ReturnType<typeof setTimeout> | null = null;
  /** Node id of the last folder we started a hover-expand timer for. */
  let lastHoverId: string | null = null;

  function clearHoverTimer(): void {
    if (hoverTimer !== null) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
  }

  /** Start the hover-expand timer for a collapsed folder node. */
  function startHoverExpand(nodeId: string): void {
    if (nodeId === lastHoverId) return; // already counting down for this node
    clearHoverTimer();
    lastHoverId = nodeId;

    const vn = state.visibleNodes().find((v) => v.node.id === nodeId);
    if (vn?.hasChildren && !vn.isExpanded) {
      hoverTimer = setTimeout(() => {
        state.expandNode(nodeId);
        hoverTimer = null;
      }, openFolderDelay);
    }
  }

  function cancelHoverExpand(): void {
    clearHoverTimer();
    lastHoverId = null;
  }

  // ---- Drag node collection ------------------------------------------------

  /**
   * Collect the full set of nodes to be dragged starting from `primaryId`.
   *
   * - If `primaryId` is part of the current selection AND multiple nodes are
   *   selected → drag the whole selection (multi-select drag).
   * - Otherwise → drag only `primaryId`.
   */
  function buildDragNodes(primaryId: string): TreeNode<T>[] {
    const primary = state.getNodeById(primaryId);
    if (!primary) return [];

    const selectedIds = state.selectedIds();
    if (selectedIds.has(primaryId) && selectedIds.size > 1) {
      return Array.from(selectedIds)
        .map((id) => state.getNodeById(id))
        .filter((n): n is TreeNode<T> => n !== undefined);
    }
    return [primary];
  }

  // ---- Core event handlers -------------------------------------------------

  /** Called when a drag operation begins on `primaryId`. */
  function handleDragStart(primaryId: string): void {
    const nodes = buildDragNodes(primaryId);
    if (nodes.length === 0) return;

    // canDrag: all nodes in the set must be draggable.
    if (options.canDrag && nodes.some((n) => !options.canDrag!(n))) {
      setActiveDragIds(new Set<string>());
      return;
    }

    setActiveDragIds(new Set(nodes.map((n) => n.id)));
  }

  /**
   * Called on every solid-dnd `onDragOver` event.
   *
   * @param droppableId       Node id of the element under the cursor.
   * @param draggableCenterY  Y-center of dragged element in viewport coords.
   * @param droppableTop      Top of the droppable row in viewport coords.
   * @param droppableHeight   Height of the droppable row in pixels.
   */
  function handleDragOver(
    droppableId: string,
    draggableCenterY: number,
    droppableTop: number,
    droppableHeight: number,
  ): void {
    const ids = activeDragIds();
    if (ids.size === 0) return;

    // Cannot drop onto one of the nodes being dragged.
    if (ids.has(droppableId)) {
      setDropTarget(null);
      cancelHoverExpand();
      return;
    }

    const targetNode = state.getNodeById(droppableId);
    if (!targetNode) {
      setDropTarget(null);
      return;
    }

    // Determine whether the target is a folder (can hold children).
    const vn = state.visibleNodes().find((v) => v.node.id === droppableId);
    const isFolder = vn ? vn.hasChildren : targetNode.isLeaf !== true;

    const position = computeDropPosition(
      draggableCenterY,
      droppableTop,
      droppableHeight,
      isFolder,
    );

    const candidate: DropTarget<T> = { node: targetNode, position };

    // canDrop guard.
    if (options.canDrop) {
      const dragNodes = Array.from(ids)
        .map((id) => state.getNodeById(id))
        .filter((n): n is TreeNode<T> => n !== undefined);
      if (!options.canDrop(dragNodes, candidate)) {
        setDropTarget(null);
        cancelHoverExpand();
        return;
      }
    }

    setDropTarget(candidate);

    // Hover-expand: trigger when hovering "into" a collapsed folder.
    if (position === "into") {
      startHoverExpand(droppableId);
    } else {
      cancelHoverExpand();
    }
  }

  /** Called when the drag ends (pointer released). */
  function handleDragEnd(): void {
    const current = dropTarget();
    const ids = activeDragIds();

    if (current !== null && ids.size > 0) {
      const dragNodes = Array.from(ids)
        .map((id) => state.getNodeById(id))
        .filter((n): n is TreeNode<T> => n !== undefined);

      if (dragNodes.length > 0) {
        options.onDrop(dragNodes, current);
      }
    }

    // Reset all drag state.
    setActiveDragIds(new Set<string>());
    setDropTarget(null);
    cancelHoverExpand();
  }

  // ---- solid-dnd provider props -------------------------------------------

  const providerProps = (): TreeDndProviderProps => ({
    onDragStart: (event: DndEvent) => {
      handleDragStart(String(event.draggable.id));
    },

    onDragOver: (event: DndEvent) => {
      if (!event.droppable) {
        // Hovering over nothing — leave the last indicator in place.
        return;
      }
      handleDragOver(
        String(event.droppable.id),
        event.draggable.layout.center.y,
        event.droppable.layout.top,
        event.droppable.layout.height,
      );
    },

    onDragEnd: (_event: DndEvent) => {
      handleDragEnd();
    },
  });

  // ---- Cross-tree DnD context registration --------------------------------

  if (options.context) {
    const ctx = options.context;
    const instance = {
      ownerContextId: ctx._contextId,
      getActiveDragIds: activeDragIds,
      handleDragOver,
      handleDragEnd,
      clearDropIndicator: () => {
        setDropTarget(null);
        cancelHoverExpand();
      },
    };

    ctx._instances.push(instance);

    onCleanup(() => {
      const idx = ctx._instances.indexOf(instance);
      if (idx !== -1) ctx._instances.splice(idx, 1);
    });
  }

  // ---- Cleanup on reactive root dispose -----------------------------------

  onCleanup(() => {
    clearHoverTimer();
  });

  // ---- Public API ----------------------------------------------------------

  return {
    providerProps,
    dropIndicator: dropTarget,
    isDragging: (id: string) => activeDragIds().has(id),
    activeDragNodes: () =>
      Array.from(activeDragIds())
        .map((id) => state.getNodeById(id))
        .filter((n): n is TreeNode<T> => n !== undefined),
  };
}
