#!/usr/bin/env bash
# Puts every licence text that has to travel with a package in <package data>/licenses; the credits show them.
# Called by package.sh. Usage: licenses.sh <package data folder (gde)>
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

[ $# -eq 1 ] || die "gebruik: licenses.sh <map gde van het pakket>"
dest="$1/licenses"
run mkdir -p "$dest"
run cp "$REPO_DIR/LICENSE" "$REPO_DIR/LICENSE-CONTENT.md" "$REPO_DIR/NOTICE.md" "$dest/"
run cp "$REPO_DIR"/licenses/*.txt "$dest/"
# fonts, key glyphs, and the registers of sounds, models, animations and art with their authors (CC BY)
run cp "$REPO_DIR/game/fonts/LICENSE.md" "$dest/LICENSE-fonts.md"
run cp "$REPO_DIR/game/fonts/input/LICENSE-Kenney.txt" "$dest/"
run cp "$GODOT_DIR/src/Gde.Game/fonts/OFL-Overpass.txt" "$dest/"
run cp "$REPO_DIR"/docs/*LICENTIES.md "$dest/"
[ "$DRY_RUN" != 1 ] || { echo "+ .NET-licenties en de onderdelen van derden in Godot naar $dest"; exit 0; }

# .NET: an exported program carries the runtime; its texts stand in the root of the SDK that built it
runtimes="$("$DOTNET" --list-runtimes | tr -d '\r')"
runtime="$(printf '%s\n' "$runtimes" | sed -n 's/^Microsoft\.NETCore\.App [^[]*\[\(.*\)\]$/\1/p' | tail -1)"
if command -v cygpath >/dev/null 2>&1; then runtime="$(cygpath -u "$runtime")"; fi
dotnet_home="$(dirname "$(dirname "$runtime")")"
for file in LICENSE.txt ThirdPartyNotices.txt; do
    [ -f "$dotnet_home/$file" ] || die ".NET-licentietekst ontbreekt: $dotnet_home/$file"
    cp "$dotnet_home/$file" "$dest/dotnet-$file"
done

# Godot knows its own third-party parts
notices="$dest/GODOT-COPYRIGHT.txt"
"$GODOT" --headless --path "$GAME_DIR" --script "$GODOT_DIR/scripts/godot_notices.gd" -- "$notices"
[ -s "$notices" ] || die "de licentieteksten van Godot zijn niet geschreven."
