import { For, Show, createSignal, onCleanup, onMount, type Accessor, type JSX } from "solid-js";
import type { PresentedListerEntry, PresentedListerSection } from "../../../utils/listerPresentationHelpers";
import { revealTile } from "../../../utils/itemWindow";

const OVERSCAN = 12;

export function listRowIndex(section: PresentedListerSection, index: number) {
  // ARIA indices are one-based and count the column headings and any section headers.
  return index + 2 + (section.kind === "items" ? 0 : section.kind === "directories" ? 1 : 2);
}

/** Keep the native table and its section headers; only window the fixed-height file rows. */
export function ListSectionRows(props: {
  section: PresentedListerSection;
  columnCount: number;
  children: (item: PresentedListerEntry, index: Accessor<number>) => JSX.Element;
}) {
  return (
    <TableRows items={props.section.entries} startIndex={props.section.startIndex} columnCount={props.columnCount}>
      {props.children}
    </TableRows>
  );
}

interface TableRowsProps<T> {
  items: T[];
  columnCount: number;
  startIndex?: number;
  children: (item: T, index: Accessor<number>) => JSX.Element;
}

export function TableRows<T>(props: TableRowsProps<T>) {
  return (
    <Show when={props.items.length > 128} fallback={
      <For each={props.items}>{(item, i) => props.children(item, () => (props.startIndex ?? 0) + i())}</For>
    }>
      <WindowedTableRows {...props} />
    </Show>
  );
}

function WindowedTableRows<T>(props: TableRowsProps<T>) {
  const startIndex = props.startIndex ?? 0;
  let before!: HTMLTableRowElement;
  const [range, setRange] = createSignal({ start: 0, end: 0 });
  onMount(() => {
    const table = before.closest("table")!;
    const viewport = table.parentElement!;
    let height: number;
    const update = () => {
      const count = props.items.length;
      const offset = viewport.getBoundingClientRect().top - before.getBoundingClientRect().top;
      const start = Math.min(count, Math.max(0, Math.floor(offset / height) - OVERSCAN));
      const end = Math.max(0, Math.min(count, Math.ceil((offset + viewport.clientHeight) / height) + OVERSCAN));
      setRange((prev) => prev.start === start && prev.end === end ? prev : { start, end });
    };
    const measure = () => {
      height = parseFloat(getComputedStyle(viewport).getPropertyValue("--dpu-row-height"));
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(table);
    viewport.addEventListener("scroll", update, { passive: true });
    measure();
    onCleanup(() => {
      observer.disconnect();
      viewport.removeEventListener("scroll", update);
    });
  });

  return (
    <>
      <tr ref={before} aria-hidden="true" data-list-gap={startIndex} data-gap-count={range().start}>
        <td colspan={props.columnCount} style={{ height: `calc(${range().start} * var(--dpu-row-height))` }} />
      </tr>
      <For each={props.items.slice(range().start, range().end)}>
        {(item, i) => props.children(item, () => startIndex + range().start + i())}
      </For>
      <tr aria-hidden="true" data-list-gap={startIndex + range().end} data-gap-count={Math.max(0, props.items.length - range().end)}>
        <td colspan={props.columnCount} style={{ height: `calc(${Math.max(0, props.items.length - range().end)} * var(--dpu-row-height))` }} />
      </tr>
    </>
  );
}

/** Home, End, type-ahead and restored selections can target an unmounted row. */
export function scrollPaneRowIntoView(pane: HTMLElement | undefined, index: number, treePosition?: number) {
  if (!pane) return;
  const row = pane.querySelector<HTMLElement>(treePosition === undefined
    ? `[data-row-index="${index}"]` : `[data-tree-position="${treePosition}"]`);
  if (row) {
    row.scrollIntoView({ block: "nearest" });
    return;
  }
  for (const gap of pane.querySelectorAll<HTMLElement>("[data-list-gap]")) {
    const relative = (treePosition ?? index) - Number(gap.dataset.listGap);
    const count = Number(gap.dataset.gapCount);
    if (relative < 0 || relative >= count) continue;
    const viewport = gap.closest<HTMLElement>(".file-list-table-wrap")!;
    const rect = gap.getBoundingClientRect();
    const middle = rect.top + (relative + 0.5) * rect.height / count;
    viewport.scrollTop += middle - viewport.getBoundingClientRect().top - viewport.clientHeight / 2;
    return;
  }
  revealTile(pane, index);
}
