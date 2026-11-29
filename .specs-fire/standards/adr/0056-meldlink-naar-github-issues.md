# 0056 - Meld-link naar GitHub-Issues

- **Status:** besloten
- **Datum:** 2026-11-29
- **Spec:** [ui-taal.md](../ui-taal.md), [constitution.md](../constitution.md) (regel 4 in AGENTS.md)
- **Besloten door:** de eigenaar (29-11-2026)

## Context

Spelers melden fouten en feedback via de GitHub-repo van het project, in het tabblad Issues. De sjablonen
staan klaar. Constitution 4 zegt dat het spel niets naar externe diensten stuurt; de netwerkregel in
`scripts/release/rules_audit.mjs` keurt elk nieuw webadres in `game/js`.

## Besluit

- `game/js/reportlink.js` bevat het enige adres: `https://github.com/NatusPella/GDE-Groningen/issues/new/choose`,
  zonder querystring. Er gaan geen spelergegevens in de URL (geen versie, instellingen of systeeminfo): de
  speler plakt de technische info (Instellingen › Beeld › Technische info › Kopiëren, met versie) zelf in het formulier.
- Het is een link die de speler zelf aanklikt, geen opvraag door het spel. Electron: `window.open` loopt langs
  `setWindowOpenHandler` en `desktop/externurl.cjs` (alleen http en https) naar `shell.openExternal`;
  web: een nieuw tabblad met `noopener,noreferrer`.
- De uitzondering staat in `NETWERK_GOEDGEKEURD` (rules_audit.mjs) met host `github.com` voor alleen `reportlink.js`.
- Plekken: hoofdmenu (laatste, kleine rij), Instellingen › Beeld › Diagnose, het venster Technische info en
  Over › Problemen. Niet tijdens een film of lopende missie (`meldMag`).

## Afgewezen

- **Een formulier in het spel dat zelf naar een dienst stuurt**: in strijd met constitution 4.
- **Versie en systeeminfo in de URL voorinvullen**: persoonlijke en apparaatgegevens in een adres; de speler houdt de controle door zelf te plakken.
- **`mailto:`**: `externurl.cjs` weigert het bewust, en een mailadres in het spel is een persoonsgegeven.

## Gevolgen

- Een tweede GitHub-adres of een querystring faalt in `scripts/reportlink_test.mjs` en in de netwerkregel.
