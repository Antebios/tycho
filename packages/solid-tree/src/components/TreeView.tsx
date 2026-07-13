/**
 * TreeView — non-virtualized tree container component.
 *
 * Renders every visible node into the DOM.  For large trees (1000+ nodes)
 * use `<VirtualTreeView>` instead.
 *
 * Accepts all props returned by `createTreeKeyboard().treeProps()` via
 * spread — role and tabIndex are provided by default but can be overridden.
 *
 * ```tsx
 * const keyboard = createTreeKeyboard(tree);
 *
 * <TreeView
 *   state={tree}
 *   {...keyboard.treeProps()}
 *   aria-label="File explorer"
 *   nodeRenderer={(vn) => <MyNode visibleNode={vn} />}
 * />
 * ```
 */

import { For, type JSX, mergeProps, splitProps } from "solid-js";
import type { TreeState, VisibleNode } from "../core/types";

// ---------------------------------------------------------------------------
// Double-click tracking (persists across component re-renders)
// ---------------------------------------------------------------------------

const dblClickState = {
  lastTime: 0,
  lastId: "",
  THRESHOLD_MS: 300,
};

/**
 * Check if a click on a node ID might be the first click of a double-click.
 * Returns true if we should SUPPRESS the single-click action (select/focus)
 * so the double-click handler can take over.
 *
 * Used by TreeNode to conditionally suppress selectNode() on first clicks.
 */
export function isLikelyDoubleClickInProgress(nodeId: string): boolean {
  const now = Date.now();
  return (
    now - dblClickState.lastTime < dblClickState.THRESHOLD_MS &&
    dblClickState.lastId === nodeId
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type TreeViewProps<T> = JSX.HTMLAttributes<HTMLDivElement> & {
  state: TreeState<T>;
  nodeRenderer: (node: VisibleNode<T>, state: TreeState<T>) => JSX.Element;
  /** Additional CSS class names (merged with the ones you spread in). */
  class?: string;
  /**
   * Called on double-click of any node, after the default toggle/activate
   * behaviour.  Return `false` to suppress the default action.
   */
  onNodeDblClick?: (node: VisibleNode<T>, state: TreeState<T>) => void | false;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Non-virtualized tree view.  Renders the full `visibleNodes()` list as a
 * flat `<div role="tree">` containing one `<div role="treeitem">` per node
 * (the shape of each row is entirely up to your `nodeRenderer`).
 */
export function TreeView<T>(props: TreeViewProps<T>): JSX.Element {
  // Split out onClick so we can merge our handler with any caller-provided one.
  const [local, handlers, rest] = splitProps(
    props,
    ["state", "nodeRenderer", "class", "onNodeDblClick"],
    ["onClick"],
  );

  function handleClick(e: MouseEvent) {
    // Forward to any caller-provided onClick first.
    (handlers.onClick as ((e: MouseEvent) => void) | undefined)?.(e);

    // Walk up to the treeitem to find the node id.
    const nodeEl = (e.target as HTMLElement).closest(
      "[data-tree-id]",
    ) as HTMLElement | null;
    if (!nodeEl) return;
    const nodeId = nodeEl.getAttribute("data-tree-id");
    if (!nodeId) return;

    const now = Date.now();
    const timeSinceLastClick = now - dblClickState.lastTime;
    const isClickOnSameNode = dblClickState.lastId === nodeId;

    if (timeSinceLastClick < dblClickState.THRESHOLD_MS && isClickOnSameNode) {
      // Second click within threshold on the same node — treat as double-click.
      dblClickState.lastTime = 0;
      dblClickState.lastId = "";
      const vn = local.state.visibleNodes().find((n) => n.node.id === nodeId);
      if (!vn) return;
      // Allow consumer to override; returning false suppresses default.
      if (local.onNodeDblClick?.(vn, local.state) === false) return;
      if (vn.hasChildren) {
        local.state.toggleNode(nodeId);
      } else {
        local.state.activateNode(nodeId);
      }
    } else {
      dblClickState.lastTime = now;
      dblClickState.lastId = nodeId;
    }
  }

  // Merge caller's props with our required accessibility defaults.
  // If the caller already provided role / tabIndex (e.g. from createTreeKeyboard)
  // those values will win via the spread — which is correct.
  const merged = mergeProps(
    { role: "tree", tabIndex: 0 } satisfies JSX.HTMLAttributes<HTMLDivElement>,
    rest,
  );

  return (
    <div {...merged} data-solid-tree class={local.class} onClick={handleClick}>
      <For each={local.state.visibleNodes()}>
        {(visibleNode) => local.nodeRenderer(visibleNode, local.state)}
      </For>
    </div>
  );
}
