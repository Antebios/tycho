/**
 * VirtualTreeView — virtualized tree container using @tanstack/solid-virtual.
 *
 * Only the rows that are currently visible in the scroll viewport are present
 * in the DOM — making it suitable for directories with tens of thousands of
 * nodes at 60 fps.
 *
 * ### Required setup
 * The outer scroll container **must** have an explicit height (via CSS class,
 * inline style, or a parent flex/grid container):
 *
 * ```tsx
 * // ✅ Give the wrapper an explicit height or let a parent flex item size it
 * <VirtualTreeView
 *   state={tree}
 *   style={{ height: "100%" }}   // ← required
 *   estimatedRowHeight={28}
 *   nodeRenderer={(vn) => <MyNode visibleNode={vn} />}
 * />
 * ```
 *
 * ### Keyboard navigation
 * Spread `createTreeKeyboard().treeProps()` onto the component — the props
 * are forwarded to the scroll container element:
 *
 * ```tsx
 * const kb = createTreeKeyboard(tree);
 * <VirtualTreeView state={tree} {...kb.treeProps()} nodeRenderer={...} />
 * ```
 *
 * ### scrollToNode
 * When `tree.scrollToNode(id)` is called the virtualizer scrolls the row into
 * view.  Wire it up via the `virtualizerRef` prop:
 *
 * ```tsx
 * let vtRef: VirtualTreeViewRef<FileData> | undefined;
 * tree.scrollToNode = (id) => vtRef?.scrollToNode(id);
 * <VirtualTreeView ref={vtRef} state={tree} ... />
 * ```
 */

import { For, type JSX, mergeProps, splitProps } from "solid-js";
import { createVirtualizer } from "@tanstack/solid-virtual";
import type { TreeState, VisibleNode } from "../core/types";

// ---------------------------------------------------------------------------
// Ref handle (imperative API)
// ---------------------------------------------------------------------------

export type VirtualTreeViewRef<T> = {
  /** Scroll the row at `id` into view (requires it to be in `visibleNodes`). */
  scrollToNode: (id: string) => void;
  /** Scroll to a specific index in the flat visible list. */
  scrollToIndex: (
    index: number,
    options?: { align?: "start" | "center" | "end" | "auto" },
  ) => void;
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type VirtualTreeViewProps<T> =
  // Omit `ref` so our typed imperative handle ref doesn't conflict with
  // the DOM element ref type that JSX.HTMLAttributes carries.
  Omit<JSX.HTMLAttributes<HTMLDivElement>, "ref"> & {
    state: TreeState<T>;
    nodeRenderer: (node: VisibleNode<T>, state: TreeState<T>) => JSX.Element;
    /** Estimated row height in pixels. Used for initial layout. @default 28 */
    estimatedRowHeight?: number;
    /**
     * Number of rows to render above and below the visible window.
     * Higher values reduce blank-flash on fast scroll.
     * @default 10
     */
    overscan?: number;
    /**
     * Expose the imperative VirtualTreeViewRef handle.
     * Distinct from the native DOM ref — use this to call `scrollToNode` /
     * `scrollToIndex` programmatically.
     */
    ref?: (handle: VirtualTreeViewRef<T>) => void;
    class?: string;
  };

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Virtualized tree view.  Only rows inside the scroll viewport are in the DOM.
 */
export function VirtualTreeView<T>(
  props: VirtualTreeViewProps<T>,
): JSX.Element {
  const [local, rest] = splitProps(props, [
    "state",
    "nodeRenderer",
    "estimatedRowHeight",
    "overscan",
    "ref",
    "class",
  ]);

  // The scroll container element — assigned by SolidJS ref callback.
  let containerRef!: HTMLDivElement;

  const merged = mergeProps(
    { role: "tree", tabIndex: 0 } satisfies JSX.HTMLAttributes<HTMLDivElement>,
    rest,
  );

  // ---- Virtualizer ---------------------------------------------------------

  const virtualizer = createVirtualizer({
    // Reactive count: re-measured whenever visibleNodes changes.
    get count() {
      return local.state.visibleNodes().length;
    },
    getScrollElement: () => containerRef,
    estimateSize: () => local.estimatedRowHeight ?? 28,
    overscan: local.overscan ?? 10,
  });

  // ---- Imperative ref handle -----------------------------------------------

  const handle: VirtualTreeViewRef<T> = {
    scrollToIndex(index, options) {
      virtualizer.scrollToIndex(index, options);
    },
    scrollToNode(id) {
      const nodes = local.state.visibleNodes();
      const index = nodes.findIndex((vn) => vn.node.id === id);
      if (index >= 0) virtualizer.scrollToIndex(index, { align: "auto" });
    },
  };

  // Expose the handle to the parent via the ref prop.
  if (typeof local.ref === "function") local.ref(handle);

  // ---- Render --------------------------------------------------------------

  return (
    <div
      {...merged}
      data-solid-tree
      ref={containerRef}
      class={local.class}
      style={{
        overflow: "auto",
        height: "100%",
        ...(rest.style as object | undefined),
      }}
    >
      {/* Inner div establishes the total scrollable height */}
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        <For each={virtualizer.getVirtualItems()}>
          {(virtualItem) => {
            const visibleNode = () =>
              local.state.visibleNodes()[virtualItem.index];

            return (
              <div
                style={{
                  position: "absolute",
                  top: `${virtualItem.start}px`,
                  width: "100%",
                  height: `${virtualItem.size}px`,
                }}
              >
                {(() => {
                  const vn = visibleNode();
                  return vn ? local.nodeRenderer(vn, local.state) : null;
                })()}
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );
}
