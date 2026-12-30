import { invoke } from "@tauri-apps/api/core";
import { createEffect, createSignal, onCleanup, onMount, Show } from "solid-js";
import desktopScript from "@comparecraft/desktop/desktop.js?raw";
import desktopStyle from "@comparecraft/desktop/desktop.css?raw";
import { compareCraftWorkspace as desktop } from "../state/compareCraftWorkspace";
import { appearanceStore } from "../state/appearanceStore";
import { desktopTextLimits, quickCompare } from "../state/fileComparisonStore";
import { settingsDialogState } from "../state/settingsDialogState";
import { isTauriRuntime } from "../utils/tauri";
import { ComparisonCloseReview } from "./ComparisonCloseReview";
import type { VisualComparison } from "../../types/tauri.types";

interface DesktopMessage {
  id: number;
  command: string;
  value?: boolean;
  selected?: string;
  ids?: string[];
  args: Record<string, unknown>;
}

function documentSource() {
  const nonce = crypto.randomUUID();
  return `<!doctype html><html><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; frame-src about:; base-uri 'none'; form-action 'none'">
    <style>${desktopStyle}
    @media (max-width: 820px) {
      .home { grid-template-columns: minmax(0, 1fr); padding: 12px; }
      .home-col { min-width: 0; }
      .toolbar { max-height: 30vh; overflow: auto; }
    }
    </style></head><body><div id="root"></div>
    <script nonce="${nonce}">${desktopScript.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}

export default function ComparisonDesktop() {
  const [error, setError] = createSignal("");
  const [ready, setReady] = createSignal(false);
  const channel = new MessageChannel();
  const allowed = new Set<string>();
  const outputs = new Set<string>();
  let saveError = "";
  function takeSaveError() {
    const message = saveError;
    saveError = "";
    return message;
  }
  let frame!: HTMLIFrameElement;
  let disposed = false;
  let unlisten: (() => void) | undefined;
  let timeout: ReturnType<typeof setTimeout>;

  function input(value: unknown): string {
    if (typeof value !== "string" || !allowed.has(value)) {
      throw new Error("Choose a local file with the … button first.");
    }
    return value;
  }

  // Closed vocabulary: the sandbox can neither invoke arbitrary Tauri methods nor grant itself paths.
  async function dispatch({ command, args }: DesktopMessage): Promise<unknown> {
    const view = (kind: string, parameters: Record<string, unknown>) =>
      invoke("comparison_desktop_view", { operation: { kind, ...parameters }, textLimits: desktopTextLimits() });
    const inputs = () => ({ left: input(args.left), right: input(args.right) });
    switch (command) {
      case "close": return desktop.close();
      case "comparisonSettings": return settingsDialogState.open("comparison");
      case "loadPatch": {
        const patch = await invoke<VisualComparison>("view_patch_file", {
          comparisonId: crypto.randomUUID(), path: input(args.path),
        });
        if (patch.kind !== "patch") throw new Error("Expected a patch preview.");
        return patch.result.lines;
      }
      case "compareDiskBytes": {
        const { left, right } = inputs();
        return (await quickCompare([left, right])).message;
      }
      case "reviewTab":
        if (typeof args.tabId !== "string" || !desktop.tabIds().includes(args.tabId)) return false;
        return desktop.canLeave(args.tabId);
      case "ask":
      case "message": {
        const dialogs = await import("@tauri-apps/plugin-dialog");
        const message = String(args.text).slice(0, 2048);
        return command === "ask" ? dialogs.ask(message, "CompareCraft") : dialogs.message(message, "CompareCraft");
      }
      case "open": {
        const { open } = await import("@tauri-apps/plugin-dialog");
        const path = await open({ title: "Choose a local comparison file", multiple: false, directory: false });
        if (path) allowed.add(path);
        return path;
      }
      case "output": {
        const path = await invoke<string | null>("comparison_output_path");
        if (path) outputs.add(path);
        return path;
      }
      case "clipboardRead": {
        const { ask } = await import("@tauri-apps/plugin-dialog");
        if (!await ask("Read clipboard text into CompareCraft?", "CompareCraft")) throw new Error("Paste cancelled.");
        return navigator.clipboard.readText();
      }
      case "clipboardWrite": return navigator.clipboard.writeText(String(args.text));
      case "load_text": return view("text", { path: input(args.path) });
      case "path_info": return view("info", { path: input(args.path) });
      case "read_bytes": return view("bytes", { path: input(args.path), offset: args.offset, len: args.len });
      case "read_data_url": return view("image", { path: input(args.path) });
      case "diff_texts": return view("diff", { left: args.left, right: args.right, rules: args.rules });
      case "validate_text_rules": return view("validate", { rules: args.rules });
      case "merge_texts": return view("merge", { left: args.left, right: args.right, base: args.base, rules: args.rules });
      case "hex_align": return view("hex", { ...inputs(), align: args.align });
      case "compare_tables": return view("table", { ...inputs(), options: args.options });
      case "pix_compare": return view("picture", { ...inputs(), options: args.options });
      case "save_text": {
        const { path, version, lines, encoding, bom, eol, finalNewline } = args;
        if (typeof path !== "string" || (version ? !allowed.has(path) : !outputs.has(path))) {
          throw new Error("Choose a new output with Save As or the output … button.");
        }
        if (desktop.saving()) throw new Error("A save is already in progress.");
        desktop.setSaving(true);
        try {
          const saved = await invoke("save_comparison_text", {
            edit: { path, version, lines, encoding, bom, eol, finalNewline },
          });
          outputs.delete(path);
          allowed.add(path);
          return saved;
        } finally {
          if (!disposed) desktop.setSaving(false);
        }
      }
      case "make_report": {
        const request = args.request;
        if (!request || typeof request !== "object" || !("left" in request) || !("right" in request)
          || !("kind" in request)) throw new Error("A file pair is required.");
        const options = "view" in request && request.view && typeof request.view === "object" ? request.view : {};
        const pair = { kind: request.kind, left: input(request.left), right: input(request.right),
          view: { rules: "rules" in options ? options.rules : undefined, table: "table" in options ? options.table : undefined } };
        const save = args.target === "file:";
        const result = await invoke<string | null>("comparison_desktop_report", { pair, spec: args.spec, save, textLimits: desktopTextLimits() });
        return save ? result === null ? "" : "saved" : result;
      }
      default: throw new Error("That action is not available in Tycho.");
    }
  }

  createEffect(() => {
    if (!ready()) return;
    void appearanceStore.state.resolvedThemeId;
    channel.port1.postMessage({ command: "theme", value: document.documentElement.style.colorScheme });
  });

  createEffect(() => {
    if (!ready() || !desktop.pending().length) return;
    for (const input of desktop.pending()) {
      if (input.kind !== "home") input.paths.forEach(path => allowed.add(path));
      channel.port1.postMessage({ command: "openComparison", input });
    }
    desktop.delivered();
  });

  onMount(async () => {
    try {
      if (!isTauriRuntime()) throw new Error("Desktop integration requires Tycho.");
      const bridge = window as Window & { __TAURI_INTERNALS__?: { metadata?: unknown } };
      if (bridge.__TAURI_INTERNALS__?.metadata) {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        unlisten = await getCurrentWindow().onCloseRequested(async event => {
          if (!await desktop.canLeave()) event.preventDefault();
        });
        if (disposed) { unlisten(); return; }
      }
      channel.port1.onmessage = async ({ data }: MessageEvent<DesktopMessage>) => {
        if (disposed) return;
        if (data.command === "reviewResult") return;
        if (data.command === "ready") {
          clearTimeout(timeout);
          setReady(true);
          if (desktop.visible()) frame.focus({ preventScroll: true });
          return;
        }
        if (data.command === "dirty") { desktop.setDirty(data.value === true); return; }
        if (data.command === "tabs" && typeof data.selected === "string" && Array.isArray(data.ids)) {
          desktop.syncTabs(data.selected, data.ids);
          return;
        }
        try {
          const result = await dispatch(data);
          if (!disposed) channel.port1.postMessage({ id: data.id, result });
        } catch (cause) {
          if (disposed) return;
          if (data.command === "save_text") saveError = String(cause);
          channel.port1.postMessage({ id: data.id, error: String(cause) });
        }
      };
      frame.onload = () => {
        frame.onload = null;
        frame.contentWindow?.postMessage({ type: "tycho-comparecraft" }, "*", [channel.port2]);
      };
      frame.srcdoc = documentSource();
      timeout = setTimeout(() => setError("CompareCraft did not start. Return to the simplified viewer."), 15000);
    } catch (cause) {
      setError(`Cannot start CompareCraft: ${String(cause)}`);
    }
  });
  onCleanup(() => {
    disposed = true;
    clearTimeout(timeout);
    channel.port1.close();
    channel.port2.close();
    unlisten?.();
  });

  return (
    <>
      <Show when={error()} fallback={<Show when={!ready()}><p role="status">Opening CompareCraft…</p></Show>}>
        <p role="alert">{error()}</p>
      </Show>
      <iframe ref={frame} title="CompareCraft desktop" sandbox="allow-scripts" class="min-h-0 w-full flex-1 border-0" />
      <Show when={ready()}><ComparisonCloseReview port={channel.port1} takeSaveError={takeSaveError} /></Show>
    </>
  );
}
