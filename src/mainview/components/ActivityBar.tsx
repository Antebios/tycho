import { For, JSX } from "solid-js";
import { panelStore, type ViewId } from "../state/panelStore";

interface ActivityAction {
  id: ViewId;
  label: string;
  panel: "left-sidebar" | "right-sidebar" | "center";
}

const actions: ActivityAction[] = [
  { id: "file-tree", label: "Files", panel: "left-sidebar" },
  { id: "search", label: "Search", panel: "left-sidebar" },
  { id: "git", label: "Git", panel: "left-sidebar" },
  { id: "details", label: "Details", panel: "right-sidebar" },
  { id: "home", label: "Home", panel: "center" },
];

export function ActivityBar(): JSX.Element {
  return (
    <nav class="activity-bar" aria-label="Activity">
      <For each={actions}>
        {(action) => (
          <button
            class={`activity-btn ${panelStore.state.panels[action.panel].activeView === action.id ? "is-active" : ""}`}
            onClick={() => panelStore.setActiveView(action.panel, action.id)}
          >
            {action.label}
          </button>
        )}
      </For>
    </nav>
  );
}
