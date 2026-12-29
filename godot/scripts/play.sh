#!/usr/bin/env bash
# Builds what is missing (world, bake, C# code) and starts the game (macOS, Linux, Windows with Git Bash).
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
need_godot

manifest="$WORLD_DIR/manifest.json"
world="$(find_world)" || world=""
if [ -z "$world" ] && { [ "$rebake" = 1 ] || [ ! -f "$manifest" ]; }; then
    [ -z "${GDE_WORLD:-}" ] || exit 1
    command -v node >/dev/null 2>&1 || die "Node is nodig om de wereld te bouwen."
    echo "Geen gebouwde wereld gevonden; bouwen met desktop/build.mjs."
    root="$(js_root)" || die "het JavaScript-spel voor de wereldbouw is niet klaar te zetten (godot/legacy-js.ref)."
    run node "$root/desktop/build.mjs" \
        || die "de wereld bouwen is mislukt. Nodig: data/cache/province (scripts/world/extract_province.py) of GDE_PREBUILT_WORLD."
    world="$root/desktop/build/game/world"
fi

if [ -n "$world" ]; then
    echo "Wereld: $world"
    if [ "$rebake" = 1 ] || [ ! -f "$manifest" ] || [ ! -f "$WORLD_DIR/interiors/shapes.bin" ] || [ "$world/index.json" -nt "$manifest" ] \
        || { [ -f "$WORLD_DIR/.source" ] && [ "$(cat "$WORLD_DIR/.source")" != "$world" ]; } \
        || [ -n "$(find "$GODOT_DIR/tools/Gde.Baker" \( -name '*.cs' -o -name '*.mjs' \) -not -path '*/obj/*' -not -path '*/bin/*' -newer "$manifest" -print -quit)" ]; then
        # in a dry run the world may not be built yet, so bake.sh is only shown
        if [ "$DRY_RUN" = 1 ]; then run bash "$GODOT_DIR/scripts/bake.sh" "$world"
        else bash "$GODOT_DIR/scripts/bake.sh" "$world"; fi
    fi
fi

ensure_nuget_config
run "$DOTNET" build "$GAME_DIR/Gde.Game.csproj"
run "$GODOT" --headless --path "$GAME_DIR" --import
# ${array[@]+...}: macOS bash 3.2 treats an empty array as unset under set -u
run "$GODOT" --path "$GAME_DIR" -- ${game_args[@]+"${game_args[@]}"}
