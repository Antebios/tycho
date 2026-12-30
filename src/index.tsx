/* @refresh reload */
import { render } from "solid-js/web";
import App from "./App";
import { initializeIconThemes } from "./mainview/utils/builtinIconThemes";
import {
  installRuntimeDiagnostics,
  reportRuntimeDiagnostic,
} from "./mainview/utils/diagnostics";

installRuntimeDiagnostics();

// Kick off before render so the first paint has icons where possible; the store
// bumps `revision` when the themes land, which repaints anything that missed it.
void initializeIconThemes().catch(() =>
  reportRuntimeDiagnostic("startupFailure"),
);

render(() => <App />, document.getElementById("root") as HTMLElement);
