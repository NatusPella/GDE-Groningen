#!/usr/bin/env bash
# Runs the tests. World tests run when a built world is found, otherwise they are skipped.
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
if world="$(find_world)"; then
    export GDE_WORLD="$world"
    echo "Wereld: $world"
elif [ -n "${GDE_WORLD:-}" ]; then
    exit 1
else
    echo "Geen gebouwde wereld: de wereldtests worden overgeslagen."
fi
cd "$GODOT_DIR"
run "$DOTNET" run --project tests/Gde.Tests -- "$filter"
