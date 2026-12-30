import { Show, type JSX } from "solid-js";
import type { PresentedListerSection } from "../utils/listerPresentationHelpers";

type ListerTableSectionHeaderProps = {
  section: PresentedListerSection;
  columnCount: number;
  collapsed?: boolean;
  prominent?: boolean;
  sortLabel?: string;
  sortAscending?: boolean;
  onToggle?: () => void;
  onToggleSortDirection?: () => void;
};

export function ListerTableSectionHeader(
  props: ListerTableSectionHeaderProps,
): JSX.Element {
  const countLabel = () =>
    props.section.visibleCount === props.section.totalCount
      ? `${props.section.visibleCount}`
      : `${props.section.visibleCount} of ${props.section.totalCount}`;

  return (
    <tr
      class="lister-section-header-row"
      aria-rowindex={props.section.startIndex + (props.section.kind === "directories" ? 2 : 3)}
      classList={{ "is-prominent": props.prominent }}
    >
      <th
        class="lister-section-header"
        colspan={props.columnCount}
        scope="rowgroup"
      >
        <button
          type="button"
          class="lister-section-toggle"
          aria-expanded={!props.collapsed}
          onClick={props.onToggle}
        >
          <span>{props.collapsed ? "▶" : "▼"}</span>
          <span>{props.section.label}</span>
        </button>
        <span class="lister-section-count">{countLabel()}</span>
        <Show when={props.prominent && props.sortLabel}>
          <button
            type="button"
            class="lister-section-sort"
            aria-label={`Sorted by ${props.sortLabel} ${
              props.sortAscending ? "ascending" : "descending"
            }; activate to reverse direction`}
            onClick={props.onToggleSortDirection}
          >
            {props.sortLabel} {props.sortAscending ? "↑" : "↓"}
          </button>
        </Show>
      </th>
    </tr>
  );
}
