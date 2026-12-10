# F3y: de kade bij (22813, -13624) (M14, Delfzijl)

Onder #1460. Vervolg op F3v: de spelbot reed in M14 ("De dijk") twee keer vast tegen de kade bij (22813, -13624) en viel na ongeveer
100 s duwen in het water ("De kade houdt je tegen", daarna "Plons!"). De plek ligt ongeveer 350 tot 465 m naast de GPS-lijn.

## Wat daar is

Delfzijl, Kwelderland: de Noorsestraat en de Eemsweg komen samen bij (22811, -13640). Daar begint een fietspad van 2 m (OSM-weg
155276523) dat noordwaarts naar de Waddenweg loopt en verder als fietspad langs de Langelaan. Bij (22812, -13620) loopt dat fietspad
over een dam: ten westen eindigt een sloot (die van de Eemsweg) en ten oosten ligt de vaart die onder de brug van de Waddenweg
(22824, -13607) tot (22840, -13611) door gaat. In de kaart zelf (de waterpolygonen van de tegels) is de dam droog.

Wat er in het spel van werd: het vaarnet (`game/vaarnet_fixes.json`) had daar een "gat" `[22820.8, -13605.3, 33.5, 22.4, 1.243, 2]`,
een rechthoek water die `scripts/world/vaarnet.mjs --fixes` maakt waar de kaart het water bij een brug onderbreekt (closeGaps dicht
tot 70 m rond een brug alles tussen twee stukken water, clusterGaps maakt er rechthoeken van). Die rechthoek verbond de sloot met de
vaart dwars over de dam en over het fietspad (de vaart zelf loopt in de kaart al onder de brug door; boten hadden dit stuk niet nodig). In Electron gemeten (paginascript, `overOpenWater` van het spel): voor de fix was het fietspad op de dam over
ongeveer 6 m water; een auto die er rustig over reed werd door de kaderegel tegengehouden (`guardWaterEdge`) en viel erin ("Plons!",
beeld `kade-dam-voor.jpg`). Na de fix is de dam droog en rijdt de auto er gewoon overheen (`kade-dam-na.jpg`).

Waarom kwam de bot daar? In een achtervolging plant de bot over de looproute (`planLandRoute(..., 'walk')`, bewust voor M26 #354:
beide kanten op door elke straat en door een voetgangersstraat). In M14 verliet die looproute 2,6 km voor de sluis de weg: van de
Kustweg over voetpaden naar de Eemsweg, dan het fietspad over de dam, fietspaden en fietsbruggen langs de Langelaan, het Tunnelpad
en pas bij de Willem Barentsstraat weer de weg. De autoroute en de GPS-route blijven op de weg (465 m van de kade).

Wegennet, drive-graaf en GPS kloppen dus: geen ontbrekende brug, geen weg die op de kade eindigt. Twee oorzaken:

1. **Wereld (vaarnet)**: water van het vaarnet over een fiets- of voetpad op maaiveld waar de kaart droog is. Provinciebreed meet de
   nieuwe audit `scripts/world/gaten_paden_audit.mjs` dit op **1.056 van de 3.793 gaten en verbindingen** (o.a. Oostersluisweg en
   Damsterdiep in de stad, Aadijk, het Trekpad bij Delfzijl, het Jaagpad, het Koerspad).
2. **Bot**: een auto in een chase volgde een looproute over fietspaden en fietsbruggen.

## Wat er veranderd is

| wat | waar |
|---|---|
| een cel van het vaarnet die (met 1,5 m marge) op een fiets- of voetpad op maaiveld ligt waar de kaart droog is, wordt niet ingevuld (closeGaps en het aan elkaar groeien van een hoofdvaarweg), en een rechthoek van gaten en verbindingen die zo'n pad raakt wordt opgedeeld tot hij vrij is; de zee (een verbinding door de dijk naar de kust) en de handmatige links niet | `scripts/world/vaarnet.mjs` (`Raster.opPad`, `blokkeert`, `gatenVan`, `vrijeStukken`), `scripts/lib/padenindex.mjs` (nieuw) |
| `vaarnet_fixes.json` en `vaarnet.json` opnieuw uit de audit op de wereld van fase4-gateproef (10-12) | `game/vaarnet_fixes.json`, `game/vaarnet.json` |
| audit: welk gat, welke verbinding of welk sluisgat legt water op een pad op maaiveld (exit 1 boven `--max`, standaard 0) | `scripts/world/gaten_paden_audit.mjs` (nieuw) |
| een auto in een chase volgt de looproute alleen als die past (hooguit 25 m pad, geen brug op een pad); anders de autoroute met de eenrichtingswegen genegeerd; begint die ver weg (M26: een straat dicht voor auto's), dan toch de looproute | `game/js/botlogic.js` (`carFitRoute`, `chaseRoutePick`), `scripts/bot/bot.page.js` (`plan`), `game/js/routing.js` (`planLandRoute` met `{ free: true }`) |

Na de fix: 0 van 3.757 gaten en verbindingen over een pad (`gaten_paden_audit`), 0 waterstukken over een gebouw
(`gaten_gebouwen_audit`). Het vaarnet: 3.260 km takken tegen 3.268 km met de oude fixes op dezelfde wereld (-0,25%), alle 18 havens
en zeetoegangen blijven bereikbaar.

**Release:** de gaten zitten niet in de tegels; het spel laadt `vaarnet_fixes.json` en `vaarnet.json` bij het starten
(`vaarload.js`). Een verse `--world` is voor deze fix niet nodig; wel moeten beide bestanden mee in de stage (dat doet `build.mjs`).
Wordt de wereld later opnieuw gebouwd, draai dan `node scripts/world/vaarnet.mjs --fixes`, `node scripts/world/vaarnet_graph.mjs
--write` en `node scripts/world/gaten_paden_audit.mjs` op die wereld (zoals al voor `gaten_gebouwen_audit`).

## Tests

- `node scripts/vaarnet_paden_test.mjs` (nieuw, zonder wereld): de index, closeGaps laat de cellen op een fietspad leeg, het water
  onder de brug blijft, geen gat raakt het pad, vrijeStukken deelt op, de zee niet.
- `GDE_PREBUILT_WORLD=<wereld> node scripts/bot_chaseroute_test.mjs` (nieuw): de pure regels en op de echte kaart M14 (de looproute
  langs de kade wordt afgewezen, de autoroute blijft meer dan 200 m van de kade en komt bij de sluis) en M26 (vanuit de
  Gelkingestraat blijft de looproute).
- `node scripts/world/gaten_paden_audit.mjs --world=<wereld>`: 0.
- Groen: `vaarnet_huizen_test`, `vaarnet_test`, `vaarwegklasse_test`, `sluizen_test`, `boatspots_test`, `boat_waypoint_test`,
  `regattabaan_haven_test`, `water_patch_dry_test`, `water_spots_test`, `werf_wereld_test`, `werflive_test`, `botlogic_test`,
  `mode_route_test`, `route_bridge_test`, `edge_smoke_test`, `gaten_gebouwen_audit`.
- `boat_land_test` faalt op etappe 1 van M17 (13,3 km voor 1,2 km bij brug 1 in Veendam): dat faalt ook met de oude fixes op
  dezelfde wereld (gemeten), dus niet door deze fix; het vaarnet van main is op een oudere wereld gebouwd. Voor de coördinator.

## Samen spelen

Alleen een wereldfeit (het water van het vaarnet), voor iedere speler gelijk; er gaat niets over het net. De bot is testgereedschap.

## Nog niet bekeken

Zie het eindcomment op #1460 voor de spelbotrun.
