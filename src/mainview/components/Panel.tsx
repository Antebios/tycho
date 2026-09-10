import { JSX, Show } from "solid-js";
import type { PanelConfig, DockSide, ModuleId } from "../state/panelStore";
import { ProductIcon } from "./ProductIcon";
import type { ProductIconId } from "../utils/productIconIds";

type DockTarget = Exclude<DockSide, "center">;

const dockOptions: Array<{
  side: DockTarget;
  icon: ProductIconId;
  label: string;
}> = [
  { side: "left", icon: "layout-sidebar-left", label: "Dock left" },
  { side: "right", icon: "layout-sidebar-right", label: "Dock right" },
  { side: "bottom", icon: "layout-panel", label: "Dock bottom" },
];

interface PanelProps {
  panel: PanelConfig;
  onToggleCollapse?: () => void;
  onToggleVisible?: () => void;
  onDockChange?: (dockSide: DockTarget) => void;
  moduleId?: ModuleId;
  onHeaderContextMenu?: (event: MouseEvent, moduleId: ModuleId) => void;
  onHeaderDragStart?: (event: DragEvent, moduleId: ModuleId) => void;
  onHeaderDragEnd?: () => void;
  headerContent?: JSX.Element;
  /** Omits the header row entirely (e.g. the center panel's workspace toolbar owns that space instead). */
  hideHeader?: boolean;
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
      <Show when={!props.hideHeader}>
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
                  <ProductIcon icon={option.icon} />
                </button>
              ))}
            </div>
          </Show>
          <Show when={props.onToggleCollapse}>
            <button
              class="panel-btn"
              onClick={props.onToggleCollapse}
              title={props.panel.collapsed ? "Expand" : "Collapse"}
              aria-label={
                props.panel.collapsed ? "Expand panel" : "Collapse panel"
              }
            >
              <ProductIcon
                icon={props.panel.collapsed ? "chevron-down" : "chevron-up"}
              />
            </button>
          </Show>
        </div>
      </header>
      </Show>
      <Show when={!props.panel.collapsed}>
        <div class="panel-body">{props.children}</div>
      </Show>
    </section>
  );
}
