import { createMemo, type JSX } from "solid-js";
import { Icon } from "./Icon";
import { iconThemeStore } from "../state/iconThemeStore";
import {
  FALLBACK_PRODUCT_ICON_ID,
  type ProductIconId,
} from "../utils/productIconIds";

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
