# Shared by bake.sh, play.sh and test.sh (sourced, bash 3.2 compatible).
GODOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$GODOT_DIR/.." && pwd)"
GAME_DIR="$GODOT_DIR/src/Gde.Game"
# the one world of the bake (ADR 0111): the world itself and its baked tiles
WORLD_DIR="$GODOT_DIR/data/wereld"
# GDE_OS overrides the detection: macos, windows (Git Bash) or linux
if [ -z "${GDE_OS:-}" ]; then
    case "$(uname -s)" in
        Darwin) GDE_OS=macos ;;
        MINGW*|MSYS*|CYGWIN*) GDE_OS=windows ;;
        *) GDE_OS=linux ;;
    esac
fi
if [ -z "${GODOT:-}" ]; then
    # outside macOS Godot has no fixed place: the PATH, else set GODOT
    if [ "$GDE_OS" = macos ]; then GODOT=/Applications/Godot_mono.app/Contents/MacOS/Godot
    else GODOT="$(command -v godot-mono || command -v godot || echo godot)"; fi
fi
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

need_godot() {
    command -v "$GODOT" >/dev/null 2>&1 || die "Godot (.NET) niet gevonden: $GODOT. Zet GODOT naar het programmabestand."
}

need_dotnet() {
    command -v "$DOTNET" >/dev/null 2>&1 || die ".NET 10 niet gevonden; installeer het of zet DOTNET_ROOT."
}

# The root that holds the JavaScript game the world is built with: the repository, or after its removal the frozen
# copy in godot/.legacy-js (legacy_js.mjs).
js_root() {
    if [ -d "$REPO_DIR/game/js" ]; then echo "$REPO_DIR"; else node "$GODOT_DIR/scripts/legacy_js.mjs"; fi
}

# Prints the built world of the JavaScript game that bake.sh reads; fails when there is none.
find_world() {
    if [ -n "${GDE_WORLD:-}" ]; then
        [ -f "$GDE_WORLD/index.json" ] || die "GDE_WORLD heeft geen index.json: $GDE_WORLD"
        (cd "$GDE_WORLD" && pwd)
        return
    fi
    local dir root
    root="$(js_root)" || return 1
    for dir in "$root/desktop/build/game/world" "$REPO_DIR/desktop/build/game/world"; do
        [ -f "$dir/index.json" ] && { echo "$dir"; return; }
    done
    return 1
}

# nuget.config is machine specific (not in git): point it at the packages inside the Godot install.
ensure_nuget_config() {
    local program packages
    program="$(command -v "$GODOT" 2>/dev/null || echo "$GODOT")"
    if [ "$GDE_OS" = macos ]; then packages="${program%/MacOS/*}/Resources/GodotSharp/Tools/nupkgs"
    else packages="$(dirname "$program")/GodotSharp/Tools/nupkgs"; fi
    [ -f "$GODOT_DIR/nuget.config" ] || [ ! -d "$packages" ] && return 0
    if [ "$DRY_RUN" = 1 ]; then echo "+ schrijf $GODOT_DIR/nuget.config ($packages)"; return 0; fi
    # NuGet on Windows does not read the paths of Git Bash
    if command -v cygpath >/dev/null 2>&1; then packages="$(cygpath -w "$packages")"; fi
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
