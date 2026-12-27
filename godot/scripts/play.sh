#!/usr/bin/env bash
# Builds what is missing (world, baked city, C# code) and starts the game on macOS.
# Usage: play.sh [--dry-run] [--rebake] [game arguments, such as --demo]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

rebake=0
game_args=()
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --rebake) rebake=1 ;;
        *) game_args+=("$arg") ;;
    esac
done

need_dotnet
[ -x "$GODOT" ] || die "Godot (.NET) niet gevonden: $GODOT. Zet GODOT naar het programmabestand."

if ! world="$(find_world)"; then
    [ -z "${GDE_WORLD:-}" ] || exit 1
    command -v node >/dev/null 2>&1 || die "Node is nodig om de wereld te bouwen."
    echo "Geen gebouwde wereld gevonden; bouwen met desktop/build.mjs."
    run node "$REPO_DIR/desktop/build.mjs" \
        || die "de wereld bouwen is mislukt. Nodig: data/cache/province (scripts/world/extract_province.py) of GDE_PREBUILT_WORLD."
    world="$REPO_DIR/desktop/build/game/world"
fi
echo "Wereld: $world"

baked="$CITY_DIR"
[ -f "$world/index-provincie.json" ] && baked="$PROVINCE_DIR"
manifest="$baked/manifest.json"
if [ "$rebake" = 1 ] || [ ! -f "$manifest" ] || [ "$world/index.json" -nt "$manifest" ] \
    || { [ -f "$baked/.source" ] && [ "$(cat "$baked/.source")" != "$world" ]; } \
    || [ -n "$(find "$GODOT_DIR/tools/Gde.Baker" -name '*.cs' -not -path '*/obj/*' -not -path '*/bin/*' -newer "$manifest" -print -quit)" ]; then
    # in a dry run the world may not be built yet, so bake.sh is only shown
    if [ "$DRY_RUN" = 1 ]; then run bash "$GODOT_DIR/scripts/bake.sh" "$world"
    else bash "$GODOT_DIR/scripts/bake.sh" "$world"; fi
elif [ ! -f "$GODOT_DIR/data/interiors/shapes.bin" ] || [ "$world/index.json" -nt "$GODOT_DIR/data/interiors/shapes.bin" ]; then
    run bash "$GODOT_DIR/scripts/bake_interiors.sh" "$world"
fi

ensure_nuget_config
run "$DOTNET" build "$GAME_DIR/Gde.Game.csproj"
run "$GODOT" --headless --path "$GAME_DIR" --import
# ${array[@]+...}: macOS bash 3.2 treats an empty array as unset under set -u
run "$GODOT" --path "$GAME_DIR" -- "--world=$world" ${game_args[@]+"${game_args[@]}"}
