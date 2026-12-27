#!/usr/bin/env bash
# Bakes the tiles for the Godot game from a built world: the whole province when the world has one, else the city.
# Usage: bake.sh [--dry-run] [--city] [world directory]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

world=""
city=0
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --city) city=1 ;;
        *) world="$arg" ;;
    esac
done
if [ -n "$world" ]; then
    [ -f "$world/index.json" ] || die "geen index.json in $world"
    world="$(cd "$world" && pwd)"
else
    world="$(find_world)" || die "geen gebouwde wereld gevonden; start play.sh of zet GDE_WORLD (zie godot/README.md)."
fi

need_dotnet
ensure_nuget_config
cd "$GODOT_DIR"
output="$CITY_DIR"
options=()
if [ "$city" = 0 ] && [ -f "$world/index-provincie.json" ]; then
    output="$PROVINCE_DIR"
    options=(--province)
fi
run "$DOTNET" run --project tools/Gde.Baker -c Release -- "$world" "$output" ${options[@]+"${options[@]}"}
run bash "$GODOT_DIR/scripts/bake_interiors.sh" "$world"
# remembered so play.sh notices when another world is chosen
[ "$DRY_RUN" = 1 ] || echo "$world" > "$output/.source"
