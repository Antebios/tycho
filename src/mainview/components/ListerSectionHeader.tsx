import type { JSX } from "solid-js";
import type { PresentedListerSection } from "../utils/listerPresentationHelpers";

type ListerSectionHeaderProps = {
  section: PresentedListerSection;
  collapsed?: boolean;
  onToggle?: () => void;
};

export function ListerSectionHeader(
  props: ListerSectionHeaderProps,
): JSX.Element {
  const countLabel = () =>
    props.section.visibleCount === props.section.totalCount
      ? `${props.section.visibleCount}`
      : `${props.section.visibleCount} of ${props.section.totalCount}`;

  return (
    <div class="lister-section-heading">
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
    </div>
  );
}