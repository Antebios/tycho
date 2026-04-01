/**
 * createTreeKeyboard — WAI-ARIA 1.2 Tree Pattern keyboard navigation addon.
 *
 * Returns a `treeProps()` accessor whose result should be spread onto the
 * container `<div role="tree">`.  Example:
 *
 * ```tsx
 * const keyboard = createTreeKeyboard(tree, {
 *   onDelete: (nodes) => confirmAndDelete(nodes),
 *   onRename: (node)  => beginInlineRename(node),
 *   getLabel: (node)  => node.data.name,
 * });
 *
 * <TreeView state={tree} {...keyboard.treeProps()} nodeRenderer={...} />
 * ```
 *
 * ### Keyboard map (WAI-ARIA 1.2 §3.14)
 *
 * | Key         | Action                                                    |
 * |-------------|-----------------------------------------------------------|
 * | `↓`         | Focus next visible node                                   |
 * | `↑`         | Focus previous visible node                               |
 * | `→`         | Expand collapsed branch; else move to first child         |
 * | `←`         | Collapse expanded branch; else move to parent             |
 * | `Home`      | Focus first node                                          |
 * | `End`       | Focus last node                                           |
 * | `Enter`     | Activate focused node (`onActivate`)                      |
 * | `Space`     | Toggle selection of focused node                          |
 * | `Ctrl/⌘+A`  | Select all visible nodes (multi-select mode only)         |
 * | `F2`        | Begin rename (`onRename`)                                 |
 * | `Delete`    | Delete selected nodes (`onDelete`)                        |
 * | `*`         | Expand all siblings of the focused node                   |
 * | printable   | Type-ahead — jump to first label that starts with buffer  |
 */

import { onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import type { TreeNode, TreeState } from "../core/types";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type CreateTreeKeyboardOptions<T> = {
  /** Called when Delete is pressed. Receives the currently selected nodes. */
  onDelete?: (nodes: TreeNode<T>[]) => void;
  /** Called when F2 is pressed. Receives the currently focused node. */
  onRename?: (node: TreeNode<T>) => void;
  /**
   * Extract a display label from a node for type-ahead matching.
   * Defaults to `node.data.name` → `node.data.label` → `node.data.title` →
   * `node.id` (first truthy string-castable field found).
   */
  getLabel?: (node: TreeNode<T>) => string;
  /**
   * Milliseconds of inactivity before the type-ahead buffer resets.
   * @default 500
   */
  typeAheadDelay?: number;
};

export type CreateTreeKeyboardReturn = {
  /**
   * Spread onto the `<div role="tree">` element:
   * ```tsx
   * <TreeView state={tree} {...keyboard.treeProps()} ... />
   * ```
   * `ref` is intentionally excluded — component-level refs are managed
   * by `TreeView` / `VirtualTreeView` themselves.
   */
  treeProps: () => Omit<JSX.HTMLAttributes<HTMLDivElement>, "ref">;
};

// ---------------------------------------------------------------------------
// Implementation
// ---------------------------------------------------------------------------

export function createTreeKeyboard<T>(
  state: TreeState<T>,
  options?: CreateTreeKeyboardOptions<T>,
): CreateTreeKeyboardReturn {
  const typeAheadDelay = options?.typeAheadDelay ?? 500;
  let typeAheadBuffer = "";
  let typeAheadTimeout: ReturnType<typeof setTimeout> | null = null;

  // ---- Type-ahead ----------------------------------------------------------

  function clearTypeAhead() {
    typeAheadBuffer = "";
    typeAheadTimeout = null;
  }

  /**
   * Default label extractor — probes common `data` property names so
   * consumers don't have to pass `getLabel` for the typical `{ name, ... }`
   * shape.
   */
  const defaultGetLabel = (node: TreeNode<T>): string => {
    const d = node.data as Record<string, unknown>;
    for (const key of ["name", "label", "title"]) {
      if (typeof d[key] === "string" && d[key]) return d[key] as string;
    }
    return node.id;
  };

  const getLabel = options?.getLabel ?? defaultGetLabel;

  function handleTypeAhead(char: string) {
    if (typeAheadTimeout !== null) clearTimeout(typeAheadTimeout);
    typeAheadBuffer += char.toLowerCase();
    typeAheadTimeout = setTimeout(clearTypeAhead, typeAheadDelay);

    const nodes = state.visibleNodes();
    const currentFocusId = state.focusedId();
    const currentIndex = currentFocusId
      ? nodes.findIndex((vn) => vn.node.id === currentFocusId)
      : -1;

    // Search starting from the node immediately after the currently focused
    // one, wrapping around, so repeated presses cycle through matches.
    for (let i = 1; i <= nodes.length; i++) {
      const index = (currentIndex + i) % nodes.length;
      const vn = nodes[index];
      if (!vn) continue;
      if (getLabel(vn.node).toLowerCase().startsWith(typeAheadBuffer)) {
        state.focusNode(vn.node.id);
        state.scrollToNode(vn.node.id);
        break;
      }
    }
  }

  // ---- Multi-select modifier -----------------------------------------------

  /**
   * Returns `true` when the platform-native multi-select modifier is held:
   * - macOS: ⌘ (Meta)
   * - Windows / Linux: Ctrl
   */
  function isMultiSelectModifier(e: KeyboardEvent): boolean {
    return typeof navigator !== "undefined" &&
      navigator.platform.startsWith("Mac")
      ? e.metaKey
      : e.ctrlKey;
  }

  // ---- Main key handler ----------------------------------------------------

  function onKeyDown(e: KeyboardEvent) {
    const nodes = state.visibleNodes();
    const focusedId = state.focusedId();
    const currentIndex = focusedId
      ? nodes.findIndex((vn) => vn.node.id === focusedId)
      : -1;

    switch (e.key) {
      // ---- Vertical navigation --------------------------------------------

      case "ArrowDown": {
        e.preventDefault();
        if (nodes.length === 0) break;
        if (currentIndex === -1) {
          // Nothing focused yet — focus first node.
          state.focusNode(nodes[0]!.node.id);
        } else {
          const next = currentIndex + 1;
          if (next < nodes.length) {
            state.focusNode(nodes[next]!.node.id);
            state.scrollToNode(nodes[next]!.node.id);
          }
        }
        break;
      }

      case "ArrowUp": {
        e.preventDefault();
        if (nodes.length === 0) break;
        if (currentIndex === -1) {
          // Nothing focused — focus last node.
          state.focusNode(nodes[nodes.length - 1]!.node.id);
        } else if (currentIndex > 0) {
          const prev = currentIndex - 1;
          state.focusNode(nodes[prev]!.node.id);
          state.scrollToNode(nodes[prev]!.node.id);
        }
        break;
      }

      // ---- Horizontal navigation ------------------------------------------

      case "ArrowRight": {
        e.preventDefault();
        if (!focusedId) break;
        const vn = nodes.find((n) => n.node.id === focusedId);
        if (!vn) break;
        if (vn.hasChildren && !vn.isExpanded) {
          // Collapsed branch → expand.
          state.expandNode(focusedId);
        } else if (vn.isExpanded) {
          // Already expanded → move into first child.
          const firstChild = nodes.find((n) => n.parentId === focusedId);
          if (firstChild) {
            state.focusNode(firstChild.node.id);
            state.scrollToNode(firstChild.node.id);
          }
        }
        break;
      }

      case "ArrowLeft": {
        e.preventDefault();
        if (!focusedId) break;
        const vn = nodes.find((n) => n.node.id === focusedId);
        if (!vn) break;
        if (vn.isExpanded) {
          // Expanded branch → collapse.
          state.collapseNode(focusedId);
        } else if (vn.parentId !== null) {
          // Collapsed / leaf → jump to parent.
          state.focusNode(vn.parentId);
          state.scrollToNode(vn.parentId);
        }
        break;
      }

      // ---- Jump to boundary -----------------------------------------------

      case "Home": {
        e.preventDefault();
        if (nodes.length > 0) {
          state.focusNode(nodes[0]!.node.id);
          state.scrollToNode(nodes[0]!.node.id);
        }
        break;
      }

      case "End": {
        e.preventDefault();
        if (nodes.length > 0) {
          const last = nodes[nodes.length - 1]!;
          state.focusNode(last.node.id);
          state.scrollToNode(last.node.id);
        }
        break;
      }

      // ---- Activation / selection -----------------------------------------

      case "Enter": {
        e.preventDefault();
        if (focusedId) {
          state.selectNode(focusedId);
          state.activateNode(focusedId);
        }
        break;
      }

      case " ": {
        e.preventDefault();
        if (!focusedId) break;
        // Space toggles selection; in single mode it just selects.
        state.selectNode(focusedId, { toggle: isMultiSelectModifier(e) });
        break;
      }

      // ---- Multi-select ---------------------------------------------------

      case "a":
      case "A": {
        if (isMultiSelectModifier(e)) {
          e.preventDefault();
          state.selectAll();
        } else {
          // No modifier — treat as a type-ahead character.
          handleTypeAhead(e.key);
        }
        break;
      }

      // ---- File-manager actions -------------------------------------------

      case "F2": {
        e.preventDefault();
        if (focusedId && options?.onRename) {
          const node = state.getNodeById(focusedId);
          if (node) options.onRename(node);
        }
        break;
      }

      case "Delete": {
        e.preventDefault();
        if (options?.onDelete) {
          const selected = Array.from(state.selectedIds())
            .map((id) => state.getNodeById(id))
            .filter((n): n is TreeNode<T> => n !== undefined);
          if (selected.length > 0) options.onDelete(selected);
        }
        break;
      }

      // ---- Expand siblings ------------------------------------------------

      case "*": {
        e.preventDefault();
        if (!focusedId) break;
        const vn = nodes.find((n) => n.node.id === focusedId);
        if (!vn) break;
        // Expand all nodes sharing the same parent (siblings).
        for (const n of nodes) {
          if (n.parentId === vn.parentId && n.hasChildren) {
            state.expandNode(n.node.id);
          }
        }
        break;
      }

      // ---- Type-ahead -----------------------------------------------------

      default: {
        // Single printable character, not a modifier combo.
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          handleTypeAhead(e.key);
        }
      }
    }
  }

  // Clean up the type-ahead timeout when the reactive root disposes.
  onCleanup(() => {
    if (typeAheadTimeout !== null) clearTimeout(typeAheadTimeout);
  });

  // ---- Return --------------------------------------------------------------

  return {
    treeProps: () => ({
      onKeyDown,
      tabIndex: 0,
      role: "tree" as const,
    }),
  };
}
