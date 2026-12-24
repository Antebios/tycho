import { For, Show, createSignal, onMount } from "solid-js";
import { SessionList, comparisonTitle } from "@comparecraft/embedded";
import { fileComparisonStore as comparison } from "../state/fileComparisonStore";
import { workspaceStore } from "../state/workspaceStore";
import { MAX_COMPARISON_TABS, MAX_SAVED_COMPARISONS, type SavedComparison } from "../utils/comparisonLibrary";
import { getPathLeaf } from "../utils/fileListViewHelpers";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { TabStrip } from "./ComparisonPanel";
import { ComparisonExport } from "./ComparisonExport";
import { ContextualHelpButton } from "./ContextualHelpButton";

const groups = { session: "Session", workspace: "Workspace", preset: "Preset" } as const;
const kinds = Object.keys(groups) as (keyof typeof groups)[];
const button = "settings-dialog-secondary-button";

export function ComparisonHome(props: { openDesktop: () => void }) {
  const library = workspaceStore.comparisonLibrary;
  const [name, setName] = createSignal(comparison.current()?.name ?? "");
  const [message, setMessage] = createSignal("");
  const [error, setError] = createSignal("");
  const [pending, setPending] = createSignal<{ label: string; run: () => void }>();
  const pair = () => comparison.paths()?.length === 2;
  let back!: HTMLButtonElement;
  onMount(() => back.focus({ preventScroll: true }));

  function run(action: () => void) {
    setError("");
    setMessage("");
    setPending(undefined);
    try {
      action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function save(kind: SavedComparison["kind"]) {
    const title = name().trim();
    if (!title) throw new Error("Enter a name first.");
    const existing = library().find(item => item.kind === kind && item.name.toLowerCase() === title.toLowerCase());
    if (existing && existing.kind !== "preset" && existing.locked) {
      throw new Error("That name is locked. Choose another name or unlock it first.");
    }
    if (!existing && library().length >= MAX_SAVED_COMPARISONS) {
      throw new Error(`Remove a saved item first. A profile holds ${MAX_SAVED_COMPARISONS} items.`);
    }
    const recipes = comparison.recipes();
    const current = recipes[comparison.selected()];
    const { mode, rules, align, table } = current;
    const entry: SavedComparison = kind === "preset"
      ? { kind, name: title, options: { mode, rules, align, table } }
      : { kind, name: title, tabs: kind === "session" ? [current] : recipes, locked: false };
    const commit = () => {
      workspaceStore.saveComparisonLibrary([...library().filter(item => item !== existing), entry]);
      if (kind === "session") comparison.nameCurrent(title);
      setMessage(`Saved ${kind} “${title}”.`);
    };
    if (existing) setPending({ label: `Replace ${kind} “${existing.name}”`, run: commit });
    else commit();
  }

  function open(item: SavedComparison) {
    if (item.kind === "preset") comparison.applyPreset(item.options);
    else comparison.restore(item.tabs, item.kind === "session" ? item.name : undefined);
  }

  return (
    <div class="settings-dialog-overlay">
      <div role="dialog" aria-modal="true" aria-label="CompareCraft Home" class="settings-dialog"
        style={{ width: "95vw", height: "92vh", resize: "none" }}
        onKeyDown={event => {
          if (trapModalFocus(event, event.currentTarget) || event.key !== "Escape") return;
          event.stopPropagation();
          event.preventDefault();
          if (pending()) setPending(undefined);
          else comparison.returnToFiles();
        }}>
        <header class="settings-dialog-header">
          <h2 class="settings-dialog-title">CompareCraft · Home</h2>
          <div class="settings-dialog-header-actions">
            <button ref={back} class={button} onClick={comparison.returnToFiles}>Return to Files</button>
            <ContextualHelpButton topicId="comparecraft" label="Open comparison help" />
          </div>
        </header>
        <Show when={comparison.workbench()}>{state => (
          <TabStrip state={state()} select={comparison.select} />
        )}</Show>
        <div class="min-h-0 flex-1 overflow-auto px-5 py-4 text-sm">
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <button class={button} onClick={props.openDesktop}>Desktop tools</button>
            <ComparisonExport />
            <span class="settings-dialog-hint">View a CompareCraft .ccsnap inventory without opening the recorded paths.</span>
          </div>
          <p class="settings-dialog-hint">
            {workspaceStore.getActiveProfileName()} · {comparison.recipes().length}/{MAX_COMPARISON_TABS} tabs · Read-only.
            Return to Files to compare another pair. Only named items survive restart.
          </p>
          <Show when={comparison.paths()}>{paths => (
            <section class="my-4 flex flex-col gap-2">
              <p class="break-all">Selected: {paths().join(" ↔ ")}</p>
              <div class="flex flex-wrap items-center gap-2">
                <input class="rounded border px-2 py-1" aria-label="Save as name" placeholder="Save as name"
                  maxLength={80} value={name()} onInput={event => {
                    setName(event.currentTarget.value);
                    setPending(undefined);
                    setMessage("");
                    setError("");
                  }} />
                <For each={kinds}>{kind => (
                  <button class={button} disabled={kind === "preset" && !pair()}
                    onClick={() => run(() => save(kind))}>Save {groups[kind]}</button>
                )}</For>
              </div>
              <p class="settings-dialog-hint">Session saves the selected tab. Workspace saves all tabs. Preset saves options only.</p>
            </section>
          )}</Show>
          <Show when={error()}><p role="alert">{error()}</p></Show>
          <Show when={message()}><p role="status">{message()}</p></Show>
          <Show when={pending()}>{confirmation => (
            <div class="my-2 flex items-center gap-2" role="alert">
              {confirmation().label}?
              <button class={button} onClick={() => run(confirmation().run)}>Confirm</button>
              <button class={button} onClick={() => setPending(undefined)}>Cancel</button>
            </div>
          )}</Show>
          <div class="grid gap-5 py-4 lg:grid-cols-2">
            <For each={kinds}>{kind => (
              <section class="min-w-0">
                <h3 class="settings-dialog-section-title">Saved {groups[kind]}s</h3>
                <SessionList items={library().filter(item => item.kind === kind)} empty={`No saved ${kind}s.`}>
                  {item => (
                    <li class="my-2 flex flex-wrap items-center gap-2">
                      <button class={button} disabled={item.kind === "preset" && !pair()}
                        onClick={() => run(() => open(item))}>{item.kind === "preset" ? "Apply" : "Open"} {item.name}</button>
                      {item.kind !== "preset" && <>
                        <span>{item.tabs.length} tab{item.tabs.length === 1 ? "" : "s"}</span>
                        <button class={button} aria-label={`${item.locked ? "Unlock" : "Lock"} ${item.name}`}
                          onClick={() => run(() => workspaceStore.saveComparisonLibrary(
                            library().map(entry => entry === item ? { ...item, locked: !item.locked } : entry),
                          ))}>{item.locked ? "Unlock" : "Lock"}</button>
                      </>}
                      <button class={button} aria-label={`Delete ${item.name}`} disabled={item.kind !== "preset" && item.locked}
                        onClick={() => run(() => setPending({
                          label: `Delete ${kind} “${item.name}”`,
                          run: () => workspaceStore.saveComparisonLibrary(library().filter(entry => entry !== item)),
                        }))}>Delete</button>
                      {item.kind !== "preset" && <span class="settings-dialog-hint w-full break-all">
                        {item.tabs.map(tab => tab.paths.join(" ↔ ")).join(" · ")}
                      </span>}
                    </li>
                  )}
                </SessionList>
              </section>
            )}</For>
            <section>
              <h3 class="settings-dialog-section-title">Recently closed</h3>
              <SessionList items={comparison.recent()} empty="No tabs closed in this session.">
                {entry => <li class="my-2">
                  <button class={button} title={entry.paths.join("\n")} onClick={() => run(() => comparison.restore([entry]))}>
                    Reopen {comparisonTitle(entry.paths.map(getPathLeaf), entry.mode)}
                  </button>
                </li>}
              </SessionList>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
