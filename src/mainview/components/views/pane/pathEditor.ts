import { createEffect, createSignal } from "solid-js";
import { createPathCompletion } from "./pathCompletion";

/** Path-row regions that keep their own click behavior instead of starting path edit. */
const PATH_ROW_INTERACTIVE_SELECTOR = [
  ".file-list-breadcrumb-segment",
  ".file-list-breadcrumb-chevron",
  ".file-list-breadcrumb-ellipsis",
  ".breadcrumb-folder-menu",
  ".file-list-breadcrumb-copy",
  ".file-list-breadcrumb-input",
  ".pane-nav-buttons",
  ".pane-filter-toggle",
  ".viewmode-selector",
].join(", ");

/** True when a click on `target` should start editing the path. */
export function isPathEditClickTarget(target: Element | null): boolean {
  return !!target && !target.closest(PATH_ROW_INTERACTIVE_SELECTOR);
}

export interface PathEditorOptions {
  currentPath: () => string;
  /** Navigates to a typed path; called only when it differs from the current one. */
  navigateTo: (path: string) => void;
}

/** Editable path field state shared by both file panes (`Ctrl+L`, click, Go to Path). */
export function createPathEditor(options: PathEditorOptions) {
  const [isEditing, setIsEditing] = createSignal(false);
  const [draft, setDraft] = createSignal("");
  const complete = createPathCompletion(draft, setDraft);
  let input: HTMLInputElement | undefined;

  const enter = (path: string = options.currentPath()) => {
    if (!path) return;
    setDraft(path);
    setIsEditing(true);
  };

  const exit = () => setIsEditing(false);

  const apply = () => {
    const nextPath = draft().trim();
    setIsEditing(false);
    if (!nextPath || nextPath === options.currentPath()) return;
    options.navigateTo(nextPath);
  };

  /** `Ctrl+L`: refocus and select an open field, or open it. */
  const focusOrEnter = () => {
    if (isEditing() && input) {
      input.focus();
      input.select();
      return;
    }
    enter();
  };

  const handleAreaClick = (event: MouseEvent) => {
    if (isPathEditClickTarget(event.target as Element | null)) enter();
  };

  const handleInputKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      apply();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      exit();
    }
    void complete(event);
  };

  createEffect(() => {
    if (isEditing() && input) {
      input.focus();
      input.select();
    }
  });

  return {
    isEditing,
    draft,
    setDraft,
    enter,
    exit,
    apply,
    focusOrEnter,
    handleAreaClick,
    handleInputKeyDown,
    setInput: (element: HTMLInputElement) => {
      input = element;
    },
  };
}

export type PathEditor = ReturnType<typeof createPathEditor>;
