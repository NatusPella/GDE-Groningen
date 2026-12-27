#!/usr/bin/env bash
# Counts words, yellow buttons and percent signs per screen, without a window (--headless).
# Fails when a menu screen has more than 60 words or shows a percent sign.
# Usage: ui_words.sh   (GODOT, GDE_WORLD; build first)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[ -n "${GODOT:-}" ] || { echo "Zet GODOT naar het programmabestand." >&2; exit 2; }
game="$HERE/src/Gde.Game"
command -v cygpath >/dev/null 2>&1 && game="$(cygpath -m "$game")"
run() {
    local at=2 list="" item
    for item in "$@"; do
        list+="${item}@${at},"
        at=$((at + 1))
    done
    "$GODOT" --headless --path "$game" -- ${GDE_WORLD:+"--world=$GDE_WORLD"} --no-films --no-error-log ${extra:-} "--open=${list}quit@${at}" 2>&1 \
        | grep -E "^words |press:|SCRIPT ERROR|Exception" || true
}
screens=()
for part in nu kaart spelen/alles spelen/verhaal spelen/vervoer spelen/werk spelen/sport spelen/album bedrijven/tekoop \
    spullen/bij_je spullen/kleding spullen/garage samen/samen systeem/opslaan systeem/instellingen systeem/besturing systeem/over; do
    screens+=("menu:$part" "words:$part")
done
for sheet in clothes barber closet; do screens+=("sheet:$sheet" "words:sheet-$sheet"); done
for shop in garage super snack; do screens+=("counter:$shop" "words:counter-$shop"); done
screens+=("keep" "menu:systeem/opslaan" "words:opslaan-met-spel")
report="$(run "${screens[@]}"
    extra=--title run "words:titel" "press:Nieuw spel" "words:nieuw-spel")"
echo "$report"
# Known to be over and reported, not failed: lists that are reference (settings, controls, over) and the screens still to do
# (saved games with several saves, album, te koop, samen spelen, wardrobe). Taking a name off this list is progress.
echo "$report" | awk '
    /^words / { name = $2; match($0, /: [0-9]+ words/); words = substr($0, RSTART + 2, RLENGTH - 8) + 0
        match($0, /[0-9]+ percent/); percent = substr($0, RSTART, RLENGTH - 8) + 0
        if (words > 60 && name ~ /instellingen|besturing|over|opslaan|album|tekoop|samen|kleding|closet/) print "BEKEND: " name " " words " woorden"
        else if (words > 60 || percent > 0) { print "TE VEEL: " name " " words " woorden, " percent " procenttekens"; bad = 1 } }
    /SCRIPT ERROR|Exception/ { bad = 1 }
    END { exit bad }'
