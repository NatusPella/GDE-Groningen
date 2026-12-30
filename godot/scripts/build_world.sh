#!/usr/bin/env bash
# Builds the world bake.sh reads into data/bron: the city, the province, and the ground colour, paving and fences
# (godot/tools/Gde.WorldBuilder and the baker, ADR 0119). No Node and no JavaScript.
# Usage: build_world.sh [--dry-run] [--out=folder]
# Needs data/cache/province (scripts/world/extract_province.py); uses data/world/ahn (relief), data/cache/bgt and
# data/cache/luchtfoto when they are there.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$SOURCE_DIR"
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --out=*) out="${arg#--out=}" ;;
        *) die "onbekende optie: $arg" ;;
    esac
done

need_dotnet
ensure_nuget_config
cd "$REPO_DIR"
options=()
[ ! -f "$REPO_DIR/data/world/ahn/index.json" ] || options+=(--terrain)
run "$DOTNET" run --project "$GODOT_DIR/tools/Gde.WorldBuilder" -c Release -- build-world --root "$REPO_DIR" --out "$out" ${options[@]+"${options[@]}"} \
    || die "de wereld bouwen is mislukt. Nodig: data/cache/province (scripts/world/extract_province.py)."
run "$DOTNET" run --project "$GODOT_DIR/tools/Gde.Baker" -c Release -- ground "$out" || die "de grondkleur bakken is mislukt."
