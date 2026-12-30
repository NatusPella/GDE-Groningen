#!/usr/bin/env bash
# Holds the signs of the C# baker against those of the JavaScript script it replaced, on a built world of the JavaScript
# game. Needs game/js, Node, three.js (GDE_VENDOR_CACHE) and dotnet, and takes a while; it goes when game/js goes.
# Usage: signs_equivalence_test.sh <built world>
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
[ $# -eq 1 ] && [ -f "$1/index.json" ] || die "usage: signs_equivalence_test.sh <built world>"
world="$(cd "$1" && pwd)"
old=898e7d1e0 # the last commit with the sign rules in scenery_export.mjs
need_dotnet
work="$(mktemp -d)"
# beside the current script, for its relative imports
script="$GODOT_DIR/tools/Gde.Baker/scenery_export_reference_tmp.mjs"
street="$GODOT_DIR/tools/Gde.Baker/street_export_reference_tmp.mjs"
trap 'rm -rf "$work" "$script" "$street"' EXIT
git -C "$GODOT_DIR" show "$old:godot/tools/Gde.Baker/street_export.mjs" > "$street"
git -C "$GODOT_DIR" show "$old:godot/tools/Gde.Baker/scenery_export.mjs" | sed 's/street_export\.mjs/street_export_reference_tmp.mjs/' > "$script"
node --max-old-space-size=8000 "$script" "$world" "$work/script.json"
cd "$GODOT_DIR"
"$DOTNET" run --project tools/Gde.Baker -c Release -- world "$world" "$work/one"
"$DOTNET" run --project tools/Gde.Baker -c Release -- signs "$world" "$work/one" "$work/baker.json" --first-block-junctions --unthinned
"$DOTNET" run --project tools/Gde.Baker -c Release -- compare-signs "$work/script.json" "$work/baker.json" tools/Gde.Baker/signs-known-differences.txt
