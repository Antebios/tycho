import { JSX, Show } from "solid-js";
import { ActivityBar } from "./ActivityBar";
import { Header } from "./Header";
import { Panel } from "./Panel";
import { PanelResizeHandle } from "./PanelResizeHandle";
import { StatusBar } from "./StatusBar";
import { panelStore } from "../state/panelStore";

function viewContent(view: string): JSX.Element {
  switch (view) {
    case "file-tree":
      return (
        <div class="panel-placeholder">
          <div class="panel-placeholder-text">
            File Tree - Stage 2 work to implement virtualized tree component
          </div>
        </div>
      );
    case "search":
      return (
        <div class="panel-placeholder">
          <div class="panel-placeholder-text">
            Search View - Find files and content across workspace
          </div>
        </div>
      );
    case "git":
      return (
        <div class="panel-placeholder">
          <div class="panel-placeholder-text">
            Git View - Track changes and manage version control
          </div>
        </div>
      );
    case "details":
      return (
        <div class="panel-placeholder">
          <div class="panel-placeholder-text">
            Details Pane - File properties and metadata
          </div>
        </div>
      );
    case "tasks":
      return (
        <div class="panel-placeholder">
          <div class="panel-placeholder-text">
            Terminal & Tasks - Run commands and background processes
          </div>
        </div>
      );
    default:
      return (
        <div class="panel-placeholder">
          <div class="panel-placeholder-text">
            Welcome to Tycho - MVP1 Stage 1 Shell Foundation
          </div>
        </div>
      );
  }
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
            {viewContent(left().activeView)}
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
          {viewContent(center().activeView)}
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
            {viewContent(right().activeView)}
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
            {viewContent(bottom().activeView)}
          </Panel>
        </div>
      </Show>

      <div class="grid-status">
        <StatusBar />
      </div>
    </main>
  );
}
