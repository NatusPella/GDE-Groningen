#!/usr/bin/env bash
# Makes the AppImage of the exported Linux package: the program with everything but the data (gde/data comes in zips of its
# own). The player unpacks those next to the AppImage; GamePaths.cs finds them there through $APPIMAGE.
# Usage: APPIMAGETOOL=<appimagetool> APPIMAGE_RUNTIME=<runtime-x86_64> appimage.sh <package folder> <output .AppImage>
# Downloads nothing: godot-pakket.yml fetches both tools with a pinned version and checksum.
set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
pack="${1:?package folder}"
out="${2:?output file}"
: "${APPIMAGETOOL:?}" "${APPIMAGE_RUNTIME:?}"
[ -x "$pack/gde-groningen" ] || { echo "geen Linux-pakket in $pack" >&2; exit 1; }
[ ! -e "$pack/gde/data" ] || { echo "de gegevens staan nog in het pakket" >&2; exit 1; }
version="$(cat "$pack/gde/VERSION")"

work="$(mktemp -d)"
trap 'rm -rf "${work:?}"' EXIT
app="$work/GDE-Groningen.AppDir"
mkdir -p "$app/usr/bin"
cp -a "$pack/." "$app/usr/bin/"
cp "$repo/godot/src/Gde.Game/branding/icon.png" "$app/gde-groningen.png"
cat > "$app/gde-groningen.desktop" <<'DESKTOP'
[Desktop Entry]
Type=Application
Name=GDE Groningen
Exec=gde-groningen
Icon=gde-groningen
Categories=Game;
Terminal=false
DESKTOP
cat > "$app/AppRun" <<'RUN'
#!/bin/sh
exec "$(dirname "$(readlink -f "$0")")/usr/bin/gde-groningen" "$@"
RUN
chmod +x "$app/AppRun"
# extract-and-run: the runners have no FUSE; --runtime-file: otherwise appimagetool fetches an unpinned runtime
APPIMAGE_EXTRACT_AND_RUN=1 ARCH=x86_64 VERSION="$version" "$APPIMAGETOOL" --no-appstream --runtime-file "$APPIMAGE_RUNTIME" "$app" "$out"
