import { onCleanup, onMount } from "solid-js";
import { keybindingService } from "../../state/keybindingService";
import type { JSX } from "solid-js";
import { ActionMenu } from "../ActionMenu";
import type { ActionDescriptor } from "../../utils/actionProviderTypes";

export interface PathRowMenuTarget {
  x: number;
  y: number;
  /** Folder the menu acts on: the pane's folder or a breadcrumb ancestor. */
  path: string;
  name: string;
}

interface PathRowContextMenuProps {
  target: PathRowMenuTarget;
  quickAccessLabel: string;
  isFavorited: boolean;
  onCopy: (text: string) => void;
  onEditPath: (path: string) => void;
  onToggleFavorite: (path: string, name: string) => void;
  onDismiss: () => void;
}

function pathRowAction(
  id: string,
  title: string,
  kind: ActionDescriptor["kind"] = "command",
): ActionDescriptor {
  return {
    id,
    providerId: "tycho",
    title,
    kind,
    enabled: true,
    pinEligible: false,
    rankEligible: false,
  };
}

/** Context menu for the path row (field, empty area, or a crumb). */
export function PathRowContextMenu(props: PathRowContextMenuProps): JSX.Element {
  const actions = (): ActionDescriptor[] => [
    pathRowAction("copyPath", "Copy Path"),
    pathRowAction("copyName", "Copy as Name"),
    pathRowAction(
      props.isFavorited ? "removeFavorite" : "addFavorite",
      `${props.isFavorited ? "Remove from" : "Add to"} ${props.quickAccessLabel}`,
    ),
    pathRowAction("separator", "", "separator"),
    pathRowAction(
      "editPath",
      keybindingService.labelFor("go.toPath")
        ? `Edit Path (${keybindingService.labelFor("go.toPath")})`
        : "Edit Path",
    ),
  ];

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      props.onDismiss();
    }
  };
  onMount(() => window.addEventListener("keydown", handleKeyDown, true));
  onCleanup(() => window.removeEventListener("keydown", handleKeyDown, true));

  return (
    <>
      <div
        class="context-menu-overlay"
        onClick={(event) => {
          event.stopPropagation();
          props.onDismiss();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          props.onDismiss();
        }}
      />
      <ActionMenu
        class="tree-context-menu path-row-context-menu"
        actions={actions()}
        position={{ x: props.target.x, y: props.target.y }}
        onDismiss={props.onDismiss}
        onInvoke={(action) => {
          const { path, name } = props.target;
          if (action.id === "copyPath") props.onCopy(path);
          else if (action.id === "copyName") props.onCopy(name);
          else if (action.id === "addFavorite" || action.id === "removeFavorite")
            props.onToggleFavorite(path, name);
          else if (action.id === "editPath") props.onEditPath(path);
        }}
      />
    </>
  );
}
