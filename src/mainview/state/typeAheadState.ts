import { createStore } from "solid-js/store";

export type HoveredPane = "primary" | "secondary" | null;

export const TYPE_AHEAD_IDLE_MS = 700;

interface TypeAheadState {
  hoveredPane: HoveredPane;
  buffer: string;
  /**
   * Increments on every buffer-producing keystroke so pane components can
   * react even when the buffer's *content* happens to repeat (solid-js
   * store setters only notify subscribers on an actual value change).
   */
  version: number;
}

const [state, setState] = createStore<TypeAheadState>({
  hoveredPane: null,
  buffer: "",
  version: 0,
});

let idleTimer: ReturnType<typeof setTimeout> | undefined;

function clearIdleTimer() {
  if (idleTimer !== undefined) {
    clearTimeout(idleTimer);
    idleTimer = undefined;
  }
}

/**
 * Shared hover + type-ahead-buffer state consumed by both the primary
 * (`FileListView.tsx`) and secondary (`SplitPaneView.tsx`) file listers.
 * The document-level keydown listener that appends to `buffer` lives in
 * `WorkspaceShell.tsx`; each pane component reacts to `buffer`/`version`
 * changes (guarded by `hoveredPane` matching its own identity) to resolve
 * and select a match via `resolveTypeAheadMatch` (fileListStoreHelpers.ts).
 */
export const typeAheadState = {
  state,
  setHoveredPane: (pane: HoveredPane) => setState("hoveredPane", pane),
  /** Appends a typed character to the buffer and (re)starts the idle reset timer. */
  append: (char: string) => {
    clearIdleTimer();
    setState({ buffer: state.buffer + char, version: state.version + 1 });
    idleTimer = setTimeout(() => {
      setState({ buffer: "" });
    }, TYPE_AHEAD_IDLE_MS);
  },
  /** Resets the buffer immediately — called on Escape, mouse actions, or any nav shortcut. */
  reset: () => {
    clearIdleTimer();
    if (state.buffer !== "") setState({ buffer: "" });
  },
};
