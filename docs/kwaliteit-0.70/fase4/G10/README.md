# G10: wereld vervolg (#1460, fase 4)

Branch `fase4-wereld4`, basis `integratie-0.67` (108d798f7). Wereld: de gebouwde wereld van `fase4-gateproef`.

## 1. Water in kruisingen

- Oorzaak: een water-polygoon uit de tegeldata liep tot in de kruisingsschijf van een gelijkvloerse kruising.
- Fix in de tegelbouw (`worldbuilder.js clearJunctionWater`, aangeroepen in `build_province.mjs`, dus ook voor
  `stad_laag.mjs`): het water wijkt tot net buiten een schijf (halve breedste weg + 1 m) om elke kruising van
  minstens drie autowegeinden op maaiveld. Een kruising op een viaduct of oprit (z buiten -1..1,5 m) blijft buiten
  schot; de audit slaat die nu ook over (de Beertsterweg-treffer was een oprit boven vaarnetwater).
- `kruising_water_audit.mjs --strict` staat in de zware fase van `test_all.mjs`; `junction_water_test.mjs` (8 tests).
- Meting: zie de tabel onderaan (voor = de 15 getroffen pakken opnieuw gebouwd zonder de fix, na = met de fix,
  beide met `scripts/world/rebuild_packs.mjs`).

## 2. Verre gebouwen als grijze blokken

- `buildingLodStyle` (models3d_buildings.js) gaf de verre kopie een verdonkerde paletkleur en elk plat dak 0x68686a.
- Nu: dezelfde hex door `dsWereld` als `habboMaterial`, maal het lineaire gemiddelde van de textuur (baksteen,
  pannen, bitumen); platte daken in de toon die het nabije mesh kiest. Alleen vertexkleuren: geen extra draw-calls
  of driehoeken. `farlod_test.mjs` 135/135.
- Beeld: `oost-ver-voor-na.jpg`, `app-ver-voor-na.jpg`.

## 3. Kaal weiland met rechte naad (Essen, heli 60 m)

- Bevestigd in beeld (`essen-b-voor-na.jpg`, links): een groot grasvlak zonder gras, met een rechte rand.
- Oorzaak: `grass.js` liet een hele (soms honderden meters grote) driehoek weg zodra zijn midden op een pad of in
  water lag. Niet de tegeldata: de groenvlakken trianguleren goed.
- Fix: `greenwater.js dryPavedSplit` deelt zo'n driehoek in vieren tot de randen onder 1,5 m liggen en laat alleen
  de stukjes op het pad of in het water weg (nat als een hoek of het midden in het water ligt).
  `greenwater_test.mjs` (blok met 6 controles) en `grass_water_paved_test.mjs` groen.

## 4. Z-fighting (`zfight_audit --r=450`)

| | flush m² | bleed m² |
|---|---:|---:|
| oude audit, oude geometrie (G5) | 947,38 | 7,83 |
| nieuwe audit, oude geometrie | 429,54 | 7,83 |
| nieuwe audit, nieuwe geometrie | 95,02 | 7,83 |

- Audit: telt binnen een `THREE.LOD` alleen niveau 0 (de leien en de kale kap van niveau 1 stonden nooit samen in
  beeld: 278 m² op de kerkdaken) en geen zijde die onder het maaiveld kijkt (bodemkappen op h 0).
- Geometrie: de kapelmuur van de Jozefkathedraal staat niet meer op de schipmuur (195 + 85 m²); plint en kroonlijst
  van de Stadsschouwburg 2 cm los van het middenrisaliet.
- Open: bleed 7,83 m² (ramen van een gewoon schoolgebouw tegen de muur van een kit-school bij -110,-45; een
  winkelpui tegen een poortdeur bij -60,-38), Pepergasthuis 13,6 m² en de kit-fabrieken (6,4 m² elk).

## Meting kruising_water_audit

| wereld | kruisingen op maaiveld | met water |
|---|---:|---:|
| gateproef (oude audit, met opritten) | 103.323 | 26 |
| 15 pakken herbouwd zonder fix | 102.319 | 25 |
| 15 pakken herbouwd met fix (64 waterrijen teruggesneden) | 102.407 | 3 |

De 3 resterende liggen in stadstegels (Rijksweg bij 2929,-1047 en 3228,-1158; Uppsalaweg bij 2547,1394). Die bouwt
`rebuild_packs.mjs` niet; de stad haalt haar water uit dezelfde `buildProvince` (stad.json heeft geen water,
`stad_laag.mjs`), dus de volledige wereldbouw neemt de fix mee. Nog niet gemeten op een volledige bouw.
Let op: een `STAD_LAAG_CACHE` van voor deze wijziging moet weg.

## Nog niet bekeken

- In de laatste Essen-opname (rechts in `essen-b-voor-na.jpg`) staat het slootwater niet in beeld; in de run ervoor
  (zelfde pose, grovere deling) wel. De wijziging raakt alleen het gras (`grass.js`); waarschijnlijk was het water
  nog niet gestreamd. Een herhaalopname is niet gedaan (Electron-budget).
- Prestatie verre laag: alleen andere vertexkleuren, geen meting gedaan. Het gras heeft langs paden en sloten meer
  kleine driehoeken (deling tot 1,5 m); niet gemeten in fps.
- De 3 stadskruisingen na een volledige wereldbouw.
