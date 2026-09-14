import { For, Show, createMemo, createSignal, type JSX } from "solid-js";
import { settingsStore } from "../state/settingsStore";
import { personalLuaStore } from "../state/personalLuaStore";
import { packagedLuaStore } from "../state/packagedLuaStore";
import { isTauriRuntime } from "../utils/tauri";
import {
  isValidMainToolbarConfig,
  MAIN_TOOLBAR_COMMANDS,
  normalizeMainToolbarConfig,
  previewMainToolbarTemplate,
  validateMainToolbarConfig,
  type MainToolbarAction,
  type MainToolbarItem,
  type MainToolbarMenuItem,
} from "../utils/mainToolbarConfigHelpers";
import { isProductIconId, type ProductIconId } from "../utils/productIconIds";
import {
  approveToolbarExecutable,
  executableForCurrentPlatform,
} from "../utils/toolbarExecutableActions";
import { ProductIcon } from "./ProductIcon";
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
  const tychoAction = createMemo(() => {
    const action = selectedButton()?.action;
    return action?.kind === "tychoCommand" ? action : null;
  });
  const pluginAction = createMemo(() => {
    const action = selectedButton()?.action;
    return action?.kind === "pluginCommand" ? action : null;
  });
  const pluginCommandOptions = createMemo(() => [
    { value: "", label: "Select a loaded plugin command" },
    ...personalLuaStore.status().loaded
      ? personalLuaStore.commands().map((command) => ({
          value: command.id,
          label: command.label,
        }))
      : [],
    ...Object.values(packagedLuaStore.plugins())
      .filter((plugin) => plugin.loaded)
      .flatMap((plugin) => packagedLuaStore.descriptors()[plugin.id] ?? [])
      .map((command) => ({ value: command.id, label: command.label })),
  ]);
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

  const setActionKind = (kind: MainToolbarAction["kind"]) => {
    updateSelected((item) => {
      if (item.kind !== "button") return item;
      const action: MainToolbarAction = kind === "executable"
        ? { kind, executables: {}, arguments: [], workingDirectory: null }
        : kind === "pluginCommand"
          ? { kind, commandId: "plugin.command" }
          : defaultAction();
      return { ...item, action };
    });
  };

  const chooseExecutable = async (platform: "windows" | "linux" | "macos") => {
    if (!isTauriRuntime()) return;
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({ multiple: false, directory: false, title: `Choose ${platform} executable` });
      if (typeof selected !== "string") return;
      updateSelected((item) => item.kind === "button" && item.action.kind === "executable"
        ? { ...item, action: { ...item.action, executables: { ...item.action.executables, [platform]: selected } } }
        : item);
      setItemStatus("Executable selected. Apply item changes to approve it.");
    } catch {
      setItemStatus("The executable could not be selected.");
    }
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
      <h3 class="settings-dialog-section-title">Main Toolbar</h3>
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
      </div>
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
                      value={isProductIconId((draftItem() as Exclude<MainToolbarItem, { kind: "separator" }>).icon ?? "") ? (draftItem() as Exclude<MainToolbarItem, { kind: "separator" }>).icon as ProductIconId : null}
                      onChange={(icon) => updateSelected((current) => current.kind === "separator" ? current : { ...current, icon })}
                    />
                  </div>
                </Show>
                <Show when={selectedButton()}>
                  {(button) => (
                    <>
                      <label class="settings-dialog-field"><span>Action target</span><Select ariaLabel="Toolbar action target" value={button().action.kind} options={[{ value: "tychoCommand", label: "Tycho command" }, { value: "executable", label: "Executable" }, { value: "pluginCommand", label: "Plugin command" }]} onChange={(value) => setActionKind(value as MainToolbarAction["kind"])} /></label>
                      <Show when={tychoAction()}>
                        {(action) => <label class="settings-dialog-field"><span>Command</span><Select ariaLabel="Tycho command" value={action().commandId} options={MAIN_TOOLBAR_COMMANDS.map((command) => ({ value: command.id, label: command.label }))} onChange={(value) => updateSelected((current) => current.kind === "button" ? { ...current, action: { kind: "tychoCommand", commandId: value } } : current)} /></label>}
                      </Show>
                      <Show when={pluginAction()}>
                        {(action) => <>
                          <label class="settings-dialog-field"><span>Plugin command ID</span><input value={action().commandId} onInput={(event) => updateSelected((current) => current.kind === "button" ? { ...current, action: { kind: "pluginCommand", commandId: event.currentTarget.value } } : current)} /></label>
                          <Show when={isTauriRuntime() && pluginCommandOptions().length > 1}>
                            <label class="settings-dialog-field"><span>Loaded plugin command</span><Select ariaLabel="Loaded plugin command" value="" options={pluginCommandOptions()} onChange={(value) => { if (value) updateSelected((current) => current.kind === "button" ? { ...current, action: { kind: "pluginCommand", commandId: value } } : current); }} /></label>
                          </Show>
                        </>}
                      </Show>
                      <Show when={executableAction()}>
                        {(action) => (
                          <>
                            <For each={["windows", "linux", "macos"] as const}>{(platform) => <div class="settings-toolbar-executable-row"><label class="settings-dialog-field"><span>{platform[0].toUpperCase() + platform.slice(1)} executable</span><input value={action().executables[platform] ?? ""} onInput={(event) => { updateSelected((current) => current.kind === "button" && current.action.kind === "executable" ? { ...current, action: { ...current.action, executables: { ...current.action.executables, [platform]: event.currentTarget.value || undefined } } } : current); setItemStatus(""); }} /></label><button type="button" class="settings-dialog-icon-btn" title="Choose executable" aria-label={`Choose ${platform} executable`} disabled={!isTauriRuntime()} onClick={() => void chooseExecutable(platform)}><ProductIcon icon="folder-opened" /></button></div>}</For>
                            <div class="settings-toolbar-approval-notice">
                              <ProductIcon icon="shield" />
                              <div>
                                <strong>Local approval required before first run</strong>
                                <span>Choose Apply and Approve Executable below. Approval is remembered for this profile and toolbar item.</span>
                              </div>
                            </div>
                            <label class="settings-dialog-field"><span>Arguments, one per line</span><textarea value={action().arguments.join("\n")} onInput={(event) => updateSelected((current) => current.kind === "button" && current.action.kind === "executable" ? { ...current, action: { ...current.action, arguments: event.currentTarget.value.split("\n") } } : current)} /></label>
                            <label class="settings-dialog-field"><span>Working directory</span><input value={action().workingDirectory ?? ""} onInput={(event) => updateSelected((current) => current.kind === "button" && current.action.kind === "executable" ? { ...current, action: { ...current.action, workingDirectory: event.currentTarget.value || null } } : current)} /></label>
                            <div class="settings-toolbar-preview"><strong>Template preview</strong><For each={action().arguments}>{(argument) => <code>{previewMainToolbarTemplate(argument)}</code>}</For><Show when={action().workingDirectory}>{(cwd) => <code>cwd: {previewMainToolbarTemplate(cwd())}</code>}</Show></div>
                          </>
                        )}
                      </Show>
                    </>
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