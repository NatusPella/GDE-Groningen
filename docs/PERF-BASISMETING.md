# Stille basismeting: draaiboek (#1613)

Doel: één keer op een stille machine meten hoe het spel loopt (fps, haperingen, laadtijd, heap en GC), zodat elk prestatiebesluit een nulmeting heeft.
De cijfers van 13-12 en 20-12 komen van een belaste machine (andere Electron-instanties, 8 tot 17 fps) en zijn daarom alleen bruikbaar als richting.
**Status: scriptopzet en draaiboek staan klaar; er is niets gemeten.** De meting is exclusief en hoort bij de coördinator (AGENTS.md).

## Voorwaarden (toetsbaar)

- Geen enkele andere Electron-instantie, CPU onder 10%, minstens 5 GB schijf vrij: `node scripts/perf/basismeting_plan.mjs --stil-check` (exit 0 is stil).
- Een verse stage van de te meten commit (`desktop/build/game`), de wereld van dezelfde worktree. Geen agents die tegelijk bouwen.
- Een uur exclusief (zie de vraag in #1613: wanneer mag de pc een uur vrij?). Het plan geeft per stap de duur.

## Plan

`node scripts/perf/basismeting_plan.mjs --game-dir=desktop/build/game --out=.scr/basis` drukt de stappen af (zonder te draaien; `--json` voor machines):

1. `fps-laad`: `fpslaad.mjs` met drie ronden, stad dag en nacht, platteland, water, binnen; fps gemiddeld, p5, p1, langste beeld, beelden boven 50 ms, laadtijd tot spel-gestart.
2. `norm`: `norm30.mjs` op het referentieprofiel met regelaar (geen beeld boven 100 ms, geen dip onder 20 fps).
3. `ladder`: `ladder.mjs` met `--auto`, de kosten per kwaliteitsniveau.
4. `heap-gc`: een run met `GDE_JS_FLAGS=--trace-gc` (alleen ontwikkelrun), daarna `gc_summary.mjs`: heap 1,1 tot 2,0 GB en de major GC als bron van pieken.
5. `laadcheck`: `loadcheck.mjs` met dezelfde build als A en B, voor de ruisvloer van de laadtijd.

Elke stap schrijft naar `<out>`; `meetRecord` in het script legt per stap commit, datum en of de machine stil was vast. Een meting op een niet-stille machine telt niet als basis.

## Wat de basis oplevert

- De nulmeting voor #1534, #1040, #1321, #1317 en #804; een besluit "60 fps stabiel" krijgt een getal in plaats van een vermoeden.
- Niet gedekt door dit plan: de spawnlus (eerst het punt, dan het voertuig), een lokale tijdmeting per verhaalstap en Samen spelen over internet met echte spelers. Die blijven open in #1613.

## Samen spelen

Alles lokaal per speler; er gaat niets naar buiten (constitution 4).
