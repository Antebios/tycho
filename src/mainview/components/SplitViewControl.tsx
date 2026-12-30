import type { JSX } from "solid-js";
import { explorerStore } from "../state/explorerStore";
import { paneStore } from "../state/paneStore";
import { ProductIcon } from "./ProductIcon";

export function SplitViewControl(): JSX.Element {
  const selectOrientation = (orientation: "single" | "vertical" | "horizontal") => {
    if (orientation === "single") {
      if (paneStore.state.orientation !== "single") paneStore.closeSplit();
      return;
    }
    if (orientation === "vertical") {
      if (paneStore.state.orientation !== orientation) {
        paneStore.splitVertical(explorerStore.state.selectedPath);
      }
      return;
    }
    if (paneStore.state.orientation !== orientation) {
      paneStore.splitHorizontal(explorerStore.state.selectedPath);
    }
  };

  return (
    <div class="main-toolbar-split-control" role="group" aria-label="Pane layout">
      <button
        type="button"
        class="main-toolbar-split-btn"
        classList={{ "is-active": paneStore.state.orientation === "single" }}
        aria-label="Single pane"
        aria-pressed={paneStore.state.orientation === "single"}
        title="Single pane"
        onClick={() => selectOrientation("single")}
      >
        <ProductIcon icon="layout" />
      </button>
      <button
        type="button"
        class="main-toolbar-split-btn"
        classList={{ "is-active": paneStore.state.orientation === "vertical" }}
        aria-label="Split vertically"
        aria-pressed={paneStore.state.orientation === "vertical"}
        title="Split vertically"
        onClick={() => selectOrientation("vertical")}
      >
        <ProductIcon icon="split-horizontal" />
      </button>
      <button
        type="button"
        class="main-toolbar-split-btn"
        classList={{ "is-active": paneStore.state.orientation === "horizontal" }}
        aria-label="Split horizontally"
        aria-pressed={paneStore.state.orientation === "horizontal"}
        title="Split horizontally"
        onClick={() => selectOrientation("horizontal")}
      >
        <ProductIcon icon="split-vertical" />
      </button>
    </div>
  );
}
