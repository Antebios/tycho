import { For, Show, createSignal, createUniqueId, onMount, type JSX } from "solid-js";
import { personalLuaStore } from "../state/personalLuaStore";
import { editor } from "../state/toolbarEditorState";
import { insertLuaSnippet } from "../utils/luaEditorHelpers";
import { isTauriRuntime } from "../utils/tauri";
import { ProductIcon } from "./ProductIcon";

const variables = [
  ["context.selectionCount", "Number of selected items"],
  ["context.hasSelection", "Whether one or more items are selected"],
  ["context.focusedPane", "Focused pane"],
  ["context.splitVisible", "Whether split view is visible"],
  ["context.hasTargetPane", "Whether another pane is available"],
  ["context.workspaceName", "Active workspace profile name"],
  ["context.modifierKeys", "Pressed control, alt, shift or meta keys"],
  ["context.revision", "Selection snapshot revision"],
] as const;

export function ToolbarScriptFields(props: {
  originalId: string;
  onStatusChange: (message: string) => void;
}): JSX.Element {
  const title = createUniqueId();
  const [script, setScript] = createSignal("");
  const [loaded, setLoaded] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal("");
  const update = (text: string) => {
    setScript(text);
    editor.setScript(props.originalId, text);
  };
  let textarea: HTMLTextAreaElement | undefined;

  onMount(async () => {
    if (!isTauriRuntime()) return;
    try {
      setScript(
        editor.scripts().get(props.originalId) ??
          (await personalLuaStore.readToolbarAction(props.originalId)),
      );
      setLoaded(true);
    } catch {
      setError("Could not load the linked Lua script. Saving is disabled.");
    }
  });

  const insert = (expression: string) => {
    if (!textarea) return;
    const result = insertLuaSnippet(script(), textarea.selectionStart, textarea.selectionEnd, expression);
    update(result.value);
    queueMicrotask(() => {
      textarea?.focus();
      textarea?.setSelectionRange(result.caret, result.caret);
    });
  };
  const save = async () => {
    if (!isTauriRuntime() || !loaded() || saving()) return;
    setSaving(true);
    setError("");
    props.onStatusChange("");
    let written = false;
    try {
      await personalLuaStore.writeToolbarAction(props.originalId, script());
      written = true;
      editor.setScript(props.originalId);
      if (personalLuaStore.status().enabled) await personalLuaStore.reload();
      props.onStatusChange(`Saved linked script ${props.originalId}.`);
    } catch (reason) {
      const message = written
        ? "Script saved, but reloading Personal Lua failed"
        : "Could not save the script";
      setError(`${message}: ${reason instanceof Error ? reason.message : String(reason)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section class="toolbar-button-script-section" aria-labelledby={title}>
      <h3 id={title}>Button script</h3>
      <p class="settings-dialog-hint">
        Save Script updates every link to this callback and reloads Personal Lua if enabled. Apply does not
        save the script. Cancel cannot undo a script save.
      </p>
      <div class="settings-toolbar-lua-variables" aria-label="Context variables">
        <For each={variables}>
          {([expression, description]) => (
            <button
              type="button"
              class="settings-toolbar-lua-variable-chip toolbar-button-variable"
              disabled={!loaded() || saving()}
              title={description}
              onClick={() => insert(expression)}
            >
              <ProductIcon icon="add" />
              {expression}
            </button>
          )}
        </For>
      </div>
      <textarea
        ref={textarea}
        class="settings-toolbar-lua-textarea toolbar-button-script"
        aria-label="Button Lua script"
        spellcheck={false}
        disabled={!loaded() || saving()}
        value={script()}
        onInput={(event) => update(event.currentTarget.value)}
      />
      <Show when={!isTauriRuntime()}>
        <p class="settings-dialog-hint">Editing scripts requires the desktop app.</p>
      </Show>
      <Show when={error()}>
        <p class="settings-toolbar-error" role="alert">
          {error()}
        </p>
      </Show>
      <button
        type="button"
        class="settings-dialog-secondary-button"
        disabled={!loaded() || saving()}
        onClick={() => void save()}
      >
        <ProductIcon icon="save" />
        {saving() ? "Saving…" : "Save Script"}
      </button>
    </section>
  );
}
