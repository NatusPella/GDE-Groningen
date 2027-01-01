#!/usr/bin/env bash
# A disk image for macOS (ADR 0134): the program, a shortcut to Applications and a background that says "drag".
# Usage: make_dmg.sh <folder with the .app> <out.dmg> <volume name>. Only on a Mac; only tools of the system.
# Everything else in the folder (LEESMIJ.txt, licences) goes along, below the program. The layout is set through Finder;
# when Finder does not answer, the image is still made, with a warning and without the layout.
set -euo pipefail
[ $# -eq 3 ] || { echo "gebruik: make_dmg.sh <map> <uit.dmg> <volumenaam>" >&2; exit 2; }
source_dir="$1" out="$2" volume="$3"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")/../installer" && pwd)"
link="Programma's"

work="$(mktemp -d)"
device=""
cleanup() {
    [ -z "$device" ] || hdiutil detach "$device" -force >/dev/null 2>&1 || true
    rm -rf "$work"
}
trap cleanup EXIT
# hdiutil says little when it fails: name the command that did
trap 'echo "::error::make_dmg.sh stopte op regel $LINENO: $BASH_COMMAND" >&2' ERR
set -E

mkdir -p "$work/root/.background"
# -c: a clone on APFS, so the game does not take its size twice
cp -Rc "$source_dir/." "$work/root/"
ln -s /Applications "$work/root/$link"
# both sizes in one file, so the picture is sharp on a Retina screen
tiffutil -cathidpicheck "$here/dmg-achtergrond.png" "$here/dmg-achtergrond@2x.png" -out "$work/root/.background/achtergrond.tiff"

apps=("$work/root"/*.app)
[ ${#apps[@]} -eq 1 ] && [ -d "${apps[0]}" ] || { echo "::error::in $source_dir hoort precies een .app" >&2; exit 1; }
app="$(basename "${apps[0]}")"

# the size of every file, not what du says: the disk of the runner stores less than the image needs (a first try with
# du ran out of space). The room that stays empty costs nothing in the compressed image.
bytes="$(find "$work/root" -type f -exec stat -f %z {} + | awk '{ sum += $1 } END { printf "%.0f", sum }')"
megabytes=$((bytes / 1000000 * 3 / 2 + 300))
du -sh "$work/root"
df -h "$work"
echo "schijfkopie van ${megabytes} MB"
hdiutil create -srcfolder "$work/root" -volname "$volume" -fs HFS+ -format UDRW -size "${megabytes}m" "$work/rw.dmg"
attached="$(hdiutil attach "$work/rw.dmg" -readwrite -noverify -noautoopen)"
device="$(printf '%s\n' "$attached" | awk '/^\/dev\// { print $1; exit }')"
mounted="$(printf '%s\n' "$attached" | sed -n 's#^.*\(/Volumes/.*\)$#\1#p' | head -1)"
[ -n "$device" ] && [ -n "$mounted" ] || { echo "::error::de schijfkopie is niet aangekoppeld" >&2; exit 1; }

others=()
for entry in "$mounted"/*; do
    name="$(basename "$entry")"
    [ "$name" = "$app" ] || [ "$name" = "$link" ] || others+=("$name")
done

layout() {
    osascript - "$(basename "$mounted")" "$app" "$link" ${others[@]+"${others[@]}"} <<'APPLESCRIPT'
on run argv
    with timeout of 120 seconds
        tell application "Finder"
            tell disk (item 1 of argv)
                open
                set current view of container window to icon view
                set toolbar visible of container window to false
                set statusbar visible of container window to false
                -- 660 x 420 inside, plus the title bar
                set the bounds of container window to {200, 120, 860, 568}
                set opts to the icon view options of container window
                set arrangement of opts to not arranged
                set icon size of opts to 96
                set text size of opts to 13
                set background picture of opts to file ".background:achtergrond.tiff"
                set position of item (item 2 of argv) of container window to {170, 200}
                set position of item (item 3 of argv) of container window to {490, 200}
                repeat with i from 4 to count of argv
                    set position of item (item i of argv) of container window to {170 + (i - 4) * 160, 345}
                end repeat
                update without registering applications
                delay 3
                close
            end tell
        end tell
    end timeout
end run
APPLESCRIPT
}

done_layout=""
for attempt in 1 2 3; do
    if layout && [ -s "$mounted/.DS_Store" ]; then done_layout=1; break; fi
    echo "Finder gaf geen indeling (poging $attempt)"
    sleep 5
done
[ -n "$done_layout" ] || echo "::warning::de schijfkopie $(basename "$out") heeft geen indeling of achtergrond: Finder gaf geen antwoord"

chmod -R go-w "$mounted" 2>/dev/null || true
rm -rf "$mounted/.fseventsd"
sync
# right after Finder the volume is often still busy
for attempt in 1 2 3 4 5; do
    if hdiutil detach "$device" >/dev/null; then device=""; break; fi
    sleep 5
done
[ -z "$device" ] || { hdiutil detach "$device" -force; device=""; }
df -h "$work"
hdiutil convert "$work/rw.dmg" -format UDZO -o "$out"

# what a player gets: mounted read only, the program still verifies and the shortcut is there
check="$work/check"
mkdir -p "$check"
attached="$(hdiutil attach "$out" -readonly -noverify -noautoopen -nobrowse -mountpoint "$check")"
device="$(printf '%s\n' "$attached" | awk '/^\/dev\// { print $1; exit }')"
codesign --verify --deep "$check/$app"
[ "$(readlink "$check/$link")" = /Applications ] || { echo "::error::de snelkoppeling naar Programma's ontbreekt" >&2; exit 1; }
ls -la "$check"
hdiutil detach "$device" >/dev/null
device=""
echo "$(basename "$out"): $(wc -c < "$out") bytes, indeling: $([ -n "$done_layout" ] && echo ja || echo nee)"
