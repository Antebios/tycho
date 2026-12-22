#!/usr/bin/env bash
# Installs Tycho's release build for the current user, so it appears in the
# desktop's app launcher (Omarchy: Super + Space). Like Omarchy's own app
# installers, it adds a launcher entry in ~/.local/share/applications and
# icons in the user's hicolor icon theme. Nothing needs root.
#
#   scripts/install-linux.sh              build the release, then install it
#   scripts/install-linux.sh --no-build   install the release already built
#   scripts/install-linux.sh --uninstall  remove what this script installed
#
# Run it again after pulling changes. Settings and profiles are never touched.
set -euo pipefail

if [[ -z "${HOME:-}" ]]; then
  echo "HOME is not set." >&2
  exit 1
fi

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
release="$repo/src-tauri/target/release"
data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
app_dir="$HOME/.local/lib/tycho"
# Tycho's window class is its executable's name (the Linux harness relies on
# this), and launchers match a window to the entry with that file name and
# StartupWMClass. So the entry, its icon, and the class all use the binary's
# name, as Tauri's own bundles do.
name="tycho-tauri"
desktop_file="$data_home/applications/$name.desktop"
icon_theme="$data_home/icons/hicolor"
# Each icon size, and the file in src-tauri/icons that provides it.
icons=("32:32x32.png" "64:64x64.png" "128:128x128.png" "256:128x128@2x.png" "512:icon.png")

# Writes beside the target and then renames it, so a running Tycho keeps its
# files and an interrupted install leaves the previous one intact.
place() {
  local source=$1 target=$2 mode=$3
  mkdir -p "$(dirname "$target")"
  install -m "$mode" "$source" "$target.new"
  mv -f "$target.new" "$target"
}

refresh_icons() {
  # As in Omarchy's installers; harmless where there is no theme index.
  gtk-update-icon-cache "$icon_theme" &>/dev/null || true
}

show() {
  echo "${1/#$HOME/\~}"
}

uninstall() {
  rm -f "$app_dir/$name" "$app_dir/tycho-lua-host" "$desktop_file"
  rmdir "$app_dir" 2>/dev/null || true
  local entry size
  for entry in "${icons[@]}"; do
    size=${entry%%:*}
    rm -f "$icon_theme/${size}x${size}/apps/$name.png"
  done
  refresh_icons
  echo "Removed Tycho. Settings and profiles were left in place."
}

build=true
case "${1:-}" in
  "") ;;
  --no-build) build=false ;;
  --uninstall)
    uninstall
    exit 0
    ;;
  -h | --help)
    sed -n '7,9p' "${BASH_SOURCE[0]}" | sed 's/^#  *//'
    exit 0
    ;;
  *)
    echo "Unknown option: $1 (use --no-build, --uninstall, or --help)" >&2
    exit 2
    ;;
esac

if $build; then
  if ! command -v bun >/dev/null; then
    echo "Bun is required to build Tycho." >&2
    exit 1
  fi
  (cd "$repo" && bun run tauri build --no-bundle)
fi

for binary in "$name" tycho-lua-host; do
  if [[ ! -x "$release/$binary" ]]; then
    echo "Missing $release/$binary. Run without --no-build to build it." >&2
    exit 1
  fi
done

# Tycho starts its Lua host from its own folder, so they must stay together.
place "$release/$name" "$app_dir/$name" 755
place "$release/tycho-lua-host" "$app_dir/tycho-lua-host" 755

for entry in "${icons[@]}"; do
  size=${entry%%:*}
  place "$repo/src-tauri/icons/${entry#*:}" "$icon_theme/${size}x${size}/apps/$name.png" 644
done
refresh_icons

entry_file=$(mktemp)
trap 'rm -f "$entry_file"' EXIT
cat >"$entry_file" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Tycho
GenericName=File Manager
Comment=Keyboard-first file manager
Exec="$app_dir/$name"
TryExec=$app_dir/$name
Icon=$name
Terminal=false
StartupNotify=true
StartupWMClass=$name
Categories=System;FileTools;FileManager;
EOF
place "$entry_file" "$desktop_file" 755

echo
echo "Installed Tycho:"
echo "  App:      $(show "$app_dir/$name")"
echo "  Launcher: $(show "$desktop_file")"
echo "Find it in the app launcher (Omarchy: Super + Space). Quit a running Tycho"
echo "and start it again to use this build. Run this again after pulling changes."
