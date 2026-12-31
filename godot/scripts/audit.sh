#!/usr/bin/env bash
# Visual audit of a playthrough by the play bot (docs/GODOT-DOORLICHTING.md). Opens a game window at the top left.
# Usage: audit.sh [--dry-run] [--out=dir] [--minutes=n] [--parts=a,b] [--human] [--release] [game arguments]
#   --release  measure hangs only, in an exported Release build (needs the export templates); no pictures or checks
#   --parts  what the bot does, in this order (all but multiplayer)
#   --human  no bot: play yourself; close the window to end. The review pack is made afterwards.
# Needs a built game (dotnet build), imported assets and the baked world (bake.sh, or GDE_WORLD).
# The game gets a user directory of its own inside the output directory: no saves or settings are touched.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/doorlichting"
minutes=20
human=0
release=0
parts=province,rooms,story,menus,jobs,activities,walk,drive,fuzz
extra=()
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --out=*) out="${arg#--out=}" ;;
        --minutes=*) minutes="${arg#--minutes=}" ;;
        --parts=*) parts="${arg#--parts=}" ;;
        --human) human=1 ;;
        --release) release=1 ;;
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

# A Release export of its own, with the feature that lets the audit run in it; the presets are put back at once.
# The data stays where it is: a folder of links as the package folder.
if [ "$release" = 1 ] && [ "$DRY_RUN" != 1 ]; then
    build="$out/release"
    rm -rf "$build/bin"
    mkdir -p "$build/bin" "$build/pack/game" "$GODOT_DIR/data"
    # game/ is a folder of its own, as in package.sh: the assets as links, the shared JSON data copied beside them
    for link in "data-src:$GODOT_DIR/data-src" "text:$GODOT_DIR/text" "data:$GODOT_DIR/data" "game/audio:$REPO_DIR/game/audio" \
        "game/fonts:$REPO_DIR/game/fonts" "game/img:$REPO_DIR/game/img" "game/models:$REPO_DIR/game/models"; do
        [ -e "$build/pack/${link%%:*}" ] && continue
        if [ "$GDE_OS" = windows ]; then
            powershell -NoProfile -Command "New-Item -ItemType Junction -Path '$(cygpath -w "$build/pack/${link%%:*}")' -Target '$(cygpath -w "${link#*:}")'" >/dev/null
        else ln -s "${link#*:}" "$build/pack/${link%%:*}"; fi
    done
    cp -R "$GODOT_DIR/data-src/shared/." "$build/pack/game/"
    cp "$GAME_DIR/export_presets.cfg" "$build/export_presets.cfg.was"
    # the links go again, whatever happens: clearing the report folder must never reach what they point at
    unlink_pack() {
        for name in data-src text data game/audio game/fonts game/img game/models; do
            [ -e "$build/pack/$name" ] || continue
            if [ "$GDE_OS" = windows ]; then cmd //c rmdir "$(cygpath -w "$build/pack/$name")"; else rm "$build/pack/$name"; fi
        done
    }
    trap 'cp "$build/export_presets.cfg.was" "$GAME_DIR/export_presets.cfg"; unlink_pack' EXIT
    case "$GDE_OS" in windows) preset=Windows; program="$build/bin/gde.exe" ;; macos) preset=macOS; program="$build/bin/gde.app" ;; *) preset=Linux; program="$build/bin/gde" ;; esac
    sed "s#^name=\"$preset\".*#&\ncustom_features=\"gdeaudit\"#" "$build/export_presets.cfg.was" > "$GAME_DIR/export_presets.cfg"
    export_release "$preset" "$(native "$program")" "$(native "$GAME_DIR")" > "$out/export.log" 2>&1
    cp "$build/export_presets.cfg.was" "$GAME_DIR/export_presets.cfg"
    [ -n "$(find "$build/bin" -name Gde.Game.dll -print -quit)" ] || die "export mislukt, zie $out/export.log."
    [ "$GDE_OS" != macos ] || program="$program/Contents/MacOS/GDE Groningen"
    export GDE_PACKAGE="$(native "$build/pack")"
    game=("$program" --position 0,0 --resolution 1920x1080 --audio-driver Dummy --)
    play+=("--audit-hitches")
fi

run_game() {
    if [ "$DRY_RUN" = 1 ]; then run "${game[@]}" "$@"; return 0; fi
    APPDATA="$user" XDG_DATA_HOME="$user" XDG_CONFIG_HOME="$user" "${game[@]}" "$@"
}

# the bot ends with 1 when it found a fault: the sheets are made all the same
run_game "${play[@]}" ${extra[@]+"${extra[@]}"} > "${out}/spel.log" 2>&1 || echo "Het spel eindigde met een fout, zie $out/spel.log."
if [ "$release" = 1 ]; then echo "Verslag: $out/bevindingen.md"; exit 0; fi
run_game "--audit-sheets=$(native "$out")" > "$out/bladen.log" 2>&1
[ "$DRY_RUN" = 1 ] || echo "Verslag: $out/bevindingen.md, bladen: $out/controlelijst.md"
