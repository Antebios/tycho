import { For, Show, createMemo, createSignal, type JSX } from "solid-js";
import { settingsStore } from "../state/settingsStore";
import type { ToolbarSurface } from "../../types/tauri.types";
import { isTauriRuntime } from "../utils/tauri";
import {
  addMainToolbarItem,
  duplicateMainToolbarItem,
  isValidMainToolbarConfig,
  MAIN_TOOLBAR_COMMANDS,
  MAX_MAIN_TOOLBAR_ITEMS,
  MAX_PANE_ACTION_BAR_ITEMS,
  moveMainToolbarItem,
  normalizeMainToolbarConfig,
  normalizePaneActionBarConfig,
  PANE_ACTION_BAR_COMMANDS,
  paneActionBarItemCount,
  removeMainToolbarItem,
  updateMainToolbarItem,
  validateMainToolbarConfig,
  type MainToolbarAction,
  type MainToolbarConfig,
  type MainToolbarItem,
  type MainToolbarMenuItem,
} from "../utils/mainToolbarConfigHelpers";
import {
  approveToolbarExecutable,
  executableForCurrentPlatform,
} from "../utils/toolbarExecutableActions";
import { MainToolbarActionEditor } from "./MainToolbarActionEditor";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";
import { ProductIconPicker } from "./ProductIconPicker";

/** One toolbar surface for the shared editor (ADR-027: main toolbar and Pane Action Bar). */
export interface ToolbarSurfaceBinding {
  surface: ToolbarSurface;
  /** Names the surface in messages, e.g. "Main Toolbar". */
  title: string;
  config: () => MainToolbarConfig;
  setConfig: (config: MainToolbarConfig) => void;
  reset: () => void;
  normalize: (value: unknown) => MainToolbarConfig;
  maxItems: number;
  /** Tycho commands this toolbar offers. */
  commands: readonly { id: string; label: string; icon: string }[];
}

export const mainToolbarBinding: ToolbarSurfaceBinding = {
  surface: "mainToolbar",
  title: "Main Toolbar",
  config: () => settingsStore.state.mainToolbarConfig,
  setConfig: (config) => settingsStore.setMainToolbarConfig(config),
  reset: () => settingsStore.resetMainToolbarConfig(),
  normalize: normalizeMainToolbarConfig,
  maxItems: MAX_MAIN_TOOLBAR_ITEMS,
  commands: MAIN_TOOLBAR_COMMANDS,
};

export const paneActionBarBinding: ToolbarSurfaceBinding = {
  surface: "paneActionBar",
  title: "Pane Action Bar",
  config: () => settingsStore.state.paneActionBarConfig,
  setConfig: (config) => settingsStore.setPaneActionBarConfig(config),
  reset: () => settingsStore.resetPaneActionBarConfig(),
  normalize: normalizePaneActionBarConfig,
  maxItems: MAX_PANE_ACTION_BAR_ITEMS,
  commands: PANE_ACTION_BAR_COMMANDS,
};

function findItem(items: MainToolbarItem[], id: string): MainToolbarItem | null {
  for (const item of items) {
    if (item.id === id) return item;
    if (item.kind === "menu") {
      const child = findItem(item.children, id);
      if (child) return child;
    }
  }
  return null;
}

function replaceItem(items: MainToolbarItem[], itemId: string, replacement: MainToolbarItem): MainToolbarItem[] {
  return items.map((item) => {
    if (item.id === itemId) return replacement;
    return item.kind === "menu"
      ? { ...item, children: replaceItem(item.children, itemId, replacement) }
      : item;
  });
}

function freshItemId(items: MainToolbarItem[], kind: MainToolbarItem["kind"]): string {
  const existing = new Set<string>();
  const collect = (list: MainToolbarItem[]) => {
    for (const item of list) {
      existing.add(item.id);
      if (item.kind === "menu") collect(item.children);
    }
  };
  collect(items);
  let suffix = 1;
  let id = `custom.${kind}`;
  while (existing.has(id)) id = `custom.${kind}.${++suffix}`;
  return id;
}

function ToolbarTree(props: {
  binding: ToolbarSurfaceBinding;
  items: MainToolbarItem[];
  depth?: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}): JSX.Element {
  const depth = () => props.depth ?? 0;
  const move = (itemId: string, direction: "up" | "down") =>
    props.binding.setConfig(moveMainToolbarItem(props.binding.config(), itemId, direction));
  return (
    <div class="settings-toolbar-tree" role={depth() === 0 ? "tree" : "group"}>
      <For each={props.items}>
        {(item, index) => (
          <>
            <div
              class={`settings-toolbar-tree-row${props.selectedId === item.id ? " is-selected" : ""}`}
              style={{ "padding-left": `${depth() * 18 + 6}px` }}
              role="treeitem"
              aria-level={depth() + 1}
              aria-selected={props.selectedId === item.id}
              onClick={() => props.onSelect(item.id)}
            >
              <span class="settings-toolbar-tree-kind">
                {item.kind === "menu" ? "Menu" : item.kind === "button" ? "Button" : "Divider"}
              </span>
              <span class="settings-toolbar-tree-label">
                {item.kind === "separator" ? item.id : item.label}
              </span>
              <button
                type="button"
                class="settings-dialog-icon-btn"
                title="Move up"
                aria-label={`Move ${item.id} up`}
                disabled={index() === 0}
                onClick={(event) => {
                  event.stopPropagation();
                  move(item.id, "up");
                }}
              ><ProductIcon icon="arrow-up" /></button>
              <button
                type="button"
                class="settings-dialog-icon-btn"
                title="Move down"
                aria-label={`Move ${item.id} down`}
                disabled={index() === props.items.length - 1}
                onClick={(event) => {
                  event.stopPropagation();
                  move(item.id, "down");
                }}
              ><ProductIcon icon="arrow-down" /></button>
            </div>
            <Show when={item.kind === "menu" && item.children.length > 0}>
              <ToolbarTree
                binding={props.binding}
                items={(item as MainToolbarMenuItem).children}
                depth={depth() + 1}
                selectedId={props.selectedId}
                onSelect={props.onSelect}
              />
            </Show>
          </>
        )}
      </For>
    </div>
  );
}

/**
 * The toolbar editor shared by Main Toolbar and Pane Action Bar settings
 * (ADR-027): the item tree, the item inspector with approval, and JSON
 * import, export, and reset.
 */
export function ToolbarItemsEditor(props: { binding: ToolbarSurfaceBinding }): JSX.Element {
  const binding = props.binding;
  const [selectedId, setSelectedId] = createSignal<string | null>(null);
  const [draftItem, setDraftItem] = createSignal<MainToolbarItem | null>(null);
  const [transferText, setTransferText] = createSignal("");
  const [transferError, setTransferError] = createSignal("");
  const [itemStatus, setItemStatus] = createSignal("");
  const selectedButton = createMemo(() => {
    const item = draftItem();
    return item?.kind === "button" ? item : null;
  });
  const executableAction = createMemo(() => {
    const action = selectedButton()?.action;
    return action?.kind === "executable" ? action : null;
  });
  const draftConfig = createMemo(() => {
    const item = draftItem();
    const id = selectedId();
    return item && id
      ? { ...binding.config(), items: replaceItem(binding.config().items, id, item) }
      : binding.config();
  });
  const selectedIssues = createMemo(() => validateMainToolbarConfig(draftConfig()).filter((issue) => issue.itemId === selectedId()));
  const selectedParent = () => draftItem()?.kind === "menu" ? selectedId() : null;
  const full = () => paneActionBarItemCount(binding.config()) >= binding.maxItems;

  const selectItem = (id: string) => {
    setSelectedId(id);
    setDraftItem(findItem(binding.config().items, id));
    setItemStatus("");
  };

  const addItem = (kind: MainToolbarItem["kind"]) => {
    if (full()) return;
    const id = freshItemId(binding.config().items, kind);
    const action: MainToolbarAction = { kind: "tychoCommand", commandId: binding.commands[0].id };
    const item: MainToolbarItem = kind === "separator"
      ? { kind, id }
      : kind === "menu"
        ? { kind, id, label: "New menu", icon: "list-tree", enabled: true, children: [] }
        : { kind, id, label: "New action", icon: "tools", enabled: true, action };
    binding.setConfig(addMainToolbarItem(binding.config(), selectedParent(), item));
    setSelectedId(id);
    setDraftItem(item);
  };

  const updateSelected = (updater: (item: MainToolbarItem) => MainToolbarItem) => {
    setDraftItem((item) => item ? updater(item) : item);
  };

  const applyDraft = async () => {
    const id = selectedId();
    const item = draftItem();
    if (!id || !item || selectedIssues().length > 0) return;
    if (item.kind === "button" && item.action.kind === "executable" && isTauriRuntime()) {
      const executable = executableForCurrentPlatform(item.action.executables);
      if (executable) {
        try {
          await approveToolbarExecutable(id, executable, {
            surface: binding.surface,
            launch: item.action.launch ?? "contained",
          });
        } catch (error) {
          setItemStatus(error instanceof Error ? error.message : String(error));
          return;
        }
      }
    }
    binding.setConfig(updateMainToolbarItem(binding.config(), id, () => item));
    setDraftItem(item);
    setItemStatus(item.kind === "button" && item.action.kind === "executable"
      ? `Changes applied. The executable is approved for this profile and ${binding.title} item.`
      : "Item changes applied.");
  };

  const importConfiguration = () => {
    try {
      const parsed = JSON.parse(transferText()) as unknown;
      if (!parsed || typeof parsed !== "object" || (parsed as { schemaVersion?: unknown }).schemaVersion !== 1) {
        throw new Error("Import must contain a schema-version 1 toolbar configuration.");
      }
      if (!isValidMainToolbarConfig(parsed)) {
        throw new Error("Import contains invalid or unsupported toolbar fields.");
      }
      if (paneActionBarItemCount(parsed) > binding.maxItems) {
        throw new Error(`The ${binding.title} holds up to ${binding.maxItems} items.`);
      }
      binding.setConfig(binding.normalize(parsed));
      setSelectedId(null);
      setDraftItem(null);
      setTransferError("");
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : "Toolbar JSON is invalid.");
    }
  };

  return (
    <>
      <div class="settings-toolbar-preview" role="group" aria-label={`${binding.title} draft preview`}>
        <span>{binding.title} · Preview</span>
        <For each={draftConfig().items}>
          {(item) => item.kind === "separator" ? <span class="toolbar-preview-divider" /> : (
            <span title={item.label} classList={{ "is-disabled": !item.enabled }}>
              <ToolbarIcon icon={item.icon} />
              <Show when={draftConfig().displayMode === "iconAndLabel"}>{item.label}</Show>
              <Show when={item.kind === "menu"}><ProductIcon icon="chevron-down" /></Show>
            </span>
          )}
        </For>
        <Show when={draftItem()} keyed>
          {(item) => <strong>{item.kind === "separator" ? "Divider" : item.label}</strong>}
        </Show>
      </div>
      <div class="settings-toolbar-layout">
        <div>
          <div class="settings-toolbar-actions" role="toolbar" aria-label="Add toolbar item">
            <button type="button" class="settings-dialog-btn" disabled={full()} onClick={() => addItem("button")}><ProductIcon icon="add" /> Button</button>
            <button type="button" class="settings-dialog-btn" disabled={full()} onClick={() => addItem("menu")}><ProductIcon icon="list-tree" /> Menu</button>
            <button type="button" class="settings-dialog-btn" disabled={full()} onClick={() => addItem("separator")}>Separator</button>
          </div>
          <Show when={full()}>
            <p class="settings-dialog-hint">The {binding.title} holds up to {binding.maxItems} items.</p>
          </Show>
          <ToolbarTree binding={binding} items={binding.config().items} selectedId={selectedId()} onSelect={selectItem} />
        </div>
        <div class="settings-toolbar-inspector">
          <Show when={draftItem()} fallback={<p class="settings-dialog-hint">Select an item to edit its details.</p>}>
            {(item) => (
              <>
                <div class="settings-toolbar-inspector-heading">
                  <strong>{draftItem()?.kind === "separator" ? "Separator" : (draftItem() as Exclude<MainToolbarItem, { kind: "separator" }>).label}</strong>
                  <div>
                    <button type="button" class="settings-dialog-icon-btn" title="Duplicate" aria-label="Duplicate selected toolbar item" disabled={full()} onClick={() => binding.setConfig(duplicateMainToolbarItem(binding.config(), item().id))}><ProductIcon icon="copy" /></button>
                    <button type="button" class="settings-dialog-icon-btn" title="Remove" aria-label="Remove selected toolbar item" onClick={() => { binding.setConfig(removeMainToolbarItem(binding.config(), item().id)); setSelectedId(null); setDraftItem(null); }}><ProductIcon icon="trash" /></button>
                  </div>
                </div>
                <Show when={item().kind !== "separator"}>
                  <label class="settings-dialog-checkbox"><input type="checkbox" checked={(draftItem() as Exclude<MainToolbarItem, { kind: "separator" }>).enabled} onChange={(event) => updateSelected((current) => current.kind === "separator" ? current : { ...current, enabled: event.currentTarget.checked })} />Enabled</label>
                  <label class="settings-dialog-field"><span>Label</span><input value={(draftItem() as Exclude<MainToolbarItem, { kind: "separator" }>).label} onInput={(event) => updateSelected((current) => current.kind === "separator" ? current : { ...current, label: event.currentTarget.value })} /></label>
                  <div class="settings-dialog-field">
                    <span>Product icon</span>
                    <ProductIconPicker
                      value={(draftItem() as Exclude<MainToolbarItem, { kind: "separator" }>).icon ?? null}
                      onChange={(icon) => updateSelected((current) => current.kind === "separator" ? current : { ...current, icon })}
                      allowRawIcons
                    />
                  </div>
                </Show>
                <Show when={selectedButton()}>
                  {(button) => (
                    <MainToolbarActionEditor
                      item={button()}
                      commands={binding.commands}
                      onChange={(updated) => setDraftItem(updated)}
                      onStatusChange={setItemStatus}
                      approvalInstruction={`Choose Apply and Approve Executable below. Approval is remembered for this profile, the ${binding.title}, this item, and its launch mode.`}
                    />
                  )}
                </Show>
                <For each={selectedIssues()}>{(issue) => <p class="settings-toolbar-error" role="alert">{issue.message}</p>}</For>
                <button type="button" class="settings-dialog-btn" disabled={selectedIssues().length > 0} onClick={() => void applyDraft()}>{executableAction() && isTauriRuntime() && executableForCurrentPlatform(executableAction()!.executables) ? "Apply and Approve Executable" : "Apply Item Changes"}</button>
                <Show when={itemStatus()}><p class="settings-dialog-hint" role="status">{itemStatus()}</p></Show>
              </>
            )}
          </Show>
        </div>
      </div>
      <div class="settings-toolbar-transfer">
        <label class="settings-dialog-field"><span>Toolbar configuration JSON</span><textarea value={transferText()} onInput={(event) => setTransferText(event.currentTarget.value)} /></label>
        <div class="settings-toolbar-actions">
          <button type="button" class="settings-dialog-btn" onClick={() => { setTransferText(JSON.stringify(binding.config(), null, 2)); setTransferError(""); }}>Export</button>
          <button type="button" class="settings-dialog-btn" onClick={importConfiguration}>Import</button>
          <button type="button" class="settings-popover-more" onClick={() => { binding.reset(); setSelectedId(null); setDraftItem(null); }}>Reset to Defaults</button>
        </div>
        <Show when={transferError()}><p class="settings-toolbar-error" role="alert">{transferError()}</p></Show>
      </div>
    </>
  );
}
