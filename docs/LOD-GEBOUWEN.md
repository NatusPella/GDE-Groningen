# Gebouwen: vier LOD-niveaus (19-12, #1751, #1460)

> Naslag bij `game/js/lodregistry.js` (soort `building`), `game/js/farlod.js`, `game/js/workers/farmesh.js` (`buildingLevels`) en
> `game/js/buildingfade.js`. Dekking van de andere modelsoorten: [LOD-DEKKING-19-12.md](LOD-DEKKING-19-12.md). Het centrale
> LOD-systeem zelf: [LOD-SYSTEEM-23-11.md](LOD-SYSTEEM-23-11.md).

## 1. Waarom

Een gewoon gebouw had twee niveaus: het detailgebouw tot de detailring en daarna één blok in de verre laag tot de zichtafstand. Op
900 m tekende de verre laag daardoor elk gebouw met al zijn muren, ook de muren die in een rij tegen de buren staan, en dichtbij was
de stap van een gebouw met dak naar een plat blok op 170 m goed te zien. De eigenaar wil 3 tot 4 niveaus overal.

## 2. De niveaus

| Niveau | Wat | Waar gebouwd | Tot (stand Hoog) |
|---|---|---|---|
| N0 detail | het volle gebouw (gevels, ramen, dakkapellen, schoorstenen) | `models3d_buildings.js`, hoofdthread | detailring 170 m |
| N1 massa | de footprint tot de goot plus de dakvorm: zadeldak (6 driehoeken) of schilddak (6) over de kleinste doos om de footprint; de gevels met het raamraster van de verre shader | werker (`farmesh.js`) | 250 m |
| N2 blok | het geëxtrudeerde blok met plat dak (het oude verre niveau) | werker | 600 m |
| N3 HLOD | het blok per HLOD-cel (`hlodblocks.js`, 30 m): gedeelde muren weg, een doos waar die binnen 1 px blijft, de kleur half naar het blokgemiddelde | werker | zichtafstand |

- N1 bestaat alleen waar het dak een vorm heeft (`roofKind` 1 zadel, 2 schild) en de footprint de doos voor minstens 85% vult
  (`ROOF_RECT_MIN`); anders is N2 ook het niveau tot 250 m. Een gebouw met plat dak heeft dus 3 niveaus (N0, N2, N3).
- N3 bestaat alleen waar het iets wint: een gedeelde muur (een buur op dezelfde rand, minstens even hoog, zelfde voet) of een doos.
  Een doos alleen bij hoogstens 48 hoeken, vulling minstens 80% (`N3_BOX_FILL`), overvulling hoogstens omtrek maal de fout plus
  π fout², en `boxError` hoogstens de fout. De fout is `HLOD_MAX_ERR_PX` (1 px) op de tweede grens, omgerekend met `N3_FOCAL`.
- De verborgen muren van N3 zijn quads van het N2-blok die bij N2 ophouden: er is geen tweede kopie in het geheugen.
- Alle niveaus gebruiken `MATS.building` en hetzelfde attribuutformaat: één multidraw-pool, geen extra programma of draw call per
  niveau. Per hoekpunt komt er één attribuut bij, `lodLvl` (2 bytes: eerste en laatste niveau van dat hoekpunt).

## 3. Grenzen per stand

De grenzen staan in `LOD_KINDS.building.lod.grenzen` = `[170, 250, 600]` met band 20 m en schalen met `lodScale()` (de stand). De
eerste grens is de detailring (`viewdist.js DETAIL_DIST`), niet het register; `buildingFarEdges(scale, R)` geeft de twee wissels van de
verre laag en houdt N1 minstens `BUILDING_N1_MIN` (40 m) achter de detailring en N3 minstens twee banden achter N1.

| Stand | lodScale | detailring (N0) | N1 tot | N2 tot | ondergrens register (`grensMin`) |
|---|---|---|---|---|---|
| Laag | 0,6 | 140 | 200 | 450 | 140 / 200 / 450 |
| Middel | 0,8 | 160 | 200 | 480 | |
| Vlot | 0,9 | 170 | 225 | 540 | |
| Hoog | 1 | 170 | 250 | 600 | |

ADR 0079: zicht >= 350 m, detailring >= 140 m, bomen >= 130 m; ook op Laag (de detailring blijft 140 m, de wissels liggen erachter).
`scripts/gebouwlod_test.mjs` toetst dat per stand.

## 4. De overgang (dither)

- N0 naar de verre laag: ongewijzigd (`buildingfade.js`, Bayer 4x4 op het gebouwmiddelpunt, band alleen open tijdens bewegen).
- Binnen de verre laag (`GLSL_FAR_LEVEL_VERT`): elk hoekpunt kent zijn venster `[eerste, laatste]` (`lodLvl`). Vóór de ingang van zijn
  eerste niveau klapt het hoekpunt weg (buiten de band) of krijgt het `vFarFade`; voorbij de uitgang van zijn laatste niveau klapt het
  weg of krijgt het `vFarOut`. De fragmentshader houdt complementaire pixels (`bayer >= 1 - t` weg voor het oude niveau, `bayer < 1 - t`
  voor het nieuwe), dus elke pixel komt van precies één niveau. `farLevelShows` is dezelfde regel in JS; de test loopt elke afstand,
  elke Bayer-waarde en elk venster na (ook met N0 erbij).
- Stilstaand is de band dicht (`uLodBand` 0): dan is het een harde wissel op de grens, zonder dubbele pixels.
- Het middelpunt (`lodCenter`) is per gebouw: een gebouw wisselt in één keer, niet per muur.

## 5. Schakelaars

- `?perfoff=gebouwlod`: de oude twee niveaus (detail en blok, geen `lodLvl`, het oude pad van `farTileSteps`).
- `?perfoff=lodgreedy`: de terugval van `lodkit3d.js` (een derde niveau voor fiets-zwart en kano via de gretige keten) uit.

## 6. Metingen (node, `scripts/perf/gebouwlod_meet.mjs`)

Driehoeken van de verre laag binnen de zichtafstand, vóór (2 niveaus) en na (4 niveaus), wereld van integratie-0.74:

| Plek | stand, zicht | voor | na | verschil | cellen | pools |
|---|---|---|---|---|---|---|
| dichte straat binnenstad | Laag, 350 | 7.212 | 7.270 | +1% | 5 -> 8 | 1 -> 1 |
| | Hoog, 350 | 6.839 | 6.924 | +1% | 5 -> 8 | 1 -> 1 |
| | Hoog, 600 | 17.778 | 17.839 | 0% | 7 -> 10 | 1 -> 1 |
| | Hoog, 900 | 49.229 | 46.185 | -6% | 15 -> 21 | 1 -> 1 |
| wijk De Wijert-Zuid | Hoog, 350 | 4.683 | 4.683 | 0% | 3 -> 5 | 1 -> 1 |
| | Hoog, 900 | 24.797 | 23.090 | -7% | 13 -> 20 | 1 -> 1 |
| uitzicht van de ring, 10 m hoog | Hoog, 350 | 8.223 | 8.378 | +2% | 4 -> 7 | 1 -> 1 |
| | Hoog, 900 | 43.941 | 43.026 | -2% | 12 -> 20 | 1 -> 1 |

- N0 (detailgebouwen) is voor en na gelijk: 57.751 (straat), 41.226 (wijk), 96.539 (ring).
- "cellen" zijn de meshes van de verre laag binnen het zicht (een tegel heeft nu tot 3 gebouwmeshes); ze vallen in dezelfde pool,
  dus de draw calls blijven gelijk. De multidraw-aanroep tekent wel meer bereiken (`cellen`).
- Bouwtijd per tegel van 320 m (390 tegels, 68.868 gebouwen): gemiddeld 2,4 -> 8,5 ms, het langst 163 ms, in de werker (niet op
  de hoofdthread). Het 31.000-gebouwenstuk van de binnenstad als één tegel: 171 -> ca. 800 ms in de werker.
- Geheugen van de gebouwbuffers voor die tegels: 54,5 -> 81,3 MB (+49%; `lodLvl`, de daken en de dozen).
- Effect op de gate: geen nieuwe draw calls of programma's; de driehoeken liggen tot 600 m 0 tot 2% hoger (de daken van N1) en
  voorbij 600 m 2 tot 7% lager.

## 7. Wat niet in node te meten is (Electron, coördinator)

- fps op de referentiemachine en op een GTX 1650-klasse kaart (Laag en Middel), vooral het multidraw-bereik met meer cellen;
- pop-in en de zichtbaarheid van de dither op 200-250 m (N1 naar N2) en 450-600 m (N2 naar N3), stilstaand en rijdend;
- hoe N1 eruitziet tegenover N0 op 170 m (dakhelling, gevelkleur van de topgevel, het raamraster op de topgevel);
- de bouwtijd van de werker tijdens het streamen (vooruitladen op de A7, binnenstad bij Ver en Heel ver);
- het geheugen in het spel (de 27 MB extra voor de 390 gemeten tegels is een node-schatting van de buffers).

## 8. TOP 5000: wat de agent moet registreren

Soort `building5000` staat klaar in het register: grenzen `[170, 600]`, band 20, `grensMin [140, 450]`, dither, en
`tris [[1500, 6000], [200, 800], [0, 100]]`. De agent die de TOP 5000 eigen gebouwmodellen bouwt:

1. bouwt per model drie niveaus: dichtbij (1.500-6.000 driehoeken), op afstand (200-800) en silhouet (hoogstens 100);
2. registreert elk model met `registerLodModel('building5000', naam, [n0, n1, n2])` en laat `auditLodModel` groen (precies 3 niveaus,
   binnen de budgetten, minCut 0,6 / 0,9);
3. zet de dither-overgang op het gebouwmiddelpunt: het attribuut `lodC` op de eigen geometrie en het materiaal via `buildingfade.js`
   (zoals de detailgebouwen), zodat de wissel naar de verre laag (N2/N3 van dit document) geen pop geeft;
4. zet het model in `scripts/lod_audit_test.mjs` (blok "bouwen") en voegt een regel toe aan `LOD_COVERAGE` als het een nieuwe soort is.
