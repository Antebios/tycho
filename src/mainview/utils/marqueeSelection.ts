import { resolveDragScrollStep } from "../state/fileDragState";
import { tileHits } from "./itemWindow";

export interface MarqueeRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export type MarqueeMode = "replace" | "add" | "toggle";

interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const MOVE_THRESHOLD_PX = 3;

let suppressNextClick = false;

/** True when a primary press on `target` should start a file drag rather than a marquee. */
export function isFileDragStart(
  target: EventTarget | null,
  wholeRow: boolean,
): boolean {
  if (!(target instanceof Element)) return false;
  return (
    target.closest(wholeRow ? "[data-file-entry]" : "[data-file-drag-handle]") !==
    null
  );
}

export function marqueeModeFor(event: {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}): MarqueeMode {
  if (event.ctrlKey || event.metaKey) return "toggle";
  if (event.shiftKey) return "add";
  return "replace";
}

export function combineMarqueeSelection(
  baseline: readonly number[],
  hits: readonly number[],
  mode: MarqueeMode,
): number[] {
  const result = new Set(mode === "replace" ? [] : baseline);
  for (const index of hits) {
    if (mode === "toggle" && baseline.includes(index)) result.delete(index);
    else result.add(index);
  }
  return [...result].sort((left, right) => left - right);
}

export function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return a.right >= b.left && a.left <= b.right && a.bottom >= b.top && a.top <= b.bottom;
}

/** Returns true once when the click that ends a marquee gesture should be ignored. */
export function consumeMarqueeClick(): boolean {
  const suppressed = suppressNextClick;
  suppressNextClick = false;
  return suppressed;
}

export interface MarqueeGestureOptions {
  event: PointerEvent;
  container: HTMLElement;
  baseline: readonly number[];
  gapIndex?: (position: number) => number;
  onRect: (rect: MarqueeRect | null) => void;
  onSelect: (indices: number[]) => void;
  /** Called on release without movement. */
  onStationaryRelease: () => void;
}

export function startMarqueeSelection(options: MarqueeGestureOptions): void {
  const { event, container, onRect, onSelect, onStationaryRelease } = options;
  // Snapshot: callers may pass a live store array that changes as we select.
  const baseline = [...options.baseline];
  const mode = marqueeModeFor(event);
  const origin = container.getBoundingClientRect();
  // Anchored in content coordinates so autoscroll keeps the start point fixed.
  const startContentX = event.clientX - origin.left + container.scrollLeft;
  const startContentY = event.clientY - origin.top + container.scrollTop;
  let pointerX = event.clientX;
  let pointerY = event.clientY;
  let hasMoved = false;
  let frame: number | null = null;
  suppressNextClick = false;

  const currentRect = (): MarqueeRect => {
    const bounds = container.getBoundingClientRect();
    return {
      startX: startContentX - container.scrollLeft + bounds.left,
      startY: startContentY - container.scrollTop + bounds.top,
      endX: pointerX,
      endY: pointerY,
    };
  };

  const visibleRect = (rect: MarqueeRect): MarqueeRect => {
    const bounds = container.getBoundingClientRect();
    const clampX = (x: number) => Math.min(Math.max(x, bounds.left), bounds.right);
    const clampY = (y: number) => Math.min(Math.max(y, bounds.top), bounds.bottom);
    return {
      startX: clampX(rect.startX),
      startY: clampY(rect.startY),
      endX: clampX(rect.endX),
      endY: clampY(rect.endY),
    };
  };

  const update = () => {
    const rect = currentRect();
    onRect(visibleRect(rect));
    const area: Bounds = {
      left: Math.min(rect.startX, rect.endX),
      right: Math.max(rect.startX, rect.endX),
      top: Math.min(rect.startY, rect.endY),
      bottom: Math.max(rect.startY, rect.endY),
    };
    const hits = Array.from(
      container.querySelectorAll<HTMLElement>("[data-file-entry][data-row-index]"),
    )
      .filter((element) => !element.parentElement?.hasAttribute("data-windowed-tiles") &&
        boundsIntersect(element.getBoundingClientRect(), area))
      .map((element) => Number(element.dataset.rowIndex))
      .filter((index) => Number.isInteger(index) && index >= 0);
    // Autoscroll may have unmounted rows between the anchor and the pointer.
    for (const gap of container.querySelectorAll<HTMLElement>("[data-list-gap]")) {
      const count = Number(gap.dataset.gapCount);
      const bounds = gap.getBoundingClientRect();
      if (!count || !bounds.height || !boundsIntersect(bounds, area)) continue;
      const height = bounds.height / count;
      const start = Number(gap.dataset.listGap);
      const first = Math.max(0, Math.ceil((area.top - bounds.top) / height) - 1);
      const last = Math.min(count - 1, Math.floor((area.bottom - bounds.top) / height));
      for (let i = first; i <= last; i++) {
        const index = options.gapIndex?.(start + i) ?? start + i;
        if (index >= 0) hits.push(index);
      }
    }
    onSelect(combineMarqueeSelection(baseline, hits.concat(tileHits(container, area)), mode));
  };

  const autoscrollStep = () => {
    frame = null;
    const bounds = container.getBoundingClientRect();
    // Clamp so a pointer dragged past the edge keeps scrolling at full speed.
    const delta = resolveDragScrollStep(
      Math.min(Math.max(pointerY, bounds.top), bounds.bottom),
      bounds.top,
      bounds.bottom,
    );
    if (delta === 0) return;
    const before = container.scrollTop;
    container.scrollTop = before + delta;
    if (container.scrollTop === before) return;
    update();
    frame = requestAnimationFrame(autoscrollStep);
  };

  const handlePointerMove = (moveEvent: PointerEvent) => {
    pointerX = moveEvent.clientX;
    pointerY = moveEvent.clientY;
    hasMoved ||=
      Math.abs(pointerX - event.clientX) > MOVE_THRESHOLD_PX ||
      Math.abs(pointerY - event.clientY) > MOVE_THRESHOLD_PX;
    if (!hasMoved) return;
    update();
    if (frame === null) frame = requestAnimationFrame(autoscrollStep);
  };

  const finish = (commit: boolean) => {
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", handlePointerUp);
    window.removeEventListener("pointercancel", handlePointerCancel);
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    onRect(null);
    if (!commit) return;
    if (hasMoved) {
      update();
      onRect(null);
      suppressNextClick = true;
      // The trailing click is dispatched in the same task as pointerup.
      setTimeout(() => {
        suppressNextClick = false;
      }, 0);
    } else {
      onStationaryRelease();
    }
  };

  const handlePointerUp = (upEvent: PointerEvent) => {
    pointerX = upEvent.clientX;
    pointerY = upEvent.clientY;
    finish(true);
  };
  const handlePointerCancel = () => finish(false);

  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);
  window.addEventListener("pointercancel", handlePointerCancel);
}
