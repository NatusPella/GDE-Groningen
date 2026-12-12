# Flats en woontorens: ontwerp (#1556, epic #1555)

Stand: model, navigatie en tests staan (pure code); rendering en interieurs zijn vervolg. Code: `game/js/flatbuilding.js` (model), `game/js/flatnav.js` (bewegen, bezoeken, eigen woning). Tests: `scripts/flatbuilding_test.mjs`, `scripts/flatnav_test.mjs`.

## 1. Model (flatbuilding.js)
- Verdiepingen 0..12: 0 is de hal (3,4 m, de plint met de garage), 1..11 woningen, 12 de penthousevloer. Verdiepingshoogte 3,1 m (zelfde als `home.js` LEVEL_HEIGHT; de verhaalflat op niveau 11 blijft kloppen).
- Per verdieping, in een eigen vlakke frame (26 x 12 m): kern met trappenhuis en lift aan de westkant (op elke verdieping op dezelfde plek, een verticale schacht), een gang van 2 m, zes eenheden (drie noord, drie zuid). Op verdieping 12 beslaat het oostelijke blok het penthouse, met de deur aan het eind van de gang.
- Appartement: nummer (`verdieping*100 + k + 1`, bijv. 305), eigen voordeur (1,0 x 2,1 m) aan de gang, indeling en kamers. Indelingen: studio, tweekamer, hoek (de buitenste eenheden), penthouse. Kamers vullen de eenheid exact (test).
- De verhaalflat is 1101 (het glas naar het winkelcentrum). Zijn bestaande interieur (`flatplan.js`, `home.js`) blijft; de andere appartementen gebruiken de gegenereerde indelingen (interieurbouw uit de indelingen is vervolg).

## 2. Verticale beweging (flatnav.js)
- Trap: een glooiing te voet (`stairHeight`), geen teleport. De lift: knoppen per verdieping, een korte rit (afstand/snelheid, minimaal 1,5 s) met zachte start en stop (`liftEase`), deuren blijven 1,2 s open. De animatie zelf is vervolg.

## 3. Bezoeken
- `doorResponse`: eigen deur en door verhaal of missie geopende deuren gaan open; de rest blijft dicht met een vaste, korte bewonersreactie (per nummer; vijf regels, zomers, geen merken).
- Samen spelen: `guestRing`, een gast belt aan, de eigenaar moet thuis zijn en opendoen.

## 4. De eigen woning
- `offerHomes` biedt drie appartementen (de verhaalflat, een studio lager, een hoek), nooit het penthouse, met een huur. `assignHome`: gekozen of toegewezen met uitleg ("de huur is door twee te delen"; Tammo en Tessa delen). Opening-UI: vervolg.
- Opslag: `gde-flat-v1` `{ v: 1, id, chosen }`, per speler in de eigen opslag. Geen bewaarde waarde of kapotte data geeft 1101: bestaande saves breken niet en `gde-save-v1` wordt niet aangeraakt.

## 5. Camera per verdieping (eis eigenaar 12-12, hoort bij #1517)
- Verdieping n is zichtbaar als n <= huidige; alles erboven wordt verborgen (cutaway), de verdiepingen eronder blijven als schil (`floorVisible`, `visibleFloors`).
- De camera blijft in de band van de eigen verdieping (`cameraBand`, 0,15 m speling onder het plafond en boven de vloer); `clampCameraY` klemt, en `armLimit` kort de arm in zodat de camera niet door vloer of plafond komt. De koppeling met de volgcamera (#1517) is vervolg; de pure regels zijn getest voor elke verdieping.

## 6. Lazy laden (#1550)
- `loadSet(huidige)`: interieurs alleen op de eigen verdieping, alleen een schil (gang en deuren) op de verdieping eronder; niets erboven. Een appartementsinterieur wordt pas gebouwd met een open deur op de eigen verdieping (`interiorWanted`). Sluit aan op #1550 zodra dat in main staat; tot dan is dit de eenvoudige variant.

## 7. Eén footprint voor alle LOD's (#1514)
- `HOUSE_FOOTPRINT` (toren en plint) is de enige bron; `home.js` leest hem uit `flatbuilding.js`. `auditLods` meet per detailniveau de overlap van toren en garage (nu 0). Let op: de test dekt de gedeelde bron; de werkelijke far-LOD-massa in `farlod.js` en de tegels kon ik zonder gestagede wereld niet doorzoeken. Vervolg: de LOD-bouwers (ver-LOD, tegels) hun omtrek uit `lodFootprint` laten halen en dezelfde audit op de gebouwde geometrie draaien.

## Vervolg (niet gedaan)
Interieurbouw uit de indelingen, liftanimatie en -geluid, deuren met kloppen/bellen in de wereld (aansluiten op #1554), de keuze in de opening-UI, de camerakoppeling, LOD-bouwers op één omtrek. Alles hiervan is nog niet in beeld bekeken.
