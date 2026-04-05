import { JSX, Show } from "solid-js";
import { ActivityBar } from "./ActivityBar";
import { Panel } from "./Panel";
import { PanelResizeHandle } from "./PanelResizeHandle";
import { StatusBar } from "./StatusBar";
import { panelStore } from "../state/panelStore";

function viewContent(view: string): JSX.Element {
  switch (view) {
    case "file-tree":
      return <p>Tree View placeholder. Stage 2 will provide tree implementation.</p>;
    case "search":
      return <p>Search View placeholder.</p>;
    case "git":
      return <p>Git View placeholder.</p>;
    case "details":
      return <p>Details Pane placeholder.</p>;
    case "tasks":
      return <p>Background tasks and terminal area placeholder.</p>;
    default:
      return <p>Workspace home placeholder.</p>;
  }
}

export function WorkspaceShell(): JSX.Element {
  const left = () => panelStore.state.panels["left-sidebar"];
  const center = () => panelStore.state.panels.center;
  const right = () => panelStore.state.panels["right-sidebar"];
  const bottom = () => panelStore.state.panels.bottom;

  const panelToggleClass = (collapsed: boolean) =>
    collapsed ? "topbar-btn is-active" : "topbar-btn";

  const style = () => ({
    "--left-width": `${left().visible && !left().collapsed ? left().size : 0}px`,
    "--right-width": `${right().visible && !right().collapsed ? right().size : 0}px`,
    "--bottom-height": `${bottom().visible && !bottom().collapsed ? bottom().size : 0}px`,
  });

  return (
    <main class="workspace-shell" style={style()}>
      <ActivityBar />

      <header class="grid-top" aria-label="Workbench panel toggles">
        <div class="topbar-group">
          <button
            class={panelToggleClass(left().collapsed)}
            onClick={() => panelStore.toggleCollapse("left-sidebar")}
          >
            Left Panel
          </button>
          <button
            class={panelToggleClass(right().collapsed)}
            onClick={() => panelStore.toggleCollapse("right-sidebar")}
          >
            Right Panel
          </button>
          <button
            class={panelToggleClass(bottom().collapsed)}
            onClick={() => panelStore.toggleCollapse("bottom")}
          >
            Bottom Panel
          </button>
        </div>
      </header>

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
                panelStore.setSize("left-sidebar", left().size + delta)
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
                panelStore.setSize("right-sidebar", right().size - delta)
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
                panelStore.setSize("bottom", bottom().size - delta)
              }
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
