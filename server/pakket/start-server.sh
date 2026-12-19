#!/bin/sh
# GDE Groningen: dedicated server starten (Linux en macOS).
# Runtime: eerst Node.js (versie 22 of nieuwer), anders het geinstalleerde spel zelf met ELECTRON_RUN_AS_NODE=1 (zet GDE_EXE op het pad).
cd "$(dirname "$0")" || exit 1
if command -v node >/dev/null 2>&1; then
  exec node --no-warnings server/gde-server.mjs "$@"
fi
if [ -n "$GDE_EXE" ] && [ -x "$GDE_EXE" ]; then
  ELECTRON_RUN_AS_NODE=1 exec "$GDE_EXE" --no-warnings server/gde-server.mjs "$@"
fi
echo "Er is geen Node.js gevonden. Installeer Node.js 22 of nieuwer, of zet GDE_EXE op het pad van het spel." >&2
exit 1
