import { JSX, Show } from "solid-js";
import type { PanelConfig, DockSide } from "../state/panelStore";

const dockOptions: Array<{ side: DockSide; icon: string; label: string }> = [
  { side: "left", icon: "west", label: "Dock left" },
  { side: "center", icon: "crop_square", label: "Dock center" },
  { side: "right", icon: "east", label: "Dock right" },
  { side: "bottom", icon: "south", label: "Dock bottom" },
];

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
            <div
              class="panel-dock-group"
              role="group"
              aria-label={`Dock ${props.panel.title}`}
            >
              {dockOptions.map((option) => (
                <button
                  class={`panel-dock-btn ${props.panel.dockSide === option.side ? "is-active" : ""}`}
                  onClick={() => props.onDockChange?.(option.side)}
                  title={option.label}
                  aria-label={option.label}
                >
                  <span class="material-symbols-outlined">{option.icon}</span>
                </button>
              ))}
            </div>
          </Show>
          <button
            class="panel-btn"
            onClick={props.onToggleCollapse}
            title={props.panel.collapsed ? "Expand" : "Collapse"}
            aria-label={
              props.panel.collapsed ? "Expand panel" : "Collapse panel"
            }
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
