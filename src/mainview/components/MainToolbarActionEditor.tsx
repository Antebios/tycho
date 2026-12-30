import { For, Show, createMemo, createUniqueId, type JSX } from "solid-js";
import { packagedLuaStore } from "../state/packagedLuaStore";
import { personalLuaStore } from "../state/personalLuaStore";
import {
  MAIN_TOOLBAR_COMMANDS,
  MAIN_TOOLBAR_TEMPLATE_VARIABLES,
  previewMainToolbarTemplate,
  type MainToolbarAction,
  type MainToolbarButtonItem,
} from "../utils/mainToolbarConfigHelpers";
import { isTauriRuntime } from "../utils/tauri";
import { currentToolbarPlatform } from "../utils/toolbarExecutableActions";
import { insertLuaSnippet } from "../utils/luaEditorHelpers";
import { ProductIcon } from "./ProductIcon";
import { Select } from "./Select";

export function MainToolbarActionEditor(props: {
  item: MainToolbarButtonItem;
  onChange: (item: MainToolbarButtonItem) => void;
  onStatusChange?: (status: string) => void;
  defaultPluginCommandId?: string;
  approvalInstruction?: string;
  /** Tycho commands this toolbar offers; the main toolbar's by default. */
  commands?: readonly { id: string; label: string }[];
}): JSX.Element {
  const commands = () => props.commands ?? MAIN_TOOLBAR_COMMANDS;
  const defaultAction = (): MainToolbarAction => ({ kind: "tychoCommand", commandId: commands()[0].id });
  const argumentsId = createUniqueId();
  const workingDirectoryId = createUniqueId();
  let argumentsRef: HTMLTextAreaElement | undefined;
  let workingDirectoryRef: HTMLInputElement | undefined;
  const tychoAction = createMemo(() => props.item.action.kind === "tychoCommand" ? props.item.action : null);
  const pluginAction = createMemo(() => props.item.action.kind === "pluginCommand" ? props.item.action : null);
  const executableAction = createMemo(() => props.item.action.kind === "executable" ? props.item.action : null);
  const pluginCommandOptions = createMemo(() => [
    { value: "", label: "Select a loaded plugin command" },
    ...personalLuaStore.status().loaded
      ? personalLuaStore.commands().map((command) => ({ value: command.id, label: command.label }))
      : [],
    ...Object.values(packagedLuaStore.plugins())
      .filter((plugin) => plugin.loaded)
      .flatMap((plugin) => packagedLuaStore.descriptors()[plugin.id] ?? [])
      .map((command) => ({ value: command.id, label: command.label })),
  ]);

  const updateAction = (action: MainToolbarAction) => {
    props.onChange({ ...props.item, action });
  };

  const setActionKind = (kind: MainToolbarAction["kind"]) => {
    const action: MainToolbarAction = kind === "executable"
      ? { kind, executables: {}, arguments: [], workingDirectory: null }
      : kind === "pluginCommand"
        ? { kind, commandId: props.defaultPluginCommandId ?? "plugin.command" }
        : defaultAction();
    updateAction(action);
    props.onStatusChange?.("");
  };

  const chooseExecutable = async (platform: "windows" | "linux" | "macos") => {
    if (!isTauriRuntime()) return;
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({ multiple: false, directory: false, title: `Choose ${platform} executable` });
      if (typeof selected !== "string" || props.item.action.kind !== "executable") return;
      updateAction({
        ...props.item.action,
        executables: { ...props.item.action.executables, [platform]: selected },
      });
      props.onStatusChange?.("Executable selected. Save changes to approve it.");
    } catch {
      props.onStatusChange?.("The executable could not be selected.");
    }
  };

  const insertArgumentVariable = (name: string, cardinality: "scalar" | "list") => {
    const action = executableAction();
    if (!action) return;
    const current = action.arguments.join("\n");
    const expression = `\${${name}}`;
    let value: string;
    let caret: number;
    if (cardinality === "list") {
      const start = argumentsRef?.selectionStart ?? current.length;
      const lineEnd = current.indexOf("\n", start);
      const insertAt = lineEnd < 0 ? current.length : lineEnd;
      const prefix = current.length === 0 ? "" : "\n";
      value = current.slice(0, insertAt) + prefix + expression + current.slice(insertAt);
      caret = insertAt + prefix.length + expression.length;
    } else {
      const result = insertLuaSnippet(
        current,
        argumentsRef?.selectionStart ?? current.length,
        argumentsRef?.selectionEnd ?? current.length,
        expression,
      );
      value = result.value;
      caret = result.caret;
    }
    updateAction({ ...action, arguments: value.split("\n") });
    queueMicrotask(() => {
      argumentsRef?.focus();
      argumentsRef?.setSelectionRange(caret, caret);
    });
  };

  const insertWorkingDirectoryVariable = (name: string) => {
    const action = executableAction();
    if (!action) return;
    const current = action.workingDirectory ?? "";
    const result = insertLuaSnippet(
      current,
      workingDirectoryRef?.selectionStart ?? current.length,
      workingDirectoryRef?.selectionEnd ?? current.length,
      `\${${name}}`,
    );
    updateAction({ ...action, workingDirectory: result.value || null });
    queueMicrotask(() => {
      workingDirectoryRef?.focus();
      workingDirectoryRef?.setSelectionRange(result.caret, result.caret);
    });
  };

  return (
    <div class="settings-toolbar-action-editor">
      <label class="settings-dialog-field">
        <span>Action target</span>
        <Select
          ariaLabel="Toolbar action target"
          value={props.item.action.kind}
          options={[
            { value: "tychoCommand", label: "Tycho command" },
            { value: "executable", label: "Executable" },
            { value: "pluginCommand", label: "Plugin command" },
          ]}
          onChange={(value) => setActionKind(value as MainToolbarAction["kind"])}
        />
      </label>
      <Show when={tychoAction()}>
        {(action) => (
          <label class="settings-dialog-field">
            <span>Command</span>
            <Select
              ariaLabel="Tycho command"
              value={action().commandId}
              options={commands().map((command) => ({ value: command.id, label: command.label }))}
              onChange={(commandId) => updateAction({ kind: "tychoCommand", commandId })}
            />
          </label>
        )}
      </Show>
      <Show when={pluginAction()}>
        {(action) => (
          <>
            <label class="settings-dialog-field">
              <span>Plugin command ID</span>
              <input value={action().commandId} onInput={(event) => updateAction({ kind: "pluginCommand", commandId: event.currentTarget.value })} />
            </label>
            <Show when={isTauriRuntime() && pluginCommandOptions().length > 1}>
              <label class="settings-dialog-field">
                <span>Loaded plugin command</span>
                <Select
                  ariaLabel="Loaded plugin command"
                  value=""
                  options={pluginCommandOptions()}
                  onChange={(commandId) => { if (commandId) updateAction({ kind: "pluginCommand", commandId }); }}
                />
              </label>
            </Show>
          </>
        )}
      </Show>
      <Show when={executableAction()}>
        {(action) => (
          <>
            <For each={["windows", "linux", "macos"] as const}>
              {(platform) => (
                <div class="settings-toolbar-executable-row">
                  <label class="settings-dialog-field">
                    <span>{platform[0].toUpperCase() + platform.slice(1)} executable</span>
                    <input
                      value={action().executables[platform] ?? ""}
                      onInput={(event) => {
                        updateAction({
                          ...action(),
                          executables: { ...action().executables, [platform]: event.currentTarget.value || undefined },
                        });
                        props.onStatusChange?.("");
                      }}
                    />
                  </label>
                  <button type="button" class="settings-dialog-icon-btn" title="Choose executable" aria-label={`Choose ${platform} executable`} disabled={!isTauriRuntime()} onClick={() => void chooseExecutable(platform)}>
                    <ProductIcon icon="folder-opened" />
                  </button>
                </div>
              )}
            </For>
            <label class="settings-dialog-field">
              <span>Launch</span>
              <Select
                ariaLabel="Executable launch mode"
                value={action().launch ?? "contained"}
                options={[
                  { value: "contained", label: "Wait for exit" },
                  { value: "detached", label: "Open and keep running" },
                ]}
                onChange={(value) => {
                  const { launch: _previous, ...rest } = action();
                  updateAction(value === "detached" ? { ...rest, launch: "detached" } : rest);
                  props.onStatusChange?.("Changing the launch mode needs a new approval.");
                }}
              />
            </label>
            <div class="settings-toolbar-approval-notice">
              <ProductIcon icon="shield" />
              <div>
                <strong>Local approval required before first run</strong>
                <span>{props.approvalInstruction ?? "Saving approves the executable for this profile and toolbar item."}</span>
              </div>
            </div>
            <div class="settings-dialog-field">
              <label for={argumentsId}>Arguments, one per line</label>
              <div class="settings-toolbar-template-variables" aria-label="Argument template variables">
                <For each={MAIN_TOOLBAR_TEMPLATE_VARIABLES}>{(variable) => (
                  <button
                    type="button"
                    class="settings-toolbar-lua-variable-chip settings-toolbar-template-variable"
                    title={variable.description}
                    onClick={() => insertArgumentVariable(variable.name, variable.cardinality)}
                  >
                    <ProductIcon icon="add" />{`\${${variable.name}}`}
                  </button>
                )}</For>
              </div>
              <textarea id={argumentsId} ref={argumentsRef} value={action().arguments.join("\n")} onInput={(event) => updateAction({ ...action(), arguments: event.currentTarget.value.split("\n") })} />
            </div>
            <div class="settings-dialog-field">
              <label for={workingDirectoryId}>Working directory</label>
              <div class="settings-toolbar-template-variables" aria-label="Working directory template variables">
                <For each={MAIN_TOOLBAR_TEMPLATE_VARIABLES.filter((variable) => variable.path)}>{(variable) => (
                  <button
                    type="button"
                    class="settings-toolbar-lua-variable-chip settings-toolbar-template-variable"
                    title={variable.description}
                    onClick={() => insertWorkingDirectoryVariable(variable.name)}
                  >
                    <ProductIcon icon="add" />{`\${${variable.name}}`}
                  </button>
                )}</For>
              </div>
              <input id={workingDirectoryId} ref={workingDirectoryRef} value={action().workingDirectory ?? ""} onInput={(event) => updateAction({ ...action(), workingDirectory: event.currentTarget.value || null })} />
            </div>
            <div class="settings-toolbar-preview">
              <strong>Template preview</strong>
              <For each={action().arguments}>{(argument) => <code>{previewMainToolbarTemplate(argument, currentToolbarPlatform())}</code>}</For>
              <Show when={action().workingDirectory}>{(cwd) => <code>cwd: {previewMainToolbarTemplate(cwd(), currentToolbarPlatform())}</code>}</Show>
            </div>
          </>
        )}
      </Show>
    </div>
  );
}