import { Show, type JSX } from "solid-js";
import { settingsStore } from "../state/settingsStore";
import { windowPlatformStore } from "../state/windowPlatformStore";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { Select } from "./Select";
import { mainToolbarBinding, ToolbarItemsEditor } from "./ToolbarItemsEditor";

export function MainToolbarSettings(): JSX.Element {
  return (
    <section class="settings-dialog-section">
      <div class="settings-dialog-section-heading-row">
        <h3 class="settings-dialog-section-title">Main Toolbar</h3>
        <ContextualHelpButton
          topicId="commands-and-menus"
          label="Open Main Toolbar help"
          class="settings-dialog-icon-btn"
        />
      </div>
      <p class="settings-dialog-hint">
        Build the application toolbar from command buttons, nested menus, and separators. Applying an executable action approves its current-platform path for this profile and toolbar item; plugin actions remain disabled until their provider is loaded.
      </p>
      <div class="settings-toolbar-general">
        <label class="settings-dialog-checkbox">
          <input type="checkbox" checked={settingsStore.state.mainToolbarConfig.enabled} onChange={(event) => settingsStore.setMainToolbarEnabled(event.currentTarget.checked)} />
          Show main toolbar
        </label>
        <label class="settings-dialog-field">
          <span>Button display</span>
          <Select
            ariaLabel="Main toolbar button display"
            value={settingsStore.state.mainToolbarConfig.displayMode}
            options={[{ value: "iconOnly", label: "Icons only" }, { value: "iconAndLabel", label: "Icons and labels" }]}
            onChange={(value) => settingsStore.setMainToolbarDisplayMode(value === "iconAndLabel" ? "iconAndLabel" : "iconOnly")}
          />
        </label>
        <label class="settings-dialog-field">
          <span>Toolbar placement</span>
          <Select
            ariaLabel="Main toolbar placement"
            value={settingsStore.state.mainToolbarPlacement}
            options={[
              { value: "separate", label: "Separate row" },
              { value: "titlebar", label: "Compact — in the title bar" },
            ]}
            onChange={(value) =>
              settingsStore.setMainToolbarPlacement(
                value === "titlebar" ? "titlebar" : "separate",
              )
            }
          />
        </label>
        <Show when={windowPlatformStore.info?.platform === "linux"}>
          <label class="settings-dialog-field">
            <span>Window controls</span>
            <Select
              ariaLabel="Window controls"
              value={settingsStore.state.windowControlsMode}
              options={[
                { value: "auto", label: "Auto" },
                { value: "show", label: "Show" },
                { value: "hide", label: "Hide" },
              ]}
              onChange={(value) =>
                settingsStore.setWindowControlsMode(
                  value === "show" || value === "hide" ? value : "auto",
                )
              }
            />
          </label>
        </Show>
      </div>
      <Show when={windowPlatformStore.info?.platform === "linux"}>
        <p class="settings-dialog-hint">
          Auto hides the custom window buttons on Hyprland and Sway. Show and
          Hide override the detected compositor.
        </p>
      </Show>
      <ToolbarItemsEditor binding={mainToolbarBinding} />
    </section>
  );
}
