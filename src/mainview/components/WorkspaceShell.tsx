import { JSX, Show } from "solid-js";
import { ActivityBar } from "./ActivityBar";
import { Header } from "./Header";
import { Panel } from "./Panel";
import { PanelResizeHandle } from "./PanelResizeHandle";
import { StatusBar } from "./StatusBar";
import { panelStore } from "../state/panelStore";
import { viewRegistry } from "./views";
import type { ViewId } from "../state/panelStore";

function renderView(viewId: ViewId): JSX.Element {
  const ViewComponent = viewRegistry[viewId];
  return ViewComponent ? <ViewComponent /> : null;
}

function panelIdFromHeaderToggle(panel: "left" | "right" | "bottom") {
  if (panel === "left") return "left-sidebar";
  if (panel === "right") return "right-sidebar";
  return "bottom";
}

export function WorkspaceShell(): JSX.Element {
  const left = () => panelStore.state.panels["left-sidebar"];
  const center = () => panelStore.state.panels.center;
  const right = () => panelStore.state.panels["right-sidebar"];
  const bottom = () => panelStore.state.panels.bottom;

  const style = () => ({
    "--left-width": `${left().visible && !left().collapsed ? left().size : 0}px`,
    "--right-width": `${right().visible && !right().collapsed ? right().size : 0}px`,
    "--bottom-height": `${bottom().visible && !bottom().collapsed ? bottom().size : 0}px`,
  });

  return (
    <main class="workspace-shell" style={style()}>
      <Header
        onPanelToggle={(panel) =>
          panelStore.toggleCollapse(panelIdFromHeaderToggle(panel))
        }
      />

      <ActivityBar />

      <Show when={left().visible}>
        <div class="grid-left">
          <Panel
            panel={left()}
            onToggleCollapse={() => panelStore.toggleCollapse("left-sidebar")}
            onDockChange={(dockSide) =>
              panelStore.setDock("left-sidebar", dockSide)
            }
          >
            {renderView(left().activeView)}
          </Panel>
          <Show when={!left().collapsed}>
            <PanelResizeHandle
              axis="x"
              onResize={(delta) =>
                panelStore.setSize("left-sidebar", left().size + delta, false)
              }
              onResizeEnd={() =>
                panelStore.setSize("left-sidebar", left().size)
              }
            />
          </Show>
        </div>
      </Show>

      <div class="grid-center">
        <Panel
          panel={center()}
          onToggleCollapse={() => panelStore.toggleCollapse("center")}
        >
          {renderView(center().activeView)}
        </Panel>
      </div>

      <Show when={right().visible}>
        <div class="grid-right">
          <Show when={!right().collapsed}>
            <PanelResizeHandle
              axis="x"
              onResize={(delta) =>
                panelStore.setSize("right-sidebar", right().size - delta, false)
              }
              onResizeEnd={() =>
                panelStore.setSize("right-sidebar", right().size)
              }
            />
          </Show>
          <Panel
            panel={right()}
            onToggleCollapse={() => panelStore.toggleCollapse("right-sidebar")}
            onDockChange={(dockSide) =>
              panelStore.setDock("right-sidebar", dockSide)
            }
          >
            {renderView(right().activeView)}
          </Panel>
        </div>
      </Show>

      <Show when={bottom().visible}>
        <div class="grid-bottom">
          <Show when={!bottom().collapsed}>
            <PanelResizeHandle
              axis="y"
              onResize={(delta) =>
                panelStore.setSize("bottom", bottom().size - delta, false)
              }
              onResizeEnd={() => panelStore.setSize("bottom", bottom().size)}
            />
          </Show>
          <Panel
            panel={bottom()}
            onToggleCollapse={() => panelStore.toggleCollapse("bottom")}
          >
            {renderView(bottom().activeView)}
          </Panel>
        </div>
      </Show>

      <div class="grid-status">
        <StatusBar />
      </div>
    </main>
  );
}
