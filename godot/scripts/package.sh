#!/usr/bin/env bash
# Puts the game with all its data in one folder that runs without the repository. Run bake.sh first.
# Usage: package.sh [--dry-run] [--preset=macOS|Windows|Linux] [output directory]
# Without --preset: the built project with a start script for Godot (.NET). With --preset: an exported program,
# which needs the export templates of Godot (Editor > Manage Export Templates); this script downloads nothing.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/package"
preset=""
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --preset=*) preset="${arg#--preset=}" ;;
        *) out="$arg" ;;
    esac
done

need_dotnet
world="$(find_world)" || die "geen gebouwde wereld; zet GDE_WORLD."
if [ -f "$PROVINCE_DIR/manifest.json" ]; then tiles=provincie
elif [ -f "$CITY_DIR/manifest.json" ]; then tiles=city
else die "geen gebakken tegels; draai eerst bake.sh."; fi
[ ! -e "$out" ] || die "$out bestaat al; kies een andere map of ruim hem op."
mkdir -p "$out"
out="$(cd "$out" && pwd)"

ensure_nuget_config
run "$DOTNET" build "$GAME_DIR/Gde.Game.csproj"
run "$GODOT" --headless --path "$GAME_DIR" --import

case "$preset" in
    "") pack="$out/gde" ;;
    macOS) pack="$out/GDE Groningen.app/Contents/Resources/gde" ;;
    Windows|Linux) pack="$out/gde" ;;
    *) die "onbekende preset: $preset" ;;
esac

if [ -z "$preset" ]; then
    run cp -R "$GAME_DIR" "$out/project"
    if [ "$DRY_RUN" != 1 ]; then
        cat > "$out/start.sh" <<'START'
#!/usr/bin/env bash
here="$(cd "$(dirname "$0")" && pwd)"
export GDE_PACKAGE="$here/gde"
exec "${GODOT:-/Applications/Godot_mono.app/Contents/MacOS/Godot}" --path "$here/project" "$@"
START
        chmod +x "$out/start.sh"
    fi
else
    case "$preset" in
        macOS) target="$out/GDE Groningen.app" ;;
        Windows) target="$out/GDE Groningen.exe" ;;
        Linux) target="$out/gde-groningen" ;;
    esac
    run "$GODOT" --headless --path "$GAME_DIR" --export-release "$preset" "$target"
    [ "$DRY_RUN" = 1 ] || [ -e "$target" ] || die "export mislukt; staan de export templates er?"
fi

run mkdir -p "$pack/data" "$pack/game/models" "$pack/game/data" "$pack/game/img"
run cp -R "$GODOT_DIR/data-src" "$GODOT_DIR/text" "$pack/"
# the version of the release, for the update notice; without it the game asks nothing
version="$(sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' "$REPO_DIR/desktop/package.json" | head -1)"
if [ "$DRY_RUN" = 1 ]; then echo "+ schrijf $pack/VERSION ($version)"; else printf '%s\n' "$version" > "$pack/VERSION"; fi
# -L: the data folders may be links
run cp -RL "$world" "$pack/data/world"
run cp -RL "$GODOT_DIR/data/$tiles" "$pack/data/$tiles"
if [ -f "$GODOT_DIR/data/interiors/shapes.bin" ]; then run cp -RL "$GODOT_DIR/data/interiors" "$pack/data/interiors"; fi
run cp -R "$REPO_DIR/game/audio" "$REPO_DIR/game/fonts" "$pack/game/"
run cp -R "$REPO_DIR/game/img/laad" "$pack/game/img/"
run cp -R "$REPO_DIR/game/models/mensen" "$REPO_DIR/game/models/dieren" "$pack/game/models/"
run cp "$REPO_DIR/game/sluizen.json" "$REPO_DIR/game/vaarnet.json" "$REPO_DIR/game/trainschedule.json" "$pack/game/"
# the parking bays: without it the game silently has no parking rules
run cp "$REPO_DIR/game/data/parkeren_groningen.json.gz" "$pack/game/data/"
# the fuel stations of the province: the terrain looks for them next to the world
run cp "$REPO_DIR/game/facilities.json" "$pack/data/"
# Everything the game reads at run time: some of it falls back to nothing without a word, so fail here.
if [ "$DRY_RUN" != 1 ]; then
    missing=0
    for need in VERSION data-src text data/world/index.json "data/$tiles/manifest.json" data/facilities.json \
        game/audio/sfx/manifest.json game/audio/voicelines/lines/manifest.json game/audio/gmusic/manifest.json \
        game/audio/police game/audio/npc game/fonts game/models/mensen game/models/dieren \
        game/sluizen.json game/vaarnet.json game/trainschedule.json game/data/parkeren_groningen.json.gz; do
        [ -e "$pack/$need" ] || { echo "Ontbreekt in het pakket: $need" >&2; missing=1; }
    done
    [ "$missing" = 0 ] || die "het pakket is niet compleet."
fi
echo "Pakket: $out"
