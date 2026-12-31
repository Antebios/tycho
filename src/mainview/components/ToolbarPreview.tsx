import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { editor } from "../state/toolbarEditorState";
import type { MainToolbarItem } from "../utils/mainToolbarConfigHelpers";
import { buttonDisplay, buttonTitle, limit, titles } from "../utils/toolbarLayout";
import { workspaceGroup } from "../utils/workspaceToolbarConfigHelpers";
import { unavailable } from "../utils/toolbarActions";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";

export function ToolbarPreview(props: { vertical: boolean; count: number }) {
  let strip!: HTMLDivElement;
  const [fit, setFit] = createSignal(Infinity);
  const items = () => editor.config().items;
  const labels = () =>
    editor.config().displayMode === "iconAndLabel" &&
    !(editor.surface() === "mainToolbar" && editor.current().mainToolbarPlacement === "titlebar");
  const selected = () => editor.selected()?.item;

  function measure() {
    const space = props.vertical ? strip.clientHeight : strip.clientWidth;
    const entries = Array.from(strip.children, (child) => {
      const face = child.firstElementChild ?? child;
      return (props.vertical ? face.clientHeight : face.clientWidth) + 4;
    });
    let used = 0;
    const count = entries.findIndex((size) => (used += size) > space - 36);
    setFit(count < 0 || entries.reduce((sum, size) => sum + size, 0) <= space ? entries.length : count);
  }
  onMount(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    onCleanup(() => observer.disconnect());
  });
  createEffect(() => {
    items();
    labels();
    props.vertical;
    const frame = requestAnimationFrame(measure);
    onCleanup(() => cancelAnimationFrame(frame));
  });

  function preview(item: MainToolbarItem, inMenu = false): JSX.Element {
    if (item.kind === "separator") return <span class="toolbar-preview-divider" />;
    const mode = () => buttonDisplay(item, labels(), !inMenu && props.vertical);
    const group = workspaceGroup(item);
    const reason = () =>
      !item.enabled ? "Disabled" : item.kind === "button" && !group ? unavailable(item.action) : undefined;
    const content = (
      <>
        <Show when={mode() !== "textOnly"}>
          <ToolbarIcon icon={item.icon} />
        </Show>
        <Show when={inMenu || mode() !== "iconOnly"}>{item.label}</Show>
        <Show when={group || item.kind === "menu"}>
          <ProductIcon icon="chevron-down" class="toolbar-preview-chevron" />
        </Show>
      </>
    );
    const title = () => (item.kind === "button" ? buttonTitle(item, reason()) : item.label);
    return item.kind === "menu" ? (
      <details classList={{ "is-disabled": !item.enabled }}>
        <summary title={title()} aria-label={item.label}>
          {content}
        </summary>
        <div class="toolbar-preview-menu">
          <For each={item.children}>{(child) => preview(child, true)}</For>
        </div>
      </details>
    ) : (
      <span classList={{ "is-disabled": Boolean(reason()) }} title={title()} aria-label={item.label}>
        {content}
      </span>
    );
  }

  return (
    <div
      class="settings-toolbar-preview toolbar-strip"
      role="group"
      aria-label={`${titles[editor.surface()]} draft preview`}
    >
      <div class="toolbar-preview-caption">
        <span>
          {editor.config().enabled ? "Preview" : "Hidden"} · {props.count}/{limit(editor.surface())}
        </span>
        <Show when={selected()} keyed>
          {(item) => <strong>{item.kind === "separator" ? "Separator" : item.label}</strong>}
        </Show>
      </div>
      <div class="toolbar-preview-track" classList={{ "is-vertical": props.vertical }}>
        <div ref={strip} class="toolbar-preview-items">
          <For each={items()}>
            {(item, index) => (
              <div
                class="toolbar-preview-entry"
                classList={{ "is-overflowed": index() >= fit(), "is-selected": selected()?.id === item.id }}
              >
                {preview(item)}
              </div>
            )}
          </For>
        </div>
        <Show when={items().length > fit()}>
          <details class="toolbar-preview-more">
            <summary aria-label="More preview items" title="More preview items">
              <ProductIcon icon="ellipsis" />
            </summary>
            <div class="toolbar-preview-menu">
              <For each={items().slice(fit())}>{(item) => preview(item, true)}</For>
            </div>
          </details>
        </Show>
      </div>
    </div>
  );
}
