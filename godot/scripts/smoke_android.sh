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
# on failure: why the process ended (crash, exit of its own, low memory), with what threads and how much memory
finish() {
    local status=$?
    if [ "$status" != 0 ]; then
        echo "== exit-info (waarom het proces stopte)"
        adb shell dumpsys activity exit-info "$pkg" | tee "$out/exit-info.txt" || true
        adb shell cat /proc/meminfo > "$out/meminfo-toestel.txt" || true
        adb pull /data/tombstones "$out/tombstones" > /dev/null 2>&1 || true
        for stone in "$out"/tombstones/tombstone_??; do
            [ -f "$stone" ] || continue
            echo "== $stone"
            grep -a -E '^(signal|Abort|Cmdline|pid:|name:|backtrace)|^ +#[0-9]+' "$stone" | head -n 120 || true
        done
    fi
    [ -z "$logger" ] || kill "$logger" 2>/dev/null || true
}
trap finish EXIT

picture() { adb exec-out screencap -p > "$out/$1.png"; }
start_log() {
    [ -z "$logger" ] || kill "$logger" 2>/dev/null || true
    adb logcat -b all -c || true
    adb logcat -v time > "$out/$1.log" &
    logger=$!
    log="$out/$1.log"
}
launch() { adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 > /dev/null; }

# fails when the app is gone or the log shows a crash
alive() {
    adb logcat -b crash -d > "$out/crash.log" || true
    if grep -q "$pkg" "$out/crash.log"; then cat "$out/crash.log"; echo "::error::$1: het spel is gecrasht"; return 1; fi
    if grep -E '/godot.*(Unhandled [Ee]xception|System\.\w*Exception|SCRIPT ERROR)' "$log"; then
        echo "::error::$1: fouten in het log"; return 1
    fi
    adb shell pidof "$pkg" > /dev/null || { tail -n 200 "$log"; echo "::error::$1: het spel draait niet meer"; return 1; }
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

start_log spel
launch
waited=0
until grep -q 'ready after' "$log"; do
    [ "$waited" -lt 1800 ] || { picture 2-laden; tail -n 200 "$log"; echo "::error::wereld niet geladen binnen 30 min"; exit 1; }
    sleep 30
    waited=$((waited + 30))
    picture 2-laden
    { echo "== $waited s"; adb shell dumpsys meminfo "$pkg" | grep -E 'TOTAL|Native Heap|Graphics|Unknown' || true; } >> "$out/meminfo.txt"
    alive laden
done
grep 'ready after' "$log"
sleep 60
picture 3-titelscherm
alive titelscherm
note "titelscherm bereikt (laden: ca. $waited s op de emulator)"

# Enter takes the yellow card of the title screen and the primary button of the screens after it
for step in 4 5 6; do
    adb shell input keyevent 66
    sleep 60
    picture "$step-na-enter"
    alive "na Enter (stap $step)"
done
sleep 60
picture 7-spel
alive spel
note "drie keer Enter zonder crash; of het nieuwe spel loopt, staat alleen in de beelden"
