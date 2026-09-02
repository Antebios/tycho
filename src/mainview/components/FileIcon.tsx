import { createMemo, type JSX } from "solid-js";
import { Icon } from "./Icon";
import { iconThemeStore } from "../state/iconThemeStore";
import type { FileIconRequest } from "../utils/iconThemeHelpers";

/**
 * The icon for a file or folder row, per the active file icon theme.
 *
 * Resolution is a memo over the store's `revision`, so switching themes
 * repaints every mounted icon without any consumer subscribing to theme state
 * itself.
 */

export interface FileIconProps extends FileIconRequest {
  size?: number;
  class?: string;
  label?: string;
}

export function FileIcon(props: FileIconProps): JSX.Element {
  const resolved = createMemo(() => {
    // Read revision first so a theme swap invalidates the memo.
    void iconThemeStore.state.revision;
    return iconThemeStore.fileIconFor({
      name: props.name,
      isDirectory: props.isDirectory,
      isExpanded: props.isExpanded,
      isRoot: props.isRoot,
      parentName: props.parentName,
      languageId: props.languageId,
    });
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
