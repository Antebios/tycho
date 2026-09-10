import { createMemo, createSignal, Show } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { settingsStore } from "../state/settingsStore";
import { ProductIcon } from "./ProductIcon";
import {
  MAIN_TOOLBAR_COMMANDS,
  visibleMainToolbarCommands,
} from "../utils/mainToolbarConfigHelpers";

export function MainToolbar(): JSX.Element {
  const [contextMenuPosition, setContextMenuPosition] = createSignal<{
    x: number;
    y: number;
  } | null>(null);
  const items = createMemo(() => {
    const config = settingsStore.state.mainToolbarConfig;
    if (!config.enabled) return [];
    const enabledIds = new Set(commandRegistry.listEnabled().map((c) => c.id));
    return visibleMainToolbarCommands(config)
      .map((id) => {
        const meta = MAIN_TOOLBAR_COMMANDS.find((command) => command.id === id);
        const command = commandRegistry.get(id);
        return meta && command ? { meta, command } : null;
      })
      .filter(
        (
          item,
        ): item is {
          meta: (typeof MAIN_TOOLBAR_COMMANDS)[number];
          command: NonNullable<ReturnType<typeof commandRegistry.get>>;
        } => Boolean(item),
      )
      .map(({ meta, command }) => ({
        meta,
        command,
        enabled: enabledIds.has(command.id),
      }));
  });

  const displayMode = () => settingsStore.state.mainToolbarConfig.displayMode;

  const hideToolbar = () => {
    settingsStore.setMainToolbarEnabled(false);
    setContextMenuPosition(null);
  };

  return (
    <Show when={settingsStore.state.mainToolbarConfig.enabled}>
      <div
        class="main-toolbar"
        role="toolbar"
        aria-label="Main toolbar"
        onContextMenu={(event) => {
          event.preventDefault();
          setContextMenuPosition({ x: event.clientX, y: event.clientY });
        }}
      >
        {items().map(({ meta, command, enabled }) => (
          <button
            type="button"
            class={`main-toolbar-btn${displayMode() === "icon-label" ? " main-toolbar-btn-with-label" : ""}`}
            title={
              command.keybinding
                ? `${command.label} (${command.keybinding})`
                : command.label
            }
            aria-label={command.label}
            disabled={!enabled}
            onClick={() => commandRegistry.execute(command.id)}
          >
            <ProductIcon icon={meta.icon} />
            <Show when={displayMode() === "icon-label"}>
              <span class="main-toolbar-btn-label">{command.label}</span>
            </Show>
          </button>
        ))}
      </div>
      <Show when={contextMenuPosition()}>
        {(position) => (
          <div
            class="context-menu-overlay"
            onClick={() => setContextMenuPosition(null)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <div
              class="context-menu main-toolbar-context-menu"
              role="menu"
              aria-label="Main toolbar options"
              style={{ left: `${position().x}px`, top: `${position().y}px` }}
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                class="context-menu-item"
                role="menuitem"
                onClick={hideToolbar}
              >
                Hide Main Toolbar
              </button>
            </div>
          </div>
        )}
      </Show>
    </Show>
  );
}
