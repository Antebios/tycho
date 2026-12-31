import { For, Show, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";
import { editor } from "../state/toolbarEditorState";
import { settingsStore } from "../state/settingsStore";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { dispatchToolbar, unavailable } from "../utils/toolbarActions";
import { dropHint, setupToolbarDrag, toolbarHit } from "../utils/toolbarDrag";
import { titles } from "../utils/toolbarLayout";
import { workspaceGroup } from "../utils/workspaceToolbarConfigHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ToolbarControls, ToolbarInspector, openFull } from "./ToolbarItemsEditor";
import { gestureLabel } from "./ToolbarButtonFields";

type Hit = NonNullable<ReturnType<typeof toolbarHit>>;
type Menu = Hit & { x: number; y: number; actions: boolean };

export function ToolbarEditorHost() {
  const [menu, setMenu] = createSignal<Menu>();
  let returnTo: HTMLElement | undefined;
  let popup: HTMLDivElement | undefined;
  let dialog: HTMLDivElement | undefined;
  let review!: HTMLDialogElement;
  let stay!: HTMLButtonElement;
  createEffect(() => {
    if (editor.exitRequest()) {
      review.showModal();
      stay.focus();
    } else if (review.open) review.close();
  });
  let wasOpen = false;
  const open = (hit: Hit, x: number, y: number, actions = false) => {
    returnTo = hit.element;
    if (editor.mode() === "customize" && hit.item?.kind === "button") {
      editor.begin(hit.location.surface, "quick", hit.item.id);
    } else setMenu({ ...hit, x, y, actions });
  };
  const context = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const hit = toolbarHit(event.target, event.clientX, event.clientY);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    open(hit, event.clientX, event.clientY);
  };
  const key = (event: KeyboardEvent) => {
    if (editor.exitRequest()) return;
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const target = event.target;
    if (target.matches("[data-toolbar-shortcut-recorder]")) return;
    if (menu() && popup) {
      const buttons = Array.from(popup.querySelectorAll("button"));
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (["ArrowUp", "ArrowDown", "Home", "End", "Escape", "Tab"].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        if (event.key === "Escape" || event.key === "Tab") setMenu(undefined);
        else
          buttons[
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? buttons.length - 1
                : (i + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length
          ]?.focus();
      }
      return;
    }
    if (
      editor.mode() &&
      (event.ctrlKey || event.metaKey) &&
      !target.closest("input,textarea,[contenteditable]") &&
      ["z", "y"].includes(event.key.toLowerCase()) &&
      (target.closest(".toolbar-designer,.toolbar-button-dialog") || editor.mode() === "customize")
    ) {
      event.preventDefault();
      event.stopPropagation();
      editor.history(event.shiftKey || event.key.toLowerCase() === "y");
      return;
    }
    if (
      event.key === "Escape" &&
      editor.mode() === "customize" &&
      !document.body.classList.contains("toolbar-dragging") &&
      !target.closest('[role="menu"],[role="dialog"]')
    ) {
      event.preventDefault();
      event.stopPropagation();
      editor.leave();
      return;
    }
    const actions = event.altKey && event.key === "ArrowDown";
    if (!(actions || event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey))) return;
    const rect = target.getBoundingClientRect();
    const hit = toolbarHit(target, rect.left, rect.bottom);
    if (!hit || (actions && (hit.item?.kind !== "button" || editor.mode()))) return;
    event.preventDefault();
    event.stopPropagation();
    open(hit, rect.left, rect.bottom, actions);
  };
  onMount(() => {
    window.addEventListener("contextmenu", context, true);
    window.addEventListener("keydown", key, true);
    onCleanup(setupToolbarDrag());
    onCleanup(() => {
      window.removeEventListener("contextmenu", context, true);
      window.removeEventListener("keydown", key, true);
    });
  });
  createEffect(() => {
    if (menu()) {
      wasOpen = true;
      queueMicrotask(() => {
        if (!popup) return;
        const bounds = popup.getBoundingClientRect();
        popup.style.left = `${Math.max(4, Math.min(bounds.x, innerWidth - bounds.width - 4))}px`;
        popup.style.top = `${Math.max(4, Math.min(bounds.y, innerHeight - bounds.height - 4))}px`;
        popup.querySelector("button")?.focus();
      });
    } else if (editor.mode() === "quick") {
      wasOpen = true;
      queueMicrotask(() =>
        (
          dialog?.querySelector<HTMLElement>(".settings-toolbar-inspector input:not([type=checkbox])") ??
          dialog?.querySelector("button")
        )?.focus(),
      );
    } else if (wasOpen && !editor.mode()) {
      wasOpen = false;
      queueMicrotask(() => {
        const id = returnTo?.dataset.toolbarItemId;
        const bar = returnTo?.closest<HTMLElement>("[data-tool-surface]")?.dataset.toolSurface;
        const replacement =
          id && bar
            ? document.querySelector<HTMLElement>(
                `[data-tool-surface="${bar}"] [data-toolbar-item-id="${CSS.escape(id)}"]`,
              )
            : undefined;
        if (returnTo?.isConnected) returnTo.focus();
        else
          (
            replacement ?? document.querySelector<HTMLElement>("[data-tool-surface] button:not(:disabled)")
          )?.focus();
      });
    }
  });
  function options(m: Menu) {
    const { surface, id } = m.location;
    const item = m.item;
    const action = (title: string, run: () => void, reason?: string) => (
      <button
        type="button"
        role="menuitem"
        class="context-menu-item"
        aria-disabled={Boolean(reason)}
        title={reason}
        onClick={() => {
          if (reason) return;
          run();
          setMenu(undefined);
        }}
      >
        {title}
        {reason ? ` — ${reason}` : ""}
      </button>
    );
    if (m.actions && item?.kind === "button")
      return (
        <For each={[{ slot: "primary", action: item.action }, ...(item.bindings ?? [])]}>
          {(binding) =>
            action(
              gestureLabel(binding.slot),
              () => dispatchToolbar(surface, item, undefined, binding.slot),
              !item.enabled ? "Disabled in toolbar settings." : unavailable(binding.action),
            )
          }
        </For>
      );
    const quick = () => editor.begin(surface, "quick", id ?? "");
    const add = (
      kind: Parameters<typeof editor.add>[0],
      position: "before" | "after" | "inside" = "after",
    ) => {
      quick();
      editor.add(kind, { surface, id, position });
    };
    return (
      <>
        {item &&
          action(
            `Edit ${item.kind === "menu" ? "menu" : item.kind === "separator" ? "separator" : workspaceGroup(item) ? "group" : "button"}…`,
            quick,
          )}
        {item?.kind === "button" && item.bindings?.length && (
          <span class="settings-dialog-hint">Alt + Down: button actions</span>
        )}
        {item && action("Insert button before…", () => add("button", "before"))}
        {action(item ? "Insert button after…" : "Add button…", () => add("button"))}
        {item?.kind === "menu" && action("Add inside menu…", () => add("button", "inside"))}
        {action("Add menu…", () => add("menu"))}
        {action("Add separator", () => add("separator"))}
        {action("New Lua Button…", () => add("lua"))}
        {item && !workspaceGroup(item) && (
          <>
            {action("Duplicate", () => {
              quick();
              const row = editor.selected()!;
              const sibling = row.siblings[row.index + 1];
              editor.place(
                { surface, id },
                { surface, id: sibling?.id ?? row.parent, position: sibling ? "before" : "inside" },
                true,
              );
            })}
            {action("Move or copy to…", () => {
              quick();
              openFull();
            })}
            {action("Remove", () => {
              quick();
              editor.edit(null);
              openFull();
            })}
          </>
        )}
        {action("Customize Toolbar", () => editor.begin(surface, "customize", id))}
        {action(`${titles[surface]} Settings…`, () => {
          editor.begin(surface, "settings", id);
          openFull();
        })}
        {!editor.mode() &&
          action(`Hide ${titles[surface]}`, () => {
            if (surface === "mainToolbar") settingsStore.setMainToolbarEnabled(false);
            else if (surface === "workspaceToolbar") settingsStore.setWorkspaceToolbarEnabled(false);
            else settingsStore.setPaneActionBarEnabled(false);
          })}
      </>
    );
  }
  return (
    <Portal>
      <Show when={dropHint()}>
        {(hint) => (
          <div class="toolbar-drop-hint" style={{ left: `${hint().x}px`, top: `${hint().y}px` }}>
            {hint().text}
          </div>
        )}
      </Show>
      <Show when={menu()} keyed>
        {(m) => (
          <div
            class="context-menu-overlay"
            onClick={() => setMenu(undefined)}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu(undefined);
            }}
          >
            <div
              ref={popup}
              class="context-menu main-toolbar-context-menu"
              role="menu"
              aria-label={
                m.actions
                  ? "Button actions"
                  : `${titles[m.location.surface].replace("Toolbar", "toolbar")} options`
              }
              style={{ left: `${m.x}px`, top: `${m.y}px` }}
              onClick={(e) => e.stopPropagation()}
            >
              {options(m)}
            </div>
          </div>
        )}
      </Show>
      <Show when={editor.mode() === "customize"}>
        <div class="toolbar-customize-panel">
          <strong>Customize · Drag to move or Ctrl-drag to copy</strong>
          <button type="button" class="settings-dialog-btn" onClick={openFull}>
            Open full editor
          </button>
          <ToolbarControls />
        </div>
      </Show>
      <Show when={editor.mode() === "quick"}>
        <div class="settings-dialog-overlay">
          <div
            ref={dialog}
            role="dialog"
            class="settings-dialog toolbar-button-dialog"
            aria-modal="true"
            aria-label="Edit Button"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !event.defaultPrevented) {
                event.preventDefault();
                editor.leave();
              } else trapModalFocus(event, dialog);
            }}
          >
            <header class="settings-dialog-header">
              <div>
                <h2 class="settings-dialog-title">Edit Button</h2>
                <span class="toolbar-button-dialog-subtitle">
                  {editor.selected()?.item.kind === "separator" ? "Separator" : titles[editor.surface()]}
                </span>
              </div>
              <button type="button" class="settings-dialog-btn" onClick={openFull}>
                Open full editor
              </button>
              <ContextualHelpButton topicId="commands-and-menus" label="Open toolbar button help" />
            </header>
            <div class="toolbar-button-dialog-content">
              <ToolbarInspector />
            </div>
            <footer class="toolbar-button-dialog-actions">
              <ToolbarControls />
            </footer>
          </div>
        </div>
      </Show>
      <dialog
        ref={review}
        class="toolbar-exit-review"
        aria-modal="true"
        aria-label="Unsaved toolbar changes"
        onCancel={(event) => {
          event.preventDefault();
          void editor.answerExit("stay");
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <h2 class="settings-dialog-title">Unsaved toolbar changes</h2>
        <p class="my-3 text-sm">Apply your changes to all toolbars before leaving?</p>
        <Show when={editor.pendingScripts()}>
          <p class="settings-toolbar-error">
            Stay to save linked scripts separately. Discard removes unsaved script edits too.
          </p>
        </Show>
        <Show when={editor.issues()[0]}>
          {(issue) => (
            <p class="settings-toolbar-error">
              Stay to fix {titles[issue().surface]}: {issue().message}
            </p>
          )}
        </Show>
        <Show when={editor.message()}>
          <p role="status">{editor.message()}</p>
        </Show>
        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            ref={stay}
            class="settings-dialog-secondary-button"
            disabled={editor.busy()}
            onClick={() => void editor.answerExit("stay")}
          >
            Stay
          </button>
          <button
            type="button"
            class="settings-dialog-secondary-button"
            disabled={editor.busy()}
            onClick={() => void editor.answerExit("discard")}
          >
            Discard
          </button>
          <button
            type="button"
            class="settings-dialog-btn"
            disabled={editor.busy() || Boolean(editor.pendingScripts() || editor.issues().length)}
            onClick={() => void editor.answerExit("apply")}
          >
            Apply
          </button>
        </div>
      </dialog>
    </Portal>
  );
}
