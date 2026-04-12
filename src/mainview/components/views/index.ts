import type { ViewId } from "../../state/panelStore";
import type { JSX } from "solid-js";
import { FileTreeView } from "./FileTreeView";
import { SearchView } from "./SearchView";
import { GitView } from "./GitView";
import { DetailsView } from "./DetailsView";
import { TasksView } from "./TasksView";
import { HomeView } from "./HomeView";
import { FileListView } from "./FileListView";

export type ViewComponent = () => JSX.Element;

export const viewRegistry: Record<ViewId, ViewComponent> = {
  "file-tree": FileTreeView,
  search: SearchView,
  git: GitView,
  details: DetailsView,
  tasks: TasksView,
  home: HomeView,
  "file-list": FileListView,
};
