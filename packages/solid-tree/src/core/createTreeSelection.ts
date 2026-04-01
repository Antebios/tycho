import { createSignal } from "solid-js";
import type { SelectOptions, TreeConfig, TreeNode, VisibleNode } from "./types";

// ---------------------------------------------------------------------------
// createTreeSelection
// ---------------------------------------------------------------------------

/**
 * Manages the selection and focus signals for a tree.
 *
 * Separated from `createTreeState` so it can be unit-tested in isolation and
 * so the selection logic (single / multi / range) doesn't bloat the main
 * state module.
 *
 * @returns Signals plus action functions consumed by `createTreeState`.
 */
export function createTreeSelection<T>(
  config: Pick<TreeConfig<T>, "defaultSelected" | "selectionMode" | "onSelect">,
  /** Accessor for the current visible node list — used for range select. */
  getVisibleNodes: () => VisibleNode<T>[],
  /** Accessor for the raw tree node — used to build the `onSelect` payload. */
  getNodeById: (id: string) => TreeNode<T> | undefined,
) {
  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------

  const [selectedIds, setSelectedIds] = createSignal<Set<string>>(
    new Set(config.defaultSelected ?? []),
  );

  const [focusedId, setFocusedId] = createSignal<string | null>(null);

  /**
   * The "anchor" node for Shift+Click range selection.
   * Updated each time a non-extending selection completes.
   */
  let rangeAnchorId: string | null = null;

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  const mode = () => config.selectionMode ?? "single";

  /** Fire the consumer's `onSelect` callback with the current selection. */
  function fireOnSelect(ids: Set<string>) {
    if (!config.onSelect) return;
    const nodes: TreeNode<T>[] = [];
    for (const id of ids) {
      const n = getNodeById(id);
      if (n) nodes.push(n);
    }
    config.onSelect(nodes);
  }

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  /**
   * Select a node with optional multi / range semantics.
   *
   * | options.toggle | options.extend | Behaviour                        |
   * |----------------|----------------|----------------------------------|
   * | false          | false          | Replace selection with this node |
   * | true           | false          | Add / remove node from selection |
   * | false          | true           | Extend range from anchor to node |
   */
  function selectNode(id: string, options: SelectOptions = {}) {
    if (mode() === "none") return;

    const { toggle = false, extend = false } = options;

    setSelectedIds((prev) => {
      let next: Set<string>;

      if (mode() === "single") {
        // In single-select mode ignore toggle/extend modifiers.
        next = new Set([id]);
        rangeAnchorId = id;
      } else if (extend && rangeAnchorId !== null) {
        // ---- Range select --------------------------------------------------
        const visible = getVisibleNodes();
        const anchorIdx = visible.findIndex(
          (vn) => vn.node.id === rangeAnchorId,
        );
        const targetIdx = visible.findIndex((vn) => vn.node.id === id);

        if (anchorIdx === -1 || targetIdx === -1) {
          // Fallback to plain select.
          next = new Set([id]);
        } else {
          const lo = Math.min(anchorIdx, targetIdx);
          const hi = Math.max(anchorIdx, targetIdx);
          // Preserve nodes outside the range that were already selected.
          next = new Set(prev);
          for (let i = lo; i <= hi; i++) {
            next.add(visible[i]!.node.id);
          }
        }
        // Range anchor does NOT move.
      } else if (toggle) {
        // ---- Toggle (Ctrl+Click) -------------------------------------------
        next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        rangeAnchorId = id;
      } else {
        // ---- Plain single replacement --------------------------------------
        next = new Set([id]);
        rangeAnchorId = id;
      }

      fireOnSelect(next);
      return next;
    });

    // Move focus to the target node on any selection action.
    setFocusedId(id);
  }

  /**
   * Select all currently visible nodes (Ctrl+A in multi-select mode).
   */
  function selectAll() {
    if (mode() !== "multi") return;
    const ids = new Set<string>(getVisibleNodes().map((vn) => vn.node.id));
    setSelectedIds(ids);
    fireOnSelect(ids);
  }

  /**
   * Clear entire selection.
   */
  function clearSelection() {
    const empty = new Set<string>();
    setSelectedIds(empty);
    rangeAnchorId = null;
    fireOnSelect(empty);
  }

  /**
   * Move keyboard focus to a node without changing selection.
   */
  function focusNode(id: string) {
    setFocusedId(id);
  }

  // -------------------------------------------------------------------------
  // Queries
  // -------------------------------------------------------------------------

  function isSelected(id: string): boolean {
    return selectedIds().has(id);
  }

  function isFocused(id: string): boolean {
    return focusedId() === id;
  }

  // -------------------------------------------------------------------------
  // Return
  // -------------------------------------------------------------------------

  return {
    selectedIds,
    focusedId,
    selectNode,
    selectAll,
    clearSelection,
    focusNode,
    isSelected,
    isFocused,
  };
}
