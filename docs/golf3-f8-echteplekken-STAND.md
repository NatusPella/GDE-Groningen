# Stand squad ECHTE PLEKKEN (branch golf3-f8-echteplekken)

Overdrachtsbestand: een volgende agent begint hier, niet bij een gesprek. Werk het bij na elke stap en commit het mee.

Opdracht in het kort: sport- en vrijetijdsplekken laten kloppen met de echte wereld (aantal en ligging van padelbanen, golfholes met tee, fairway, green, bunker en water, kartbaan met de echte baanvorm, en de rest), met inventaris, data, lader, gameplay, tests en beeldscenes. Geen push, merge of tag; geen echte club- of bedrijfsnamen in speltekst.

## GEDAAN

| Wat | Bestand | Test | Commit |
|---|---|---|---|
| Bouwscript van de ruwe bron naar `game/data/sportplekken.json` (padel per kooi, golf per baan met holes, circuits, rest per soort; `--check` faalt als het bestand in git afwijkt) | `scripts/world/build_sportplekken.mjs` | `node scripts/world/build_sportplekken.mjs --check` (niet opnieuw gedraaid door de overname) | 2e commit |
| Pure lader en vragen (`padelParken`, `golfBanen`, `golfRonde`, `kartBanen`, `soort`, `dichtbij`) | `game/js/sportplekken.js` | `node scripts/sportplekken_test.mjs` (7 stappen: bron tegenover spel, holes, padelmaten, kart, soorten) | overname-commit |
| Ruwe bron: alle sport- en vrijetijdsobjecten uit de OSM-extracten (4988 objecten, alleen sporttags en vorm, geen namen) | `scripts/world/sportplekken.py`, `data/sportplekken_raw.json.gz` | gedraaid, 4988 objecten | eerste commit van deze branch |

## BEZIG

Niets lopends. Stap 1 en 2 van de lijst hieronder zijn gedaan (bouwscript, data, lader, bron-test). De wereldstap van de test (geen baan over gebouw, weg of water met `GAME_WORLD`) is nog niet gebouwd.

## ONZEKERE LIGGING (ligging niet bevestigd)

- Padelpark `w1410134582` (Wagenborgen): twee vlakken van 18 x 14,5 m, geen padelmaat (20 x 10); mogelijk geen losse banen. Test slaat dit park over.
- Padelparken met `banen: []` (sportcentrum zonder ingetekende kooi, o.a. Diepswal, Lieveren, Hoogkerk-zuid, Winsum, Yde): het aantal kooien is in de bron onbekend; niet verzinnen.
- Golfbanen `w96562216` (Eelde) en `w93109089` (Losdorp): 0 holes in de bron; een baan met `geschat: 1` heeft holes uit green en dichtstbijzijnde tee, zonder nummer of par.
- Kart: alleen Ulrum heeft een baanlijn. Een buitenbaan bij Zernike staat niet in de bron (alleen een karthal bij Hunzepark, x 1725, y -2146). Geen baanvorm verzinnen; melden aan de eigenaar.

## VOLGENDE STAPPEN

1. (GEDAAN) `scripts/world/build_sportplekken.mjs`: leest `data/sportplekken_raw.json.gz`, schrijft `game/data/sportplekken.json`. Rechthoeken (padel, tennis, voetbal, hockey, korfbal, paardenbak, jeu de boules ...) als `[x, y, rot, l, w]` (kleinste omhullende rechthoek, zoals `minRect` in `scripts/world/build_soccerfields.mjs`); punten voor speeltuin, sportschool, bowling, visplek; lijnen voor kart- en crossbanen (`highway=raceway`); golf per baan (`leisure=golf_course`) met holes uit `golf=hole` (lijn tee naar green, `ref` en `par`), `golf=tee`, `green`, `pin`, `fairway`, `bunker`, `water_hazard` als ringen (vereenvoudigd op 1 m).
2. (GEDAAN, behalve de wereldstap) `game/js/sportplekken.js` (puur, geen DOM): lader plus `padelParken()`, `golfBanen()`, `kartBanen()`. Test `scripts/sportplekken_test.mjs`: aantal banen en holes per locatie gelijk aan de ruwe bron, elke baan binnen 2 m van de bron, en met `GAME_WORLD` geen baan over gebouw, weg of water (anders SKIP van die stap; `scripts/lib/worldtiles.mjs` `loadWorld`, voorbeeld `scripts/world/soccerfields_world_audit.mjs`).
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
- **Test:** `node scripts/sportplekken_test.mjs` leest de ruwe bron (`objecten[]` met `t`-tags en `g` in lat/lon) en het spelbestand; geen opslag, geen netwerk.
- **Nog niets in beeld gezien** (geen Electron gedraaid).
