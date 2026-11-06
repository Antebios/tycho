import {
  For,
  JSX,
  Show,
  createEffect,
  createSignal,
  on,
  onCleanup,
  onMount,
} from "solid-js";
import { Portal } from "solid-js/web";
import { ProductIcon } from "./ProductIcon";
import { settingsStore } from "../state/settingsStore";
import type { ModuleId } from "../state/panelStore";
import { resolveActivityBarIcon } from "../utils/activityBarConfigHelpers";
import { computeDockTabOverflow } from "../utils/dockTabOverflow";
import type { DockTabLabels } from "../utils/settingsStoreHelpers";

interface DockTabStripProps {
  ariaLabel: string;
  modules: readonly ModuleId[];
  activeModule: ModuleId | null | undefined;
  labels: DockTabLabels;
  titles: Record<ModuleId, string>;
  class?: string;
  onSelect: (moduleId: ModuleId) => void;
  onContextMenu: (event: MouseEvent, moduleId: ModuleId) => void;
  onDragStart: (event: DragEvent, moduleId: ModuleId) => void;
  onDragEnd: () => void;
}

// Used until the More button has rendered once and can be measured.
const FALLBACK_MORE_WIDTH = 32;
const MENU_MARGIN = 4;
const MIN_MENU_SPACE_BELOW = 160;

/**
 * Fixed position for the More menu, right-aligned under its button. The menu
 * renders in a portal so a narrow dock cannot clip it; it opens upward when
 * there is too little room below (for example, a Panel near the bottom).
 */
function moreMenuPosition(anchor: HTMLElement): JSX.CSSProperties {
  const bounds = anchor.getBoundingClientRect();
  const right = Math.max(MENU_MARGIN, window.innerWidth - bounds.right);
  const spaceBelow = window.innerHeight - bounds.bottom - MENU_MARGIN;
  const spaceAbove = bounds.top - MENU_MARGIN;
  const openUp = spaceBelow < MIN_MENU_SPACE_BELOW && spaceAbove > spaceBelow;
  return {
    right: `${right}px`,
    ...(openUp
      ? { bottom: `${window.innerHeight - bounds.top + 2}px` }
      : { top: `${bounds.bottom + 2}px` }),
    "max-height": `${Math.max(0, openUp ? spaceAbove : spaceBelow)}px`,
    "max-width": `${window.innerWidth - 2 * MENU_MARGIN}px`,
  };
}

function DockTabIcon(props: { moduleId: ModuleId }): JSX.Element {
  return (
    <ProductIcon
      icon={resolveActivityBarIcon(
        settingsStore.state.activityBarConfig,
        props.moduleId,
      )}
    />
  );
}

/**
 * Module tabs for the Secondary side bar and Panel headers. Tabs that do not
 * fit move to a "More" dropdown, as in VS Code. In Automatic label mode the
 * strip first switches to icons (`data-compact`) before overflowing.
 */
export function DockTabStrip(props: DockTabStripProps): JSX.Element {
  let root: HTMLDivElement | undefined;
  let viewport: HTMLDivElement | undefined;
  let moreButton: HTMLButtonElement | undefined;
  const [compact, setCompact] = createSignal(false);
  const [overflowed, setOverflowed] = createSignal<ModuleId[]>([]);
  const [menuOpen, setMenuOpen] = createSignal(false);
  const [menuStyle, setMenuStyle] = createSignal<JSX.CSSProperties>({});
  // Width the named tabs needed when the strip compacted; expanding again
  // only once that fits avoids flipping back and forth at the boundary.
  let expandedWidth = 0;

  const tabWidths = () =>
    Array.from(
      viewport?.querySelectorAll<HTMLElement>(":scope > [data-dock-tab]") ?? [],
    ).map((tab) => tab.offsetWidth);

  const sameModules = (a: readonly ModuleId[], b: readonly ModuleId[]) =>
    a.length === b.length && a.every((id, index) => id === b[index]);

  const layout = () => {
    if (!root || !viewport) return;
    const available = root.clientWidth;

    if (props.labels === "auto") {
      if (!compact()) {
        const textWidth = tabWidths().reduce((sum, width) => sum + width, 0);
        if (textWidth > available) {
          expandedWidth = textWidth;
          setCompact(true);
        }
      } else if (available >= expandedWidth) {
        setCompact(false);
      }
    } else if (compact()) {
      setCompact(false);
    }

    const modules = props.modules;
    const hidden = computeDockTabOverflow(
      tabWidths(),
      available,
      moreButton?.offsetWidth || FALLBACK_MORE_WIDTH,
      props.activeModule ? modules.indexOf(props.activeModule) : -1,
    ).map((index) => modules[index]);
    if (!sameModules(hidden, overflowed())) setOverflowed(hidden);
    if (hidden.length === 0 && menuOpen()) setMenuOpen(false);
  };

  // A changed tab set or label style invalidates the remembered width.
  const relayoutFromScratch = () => {
    if (compact()) setCompact(false);
    layout();
  };

  onMount(() => {
    if (!root || !viewport) return;
    const resizeObserver = new ResizeObserver(layout);
    // Icon themes can swap a tab's SVG, which changes its width.
    const mutationObserver = new MutationObserver(layout);
    resizeObserver.observe(root);
    mutationObserver.observe(viewport, { childList: true, subtree: true });
    // The menu's fixed position is computed on open, so close it on resize.
    const closeOnResize = () => {
      if (menuOpen()) setMenuOpen(false);
    };
    window.addEventListener("resize", closeOnResize);
    onCleanup(() => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", closeOnResize);
    });
  });

  createEffect(
    on(
      () => [props.modules.join("|"), props.labels],
      () => queueMicrotask(relayoutFromScratch),
    ),
  );
  createEffect(on(() => props.activeModule, () => queueMicrotask(layout)));

  const isOverflowed = (moduleId: ModuleId) => overflowed().includes(moduleId);

  const closeMenu = (focusButton = false) => {
    setMenuOpen(false);
    if (focusButton) moreButton?.focus();
  };

  const handleMenuKeyDown = (event: KeyboardEvent) => {
    const items = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(
        '[role="menuitem"]',
      ),
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      items[event.key === "Home" ? 0 : items.length - 1]?.focus();
    }
  };

  return (
    <div
      ref={root}
      class={`dock-tab-strip bottom-tabs in-header dock-tabs-labels-${props.labels} ${props.class ?? ""}`}
      data-compact={compact() ? "" : undefined}
    >
      <div
        ref={viewport}
        class="dock-tab-viewport"
        role="tablist"
        aria-label={props.ariaLabel}
      >
        <For each={props.modules}>
          {(moduleId) => (
            <button
              class="bottom-tab"
              classList={{
                "is-active": props.activeModule === moduleId,
                "is-overflowed": isOverflowed(moduleId),
              }}
              data-dock-tab={moduleId}
              role="tab"
              aria-selected={props.activeModule === moduleId}
              aria-hidden={isOverflowed(moduleId) ? "true" : undefined}
              tabIndex={isOverflowed(moduleId) ? -1 : undefined}
              draggable
              title={`${props.titles[moduleId]} — drag to move to another dock`}
              aria-label={props.titles[moduleId]}
              onClick={() => props.onSelect(moduleId)}
              onContextMenu={(e) => props.onContextMenu(e, moduleId)}
              onDragStart={(e) => props.onDragStart(e, moduleId)}
              onDragEnd={() => props.onDragEnd()}
            >
              <span class="dock-tab-icon" aria-hidden="true">
                <DockTabIcon moduleId={moduleId} />
              </span>
              <span class="dock-tab-label">{props.titles[moduleId]}</span>
            </button>
          )}
        </For>
      </div>
      <Show when={overflowed().length > 0}>
        <div class="dock-tabs-more">
          <button
            ref={moreButton}
            type="button"
            class="bottom-tab dock-tabs-more-btn"
            title={`More ${props.ariaLabel.toLowerCase()}`}
            aria-label={`More ${props.ariaLabel.toLowerCase()}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen()}
            onClick={(e) => {
              e.stopPropagation();
              if (!menuOpen() && moreButton) {
                setMenuStyle(moreMenuPosition(moreButton));
              }
              setMenuOpen((open) => !open);
            }}
          >
            <ProductIcon icon="ellipsis" />
          </button>
          <Show when={menuOpen()}>
            <Portal>
              <div
                class="context-menu-overlay"
                onClick={() => closeMenu()}
                onContextMenu={(e) => {
                  e.preventDefault();
                  closeMenu();
                }}
              />
              <div
                class="dock-tabs-more-menu"
                style={menuStyle()}
                role="menu"
                aria-label={`More ${props.ariaLabel.toLowerCase()}`}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={handleMenuKeyDown}
                ref={(menu) =>
                  queueMicrotask(() =>
                    menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus(),
                  )
                }
              >
                <For each={overflowed()}>
                  {(moduleId) => (
                    <button
                      type="button"
                      class="dock-tabs-more-item"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        props.onSelect(moduleId);
                      }}
                      onContextMenu={(e) => {
                        closeMenu();
                        props.onContextMenu(e, moduleId);
                      }}
                    >
                      <span class="dock-tabs-more-icon" aria-hidden="true">
                        <DockTabIcon moduleId={moduleId} />
                      </span>
                      {props.titles[moduleId]}
                    </button>
                  )}
                </For>
              </div>
            </Portal>
          </Show>
        </div>
      </Show>
    </div>
  );
}
