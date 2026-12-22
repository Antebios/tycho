import { Show, type JSX } from "solid-js";
import type { BreadcrumbSegment } from "../../../utils/fileListViewHelpers";
import { keybindingService } from "../../../state/keybindingService";
import { ProductIcon } from "../../ProductIcon";
import { BreadcrumbTrail } from "../BreadcrumbTrail";
import type { PathEditor } from "./pathEditor";

export interface PanePathRowNavigation {
  canGoBack: () => boolean;
  canGoForward: () => boolean;
  canGoUp: () => boolean;
  goBack: () => void;
  goForward: () => void;
  goUp: () => void;
}

/** "Back (Alt+Left)": a label plus the command's effective shortcut. */
function withShortcut(label: string, commandId: string): string {
  const shortcut = keybindingService.labelFor(commandId);
  return shortcut ? `${label} (${shortcut})` : label;
}

/**
 * Back, Forward, Up, and Refresh plus the breadcrumb, or the editable path
 * field while editing. The surrounding `<nav>` and lister chrome stay in each pane.
 */
export function PanePathRow(props: {
  navigation: PanePathRowNavigation;
  onRefresh: () => void;
  pathEditor: PathEditor;
  segments: BreadcrumbSegment[];
  onNavigate: (path: string) => void;
  onCopy: () => void;
  onReady: (api: { openCurrentFolderList: () => void }) => void;
}): JSX.Element {
  const navButton = (
    label: string,
    commandId: string,
    icon: "arrow-left" | "arrow-right" | "arrow-up" | "refresh",
    onClick: () => void,
    enabled: () => boolean = () => true,
  ) => (
    <button
      type="button"
      class="pane-nav-btn"
      disabled={!enabled()}
      title={withShortcut(label, commandId)}
      aria-label={label}
      onClick={() => onClick()}
    >
      <ProductIcon icon={icon} />
    </button>
  );

  return (
    <>
      <div
        class="pane-nav-buttons"
        role="group"
        aria-label="Navigation history"
        onClick={(event) => event.stopPropagation()}
      >
        {navButton("Back", "go.back", "arrow-left", props.navigation.goBack, props.navigation.canGoBack)}
        {navButton("Forward", "go.forward", "arrow-right", props.navigation.goForward, props.navigation.canGoForward)}
        {navButton("Up", "go.up", "arrow-up", props.navigation.goUp, props.navigation.canGoUp)}
        {navButton("Refresh", "file.refresh", "refresh", props.onRefresh)}
      </div>

      <Show
        when={!props.pathEditor.isEditing()}
        fallback={
          <input
            ref={props.pathEditor.setInput}
            type="text"
            class="file-list-breadcrumb-input"
            value={props.pathEditor.draft()}
            onInput={(event) => props.pathEditor.setDraft(event.currentTarget.value)}
            onFocus={(event) => event.currentTarget.select()}
            onBlur={() => props.pathEditor.exit()}
            onKeyDown={(event) => props.pathEditor.handleInputKeyDown(event)}
            aria-label="Edit current path"
          />
        }
      >
        <BreadcrumbTrail
          segments={props.segments}
          onNavigate={props.onNavigate}
          onCopy={props.onCopy}
          onReady={props.onReady}
        />
      </Show>
    </>
  );
}
