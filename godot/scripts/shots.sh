#!/usr/bin/env bash
# Takes one picture per scene of the built game and writes an index.html next to them. Meant for a Linux runner
# under xvfb (.github/workflows/godot-beelden.yml): it opens a game window, so never run it on the owner's PC.
# Needs the built game, imported assets, the baked world (bake.sh).
# Usage: shots.sh [--dry-run] [--list] [--scenes=name,prefix*] [output directory]
# GDE_RENDERER: vulkan (default, falls back to opengl3 when the first scene gives no picture) or opengl3.
# It does not judge how things look: it fails only when no scene at all gave a picture.
# The scenes use only flags the game has had from the start (--at, --open=screen@seconds, --hud), so a branch with
# half-done test flags costs a scene a remark, not the run. Whether --open really opened its screen shows in the picture.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

# name|seconds after loading|game arguments
SCENES=(
    "titel|8|--title"
    "lopen-grote-markt|10|--at=190,30 --no-films --hud"
    "lopen-museum|10|--at=66,800 --no-films --hud"
    "rijden|5|--demo --no-films --hud"
    "nacht|10|--at=190,30 --hour=23 --no-films --hud"
    "kaart|12|--at=190,30 --no-films --hud --open=map@7"
    "menu-nu|12|--at=190,30 --no-films --hud --open=menu:nu@7"
    "menu-kaart|12|--at=190,30 --no-films --hud --open=menu:kaart@7"
    "menu-spelen|12|--at=190,30 --no-films --hud --open=menu:spelen@7"
    "menu-bedrijven|12|--at=190,30 --no-films --hud --open=menu:bedrijven@7"
    "menu-spullen|12|--at=190,30 --no-films --hud --open=menu:spullen@7"
    "menu-samen|12|--at=190,30 --no-films --hud --open=menu:samen@7"
    "menu-systeem|12|--at=190,30 --no-films --hud --open=menu:systeem/instellingen@7"
    "dorp-garnwerd|12|--at=-4903,-9437 --no-films --hud"
    "dorp-niehove|12|--at=-13285,-7755 --no-films --hud"
    "veld|12|--at=-9652,-2189 --no-films --hud"
    "water|12|--at=154,6546 --no-films --hud"
    "lucht|12|--at=190,30 --cam=190,30,6,200,-30 --day=6 --hour=13 --weather=helder --no-films --sky-check"
)

out="$GODOT_DIR/reports/shots"
wanted=""
list=0
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --list) list=1 ;;
        --scenes=*) wanted="${arg#--scenes=}" ;;
        *) out="$arg" ;;
    esac
done

selected=()
if [ -z "$wanted" ] || [ "$wanted" = alles ]; then
    selected=("${SCENES[@]}")
else
    IFS=',' read -r -a patterns <<< "$wanted"
    for pattern in "${patterns[@]}"; do
        found=0
        for scene in "${SCENES[@]}"; do
            # shellcheck disable=SC2053 # the pattern may hold a *
            if [[ "${scene%%|*}" == $pattern ]]; then selected+=("$scene"); found=1; fi
        done
        [ "$found" = 1 ] || die "onbekende scene: $pattern (zie shots.sh --list)"
    done
fi
if [ "$list" = 1 ]; then
    for scene in "${selected[@]}"; do echo "${scene%%|*}"; done
    exit 0
fi

world="$WORLD_DIR"
if [ "$DRY_RUN" != 1 ]; then
    command -v "$GODOT" >/dev/null 2>&1 || die "Godot (.NET) niet gevonden: $GODOT."
    [ -f "$WORLD_DIR/manifest.json" ] || die "geen gebakken tegels; draai eerst bake.sh."
    mkdir -p "$out"
fi

# $1 log, $2 game arguments; fails when the game says it stood somewhere else than --at asked
at_applied() {
    [[ " $2 " =~ \ --at=(-?[0-9]+),(-?[0-9]+)\  ]] || return 0
    local x="${BASH_REMATCH[1]}" y="${BASH_REMATCH[2]}" dx dy
    [[ "$(grep -m1 '^shot 0 at ' "$1" || true)" =~ :\ (-?[0-9]+),(-?[0-9]+)\ h ]] || return 1
    dx=$((BASH_REMATCH[1] - x)); dy=$((BASH_REMATCH[2] - y))
    [ "${dx#-}" -le 30 ] && [ "${dy#-}" -le 30 ]
}

renderer="${GDE_RENDERER:-vulkan}"
timeout_seconds="${GDE_SHOT_TIMEOUT:-420}"
results=()
good=0

# $1 name, $2 seconds, $3 game arguments; succeeds when there is a picture
shoot() {
    local name="$1" seconds="$2" dir="$out/$1" extra=() driver=(--rendering-driver vulkan)
    read -r -a extra <<< "$3"
    [ "$renderer" = opengl3 ] && driver=(--rendering-driver opengl3 --rendering-method gl_compatibility)
    local command=("$GODOT" --path "$GAME_DIR" "${driver[@]}" --audio-driver Dummy --resolution 1920x1080 --
        "--world=$world" --no-error-log "--shots=$dir" "--shot-at=$seconds" "${extra[@]}")
    if [ "$DRY_RUN" = 1 ]; then run "${command[@]}"; return 0; fi
    mkdir -p "$dir"
    local code=0
    timeout "$timeout_seconds" "${command[@]}" > "$out/$name.log" 2>&1 || code=$?
    if [ -f "$dir/shot-0.png" ]; then mv "$dir/shot-0.png" "$out/$name.png"; fi
    rmdir "$dir" 2>/dev/null || true
    echo "$code" > "$out/$name.code"
    [ -f "$out/$name.png" ]
}

first=1
for scene in "${selected[@]}"; do
    IFS='|' read -r name seconds args <<< "$scene"
    started=$SECONDS
    if ! shoot "$name" "$seconds" "$args" && [ "$first" = 1 ] && [ "$renderer" = vulkan ]; then
        echo "Geen beeld met Vulkan; opnieuw en verder met opengl3 (compatibility)."
        [ "$DRY_RUN" = 1 ] || cp "$out/$name.log" "$out/$name.vulkan.log"
        renderer=opengl3
        shoot "$name" "$seconds" "$args" || true
    fi
    first=0
    [ "$DRY_RUN" = 1 ] && continue

    status="goed"
    if [ ! -f "$out/$name.png" ]; then
        status="geen beeld (afsluitcode $(cat "$out/$name.code"))"
    else
        good=$((good + 1))
        # a picture of one colour compresses to a few kilobytes
        if [ "$(wc -c < "$out/$name.png")" -lt 60000 ]; then status="verdacht leeg beeld"
        elif grep -qE '^(SCRIPT )?ERROR:|Unhandled exception' "$out/$name.log"; then status="beeld, maar fout in het log"
        elif ! at_applied "$out/$name.log" "$args"; then status="beeld, maar niet op de gevraagde plek (--at)"
        fi
    fi
    rm -f "$out/$name.code"
    echo "$name: $status ($((SECONDS - started)) s)"
    results+=("$name|$status|$((SECONDS - started))|$args")
done
# the OpenGL fallback of older phones once drew a black sky: a clear noon sky drawn with it has to be light
dark_sky=""
for scene in "${selected[@]}"; do
    [ "${scene%%|*}" = lucht ] || continue
    IFS='|' read -r name seconds args <<< "$scene"
    renderer=opengl3
    shoot lucht-opengl "$seconds" "$args" || true
    [ "$DRY_RUN" = 1 ] && continue
    sky="$(sed -n 's/^sky brightness \([0-9.]*\).*/\1/p' "$out/lucht-opengl.log" | tail -1)"
    status="goed, lucht $sky"
    if ! awk -v s="${sky:-0}" 'BEGIN { exit !(s >= 0.3) }'; then
        status="donkere of ontbrekende lucht (${sky:-niet gemeten})"
        dark_sky="$status"
    fi
    echo "lucht-opengl: $status"
    results+=("lucht-opengl|$status|0|$args")
    rm -f "$out/lucht-opengl.code"
done
[ "$DRY_RUN" = 1 ] && exit 0

{
    echo '<!doctype html><html lang="nl"><meta charset="utf-8"><title>Godot-beelden</title>'
    echo '<style>body{font-family:sans-serif;background:#222;color:#eee}img{max-width:960px;width:100%}a{color:#9cf}</style>'
    echo "<h1>Godot-beelden</h1><p>Software-rendering ($renderer), ${GDE_SHOTS_SOURCE:-wereld onbekend}. Voor wat er staat, niet voor pixelvergelijking of snelheid.</p>"
    for result in "${results[@]}"; do
        IFS='|' read -r name status seconds args <<< "$result"
        echo "<h2>$name</h2><p>$status, ${seconds} s, <code>$args</code>, <a href=\"$name.log\">log</a></p>"
        [ -f "$out/$name.png" ] && echo "<a href=\"$name.png\"><img src=\"$name.png\" alt=\"$name\"></a>"
    done
    echo '</html>'
} > "$out/index.html"
printf '%s\n' "${results[@]}" > "$out/uitslag.txt"
# the release gate only takes pictures of the commit it judges
git -C "$REPO_DIR" rev-parse HEAD > "$out/commit.txt"
echo "$good van ${#selected[@]} scenes met beeld: $out/index.html"
[ "$good" -gt 0 ] || die "geen enkele scene gaf een beeld."
[ -z "$dark_sky" ] || die "OpenGL: $dark_sky."
