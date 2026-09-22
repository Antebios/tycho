import { createEffect, createMemo, createSignal, type JSX } from "solid-js";
import { Icon } from "./Icon";
import { iconThemeStore } from "../state/iconThemeStore";
import {
  hasIconCollection,
  resolveIconifyIcon,
  NO_ICON,
} from "../utils/iconAssetResolver";
import {
  FALLBACK_PRODUCT_ICON_ID,
  isProductIconId,
  type ProductIconId,
} from "../utils/productIconIds";
import { parseRawIconId } from "../utils/rawIconId";
import { loadFullIconSet } from "../iconThemes/fullIconSets";

/**
 * A UI chrome icon (toolbar, activity bar, status bar), per the active product
 * icon theme.
 *
 * `icon` is typed to the registry so a typo is a compile error rather than a
 * blank space in the toolbar. An ID the *theme* happens not to define still
 * degrades at runtime, which is why the fallback exists.
 */

export interface ProductIconProps {
  icon: ProductIconId;
  size?: number;
  class?: string;
  label?: string;
}

export function ProductIcon(props: ProductIconProps): JSX.Element {
  const resolved = createMemo(() => {
    void iconThemeStore.state.revision;
    const icon = iconThemeStore.productIconFor(props.icon);
    if (icon.kind !== "none") return icon;
    // A theme that omits an ID should not leave a hole in the chrome.
    return iconThemeStore.productIconFor(FALLBACK_PRODUCT_ICON_ID);
  });

  return (
    <Icon
      icon={resolved()}
      size={props.size}
      class={props.class}
      label={props.label}
    />
  );
}
/**
 * Renders a toolbar item's icon, which may be a themed `ProductIconId` or a
 * `raw.<setId>.<name>` reference into a full icon set (see
 * `iconThemes/fullIconSets.ts`) chosen through the "Show all icons" picker
 * option. Falls back to the `question` product icon for anything else.
 */
export function ToolbarIcon(props: {
  icon: string | null;
  size?: number;
  class?: string;
  label?: string;
}): JSX.Element {
  const raw = createMemo(() =>
    props.icon ? parseRawIconId(props.icon) : null,
  );
  const [loadRevision, setLoadRevision] = createSignal(0);

  createEffect(() => {
    const parsed = raw();
    if (parsed && !hasIconCollection(parsed.setId)) {
      void loadFullIconSet(parsed.setId).then(() =>
        setLoadRevision((n) => n + 1),
      );
    }
  });

  const rawResolved = createMemo(() => {
    loadRevision();
    const parsed = raw();
    return parsed ? resolveIconifyIcon(parsed.setId, parsed.name) : null;
  });

  return (
    <>
      {props.icon && isProductIconId(props.icon) ? (
        <ProductIcon
          icon={props.icon}
          size={props.size}
          class={props.class}
          label={props.label}
        />
      ) : raw() ? (
        <Icon
          icon={rawResolved() ?? NO_ICON}
          size={props.size}
          class={props.class}
          label={props.label}
        />
      ) : (
        <ProductIcon
          icon="question"
          size={props.size}
          class={props.class}
          label={props.label}
        />
      )}
    </>
  );
}
