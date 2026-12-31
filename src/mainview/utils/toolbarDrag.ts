import { invoke } from "@tauri-apps/api/core";
import { editor } from "../state/toolbarEditorState";
import { toastStore } from "../state/toastStore";
import { workspaceStore } from "../state/workspaceStore";
import { currentToolbarPlatform } from "./toolbarExecutableActions";
import { findRow, freshId, surfaces, titles, type Location } from "./toolbarLayout";
import { createSignal } from "solid-js";
import type { MainToolbarItem } from "./mainToolbarConfigHelpers";
import { isTauriRuntime } from "./tauri";

export function toolbarHit(element: Element | null, x: number, y: number, tree = false) {
  const bar = element?.closest<HTMLElement>(
    tree ? "[data-tool-surface],[data-editor-surface],[data-toolbar-tab]" : "[data-tool-surface]",
  );
  if (!bar) return;
  const surface = surfaces.find(
    (key) => key === (bar.dataset.toolSurface ?? bar.dataset.editorSurface ?? bar.dataset.toolbarTab),
  );
  if (!surface) return;
  const row = element?.closest<HTMLElement>("[data-toolbar-item-id],[data-toolbar-separator]");
  const id = row?.dataset.toolbarItemId ?? row?.dataset.toolbarSeparator;
  const config = tree ? editor.current().layout[surface] : editor.live(surface);
  const item = id ? findRow(config.items, id)?.item : undefined;
  const location: Location = { surface };
  if (item && row) {
    const rect = row.getBoundingClientRect();
    const vertical = bar.matches('.vertical,[role="tree"],[role="menu"],.workspace-toolbar-overflow-panel');
    const offset = vertical ? (y - rect.top) / rect.height : (x - rect.left) / rect.width;
    location.id = item.id;
    location.position =
      item.kind === "menu" && offset > 0.25 && offset < 0.75 ? "inside" : offset < 0.5 ? "before" : "after";
  }
  const overflow = element?.closest<HTMLElement>(
    ".main-toolbar-overflow-btn,.workspace-toolbar-overflow-btn,[aria-label='More pane actions']",
  );
  return { location, item, element: row ?? overflow ?? bar };
}

let marker: HTMLElement | undefined;
const [dropHint, setDropHint] = createSignal<{ text: string; x: number; y: number }>();
export { dropHint };
export function clearMarker() {
  if (marker) delete marker.dataset.toolbarDrop;
  marker = undefined;
  setDropHint(undefined);
}
function mark(hit: ReturnType<typeof toolbarHit>, x: number, y: number, action: string) {
  clearMarker();
  if (hit) {
    marker = hit.element;
    marker.dataset.toolbarDrop = hit.location.position ?? "inside";
    const name = hit.item?.kind === "separator" ? "separator" : hit.item?.label;
    const where = name ? `${hit.location.position} ${name}` : "at end";
    setDropHint({
      text: `${action} ${where} · ${titles[hit.location.surface]}`,
      x: Math.max(4, Math.min(x + 12, window.innerWidth - 286)),
      y: Math.max(4, y - 36),
    });
  }
}

export function toolbarFileDrop(x: number, y: number, paths?: string[]) {
  const hit = toolbarHit(document.elementFromPoint(x, y), x, y);
  if (!paths) mark(hit, x, y, "Add button");
  if (!hit) return false;
  if (paths) void reviewDrop(paths, hit.location);
  return true;
}
async function reviewDrop(paths: string[], target: Location) {
  const profile = workspaceStore.getActiveProfileName();
  try {
    if (paths.length !== 1) throw Error("Drop one file, folder or program at a time.");
    if (!isTauriRuntime()) throw Error("Drop to create a button is available in the desktop app.");
    const path = paths[0];
    const kind = await invoke<string>("inspect_toolbar_path", { path });
    if (kind !== "folder" && kind !== "document" && kind !== "executable")
      throw Error("Unsupported toolbar target.");
    if (workspaceStore.getActiveProfileName() !== profile || (editor.mode() && editor.mode() !== "customize"))
      throw Error("Finish editing this toolbar before dropping a new item.");
    const item: MainToolbarItem = {
      kind: "button",
      id: freshId(),
      label: path.split(/[\\/]/).filter(Boolean).pop() ?? path,
      icon: kind === "folder" ? "folder-opened" : kind === "executable" ? "tools" : "go-to-file",
      enabled: true,
      action:
        kind === "executable"
          ? { kind, executables: { [currentToolbarPlatform()]: path }, arguments: [], workingDirectory: null }
          : { kind, path },
    };
    editor.begin(target.surface, "quick");
    editor.place(item, target);
  } catch (error) {
    toastStore.show({ message: String(error), variant: "warning" });
  }
}

export function setupToolbarDrag() {
  let drag: { x: number; y: number; source: Location; active: boolean; pointer: number } | undefined;
  let hover: HTMLElement | undefined;
  let timer: number | undefined;
  const stop = () => {
    clearMarker();
    clearTimeout(timer);
    hover = undefined;
    drag = undefined;
    document.body.classList.remove("toolbar-dragging");
  };
  const start = (e: PointerEvent) => {
    if (e.button !== 0 || !(e.target instanceof Element) || editor.busy()) return;
    if (
      editor.mode() === "settings"
        ? !e.target.closest(".settings-toolbar-tree-row") || e.target.closest("button")
        : editor.mode() !== "customize" || !e.target.closest("[data-tool-surface]")
    )
      return;
    const hit = toolbarHit(e.target, e.clientX, e.clientY, true);
    if (hit?.item)
      drag = { source: hit.location, x: e.clientX, y: e.clientY, active: false, pointer: e.pointerId };
  };
  const move = (e: PointerEvent) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    if (!(e.buttons & 1) || !editor.mode()) return stop();
    if (!drag.active && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.active = true;
    document.body.classList.add("toolbar-dragging");
    const hit = toolbarHit(document.elementFromPoint(e.clientX, e.clientY), e.clientX, e.clientY, true);
    mark(hit, e.clientX, e.clientY, e.ctrlKey || e.metaKey ? "Copy" : "Move");
    if (hover !== hit?.element) {
      hover = hit?.element;
      clearTimeout(timer);
      if (
        hit &&
        (hover?.dataset.toolbarTab ||
          hit.item?.kind === "menu" ||
          hover?.matches(".main-toolbar-menu-trigger,.workspace-toolbar-overflow-btn"))
      ) {
        timer = window.setTimeout(() => {
          if (hover?.matches('[role="treeitem"][aria-expanded="false"]'))
            hover.querySelector("button")?.click();
          else if (hover?.matches('[role="tab"],button:not([aria-expanded=true])')) hover.click();
        }, 450);
      }
    }
    e.preventDefault();
  };
  const up = (e: PointerEvent) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    if (drag.active && editor.mode()) {
      const hit = toolbarHit(document.elementFromPoint(e.clientX, e.clientY), e.clientX, e.clientY, true);
      if (hit) editor.place(drag.source, hit.location, e.ctrlKey || e.metaKey);
      const swallow = (event: MouseEvent) => {
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true), 0);
    }
    stop();
  };
  const key = (e: KeyboardEvent) => {
    if (drag && e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      stop();
    }
  };
  window.addEventListener("pointerdown", start, true);
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", stop);
  window.addEventListener("keydown", key, true);
  return () => {
    stop();
    window.removeEventListener("pointerdown", start, true);
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", stop);
    window.removeEventListener("keydown", key, true);
  };
}
