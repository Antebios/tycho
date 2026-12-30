import { Show } from "solid-js";
import { fileComparisonStore as comparison, fullComparison } from "../state/fileComparisonStore";
import { ComparisonHome } from "./ComparisonHome";
import { ComparisonExport } from "./ComparisonExport";
import { ComparisonPanel } from "./ComparisonPanel";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";

export default function CompareCraftHost(props: { home: boolean }) {
  if (props.home) return <ComparisonHome openDesktop={comparison.openDesktop} />;
  let close!: HTMLButtonElement;
  const format = () => {
    const { kind } = comparison.outcome();
    return kind === "loading" || kind === "error" || kind === "quick" ? undefined : kind;
  };
  return (
    <ComparisonPanel
      snapshot={comparison.snapshot()}
      detached={false}
      busy={comparison.moving()}
      action={comparison.action}
      onMount={capture => comparison.mounted(capture, () => close.focus({ preventScroll: true }))}
      header={<>
        <Show when={fullComparison()}>
          <Show when={format()}>
            <button type="button" class="settings-dialog-secondary-button"
              onClick={comparison.openDesktop}>Desktop tools</button>
          </Show>
          <ComparisonExport snapshot={comparison.snapshot()} />
          <button type="button" class="settings-dialog-secondary-button"
            disabled={comparison.busy()} onClick={comparison.home}>Home</button>
          <button type="button" class="settings-dialog-secondary-button"
            disabled={comparison.busy()} onClick={comparison.returnToFiles}>Return to Files</button>
        </Show>
        <button type="button" class="settings-dialog-secondary-button"
          disabled={comparison.outcome().kind === "loading"}
          title="Move this comparison to a separate Tycho window"
          onClick={comparison.popOut}>Pop Out</button>
        <ContextualHelpButton topicId="comparecraft" label="Open comparison help" />
        <button type="button" class="settings-dialog-close" aria-label="Close comparison"
          ref={close} onClick={() => comparison.action({ kind: "close" })}>
          <ProductIcon icon="close" />
        </button>
      </>}
    />
  );
}
