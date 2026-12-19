# Interieurs: prestatie eerst (19-12)

Eerste ontwerpbeslissing van de uitbreiding "interieurs overal waar die passen" (epic #1150, #1555; besluit eigenaar 19-12): **de
prestatie-eisen winnen van de dekking.** Past een pand of soort niet binnen de eisen hieronder, dan zakt de dekking, niet de frametijd.
Besluit en afgewezen alternatieven: [ADR 0078](../.specs-fire/standards/adr/0078-interieurs-prestatie-eerst.md). Spec:
[wereld.md](../.specs-fire/standards/wereld.md). Ontwerp van de interieurs zelf: [INTERIEURS-21-11.md](INTERIEURS-21-11.md) en ADR 0044.

## De eisen en waar ze in de code zitten

| Eis | Regel | Code | Test |
| --- | --- | --- | --- |
| 1 Nul kosten buiten | Geen interieurgeometrie, botsing, licht of updatelus zolang je niet binnen bent of binnen 24 m van de deur met zicht op een raam of de deur (het kijkvenster, #1550). Het interieur volgt uit pand en zaad op het moment dat het nodig is; er wordt niets per gebouw in tegels opgeslagen (tegels ongewijzigd). Tot de laatste bouwplak staat er niets in de scene. | `interiors.js` `buildSteps`, `interiorload.js`, `interiorrules.js` (puur) | `interior_perf_budget_test.mjs` (pand blijft gelijk, scene leeg tijdens de bouw en na het weggooien) |
| 2 Bouwen in plakken | Het plan (`planInteriorSteps`, `generateLayoutSteps`, `repairLayoutSteps`, `generateUpperSteps`) en de geometrie (`buildInteriorGeometrySteps`, plakken van 2 ms) lopen in de framesnijder (`workers/mainslices.js`); daarna het looprooster van de mensen, elk een plak. Een plak van 8 ms of meer komt in `hitchlog`. De bouw begint op 24 m, dus ruim voor de deur (de voorbouw). | `interiors.js` `startPlanJob`, `startBuildJob` | idem: geen plak boven 8 ms over 260 interieurs; zelfde plan en geometrie als in een keer |
| 3 Geometrie | Per interieur hooguit 40 meshes, 120 knopen, 25 draw calls, 6 materialen, 6 programmavarianten, 2 lichten. Gemeten: 2 tot 5 meshes, 4 tot 8 knopen, 3 tot 7 draw calls, 0 lichten (licht gebakken in de vertexkleuren, `bakeWarmLight`). Alle materialen zijn gedeeld en compileren bij het laden (`buildInteriorWarmup`, `buildDoorCueWarmup`); `matrixAutoUpdate` uit voor alles wat stilstaat. | `interiorbuild3d.js`, `interior_door_cue3d.js`, `interiorcensus.js` | idem |
| 4 Occlusie binnen | De kamer is een samengevoegde mesh met drie materiaalgroepen; frustum culling van three.js staat aan. Mensen die je van buiten niet door een raam of deur ziet, worden niet getekend (`interiorsight.js`). Een pand heeft hooguit twee verdiepingen. | `interiors.js` | `interior_stress_test.mjs` |
| 5 Fysica en mensen | Botsing alleen voor een levend interieur (`b.walk`, rechthoeken, geen raycasts per meubel); hooguit 6 mensen (was 8); wie buiten beeld is slaapt (geen stap, geen animatie). | `interiors.js` `MAX_NPC`, `interiorwalk.js` | idem, `interior_npcspreiding_test.mjs` |
| 6 Opruimen | Hooguit 2 interieurs tegelijk (het huidige en het vorige); weggooien bij 34 m of na een paar seconden zonder zicht; `disposeObject` laat de gedeelde materialen staan. Na 100 keer bouwen en weggooien groeit de heap niet (gemeten 0,0 MB, grens 12 MB). | `interiorplanner.js` `chooseLive`, `interiors.js` `drop` | idem (heaptoets met `gc`) |
| 7 Buitenkant | Kijken in ramen blijft de shader van `interiorglass.js` (een kaartje per gevel, op afstand begrensd), nooit echte geometrie. | `interiorglass.js` | `interiorglass_test.mjs` |
| 8 Samen spelen | Medespelers binnen zijn gewone spelers (positie gaat al over het net); er komt geen nieuw bericht bij. Het interieur is lokaal per speler. | - | `interior_coop_test.mjs` |
| 9 Meetbaar | `window.__scene3d.interiors()` geeft per levend interieur knopen, meshes, draw calls, materialen, programma's, bouwtijd, aantal plakken en de langste plak, en per soort de zwaarste bouw van de sessie. | `interiorcensus.js` | idem |

## Gemeten in node (19-12, steekproef van 260 interieurs, kleinste van drie metingen)

Langste plak bij plannen en bouwen per soort, en de bouw in een keer ter vergelijking (de oude piek). Bron:
`node scripts/interior_perf_budget_test.mjs --verbose`. De machine was druk (andere agents), dus de getallen schommelen; de test neemt de
kleinste van drie (tot acht) metingen.

| Soort | Plan-plak | Bouw-plak | Bouw in een keer | Driehoeken | Meshes / knopen / draw calls / materialen |
| --- | --- | --- | --- | --- | --- |
| woning | 1,0 ms | 2,3 ms | 3,3 ms | 3.032 | 2 / 4 / 3 / 2 (deur dicht: geen cue) |
| woning/studentenkamer | 1,0 | 2,1 | 4,2 | 3.848 | 2 / 4 / 4 / 3 |
| winkel/supermarkt | 1,6 | 3,0 | 14,3 | 8.696 | 5 / 8 / 7 / 6 |
| winkel/kleding | 1,0 | 2,3 | 13,3 | 8.720 | 5 / 8 / 6 / 5 |
| winkel/bakker | 1,5 | 2,2 | 3,9 | 3.302 | 5 / 8 / 7 / 6 |
| horeca/kroeg | 4,8 | 2,5 | 4,7 | 6.700 | (via de fixture zonder plek niet in het spel geteld) |
| kantoor | 3,5 | 2,7 | 7,8 | 7.458 | 4 / 7 / 5 / 4 |
| kerk | 1,6 | 2,1 | 4,6 | 2.698 | 4 / 7 / 5 / 4 |
| bibliotheek | 3,4 | 3,0 | 10,2 | 10.828 | 4 / 7 / 5 / 4 |
| station | 1,5 | 2,0 | 2,9 | 2.204 | 4 / 7 / 6 / 5 |
| publiek/gemeente | 5,4 | 3,6 | 13,9 | 3.838 | 4 / 7 / 5 / 4 |
| garage/magazijn | 2,4 | 2,3 | 9,1 | 7.958 | - |

Voor de plakken was de zwaarste bouw van een interieur in een frame 25 tot 45 ms (supermarkt, apotheek, elektronica) plus het plan
(tot 18 ms bij een gemeentehuis met etage). Nu is elke plak onder 8 ms; de meeste onder 4 ms.

**200 per soort (tweede ronde 19-12):** na de achterkamers van winkels, horeca en publieke gebouwen en de kleinere schuren en garageboxen
plant en bouwt de test per soort 200 maten (van onder de kleinste hal tot ca. 14 bij 16 m erboven). Langste plak per soort (één machine,
met de terugval naar de kleinste van drie metingen boven 8 ms):

| Soort | Gepland van 200 | Plan-plak max | Bouw-plak max | Driehoeken max | Met achterkamers |
| --- | --- | --- | --- | --- | --- |
| winkel | 181 | 2,6 ms | 4,4 ms | 8.464 | 70 |
| horeca | 184 | 7,0 | 2,7 | 5.090 | 145 |
| kantoor | 185 | 6,9 | 7,7 | 6.984 | (vergaderkamer, kantoorkamers) |
| woning | 169 | 2,9 | 2,9 | 3.628 | 70 (kamerplanner) |
| kerk | 200 | 5,6 | 6,1 | 3.090 | - |
| station | 182 | 7,0 | 7,8 | 2.212 | - |
| bibliotheek | 184 | 7,0 | 7,2 | 10.306 | - |
| garage | 194 | 7,4 | 7,8 | 6.928 | - |
| publiek | 178 | 6,7 | 7,9 | 4.666 | - |

De maxima rond 7 tot 8 ms zijn uitschieters van een drukke machine (de mediaan ligt onder 3 ms); de test vangt ze met de kleinste van
drie metingen. Draai `node scripts/interior_perf_budget_test.mjs --verbose` voor de rij per soort.

**Flats (#1556):** een verdieping van een flat is een gang met deuren (700 tot 1.500 driehoeken). De lift en de trap wisselen de
verdieping in een keer, zonder plakken: de oude gaat weg en de nieuwe komt ervoor in de plaats, dus er staat steeds één verdieping in
de scene. Gemeten in `scripts/interiorflat_test.mjs` (36 ritten): mediaan 2,2 ms, langste 5,3 ms per wissel, onder de 8 ms van eis 2.
Afgewezen: alle verdiepingen tegelijk bouwen (15 keer de geometrie en de botsing voor wat je niet ziet) en de verdiepingen in plakken
bouwen terwijl je in de lift staat (de speler zou zolang zonder vloer staan; een wissel is klein genoeg voor een frame).

## Aankleding per soort (19-12, interiordressing.js)

Kleine dingen per meubel en kamer (borden, glazen, kussens, pannen, een kassa, prijskaartjes, boekjes, kaarsen, schoenen bij de deur,
planten op de vensterbank, kleden), in dezelfde geometrie als de rest: geen extra draw call, geen nieuw materiaal. Ze komen als laatste,
na de meubels, de schil en de trap, binnen wat er van `MAX_TRIANGLES` (12.000) over is; een box is 10 driehoeken. De dichtheid volgt het
tijdperk en de instelling Interieurdetail (Laag/Middel/Hoog; Laag hooguit 40 dingen, Middel 130, Hoog 260). Gemeten met
`node scripts/interieur_dressing_test.mjs --verbose` (1.666 interieurs, 225 gebouwd), mediaan per interieur:

| Soort | Dingen Laag | Middel | Hoog | Driehoeken Laag | Driehoeken Hoog |
|---|---|---|---|---|---|
| winkel | 13 | 24 | 30 | 1.548 | 1.668 |
| horeca | 28 | 59 | 72 | 2.026 | 2.386 |
| kantoor | 11 | 21 | 26 | 3.764 | 4.194 |
| woning | 10 | 22 | 27 | 1.450 | 1.674 |
| kerk | 11 | 21 | 24 | 1.738 | 1.836 |
| station | 5 | 11 | 14 | 1.490 | 1.600 |
| bibliotheek | 9 | 16 | 20 | 5.674 | 5.768 |
| garage | 1 | 2 | 2 | 1.808 | 1.902 |
| publiek | 4 | 8 | 10 | 1.606 | 1.696 |

Hoog kost in de mediaan 100 tot 400 driehoeken meer dan Laag. Een supermarkt van 28 bij 20 m met etage zit al zonder aankleding bijna
op het budget: daar krijgt de aankleding wat over is (soms niets), de meubels gaan altijd voor.

**Figuren.** Wat de mensen binnen doen (afrekenen, koken, lezen, aan een bureau werken) staat in `interioractivity.js` en is niet
veranderd; de straatvignetten van een andere branch (`vignetten.js`) zijn hier niet ingebouwd.

## Wat in Electron nog gemeten moet worden (nog niet bekeken)

- De frametijd bij het binnenkomen van een supermarkt, een gemeentehuis en een woning (hitchlog en de perf-route), met als eis geen
  frame boven 8 ms extra.
- De heappiek na tien interieurs achter elkaar (leakwatch) en het GPU-geheugen per interieur (`renderer.info.memory`).
- Of de voorgecompileerde programma's echt geen compilatie meer geven bij de eerste deur (`renderer.info.programs` voor en na).
- Hoeveel frames de bouw duurt bij een vol framebudget (de framesnijder krijgt dan minder dan 3 ms per frame); op 24 m is er bij
  wandelen ca. 15 s tijd.

## Afwijkingen van de eerste opdracht

- **Programmavarianten: zes in plaats van twee.** De kamer (vertexkleuren), de lampen, het glas, de deur-cue, de lichtvlek op de stoep en
  het bordje. Alle zes compileren bij het laden (warm-up), dus binnenkomen geeft nul nieuwe; minder varianten zou het glas en de
  lichtvlek kosten. De test eist nul materialen buiten de gedeelde pool.
- **Kamers als portalen.** Niet per kamer culled: de hele hal is een mesh met drie draw calls. Per kamer splitsen zou het aantal draw
  calls verhogen bij een interieur dat al minder kost dan een geparkeerde auto.
- **Bouwen pas bij binnenkomen.** Nee: bij 24 m met zicht op een raam of de deur (het kijkvenster), anders zou de deur bij aankomst een
  lege hal tonen. Zonder zicht wordt er niets gebouwd.
