# Voetbalvelden en horecazaken in de hele provincie (29-11)

Wens van de eigenaar: elk voetbalveld in de provincie ziet eruit als een voetbalveld, en elke echte plek met horeca heeft een horecazaak. Spec: [wereld](../.specs-fire/standards/wereld.md). De wereldtegels zijn niet opnieuw gebouwd: beide lagen zijn dunne aanvullingsbestanden naast de tegels (zoals `vaarnet_fixes.json`) die het spel tekent.

## Voetbalvelden

- `scripts/world/build_soccerfields.mjs` maakt `game/voetbalvelden.json` uit de OSM-packs (leisure=pitch met sport=soccer of football): de kleinste omhullende rechthoek per veld (middelpunt, lengte, breedte, lengteas), ingekort tot 60% als de lijnen anders over een gebouw of weg zouden lopen. 493 van 537 velden (39 te klein, 5 te groot).
- `game/js/soccerfieldgeo.js` (pure indeling: strafschopgebied, doelgebied, middencirkel, stippen, doelen, vlaggen, wisselbanken, hek; schaal naar jeugd- en minivelden), `soccerfieldmesh.js` (platte arrays) en `soccerfield3d.js` (drie meshes voor alle velden samen: turf, props, net). Maaistrepen en lijnen vanaf 450 m, doelen met net, vlaggen, banken en hek vanaf 170 m.
- Voetbalmechanica: `pitchPlacement(park, size, velden)` zet de wedstrijd op het getekende veld bij het park en de veldlaag laat dat veld los zolang de wedstrijd loopt. Voetbal kan zo op elk getekend veld.
- Audit: `node scripts/world/soccerfields_world_audit.mjs` (vereist een wereld; `GDE_PREBUILT_WORLD`). Test: `node scripts/soccerfield_test.mjs`.

## Horecazaken

- `game/js/horecanamen.js`: register van 64 verzonnen namen in vier soorten (café, restaurant, snack, ijs); een deterministische keuze per plek, geen dubbele namen binnen 150 m, geen echte merken.
- `scripts/world/build_horecazaken.mjs` maakt `game/horecazaken.json` uit `facilities.json`, `shopplaces.json` en de horeca-POI's van de stadstegels (1414 zaken): per plek de voordeur op de gevel van het dichtstbijzijnde pand die naar de straat kijkt (anders een vrijstaand paviljoen), de gevelhoek en de naam.
- `game/js/horecazaak3d.js` en `horecazaakmesh.js`: uithangbord met de naam (een plaat van 8 x 8 vakken), luifel, deur, menubord, ramen die 's avonds gloeien en een terras met tafels en stoelen op vrije grond, binnen 140 m (terras 70 m); drie meshes voor alle zaken samen.
- `horeca.js`: elke zaak heeft een bestelplek (de afstand voor "dubbel" ging van 250 naar 45 m) en de naam bij het bestellen is die van het bord.
- Audit: `node scripts/world/horecazaken_audit.mjs`. Test: `node scripts/horecazaak_test.mjs`.

## Voor en na (gemeten op de wereld van doorspeel-28-11)

| | voor | na |
|---|---|---|
| voetbalvelden met lijnen en doelen | 0 (1390 groenvlakken `pitch`, geen sport erbij) | 493 van 537 velden in de bron |
| velden over een gebouw of weg | n.v.t. | 2 |
| echte horecaplekken met bestelplek | 1052 van 1414 | 1414 |
| horecaplekken met bord, luifel en terras | 0 | 1414 (1100 aan een gebouw, 314 vrijstaand) |
| deuren op een pandwand | n.v.t. | 100% van de zaken met pand |

## Niet gedaan of niet bekeken

Niet in de echte game gezien (alleen op proefpagina's met platte grond); de fps in het spel is niet gemeten; het terras controleert wegen en gebouwen, maar niet een tafel op een perron of in een sloot; kleine velden onder 18 m en grote complexen (sports_centre, stadion) zijn overgeslagen; de LOD vanuit de verte is de bestaande grasstrepen-textuur zonder lijnen.
