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
#   --server  also build the dedicated-server zip for Windows (GDE-Groningen-<version>-server-windows.zip, #1460) and upload it;
#             the Linux and macOS server zips come from the Actions workflows (linux-release.yml, mac-release.yml)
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
# vanaf 0.75.0 is de release de Godot-game: een tag vX.Y.Z start godot-release.yml (ADR 0114); dit script brengt alleen 0.74.x uit
case "$(sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' "$(dirname "$0")/package.json" | head -1):${1:-}" in
  0.[0-6]*:*|0.7[0-4].*:patch) ;;
  *) echo "Vanaf 0.75.0 geen JavaScript-release meer (ADR 0114, docs/RELEASEN.md)."; exit 1 ;;
esac
cd "$(dirname "$0")"
# Windows (Git Bash, or npm's sh): gh is often not on PATH; look in the standard install folders (#141).
# Stop here when it is nowhere, before a version bump and a long build that cannot be published.
if ! command -v gh >/dev/null 2>&1; then
  for d in "/c/Program Files/GitHub CLI" "/mnt/c/Program Files/GitHub CLI" "/c/Program Files (x86)/GitHub CLI"     "$(cygpath -u "$ProgramFiles" 2>/dev/null)/GitHub CLI" "$(cygpath -u "$LOCALAPPDATA" 2>/dev/null)/Programs/GitHub CLI"; do
    [ -x "$d/gh.exe" ] && PATH="$PATH:$d" && break
  done
fi
command -v gh >/dev/null 2>&1 || { echo "gh (GitHub CLI) not found on PATH or in Program Files/GitHub CLI: install it or add it to PATH."; exit 127; }
USAGE="usage: npm run release -- patch|minor|major|current [--linux] [--web] [--steam] [--world] [--server]"
BUMP=""; LINUX=""; WEB=""; STEAM=""; WORLD=""; SERVER=""
for a in "$@"; do
  case "$a" in
    patch|minor|major|current) [ -z "$BUMP" ] || { echo "$USAGE"; exit 1; }; BUMP="$a" ;;
    --linux) LINUX=1 ;;
    --web) WEB=1 ;;
    --steam) STEAM=1 ;;
    --world) WORLD=1 ;;
    --server) SERVER=1 ;;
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
  # Nooduitgang alleen met akkoord van de eigenaar vastgelegd in GDE_RELEASE_SKIP_AKKOORD (#1612).
  ( cd .. && node scripts/release/skip_gate.mjs ) || exit 1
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
export GDE_WASM="${GDE_WASM:-1}" # de Rust-rekenkernen (ADR 0076) horen in een release: zonder verse .wasm stopt de stage (GDE_WASM=0 slaat ze bewust over)
export GDE_AUDIO_OPUS="${GDE_AUDIO_OPUS:-1}" # #1644: het geluid in de stage naar Opus (kleinere download); zonder ffmpeg overgeslagen met een melding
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

if [ -n "$SERVER" ]; then
  # De dedicated server (#1460): alleen JavaScript, geen Electron en geen wereld. De rooktest start het uitgepakte pakket als echt
  # proces met een nep-client; faalt hij, dan gaat er geen release uit. docs/DEDICATED-SERVER.md is de handleiding in het pakket.
  ( cd .. && node scripts/server_pakket_test.mjs && node scripts/coop/server_smoke_test.mjs ) || { echo "De serverrooktest is rood: geen release."; exit 1; }
  ( cd .. && node scripts/server_pakket.mjs --platform=windows --versie="$VERSION" --uit=desktop/dist ) || { echo "Serverpakket bouwen mislukt."; exit 1; }
  SERVERZIP="dist/GDE-Groningen-$VERSION-server-windows.zip"
  [ -s "$SERVERZIP" ] || { echo "Build output missing: $SERVERZIP"; exit 1; }
  UPLOADS="$UPLOADS $SERVERZIP"
fi

if [ -n "$WORLD" ]; then
  # the staged map tiles for a build on another machine (GDE_PREBUILT_WORLD): the tiles are data, no secrets
  tar czf dist/gde-world.tgz -C build/game world
  UPLOADS="$UPLOADS dist/gde-world.tgz"
fi

WEBZIP=""
if [ -n "$WEB" ]; then
  # stages into ../web-dist itself (build/ stays as it is)
  # #1614: de webzip is een extra en mag de release niet halverwege breken (geen zip-programma op Windows, itch.io-limiet,
  # ffmpeg weg): bij een fout meldt het script dat en gaat de release door; draai later `npm run web:zip`.
  WEBZIP="../GDE-Groningen-$VERSION-web.zip"
  # ADR 0055/0059 (docs/TELLING-29-11.md): de webzip telt net als de Pages-versie met de GoatCounter-code van het spel;
  # standaard natuspella, een lege waarde (GDE_COUNTER_CODE= npm run release ...) zet de telling in deze bouw uit.
  if ! GDE_COUNTER_CODE="${GDE_COUNTER_CODE-natuspella}" npm run web:zip || [ ! -f "$WEBZIP" ]; then
    echo "WAARSCHUWING: webzip mislukt; de release gaat door zonder. Draai later: cd desktop && npm run web:zip"
    WEBZIP=""
  fi
  rm -rf ../web-dist
fi

if [ -n "$STEAM" ]; then
  node ../steam/copy-builds.mjs
fi

git tag -a "$TAG" -m "GDE Groningen $VERSION"
# main laat geen directe push toe: eerst de tag (die de commit meeneemt), dan de releasecommit via een pull request
git push -q origin "$TAG"
node ../scripts/release/via_pr.mjs "release-$TAG" "Release $TAG" || echo "PR voor de releasecommit mislukt; draai later: node scripts/release/via_pr.mjs release-$TAG \"Release $TAG\""

PRE=""
case "$VERSION" in 0.*) PRE="--prerelease" ;; esac
# collaborators are mentioned only in the comment on the standing issue (not in the release notes)
REPO_SLUG="$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null)"
OWNER_LOGIN="${REPO_SLUG%%/*}"
MENTIONS="$(gh api "repos/$REPO_SLUG/collaborators" --jq '[.[] | "@" + .login] | join(" ")' 2>/dev/null || true)"
# sha256 van wat dit script uploadt, zodat een speler kan controleren wat hij downloadt (#483).
# Losse Actions-builds (Windows, macOS, Linux, Android) werken SHA256SUMS.txt na hun upload bij via
# scripts/release/update_sha256sums.mjs en voegen SLSA build provenance toe (`gh attestation verify`).
HASHES="dist/SHA256SUMS.txt"
: > "$HASHES"
for f in $UPLOADS; do
  node ../scripts/release_hashes.mjs "$f" >> "$HASHES" || { echo "sha256 van $f mislukt"; exit 1; }
done
# Notities (#1505): dezelfde bouwer als release.yml (scripts/release/release_notes.mjs): korte samenvatting,
# installatieregels, teststand en gate, downloads met sha256 en de VOLLEDIGE changelogsectie. Past die niet
# in de 125000 tekens van GitHub, dan wordt hij ingekort en staat de hele log als bijlage CHANGELOG-<versie>.md.
# Geen namen of @-vermeldingen in de notities; die gaan alleen als comment op de vaste issue.
NOTES="$(mktemp)"
GATE_FILE=""; [ -f ../release/gate-bewijs.json ] && GATE_FILE="../release/gate-bewijs.json"
if [ "${GDE_RELEASE_SKIP_GATE:-}" = "1" ]; then TESTS_TXT="NIET gedraaid (releasegate overgeslagen met GDE_RELEASE_SKIP_GATE=1)"
elif [ "${GDE_RELEASE_SKIP_TESTS:-}" = "1" ]; then TESTS_TXT="NIET gedraaid (GDE_RELEASE_SKIP_TESTS=1)"
else TESTS_TXT="de releasegate (fase static met de volledige suite) of de CI-selectie was groen vóór de bouw (lokale release)"; fi
FILE_LIST="$(printf '%s' "$UPLOADS" | tr -s ' ' ',' | sed 's/^,//;s/,$//')"
node ../scripts/release/release_notes.mjs --tag="$TAG" --bestanden="$FILE_LIST" --gate="$GATE_FILE" --repo="$REPO_SLUG" --tests="$TESTS_TXT" --out="$NOTES" --log-uit=dist   || { echo "Releasenotities bouwen mislukt (staat de sectie in CHANGELOG.md?)"; exit 1; }
UPLOADS="$UPLOADS dist/CHANGELOG-$VERSION.md"
# De release wordt in één keer met alle bestanden aangemaakt. De eigenaar kan in GitHub (Settings -> General -> Releases)
# "immutable releases" aanzetten; dat staat nu nog uit (gemeten `immutable:false`, zie docs/RELEASEN.md) en is een
# eigenaarsbesluit, geen technische grendel in dit script. Bij een mislukte upload blijven de builds in dist/ staan.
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
