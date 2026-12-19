# Databronnen buiten OSM

Open data die bij de **ontwikkeling** is opgehaald en als klein afgeleid bestand in de repo staat (constitution 4: het spel zelf haalt niets op). De ruwe downloads blijven buiten git, in `data/cache/ndw` (genegeerd door `.gitignore`).
Het zijn alleen objectlocaties, zonder persoonsgegevens.

| bestand in de repo | bron | licentie | gemaakt met | stand |
|---|---|---|---|---|
| `game/data/msi_groningen.json` | NDW open data: `https://opendata.ndw.nu/ndw_msi_shapefiles_latest.zip` (matrixsignaalgevers van Rijkswaterstaat: punt, weg, rijbaan, strook, km, richting) | CC0 (NDW open data) | `node scripts/world/extract_msi.mjs --zip=<download> --datum=<datum>` (docs/SNELWEGBEBORDING.md) | 19-12-2026: 77 portalen, 230 MSI binnen de wereld |
| idem (`drips`) | NDW open data: `https://opendata.ndw.nu/dynamische_route_informatie_paneel.xml.gz` (DATEX II-tabel van de tekstpanelen: omschrijving, berm/portaal, punt, richting) | CC0 (NDW open data) | hetzelfde script | 19-12-2026: 33 DRIP's binnen de wereld |

Geraadpleegd, niet in de repo:

- `https://opendata.ndw.nu/Matrixsignaalinformatie.xml.gz`: de actuele beelden per MSI (een momentopname). Daaruit komt het vaste regime van de Ring in `roadsigns/msi.js REGIME`, als getallen, niet als bestand.
- Referentiefoto's van Wikimedia Commons: alleen links, in docs/SNELWEGBEBORDING.md.

## Wegen, overwegen en bruggen (#1460, #1712)

Geen bron buiten OSM. De wegregels (maxspeed met richting en voorwaarde, zone, laadvenster, fiets tegen de richting in,
fietsstroken, trottoirs, wegdek, maxheight) en de overwegsoort (crossing:barrier/light/bell) komen uit dezelfde
Geofabrik-extract van OpenStreetMap (ODbL, zie docs/LICENTIES.md), alleen met meer tags bewaard (`scripts/world/fetch_corridor.py KEEP`).
De breedte van stegen komt uit de gebouwen van die extract (en 3D BAG, al in gebruik). BGT en NWB (PDOK) zijn niet gebruikt.
Zie docs/WEGEN-REALISME.md.
