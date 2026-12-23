import { For, type Accessor, type JSX } from "solid-js";
import type { PresentedListerEntry, PresentedListerSection } from "../../../utils/listerPresentationHelpers";
import { createItemWindow } from "../../../utils/itemWindow";

export function TileSection(props: {
  class: string;
  section: PresentedListerSection;
  children: (item: PresentedListerEntry, index: Accessor<number>) => JSX.Element;
}) {
  const { entries, startIndex } = props.section;
  if (entries.length <= 128) {
    return <div class={props.class}><For each={entries}>{props.children}</For></div>;
  }
  let canvas!: HTMLDivElement;
  const range = createItemWindow(() => canvas, () => entries.length, startIndex);
  return (
    <div ref={canvas} class={props.class} data-windowed-tiles
      style={{ "padding-top": `${range().before}px`, "padding-bottom": `${range().after}px` }}>
      <For each={entries.slice(range().start, range().end)}>
        {(item, i) => props.children(item, () => range().start + i())}
      </For>
    </div>
  );
}
