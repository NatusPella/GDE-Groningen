#!/usr/bin/env bash
# Smoke test of the Android APK in a booted emulator with root (a google_apis image), see godot-rook.yml.
# The player picks the data zips in the file chooser of the system; here they are pushed into the storage of the app.
# Usage: smoke_android.sh <apk> <directory with *-data-*.zip and *-android-audio.zip> <output directory> vulkan|opengl
# The renderer is what the emulator offers (godot-rook.yml): without Vulkan the game falls back to OpenGL by itself.
# The APK takes no command line from an intent, so the game starts exactly as a player starts it.
set -euo pipefail

apk="${1:?apk}"
zips="${2:?zips}"
out="${3:?output directory}"
renderer="${4:?vulkan|opengl}"
pkg=nl.natuspella.gde.groningen
mkdir -p "$out"
note() { echo "- $*" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"; }
logger=""
trap '[ -z "$logger" ] || kill "$logger" 2>/dev/null || true' EXIT

# every call has a limit: several adb commands wait forever for a device that is gone
adb() { timeout -k 10 "${ADB_TIMEOUT:-60}" adb "$@"; }
device() { [ "$(adb get-state 2>/dev/null | tr -d '\r')" = device ]; }
picture() { adb exec-out screencap -p > "$out/$1.png"; }
start_log() {
    [ -z "$logger" ] || kill "$logger" 2>/dev/null || true
    adb logcat -b all -c || true
    # threadtime: which thread said it
    # not through the function, so that $! is the process to stop; the limit is that of the job
    timeout -k 10 5400 adb logcat -v threadtime > "$out/$1.log" &
    logger=$!
    log="$out/$1.log"
}
launch() { adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 > /dev/null; }

# why the process ended (crash, exit of its own, low memory) and with what threads and how much memory
evidence() {
    local dir="$out/bewijs-$1"
    mkdir -p "$dir"
    echo "== exit-info (waarom het proces stopte)"
    adb shell dumpsys activity exit-info "$pkg" | tee "$dir/exit-info.txt" || true
    adb shell cat /proc/meminfo > "$dir/meminfo-toestel.txt" || true
    ADB_TIMEOUT=120 adb pull /data/tombstones "$dir/tombstones" > /dev/null 2>&1 || true
    # the game writes its own errors there, unhandled .NET exceptions too; those do not reach logcat
    if adb pull "/data/data/$pkg/files/fouten.log" "$dir/fouten.log" > /dev/null 2>&1; then
        echo "== fouten.log"
        tail -n 80 "$dir/fouten.log"
    fi
    for stone in "$dir"/tombstones/tombstone_??; do
        [ -f "$stone" ] || continue
        echo "== $stone"
        grep -a -E '^(signal|Abort|Cmdline|pid:|name:|backtrace)|^ +#[0-9]+' "$stone" | head -n 120 || true
    done
}

# fails when the app is gone or the log shows a crash
alive() {
    device || { echo "$1: de emulator antwoordt niet meer; dit zegt niets over het spel"; return 1; }
    adb logcat -b crash -d > "$out/crash.log" || true
    if grep -q -E "$pkg|FORTIFY|Fatal signal" "$out/crash.log"; then cat "$out/crash.log"; echo "$1: het spel is gecrasht"; return 1; fi
    if grep -E ' godot +: .*(Unhandled [Ee]xception|System\.\w*Exception|SCRIPT ERROR|Program linking failed)' "$log"; then
        echo "$1: fouten in het log"; return 1
    fi
    adb shell pidof "$pkg" > /dev/null || { tail -n 200 "$log"; echo "$1: het spel draait niet meer"; return 1; }
}

# one start of the game up to a new game. Called in an "if", where errexit is off: every step that can fail says so.
play() {
    local name="$renderer" waited=0 step pid used since
    adb shell am force-stop "$pkg"
    start_log "$name"
    launch
    since=$SECONDS
    until grep -q 'ready after' "$log"; do
        [ "$waited" -lt 1800 ] || { picture "$name-2-laden"; tail -n 200 "$log"; echo "wereld niet geladen binnen 30 min"; return 1; }
        sleep 30
        waited=$((SECONDS - since))
        picture "$name-2-laden" || true
        pid="$(adb shell pidof "$pkg" | tr -d '\r' || true)"
        if [ -n "$pid" ]; then
            { echo "== $waited s"; adb shell cat /proc/meminfo | grep -E 'MemAvailable|SwapFree' || true; adb shell dumpsys meminfo "$pkg" | grep -E 'TOTAL|Native Heap|Graphics|Unknown' || true; } >> "$out/$name-geheugen.txt"
            adb shell ps -T -p "$pid" -o TID,CMD > "$out/$name-threads.txt" || true
        fi
        alive "$name laden" || return 1
    done
    grep 'ready after' "$log"
    used="$(grep -m1 -o -E '(Vulkan 1|OpenGL API).*' "$log" || echo 'renderer onbekend')"
    note "$name: $used"
    # a run that did not use the renderer it is named after proves nothing
    case "$name:$used" in vulkan:Vulkan* | opengl:OpenGL*) ;; *) echo "niet de renderer $name"; return 1 ;; esac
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

# Who called exit()? The log only shows the static destructors running on some thread. A second start with
# android_exit_trap.c preloaded writes the stack of that call. Evidence only: it never changes the verdict.
trace_exit() {
    local ndk="${ANDROID_NDK_HOME:-${ANDROID_NDK_LATEST_HOME:-}}" clang waited=0
    clang="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/x86_64-linux-android34-clang"
    [ -x "$clang" ] || { note "geen NDK-compiler op de runner"; return 0; }
    "$clang" -shared -fPIC -o "$RUNNER_TEMP/libexittrap.so" "$(dirname "$0")/android_exit_trap.c" -llog -ldl || return 0
    adb shell am force-stop "$pkg"
    # in the app's own directory, the one place it may load a library from; wrap.* is only read on a rooted image
    local lib="/data/data/$pkg/libexittrap.so" owner
    adb push "$RUNNER_TEMP/libexittrap.so" "$lib" > /dev/null || return 0
    owner="$(adb shell stat -c %u "/data/data/$pkg" | tr -d '\r')"
    adb shell "chown $owner:$owner $lib && chmod 755 $lib && restorecon $lib" || return 0
    adb shell setenforce 0
    adb shell setprop "wrap.$pkg" "LD_PRELOAD=$lib"
    start_log "$renderer-exit"
    launch
    # the tag, not the word: the file name is in the system log too
    until grep -q -E ' E exittrap|FORTIFY: pthread' "$log" || [ "$waited" -ge 600 ]; do
        sleep 15
        waited=$((waited + 15))
        [ -n "$(adb shell pidof "$pkg" | tr -d '\r' || true)" ] || break
    done
    sleep 10
    grep -a -E ' [IE] exittrap|FORTIFY: pthread' "$log" | tee "$out/$renderer-exit-stack.txt" || true
    grep -q ' I exittrap' "$out/$renderer-exit-stack.txt" || note "de vang is niet geladen"
    grep -q ' E exittrap' "$out/$renderer-exit-stack.txt" || note "de tweede start gaf geen aanroep van exit()"
}

ADB_TIMEOUT=600 adb install -r "$apk"

# first start without data: unpacks base.zip from the APK and asks for the zips
start_log eerste-start
launch
sleep 90
picture 1-gegevens-kiezen
alive "eerste start" || { evidence eerste-start; exit 1; }
note "eerste start zonder gegevens: blijft draaien"
adb shell am force-stop "$pkg"

files="/data/data/$pkg/files/gde"
adb shell mkdir -p "$files/game"
for zip in "$zips"/*-data-*.zip "$zips"/*-android-audio.zip; do
    work="$(mktemp -d "${RUNNER_TEMP:?}/unzip.XXXXXX")"
    unzip -q "$zip" -d "$work"
    rm "$zip"
    if [ -d "$work/gde/data" ]; then ADB_TIMEOUT=600 adb push "$work/gde/data" "$files/" > /dev/null; fi
    if [ -d "$work/gde/game/audio" ]; then ADB_TIMEOUT=600 adb push "$work/gde/game/audio" "$files/game/" > /dev/null; fi
    rm -rf "${work:?}"
done
# pushed as root: hand it to the app
uid="$(adb shell stat -c %u "/data/data/$pkg" | tr -d '\r')"
ADB_TIMEOUT=600 adb shell "chown -R $uid:$uid /data/data/$pkg/files && restorecon -R /data/data/$pkg/files"
adb shell test -f "$files/data/wereld/manifest.json"

if play; then exit 0; fi
# The software GPU of the emulator can hang: Android then reports it for its own system UI too and kills the game.
# That says nothing about the game, so one more try; a second hang fails.
if device && grep -q 'ANR in com.android.systemui' "$log" && grep -q 'Indicates GPU hang' "$log"; then
    echo "::warning::de GPU van de emulator liep vast ($renderer); een tweede poging"
    note "**$renderer**: de GPU van de emulator liep vast; een tweede poging"
    cp "$log" "$out/$renderer-eerste-poging.log" || true
    sleep 60
    if play; then exit 0; fi
fi
# the diagnosis step of godot-rook.yml looks for this, also when vulkan only warns
: > "$out/mislukt"
if ! device; then
    echo "::error::de emulator viel weg tijdens $renderer; zie de stap Diagnose bij mislukking"
    exit 1
fi
evidence "$renderer"
trace_exit || true
# the software Vulkan of the emulator only reports; OpenGL judges
if [ "$renderer" = vulkan ]; then
    echo "::warning::het spel haalde de rooktest niet op de software-Vulkan van de emulator; zie het oordeel van OpenGL"
    note "**vulkan**: niet gehaald (software-Vulkan, telt niet mee)"
    exit 0
fi
echo "::error::het spel haalde de rooktest niet op $renderer (emulator, zonder GPU)"
exit 1
