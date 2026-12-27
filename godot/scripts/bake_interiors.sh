#!/usr/bin/env bash
# Bakes the interiors of the JavaScript game (all buildings, floors, flats and halls) into data/interiors.
# Needs Node and the vendored three.js of the desktop build (desktop/vendor-cache or GDE_VENDOR_CACHE).
# Usage: bake_interiors.sh [--dry-run] [world directory]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

world=""
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        *) world="$arg" ;;
    esac
done
[ -n "$world" ] || world="$(find_world)" || die "geen gebouwde wereld; zet GDE_WORLD."

# without them the game plans simpler rooms of its own
if ! command -v node >/dev/null 2>&1; then
    echo "Waarschuwing: geen Node, interieurs niet gebakken." >&2
    exit 0
fi
if ! run node "$GODOT_DIR/tools/interior-bake/bake.mjs" "--world=$world" "--out=$GODOT_DIR/data/interiors"; then
    echo "Waarschuwing: interieurs niet gebakken (zet GDE_VENDOR_CACHE of draai cd desktop && npm run stage)." >&2
    rm -f "$GODOT_DIR/data/interiors/shapes.bin"
fi
