import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import { compareCraftWorkspace as desktop } from "../state/compareCraftWorkspace";

interface Change {
  id: string;
  label: string;
  path: string;
}

interface ReviewResult {
  command: "reviewResult";
  requestId: number;
  items?: Change[];
  error?: string;
}

export function ComparisonCloseReview(props: { port: MessagePort; takeSaveError: () => string }) {
  let dialog!: HTMLDialogElement;
  let cancel!: HTMLButtonElement;
  const [items, setItems] = createSignal<Change[]>([]);
  const [checked, setChecked] = createSignal<string[]>([]);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [partial, setPartial] = createSignal(false);
  let scope: string | undefined;
  let requestId = 0;
  let resolve: ((leave: boolean) => void) | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function finish(leave: boolean) {
    clearTimeout(timeout);
    dialog.close();
    resolve?.(leave);
    resolve = undefined;
  }

  function send(selected: string[]) {
    setBusy(true);
    setError("");
    props.takeSaveError();
    props.port.postMessage({ command: "reviewChanges", requestId: ++requestId, scope, selected });
    // Only time out discovery. A native save or conflict prompt may take arbitrarily long.
    if (!selected.length) timeout = setTimeout(() => {
      setBusy(false);
      setError("CompareCraft did not respond. Cancel and try again.");
    }, 8000);
  }

  function receive({ data }: MessageEvent<ReviewResult>) {
    if (!resolve || data.command !== "reviewResult" || data.requestId !== requestId || !busy()) return;
    clearTimeout(timeout);
    if (!Array.isArray(data.items)) {
      setBusy(false);
      setItems([]);
      setError(data.error || "Could not check unsaved changes. Cancel and try again.");
      cancel.focus({ preventScroll: true });
      return;
    }
    const changes = data.items;
    const initial = !items().length;
    setBusy(false);
    if (!changes.length && !data.error) {
      finish(true);
      return;
    }
    setItems(changes);
    setChecked(changes.map(item => item.id).filter(id => initial || checked().includes(id)));
    setPartial(!initial && !data.error);
    setError(data.error ? [data.error, props.takeSaveError()].filter(Boolean).join(" ") : "");
    cancel.focus({ preventScroll: true });
  }

  onMount(() => {
    props.port.addEventListener("message", receive);
    const unregister = desktop.registerReview(tabId => new Promise<boolean>(done => {
      resolve = done;
      scope = tabId;
      setItems([]);
      setChecked([]);
      setPartial(false);
      dialog.showModal();
      send([]);
    }));
    onCleanup(() => {
      unregister();
      props.port.removeEventListener("message", receive);
      if (resolve) finish(false);
    });
  });

  return (
    <Portal>
      <dialog ref={dialog} class="comparison-close-review" aria-modal="true" aria-label="Unsaved CompareCraft changes"
        onKeyDown={event => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          if (!busy()) finish(false);
        }}
        onCancel={event => { event.preventDefault(); if (!busy()) finish(false); }}>
        <h2 class="settings-dialog-title">Unsaved CompareCraft changes</h2>
        <p class="my-3 text-sm">
          {busy() ? (items().length ? "Saving selected files…" : "Checking for unsaved changes…")
            : partial() ? "Selected files saved. Save the remaining changes, discard them, or cancel closing."
            : items().length ? "Select files to save before closing. Unchecked changes stay open until you explicitly discard them."
            : "Closing paused."}
        </p>
        <div class="max-h-[45vh] overflow-auto">
          <For each={items()}>{item => (
            <label class="flex cursor-pointer items-center gap-3 border-b border-current/15 py-2 text-sm">
              <input type="checkbox" checked={checked().includes(item.id)} disabled={busy()}
                onChange={event => setChecked(ids => event.currentTarget.checked
                  ? [...ids, item.id] : ids.filter(id => id !== item.id))} />
              <span class="min-w-0 break-all"><strong>{item.label}</strong><br />{item.path}</span>
            </label>
          )}</For>
        </div>
        <Show when={error()}><p class="mt-3 break-words text-sm" role="alert">{error()}</p></Show>
        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" class="settings-dialog-secondary-button" ref={cancel} disabled={busy()}
            onClick={() => finish(false)}>Cancel</button>
          <Show when={items().length}>
            <button type="button" class="settings-dialog-secondary-button" disabled={busy()}
              onClick={() => finish(true)}>{partial() ? "Discard remaining" : "Discard all"}</button>
            <button type="button" class="settings-dialog-secondary-button" disabled={busy() || !checked().length}
              onClick={() => send(checked())}>Save selected</button>
          </Show>
        </div>
      </dialog>
    </Portal>
  );
}
