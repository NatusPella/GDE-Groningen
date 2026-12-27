#!/usr/bin/env bash
# Runs the tests. World tests run when the world is baked (bake.sh), otherwise they are skipped.
# Usage: test.sh [--dry-run] [name filter]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

filter=""
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        *) filter="$arg" ;;
    esac
done

need_dotnet
if [ -f "$WORLD_DIR/index.json" ]; then
    export GDE_WORLD="$WORLD_DIR"
    echo "Wereld: $WORLD_DIR"
else
    unset GDE_WORLD
    echo "Geen gebakken wereld (bake.sh): de wereldtests worden overgeslagen."
fi
cd "$GODOT_DIR"
run "$DOTNET" run --project tests/Gde.Tests -- "$filter"
