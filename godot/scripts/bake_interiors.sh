#!/usr/bin/env bash
# Bakes the interiors of the JavaScript game (all buildings, floors, flats and halls) into data/wereld/interiors.
# Needs Node and the vendored three.js of the desktop build (desktop/vendor-cache or GDE_VENDOR_CACHE).
# Usage: bake_interiors.sh [--dry-run] [built world of the JavaScript game]   (after the step "world" of the baker, see bake.sh)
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

command -v node >/dev/null 2>&1 || die "Node is nodig voor de interieurs."
run node "$GODOT_DIR/tools/interior-bake/bake.mjs" "--world=$WORLD_DIR" "--js-world=$world" "--out=$WORLD_DIR/interiors" \
    || die "interieurs niet gebakken (zet GDE_VENDOR_CACHE of draai cd desktop && npm run stage)."
