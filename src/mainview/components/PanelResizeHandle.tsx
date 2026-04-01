import { JSX } from "solid-js";

type ResizeAxis = "x" | "y";

interface PanelResizeHandleProps {
  axis: ResizeAxis;
  onResize: (delta: number) => void;
}

export function PanelResizeHandle(props: PanelResizeHandleProps): JSX.Element {
  const handlePointerDown: JSX.EventHandlerUnion<HTMLDivElement, PointerEvent> = (event) => {
    event.preventDefault();
    const start = props.axis === "x" ? event.clientX : event.clientY;

    const onMove = (moveEvent: PointerEvent) => {
      const current = props.axis === "x" ? moveEvent.clientX : moveEvent.clientY;
      const delta = current - start;
      props.onResize(delta);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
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
