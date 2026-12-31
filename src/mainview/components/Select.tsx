import { createEffect, createMemo, createSignal, For, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { moveHighlightIndex } from "../utils/dropdownMenuHelpers";
import { ProductIcon } from "./ProductIcon";
import type { ProductIconId } from "../utils/productIconIds";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  /** Compact toolbar trigger; the selected value remains available on hover and to assistive technology. */
  triggerIcon?: ProductIconId;
  /** Optional status between the selected label and the disclosure arrow. */
  suffix?: JSX.Element;
  /** Extra class applied to the trigger button, e.g. for width/layout. */
  class?: string;
  disabled?: boolean;
}

/**
 * App-owned replacement for the native `<select>` element.
 *
 * On Linux/WebKitGTK (e.g. Omarchy) the *open* option list of a native
 * `<select>` is rendered by the OS toolkit (GTK), not the webview, so our
 * dark theme's background/text colors are only partially honored there —
 * producing a washed-out, hard-to-read popup even though the closed control
 * and Windows/WebView2 both look correct. Rendering our own listbox popup
 * (same approach as `DropdownMenu`) keeps colors fully theme-controlled on
 * every platform.
 */
export function Select(props: SelectProps): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const [highlight, setHighlight] = createSignal<number | null>(null);
  const [listboxStyle, setListboxStyle] = createSignal<JSX.CSSProperties>({});
  let rootRef: HTMLDivElement | undefined;
  let triggerRef: HTMLButtonElement | undefined;
  let listboxRef: HTMLUListElement | undefined;

  const enabledIndexes = createMemo(() =>
    props.options
      .map((option, index) => (option.disabled ? -1 : index))
      .filter((index) => index !== -1),
  );

  const selectedIndex = createMemo(() =>
    props.options.findIndex((option) => option.value === props.value),
  );

  const selectedLabel = createMemo(() => {
    const index = selectedIndex();
    return index === -1 ? "" : props.options[index]?.label;
  });

  const moveHighlightAmongEnabled = (direction: 1 | -1) => {
    const enabled = enabledIndexes();
    if (enabled.length === 0) return;
    const current = highlight();
    const currentEnabledPos =
      current === null ? -1 : enabled.indexOf(current);
    const nextPos = moveHighlightIndex(
      enabled.length,
      currentEnabledPos === -1 ? null : currentEnabledPos,
      direction,
    );
    if (nextPos !== null) {
      setHighlight(enabled[nextPos]);
    }
  };

  const updateListboxPosition = () => {
    const rect = triggerRef?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom - 8;
    const above = rect.top - 8;
    const flip = below < 240 && above > below;
    const width = props.triggerIcon ? Math.min(180, window.innerWidth - 8) : rect.width;
    setListboxStyle({
      position: "fixed",
      top: flip ? "auto" : `${rect.bottom + 4}px`,
      bottom: flip ? `${window.innerHeight - rect.top + 4}px` : "auto",
      "max-height": `${Math.max(0,Math.min(240,flip ? above : below))}px`,
      left: `${props.triggerIcon ? Math.max(4, Math.min(rect.left, window.innerWidth - width - 4)) : rect.left}px`,
      right: "auto",
      width: `${width}px`,
    });
  };

  createEffect(()=>{
    const index = highlight();
    if (open() && index !== null) listboxRef?.children[index]?.scrollIntoView({block:"nearest"});
  });

  const openList = (initialHighlight?: number) => {
    if (props.disabled) return;
    const enabled = enabledIndexes();
    const fallback = enabled.length > 0 ? enabled[0] : null;
    const index = selectedIndex();
    setHighlight(
      initialHighlight ??
        (index !== -1 && !props.options[index]?.disabled ? index : fallback),
    );
      updateListboxPosition();
    setOpen(true);
  };

  const closeList = (focusTrigger = false) => {
    setOpen(false);
    if (focusTrigger) {
      triggerRef?.focus({ preventScroll: true });
    }
  };

  const commitHighlighted = () => {
    const index = highlight();
    if (index === null) return;
    const option = props.options[index];
    if (option && !option.disabled) {
      props.onChange(option.value);
    }
    closeList(true);
  };

  const handleTriggerKeyDown = (e: KeyboardEvent) => {
    if (props.disabled) return;
    if (!open()) {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Enter" ||
        e.key === " "
      ) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveHighlightAmongEnabled(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveHighlightAmongEnabled(-1);
    } else if (e.key === "Home") {
      e.preventDefault();
      const enabled = enabledIndexes();
      if (enabled.length > 0) setHighlight(enabled[0]);
    } else if (e.key === "End") {
      e.preventDefault();
      const enabled = enabledIndexes();
      if (enabled.length > 0) setHighlight(enabled[enabled.length - 1]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      commitHighlighted();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeList(true);
    } else if (e.key === "Tab") {
      closeList(false);
    }
  };

  onMount(() => {
    const handleWindowClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        open() &&
        rootRef &&
        !rootRef.contains(target) &&
        !listboxRef?.contains(target)
      ) {
        closeList(false);
      }
    };
    const handleViewportChange = () => {
      if (open()) updateListboxPosition();
    };
    window.addEventListener("click", handleWindowClick);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    onCleanup(() => {
      window.removeEventListener("click", handleWindowClick);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    });
  });

  return (
    <div class="app-select" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        class={`app-select-trigger ${props.class ?? ""}`}
        aria-haspopup="listbox"
        aria-expanded={open()}
        aria-label={props.ariaLabel}
        aria-description={props.triggerIcon ? selectedLabel() : undefined}
        title={props.triggerIcon ? `${props.ariaLabel}: ${selectedLabel()}` : undefined}
        disabled={props.disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (open()) {
            closeList(false);
          } else {
            openList();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        {props.triggerIcon
          ? <ProductIcon icon={props.triggerIcon} />
          : <span class="app-select-trigger-label">{selectedLabel()}</span>}
        {props.suffix}
        <ProductIcon icon="chevron-down" class="app-select-trigger-chevron" />
      </button>
      {open() && (
        <Portal>
          <ul
            ref={listboxRef}
            class="app-select-listbox"
            style={listboxStyle()}
            role="listbox"
            aria-label={props.ariaLabel}
            onClick={(e) => e.stopPropagation()}
          >
            <For each={props.options}>
              {(option, index) => (
                <li
                  role="option"
                  aria-selected={option.value === props.value}
                  aria-disabled={option.disabled}
                  class={`app-select-option ${
                    highlight() === index() ? "is-highlighted" : ""
                  } ${option.value === props.value ? "is-selected" : ""} ${
                    option.disabled ? "is-disabled" : ""
                  }`}
                  onMouseEnter={() => {
                    if (!option.disabled) setHighlight(index());
                  }}
                  onClick={(e) => {
                    if (option.disabled) return;
                    // Stop propagation synchronously (before closeList removes
                    // the listbox) so a parent <label> can't re-forward the
                    // click to the trigger and immediately reopen the popup.
                    e.stopPropagation();
                    e.preventDefault();
                    props.onChange(option.value);
                    closeList(true);
                  }}
                >
                  {option.label}
                </li>
              )}
            </For>
          </ul>
        </Portal>
      )}
    </div>
  );
}
