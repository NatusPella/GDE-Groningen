#!/bin/sh
# Builds GDE Groningen for macOS + Windows (installer, zip and portable; ADR 0061) and publishes it as a GitHub release.
#
#   npm run release -- patch    0.3.1 -> 0.3.2   bug fixes only
#   npm run release -- minor    0.3.1 -> 0.4.0   new features
#   npm run release -- current  release the version in package.json as is
#
# Optional flags, after the bump:
#   --linux   also build the Linux AppImage + tar.gz (Steam Deck) and upload them
#   --web     also build the web zip (../GDE-Groningen-<version>-web.zip);
#             only made locally, never uploaded or published
#   --world   also upload the staged map tiles as gde-world.tgz (the input of .github/workflows/mac-release.yml)
#   --steam   copy the builds into ../steam/content/ for SteamPipe before dist/
#             is cleaned (nothing contacts Steam; see ../steam/README.md)
#
#   npm run release -- minor --linux --web
#
# SemVer: 0.x.y until the real launch, then 1.0.0 (npm run release -- major).
# Windows (and with --linux the Linux build) is built locally. macOS, Linux and Android can be added from
# GitHub Actions afterwards: node ../scripts/release_builds.mjs (see ../docs/RELEASEN.md; needs --world).
set -e
cd "$(dirname "$0")"
# Windows (Git Bash, or npm's sh): gh is often not on PATH; look in the standard install folders (#141).
# Stop here when it is nowhere, before a version bump and a long build that cannot be published.
if ! command -v gh >/dev/null 2>&1; then
  for d in "/c/Program Files/GitHub CLI" "/mnt/c/Program Files/GitHub CLI" "/c/Program Files (x86)/GitHub CLI"     "$(cygpath -u "$ProgramFiles" 2>/dev/null)/GitHub CLI" "$(cygpath -u "$LOCALAPPDATA" 2>/dev/null)/Programs/GitHub CLI"; do
    [ -x "$d/gh.exe" ] && PATH="$PATH:$d" && break
  done
fi
command -v gh >/dev/null 2>&1 || { echo "gh (GitHub CLI) not found on PATH or in Program Files/GitHub CLI: install it or add it to PATH."; exit 127; }
USAGE="usage: npm run release -- patch|minor|major|current [--linux] [--web] [--steam] [--world]"
BUMP=""; LINUX=""; WEB=""; STEAM=""; WORLD=""
for a in "$@"; do
  case "$a" in
    patch|minor|major|current) [ -z "$BUMP" ] || { echo "$USAGE"; exit 1; }; BUMP="$a" ;;
    --linux) LINUX=1 ;;
    --web) WEB=1 ;;
    --steam) STEAM=1 ;;
    --world) WORLD=1 ;;
    *) echo "$USAGE"; exit 1 ;;
  esac
done
[ -n "$BUMP" ] || { echo "$USAGE"; exit 1; }

if [ -n "$(git status --porcelain -- .. ':!../.claude')" ]; then
  echo "Commit or stash your changes first - a release is built from a clean tree."
  exit 1
fi

# De releasegate (ADR 0034) is de poort: bewijs dat performance, beeld, design, regels en
# de AI-code-review op deze commit zijn gedaan. Het rapport komt van
# `node scripts/release_gate.mjs --stage=auto --from=<vorige tag>` (docs/RELEASEGATE.md).
# Nooduitgang voor een hotfix door de eigenaar: GDE_RELEASE_SKIP_GATE=1 (luid gemeld).
GATE_OK=""
if [ "${GDE_RELEASE_SKIP_GATE:-}" = "1" ]; then
  echo "LET OP: releasegate overgeslagen (GDE_RELEASE_SKIP_GATE=1); er is GEEN bewijs voor performance, beeld, design, regels en review."
else
  echo "Releasegate verifiëren (bewijs op deze commit) ..."
  ( cd .. && node scripts/release_gate.mjs --verify --allow-release-commit ) || { echo "De releasegate is niet groen op deze commit: geen release. Draai eerst 'node scripts/release_gate.mjs --stage=auto --from=<vorige tag>' inclusief de review, of gebruik GDE_RELEASE_SKIP_GATE=1 als de eigenaar dat goedkeurt."; exit 1; }
  GATE_OK=1
fi

# De tag gaat niet op een commit die de suite niet haalt (#576). Zelfde selectie als CI;
# de zware wereldchecks en de Electron-verhaaltest blijven voor de coördinator.
# Nooduitgang voor een hotfix: GDE_RELEASE_SKIP_TESTS=1 (dan zegt de uitvoer dat ook).
# Is de releasegate groen, dan is de lichte suite daar al in gedraaid (fase static) en
# draaien we hem niet nog een keer.
if [ "${GDE_RELEASE_SKIP_TESTS:-}" = "1" ]; then
  echo "LET OP: tests overgeslagen (GDE_RELEASE_SKIP_TESTS=1); de suite is NIET gedraaid."
elif [ -n "$GATE_OK" ]; then
  echo "Tests: gedekt door de releasegate (fase static); de losse CI-selectie wordt niet dubbel gedraaid."
else
  echo "Tests (CI-selectie) vóór de release ..."
  ( cd .. && node scripts/run_tests.mjs ) || { echo "De suite is rood: geen release. Repareer eerst, of gebruik GDE_RELEASE_SKIP_TESTS=1 als de eigenaar dat goedkeurt."; exit 1; }
fi

if [ "$BUMP" != "current" ]; then
  npm version "$BUMP" --no-git-tag-version >/dev/null
  # android/package.json is het toolpakket van de Android-build; release_docs_test eist dat die
  # versie gelijk is aan desktop/package.json. De APK-versie zelf komt uit
  # android/version.properties (android/scripts/version.mjs), dat de Android-workflow uit de tag zet.
  node -e 'const fs=require("fs");const v=process.argv[1];for(const p of ["../android/package.json","../android/package-lock.json"]){const j=JSON.parse(fs.readFileSync(p,"utf8"));j.version=v;if(j.packages&&j.packages[""])j.packages[""].version=v;fs.writeFileSync(p,JSON.stringify(j,null,2)+"\n");}' "$(node -p "require('./package.json').version")"
fi
VERSION="$(node -p "require('./package.json').version")"
TAG="v$VERSION"

# every release needs a hand-written changelog entry in ../CHANGELOG.md:
# a "## [X.Y.Z]" section (move the [Unreleased] notes there first)
CHANGES="$(node scripts/changelog_section.cjs "$VERSION")"
if [ -z "$(printf '%s' "$CHANGES" | tr -d '[:space:]')" ]; then
  echo "No changelog entry for $VERSION in CHANGELOG.md - add a '## [$VERSION] - date' section first."
  if [ "$BUMP" != "current" ]; then git checkout -- package.json package-lock.json ../android/package.json ../android/package-lock.json; fi
  exit 1
fi
if git rev-parse -q --verify "refs/tags/$TAG" >/dev/null; then
  echo "Tag $TAG already exists - pick a new version."
  exit 1
fi
if [ "$BUMP" != "current" ]; then
  git add package.json package-lock.json ../android/package.json ../android/package-lock.json
  git commit -q -m "Release $TAG"
fi

# De review is op de code-commit gedaan; deze versiecommit raakt alleen release-metadata.
# Laat de poort dat expliciet controleren voordat er gebouwd wordt (ADR 0034).
if [ "${GDE_RELEASE_SKIP_GATE:-}" != "1" ]; then
  ( cd .. && node scripts/release_gate.mjs --verify --allow-release-commit ) || { echo "De releasegate keurt de versiecommit niet goed: geen release."; exit 1; }
fi

echo "Building GDE Groningen $VERSION ..."
export GDE_RELEASE_BUILD=1 # the stage stamps this as a release build (no 'ontwikkelbouw' in the menu)
rm -rf dist
# a macOS dmg can only be built on a Mac: on Windows (Git Bash) this release is Windows-only
# and the dmg is added later from a Mac (`gh release upload`)
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) MAC="" ;; *) MAC=1 ;; esac
if [ -n "$MAC" ]; then
  npm run dist:mac
else
  npm run stage
fi
# GDE_WIN_PORTABLE_ONLY=1: lokaal alleen de portable (makensis faalt op sommige pc's); installer en zip daarna met .github/workflows/windows-release.yml
if [ "${GDE_WIN_PORTABLE_ONLY:-}" = "1" ]; then npx electron-builder --win portable --x64; else npx electron-builder --win --x64; fi
DMG="dist/GDE-Groningen-$VERSION-mac.dmg"
# Windows (ADR 0061): installer en zip pakken maar één keer uit; de portable pakt bij elke start 575 MB uit (#1459) en blijft voor wie geen installatie wil
SETUP="dist/GDE-Groningen-$VERSION-windows-setup.exe"
WINZIP="dist/GDE-Groningen-$VERSION-windows.zip"
EXE="dist/GDE-Groningen-$VERSION-windows-portable.exe"
if [ "${GDE_WIN_PORTABLE_ONLY:-}" = "1" ]; then SETUP=""; WINZIP=""; fi
for f in $SETUP $WINZIP "$EXE"; do
  [ -s "$f" ] || { echo "Build output missing: $f"; exit 1; }
done
UPLOADS="$SETUP $WINZIP $EXE"
if [ -n "$MAC" ]; then
  [ -f "$DMG" ] || { echo "Build output missing: $DMG"; exit 1; }
  UPLOADS="$DMG $UPLOADS"
fi

if [ -n "$LINUX" ]; then
  # builds on macOS without Docker or Rosetta: the AppImage toolset 1.0.3
  # (package.json toolsets.appimage) has native tools; the legacy 0.0.0 one
  # ships an x86_64-only mksquashfs
  npx electron-builder --linux
  APPIMAGE="dist/GDE-Groningen-$VERSION-x86_64.AppImage"
  TARGZ="dist/GDE-Groningen-$VERSION-linux.tar.gz"
  [ -f "$APPIMAGE" ] && [ -f "$TARGZ" ] || { echo "Linux build output missing"; exit 1; }
  UPLOADS="$UPLOADS $APPIMAGE $TARGZ"
fi

if [ -n "$WORLD" ]; then
  # the staged map tiles for a build on another machine (GDE_PREBUILT_WORLD): the tiles are data, no secrets
  tar czf dist/gde-world.tgz -C build/game world
  UPLOADS="$UPLOADS dist/gde-world.tgz"
fi

WEBZIP=""
if [ -n "$WEB" ]; then
  # stages into ../web-dist itself (build/ stays as it is)
  npm run web:zip
  WEBZIP="../GDE-Groningen-$VERSION-web.zip"
  [ -f "$WEBZIP" ] || { echo "Web zip missing"; exit 1; }
  rm -rf ../web-dist
fi

if [ -n "$STEAM" ]; then
  node ../steam/copy-builds.mjs
fi

git tag -a "$TAG" -m "GDE Groningen $VERSION"
git push -q
git push -q origin "$TAG"

PRE=""
case "$VERSION" in 0.*) PRE="--prerelease" ;; esac
LINUX_NOTES=""
if [ -n "$LINUX" ]; then
  LINUX_NOTES="**Linux en Steam Deck** (x64, ook niet ondertekend): download \`GDE-Groningen-$VERSION-x86_64.AppImage\`,
maak hem uitvoerbaar (rechtsklik > Eigenschappen > Uitvoerbaar, of \`chmod +x\`) en start hem. Op de Steam Deck:
download hem in de bureaubladmodus en zet hem met **Aan Steam toevoegen** in de Gamemodus. Liever geen AppImage?
Pak \`GDE-Groningen-$VERSION-linux.tar.gz\` uit en start \`gde-groningen\`.

"
fi
# collaborators are mentioned only in the comment on the standing issue (not in the release notes)
REPO_SLUG="$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null)"
OWNER_LOGIN="${REPO_SLUG%%/*}"
MENTIONS="$(gh api "repos/$REPO_SLUG/collaborators" --jq '[.[] | "@" + .login] | join(" ")' 2>/dev/null || true)"
if [ -n "$MAC" ]; then
  MAC_NOTES="**macOS** (Apple Silicon en Intel): open \`GDE-Groningen-$VERSION-mac.dmg\` en sleep GDE Groningen naar Programma's.
De eerste keer: open de app, klik **Gereed** bij de melding, ga naar **Systeeminstellingen > Privacy en beveiliging**
en klik onderaan op **Open toch**. Daarna start hij gewoon.

"
else
  MAC_NOTES="**macOS:** voor deze versie is er nog geen dmg; die volgt later.

"
fi
NOTES="$(mktemp)"
cat > "$NOTES" <<EOF
## GDE Groningen – Zomer vol misdaad $VERSION

$CHANGES

## Installeren

> **Let op: deze bestanden zijn niet ondertekend.** GDE Groningen is een gratis
> hobbyproject zonder betaalde Apple- of Microsoft-certificaten. Daarom
> waarschuwen Windows en macOS de eerste keer; de stappen hieronder laten
> zien hoe je hem toch opent.

**Windows** (64-bit), kies er één:
- **Installer (aanbevolen):** \`GDE-Groningen-$VERSION-windows-setup.exe\`. Dubbelklik: hij installeert het spel alleen voor jou
  (geen beheerdersrechten nodig), zet een snelkoppeling op het bureaublad en in Start en start het spel. Verwijderen kan via
  Instellingen > Apps; je saves blijven dan staan.
- **Zip, zonder installatie:** \`GDE-Groningen-$VERSION-windows.zip\`. Rechtsklik > **Alles uitpakken**, open de map en start
  \`GDE Groningen.exe\`.
- **Portable:** \`GDE-Groningen-$VERSION-windows-portable.exe\`. Eén bestand, maar dat pakt zich bij elke start opnieuw uit:
  het starten duurt daardoor minuten. Neem liever de installer of de zip.

Zegt Windows "Windows heeft uw pc beveiligd"? Klik op **Meer info** en dan **Toch uitvoeren**.

De sha256 van de Windows-builds en van \`gde-world.tgz\` staat in \`SHA256SUMS.txt\`; controleer met
\`sha256sum -c SHA256SUMS.txt\` (macOS: \`shasum -a 256 -c\`). De builds voor macOS, Linux en Android
worden door Actions gemaakt en staan niet in dat bestand.

${MAC_NOTES}${LINUX_NOTES}Speelde je al een eerdere versie? Je saves en instellingen blijven gewoon staan.
Op de Mac kun je de oude app daarna uit Programma's weggooien.

EOF
# sha256 van wat dit script uploadt, zodat een speler kan controleren wat hij downloadt (#483).
# De Actions-builds (macOS, Linux, Android) komen later binnen en staan er bewust niet in.
HASHES="dist/SHA256SUMS.txt"
: > "$HASHES"
for f in $UPLOADS; do
  node ../scripts/release_hashes.mjs "$f" >> "$HASHES" || { echo "sha256 van $f mislukt"; exit 1; }
done
# De release wordt in één keer met alle bestanden aangemaakt. De eigenaar kan in
# GitHub (Settings → General → Releases) "immutable releases" aanzetten; dat staat
# nu nog uit (gemeten `immutable:false`, zie docs/RELEASEN.md) en is een
# eigenaarsbesluit, geen technische grendel in dit script. Met of zonder die
# instelling werkt deze aanroep; bij een mislukte upload blijven de builds in
# dist/ staan.
# GitHub weigert notities boven 125000 tekens (HTTP 422): gebruik dan korte notities met een link naar de changelog
if [ "$(wc -c < "$NOTES")" -gt 120000 ]; then
  echo "Releasenotities zijn te lang voor GitHub; korte notities met link naar CHANGELOG.md."
  SHORT="$(mktemp)"
  { echo "## GDE Groningen – Zomer vol misdaad $VERSION"; echo; echo "De volledige lijst met wijzigingen staat in de [changelog](https://github.com/$REPO_SLUG/blob/$TAG/CHANGELOG.md)."; echo; sed -n '/^## Installeren/,$p' "$NOTES"; } > "$SHORT"
  mv "$SHORT" "$NOTES"
fi
gh release create "$TAG" --title "GDE Groningen $VERSION" --notes-file "$NOTES" $PRE $UPLOADS "$HASHES" \
  || { echo "Release aanmaken of uploaden mislukt (builds stay in dist/)"; exit 1; }
rm -f "$NOTES"
# update/latest.json (ADR 0058): daaruit leest het spel dat er een nieuwere versie is, met de downloadlinks van wat nu op de release staat
( cd .. && node scripts/update_manifest.mjs "$TAG" --push ) || echo "update/latest.json bijwerken mislukt; draai later: node scripts/update_manifest.mjs $TAG --push"
# the comment on the standing issue notifies the mentioned collaborators
NOTIFY_ISSUE="${NOTIFY_ISSUE:-116}"
if [ -n "$NOTIFY_ISSUE" ] && [ -n "$MENTIONS" ]; then
  gh issue comment "$NOTIFY_ISSUE" --body "Nieuwe versie $VERSION is beschikbaar om te proberen: https://github.com/$REPO_SLUG/releases/tag/$TAG
$MENTIONS" >/dev/null 2>&1 || echo "could not notify on issue $NOTIFY_ISSUE"
fi
# keep the disk free: the builds are on GitHub now
rm -rf dist build
echo "Released $TAG"
if [ -n "$WEBZIP" ]; then
  echo "Web zip (local only, not uploaded): $(cd .. && pwd)/GDE-Groningen-$VERSION-web.zip"
fi
if [ -n "$STEAM" ]; then
  echo "Steam content ready in $(cd ../steam && pwd)/content (upload: see steam/README.md)"
fi
