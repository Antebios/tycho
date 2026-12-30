import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { Portal } from "solid-js/web";
import type { BreadcrumbSegment } from "../../utils/fileListViewHelpers";
import { computeCollapsedCrumbCount } from "../../utils/breadcrumbOverflow";
import { filterFolders, type FolderItem } from "../../utils/pathRowFolders";
import { loadFolders } from "./pane/pathCompletion";
import { ProductIcon } from "../ProductIcon";

/** Used until the `…` button has rendered once and can be measured. */
const FALLBACK_ELLIPSIS_WIDTH = 40;

interface AncestorMenuProps {
  segments: BreadcrumbSegment[];
  anchor: DOMRect;
  onNavigate: (path: string) => void;
  onClose: (restoreFocus: boolean) => void;
}

/** Parent folders collapsed into the `…` crumb, root first (Alpha UX render 02). */
function BreadcrumbAncestorMenu(props: AncestorMenuProps): JSX.Element {
  let menuRef: HTMLDivElement | undefined;
  const items = () => Array.from(menuRef?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? []);
  const focusItem = (index: number) => {
    const all = items();
    all[(index + all.length) % all.length]?.focus();
  };

  onMount(() => {
    // Nearest hidden parent first, as it is the likeliest target.
    focusItem(props.segments.length - 1);
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Element;
      if (menuRef?.contains(target) || target.closest?.(".file-list-breadcrumb-ellipsis")) return;
      props.onClose(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    onCleanup(() => document.removeEventListener("pointerdown", closeOnOutsidePointer, true));
  });

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    const current = items().indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      focusItem(current + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      focusItem(event.key === "Home" ? 0 : items().length - 1);
    } else if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      props.onClose(true);
    }
  };

  return (
    <Portal>
      <div
        ref={menuRef}
        class="breadcrumb-folder-menu breadcrumb-ancestor-menu"
        role="menu"
        aria-label="Parent folders"
        style={{
          left: `${Math.min(props.anchor.left, window.innerWidth - 260)}px`,
          top: `${props.anchor.bottom + 2}px`,
        }}
        onKeyDown={handleKeyDown}
      >
        <For each={props.segments}>
          {(segment) => (
            <button
              type="button"
              role="menuitem"
              class="breadcrumb-folder-menu-item"
              title={segment.path}
              onClick={() => props.onNavigate(segment.path)}
            >
              <ProductIcon icon="folder" size={14} />
              <span>{segment.label}</span>
            </button>
          )}
        </For>
      </div>
    </Portal>
  );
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
  let copyRef: HTMLButtonElement | undefined;
  let ellipsisRef: HTMLButtonElement | undefined;
  let measureRef: HTMLDivElement | undefined;
  const [menu, setMenu] = createSignal<{ index: number; anchor: DOMRect } | null>(null);
  const [collapsedCount, setCollapsedCount] = createSignal(0);
  const [ancestorAnchor, setAncestorAnchor] = createSignal<DOMRect | null>(null);

  createEffect(
    on(
      () => props.segments[props.segments.length - 1]?.path,
      () => {
        setMenu(null);
        setAncestorAnchor(null);
      },
      { defer: true },
    ),
  );

  // Leading crumbs collapse into `…` when the trail is too narrow (Alpha UX
  // render 02). Widths come from an off-screen copy that always holds every crumb.
  const layout = () => {
    if (!trailRef || !measureRef) return;
    const style = getComputedStyle(trailRef);
    const gap = parseFloat(style.columnGap) || 0;
    const available =
      trailRef.clientWidth -
      (parseFloat(style.paddingLeft) || 0) -
      (parseFloat(style.paddingRight) || 0) -
      (copyRef?.offsetWidth ?? 0) -
      gap;
    const widths = Array.from(
      measureRef.querySelectorAll<HTMLElement>("[data-measure-crumb]"),
      (crumb) => crumb.offsetWidth + gap,
    );
    const ellipsis =
      (measureRef.querySelector<HTMLElement>("[data-measure-ellipsis]")?.offsetWidth ??
        FALLBACK_ELLIPSIS_WIDTH) + gap;
    const next = computeCollapsedCrumbCount(widths, available, ellipsis);
    if (next !== collapsedCount()) setCollapsedCount(next);
    if (next === 0 && ancestorAnchor()) setAncestorAnchor(null);
  };

  onMount(() => {
    if (!trailRef || !measureRef) return;
    const resizeObserver = new ResizeObserver(layout);
    // New segments or an icon theme swap change the measured widths.
    const mutationObserver = new MutationObserver(layout);
    resizeObserver.observe(trailRef);
    mutationObserver.observe(measureRef, { childList: true, subtree: true, characterData: true });
    layout();
    onCleanup(() => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    });
  });

  const openMenu = (index: number) => {
    const chevron = trailRef?.querySelector<HTMLElement>(`[data-chevron-index="${index}"]`);
    if (!chevron) return;
    chevron.scrollIntoView({ block: "nearest", inline: "nearest" });
    setAncestorAnchor(null);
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

  const toggleAncestorMenu = (event: MouseEvent) => {
    event.stopPropagation();
    if (ancestorAnchor() || !ellipsisRef) {
      setAncestorAnchor(null);
      return;
    }
    setMenu(null);
    setAncestorAnchor(ellipsisRef.getBoundingClientRect());
  };

  const closeAncestorMenu = (restoreFocus: boolean) => {
    setAncestorAnchor(null);
    if (restoreFocus) ellipsisRef?.focus();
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
      <Show when={collapsedCount() > 0}>
        <button
          ref={ellipsisRef}
          type="button"
          class="file-list-breadcrumb-ellipsis"
          aria-label="Show parent folders"
          aria-haspopup="menu"
          aria-expanded={ancestorAnchor() !== null}
          title={props.segments
            .slice(0, collapsedCount())
            .map((segment) => segment.label)
            .join(" › ")}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={toggleAncestorMenu}
        >
          <span aria-hidden="true">…</span>
          <ProductIcon icon="chevron-right" size={12} />
        </button>
      </Show>
      <For each={props.segments}>
        {(segment, index) => {
          const isLast = () => index() === props.segments.length - 1;
          return (
            <Show when={index() >= collapsedCount()}>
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
            </Show>
          );
        }}
      </For>
      <button
        ref={copyRef}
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
      <Show when={ancestorAnchor()}>
        {(anchor) => (
          <BreadcrumbAncestorMenu
            segments={props.segments.slice(0, collapsedCount())}
            anchor={anchor()}
            onNavigate={(path) => {
              setAncestorAnchor(null);
              props.onNavigate(path);
            }}
            onClose={closeAncestorMenu}
          />
        )}
      </Show>
      <Portal>
        <div ref={measureRef} class="file-list-breadcrumb-measure" aria-hidden="true">
          <button type="button" tabIndex={-1} class="file-list-breadcrumb-ellipsis" data-measure-ellipsis>
            <span>…</span>
            <ProductIcon icon="chevron-right" size={12} />
          </button>
          <For each={props.segments}>
            {(segment, index) => (
              <span class="file-list-breadcrumb-measure-crumb" data-measure-crumb>
                <button
                  type="button"
                  tabIndex={-1}
                  class={`file-list-breadcrumb-segment${
                    index() === props.segments.length - 1 ? " is-current" : ""
                  }`}
                >
                  {segment.label}
                </button>
                <button type="button" tabIndex={-1} class="file-list-breadcrumb-chevron">
                  <ProductIcon icon="chevron-right" size={12} />
                </button>
              </span>
            )}
          </For>
        </div>
      </Portal>
    </div>
  );
}
