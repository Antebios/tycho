import { For, JSX, Show, createSignal, createMemo } from "solid-js";
import {
  panelStore,
  type ModuleId,
  type ModuleDock,
} from "../state/panelStore";
import { modulePanelId } from "../state/panelStoreHelpers";
import { dragState } from "../state/dragState";
import { settingsStore } from "../state/settingsStore";
import { settingsDialogState } from "../state/settingsDialogState";
import { activityHistoryStore } from "../state/activityHistoryStore";
import { ProfileSwitcher } from "./ProfileSwitcher";
import { ProductIcon } from "./ProductIcon";
import {
  ACTIVITY_BAR_MODULE_META,
  resolveActivityBarIcon,
  visibleActivityBarModules,
} from "../utils/activityBarConfigHelpers";

export function ActivityBar(): JSX.Element {
  const [contextMenu, setContextMenu] = createSignal<{
    moduleId: ModuleId;
    x: number;
    y: number;
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = createSignal(false);

  const visibleModules = createMemo(() =>
    visibleActivityBarModules(settingsStore.state.activityBarConfig),
  );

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
    dragState.start(moduleId, event);
  };

  const handleDragEnd = () => {
    dragState.end();
  };

  const renderModule = (moduleId: ModuleId) => {
    const meta = ACTIVITY_BAR_MODULE_META[moduleId];
    const icon = () =>
      resolveActivityBarIcon(settingsStore.state.activityBarConfig, moduleId);

    const isActive = () => {
      const dock = panelStore.state.moduleDock[moduleId];
      const panelId = modulePanelId(dock);
      return (
        panelStore.state.activeByDock[dock] === moduleId &&
        panelStore.state.panels[panelId].visible
      );
    };

    return (
      <button
        class={`activity-btn ${isActive() ? "is-active" : ""}`}
        classList={{
          "is-dragged": dragState.current() === moduleId,
        }}
        onClick={() => panelStore.toggleModule(moduleId)}
        onContextMenu={(e) => handleContextMenu(e, moduleId)}
        onDragStart={(e: DragEvent) => handleDragStart(moduleId, e)}
        onDragEnd={handleDragEnd}
        draggable
        title={meta.label}
        aria-label={meta.label}
      >
        <ProductIcon icon={icon()} />
        <Show when={moduleId === "history" && activityHistoryStore.unreadCount() > 0}>
          <span class="activity-btn-badge">
            {Math.min(activityHistoryStore.unreadCount(), 99)}
          </span>
        </Show>
      </button>
    );
  };

  return (
    <nav class="activity-bar" aria-label="Activity">
      <div class="activity-bar-section">
        <For each={visibleModules()}>{(moduleId) => renderModule(moduleId)}</For>
      </div>

      <div class="activity-bottom">
        <button
          class={`activity-btn${settingsOpen() ? " is-active" : ""}`}
          title="Settings"
          aria-label="Settings"
          aria-expanded={settingsOpen()}
          onClick={() => setSettingsOpen((v) => !v)}
        >
          <ProductIcon icon="settings-gear" />
        </button>

        <ProfileSwitcher />
      </div>

      <Show when={settingsOpen()}>
        <div
          class="context-menu-overlay"
          onClick={() => setSettingsOpen(false)}
          onContextMenu={(e) => e.preventDefault()}
        />
        <div class="context-menu settings-popover" style={{ left: "48px", bottom: "48px" }}>
          <div class="settings-popover-title">Pane display settings</div>
          <label class="settings-popover-item">
            <input
              type="checkbox"
              checked={settingsStore.state.showPathActionButtons}
              onChange={(e) =>
                settingsStore.setShowPathActionButtons(
                  (e.target as HTMLInputElement).checked,
                )
              }
            />
            Show "Copy Path" / "Edit Path" buttons
          </label>
          <label class="settings-popover-item">
            <input
              type="checkbox"
              checked={settingsStore.state.showSplitCloseButton}
              onChange={(e) =>
                settingsStore.setShowSplitCloseButton(
                  (e.target as HTMLInputElement).checked,
                )
              }
            />
            Show split-pane "✕ Close" button
          </label>
          <button
            class="settings-popover-more"
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              settingsDialogState.open();
            }}
          >
            More settings…
          </button>
        </div>
      </Show>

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
                  <ProductIcon icon="arrow-left" />
                </span>
                Move to Primary (Left)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("right")}
              >
                <span class="context-menu-icon">
                  <ProductIcon icon="arrow-right" />
                </span>
                Move to Secondary (Right)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("bottom")}
              >
                <span class="context-menu-icon">
                  <ProductIcon icon="arrow-down" />
                </span>
                Move to Bottom
              </button>
              <div class="context-menu-divider" />
              <button
                class="context-menu-item"
                onClick={() => {
                  settingsStore.moveActivityBarModule(menu().moduleId, "up");
                  closeContextMenu();
                }}
              >
                <span class="context-menu-icon">
                  <ProductIcon icon="arrow-up" />
                </span>
                Move Up in Activity Bar
              </button>
              <button
                class="context-menu-item"
                onClick={() => {
                  settingsStore.moveActivityBarModule(menu().moduleId, "down");
                  closeContextMenu();
                }}
              >
                <span class="context-menu-icon">
                  <ProductIcon icon="arrow-down" />
                </span>
                Move Down in Activity Bar
              </button>
              <button
                class="context-menu-item"
                onClick={() => {
                  settingsStore.toggleActivityBarModuleHidden(menu().moduleId);
                  closeContextMenu();
                }}
              >
                Hide from Activity Bar
              </button>
            </div>
          </>
        )}
      </Show>
    </nav>
  );
}

