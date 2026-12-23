import { createEffect, createMemo, createSignal, For, on, onCleanup, Show, type Accessor, type JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type { DirectoryListing, FileEntry } from "../../../types/tauri.types";
import { libraryPanel } from "../../state/libraryPanel";
import { commandRegistry } from "../../state/commandRegistry";
import { folderSizeStore } from "../../state/folderSizeStore";
import { paneCommandHandlers } from "../../state/paneCommandHandlers";
import { paneNavigationHandlers } from "../../state/paneNavigationHandlers";
import { paneStore } from "../../state/paneStore";
import { searchStore } from "../../state/searchStore";
import { selectionReview } from "../../state/selectionReview";
import { transferDialogState } from "../../state/transferDialogState";
import { workspaceStore } from "../../state/workspaceStore";
import { libraryPathKey } from "../../utils/explorerLibrariesHelpers";
import { createItemWindow } from "../../utils/itemWindow";
import { getParentPath, getPathLeaf } from "../../utils/fileListViewHelpers";
import { formatStatusBarSize } from "../../utils/statusBarHelpers";
import { isVirtualPath } from "../../utils/virtualLocations";
import { FileIcon } from "../FileIcon";
import { ProductIcon } from "../ProductIcon";
import { Select } from "../Select";
import { NewLibraryDialog } from "./LibraryActions";
import { ThumbnailPreview } from "./ThumbnailView";
import "./LibraryView.css";

function LibraryMenu(props: { create: () => void; refresh: () => void }) {
  const [open, setOpen] = createSignal(false);
  let trigger!: HTMLButtonElement;
  let menu!: HTMLDivElement;
  const close = () => {
    setOpen(false);
    trigger.focus({ preventScroll: true });
  };
  const actions = [
    { label: "New Library…", run: props.create },
    { label: "Refresh Library", run: props.refresh },
    { label: "Close Library panel", run: () => commandRegistry.execute("view.toggleLibraryPanel") },
  ];
  return (
    <div class="relative" onFocusOut={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}>
      <button ref={trigger} type="button" title="Library actions" aria-label="Library actions"
        aria-haspopup="menu" aria-expanded={open()} onClick={() => {
          setOpen(!open());
          if (open()) menu.querySelector("button")?.focus();
        }}>
        <ProductIcon icon="ellipsis" />
      </button>
      <Show when={open()}>
        <div ref={menu} role="menu" aria-label="Library actions" class="library-menu"
          onKeyDown={(event) => {
            const items = Array.from(menu.querySelectorAll("button"));
            const active = items.indexOf(document.activeElement as HTMLButtonElement);
            switch (event.key) {
              case "ArrowDown": items[(active + 1) % items.length].focus(); break;
              case "ArrowUp": items[(active + items.length - 1) % items.length].focus(); break;
              case "Escape": close(); break;
              default: return;
            }
            event.preventDefault();
            event.stopPropagation();
          }}>
          <For each={actions}>
            {(action) => (
              <button role="menuitem" type="button" onClick={() => { close(); action.run(); }}>
                {action.label}
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

const memberSize = (entry: FileEntry) => entry.isDirectory ? folderSizeStore.size(entry.path) : entry.size;

function LibraryMembers(props: {
  children: (path: string, index: Accessor<number>) => JSX.Element;
}) {
  let list!: HTMLUListElement;
  const range = createItemWindow(() => list, libraryPanel.count, 0, true);
  const large = () => libraryPanel.count() > 128;
  const start = () => large() && range().start < libraryPanel.count() ? range().start : 0;
  const visible = () => large()
    ? libraryPanel.members().slice(start(), Math.max(start() + 1, range().end))
    : libraryPanel.members();
  return (
    <ul ref={list} class="library-members min-h-0 flex-1 overflow-auto" aria-label="Library references"
      classList={{ "is-windowed": large() }}
      style={{ "--before": `${range().before}px`, "--after": `${range().after}px` }}>
      <For each={visible()}>{(path, i) => props.children(path, () => start() + i())}</For>
    </ul>
  );
}

export function LibraryView() {
  const [creating, setCreating] = createSignal<string[]>();
  const [revision, refresh] = createSignal(0);
  const [entries, setEntries] = createSignal<Map<string, FileEntry>>();
  const [failed, setFailed] = createSignal(false);
  const selection = createMemo(libraryPanel.selectionPaths);
  const [selected, setSelected] = createSignal(new Set<string>());
  const selectedEntries = createMemo(() => {
    const listed = entries();
    if (!listed) return [];
    return [...selected()].flatMap((path) => listed.get(libraryPathKey(path)) ?? []);
  });
  const size = createMemo(() => {
    if (!libraryPanel.count()) return "0 B";
    const listed = entries();
    if (!listed) return failed() ? "Size unavailable" : "Checking…";
    let total = 0;
    for (const entry of listed.values()) total += memberSize(entry) ?? 0;
    return formatStatusBarSize(total);
  });
  const selectMember = (path: string, toggle: boolean) => {
    const next = new Set(toggle ? selected() : []);
    if (!next.delete(path)) next.add(path);
    setSelected(next);
  };
  const copyMembers = () => {
    const members = selectedEntries();
    const handlers = paneCommandHandlers.handlers();
    if (!members.length || !handlers) return;
    const destination = handlers.transferDestination();
    transferDialogState.open({
      kind: "copy",
      libraryName: libraryPanel.name(),
      sourcePaths: members.map((entry) => entry.path),
      sources: members.map((entry) => ({
        name: entry.name, isDirectory: entry.isDirectory, size: memberSize(entry),
      })),
      destination: destination && !isVirtualPath(destination) ? destination : "",
    });
  };
  const options = createMemo(() => {
    const items = libraryPanel.targets().map(({ id, label }) => ({ value: id, label }));
    return libraryPanel.active() ? items : [
      { value: "", label: items.length ? "Choose a Library" : "No Libraries", disabled: true },
      ...items,
    ];
  });
  createEffect(on([workspaceStore.getActiveProfileName, () => libraryPanel.active()?.id], () => {
    setSelected(new Set<string>());
  }));
  let previous: { profile: string | null; id: string | undefined; revision: number; listed: Map<string, FileEntry> } | undefined;
  createEffect(() => {
    const profile = workspaceStore.getActiveProfileName();
    const id = libraryPanel.active()?.id;
    const version = revision();
    const paths = libraryPanel.members();
    setFailed(false);
    if (!paths.length) {
      previous = undefined;
      setEntries(undefined);
      setSelected(new Set<string>());
      return;
    }
    const cached = previous && previous.profile === profile && previous.id === id && previous.revision === version
      ? previous.listed : undefined;
    const listed = new Map<string, FileEntry>();
    const missing: string[] = [];
    for (const path of paths) {
      const key = libraryPathKey(path);
      const entry = cached?.get(key);
      if (entry) listed.set(key, entry);
      else missing.push(path);
    }
    const publish = () => {
      previous = { profile, id, revision: version, listed };
      setSelected((old) => new Set([...old].filter((path) => listed.has(libraryPathKey(path)))));
      setEntries(listed);
    };
    if (!missing.length) {
      publish();
      return;
    }
    setEntries(undefined);
    let stale = false;
    onCleanup(() => { stale = true; });
    void invoke<DirectoryListing>("list_paths", { paths: missing })
      .then((result) => {
        if (stale) return;
        for (const entry of result.entries) listed.set(libraryPathKey(entry.path), entry);
        publish();
      })
      .catch(() => { if (!stale) setFailed(true); });
  });

  return (
    <section class="library-view flex h-full min-h-0 flex-col" aria-label="Library">
      <header class="library-heading flex items-center gap-1">
        <h2 class="flex-1">Library</h2>
        <button type="button" title="New Library" aria-label="New Library" onClick={() => setCreating([])}>
          <ProductIcon icon="add" />
        </button>
        <LibraryMenu create={() => setCreating([])} refresh={() => refresh((n) => n + 1)} />
      </header>
      <div class="library-picker flex items-center">
        <ProductIcon icon="library" size={19} />
        <Select
          ariaLabel="Active Library"
          options={options()}
          value={libraryPanel.active()?.id ?? ""}
          onChange={libraryPanel.select}
          disabled={!libraryPanel.targets().length}
          suffix={<span class="library-count" aria-live="polite">{libraryPanel.count()}</span>}
        />
      </div>
      <Show when={libraryPanel.target()} fallback={
        <>
          <div class="library-tools flex">
            <button type="button" class="library-add flex-1 gap-1" onClick={() => setCreating(selection())}>
              <ProductIcon icon="add" size={14} />
              {selection().length ? `Create Library with selection (${selection().length})` : "Create Library"}
            </button>
          </div>
          <p role="status">
            {workspaceStore.state.libraryPanel.selectedId ? "Saved Library unavailable. " : ""}
            {libraryPanel.targets().length ? "Choose or create" : "Create"} a Library to gather files from different folders.
          </p>
        </>
      }>
        {(current) => (
          <>
            <div class="library-tools flex items-center gap-1">
              <button type="button" class="library-add flex-1 gap-1" disabled={!selection().length}
                title={`Add selection from ${paneStore.state.focusedPane} pane (${selection().length})`}
                onClick={() => libraryPanel.add(current(), selection())}>
                <ProductIcon icon="add" size={14} /> Add selection
              </button>
              <button type="button" title="Open Library in pane" aria-label="Open Library in pane"
                onClick={() => {
                  const path = libraryPanel.active()?.path;
                  if (path) paneNavigationHandlers.focused()?.navigate(path);
                }}>
                <ProductIcon icon="folder" />
              </button>
            </div>
            <Show when={failed()}><p role="alert">Could not check originals. Refresh to retry.</p></Show>
            <Show when={!libraryPanel.count()}><p>No references yet. Add a selection from either pane or Search.</p></Show>
            <LibraryMembers>
                {(path, index) => {
                  const entry = () => entries()?.get(libraryPathKey(path));
                  const name = () => entry()?.name ?? (getPathLeaf(path) || path);
                  return (
                    <li class="flex items-center" aria-posinset={index() + 1} aria-setsize={libraryPanel.count()}
                      classList={{ "is-selected": !!entry() && selected().has(path) }}>
                      <button type="button" class="library-member flex-1" title={path}
                        aria-label={path} aria-pressed={!!entry() && selected().has(path)}
                        aria-description={entry() ? "Ctrl or Command + Space toggles selection." :
                          entries() || failed() ? "Missing or unavailable" : "Checking…"}
                        disabled={!entry()}
                        onClick={(event) => selectMember(path, event.ctrlKey || event.metaKey)}
                        onKeyDown={(event) => {
                          if (event.key === " " && (event.ctrlKey || event.metaKey)) {
                            event.preventDefault();
                            event.stopPropagation();
                            selectMember(path, true);
                          }
                        }}>
                        <Show when={entry()} fallback={
                          <span class="thumbnail-preview"><FileIcon name={name()} size={20} /></span>
                        }>
                          {(item) => <ThumbnailPreview entry={item()} iconSize={20} />}
                        </Show>
                        <span class="min-w-0 flex-1 text-left">
                          <span class="block truncate">{name()}</span>
                          <span class="library-origin block truncate"><bdi>{getParentPath(path)}</bdi></span>
                          <Show when={!entry() && !failed()}>
                            <small>{entries() ? "Missing or unavailable" : "Checking…"}</small>
                          </Show>
                        </span>
                      </button>
                      <button type="button" title="Remove reference (keeps original)" aria-label={`Remove reference: ${path}`}
                        onClick={() => workspaceStore.removeFromLibrary(current().id, path, current().seed)}>
                        <ProductIcon icon="close" />
                      </button>
                    </li>
                  );
                }}
            </LibraryMembers>
            <Show when={selectedEntries().length}>
              <div class="library-scope flex flex-wrap items-center gap-1" role="group" aria-label="Selected Library references">
                <strong aria-live="polite">{selectedEntries().length} in Library</strong>
                <button type="button" title={`Locate original: ${selectedEntries()[0].path}`}
                  onClick={() => {
                    const first = selectedEntries()[0];
                    searchStore.openResult(first.path, first.isDirectory);
                  }}>Locate</button>
                <button type="button" onClick={copyMembers}>Copy to…</button>
                <button type="button" title="Review members" aria-label="Review members"
                  onClick={() => selectionReview.openMembers(selectedEntries())}>
                  <ProductIcon icon="eye" />
                </button>
              </div>
            </Show>
            <footer class="library-footer flex items-center" title="Known size. Removing a reference keeps the original.">
              {size()} · References only
            </footer>
          </>
        )}
      </Show>
      <Show when={creating()}>
        {(paths) => <NewLibraryDialog paths={paths()} onDismiss={() => setCreating(undefined)} />}
      </Show>
    </section>
  );
}
