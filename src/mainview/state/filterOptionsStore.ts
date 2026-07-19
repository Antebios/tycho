import { createStore } from "solid-js/store";
import type { FilterMode, FilterOptions } from "../utils/fileListStoreHelpers";

/**
 * Shared quick-filter *behavior* toggles (plain/regex mode, case
 * sensitivity, whole word, invert match). Unlike each pane's `filterText`
 * (which is per-tab/per-pane state, persisted with the tab), these options
 * describe how any pane's filter text is interpreted — a single global
 * setting shared by the primary and secondary panes' quick filters, backing
 * the toggle buttons in the Search side panel.
 */
export interface FilterOptionsState extends FilterOptions {}

function initialFilterOptionsState(): FilterOptionsState {
  return {
    mode: "regex",
    caseSensitive: false,
    wholeWord: false,
    invert: false,
  };
}

const [state, setState] = createStore<FilterOptionsState>(
  initialFilterOptionsState(),
);

export const filterOptionsStore = {
  state,
  setMode: (mode: FilterMode) => setState("mode", mode),
  setCaseSensitive: (value: boolean) => setState("caseSensitive", value),
  setWholeWord: (value: boolean) => setState("wholeWord", value),
  setInvert: (value: boolean) => setState("invert", value),
  toggleCaseSensitive: () =>
    setState("caseSensitive", (value) => !value),
  toggleWholeWord: () => setState("wholeWord", (value) => !value),
  toggleInvert: () => setState("invert", (value) => !value),
};
