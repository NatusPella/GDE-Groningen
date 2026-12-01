#!/bin/sh
# Volledige livesweep over alle verhaalstappen in batches, een slot tegelijk (docs/SOFTLOCK-VRIJ-01-12.md).
#   ELECTRON_EXE=<electron.exe> scripts/qa/softlock_sweep.sh <wereld-map> <naam> [batchgrootte]
# Schrijft desktop/build/<naam>-<n>-out/result.json per batch en een samenvatting in desktop/build/<naam>-samenvatting.json.
set -e
W=$(pwd -W)
WORLD="$1"; NAME="$2"; SIZE="${3:-50}"
: "${ELECTRON_EXE:?zet ELECTRON_EXE op electron.exe}"
GDE_PREBUILT_WORLD="$WORLD" GDE_STAGE_OUT="$W/desktop/build/$NAME/game" node desktop/build.mjs >/dev/null
export GDE_GAME_DIR="$(echo "$W/desktop/build/$NAME/game" | tr '/' '\')"
export ELECTRON_EXE
export GDE_PROFILE_BASE="$(echo "$W/desktop/build/profiles" | tr '/' '\')"
mkdir -p desktop/build/profiles
TOTAL=$(node --input-type=module -e "import './scripts/node3d.mjs'; const {STEPS}=await import('./game/js/storyarc.js'); console.log(STEPS.length)")
N=0
FROM=0
while [ "$FROM" -lt "$TOTAL" ]; do
  TO=$((FROM + SIZE)); N=$((N + 1))
  node scripts/qa/tester_bugs.mjs --check=softlock --max=2400 --out="$W/desktop/build/$NAME-$N-out" --opts="{\"mode\":\"batch\",\"from\":$FROM,\"to\":$TO}" || true
  FROM=$TO
done
node scripts/qa/tester_bugs.mjs --check=softlock --max=1500 --out="$W/desktop/build/$NAME-scen-out" --opts='{"mode":"nurscen"}' || true
node scripts/qa/softlock_samenvatting.mjs "desktop/build/$NAME"
