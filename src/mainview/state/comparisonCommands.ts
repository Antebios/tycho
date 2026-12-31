import { createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type { ComparisonCounterpart, ComparisonMode } from "../../types/tauri.types";
import type { Command } from "../utils/commandRegistryHelpers";
import {
  comparisonActions, comparisonActionIds, isFormatAction, needsViewer, resolveComparison, singleFile,
  type ComparisonAction, type ComparisonInputs, type ComparisonTarget, type FilePair,
} from "../utils/comparisonActions";
import { getPathLeaf } from "../utils/fileListViewHelpers";
import { isTauriRuntime } from "../utils/tauri";
import { isVirtualPath } from "../utils/virtualLocations";
import {
  defaultComparison, fileComparisonStore, fullComparison, quickCompare, rememberComparison, visualCompareEnabled,
} from "./fileComparisonStore";
import { folderComparisonStore } from "./folderComparisonStore";
import { paneCommandHandlers } from "./paneCommandHandlers";
import { paneKeyActions } from "./paneKeyActions";
import { paneStore } from "./paneStore";
import { settingsDialogState } from "./settingsDialogState";
import { toastStore } from "./toastStore";
import { comparisonTabContext, openComparisonTabs } from "./tabCommands";
import { compareCraftWorkspace } from "./compareCraftWorkspace";

interface Mark {
  path: string;
  identity: string;
}

const [mark, setMark] = createSignal<Mark>();
export const markedName = () => getPathLeaf(mark()?.path ?? "");
let generation = 0;
let lookupToast: string | undefined;

export function resetComparisonContext() {
  compareCraftWorkspace.reset();
  generation++;
  setMark(undefined);
  if (lookupToast) toastStore.dismiss(lookupToast);
  lookupToast = undefined;
  fileComparisonStore.close(false);
  folderComparisonStore.clear();
}

function inputs(cursor = false): ComparisonInputs {
  const pane = paneCommandHandlers.handlers();
  const split = paneStore.state.orientation !== "single";
  const selection = (side: "primary" | "secondary") => {
    const actions = paneKeyActions.forPane(side);
    return (cursor ? actions?.selectedEntries() : actions?.explicitSelection()) ?? [];
  };
  const directory = (side: "primary" | "secondary") => {
    const path = pane?.paneDirectory(side);
    return path && !isVirtualPath(path) ? path : null;
  };
  return {
    left: selection("primary"), right: split ? selection("secondary") : [],
    leftFolder: directory("primary"), rightFolder: split ? directory("secondary") : null,
    focused: split ? paneStore.state.focusedPane : "primary",
  };
}

function focusedFile() {
  const { left, right, focused } = inputs();
  return singleFile(focused === "primary" ? left : right);
}

function selectedPatch() {
  const path = focusedFile();
  return path && /\.(patch|diff)$/i.test(path) ? path : undefined;
}

function selectedFolders(): FilePair | undefined {
  const { left, right } = inputs();
  if (left.length === 1 && right.length === 1 && left[0].isDirectory && right[0].isDirectory) {
    return [left[0].path, right[0].path];
  }
}

export function primaryComparison() {
  if (folderComparisonStore.result()) return "exit";
  const mode = defaultComparison();
  if (mode !== "smart") return mode === "files" && !visualCompareEnabled() ? "quick" : mode;
  const target = resolveComparison(inputs(), mode);
  if (!target || target.kind === "folders") return "folders";
  return visualCompareEnabled() ? "files" : "quick";
}

export function comparisonTitle(action: ComparisonAction): string {
  const label = comparisonActions[action].label;
  if (action === "patch") return `${label}: ${selectedPatch() ?? "Select one .patch or .diff file"}`;
  if (action === "marked") return markedName() ? `Compare With ${markedName()}` : label;
  if (action === "mark" || action === "pick" || action === "pickFolders" || action === "selectedFolders") return label;
  const target = resolveComparison(inputs(action === "across"), action);
  if (!target) return `${label}: ${action === "folders" ? "Open two folders" : "Select files to compare"}`;
  if (target.kind === "folders") return label;
  if (target.kind === "counterpart") return `${label}: ${getPathLeaf(target.source)} in the other pane`;
  return `${label}: ${target.paths.map(getPathLeaf).join(" ↔ ")}`;
}

function canRun(action: ComparisonAction) {
  if (!fileComparisonStore.canOpen()) return false;
  if (needsViewer(action) && !visualCompareEnabled()) return false;
  if (action === "patch") return Boolean(selectedPatch());
  if (action === "pick") return isTauriRuntime();
  if (action === "pickFolders") return isTauriRuntime() && !folderComparisonStore.running();
  if (action === "selectedFolders") return Boolean(selectedFolders()) && !folderComparisonStore.running();
  if (action === "mark") return Boolean(focusedFile());
  if (action === "marked") {
    const path = focusedFile();
    return Boolean(mark() && path && mark()?.path !== path);
  }
  if (action === "folders" && folderComparisonStore.running()) return false;
  return Boolean(resolveComparison(inputs(action === "across"), action));
}

async function identify(path: string) {
  const [identity] = await invoke<(string | null)[]>("selection_identities", { paths: [path] });
  if (!identity) throw new Error("Cannot verify the selected file. Select it again.");
  return identity;
}

async function pickPath(title: string, directory = false) {
  const { open } = await import("@tauri-apps/plugin-dialog");
  return open({ title, directory, multiple: false });
}

function report(error: unknown) {
  toastStore.show({ message: error instanceof Error ? error.message : String(error), variant: "error" });
}

type FileMode = ComparisonMode | "quick";

function comparisonMode(action: ComparisonAction): FileMode {
  return action === "quick" || isFormatAction(action) ? action : "auto";
}

function toolbarPicker(action: ComparisonAction) {
  if (folderComparisonStore.running()) return;
  if (action === "folders" && canRun("pickFolders")) {
    return {
      hint: "Opens a folder picker when two folders aren't open.",
      run: () => void execute("pickFolders"),
    };
  }
  if (action !== "files" && action !== "quick" && !isFormatAction(action)) return;
  if (!canRun("pick") || (needsViewer(action) && !visualCompareEnabled())) return;
  return {
    hint: "Opens a file picker when there isn't a pair to compare.",
    run: () => void execute("pick", comparisonMode(action)),
  };
}

async function comparePair(paths: FilePair, mode: FileMode, ticket: number) {
  if (ticket !== generation) return;
  if (mode !== "quick" && visualCompareEnabled()) {
    if (!await fileComparisonStore.open(paths, mode) || ticket !== generation) return;
    rememberComparison("files");
  } else {
    const result = await quickCompare(paths);
    if (ticket !== generation) return;
    toastStore.show(result);
    rememberComparison(mode === "quick" ? "quick" : "files");
  }
  return true;
}

async function compareCounterpart(target: Extract<ComparisonTarget, { kind: "counterpart" }>, mode: FileMode, ticket: number) {
  const { source, directory, sourceLeft } = target;
  const identity = await identify(source);
  if (ticket !== generation) return;
  const result = await invoke<ComparisonCounterpart>("find_comparison_counterpart", { source, directory });
  const useOther = async (other: string | null) => {
    if (!other || ticket !== generation) return;
    if (await identify(source) !== identity) throw new Error("The selected file changed. Select it again.");
    await comparePair(sourceLeft ? [source, other] : [other, source], mode, ticket);
  };
  if (ticket !== generation) return;
  if (result.kind === "match") return useOther(result.path);
  lookupToast = toastStore.show({
    message: result.kind === "missing"
      ? `No matching file for ${getPathLeaf(source)} in the other folder.`
      : `More than one file matches ${getPathLeaf(source)}.`,
    variant: "warning", durationMs: null,
    action: {
      label: "Choose Other File…",
      onAction: () => { void pickPath("Choose Other File").then(useOther).catch(report); },
    },
  });
}

async function compareFolders(left: string, right: string, ticket: number, current = comparisonTabContext()) {
  const result = await folderComparisonStore.compare(left, right, undefined, current);
  if (result && !result.truncated && ticket === generation) rememberComparison("folders");
}

async function openFolders(action: "selectedFolders" | "pickFolders", ticket: number) {
  const original = comparisonTabContext();
  let paths = selectedFolders();
  if (action === "pickFolders") {
    const left = await pickPath("Choose Left Folder", true);
    if (!left || ticket !== generation || !original()) return;
    const right = await pickPath("Choose Right Folder", true);
    if (!right || ticket !== generation || !original()) return;
    paths = [left, right];
  }
  if (!paths) return;
  const [left, right] = await invoke<FilePair>("prepare_comparison_folders", {
    leftPath: paths[0], rightPath: paths[1],
  });
  if (ticket !== generation || !original()) return;
  folderComparisonStore.clear();
  const current = await openComparisonTabs(left, right);
  if (current?.() && ticket === generation) await compareFolders(left, right, ticket, current);
}

async function execute(action: ComparisonAction, pickedMode: FileMode = "auto") {
  if (!isTauriRuntime()) {
    toastStore.show({ message: "Comparison is available in the desktop app.", variant: "warning" });
    return;
  }
  const ticket = ++generation;
  if (lookupToast) toastStore.dismiss(lookupToast);
  lookupToast = undefined;
  try {
    if (action === "patch") {
      const path = selectedPatch();
      if (path) await fileComparisonStore.open([path]);
      return;
    }
    if (action === "selectedFolders" || action === "pickFolders") {
      await openFolders(action, ticket);
      return;
    }
    if (action === "mark" || action === "marked") {
      const path = focusedFile();
      if (!path) return;
      if (action === "mark") {
        const identity = await identify(path);
        if (ticket !== generation) return;
        setMark({ path, identity });
        toastStore.show({ message: `Marked ${getPathLeaf(path)} for comparison.`, variant: "info" });
        return;
      }
      const saved = mark();
      if (!saved || path === saved.path) return;
      if (await identify(saved.path) !== saved.identity) throw new Error("The marked file was replaced. Mark it again.");
      if (await comparePair([saved.path, path], "auto", ticket) && mark() === saved) setMark(undefined);
      return;
    }
    if (action === "pick") {
      const left = await pickPath("Choose Left File");
      if (!left || ticket !== generation) return;
      const identity = await identify(left);
      if (ticket !== generation) return;
      const right = await pickPath("Choose Right File");
      if (!right || ticket !== generation) return;
      if (await identify(left) !== identity) throw new Error("The left file changed. Choose it again.");
      if (ticket !== generation || !fileComparisonStore.canOpen()) return;
      await comparePair([left, right], pickedMode, ticket);
      return;
    }
    const context = inputs(action === "across");
    const target = resolveComparison(context, action);
    const mode = comparisonMode(action);
    if (target?.kind === "folders" && context.leftFolder && context.rightFolder) {
      if (folderComparisonStore.result()) {
        folderComparisonStore.setSummaryOpen(true);
        return;
      }
      await compareFolders(context.leftFolder, context.rightFolder, ticket);
    } else if (target?.kind === "pair") {
      await comparePair(target.paths, mode, ticket);
    } else if (target?.kind === "counterpart") {
      await compareCounterpart(target, mode, ticket);
    }
  } catch (error) {
    if (ticket === generation) report(error);
  }
}

export function comparisonCommands(): Command[] {
  return [
    {
      id: "compare.popOut", label: "Pop Out Comparison", category: "Panes",
      when: () => Boolean(fileComparisonStore.visiblePaths()) && !fileComparisonStore.busy(),
      handler: fileComparisonStore.popOut,
    },
    {
      id: "compare.show", label: "Show Workbench", category: "Panes",
      when: () => (fullComparison() || fileComparisonStore.detached()) && fileComparisonStore.canOpen(),
      handler: fileComparisonStore.show,
    },
    {
      id: "compare.dock", label: "Dock Back", category: "Panes",
      when: () => fileComparisonStore.detached() && !fileComparisonStore.busy(),
      handler: () => fileComparisonStore.windowCommand("dock"),
    },
    ...comparisonActionIds.map((action) => ({
      id: comparisonActions[action].command,
      label: action === "across" ? "Compare Files Across Panes" : comparisonActions[action].label,
      category: "Panes",
      when: () => canRun(action),
      toolbarPicker: () => toolbarPicker(action),
      handler: () => void execute(action),
    })),
    {
      id: "compare.default", label: "Compare (Default Action)", category: "Panes",
      when: () => {
        const action = primaryComparison();
        return action === "exit" || canRun(action);
      },
      toolbarPicker: () => {
        const mode = defaultComparison();
        return toolbarPicker(mode === "smart" ? "files" : mode);
      },
      handler: () => {
        const action = primaryComparison();
        if (action === "exit") folderComparisonStore.clear();
        else void execute(action);
      },
    },
    {
      id: "compare.clearMark", label: "Clear Comparison Mark", category: "Panes",
      when: () => Boolean(mark()),
      handler: () => { setMark(undefined); },
    },
    {
      id: "compare.customize", label: "Customize Compare…", category: "Panes",
      handler: () => settingsDialogState.open("comparison"),
    },
  ];
}
