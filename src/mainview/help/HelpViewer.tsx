import { For, Show, createEffect, createMemo, createSignal } from "solid-js";
import type { JSX } from "solid-js";
import { ProductIcon } from "../components/ProductIcon";
import {
  findHelpTopic,
  searchHelpTopics,
  type HelpTopic,
} from "./helpContent";
import {
  getCuratedHelpLinksForTopic,
  openCuratedHelpLink,
} from "./helpLinks";
import { renderHelpMarkdown } from "./helpMarkdown";
import { USER_MANUAL_TOPICS } from "./manualContent";

export interface HelpViewerProps {
  topics?: readonly HelpTopic[];
  initialTopicId?: string;
  focusSearch?: boolean;
}

export function HelpViewer(props: HelpViewerProps): JSX.Element {
  const topics = () => props.topics ?? USER_MANUAL_TOPICS;
  const initialTopic = () =>
    findHelpTopic(topics(), props.initialTopicId) ?? topics()[0];
  const [query, setQuery] = createSignal("");
  const [selectedTopicId, setSelectedTopicId] = createSignal(
    initialTopic()?.id ?? "",
  );
  const [linkStatus, setLinkStatus] = createSignal("");

  createEffect(() => {
    const requested = initialTopic();
    if (requested) setSelectedTopicId(requested.id);
  });

  const visibleTopics = createMemo(() => {
    const search = query().trim();
    if (!search) return topics().map((topic) => ({ topic, snippet: "" }));
    return searchHelpTopics(topics(), search);
  });
  const selectedTopic = createMemo(
    () => findHelpTopic(topics(), selectedTopicId()) ?? initialTopic(),
  );
  const renderedTopic = createMemo(() =>
    selectedTopic() ? renderHelpMarkdown(selectedTopic()!.markdown) : "",
  );
  const references = createMemo(() =>
    selectedTopic()
      ? getCuratedHelpLinksForTopic(selectedTopic()!.id)
      : [],
  );

  const openReference = async (linkId: string) => {
    setLinkStatus("");
    try {
      const opened = await openCuratedHelpLink(linkId);
      if (!opened) setLinkStatus("External references open in the desktop app.");
    } catch {
      setLinkStatus("Tycho could not open this reference.");
    }
  };

  return (
    <div class="help-content">
      <aside class="help-navigation">
        <label class="help-search">
          <ProductIcon icon="search" size={15} />
          <input
            ref={(element) => {
              if (props.focusSearch) queueMicrotask(() => element.focus());
            }}
            type="search"
            value={query()}
            placeholder="Search manual"
            aria-label="Search user manual"
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </label>
        <nav class="help-topic-list" aria-label="User manual topics">
          <For each={visibleTopics()}>
            {(result) => (
              <button
                class="help-topic"
                classList={{ selected: result.topic.id === selectedTopic()?.id }}
                type="button"
                aria-current={
                  result.topic.id === selectedTopic()?.id ? "page" : undefined
                }
                onClick={() => {
                  setSelectedTopicId(result.topic.id);
                  setLinkStatus("");
                }}
              >
                <span>{result.topic.title}</span>
                <Show when={result.snippet}>
                  <small>{result.snippet}</small>
                </Show>
              </button>
            )}
          </For>
          <Show when={visibleTopics().length === 0}>
            <p class="help-empty">No matching topics.</p>
          </Show>
        </nav>
      </aside>
      <section class="help-article-pane" aria-live="polite">
        <Show when={selectedTopic()}>
          <article class="help-article" innerHTML={renderedTopic()} />
          <Show when={references().length > 0}>
            <footer class="help-references">
              <h3>Official references</h3>
              <For each={references()}>
                {(reference) => (
                  <button
                    type="button"
                    onClick={() => void openReference(reference.id)}
                  >
                    {reference.label}
                    <ProductIcon icon="globe" size={14} />
                  </button>
                )}
              </For>
            </footer>
          </Show>
          <Show when={linkStatus()}>
            <p class="help-link-status" role="status">
              {linkStatus()}
            </p>
          </Show>
        </Show>
      </section>
    </div>
  );
}