# Framebudget per systeem en CPU-hotspots (29-11, Refs #1321 en #1317)

Tak `perf-budget-29-11` vanaf origin/main 43486a100. Niets gepusht of gemerged.

## Wat er is gemeten, en hoe betrouwbaar

Electron met de eigen JS (stage met `GDE_PREBUILT_WORLD`), routes `foot`, `ring`, `wandel`, 15 s, `--hitch` (secties per frame), twee gepaarde rondes voor/na en twee CPU-profielen (foot en ring). **De machine was de hele tijd zwaar belast** (CPU 79 tot 100% voor elke run, andere agents): gemiddelde frametijd 70 tot 190 ms in plaats van 17 tot 28 ms. De absolute cijfers en elk voor/na-verschil in frametijd zijn daarom **ruis**; er is geen aantoonbare winst of verlies gemeten (na was in beide rondes juist trager, maar de belasting liep in de loop van de sessie op). Bruikbaar zijn alleen de verhoudingen tussen secties en de aanwezigheid van pieken.

## Kosten per systeem (ronde met de laagste belasting, foot / ring / wandel, ms per frame)

| systeem | foot | ring | wandel |
|---|---:|---:|---:|
| render (`3d:render*`) | 25,4 | 18,2 | 25,1 |
| streaming (gebouwen, farlod, gras, wegen, water, prewarm) | 8,3 | 16,3 | 10,2 |
| verkeer | 7,7 | 4,2 | 5,6 |
| actors3d (voertuigen, mensen, lichten) | 6,6 | 7,3 | 5,0 |
| wereld (dieren, politie, straatleven, ...) | 6,3 | 3,8 | 2,0 |
| hud | 5,3 | 7,1 | 6,4 |

## Hapering: de pieken (langste enkele frame, belaste machine)

- `3d:roads:meubilair` (de straatdetailtegel, `ensureDetail` in streetfurniture3d.js): 114 tot 1100 ms in een frame, de grootste bron van pop-in en haperingen; op alle routes aanwezig. Een tegel wordt in een keer opgebouwd (`detailForTile` is een monoliet); dit verder spreiden is **niet gedaan** (zie onder).
- `wildlife` (een verzamelsectie: dieren, straatleven, luchtprops, padel, activiteiten): tot 245 ms; `pop-traffic` tot 485 ms; `pop-bus` 105 ms; `3d:farlod` 162 ms; `3d:grass` 225 ms; `t-voetgangers:sites` 45 ms.

## Top CPU-hotspots (CPU-profiel foot/ring, aandeel van de hoofdthread; `(program)` 18 tot 20% is GPU-wacht/native)

1. three `projectObject` 1,5 tot 3,2% en `updateMatrixWorld` 1,8 tot 3,2% (scene-aftasting)
2. `nearestOnRoadList` (util.js) 1,6 tot 2,5% (tegelbouw; **gerepareerd**)
3. three `getParameters` 1,2 tot 3,4% (programma-sleutel per draw bij wijzigende materiaal- of lichtstand; half via de prewarm-compile, `prewarm3d.js`, niet aangeraakt)
4. `setProgram` 0,9 tot 1,1%
5. `houseGap` (streetfurniture.js) 0,8 tot 1,1% en de bijbehorende lus 0,7 tot 0,9% (tegelbouw)
6. `querySelector`/`querySelectorAll` 0,7 tot 1,2%, vrijwel helemaal de 150 ms-timer van overlayhold.js (**gerepareerd**)
7. `free` (interiorframe.js) 0,9%
8. `resolveVehicleBuildingCollision`, `query` (spatialgrid), `update3D`, `skipHiddenMatrixWalk`: elk 0,6 tot 0,8%
9. GC 1,2 tot 1,4% van de hoofdthread; heapgebruik 1,1 tot 2,0 GB.
10. `addTileSteps`/`boundsOfObj` (tileworld.js), `stepBaseBuild` (farlod.js): ca. 0,7 tot 1% tijdens streamen

## Wat is gerepareerd (commits)

- `nearestOnRoadList`: een weg waarvan de box niet dichter bij het punt kan komen dan de beste tot nu toe, slaat de segmentlus over (box per weg in een WeakMap). Zelfde uitkomst (gelijkspel blijft de eerste); `nearestroad_test` en `nearestroad_perf_test` groen.
- `overlayhold.js`: een samengestelde `querySelector` in plaats van acht losse zolang geen overlay actief is, en geen wisronde over de HIDE-selectoren zolang er niets vastgehouden wordt (was ca. 2 ms per 150 ms-tik, af en toe in een frame); overlay-, hudbus- en meldingentests groen.
- `beppe_binnen.js`: Beppes kamer maakte als enige set een eigen echt `PointLight`; nu leent hij een lamp van de nachtrig (`adoptSetLight`), zodat het lichtaantal niet wisselt en de shaders niet herlinken (`beppe_visit_test`, `setlights_test` groen). Een andere bron van wisselende lichtaantallen is niet gevonden: alle andere sets en het nachtrig gebruiken al `adoptSetLight` of een vaste pool.
- Materiaalherlinks SURF_GRAVEL/TILES naar SURF_KLINKER: **niet onderzocht** (geen tijd); die varianten horen bij de prewarm (`prewarm3d.js`/`variantcatalog3d.js`, in handen van fix-onzichtbaar-29-11).

## Het budget (data, waakhond, test)

- `scripts/perf/frame_budget.json`: per systeem een `avgMs` en een `maxMs` (acht systemen over de hitch-secties), tolerantie 1,25.
- `node scripts/perf/frame_budget.mjs <run.json> [--table]`: pas toe op een run met `--hitch`; exit 1 bij overschrijding (bij een belaste machine of partial-run alleen LET OP, net als `norm_check`).
- `node scripts/frame_budget_test.mjs` (87 controles): de data klopt, elk budgetlabel bestaat als `probe.mark` in de code, de regels falen bij te hoog gemiddelde of te lang frame, een nieuwe sectie zonder systeem wordt gemeld.
- Herkomst van de getallen: de ronde met de laagste belasting van deze sessie, naar boven afgerond; **niet gekalibreerd op een stille machine**. Op een rustige machine moet de eerste run de getallen bevestigen of omlaag stellen; de waakhond staat nog niet in `perf_gate`/de releasegate.

## Wat nog niet gehaald wordt

- Geen stille meting: p50/p95 voor/na ontbreken dus als bewijs; alleen de verdeling per sectie en de pieken zijn betrouwbaar. De boven het budget liggende secties (streaming op ring 16 ms, `maxMs` van meubilair en wildlife) zijn echte kandidaten maar niet opgelost.
- Spreiding van `ensureDetail`/`detailForTile` over meerdere frames (de grootste piek) is niet gedaan; het vraagt een splitsing van de generator.
- De `wildlife`-sectie bevat meer dan tien systemen en moet eigen `probe.mark`-regels krijgen om de 245 ms-piek aan een bron te koppelen.
- GC-pieken (heap-dalingen 15 tot 41 MB): geen allocatiebron gemeten (geen heap-sampling gedraaid); de statische `allocscan` wijst vooral op de kaart/minikaart (`mapview.js drawDynamicMarkers`, `hud_panel.js drawMinimap`).
- Beelden: foot/ring/wandel voor en na (.scr/perf-budget-29-11/index.html, niet in git) tonen dezelfde scene; de wijzigingen raken geen tekenen. De verschillen zijn alleen looptijd (14:00 tegen 14:05).
- Raakvlak met fix-onzichtbaar-29-11: `prewarm3d.js` en `variantcatalog3d.js` zijn niet aangeraakt.
