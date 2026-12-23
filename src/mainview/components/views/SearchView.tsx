import { For, Show, createEffect, createMemo, createSignal, on } from "solid-js";
import type { JSX } from "solid-js";
import { filterOptionsStore } from "../../state/filterOptionsStore";
import {
  activeFilterText,
  setActiveFilterText,
} from "../../state/activePaneFilter";
import { searchStore } from "../../state/searchStore";
import { libraryPanel } from "../../state/libraryPanel";
import { libraryPathKey, normalizeMembers } from "../../utils/explorerLibrariesHelpers";
import { NewLibraryDialog } from "./LibraryActions";
import { SearchResultTreeView } from "./SearchResultTreeView";
import { buildSearchResultTree } from "../../utils/searchResultTree";
import type {
  SearchContentMatch,
  SearchEntryType,
  SearchNameMatch,
} from "../../../types/tauri.types";
import {
  SEARCH_ENTRY_TYPES,
  SIZE_UNITS,
  formatResultSize,
} from "../../utils/searchFilterHelpers";
import { formatEntryDate as formatModified } from "../../state/dateDisplay";
import { Select } from "../Select";
import { FileIcon } from "../FileIcon";
import "./SearchView.css";

interface ContentMatchGroup {
  path: string;
  name: string;
  matches: SearchContentMatch[];
}

/** Groups flat content-match results by file, preserving first-seen order. */
function groupContentMatchesByFile(
  matches: SearchContentMatch[],
): ContentMatchGroup[] {
  const groups = new Map<string, ContentMatchGroup>();
  for (const match of matches) {
    const existing = groups.get(match.path);
    if (existing) {
      existing.matches.push(match);
    } else {
      groups.set(match.path, {
        path: match.path,
        name: match.name,
        matches: [match],
      });
    }
  }
  return Array.from(groups.values());
}

/**
 * Native `<input type="date">` calendar popups on some webviews (notably
 * WebKitGTK on Linux, which Tauri uses there) don't auto-dismiss themselves
 * after a date is picked — a known WebKitGTK limitation, not app logic.
 * Once the typed/picked value is a complete `YYYY-MM-DD` date, force-close
 * the popup by blurring the input on the next tick (blurring synchronously,
 * inside the native picker's own commit handler, gets overridden).
 */
function handleDateInput(
  e: InputEvent & { currentTarget: HTMLInputElement; target: Element },
  setValue: (value: string) => void,
) {
  const input = e.currentTarget;
  setValue(input.value);
  if (input.value.length === 10) {
    setTimeout(() => input.blur(), 0);
  }
}


/**
 * Search side panel: a quick-filter section (moved here from the top
 * toolbar, now with case/whole-word/regex/invert toggles) that acts on
 * whichever file lister pane is currently focused, plus a collapsible
 * "Advanced Search" section for recursive filename/content search across
 * the workspace via the `search_workspace` Tauri command.
 */
export function SearchView(): JSX.Element {
  const [quickFilterOpen, setQuickFilterOpen] = createSignal(true);
  let quickFilterInputRef: HTMLInputElement | undefined;
  const results = () => searchStore.state.results;
  const contentGroups = createMemo(() =>
    results() ? groupContentMatchesByFile(results()!.contentMatches) : [],
  );
  const paths = createMemo(() => {
    const response = results();
    if (!response) return [];
    return normalizeMembers([...response.nameMatches, ...response.contentMatches].map((item) => item.path));
  });
  const [checked, setChecked] = createSignal(new Set<string>());
  const [creating, setCreating] = createSignal<string[]>();
  const [targetId, setTargetId] = createSignal<string>();
  createEffect(on(results, () => {
    setChecked(new Set<string>());
    setCreating(undefined);
    setTargetId(undefined);
  }));
  const selected = createMemo(() => paths().filter((path) => checked().has(libraryPathKey(path))));
  const destination = () => libraryPanel.targets().find((item) =>
    item.id === (targetId() ?? libraryPanel.active()?.id),
  );
  const addResults = (items: string[]) => {
    const target = destination();
    if (target) libraryPanel.add(target, items);
    else setCreating(items);
  };
  const checkbox = (path: string) => (
    <input
      type="checkbox"
      title={path}
      aria-label={`Select result: ${path}`}
      checked={checked().has(libraryPathKey(path))}
      onChange={(event) => {
        const next = new Set(checked());
        const key = libraryPathKey(path);
        if (event.currentTarget.checked) next.add(key);
        else next.delete(key);
        setChecked(next);
      }}
    />
  );
  const hasAnyMatches = () =>
    (results()?.nameMatches.length ?? 0) > 0 ||
    (results()?.contentMatches.length ?? 0) > 0;
  const treeNodes = createMemo(() => {
    const response = results();
    const root = searchStore.state.resultsRoot;
    if (!response || !root) return [];
    return buildSearchResultTree(
      root,
      response.nameMatches,
      response.contentMatches,
    );
  });

  return (
    <div class="search-panel">
      <section class="search-panel-section">
        <button
          type="button"
          class="search-advanced-toggle"
          aria-expanded={quickFilterOpen()}
          onClick={() => {
            const next = !quickFilterOpen();
            setQuickFilterOpen(next);
            if (next) queueMicrotask(() => quickFilterInputRef?.focus());
          }}
        >
          <span
            class={`search-advanced-caret${quickFilterOpen() ? " is-expanded" : ""}`}
          >
            ▸
          </span>
          Quick Filter
        </button>

        <Show when={quickFilterOpen()}>
          <div class="search-quick-filter-row">
            <input
              ref={quickFilterInputRef}
              type="text"
              class="file-list-search-input"
              placeholder="Quick filter (current folder)"
              value={activeFilterText()}
              onInput={(e) =>
                setActiveFilterText((e.target as HTMLInputElement).value)
              }
            />
            <Show when={activeFilterText()}>
              <button
                type="button"
                class="file-list-search-clear"
                title="Clear filter"
                onClick={() => setActiveFilterText("")}
              >
                ✕
              </button>
            </Show>
          </div>
          <div class="search-toggle-row" role="group" aria-label="Filter options">
            <button
              type="button"
              class="search-toggle-btn"
              classList={{
                "is-active": filterOptionsStore.state.mode === "regex",
              }}
              title="Use regex"
              aria-pressed={filterOptionsStore.state.mode === "regex"}
              onClick={() =>
                filterOptionsStore.setMode(
                  filterOptionsStore.state.mode === "regex" ? "plain" : "regex",
                )
              }
            >
              .*
            </button>
            <button
              type="button"
              class="search-toggle-btn"
              classList={{ "is-active": filterOptionsStore.state.caseSensitive }}
              title="Match case"
              aria-pressed={filterOptionsStore.state.caseSensitive}
              onClick={() =>
                filterOptionsStore.setCaseSensitive(
                  !filterOptionsStore.state.caseSensitive,
                )
              }
            >
              Aa
            </button>
            <button
              type="button"
              class="search-toggle-btn"
              classList={{ "is-active": filterOptionsStore.state.wholeWord }}
              title="Match whole word"
              aria-pressed={filterOptionsStore.state.wholeWord}
              onClick={() =>
                filterOptionsStore.setWholeWord(
                  !filterOptionsStore.state.wholeWord,
                )
              }
            >
              ab
            </button>
            <button
              type="button"
              class="search-toggle-btn"
              classList={{ "is-active": filterOptionsStore.state.invert }}
              title="Invert match"
              aria-pressed={filterOptionsStore.state.invert}
              onClick={() =>
                filterOptionsStore.setInvert(!filterOptionsStore.state.invert)
              }
            >
              !=
            </button>
          </div>
        </Show>
      </section>

      <section class="search-panel-section">
        <button
          type="button"
          class="search-advanced-toggle"
          aria-expanded={searchStore.state.isOpen}
          onClick={() => searchStore.toggleAdvancedOpen()}
        >
          <span
            class={`search-advanced-caret${searchStore.state.isOpen ? " is-expanded" : ""}`}
          >
            ▸
          </span>
          Advanced Search
        </button>

        <Show when={searchStore.state.isOpen}>
          <div class="search-advanced-body">
            <input
              type="text"
              class="file-list-search-input search-advanced-input"
              placeholder="Filenames to include (e.g. *.rs)…"
              aria-label="Filenames to include"
              value={searchStore.state.namePattern}
              onInput={(e) =>
                searchStore.setNamePattern(
                  (e.target as HTMLInputElement).value,
                )
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") searchStore.runSearch();
              }}
            />

            <input
              type="text"
              class="file-list-search-input search-advanced-input"
              placeholder="Search file contents…"
              aria-label="Search file contents"
              value={searchStore.state.query}
              onInput={(e) =>
                searchStore.setQuery((e.target as HTMLInputElement).value)
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") searchStore.runSearch();
              }}
            />

            <button
              type="button"
              class="search-run-btn"
              onClick={() => searchStore.runSearch()}
            >
              Search
            </button>

            <label class="search-checkbox-row">
              <input
                type="checkbox"
                checked={searchStore.state.includeSubdirectories}
                onChange={(e) =>
                  searchStore.setIncludeSubdirectories(
                    (e.target as HTMLInputElement).checked,
                  )
                }
              />
              Include subdirectories
            </label>

            <label class="search-checkbox-row">
              <input
                type="checkbox"
                checked={searchStore.state.viewAsTree}
                onChange={(e) =>
                  searchStore.setViewAsTree(
                    (e.target as HTMLInputElement).checked,
                  )
                }
              />
              View results as tree
            </label>

            <div
              class="search-toggle-row"
              role="group"
              aria-label="Advanced search options"
            >
              <button
                type="button"
                class="search-toggle-btn"
                classList={{ "is-active": searchStore.state.useRegex }}
                title="Use regex"
                aria-pressed={searchStore.state.useRegex}
                onClick={() =>
                  searchStore.setUseRegex(!searchStore.state.useRegex)
                }
              >
                .*
              </button>
              <button
                type="button"
                class="search-toggle-btn"
                classList={{ "is-active": searchStore.state.caseSensitive }}
                title="Match case"
                aria-pressed={searchStore.state.caseSensitive}
                onClick={() =>
                  searchStore.setCaseSensitive(
                    !searchStore.state.caseSensitive,
                  )
                }
              >
                Aa
              </button>
              <button
                type="button"
                class="search-toggle-btn"
                classList={{ "is-active": searchStore.state.wholeWord }}
                title="Match whole word"
                aria-pressed={searchStore.state.wholeWord}
                onClick={() =>
                  searchStore.setWholeWord(!searchStore.state.wholeWord)
                }
              >
                ab
              </button>
            </div>

            <div class="search-metadata-filters">
              <div class="search-metadata-row">
                <span class="search-metadata-label">Type</span>
                <div
                  class="search-entry-type-row"
                  role="group"
                  aria-label="Entry type"
                >
                  <For each={SEARCH_ENTRY_TYPES}>
                    {(option) => (
                      <button
                        type="button"
                        class="search-mode-btn"
                        classList={{
                          "is-active":
                            searchStore.state.entryType === option.value,
                        }}
                        aria-pressed={searchStore.state.entryType === option.value}
                        onClick={() =>
                          searchStore.setEntryType(
                            option.value as SearchEntryType,
                          )
                        }
                      >
                        {option.label}
                      </button>
                    )}
                  </For>
                </div>
              </div>

              <div class="search-metadata-row">
                <span class="search-metadata-label">Size</span>
                <div class="search-metadata-range">
                  <input
                    type="number"
                    min="0"
                    class="search-metadata-number-input"
                    placeholder="Min"
                    aria-label="Minimum size"
                    value={searchStore.state.minSizeValue}
                    onInput={(e) =>
                      searchStore.setMinSizeValue(
                        (e.target as HTMLInputElement).value,
                      )
                    }
                  />
                  <span class="search-metadata-range-sep">–</span>
                  <input
                    type="number"
                    min="0"
                    class="search-metadata-number-input"
                    placeholder="Max"
                    aria-label="Maximum size"
                    value={searchStore.state.maxSizeValue}
                    onInput={(e) =>
                      searchStore.setMaxSizeValue(
                        (e.target as HTMLInputElement).value,
                      )
                    }
                  />
                  <Select
                    class="search-metadata-unit-select"
                    ariaLabel="Size unit"
                    value={searchStore.state.sizeUnit}
                    options={SIZE_UNITS.map((unit) => ({
                      value: unit,
                      label: unit,
                    }))}
                    onChange={(value) =>
                      searchStore.setSizeUnit(value as "B" | "KB" | "MB" | "GB")
                    }
                  />
                </div>
              </div>

              <div class="search-metadata-row">
                <span class="search-metadata-label">Modified</span>
                <div class="search-metadata-range is-date">
                  <input
                    type="date"
                    class="search-metadata-date-input"
                    aria-label="Modified after"
                    value={searchStore.state.modifiedAfter}
                    onInput={(e) =>
                      handleDateInput(e, searchStore.setModifiedAfter)
                    }
                  />
                  <span class="search-metadata-range-sep">–</span>
                  <input
                    type="date"
                    class="search-metadata-date-input"
                    aria-label="Modified before"
                    value={searchStore.state.modifiedBefore}
                    onInput={(e) =>
                      handleDateInput(e, searchStore.setModifiedBefore)
                    }
                  />
                </div>
              </div>

              <div class="search-metadata-row">
                <span class="search-metadata-label">Created</span>
                <div class="search-metadata-range is-date">
                  <input
                    type="date"
                    class="search-metadata-date-input"
                    aria-label="Created after"
                    value={searchStore.state.createdAfter}
                    onInput={(e) =>
                      handleDateInput(e, searchStore.setCreatedAfter)
                    }
                  />
                  <span class="search-metadata-range-sep">–</span>
                  <input
                    type="date"
                    class="search-metadata-date-input"
                    aria-label="Created before"
                    value={searchStore.state.createdBefore}
                    onInput={(e) =>
                      handleDateInput(e, searchStore.setCreatedBefore)
                    }
                  />
                </div>
              </div>

              <button
                type="button"
                class="search-metadata-clear-btn"
                onClick={() => searchStore.clearMetadataFilters()}
              >
                Clear filters
              </button>
            </div>

            <div class="search-results">
              <Show when={searchStore.state.status === "loading"}>
                <div class="search-status-text">Searching…</div>
              </Show>
              <Show when={searchStore.state.status === "error"}>
                <div class="search-status-text search-status-error">
                  {searchStore.state.errorMessage}
                </div>
              </Show>
              <Show when={searchStore.state.status === "success" && results()}>
                <Show
                  when={hasAnyMatches()}
                  fallback={
                    <div class="search-status-text">No matches found.</div>
                  }
                >
                <div class="search-library-actions" role="group" aria-label="Add search results to Library">
                  <Select
                    ariaLabel="Destination Library"
                    value={destination()?.id ?? ""}
                    options={[
                      { value: "", label: "New Library…" },
                      ...libraryPanel.targets().map((item) => ({ value: item.id, label: item.label })),
                    ]}
                    onChange={setTargetId}
                  />
                  <button type="button" class="search-toggle-btn" disabled={!selected().length}
                    onClick={() => addResults(selected())}>Add selected ({selected().length})</button>
                  <button type="button" class="search-toggle-btn" onClick={() => addResults(paths())}>
                    Add all results ({paths().length})
                  </button>
                </div>
                <Show when={creating()}>
                  {(items) => <NewLibraryDialog paths={items()} onDismiss={() => setCreating(undefined)} />}
                </Show>
                <Show when={searchStore.state.mode === "name"}>
                  <Show
                    when={!searchStore.state.viewAsTree}
                    fallback={
                      <SearchResultTreeView
                        nodes={treeNodes()}
                        mode="name"
                        checkbox={checkbox}
                        onOpenResult={searchStore.openResult}
                      />
                    }
                  >
                    <ul class="search-result-list">
                      <For each={results()?.nameMatches ?? []}>
                        {(match: SearchNameMatch) => (
                          <li class="search-selectable-result">
                            {checkbox(match.path)}
                            <button
                              type="button"
                              class="search-result-item"
                              title={match.path}
                              onClick={() =>
                                searchStore.openResult(
                                  match.path,
                                  match.isDirectory,
                                )
                              }
                            >
                              <FileIcon
                                name={match.name}
                                isDirectory={match.isDirectory}
                                class="search-result-icon"
                              />
                              <span class="search-result-name">
                                {match.name}
                              </span>
                              <span class="search-result-path">
                                {match.path}
                              </span>
                              <Show when={!match.isDirectory}>
                                <span class="search-result-meta">
                                  {formatResultSize(match.size)}
                                </span>
                              </Show>
                              <span class="search-result-meta">
                                {formatModified(match.modified)}
                              </span>
                            </button>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                </Show>

                <Show
                  when={
                    searchStore.state.mode === "content" ||
                    searchStore.state.mode === "combined"
                  }
                >
                  <Show
                    when={!searchStore.state.viewAsTree}
                    fallback={
                      <SearchResultTreeView
                        nodes={treeNodes()}
                        mode={searchStore.state.mode}
                        checkbox={checkbox}
                        onOpenResult={searchStore.openResult}
                      />
                    }
                  >
                    <ul class="search-result-list">
                      <For each={contentGroups()}>
                        {(group) => (
                          <li class="search-result-group">
                            <div
                              class="search-result-group-header"
                              title={group.path}
                            >
                              {checkbox(group.path)}
                              <FileIcon
                                name={group.name}
                                class="search-result-icon"
                              />
                              <span class="search-result-name">
                                {group.name}
                              </span>
                              <span class="search-result-path">{group.path}</span>
                            </div>
                            <ul class="search-result-snippets">
                              <For each={group.matches}>
                                {(match) => (
                                  <li>
                                    <button
                                      type="button"
                                      class="search-result-snippet"
                                      title={match.lineText}
                                      onClick={() =>
                                        searchStore.openResult(
                                          match.path,
                                          false,
                                        )
                                      }
                                    >
                                      <span class="search-result-line-number">
                                        {match.lineNumber}
                                      </span>
                                      <span class="search-result-snippet-text">
                                        {match.lineText.slice(
                                          0,
                                          match.matchStart,
                                        )}
                                        <mark>
                                          {match.lineText.slice(
                                            match.matchStart,
                                            match.matchEnd,
                                          )}
                                        </mark>
                                        {match.lineText.slice(match.matchEnd)}
                                      </span>
                                    </button>
                                  </li>
                                )}
                              </For>
                            </ul>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                </Show>

                  <Show when={results()?.truncated}>
                    <div class="search-status-text search-status-truncated">
                      Showing the first results only — refine your search
                      for more.
                    </div>
                  </Show>
                </Show>
              </Show>
            </div>
          </div>
        </Show>
      </section>
    </div>
  );
}
