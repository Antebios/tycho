import { batch, createMemo, createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type { ToolbarSurface } from "../../types/tauri.types";
import {
  createDefaultMainToolbarConfig,
  createDefaultPaneActionBarConfig,
  hasExactStructure,
  normalizeMainToolbarConfig,
  validateMainToolbarConfig,
  type MainToolbarConfig,
  type MainToolbarItem,
} from "../utils/mainToolbarConfigHelpers";
import {
  createDefaultWorkspaceToolbarConfig,
  normalizeWorkspaceToolbarConfig,
  saveWorkspaceLayout,
  workspaceLayout,
} from "../utils/workspaceToolbarConfigHelpers";
import {
  checkStructure,
  findRow,
  flatten,
  freshId,
  placeItem,
  surfaces,
  titles,
  type Layout,
  type Location,
} from "../utils/toolbarLayout";
import { isTauriRuntime } from "../utils/tauri";
import { settingsStore } from "./settingsStore";
import { workspaceStore } from "./workspaceStore";
import { toastStore } from "./toastStore";

function snapshot() {
  const s = settingsStore.snapshot();
  return {
    layout: {
      mainToolbar: s.mainToolbarConfig,
      paneActionBar: s.paneActionBarConfig,
      workspaceToolbar: workspaceLayout(s.workspaceToolbarConfig),
    },
    mainToolbarPlacement: s.mainToolbarPlacement,
    windowControlsMode: s.windowControlsMode,
  };
}
type Draft = ReturnType<typeof snapshot> & { imported: ToolbarSurface[] };
type Mode = "settings" | "quick" | "customize";
const [mode, setMode] = createSignal<Mode>();
const [surface, setSurface] = createSignal<ToolbarSurface>("mainToolbar");
const [selection, setSelection] = createSignal<Partial<Record<ToolbarSurface, string>>>({});
const [draft, setDraft] = createSignal<Draft>();
const [past, setPast] = createSignal<Draft[]>([]);
const [future, setFuture] = createSignal<Draft[]>([]);
const [message, setMessage] = createSignal("");
const [busy, setBusy] = createSignal(false);
const [revision, setRevision] = createSignal(0);
const [scripts, setScripts] = createSignal(new Map<string, string>());
let original: Draft;
let profile: string;
let typing: EventTarget | null = null;
const activeProfile = () => workspaceStore.getActiveProfileName() ?? "Default";
const current = () => draft()!;
const config = () => current().layout[surface()];
const selected = createMemo(() =>
  draft() ? findRow(config().items, selection()[surface()] ?? "") : undefined,
);
const dirty = () => Boolean(draft() && !hasExactStructure(original, current()));
const pendingScripts = () => scripts().size;
const problem = (error: unknown) => setMessage(error instanceof Error ? error.message : String(error));
const issues = createMemo(() =>
  draft()
    ? surfaces.flatMap((key) =>
        validateMainToolbarConfig(current().layout[key]).map((issue) => ({ ...issue, surface: key })),
      )
    : [],
);

function begin(key: ToolbarSurface, nextMode: Mode, id?: string) {
  if (busy()) return;
  batch(() => {
    if (!draft()) {
      original = { ...snapshot(), imported: [] };
      profile = activeProfile();
      setDraft(original);
      setMessage("");
    }
    setSurface(key);
    if (id !== undefined) select(id);
    setMode(nextMode);
  });
}
function select(id?: string) {
  typing = null;
  setSelection((previous) => ({ ...previous, [surface()]: id }));
  setMessage("");
}
function change(next: Draft) {
  if (busy()) return;
  const field = document.activeElement;
  const editing =
    field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && field.type === "text");
  const before = current();
  if (!editing || field !== typing) setPast((history) => [...history.slice(-99), before]);
  typing = editing ? field : null;
  setFuture([]);
  setDraft(next);
  setMessage("");
}
function history(redo = false) {
  if (busy()) return;
  const entries = redo ? future() : past();
  if (!entries.length) return;
  typing = null;
  const before = current();
  (redo ? setPast : setFuture)((list) => [...list, before]);
  (redo ? setFuture : setPast)(entries.slice(0, -1));
  setDraft(entries[entries.length - 1]);
  setMessage(redo ? "Redone." : "Undone.");
}
function updateConfig(value: Partial<MainToolbarConfig>) {
  change({ ...current(), layout: { ...current().layout, [surface()]: { ...config(), ...value } } });
}
function edit(item: MainToolbarItem | null) {
  const row = selected();
  if (!row) return;
  const replace = (items: MainToolbarItem[]): MainToolbarItem[] =>
    items.flatMap((entry): MainToolbarItem[] =>
      entry.id === row.item.id
        ? item
          ? [item]
          : []
        : [entry.kind === "menu" ? { ...entry, children: replace(entry.children) } : entry],
    );
  updateConfig({ items: replace(config().items) });
  if (!item) select(row.siblings[row.index + 1]?.id ?? row.siblings[row.index - 1]?.id ?? row.parent);
}
function place(source: Location | MainToolbarItem, target: Location, copy = false) {
  if (busy()) return;
  try {
    const { next, id } = placeItem(current().layout, source, target, copy);
    batch(() => {
      change({ ...current(), layout: next });
      setSurface(target.surface);
      select(id);
      setMessage(`${"kind" in source ? "Added" : copy ? "Copied" : "Moved"} to ${titles[target.surface]}.`);
    });
  } catch (error) {
    problem(error);
  }
}
function add(kind: MainToolbarItem["kind"] | "lua", target?: Location) {
  const id = freshId();
  const row = selected()?.item;
  const item: MainToolbarItem =
    kind === "separator"
      ? { kind, id }
      : kind === "menu"
        ? { kind, id, children: [], label: "New menu", enabled: true, icon: "list-tree" }
        : {
            kind: "button",
            id,
            label: kind === "lua" ? "New Lua Button" : "New action",
            enabled: true,
            icon: "tools",
            action:
              kind === "lua"
                ? { kind: "pluginCommand", commandId: `personal.toolbar.${id}` }
                : { kind: "tychoCommand", commandId: "" },
          };
  place(
    item,
    target ?? { surface: surface(), id: row?.id, position: row?.kind === "menu" ? "inside" : "after" },
  );
}
function replaceLayout(value?: unknown) {
  const key = surface();
  try {
    const workspace = key === "workspaceToolbar";
    const next =
      value === undefined
        ? workspace
          ? workspaceLayout(createDefaultWorkspaceToolbarConfig())
          : key === "paneActionBar"
            ? createDefaultPaneActionBarConfig()
            : createDefaultMainToolbarConfig()
        : workspace
          ? workspaceLayout(normalizeWorkspaceToolbarConfig(value))
          : normalizeMainToolbarConfig(value);
    if (value !== undefined) {
      const expected = workspace
        ? saveWorkspaceLayout(next)
        : {
            ...next,
            schemaVersion:
              value && typeof value === "object" && "schemaVersion" in value && value.schemaVersion === 1
                ? 1
                : 2,
          };
      if (!hasExactStructure(value, expected))
        throw Error("Import contains invalid or unsupported toolbar fields.");
    }
    checkStructure(next, key);
    const issue = validateMainToolbarConfig(next)[0];
    if (issue) throw Error(`${issue.itemId}: ${issue.message}`);
    change({
      ...current(),
      layout: { ...current().layout, [key]: next },
      imported: [...new Set([...current().imported, key])],
    });
    select();
    setMessage("Preview updated. Apply to save.");
  } catch (error) {
    problem(error);
  }
}
function end() {
  if (busy()) return;
  batch(() => {
    setMode(undefined);
    setDraft(undefined);
    setSelection({});
    setPast([]);
    setFuture([]);
    setMessage("");
    setScripts(new Map());
    typing = null;
  });
}
function allowExit() {
  if (!mode()) return true;
  if (dirty() || busy() || pendingScripts()) {
    const text = pendingScripts()
      ? "Save Script separately or cancel to discard your unsaved scripts."
      : "Apply or cancel your toolbar changes before leaving.";
    setMessage(text);
    toastStore.show({ message: text, variant: "warning" });
    return false;
  }
  end();
  return true;
}
function executableSlots(layout: Layout) {
  const entries = new Map<
    string,
    { surface: ToolbarSurface; itemId: string; slot: string; identity: string }
  >();
  for (const key of surfaces) {
    for (const item of flatten(layout[key].items)) {
      if (item.kind !== "button") continue;
      for (const { slot, action } of [{ slot: "primary", action: item.action }, ...(item.bindings ?? [])]) {
        if (action.kind !== "executable") continue;
        entries.set(`${key}:${item.id}:${slot}`, {
          surface: key,
          itemId: item.id,
          slot,
          identity: JSON.stringify([action.executables, action.launch ?? "contained"]),
        });
      }
    }
  }
  return entries;
}
async function apply() {
  if (busy() || !draft()) return false;
  const first = issues()[0];
  if (first) {
    setSurface(first.surface);
    select(first.itemId ?? undefined);
    setMessage(first.message);
    return false;
  }
  const value = current();
  const verify = () => {
    if (profile !== activeProfile() || !hasExactStructure({ ...snapshot(), imported: [] }, original))
      throw Error("The profile or toolbars changed elsewhere. Cancel and reopen to avoid overwriting them.");
  };
  setBusy(true);
  try {
    verify();
    for (const key of surfaces) checkStructure(value.layout[key], key);
    if (isTauriRuntime()) {
      const old = executableSlots(original.layout);
      const next = executableSlots(value.layout);
      const targets = [...new Map([...old, ...next])]
        .filter(
          ([id, entry]) =>
            value.imported.includes(entry.surface) || old.get(id)?.identity !== next.get(id)?.identity,
        )
        .map(([, { surface, itemId, slot }]) => ({ surface, itemId, slot }));
      if (targets.length) await invoke("revoke_toolbar_action_approvals", { profileName: profile, targets });
      verify();
    }
    settingsStore.applyToolbars({
      mainToolbarConfig: value.layout.mainToolbar,
      paneActionBarConfig: value.layout.paneActionBar,
      workspaceToolbarConfig: saveWorkspaceLayout(value.layout.workspaceToolbar),
      mainToolbarPlacement: value.mainToolbarPlacement,
      windowControlsMode: value.windowControlsMode,
    });
    typing = null;
    original = { ...snapshot(), imported: [] };
    setDraft(original);
    setPast([]);
    setFuture([]);
    setRevision((n) => n + 1);
    setMessage("Toolbars applied. Programs require separate approval.");
    return true;
  } catch (error) {
    problem(error);
    return false;
  } finally {
    setBusy(false);
  }
}

export const editor = {
  mode,
  surface,
  current,
  config,
  selected,
  dirty,
  issues,
  busy,
  message,
  setMessage,
  problem,
  begin,
  end,
  allowExit,
  change,
  edit,
  select,
  place,
  add,
  updateConfig,
  replaceLayout,
  apply,
  history,
  canUndo: () => past().length > 0,
  canRedo: () => future().length > 0,
  scripts,
  pendingScripts,
  setScript(id: string, text?: string) {
    const next = new Map(scripts());
    if (text === undefined) next.delete(id);
    else next.set(id, text);
    setScripts(next);
  },
  saved(item: MainToolbarItem) {
    revision();
    return (
      !current().imported.includes(surface()) &&
      profile === activeProfile() &&
      hasExactStructure(item, findRow(original.layout[surface()].items, item.id)?.item)
    );
  },
  live(key: ToolbarSurface): MainToolbarConfig {
    if (mode() === "customize") return current().layout[key];
    if (key === "workspaceToolbar") return workspaceLayout(settingsStore.state.workspaceToolbarConfig);
    return key === "mainToolbar"
      ? settingsStore.state.mainToolbarConfig
      : settingsStore.state.paneActionBarConfig;
  },
};
