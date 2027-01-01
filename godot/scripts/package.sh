#!/usr/bin/env bash
# Puts the game with all its data in one folder that runs without the repository. Run bake.sh first.
# Usage: package.sh [--dry-run] [--preset=macOS|Windows|Linux|Android] [output directory]
# Without --preset: the built project with a start script for Godot (.NET). With --preset: an exported program,
# which needs the export templates of Godot (Editor > Manage Export Templates). For the desktop programs it downloads
# one thing: the pinned Sentry SDK (fetch_sentry.mjs, ADR 0130).
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/package"
preset=""
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --preset=*) preset="${arg#--preset=}" ;;
        *) out="$arg" ;;
    esac
done

need_dotnet
need_godot
# the program for macOS can only be signed on a Mac
[ "$preset" != macOS ] || [ "$GDE_OS" = macos ] || die "de macOS-versie maak je op een Mac."
# the version of the release: for the handshake of playing together and the update notice
version="$(cat "$GODOT_DIR/VERSION" 2>/dev/null || sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' "$REPO_DIR/desktop/package.json" | head -1)"
[ -n "$version" ] || die "geen versienummer in godot/VERSION."
[ -f "$WORLD_DIR/manifest.json" ] || die "geen gebakken wereld; draai eerst bake.sh."
! grep -q '"TestArea":true' "$WORLD_DIR/manifest.json" || die "data/wereld is een proefgebied; bak eerst de hele wereld met bake.sh."
[ ! -e "$out" ] || die "$out bestaat al; kies een andere map of ruim hem op."
mkdir -p "$out"
out="$(cd "$out" && pwd)"

# The project and the presets carry the version too where they have such a line; put back afterwards.
# the same number as the JavaScript app (android/scripts/version.mjs), so this APK updates it
IFS=. read -r major minor patch <<<"$version"
code=$((major * 10000 + minor * 100 + patch))

stamped=""
restore() {
    rm -rf "${GAME_DIR:?}/apk"
    [ -n "$stamped" ] || return 0
    cp "$stamped/project.godot" "$stamped/export_presets.cfg" "$GAME_DIR/"
    rm -rf "$stamped"
}
if [ "$DRY_RUN" = 1 ]; then
    echo "+ zet versie $version in project.godot en export_presets.cfg"
else
    stamped="$(mktemp -d)"
    cp "$GAME_DIR/project.godot" "$GAME_DIR/export_presets.cfg" "$stamped/"
    trap restore EXIT
    for file in project.godot export_presets.cfg; do
        sed -E -e "s#^(config/version|application/(short_version|version|file_version|product_version))=\".*\"#\1=\"$version\"#" \
            -e "s#^version/name=\".*\"#version/name=\"$version\"#" -e "s#^version/code=.*#version/code=$code#" \
            "$stamped/$file" > "$GAME_DIR/$file"
    done
fi

# native crash reports on the desktop (ADR 0130); Android keeps our own sender, and a server asks nobody
case "$preset" in
    macOS|Windows|Linux) run node "$GODOT_DIR/scripts/fetch_sentry.mjs" "$GAME_DIR" ;;
    *) run node "$GODOT_DIR/scripts/fetch_sentry.mjs" --remove "$GAME_DIR" ;;
esac
ensure_nuget_config
run "$DOTNET" build "$GAME_DIR/Gde.Game.csproj"
run "$GODOT" --headless --path "$GAME_DIR" --import

case "$preset" in
    "") pack="$out/gde" ;;
    macOS) pack="$out/GDE Groningen.app/Contents/Resources/gde" ;;
    Windows|Linux) pack="$out/gde" ;;
    # an APK holds no loose files: the data is gathered here and then split over the APK and the zips
    Android) pack="$out/stage/gde" ;;
    *) die "onbekende preset: $preset" ;;
esac

if [ -z "$preset" ]; then
    run cp -R "$GAME_DIR" "$out/project"
    if [ "$DRY_RUN" != 1 ]; then
        cat > "$out/start.sh" <<'START'
#!/usr/bin/env bash
here="$(cd "$(dirname "$0")" && pwd)"
export GDE_PACKAGE="$here/gde"
godot="${GODOT:-/Applications/Godot_mono.app/Contents/MacOS/Godot}"
[ -x "$godot" ] || godot="$(command -v godot-mono || command -v godot)"
exec "$godot" --path "$here/project" "$@"
START
        chmod +x "$out/start.sh"
        # for Windows without Git Bash; needs GODOT or godot on the PATH
        printf '%s\r\n' '@echo off' 'set "GDE_PACKAGE=%~dp0gde"' 'if not defined GODOT set "GODOT=godot"' \
            '"%GODOT%" --path "%~dp0project" %*' > "$out/start.cmd"
    fi
elif [ "$preset" != Android ]; then
    case "$preset" in
        macOS) target="$out/GDE Groningen.app" ;;
        Windows) target="$out/GDE Groningen.exe" ;;
        Linux) target="$out/gde-groningen" ;;
    esac
    export_release "$preset" "$target" "$GAME_DIR"
    [ "$DRY_RUN" = 1 ] || [ -e "$target" ] || die "export mislukt; staan de export templates er?"
    # Godot writes the program even when the C# part failed; without its assemblies it does not start
    if [ "$DRY_RUN" != 1 ]; then
        [ -n "$(find "$out" -name Gde.Game.dll -print -quit)" ] \
            || die "export zonder C#-code; zijn de .NET-runtimepakketten van het doelplatform er (godot/README.md)?"
    fi
fi

# the JSON data of the game (Gde.World.SharedData); a package keeps it in game/, so installed players keep their layout
shared="$GODOT_DIR/data-src/shared"
[ -d "$shared" ] || shared="$REPO_DIR/game"
run mkdir -p "$pack/data" "$pack/game/models" "$pack/game/data" "$pack/game/img"
run cp -R "$GODOT_DIR/data-src" "$GODOT_DIR/text" "$pack/"
run rm -rf "$pack/data-src/shared"
if [ "$DRY_RUN" = 1 ]; then echo "+ schrijf $pack/VERSION ($version)"; else printf '%s\n' "$version" > "$pack/VERSION"; fi
# -L: the data folders may be links
run cp -RL "$WORLD_DIR" "$pack/data/wereld"
run cp -R "$REPO_DIR/game/audio" "$REPO_DIR/game/fonts" "$pack/game/"
# the pictures of the start and loading screen
run mkdir -p "$pack/game/img"
run cp -R "$REPO_DIR/game/img/laad" "$pack/game/img/"
run cp -R "$REPO_DIR/game/models/mensen" "$REPO_DIR/game/models/dieren" "$pack/game/models/"
run cp "$shared/sluizen.json" "$shared/vaarnet.json" "$shared/vaarnet_fixes.json" "$shared/trainschedule.json" "$pack/game/"
# the parking bays and the real bus timetable: without them the game silently has no parking rules and no real buses
run cp "$shared/data/parkeren_groningen.json.gz" "$shared/data/parkeren_osm.json.gz" "$shared/data/parkeren_bgt.json.gz" \
    "$shared/data/dienstregeling_groningen.json" "$pack/game/data/"
# the motorway signs and which animals live where
run cp "$shared/data/msi_groningen.json" "$shared/data/fauna_grid.json" "$shared/data/geluid_lden.bin" "$pack/game/data/"
# how busy it is, what the neighbourhoods are like and when businesses open
run cp "$shared/data/drukte_profielen.json" "$shared/data/buurtprofielen.json" "$shared/data/openingstijden.json" "$pack/game/data/"
# the recordings of a child are not used (no minors), so they do not travel either
run rm -rf "$pack/game/audio/voicelines/lines/kind"
# GDE_AUDIO_SMALL=1: smaller music in this copy only (needs ffmpeg and node; listen before using it for a release, #1644)
if [ "${GDE_AUDIO_SMALL:-0}" = 1 ]; then run node "$GODOT_DIR/scripts/audio_diet.mjs" "$pack/game/audio"; fi
# the licences and notices that have to travel with the game (fonts, icons, sounds, models)
run cp "$REPO_DIR/LICENSE" "$REPO_DIR/LICENSE-CONTENT.md" "$REPO_DIR/NOTICE.md" "$REPO_DIR/CHANGELOG.md" "$pack/"
run cp -R "$REPO_DIR/licenses" "$pack/"
run mkdir -p "$pack/docs"
run cp "$REPO_DIR/docs/LICENTIES.md" "$REPO_DIR/docs/AUDIO-LICENTIES.md" "$REPO_DIR/docs/ICONEN-LICENTIE.md" \
    "$REPO_DIR/docs/MODEL-LICENTIES.md" "$REPO_DIR/docs/ANIMATIE-LICENTIES.md" "$pack/docs/"
run bash "$GODOT_DIR/scripts/licenses.sh" "$pack"
# which data belongs to this build (ADR 0126): next to the program and inside the data, on a phone also for the audio
run node "$GODOT_DIR/scripts/data_id.mjs" "$pack/data" "$pack/data.id" "$pack/data/data.id"
if [ "$preset" = Android ]; then
    run node "$GODOT_DIR/scripts/data_id.mjs" "$pack/game/audio" "$pack/audio.id" "$pack/game/audio/audio.id"
fi
# Everything the game reads at run time: some of it falls back to nothing without a word, so fail here.
if [ "$DRY_RUN" != 1 ]; then
    missing=0
    for need in LICENSE LICENSE-CONTENT.md NOTICE.md licenses/OFL-AtkinsonHyperlegible.txt licenses/OFL-BarlowCondensed.txt \
        licenses/OFL-BigShouldersDisplay.txt licenses/OFL-BebasNeue.txt licenses/MIT-phosphor-icons.txt \
        game/fonts/input/LICENSE-Kenney.txt docs/LICENTIES.md docs/AUDIO-LICENTIES.md licenses/GODOT-COPYRIGHT.txt VERSION data-src text data/wereld/index.json data/wereld/manifest.json data/wereld/facilities.json data/wereld/interiors/shapes.bin \
        game/audio/sfx/manifest.json game/audio/voicelines/lines/manifest.json game/audio/gmusic/manifest.json \
        game/audio/police game/audio/npc game/fonts game/img/laad game/models/mensen game/models/dieren \
        game/sluizen.json game/vaarnet.json game/vaarnet_fixes.json game/trainschedule.json game/data/parkeren_groningen.json.gz game/data/drukte_profielen.json game/data/buurtprofielen.json game/data/openingstijden.json \
        game/data/dienstregeling_groningen.json game/data/parkeren_osm.json.gz game/data/parkeren_bgt.json.gz game/data/msi_groningen.json game/data/fauna_grid.json game/data/geluid_lden.bin; do
        [ -e "$pack/$need" ] || { echo "Ontbreekt in het pakket: $need" >&2; missing=1; }
    done
    [ "$missing" = 0 ] || die "het pakket is niet compleet."
fi
# Android: the small part goes inside the APK, the world and the audio are zips the player adds in the game.
# Signed with the key in GODOT_ANDROID_KEYSTORE_RELEASE_{PATH,USER,PASSWORD} (the key of the JavaScript app);
# without it a debug APK is made, which does not update an installed release.
if [ "$preset" = Android ]; then
    apk="$out/GDE-Groningen-$version-android.apk"
    kind=release
    if [ -z "${GODOT_ANDROID_KEYSTORE_RELEASE_PATH:-}" ]; then kind=debug; apk="$out/GDE-Groningen-$version-android-debug.apk"; fi
    command -v node >/dev/null 2>&1 || die "node ontbreekt."
    run mkdir -p "$GAME_DIR/apk"
    run node "$GODOT_DIR/scripts/zip.mjs" "$out/stage" "$GAME_DIR/apk/base.zip" 6 gde gde/data gde/game/audio
    run node "$GODOT_DIR/scripts/zip.mjs" "$out/stage" "$out/GDE-Groningen-$version-android-audio.zip" 1 gde/game/audio
    run node "$GODOT_DIR/scripts/data_parts.mjs" "$out/stage" "$out" "$version"
    run "$GODOT" --headless --path "$GAME_DIR" --import
    run "$GODOT" --headless --path "$GAME_DIR" "--export-$kind" Android "$apk"
    [ "$DRY_RUN" = 1 ] || [ -s "$apk" ] || die "export mislukt; staan de Android-SDK en export templates er (godot/README.md)?"
    # as on the desktop: Godot writes the APK even when the C# part failed (the names in a zip are readable)
    [ "$DRY_RUN" = 1 ] || grep -q -a -F Gde.Game.dll "$apk" \
        || die "export zonder C#-code; staat het .NET-runtimepakket voor Android er (godot/README.md)?"
    run rm -rf "${out:?}/stage"
fi
# files added to the .app break the signature of the export; sign it again, locally (ad hoc, not notarised)
if [ "$preset" = macOS ]; then run codesign --force --deep --sign - "$out/GDE Groningen.app"; fi
echo "Pakket: $out"
