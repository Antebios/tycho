import {
  For,
  Show,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  type JSX,
} from "solid-js";
import { Portal } from "solid-js/web";
import {
  CODICON_PRODUCT_ICON_IDS,
  TYCHO_PRODUCT_ICON_IDS,
  type ProductIconId,
} from "../utils/productIconIds";
import { ProductIcon } from "./ProductIcon";

const PRODUCT_ICON_IDS: readonly ProductIconId[] = [
  ...CODICON_PRODUCT_ICON_IDS,
  ...TYCHO_PRODUCT_ICON_IDS,
];

export function ProductIconPicker(props: {
  value: ProductIconId | null;
  onChange: (value: ProductIconId | null) => void;
}): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [position, setPosition] = createSignal({ left: 8, top: 8, width: 420 });
  let triggerRef: HTMLButtonElement | undefined;
  let searchRef: HTMLInputElement | undefined;
  let popoverRef: HTMLDivElement | undefined;

  const filteredIcons = createMemo(() => {
    const normalized = query().trim().toLocaleLowerCase();
    return normalized
      ? PRODUCT_ICON_IDS.filter((id) => id.toLocaleLowerCase().includes(normalized))
      : PRODUCT_ICON_IDS;
  });

  const close = (restoreFocus = false) => {
    setOpen(false);
    setQuery("");
    if (restoreFocus) triggerRef?.focus({ preventScroll: true });
  };

  const showPicker = () => {
    const bounds = triggerRef?.getBoundingClientRect();
    if (bounds) {
      const width = Math.min(440, window.innerWidth - 16);
      const left = Math.min(
        Math.max(8, bounds.left),
        Math.max(8, window.innerWidth - width - 8),
      );
      const estimatedHeight = 360;
      const below = bounds.bottom + 6;
      const top = below + estimatedHeight <= window.innerHeight
        ? below
        : Math.max(8, bounds.top - estimatedHeight - 6);
      setPosition({ left, top, width });
    }
    setOpen(true);
    queueMicrotask(() => searchRef?.focus({ preventScroll: true }));
  };

  onMount(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!open() || popoverRef?.contains(target) || triggerRef?.contains(target)) return;
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (open() && event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown, true);
    onCleanup(() => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown, true);
    });
  });

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        class="settings-product-icon-trigger"
        aria-label="Choose product icon"
        aria-haspopup="dialog"
        aria-expanded={open()}
        onClick={() => open() ? close() : showPicker()}
      >
        <Show when={props.value} fallback={<ProductIcon icon="circle-slash" />}>
          {(icon) => <ProductIcon icon={icon()} />}
        </Show>
        <span>{props.value ?? "No icon"}</span>
        <ProductIcon icon="chevron-down" />
      </button>
      <Show when={open()}>
        <Portal>
          <div
            ref={popoverRef}
            class="settings-product-icon-popover"
            role="dialog"
            aria-label="Choose product icon"
            style={{
              left: `${position().left}px`,
              top: `${position().top}px`,
              width: `${position().width}px`,
            }}
          >
            <input
              ref={searchRef}
              class="settings-product-icon-search"
              type="search"
              aria-label="Search product icons"
              placeholder="Search icons"
              value={query()}
              onInput={(event) => setQuery(event.currentTarget.value)}
            />
            <div class="settings-product-icon-grid" aria-label="Product icons">
              <Show
                when={filteredIcons().length > 0}
                fallback={<p class="settings-product-icon-empty">No matching icons</p>}
              >
                <For each={filteredIcons()}>
                  {(icon) => (
                    <button
                      type="button"
                      class={`settings-product-icon-option${props.value === icon ? " is-selected" : ""}`}
                      aria-label={icon}
                      title={icon}
                      aria-pressed={props.value === icon}
                      onClick={() => {
                        props.onChange(icon);
                        close(true);
                      }}
                    >
                      <ProductIcon icon={icon} />
                    </button>
                  )}
                </For>
              </Show>
            </div>
            <button
              type="button"
              class="settings-product-icon-clear"
              onClick={() => {
                props.onChange(null);
                close(true);
              }}
            >
              <ProductIcon icon="circle-slash" />
              No icon
            </button>
          </div>
        </Portal>
      </Show>
    </>
  );
}