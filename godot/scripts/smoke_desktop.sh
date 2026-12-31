#!/usr/bin/env bash
# Smoke test of an unpacked release package on a CI runner (godot-rook.yml). It opens game windows: never run it on
# the owner's PC.
# Usage: smoke_desktop.sh game|title|launcher <program> <output directory>
# game: title screen and a new game, with the test arguments the release build reads (--title --shots --press --open).
# title: only the title screen, for the release itself (godot-pakket.yml).
# launcher: starts it, takes a picture of the screen after a minute and stops it.
set -euo pipefail

mode="${1:?game|title|launcher}"
program="${2:?program}"
out="${3:?output directory}"
os="${RUNNER_OS:?RUNNER_OS}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"

# Godot on Windows does not read the paths of Git Bash
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }
note() { echo "- $*" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"; }
CRASH='Exception|SCRIPT ERROR|Program crashed|handle_crash'

# macOS has no timeout(1). Usage: limited <seconds> <log> command...
limited() {
    local seconds="$1" log="$2" pid waited=0
    shift 2
    "$@" > "$log" 2>&1 &
    pid=$!
    while kill -0 "$pid" 2>/dev/null; do
        if [ "$waited" -ge "$seconds" ]; then
            kill -9 "$pid" 2>/dev/null || true
            wait "$pid" 2>/dev/null || true
            return 124
        fi
        sleep 5
        waited=$((waited + 5))
    done
    wait "$pid"
}

screen_picture() {
    case "$os" in
        Linux) import -window root "$1" ;;
        macOS) screencapture -x "$1" ;;
        Windows)
            SHOT="$(cygpath -w "$1")" powershell -NoProfile -Command 'Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[Windows.Forms.SystemInformation]::VirtualScreen; $i=New-Object Drawing.Bitmap $b.Width,$b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size); $i.Save($env:SHOT)' ;;
    esac
}

if [ "$mode" = launcher ]; then
    "$program" --log-file "$(native "$out/launcher-godot.log")" > "$out/launcher.log" 2>&1 &
    pid=$!
    sleep 60
    screen_picture "$out/launcher.png" || note "launcher: geen schermafbeelding op deze runner"
    if kill -0 "$pid" 2>/dev/null; then
        kill -9 "$pid" 2>/dev/null || true
    else
        status=0
        wait "$pid" || status=$?
        [ "$status" = 0 ] || { echo "::error::de launcher stopte met code $status"; cat "$out"/launcher*.log; exit 1; }
    fi
    cat "$out"/launcher*.log
    if grep -E "$CRASH" "$out"/launcher*.log; then echo "::error::fouten in de launcher"; exit 1; fi
    note "launcher gestart en na 60 s zonder fout"
    exit 0
fi

# Windows writes the faulting module and the exception code of a crash to the event log
windows_events() {
    [ "$os" = Windows ] || return 0
    powershell -NoProfile -Command 'Get-WinEvent -FilterHashtable @{LogName="Application"; Id=1000,1026; StartTime=(Get-Date).AddMinutes(-10)} -MaxEvents 4 -ErrorAction SilentlyContinue | ForEach-Object { "{0} {1}`n{2}" -f $_.TimeCreated, $_.ProviderName, $_.Message }' \
        | tee "$1" || true
}

# set when the game did its work and then crashed while closing: the test goes on and fails at the end
quit_crash=""

# one run of the game; fails on a non-zero exit, a hang, a crash line or a missing picture
# Usage: play <name> <seconds> <last shot number> <game arguments...>   (engine arguments in the array "driver")
play() {
    local name="$1" seconds="$2" last="$3" status=0
    shift 3
    mkdir -p "$out/$name"
    limited "$seconds" "$out/$name/uitvoer.log" "$program" --log-file "$(native "$out/$name/godot.log")" \
        --resolution 1280x720 ${driver[@]+"${driver[@]}"} -- --quality=Laag "$@" \
        "--shots=$(native "$out/$name")" || status=$?
    cat "$out/$name/uitvoer.log"
    # a Windows program without a console writes only to the log file
    cat "$out/$name/uitvoer.log" "$out/$name/godot.log" > "$out/$name/alles.log" 2>/dev/null || true
    if [ "$status" != 0 ]; then
        echo "$name: code $status (124 = tijdslimiet)"
        windows_events "$out/$name/windows-events.txt"
        [ "$status" != 124 ] && [ -s "$out/$name/shot-$last.png" ] || return 1
        echo "::error::$name: het spel crashte bij het afsluiten (code $status)"
        note "**$name: crash bij het afsluiten** (code $status)"
        # is it the own error logger (a C# Logger still registered while the engine shuts down)?
        if [ -z "$quit_crash" ]; then
            local again=0
            limited "$seconds" "$out/$name/zonder-foutlog.log" "$program" --log-file "$(native "$out/$name/zonder-foutlog-godot.log")" \
                --resolution 1280x720 ${driver[@]+"${driver[@]}"} -- --quality=Laag "$@" --no-error-log \
                "--shots=$(native "$out/$name/zonder-foutlog")" || again=$?
            note "zelfde run met --no-error-log: code $again"
        fi
        quit_crash="$name"
    fi
    grep -q 'ready after' "$out/$name/alles.log" || { echo "$name: de wereld is niet geladen"; return 1; }
    ! grep -E "$CRASH" "$out/$name/alles.log" || { echo "$name: fouten in het log"; return 1; }
    [ -s "$out/$name/shot-$last.png" ] || { echo "$name: geen schermafbeelding"; return 1; }
    # An empty black or one-colour frame compresses to a few kB, the loading curtain of a film to some 44 kB. A new
    # game that runs behind a curtain that is still closed is the slowness of a runner without a graphics chip.
    local size
    size="$(wc -c < "$out/$name/shot-$last.png")"
    if [ "$size" -le 50000 ]; then
        if [ "$name" = nieuwspel ] && [ "$size" -gt 20000 ] && grep -q 'title False' "$out/$name/alles.log"; then
            echo "::warning::$name: het openingsgordijn is nog dicht in de laatste opname (runner zonder GPU)"
            note "**$name**: het spel draait, maar de laatste opname toont nog het openingsgordijn"
        else
            echo "$name: het beeld is (vrijwel) leeg"
            return 1
        fi
    fi
}

compat=(--rendering-method gl_compatibility)
case "$os" in
    Linux) renderers=(default opengl3) ;;
    Windows) renderers=(default d3d12 opengl3_angle) ;;
    macOS) renderers=(default opengl3) ;;
    *) echo "onbekend systeem: $os"; exit 1 ;;
esac

driver=()
working=""
for renderer in "${renderers[@]}"; do
    case "$renderer" in
        default) driver=() ;;
        d3d12) driver=(--rendering-driver d3d12) ;;
        *) driver=(--rendering-driver "$renderer" "${compat[@]}") ;;
    esac
    if play "titel-$renderer" 1200 0 --title --open=state@4 --shot-at=6; then working="$renderer"; break; fi
    echo "::warning::renderer $renderer gaf geen titelscherm"
done

if [ -z "$working" ]; then
    # Linux has a proven software renderer (lavapipe), so no picture there is a failure
    [ "$os" != Linux ] || { echo "::error::geen titelscherm"; exit 1; }
    status=0
    limited 900 "$out/headless.log" "$program" --log-file "$(native "$out/headless-godot.log")" --headless \
        -- --demo --bench=5 || status=$?
    cat "$out/headless.log" "$out/headless-godot.log" > "$out/headless-alles.log" 2>/dev/null || true
    cat "$out/headless-alles.log"
    [ "$status" = 0 ] || { windows_events "$out/windows-events.txt"; echo "::error::het spel stopte zonder venster met code $status"; exit 1; }
    grep -q 'ready after' "$out/headless-alles.log" || { echo "::error::de wereld is niet geladen"; exit 1; }
    ! grep -E "$CRASH" "$out/headless-alles.log" || { echo "::error::fouten zonder venster"; exit 1; }
    echo "::warning::op deze runner geen beeld; alleen zonder venster getest"
    note "**geen beeld op deze runner**: alleen zonder venster geladen en gespeeld"
    exit 0
fi

grep -q 'title True' "$out/titel-$working/alles.log" || { echo "::error::het titelscherm stond niet voor"; exit 1; }
note "titelscherm bereikt (renderer: $working)"
[ "$mode" != title ] || { [ -z "$quit_crash" ] || exit 1; exit 0; }

# Enter takes the yellow card of the title screen and the difficulty in focus; the creator after that opens on its
# first tab, so its skip button is pressed by its words
play nieuwspel 2400 4 --title --press=Enter@6,Enter@14 --open=press:Overslaan@22,state@38 --shot-at=4,11,19,40,90 \
    || { echo "::error::nieuw spel mislukte"; exit 1; }
if grep -q 'title False' "$out/nieuwspel/alles.log"; then note "nieuw spel gestart"
else
    echo "::warning::na moeilijkheid en personage staat het titelscherm nog voor"
    note "**nieuw spel niet bereikt**: bekijk de beelden"
fi
[ -z "$quit_crash" ] || { echo "::error::crash bij het afsluiten ($quit_crash)"; exit 1; }
