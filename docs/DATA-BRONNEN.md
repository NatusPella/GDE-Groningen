# Databronnen voor de wereldbouw

Open data die de **wereldbouw** (scripts in `scripts/world/`) tijdens de ontwikkeling ophaalt. Het spel zelf haalt hiervan niets op
(constitutie 4); de ruwe bestanden staan buiten git en gaan nooit mee in een build. In de tegels komt alleen wat daaruit is afgeleid.
Spec: [.specs-fire/standards/wereld.md](../.specs-fire/standards/wereld.md); licentietabel: [PROVINCIE-PLAN.md §4.3](PROVINCIE-PLAN.md).

| Bron | Wat de bouw ermee doet | Licentie | Script | Cache (gitignored) |
|---|---|---|---|---|
| OpenStreetMap (Geofabrik) | alles wat een vorm heeft | ODbL 1.0 | `extract_province.py` | `data/world/*.osm.pbf`, `data/cache/province` |
| AHN (PDOK, Rijkswaterstaat) | maaiveld, dijken, wierden | CC0 | `fetch_ahn.py` | `data/cache/ahn`, `data/world/ahn` |
| 3D BAG (TU Delft) | gebouwhoogtes en dakvormen | CC BY 4.0 | `fetch_3dbag.py` | `data/cache/3dbag-province` |
| BAG (Kadaster, PDOK) | bouwjaar, gebruiksdoel | CC0 | `fetch_bag_pand.mjs` | `data/world/bag_pand.json.gz` |
| BGT (PDOK, Kadaster en bronhouders) | verharding en klinkerkleur per weg, klasse van de grondkleur, hekken; fietspadkilometers en dekking in de audit | CC0 | `bgt_bulk.mjs` (provincie), `bgt_fetch.mjs` (losse tegels) | `data/cache/bgt` of `$GDE_BGT_DIR` |
| **Luchtfoto RGB (PDOK, Beeldmateriaal Nederland)** | **grondkleur per cel van 8 m (`groundcolor.js`); dakkleur per pand (gebouwbouw)** | **CC BY 4.0** | **`aerialphoto.mjs`** | **`data/cache/luchtfoto` of `$GDE_AERIAL_DIR`** |

## Luchtfoto (#1168)

- **Dienst:** `https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0` (WMS 1.3.0, GetMap, `image/jpeg`), laag **`2025_ortho25`**
  (25 cm, jaargang 2025, een vlucht met bladeren aan). Een vaste jaargang, geen `Actueel_*`: dezelfde bouw geeft dezelfde wereld.
  De lichtste variant: 25 cm (niet de 8 cm `orthoHR`), door de dienst teruggeschaald naar **1 m per pixel**.
- **Licentie:** open data, CC BY 4.0 (trefwoord `open data cc-by` in de GetCapabilities; `AccessConstraints: None`). Vermelding:
  "Luchtfoto: Beeldmateriaal Nederland via PDOK (CC BY 4.0)" in Over en de aftiteling, naast OSM, AHN en 3D BAG.
- **Verzoek:** een gewone GET zonder account, sleutel of spelergegevens, User-Agent `gde-wereldbouw/1 (open data, luchtfoto via PDOK, bouwtijd)`.
- **Tegelindeling:** één JPEG per spelegel van 1 km (sleutel = RD-km van de zuidwesthoek, `gdt.js`), RD New (EPSG:28992), noord boven,
  1000 x 1000 pixels. Pad: `<dir>/2025_ortho25/1m/<sleutel>.jpg`, met `<dir>` = `$GDE_AERIAL_DIR` of `data/cache/luchtfoto`.
  Pixel (c, r) ligt op wereld x = `tileOriginX(i) + (c + 0,5)`, y = `tileOriginY(j) + (r + 0,5)`.
- **Grootte:** ~0,44 MB per tegel (gemeten op `234_581`); de 58 stadstegels ~25 MB, de provincie (2.978 tegels + stad) ~1,3 GB.
- **Privacy:** op 1 m per pixel zijn personen en kentekens niet te herkennen. Er gaat geen pixel in een tegel: de grond krijgt het
  gemiddelde per cel van 8 m en een landbedekkingsklasse, een pand de mediane dakkleur. Buiten Nederland (de bufferstrook in Duitsland)
  levert de dienst niets; die pixels tellen niet mee.

### Hergebruik in andere bouwstappen

`scripts/world/aerialphoto.mjs` leest de cache zonder netwerk:

```js
import { aerialPixels, polygonMedianRgb } from './aerialphoto.mjs';
const P = aerialPixels([minx, miny, maxx, maxy]);      // wereldframe; { x0, y0, res, w, h, rgb, valid }
const dak = polygonMedianRgb(pand.pts, { inset: 0.5 });   // { rgb: [r, g, b], n } of null zonder foto
```

Ophalen (alleen de coördinator of een agent met een eigen opdracht): `node scripts/world/aerialphoto.mjs --fetch --city` (58 tegels,
~20 s) of `--province` (~3.000 tegels, ~20 min bij 4 verzoeken tegelijk). Zonder `--fetch` geeft het script alleen het plan.
De wereld wordt gevonden via `scripts/lib/worldlocator.mjs` (`GAME_WORLD` enzovoort).

## BGT (#1168)

**Bulk (de hele provincie):** `scripts/world/bgt_bulk.mjs` gebruikt de downloaddienst van PDOK, `https://api.pdok.nl/lv/bgt/download/v1_0`:
`POST /full/custom` met `{ featuretypes, format: 'gmllight', geofilter: 'POLYGON((...))' }` (RD New) geeft een `downloadRequestId`;
`GET /full/custom/<id>/status` tot `COMPLETED`, dan de zip via `_links.download.href`. Per blok van 5 x 5 km, veertien lagen (wegdeel,
ondersteunendwegdeel, waterdeel, ondersteunendwaterdeel, onbegroeidterreindeel, begroeidterreindeel, scheiding, overigescheiding,
overbruggingsdeel, kunstwerkdeel, tunneldeel, vegetatieobject, paal, straatmeubilair; geen pand). Gemeten 19-12: PDOK maakt een blok in
~10 s, ~0,1 GB zip per blok in de stad, ~1 uur voor de 155 blokken met 3 tegelijk. De zip bevat ook historie: alleen objecten zonder
`eindRegistratie` en met status `bestaand` gaan in het uittreksel. Licentie CC0. De lijst van lagen staat in `/dataset` (timeliness).

- **Dienst:** `https://api.pdok.nl/lv/bgt/ogc/v1` (OGC API Features), lagen `wegdeel`, `ondersteunendwegdeel`, `waterdeel`; alleen
  geldige objecten met een vaste peildatum (`datetime=2026-12-01T00:00:00Z`), 1000 per pagina, RD New.
- **Licentie:** CC0 (publiek domein); vermelding uit beleefdheid in de aftiteling. Geen persoonsgegevens.
- **Uittreksel:** per tegel `<dir>/<laag>/<sleutel>.json.gz` met alleen functie, fysiek voorkomen en de buitenring(en) op 0,1 m in het
  wereldframe. Gemeten: ~10 MB GeoJSON per 1000 wegdelen (~24 s per pagina), het uittreksel ~0,5 MB per stadstegel; de 58 stadstegels
  met drie lagen 16 MB.

## Verkeersdata (NDW) en wegen

Open data die bij de **ontwikkeling** is opgehaald en als klein afgeleid bestand in de repo staat (constitution 4: het spel zelf haalt niets op). De ruwe downloads blijven buiten git, in `data/cache/ndw` (genegeerd door `.gitignore`).
Het zijn alleen objectlocaties, zonder persoonsgegevens.

| bestand in de repo | bron | licentie | gemaakt met | stand |
|---|---|---|---|---|
| `game/data/msi_groningen.json` | NDW open data: `https://opendata.ndw.nu/ndw_msi_shapefiles_latest.zip` (matrixsignaalgevers van Rijkswaterstaat: punt, weg, rijbaan, strook, km, richting) | CC0 (NDW open data) | `node scripts/world/extract_msi.mjs --zip=<download> --datum=<datum>` (docs/SNELWEGBEBORDING.md) | 19-12-2026: 77 portalen, 230 MSI binnen de wereld |
| idem (`drips`) | NDW open data: `https://opendata.ndw.nu/dynamische_route_informatie_paneel.xml.gz` (DATEX II-tabel van de tekstpanelen: omschrijving, berm/portaal, punt, richting) | CC0 (NDW open data) | hetzelfde script | 19-12-2026: 33 DRIP's binnen de wereld |

Geraadpleegd, niet in de repo:

- `https://opendata.ndw.nu/Matrixsignaalinformatie.xml.gz`: de actuele beelden per MSI (een momentopname). Daaruit komt het vaste regime van de Ring in `roadsigns/msi.js REGIME`, als getallen, niet als bestand.
- Referentiefoto's van Wikimedia Commons: alleen links, in docs/SNELWEGBEBORDING.md.

### Wegen, overwegen en bruggen (#1460, #1712)

Geen bron buiten OSM. De wegregels (maxspeed met richting en voorwaarde, zone, laadvenster, fiets tegen de richting in,
fietsstroken, trottoirs, wegdek, maxheight) en de overwegsoort (crossing:barrier/light/bell) komen uit dezelfde
Geofabrik-extract van OpenStreetMap (ODbL, zie docs/LICENTIES.md), alleen met meer tags bewaard (`scripts/world/fetch_corridor.py KEEP`).
De breedte van stegen komt uit de gebouwen van die extract (en 3D BAG, al in gebruik). BGT en NWB (PDOK) zijn niet gebruikt.
Zie docs/WEGEN-REALISME.md.
