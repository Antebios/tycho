import { Channel, invoke } from "@tauri-apps/api/core";
import { ErrorBoundary, Show, createSignal } from "solid-js";
import { render } from "solid-js/web";
import { ComparisonPanel } from "./mainview/components/ComparisonPanel";
import type { ComparisonAction, ComparisonSnapshot } from "./types/comparisonWindow";
import type { TextViewport } from "@comparecraft/embedded";
import "./App.css";

interface Delivery {
  id: string;
  snapshot: string;
}

const [view, setView] = createSignal<ComparisonSnapshot>();
const [error, setError] = createSignal("");
const [busy, setBusy] = createSignal(true);
let current: string | undefined;
let capture: (() => TextViewport | null) | undefined;

async function send(action: ComparisonAction) {
  const id = current;
  if (!id || (busy() && action.kind !== "ready" && action.kind !== "failed")) return;
  if (action.kind !== "help") setBusy(true);
  try {
    await invoke("comparison_window_action", { id, action });
    if (id === current && action.kind === "ready") {
      setBusy(false);
      dockButton?.focus({ preventScroll: true });
    }
  } catch {
    if (id === current) {
      setBusy(false);
      setError("Could not contact the file manager. Use Dock Back in Tycho.");
    }
  }
}

let dockButton: HTMLButtonElement | undefined;

function dock() {
  void send({ kind: "dock", position: capture?.() ?? null });
}

async function refresh() {
  setBusy(true);
  setError("");
  const renderer = new Channel<"refresh" | "dock" | "resume" | "capture">(request => {
    if (request === "dock") dock();
    else if (request === "capture") void send({ kind: "captured", position: capture?.() ?? null });
    else if (request === "resume") setBusy(false);
    else void refresh();
  });
  try {
    const delivery = await invoke<Delivery>("comparison_window_snapshot", { renderer });
    current = delivery.id;
    const snapshot: ComparisonSnapshot = JSON.parse(delivery.snapshot);
    for (const [key, value] of Object.entries(snapshot.colors ?? {})) {
      if (key.startsWith("--theme-")) document.documentElement.style.setProperty(key, value);
    }
    capture = undefined;
    setView(snapshot);
  } catch {
    setError("Could not restore this comparison.");
    void send({ kind: "failed" });
  }
}

render(() => (
  <>
    <Show when={error()}>{message => <p class="fixed top-0 z-[10011] p-2" role="alert">{message()}</p>}</Show>
    <Show when={view()} keyed>
      {snapshot => (
        <ErrorBoundary fallback={() => {
          queueMicrotask(() => void send({ kind: "failed" }));
          return <p role="alert">Could not display the comparison.</p>;
        }}>
          <ComparisonPanel
            snapshot={snapshot}
            detached
            busy={busy()}
            action={send}
            onMount={read => {
              capture = read;
              if (view() === snapshot) void send({ kind: "ready" });
            }}
            header={<>
              <button ref={dockButton} type="button" class="settings-dialog-secondary-button" onClick={dock}
                title="Return this comparison to Tycho (Escape)">Dock Back</button>
              <button type="button" class="settings-dialog-secondary-button"
                onClick={() => void send({ kind: "help" })}>Help</button>
              <button type="button" class="settings-dialog-secondary-button"
                onClick={() => void send({ kind: "close" })}>{snapshot.workbench ? "Close tab" : "Close comparison"}</button>
            </>}
          />
        </ErrorBoundary>
      )}
    </Show>
  </>
), document.getElementById("root")!);
void refresh();
