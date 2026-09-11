import { createMemo, createSignal, Show } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { settingsStore } from "../state/settingsStore";
import { ProductIcon } from "./ProductIcon";
import { isProductIconId } from "../utils/productIconIds";

export function MainToolbar(): JSX.Element {
  const [contextMenuPosition, setContextMenuPosition] = createSignal<{
    x: number;
    y: number;
  } | null>(null);
  const items = createMemo(() => {
    const config = settingsStore.state.mainToolbarConfig;
    if (!config.enabled) return [];
    const enabledIds = new Set(commandRegistry.listEnabled().map((c) => c.id));
    return config.items
      .filter((item) => item.kind === "button" && item.enabled)
      .map((item) => {
        if (item.kind !== "button" || item.action.kind !== "tychoCommand") {
          return null;
        }
        const command = commandRegistry.get(item.action.commandId);
        return command ? { item, command } : null;
      })
      .filter(
        (
          item,
        ): item is {
          item: Extract<
            (typeof config.items)[number],
            { kind: "button" }
          >;
          command: NonNullable<ReturnType<typeof commandRegistry.get>>;
        } => Boolean(item),
      )
      .map(({ item, command }) => ({
        item,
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
        {items().map(({ item, command, enabled }) => (
          <button
            type="button"
            class={`main-toolbar-btn${displayMode() === "iconAndLabel" ? " main-toolbar-btn-with-label" : ""}`}
            title={
              command.keybinding
                ? `${command.label} (${command.keybinding})`
                : command.label
            }
            aria-label={item.label}
            disabled={!enabled}
            onClick={() => commandRegistry.execute(command.id)}
          >
            <ProductIcon
              icon={
                item.icon && isProductIconId(item.icon)
                  ? item.icon
                  : "question"
              }
            />
            <Show when={displayMode() === "iconAndLabel"}>
              <span class="main-toolbar-btn-label">{item.label}</span>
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
