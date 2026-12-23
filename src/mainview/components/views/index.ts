import type { ViewId } from "../../state/panelStore";
import type { JSX } from "solid-js";
import { FileTreeView } from "./FileTreeView";
import { SearchView } from "./SearchView";
import { GitView } from "./GitView";
import { DetailsView } from "./DetailsView";
import { PreviewView } from "./PreviewView";
import { TasksView } from "./TasksView";
import { FileListView } from "./FileListView";
import { HistoryView } from "./HistoryView";
import { HelpView } from "./HelpView";
import { LibraryView } from "./LibraryView";

export type ViewComponent = () => JSX.Element;

export const viewRegistry: Record<ViewId, ViewComponent> = {
  "file-tree": FileTreeView,
  search: SearchView,
  git: GitView,
  details: DetailsView,
  preview: PreviewView,
  tasks: TasksView,
  "file-list": FileListView,
  history: HistoryView,
  help: HelpView,
  library: LibraryView,
};
