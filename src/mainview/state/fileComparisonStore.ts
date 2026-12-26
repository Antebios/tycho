import { Channel, invoke } from "@tauri-apps/api/core";
import { batch, createSignal } from "solid-js";
import type { TextViewport } from "@comparecraft/embedded";
import type { ComparisonAction, ComparisonOutcome, ComparisonSnapshot, ViewerPaths, WorkbenchState } from "../../types/comparisonWindow";
import type {
  ComparisonMode, FileComparison, VisualComparison, VisualComparisonError, VisualComparisonRequest,
} from "../../types/tauri.types";
import { MAX_COMPARISON_TABS, type ComparisonRecipe, type ComparisonOptions } from "../utils/comparisonLibrary";
import { getPathLeaf } from "../utils/fileListViewHelpers";
import { paneCommandHandlers } from "./paneCommandHandlers";
import { paneStore } from "./paneStore";
import { settingsStore } from "./settingsStore";
import { workspaceStore } from "./workspaceStore";
import { effectiveLevel, opensDetached, type ComparisonFamily, type ComparisonSettings, type FilePair } from "../utils/comparisonActions";
import { toastStore } from "./toastStore";
import { userManualDialogState } from "./userManualDialogState";
import { compareCraftWorkspace as desktop } from "./compareCraftWorkspace";

export const availableLevel = import.meta.env.TYCHO_COMPARECRAFT_ENABLED === true ? "standard" : "light";
export const comparisonLevel = (choice: ComparisonSettings["level"]) =>
  choice === "full" && availableLevel === "standard" ? "full" : effectiveLevel(choice, availableLevel);
export const fullComparison = () => comparisonLevel(settingsStore.state.comparison.level) === "full";
export const visualCompareEnabled = () =>
  comparisonLevel(settingsStore.state.comparison.level) !== "light";

export function desktopTextLimits() {
  const { textFileKiB, textLines } = settingsStore.state.comparison;
  return { fileKiB: textFileKiB, lines: textLines };
}

export function defaultComparison() {
  const settings = settingsStore.state.comparison;
  if (settings.defaultAction !== "remember") return settings.defaultAction;
  return (settings.memory === "profile"
    ? settings.lastAction
    : workspaceStore.sessionComparisonMode()) ?? "smart";
}

export function applyComparisonSettings(next: ComparisonSettings, reset: boolean) {
  const current = settingsStore.state.comparison;
  if (comparisonLevel(current.level) !== comparisonLevel(next.level) && !desktop.canReset()) return;
  if (reset || current.memory !== next.memory || current.defaultAction !== next.defaultAction) {
    workspaceStore.setSessionComparisonMode(null);
    next = { ...next, lastAction: null };
  }
  settingsStore.setComparison({ ...next, lastPlacement: current.lastPlacement });
}

export function rememberComparison(family: ComparisonFamily) {
  const current = settingsStore.state.comparison;
  if (current.defaultAction !== "remember") return;
  if (current.memory === "profile") {
    if (current.lastAction !== family) settingsStore.setComparison({ ...current, lastAction: family });
  } else {
    workspaceStore.setSessionComparisonMode(family);
  }
}

export async function quickCompare([leftPath, rightPath]: FilePair) {
  const result = await invoke<FileComparison>("compare_files", { leftPath, rightPath });
  return {
    message: result.identical
      ? "The files are identical."
      : result.difference === "size"
        ? "The files differ in size."
        : "The files have the same size but different content.",
    variant: result.identical ? "success" as const : "info" as const,
  };
}

const errors: Record<VisualComparisonError, string> = {
  invalidRequest: "Choose two local files.",
  invalidKeys: "A key column is unavailable. Check the delimiter or choose Match by content.",
  invalidPatch: "Choose a local text file with a .diff or .patch extension.",
  unsupportedPicture: "Cannot decode this pair. Choose two PNG, JPEG, WebP, GIF, BMP or ICO files.",
  unsupported: "This pair cannot be displayed as text. Choose Hex or Quick Compare.",
  unavailable: "A file is missing or cannot be read.",
  changed: "A file changed during comparison. Reload to try again.",
  tooLarge: "This pair is too large for this view. Try Quick Compare.",
  busy: "Another comparison is still finishing. Reload to try again.",
  cancelled: "Comparison cancelled.",
  engine: "CompareCraft could not compare these files.",
};

interface Tab extends ComparisonRecipe {
  desktopFirst?: boolean;
  desktopPreview?: boolean;
  id: string;
  name?: string;
  parent?: string;
  result?: ComparisonOutcome;
  position?: TextViewport | null;
}

const [tabs, setTabs] = createSignal<Tab[]>([]);
const [selected, setSelected] = createSignal(0);
const [recent, setRecent] = createSignal<ComparisonRecipe[]>([]);
const [screen, setScreen] = createSignal<"files" | "home" | "viewer">("files");
const current = () => tabs()[selected()];
const viewerPaths = () => current()?.paths;
const rules = () => current().rules;
const loading: ComparisonOutcome = { kind: "loading" };
const outcome = (): ComparisonOutcome => current()?.result ?? loading;
const position = () => current()?.position ?? null;
const [location, setLocation] = createSignal<"inside" | "opening" | "separate" | "updating" | "docking" | "capturing">("inside");
const moving = () => location() !== "inside" && location() !== "separate";
const detached = () => location() === "separate";
const busy = () => moving() || (!!current() && !current().desktopPreview && outcome().kind === "loading");
function update(changes: Partial<Tab>) {
  setTabs(list => list.map((tab, index) => index === selected() ? { ...tab, ...changes } : tab));
}

function recipe({ paths, mode, rules, align, table }: Tab): ComparisonRecipe {
  return { paths, mode, rules, align, table };
}

function workbench(): WorkbenchState | undefined {
  if (!fullComparison()) return;
  return {
    selected: selected(),
    tabs: tabs().map(tab => {
      const format = tab.paths.length === 1 ? "patch" : tab.mode === "auto" ? tab.result?.kind ?? "auto" : tab.mode;
      return { name: tab.name, names: tab.paths.map(getPathLeaf), kind: format[0].toUpperCase() + format.slice(1) };
    }),
  };
}

function snapshot(): ComparisonSnapshot {
  return { ...recipe(current()), outcome: outcome(), position: position(), workbench: workbench() };
}

let capture: (() => TextViewport | null) | undefined;
let pendingCapture: ((ok: boolean) => void) | undefined;
let windowId: string | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;
let opener: HTMLElement | undefined;
let active: string | undefined;

function rememberPlacement(value: "inside" | "separate") {
  const settings = settingsStore.state.comparison;
  if (settings.lastPlacement !== value) settingsStore.setComparison({ ...settings, lastPlacement: value });
}

function control(id: string, control: "show" | "dock" | "end" | "resume" | "capture") {
  return invoke<void>("control_comparison_window", { id, control });
}

function releaseWindow() {
  pendingCapture?.(false);
  clearTimeout(timeout);
  const id = windowId;
  windowId = undefined;
  if (id) void control(id, "end").catch(() => {
    toastStore.show({ message: "Could not close the comparison window.", variant: "warning" });
  });
}

function recover(message: string) {
  releaseWindow();
  setScreen("viewer");
  setLocation("inside");
  toastStore.show({ message, variant: "error" });
}

function cancelDock() {
  clearTimeout(timeout);
  const id = windowId;
  if (!id) return;
  setLocation("separate");
  void control(id, "resume").catch(() => {
    if (windowId === id) recover("The comparison window stopped responding. Restored inside Tycho.");
  });
}

function watchTransfer(id: string) {
  clearTimeout(timeout);
  timeout = setTimeout(() => {
    if (windowId !== id) return;
    if (location() === "docking") {
      cancelDock();
      toastStore.show({ message: "Docking timed out. The comparison is still in its window.", variant: "error" });
    } else {
      recover("The comparison window did not respond. Showing the comparison inside Tycho.");
    }
  }, 8000);
}

function present() {
  const paths = viewerPaths();
  if (!paths || outcome().kind === "loading") return;
  const id = crypto.randomUUID();
  windowId = id;
  const profile = workspaceStore.getActiveProfileName();
  const style = getComputedStyle(document.documentElement);
  const colors = Object.fromEntries([
    "--theme-surface", "--theme-surface-elevated", "--theme-surface-selected", "--theme-surface-hover",
    "--theme-border", "--theme-border-subtle", "--theme-text", "--theme-text-muted", "--theme-focus", "--theme-accent",
  ].map(key => [key, style.getPropertyValue(key)]));
  const delivery = { ...snapshot(), colors };
  const failure = () => {
    if (id === windowId) recover("Could not open the comparison window. The comparison is available inside Tycho.");
  };
  watchTransfer(id);
  try {
    const owner = new Channel<ComparisonAction>(event => {
      if (windowId !== id || profile !== workspaceStore.getActiveProfileName()) return;
      if (event.kind === "failed") return failure();
      if (event.kind === "captured" && location() === "capturing") {
        update({ position: event.position });
        pendingCapture?.(true);
        return;
      }
      if (event.kind === "ready") {
        if (location() !== "opening" && location() !== "updating") return;
        clearTimeout(timeout);
        capture = undefined;
        setLocation("separate");
        rememberPlacement("separate");
        return;
      }
      if (detached() && !busy()) action(event);
    });
    void invoke("present_comparison_window", { id, snapshot: JSON.stringify(delivery), owner }).catch(failure);
  } catch {
    // Browser-only hosts may support invoke fixtures but not Tauri channels.
    windowId = undefined;
    recover("Native windows are unavailable. The comparison is available inside Tycho.");
  }
}

function action(event: ComparisonAction) {
  if (fullComparison()) {
    if (event.kind === "files") return returnToFiles();
    if (event.kind === "selectTab") {
      if (!busy() && tabs()[event.index]) void activate(event.index, event.position);
      return;
    }
    if (event.kind === "child" && current()?.paths.length === 2 && !busy() && tabs().length < MAX_COMPARISON_TABS) {
      const parent = current();
      void append([{ ...recipe(parent), mode: event.mode }], undefined, parent.id, event.position);
      return;
    }
  }
  if (viewerPaths()?.length === 1 && !["close", "dock", "reload", "help"].includes(event.kind)) return;
  switch (event.kind) {
    case "dock":
      if (!windowId || !detached()) return;
      watchTransfer(windowId);
      update({ position: event.position });
      setLocation("docking");
      break;
    case "close": closeTab(); break;
    case "help": userManualDialogState.open("comparecraft"); break;
    case "swap": fileComparisonStore.swap(); break;
    case "reload": void load(rules()); break;
    case "compareAs":
      update({ mode: event.mode });
      void load(rules());
      break;
    case "alignment":
      update({ align: event.align });
      void load(rules());
      break;
    case "tableOptions":
      update({ table: event.options });
      void load(rules());
      break;
    case "quick":
    case "strict":
    case "standard": void load(event.kind); break;
  }
}

function retire() {
  const previous = active;
  active = undefined;
  if (previous) {
    void invoke("cancel_visual_comparison", { comparisonId: previous }).catch(() =>
      toastStore.show({ message: "Could not stop the comparison.", variant: "error" }),
    );
  }
}

async function load(operation: VisualComparisonRequest["rules"] | "quick") {
  const paths = viewerPaths();
  if (!paths || active) return;
  const comparisonId = crypto.randomUUID();
  const id = current().id;
  update({ rules: operation === "quick" ? rules() : operation, position: null, result: loading, desktopPreview: false });
  try {
    if (current().desktopFirst) {
      const mode = current().mode;
      const kind = paths.length === 1 ? "patch" : mode !== "auto" ? mode :
        await invoke<Exclude<ComparisonMode, "auto">>("comparison_desktop_view", {
          operation: { kind: "detect", left: paths[0], right: paths[1] },
          textLimits: desktopTextLimits(),
        });
      if (current()?.id !== id) return;
      // Only compute the bounded simplified snapshot if the user asks to see it.
      batch(() => {
        update({ result: undefined, desktopFirst: false, desktopPreview: true });
        setScreen("files");
        desktop.show({ id, kind, paths });
      });
    } else if (operation === "quick" && paths.length === 2) {
      const result = await quickCompare(paths);
      if (current()?.id !== id) return;
      update({ result: { kind: "quick", message: result.message } });
      rememberComparison("quick");
    } else {
      active = comparisonId;
      const result = paths.length === 1
        ? await invoke<VisualComparison>("view_patch_file", { comparisonId, path: paths[0] })
        : await invoke<VisualComparison>("compare_visual_files", {
            request: {
              comparisonId, leftPath: paths[0], rightPath: paths[1],
              rules: rules(), mode: current().mode, align: current().align, table: current().table,
            } satisfies VisualComparisonRequest,
          });
      if (active !== comparisonId) return;
      update({ result });
    }
    return true;
  } catch (error) {
    if (current()?.id !== id) return;
    const message = paths.length === 1 && error === "tooLarge"
      ? "This patch is too large for the viewer."
      : typeof error === "string" && Object.prototype.hasOwnProperty.call(errors, error)
      ? errors[error as VisualComparisonError]
      : `Comparison failed: ${String(error)}`;
    if (current().desktopFirst) {
      batch(() => {
        setTabs(list => list.filter(tab => tab.id !== id));
        setSelected(Math.max(0, tabs().length - 1));
        setScreen("files");
      });
      toastStore.show({ message, variant: "error" });
      return;
    }
    update({ result: { kind: "error", message, invalidKeys: error === "invalidKeys" } });
  } finally {
    if (active === comparisonId) active = undefined;
    if (current()?.id === id && (detached() || location() === "updating")) {
      setLocation("updating");
      present();
    }
  }
}

function park(viewport = capture?.() ?? null) {
  if (screen() === "viewer" && current() && !busy()) update({ position: viewport });
  capture = undefined;
}

function activate(index: number, viewport?: TextViewport | null) {
  return batch(() => {
    if (index !== selected()) park(viewport);
    setSelected(index);
    setScreen("viewer");
    if (detached()) setLocation("updating");
    if (!current().result) return load(rules());
    if (location() === "updating") present();
    return true;
  });
}

function append(recipes: ComparisonRecipe[], name?: string, parent?: string, viewport?: TextViewport | null, fresh = false) {
  const added = recipes.map((entry): Tab => ({
    ...entry, id: crypto.randomUUID(), name, parent,
    desktopFirst: fresh && fullComparison() && settingsStore.state.comparison.desktopFirst && !detached()
      && (tabs().length > 0 || !opensDetached(settingsStore.state.comparison)),
    paths: entry.paths.length === 1 ? [entry.paths[0]] : [entry.paths[0], entry.paths[1]],
  }));
  return batch(() => {
    const previous = fullComparison() ? tabs() : [];
    if (!previous.length && opensDetached(settingsStore.state.comparison)) setLocation("updating");
    else if (!previous.length && !detached()) rememberPlacement("inside");
    setTabs([...previous, ...added]);
    return activate(previous.length, viewport);
  });
}

function restoreFocus() {
  const target = opener;
  opener = undefined;
  queueMicrotask(() => {
    if (screen() !== "files") return;
    if (target?.isConnected && target !== document.body) target.focus({ preventScroll: true });
    else paneCommandHandlers.handlers()?.focusPane(paneStore.state.focusedPane);
  });
}

function returnToFiles() {
  if (busy() || detached()) return;
  park();
  desktop.hide();
  setScreen("files");
  restoreFocus();
}

function closeTab() {
  if (!fullComparison()) return fileComparisonStore.close();
  if (moving()) return;
  const tab = current();
  if (!tab) return;
  retire();
  capture = undefined;
  const rest = tabs().filter(entry => entry !== tab);
  const parent = rest.findIndex(entry => entry.id === tab.parent);
  batch(() => {
    setRecent(list => [recipe(tab), ...list].slice(0, MAX_COMPARISON_TABS));
    setTabs(rest);
    setSelected(parent >= 0 ? parent : Math.max(0, Math.min(selected(), rest.length - 1)));
    if (rest.length) {
      void activate(selected());
    } else {
      releaseWindow();
      setLocation("inside");
      setScreen("files");
      restoreFocus();
    }
  });
}

function captureDetached(id: string) {
  setLocation("capturing");
  watchTransfer(id);
  return new Promise<boolean>(resolve => {
    pendingCapture = ok => {
      pendingCapture = undefined;
      clearTimeout(timeout);
      if (ok) setLocation("separate");
      resolve(ok);
    };
    void control(id, "capture").catch(() => {
      if (windowId === id && pendingCapture) recover("Could not preserve the current tab. Restored inside Tycho.");
    });
  });
}

function visiblePaths() {
  return screen() === "viewer" && !current()?.desktopFirst && (location() === "inside" || location() === "opening" || location() === "docking")
    ? viewerPaths() : undefined;
}

function releaseDesktopPreviews() {
  if (screen() !== "files" || location() !== "inside") return;
  const live = new Set([...desktop.tabIds(), ...desktop.pending().flatMap(t => t.kind === "home" ? [] : [t.id])]);
  const retained = tabs().filter(tab => !tab.desktopPreview || live.has(tab.id));
  if (retained.length === tabs().length) return;
  const previous = current();
  batch(() => {
    setTabs(retained);
    setSelected(Math.max(0, retained.indexOf(previous)));
  });
}

export const fileComparisonStore = {
  paths: viewerPaths, outcome, moving, busy, detached, action, snapshot, visiblePaths,
  current, selected, workbench, recent, returnToFiles, releaseDesktopPreviews,
  openDesktop() {
    if (!fullComparison() || busy() || detached()) return;
    const { kind } = outcome();
    const tab = current();
    const input = screen() === "viewer" && tab && kind !== "loading" && kind !== "error" && kind !== "quick"
      ? { id: tab.id, kind, paths: tab.paths } : undefined;
    park();
    setScreen("files");
    desktop.show(input ?? { kind: "home" });
  },
  simplified() {
    if (busy()) return;
    if (detached()) return fileComparisonStore.windowCommand("show");
    const index = tabs().findIndex(tab => tab.id === desktop.selected());
    if (index >= 0) void activate(index);
    else fileComparisonStore.show();
  },
  visibleView: () => screen() === "home" ? "home" as const : visiblePaths(),
  canOpen: () => !busy() && (screen() === "files" || detached()),
  show() {
    if (detached()) return fileComparisonStore.windowCommand("show");
    if (!fullComparison() || busy()) return;
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    if (current()) void activate(selected());
    else setScreen("home");
  },
  home() {
    if (!fullComparison() || busy() || detached()) return;
    park();
    setScreen("home");
  },
  select(index: number) {
    if (tabs()[index] && !busy()) void activate(index);
  },
  recipes: () => tabs().map(recipe),
  nameCurrent(name: string) {
    update({ name });
  },
  restore(entries: ComparisonRecipe[], name?: string) {
    if (!fullComparison() || screen() !== "home" || busy() || !entries.length) return;
    if (tabs().length + entries.length > MAX_COMPARISON_TABS) {
      throw new Error(`Close some comparisons first. A workbench holds up to ${MAX_COMPARISON_TABS} tabs.`);
    }
    void append(entries, name);
  },
  applyPreset(options: ComparisonOptions) {
    if (screen() !== "home" || current()?.paths.length !== 2 || busy()) return;
    batch(() => {
      update({ ...options, result: undefined });
      void activate(selected());
    });
  },
  mounted(read: () => TextViewport | null, focus: () => void) {
    capture = read;
    if (location() === "docking") {
      const id = windowId;
      if (!id) return;
      void control(id, "end").then(() => {
        if (windowId !== id) return;
        clearTimeout(timeout);
        windowId = undefined;
        setLocation("inside");
        rememberPlacement("inside");
        focus();
      }).catch(() => {
        if (windowId === id) fileComparisonStore.failedMount();
      });
    } else focus();
  },
  popOut() {
    if (busy() || detached() || !viewerPaths()) return;
    update({ position: capture?.() ?? null });
    setLocation("opening");
    present();
  },
  windowCommand(command: "dock" | "show") {
    const id = windowId;
    if (!id || !detached() || busy()) return;
    void control(id, command).catch(() => {
      if (id === windowId) recover("The comparison window is unavailable. Restored inside Tycho.");
    });
  },
  failedMount() {
    if (location() === "docking") {
      cancelDock();
    } else {
      fileComparisonStore.close();
    }
    toastStore.show({ message: "Could not load the CompareCraft viewer.", variant: "error" });
  },
  async open(paths: ViewerPaths, requestedMode: ComparisonMode = "auto") {
    if (!visualCompareEnabled() || !fileComparisonStore.canOpen()) return;
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    if (fullComparison()) {
      if (settingsStore.state.comparison.desktopFirst && !detached()
        && (tabs().length || !opensDetached(settingsStore.state.comparison))) {
        if (desktop.tabIds().length >= MAX_COMPARISON_TABS) {
          throw new Error(`Close a CompareCraft tab first. The desktop holds up to ${MAX_COMPARISON_TABS} tabs.`);
        }
        releaseDesktopPreviews();
      }
      if (tabs().length >= MAX_COMPARISON_TABS) {
        throw new Error(`Close a comparison in the simplified viewer first. A workbench holds up to ${MAX_COMPARISON_TABS} tabs.`);
      }
      if (detached() && windowId) {
        if (!await captureDetached(windowId)) return;
        if (!detached() || !fullComparison()) return;
      }
    }
    return append([{
      paths, mode: requestedMode, align: "complete", rules: "standard",
      table: { delimiter: "auto", header: false, keys: [0] },
    }], undefined, undefined, position(), true);
  },
  swap() {
    const paths = viewerPaths();
    if (paths?.length !== 2 || outcome().kind === "loading") return;
    batch(() => {
      update({ paths: [paths[1], paths[0]] });
      void load(rules());
    });
  },
  close(restore = true) {
    retire();
    releaseWindow();
    capture = undefined;
    batch(() => {
      setTabs([]);
      setRecent([]);
      setSelected(0);
      setScreen("files");
      setLocation("inside");
    });
    if (restore) restoreFocus();
    else opener = undefined;
  },
};
