# Stille basismeting: draaiboek (#1613)

Doel: één keer op een stille machine meten hoe het spel loopt (fps, haperingen, laadtijd, heap en GC), zodat elk prestatiebesluit een nulmeting heeft.
De oude cijfers van 13-12 en 20-12 komen van een belaste machine (andere Electron-instanties, 8 tot 17 fps) en zijn daarom alleen bruikbaar als richting.
**Status: op 22-12 geldig gemeten (met `GDE_ELECTRON_GPU=apart`): stabiel 60 fps wordt alleen binnen gehaald.** De meting is exclusief (AGENTS.md).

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

## Uitkomsten 22-12-2026

Doel (ADR 0095): stabiel 60 fps, dus p50 <= 16,8 ms en p99 <= 20 ms, niets boven 100 ms. **Niet gehaald**, behalve binnen.

Vier eerdere pogingen op dezelfde dag tellen niet en zijn verwijderd: de GPU bleef op lage klok (scherm uit, daarna de energiestand in het NVIDIA-configuratiescherm) en het harnas startte Electron met `--in-process-gpu`, wat beelden laat overslaan (lege pagina met de vlag p50 33,3 of 16,7 / p90 33,3 ms, zonder twee keer 16,7 / 16,8 ms; met vsync uit erbij 0,2 ms). Meet altijd met `GDE_ELECTRON_GPU=apart`; fpslaad en popin volgen die nu, run.mjs en loadcheck deden dat al.

### Omstandigheden

- Spelcode van main aa45672a8 (met de G1-shaderfix), verse stage, zichtbaar venster, scherm 60 Hz, `GDE_ELECTRON_GPU=apart` (31 steekproeven van de opdrachtregel: nooit `--in-process-gpu`).
- i7-11700KF, 17 GB, RTX 3060 op 1807 MHz (p10 en p50), Hoge prestaties, energiebeheer NVIDIA op maximale prestaties. Steam, Discord en een python-proces draaiden mee.
- CPU van andere processen elke 10 s bemonsterd. **Verstoord:** de eerste fpslaad (Chrome tot 15 kernen in ronde 2 en 3); die is overgedaan en de herhaling is schoon. norm30, ladder, heap/GC en laadcheck: nooit boven 1 kern.

### fps tegenover het doel (fpslaad, stand Hoog, mediaan van 3 rondes van 15 s)

| scène | fps gem. | p50 ms (doel 16,8) | p99 ms (doel 20) | langste ms (doel 100) | >50 ms | hoofdthread p50 ms |
|---|---|---|---|---|---|---|
| binnen | 60,0 | 16,7 | 17 | 17 | 0 | 12 |
| water (boot) | 49,6 | 16,7 | 50 | 83 | 4 | 17 |
| voetbalwedstrijd | 34,6 | 33,3 | 50 | 200 | 4 | 23 |
| stad dag | 33,2 | 33,3 | 67 | 100 | 18 | 26 |
| platteland (auto) | 31,6 | 33,3 | 100 | 183 | 25 | 25 |
| stad nacht | 29,0 | 33,3 | 67 | 83 | 32 | 29 |

- 724 tot 747 shaderprogramma's in totaal (voor de G1-fix 2401), geen consolefouten.
- Ladder (4 rondes, lopend door het centrum, na opwarmen): Laag 59, Midden 57, Hoog 58, Ultra 55 fps; p99 33 ms, 1%-low 27 tot 30; hoofdthread 14 tot 18 ms, GPU 6 tot 10 ms. Alle standen binnen het tellingenbudget. Ingelopen beeld is dus veel beter dan de eerste seconden na een sprong (fpslaad).
- Heap/GC-run (zonder throttle, 60 s per route), gem. / p50 / p99 / max ms: te voet 28 / 33 / 50 / 350, ring 21 / 17 / 67 / 367, a7 26 / 17 / 67 / 250.
- norm30 (referentie 1,32x, regelaar aan): **ROOD**. p50 / p99 / max ms: ring 50 / 133 / 183, spoor 67 / 183 / 700, a7 67 / 167 / 583, te voet 67 / 133 / 267. Dit is 2 tot 3 keer trager dan de run zonder throttle, veel meer dan 1,32; waarom is niet uitgezocht (PERF-ANALYSE-21-12 zag de throttle al zwaarder uitvallen). Pop-in ook rood (a7: 41 % van de gebouwen verschijnt binnen 90 m, max 10 %).
- Laadtijd tot spel-gestart: met opwarm 43,6 tot 45,6 s, zonder (loadcheck, 6 runs) 15,4 tot 16,0 s.
- Geheugen: JS-heap 1,3 GB bij de start, 1,6 tot 2,9 GB op de routes (tot 3,8 GB in norm30); alle Electron-processen samen piek 7,3 GB werkset, 8,0 GB privé.

### Top 5 knelpunten (CPU per beeld in ms; heap/GC-run zonder throttle: te voet / ring / a7; budget van een beeld 16,7)

| # | knelpunt | CPU-kosten | toelichting |
|---|---|---|---|
| 1 | Tekenwerk op de hoofdthread (systeem `render`) | 10,7 / 8,0 / 10,5 (budget 5,5) | hoofdpas met post 5 tot 8 ms, culling 1 ms; 300 tot 460 draw calls, 0,8 tot 1,0 miljoen driehoeken |
| 2 | Streaming en wereldopbouw (`streaming`) | 6,9 / 4,8 / 5,3 (budget 2,5) | straatmeubilair, kaart volgen, gebouwen, gras |
| 3 | Pieken (haperingen) | los tot 140 | voertuigen tot 54 (149 keer op de ring), mapfollow tot 136, mapview tot 100, weer en tijd 140, HUD 192 (elk zelden) |
| 4 | Simulatie (`ai` + `traffic`) | 3,2 / 1,5 / 2,1 (budget 2,1) | loopt elk beeld mee |
| 5 | Voertuigen, HUD en UI | 2,7 / 3,6 / 3,8 (budget 2,6) | `vehicles` 0,6 / 1,7 / 2,0 |

Het hele werk per beeld was gemiddeld 24,5 / 18,8 / 23,0 ms: er moet 2 tot 8 ms af, en voor een stabiele p99 meer.

### Wat als eerste te bouwen (voorstel)

1. Minder tekenwerk op de hoofdthread: straatmeubilair en wegen samenvoegen of instancen en minder draw calls (grootste vaste post, raakt alle buitenscènes).
2. Streaming en bouw in kleinere plakken met een harde grens per beeld (mapfollow, mapview, gebouwen, voertuigmodellen): dat pakt p99 en de langste beelden.
3. Verkeer en AI op een eigen, lagere frequentie (stap 2 van ADR 0095).

Na stap 1 en 2 opnieuw meten; apart uitzoeken waarom norm30 zoveel zwaarder uitvalt, want die is de poort.

### Niet gemeten

- GC-pauzes (`--trace-gc` komt niet in het log), spawnlus, verhaalstappen, Samen spelen, andere hardware, een verpakte app.

## Haperingen en CPU in de stad (22-12, na de meting)

Gemaakt voor de geldige meting hierboven, met een onbetrouwbare GPU-klok: alleen tellingen en CPU-profielen, geen fps-oordeel.

### `WebGL: too many errors` en laat compileren (opgelost)

- Eerste echte fout: een fragmentshader compileerde niet (`'skyCapNear' : redefinition`), daarna 256 keer `useProgram: program not valid`. Oorzaak: `skylineMaterial` (scene3d.js) omhulde een al omhuld materiaal opnieuw; elke laag zette de uniforms er nog eens bij en was een nieuw programma. De betrokken torens werden niet getekend.
- Fpsroute (dezelfde stage en wereld, voor en na alleen dit): 2270 naar 745 shaderprogramma's in totaal; erbij tijdens stad-dag, stad-nacht, platteland, water, binnen, voetbal: 286, 129, 146, 4, 0, 93 naar 10, 0, 2, 4, 0, 5. Geen WebGL-meldingen meer.

### CPU-profiel stad-dag (26 s te voet, hoofdthread 28,4 s bemonsterd)

Gemaakt na de shaderfix en voor de twee versnellingen hieronder. Aandeel inclusief aanroepen; de posten overlappen.

| # | post | aandeel |
|---|---|---|
| 1 | `update3D` (alles van de 3D-kant) | 48,7 % |
| 2 | `postfx3d` render (scene tekenen) | 17,4 % |
| 3 | idle | 14,3 % |
| 4 | `updateGameplay` | 13,0 % |
| 5 | `program` (native, buiten JS) | 10,4 % |
| 6 | `syncPedestrianMeshes` | 8,2 % |
| 7 | modulaire mens: `geometryFor` (vooral `buildVolume`, kleding 7,0 %) | 7,7 % |
| 8 | `updateStreetFurniture3D` | 7,0 % |
| 9 | `projectObject` (three: scene-doorloop) | 6,5 % |
| 10 | `updateRoadSigns3D` (waarvan `roadSignsForMapSteps` 3,6 %) | 4,7 % |

Aangepakt, zonder zichtbaar verschil: kledingbouw per mens 8,4 naar 3,1 ms in Node (uitvoer bytegelijk; puntenwolk per rig bewaard, afstand als kwadraat) en `onCarriageway` met een rechthoekstoets voor de afstandsberekening. Niet opnieuw in Electron geprofileerd. Volgende kandidaten: `sliceOf` (kledingvolume.js), straatmeubilair, de scene-doorloop.

## Stap 1: tekenaanroepen (22-12, na de basismeting)

Telling per soort object met `node scripts/perf/drawcensus.mjs --game-dir=<stage> --out=<map>` (`--detail` splitst gebouwen uit). Straatmeubilair en wegen bleken al geïnstanced of samengevoegd. De grootste post was **losse gebouwmeshes**: 420 van de 850 aanroepen in de stad.

Twee oorzaken:

- Bij beelden boven 33 ms gaf de streamplanner de batcher vrijwel niets (een taak van 54 stukken stond 121 beelden open). Een lopende taak krijgt nu elk beeld minstens 0,6 ms (`MIN_JOB_MS`).
- Alleen gebouwen met |y| <= 5 mm deden mee, dus op reliëf bijna niets. Die eis is vervallen; de hoogte zit in de samengevoegde geometrie.

### Tekenaanroepen per beeld, lopend of rijdend (hoofdpas + schaduw)

| scène | voor | na | waarvan gebouwen voor → na |
|---|---|---|---|
| stad dag | 871 | 537 | 421 → 90 |
| stad nacht | 1090 | 641 | 544 → 106 |
| platteland | 700 | 420 | 340 → 69 |
| A7 | 393 | 361 | 18 → 7 |

### fps en hoofdthread (fpslaad, mediaan; voor 2 rondes, na 3; andere processen 2 tot 17% CPU)

| scène | fps voor → na | hoofdthread p50 ms voor → na |
|---|---|---|
| stad dag | 33,5 → 31,4 | 26,2 → 27,1 |
| stad nacht | 25,3 → 24,9 | 34,3 → 34,9 |
| platteland | 28,7 → 29,6 | 27,8 → 26,7 |

**Geen aantoonbare fps-winst**: de verschillen zijn kleiner dan de spreiding tussen rondes van dezelfde build (stad dag na: 29,9 tot 35,0). In de telling daalt de tijd in `renderBufferDirect` met hoogstens enkele tienden van milliseconden op zo'n 4 ms. Het aantal aanroepen is dus niet wat de 60 fps tegenhoudt. De A7 is niet met fpslaad gemeten. Eerdere rondes met andere zware processen op de machine zijn niet meegeteld.

### Beeld

A/B in één sessie (dezelfde plek en camera, met en zonder samenvoegen: stad 2x, Loppersum, Appingedam, Winsum; 137 tot 295 gebouwen samengevoegd): verschillen alleen in voetgangers, de bewegende routepijlen, meldingen en boomkruinen. Niet bekeken: A/B 's nachts, woonboten, een verpakte app.

### Volgende grootste post

De rest van de hoofdthread: van de 25 tot 35 ms per beeld is maar zo'n 4 ms tekenaanroepen. Eerst opnieuw profileren; kandidaten uit het eerdere CPU-profiel zijn voetgangers synchroniseren, mensgeometrie, de scene-doorloop, straatmeubilair-herbouw en streaming.
