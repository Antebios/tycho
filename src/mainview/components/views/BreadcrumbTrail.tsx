import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { invoke } from "@tauri-apps/api/core";
import type { DirectoryListing } from "../../../types/tauri.types";
import type { BreadcrumbSegment } from "../../utils/fileListViewHelpers";
import {
  completionMatches,
  cycleCompletion,
  filterFolders,
  parseCompletionTarget,
  selectFolders,
  startCompletion,
  type CompletionState,
  type FolderItem,
} from "../../utils/pathRowFolders";
import { ProductIcon } from "../ProductIcon";

export async function loadFolders(path: string): Promise<FolderItem[]> {
  const listing = await invoke<DirectoryListing>("list_directory", { path });
  return selectFolders(listing.entries);
}

interface FolderMenuProps {
  path: string;
  preselect: string | null;
  anchor: DOMRect;
  onNavigate: (path: string) => void;
  onClose: () => void;
}

/** Subfolders of one breadcrumb, opened from its chevron (Alpha UX R11). */
function BreadcrumbFolderMenu(props: FolderMenuProps): JSX.Element {
  let menuRef: HTMLDivElement | undefined;
  let filterInput: HTMLInputElement | undefined;
  const [folders, setFolders] = createSignal<FolderItem[] | null>(null);
  const [error, setError] = createSignal("");
  const [filter, setFilter] = createSignal("");
  const [activeIndex, setActiveIndex] = createSignal(0);
  const visible = createMemo(() => filterFolders(folders() ?? [], filter()));
  const returnFocus = document.activeElement as HTMLElement | null;
  let disposed = false;
  onCleanup(() => {
    disposed = true;
    const active = document.activeElement;
    if (
      returnFocus?.isConnected &&
      (!active || active === document.body || menuRef?.contains(active))
    ) {
      returnFocus.focus();
    }
  });

  onMount(() => {
    filterInput?.focus();
    loadFolders(props.path)
      .then((result) => {
        if (disposed) return;
        setFolders(result);
        const preselected = result.findIndex((folder) => folder.name === props.preselect);
        setActiveIndex(Math.max(preselected, 0));
        queueMicrotask(() =>
          menuRef?.querySelector(".is-active")?.scrollIntoView({ block: "nearest" }),
        );
      })
      .catch(() => {
        if (!disposed) setError("This folder can't be listed.");
      });

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Element;
      // Chevrons toggle the menu themselves.
      if (menuRef?.contains(target) || target.closest?.(".file-list-breadcrumb-chevron")) return;
      props.onClose();
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    onCleanup(() => document.removeEventListener("pointerdown", closeOnOutsidePointer, true));
  });

  createEffect(on(filter, () => setActiveIndex(0), { defer: true }));

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    const count = visible().length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (count === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) => (index + step + count) % count);
      queueMicrotask(() =>
        menuRef?.querySelector(".is-active")?.scrollIntoView({ block: "nearest" }),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const folder = visible()[activeIndex()];
      if (folder) props.onNavigate(folder.path);
    } else if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      props.onClose();
    }
  };

  return (
    <Portal>
      <div
        ref={menuRef}
        class="breadcrumb-folder-menu"
        role="dialog"
        aria-label={`Folders in ${props.path}`}
        style={{
          left: `${Math.min(props.anchor.left, window.innerWidth - 260)}px`,
          top: `${props.anchor.bottom + 2}px`,
        }}
        onKeyDown={handleKeyDown}
      >
        <input
          ref={filterInput}
          class="breadcrumb-folder-menu-filter"
          type="text"
          placeholder="Filter folders"
          aria-label="Filter folders"
          aria-controls="breadcrumb-folder-list"
          value={filter()}
          onInput={(event) => setFilter(event.currentTarget.value)}
        />
        <Show
          when={folders() !== null || error()}
          fallback={<p class="breadcrumb-folder-menu-note">Loading…</p>}
        >
          <Show
            when={!error() && visible().length > 0}
            fallback={
              <p class="breadcrumb-folder-menu-note">{error() || "No folders"}</p>
            }
          >
            <ul id="breadcrumb-folder-list" class="breadcrumb-folder-menu-list" role="listbox">
              <For each={visible()}>
                {(folder, index) => (
                  <li
                    role="option"
                    aria-selected={index() === activeIndex()}
                    class="breadcrumb-folder-menu-item"
                    classList={{ "is-active": index() === activeIndex() }}
                    title={folder.path}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => props.onNavigate(folder.path)}
                  >
                    <ProductIcon icon="folder" size={14} />
                    <span>{folder.name}</span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Show>
      </div>
    </Portal>
  );
}

interface BreadcrumbTrailProps {
  segments: BreadcrumbSegment[];
  onNavigate: (path: string) => void;
  onCopy: () => void;
  /** Lets the pane open the current folder's list (`Alt+↓` from the file list). */
  onReady?: (api: { openCurrentFolderList: () => void }) => void;
}

/** Crumbs with chevrons that list each folder's subfolders; shared by both panes. */
export function BreadcrumbTrail(props: BreadcrumbTrailProps): JSX.Element {
  let trailRef: HTMLDivElement | undefined;
  const [menu, setMenu] = createSignal<{ index: number; anchor: DOMRect } | null>(null);

  createEffect(
    on(
      () => props.segments[props.segments.length - 1]?.path,
      () => setMenu(null),
      { defer: true },
    ),
  );

  const openMenu = (index: number) => {
    const chevron = trailRef?.querySelector<HTMLElement>(`[data-chevron-index="${index}"]`);
    if (!chevron) return;
    chevron.scrollIntoView({ block: "nearest", inline: "nearest" });
    setMenu({ index, anchor: chevron.getBoundingClientRect() });
  };

  onMount(() =>
    props.onReady?.({ openCurrentFolderList: () => openMenu(props.segments.length - 1) }),
  );

  const toggleMenu = (index: number, event: MouseEvent) => {
    event.stopPropagation();
    if (menu()?.index === index) {
      setMenu(null);
      return;
    }
    openMenu(index);
  };

  const handleTrailKeyDown = (event: KeyboardEvent) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.key !== "ArrowDown") return;
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-crumb-index], [data-chevron-index]",
    );
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    openMenu(Number(target.dataset.crumbIndex ?? target.dataset.chevronIndex));
  };

  return (
    <div class="file-list-breadcrumb-trail" ref={trailRef} onKeyDown={handleTrailKeyDown}>
      <For each={props.segments}>
        {(segment, index) => {
          const isLast = () => index() === props.segments.length - 1;
          return (
            <>
              <button
                type="button"
                class={`file-list-breadcrumb-segment${isLast() ? " is-current" : ""}`}
                aria-disabled={isLast() ? "true" : undefined}
                data-crumb-index={index()}
                onClick={() => {
                  if (!isLast()) props.onNavigate(segment.path);
                }}
                title={segment.path}
                aria-label={`Navigate to ${segment.path}`}
              >
                {segment.label}
              </button>
              <button
                type="button"
                class="file-list-breadcrumb-chevron"
                classList={{ "is-open": menu()?.index === index() }}
                data-chevron-index={index()}
                aria-label={`Folders in ${segment.label}`}
                aria-haspopup="dialog"
                aria-expanded={menu()?.index === index()}
                title={`Folders in ${segment.label}`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => toggleMenu(index(), event)}
              >
                <ProductIcon icon="chevron-right" size={12} />
              </button>
            </>
          );
        }}
      </For>
      <button
        type="button"
        class="file-list-breadcrumb-copy"
        title="Copy Path"
        aria-label="Copy Path"
        onClick={() => props.onCopy()}
      >
        <ProductIcon icon="copy" />
      </button>
      <Show when={menu()}>
        {(open) => (
          <BreadcrumbFolderMenu
            path={props.segments[open().index].path}
            preselect={props.segments[open().index + 1]?.label ?? null}
            anchor={open().anchor}
            onNavigate={(path) => {
              setMenu(null);
              props.onNavigate(path);
            }}
            onClose={() => setMenu(null)}
          />
        )}
      </Show>
    </div>
  );
}

/** Tab / Shift+Tab completion of the last segment in a path edit field. */
export function createPathCompletion(
  draft: () => string,
  setDraft: (value: string) => void,
) {
  let state: CompletionState | null = null;
  let request = 0;

  return async (event: KeyboardEvent) => {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const backwards = event.shiftKey;
    const cycled = cycleCompletion(state, draft(), backwards);
    if (cycled) {
      state = cycled;
      setDraft(cycled.value);
      return;
    }
    const target = parseCompletionTarget(draft());
    if (!target) return;
    const requested = draft();
    const token = ++request;
    try {
      const folders = await loadFolders(target.listPath);
      if (token !== request || draft() !== requested) return;
      state = startCompletion(target.parent, completionMatches(folders, target.prefix), backwards);
      if (state) setDraft(state.value);
    } catch {
      state = null;
    }
  };
}
