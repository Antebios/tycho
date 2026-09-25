import type { JSX } from "solid-js";
import { userManualDialogState } from "../state/userManualDialogState";
import { ProductIcon } from "./ProductIcon";

export function ContextualHelpButton(props: {
  topicId: string;
  label: string;
  class?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      class={`contextual-help-button${props.class ? ` ${props.class}` : ""}`}
      title={props.label}
      aria-label={props.label}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.stopPropagation();
      }}
      onClick={(event) =>
        userManualDialogState.open(props.topicId, event.currentTarget)
      }
    >
      <ProductIcon icon="question" />
    </button>
  );
}