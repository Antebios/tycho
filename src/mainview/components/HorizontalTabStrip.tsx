import {
  JSX,
  Show,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
} from "solid-js";
import { ProductIcon } from "./ProductIcon";

interface HorizontalTabStripProps {
  ariaLabel: string;
  activeKey?: string | null;
  class?: string;
  viewportClass?: string;
  children: JSX.Element;
  trailingContent?: JSX.Element;
}

const SCROLL_EPSILON = 1;

/**
 * App-owned horizontal tab overflow control. Native scrollbars stay hidden so
 * they cannot cover tab labels, while wheel/trackpad input and explicit arrow
 * buttons keep every tab reachable.
 */
export function HorizontalTabStrip(
  props: HorizontalTabStripProps,
): JSX.Element {
  let viewport: HTMLDivElement | undefined;
  let root: HTMLDivElement | undefined;
  const [canScrollBack, setCanScrollBack] = createSignal(false);
  const [canScrollForward, setCanScrollForward] = createSignal(false);

  // Width the tabs could use if the scroll buttons were hidden. Measuring
  // only the viewport would keep the buttons forever once they took space.
  const availableWidth = () => {
    if (!viewport) return 0;
    let width = viewport.clientWidth;
    root
      ?.querySelectorAll<HTMLElement>(":scope > .horizontal-tab-scroll-btn")
      .forEach((button) => {
        width += button.offsetWidth;
      });
    return width;
  };

  const updateScrollState = () => {
    if (!viewport) return;
    if (viewport.scrollWidth <= availableWidth() + SCROLL_EPSILON) {
      setCanScrollBack(false);
      setCanScrollForward(false);
      return;
    }
    const maxScrollLeft = Math.max(
      0,
      viewport.scrollWidth - viewport.clientWidth,
    );
    setCanScrollBack(viewport.scrollLeft > SCROLL_EPSILON);
    setCanScrollForward(viewport.scrollLeft < maxScrollLeft - SCROLL_EPSILON);
  };

  const scrollByPage = (direction: -1 | 1) => {
    if (!viewport) return;
    viewport.scrollBy({
      left: direction * Math.max(120, viewport.clientWidth * 0.7),
      behavior: "smooth",
    });
  };

  const handleWheel = (event: WheelEvent) => {
    if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return;

    // Side-scroll wheels and trackpads report deltaX. Conventional mouse
    // wheels report deltaY, which is useful as a fallback while hovering a
    // horizontal-only strip.
    const delta =
      Math.abs(event.deltaX) >= Math.abs(event.deltaY)
        ? event.deltaX
        : event.deltaY;
    if (delta === 0) return;

    event.preventDefault();
    viewport.scrollLeft += delta;
    updateScrollState();
  };

  onMount(() => {
    if (!viewport) return;

    const resizeObserver = new ResizeObserver(updateScrollState);
    const mutationObserver = new MutationObserver(updateScrollState);
    resizeObserver.observe(viewport);
    mutationObserver.observe(viewport, { childList: true, subtree: true });
    updateScrollState();

    onCleanup(() => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    });
  });

  createEffect(() => {
    void props.activeKey;
    queueMicrotask(() => {
      const activeTab = viewport?.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"]',
      );
      activeTab?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
      updateScrollState();
    });
  });

  const hasOverflow = () => canScrollBack() || canScrollForward();

  return (
    <div
      ref={root}
      class={`horizontal-tab-strip ${props.class ?? ""}`}
    >
      <Show when={hasOverflow()}>
        <button
          type="button"
          class="horizontal-tab-scroll-btn"
          aria-label={`Scroll ${props.ariaLabel} left`}
          title="Scroll tabs left"
          disabled={!canScrollBack()}
          onClick={() => scrollByPage(-1)}
        >
          <ProductIcon icon="chevron-left" />
        </button>
      </Show>
      <div
        ref={viewport}
        class={`horizontal-tab-viewport ${props.viewportClass ?? ""}`}
        role="tablist"
        aria-label={props.ariaLabel}
        onScroll={updateScrollState}
        onWheel={handleWheel}
      >
        {props.children}
      </div>
      <Show when={hasOverflow()}>
        <button
          type="button"
          class="horizontal-tab-scroll-btn"
          aria-label={`Scroll ${props.ariaLabel} right`}
          title="Scroll tabs right"
          disabled={!canScrollForward()}
          onClick={() => scrollByPage(1)}
        >
          <ProductIcon icon="chevron-right" />
        </button>
      </Show>
      {props.trailingContent}
    </div>
  );
}
