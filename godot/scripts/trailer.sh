#!/usr/bin/env bash
# Records a trailer from a shot list with Godot's Movie Maker mode, without HUD, and cuts the loading out of it.
# Usage: trailer.sh [--dry-run] [--plan=data-src/trailer/test.json] [--quality=ultra] [output directory]
# The film has the size of the project viewport (1920x1080); the window itself is kept small.
# Needs a built world and baked tiles (bake.sh), Node and a free screen. Nothing is uploaded; ffmpeg is not needed.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/trailer"
plan="$GODOT_DIR/data-src/trailer/test.json"
quality=ultra
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --plan=*) plan="${arg#*=}" ;;
        --quality=*) quality="${arg#*=}" ;;
        *) out="$arg" ;;
    esac
done

need_dotnet
need_godot
data="${GDE_DATA:-$WORLD_DIR}"
[ -f "$data/manifest.json" ] || die "geen gebakken wereld; draai eerst bake.sh."
[ -f "$plan" ] || die "geen opnamelijst: $plan"
fps="$(node -e 'console.log(require(require("path").resolve(process.argv[1])).fps || 30)' "$plan")"

ensure_nuget_config
run "$DOTNET" build -m:1 "$GAME_DIR/Gde.Game.csproj"
run "$GODOT" --headless --path "$GAME_DIR" --import
run mkdir -p "$out"
out="$(cd "$out" 2>/dev/null && pwd || echo "$out")"
# Godot on Windows does not read the paths of Git Bash
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }
rm -f "$out/report.json" "$out/raw.avi"
run "$GODOT" --path "$(native "$GAME_DIR")" --write-movie "$(native "$out/raw.avi")" --fixed-fps "$fps" --resolution 640x360 \
    --position 0,0 --audio-driver Dummy -- "--data=$(native "$data")" "--world=$(native "$data")" "--quality=$quality" --no-error-log \
    "--trailer=$(native "$plan")" "--trailer-report=$(native "$out/report.json")"
[ "$DRY_RUN" = 1 ] || [ -f "$out/report.json" ] || die "de opname is niet afgemaakt."
run node "$GODOT_DIR/tools/trailer/trim.mjs" "$(native "$out/raw.avi")" "$(native "$out/report.json")" "$(native "$out/trailer.avi")" "--stills=$(native "$out/stills")"
