import { createEffect, createSignal, For, Show } from "solid-js";
import type { JSX } from "solid-js";
import type { ActionDescriptor } from "../utils/actionProviderTypes";

export interface ActionMenuProps {
  actions: ActionDescriptor[];
  position: { x: number; y: number };
  onInvoke: (
    action: ActionDescriptor,
    activation: { shift: boolean; pointerDownShift: boolean; clickShift: boolean },
  ) => void;
  onDismiss?: () => void;
  class?: string;
  children?: JSX.Element;
}

export function clampMenuPosition(
  requested: { x: number; y: number },
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(requested.x, viewport.width - menu.width)),
    y: Math.max(0, Math.min(requested.y, viewport.height - menu.height)),
  };
}

export function establishMenuLayout(
  requested: { x: number; y: number },
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
): { position: { x: number; y: number }; width: number; maxHeight: number } {
  const position = clampMenuPosition(requested, menu, viewport);
  return {
    position,
    width: Math.min(menu.width, viewport.width - position.x),
    maxHeight: Math.max(0, viewport.height - position.y - 8),
  };
}

/**
 * Shared renderer for provider-neutral file actions. Providers own what an
 * action does; this component only preserves its descriptor order and exposes
 * accessible menu semantics.
 */
export function ActionMenu(props: ActionMenuProps): JSX.Element {
  let menuRef: HTMLUListElement | undefined;
  let pressedActionId: string | null = null;
  let shiftAtPointerDown = false;
  const [menuPosition, setMenuPosition] = createSignal(props.position);
  const [menuWidth, setMenuWidth] = createSignal<number | undefined>();
  const [menuMaxHeight, setMenuMaxHeight] = createSignal<number | undefined>();
  const [expandedSubmenuId, setExpandedSubmenuId] = createSignal<string | null>(
    null,
  );

  createEffect(() => {
    const requested = props.position;
    queueMicrotask(() => {
      const bounds = menuRef?.getBoundingClientRect();
      if (!bounds) return;
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      const layout = establishMenuLayout(
        requested,
        { width: bounds.width, height: bounds.height },
        viewport,
      );
      setMenuPosition(layout.position);
      setMenuWidth(layout.width);
      setMenuMaxHeight(layout.maxHeight);
    });
  });

  const invoke = (action: ActionDescriptor, event: MouseEvent) => {
    if (!action.enabled || action.kind === "separator") return;
    if (action.kind === "submenu") {
      setExpandedSubmenuId((current) =>
        current === action.id ? null : action.id,
      );
      return;
    }
    const pointerDownShift =
      pressedActionId === action.id && shiftAtPointerDown;
    const shift =
      event.shiftKey ||
      pointerDownShift;
    pressedActionId = null;
    shiftAtPointerDown = false;
    props.onInvoke(action, {
      shift,
      pointerDownShift,
      clickShift: event.shiftKey,
    });
    props.onDismiss?.();
  };

  const renderActions = (
    actions: ActionDescriptor[],
    nested = false,
  ): JSX.Element => (
    <For each={actions}>
      {(action) => (
        <Show
          when={action.kind !== "separator"}
          fallback={<li class="tree-context-menu-separator" role="separator" />}
        >
          <li
            role="menuitem"
            class="tree-context-menu-item"
            classList={{
              "is-destructive": action.destructive === true,
              "tree-context-menu-item--expandable": action.kind === "submenu",
              "tree-context-menu-item--nested": nested,
            }}
            aria-disabled={!action.enabled}
            aria-expanded={
              action.kind === "submenu"
                ? expandedSubmenuId() === action.id
                : undefined
            }
            aria-haspopup={action.kind === "submenu" ? "menu" : undefined}
            style={
              action.enabled
                ? undefined
                : { opacity: "0.5", "pointer-events": "none" }
            }
            onPointerDown={(event) => {
              pressedActionId = action.id;
              shiftAtPointerDown = event.shiftKey;
            }}
            onClick={(event) => invoke(action, event)}
            onKeyDown={(event) => {
              if (
                action.kind === "submenu" &&
                (event.key === "Enter" || event.key === " ")
              ) {
                event.preventDefault();
                setExpandedSubmenuId((current) =>
                  current === action.id ? null : action.id,
                );
              }
            }}
          >
            {action.title}
            <Show when={action.kind === "submenu"}>
              <span aria-hidden="true">›</span>
            </Show>
          </li>
          <Show
            when={
              action.kind === "submenu" && expandedSubmenuId() === action.id
            }
          >
            <ul role="menu">{renderActions(action.children ?? [], true)}</ul>
          </Show>
        </Show>
      )}
    </For>
  );

  return (
    <ul
      ref={menuRef}
      class={props.class ?? "tree-context-menu"}
      role="menu"
      style={{
        left: `${menuPosition().x}px`,
        top: `${menuPosition().y}px`,
        width: menuWidth() === undefined ? undefined : `${menuWidth()}px`,
        "max-height":
          menuMaxHeight() === undefined ? undefined : `${menuMaxHeight()}px`,
      }}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          props.onDismiss?.();
        }
      }}
    >
      {renderActions(props.actions)}
      {props.children}
    </ul>
  );
}