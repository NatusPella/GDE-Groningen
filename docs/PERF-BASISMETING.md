# Stille basismeting: draaiboek (#1613)

Doel: één keer op een stille machine meten hoe het spel loopt (fps, haperingen, laadtijd, heap en GC), zodat elk prestatiebesluit een nulmeting heeft.
De cijfers van 13-12 en 20-12 komen van een belaste machine (andere Electron-instanties, 8 tot 17 fps) en zijn daarom alleen bruikbaar als richting.
**Status: op 22-12 gemeten; laadtijd, geheugen en tellingen zijn bruikbaar, de fps niet (`--in-process-gpu` in het harnas, zie Uitkomsten). Fps, norm30 en ladder moeten over met `GDE_ELECTRON_GPU=apart`.** De meting is exclusief (AGENTS.md).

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

## Uitkomsten 22-12-2026 (derde poging)

Twee eerdere pogingen tellen niet: de RTX 3060 bleef op 210 tot 700 MHz (eerst met het scherm uit, daarna met het scherm aan). Hun cijfers zijn vervangen. Daarna zette de eigenaar in het NVIDIA-configuratiescherm de energiebeheermodus op maximale prestaties; sindsdien staat de klok tijdens alle runs op 1807 MHz.

**Let op: ook deze fps zijn geen geldige basis**, door de meetopzet zelf (zie de oorzaak hieronder).

### Oorzaak van p50 33,3 ms: `--in-process-gpu` van het harnas (22-12)

Lege pagina (alleen `requestAnimationFrame` en `gl.clear`, zichtbaar, RTX 3060, twee schermen van 1920x1080 op 60 Hz), Electron gestart met `--no-sandbox`:

| start | p50 / p90 ms |
|---|---|
| met `--in-process-gpu` (twee keer) | 33,3 / 33,4 en 16,7 / 33,3 |
| zonder (GPU in een eigen proces, twee keer) | 16,7 / 16,8 en 16,7 / 16,8 |
| met `--in-process-gpu --disable-gpu-vsync --disable-frame-rate-limit` | 0,2 / 0,3 |

In het spel (fpslaad, een ronde, zichtbaar): `binnen` zonder de vlag 51,8 fps, p50 16,7 ms, p99 33,5 ms; stad dag 20,3 fps, p50 33,5 ms (hoofdthread p50 36 ms, dus daar is het het spel zelf). De controlerun met de vlag was gestoord door ander CPU-werk (95 % na afloop; binnen 5,8 fps) en telt niet; de eerdere drie rondes met de vlag gaven binnen 32,9 fps, p50 33,3 ms.

Gevolg: de grens zit niet in het spel en niet bij de speler (die draait zonder deze vlag), maar in de meetopzet. Alle fps, p50 en p99 hierboven van fpslaad, norm30 en de ladder zijn met de vlag gemeten en te laag of verstoord. Meet voortaan met `GDE_ELECTRON_GPU=apart` (fpslaad volgt die nu ook; run.mjs deed dat al). Zonder de vlag startte Electron in deze sessie gewoon; in de agentomgeving crashte het eerder wel. Waarom de vlag beelden laat overslaan is niet uitgezocht. Over te doen: norm30, ladder en fpslaad, met Chrome dicht.

### Omstandigheden

- Main aa45672a8 (met de G1-shaderfix), verse stage, zichtbaar venster (`GDE_TEST_VISIBLE=1`), canvas 1904x993, scherm 60 Hz aan, Hoge prestaties, i7-11700KF, 17 GB, RTX 3060 (ANGLE, Direct3D11), `--in-process-gpu`.
- Steam, Discord, een python-proces en de gewone Chrome van de eigenaar draaiden mee. **Chrome nam bij vlagen 4 tot 15 CPU-kernen**, tijdens norm30 (beide pogingen) en de ladder. Die twee zijn daarom vervuild. De heap/GC-run is overgedaan en viel buiten die vlagen. Tijdens fpslaad is de CPU van andere processen niet bemonsterd; de drie rondes liggen dicht bij elkaar.

### fpslaad (Hoog, mediaan van 3 rondes van 15 s)

| scène | fps gem. | p50 ms | p99 ms | langste beeld ms | >50 ms | hoofdthread p50 ms | programma's erbij |
|---|---|---|---|---|---|---|---|
| stad dag | 22,7 | 33 | 100 | 234 | 67 | 30 | 10 |
| stad nacht | 23,8 | 33 | 83 | 83 | 57 | 33 | 2 |
| platteland (auto) | 24,6 | 33 | 83 | 167 | 43 | 28 | 4 |
| water (boot) | 25,4 | 33 | 217 | 350 | 46 | 20 | 4 |
| binnen | 32,9 | 33 | 50 | 50 | 3 | 12 | 0 |
| voetbalwedstrijd | 26,1 | 33 | 83 | 83 | 18 | 25 | 12 |

763 tot 775 shaderprogramma's in totaal (voor de G1-fix 2401), geen WebGL-meldingen. De haperingen van 1 tot 3,6 s uit de eerste poging zijn weg.

### Overige stappen

- norm30 (1,32x, regelaar): **ROOD** in beide pogingen, vervuild. Tweede poging, p50 / p99 / langste in ms: ring 67 / 133 / 233, te voet 67 / 150 / 433; spoor en a7 onvolledig (te weinig beelden). Pop-in ook rood.
- Ladder: alle standen 27 tot 29 fps, cpu 16 tot 20 ms; vervuild en tegen de vermoede grens, dus zegt niets over de standen.
- Heap/GC-run (zonder throttle), gem. / p99 / langste in ms: te voet 42 / 100 / 400, ring 39 / 83 / 450, a7 44 / 167 / 850.
- Laadtijd tot spel-gestart met opwarm: 47,8 tot 51,3 s. Zonder opwarm (loadcheck, 6 runs): 16,3 tot 25,3 s; veel spreiding, oorzaak onbekend.
- Geheugen: JS-heap 1,3 tot 1,5 GB bij de start, 2,1 tot 2,7 GB op de routes; alle Electron-processen samen piek werkset 6,2 GB, privé 8,1 GB.

### Niet gemeten

- GC-pauzes (`--trace-gc` komt niet in het log), spawnlus, verhaalstappen, Samen spelen, andere hardware.

## Haperingen en CPU in de stad (22-12, na de meting)

De GPU-klok is hier nog steeds onbetrouwbaar: alleen tellingen en CPU-profielen, geen fps-oordeel.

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
