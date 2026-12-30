import { createSignal } from "solid-js";
import type { PaneId } from "./tabDragState";

export type TabGroupDialogMode = "save" | "save-and-close" | "open";

const [menu, setMenu] = createSignal<{
  pane: PaneId;
  x: number;
  y: number;
} | null>(null);
const [dialog, setDialog] = createSignal<{
  mode: TabGroupDialogMode;
  pane: PaneId;
} | null>(null);

export const tabGroupUiState = {
  menu,
  dialog,
  openMenu(pane: PaneId, x: number, y: number) {
    setMenu({ pane, x, y });
  },
  closeMenu() {
    setMenu(null);
  },
  openDialog(mode: TabGroupDialogMode, pane: PaneId) {
    setMenu(null);
    setDialog({ mode, pane });
  },
  closeDialog() {
    setDialog(null);
  },
};
