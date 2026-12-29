#!/usr/bin/env bash
# Holds the street rules of the C# baker against the JavaScript modules they replace, on a built world of the JavaScript
# game: both get the same rows of real tiles, the items must be equal without tolerance. Needs game/js, Node and dotnet;
# it goes when game/js goes.
# Usage: street_equivalence_test.sh <built world> [every=12]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
[ $# -ge 1 ] && [ -f "$1/index.json" ] || die "usage: street_equivalence_test.sh <built world> [every]"
world="$(cd "$1" && pwd)"
need_dotnet
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
command -v cygpath >/dev/null 2>&1 && work="$(cygpath -m "$work")"
cd "$GODOT_DIR"
node --max-old-space-size=8000 tools/Gde.Baker/street_detail_reference.mjs "$world" "$work/detail.jsonl" "${2:-12}"
"$DOTNET" run --project tools/Gde.Baker -c Release -- compare-street-detail "$work/detail.jsonl"
