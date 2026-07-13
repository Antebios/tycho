/**
 * TreeNode — default unstyled node renderer.
 *
 * Provides the canonical DOM structure for a single tree row without any
 * visual styling.  Consumers can either:
 *
 * 1. Use it directly with a CSS class / Tailwind utilities applied via props
 * 2. Use it as a structural reference when writing their own `nodeRenderer`
 *
 * ### DOM layout
 * ```
 * <div role="treeitem" class="file-tree-node …" data-selected data-depth="2">
 *   <div class="file-tree-branch-control" style="padding-left: 28px">
 *     <button class="file-tree-trigger">▸</button>   ← branch only
 *     <span   class="file-tree-caret-spacer" />      ← leaf only
 *     {icon}                                          ← optional render prop
 *     <span class="file-tree-name">Documents</span>
 *   </div>
 * </div>
 * ```
 *
 * ### Usage
 * ```tsx
 * <TreeView
 *   state={tree}
 *   nodeRenderer={(vn, state) => (
 *     <TreeNode
 *       node={vn}
 *       state={state}
 *       indentSize={16}
 *       icon={(vn) => <FolderIcon />}
 *       label={(vn) => vn.node.data.name}
 *     />
 *   )}
 * />
 * ```
 */

import { Show, type JSX } from "solid-js";
import type { IconResolver, TreeState, VisibleNode } from "../core/types";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type TreeNodeProps<T> = {
  /** The flattened visible node to render. */
  node: VisibleNode<T>;
  /** The tree state — needed for caret click handlers. */
  state: TreeState<T>;
  /**
   * Pixels of indentation per depth level.
   * @default 14
   */
  indentSize?: number;
  /**
   * Optional icon render prop.  Receives the visible node and expected to
   * return a JSX element (SVG, emoji span, img, etc.).
   */
  icon?: IconResolver<T> | ((node: VisibleNode<T>) => JSX.Element);
  /**
   * Custom label render prop.  Defaults to `String(node.node.data)` or the
   * first string-castable `name | label | title` field found on `data`.
   */
  label?: (node: VisibleNode<T>) => JSX.Element;
  /**
   * Called when the label is single-clicked.
   * Defaults to `state.selectNode(id)`.
   */
  onLabelClick?: (node: VisibleNode<T>) => void;
};

// ---------------------------------------------------------------------------
// Default label extractor
// ---------------------------------------------------------------------------

function defaultLabel<T>(vn: VisibleNode<T>): string {
  const d = vn.node.data as Record<string, unknown>;
  for (const key of ["name", "label", "title"]) {
    if (typeof d[key] === "string" && d[key]) return d[key] as string;
  }
  return vn.node.id;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Default unstyled tree node renderer.
 *
 * Ships zero CSS — apply styles via the stable class names documented in
 * design doc §20, or use Tailwind utilities:
 *
 * ```css
 * .file-tree-node[data-selected="true"] { background: …; }
 * .file-tree-caret-expanded             { transform: rotate(90deg); }
 * ```
 */
export function TreeNode<T>(props: TreeNodeProps<T>): JSX.Element {
  const vn = () => props.node;
  const state = () => props.state;
  const indentPx = () => `${vn().depth * (props.indentSize ?? 14)}px`;

  function focusTreeContainer(from: EventTarget | null) {
    const el = from as HTMLElement | null;
    const treeEl = el?.closest("[data-solid-tree]") as HTMLElement | null;
    treeEl?.focus();
  }

  function handleCaretClick(e: MouseEvent) {
    focusTreeContainer(e.currentTarget);
    e.stopPropagation();
    state().focusNode(vn().node.id);
    state().toggleNode(vn().node.id);
  }

  function handleLabelClick(e: MouseEvent) {
    focusTreeContainer(e.currentTarget);
    state().focusNode(vn().node.id);
    // Avoid firing a second select on the second click of a double-click.
    // TreeView handles the double-click action at the container level.
    if (e.detail >= 2) {
      return;
    }
    if (props.onLabelClick) {
      props.onLabelClick(vn());
    } else {
      state().selectNode(vn().node.id);
    }
  }

  return (
    <div
      role="treeitem"
      aria-expanded={vn().hasChildren ? vn().isExpanded : undefined}
      aria-selected={vn().isSelected}
      aria-level={vn().depth + 1}
      aria-disabled={vn().node.isDisabled ?? false}
      tabIndex={vn().isFocused ? 0 : -1}
      class={`file-tree-node ${vn().hasChildren ? "file-tree-branch" : "file-tree-leaf"}`}
      data-selected={vn().isSelected}
      data-expanded={vn().isExpanded}
      data-focused={vn().isFocused}
      data-disabled={vn().node.isDisabled ?? false}
      data-depth={vn().depth}
      data-tree-id={vn().node.id}
    >
      <div
        class="file-tree-branch-control"
        style={{ "padding-left": indentPx() }}
        onClick={handleLabelClick}
      >
        {/* Expand / collapse caret (branch nodes only) */}
        <Show
          when={vn().hasChildren}
          fallback={<span class="file-tree-caret-spacer" aria-hidden="true" />}
        >
          <button
            type="button"
            class="file-tree-trigger"
            aria-hidden="true"
            tabIndex={-1}
            onClick={handleCaretClick}
          >
            <span
              class={`file-tree-caret${vn().isExpanded ? " file-tree-caret-expanded" : ""}`}
            >
              ▸
            </span>
          </button>
        </Show>

        {/* Optional icon */}
        <Show when={props.icon !== undefined}>
          {(() => {
            const iconFn = props.icon!;
            // Support both IconResolver<T> (design doc) and simple render prop
            if (typeof iconFn === "function") {
              // Try calling as (node, state) first — if it returns a string it's
              // an IconDefinition step; otherwise treat as JSX render prop.
              const result = (iconFn as (vn: VisibleNode<T>) => JSX.Element)(
                vn(),
              );
              if (result !== null && typeof result === "object") {
                // Check if this looks like an IconDefinition
                const def = result as { type?: string; value?: unknown };
                if (def.type === "emoji" && typeof def.value === "string") {
                  return <span aria-hidden="true">{def.value}</span>;
                }
              }
              return result as JSX.Element;
            }
            return null;
          })()}
        </Show>

        {/* Label */}
        <span class="file-tree-name">
          {props.label ? props.label(vn()) : defaultLabel(vn())}
        </span>
      </div>
    </div>
  );
}
