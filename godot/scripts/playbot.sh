#!/usr/bin/env bash
# The play bot: plays the real game by itself and writes a report in Dutch (Main.PlayBot.cs).
# Usage: playbot.sh [--dry-run] [--players=n] [--window] [--out=dir] [game arguments, e.g. --playbot-parts=walk,menus]
#   --players=n  n games in one session: a host and n-1 guests on this computer
#   --window     with a window and a picture at each finding (never on a PC somebody is using); else headless
# Needs a built game (dotnet build), imported assets and the baked world (bake.sh, or GDE_WORLD).
# Every game gets a user directory of its own inside the output directory: no saves or settings are touched.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

players=1
window=0
out="$GODOT_DIR/reports/speelbot"
extra=()
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --players=*) players="${arg#--players=}" ;;
        --window) window=1 ;;
        --out=*) out="${arg#--out=}" ;;
        *) extra+=("$arg") ;;
    esac
done

world="${GDE_WORLD:-$WORLD_DIR}"
if [ "$DRY_RUN" != 1 ]; then
    need_godot
    [ -f "$world/manifest.json" ] || die "geen gebakken wereld in $world (bake.sh, of zet GDE_WORLD)."
    mkdir -p "$out"
    out="$(cd "$out" && pwd)"
    rm -f "$out/code.txt"
fi
# Godot on Windows does not read the paths of Git Bash
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }

if [ "$window" = 1 ]; then
    screen=(--position 0,0 --resolution 1280x720)
    pictures=(--playbot-shots)
else
    screen=(--headless)
    pictures=()
fi

# $1 name, further arguments for this game
play() {
    local name="$1"
    shift
    local user
    user="$(native "$out/user-$name")"
    local command=("$GODOT" --path "$(native "$GAME_DIR")" "${screen[@]}" --audio-driver Dummy --
        "--world=$(native "$world")" "--data=$(native "$world")" "--playbot=$(native "$out")" "--playbot-name=$name"
        ${pictures[@]+"${pictures[@]}"} "$@" ${extra[@]+"${extra[@]}"})
    if [ "$DRY_RUN" = 1 ]; then run "${command[@]}"; return 0; fi
    mkdir -p "$out/user-$name"
    APPDATA="$user" XDG_DATA_HOME="$user" XDG_CONFIG_HOME="$user" HOME="$([ "$GDE_OS" = macos ] && echo "$user" || echo "$HOME")" \
        "${command[@]}" > "$out/$name.log" 2>&1
}

failed=0
if [ "$players" -le 1 ]; then
    play alleen || failed=1
else
    guests=$((players - 1))
    play gastheer --host --name=gastheer "--playbot-guests=$guests" "--playbot-code=$(native "$out/code.txt")" &
    pids=($!)
    if [ "$DRY_RUN" != 1 ]; then
        for _ in $(seq 1 240); do
            [ -f "$out/code.txt" ] && break
            sleep 1
        done
        [ -f "$out/code.txt" ] || { wait "${pids[0]}" || true; die "de gastheer gaf geen kamercode, zie $out/gastheer.log"; }
    fi
    for i in $(seq 1 "$guests"); do
        play "gast$i" "--join=$(cat "$out/code.txt" 2>/dev/null || echo CODE)" --address=127.0.0.1 "--name=gast$i" &
        pids+=($!)
    done
    for pid in "${pids[@]}"; do wait "$pid" || failed=1; done
fi
[ "$DRY_RUN" = 1 ] && exit 0
echo "Verslagen: $out"
ls "$out"/speelbot-*.md 2>/dev/null || die "geen verslag; zie de logbestanden in $out."
exit "$failed"
