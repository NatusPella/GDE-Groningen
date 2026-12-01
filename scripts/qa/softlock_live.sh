#!/bin/sh
# Stage de eigen JS met een gebouwde wereld en draai het softlockvangnet in Electron (docs/SOFTLOCK-VRIJ-01-12.md).
#   scripts/qa/softlock_live.sh <wereld-map> <naam> '<opts-json>'
set -e
W=$(pwd -W)
WORLD="$1"; NAME="$2"; OPTS="${3:-{\"mode\":\"scenario\"\}}"
GDE_PREBUILT_WORLD="$WORLD" GDE_STAGE_OUT="$W/desktop/build/$NAME/game" node desktop/build.mjs >/dev/null
export GDE_GAME_DIR="$(echo "$W/desktop/build/$NAME/game" | tr '/' '\')"
export ELECTRON_EXE="${ELECTRON_EXE:-C:\Users\abuis\GIT\GDE-Groningen\desktop\node_modules\electron\dist\electron.exe}"
export GDE_PROFILE_BASE="$(echo "$W/desktop/build/profiles" | tr '/' '\')"
mkdir -p desktop/build/profiles
node scripts/qa/tester_bugs.mjs --check=softlock --max=2400 --out="$W/desktop/build/$NAME-out" --opts="$OPTS"
