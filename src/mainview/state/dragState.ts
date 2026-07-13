import { createSignal } from "solid-js";
import type { ModuleId } from "./panelStore";

/**
 * Shared drag-in-progress state for module redocking. Multiple components
 * (ActivityBar launcher icons, Panel headers, bottom-dock tabs) can all act
 * as drag sources for the same underlying operation — moving a module
 * between dock regions (left/right/bottom). This module lets all of them
 * agree on "is a module currently being dragged" so drop targets (including
 * hidden/collapsed dock regions) can reveal themselves during a drag.
 */
const [draggingModuleId, setDraggingModuleId] = createSignal<ModuleId | null>(
  null,
);

export const dragState = {
  /** The module currently being dragged, or null if no drag is in progress. */
  current: draggingModuleId,
  /** Whether any module drag is currently in progress. */
  isActive: () => draggingModuleId() !== null,
  /** Begin a module drag, attaching the moduleId to the native DataTransfer. */
  start(moduleId: ModuleId, event: DragEvent) {
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("moduleId", moduleId);
    }
    setDraggingModuleId(moduleId);
  },
  /** End the current drag (called on dragend, regardless of drop success). */
  end() {
    setDraggingModuleId(null);
  },
};
