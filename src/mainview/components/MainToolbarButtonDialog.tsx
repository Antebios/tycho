import { For, Show, createMemo, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { personalLuaStore } from "../state/personalLuaStore";
import { settingsStore } from "../state/settingsStore";
import {
  updateMainToolbarItem,
  validateMainToolbarConfig,
  type MainToolbarButtonItem,
} from "../utils/mainToolbarConfigHelpers";
import { insertLuaSnippet } from "../utils/luaEditorHelpers";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { toolbarLuaCommandId } from "../utils/toolbarLuaActions";
import { approveToolbarExecutable, executableForCurrentPlatform } from "../utils/toolbarExecutableActions";
import { isTauriRuntime } from "../utils/tauri";
import { MainToolbarActionEditor } from "./MainToolbarActionEditor";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";
import { ProductIconPicker } from "./ProductIconPicker";

const CONTEXT_VARIABLES = [
  { expression: "context.selectionCount", description: "Number of selected items" },
  { expression: "context.hasSelection", description: "Whether one or more items are selected" },
  { expression: "context.focusedPane", description: "Focused pane" },
  { expression: "context.splitVisible", description: "Whether split view is visible" },
  { expression: "context.hasTargetPane", description: "Whether another pane is available" },
  { expression: "context.workspaceName", description: "Active workspace profile name" },
  { expression: "context.modifierKeys", description: "Pressed control, alt, shift, or meta keys" },
] as const;

const ADVANCED_CONTEXT_VARIABLES = [
  { expression: "context.revision", description: "Selection snapshot revision" },
] as const;

type SaveBehavior = "save" | "saveAndClose";

let preferredSaveBehavior: SaveBehavior = "save";

export function MainToolbarButtonDialog(props: {
  item: MainToolbarButtonItem;
  onClose: (saved: boolean) => void;
  onSaved?: () => void;
}): JSX.Element {
  const managedCommandId = toolbarLuaCommandId(props.item.id);
  const [item, setItem] = createSignal(props.item);
  const [script, setScript] = createSignal("");
  const [loaded, setLoaded] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [saveBehavior, setSaveBehavior] = createSignal<SaveBehavior>(preferredSaveBehavior);
  const [saveMenuOpen, setSaveMenuOpen] = createSignal(false);
  const [status, setStatus] = createSignal("");
  const [error, setError] = createSignal<string | null>(null);
  let dialogRef: HTMLDivElement | undefined;
  let textareaRef: HTMLTextAreaElement | undefined;

  const isManagedLuaAction = () => {
    const action = item().action;
    return action.kind === "pluginCommand" && action.commandId === managedCommandId;
  };
  const validationIssues = createMemo(() => validateMainToolbarConfig(updateMainToolbarItem(
    settingsStore.state.mainToolbarConfig,
    props.item.id,
    () => item(),
  )).filter((issue) => issue.itemId === props.item.id));

  const close = () => props.onClose(false);
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (saveMenuOpen()) {
        setSaveMenuOpen(false);
        return;
      }
      close();
      return;
    }
    trapModalFocus(event, dialogRef);
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
    if (!managedCommandId || !isManagedLuaAction() || !isTauriRuntime()) {
      setLoaded(true);
      return;
    }
    void personalLuaStore.readToolbarAction(props.item.id)
      .then((value) => {
        setScript(value);
        setLoaded(true);
      })
      .catch(() => setError("Could not load this button's Lua script."));
  });

  const insert = (expression: string) => {
    const result = insertLuaSnippet(
      script(),
      textareaRef?.selectionStart ?? script().length,
      textareaRef?.selectionEnd ?? script().length,
      expression,
    );
    setScript(result.value);
    queueMicrotask(() => {
      textareaRef?.focus();
      textareaRef?.setSelectionRange(result.caret, result.caret);
    });
  };

  const save = async (behavior: SaveBehavior) => {
    const draft = item();
    if (!draft.label.trim() || validationIssues().length > 0 || (isManagedLuaAction() && !loaded())) return;
    setSaveMenuOpen(false);
    setSaving(true);
    setStatus("");
    setError(null);
    try {
      if (draft.action.kind === "executable" && isTauriRuntime()) {
        const executable = executableForCurrentPlatform(draft.action.executables);
        if (executable) await approveToolbarExecutable(draft.id, executable);
      }
      if (isManagedLuaAction()) {
        await personalLuaStore.writeToolbarAction(props.item.id, script());
      }
      settingsStore.updateMainToolbarItem(props.item.id, (current) => current.kind === "button"
        ? { ...draft, label: draft.label.trim() }
        : current);
      if (isManagedLuaAction() && personalLuaStore.status().enabled) await personalLuaStore.reload();
      preferredSaveBehavior = behavior;
      setSaveBehavior(behavior);
      props.onSaved?.();
      if (behavior === "saveAndClose") props.onClose(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div class="settings-dialog-overlay">
      <div
        ref={dialogRef}
        class="settings-dialog toolbar-button-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="toolbar-button-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header class="settings-dialog-header">
          <div>
            <h2 id="toolbar-button-dialog-title" class="settings-dialog-title">Edit Button</h2>
            <p class="toolbar-button-dialog-subtitle">{props.item.label}</p>
          </div>
          <div class="settings-dialog-header-actions">
            <ContextualHelpButton
              topicId="commands-and-menus"
              label="Open toolbar button help"
            />
            <button type="button" class="settings-dialog-close" aria-label="Close Edit Button" onClick={close}>
              <ProductIcon icon="close" />
            </button>
          </div>
        </header>
        <div class="toolbar-button-dialog-content">
          <div class="toolbar-button-dialog-fields">
            <label class="settings-dialog-field">
              <span>Label</span>
              <input value={item().label} onInput={(event) => setItem((current) => ({ ...current, label: event.currentTarget.value }))} />
            </label>
            <div class="settings-dialog-field">
              <span>Icon</span>
              <ProductIconPicker value={item().icon} onChange={(icon) => setItem((current) => ({ ...current, icon }))} allowRawIcons />
            </div>
            <label class="settings-dialog-checkbox">
              <input type="checkbox" checked={item().enabled} onChange={(event) => setItem((current) => ({ ...current, enabled: event.currentTarget.checked }))} />
              Enabled
            </label>
          </div>
          <MainToolbarActionEditor
            item={item()}
            onChange={setItem}
            onStatusChange={setStatus}
            defaultPluginCommandId={managedCommandId ?? undefined}
          />
          <Show when={isManagedLuaAction()}>
            <section class="toolbar-button-script-section" aria-labelledby="toolbar-button-script-title">
            <div class="toolbar-button-script-heading">
              <div>
                <h3 id="toolbar-button-script-title">Button script</h3>
                <p>Only this button's callback body is shown.</p>
              </div>
              <code>{managedCommandId}</code>
            </div>
            <div class="toolbar-button-variable-groups">
              <div class="toolbar-button-variable-group">
                <span class="toolbar-button-variable-group-label">Context</span>
                <div class="settings-toolbar-lua-variables" aria-label="Context variables">
                  <For each={CONTEXT_VARIABLES}>{(variable) => (
                    <button type="button" class="settings-toolbar-lua-variable-chip toolbar-button-variable" title={variable.description} onClick={() => insert(variable.expression)}>
                      <ProductIcon icon="add" />{variable.expression}
                    </button>
                  )}</For>
                </div>
              </div>
              <div class="toolbar-button-variable-group">
                <span class="toolbar-button-variable-group-label">Advanced</span>
                <div class="settings-toolbar-lua-variables" aria-label="Advanced variables">
                  <For each={ADVANCED_CONTEXT_VARIABLES}>{(variable) => (
                    <button type="button" class="settings-toolbar-lua-variable-chip toolbar-button-variable" title={variable.description} onClick={() => insert(variable.expression)}>
                      <ProductIcon icon="add" />{variable.expression}
                    </button>
                  )}</For>
                </div>
              </div>
            </div>
            <textarea
              ref={textareaRef}
              class="settings-toolbar-lua-textarea toolbar-button-script"
              aria-label="Button Lua script"
              spellcheck={false}
              disabled={!loaded() || !isTauriRuntime()}
              value={script()}
              onInput={(event) => setScript(event.currentTarget.value)}
            />
            <p class="settings-dialog-hint">
              Saving updates this button's local script. If Personal Lua is enabled, Tycho reloads the managed actions.
            </p>
            </section>
          </Show>
          <For each={validationIssues()}>{(issue) => <p class="settings-toolbar-error" role="alert">{issue.message}</p>}</For>
          <Show when={status()}>{(message) => <p class="settings-dialog-hint" role="status">{message()}</p>}</Show>
          <Show when={error()}>{(message) => <p class="toolbar-button-dialog-error" role="alert">{message()}</p>}</Show>
        </div>
        <footer class="toolbar-button-dialog-actions">
          <button type="button" class="settings-dialog-secondary-button" onClick={close}>Cancel</button>
          <div class="toolbar-button-save-split">
            <button
              type="button"
              class="settings-dialog-btn toolbar-button-save-primary"
              disabled={!item().label.trim() || validationIssues().length > 0 || (isManagedLuaAction() && !loaded()) || saving() || !isTauriRuntime()}
              onClick={() => void save(saveBehavior())}
            >
              <ProductIcon icon="save" />
              {saving() ? "Saving" : saveBehavior() === "save" ? "Save" : "Save and Close"}
            </button>
            <button
              type="button"
              class="settings-dialog-btn toolbar-button-save-menu-trigger"
              aria-label="More save options"
              aria-haspopup="menu"
              aria-expanded={saveMenuOpen()}
              disabled={saving() || !isTauriRuntime()}
              onClick={() => setSaveMenuOpen((open) => !open)}
            >
              <ProductIcon icon="chevron-down" />
            </button>
            <Show when={saveMenuOpen()}>
              <div class="toolbar-button-save-menu" role="menu" aria-label="Save options">
                <button type="button" role="menuitem" onClick={() => void save("save")}>Save</button>
                <button type="button" role="menuitem" onClick={() => void save("saveAndClose")}>Save and Close</button>
              </div>
            </Show>
          </div>
        </footer>
      </div>
    </div>
  );
}