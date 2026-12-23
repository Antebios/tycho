import { invoke } from "@tauri-apps/api/core";
import { comparisonReport } from "@comparecraft/embedded";
import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import type { ComparisonSnapshot } from "../../types/comparisonWindow";
import { trapModalFocus } from "../utils/modalFocusHelpers";

interface Inventory {
  files: number;
  folders: number;
  document: string;
}

type Preview = { kind: "report"; snapshot: ComparisonSnapshot } | { kind: "snapshot"; inventory: Inventory };
type ExportFormat = "text" | "html" | "snapshot";
const button = "settings-dialog-secondary-button";

function ExportDialog(props: { preview: Preview; close: () => void }) {
  const [details, setDetails] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [status, setStatus] = createSignal("");
  const [error, setError] = createSignal("");
  const inventory = () => props.preview.kind === "snapshot" && props.preview.inventory;
  const title = () => inventory() ? "Folder snapshot" : "Comparison report";
  const body = createMemo(() => {
    if (props.preview.kind === "snapshot") return props.preview.inventory.document;
    const { outcome, paths, rules, table } = props.preview.snapshot;
    if (outcome.kind === "loading" || outcome.kind === "error" || outcome.kind === "quick") return null;
    return comparisonReport({ source: outcome, labels: paths, rules, keys: table.keys }, details());
  });
  let close!: HTMLButtonElement;
  let area!: HTMLPreElement;
  onMount(() => close.focus({ preventScroll: true }));

  function changeLayout(detailed: boolean) {
    setDetails(detailed);
    setError("");
    setStatus("");
    area.scrollTop = 0;
  }

  async function save(format: ExportFormat) {
    const content = body();
    if (!content || saving()) return;
    setSaving(true);
    setStatus("");
    setError("");
    try {
      const saved = await invoke<boolean>("export_comparison", { format, body: content });
      setStatus(saved ? "Export saved." : "Export cancelled.");
    } catch (cause) {
      setError(String(cause));
    } finally {
      setSaving(false);
      close.focus({ preventScroll: true });
    }
  }

  return (
    <Portal>
      <div class="settings-dialog-overlay comparison-preview">
        <div class="settings-dialog" role="dialog" aria-label={title()} aria-modal="true"
          onKeyDown={event => {
            event.stopPropagation();
            if (trapModalFocus(event, event.currentTarget)) return;
            if (event.key === "Escape" && !saving()) {
              event.preventDefault();
              props.close();
            }
          }}>
          <header class="settings-dialog-header">
            <h2 class="settings-dialog-title">{title()}</h2>
            <button ref={close} class={button} disabled={saving()} onClick={props.close}>Close preview</button>
          </header>
          <div class="flex flex-wrap items-center gap-2 p-3 text-xs">
            <Show when={inventory()} fallback={<>
              <div class="comparison-choices" role="group" aria-label="Report layout">
                <button class={button} aria-pressed={!details()} disabled={saving()} onClick={() => changeLayout(false)}>Summary</button>
                <button class={button} aria-pressed={details()} disabled={saving()} onClick={() => changeLayout(true)}>Details</button>
              </div>
              <button class={button} disabled={!body() || saving()} onClick={() => void save("text")}>Save Text…</button>
              <button class={button} disabled={!body() || saving()} onClick={() => void save("html")}>Save HTML…</button>
              <button class={button} disabled={!body() || saving()} onClick={() => {
                // Print styles hide the toolbar. Keep keyboard focus in the visible preview.
                area.focus({ preventScroll: true });
                setStatus("");
                setError("");
                void invoke<void>("print_comparison_report").catch(cause => setError(String(cause)));
              }}>Print…</button>
            </>}>{data => <>
              <span>Files: {data().files} · Folders: {data().folders} · Metadata only</span>
              <button class={button} disabled={saving()} onClick={() => void save("snapshot")}>Save Snapshot As…</button>
            </>}</Show>
            <p class="settings-dialog-hint w-full">Review before sharing. Paths and file data may be private. Save creates a new file only.</p>
            <Show when={status()}><p role="status">{status()}</p></Show>
            <Show when={error()}><p role="alert">{error()}</p></Show>
            <Show when={!body()}><p role="alert">This report exceeds 512 KiB. Choose Summary.</p></Show>
          </div>
          <pre ref={area} tabIndex={0} class="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-all p-3 text-xs">{body()}</pre>
        </div>
      </div>
    </Portal>
  );
}

export function ComparisonExport(props: { snapshot?: ComparisonSnapshot }) {
  const [preview, setPreview] = createSignal<Preview>();
  const [error, setError] = createSignal("");
  const [reading, setReading] = createSignal(false);
  let trigger!: HTMLButtonElement;
  let disposed = false;
  onCleanup(() => { disposed = true; });
  const enabled = () => {
    const kind = props.snapshot?.outcome.kind;
    return kind !== "quick" && kind !== "loading" && kind !== "error";
  };

  async function open() {
    if (props.snapshot) {
      setPreview({ kind: "report", snapshot: props.snapshot });
      return;
    }
    setReading(true);
    setError("");
    try {
      const dialog = await import("@tauri-apps/plugin-dialog");
      if (disposed) return;
      const path = await dialog.open({
        title: "Inspect CompareCraft snapshot", multiple: false, directory: false,
        filters: [{ name: "CompareCraft snapshot", extensions: ["ccsnap"] }],
      });
      if (!path || disposed) return;
      const inventory = await invoke<Inventory>("inspect_comparison_snapshot", { path });
      if (!disposed) setPreview({ kind: "snapshot", inventory });
    } catch (cause) {
      setError(String(cause));
    } finally {
      setReading(false);
      if (!disposed && !preview()) trigger.focus({ preventScroll: true });
    }
  }

  return <>
    <Show when={enabled()}>
      <button ref={trigger} class={button} type="button" disabled={reading()} onClick={() => void open()}>
        {props.snapshot ? "Report" : "Inspect Snapshot…"}
      </button>
    </Show>
    <Show when={error()}><p role="alert">{error()}</p></Show>
    <Show when={preview()} keyed>{value => (
      <ExportDialog preview={value} close={() => {
        setPreview(undefined);
        trigger.focus({ preventScroll: true });
      }} />
    )}</Show>
  </>;
}
