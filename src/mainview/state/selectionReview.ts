import { invoke } from "@tauri-apps/api/core";
import { createSignal } from "solid-js";
import type { FileEntry } from "../../types/tauri.types";
import { directoryTabsStore, type DirectoryTab } from "./directoryTabsStore";
import { paneCommandHandlers } from "./paneCommandHandlers";
import { paneKeyActions } from "./paneKeyActions";
import { paneStore, type FocusedPane } from "./paneStore";
import { toastStore } from "./toastStore";
import { workspaceStore } from "./workspaceStore";

function focusedPane(): FocusedPane {
  return paneStore.state.orientation === "single" ? "primary" : paneStore.state.focusedPane;
}

function activeTab(pane: FocusedPane) {
  const tabs = pane === "primary" ? directoryTabsStore : paneStore.getSecondaryTabs();
  return tabs.state.tabs.find((tab) => tab.id === tabs.state.activeTabId);
}

// DirectoryTab objects move with their tab but are never reused on reopen
// or profile load, even when the serialized tab ID is the same.
interface Source {
  tab: DirectoryTab;
  folder: string;
  profile: string | null;
}

function source(pane: FocusedPane): Source | null {
  const tab = activeTab(pane);
  if (!tab || paneCommandHandlers.handlers()?.paneDirectory(pane) !== tab.path) return null;
  return { tab, folder: tab.path, profile: workspaceStore.getActiveProfileName() };
}

function isCurrent(origin: Source) {
  const current = source(focusedPane());
  return current?.tab === origin.tab && current.folder === origin.folder && current.profile === origin.profile;
}

async function identities(paths: readonly string[]) {
  const result = new Map<string, string>();
  for (let start = 0; start < paths.length; start += 1024) {
    const chunk = paths.slice(start, start + 1024);
    const ids = await invoke<(string | null)[]>("selection_identities", { paths: chunk });
    if (ids.length !== chunk.length) throw new Error("Incomplete selection identity response.");
    ids.forEach((id, index) => {
      if (typeof id === "string" && id) result.set(chunk[index], id);
    });
  }
  return result;
}

export interface SelectionCapture extends Source {
  paths: string[];
  cursor: string | null;
  identities: Promise<Map<string, string> | null>;
}

interface Snapshot extends Omit<SelectionCapture, "identities"> {
  identities: Map<string, string> | null;
}

const [snapshots, setSnapshots] = createSignal(new WeakMap<DirectoryTab, Snapshot>(), { equals: false });

function capture(pane = focusedPane(), paths?: readonly string[]): SelectionCapture | null {
  const origin = source(pane);
  if (!origin) return null;
  const actions = paneKeyActions.forPane(pane);
  const selected = new Set(paths ?? actions?.selectedEntries().map((entry) => entry.path));
  if (!selected.size) return null;
  const cursor = actions?.cursorEntry()?.path ?? null;
  const selection = [...selected];
  if (cursor) selected.add(cursor);
  // Start verification when the user chooses the source, not after a picker
  // or a conflict dialog. An unavailable identity never blocks an operation.
  return { ...origin, paths: selection, cursor, identities: identities([...selected]).catch(() => null) };
}

async function prepare(selection?: SelectionCapture | null): Promise<Snapshot | null> {
  return selection ? { ...selection, identities: await selection.identities } : null;
}

function commit(snapshot: Snapshot | null, renamed?: ReadonlyMap<string, string>) {
  if (!snapshot || snapshot.profile !== workspaceStore.getActiveProfileName()) return;
  if (renamed?.size) {
    // Only use exact target paths reported by successful operations. They
    // still have to match the original native identity at restore time.
    const target = (path: string) => renamed.get(path) ?? path;
    snapshot = {
      ...snapshot,
      paths: snapshot.paths.map(target),
      cursor: snapshot.cursor && target(snapshot.cursor),
      identities: snapshot.identities && new Map([...snapshot.identities].map(([path, id]) => [target(path), id])),
    };
  }
  setSnapshots(snapshots().set(snapshot.tab, snapshot));
}

function currentSnapshot() {
  const tab = activeTab(focusedPane());
  const snapshot = tab && snapshots().get(tab);
  return snapshot && isCurrent(snapshot) ? snapshot : null;
}

async function restore() {
  const snapshot = currentSnapshot();
  if (!snapshot) return;
  const { paths, cursor, identities: expected } = snapshot;
  const current = expected && await identities([...expected.keys()]).catch(() => null);
  if (currentSnapshot() !== snapshot) return;
  if (!current || !expected) {
    toastStore.show({ message: "Couldn't verify the original selection.", variant: "warning" });
    return;
  }
  const matches = (path: string) => expected.has(path) && expected.get(path) === current.get(path);
  const surviving = new Set(paths.filter(matches));
  const count = paneCommandHandlers.handlers()?.restoreSelection(
    surviving, cursor && matches(cursor) ? cursor : null,
  );
  if (count === undefined) return;
  const missing = paths.length - surviving.size;
  const filtered = surviving.size - count;
  toastStore.show({
    message: `Restored ${count} of ${paths.length} selected. ${missing} missing or replaced, ${filtered} filtered.`,
    variant: missing || filtered ? "info" : "success",
  });
}

interface Review {
  origin: Source | null;
  entries: FileEntry[];
  index: number;
  opener: HTMLElement | null;
  scroller: HTMLElement | null;
  left: number;
  top: number;
}

const [review, setReview] = createSignal<Review | null>(null);

function startReview(entries: readonly FileEntry[], origin: Source | null, scroller: HTMLElement | null) {
  if (review() || !entries.length) return;
  // The viewer owns only its position. Never drive the pane's cursor, marks
  // or selection anchor (and therefore never disturb a pinned Preview).
  setReview({
    origin, entries: entries.map((entry) => ({ ...entry })), index: 0,
    opener: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    scroller, left: scroller?.scrollLeft ?? 0, top: scroller?.scrollTop ?? 0,
  });
}

function open() {
  const pane = focusedPane();
  const origin = source(pane);
  const entries = paneKeyActions.forPane(pane)?.selectedEntries();
  if (!origin || !entries?.length) return;
  const scroller = document.querySelector<HTMLElement>(
    `[data-pane="${pane}"] :is(.file-list-table-wrap, .icon-canvas-wrap, .grid-canvas-wrap, .thumbnail-canvas-wrap)`,
  );
  startReview(entries, origin, scroller);
}

function close() {
  const session = review();
  setReview(null);
  if (!session) return;
  queueMicrotask(() => {
    if (review() || (session.origin && !isCurrent(session.origin))) return;
    if (session.opener?.isConnected && session.opener !== document.body) {
      session.opener.focus({ preventScroll: true });
    } else if (session.origin) {
      paneCommandHandlers.handlers()?.focusPane(focusedPane());
    }
    session.scroller?.scrollTo(session.left, session.top);
  });
}

export const selectionReview = {
  capture, prepare, commit, restore,
  canRestore: () => Boolean(currentSnapshot()),
  review, open, close,
  openMembers: (entries: readonly FileEntry[]) => startReview(entries, null, null),
  canOpen: () => !review() && Boolean(paneCommandHandlers.handlers()?.hasSelection()),
  step(delta: -1 | 1) {
    const session = review();
    if (!session) return;
    const index = session.index + delta;
    if (index >= 0 && index < session.entries.length) setReview({ ...session, index });
  },
  dismissIfStale() {
    const session = review();
    if (session?.origin && !isCurrent(session.origin)) setReview(null);
  },
  reset() {
    setSnapshots(new WeakMap());
    setReview(null);
  },
};
