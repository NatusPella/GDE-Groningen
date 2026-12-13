# Stand golf5-h1-wereldfysica (wereldfysica: botsklassen en de hele straat)

Bron: audit wereldstijl en fysiek, hoofdstuk 8 pakket 1, 2 en de kleine punten van pakket 3. Branch `golf5-h1-wereldfysica`, vanaf `integratie-0.73` (bf627278e).

## GEDAAN
1. Pure botsklassentabel `game/js/impactclasses.js` (klassen 0, R, L, M, Z; `KIND_CLASS`, `propDefaults`, `defaultsOf`, `impactClassProblems`) met exact de waarden van vóór de tabel. Test: `scripts/impactclasses_test.mjs` (vastgezette oude waarden, klasse-regels).
2. `breakables.js` PROP_DEFAULTS en `streetclutter.js` CLUTTER_PROPS lezen uit de tabel. `scripts/omverrules_test.mjs` leest nu de tabel in plaats van de brontekst van breakables.js.

## BEZIG
-

## VOLGENDE STAPPEN
Zie de commits; deze lijst wordt bijgewerkt per stap.

## BESLUITEN EN VALKUILEN
- Niets gemeten, niets in beeld gezien, geen Electron gedraaid.
- Klasse M heeft geen massagrens naar boven: zware dingen met een eindige drempel (bomen, container, plantenbak, abri) blijven M omdat ze nog breken; Z is alleen wat nooit breekt (drempel 99 of Infinity).
