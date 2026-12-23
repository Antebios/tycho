import { Show, createSignal, onMount } from "solid-js";
import { Portal } from "solid-js/web";
import type { ConflictPolicy } from "../../types/tauri.types";
import { formatModified, formatSize } from "../utils/formatters";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import {
  canOverwrite,
  isMerge,
  stageDecision,
  type ConflictReview,
  type PairDecision,
} from "../utils/transferDialogHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { BoundedPreview } from "./views/PreviewView";
import "./TransferConflictDialog.css";

function ConflictItem(props: {
  label: string;
  path: string;
  size: number | null;
  modified: number | null;
  directory: boolean;
  virtual?: boolean;
}) {
  return (
    <section class="transfer-conflict-item" aria-label={props.label}>
      <strong>{props.label} · {props.directory ? "Folder" : "File"}</strong>
      <bdi>{props.path}</bdi>
      <span>
        {props.size == null ? "Size unknown" : `${formatSize(props.size)} (${props.size} bytes)`}
        {" · "}{props.modified == null ? "Date unknown" : formatModified(props.modified)}
      </span>
      <div class="transfer-conflict-preview">
        <Show when={!props.virtual} fallback="Archive entry · No preview">
          <BoundedPreview entry={{
            path: props.path,
            name: props.path.split(/[\\/]/).pop() ?? props.path,
            isDirectory: props.directory,
          }} />
        </Show>
      </div>
    </section>
  );
}

export function TransferConflictDialog(props: {
  review: ConflictReview;
  finish: (result: PairDecision[] | null) => void;
}) {
  let dialog!: HTMLDivElement;
  let cancel!: HTMLButtonElement;
  const staged: PairDecision[] = [];
  const [index, setIndex] = createSignal(0);
  const [repeat, setRepeat] = createSignal(false);
  const { pairs, kind } = props.review;
  const pair = () => pairs[index()];
  const otherSource = () => {
    const current = pair();
    return "otherSourcePath" in current ? current.otherSourcePath : null;
  };
  const choose = (policy: ConflictPolicy) => {
    const { next, decisions } = stageDecision(pairs, index(), policy, repeat());
    for (const decision of decisions) staged.push(decision);
    if (next === pairs.length) {
      props.finish(staged);
    } else {
      setRepeat(false);
      setIndex(next);
      cancel.focus();
    }
  };
  onMount(() => cancel.focus());

  return (
    <Portal>
      <div class="file-list-operation-dialog-overlay transfer-conflict-overlay">
        <div
          ref={dialog}
          class="file-list-operation-dialog transfer-conflict-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Resolve name conflicts"
          aria-describedby="conflict-dialog-description"
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") {
              event.preventDefault();
              props.finish(null);
            } else {
              trapModalFocus(event, dialog);
            }
          }}
        >
          <div class="file-list-operation-dialog-heading">
            <div class="file-list-operation-dialog-title" aria-live="polite">
              {kind === "copy" ? "Copy" : kind === "cut" ? "Move" : "Extract"} · Name conflict {index() + 1} of {pairs.length}
            </div>
            <ContextualHelpButton topicId="working-with-files" label="Open Name Conflict help" />
          </div>
          <p id="conflict-dialog-description" aria-live="polite">
            <Show when={otherSource()} fallback={<>"{pair().targetPath.split(/[\\/]/).pop()}" already exists.{" "}</>}>
              Another incoming item also targets <bdi>{pair().targetPath}</bdi>.{" "}
            </Show>
            {pair().sameFile ? "Same file — cannot overwrite itself."
              : !canOverwrite(pair()) ? "Replacement unavailable for this destination."
              : isMerge(pair()) ? "Merge asks separately about conflicting items inside."
              : pair().targetIsDir ? "Overwrite replaces the entire destination folder."
              : "Matching names do not imply identical contents."}
          </p>
          <Show when={pair()} keyed>
            {(current) => (
              <div class="transfer-conflict-items">
                <ConflictItem
                  label="Incoming" path={current.sourcePath} directory={current.sourceIsDir}
                  size={current.sourceSize} modified={current.sourceModified} virtual={kind === "extract"}
                />
                <ConflictItem
                  label={otherSource() ? "Earlier item" : "Existing"}
                  path={otherSource() ?? current.targetPath} directory={current.targetIsDir}
                  size={current.targetSize} modified={current.targetModified}
                />
              </div>
            )}
          </Show>
          <p class="file-list-operation-dialog-description">
            The final choice starts the transfer. Cancel discards all choices before then.
          </p>
          <div class="file-list-operation-dialog-actions">
            <Show when={index() + 1 < pairs.length && !isMerge(pair())}>
              <label>
                <input type="checkbox" checked={repeat()} onChange={(e) => setRepeat(e.currentTarget.checked)} />
                Apply to remaining conflicts
              </label>
            </Show>
            <button ref={cancel} class="file-list-op-dialog-cancel" onClick={() => props.finish(null)}>Cancel</button>
            <button class="file-list-op-dialog-cancel" onClick={() => choose("skip")}>Skip</button>
            <button class="file-list-op-dialog-cancel" onClick={() => choose("autoRename")}>Keep Both</button>
            <button class="file-list-op-dialog-confirm danger" disabled={!canOverwrite(pair())} onClick={() => choose("overwrite")}>
              {isMerge(pair()) ? "Merge" : kind === "extract" ? "Replace" : "Overwrite"}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
