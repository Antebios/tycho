import { JSX } from "solid-js";
import { ProductIcon } from "../ProductIcon";
import type { ProductIconId } from "../../utils/productIconIds";

/**
 * Icon tokens the platform catalogs in `sidebar_locations.rs` are allowed to
 * emit, plus the few the UI adds itself (pin affordance, folder fallback),
 * mapped onto Tycho product icon IDs.
 *
 * The Rust side still speaks the original Material Symbols vocabulary, so the
 * translation lives here rather than in the backend — that keeps the platform
 * catalogs stable while the front end moves to themeable product icons, and it
 * means an unknown or misspelled token from a new catalog degrades to a folder
 * glyph instead of leaking raw text into the UI.
 */
const ICON_BY_TOKEN: Record<string, ProductIconId> = {
  // Places
  home: "home",
  desktop_windows: "window",
  description: "file",
  download: "desktop-download",
  music_note: "music",
  photo_library: "file-media",
  movie: "device-camera-video",
  folder: "folder",
  folder_shared: "folder",
  file_copy: "files",
  // Devices
  computer: "vm",
  hard_drive: "tycho.drive",
  usb: "tycho.drive-usb",
  disc: "tycho.drive-optical",
  memory: "chip",
  // Network / cloud / libraries / WSL
  lan: "tycho.drive-network",
  cloud: "cloud",
  library_books: "library",
  terminal: "terminal",
  // Workspace-owned sections
  star: "star-full",
  star_border: "star-empty",
  schedule: "history",
  delete: "trash",
  // Section affordances
  add: "add",
};

const FALLBACK_ICON: ProductIconId = "folder";

export function ExplorerLocationIcon(props: {
  icon?: string;
  class?: string;
}): JSX.Element {
  const icon = () =>
    (props.icon ? ICON_BY_TOKEN[props.icon] : undefined) ?? FALLBACK_ICON;

  return <ProductIcon icon={icon()} class={props.class} />;
}
