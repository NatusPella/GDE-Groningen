#!/usr/bin/env bash
# Visual audit of a playthrough by the play bot (docs/GODOT-DOORLICHTING.md). Opens a game window at the top left.
# Usage: audit.sh [--dry-run] [--out=dir] [--minutes=n] [--parts=a,b] [--human] [game arguments]
#   --parts  what the bot does, in this order (all but multiplayer)
#   --human  no bot: play yourself; close the window to end. The review pack is made afterwards.
# Needs a built game (dotnet build), imported assets and the baked world (bake.sh, or GDE_WORLD).
# The game gets a user directory of its own inside the output directory: no saves or settings are touched.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/doorlichting"
minutes=20
human=0
parts=province,rooms,story,menus,jobs,activities,walk,drive,fuzz
extra=()
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --out=*) out="${arg#--out=}" ;;
        --minutes=*) minutes="${arg#--minutes=}" ;;
        --parts=*) parts="${arg#--parts=}" ;;
        --human) human=1 ;;
        *) extra+=("$arg") ;;
    esac
done
world="${GDE_WORLD:-$WORLD_DIR}"
if [ "$DRY_RUN" != 1 ]; then
    need_godot
    [ -f "$world/manifest.json" ] || die "geen gebakken wereld in $world (bake.sh, of zet GDE_WORLD)."
    mkdir -p "$out/user"
    out="$(cd "$out" && pwd)"
    # what an earlier recording left here would be mistaken for this one
    rm -f "$out/kept.jsonl" "$out"/blad-*.jpg "$out"/frames/*.jpg
fi
# Godot on Windows does not read the paths of Git Bash
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }

user="$(native "$out/user")"
game=("$GODOT" --path "$(native "$GAME_DIR")" --position 0,0 --resolution 1920x1080 --audio-driver Dummy --)
play=("--world=$(native "$world")" "--data=$(native "$world")" "--audit=$(native "$out")")
if [ "$human" = 0 ]; then
    play+=("--playbot=$(native "$out/bot")" "--playbot-seconds=$((minutes * 60))"
        "--playbot-parts=$parts"
        --playbot-steps=10 --playbot-trips=4 --playbot-fuzz=60)
fi

run_game() {
    if [ "$DRY_RUN" = 1 ]; then run "${game[@]}" "$@"; return 0; fi
    APPDATA="$user" XDG_DATA_HOME="$user" XDG_CONFIG_HOME="$user" "${game[@]}" "$@"
}

# the bot ends with 1 when it found a fault: the sheets are made all the same
run_game "${play[@]}" ${extra[@]+"${extra[@]}"} > "${out}/spel.log" 2>&1 || echo "Het spel eindigde met een fout, zie $out/spel.log."
run_game "--audit-sheets=$(native "$out")" > "$out/bladen.log" 2>&1
[ "$DRY_RUN" = 1 ] || echo "Verslag: $out/bevindingen.md, bladen: $out/controlelijst.md"
