import { JSX } from "solid-js";

type ResizeAxis = "x" | "y";

interface PanelResizeHandleProps {
  axis: ResizeAxis;
  onResize: (delta: number) => void;
  onResizeEnd?: () => void;
}

export function PanelResizeHandle(props: PanelResizeHandleProps): JSX.Element {
  const handlePointerDown: JSX.EventHandlerUnion<
    HTMLDivElement,
    PointerEvent
  > = (event) => {
    event.preventDefault();
    let last = props.axis === "x" ? event.clientX : event.clientY;

    const onMove = (moveEvent: PointerEvent) => {
      const current =
        props.axis === "x" ? moveEvent.clientX : moveEvent.clientY;
      const delta = current - last;
      if (delta === 0) {
        return;
      }

      last = current;
      props.onResize(delta);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      props.onResizeEnd?.();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      class={`panel-resize-handle ${props.axis === "x" ? "axis-x" : "axis-y"}`}
      onPointerDown={handlePointerDown}
      role="separator"
      aria-orientation={props.axis === "x" ? "vertical" : "horizontal"}
    />
  );
}
