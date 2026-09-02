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
  /**
   * Whether the most recent buffer resolved to a matching entry in the
   * hovered pane. Surfaced in the status bar (see StatusBar.tsx) so the
   * user gets immediate feedback that their keystrokes are being
   * registered — without this, a stalled/failed match looks identical to
   * the app being unresponsive.
   */
  matched: boolean;
}

const [state, setState] = createStore<TypeAheadState>({
  hoveredPane: null,
  buffer: "",
  version: 0,
  matched: true,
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
 *
 * `hoveredPane` is "sticky": each pane's `onMouseEnter` claims it, but
 * nothing clears it on `mouseleave`. Previously it did, which meant the
 * type-ahead buffer silently stopped accumulating the instant the mouse
 * drifted a pixel outside the pane (e.g. onto a scrollbar, or while
 * looking away from the screen mid-type) — keystrokes were dropped with
 * no feedback, which looked exactly like the app hanging. Now, once a
 * pane has been hovered at least once it stays the type-ahead target
 * until the *other* pane's `onMouseEnter` claims it instead (switching
 * panes in split view) or `reset()` runs (Escape / nav shortcuts /
 * Ctrl-combos). See also `matched`, which feeds the status bar's
 * "no match" feedback (StatusBar.tsx) for the case where the buffer *did*
 * register but nothing in the current directory matches it.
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
  /**
   * Records whether the current buffer matched an entry in the pane that
   * resolved it — read by the status bar to show "no match" feedback.
   */
  setMatched: (matched: boolean) => {
    if (state.matched !== matched) setState({ matched });
  },
  /** Resets the buffer immediately — called on Escape, mouse actions, or any nav shortcut. */
  reset: () => {
    clearIdleTimer();
    if (state.buffer !== "") setState({ buffer: "", matched: true });
  },
};
