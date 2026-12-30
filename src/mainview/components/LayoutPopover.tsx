import { onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { WorkspaceDisplayToolbar } from "./WorkspaceDisplayToolbar";

interface LayoutPopoverProps {
  onClose: (restoreFocus?: boolean) => void;
}

export function LayoutPopover(props: LayoutPopoverProps): JSX.Element {
  let rootRef: HTMLDivElement | undefined;

  onMount(() => {
    rootRef?.querySelector<HTMLButtonElement>("button")?.focus({
      preventScroll: true,
    });
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (
        !rootRef?.contains(target) &&
        !target.closest(".app-select-listbox")
      ) {
        props.onClose(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        props.onClose(true);
      }
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    onCleanup(() => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    });
  });

  return (
    <div
      ref={rootRef}
      class="layout-popover"
      role="dialog"
      aria-label="Layout"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <h2 class="layout-popover-title">Layout</h2>
      <WorkspaceDisplayToolbar presentation="popover" />
    </div>
  );
}
