import {
  For,
  Show,
  createEffect,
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
import { FULL_ICON_SETS_BY_THEME, loadFullIconSet } from "../iconThemes/fullIconSets";
import { encodeRawIconId, parseRawIconId } from "../utils/rawIconId";
import { iconThemeStore } from "../state/iconThemeStore";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";

const PRODUCT_ICON_IDS: readonly ProductIconId[] = [
  ...CODICON_PRODUCT_ICON_IDS,
  ...TYCHO_PRODUCT_ICON_IDS,
];

/** Search/display label for an icon id, stripped of its `raw.<setId>.` wrapper. */
function iconLabel(icon: string): string {
  return parseRawIconId(icon)?.name ?? icon;
}

export function ProductIconPicker(props: {
  value: string | null;
  onChange: (value: string | null) => void;
  /**
   * Offers a "Show all icons" toggle that lists every icon in the active
   * theme's underlying font(s), not just the curated set Tycho's own chrome
   * uses. Only meaningful where the stored value is a free user choice
   * (toolbar buttons), not one of Tycho's own fixed UI icon slots.
   */
  allowRawIcons?: boolean;
}): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [position, setPosition] = createSignal({ left: 8, top: 8, width: 420 });
  const [showAllIcons, setShowAllIcons] = createSignal(false);
  const [rawIconIds, setRawIconIds] = createSignal<string[]>([]);
  const [loadingAll, setLoadingAll] = createSignal(false);
  let triggerRef: HTMLButtonElement | undefined;
  let searchRef: HTMLInputElement | undefined;
  let popoverRef: HTMLDivElement | undefined;

  const fullSetIds = createMemo(
    () => FULL_ICON_SETS_BY_THEME[iconThemeStore.state.productThemeId] ?? [],
  );

  createEffect(() => {
    if (!props.allowRawIcons || !showAllIcons() || fullSetIds().length === 0) {
      setRawIconIds([]);
      return;
    }
    const requestedSetIds = [...fullSetIds()];
    let active = true;
    onCleanup(() => {
      active = false;
    });
    setLoadingAll(true);
    void Promise.all(requestedSetIds.map((setId) => loadFullIconSet(setId)))
      .then((results) => {
        if (!active) return;
        const ids = results.flatMap((names, index) =>
          names.map((name) => encodeRawIconId(requestedSetIds[index], name)),
        );
        setRawIconIds(ids);
      })
      .catch(() => {
        if (active) setRawIconIds([]);
      })
      .finally(() => {
        if (active) setLoadingAll(false);
      });
  });

  const availableIcons = createMemo((): readonly string[] =>
    props.allowRawIcons && showAllIcons()
      ? [...rawIconIds(), ...TYCHO_PRODUCT_ICON_IDS]
      : PRODUCT_ICON_IDS,
  );

  const filteredIcons = createMemo(() => {
    const normalized = query().trim().toLocaleLowerCase();
    return normalized
      ? availableIcons().filter((id) => iconLabel(id).toLocaleLowerCase().includes(normalized))
      : availableIcons();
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
          {(icon) => <ToolbarIcon icon={icon()} />}
        </Show>
        <span>{props.value ? iconLabel(props.value) : "No icon"}</span>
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
            <div class="settings-product-icon-header">
              <div class="settings-product-icon-search-row">
                <input
                  ref={searchRef}
                  class="settings-product-icon-search"
                  type="search"
                  aria-label="Search product icons"
                  placeholder="Search icons"
                  value={query()}
                  onInput={(event) => setQuery(event.currentTarget.value)}
                />
                <ContextualHelpButton
                  topicId="commands-and-menus"
                  label="Open Product Icon help"
                />
              </div>
              <Show when={props.allowRawIcons && fullSetIds().length > 0}>
                <label class="settings-product-icon-show-all">
                  <input
                    type="checkbox"
                    checked={showAllIcons()}
                    onChange={(event) => setShowAllIcons(event.currentTarget.checked)}
                  />
                  Show all icons
                  <Show when={loadingAll()}> (loading…)</Show>
                </label>
              </Show>
            </div>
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
                      aria-label={iconLabel(icon)}
                      title={iconLabel(icon)}
                      aria-pressed={props.value === icon}
                      onClick={() => {
                        props.onChange(icon);
                        close(true);
                      }}
                    >
                      <ToolbarIcon icon={icon} />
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