import { batch, createSignal } from "solid-js";
import type { ViewerPaths } from "../../types/comparisonWindow";
import type { VisualComparison } from "../../types/tauri.types";
import { toastStore } from "./toastStore";

type DesktopInput = {
  id: string;
  kind: VisualComparison["kind"];
  paths: ViewerPaths;
} | { kind: "home" };

const [started, setStarted] = createSignal(false);
const [visible, setVisible] = createSignal(false);
const [dirty, setDirty] = createSignal(false);
const [saving, setSaving] = createSignal(false);
const [selected, setSelected] = createSignal<string>();
const [tabIds, setTabIds] = createSignal<string[]>([]);
const [pending, setPending] = createSignal<DesktopInput[]>([]);

function show(input?: DesktopInput) {
  batch(() => {
    if (input) setPending(list => [...list, input]);
    setStarted(true);
    setVisible(true);
  });
}

function reset() {
  batch(() => {
    setVisible(false);
    setStarted(false);
    setDirty(false);
    setSaving(false);
    setSelected(undefined);
    setTabIds([]);
    setPending([]);
  });
}

// Profile actions are synchronous. Never discard an editor behind a profile or settings dialog.
function canReset() {
  if (!dirty() && !saving() && !deciding) return true;
  toastStore.show({
    message: "Save your changes or close the CompareCraft workspace before switching profiles or levels.",
    variant: "warning",
  });
  return false;
}

let deciding = false;
type Review = (scope?: string) => Promise<boolean>;
let review: Review | undefined;

async function canLeave(scope?: string) {
  if (deciding || saving()) return false;
  if (!review) return !dirty();
  deciding = true;
  try {
    return await review(scope);
  } catch (cause) {
    toastStore.show({ message: `Cannot confirm close: ${String(cause)}`, variant: "error" });
    return false;
  } finally {
    deciding = false;
  }
}

export const compareCraftWorkspace = {
  started, visible, dirty, saving, pending, selected, tabIds, show, reset, canReset, canLeave,
  async close() { if (await canLeave()) reset(); },
  registerReview(handler: Review) {
    review = handler;
    return () => { if (review === handler) review = undefined; };
  },
  setDirty, setSaving,
  syncTabs(id: string, ids: string[]) {
    setSelected(id);
    setTabIds(ids);
  },
  hide: () => setVisible(false),
  toggle: () => visible() ? setVisible(false) : show(),
  delivered: () => setPending([]),
};
