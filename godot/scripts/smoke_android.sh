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

picture() { adb exec-out screencap -p > "$out/$1.png"; }
start_log() {
    [ -z "$logger" ] || kill "$logger" 2>/dev/null || true
    adb logcat -b all -c || true
    # threadtime: which thread said it
    adb logcat -v threadtime > "$out/$1.log" &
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
    adb pull /data/tombstones "$dir/tombstones" > /dev/null 2>&1 || true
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
    adb logcat -b crash -d > "$out/crash.log" || true
    if grep -q -E "$pkg|FORTIFY|Fatal signal" "$out/crash.log"; then cat "$out/crash.log"; echo "$1: het spel is gecrasht"; return 1; fi
    if grep -E ' godot +: .*(Unhandled [Ee]xception|System\.\w*Exception|SCRIPT ERROR)' "$log"; then
        echo "$1: fouten in het log"; return 1
    fi
    adb shell pidof "$pkg" > /dev/null || { tail -n 200 "$log"; echo "$1: het spel draait niet meer"; return 1; }
}

# one start of the game up to a new game. Called in an "if", where errexit is off: every step that can fail says so.
play() {
    local name="$renderer" waited=0 step pid used
    adb shell am force-stop "$pkg"
    start_log "$name"
    launch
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

# Who called exit()? The log only shows the static destructors running on some thread. A second start under the NDK
# debugger stops at exit or at the crash and writes the stack. Evidence only: it never changes the verdict.
trace_exit() {
    local ndk="${ANDROID_NDK_LATEST_HOME:-${ANDROID_NDK_HOME:-}}" server pid
    local lldb="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/lldb.sh"
    server="$(find "$ndk/toolchains" -path '*x86_64*' -name lldb-server 2>/dev/null | head -n 1)"
    [ -x "$lldb" ] && [ -n "$server" ] || { note "geen NDK-debugger op de runner"; return 0; }
    adb shell am force-stop "$pkg"
    adb push "$server" /data/local/tmp/lldb-server > /dev/null && adb shell chmod 755 /data/local/tmp/lldb-server || return 0
    launch
    sleep 5
    pid="$(adb shell pidof "$pkg" | tr -d '\r' || true)"
    [ -n "$pid" ] || return 0
    # platform mode, so the debugger fetches the libraries of the device and finds exit and the frames in them
    adb shell "/data/local/tmp/lldb-server platform --listen '*:5039' --server" > "$out/$renderer-lldb-server.log" 2>&1 &
    sleep 5
    # the runtimes use these signals themselves; passing them on keeps the game running
    timeout 900 "$lldb" --batch \
        -o "platform select remote-android" \
        -o "platform connect connect://$(adb get-serialno | tr -d '\r'):5039" \
        -o "process attach --pid $pid" \
        -o "process handle -p true -s false -n false SIGSEGV SIGBUS SIGILL SIGFPE SIGPWR SIGXCPU SIGPIPE SIGQUIT SIG33" \
        -o "breakpoint set -n exit -n _exit -n abort" \
        -o "continue" -o "thread info" -o "bt" -o "image list" -o "thread backtrace all" -o "kill" \
        -k "bt" -k "thread backtrace all" -k "kill" > "$out/$renderer-exit-stack.txt" 2>&1 || true
    grep -m 30 -A 30 'stop reason = [^s]' "$out/$renderer-exit-stack.txt" | head -n 80 || true
}

adb install -r "$apk"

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
    if [ -d "$work/gde/data" ]; then adb push "$work/gde/data" "$files/" > /dev/null; fi
    if [ -d "$work/gde/game/audio" ]; then adb push "$work/gde/game/audio" "$files/game/" > /dev/null; fi
    rm -rf "${work:?}"
done
# pushed as root: hand it to the app
uid="$(adb shell stat -c %u "/data/data/$pkg" | tr -d '\r')"
adb shell "chown -R $uid:$uid /data/data/$pkg/files && restorecon -R /data/data/$pkg/files"
adb shell test -f "$files/data/wereld/manifest.json"

if play; then exit 0; fi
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
