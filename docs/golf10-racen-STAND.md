# golf10-racen: stand (Racen en tuning, pakket 2 "Iets om mee te racen", #1155)

## GEDAAN
1. Nitro Bruis: `game/js/vehicle/nitro.js` (pure), factor in `playerTune` (`vehicle/tuning.js`), tik in `player.js` (Shift in een auto, ook voor het lichaam van een gast), rakelings vult in `achievementtracker.js`. Test: `scripts/nitro_test.mjs`.
2. Stoplichtsprint, alleen de pure regels: `game/js/stoplichtsprint.js`, eis in `tuningpurpose.js`, test `scripts/stoplichtsprint_test.mjs`.
3. Zomeravondreeks, alleen pure regels: `game/js/zomeravondreeks.js` (vijf treden, `route: null`), test `scripts/zomeravondreeks_test.mjs`.

## BEZIG
-

## VOLGENDE STAPPEN
1. Stoplichtsprint bedraden: rechte route (tegels nodig, `ringcheck.js`-achtige controle), lichten in de wereld, `activitykit.js` en `registreerWedstrijd`, tik met gas, afstand en `gb.shiftLight` uit player.js, prijs via economy.
2. Zomeravondreeks: routes uittekenen op de echte kaart (polylines + poortindices voor `createRace`, controle zoals `ringcheck.js`, waypoint per poort via `routing.js` setUserWaypoint, finish met `racedecor.js`), voortgang bewaren per speler (stat zoals flitsrecord), `registreerWedstrijd`, en de starteis uit `reeksStart` in de startkaart. Prijzen zijn een voorstel, niet gebalanceerd.
3. Nitro: HUD-balk, driftbank-vulling (drift.js `banked`), zuiging achter rivaal, werkplaatsonderdeel "Bruisfles" (nu alleen `tuning.bruisfles` als vlag), fluit in motorlaag, FOV-stoot bij actief.

## BESLUITEN EN VALKUILEN
- Nitrotoets is Shift in een auto (fiets/brommer houden hun sprint). Drift vult via slipAngle in de tik zelf, dus gelijk voor host en gast.
- Racebeloningen x2 (eigenaarsbesluit 15) doet golf8-besluiten-regels: niet dubbel; prijzengeld hier is basisbedrag.
- coop_coverage_audit meldt al fouten voor de modules van golf5-h3-racen (flitsrecord, grotegarage, herkansing, sterren); niet van deze golf.

## NIET IN BEELD GEZIEN
- Alles: geen Electron gedraaid. Nitrogevoel, balans (14 per rakelings, 3 s brand, 1,5x trek) zijn getallen uit de code.
