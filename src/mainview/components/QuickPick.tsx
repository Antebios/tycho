import { For, Show, createEffect, createMemo, createSignal, on } from "solid-js";
import type { JSX } from "solid-js";
import { quickPickState, type QuickPickItem, type QuickPickRequest } from "../state/quickPickState";

/**
 * A filterable list overlay for choosing one item, such as a color theme
 * (Alpha UX R21). Arrow keys and filtering preview the highlighted item, Enter
 * or a click accepts it, and Escape or an outside click cancels.
 */
export function QuickPick(): JSX.Element {
  return (
    <Show when={quickPickState.request()} keyed>
      {(request) => <QuickPickOverlay request={request} />}
    </Show>
  );
}

function QuickPickOverlay(props: { request: QuickPickRequest }): JSX.Element {
  const returnFocus = document.activeElement as HTMLElement | null;
  let inputRef: HTMLInputElement | undefined;
  let resultsRef: HTMLDivElement | undefined;
  const [query, setQuery] = createSignal("");
  const filtered = createMemo((): QuickPickItem[] => {
    const needle = query().trim().toLowerCase();
    if (!needle) return props.request.items;
    return props.request.items.filter((item) =>
      `${item.label} ${item.detail ?? ""}`.toLowerCase().includes(needle),
    );
  });
  const initialIndex = Math.max(
    0,
    props.request.items.findIndex((item) => item.id === props.request.activeId),
  );
  const [highlight, setHighlight] = createSignal(initialIndex);
  const highlighted = () => filtered()[highlight()] ?? null;

  const finish = (outcome: "accept" | "cancel") => {
    const item = highlighted();
    quickPickState.close();
    if (outcome === "accept" && item) props.request.onAccept(item.id);
    else props.request.onCancel();
    if (returnFocus?.isConnected) returnFocus.focus();
  };

  const preview = () => {
    const item = highlighted();
    if (item) props.request.onPreview?.(item.id);
  };

  createEffect(on(query, () => {
    setHighlight(0);
    preview();
  }, { defer: true }));

  const move = (index: number) => {
    const count = filtered().length;
    if (count === 0) return;
    setHighlight(((index % count) + count) % count);
    preview();
    queueMicrotask(() =>
      resultsRef?.querySelector(".is-highlighted")?.scrollIntoView({ block: "nearest" }),
    );
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    switch (event.key) {
      case "ArrowDown":
        move(highlight() + 1);
        break;
      case "ArrowUp":
        move(highlight() - 1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(filtered().length - 1);
        break;
      case "Enter":
        finish("accept");
        break;
      case "Escape":
        finish("cancel");
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div class="command-palette-overlay" onClick={() => finish("cancel")}>
      <div
        class="command-palette quick-pick"
        role="dialog"
        aria-modal="true"
        aria-label={props.request.title}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div class="command-palette-header">
          <input
            ref={(element) => {
              inputRef = element;
              queueMicrotask(() => {
                inputRef?.focus();
                resultsRef?.querySelector(".is-highlighted")?.scrollIntoView({ block: "nearest" });
              });
            }}
            type="text"
            class="command-palette-input"
            role="combobox"
            aria-label={props.request.title}
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls="quick-pick-results"
            aria-activedescendant={highlighted() ? `quick-pick-option-${highlight()}` : undefined}
            placeholder={props.request.title}
            value={query()}
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </div>
        <div
          ref={resultsRef}
          id="quick-pick-results"
          class="command-palette-results"
          role="listbox"
          aria-label={props.request.title}
        >
          <For each={filtered()} fallback={<div class="command-palette-empty">No matches</div>}>
            {(item, index) => (
              <button
                id={`quick-pick-option-${index()}`}
                type="button"
                class={`command-palette-item ${highlight() === index() ? "is-highlighted" : ""}`}
                role="option"
                aria-selected={highlight() === index()}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setHighlight(index());
                  finish("accept");
                }}
              >
                <span class="command-palette-item-label">
                  {item.label}
                  <Show when={item.id === props.request.activeId}>
                    <span class="quick-pick-current"> (current)</span>
                  </Show>
                </span>
                <Show when={item.detail}>
                  <span class="command-palette-item-key">{item.detail}</span>
                </Show>
              </button>
            )}
          </For>
        </div>
      </div>
    </div>
  );
}
