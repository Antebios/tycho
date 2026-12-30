import type { JSX } from "solid-js";
import { settingsStore } from "../state/settingsStore";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { paneActionBarBinding, ToolbarItemsEditor } from "./ToolbarItemsEditor";

/** Settings → Pane Action Bar (Alpha UX R22, render 06 `settings`). */
export function PaneActionBarSettings(): JSX.Element {
  return (
    <section class="settings-dialog-section">
      <div class="settings-dialog-section-heading-row">
        <h3 class="settings-dialog-section-title">Pane Action Bar</h3>
        <ContextualHelpButton
          topicId="tabs-and-split-panes"
          label="Open Pane Action Bar help"
          class="settings-dialog-icon-btn"
        />
      </div>
      <p class="settings-dialog-hint">
        A toolbar between the two panes while the view is split. It turns vertical or horizontal
        with the split. Arrow buttons act in the arrow's direction, whichever pane has focus.
        Executable buttons can use the two-pane variables, such as <code>{"${leftPath}"}</code> and{" "}
        <code>{"${rightPath}"}</code>.
      </p>
      <div class="settings-toolbar-general">
        <label class="settings-dialog-checkbox">
          <input
            type="checkbox"
            checked={settingsStore.state.paneActionBarConfig.enabled}
            onChange={(event) => settingsStore.setPaneActionBarEnabled(event.currentTarget.checked)}
          />
          Show the pane action bar in split view
        </label>
        <label class="settings-dialog-checkbox">
          <input
            type="checkbox"
            checked={settingsStore.state.paneActionBarConfig.displayMode === "iconAndLabel"}
            onChange={(event) =>
              settingsStore.setPaneActionBarDisplayMode(
                event.currentTarget.checked ? "iconAndLabel" : "iconOnly",
              )
            }
          />
          Show labels next to icons (horizontal split only)
        </label>
      </div>
      <ToolbarItemsEditor binding={paneActionBarBinding} />
    </section>
  );
}
