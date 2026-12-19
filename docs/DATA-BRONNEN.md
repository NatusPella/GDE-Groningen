# Databronnen buiten OSM

Open data die bij de **ontwikkeling** is opgehaald en als klein afgeleid bestand in de repo staat (constitution 4: het spel zelf haalt niets op). De ruwe downloads blijven buiten git, in `data/cache/ndw` en `data/cache/mapillary` (genegeerd door `.gitignore`).
Het zijn alleen objectlocaties, zonder persoonsgegevens.

| bestand in de repo | bron | licentie | gemaakt met | stand |
|---|---|---|---|---|
| `game/data/msi_groningen.json` | NDW open data: `https://opendata.ndw.nu/ndw_msi_shapefiles_latest.zip` (matrixsignaalgevers van Rijkswaterstaat: punt, weg, rijbaan, strook, km, richting) | CC0 (NDW open data) | `node scripts/world/extract_msi.mjs --zip=<download> --datum=<datum>` (docs/SNELWEGBEBORDING.md) | 19-12-2026: 77 portalen, 230 MSI binnen de wereld |
| idem (`drips`) | NDW open data: `https://opendata.ndw.nu/dynamische_route_informatie_paneel.xml.gz` (DATEX II-tabel van de tekstpanelen: omschrijving, berm/portaal, punt, richting) | CC0 (NDW open data) | hetzelfde script | 19-12-2026: 33 DRIP's binnen de wereld |
| `game/data/mapillary_borden.json.gz`, `mapillary_meubilair.json.gz`, `gevelkleuren_straatbeeld.json.gz` | Mapillary Graph API v4 (`https://graph.mapillary.com`: `map_features`, `images`; thumbnails tijdelijk): positie, soort en kijkrichting van verkeersborden en straatmeubilair, en per pand de mediane gevelkleur | CC BY-SA 4.0 (Mapillary-bijdragers; alleen feiten in de repo, geen foto's, geen bijdragers) | `node scripts/data/mapillary_borden.mjs --gebied=stad` en `node scripts/data/mapillary_gevel.mjs` (docs/ECHTE-DATA-STRAATBEELD.md; token uit de `.env`, nooit in de repo) | zie docs/ECHTE-DATA-STRAATBEELD.md |

Geraadpleegd, niet in de repo:

- `https://opendata.ndw.nu/Matrixsignaalinformatie.xml.gz`: de actuele beelden per MSI (een momentopname). Daaruit komt het vaste regime van de Ring in `roadsigns/msi.js REGIME`, als getallen, niet als bestand.
- Referentiefoto's van Wikimedia Commons: alleen links, in docs/SNELWEGBEBORDING.md.
