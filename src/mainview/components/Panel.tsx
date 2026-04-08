import { JSX, Show } from "solid-js";
import type { PanelConfig, DockSide } from "../state/panelStore";

interface PanelProps {
  panel: PanelConfig;
  onToggleCollapse: () => void;
  onToggleVisible?: () => void;
  onDockChange?: (dockSide: DockSide) => void;
  children: JSX.Element;
}

export function Panel(props: PanelProps): JSX.Element {
  return (
    <section
      class={`panel panel-${props.panel.id} ${props.panel.collapsed ? "is-collapsed" : ""}`}
    >
      <header class="panel-header">
        <div class="panel-title-wrap">
          <h2 class="panel-title">{props.panel.title}</h2>
          <span class="panel-view-pill">{props.panel.activeView}</span>
        </div>
        <div class="panel-controls">
          <Show when={props.onDockChange}>
            <select
              class="panel-dock-select"
              value={props.panel.dockSide}
              onChange={(event) =>
                props.onDockChange?.(event.currentTarget.value as DockSide)
              }
              aria-label={`Dock ${props.panel.title}`}
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
              <option value="bottom">Bottom</option>
            </select>
          </Show>
          <button
            class="panel-btn"
            onClick={props.onToggleCollapse}
            title={props.panel.collapsed ? "Expand" : "Collapse"}
            aria-label={props.panel.collapsed ? "Expand panel" : "Collapse panel"}
          >
            <span class="material-symbols-outlined">
              {props.panel.collapsed ? "unfold_more" : "unfold_less"}
            </span>
          </button>
        </div>
      </header>
      <Show when={!props.panel.collapsed}>
        <div class="panel-body">{props.children}</div>
      </Show>
    </section>
  );
}
