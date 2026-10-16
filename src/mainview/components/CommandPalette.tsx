import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type { DirectoryListing } from "../../types/tauri.types";
import { commandRegistry } from "../state/commandRegistry";
import { commandPaletteState } from "../state/commandPaletteState";
import { directoryTabsStore } from "../state/directoryTabsStore";
import { explorerStore } from "../state/explorerStore";
import { paneStore } from "../state/paneStore";
import { panelStore } from "../state/panelStore";
import { searchStore } from "../state/searchStore";
import { settingsStore } from "../state/settingsStore";
import { workspaceStore } from "../state/workspaceStore";
import {
  filterGoToAnythingSources,
  parseGoToAnythingQuery,
  rankGoToAnythingCandidates,
  type GoToAnythingCandidate,
} from "../utils/goToAnythingHelpers";
import { mergeLibrarySection } from "../utils/explorerLibrariesHelpers";
import {
  parseCompletionTarget,
  selectFolders,
  type FolderItem,
} from "../utils/pathRowFolders";
import { filterAndRankCommands } from "../utils/commandPaletteHelpers";
import { moveHighlightIndex } from "../utils/dropdownMenuHelpers";
import { isTauriRuntime } from "../utils/tauri";
import { ContextualHelpButton } from "./ContextualHelpButton";

interface QuickOpenResult {
  id: string;
  label: string;
  detail: string;
  sourceLabel: string;
  path?: string;
  kind: "location" | "tab" | "group" | "completion" | "search";
  pane?: "primary" | "secondary";
  tabId?: string;
  groupId?: string;
}

function pathLabel(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, "");
  const parts = trimmed.split(/[\\/]/);
  const name = parts[parts.length - 1];
  return name || path;
}

function focusedPane(): "primary" | "secondary" {
  return paneStore.state.orientation !== "single" &&
    paneStore.state.focusedPane === "secondary"
    ? "secondary"
    : "primary";
}

export function CommandPalette(): JSX.Element {
  const [highlight, setHighlight] = createSignal<number | null>(null);
  const [pathFolders, setPathFolders] = createSignal<FolderItem[]>([]);
  const [pathError, setPathError] = createSignal("");
  const [pathLoading, setPathLoading] = createSignal(false);
  let inputRef: HTMLInputElement | undefined;
  let previousFocus: HTMLElement | null = null;
  let pathLoadTimer: ReturnType<typeof setTimeout> | undefined;
  let pathRequest = 0;

  const parsedQuery = createMemo(() =>
    parseGoToAnythingQuery(commandPaletteState.query()),
  );
  const sourceCandidates = createMemo(() => {
    const candidates: GoToAnythingCandidate[] = [];
    const resultsById = new Map<string, QuickOpenResult>();

    const add = (
      candidate: GoToAnythingCandidate,
      result: QuickOpenResult,
    ) => {
      candidates.push(candidate);
      resultsById.set(candidate.id, result);
    };

    for (const tab of directoryTabsStore.state.tabs) {
      add(
        {
          id: `tab:primary:${tab.id}`,
          label: tab.label,
          path: tab.path,
          source: "open-tab",
          detail: tab.path,
        },
        {
          id: `tab:primary:${tab.id}`,
          label: tab.label,
          detail: `Primary - ${tab.path}`,
          sourceLabel: "Open Tab",
          path: tab.path,
          kind: "tab",
          pane: "primary",
          tabId: tab.id,
        },
      );
    }

    if (paneStore.state.orientation !== "single") {
      for (const tab of paneStore.getSecondaryTabs().state.tabs) {
        const id = `tab:secondary:${tab.id}`;
        add(
          {
            id,
            label: tab.label,
            path: tab.path,
            source: "open-tab",
            detail: tab.path,
          },
          {
            id,
            label: tab.label,
            detail: `Secondary - ${tab.path}`,
            sourceLabel: "Open Tab",
            path: tab.path,
            kind: "tab",
            pane: "secondary",
            tabId: tab.id,
          },
        );
      }
    }

    for (const favorite of workspaceStore.state.favorites) {
      const id = `favorite:${favorite.id}`;
      add(
        {
          id,
          label: favorite.label,
          path: favorite.path,
          source: "favorite",
          detail: favorite.hotkey ?? undefined,
        },
        {
          id,
          label: favorite.label,
          detail: favorite.hotkey
            ? `${favorite.path} · ${favorite.hotkey}`
            : favorite.path,
          sourceLabel: "Favorite",
          path: favorite.path,
          kind: "location",
        },
      );
    }

    const visits = workspaceStore.getFolderVisitHistory();
    for (const path of workspaceStore.state.recentLocations) {
      const visit = visits[path];
      const id = `recent:${path}`;
      add(
        {
          id,
          label: pathLabel(path),
          path,
          source: "recent",
          ...(visit
            ? {
                visitCount: visit.visitCount,
                lastVisitedAt: visit.lastVisitedAt,
              }
            : {}),
        },
        {
          id,
          label: pathLabel(path),
          detail: path,
          sourceLabel: "Recent",
          path,
          kind: "location",
        },
      );
    }

    for (const item of explorerStore.state.sections.find(
      (section) => section.id === "places",
    )?.items ?? []) {
      const id = `place:${item.id}`;
      add(
        {
          id,
          label: item.label,
          path: item.path,
          source: "place",
          detail: item.path,
        },
        {
          id,
          label: item.label,
          detail: item.path,
          sourceLabel: "Place",
          path: item.path,
          kind: "location",
        },
      );
    }

    for (const item of mergeLibrarySection(
      explorerStore.state.platformLibraries,
      workspaceStore.state.libraries,
      workspaceStore.state.hiddenLibraryIds,
    )) {
      const id = `library:${item.id}`;
      add(
        {
          id,
          label: item.label,
          path: item.path,
          source: "library",
          detail: item.target ?? item.path,
        },
        {
          id,
          label: item.label,
          detail: item.target ?? item.path,
          sourceLabel: "Library",
          path: item.path,
          kind: "location",
        },
      );
    }

    for (const group of workspaceStore.state.tabGroups) {
      const id = `group:${group.id}`;
      add(
        {
          id,
          label: group.name,
          path: null,
          source: "tab-group",
          detail: `${group.tabs.length} tabs`,
        },
        {
          id,
          label: group.name,
          detail: `${group.tabs.length} tabs`,
          sourceLabel: "Tab Group",
          kind: "group",
          groupId: group.id,
        },
      );
    }

    return { candidates, resultsById };
  });

  const results = createMemo((): QuickOpenResult[] => {
    const mode = parsedQuery().mode;
    const query = parsedQuery().text;
    if (mode === "commands") {
      return filterAndRankCommands(commandRegistry.listEnabled(), query).map(
        (command) => ({
          id: `command:${command.id}`,
          label: command.label,
          detail: command.category,
          sourceLabel: command.keybinding ?? "Command",
          kind: "location",
          groupId: command.id,
        }),
      );
    }
    if (mode === "path") {
      const completionTarget = parseCompletionTarget(query);
      const completions = completionTarget
        ? pathFolders()
            .filter((folder) =>
              folder.name
                .toLocaleLowerCase()
                .startsWith(completionTarget.prefix.toLocaleLowerCase()),
            )
            .map((folder): QuickOpenResult => ({
              id: `completion:${folder.path}`,
              label: folder.name,
              detail: folder.path,
              sourceLabel: "Folder",
              path: folder.path,
              kind: "completion",
            }))
        : [];
      return [
        {
          id: "path:open",
          label: "Open typed path",
          detail: query,
          sourceLabel: "Path",
          path: query,
          kind: "location",
        },
        ...completions,
      ];
    }

    const { candidates, resultsById } = sourceCandidates();
    const filtered =
      mode === "favorites"
        ? filterGoToAnythingSources(
            candidates,
            settingsStore.state.goToAnythingSources,
          ).filter((candidate) =>
            ["favorite", "library", "tab-group"].includes(candidate.source),
          )
        : candidates;
    const ranked = rankGoToAnythingCandidates(filtered, query);
    const locations = ranked
      .map((candidate) => resultsById.get(candidate.id))
      .filter((result): result is QuickOpenResult => result !== undefined);
    if (query.trim()) {
      locations.push({
        id: "search:handoff",
        label: `Find "${query}" in names and contents…`,
        detail: "Open Search",
        sourceLabel: "Search",
        kind: "search",
      });
    }
    return locations;
  });

  createEffect(
    on(results, (items) => {
      setHighlight(items.length > 0 ? 0 : null);
    }),
  );

  createEffect(
    on(
      () => parsedQuery(),
      (parsed) => {
        if (pathLoadTimer !== undefined) clearTimeout(pathLoadTimer);
        const request = ++pathRequest;
        setPathFolders([]);
        setPathError("");
        setPathLoading(false);
        const target = parsed.mode === "path"
          ? parseCompletionTarget(parsed.text)
          : null;
        if (!target || !isTauriRuntime()) return;
        setPathLoading(true);
        pathLoadTimer = setTimeout(() => {
          pathLoadTimer = undefined;
          void invoke<DirectoryListing>("list_directory", {
            path: target.listPath,
          })
            .then((listing) => {
              if (request === pathRequest) {
                setPathFolders(selectFolders(listing.entries, 100));
              }
            })
            .catch((error: unknown) => {
              if (request === pathRequest) {
                setPathError(`Could not list folders: ${String(error)}`);
              }
            })
            .finally(() => {
              if (request === pathRequest) setPathLoading(false);
            });
        }, 150);
      },
    ),
  );

  createEffect(
    on(
      commandPaletteState.isOpen,
      (isOpen) => {
        if (isOpen) {
          previousFocus = document.activeElement as HTMLElement | null;
          queueMicrotask(() => inputRef?.focus());
        }
      },
      { defer: true },
    ),
  );

  onCleanup(() => {
    if (pathLoadTimer !== undefined) clearTimeout(pathLoadTimer);
    pathRequest += 1;
  });

  const closeAndRestoreFocus = () => {
    commandPaletteState.close();
    queueMicrotask(() => {
      if (previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    });
  };

  const openPath = (
    path: string,
    options: { newTab: boolean; otherPane: boolean },
  ) => {
    const initialPane = focusedPane();
    const targetPane = options.otherPane
      ? initialPane === "primary"
        ? "secondary"
        : "primary"
      : initialPane;
    if (targetPane === "secondary" && paneStore.state.orientation === "single") {
      paneStore.splitVertical(null);
    }

    const controller =
      targetPane === "primary"
        ? directoryTabsStore
        : paneStore.getSecondaryTabs();

    if (options.newTab) {
      controller.openTab(path);
    } else {
      controller.ensureTab(path);
    }
    paneStore.setFocusedPane(targetPane);

    if (targetPane === "primary") {
      explorerStore.selectPath(path);
    } else {
      paneStore.navigateSecondary(path);
    }
  };

  const activateResult = (
    result: QuickOpenResult | undefined,
    event?: Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "altKey">,
  ) => {
    if (!result) return;
    if (result.kind === "search") {
      searchStore.setNamePattern(parsedQuery().text);
      panelStore.openModule("search");
      commandPaletteState.close();
      return;
    }
    if (parsedQuery().mode === "commands") {
      commandRegistry.execute(result.groupId ?? "");
      commandPaletteState.close();
      return;
    }
    if (result.kind === "group" && result.groupId) {
      const targetPane = event?.altKey
        ? focusedPane() === "primary" ? "secondary" : "primary"
        : focusedPane();
      paneStore.openTabGroup(result.groupId, targetPane, "replace");
      commandPaletteState.close();
      return;
    }
    if (
      result.kind === "tab" &&
      result.tabId &&
      result.pane &&
      !event?.ctrlKey &&
      !event?.metaKey &&
      !event?.altKey
    ) {
      const controller =
        result.pane === "primary"
          ? directoryTabsStore
          : paneStore.getSecondaryTabs();
      controller.activateTab(result.tabId);
      paneStore.setFocusedPane(result.pane);
      commandPaletteState.close();
      return;
    }
    if (result.path) {
      openPath(result.path, {
        newTab: Boolean(event?.ctrlKey || event?.metaKey),
        otherPane: Boolean(event?.altKey),
      });
      commandPaletteState.close();
    }
  };

  const completePath = () => {
    if (parsedQuery().mode !== "path") return false;
    const activeIndex = highlight();
    const item = activeIndex === null ? undefined : results()[activeIndex];
    const completion =
      item?.kind === "completion"
        ? item
        : results().find((result) => result.kind === "completion");
    if (completion) commandPaletteState.setQuery(completion.path ?? completion.detail);
    return true;
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!commandPaletteState.isOpen()) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight(
        moveHighlightIndex(
          results().length,
          highlight(),
          event.key === "ArrowDown" ? 1 : -1,
        ),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const activeIndex = highlight();
      activateResult(
        activeIndex === null ? undefined : results()[activeIndex],
        event,
      );
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeAndRestoreFocus();
    } else if (event.key === "Tab" && parsedQuery().mode === "path") {
      event.preventDefault();
      completePath();
    }
  };

  const handleGlobalKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    const ctrlOrMeta = event.ctrlKey || event.metaKey;

    if (ctrlOrMeta && event.shiftKey && !event.altKey && key === "p") {
      event.preventDefault();
      event.stopPropagation();
      commandPaletteState.open(">");
    } else if (
      ctrlOrMeta &&
      !event.shiftKey &&
      !event.altKey &&
      key === "p"
    ) {
      event.preventDefault();
      event.stopPropagation();
      commandPaletteState.open();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", handleGlobalKeyDown, true);
    onCleanup(() =>
      window.removeEventListener("keydown", handleGlobalKeyDown, true),
    );
  });

  const onQueryInput = (value: string) => {
    commandPaletteState.setQuery(value);
  };

  return (
    <Show when={commandPaletteState.isOpen()}>
      <div
        class="command-palette-overlay"
        onClick={closeAndRestoreFocus}
      >
        <div
          class="command-palette"
          role="dialog"
          aria-modal="true"
          aria-label="Go to Anything"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={handleKeyDown}
        >
          <div class="command-palette-header">
            <input
              ref={(element) => {
                inputRef = element;
                queueMicrotask(() => inputRef?.focus());
              }}
              id="go-to-anything-input"
              type="text"
              class="command-palette-input"
              role="combobox"
              aria-label="Go to Anything"
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls="go-to-anything-results"
              aria-activedescendant={
                highlight() === null
                  ? undefined
                  : `go-to-anything-option-${highlight()}`
              }
              placeholder={
                parsedQuery().mode === "path"
                  ? "Type a path; Tab completes folders…"
                  : parsedQuery().mode === "commands"
                    ? "Type a command…"
                    : parsedQuery().mode === "favorites"
                      ? "Search Favorites, Libraries, and tab groups…"
                      : "Search tabs, Favorites, Recent, Places, Libraries…"
              }
              value={commandPaletteState.query()}
              onInput={(event) => onQueryInput(event.currentTarget.value)}
            />
            <ContextualHelpButton
              topicId="commands-and-menus"
              label="Open Go to Anything help"
            />
          </div>
          <div
            id="go-to-anything-results"
            class="command-palette-results"
            role="listbox"
            aria-label="Go to Anything results"
            aria-busy={parsedQuery().mode === "path" && pathLoading()}
          >
            <For
              each={results()}
              fallback={
                <div class="command-palette-empty">
                  {pathError() || "No matching locations"}
                </div>
              }
            >
              {(result, index) => (
                <button
                  id={`go-to-anything-option-${index()}`}
                  type="button"
                  class={`command-palette-item ${highlight() === index() ? "is-highlighted" : ""}`}
                  role="option"
                  aria-selected={highlight() === index()}
                  onMouseEnter={() => setHighlight(index())}
                  onClick={() => activateResult(result)}
                >
                  <span class="command-palette-item-category">
                    {result.sourceLabel}
                  </span>
                  <span class="command-palette-item-label">{result.label}</span>
                  <span class="command-palette-item-key">{result.detail}</span>
                </button>
              )}
            </For>
          </div>
          <div class="sr-only" aria-live="polite" aria-atomic="true">
            {results().length} results
          </div>
          <Show when={pathError() && results().length > 0}>
            {(error) => <div class="command-palette-empty">{error()}</div>}
          </Show>
        </div>
      </div>
    </Show>
  );
}
