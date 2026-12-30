import { Show, createMemo, createSignal, type JSX } from "solid-js";
import type { ToolbarSurface } from "../../types/tauri.types";
import { commandRegistry } from "../state/commandRegistry";
import { packagedLuaStore } from "../state/packagedLuaStore";
import { personalLuaStore } from "../state/personalLuaStore";
import type { Command } from "../utils/commandRegistryHelpers";
import {
  MAIN_TOOLBAR_COMMANDS,
  PANE_ACTION_BAR_COMMANDS,
  type MainToolbarAction,
} from "../utils/mainToolbarConfigHelpers";
import { toolbarLuaCommandId, toolbarLuaItemId } from "../utils/toolbarLuaActions";
import { Select } from "./Select";
import { ToolbarPathField, ToolbarProgramFields } from "./ToolbarProgramFields";
import { ToolbarScriptFields } from "./ToolbarScriptFields";

function suggested(command: Command, surface: ToolbarSurface): boolean {
  if (surface === "workspaceToolbar")
    return /^view\.(fileLister\.|density|controlLayout\.|controlVisibility\.)/.test(command.id);
  const suggestions = surface === "paneActionBar" ? PANE_ACTION_BAR_COMMANDS : MAIN_TOOLBAR_COMMANDS;
  return suggestions.some(({ id }) => id === command.id);
}

function unavailable(command: Command): string {
  if (command.when?.() !== false) return "";
  if (/^panes\.(copy|move)/.test(command.id)) return "Split the view and select items in the source pane.";
  if (/^(view\.(swapPanes|mirrorPane|focusOtherPane)|panes\.selectSameNames)$/.test(command.id))
    return "Requires split view.";
  if (/^edit\.(copy|moveTo|cut|delete|duplicate|rename)/.test(command.id))
    return "Check the focused pane selection.";
  return "Unavailable in the current context.";
}

function pluginCommands() {
  return [
    ...(personalLuaStore.status().loaded ? personalLuaStore.commands() : []),
    ...packagedLuaStore
      .plugins()
      .filter((plugin) => plugin.loaded)
      .flatMap((plugin) => packagedLuaStore.descriptors()[plugin.id] ?? []),
  ];
}

function CommandFields(props: {
  surface: ToolbarSurface;
  commandId: string;
  onChange: (id: string) => void;
}): JSX.Element {
  const [search, setSearch] = createSignal("");
  const commands = createMemo(() => {
    const plugins = new Set(pluginCommands().map(({ id }) => id));
    return commandRegistry
      .commands()
      .filter(
        ({ id, label, visible }) =>
          /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id) &&
          label.trim() &&
          !id.startsWith("internal.") &&
          !plugins.has(id) &&
          visible?.() !== false,
      )
      .map((command) => ({
        ...command,
        suggested: suggested(command, props.surface),
        reason: unavailable(command),
      }))
      .sort((a, b) => Number(b.suggested) - Number(a.suggested) || a.label.localeCompare(b.label));
  });
  const selected = createMemo(() => commands().find(({ id }) => id === props.commandId));
  const matches = createMemo(() => {
    const query = search().trim().toLowerCase();
    return commands().filter(({ label, category, id }) =>
      `${label} ${category} ${id}`.toLowerCase().includes(query),
    );
  });
  const choose = (id: string) => {
    props.onChange(id);
    setSearch("");
  };
  const options = createMemo(() => {
    const choices = matches().map((command) => ({
      value: command.id,
      label: [
        command.suggested ? "Suggested" : null,
        command.category,
        command.label,
        command.keybinding,
        command.reason ? "Unavailable now" : null,
      ]
        .filter(Boolean)
        .join(" · "),
    }));
    return choices.some(({ value }) => value === props.commandId)
      ? choices
      : [
          {
            value: props.commandId,
            disabled: true,
            label: choices.length ? "Choose a command" : "No matching commands",
          },
          ...choices,
        ];
  });
  return (
    <>
      <label class="settings-dialog-field">
        <span>Search commands</span>
        <input
          value={search()}
          placeholder="Label, category or command ID"
          onInput={(event) => setSearch(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (!event.isComposing && event.key === "Enter" && search().trim()) {
              event.preventDefault();
              event.stopPropagation();
              if (matches().length) choose(matches()[0].id);
            }
          }}
        />
      </label>
      <Show when={search().trim()}>
        <span class="settings-dialog-hint" role="status">
          {matches().length
            ? `${matches().length} matches · Enter selects ${matches()[0].label}`
            : "No matching commands"}
        </span>
      </Show>
      <label class="settings-dialog-field">
        <span>Command</span>
        <Select ariaLabel="Tycho command" value={props.commandId} options={options()} onChange={choose} />
      </label>
      <Show when={props.commandId}>
        <span class="settings-dialog-hint">
          {props.commandId} ·{" "}
          {selected()?.reason || (selected() ? "Available" : "Command is hidden or not registered.")}
        </span>
      </Show>
    </>
  );
}

function PluginFields(props: {
  commandId: string;
  onChange: (id: string) => void;
  onStatusChange: (message: string) => void;
}): JSX.Element {
  const options = createMemo(() =>
    pluginCommands().map(({ id, label }) => ({ value: id, label: `${label} · ${id}` })),
  );
  const managed = createMemo(() => toolbarLuaItemId(props.commandId));
  const status = createMemo(() => {
    if (!props.commandId) return "";
    const command = commandRegistry.get(props.commandId);
    if (!command || !options().some(({ value }) => value === props.commandId)) {
      return "This command is not loaded. Enable or reload its provider to use it.";
    }
    return [command.keybinding, unavailable(command)].filter(Boolean).join(" · ");
  });
  return (
    <>
      <label class="settings-dialog-field">
        <span>Plugin command ID</span>
        <input value={props.commandId} onInput={(event) => props.onChange(event.currentTarget.value)} />
      </label>
      <Show when={options().length}>
        <label class="settings-dialog-field">
          <span>Loaded plugin command</span>
          <Select
            ariaLabel="Loaded plugin command"
            value=""
            options={[{ value: "", label: "Select a loaded plugin command", disabled: true }, ...options()]}
            onChange={props.onChange}
          />
        </label>
      </Show>
      <Show when={status()}>
        <p class="settings-dialog-hint">{status()}</p>
      </Show>
      <Show when={managed()} keyed>
        {(originalId) => (
          <ToolbarScriptFields originalId={originalId} onStatusChange={props.onStatusChange} />
        )}
      </Show>
    </>
  );
}

export function MainToolbarActionEditor(props: {
  itemId: string;
  surface: ToolbarSurface;
  saved: boolean;
  slot: string;
  action: MainToolbarAction;
  onChange: (action: MainToolbarAction) => void;
  onStatusChange: (message: string) => void;
}): JSX.Element {
  const command = createMemo(() => (props.action.kind === "tychoCommand" ? props.action : null));
  const plugin = createMemo(() => (props.action.kind === "pluginCommand" ? props.action : null));
  const program = createMemo(() => (props.action.kind === "executable" ? props.action : null));
  const path = createMemo(() =>
    props.action.kind === "folder" || props.action.kind === "document" ? props.action : null,
  );
  const target = () => (toolbarLuaItemId(plugin()?.commandId ?? "") ? "script" : props.action.kind);
  const chooseTarget = (kind: string) => {
    if (kind === target()) return;
    props.onStatusChange("");
    switch (kind) {
      case "tychoCommand":
      case "pluginCommand":
        props.onChange({ kind, commandId: "" });
        break;
      case "folder":
      case "document":
        props.onChange({ kind, path: "" });
        break;
      case "executable":
        props.onChange({ kind, executables: {}, arguments: [], workingDirectory: null });
        break;
      case "script": {
        const suffix = props.slot === "primary" ? "" : `.${props.slot.replace(/\+/g, ".")}`;
        const commandId =
          toolbarLuaCommandId(props.itemId + suffix) ?? toolbarLuaCommandId(crypto.randomUUID())!;
        props.onChange({ kind: "pluginCommand", commandId });
        break;
      }
    }
  };

  return (
    <div class="settings-toolbar-action-editor">
      <label class="settings-dialog-field">
        <span>Action target</span>
        <Select
          ariaLabel="Toolbar action target"
          value={target()}
          options={[
            { value: "tychoCommand", label: "Tycho command" },
            { value: "executable", label: "Program (Executable)" },
            { value: "folder", label: "Folder" },
            { value: "document", label: "Document" },
            { value: "pluginCommand", label: "Plugin command" },
            { value: "script", label: "Personal Lua script" },
          ]}
          onChange={chooseTarget}
        />
      </label>
      <Show when={command()}>
        {(action) => (
          <CommandFields
            surface={props.surface}
            commandId={action().commandId}
            onChange={(commandId) => props.onChange({ kind: "tychoCommand", commandId })}
          />
        )}
      </Show>
      <Show when={plugin()}>
        {(action) => (
          <PluginFields
            commandId={action().commandId}
            onChange={(commandId) => props.onChange({ kind: "pluginCommand", commandId })}
            onStatusChange={props.onStatusChange}
          />
        )}
      </Show>
      <Show when={path()}>
        {(action) => (
          <>
            <ToolbarPathField
              label={action().kind === "folder" ? "Folder path" : "Document path"}
              directory={action().kind === "folder"}
              value={action().path}
              onChange={(value) => props.onChange({ ...action(), path: value })}
              onStatusChange={props.onStatusChange}
            />
            <p class="settings-dialog-hint">
              {action().kind === "folder"
                ? "Navigate to this folder in the focused pane."
                : "Open an ordinary document in its default app. For executables use Program."}
            </p>
          </>
        )}
      </Show>
      <Show when={program()}>
        {(action) => (
          <ToolbarProgramFields
            itemId={props.itemId}
            action={action()}
            surface={props.surface}
            saved={props.saved}
            slot={props.slot}
            onChange={props.onChange}
            onStatusChange={props.onStatusChange}
          />
        )}
      </Show>
    </div>
  );
}
