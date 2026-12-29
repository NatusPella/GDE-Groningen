#!/usr/bin/env bash
# The dedicated server as its own download (#1734): the exported program of a package without what only a screen
# and speakers need, with start scripts, an example configuration and the manual. Run after package.sh.
# Usage: server_pack.sh <package directory> <output directory>
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

[ $# = 2 ] || die "gebruik: server_pack.sh <pakketmap> <uitvoermap>"
[ -d "$1" ] || die "geen pakket: $1"
src="$(cd "$1" && pwd)"
[ ! -e "$2" ] || die "$2 bestaat al."
mkdir -p "$2"
out="$(cd "$2" && pwd)"

# the layout of the package decides the system
if [ -d "$src/GDE Groningen.app" ]; then
    data="GDE Groningen.app/Contents/Resources/gde"
    program='GDE Groningen.app/Contents/MacOS/GDE Groningen'
elif [ -f "$src/GDE Groningen.exe" ]; then
    data=gde
    program="GDE Groningen.exe"
elif [ -f "$src/gde-groningen" ]; then
    data=gde
    program=gde-groningen
else die "geen geëxporteerd spel in $src"; fi

[ -f "$src/$data/data/wereld/index.json" ] || die "geen wereld in $src/$data; maak het serverpakket voordat de gegevens eruit gaan."

# copy everything except what a server never reads
(cd "$src" && tar cf - --exclude="./$data/game/audio" --exclude="./$data/game/fonts" --exclude="./$data/game/img" \
    --exclude="./$data/game/models" --exclude="./$data/data/wereld/*.gtl" --exclude="./$data/data/wereld/manifest.json" \
    --exclude="./$data/data/wereld/far" --exclude="./$data/data/wereld/horizon" --exclude="./$data/data/wereld/ground" .) | (cd "$out" && tar xf -)
if [ "$program" = "GDE Groningen.exe" ]; then
    # the console program of Godot shows what the server says and takes the commands
    printf '%s\r\n' '@echo off' 'cd /d "%~dp0"' 'set "GDE=GDE Groningen.console.exe"' \
        'if not exist "%GDE%" set "GDE=GDE Groningen.exe"' '"%GDE%" --headless -- --server --config=server.config.json %*' \
        'pause' > "$out/start-server.cmd"
    cp "$GODOT_DIR/scripts/server/dienst-installeren.cmd" "$out/"
else
    printf '%s\n' '#!/usr/bin/env bash' 'cd "$(dirname "$0")"' \
        "exec \"./$program\" --headless -- --server --config=server.config.json \"\$@\"" > "$out/start-server.sh"
    chmod +x "$out/start-server.sh"
    if [ -d "$out/GDE Groningen.app" ]; then cp "$GODOT_DIR/scripts/server/nl.gde.server.plist" "$out/"
    else cp "$GODOT_DIR/scripts/server/gde-server.service" "$GODOT_DIR/scripts/server/Dockerfile.voorbeeld" "$out/"; fi
fi
cat > "$out/server.config.json" <<'JSON'
{
  "sessienaam": "",
  "maxSpelers": 8,
  "code": "",
  "openbaar": false,
  "internet": false,
  "poort": 24640,
  "logNiveau": "info"
}
JSON
cp "$REPO_DIR/docs/GODOT-SERVER.md" "$out/LEESMIJ-SERVER.md"
# files were left out of the .app, which breaks its signature; sign it again, locally
if [ -d "$out/GDE Groningen.app" ] && command -v codesign >/dev/null 2>&1; then codesign --force --deep --sign - "$out/GDE Groningen.app"; fi
echo "Server: $out"
