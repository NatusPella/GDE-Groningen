#!/usr/bin/env bash
<<<<<<< HEAD
# Exports the launcher (ADR 0115) into a folder. Usage: package_launcher.sh [--dry-run] --preset=macOS|Windows|Linux [output directory]
# Needs the export templates of Godot; it downloads only the pinned Sentry SDK (fetch_sentry.mjs, ADR 0130). The release attaches the folder as
||||||| 9862c6b93
# Exports the launcher (ADR 0115) into a folder. Usage: package_launcher.sh [--dry-run] --preset=macOS|Windows|Linux [output directory]
# Needs the export templates of Godot; this script downloads nothing. The release attaches the folder as
=======
# Exports the launcher (ADR 0115) into a folder. Usage: package_launcher.sh [--dry-run] --preset=macOS|Windows|Linux|Android [output directory]
# Needs the export templates of Godot; this script downloads nothing. The release attaches the folder as
>>>>>>> origin/main
# GDE-Groningen-Launcher-X.Y.Z-<system>.zip (tar.gz for Linux and macOS, which keeps the run permission). X.Y.Z is the
# number of the launcher itself (godot/LAUNCHER_VERSION, ADR 0129), not that of the game.
# Android (ADR 0131): one APK, signed like that of the game with GODOT_ANDROID_KEYSTORE_RELEASE_{PATH,USER,PASSWORD};
# without those a debug APK.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

out="$GODOT_DIR/reports/launcher"
preset=""
for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --preset=*) preset="${arg#--preset=}" ;;
        *) out="$arg" ;;
    esac
done
case "$preset" in macOS|Windows|Linux|Android) ;; *) die "kies --preset=macOS, Windows, Linux of Android." ;; esac
# the program for macOS can only be signed on a Mac
[ "$preset" != macOS ] || [ "$GDE_OS" = macos ] || die "de macOS-versie maak je op een Mac."

need_dotnet
need_godot
app="$GODOT_DIR/src/Gde.Launcher.App"
version="$(tr -d '[:space:]' < "$GODOT_DIR/LAUNCHER_VERSION")"
[ -n "$version" ] || die "geen versienummer in godot/LAUNCHER_VERSION."
[ ! -e "$out" ] || die "$out bestaat al; kies een andere map of ruim hem op."
run mkdir -p "$out" "$app/fonts" "$app/branding"
for file in branding/icon.png branding/icon.ico branding/icon.icns branding/splash.png Ui/theme/check_on.svg Ui/theme/check_off.svg; do
    run cp "$GODOT_DIR/src/Gde.Game/$file" "$app/branding/"
done
# the picture behind the screen: one of the loading screens of the game
run cp "$REPO_DIR/game/img/laad/vismarkt.jpg" "$app/branding/"
run cp "$GODOT_DIR"/src/Gde.Game/fonts/*.ttf "$GODOT_DIR/src/Gde.Game/fonts/LICENSE.md" "$GODOT_DIR/src/Gde.Game/fonts/OFL-Overpass.txt" "$app/fonts/"
[ "$DRY_RUN" = 1 ] || out="$(cd "$out" && pwd)"

# the version of the launcher in the project (the settings page shows it) and in the program; put back afterwards
stamped=""
restore() {
    rm -rf "${app:?}/licenses"
    [ -n "$stamped" ] || return 0
    cp "$stamped/project.godot" "$stamped/export_presets.cfg" "$app/"
    rm -rf "$stamped"
}
if [ "$DRY_RUN" = 1 ]; then
    echo "+ zet versie $version in project.godot en export_presets.cfg"
else
    stamped="$(mktemp -d)"
    cp "$app/project.godot" "$app/export_presets.cfg" "$stamped/"
    trap restore EXIT
    sed -e "s#^config/version=\".*\"#config/version=\"$version\"#" "$stamped/project.godot" > "$app/project.godot"
    # the Windows and macOS export take these from the preset
    # Android compares version/code when the launcher updates itself
    IFS=. read -r major minor patch <<<"$version"
    sed -e "s#^application/copyright=.*#&\napplication/file_version=\"$version\"\napplication/product_version=\"$version\"\napplication/short_version=\"$version\"\napplication/version=\"$version\"#" \
        -e "s#^version/name=\".*\"#version/name=\"$version\"#" -e "s#^version/code=.*#version/code=$((major * 10000 + minor * 100 + patch))#" \
        "$stamped/export_presets.cfg" > "$app/export_presets.cfg"
fi

<<<<<<< HEAD
run node "$GODOT_DIR/scripts/fetch_sentry.mjs" "$app"
||||||| 9862c6b93
=======
# an APK has no folder next to it: the licences travel inside
if [ "$preset" = Android ]; then run bash "$GODOT_DIR/scripts/licenses.sh" "$app"; fi
>>>>>>> origin/main
ensure_nuget_config
run "$DOTNET" build -m:1 "$app/Gde.Launcher.App.csproj"
run "$GODOT" --headless --path "$app" --import
case "$preset" in
    macOS) target="$out/GDE Groningen Launcher.app" ;;
    Windows) target="$out/GDE Groningen Launcher.exe" ;;
    Linux) target="$out/gde-groningen-launcher" ;;
    Android) target="$out/GDE-Groningen-Launcher-$version-android.apk" ;;
esac
kind=release
if [ "$preset" = Android ] && [ -z "${GODOT_ANDROID_KEYSTORE_RELEASE_PATH:-}" ]; then kind=debug; target="${target%.apk}-debug.apk"; fi
run "$GODOT" --headless --path "$app" "--export-$kind" "$preset" "$target"
if [ "$preset" = Android ]; then
    # the APK alone is the download; the names in a zip are readable
    [ "$DRY_RUN" = 1 ] || { [ -s "$target" ] && grep -q -a -F Gde.Launcher.dll "$target"; } || die "export mislukt of zonder C#-code."
    rm -f "$target.idsig"
    echo "Launcher $version: $target"
    exit 0
fi
if [ "$DRY_RUN" != 1 ]; then
    [ -e "$target" ] || die "export mislukt; staan de export templates er?"
    [ -n "$(find "$out" -name Gde.Launcher.dll -print -quit)" ] || die "export zonder C#-code."
fi
run bash "$GODOT_DIR/scripts/licenses.sh" "$out"
# what a player reads before the program can say anything: how to get past the warning of an unsigned program
run cp "$GODOT_DIR/text/launcher-leesmij.txt" "$out/LEESMIJ.txt"
echo "Launcher $version: $out"
