# Haalbaarheid: streamingwerk naar een Web Worker (17-12, #1460)

Alleen onderzoek, niets gebouwd. Tak `v072-perf-g`. Cijfers komen uit de a7-route (Ultra, 20 s, `--hitch`, stille machine) en uit het budgetrapport van `framebudget.js`; ik heb niet met een CPU-profiel gemeten welk deel van `3d:buildings` echt geometrie en welk deel THREE-objecten is. Dat staat onder "Niet gemeten".

## Wat de ~6 ms streaming nu is

`budget.streaming` op a7: gemiddeld 5,6 ms per frame (budget 2,5), p-pieken tot 190 ms. De secties (`probe.mark`) daarin: `3d:buildings` (gem. 5 ms in 50 haperframes), `3d:grass` (7 ms), `3d:roads:meubilair` (16 ms piek), `mapfollow` (5,7 ms), `populate-pre` (22 ms), plus water, bomen en props.

Wat al in een worker draait:
- Tegel-decode (inflate plus `.gdt`-decode): `tileworker.js` met `decodeCompressed` uit `tilestore.js`; zware tegels komen in delen terug (`tileparts.js`). Op de hoofdthread blijft alleen het deserialiseren (gemeten door F7: mediaan 7,7 ms per stadstegel, p95 21 ms; met delen p95 1,75 ms per beeld).
- Geometriekernels in `geoworker.js` via `geojobs.js`: `cityMerge`, `roadGeo`, `shore`, `terrain` (`geokernels.js`, 156 regels). Resultaat zijn typed arrays die de hoofdthread alleen in een `BufferGeometry` wikkelt.
- Simulatie (`simworker.js`, `simhost.js`).

Wat nog op de hoofdthread draait en het streamingbudget opeet:
1. **Gebouwmeshes** (`makeBuildingMesh` in `scene3d.js`, `buildBuildingMesh` in `models3d_buildings.js`, 1845 regels): per gebouw THREE-meshes, materialen uit caches, texturen, `precompile`. Gemaakt per frame binnen `plan.grant('building')` (1 tot 3 ms).
2. **Wegmeshes** (`buildRoadGroup`, `liftRoadGroup`): de geometrie komt al uit de worker (`roadGeometryReady`), de rest is groep en materiaal.
3. **Statische batchers** (`staticbatch3d.js`): `addPiece` en `finishWork` kopieren en bakken vertices van de losse meshes naar samengevoegde buffers, daarna `drawHub.add` (kopie in de pool). Gemeten op a7: 0,2 ms per frame gemiddeld voor alle vier de batchers samen (500 ms per 20 s), met pieken bij een afgeronde cel.
4. **Gras, velden, bomen, meubilair** (`grass.js` 1332 regels, `streetfurniture3d.js`): per chunk instance-arrays opbouwen.
5. **Kaartvolgen** (`mapfollow`) en `buildingsNear`/`roadsNear` queries op de ruimtelijke indexen: lezen de kaartstructuur die op de hoofdthread leeft.

## Wat kan naar een worker, en de schatting

| Deel | In worker? | Winst (ms/frame op a7, schatting) | Opmerking |
|---|---|---:|---|
| Tegel-decode | al klaar | 0 | Rest is deserialiseren, al in delen. |
| Batcher: vertices samenvoegen en kleur bakken (`addPiece`, `finishWork`) | ja, als pure kernel op typed arrays | 0,1 tot 0,15 | Totaal batcherwerk is maar 0,2 ms; de winst is vooral minder pieken, niet minder gemiddelde. |
| Gras- en veldchunks (instance-matrices en kleuren) | ja, kernel in `geoworker` | 0,5 tot 1,2 | Hangt af van hoeveel van `3d:grass` (7 ms in haperframes) arrays zijn en hoeveel THREE-objecten. Niet gemeten. |
| Gebouwgeometrie (dak, wanden, gevelvlakken als typed arrays) | gedeeltelijk | 1 tot 2 | De bouwer mengt geometrie met THREE-materialen en caches; scheiden is het grote werk. |
| Gebouwmeshes aanmaken (`new Mesh`, materialen) | nee | 0 | THREE-objecten kunnen niet over een worker; blijft hoofdthread. |
| Queries op de kaart (`buildingsNear`, `roadsNear`) | nee zonder kaartkopie | 0 | De index zou in de worker moeten leven; dubbel geheugen en synchronisatie. |

Totaal realistisch: **1,5 tot 3 ms per frame** minder streamingwerk, ruwweg een kwart tot de helft van de ~6 ms, voornamelijk in de pieken (haperframes). Dat is geen 10 ms: het grootste deel van de hoofdthreadtijd op a7 (24 ms) zit in render, voertuigen, verkeer, HUD en AI, niet in streaming.

## Risico's

- **Overdracht**: `postMessage` met transferables is gratis, maar de hoofdthread moet de buffers toch in `BufferGeometry` zetten en naar de GPU uploaden. Bij gras en gebouwen zijn dat veel kleine geometrieen; de upload (`bufferData`) blijft op de hoofdthread. F7 mat dat deserialiseren van een tegel 7,7 ms kostte; hetzelfde probleem kan terugkomen als de resultaten als gewone objecten (geen transfer) terugkomen.
- **Gedeelde caches**: `buildBuildingMesh` gebruikt materiaal-, textuur- en geometriecaches (`SHARED_GEOMETRIES`, `setPartsInUse`). Een worker kent die niet; de geometrie moet dan puur zijn en de hoofdthread koppelt materialen. Verkeerd gedaan: gebouwen met een ander uiterlijk (beeldregressie).
- **Volgorde en ring**: de detailring (`buildingDetailR`) en `farlod.js` hangen af van welke gebouwmeshes bestaan. Asynchroon resultaat betekent een extra wachtstand per gebouw; `geojobs.js` heeft daar al een prioriteitswachtrij voor, die moet de nabijheid per frame bijhouden.
- **Geheugen**: een tweede kopie van de kaartindexen (voor queries) of van batcherbuffers kost snel tientallen MB; het spel zit op a7 al op ~1,9 tot 3 GB heap.
- **Test en fallback**: onder de verhaaltest en `?noworker` moet dezelfde kernel synchroon draaien (zoals `geojobs.js` al doet); twee codepaden die dezelfde pixels moeten geven.
- **Samen spelen**: streaming is per speler lokaal (gast en host streamen hun eigen wereld rond hun eigen focus); een worker per speler-instantie verandert niets aan gedrag, mits de focus per spelinstantie wordt doorgegeven en niet uit `world.player` wordt gelezen.
- **Meetfout**: wandklokwinst hangt af van vrije kernen. Op een machine met 4 kernen concurreert een extra worker met de GPU-proces en de simworker.

## Bestanden die geraakt worden

`game/js/geojobs.js`, `geoworker.js`, `geokernels.js` (nieuwe kernels), `game/js/staticbatch3d.js` (`addPiece`, `finishWork` zuiver maken), `game/js/models3d_buildings.js` en `scene3d.js` (`makeBuildingMesh`, splitsen in zuivere geometrie plus materiaalkoppeling), `game/js/grass.js`, `game/js/streambudget.js` (wachtrij), `scripts/geojobs_*_test.mjs` en perf-routes voor A/B.

## Advies

Volgorde naar opbrengst per moeite: (1) gras- en veldchunks eerst meten en dan in `geoworker` zetten; (2) de batcher-merge als kernel (klein, laag risico, vooral piekwinst); (3) gebouwgeometrie pas na een CPU-profiel dat laat zien hoeveel van `makeBuildingMesh` geometrie is. Verwacht geen oplossing voor de a7-norm (p95 wandklok 37 ms) uit streaming alleen: het gat is ca. 7 tot 13 ms, de grens van wat een worker hier haalt is 1,5 tot 3 ms.

## Niet gemeten

Geen CPU-profiel gemaakt van `3d:buildings` en `3d:grass` om geometrie en THREE-werk te scheiden; de winstcijfers zijn schattingen uit sectietijden en codelezing. Geen worker-prototype gebouwd of gemeten.
