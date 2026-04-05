import { For, JSX } from "solid-js";
import {
  TbOutlineFiles,
  TbOutlineSearch,
  TbOutlineGitMerge,
  TbOutlineListDetails,
  TbOutlineHome,
} from "solid-icons/tb";
import { panelStore, type ViewId } from "../state/panelStore";

interface ActivityAction {
  id: ViewId;
  label: string;
  panel: "left-sidebar" | "right-sidebar" | "center";
}

interface ActivityIcon {
  icon: typeof TbOutlineFiles;
  label: string;
}

const iconMap: Record<ViewId, ActivityIcon> = {
  "file-tree": { icon: TbOutlineFiles, label: "Files" },
  search: { icon: TbOutlineSearch, label: "Search" },
  git: { icon: TbOutlineGitMerge, label: "Git" },
  details: { icon: TbOutlineListDetails, label: "Details" },
  home: { icon: TbOutlineHome, label: "Home" },
};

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
        {(action) => {
          const Icon = iconMap[action.id].icon;
          return (
            <button
              class={`activity-btn ${panelStore.state.panels[action.panel].activeView === action.id ? "is-active" : ""}`}
              onClick={() => panelStore.setActiveView(action.panel, action.id)}
              title={action.label}
              aria-label={action.label}
            >
              <Icon size={20} />
            </button>
          );
        }}
      </For>
    </nav>
  );
}


