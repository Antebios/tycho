import { createSignal } from "solid-js";
import { paneStore } from "./paneStore";

/** Navigation a file pane exposes to app-wide chrome such as the Go menu. */
export interface PaneNavigation {
  canGoBack: () => boolean;
  canGoForward: () => boolean;
  canGoUp: () => boolean;
  back: () => void;
  forward: () => void;
  up: () => void;
  editPath: () => void;
  navigate: (path: string) => void;
}

type PaneId = "primary" | "secondary";

const [registry, setRegistry] = createSignal<
  Partial<Record<PaneId, PaneNavigation>>
>({});

export const paneNavigationHandlers = {
  register(pane: PaneId, navigation: PaneNavigation): () => void {
    setRegistry((current) => ({ ...current, [pane]: navigation }));
    return () =>
      setRegistry((current) =>
        current[pane] === navigation ? { ...current, [pane]: undefined } : current,
      );
  },

  /** The focused pane's navigation, falling back to the primary pane. */
  focused(): PaneNavigation | undefined {
    const secondary =
      paneStore.state.orientation !== "single" &&
      paneStore.state.focusedPane === "secondary";
    return (secondary ? registry().secondary : undefined) ?? registry().primary;
  },
};
