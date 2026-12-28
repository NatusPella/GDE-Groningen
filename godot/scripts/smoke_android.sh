#!/usr/bin/env bash
# Smoke test of the Android APK in a booted emulator with root (a google_apis image), see godot-rook.yml.
# The player picks the data zips in the file chooser of the system; here they are pushed into the storage of the app.
# Usage: smoke_android.sh <apk> <directory with *-data-*.zip and *-android-audio.zip> <output directory>
set -euo pipefail

apk="${1:?apk}"
zips="${2:?zips}"
out="${3:?output directory}"
pkg=nl.natuspella.gde.groningen
mkdir -p "$out"
note() { echo "- $*" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"; }
logger=""
trap '[ -z "$logger" ] || kill "$logger" 2>/dev/null || true' EXIT

picture() { adb exec-out screencap -p > "$out/$1.png"; }
start_log() {
    [ -z "$logger" ] || kill "$logger" 2>/dev/null || true
    adb logcat -b all -c || true
    # threadtime: which thread said it
    adb logcat -v threadtime > "$out/$1.log" &
    logger=$!
    log="$out/$1.log"
}
# Godot reads engine and game arguments (after "--") from this extra of the intent; empty = as a player starts it
launch() {
    if [ -z "${1:-}" ]; then adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 > /dev/null
    else adb shell am start -n "$pkg/com.godot.game.GodotAppLauncher" --esa command_line_params "$1" > /dev/null; fi
}

# why the process ended (crash, exit of its own, low memory) and with what threads and how much memory
evidence() {
    local dir="$out/bewijs-$1"
    mkdir -p "$dir"
    echo "== exit-info (waarom het proces stopte)"
    adb shell dumpsys activity exit-info "$pkg" | tee "$dir/exit-info.txt" || true
    adb shell cat /proc/meminfo > "$dir/meminfo-toestel.txt" || true
    adb pull /data/tombstones "$dir/tombstones" > /dev/null 2>&1 || true
    for stone in "$dir"/tombstones/tombstone_??; do
        [ -f "$stone" ] || continue
        echo "== $stone"
        grep -a -E '^(signal|Abort|Cmdline|pid:|name:|backtrace)|^ +#[0-9]+' "$stone" | head -n 120 || true
    done
}

# fails when the app is gone or the log shows a crash
alive() {
    adb logcat -b crash -d > "$out/crash.log" || true
    if grep -q -E "$pkg|FORTIFY|Fatal signal" "$out/crash.log"; then cat "$out/crash.log"; echo "$1: het spel is gecrasht"; return 1; fi
    if grep -E ' godot +: .*(Unhandled [Ee]xception|System\.\w*Exception|SCRIPT ERROR)' "$log"; then
        echo "$1: fouten in het log"; return 1
    fi
    adb shell pidof "$pkg" > /dev/null || { tail -n 200 "$log"; echo "$1: het spel draait niet meer"; return 1; }
}

# one start of the game up to a new game. Usage: play <name> <command line parameters>
# Called in an "if", where errexit is off: every step that can fail says so.
play() {
    local name="$1" waited=0 step pid
    adb shell am force-stop "$pkg"
    start_log "$name"
    launch "$2"
    until grep -q 'ready after' "$log"; do
        [ "$waited" -lt 1800 ] || { picture "$name-2-laden"; tail -n 200 "$log"; echo "wereld niet geladen binnen 30 min"; return 1; }
        sleep 30
        waited=$((waited + 30))
        picture "$name-2-laden" || true
        pid="$(adb shell pidof "$pkg" | tr -d '\r' || true)"
        if [ -n "$pid" ]; then
            { echo "== $waited s"; adb shell dumpsys meminfo "$pkg" | grep -E 'TOTAL|Native Heap|Graphics|Unknown' || true; } >> "$out/$name-geheugen.txt"
            adb shell ps -T -p "$pid" -o TID,CMD > "$out/$name-threads.txt" || true
        fi
        alive "$name laden" || return 1
    done
    grep 'ready after' "$log"
    # did the game get the parameters, and which renderer does it use? Without them a second renderer proves nothing
    note "$name: $(grep -m1 -o -E '(Vulkan 1|OpenGL API).*' "$log" || echo 'renderer onbekend')"
    grep -m1 -E 'with parameters \[' "$log" || true
    sleep 60
    picture "$name-3-titelscherm" && alive "$name titelscherm" || return 1
    note "$name: titelscherm bereikt (laden: ca. $waited s op de emulator)"
    # Enter takes the yellow card of the title screen and the primary button of the screens after it
    for step in 4 5 6; do
        adb shell input keyevent 66
        sleep 60
        picture "$name-$step-na-enter" && alive "$name na Enter (stap $step)" || return 1
    done
    sleep 60
    picture "$name-7-spel" && alive "$name spel" || return 1
    note "$name: drie keer Enter zonder crash; of het nieuwe spel loopt, staat alleen in de beelden"
}

adb install -r "$apk"

# first start without data: unpacks base.zip from the APK and asks for the zips
start_log eerste-start
launch
sleep 90
picture 1-gegevens-kiezen
alive "eerste start"
note "eerste start zonder gegevens: blijft draaien"
adb shell am force-stop "$pkg"

files="/data/data/$pkg/files/gde"
adb shell mkdir -p "$files/game"
for zip in "$zips"/*-data-*.zip "$zips"/*-android-audio.zip; do
    work="$(mktemp -d "${RUNNER_TEMP:?}/unzip.XXXXXX")"
    unzip -q "$zip" -d "$work"
    rm "$zip"
    if [ -d "$work/gde/data" ]; then adb push "$work/gde/data" "$files/" > /dev/null; fi
    if [ -d "$work/gde/game/audio" ]; then adb push "$work/gde/game/audio" "$files/game/" > /dev/null; fi
    rm -rf "${work:?}"
done
# pushed as root: hand it to the app
uid="$(adb shell stat -c %u "/data/data/$pkg" | tr -d '\r')"
adb shell "chown -R $uid:$uid /data/data/$pkg/files && restorecon -R /data/data/$pkg/files"
adb shell test -f "$files/data/wereld/manifest.json"

# the lowest level: a runner renders on the processor, and frames of tens of seconds are not what a phone does
if play vulkan "--,--quality=Laag"; then exit 0; fi
evidence vulkan
echo "::warning::het spel stopte op de Vulkan-renderer van de emulator; nu met OpenGL"

# does it stop there too? then it is the game, else it is the Vulkan of the emulator or the Vulkan path of the game
if play opengl "--rendering-driver,opengl3,--rendering-method,gl_compatibility,--,--quality=Laag"; then
    note "**Vulkan op de emulator crasht, OpenGL (compatibiliteit) niet**"
else
    evidence opengl
    note "**het spel stopt op Vulkan en op OpenGL**"
fi
echo "::error::het spel stopte op de Vulkan-renderer (zie bewijs-vulkan)"
exit 1
