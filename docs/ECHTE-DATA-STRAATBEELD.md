# Echte data uit straatbeeld (Mapillary): borden, meubilair en gevelkleuren

Issue #1726. Naslag bij `game/js/mapillarysigns.js`, `game/js/streetviewfacade.js` en de scripts onder `scripts/data/`. Constitution 4: het **spel** haalt niets op; alles hieronder gebeurt bij de **ontwikkeling** en de repo bevat alleen het kleine afgeleide bestand.

## Wat erin zit

| bestand | inhoud | gemaakt met |
|---|---|---|
| `game/data/mapillary_borden.json.gz` | verkeersborden: positie (RD, 0,1 m), bordcode van `roadsigns/catalog.js` (RVV 1990), kijkrichting (5 graden of onbekend), eerste en laatste zien (maanden sinds 2000-01) | `node scripts/data/mapillary_borden.mjs --gebied=stad` |
| `game/data/mapillary_meubilair.json.gz` | straatmeubilair en wegdetail: lantaarnpalen, verkeerslichten, banken, afvalbakken, fietsenrekken, brandkranen, brievenbussen, winkelbordjes, kolken, putdeksels, spandoeken, verdeelkasten, richtingborden, wegmarkering (zebra, stoplijn, haaientanden, pijlen), verkeersspiegels, paaltjes | idem |
| `game/data/gevelkleuren_straatbeeld.json.gz` | per pand: middelpunt (RD), mediane gevelkleur, aantal gebruikte beelden (1 tot 3), spreiding | `node scripts/data/mapillary_gevel.mjs` |

Alleen feiten: **geen foto's**, geen bijdrager-id's, geen auteursnamen, geen gezichten of kentekens. Reclame (`object--sign--advertisement`, billboards) wordt bewust niet bewaard (echte merken, constitution 2). Tabelvorm: kolommen met delta's (zie `packTable`), zo blijft het klein.

## Methode

**Borden en meubilair.** `GET /map_features?bbox=...&object_values=...&fields=object_value,geometry,first_seen_at,last_seen_at,aligned_direction&limit=5000`, vakken van 0,01 graden (0,0001 vierkante graden; de limiet is 0,01 vierkante graden). Een vak dat het limiet raakt of een 400/500 geeft, wordt in vieren gesplitst. Per vak wordt de ruwe uitkomst (alleen de vijf velden) in `data/cache/mapillary/mf` bewaard (buiten git), zodat een herstart doorgaat waar hij bleef. Daarna: klasse naar bordcode (`scripts/data/mapillary_mapping.json`: 126+ klassen, plus patronen voor snelheden), alleen laatst gezien binnen 5 jaar, dubbelen binnen 3 m (borden) of 1,5 m (meubilair) samengevoegd.

**Gevelkleur.** Per pand (de top 1000 van `scripts/world/top_gebouwen.mjs` en daarna de binnenstad) zoekt `mapillary_gevel.mjs` per gevel (zijde van 4 m of langer) de beste beelden: `/images?bbox` per vak van 0,005 graden (geen panorama's), kandidaat als de camera 5 tot 30 m van het gevelmidden staat, aan de buitenkant (hoek met de gevelnormaal kleiner dan 53 graden (cos \u2265 0,6)) en de kijkrichting (`compass_angle`) binnen 35 graden naar het gevelmidden wijst. Score: afstand dicht bij 15 m, gerichtheid, recentheid, gevellengte. Hoogstens 3 beelden per pand, onderling 8 m uit elkaar. Per beeld: `/:id/detections?fields=value,geometry` (de `geometry` is een base64-vector-tile, gelezen door `scripts/lib/mvt_polygon.mjs`); het gebouwvlak (`construction--structure--building`) dat het gevelmidden bevat (horizontale beeldhoek aangenomen op 70 graden) is het masker, hemel, begroeiing, voertuigen, mensen en palen vallen eruit. De miniatuur (1024 px) staat tijdelijk in `data/cache/mapillary/img`. `scripts/lib/facade_color.mjs`: verkleinen tot 320 px, witbalans uit het asfalt (grijswaarde-referentie, begrensd op 0,85 tot 1,18), ramen, deuren en glas eruit (donker of blauwig), k-means met 3 groepen, de mediane kleur van de grootste groep. Over de beelden van een pand: mediaan per kanaal; spreiding is de grootste afstand tot de mediaan.

**Gebruik in het spel.** `streetviewfacade.js`: `streetViewWall(index, cx, cy)` geeft de kleur van het pand binnen 6 m van het midden als het aantal beelden minstens 2 is; `applyStreetViewWall(profile, rec, nearestWall)` zet die in het gebouwprofiel (`wallSrc: 'straatbeeld'`). Voorrang: handmatige override van de landmarks (`wallSrc: 'landmark'`) > straatbeeld > OSM-kleur en schatting. `mapillarysigns.js`: `mergeSigns(planned, index)` zet een beoogd bord (placement.js) op de echte plek als er binnen 12 m een echt bord van dezelfde soort ligt (voor snelheidsborden telt elke A1; de limiet blijft uit `legalLimitKmh` komen) en voegt echte borden zonder tegenhanger toe (niet op een rijbaan: `blocked`); `mergeFurniture` vult de gemeentedata aan; `auditSigns` meet de overlap.

Aansluiting op de branch `v077-g-borden` is een paar regels: `roadSignsForMap` roept na het regelwerk `mergeSigns(planned, index, { blocked: (x, y) => onCarriageway(map, x, y) })` aan; `loadMapillary(base, 'borden')` laadt het bestand (zonder bestand is er gewoon geen echte data). De heading is `aligned_direction` van Mapillary (kompas); of dat de kijkrichting van het bord of de camera is, moet in het spel nog naast een paar bekende borden worden gecontroleerd (zie "Open").

## Limieten en voorwaarden

- Entities API (`graph.mapillary.com/:id`): 60.000 verzoeken per minuut per app, geen daglimiet. Search API (`/images?bbox`, `/map_features`): 10.000 per minuut per app. Tiles API (`tiles.mapillary.com`, niet gebruikt): 50.000 per dag.
- `bbox` kleiner dan 0,01 vierkante graden (wij houden vakken van hoogstens 0,0001 of 0,000025 vierkante graden aan); `limit` standaard 2000, hoogstens 5000; een bbox-zoekopdracht die 15.000 beelden doorzoekt zonder match geeft foutcode 100 (wij splitsen het vak).
- Bij throttling: "Application request limit reached" (code 4): wij wachten met exponentiele backoff en gaan door. Vaste limiet in de scripts: hoogstens 2 verzoeken per seconde (de afspraak is hoogstens 5); het aantal verzoeken en de header `x-app-usage` staan in de uitvoer.
- Commercieel gebruik voor productontwikkeling is toegestaan; scrapen buiten de gepubliceerde API's en doorverkopen van de dienst niet. Wij gebruiken alleen de API.
- Bronvermelding verplicht: Mapillary en een link naar mapillary.com. In het spel: "Straatbeeld-gegevens: Mapillary (CC BY-SA 4.0), mapillary.com" (credits, zonder logo; een bewuste uitzondering op regel 2 van de constitution voor de eigenaar, net als OSM en PDOK). Wij serveren geen beelden, dus geen logo.
- Licentie CC BY-SA 4.0: de afgeleide bestanden bevatten alleen feiten (posities, soorten, kleurgemiddelden); de repo bewaart geen foto's. Zie ook `docs/DATA-BRONNEN.md` en `docs/LICENTIES.md`.

## Het token (geheim)

Constitution 5. `scripts/lib/mapillary_token.mjs` (zelfde patroon als `scripts/ai/keys.mjs`) zoekt het token in: de omgevingsvariabele `MAPILLARY_TOKEN`, een `.env` (alleen regels waarvan de naam met `MAPILLARY` begint; waarde met `MLY|`, naam met `TOKEN`; `SECRET`, `APP_ID` en `CLIENT_ID` nooit), of `~/.gde/mapillary.token`. Het token gaat alleen als `Authorization: OAuth ...`-header naar `graph.mapillary.com`, nooit in een URL, log, foutmelding of bestand; elke tekst gaat door `mask()`. De scripts melden alleen "token gevonden: ja/nee". Test: `scripts/mapillary_token_test.mjs` (met een nep-`.env` in een tijdelijke map; andere sleutels komen niet terug; maskeertest). Een grep-test in dezelfde test keurt de afgeleide bestanden op `MLY|`.

## Herhalen

```
node scripts/data/mapillary_borden.mjs --gebied=stad [--rapport]        # of kommen, provincie, of w,s,e,n; hervatbaar
node scripts/data/mapillary_gevel.mjs --osm=data/cache/province --top=data/cache/gevelkleur/top1000.json --bladen=3
node scripts/mapillary_borden_test.mjs; node scripts/mapillary_gevel_test.mjs; node scripts/mapillary_token_test.mjs
```

`--rapport` toont de Mapillary-klassen die nog niet in `scripts/data/mapillary_mapping.json` staan (de uitbreiding van de mapping begint daar).

## Samen spelen

De data is statisch en deterministisch: elke speler leest dezelfde bestanden en rekent met dezelfde kaart dezelfde borden en kleuren uit; er gaat niets over het net en niets in een save. Zie `docs/COOP-GAST.md` ("Echte data uit straatbeeld"). Test: `scripts/mapillary_borden_test.mjs` (deterministisch samenvoegen), `scripts/mapillary_gevel_test.mjs`.
