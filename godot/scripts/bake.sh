#!/usr/bin/env bash
# Bakes the city tiles for the Godot game from a built world.
# Usage: bake.sh [--dry-run] [world directory]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

world=""
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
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
run "$DOTNET" run --project tools/Gde.Baker -c Release -- "$world" "$CITY_DIR"
# remembered so play.sh notices when another world is chosen
[ "$DRY_RUN" = 1 ] || echo "$world" > "$CITY_DIR/.source"
