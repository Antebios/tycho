import { For, JSX, Show, createSignal } from "solid-js";
import {
  AiOutlineArrowLeft,
  AiOutlineArrowRight,
  AiOutlineArrowDown,
} from "solid-icons/ai";
import {
  panelStore,
  type ModuleId,
  type ModuleDock,
  type ViewId,
} from "../state/panelStore";

interface ActivityAction {
  id: ViewId;
  label: string;
  icon: string;
}

const actions: ActivityAction[] = [
  { id: "file-tree", label: "Explorer", icon: "folder_open" },
  { id: "search", label: "Search", icon: "search" },
  { id: "git", label: "Git", icon: "account_tree" },
  { id: "home", label: "Home", icon: "home" },
];

const bottomActions: ActivityAction[] = [
  { id: "details", label: "Details", icon: "info" },
  { id: "tasks", label: "Tasks", icon: "terminal" },
];

export function ActivityBar(): JSX.Element {
  const [contextMenu, setContextMenu] = createSignal<{
    moduleId: ModuleId;
    x: number;
    y: number;
  } | null>(null);
  const [draggedModule, setDraggedModule] = createSignal<ModuleId | null>(null);
  // Ghost position for drag preview (future drag-drop implementation)
  // const [ghostPos, setGhostPos] = createSignal({ x: 0, y: 0 });

  const handleContextMenu = (event: MouseEvent, moduleId: ModuleId) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      moduleId,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const moveModuleTo = (dock: ModuleDock) => {
    const menu = contextMenu();
    if (menu) {
      panelStore.moveModule(menu.moduleId, dock);
      setContextMenu(null);
    }
  };

  const closeContextMenu = () => setContextMenu(null);

  const handleDragStart = (moduleId: ModuleId, event: DragEvent) => {
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("moduleId", moduleId);
    }

    setDraggedModule(moduleId);
  };

  const handleDragEnd = () => {
    setDraggedModule(null);
  };

  const renderLauncher = (action: ActivityAction) => {
    const isModule = action.id !== "home";

    const isActive = () => {
      if (action.id === "home") {
        return panelStore.state.panels.center.activeView === "home";
      }

      const dock = panelStore.state.moduleDock[action.id as ModuleId];
      return panelStore.state.activeByDock[dock] === action.id;
    };

    const onClick = () => {
      if (action.id === "home") {
        panelStore.setActiveView("center", "home");
        return;
      }

      panelStore.toggleModule(action.id as ModuleId);
    };

    return (
      <button
        class={`activity-btn ${isActive() ? "is-active" : ""}`}
        classList={{
          "is-dragged": draggedModule() === action.id,
        }}
        onClick={onClick}
        onContextMenu={(e) =>
          isModule ? handleContextMenu(e, action.id as ModuleId) : undefined
        }
        onDragStart={
          isModule
            ? (e: DragEvent) => handleDragStart(action.id as ModuleId, e)
            : undefined
        }
        onDragEnd={handleDragEnd}
        draggable={isModule}
        title={action.label}
        aria-label={action.label}
      >
        <span class="material-symbols-outlined">{action.icon}</span>
      </button>
    );
  };

  return (
    <nav class="activity-bar" aria-label="Activity">
      <div class="activity-bar-section">
        <For each={actions}>{(action) => renderLauncher(action)}</For>
      </div>

      <div class="activity-bar-divider" />

      <div class="activity-bottom">
        <For each={bottomActions}>
          {(action) => renderLauncher(action)}
        </For>

        <div class="activity-bar-divider" />

        <button class="activity-btn" title="Settings" aria-label="Settings">
          <span class="material-symbols-outlined">settings</span>
        </button>

        <button class="activity-btn" title="Account" aria-label="Account">
          <span class="material-symbols-outlined">account_circle</span>
        </button>
      </div>

      <Show when={contextMenu()}>
        {(menu) => (
          <>
            <div
              class="context-menu-overlay"
              onClick={closeContextMenu}
              onContextMenu={(e) => e.preventDefault()}
            />
            <div
              class="context-menu"
              style={{
                left: `${menu().x}px`,
                top: `${menu().y}px`,
              }}
            >
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("left")}
              >
                <span class="context-menu-icon">
                  <AiOutlineArrowLeft size={16} />
                </span>
                Move to Primary (Left)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("right")}
              >
                <span class="context-menu-icon">
                  <AiOutlineArrowRight size={16} />
                </span>
                Move to Secondary (Right)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("bottom")}
              >
                <span class="context-menu-icon">
                  <AiOutlineArrowDown size={16} />
                </span>
                Move to Bottom
              </button>
            </div>
          </>
        )}
      </Show>
    </nav>
  );
}
