import { For, Show, batch, createMemo, createSignal, type JSX } from "solid-js";
import type { ToolbarSurface } from "../../types/tauri.types";
import { commandRegistry } from "../state/commandRegistry";
import { workspaceStore } from "../state/workspaceStore";
import type { MainToolbarAction, MainToolbarButtonItem } from "../utils/mainToolbarConfigHelpers";
import { executableForCurrentPlatform } from "../utils/toolbarExecutableActions";
import { toolbarLuaItemId } from "../utils/toolbarLuaActions";
import { MAIN_TOOLBAR_COMMANDS, PANE_ACTION_BAR_COMMANDS } from "../utils/mainToolbarConfigHelpers";
import { MainToolbarActionEditor } from "./MainToolbarActionEditor";
import { Select } from "./Select";
import { ProgramTest } from "./ToolbarProgramFields";
import "./ToolbarButtonFields.css";

interface ButtonFieldsProps {
  item: MainToolbarButtonItem;
  surface: ToolbarSurface;
  onChange: (item: MainToolbarButtonItem) => void;
  saved: boolean;
  onStatusChange: (message: string) => void;
}

const modifiers = ["control", "alt", "shift", "meta"];
const gestures = Array.from({ length: 16 }, (_, mask) => {
  const keys = modifiers.filter((_, index) => mask & (1 << index));
  const labels = keys.map((key) => (key === "control" ? "Ctrl" : key[0].toUpperCase() + key.slice(1)));
  return ["primary", "middle"].map((button) => ({
    value: [button, ...keys].join("+"),
    label: [...labels, button === "primary" ? "Primary click" : "Middle click"].join(" + "),
  }));
}).flat();

export function gestureLabel(slot: string): string {
  return gestures.find(({ value }) => value === slot)?.label ?? slot;
}

function actionLabel(action: MainToolbarAction): string {
  switch (action.kind) {
    case "executable":
      return executableForCurrentPlatform(action.executables) || "Program";
    case "folder":
      return action.path || "Folder";
    case "document":
      return action.path || "Document";
    default:
      return commandRegistry.get(action.commandId)?.label || action.commandId || "Choose a command";
  }
}

function actionSummary(action: Exclude<MainToolbarAction, { kind: "executable" }>): string {
  if ("path" in action)
    return `${action.kind === "folder" ? "Navigate to folder" : "Open document"}: ${action.path || "[missing path]"}`;
  const kind = action.kind === "tychoCommand"
    ? "Tycho command"
    : toolbarLuaItemId(action.commandId) ? "Personal Lua script" : "Plugin command";
  const label = commandRegistry.get(action.commandId)?.label;
  return `${kind}: ${label ? `${label} · ` : ""}${action.commandId || "[missing command]"}`;
}

function TestButton(props: ButtonFieldsProps & { slot: string; action: MainToolbarAction }): JSX.Element {
  const current = createMemo(() => ({
    item: props.item,
    action: props.action,
    surface: props.surface,
    slot: props.slot,
    saved: props.saved,
    profile: workspaceStore.getActiveProfileName() ?? "Default",
  }));
  const [preview, setPreview] = createSignal<{ target: ReturnType<typeof current> }>();
  return (
    <>
      <button
        type="button"
        class="settings-dialog-secondary-button"
        onClick={() => setPreview({ target: current() })}
      >
        Test Button
      </button>
      <Show when={preview()?.target === current() && preview()} keyed>
        {({ target }) => {
          const { action, item, surface, slot } = target;
          return (
            <div class="settings-toolbar-preview toolbar-button-test" role="region" aria-label="Button preview">
              <strong role="status">Preview · {gestureLabel(slot)}</strong>
              <span>{target.profile} · {target.saved ? "Saved" : "Draft"}</span>
              {action.kind === "executable" ? (
                <ProgramTest item={item} action={action} surface={surface} slot={slot} />
              ) : (
                <>
                  <span>Preview only. No action was performed.</span>
                  <code>{actionSummary(action)}</code>
                </>
              )}
            </div>
          );
        }}
      </Show>
    </>
  );
}

export function ToolbarButtonFields(props: ButtonFieldsProps): JSX.Element {
  return (
    <Show when={props.item.id} keyed>
      {(_id) => <ButtonActions {...props} />}
    </Show>
  );
}

function ButtonActions(props: ButtonFieldsProps): JSX.Element {
  const [selected, setSelected] = createSignal("primary");
  let suggestedLabel = "New action";
  let suggestedIcon = "tools";
  let addButton: HTMLButtonElement | undefined;
  const bindings = () => props.item.bindings ?? [];
  const alternate = createMemo(() => bindings().find(({ slot }) => slot === selected()));
  const slot = () => alternate()?.slot ?? "primary";
  const action = () => alternate()?.action ?? props.item.action;
  const availableGestures = createMemo(() =>
    gestures.slice(1).filter(({ value }) => !bindings().some((binding) => binding.slot === value)),
  );
  const select = (value: string) => {
    setSelected(value);
    props.onStatusChange("");
  };
  const changeAction = (next: MainToolbarAction) => {
    const item = props.item;
    const command =
      next.kind === "tychoCommand"
        ? [...MAIN_TOOLBAR_COMMANDS, ...PANE_ACTION_BAR_COMMANDS].find((c) => c.id === next.commandId)
        : undefined;
    const path =
      "path" in next
        ? next.path
        : next.kind === "executable"
          ? executableForCurrentPlatform(next.executables)
          : undefined;
    const label =
      path?.split(/[\\/]/).filter(Boolean).pop() ||
      ("commandId" in next ? commandRegistry.get(next.commandId)?.label : undefined);
    const icon =
      command?.icon ??
      (next.kind === "folder" ? "folder-opened" : next.kind === "document" ? "go-to-file" : "tools");
    if (slot() === "primary") {
      const updateLabel = item.label === suggestedLabel && label;
      const updateIcon = item.icon === suggestedIcon;
      if (updateLabel) suggestedLabel = label;
      if (updateIcon) suggestedIcon = icon;
      props.onChange({
        ...item,
        action: next,
        label: updateLabel ? suggestedLabel : item.label,
        icon: updateIcon ? suggestedIcon : item.icon,
      });
      return;
    }
    props.onChange({
      ...item,
      bindings: bindings().map((binding) =>
        binding.slot === slot() ? { ...binding, action: next } : binding,
      ),
    });
  };
  const addGesture = () => {
    const gesture = availableGestures()[0];
    if (!gesture) return;
    props.onChange({
      ...props.item,
      bindings: [...bindings(), { slot: gesture.value, action: { kind: "tychoCommand", commandId: "" } }],
    });
    select(gesture.value);
  };
  const changeGesture = (value: string) => {
    if (!availableGestures().some((gesture) => gesture.value === value)) return;
    batch(() => {
      props.onChange({
        ...props.item,
        bindings: bindings().map((binding) =>
          binding.slot === slot() ? { ...binding, slot: value } : binding,
        ),
      });
      select(value);
    });
  };
  const removeGesture = () => {
    const remaining = bindings().filter((binding) => binding.slot !== slot());
    const { bindings: _bindings, ...base } = props.item;
    props.onChange(remaining.length ? { ...base, bindings: remaining } : base);
    select("primary");
    addButton?.focus();
  };

  return (
    <div class="toolbar-button-fields">
      <details
        onToggle={(event) => {
          if (!event.currentTarget.open) select("primary");
        }}
      >
        <summary>Advanced · Alternate gestures ({bindings().length})</summary>
        <div class="toolbar-gesture-list" role="group" aria-label="Button actions">
          <For each={["primary", ...bindings().map((binding) => binding.slot)]}>
            {(value) => (
              <button
                type="button"
                class="settings-dialog-secondary-button"
                data-slot={value}
                aria-pressed={slot() === value}
                onClick={() => select(value)}
              >
                {gestureLabel(value)} ·{" "}
                {actionLabel(bindings().find((entry) => entry.slot === value)?.action ?? props.item.action)}
              </button>
            )}
          </For>
          <button
            ref={addButton}
            type="button"
            class="settings-dialog-secondary-button"
            disabled={!availableGestures().length}
            onClick={addGesture}
          >
            Add alternate gesture
          </button>
          <Show when={alternate()}>
            <label class="settings-dialog-field">
              <span>Gesture</span>
              <Select
                ariaLabel="Gesture"
                value={slot()}
                options={[{ value: slot(), label: gestureLabel(slot()) }, ...availableGestures()]}
                onChange={changeGesture}
              />
            </label>
            <button type="button" class="settings-dialog-secondary-button" onClick={removeGesture}>
              Remove gesture
            </button>
          </Show>
        </div>
      </details>
      <strong>{gestureLabel(slot())}</strong>
      <Show when={slot()} keyed>
        {(value) => (
          <MainToolbarActionEditor
            itemId={props.item.id}
            surface={props.surface}
            saved={props.saved}
            slot={value}
            action={action()}
            onChange={changeAction}
            onStatusChange={props.onStatusChange}
          />
        )}
      </Show>
      <TestButton {...props} slot={slot()} action={action()} />
    </div>
  );
}
