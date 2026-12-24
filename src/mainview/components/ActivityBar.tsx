import { For, JSX, Show, createSignal, createMemo } from "solid-js";
import {
  panelStore,
  type ModuleId,
  type ModuleDock,
} from "../state/panelStore";
import { dragState } from "../state/dragState";
import { settingsStore } from "../state/settingsStore";
import { activityHistoryStore } from "../state/activityHistoryStore";
import { manageAttention } from "../state/manageAttention";
import { ManageMenu } from "./ManageMenu";
import { ProfileSwitcher } from "./ProfileSwitcher";
import { ProductIcon } from "./ProductIcon";
import { fullComparison } from "../state/fileComparisonStore";
import { compareCraftWorkspace as desktop } from "../state/compareCraftWorkspace";
import {
  ACTIVITY_BAR_MODULE_META,
  groupActivityBarModules,
  resolveActivityBarIcon,
  visibleActivityBarModules,
} from "../utils/activityBarConfigHelpers";

export function ActivityBar(): JSX.Element {
  const [contextMenu, setContextMenu] = createSignal<{
    moduleId: ModuleId;
    x: number;
    y: number;
  } | null>(null);
  const [manageMenu, setManageMenu] = createSignal<{
    focusFirstItem: boolean;
  } | null>(null);
  let manageButtonRef: HTMLButtonElement | undefined;
  // Needs-action reasons for the gear's dot; the Manage menu explains each one.
  const attentionText = createMemo(() => Object.values(manageAttention()).join(" "));

  const visibleModules = createMemo(() =>
    visibleActivityBarModules(settingsStore.state.activityBarConfig),
  );
  const dockGroups = createMemo(() =>
    groupActivityBarModules(visibleModules(), panelStore.state.moduleDock),
  );
  /** Visible modules sharing `moduleId`'s group, for Move Up/Down. */
  const groupPeers = (moduleId: ModuleId) =>
    dockGroups().find((group) => group.modules.includes(moduleId))?.modules ?? [];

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

    const isActive = () => panelStore.isModuleOpen(moduleId);
    const tucked = () => panelStore.isTucked(moduleId);
    const hint = "Temporarily tucked. Click to show.";

    return (
      <button
        class="activity-btn"
        classList={{
          "is-active": isActive(),
          "is-tucked": tucked() && settingsStore.state.panelVisibility.tuckedIndicator,
          "is-dragged": dragState.current() === moduleId,
        }}
        onClick={() => panelStore.toggleModule(moduleId)}
        onContextMenu={(e) => handleContextMenu(e, moduleId)}
        onDragStart={(e: DragEvent) => handleDragStart(moduleId, e)}
        onDragEnd={handleDragEnd}
        draggable
        title={tucked() ? `${meta.label}: ${hint}` : meta.label}
        aria-description={tucked() ? hint : undefined}
        aria-pressed={isActive()}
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
        <Show when={fullComparison()}>
          <div class="activity-bar-group">
            <button type="button" class="activity-btn" classList={{ "is-active": desktop.visible() }}
              aria-label="CompareCraft" aria-pressed={desktop.visible()} aria-controls="workspace-compare"
              title={desktop.visible() ? "CompareCraft: return to Files" : "Show CompareCraft"}
              onClick={desktop.toggle}>
              <ProductIcon icon="git-compare" />
              <Show when={desktop.dirty()}><span class="activity-btn-attention" aria-label="Unsaved changes" /></Show>
            </button>
          </div>
        </Show>
        <For each={dockGroups()}>
          {(group) => (
            <div
              class="activity-bar-group"
              role="group"
              aria-label={group.label}
              data-dock={group.dock}
            >
              <For each={group.modules}>{(moduleId) => renderModule(moduleId)}</For>
            </div>
          )}
        </For>
      </div>

      <div class="activity-bottom">
        <ProfileSwitcher />

        <button
          ref={manageButtonRef}
          class={`activity-btn${manageMenu() ? " is-active" : ""}`}
          title={attentionText() ? `Manage: ${attentionText()}` : "Manage"}
          aria-label="Manage"
          aria-description={attentionText() || undefined}
          aria-haspopup="menu"
          aria-expanded={manageMenu() !== null}
          onClick={(event) =>
            setManageMenu((open) =>
              open ? null : { focusFirstItem: event.detail === 0 },
            )
          }
        >
          <ProductIcon icon="settings-gear" />
          <Show when={attentionText()}>
            <span class="activity-btn-attention" aria-hidden="true" />
          </Show>
        </button>
      </div>

      <Show when={manageMenu()}>
        {(menu) => (
          <ManageMenu
            anchor={manageButtonRef!}
            focusFirstItem={menu().focusFirstItem}
            onClose={({ restoreFocus }) => {
              setManageMenu(null);
              if (restoreFocus) manageButtonRef?.focus();
            }}
          />
        )}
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
                  settingsStore.moveActivityBarModule(
                    menu().moduleId,
                    "up",
                    groupPeers(menu().moduleId),
                  );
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
                  settingsStore.moveActivityBarModule(
                    menu().moduleId,
                    "down",
                    groupPeers(menu().moduleId),
                  );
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

