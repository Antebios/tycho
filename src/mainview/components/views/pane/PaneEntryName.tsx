import { Show } from "solid-js";
import type { FileEntry } from "../../../../types/tauri.types";
import { FileIcon } from "../../FileIcon";
import { LibraryMembership } from "../LibraryActions";

/** Keep the suffix and membership visible without making blank space draggable. */
export function PaneEntryName(props: { entry: FileEntry; tile?: boolean }) {
  const suffixStart = () => {
    const { name, isDirectory } = props.entry;
    const dot = name.lastIndexOf(".");
    return !isDirectory && name.length > 22 && dot > 0 && dot < name.length - 1 ? dot : name.length;
  };
  const name = (
    <span class="file-list-name" title={props.entry.name}>
      <span class="file-list-stem">{props.entry.name.slice(0, suffixStart())}</span>
      <Show when={suffixStart() < props.entry.name.length}>
        <span class="file-list-extension">{props.entry.name.slice(suffixStart())}</span>
      </Show>
    </span>
  );
  return (
    <>
      <Show when={!props.tile} fallback={name}>
        <span class="file-list-drag-handle" data-file-drag-handle>
          <FileIcon
            name={props.entry.name}
            isDirectory={props.entry.isDirectory}
            size={14}
            class="file-list-icon"
          />
          {name}
        </span>
      </Show>
      <LibraryMembership path={props.entry.path} />
    </>
  );
}
