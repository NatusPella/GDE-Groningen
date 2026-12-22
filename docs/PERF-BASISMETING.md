# Stille basismeting: draaiboek (#1613)

Doel: één keer op een stille machine meten hoe het spel loopt (fps, haperingen, laadtijd, heap en GC), zodat elk prestatiebesluit een nulmeting heeft.
De cijfers van 13-12 en 20-12 komen van een belaste machine (andere Electron-instanties, 8 tot 17 fps) en zijn daarom alleen bruikbaar als richting.
**Status: op 22-12 een keer gemeten, maar de GPU klokte niet op (zie Uitkomsten): de fps-cijfers zijn geen geldige basis en moeten over.** De meting is exclusief (AGENTS.md).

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

### Omstandigheden

- Commit ac0d6de15 (main), verse stage met een vers gebouwde wereld (caches van een andere worktree), alle vijf stappen uit het plan, een Electron tegelijk, wegwerpprofielen. Voorcontrole voor elke stap stil (CPU 1 tot 11 %); een uitzondering: direct voor norm30 19,8 %, waarna norm30 zelf op stilte wachtte (`--stil=20`).
- i7-11700KF, 17 GB, RTX 3060 (driver 621.47), bureaupc zonder accu, energieschema Hoge prestaties. Open op de achtergrond: onder meer Discord, Steam, ChatGPT en Claude (niet afgesloten).
- WebGL: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3060, Direct3D11)`, dus geen SwiftShader of geïntegreerde GPU. Canvas 1904x993 (venster 1920x1080), pixelratio 1; fpslaad op vaste stand Hoog zonder automatische resolutie, norm30 op stand Vlot met regelaar (renderschaal zakte tot 0,6).
- Electron met `--in-process-gpu` en `--no-sandbox` (nodig in de agentomgeving); dat wijkt af van wat een speler draait. Het venster start met `show:false`; of het echt zichtbaar was, is niet in beeld bekeken.

### Waarom de fps niet klopt

- Tijdens het spelen bleef de RTX 3060 meestal in P8/P5 op 210 tot 700 MHz en 15 tot 25 W (kort P0, 1807 MHz), met geheugenklok 405 tot 810 MHz. `nvidia-smi` meldt `display_active: Disabled`: waarschijnlijk stond het scherm uit (niet vastgesteld). Gemeten GPU-tijd 26 tot 34 ms, ook op Laag.
- Herhaling van een fpslaad-ronde met `GDE_TEST_VISIBLE=1` en bemonstering elke 5 s: hetzelfde beeld (tabel). Een zichtbaar venster lost het dus niet op; de oorzaak is niet bewezen.
- Vergelijk: PERF-STIL-21-11 (stille machine) Hoog 42 tot 48 fps in de benchmark; PERF-60-NORMAAL-22-11 rustige stad 50 tot 56 fps. PERF-ANALYSE-21-12 noemt p50 50 tot 67 ms, maar op 1,5x throttle. De routes verschillen, dus niet een op een.
- Binnen dit uur ook onderling ongelijk: de heap/GC-run (zonder throttle) deed foot/ring/a7 in 38 tot 44 ms per beeld, norm30 (1,32x) in 64 tot 100 ms.

**Over te doen met het scherm aan en iemand erbij**, met `nvidia-smi` ernaast (klok hoort rond 1,8 GHz te liggen).

### fps en haperingen (indicatie, niet als basis gebruiken)

fpslaad, mediaan van 3 rondes van 15 s per route, stand Hoog; laatste kolom: de zichtbare herhaling (1 ronde).

| route | fps gem. | p5 | p1 | langste beeld | >50 ms | hoofdthread | zichtbaar fps gem. |
|---|---|---|---|---|---|---|---|
| stad dag | 10,6 | 7,5 | 0,7 | 1,6 s | 85 | 81 ms | 12,4 |
| stad nacht | 18,0 | 10 | 1,9 | 1,1 s | 67 | 49 ms | 15,6 |
| platteland (auto) | 10,1 | 7,5 | 0,6 | 3,6 s | 57 | 90 ms | 14,8 |
| water (boot) | 22,8 | 15 | 5 | 0,7 s | 41 | 29 ms | 22,2 |
| binnen | 27,9 | 20 | 20 | 50 ms | 5 | 11 ms | 27,9 |
| voetbalwedstrijd | 27,2 | 20 | 20 | 83 ms | 10 | 24 ms | 26,6 |

- norm30 (referentie 1,32x, regelaar aan): **ROOD**, ook "Stabiel 60 fps" en "Geen freeze". p50 / p99 / max in ms: ring 67 / 133 / 183, spoor 100 / 200 / 633, a7 67 / 200 / 650, te voet 67 / 150 / 200. Pop-in ook rood (a7: 46 % van de gebouwen verschijnt binnen 90 m, max 10 %).
- Ladder (4 rondes, automatisch, te voet door het centrum): alle standen 27 tot 29 fps, 1%-low 20; cpu 15 tot 20 ms, gpu 26 tot 34 ms. De standen verschillen bijna niet: past bij een GPU die niet opklokt.
- Heap/GC-run (zonder throttle), gem. / p99 / max in ms: te voet 40 / 100 / 317, ring 38 / 83 / 300, a7 44 / 117 / 400.

### Laadtijd en geheugen (minder gevoelig voor de GPU-klok, niet daarvan los)

- Tot spel-gestart met de echte opwarm (`?warm`, fpslaad): 47,5 tot 55,4 s (mediaan 48,8; zichtbaar 47,8).
- Zonder opwarm (loadcheck, 6 runs van dezelfde build): titel 13,8 s, spel-gestart 15,6 tot 15,9 s. Ruisvloer ongeveer 0,3 s.
- JS-heap: 1,3 GB bij de start, 2,0 tot 3,4 GB op de routes (ring met throttle het hoogst).
- Alle Electron-processen samen, elke 5 s bemonsterd: piek werkset 7,4 GB, privé 7,9 GB (gedeeld geheugen telt in de werkset dubbel). Voor een pc met 8 GB is dat waarschijnlijk te veel; niet op zo'n pc getest.

### Niet gemeten

- GC-pauzes: `--trace-gc` leverde niets in het log op (`gc.json` is leeg); dit blijft de bekende onbewezen logroute.
- Spawnlus, tijdmeting per verhaalstap, Samen spelen (ook niet over internet), andere hardware.
- De oorzaak van `WebGL: too many errors` (in elke fpslaad-run, three.module.js): de eerste fouten staan niet in het log. Apart uitzoeken.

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

## Tweede poging (22-12, scherm aan): na de eerste run gestopt

Main aa45672a8 (met de G1-shaderfix), verse stage, zichtbaar venster (`GDE_TEST_VISIBLE=1`), `display_active: Enabled`, Hoge prestaties, scherm 60 Hz, voorcontrole stil (CPU 1 %). Een fpslaad-ronde; de rest van het plan is niet gedraaid, omdat de GPU-klok weer laag bleef: in monsters met 30 % of meer GPU-gebruik (22 van 96, elke 2 s) p10/p50/p90 390/592/787 MHz, met korte pieken op 1807 MHz (max van de kaart: 2130). GPU-gebruik p50 14 %, p90 38 %.

Een scherm dat uit staat was dus niet de (enige) oorzaak. Buiten ligt de hoofdthread boven 16,7 ms (p50 21 tot 50 ms), dus daar wacht de GPU op de CPU en is een lage klok verklaarbaar. Binnen is de hoofdthread 10 ms maar het beeld p50 33 ms: dat is niet verklaard (vermoeden, niet gecontroleerd: een framelimiet of energiestand in het NVIDIA-configuratiescherm).

Oud (ac0d6de15, mediaan van 3, scherm uit) tegen nieuw (aa45672a8, 1 ronde, scherm aan); indicatie, geen basis. Tijden in ms.

| scène | fps gem. | p50 | p99 | langste beeld | >50 ms | programma's erbij |
|---|---|---|---|---|---|---|
| stad dag | 10,6 / 16,7 | 50 / 67 | 1350 / 150 | 1617 / 267 | 85 / 135 | 299 / 10 |
| stad nacht | 18,0 / 21,6 | 50 / 50 | 517 / 83 | 1117 / 100 | 67 / 62 | 177 / 0 |
| platteland | 10,1 / 20,0 | 33 / 33 | 1817 / 133 | 3583 / 867 | 57 / 75 | 158 / 6 |
| water | 22,8 / 24,7 | 33 / 33 | 200 / 167 | 717 / 233 | 41 / 33 | 9 / 2 |
| binnen | 27,9 / 27,9 | 33 / 33 | 50 / 50 | 50 / 50 | 5 / 8 | 0 / 0 |
| voetbalwedstrijd | 27,2 / 24,9 | 33 / 33 | 50 / 117 | 83 / 450 | 10 / 16 | 4 / 2 |

Shaderprogramma's totaal: 2401 naar 771. Geen WebGL-meldingen meer. Tot spel-gestart met opwarm: 52,0 s.
