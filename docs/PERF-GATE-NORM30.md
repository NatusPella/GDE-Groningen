# Perf draaien op deze pc: de 30-fps-norm (ADR 0079)

Korte commando's voor de coördinator. Achtergrond: [ADR 0079](../.specs-fire/standards/adr/0079-dertig-fps-op-de-mediane-steam-pc.md),
[REFERENTIEHARDWARE.md](REFERENTIEHARDWARE.md), [RELEASEGATE.md](RELEASEGATE.md). Alleen op een **stille machine** (geen andere Electron,
geen zware node-scripts; ADR 0072), met een gestagede build (`cd desktop && npm run stage`, of `GDE_GAME_DIR` naar een recente stage).

## Zonder Electron: config en plan controleren

```
node scripts/norm30_test.mjs                                   # regels, config, extrapolatie, oordeel, kijkafstanden, pop-in, plan
node scripts/perf/norm30.mjs --dry-run                         # het meetplan (throttle, GPU-factor, routes, preset) van de standaardstand
node scripts/perf/norm30.mjs --dry-run --kandidaten            # idem voor alle kandidaat-standen
```

## In de releasegate

```
node scripts/release_gate.mjs --stage=perf --perf-wacht=20     # perf-fase: 30-fps-norm (blokkerend) + oude norm en baseline
node scripts/release_gate.mjs --stage=perf --norm30-dir=<map>  # een bewaarde norm30-meting opnieuw beoordelen
```

Extra argumenten voor de meting: `GDE_RELEASE_NORM30_ARGS="--stand=middel"` (of `--zonder-popin` alleen voor een proef: dan is de uitslag onvolledig).

## Los meten

```
node scripts/perf/norm30.mjs --out=.scr/norm30 --stil=20       # standaardstand, referentie (1,5x) en zwak (2x), plus pop-in
node scripts/perf/norm30.mjs --out=.scr/norm30 --profielen=referentie --stand=vlot-zonder-schaduw
node scripts/perf/norm30.mjs --out=.scr/norm30-kand --kandidaten --stil=20   # de standaardstand kiezen: van Ultra naar goedkoop, stopt bij de eerste groene
node scripts/perf/norm30.mjs --rapport --out=.scr/norm30       # alleen het oordeel opnieuw uit de bewaarde runs
```

Uitvoer: `<out>/norm30-<stand>-<profiel>.json` (de perf-run met `routes.<naam>.series`), `<out>/popin/popin-norm30-<stand>.json`,
`<out>/norm30-rapport.json` en `.md`. Exit 0 groen, 1 rood, 2 fout in config of argumenten, 3 onvolledig.

Duur: per profiel ca. 4 minuten (laden, 3 routes van 45 s plus foot), de pop-in ca. 2 minuten; met beide profielen ca. 10 tot 12 minuten.

## Het rapport lezen

- **Gemeten** = de frames op deze pc met de CPU-throttle van het profiel. **Geëxtrapoleerd** = per frame max(interval, werk, GPU-ms x GPU-factor).
- Een trage frame (> 33,8 ms) krijgt een bron als de hook die kon zien: `gc` (de heap zakte meer dan 2 MB), `shader` (een nieuw programma),
  `streaming` (tegelwerk in de wachtrij). Boven 41,6 ms is een bron verplicht; boven 100 ms is het altijd rood.
- Haalt de standaardstand de norm niet: draai `--kandidaten`. Haalt geen kandidaat hem met de kijkafstanden, dan staat dat in het rapport met de cijfers
  per kandidaat; de kijkafstanden en de norm worden **niet** verlaagd zonder besluit van de eigenaar.

## Wat dit niet test

- Geen echte referentie-pc: de CPU is gethrottled, de GPU geëxtrapoleerd (zie de onzekerheid in REFERENTIEHARDWARE.md).
- In Actions (`perf-metingen.yml`, Linux met software-GL) zeggen fps niets; de norm draait daar bewust niet, alleen `norm30_test.mjs` in CI.
