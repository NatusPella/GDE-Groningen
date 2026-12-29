#!/usr/bin/env bash
# End to end, all headless on this machine: a dedicated server (the game with -- --server) and two clients.
# Usage: server_test.sh [output directory]   (needs the baked world and a built Gde.Game)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="${1:-$GODOT_DIR/reports/server-test}"
world="$WORLD_DIR"
[ -f "$world/manifest.json" ] || die "geen gebakken wereld; draai eerst bake.sh."
rm -rf "$out"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
# Windows programs do not read the paths of Git Bash
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi; }
dir="$(native "$out")"
world="$(native "$world")"
project="$(native "$GAME_DIR")"
# a high port of this run alone
port=$((30000 + RANDOM % 20000))
code="ABCD2345"

wait_for() { # seconds, command...
    local left="$1"
    shift
    until "$@" >/dev/null 2>&1; do
        left=$((left - 1))
        [ "$left" -gt 0 ] || return 1
        sleep 1
    done
}
started() { [ "$(grep -c "Kamercode: " "$out/server.log" 2>/dev/null || true)" -ge "$1" ]; }

# what the operator types, each line when the clients are that far
operator() {
    wait_for 120 started 1 || return 0
    : > "$out/up"
    wait_for 200 test -f "$out/seen" || { echo stop; return 0; }
    printf 'status\nspelers\nopslaan\nherstart\n'
    wait_for 120 started 2 || { echo stop; return 0; }
    : > "$out/up-again"
    wait_for 120 test -f "$out/back-one" && wait_for 120 test -f "$out/back-two" || { echo stop; return 0; }
    echo "blokkeer speler-$(cat "$out/in-two")"
    wait_for 60 test -f "$out/new-code" || true
    printf 'code\nstop\n'
}

"$GODOT" --headless --audio-driver Dummy --path "$project" --quit-after 1 -- --server --world="$world" --saves="$dir/check" \
    --bind=127.0.0.1 --port="$port" --check > "$out/check.log" 2>&1 || true

operator | "$GODOT" --headless --audio-driver Dummy --path "$project" --quit-after 24000 -- --server --world="$world" --saves="$dir/server" \
    --bind=127.0.0.1 --port="$port" --code="$code" > "$out/server.log" 2>&1 &
server=$!

client() {
    "$GODOT" --headless --audio-driver Dummy --path "$project" --quit-after 24000 res://Multiplayer/Test/LanTest.tscn -- --scenario=dedicated \
        --role="$1" --server="127.0.0.1:$port" --code="$code" --dir="$dir" --world="$world" > "$out/$1.log" 2>&1
}
client one &
one=$!
client two &
two=$!

result=0
wait "$one" || result=1
wait "$two" || result=1
wait "$server" || result=1
grep -q "PASS one" "$out/one.log" || result=1
grep -q "PASS two" "$out/two.log" || result=1
[ -f "$out/server/slot-1.json" ] || result=1
if grep -q "127\.0\.0\.1" "$out/server.log"; then echo "Fout: een adres in de uitvoer van de server."; result=1; fi

for name in check server one two; do
    echo "--- $name"
    cat "$out/$name.log"
done
echo "--- poort $port, uitslag $result"
exit "$result"
