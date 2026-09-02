/* @refresh reload */
import { render } from "solid-js/web";
import App from "./App";
import { initializeIconThemes } from "./mainview/utils/builtinIconThemes";

// Kick off before render so the first paint has icons where possible; the store
// bumps `revision` when the themes land, which repaints anything that missed it.
void initializeIconThemes();

render(() => <App />, document.getElementById("root") as HTMLElement);
