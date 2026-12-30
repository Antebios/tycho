import { createSignal } from "solid-js";
import type { FileEntry } from "../../types/tauri.types";
import type { PaneId } from "./tabDragState";

export type FileDragOperation = "copy" | "move";

export interface FileDragInfo {
  sourcePane: PaneId;
  sourceDirectory: string;
  entries: FileEntry[];
  operation: FileDragOperation;
}

export interface FileDropTarget {
  pane: PaneId;
  directory: string;
}

export interface FileDragSession extends FileDragInfo {
  x: number;
  y: number;
}

type FileDropHandler = (
  drag: FileDragInfo,
  target: FileDropTarget,
) => void | Promise<void>;

/**
 * Hands the dragged paths to the operating system. Supplied by the shell so
 * this module stays free of Tauri imports and remains testable in jsdom.
 */
type OsFileDragHandler = (paths: string[]) => void | Promise<void>;

/**
 * Opens the folder that the pointer has been hovering long enough to "spring
 * load". Each pane registers its own, because expanding a tree row and
 * navigating a flat list are different operations.
 */
type HoverExpandHandler = (directory: string) => void;

const DRAG_THRESHOLD_PX = 8;

/**
 * How close to the window edge the pointer must get before an internal drag is
 * promoted to a real OS drag. WebView2 clamps pointer coordinates to the window
 * bounds, so waiting for strictly negative coordinates would never fire.
 */
export const EDGE_HANDOFF_MARGIN_PX = 2;

/**
 * Height of the auto-scroll "hot zone" along the top and bottom edges of the
 * scrolling list. Entering it while dragging scrolls the list so off-screen
 * drop targets become reachable without cancelling the gesture.
 */
export const DRAG_SCROLL_EDGE_PX = 48;

/** Pixels scrolled per animation frame when the pointer is pinned to the edge. */
export const DRAG_SCROLL_MAX_SPEED_PX = 18;

/**
 * How long the pointer must rest on one folder before it springs open. Matches
 * the dwell time Explorer and Finder use closely enough to feel familiar.
 */
export const HOVER_EXPAND_DELAY_MS = 700;

const [current, setCurrent] = createSignal<FileDragSession | null>(null);
const [preview, setPreview] = createSignal<FileDropTarget | null>(null);
/**
 * True while a drag that started *outside* Tycho (Explorer, the desktop,
 * another app) is hovering a pane. There is no `FileDragSession` for these:
 * the OS owns the gesture and only reports pointer positions, so all we can
 * track is the drop-target preview.
 */
const [externalActive, setExternalActive] = createSignal(false);
let dropHandler: FileDropHandler | null = null;
let toolbarDrop: ((x:number,y:number,paths?:string[])=>boolean) | undefined;
let clearToolbarDrop: (()=>void) | undefined;
let osDragHandler: OsFileDragHandler | null = null;
const hoverExpandHandlers = new Map<PaneId, HoverExpandHandler>();
let handoffInFlight = false;
let candidate:
  | (FileDragInfo & { pointerId: number; startX: number; startY: number })
  | null = null;
let suppressClickPane: PaneId | null = null;

let scrollFrame = 0;
let scrollContainer: HTMLElement | null = null;
let scrollVelocity = 0;
let dragAssistContext:
  | {
      clientX: number;
      clientY: number;
      sourcePaths: string[];
      operation: FileDragOperation;
    }
  | null = null;
let hoverExpandTimer: ReturnType<typeof setTimeout> | undefined;
let hoverExpandKey: string | null = null;

/**
 * True once the pointer has reached (or passed) the window edge. Kept pure so
 * the boundary rule can be unit tested without a real window.
 */
export function isPointerOutsideViewport(
  x: number,
  y: number,
  width: number,
  height: number,
  margin: number = EDGE_HANDOFF_MARGIN_PX,
): boolean {
  return x < margin || y < margin || x > width - margin || y > height - margin;
}

export function normalizeDragPath(value: string): string {
  const normalized = value.replace(/\\/g, "/").replace(/\/+$/, "");
  return normalized || "/";
}

export function isInvalidFileDrop(
  sourcePaths: string[],
  targetDirectory: string,
  operation: FileDragOperation = "move",
): boolean {
  const target = normalizeDragPath(targetDirectory);
  return sourcePaths.some((sourcePath) => {
    const source = normalizeDragPath(sourcePath);
    const sourceParent = source.includes("/")
      ? source.slice(0, source.lastIndexOf("/")) || "/"
      : "/";
    return (
      target === source ||
      target.startsWith(`${source}/`) ||
      (operation === "move" && target === sourceParent)
    );
  });
}

/**
 * Resolve a file drop from the live pane DOM. Directory entries expose their
 * own target path; pane backgrounds expose the directory currently displayed.
 * A regular file deliberately blocks the background target beneath it.
 */
export function resolveFileDropTarget(
  clientX: number,
  clientY: number,
  sourcePaths: string[],
  operation: FileDragOperation,
): FileDropTarget | null {
  const element = document.elementFromPoint(clientX, clientY);
  if (!element) return null;

  // Tree group rows are presentation-only and must not become implicit pane
  // background drop destinations.
  if (element.closest("[data-tree-group]")) return null;

  const entry = element.closest<HTMLElement>("[data-file-entry]");
  if (entry) {
    if (entry.dataset.fileDirectory !== "true") return null;
    const directory = entry.dataset.filePath;
    const pane = entry.closest<HTMLElement>("[data-pane]")?.dataset.pane as
      | PaneId
      | undefined;
    if (!directory || (pane !== "primary" && pane !== "secondary")) return null;
    if (isInvalidFileDrop(sourcePaths, directory, operation)) return null;
    return { pane, directory };
  }

  const paneRoot = element.closest<HTMLElement>("[data-file-pane-root]");
  const pane = paneRoot?.dataset.pane as PaneId | undefined;
  const directory = paneRoot?.dataset.filePaneRoot;
  if (
    !directory ||
    (pane !== "primary" && pane !== "secondary") ||
    isInvalidFileDrop(sourcePaths, directory, operation)
  ) {
    return null;
  }
  return { pane, directory };
}

/**
 * The directory *row* under the pointer, if there is one.
 *
 * Unlike `resolveFileDropTarget` this never falls back to the pane background,
 * so callers can tell "hovering the folder `docs`" apart from "hovering empty
 * space inside the directory the pane already shows". Only the former should
 * spring open — the latter is already open.
 */
export function resolveHoverExpandTarget(
  clientX: number,
  clientY: number,
  sourcePaths: string[],
  operation: FileDragOperation,
): FileDropTarget | null {
  const element = document.elementFromPoint(clientX, clientY);
  const entry = element?.closest<HTMLElement>("[data-file-entry]");
  if (!entry || entry.dataset.fileDirectory !== "true") return null;

  const directory = entry.dataset.filePath;
  const pane = entry.closest<HTMLElement>("[data-pane]")?.dataset.pane as
    | PaneId
    | undefined;
  if (!directory || (pane !== "primary" && pane !== "secondary")) return null;
  if (isInvalidFileDrop(sourcePaths, directory, operation)) return null;
  return { pane, directory };
}

/**
 * Vertical distance to scroll on a single animation frame, given where the
 * pointer sits relative to the scrolling element's box. Negative scrolls up,
 * positive scrolls down, zero means the pointer is clear of both hot zones.
 *
 * The speed ramps linearly with edge proximity so a small nudge creeps and
 * pinning the pointer to the very edge scrolls at full speed. On a pane too
 * short to hold two full hot zones they are shrunk rather than allowed to
 * overlap, which would otherwise make the middle of the list unreachable.
 */
export function resolveDragScrollStep(
  pointerY: number,
  top: number,
  bottom: number,
  edge: number = DRAG_SCROLL_EDGE_PX,
  maxSpeed: number = DRAG_SCROLL_MAX_SPEED_PX,
): number {
  const height = bottom - top;
  const zone = Math.min(edge, height / 2);
  if (zone <= 0) return 0;

  const fromTop = pointerY - top;
  if (fromTop >= 0 && fromTop < zone) {
    return -Math.max(1, Math.round(((zone - fromTop) / zone) * maxSpeed));
  }

  const fromBottom = bottom - pointerY;
  if (fromBottom >= 0 && fromBottom < zone) {
    return Math.max(1, Math.round(((zone - fromBottom) / zone) * maxSpeed));
  }

  return 0;
}

function isVerticallyScrollable(node: HTMLElement): boolean {
  if (node.scrollHeight <= node.clientHeight) return false;
  const overflowY = getComputedStyle(node).overflowY;
  return (
    overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay"
  );
}

/**
 * Nearest scrolling ancestor of `element`, searching no further than the pane
 * it belongs to. Every view mode wraps its content in its own scroller
 * (`.file-list-table-wrap`, `.icon-canvas-wrap`, `.grid-canvas-wrap`,
 * `.thumbnail-canvas-wrap`), so
 * walking the tree keeps this working without each view opting in. The pane
 * boundary stops a drag over one pane from scrolling the shell around it.
 */
export function findDragScrollContainer(
  element: Element | null,
): HTMLElement | null {
  let node = element instanceof HTMLElement ? element : null;

  while (node) {
    if (isVerticallyScrollable(node)) return node;
    if (node.dataset.filePaneRoot !== undefined) return null;
    node = node.parentElement;
  }

  return null;
}

function pumpDragScroll() {
  scrollFrame = 0;
  if (!scrollContainer || scrollVelocity === 0) return;
  scrollContainer.scrollTop += scrollVelocity;

  // A stationary pointer can have different rows move underneath it while the
  // pane auto-scrolls. Re-hit-test every frame so a subsequent release lands
  // on the folder currently under the pointer rather than a stale preview.
  const context = dragAssistContext;
  if (context) {
    setPreview(
      resolveFileDropTarget(
        context.clientX,
        context.clientY,
        context.sourcePaths,
        context.operation,
      ),
    );
    updateHoverExpand(
      resolveHoverExpandTarget(
        context.clientX,
        context.clientY,
        context.sourcePaths,
        context.operation,
      ),
    );
  }
  scrollFrame = requestAnimationFrame(pumpDragScroll);
}

function updateDragScroll(clientX: number, clientY: number) {
  const container = findDragScrollContainer(
    document.elementFromPoint(clientX, clientY),
  );
  if (!container) {
    stopDragScroll();
    return;
  }

  const rect = container.getBoundingClientRect();
  const step = resolveDragScrollStep(clientY, rect.top, rect.bottom);
  if (step === 0) {
    stopDragScroll();
    return;
  }

  scrollContainer = container;
  scrollVelocity = step;
  if (!scrollFrame) scrollFrame = requestAnimationFrame(pumpDragScroll);
}

function stopDragScroll() {
  if (scrollFrame) cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  scrollContainer = null;
  scrollVelocity = 0;
}

function cancelHoverExpand() {
  if (hoverExpandTimer !== undefined) clearTimeout(hoverExpandTimer);
  hoverExpandTimer = undefined;
  hoverExpandKey = null;
}

/**
 * Restarts the spring-load countdown whenever the hovered folder changes, and
 * lets it keep running while the pointer stays put. After it fires the key is
 * deliberately left in place so a folder never springs open twice in a row.
 */
function updateHoverExpand(target: FileDropTarget | null) {
  const key = target ? `${target.pane}:${target.directory}` : null;
  if (key === hoverExpandKey) return;

  cancelHoverExpand();
  if (!target || !key) return;

  hoverExpandKey = key;
  hoverExpandTimer = setTimeout(() => {
    hoverExpandTimer = undefined;
    hoverExpandHandlers.get(target.pane)?.(target.directory);
  }, HOVER_EXPAND_DELAY_MS);
}

/** Runs both drag assists for a pointer position. */
function updateDragAssists(
  clientX: number,
  clientY: number,
  sourcePaths: string[],
  operation: FileDragOperation,
) {
  dragAssistContext = { clientX, clientY, sourcePaths, operation };
  updateDragScroll(clientX, clientY);
  updateHoverExpand(
    resolveHoverExpandTarget(clientX, clientY, sourcePaths, operation),
  );
}

function stopDragAssists() {
  stopDragScroll();
  dragAssistContext = null;
  cancelHoverExpand();
}

function finishDrag(commit: boolean) {
  clearToolbarDrop?.();
  const drag = current();
  const target = preview();
  if (drag) suppressClickPane = drag.sourcePane;

  candidate = null;
  stopDragAssists();
  setCurrent(null);
  setPreview(null);
  document.removeEventListener("pointermove", handlePointerMove);
  document.removeEventListener("pointerup", handlePointerUp);
  document.removeEventListener("pointercancel", handlePointerCancel);
  document.removeEventListener("keydown", handleKeyDown);
  document.removeEventListener("selectstart", handleSelectStart);

  if (commit && drag && target && dropHandler) {
    void dropHandler(drag, target);
  }
}

/**
 * A left-button file gesture must never become the browser's native text
 * selection gesture. Register this as soon as pointerdown creates a drag
 * candidate (rather than waiting for the 8px drag threshold), because the
 * browser can begin selecting cell text during those first few pixels.
 */
function handleSelectStart(event: Event) {
  if (candidate) event.preventDefault();
}

/**
 * Promotes the in-app drag into a native OS drag. The internal session is torn
 * down without committing a drop, because from here the OS owns the gesture.
 */
function handoffToOs(drag: FileDragSession) {
  const paths = drag.entries.map((entry) => entry.path);
  handoffInFlight = true;
  finishDrag(false);

  void Promise.resolve(osDragHandler?.(paths)).finally(() => {
    handoffInFlight = false;
  });
}

function handlePointerMove(event: PointerEvent) {
  if (!candidate || event.pointerId !== candidate.pointerId) return;
  if ((event.buttons & 1) === 0) {
    finishDrag(false);
    return;
  }

  let drag = current();
  if (!drag) {
    const distance = Math.hypot(
      event.clientX - candidate.startX,
      event.clientY - candidate.startY,
    );
    if (distance < DRAG_THRESHOLD_PX) return;
    drag = { ...candidate, x: event.clientX, y: event.clientY };
    setCurrent(drag);
  } else {
    drag = { ...drag, x: event.clientX, y: event.clientY };
    setCurrent(drag);
  }

  if (toolbarDrop?.(event.clientX,event.clientY)) {
    stopDragAssists();
    setPreview(null);
    event.preventDefault();
    return;
  }
  // Alt is sampled on every move (not just pointerdown) so the user can decide
  // mid-drag to send the files out, and leaving the window hands off too.
  if (
    osDragHandler &&
    !handoffInFlight &&
    (event.altKey ||
      isPointerOutsideViewport(
        event.clientX,
        event.clientY,
        window.innerWidth,
        window.innerHeight,
      ))
  ) {
    event.preventDefault();
    handoffToOs(drag);
    return;
  }

  setPreview(
    resolveFileDropTarget(
      event.clientX,
      event.clientY,
      drag.entries.map((entry) => entry.path),
      drag.operation,
    ),
  );
  updateDragAssists(
    event.clientX,
    event.clientY,
    drag.entries.map((entry) => entry.path),
    drag.operation,
  );
  event.preventDefault();
}

function handlePointerUp(event: PointerEvent) {
  if (!candidate || event.pointerId !== candidate.pointerId) return;
  const drag = current();
  if (drag && toolbarDrop?.(event.clientX,event.clientY,drag.entries.map(entry=>entry.path))) {
    finishDrag(false);
    return;
  }
  finishDrag(true);
}

function handlePointerCancel() {
  finishDrag(false);
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    finishDrag(false);
  }
}

export const fileDragState = {
  current,
  preview,
  externalActive,
  isActive: () => current() !== null || externalActive(),
  /**
   * Points the drop preview at whatever pane sits under an OS-originated drag.
   * External drags are always copies, so the source paths only matter for the
   * "cannot drop a folder into itself" guard.
   */
  previewExternalDrop(x: number, y: number, paths: string[]) {
    setExternalActive(true);
    const target = resolveFileDropTarget(x, y, paths, "copy");
    setPreview(target);
    updateDragAssists(x, y, paths, "copy");
    return target;
  },
  clearExternalDrop(overToolbar = false) {
    if (!overToolbar) clearToolbarDrop?.();
    setExternalActive(false);
    stopDragAssists();
    setPreview(null);
  },
  configureToolbar(handler:NonNullable<typeof toolbarDrop>,clear:()=>void) {
    toolbarDrop=handler;
    clearToolbarDrop=clear;
    return ()=>{toolbarDrop=undefined;clearToolbarDrop=undefined;clear();};
  },
  configure(handler: FileDropHandler) {
    dropHandler = handler;
    return () => {
      if (dropHandler === handler) dropHandler = null;
    };
  },
  /**
   * Registers the pane's spring-loaded folder action. Called once the pointer
   * has rested on one of that pane's directory rows for
   * `HOVER_EXPAND_DELAY_MS`, so the user can reach nested drop targets without
   * abandoning the drag.
   */
  configureHoverExpand(pane: PaneId, handler: HoverExpandHandler) {
    hoverExpandHandlers.set(pane, handler);
    return () => {
      if (hoverExpandHandlers.get(pane) === handler) {
        hoverExpandHandlers.delete(pane);
      }
    };
  },
  /**
   * Registers the native drag bridge. Without one, drags stay entirely inside
   * Tycho (browser dev builds, or platforms without a drag source yet).
   */
  configureOsDrag(handler: OsFileDragHandler) {
    osDragHandler = handler;
    return () => {
      if (osDragHandler === handler) osDragHandler = null;
    };
  },
  begin(event: PointerEvent, info: FileDragInfo) {
    if (event.button !== 0 || info.entries.length === 0) return;
    finishDrag(false);
    candidate = {
      ...info,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerCancel);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("selectstart", handleSelectStart);
  },
  cancel() {
    finishDrag(false);
  },
  consumeClick(pane: PaneId): boolean {
    if (suppressClickPane !== pane) return false;
    suppressClickPane = null;
    return true;
  },
};
