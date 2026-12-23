import { createEffect, createSignal, on, onCleanup, onMount } from "solid-js";

interface WindowGeometry {
  viewport: HTMLElement;
  start: number;
  count: number;
  columns: number;
  width: number;
  height: number;
  stepX: number;
  stepY: number;
}

const geometry = new WeakMap<HTMLElement, WindowGeometry>();

/** Keep whole rows mounted so flex/grid placement agrees with the unwindowed canvas. */
export function createItemWindow(
  element: () => HTMLElement,
  count: () => number,
  startIndex = 0,
  list = false,
) {
  const [range, setRange] = createSignal({ start: 0, end: 64, before: 0, after: 0 });
  onMount(() => {
    const canvas = element();
    const viewport = list ? canvas : canvas.parentElement!.parentElement!;
    let layout: WindowGeometry | undefined;
    const update = () => {
      if (!layout) return;
      const { columns, stepY } = layout;
      const total = Math.ceil(count() / columns);
      const offset = list ? viewport.scrollTop
        : viewport.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
      // Leave one row for measuring when a section is completely off screen.
      const first = Math.max(0, Math.min(total - 1, Math.floor(offset / stepY) - 3));
      const last = Math.min(total, Math.max(first + 1, Math.ceil((offset + viewport.clientHeight) / stepY) + 3));
      const start = first * columns;
      const end = Math.min(count(), last * columns);
      const before = first * stepY;
      const after = (total - last) * stepY;
      setRange((prev) => prev.start === start && prev.end === end &&
        prev.before === before && prev.after === after ? prev : { start, end, before, after });
    };
    const measure = () => {
      const item = canvas.firstElementChild;
      if (!item) return;
      const { width, height } = item.getBoundingClientRect();
      if (!width || !height) return;
      const style = getComputedStyle(canvas);
      const gapX = list ? 0 : parseFloat(style.columnGap);
      const stepY = height + (list ? 0 : parseFloat(style.rowGap));
      const stepX = width + gapX;
      const columns = list ? 1 : Math.max(1, Math.floor((canvas.clientWidth + gapX + 0.5) / stepX));
      layout = { viewport, start: startIndex, count: count(), columns, stepX, stepY, width, height };
      if (!list) geometry.set(canvas, layout);
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(canvas);
    if (!list) {
      for (const section of viewport.children) observer.observe(section);
    }
    viewport.addEventListener("scroll", update, { passive: true });
    measure();
    createEffect(on(count, measure, { defer: true }));
    onCleanup(() => {
      geometry.delete(canvas);
      observer.disconnect();
      viewport.removeEventListener("scroll", update);
    });
  });
  return range;
}

export function revealTile(pane: HTMLElement, index: number) {
  for (const canvas of pane.querySelectorAll<HTMLElement>("[data-windowed-tiles]")) {
    const grid = geometry.get(canvas);
    if (!grid || index < grid.start || index >= grid.start + grid.count) continue;
    const { viewport, stepY, columns, start } = grid;
    const top = canvas.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    viewport.scrollTop += top + (Math.floor((index - start) / columns) + 0.5) * stepY - viewport.clientHeight / 2;
    return;
  }
}

/** Include offscreen tiles crossed during marquee autoscroll, but not the gaps. */
export function tileHits(viewport: HTMLElement, area: Pick<DOMRect, "top" | "bottom" | "left" | "right">) {
  const hits: number[] = [];
  for (const canvas of viewport.querySelectorAll<HTMLElement>("[data-windowed-tiles]")) {
    const grid = geometry.get(canvas);
    if (!grid) continue;
    const { columns, stepX, stepY, width, height, count, start } = grid;
    const { top, left } = canvas.getBoundingClientRect();
    const firstRow = Math.max(0, Math.ceil((area.top - top - height) / stepY));
    const lastRow = Math.min(Math.ceil(count / columns) - 1, Math.floor((area.bottom - top) / stepY));
    const firstCol = Math.max(0, Math.ceil((area.left - left - width) / stepX));
    const lastCol = Math.min(columns - 1, Math.floor((area.right - left) / stepX));
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const i = row * columns + col;
        if (i < count) hits.push(start + i);
      }
    }
  }
  return hits;
}
