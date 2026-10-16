import { For, Show, createMemo, createSignal, type JSX } from "solid-js";
import { settingsStore } from "../state/settingsStore";
import { windowPlatformStore } from "../state/windowPlatformStore";
import { isTauriRuntime } from "../utils/tauri";
import {
  isValidMainToolbarConfig,
  MAIN_TOOLBAR_COMMANDS,
  normalizeMainToolbarConfig,
  validateMainToolbarConfig,
  type MainToolbarAction,
  type MainToolbarItem,
  type MainToolbarMenuItem,
} from "../utils/mainToolbarConfigHelpers";
import {
  approveToolbarExecutable,
  executableForCurrentPlatform,
} from "../utils/toolbarExecutableActions";
import { MainToolbarActionEditor } from "./MainToolbarActionEditor";
import { ProductIcon } from "./ProductIcon";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIconPicker } from "./ProductIconPicker";
import { Select } from "./Select";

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

function freshItemId(kind: MainToolbarItem["kind"]): string {
  const existing = new Set<string>();
  const collect = (items: MainToolbarItem[]) => {
    for (const item of items) {
      existing.add(item.id);
      if (item.kind === "menu") collect(item.children);
    }
  };
  collect(settingsStore.state.mainToolbarConfig.items);
  let suffix = 1;
  let id = `custom.${kind}`;
  while (existing.has(id)) id = `custom.${kind}.${++suffix}`;
  return id;
}

function defaultAction(): MainToolbarAction {
  return { kind: "tychoCommand", commandId: MAIN_TOOLBAR_COMMANDS[0].id };
}

function ToolbarTree(props: {
  items: MainToolbarItem[];
  depth?: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}): JSX.Element {
  const depth = () => props.depth ?? 0;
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
                  settingsStore.moveMainToolbarItem(item.id, "up");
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
                  settingsStore.moveMainToolbarItem(item.id, "down");
                }}
              ><ProductIcon icon="arrow-down" /></button>
            </div>
            <Show when={item.kind === "menu" && item.children.length > 0}>
              <ToolbarTree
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

export function MainToolbarSettings(): JSX.Element {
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
      ? { ...settingsStore.state.mainToolbarConfig, items: replaceItem(settingsStore.state.mainToolbarConfig.items, id, item) }
      : settingsStore.state.mainToolbarConfig;
  });
  const selectedIssues = createMemo(() => validateMainToolbarConfig(draftConfig()).filter((issue) => issue.itemId === selectedId()));
  const selectedParent = () => draftItem()?.kind === "menu" ? selectedId() : null;

  const selectItem = (id: string) => {
    setSelectedId(id);
    setDraftItem(findItem(settingsStore.state.mainToolbarConfig.items, id));
    setItemStatus("");
  };

  const addItem = (kind: MainToolbarItem["kind"]) => {
    const id = freshItemId(kind);
    const item: MainToolbarItem = kind === "separator"
      ? { kind, id }
      : kind === "menu"
        ? { kind, id, label: "New menu", icon: "list-tree", enabled: true, children: [] }
        : { kind, id, label: "New action", icon: "tools", enabled: true, action: defaultAction() };
    settingsStore.addMainToolbarItem(selectedParent(), item);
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
          await approveToolbarExecutable(id, executable);
        } catch (error) {
          setItemStatus(error instanceof Error ? error.message : String(error));
          return;
        }
      }
    }
    settingsStore.updateMainToolbarItem(id, () => item);
    setDraftItem(item);
    setItemStatus(item.kind === "button" && item.action.kind === "executable"
      ? "Changes applied. The executable is approved for this profile and toolbar item."
      : "Item changes applied.");
  };

  const importConfiguration = () => {
    try {
      const parsed = JSON.parse(transferText()) as unknown;
      const normalized = normalizeMainToolbarConfig(parsed);
      if (!parsed || typeof parsed !== "object" || (parsed as { schemaVersion?: unknown }).schemaVersion !== 1) {
        throw new Error("Import must contain a schema-version 1 toolbar configuration.");
      }
      if (!isValidMainToolbarConfig(parsed)) {
        throw new Error("Import contains invalid or unsupported toolbar fields.");
      }
      settingsStore.setMainToolbarConfig(normalized);
      setSelectedId(null);
      setDraftItem(null);
      setTransferError("");
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : "Toolbar JSON is invalid.");
    }
  };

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
      <div class="settings-toolbar-layout">
        <div>
          <div class="settings-toolbar-actions" role="toolbar" aria-label="Add toolbar item">
            <button type="button" class="settings-dialog-btn" onClick={() => addItem("button")}><ProductIcon icon="add" /> Button</button>
            <button type="button" class="settings-dialog-btn" onClick={() => addItem("menu")}><ProductIcon icon="list-tree" /> Menu</button>
            <button type="button" class="settings-dialog-btn" onClick={() => addItem("separator")}>Separator</button>
          </div>
          <ToolbarTree items={settingsStore.state.mainToolbarConfig.items} selectedId={selectedId()} onSelect={selectItem} />
        </div>
        <div class="settings-toolbar-inspector">
          <Show when={draftItem()} fallback={<p class="settings-dialog-hint">Select an item to edit its details.</p>}>
            {(item) => (
              <>
                <div class="settings-toolbar-inspector-heading">
                  <strong>{draftItem()?.kind === "separator" ? "Separator" : (draftItem() as Exclude<MainToolbarItem, { kind: "separator" }>).label}</strong>
                  <div>
                    <button type="button" class="settings-dialog-icon-btn" title="Duplicate" aria-label="Duplicate selected toolbar item" onClick={() => settingsStore.duplicateMainToolbarItem(item().id)}><ProductIcon icon="copy" /></button>
                    <button type="button" class="settings-dialog-icon-btn" title="Remove" aria-label="Remove selected toolbar item" onClick={() => { settingsStore.removeMainToolbarItem(item().id); setSelectedId(null); setDraftItem(null); }}><ProductIcon icon="trash" /></button>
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
                      onChange={(updated) => setDraftItem(updated)}
                      onStatusChange={setItemStatus}
                      approvalInstruction="Choose Apply and Approve Executable below. Approval is remembered for this profile and toolbar item."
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
          <button type="button" class="settings-dialog-btn" onClick={() => { setTransferText(JSON.stringify(settingsStore.snapshot().mainToolbarConfig, null, 2)); setTransferError(""); }}>Export</button>
          <button type="button" class="settings-dialog-btn" onClick={importConfiguration}>Import</button>
          <button type="button" class="settings-popover-more" onClick={() => { settingsStore.resetMainToolbarConfig(); setSelectedId(null); setDraftItem(null); }}>Reset to Defaults</button>
        </div>
        <Show when={transferError()}><p class="settings-toolbar-error" role="alert">{transferError()}</p></Show>
      </div>
    </section>
  );
}