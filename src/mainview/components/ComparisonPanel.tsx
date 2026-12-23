import { For, Show, createMemo, onCleanup, onMount, type JSX } from "solid-js";
import {
  HexComparisonView, PatchViewer, PictureComparisonView, TableComparisonView, TextComparisonView, WorkbenchTabs,
  comparisonTitle, type TextViewport,
} from "@comparecraft/embedded";
import type { ComparedTextSide, TableSettings } from "../../types/tauri.types";
import type { ComparisonAction, ComparisonSnapshot, WorkbenchState } from "../../types/comparisonWindow";
import { MAX_COMPARISON_TABS } from "../utils/comparisonLibrary";
import { trapModalFocus } from "../utils/modalFocusHelpers";

function side(label: string, data: ComparedTextSide) {
  const description = [
    data.encoding, data.bom && "BOM", data.eol,
    data.finalNewline ? "Final newline" : "No final newline",
  ].filter(Boolean).join(" · ");
  return { label, lines: data.lines, description };
}

function hexSide(label: string, encoded: string) {
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  return { label, bytes };
}

const delimiters = [
  ["auto", "Detect"], ["comma", "Comma"], ["tab", "Tab"], ["semicolon", "Semicolon"], ["pipe", "Pipe"],
] as const;

export function TabStrip(props: { state: WorkbenchState; disabled?: boolean; select: (index: number) => void }) {
  const tabs = createMemo(() => props.state.tabs.map(tab => ({
    title: tab.name || comparisonTitle(tab.names, tab.kind), kind: tab.kind,
  })));
  return <WorkbenchTabs tabs={tabs()} active={props.state.selected} disabled={props.disabled} select={props.select} />;
}

// Shared by both windows; do not import the file manager's stores or icon registry here.
export function ComparisonPanel(props: {
  snapshot: ComparisonSnapshot;
  detached: boolean;
  busy: boolean;
  action: (action: ComparisonAction) => void;
  onMount: (capture: () => TextViewport | null) => void;
  header: JSX.Element;
}) {
  let capture: (() => TextViewport) | undefined;
  let reloadButton!: HTMLButtonElement;
  let resultArea!: HTMLDivElement;
  let pendingKey = -1;
  const loading = () => props.busy || props.snapshot.outcome.kind === "loading";
  const patch = () => props.snapshot.paths.length === 1;
  const picture = () => props.snapshot.outcome.kind === "picture" || props.snapshot.mode === "picture";
  const hex = () => props.snapshot.outcome.kind === "hex" || props.snapshot.mode === "hex";
  const table = createMemo((previous: boolean) => {
    const { mode, outcome } = props.snapshot;
    if (mode !== "auto") return mode === "table";
    if (outcome.kind === "loading") return previous;
    return outcome.kind === "table" || (outcome.kind === "error" && !!outcome.invalidKeys);
  }, false);
  const options = () => props.snapshot.table;
  const changeTable = (update: Partial<TableSettings>) => {
    if (!loading()) props.action({ kind: "tableOptions", options: { ...options(), ...update } });
  };
  const keyButtons = () => Array.from(resultArea.querySelectorAll<HTMLButtonElement>("button[aria-pressed]"));
  const changeKeys = (keys: number[]) => {
    // The result is unmounted during recomparison. Keep Escape and Tab in the dialog.
    pendingKey = keyButtons().findIndex(button => button === document.activeElement);
    reloadButton.focus({ preventScroll: true });
    changeTable({ keys });
  };
  const tableReady = (read: () => TextViewport) => {
    capture = read;
    if (pendingKey >= 0 && document.activeElement === reloadButton) {
      keyButtons()[pendingKey]?.focus({ preventScroll: true });
    }
    pendingKey = -1;
  };
  const position = () => {
    const kind = props.snapshot.outcome.kind;
    return kind === "text" || kind === "hex" || kind === "table" || kind === "patch" ? capture?.() ?? null : null;
  };
  onMount(() => {
    // Wait for the nested Solid view to restore its controls before acknowledging the handoff.
    let disposed = false;
    onCleanup(() => { disposed = true; });
    queueMicrotask(() => {
      if (!disposed) props.onMount(position);
    });
  });

  return (
    <div class="settings-dialog-overlay" inert={props.busy}>
      <div
        role="dialog"
        aria-modal={!props.detached}
        aria-label={patch() ? "View Patch" : "Compare Files"}
        class="settings-dialog"
        style={{
          width: props.detached ? "100vw" : "95vw", height: props.detached ? "100vh" : "92vh",
          "max-height": props.detached ? "100vh" : undefined, "max-width": props.detached ? "100vw" : undefined,
          resize: "none", "--cc-font": "var(--font-mono)", "--cc-header": "var(--surface-container-highest)",
        }}
        onKeyDown={(event) => {
          if (trapModalFocus(event, event.currentTarget)) return;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            if (props.detached) props.action({ kind: "dock", position: position() });
            else if (props.snapshot.workbench) props.action({ kind: "files" });
            else props.action({ kind: "close" });
          }
        }}
      >
        <header class="settings-dialog-header">
          <h2 class="settings-dialog-title">CompareCraft · Read-only</h2>
          <div class="settings-dialog-header-actions">
            {props.header}
          </div>
        </header>
        <Show when={props.snapshot.workbench}>{state => (
          <TabStrip state={state()} disabled={loading()} select={index => {
            if (index !== state().selected) props.action({ kind: "selectTab", index, position: position() });
          }} />
        )}</Show>
        <div class="flex flex-wrap items-center gap-3 px-3 py-2 text-xs">
          <Show when={!patch()} fallback={<span>Unified patch · View only</span>}>
            <div role="group" aria-label="Compare as" class="comparison-choices">
              Compare as
              <For each={["auto", "text", "hex", "table", "picture"] as const}>{mode => (
                <button type="button" class="settings-dialog-secondary-button"
                  aria-pressed={props.snapshot.mode === mode} aria-disabled={loading()}
                  onClick={() => !loading() && props.action({ kind: "compareAs", mode })}>
                  {mode[0].toUpperCase() + mode.slice(1)}
                </button>
              )}</For>
            </div>
          </Show>
          <Show when={!patch() && !hex() && !table() && !picture()}>
            <label class="flex items-center gap-1">
              <input type="checkbox" checked={props.snapshot.rules === "strict"} aria-disabled={loading()}
                onClick={event => { if (loading()) event.preventDefault(); }}
                onChange={event => props.action({ kind: event.currentTarget.checked ? "strict" : "standard" })} />
              Strict
            </label>
          </Show>
          <Show when={hex()}>
            <div role="group" aria-label="Hex alignment" class="comparison-choices">
              Alignment
              <For each={["complete", "fast", "none"] as const}>{align => (
                <button type="button" class="settings-dialog-secondary-button"
                  aria-pressed={props.snapshot.align === align} aria-disabled={loading()}
                  onClick={() => !loading() && props.action({ kind: "alignment", align })}>
                  {align === "complete" ? "Complete" : align === "fast" ? "Fast" : "None"}
                </button>
              )}</For>
            </div>
          </Show>
          <button ref={reloadButton} type="button" class="settings-dialog-secondary-button" aria-disabled={loading()}
            onClick={() => !loading() && props.action({ kind: "reload" })}>Reload</button>
          <Show when={!patch()}>
            <Show when={props.snapshot.workbench}>{state => (
              <button type="button" class="settings-dialog-secondary-button"
                disabled={loading() || state().tabs.length >= MAX_COMPARISON_TABS}
                title="Inspect the same inputs in another tab without replacing this result"
                onClick={() => props.action({ kind: "child", mode: hex() ? "text" : "hex", position: position() })}>
                Open as {hex() ? "Text" : "Hex"} in new tab
              </button>
            )}</Show>
            <button type="button" class="settings-dialog-secondary-button" aria-disabled={loading()}
              onClick={() => !loading() && props.action({ kind: "swap" })}>Swap Sides</button>
            <button type="button" class="settings-dialog-secondary-button" aria-disabled={loading()}
              onClick={() => !loading() && props.action({ kind: "quick" })}>Quick Compare</button>
          </Show>
        </div>
        <Show when={table()}>
          <div class="flex flex-wrap items-center gap-3 px-3 pb-2 text-xs">
            <div role="group" aria-label="Table delimiter" class="comparison-choices">
              Delimiter
              <For each={delimiters}>{([delimiter, label]) => (
                <button type="button" class="settings-dialog-secondary-button"
                  aria-pressed={options().delimiter === delimiter} aria-disabled={loading()}
                  onClick={() => changeTable({ delimiter })}>{label}</button>
              )}</For>
            </div>
            <label class="flex items-center gap-1">
              <input type="checkbox" checked={options().header} aria-disabled={loading()}
                onClick={event => { if (loading()) event.preventDefault(); }}
                onChange={event => changeTable({ header: event.currentTarget.checked })} />
              Header row
            </label>
            <div class="comparison-choices">
              <button type="button" class="settings-dialog-secondary-button"
                aria-pressed={!options().keys.length} aria-disabled={loading()}
                onClick={() => changeTable({ keys: options().keys.length ? [] : [0] })}>Match by content</button>
              <span>Keys: {options().keys.map(key => key + 1).join(", ") || "none"} · Click a heading to toggle</span>
            </div>
          </div>
        </Show>
        <Show when={props.snapshot.outcome} keyed>
          {outcome => {
            const paths = props.snapshot.paths;
            if (outcome.kind === "loading" || outcome.kind === "error" || outcome.kind === "quick") {
              return (
                <div class="overflow-auto p-3 text-sm">
                  <p class="break-all">{paths.join(" ↔ ")}</p>
                  <p role={outcome.kind === "error" ? "alert" : "status"}>
                    {outcome.kind === "loading" ? "Reading…" : outcome.message}
                  </p>
                </div>
              );
            }
            if (outcome.kind === "patch") {
              return (
                <div class="min-h-0 flex-1">
                  <Show when={outcome.result.lossy}>
                    <span role="alert">Some characters could not be decoded exactly.</span>
                  </Show>
                  <PatchViewer label={paths[0]} lines={outcome.result.lines}
                    initialViewport={props.snapshot.position ?? undefined}
                    onReady={read => { capture = read; }} />
                </div>
              );
            }
            if (paths.length !== 2) return <p role="alert">Expected a pair of files.</p>;
            const [left, right] = paths;
            return <>
              <div class="px-3 text-xs">
                {outcome.result.byteIdentical ? "Byte-identical files." : "File bytes differ."}
                <Show when={props.detached || props.snapshot.workbench}> Snapshot · Reload to check for changes.</Show>
                <Show when={(outcome.kind === "text" && (outcome.result.left.lossy || outcome.result.right.lossy))
                  || (outcome.kind === "table" && outcome.result.lossy)}>
                  <span role="alert"> Some characters could not be decoded exactly.</span>
                </Show>
              </div>
              <div ref={resultArea} class="min-h-0 flex-1">
                {outcome.kind === "picture" ? (
                  <PictureComparisonView leftLabel={left} rightLabel={right} result={outcome.result} />
                ) : outcome.kind === "table" ? (
                  <TableComparisonView
                    leftLabel={left}
                    rightLabel={right}
                    data={outcome.result.data}
                    rightHeader={outcome.result.rightHeader}
                    rightDelimiter={outcome.result.rightDelimiter}
                    keys={options().keys}
                    onKeysChange={changeKeys}
                    initialViewport={props.snapshot.position ?? undefined}
                    onReady={tableReady}
                  />
                ) : outcome.kind === "hex" ? (
                  <HexComparisonView
                    left={hexSide(left, outcome.result.leftBase64)}
                    right={hexSide(right, outcome.result.rightBase64)}
                    alignment={outcome.result.alignment}
                    initialViewport={props.snapshot.position ?? undefined}
                    onReady={read => { capture = read; }}
                  />
                ) : (
                  <TextComparisonView
                    left={side(left, outcome.result.left)}
                    right={side(right, outcome.result.right)}
                    diff={outcome.result.diff}
                    initialViewport={props.snapshot.position ?? undefined}
                    onReady={read => { capture = read; }}
                  />
                )}
              </div>
            </>;
          }}
        </Show>
      </div>
    </div>
  );
}
