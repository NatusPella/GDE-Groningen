#!/bin/sh
# De nieuwste gebouwde wereld voor de zware audits en de verhaaltest (#1505): eerst de artifacts gde-world en
# gde-province-cache van de nieuwste geslaagde world-build-run (of van RUN), anders het asset gde-world.tgz van de
# nieuwste release (dan zonder ruwe data: province_test en ring_probe melden dat). Schrijft naar <doel>:
#   gde-world.tgz, [gde-province-cache.tgz] en bron.txt (wat er is gebruikt; komt in de samenvatting).
#   GH_TOKEN moet gezet zijn; GITHUB_REPOSITORY komt van de runner.
#   sh scripts/ci/fetch_world.sh <doel> [run-id]
set -u
DOEL="$1"; RUN="${2:-}"
mkdir -p "$DOEL"
BRON=""
if [ -z "$RUN" ]; then
  RUN="$(gh run list --repo "$GITHUB_REPOSITORY" --workflow world-build.yml --status success --limit 20 --json databaseId,createdAt -q 'sort_by(.createdAt) | reverse | .[0].databaseId' 2>/dev/null || true)"
fi
if [ -n "$RUN" ] && gh run download "$RUN" --repo "$GITHUB_REPOSITORY" -n gde-world -D "$DOEL/w" 2>/dev/null && [ -s "$DOEL/w/gde-world.tgz" ]; then
  mv "$DOEL/w/gde-world.tgz" "$DOEL/gde-world.tgz"
  BRON="world-build run $RUN"
  if gh run download "$RUN" --repo "$GITHUB_REPOSITORY" -n gde-province-cache -D "$DOEL/r" 2>/dev/null && [ -s "$DOEL/r/gde-province-cache.tgz" ]; then
    mv "$DOEL/r/gde-province-cache.tgz" "$DOEL/gde-province-cache.tgz"
    BRON="$BRON (met ruwe data)"
  else
    BRON="$BRON (ruwe data verlopen of afwezig)"
  fi
else
  TAG="$(gh release list --repo "$GITHUB_REPOSITORY" --limit 1 --json tagName -q '.[0].tagName')"
  echo "geen bruikbare world-build-run; wereld uit release $TAG"
  gh release download "$TAG" --repo "$GITHUB_REPOSITORY" --pattern gde-world.tgz --dir "$DOEL" || { echo "Geen wereld te vinden."; exit 1; }
  BRON="release $TAG (zonder ruwe data)"
fi
echo "$BRON" > "$DOEL/bron.txt"
echo "wereld uit: $BRON"
