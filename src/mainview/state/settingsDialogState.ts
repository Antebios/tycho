import { createSignal } from "solid-js";
import { editor } from "./toolbarEditorState";

const DIALOG_SIZE_STORAGE_KEY = "tycho:settings-dialog-size";
const DIALOG_POSITION_STORAGE_KEY = "tycho:settings-dialog-position";
const MIN_DIALOG_WIDTH = 420;
const MIN_DIALOG_HEIGHT = 320;

export interface SettingsDialogSize {
  width: number;
  height: number;
}

export interface SettingsDialogPosition {
  x: number;
  y: number;
}

function readStoredDialogSize(): SettingsDialogSize | null {
  if (typeof localStorage === "undefined") return null;

  try {
    const value = JSON.parse(localStorage.getItem(DIALOG_SIZE_STORAGE_KEY) ?? "null");
    if (
      typeof value?.width === "number" &&
      typeof value?.height === "number" &&
      Number.isFinite(value.width) &&
      Number.isFinite(value.height) &&
      value.width >= MIN_DIALOG_WIDTH &&
      value.height >= MIN_DIALOG_HEIGHT
    ) {
      return { width: Math.round(value.width), height: Math.round(value.height) };
    }
  } catch {
    // Invalid geometry falls back to the CSS default size.
  }
  return null;
}

function readStoredDialogPosition(): SettingsDialogPosition | null {
  if (typeof localStorage === "undefined") return null;

  try {
    const value = JSON.parse(
      localStorage.getItem(DIALOG_POSITION_STORAGE_KEY) ?? "null",
    );
    if (
      typeof value?.x === "number" &&
      typeof value?.y === "number" &&
      Number.isFinite(value.x) &&
      Number.isFinite(value.y)
    ) {
      return { x: Math.round(value.x), y: Math.round(value.y) };
    }
  } catch {
    // Invalid geometry falls back to the centered dialog position.
  }
  return null;
}

const [isOpen, setIsOpen] = createSignal(false);
export type SettingsCategory =
  | "general"
  | "keyboard"
  | "comparison"
  | "appearance"
  | "terminal"
  | "fileOps"
  | "explorer"
  | "activityBar"
  | "mainToolbar"
  | "paneActionBar"
  | "statusBar"
  | "fileListColumns"
  | "fileLister"
  | "tabGroups"
  | "contextMenu"
  | "extensions"
  | "diagnostics";

const [activeCategory, setActiveCategory] =
  createSignal<SettingsCategory>("general");
const [dialogSize, setDialogSize] = createSignal<SettingsDialogSize | null>(
  readStoredDialogSize(),
);
const [dialogPosition, setDialogPosition] =
  createSignal<SettingsDialogPosition | null>(readStoredDialogPosition());

function persistDialogSize(size: SettingsDialogSize | null) {
  if (typeof localStorage === "undefined") return;
  if (size) {
    localStorage.setItem(DIALOG_SIZE_STORAGE_KEY, JSON.stringify(size));
  } else {
    localStorage.removeItem(DIALOG_SIZE_STORAGE_KEY);
  }
}

function persistDialogPosition(position: SettingsDialogPosition | null) {
  if (typeof localStorage === "undefined") return;
  if (position) {
    localStorage.setItem(DIALOG_POSITION_STORAGE_KEY, JSON.stringify(position));
  } else {
    localStorage.removeItem(DIALOG_POSITION_STORAGE_KEY);
  }
}

function navigate(category:SettingsCategory, after?:()=>void) {
  if (category==="mainToolbar" || category==="paneActionBar") {
    editor.begin(category,"settings");
    setActiveCategory("mainToolbar");
    after?.();
  } else editor.leave(() => {
    setActiveCategory(category);
    after?.();
  });
}

export const settingsDialogState = {
  isOpen,
  activeCategory,
  dialogSize,
  dialogPosition,
  open(category?: SettingsCategory): void {
    navigate(category ?? activeCategory(), () => setIsOpen(true));
  },
  setActiveCategory:navigate,
  close(): void {
    if (editor.mode()==="settings") editor.leave(() => setIsOpen(false));
    else setIsOpen(false);
  },
  toggle(): void {
    if (isOpen()) settingsDialogState.close();
    else settingsDialogState.open();
  },
  setDialogSize(width: number, height: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;
    const size = {
      width: Math.max(MIN_DIALOG_WIDTH, Math.round(width)),
      height: Math.max(MIN_DIALOG_HEIGHT, Math.round(height)),
    };
    setDialogSize(size);
    persistDialogSize(size);
  },
  setDialogPosition(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const position = { x: Math.round(x), y: Math.round(y) };
    setDialogPosition(position);
    persistDialogPosition(position);
  },
  resetDialogSize(): void {
    setDialogSize(null);
    setDialogPosition(null);
    persistDialogSize(null);
    persistDialogPosition(null);
  },
};
