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
// Props
// ---------------------------------------------------------------------------

export type TreeViewProps<T> = JSX.HTMLAttributes<HTMLDivElement> & {
  state: TreeState<T>;
  nodeRenderer: (node: VisibleNode<T>, state: TreeState<T>) => JSX.Element;
  /** Additional CSS class names (merged with the ones you spread in). */
  class?: string;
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
  const [local, rest] = splitProps(props, ["state", "nodeRenderer", "class"]);

  // Merge caller's props with our required accessibility defaults.
  // If the caller already provided role / tabIndex (e.g. from createTreeKeyboard)
  // those values will win via the spread — which is correct.
  const merged = mergeProps(
    // `satisfies` is narrowed to the named HTMLAttributes keys, so data-*
    // attributes must be added outside the constraint or cast separately.
    { role: "tree", tabIndex: 0 } satisfies JSX.HTMLAttributes<HTMLDivElement>,
    rest,
  );

  return (
    <div {...merged} data-solid-tree class={local.class}>
      <For each={local.state.visibleNodes()}>
        {(visibleNode) => local.nodeRenderer(visibleNode, local.state)}
      </For>
    </div>
  );
}
