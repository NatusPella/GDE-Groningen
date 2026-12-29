#!/usr/bin/env bash
# Baseline measurement (issue #1613): fps, hitches, load time, memory and the collector on the fixed route.
# Usage: measure.sh [--dry-run] [--seconds=n] [--runs=n] [output directory]
# Needs a built solution and the baked world. A figure only counts on a quiet machine: close other games,
# builds and browsers first; the script writes down how busy the machine was before each run.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/meting"
seconds=90
runs=3
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --seconds=*) seconds="${arg#--seconds=}" ;;
        --runs=*) runs="${arg#--runs=}" ;;
        *) out="$arg" ;;
    esac
done

need_godot
world="${GDE_BAKED:-$WORLD_DIR}"
[ -f "$world/manifest.json" ] || die "geen gebakken wereld; draai eerst bake.sh."
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }

run mkdir -p "$out"
out="$(cd "$out" 2>/dev/null && pwd || echo "$out")"
for n in $(seq 1 "$runs"); do
    if [ "$GDE_OS" = windows ] && command -v powershell >/dev/null 2>&1; then
        load="$(powershell -NoProfile -Command '(Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average' | tr -d '\r')"
    else
        load="$(uptime | sed 's/.*average[s]*: *//')"
    fi
    echo "run $n: load before $load" | tee "$out/run-$n.txt"
    if [ "$DRY_RUN" = 1 ]; then continue; fi
    "$GODOT" --path "$(native "$GAME_DIR")" --position 0,0 --resolution 1920x1080 --audio-driver Dummy -- \
        "--data=$(native "$world")" "--world=$(native "$world")" --no-error-log --quality=hoog --no-films \
        "--bench=$seconds" "--report=$(native "$out")/run-$n.json" >> "$out/run-$n.txt" 2>&1 || echo "run $n: Godot stopped with an error"
    grep -E "^ready|frame ms|gc ms|collections:|jit total" "$out/run-$n.txt" || true
done
