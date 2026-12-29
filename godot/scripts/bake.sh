#!/usr/bin/env bash
# Bakes the world of the Godot game into data/wereld: always the whole province (ADR 0111).
# Usage: bake.sh [--dry-run] [--proefgebied=tile,tile] [built world of the JavaScript game]
# --proefgebied is for developers: only those tiles get pictures, by the same code into the same folder; the game
# says so in its log and package.sh refuses it.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

world=""
options=()
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --proefgebied=*) options=("--only=${arg#--proefgebied=}") ;;
        *) world="$arg" ;;
    esac
done
if [ -n "$world" ]; then
    [ -f "$world/index.json" ] || die "geen index.json in $world"
    world="$(cd "$world" && pwd)"
else
    world="$(find_world)" || die "geen gebouwde wereld gevonden; start play.sh of zet GDE_WORLD (zie godot/README.md)."
fi
command -v node >/dev/null 2>&1 || die "Node is nodig om de wereld te bakken."

need_dotnet
ensure_nuget_config
root="$(js_root)" || die "het JavaScript-spel voor de wereldbouw is niet klaar te zetten (godot/legacy-js.ref)."
if [ "$root" != "$REPO_DIR" ]; then
    # the exporters of the frozen copy run; a three.js cache that is already here is reused
    options+=("--game=$root/game")
    [ -n "${GDE_VENDOR_CACHE:-}" ] || [ ! -d "$REPO_DIR/desktop/vendor-cache" ] || export GDE_VENDOR_CACHE="$REPO_DIR/desktop/vendor-cache"
fi
cd "$GODOT_DIR"
# only an earlier bake (or nothing) is thrown away
if [ -d "$WORLD_DIR" ] && [ -n "$(ls -A "$WORLD_DIR")" ] && [ ! -f "$WORLD_DIR/index.json" ]; then
    die "$WORLD_DIR is geen eerdere bake; ruim hem zelf op."
fi
run rm -rf "$WORLD_DIR"
run "$DOTNET" run --project tools/Gde.Baker -c Release -- world "$world" "$WORLD_DIR"
run "$DOTNET" run --project tools/Gde.Baker -c Release -- "$WORLD_DIR" "$WORLD_DIR" "--js-world=$world" ${options[@]+"${options[@]}"}
run bash "$GODOT_DIR/scripts/bake_interiors.sh"
# remembered so play.sh notices when another world is chosen
[ "$DRY_RUN" = 1 ] || echo "$world" > "$WORLD_DIR/.source"
