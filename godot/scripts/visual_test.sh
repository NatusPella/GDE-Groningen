#!/usr/bin/env bash
# Plays the built game at a few places, saves screenshots and fails on an error in the log or an empty picture.
# Usage: visual_test.sh [--dry-run] [output directory]
# Needs a built world and baked tiles (bake.sh) and a free screen: run it when no other Godot is open.
# It does not judge how things look; look at the pictures it leaves behind.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/visual"
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        *) out="$arg" ;;
    esac
done

need_dotnet
need_godot
world="$WORLD_DIR"
[ -f "$world/manifest.json" ] || die "geen gebakken wereld; draai eerst bake.sh."
# Git Bash has no pgrep: there the check is left to you
[ "$DRY_RUN" = 1 ] || ! command -v pgrep >/dev/null 2>&1 || ! pgrep -i godot >/dev/null || die "er draait al een Godot; wacht tot die klaar is."

ensure_nuget_config
run "$DOTNET" build "$GAME_DIR/Gde.Game.csproj"
run "$GODOT" --headless --path "$GAME_DIR" --import
run mkdir -p "$out"

failed=0
# name|game arguments; every view takes its picture after twelve seconds
views=(
    "start|--demo --no-films"
    "grote-markt|--at=190,30 --no-films --hud"
    "museum|--at=66,800 --no-films --hud"
    "nacht|--at=190,30 --hour=23 --no-films"
    "montage|--demo"
)
for view in "${views[@]}"; do
    name="${view%%|*}"
    read -r -a extra <<< "${view#*|}"
    dir="$out/$name"
    if [ "$DRY_RUN" = 1 ]; then
        run "$GODOT" --path "$GAME_DIR" --audio-driver Dummy -- "--world=$world" --no-error-log "--shots=$dir" --shot-at=12 "${extra[@]}"
        continue
    fi
    mkdir -p "$dir"
    rm -f "$dir/shot-0.png"
    "$GODOT" --path "$GAME_DIR" --audio-driver Dummy -- "--world=$world" --no-error-log "--shots=$dir" --shot-at=12 "${extra[@]}" > "$dir/log.txt" 2>&1 || true
    # a picture of one colour compresses to a few kilobytes
    if [ ! -f "$dir/shot-0.png" ] || [ "$(wc -c < "$dir/shot-0.png")" -lt 60000 ]; then
        echo "$name: geen of een lege opname"; failed=1
    elif grep -qE '^(SCRIPT )?ERROR:|Unhandled exception' "$dir/log.txt"; then
        echo "$name: fout in het log ($dir/log.txt)"; failed=1
    else
        echo "$name: goed ($dir/shot-0.png)"
    fi
done
[ "$failed" = 0 ] || die "de beeldtest is niet geslaagd."
