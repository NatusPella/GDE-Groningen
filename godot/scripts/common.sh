# Shared by bake.sh, play.sh and test.sh (sourced, bash 3.2 compatible).
GODOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$GODOT_DIR/.." && pwd)"
GAME_DIR="$GODOT_DIR/src/Gde.Game"
CITY_DIR="$GODOT_DIR/data/city"
PROVINCE_DIR="$GODOT_DIR/data/provincie"
GODOT="${GODOT:-/Applications/Godot_mono.app/Contents/MacOS/Godot}"
DRY_RUN="${DRY_RUN:-0}"

if [ -z "${DOTNET_ROOT:-}" ] && [ -x /opt/homebrew/opt/dotnet@10/libexec/dotnet ]; then
    export DOTNET_ROOT=/opt/homebrew/opt/dotnet@10/libexec
fi
DOTNET="${DOTNET_ROOT:+$DOTNET_ROOT/}dotnet"

die() { echo "Fout: $*" >&2; exit 1; }

run() {
    if [ "$DRY_RUN" = 1 ]; then
        printf '+'; printf ' %q' "$@"; printf '\n'
    else
        "$@"
    fi
}

need_dotnet() {
    command -v "$DOTNET" >/dev/null 2>&1 || die ".NET 10 niet gevonden; installeer het of zet DOTNET_ROOT."
}

# Prints the first built world (directory with index.json); fails when there is none.
find_world() {
    if [ -n "${GDE_WORLD:-}" ]; then
        [ -f "$GDE_WORLD/index.json" ] || die "GDE_WORLD heeft geen index.json: $GDE_WORLD"
        (cd "$GDE_WORLD" && pwd)
        return
    fi
    local dir
    for dir in "$GODOT_DIR/data/world" "$REPO_DIR/desktop/build/game/world"; do
        [ -f "$dir/index.json" ] && { echo "$dir"; return; }
    done
    return 1
}

# nuget.config is machine specific (not in git): point it at the packages inside the Godot install.
ensure_nuget_config() {
    local packages="${GODOT%/MacOS/*}/Resources/GodotSharp/Tools/nupkgs"
    [ -f "$GODOT_DIR/nuget.config" ] || [ ! -d "$packages" ] && return 0
    if [ "$DRY_RUN" = 1 ]; then echo "+ schrijf $GODOT_DIR/nuget.config ($packages)"; return 0; fi
    cat > "$GODOT_DIR/nuget.config" <<XML
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <packageSources>
    <clear />
    <add key="godot" value="$packages" />
  </packageSources>
</configuration>
XML
}
