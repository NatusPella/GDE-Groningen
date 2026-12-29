#!/usr/bin/env bash
# Image regression on fixed camera points (issue #1301): plays the built game past every point of
# regressie/camerapunten.json and compares each picture with the small baseline in regressie/beelden.
# Moving things (people, the big wheel) differ with the moment of the picture, so every run shoots all points
# and --only only narrows what is compared or written.
# Usage: image_regression.sh [--update] [--only=a,b] [output directory]
# Needs a built solution and the baked world (bake.sh); --update writes the baseline, only after looking at the pictures.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/beeldregressie"
update=0
only=""
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --update) update=1 ;;
        --only=*) only="${arg#--only=}" ;;
        *) out="$arg" ;;
    esac
done

need_dotnet
need_godot
command -v node >/dev/null 2>&1 || die "node niet gevonden."
world="${GDE_BAKED:-$WORLD_DIR}"
[ -f "$world/manifest.json" ] || die "geen gebakken wereld; draai eerst bake.sh."

# Godot and Node on Windows do not read the paths of Git Bash
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }

run mkdir -p "$out"
out="$(cd "$out" 2>/dev/null && pwd || echo "$out")"
points="$GODOT_DIR/regressie/camerapunten.json"
baseline="$GODOT_DIR/regressie/beelden"
run rm -f "$out"/*.png
run "$GODOT" --path "$(native "$GAME_DIR")" --position 0,0 --resolution 1600x900 --audio-driver Dummy -- \
    "--data=$(native "$world")" "--world=$(native "$world")" --no-error-log --quality=hoog --no-films --hud --stand --no-outdoor \
    "--points=$(native "$points")" "--shots=$(native "$out")" --shot-size=384x216 > "$out/godot.log" 2>&1 || true
[ "$DRY_RUN" = 1 ] || ! grep -m5 -A3 "^ERROR: System\|SCRIPT ERROR\|^inside: \|^halls: " "$out/godot.log" || die "fout tijdens het spelen, zie $out/godot.log"

compare="$(native "$REPO_DIR")/scripts/beeld/vergelijk.mjs"
ids=()
[ -n "$only" ] && ids=("--scenes=$only")
if [ "$update" = 1 ]; then
    run node "$compare" "--nieuw=$(native "$out")" "--ref=$(native "$baseline")" --ververs ${ids[@]+"${ids[@]}"}
else
    run node "$compare" "--nieuw=$(native "$out")" "--ref=$(native "$baseline")" --streng ${ids[@]+"${ids[@]}"}
fi
