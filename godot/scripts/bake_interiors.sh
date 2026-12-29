#!/usr/bin/env bash
# Bakes the interiors (all buildings, floors, flats and halls) of the one world into data/wereld/interiors.
# Usage: bake_interiors.sh [--dry-run]   (after the step "world" of the baker, see bake.sh)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        *) die "onbekende optie: $arg" ;;
    esac
done

need_dotnet
cd "$GODOT_DIR"
run "$DOTNET" run --project tools/Gde.Baker -c Release -- interiors "$WORLD_DIR" "$WORLD_DIR/interiors" \
    || die "interieurs niet gebakken."
