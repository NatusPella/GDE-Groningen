# Shared by bake.sh, play.sh and test.sh (sourced, bash 3.2 compatible).
GODOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$GODOT_DIR/.." && pwd)"
GAME_DIR="$GODOT_DIR/src/Gde.Game"
# the one world of the bake (ADR 0111): the world itself and its baked tiles
WORLD_DIR="$GODOT_DIR/data/wereld"
# the built world the bake reads (build_world.sh)
SOURCE_DIR="$GODOT_DIR/data/bron"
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

# export_release <preset> <target> <project>: a Release export. For Windows and Linux with the shaders baked, so
# that the first start does not compile them all. Godot only bakes with a rendering device, so that export opens a
# window; it crashed now and then, hence the three tries. Without a window (CI, no screen) or with
# GDE_SHADER_BAKE=0 it exports headless, unbaked; GDE_SHADER_BAKE=1 bakes in CI as well.
export_release() {
    local preset="$1" target="$2" project="$3" pack="${2%.exe}.pck" try
    if { [ "$preset" = Windows ] || [ "$preset" = Linux ]; } && [ "${GDE_SHADER_BAKE:-${CI:+0}}" != 0 ]; then
        for try in 1 2 3; do
            # a crash leaves the program without its pack
            rm -f "$pack"
            run "$GODOT" --audio-driver Dummy --position 0,0 --path "$project" --export-release "$preset" "$target" || true
            [ "$DRY_RUN" != 1 ] || return 0
            [ ! -s "$pack" ] || return 0
            echo "Export met shaders mislukt (poging $try)." >&2
        done
        echo "LET OP: exporteren zonder ingebakken shaders; de eerste start wordt veel trager." >&2
    fi
    run "$GODOT" --headless --path "$project" --export-release "$preset" "$target"
}

# Prints the built world that bake.sh reads (GDE_WORLD, else what build_world.sh made); fails when there is none.
find_world() {
    if [ -n "${GDE_WORLD:-}" ]; then
        [ -f "$GDE_WORLD/index.json" ] || die "GDE_WORLD heeft geen index.json: $GDE_WORLD"
        (cd "$GDE_WORLD" && pwd)
        return
    fi
    [ -f "$SOURCE_DIR/index.json" ] && { echo "$SOURCE_DIR"; return; }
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
