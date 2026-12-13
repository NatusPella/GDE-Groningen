# Prestatie-audit: reparaties (13-12, golf 3, squad p27)

Tak `golf3-p27` vanaf integratie-0.73 (fae6f209b). Bron: de Fable-audit van integratie-0.73 (alleen gelezen, niet gemeten). Elke bevinding is
eerst in de code nagelopen; wat klopte is gerepareerd, de rest staat als issue. Niets gepusht of gemerged.

## Wat er is gemeten, en hoe betrouwbaar

- **Telmetingen in node (betrouwbaar, deterministisch):** aantallen aanroepen per save, uploads per beeld, toetsen per beeld, pogingen per spawnbeurt.
- **Electron-meting voor en na (NIET bruikbaar als bewijs):** gepaard met `scripts/perf/fpslaad.mjs` (twee gestagede builds, 3 rondes, routes `stad-dag` en
  `platteland`, 12 s per fase, preset Hoog, `--slot`). De pc was niet vrij: bij elke run draaide de CPU op 65 tot 100 % en stonden 3 tot 6 andere
  `electron.exe`-processen aan (andere squads), met 1,2 tot 5 GB vrij geheugen. De frames liepen op 8 tot 17 fps (normaal 60+), dus de uitkomst zegt niets
  over de reparaties. Ruwe waarden (mediaan van 3): voor = stad-dag 15,8 fps (p5 7,5), platteland 13,4 fps (p5 7,5); na = stad-dag 13,3 fps (p5 6,7),
  platteland 13,4 fps (p5 3,3). Het gepaarde verschil heeft standaardfouten even groot als het verschil zelf (bv. platteland p5 145 +- 42 %, laadtijd 5,8 +- 8,9 s).
  **Geen winst en geen verlies aantoonbaar.** De "na"-build is gestaged vóór de laatste commits (haperingenmeter, cityprops, de zichtbaarheidsfix in
  parcelfield3d.js). Herhaal op een stille machine:
  `node scripts/perf/fpslaad.mjs --variant=voor=<stage-voor> --variant=na=<stage-na> --rounds=3 --only=stad-dag,platteland --exclusief`.
- **Niet gedaan:** de `--trace-gc`- en semi-space-meting (bevinding 6). Op een belaste machine zijn GC-tijdstippen naast de hitchlog niet te duiden. De schakelaar
  staat er wel (zie onder), zodat de meting op een stille machine één commando is.

## Gerepareerd, met de gemeten telling

| # | Bevinding | Wat er is gedaan | Gemeten (node, nepopslag/nepscene) |
|---|---|---|---|
| 1 | Autosave: drie leesbeurten, twee schrijfbeurten, teruglezing | `writeSlotRaw(..., { light: true })` voor de autosave: geen leesbeurt van de vorige tekst, herstelkopie hoogstens elke 120 s (de eerste keer van een sessie altijd), teruglezing elke vijfde save; `keepNewerSave` eens per slot per binding; `hadSave` uit het geheugen. Geld- of grootboek-alleen wijzigingen krijgen 20 s debounce (`markDirtyCash`), elke andere wijziging houdt 2,5 s. Formaat en `gde-save-v1` ongewijzigd. De tweede `stateSignature` na een save is niet weggehaald (de stand kan sinds de laatste tik veranderd zijn). | `autosave_aanroepen_test.mjs`: volledig pad 2 `getItem` + 2 `setItem` per save; lichte autosave gemiddeld 0,25 `getItem` + 1,05 `setItem` per save (20 saves). Een afgebroken schrijfactie wordt nog steeds gezien. |
| 2 | Vier batchers met vaste budgetten | `budgetMs` is een functie (`plan.grant('building'/'road', ...)`, alleen gevraagd als er een taak loopt) en `spend` meldt de tijd aan de planner; de geldigheidsronde van de leden loopt per cel om de beurt (1 op 4 beelden). | `streambatch_planner_test.mjs`: 2,25 ledentoetsen per beeld bij 9 gebouwen (voor: 9); een verdwenen gebouw laat zijn cel binnen 4 beelden los. |
| 3 | Spawnlus verkeer | Stopt na 16 missers op rij of 1,5 ms (auto's, fietsen, scooters); `spawnSpotFree` zonder wortel. `spawnStats` telt. Niet gedaan: eerst het punt kiezen en pas dan het `Vehicle` bouwen (de afstand hangt van het toevallige punt op de weg af; dat vraagt een herschrijving van `spawnVehicleOnRoad`). | `verkeer_spawn_test.mjs`: de lus geeft op na de grens (2 pogingen op een nepkaart waar niets kan). De reële winst per beurt is niet gemeten. |
| 4 | parcelfield3d uploadt elk beeld tien buffers | Een mesh zonder instanties is onzichtbaar en uploadt niets; een mesh met instanties uploadt alleen de eerste `count` (`markInstancesDirty`); nieuwe meshes blijven zichtbaar tot de eerste flush, omdat de opwarm van de programma's onzichtbare meshes overslaat. | `parcel_field_test.mjs`: lege laag = 0 uploads in 10 beelden (voor: 20 `bufferSubData` per beeld), alle 24 meshes onzichtbaar; meshes met instanties uploaden `count * 16` floats. |
| 5 | Railchunks nooit vrijgegeven | Chunk 45 s buiten bereik: groep uit de scene, geometrie en instances vrij (`disposeChunk`); de pijlerbotsers komen bij een herbouw niet dubbel; de lus over alle chunks draait alleen als de focus 6 m bewoog, de kijkafstand veranderde, er nog chunks wachten of na 1 s. | `railbudget_test.mjs` (afkoelregel, bronchecks). `railChunkStats.disposed` en `.skipped` tellen in het spel; niet gemeten op een lange treinrit. |
| 7 | Haperingenmeter maakt afval | `topSections` en de `split` van de lichte stand draaien alleen voor een beeld boven de hitchdrempel; de ruwe paren van het vorige beeld blijven bewaard voor een gat zonder eigen werk. De arrays per `mark` zelf zijn niet vervangen. | `hitchlog_test`, `hitchmarks_test` groen. |
| 10 | `boundsOfObj` dubbel | `obj.bounds` hergebruikt bij `insert` en `remove`. | Geen aparte meting. |
| 12 | cityprops | Geen `filter` en `sort` (met `split` in de vergelijker) op een lege of enkele wachtrij. De numerieke sleutels zijn niet gedaan. | Geen. |
| 6 | Heap | Alleen de schakelaar: `GDE_JS_FLAGS="--trace-gc"` of `"--max-semi-space-size=32"` in `desktop/main.js`, alleen in een ontwikkel- of testrun (`devtools`), standaard uit en niet voor spelers. | Niet gemeten (zie boven). |

## Niet gerepareerd (issues)

#8 stateSignature per sectie: #1587. #9 streek- en waterplekken: #1588. #11 water niet gebatcht: #1589. #17 parked3d: #1590. #15, #18, #19 (pets, dedupeVehicles, allocaties in main.js): #1591.
#13 en #14 (samen spelen): #1592. #16 disposeObject: #1593. #20 `v8CacheOptions`: #1594.
Bevinding 3 (spawnpunt eerst kiezen) is alleen deels gedaan, zie de tabel.

## Samen spelen

Alles hierboven is lokaal per speler (opslag, tekenen, spawnen van de eigen lokale bevolking). Een gast schrijft zijn eigen save via `saveGuestEarnings`, dat
`writeSlotRaw` zonder het lichte pad gebruikt: dat blijft dus ongewijzigd.

## Tests die meelopen

`autosave_aanroepen_test`, `streambatch_planner_test`, `verkeer_spawn_test` zijn nieuw; `parcel_field_test`, `railbudget_test` en `savegame_test` zijn uitgebreid
(de oude regel "geld erbij plant de gewone autosave" is vervangen door de nieuwe 20 s-regel).
