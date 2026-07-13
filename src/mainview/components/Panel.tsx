import { JSX, Show } from "solid-js";
import type { PanelConfig, DockSide, ModuleId } from "../state/panelStore";

type DockTarget = Exclude<DockSide, "center">;

const dockOptions: Array<{ side: DockTarget; icon: string; label: string }> = [
  { side: "left", icon: "west", label: "Dock left" },
  { side: "right", icon: "east", label: "Dock right" },
  { side: "bottom", icon: "south", label: "Dock bottom" },
];

interface PanelProps {
  panel: PanelConfig;
  onToggleCollapse: () => void;
  onToggleVisible?: () => void;
  onDockChange?: (dockSide: DockTarget) => void;
  moduleId?: ModuleId;
  onHeaderContextMenu?: (event: MouseEvent, moduleId: ModuleId) => void;
  onHeaderDragStart?: (event: DragEvent, moduleId: ModuleId) => void;
  onHeaderDragEnd?: () => void;
  headerContent?: JSX.Element;
  children: JSX.Element;
}

export function Panel(props: PanelProps): JSX.Element {
  const handleHeaderContextMenu = (event: MouseEvent) => {
    if (props.moduleId && props.onHeaderContextMenu) {
      props.onHeaderContextMenu(event, props.moduleId);
    }
  };

  const isHeaderDraggable = () =>
    Boolean(props.moduleId && props.onHeaderDragStart && !props.headerContent);

  const handleHeaderDragStart = (event: DragEvent) => {
    if (props.moduleId && props.onHeaderDragStart) {
      props.onHeaderDragStart(event, props.moduleId);
    }
  };

  return (
    <section
      class={`panel panel-${props.panel.id} ${props.panel.collapsed ? "is-collapsed" : ""}`}
    >
      <header class="panel-header" onContextMenu={handleHeaderContextMenu}>
        <div
          class="panel-title-wrap"
          classList={{ "is-draggable": isHeaderDraggable() }}
          draggable={isHeaderDraggable()}
          onDragStart={handleHeaderDragStart}
          onDragEnd={props.onHeaderDragEnd}
          title={
            isHeaderDraggable()
              ? `Drag to move ${props.panel.title} to another dock`
              : undefined
          }
        >
          <Show
            when={props.headerContent}
            fallback={
              <>
                <h2 class="panel-title">{props.panel.title}</h2>
              </>
            }
          >
            {props.headerContent}
          </Show>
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
