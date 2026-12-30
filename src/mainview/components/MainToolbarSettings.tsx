import { For, Show, type JSX } from "solid-js";
import { editor } from "../state/toolbarEditorState";
import { surfaces, titles } from "../utils/toolbarLayout";
import { windowPlatformStore } from "../state/windowPlatformStore";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { Select } from "./Select";
import { ToolbarItemsEditor, ToolbarControls } from "./ToolbarItemsEditor";

export function MainToolbarSettings(): JSX.Element {
  return (
    <Show when={editor.mode() === "settings"}>
      <section class="settings-dialog-section toolbar-designer">
        <div class="toolbar-designer-header">
          <div role="tablist" aria-label="Toolbars" class="toolbar-tabs">
            <For each={surfaces}>
              {(key, i) => (
                <button
                  type="button"
                  role="tab"
                  data-toolbar-tab={key}
                  aria-selected={editor.surface() === key}
                  tabIndex={editor.surface() === key ? 0 : -1}
                  onKeyDown={(event) => {
                    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
                    event.preventDefault();
                    const next =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? 2
                          : (i() + (event.key === "ArrowRight" ? 1 : 2)) % 3;
                    editor.begin(surfaces[next], "settings");
                    event.currentTarget.parentElement?.querySelectorAll("button")[next].focus();
                  }}
                  onClick={() => editor.begin(key, "settings")}
                >
                  {["Main", "Workspace", "Pane"][i()]}
                </button>
              )}
            </For>
          </div>
          <ToolbarControls />
        </div>
        <div class="settings-dialog-section-heading-row">
          <h3 class="settings-dialog-section-title">{titles[editor.surface()]}</h3>
          <ContextualHelpButton
            topicId={editor.surface() === "paneActionBar" ? "tabs-and-split-panes" : "commands-and-menus"}
            label={`Open ${titles[editor.surface()]} help`}
            class="settings-dialog-icon-btn"
          />
        </div>
        <p class="settings-dialog-hint">
          {editor.surface() === "workspaceToolbar"
            ? "Mix display controls and buttons above both file lists. The Layout popover stays unchanged."
            : editor.surface() === "paneActionBar"
              ? "Between split panes. Arrows act in the indicated direction, regardless of focus."
              : "Add a button or menu, then select it to edit. Programs require separate local approval."}
        </p>
        <div class="settings-toolbar-general">
          <label class="settings-dialog-checkbox">
            <input
              type="checkbox"
              checked={editor.config().enabled}
              onChange={(event) => editor.updateConfig({ enabled: event.currentTarget.checked })}
            />
            {editor.surface() === "mainToolbar"
              ? "Show main toolbar"
              : editor.surface() === "paneActionBar"
                ? "Show the pane action bar in split view"
                : "Show workspace toolbar row"}
          </label>
          <Show
            when={editor.surface() !== "paneActionBar"}
            fallback={
              <label class="settings-dialog-checkbox">
                <input
                  type="checkbox"
                  checked={editor.config().displayMode === "iconAndLabel"}
                  onChange={(event) =>
                    editor.updateConfig({
                      displayMode: event.currentTarget.checked ? "iconAndLabel" : "iconOnly",
                    })
                  }
                />
                Show labels next to icons (horizontal split only)
              </label>
            }
          >
            <label class="settings-dialog-field">
              <span>Button display</span>
              <Select
                ariaLabel={
                  editor.surface() === "mainToolbar"
                    ? "Main toolbar button display"
                    : "Workspace toolbar button display"
                }
                value={editor.config().displayMode}
                options={[
                  { value: "iconOnly", label: "Icons only" },
                  { value: "iconAndLabel", label: "Icons and labels" },
                ]}
                onChange={(value) =>
                  editor.updateConfig({ displayMode: value === "iconAndLabel" ? "iconAndLabel" : "iconOnly" })
                }
              />
            </label>
          </Show>
          <Show when={editor.surface() === "mainToolbar"}>
            <label class="settings-dialog-field">
              <span>Toolbar placement</span>
              <Select
                ariaLabel="Main toolbar placement"
                value={editor.current().mainToolbarPlacement}
                options={[
                  { value: "separate", label: "Separate row" },
                  { value: "titlebar", label: "Compact — in the title bar" },
                ]}
                onChange={(value) =>
                  editor.change({
                    ...editor.current(),
                    mainToolbarPlacement: value === "titlebar" ? "titlebar" : "separate",
                  })
                }
              />
            </label>
            <Show when={windowPlatformStore.info?.platform === "linux"}>
              <label class="settings-dialog-field">
                <span>Window controls</span>
                <Select
                  ariaLabel="Window controls"
                  value={editor.current().windowControlsMode}
                  options={[
                    { value: "auto", label: "Auto" },
                    { value: "show", label: "Show" },
                    { value: "hide", label: "Hide" },
                  ]}
                  onChange={(value) =>
                    editor.change({
                      ...editor.current(),
                      windowControlsMode: value === "show" || value === "hide" ? value : "auto",
                    })
                  }
                />
              </label>
            </Show>
          </Show>
        </div>
        <Show when={editor.surface() === "mainToolbar" && windowPlatformStore.info?.platform === "linux"}>
          <p class="settings-dialog-hint">
            Auto hides the custom window buttons on Hyprland and Sway. Show and Hide override the detected
            compositor.
          </p>
        </Show>
        <ToolbarItemsEditor />
      </section>
    </Show>
  );
}
