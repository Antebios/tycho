import type { JSX } from "solid-js";
import { HelpViewer } from "../../help/HelpViewer";

export function HelpView(): JSX.Element {
  return (
    <div class="help-view">
      <HelpViewer />
    </div>
  );
}