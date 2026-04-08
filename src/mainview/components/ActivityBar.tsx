import { For, JSX } from "solid-js";
import { panelStore, type ViewId } from "../state/panelStore";

interface ActivityAction {
  id: ViewId;
  label: string;
  icon: string;
  panel: "left-sidebar" | "right-sidebar" | "center";
}

const actions: ActivityAction[] = [
  { id: "file-tree", label: "Explorer", icon: "folder_open", panel: "left-sidebar" },
  { id: "search", label: "Search", icon: "search", panel: "left-sidebar" },
  { id: "git", label: "Git", icon: "account_tree", panel: "left-sidebar" },
  { id: "home", label: "Home", icon: "home", panel: "center" },
];

const bottomActions: ActivityAction[] = [
  { id: "details", label: "Extensions", icon: "extension", panel: "right-sidebar" },
];

export function ActivityBar(): JSX.Element {
  return (
    <nav class="activity-bar" aria-label="Activity">
      <div class="activity-bar-section">
        <For each={actions}>
          {(action) => {
            const isActive = () => 
              panelStore.state.panels[action.panel].activeView === action.id;
            
            return (
              <button
                class={`activity-btn ${isActive() ? "is-active" : ""}`}
                onClick={() => panelStore.setActiveView(action.panel, action.id)}
                title={action.label}
                aria-label={action.label}
              >
                <span class="material-symbols-outlined">{action.icon}</span>
              </button>
            );
          }}
        </For>
      </div>

      <div class="activity-bar-divider" />

      <div class="activity-bottom">
        <For each={bottomActions}>
          {(action) => {
            const isActive = () => 
              panelStore.state.panels[action.panel].activeView === action.id;
            
            return (
              <button
                class={`activity-btn ${isActive() ? "is-active" : ""}`}
                onClick={() => panelStore.setActiveView(action.panel, action.id)}
                title={action.label}
                aria-label={action.label}
              >
                <span class="material-symbols-outlined">{action.icon}</span>
              </button>
            );
          }}
        </For>

        <div class="activity-bar-divider" />

        <button
          class="activity-btn"
          title="Settings"
          aria-label="Settings"
        >
          <span class="material-symbols-outlined">settings</span>
        </button>

        <button
          class="activity-btn"
          title="Account"
          aria-label="Account"
        >
          <span class="material-symbols-outlined">account_circle</span>
        </button>
      </div>
    </nav>
  );
}


