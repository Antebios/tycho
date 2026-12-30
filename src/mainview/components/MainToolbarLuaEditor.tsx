import { For, Show, createSignal, onMount, type JSX } from "solid-js";
import { personalLuaStore } from "../state/personalLuaStore";
import { toastStore } from "../state/toastStore";
import { insertLuaSnippet } from "../utils/luaEditorHelpers";
import { isTauriRuntime } from "../utils/tauri";
import { ProductIcon } from "./ProductIcon";

/**
 * Context fields Lua command callbacks actually receive today (see
 * `personalLuaStore.ts` predicateContext / `docs/manual/13-commands-and-menus.md`). Lua is
 * deliberately path-free, so unlike executable-action `${var}` templates,
 * "inserting a variable" here means inserting the Lua expression that reads
 * it off the `context` table argument.
 */
const CONTEXT_VARIABLES: readonly { field: string; expr: string; description: string }[] = [
  { field: "selectionCount", expr: "context.selectionCount", description: "Number of selected items" },
  { field: "hasSelection", expr: "context.hasSelection", description: "Whether one or more items are selected" },
  { field: "focusedPane", expr: "context.focusedPane", description: "\"primary\" or \"secondary\"" },
  { field: "splitVisible", expr: "context.splitVisible", description: "Whether a second pane is visible" },
  { field: "hasTargetPane", expr: "context.hasTargetPane", description: "Whether another pane is available" },
  { field: "workspaceName", expr: "context.workspaceName", description: "Active workspace profile name" },
  { field: "modifierKeys", expr: "context.modifierKeys", description: "Pressed control, alt, shift, or meta keys" },
  { field: "revision", expr: "context.revision", description: "Snapshot revision, changes on each selection update" },
];

let retainedDraft: string | null = null;

export function MainToolbarLuaEditor(): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const [script, setScript] = createSignal("");
  const [loaded, setLoaded] = createSignal(false);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [saved, setSaved] = createSignal(true);
  let textareaRef: HTMLTextAreaElement | undefined;

  onMount(() => {
    if (!isTauriRuntime()) return;
    if (retainedDraft !== null) {
      setScript(retainedDraft);
      setLoaded(true);
      setSaved(false);
      return;
    }
    void personalLuaStore.readScript()
      .then((text) => {
        setScript(text);
        setLoaded(true);
      })
      .catch(() => setLoadError("Could not load personal init.lua."));
  });

  const updateScript = (value: string) => {
    retainedDraft = value;
    setScript(value);
    setSaved(false);
  };

  const insert = (expr: string) => {
    const result = insertLuaSnippet(
      script(),
      textareaRef?.selectionStart ?? script().length,
      textareaRef?.selectionEnd ?? script().length,
      expr,
    );
    updateScript(result.value);
    queueMicrotask(() => {
      textareaRef?.focus();
      textareaRef?.setSelectionRange(result.caret, result.caret);
    });
  };

  const save = async () => {
    try {
      await personalLuaStore.writeScript(script());
      retainedDraft = null;
      setSaved(true);
      toastStore.show({
        message: personalLuaStore.status().enabled
          ? "Personal init.lua saved. Reload to apply changes."
          : "Personal init.lua saved.",
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Could not save personal init.lua: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const setEnabled = async (enabled: boolean) => {
    try {
      await personalLuaStore.setEnabled(enabled);
      toastStore.show({
        message: enabled ? "Personal init.lua loaded." : "Personal Lua disabled.",
        variant: "success",
      });
    } catch (error) {
      toastStore.show({
        message: `Personal Lua update failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const reload = async () => {
    try {
      await personalLuaStore.reload();
      toastStore.show({ message: "Personal init.lua reloaded.", variant: "success" });
    } catch (error) {
      toastStore.show({
        message: `Personal Lua reload failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  const setProcessAccess = async (approved: boolean) => {
    try {
      if (approved) await personalLuaStore.approveCapabilities();
      else await personalLuaStore.revokeCapabilities();
      toastStore.show({
        message: approved
          ? "Personal Lua process access approved."
          : "Personal Lua process access revoked.",
        variant: approved ? "success" : "warning",
      });
    } catch (error) {
      toastStore.show({
        message: `Personal Lua approval update failed: ${String(error)}`,
        variant: "error",
        durationMs: null,
      });
    }
  };

  return (
    <div class="settings-toolbar-lua-editor">
      <button
        type="button"
        class="settings-dialog-secondary-button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open()}
      >
        {open() ? "Hide" : "Create/Edit"} Lua Action
      </button>
      <Show when={open()}>
        <Show
          when={isTauriRuntime()}
          fallback={<p class="settings-dialog-hint">Lua actions require the desktop app.</p>}
        >
          <p class="settings-dialog-hint">
            Edits the shared local <code>init.lua</code> — not included in profile
            export/import. Register a command with <code>tycho.commands.register</code>
            and a toolbar entry with <code>tycho.toolbar.register</code>, then pick it
            from "Loaded plugin command" above. Path variables (like the
            executable action's <code>${"{activePath}"}</code>) aren't available to
            Lua yet; the fields below are what a command's <code>run(context)</code>{" "}
            callback actually receives.
          </p>
          <div class="settings-toolbar-lua-variables">
            <For each={CONTEXT_VARIABLES}>
              {(variable) => (
                <span
                  class="settings-toolbar-lua-variable-chip"
                  draggable={true}
                  title={variable.description}
                  onDragStart={(event) => event.dataTransfer?.setData("text/plain", variable.expr)}
                >
                  {variable.expr}
                  <button
                    type="button"
                    class="settings-dialog-icon-btn"
                    aria-label={`Insert ${variable.expr}`}
                    onClick={() => insert(variable.expr)}
                  >
                    <ProductIcon icon="add" />
                  </button>
                </span>
              )}
            </For>
          </div>
          <textarea
            ref={textareaRef}
            class="settings-toolbar-lua-textarea"
            aria-label="Personal Lua script"
            spellcheck={false}
            disabled={!loaded()}
            value={script()}
            onInput={(event) => updateScript(event.currentTarget.value)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const text = event.dataTransfer?.getData("text/plain");
              if (text) insert(text);
            }}
          />
          <div class="settings-toolbar-lua-actions">
            <button
              type="button"
              class="settings-dialog-secondary-button"
              disabled={!loaded() || saved()}
              onClick={() => void save()}
            >
              Save Script
            </button>
            <label class="settings-dialog-checkbox">
              <input
                type="checkbox"
                checked={personalLuaStore.status().enabled}
                onChange={(event) => void setEnabled(event.currentTarget.checked)}
              />
              Enable local init.lua
            </label>
            <button
              type="button"
              class="settings-dialog-secondary-button"
              disabled={!personalLuaStore.status().enabled}
              onClick={() => void reload()}
            >
              Reload
            </button>
          </div>
          <p class="settings-dialog-hint">
            {!saved() && personalLuaStore.status().enabled
              ? "Unsaved changes do not affect the running script. Save, then reload to apply them."
              : personalLuaStore.status().loaded
              ? `${personalLuaStore.status().commandCount} command(s) loaded.`
              : "Personal Lua is inactive."}
          </p>
          <Show when={loadError()}>
            {(message) => <p class="settings-dialog-hint" role="alert">{message()}</p>}
          </Show>
          <Show when={personalLuaStore.status().requestedCapabilities.includes("processRun")}>
            <p class="settings-dialog-hint">
              Process access can run arbitrary local executables with arguments.
              Approval is stored only on this device and is revoked when the
              requested capability set changes.
            </p>
            <button
              type="button"
              class="settings-dialog-secondary-button"
              onClick={() => void setProcessAccess(personalLuaStore.status().approvalRequired)}
            >
              {personalLuaStore.status().approvalRequired ? "Allow process access" : "Revoke process access"}
            </button>
          </Show>
          <Show when={personalLuaStore.error()}>
            {(message) => (
              <p class="settings-dialog-hint" role="status">
                {message()}
              </p>
            )}
          </Show>
        </Show>
      </Show>
    </div>
  );
}
