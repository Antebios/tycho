import { createSignal } from "solid-js";

export type PaneId = "primary" | "secondary";

export interface TabDragInfo {
  tabId: string;
  sourcePane: PaneId;
}

export interface TabDropPreview {
  pane: PaneId;
  targetTabId: string | null;
  position: "before" | "after";
}

/**
 * Shared cross-component drag state for moving directory tabs between the
 * primary pane (FileListView.tsx) and secondary pane (SplitPaneView.tsx).
 * These are two separate, sibling Solid components with no shared local
 * state, so — mirroring the precedent in dragState.ts for panel redocking —
 * a small shared module lets whichever component owns the in-progress drag
 * gesture (mousedown/mousemove/mouseup) resolve drops against *either*
 * pane's live tab-strip DOM, hit-tested via `data-pane`/`data-tab-id`
 * attributes on both tab strips.
 *
 * Unlike dragState.ts (native HTML5 DragEvent/dataTransfer, used for panel
 * redocking), this module backs a manual mousedown/mousemove/mouseup drag —
 * native DnD was previously found to be brittle in the Tauri webview, and
 * the existing same-pane tab reorder already uses the manual approach, so
 * cross-pane tab dragging follows the same pattern for consistency.
 */
const [draggingTab, setDraggingTab] = createSignal<TabDragInfo | null>(null);
const [dropPreview, setDropPreview] = createSignal<TabDropPreview | null>(
  null,
);

interface TabRef {
  id: string;
  el: HTMLElement;
}

/**
 * Given an ordered list of tab elements (from a single pane's tab strip)
 * and the client-X of the pointer, resolves which tab the drop should land
 * before/after — or null if hovering over the source tab itself (a no-op
 * drop). Shared by both the same-pane reorder path and the cross-pane path
 * so both use identical "which half of the tab am I over" precision.
 */
function computeDropPosition(
  clientX: number,
  refs: TabRef[],
  sourceTabId: string,
): { targetId: string; position: "before" | "after" } | null {
  if (refs.length === 0) return null;

  const first = refs[0];
  const last = refs[refs.length - 1];
  const firstRect = first.el.getBoundingClientRect();
  const lastRect = last.el.getBoundingClientRect();

  if (clientX <= firstRect.left) {
    return { targetId: first.id, position: "before" };
  }
  if (clientX >= lastRect.right) {
    return { targetId: last.id, position: "after" };
  }

  for (const { id, el } of refs) {
    const rect = el.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right) continue;
    if (id === sourceTabId) return null;
    return {
      targetId: id,
      position: clientX < rect.left + rect.width / 2 ? "before" : "after",
    };
  }

  return null;
}

/**
 * Resolves a full cross-pane-capable drop preview by hit-testing whichever
 * pane's DOM the pointer currently sits over (via the `data-pane` attribute
 * on each pane's root element), then finding the precise before/after
 * position within that pane's tab strip (via `data-tab-id` attributes on
 * its tab buttons). Returns null if the pointer isn't over either pane, or
 * is over the source tab itself.
 */
export function resolveTabDropPreview(
  clientX: number,
  clientY: number,
  sourceTabId: string,
): TabDropPreview | null {
  const elAtPoint = document.elementFromPoint(clientX, clientY);
  const paneEl = elAtPoint?.closest<HTMLElement>("[data-pane]");
  const pane = paneEl?.getAttribute("data-pane") as PaneId | undefined;
  if (!paneEl || (pane !== "primary" && pane !== "secondary")) return null;

  const stripEl = paneEl.querySelector<HTMLElement>(".file-list-tabs");
  if (!stripEl) return null;

  const refs: TabRef[] = Array.from(
    stripEl.querySelectorAll<HTMLElement>("[data-tab-id]"),
  ).map((el) => ({ id: el.getAttribute("data-tab-id") ?? "", el }));

  const result = computeDropPosition(clientX, refs, sourceTabId);
  if (!result) return null;

  return { pane, targetTabId: result.targetId, position: result.position };
}

export const tabDragState = {
  /** The tab currently being dragged (and which pane it started in), or null. */
  current: draggingTab,
  /** The resolved drop target (which pane, before/after which tab), or null. */
  preview: dropPreview,
  /** Whether a cross-pane-capable tab drag is currently in progress. */
  isActive: () => draggingTab() !== null,
  start(info: TabDragInfo) {
    setDraggingTab(info);
  },
  setPreview(preview: TabDropPreview | null) {
    setDropPreview(preview);
  },
  /** End the current drag (called on mouseup, regardless of drop success). */
  end() {
    setDraggingTab(null);
    setDropPreview(null);
  },
};
