import type { TreeConfig, TreeNode, VisibleNode } from "./types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Resolve the children of a node using the consumer's optional override, then
 * the node's own `children` array, then an empty array as the fallback.
 */
function resolveChildren<T>(
  node: TreeNode<T>,
  config: Pick<TreeConfig<T>, "nodeToChildren">,
): TreeNode<T>[] {
  if (config.nodeToChildren) {
    return config.nodeToChildren(node) ?? [];
  }
  return node.children ?? [];
}

/**
 * Determine whether a node should ever show a caret (i.e. it *can* have
 * children). A node is treated as a leaf when:
 *   - `node.isLeaf === true`, OR
 *   - the consumer's `nodeIsLeaf` predicate returns true.
 *
 * A node is treated as *potentially* having children when:
 *   - it is not a leaf, AND
 *   - it either has >0 resolved children, OR `childrenLoaded !== true`
 *     (meaning children may arrive later via async load).
 */
function nodeHasChildren<T>(
  node: TreeNode<T>,
  children: TreeNode<T>[],
  config: Pick<TreeConfig<T>, "nodeIsLeaf">,
): boolean {
  if (node.isLeaf) return false;
  if (config.nodeIsLeaf?.(node)) return false;
  // children not yet loaded → treat as "may have children"
  if (node.childrenLoaded === false) return true;
  return children.length > 0;
}

// ---------------------------------------------------------------------------
// flattenTree
// ---------------------------------------------------------------------------

/**
 * Convert a tree into an ordered flat array of `VisibleNode` objects,
 * honouring expansion state.
 *
 * **Pure function** — no side effects, no reactive reads.  It is designed
 * to be called inside a SolidJS `createMemo` so the result is automatically
 * cached and only recomputed when `root` or `expandedIds` changes.
 *
 * Complexity: O(visible nodes) per call.
 *
 * @param root       The synthetic root node (its direct children are the
 *                   top-level items; the root itself is never rendered).
 * @param expandedIds Set of node ids that are currently expanded.
 * @param selectedIds Set of node ids that are currently selected.
 * @param focusedId   The id of the currently focused node, or null.
 * @param config      The tree config (used for child/leaf resolution and sort).
 */
export function flattenTree<T>(
  root: TreeNode<T>,
  expandedIds: Set<string>,
  selectedIds: Set<string>,
  focusedId: string | null,
  config: Pick<
    TreeConfig<T>,
    "nodeToChildren" | "nodeIsLeaf" | "nodeIsDisabled" | "sortChildren"
  >,
): VisibleNode<T>[] {
  const result: VisibleNode<T>[] = [];

  function walk(node: TreeNode<T>, depth: number, parentId: string | null) {
    let children = resolveChildren(node, config);

    // Apply optional consumer sort — create a shallow copy to avoid mutating
    // the original children array.
    if (config.sortChildren && children.length > 1) {
      children = [...children].sort(config.sortChildren);
    }

    for (const child of children) {
      const isExpanded = expandedIds.has(child.id);
      const childChildren = resolveChildren(child, config);
      const hasChildren = nodeHasChildren(child, childChildren, config);
      const canExpand = hasChildren && !isExpanded;

      const visibleNode: VisibleNode<T> = {
        node: child,
        depth,
        parentId,
        index: result.length,
        isExpanded,
        isSelected: selectedIds.has(child.id),
        isFocused: focusedId === child.id,
        hasChildren,
        canExpand,
      };

      result.push(visibleNode);

      // Recurse into expanded branch nodes only.
      if (isExpanded && hasChildren) {
        walk(child, depth + 1, child.id);
      }
    }
  }

  walk(root, 0, null);
  return result;
}

// ---------------------------------------------------------------------------
// collectAllIds  (used by expandAll / collapseAll)
// ---------------------------------------------------------------------------

/**
 * Walk the entire tree (regardless of expansion state) and collect every
 * branch-node id — i.e. every non-leaf node that has or could have children.
 *
 * Used by `expandAll` to build the full expanded-ids set.
 */
export function collectAllBranchIds<T>(
  root: TreeNode<T>,
  config: Pick<TreeConfig<T>, "nodeToChildren" | "nodeIsLeaf">,
): Set<string> {
  const ids = new Set<string>();

  function walk(node: TreeNode<T>) {
    const children = resolveChildren(node, config);
    for (const child of children) {
      const childChildren = resolveChildren(child, config);
      const hasChildren = nodeHasChildren(child, childChildren, config);
      if (hasChildren) {
        ids.add(child.id);
        walk(child);
      }
    }
  }

  walk(root);
  return ids;
}

// ---------------------------------------------------------------------------
// findNodeById  (used by getNodeById / scrollToNode ancestor resolution)
// ---------------------------------------------------------------------------

/**
 * Depth-first search for a node by id, starting from `root`.
 * Returns the node and the path of ids from root → node (exclusive of root).
 */
export function findNodeById<T>(
  root: TreeNode<T>,
  targetId: string,
  config: Pick<TreeConfig<T>, "nodeToChildren">,
): { node: TreeNode<T>; ancestorIds: string[] } | undefined {
  function walk(
    node: TreeNode<T>,
    ancestors: string[],
  ): { node: TreeNode<T>; ancestorIds: string[] } | undefined {
    const children = resolveChildren(node, config);
    for (const child of children) {
      if (child.id === targetId) {
        return { node: child, ancestorIds: ancestors };
      }
      const found = walk(child, [...ancestors, child.id]);
      if (found) return found;
    }
    return undefined;
  }

  return walk(root, []);
}

// ---------------------------------------------------------------------------
// findDeepestAncestorNodeById  (file-manager navigation helper)
// ---------------------------------------------------------------------------

/**
 * Walk the entire tree (including unexpanded branches) and return the
 * **deepest** node whose id satisfies `isAncestorOf(nodeId, targetId)`.
 *
 * This is useful in file-manager scenarios where a target path may be deeper
 * than the loaded tree depth.  Instead of failing silently, callers can
 * navigate to the closest loaded ancestor and expand/reload from there.
 *
 * @param root         Synthetic root node (as passed to `createTreeState`).
 * @param targetId     The id of the node we're trying to reach.
 * @param isAncestorOf Predicate: returns true when `nodeId` is a strict
 *                     ancestor of `targetId` (e.g. `isAncestorPath` from
 *                     `pathUtils`).
 * @param config       Tree config — only `nodeToChildren` is used.
 *
 * @returns The matching node + its ancestor ids, or `undefined` if none found.
 */
export function findDeepestAncestorNodeById<T>(
  root: TreeNode<T>,
  targetId: string,
  isAncestorOf: (nodeId: string, targetId: string) => boolean,
  config: Pick<TreeConfig<T>, "nodeToChildren">,
): { node: TreeNode<T>; ancestorIds: string[] } | undefined {
  let best: { node: TreeNode<T>; ancestorIds: string[] } | undefined;

  function walk(node: TreeNode<T>, ancestors: string[]): void {
    const children = resolveChildren(node, config);
    for (const child of children) {
      if (isAncestorOf(child.id, targetId)) {
        // This child is on the ancestor chain — deeper than any previous match
        // because DFS visits shallower nodes first and we always overwrite.
        best = { node: child, ancestorIds: ancestors };
        // Keep walking its subtree to find an even deeper ancestor.
        walk(child, [...ancestors, child.id]);
      } else {
        walk(child, [...ancestors, child.id]);
      }
    }
  }

  walk(root, []);
  return best;
}
