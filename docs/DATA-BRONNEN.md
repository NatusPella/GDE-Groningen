# Databronnen van de wereldbouw

Welke openbare bronnen de wereldbouw gebruikt, wat er per pand uit komt, waar het ruwe materiaal staat en onder welke licentie.
Alles wordt alleen tijdens de ONTWIKKELING opgehaald (constitution 4: een gewone leesvraag zonder spelergegevens); het spel zelf haalt
niets op. De ruwe downloads staan buiten git in `data/cache/` (gitignored); in de repo staan alleen kleine samenvattingen per pand,
zonder adressen, huisnummers, eigenaren of andere persoonsgegevens. Naamsvermelding: `NOTICE.md`, `docs/LICENTIES.md`, de aftiteling en
Over (`game/js/credits.js`). Zie voor de gebouwen ook [GEBOUWEN-REALISME.md](GEBOUWEN-REALISME.md).

## Gebouwen (#1504)

| Bron | Licentie | Script | Ruw (buiten git) | In de repo | Velden in de tegelrij |
|---|---|---|---|---|---|
| OpenStreetMap (Geofabrik-extract) | ODbL | `scripts/world/extract_province.py` | `data/cache/*.osm.pbf`, `data/cache/province` | de tegels (wereldbouw) | `pts`, `type`, `colour` (building:colour), `rcolour` (roof:colour), `mat` (building:material), `her` (heritage/historic), `roof` (roof:shape) |
| BAG-pandlaag (Kadaster, PDOK) | CC0 1.0 | `scripts/world/fetch_bag_pand.mjs` | `data/cache/bag-pand` | `data/world/bag_pand.json.gz` | `ug` (gebruiksdoel), `vo` (verblijfsobjecten), `year` |
| 3D BAG (TU Delft, 3DGI), pandtabel | CC BY 4.0 | `scripts/world/fetch_3dbag.py --province` | `data/cache/3dbag-province` | `data/world/3dbag_province.json.gz` | `hm`, `eave`, `hsrc`, `lv` (bouwlagen) |
| 3D BAG LoD 2.2-dakvlakken (`lod22_2d`) | CC BY 4.0 | `scripts/world/fetch_3dbag_dak.py --province` | `data/cache/3dbag-dak` (per tegel even, dan weg; 22 MB extracten) | `data/world/3dbag_dak.json.gz` (3,75 MB, 510.766 panden) | `rk` (dakvorm), `eave` (goot), `rd` (nokrichting) |
| Rijksmonumenten (RCE, PDOK) | CC BY 4.0 | `scripts/world/fetch_rijksmonumenten.mjs` | - | `data/world/rijksmonumenten.json.gz` | `mon` |
| Luchtfoto RGB (Beeldmateriaal Nederland, PDOK WMS `Actueel_orthoHR`) | CC BY 4.0 | `scripts/world/fetch_dakkleur.mjs` | `data/cache/luchtfoto` (JPEG, 0,5 m per pixel, vakken van 500 m) | `data/world/dakkleur.json.gz` | `dk` (dakkleurklasse, 1 byte) |
| AHN (PDOK) | CC0 | `scripts/world/fetch_ahn.py` | `data/cache/ahn` | terreinrasters | terreinhoogte (de gebouwhoogte komt uit de 3D BAG, die zelf uit de AHN is gemaakt) |

Terugval: ontbreekt een bestand, dan bouwt de wereld zoals daarvoor (geen dakvlakken: de dakvorm uit `b3_dak_type` of OSM `roof:shape`;
geen luchtfoto: de dakkleur uit de bouwperiode; geen BAG: de OSM-tag). Zie de keten in [GEBOUWEN-REALISME.md](GEBOUWEN-REALISME.md).

## Versies en verversen

- 3D BAG: versie `v20250903` (de tegelindex in de cache). Nieuwe versie: `--version` op beide 3D BAG-scripts, daarna de wereld opnieuw.
- Luchtfoto: `Actueel_orthoHR` is de nieuwste landsdekkende opname (voorjaar, bladloos). De extractie normaliseert de waas en de kleurzweem
  per vak; de klassen zijn grof (zie de beperkingen in GEBOUWEN-REALISME.md).
- BAG-pandlaag en rijksmonumenten: de scripts opnieuw draaien en de bestanden committen (ADR 0070).

## Databronnen buiten OSM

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
