# Stand squad ECHTE PLEKKEN (branch golf3-f8-echteplekken)

Overdrachtsbestand: een volgende agent begint hier, niet bij een gesprek. Werk het bij na elke stap en commit het mee.

Opdracht in het kort: sport- en vrijetijdsplekken laten kloppen met de echte wereld (aantal en ligging van padelbanen, golfholes met tee, fairway, green, bunker en water, kartbaan met de echte baanvorm, en de rest), met inventaris, data, lader, gameplay, tests en beeldscenes. Geen push, merge of tag; geen echte club- of bedrijfsnamen in speltekst.

## GEDAAN

| Wat | Bestand | Test | Commit |
|---|---|---|---|
| Ruwe bron: alle sport- en vrijetijdsobjecten uit de OSM-extracten (4988 objecten, alleen sporttags en vorm, geen namen) | `scripts/world/sportplekken.py`, `data/sportplekken_raw.json.gz` | gedraaid, 4988 objecten | eerste commit van deze branch |

## BEZIG

- `scripts/world/build_sportplekken.mjs`: van de ruwe bron naar `game/data/sportplekken.json` (RD-spelframe, per soort, golf per baan met holes).

## VOLGENDE STAPPEN

1. `scripts/world/build_sportplekken.mjs` afmaken: leest `data/sportplekken_raw.json.gz`, schrijft `game/data/sportplekken.json`. Rechthoeken (padel, tennis, voetbal, hockey, korfbal, paardenbak, jeu de boules ...) als `[x, y, rot, l, w]` (kleinste omhullende rechthoek, zoals `minRect` in `scripts/world/build_soccerfields.mjs`); punten voor speeltuin, sportschool, bowling, visplek; lijnen voor kart- en crossbanen (`highway=raceway`); golf per baan (`leisure=golf_course`) met holes uit `golf=hole` (lijn tee naar green, `ref` en `par`), `golf=tee`, `green`, `pin`, `fairway`, `bunker`, `water_hazard` als ringen (vereenvoudigd op 1 m).
2. `game/js/sportplekken.js` (puur, geen DOM): lader plus `padelParken()`, `golfBanen()`, `kartBanen()`. Test `scripts/sportplekken_test.mjs`: aantal banen en holes per locatie gelijk aan de ruwe bron, elke baan binnen 2 m van de bron, en met `GAME_WORLD` geen baan over gebouw, weg of water (anders SKIP van die stap; `scripts/lib/worldtiles.mjs` `loadWorld`, voorbeeld `scripts/world/soccerfields_world_audit.mjs`).
3. `scripts/world/sportplekken_audit.mjs`: tabel per soort (bron tegenover spel: bestaat, afwijking in m, aantal, activiteit) naar `docs/SPORTPLEKKEN-AUDIT-13-12.md`.
4. Padel (`game/js/padel.js`): elke echte kooi een eigen deur en prompt, potje op de kooi waar je staat (`game.court` in plaats van `site.court`), wachttijd per kooi, online de kooi meesturen in `extra().v`. Let op branch `golf3-p26` (Backspace in padel): houd de wijziging smal.
5. Golf (`game/js/echteplekken.js` `golfVenues`, `puttinglogic.js`, `pitchputt.js`): ronde met het echte aantal holes (9 of 18), green, bunker en water als echte veelhoek, lange holes ingekort (voortee op de holelijn, green op de echte plek).
6. Driving range (verste slag) en midgetgolf (alleen putten) op bestaande mechaniek.
7. Kartbaan: `game/js/kartbaan.js` staat vast op Ulrum (`kartbaanspoor.js`); meer banen via een baanlijst. Zie valkuil over Zernike.
8. `game/js/sportplekken3d.js`: vlakken en lijnen in de wereld (fairway, green, bunker, tennislijnen ...), dicht bij de speler.
9. Beeldscenes `ep-*` in `scripts/beeld/scenes.json`, changelog onder `[Unreleased]`, `scripts/coop_coverage.json`, `docs/LICENTIES.md`.

## BESLUITEN EN VALKUILEN

- **Bron en pijplijn:** dezelfde als `scripts/world/echteplekken.py` (#174): de lokale OSM-extracten `data/cache/groningen-latest.osm.pbf` en `data/cache/drenthe-latest.osm.pbf` in de HOOFDMAP (`C:/Users/abuis/GIT/GDE-Groningen/data/cache`, niet in de worktree). Niets opgehaald van internet. Drenthe alleen binnen de packs van `data/cache/province-drenthe`.
- **Draaien (duurt ongeveer 15 minuten, de pc is vol):**
  `M=C:/Users/abuis/GIT/GDE-Groningen/data/cache; $M/venv/Scripts/python.exe scripts/world/sportplekken.py --pbf "$M/groningen-latest.osm.pbf,$M/drenthe-latest.osm.pbf" --drenthe-packs $M/province-drenthe`
  Daarna alles in node op `data/sportplekken_raw.json.gz` (staat in git, dus de pbf is alleen nodig om te verversen).
- **Verworpen:** de pack-caches (`data/cache/province/c*.json.gz`) als bron: die zijn gefilterd (20 padelobjecten tegenover 39 in de pbf, geen `golf=*`).
- **Namen:** de ruwe bron bewaart geen `name`, `operator`, `brand` of contact; alleen een `hint` (padel, kart, midgetgolf, pitchputt) die uit de naam is afgeleid.
- **Kartbaan bij Zernike:** in de bron staat bij Zernike (spelframe ongeveer x -2050, y -2805) GEEN buitenbaan. Wat er is: `w474012393` (Ulrum, echte baanlijn, al in het spel) en `w47490179` (een karthal, gebouw, bij x 1661, y -2184, zonder baanlijn). Een baanvorm voor Zernike kan dus niet uit de bron komen; nog te beslissen en eerlijk te melden.
- **Bestaande code:** padel speelt op `site.court` (eerste kooi met een deur, hoogstens 4 kooien per park, `fits()` weigert een kooi in een hal); pitch & putt neemt hoogstens 6 holes van 30 tot 78 m met een ronde green van 9 m; karten is één baan met moduleconstanten.
- **Nog niets in beeld gezien** (geen Electron gedraaid).
