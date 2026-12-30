import { For, Show, createMemo, createSignal, createEffect, on } from "solid-js";
import { editor } from "../state/toolbarEditorState";
import { paneStore } from "../state/paneStore";
import { settingsDialogState } from "../state/settingsDialogState";
import { workspaceStore } from "../state/workspaceStore";
import type { MainToolbarItem } from "../utils/mainToolbarConfigHelpers";
import { findRow, flatten, limit, surfaces, titles } from "../utils/toolbarLayout";
import { saveWorkspaceLayout, workspaceGroup } from "../utils/workspaceToolbarConfigHelpers";
import { ProductIconPicker } from "./ProductIconPicker";
import { Select } from "./Select";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";
import { ToolbarButtonFields } from "./ToolbarButtonFields";

const label = (item: MainToolbarItem) => (item.kind === "separator" ? "Separator" : item.label || "Untitled");
const selected = () => editor.selected()?.item;

export function ToolbarControls() {
  let done: HTMLButtonElement | undefined;
  const full = () => editor.mode() === "settings";
  const cancel = () => {
    const inSettings = full();
    editor.end();
    if (inSettings) settingsDialogState.close();
  };
  const apply = async () => {
    if (!(await editor.apply())) {
      if (editor.issues().length && !full()) openFull();
      queueMicrotask(() => document.querySelector<HTMLElement>(".toolbar-issue")?.focus());
    } else if (editor.mode() === "customize" && !editor.pendingScripts()) editor.end();
    else done?.focus({ preventScroll: true });
  };
  return (
    <div class="toolbar-controls">
      <span>
        {workspaceStore.getActiveProfileName() ?? "Default"}
        {editor.dirty() ? " · Unsaved" : ""}
      </span>
      <button
        type="button"
        class="settings-dialog-btn"
        disabled={!editor.canUndo() || editor.busy()}
        onClick={() => editor.history()}
      >
        Undo
      </button>
      <button
        type="button"
        class="settings-dialog-btn"
        disabled={!editor.canRedo() || editor.busy()}
        onClick={() => editor.history(true)}
      >
        Redo
      </button>
      <button ref={done} type="button" class="settings-dialog-btn" disabled={editor.busy()} onClick={cancel}>
        {editor.dirty() || editor.pendingScripts() ? "Cancel" : "Done"}
      </button>
      <Show when={editor.pendingScripts()}>
        <span>Unsaved scripts: {editor.pendingScripts()} · Save Script separately</span>
      </Show>
      <button
        type="button"
        class="settings-dialog-btn toolbar-apply"
        disabled={editor.busy() || !editor.dirty() || editor.issues().length > 0}
        onClick={() => void apply()}
      >
        Apply
      </button>
      <Show when={editor.issues()[0]}>
        {(issue) => (
          <button
            type="button"
            class="toolbar-issue"
            onClick={() => {
              editor.begin(issue().surface, "settings", issue().itemId ?? "");
              openFull();
              queueMicrotask(() =>
                document.querySelector<HTMLElement>(".settings-toolbar-inspector input")?.focus(),
              );
            }}
          >
            {titles[issue().surface]}: {issue().message}
          </button>
        )}
      </Show>
      <Show when={editor.message()}>
        <span role="status">{editor.message()}</span>
      </Show>
    </div>
  );
}

export function openFull() {
  const key = editor.surface();
  settingsDialogState.open("mainToolbar");
  editor.begin(key, "settings");
}

export function ToolbarInspector() {
  const row = editor.selected;
  const current = () => row()!.item;
  const details = () => {
    const item = current();
    return item.kind !== "separator" ? item : undefined;
  };
  const button = () => {
    const item = current();
    return item.kind === "button" && !workspaceGroup(item) ? item : undefined;
  };
  const source = () => ({ surface: editor.surface(), id: current().id });
  const destinations = createMemo(() =>
    surfaces.flatMap((surface) => [
      { surface, id: "", name: titles[surface] },
      ...flatten(editor.current().layout[surface].items)
        .filter((item) => item.kind === "menu")
        .map((item) => ({ surface, id: item.id, name: `${titles[surface]} / ${label(item)}` })),
    ]),
  );
  const [target, setTarget] = createSignal(0);
  createEffect(
    on(
      () => selected()?.id,
      () => {
        setTarget(destinations().findIndex((dest) => dest.surface === editor.surface() && !dest.id));
      },
    ),
  );
  const transfer = (copy: boolean) => {
    const dest = destinations()[target()];
    if (dest)
      editor.place(source(), { surface: dest.surface, id: dest.id || undefined, position: "inside" }, copy);
  };
  return (
    <div class="settings-toolbar-inspector">
      <Show
        when={selected()?.id}
        keyed
        fallback={<p class="settings-dialog-hint">Select an item or add a button to get started.</p>}
      >
        {(_id) => (
          <>
            <div class="settings-toolbar-inspector-heading">
              <strong>{label(current())}</strong>
              <Show when={!workspaceGroup(current())}>
                <button
                  type="button"
                  class="settings-dialog-btn"
                  aria-label="Duplicate selected toolbar item"
                  onClick={() => {
                    const sibling = row()!.siblings[row()!.index + 1];
                    editor.place(
                      source(),
                      sibling
                        ? { ...source(), id: sibling.id, position: "before" }
                        : { ...source(), id: row()!.parent, position: "inside" },
                      true,
                    );
                  }}
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  class="settings-dialog-btn"
                  aria-label="Remove selected toolbar item"
                  onClick={() => editor.edit(null)}
                >
                  Remove
                </button>
              </Show>
            </div>
            <Show when={details()}>
              {(item) => (
                <>
                  <label class="settings-dialog-checkbox">
                    <input
                      type="checkbox"
                      checked={item().enabled}
                      onChange={(event) => editor.edit({ ...item(), enabled: event.currentTarget.checked })}
                    />
                    {workspaceGroup(item()) ? "Show group" : "Enabled"}
                  </label>
                  <Show when={!workspaceGroup(item())}>
                    <label class="settings-dialog-field">
                      <span>Label</span>
                      <input
                        value={item().label}
                        onInput={(event) => editor.edit({ ...item(), label: event.currentTarget.value })}
                      />
                    </label>
                    <div class="settings-dialog-field">
                      <span>Product icon</span>
                      <ProductIconPicker
                        allowRawIcons
                        value={item().icon}
                        onChange={(icon) => editor.edit({ ...item(), icon })}
                      />
                    </div>
                  </Show>
                </>
              )}
            </Show>
            <Show when={button()}>
              {(item) => (
                <ToolbarButtonFields
                  item={item()}
                  surface={editor.surface()}
                  saved={editor.saved(item())}
                  onChange={editor.edit}
                  onStatusChange={editor.setMessage}
                />
              )}
            </Show>
            <Show when={!workspaceGroup(current())}>
              <div class="toolbar-controls">
                <label class="settings-dialog-field">
                  <span>Destination</span>
                  <Select
                    ariaLabel="Destination"
                    value={String(target())}
                    onChange={(value) => setTarget(Number(value))}
                    options={destinations().map((dest, index) => ({
                      value: String(index),
                      label: dest.name,
                    }))}
                  />
                </label>
                <button type="button" class="settings-dialog-btn" onClick={() => transfer(false)}>
                  Move to
                </button>
                <button type="button" class="settings-dialog-btn" onClick={() => transfer(true)}>
                  Copy to
                </button>
              </div>
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}

export function ToolbarItemsEditor() {
  const [collapsed, setCollapsed] = createSignal<string[]>([]);
  const [json, setJson] = createSignal("");
  const [reset, setReset] = createSignal(false);
  const key = editor.surface;
  const config = editor.config;
  const list = createMemo(() => {
    function visit(
      items: MainToolbarItem[],
      depth = 0,
    ): Array<{
      id: string;
      depth: number;
      item: MainToolbarItem;
      index: number;
      siblings: MainToolbarItem[];
    }> {
      return items.flatMap((item, index) => [
        { id: item.id, depth, item, index, siblings: items },
        ...(item.kind === "menu" && !collapsed().includes(`${key()}:${item.id}`)
          ? visit(item.children, depth + 1)
          : []),
      ]);
    }
    return visit(config().items);
  });
  const rows = createMemo(() => new Map(list().map((row) => [row.id, row])));
  const tabStop = createMemo(() => rows().get(selected()?.id ?? "")?.id ?? list()[0]?.id);
  const count = () => flatten(config().items).length - (key() === "workspaceToolbar" ? 4 : 0);
  const toggle = (id: string) => {
    const name = `${key()}:${id}`;
    setCollapsed((ids) => (ids.includes(name) ? ids.filter((entry) => entry !== name) : [...ids, name]));
  };
  const [details, setDetails] = createSignal(Boolean(selected()));
  createEffect(
    on(
      key,
      () => {
        setReset(false);
        setJson("");
        setDetails(Boolean(selected()));
      },
      { defer: true },
    ),
  );
  const reveal = () => {
    setDetails(true);
    queueMicrotask(() =>
      document
        .querySelector<HTMLElement>(".toolbar-details .settings-toolbar-inspector input:not([type=checkbox])")
        ?.focus(),
    );
  };
  const activate = (id: string) => {
    editor.select(id);
    reveal();
  };
  const move = (id: string, by: number) => {
    const row = findRow(config().items, id)!;
    const target = row.siblings[row.index + by];
    if (target)
      editor.place(
        { surface: key(), id },
        { surface: key(), id: target.id, position: by < 0 ? "before" : "after" },
      );
  };
  const handleKey = (event: KeyboardEvent, id: string, index: number) => {
    const row = findRow(config().items, id)!;
    const isMenu = row.item.kind === "menu";
    const closed = collapsed().includes(`${key()}:${id}`);
    let next = index;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        const by = event.key === "ArrowUp" ? -1 : 1;
        if (event.altKey) move(id, by);
        else next += by;
        break;
      }
      case "Home":
        next = 0;
        break;
      case "End":
        next = list().length - 1;
        break;
      case "ArrowLeft":
        if (event.altKey && row.parent)
          editor.place({ surface: key(), id }, { surface: key(), id: row.parent, position: "after" });
        else if (isMenu && !closed) toggle(id);
        else if (row.parent) next = list().findIndex((entry) => entry.id === row.parent);
        break;
      case "ArrowRight":
        if (event.altKey && row.siblings[row.index - 1]?.kind === "menu")
          editor.place(
            { surface: key(), id },
            { surface: key(), id: row.siblings[row.index - 1].id, position: "inside" },
          );
        else if (isMenu && closed) toggle(id);
        else if (row.item.kind === "menu" && row.item.children.length) next++;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        event.stopPropagation();
        activate(id);
        return;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    const dest = event.altKey ? id : list()[next]?.id;
    if (dest) {
      if (!event.altKey) editor.select(dest);
      document
        .querySelector<HTMLElement>(`.settings-toolbar-tree [data-toolbar-item-id="${CSS.escape(dest)}"]`)
        ?.focus();
    }
  };
  const vertical = () => key() === "paneActionBar" && paneStore.state.orientation === "vertical";
  const labels = () =>
    config().displayMode === "iconAndLabel" &&
    !vertical() &&
    !(key() === "mainToolbar" && editor.current().mainToolbarPlacement === "titlebar");
  const previewItems = (items: MainToolbarItem[]) => (
    <For each={items}>
      {(item) =>
        item.kind === "separator" ? (
          <span class="toolbar-preview-divider" />
        ) : item.kind === "menu" ? (
          <details>
            <summary>
              <ToolbarIcon icon={item.icon} />
              {item.label}
            </summary>
            {previewItems(item.children)}
          </details>
        ) : (
          <span classList={{ "is-disabled": !item.enabled }} title={item.label}>
            <ToolbarIcon icon={item.icon} />
            {(labels() || workspaceGroup(item)) && item.label}
          </span>
        )
      }
    </For>
  );
  return (
    <>
      <div
        class="settings-toolbar-preview toolbar-strip"
        role="group"
        aria-label={`${titles[key()]} draft preview`}
        classList={{ "is-vertical": vertical() }}
      >
        <span>
          {config().enabled ? "Preview" : "Hidden"} · {count()}/{limit(key())}
        </span>
        {previewItems(config().items)}
        <Show when={selected()}>{(item) => <strong>{label(item())}</strong>}</Show>
      </div>
      <div class="settings-toolbar-layout" classList={{ "show-details": details() && Boolean(selected()) }}>
        <div class="toolbar-list">
          <div class="settings-toolbar-actions" role="toolbar" aria-label="Add toolbar item">
            <For each={["button", "menu", "separator"] as const}>
              {(kind) => (
                <button
                  type="button"
                  class="settings-dialog-btn"
                  disabled={count() >= limit(key())}
                  onClick={() => {
                    const parent = selected();
                    if (parent?.kind === "menu" && collapsed().includes(`${key()}:${parent.id}`))
                      toggle(parent.id);
                    editor.add(kind);
                    reveal();
                  }}
                >
                  <ProductIcon icon="add" />
                  {kind[0].toUpperCase() + kind.slice(1)}
                </button>
              )}
            </For>
          </div>
          <p class="settings-dialog-hint">Drag to move, Ctrl-drag to copy. Alt + arrows reorder or nest.</p>
          <div
            role="tree"
            aria-label="Toolbar items"
            class="settings-toolbar-tree"
            data-editor-surface={key()}
          >
            <For each={list().map((row) => row.id)}>
              {(id, index) => {
                const row = () => rows().get(id)!;
                const item = () => row().item;
                const expanded = () =>
                  item().kind === "menu" ? !collapsed().includes(`${key()}:${id}`) : undefined;
                return (
                  <div
                    role="treeitem"
                    data-toolbar-item-id={id}
                    aria-level={(list()[index()]?.depth ?? 0) + 1}
                    aria-label={label(item())}
                    aria-selected={selected()?.id === id}
                    aria-expanded={expanded()}
                    tabIndex={tabStop() === id ? 0 : -1}
                    class="settings-toolbar-tree-row"
                    classList={{ "is-selected": selected()?.id === id }}
                    style={{ "padding-left": `${(list()[index()]?.depth ?? 0) * 14 + 4}px` }}
                    onKeyDown={(event) => handleKey(event, id, index())}
                    onClick={() => activate(id)}
                  >
                    <span class="toolbar-grip" aria-hidden="true">
                      ⠿
                    </span>
                    <span class="settings-toolbar-tree-label">
                      <Show when={expanded() !== undefined}>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Toggle menu"
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle(id);
                          }}
                        >
                          <ProductIcon icon={expanded() ? "chevron-down" : "chevron-right"} />
                        </button>
                      </Show>
                      {label(item())}
                    </span>
                    <For each={[-1, 1]}>
                      {(by) => (
                        <button
                          type="button"
                          tabIndex={-1}
                          class="settings-dialog-icon-btn"
                          aria-label={`Move ${label(item())} ${by < 0 ? "up" : "down"}`}
                          disabled={!row().siblings[row().index + by]}
                          onClick={(event) => {
                            event.stopPropagation();
                            move(id, by);
                          }}
                        >
                          <ProductIcon icon={by < 0 ? "arrow-up" : "arrow-down"} />
                        </button>
                      )}
                    </For>
                  </div>
                );
              }}
            </For>
          </div>
        </div>
        <div class="toolbar-details">
          <button
            type="button"
            class="settings-popover-more toolbar-back"
            onClick={() => {
              setDetails(false);
              queueMicrotask(() =>
                document.querySelector<HTMLElement>('.settings-toolbar-tree [tabindex="0"]')?.focus(),
              );
            }}
          >
            Back to items
          </button>
          <ToolbarInspector />
        </div>
      </div>
      <details class="settings-toolbar-transfer">
        <summary>Advanced · Toolbar configuration JSON and reset</summary>
        <label class="settings-dialog-field">
          <span>Toolbar configuration JSON</span>
          <textarea value={json()} onInput={(event) => setJson(event.currentTarget.value)} />
        </label>
        <div class="settings-toolbar-actions">
          <button
            type="button"
            class="settings-dialog-btn"
            onClick={() =>
              setJson(
                JSON.stringify(
                  key() === "workspaceToolbar" ? saveWorkspaceLayout(config()) : config(),
                  null,
                  2,
                ),
              )
            }
          >
            Export
          </button>
          <button
            type="button"
            class="settings-dialog-btn"
            onClick={() => {
              try {
                editor.replaceLayout(JSON.parse(json()));
              } catch (error) {
                editor.problem(error);
              }
            }}
          >
            Import
          </button>
          <button
            type="button"
            class="settings-popover-more"
            onClick={() => {
              if (reset()) editor.replaceLayout();
              setReset(!reset());
            }}
          >
            {reset() ? "Confirm reset" : "Reset to Defaults"}
          </button>
        </div>
      </details>
    </>
  );
}
