import { createSignal, For, Show } from "solid-js";
import type { JSX } from "solid-js";
import type { SearchMode } from "../../../types/tauri.types";
import type { SearchTreeNode } from "../../utils/searchResultTree";
import { formatResultSize } from "../../utils/searchFilterHelpers";
import { formatEntryDate as formatModified } from "../../state/dateDisplay";
import { FileIcon } from "../FileIcon";

interface SearchResultTreeViewProps {
  nodes: SearchTreeNode[];
  mode: SearchMode;
  checkbox: (path: string) => JSX.Element;
  onOpenResult: (path: string, isDirectory: boolean) => void;
}

/**
 * Recursive "view as tree" renderer for Advanced Search results: mirrors the
 * real folder hierarchy under the search root instead of a flat result list,
 * so recursive ("Include subdirectories") searches are easier to place in
 * context. Directories default to expanded; collapse state is tracked by
 * path and persists across re-searches within the same panel session.
 */
export function SearchResultTreeView(props: SearchResultTreeViewProps): JSX.Element {
  const [collapsed, setCollapsed] = createSignal<Set<string>>(new Set());

  function toggle(path: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function renderNode(node: SearchTreeNode, depth: number): JSX.Element {
    const indent = { "padding-left": `${depth * 14}px` };

    if (node.type === "dir") {
      const isCollapsed = () => collapsed().has(node.path);
      return (
        <li class="search-tree-dir">
          <div class="search-tree-dir-row" style={indent}>
            <Show when={node.isMatch}>{props.checkbox(node.path)}</Show>
            <button
              type="button"
              class="search-tree-caret-btn"
              aria-label={isCollapsed() ? "Expand folder" : "Collapse folder"}
              onClick={() => toggle(node.path)}
            >
              <span
                class={`search-tree-caret${isCollapsed() ? "" : " is-expanded"}`}
              >
                ▸
              </span>
            </button>
            <button
              type="button"
              class="search-tree-dir-label"
              classList={{ "is-match": node.isMatch }}
              title={node.path}
              onClick={() =>
                node.isMatch ? props.onOpenResult(node.path, true) : toggle(node.path)
              }
            >
              <FileIcon
                name={node.name}
                isDirectory
                isExpanded={!isCollapsed()}
                class="search-result-icon"
              />
              <span class="search-result-name">{node.name}</span>
            </button>
          </div>
          <Show when={!isCollapsed()}>
            <ul class="search-tree-children">
              <For each={node.children}>
                {(child) => renderNode(child, depth + 1)}
              </For>
            </ul>
          </Show>
        </li>
      );
    }

    // File node.
    if (
      (props.mode === "content" || props.mode === "combined") &&
      node.contentMatches
    ) {
      return (
        <li class="search-tree-file" style={indent}>
          <div class="search-result-group-header" title={node.path}>
            {props.checkbox(node.path)}
            <FileIcon name={node.name} class="search-result-icon" />
            <span class="search-result-name">{node.name}</span>
          </div>
          <ul class="search-result-snippets">
            <For each={node.contentMatches}>
              {(match) => (
                <li>
                  <button
                    type="button"
                    class="search-result-snippet"
                    style={{ "padding-left": `${(depth + 1) * 14}px` }}
                    title={match.lineText}
                    onClick={() => props.onOpenResult(match.path, false)}
                  >
                    <span class="search-result-line-number">
                      {match.lineNumber}
                    </span>
                    <span class="search-result-snippet-text">
                      {match.lineText.slice(0, match.matchStart)}
                      <mark>
                        {match.lineText.slice(match.matchStart, match.matchEnd)}
                      </mark>
                      {match.lineText.slice(match.matchEnd)}
                    </span>
                  </button>
                </li>
              )}
            </For>
          </ul>
        </li>
      );
    }

    return (
      <li class="search-selectable-result" style={indent}>
        {props.checkbox(node.path)}
        <button
          type="button"
          class="search-result-item"
          title={node.path}
          onClick={() => props.onOpenResult(node.path, false)}
        >
          <FileIcon name={node.name} class="search-result-icon" />
          <span class="search-result-name">{node.name}</span>
          <Show when={node.size !== undefined}>
            <span class="search-result-meta">
              {formatResultSize(node.size!)}
            </span>
          </Show>
          <Show when={node.modified !== undefined}>
            <span class="search-result-meta">
              {formatModified(node.modified!)}
            </span>
          </Show>
        </button>
      </li>
    );
  }

  return (
    <ul class="search-result-list search-tree-root">
      <For each={props.nodes}>{(node) => renderNode(node, 0)}</For>
    </ul>
  );
}
