import { createMemo, createSignal, type Accessor } from "solid-js";
import {
  collectAllBranchIds,
  findNodeById,
  flattenTree,
} from "./flattenTree";
import { createTreeSelection } from "./createTreeSelection";
import type {
  SelectOptions,
  TreeConfig,
  TreeNode,
  TreeState,
  VisibleNode,
} from "./types";

// ---------------------------------------------------------------------------
// createTreeState
// ---------------------------------------------------------------------------

/**
 * The primary headless state primitive for `@tycho/solid-tree`.
 *
 * Call this once inside a SolidJS component (or a custom primitive) to get
 * back a `TreeState<T>` object whose reactive getters and action functions
 * drive one tree view.
 *
 * ### Reactive data flow
 * ```
 * config.rootNode() ──► flattenTree() ──► visibleNodes[]  (createMemo)
 *                            ▲
 * expandedIds signal ────────┘
 * selectedIds signal ──► VisibleNode.isSelected
 * focusedId  signal  ──► VisibleNode.isFocused
 * ```
 *
 * ### Click interaction contract
 * - Label click → `selectNode(id)` immediately fires `onSelect` (no "focus
 *   first" model — see design doc §12)
 * - Caret click → `toggleNode(id)` immediately expands/collapses
 * - Double-click → `activateNode(id)` fires `onActivate`
 *
 * @template T Consumer-supplied node data type.
 */
export function createTreeState<T>(config: TreeConfig<T>): TreeState<T> {
  // -------------------------------------------------------------------------
  // Raw expansion state
  // -------------------------------------------------------------------------

  const [expandedIds, setExpandedIds] = createSignal<Set<string>>(
    new Set(config.defaultExpanded ?? []),
  );

  // -------------------------------------------------------------------------
  // Node lookup helper
  // -------------------------------------------------------------------------

  /**
   * Find any node in the tree by id.  O(n) depth-first search.
   * Returns `undefined` if not found.
   */
  function getNodeById(id: string): TreeNode<T> | undefined {
    const result = findNodeById(config.rootNode(), id, config);
    return result?.node;
  }

  // -------------------------------------------------------------------------
  // Derived visible list  (forward declaration breaks the circular type cycle)
  // -------------------------------------------------------------------------

  // TypeScript cannot infer the type of `selection` when it captures a
  // reference to `visibleNodes` which itself captures `selection`'s signals.
  // Declaring the accessor with an explicit type upfront resolves the cycle.
  let visibleNodes: Accessor<VisibleNode<T>[]>;

  // -------------------------------------------------------------------------
  // Selection / focus (delegated to createTreeSelection)
  // -------------------------------------------------------------------------

  const selection = createTreeSelection<T>(
    config,
    // The closure captures the `let` variable; by the time any selectNode /
    // selectAll call actually executes, `visibleNodes` has been assigned below.
    () => visibleNodes(),
    getNodeById,
  );

  // Now assign the memo — both `expandedIds` and the selection signals are
  // fully initialised at this point.
  visibleNodes = createMemo<VisibleNode<T>[]>(() =>
    flattenTree(
      config.rootNode(),
      expandedIds(),
      selection.selectedIds(),
      selection.focusedId(),
      config,
    ),
  );

  // -------------------------------------------------------------------------
  // Expansion actions
  // -------------------------------------------------------------------------

  function expandNode(id: string): void {
    setExpandedIds((prev) => {
      if (prev.has(id)) return prev; // already expanded — no-op
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    const node = getNodeById(id);
    if (node && config.onExpand) {
      void config.onExpand(node);
    }
  }

  function collapseNode(id: string): void {
    setExpandedIds((prev) => {
      if (!prev.has(id)) return prev; // already collapsed — no-op
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

    const node = getNodeById(id);
    if (node && config.onCollapse) {
      config.onCollapse(node);
    }
  }

  function toggleNode(id: string): void {
    if (expandedIds().has(id)) {
      collapseNode(id);
    } else {
      expandNode(id);
    }
  }

  function expandAll(): void {
    const allBranchIds = collectAllBranchIds(config.rootNode(), config);
    setExpandedIds(allBranchIds);
  }

  function collapseAll(): void {
    setExpandedIds(new Set<string>());
  }

  function expandAncestors(id: string): void {
    const found = findNodeById(config.rootNode(), id, config);
    if (!found) return;

    for (const ancestorId of found.ancestorIds) {
      if (!expandedIds().has(ancestorId)) {
        expandNode(ancestorId);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Selection actions (thin wrappers — selection module owns the logic)
  // -------------------------------------------------------------------------

  function selectNode(id: string, options: SelectOptions = {}): void {
    selection.selectNode(id, options);

    // If expandOnSelect is enabled and node is collapsed, expand it.
    if (config.expandOnSelect && !expandedIds().has(id)) {
      const node = getNodeById(id);
      // Only expand branch nodes.
      if (node && !node.isLeaf && !config.nodeIsLeaf?.(node)) {
        expandNode(id);
      }
    }
  }

  function focusNode(id: string): void {
    selection.focusNode(id);
  }

  function activateNode(id: string): void {
    const node = getNodeById(id);
    if (node && config.onActivate) {
      config.onActivate(node);
    }
  }

  // -------------------------------------------------------------------------
  // Queries
  // -------------------------------------------------------------------------

  function getVisibleNodeByIndex(index: number): VisibleNode<T> | undefined {
    return visibleNodes()[index];
  }

  function isExpanded(id: string): boolean {
    return expandedIds().has(id);
  }

  // -------------------------------------------------------------------------
  // scrollToNode
  // -------------------------------------------------------------------------

  /**
   * Expand all ancestors of the target node so it is visible, then request an
   * imperative scroll.
   *
   * The actual DOM scroll is delegated to the component layer (Phase 2) via
   * the `data-tree-id` attribute.  Here we only handle the expansion part.
   */
  function scrollToNode(id: string): void {
    const found = findNodeById(config.rootNode(), id, config);
    if (!found) return;

    expandAncestors(id);

    // Attempt to scroll the DOM element into view.  This works without a ref
    // because each rendered `treeitem` is expected to carry `data-tree-id`.
    // The virtualizer (Phase 2) will provide a richer API for this.
    const el = document.querySelector<HTMLElement>(`[data-tree-id="${id}"]`);
    if (el) {
      el.scrollIntoView({ block: "nearest" });
      el.focus();
    }
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  return {
    // Reactive getters
    visibleNodes,
    expandedIds,
    selectedIds: selection.selectedIds,
    focusedId: selection.focusedId,

    // Expansion actions
    expandNode,
    collapseNode,
    toggleNode,
    expandAll,
    collapseAll,
    expandAncestors,

    // Selection / focus actions
    selectNode,
    selectAll: selection.selectAll,
    focusNode,
    activateNode,

    // Queries
    getNodeById,
    getVisibleNodeByIndex,
    isExpanded,
    isSelected: selection.isSelected,
    isFocused: selection.isFocused,

    // Scroll helper
    scrollToNode,
  };
}
