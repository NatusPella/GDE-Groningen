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
| `game/data/mapillary_borden.json.gz`, `mapillary_meubilair.json.gz`, `gevelkleuren_straatbeeld.json.gz` | Mapillary Graph API v4 (`https://graph.mapillary.com`: `map_features`, `images`; thumbnails tijdelijk): positie, soort en kijkrichting van verkeersborden en straatmeubilair, en per pand de mediane gevelkleur | CC BY-SA 4.0 (Mapillary-bijdragers; alleen feiten in de repo, geen foto's, geen bijdragers) | `node scripts/data/mapillary_borden.mjs --gebied=stad` en `node scripts/data/mapillary_gevel.mjs` (docs/ECHTE-DATA-STRAATBEELD.md; token uit de `.env`, nooit in de repo) | zie docs/ECHTE-DATA-STRAATBEELD.md |

Geraadpleegd, niet in de repo:

- `https://opendata.ndw.nu/Matrixsignaalinformatie.xml.gz`: de actuele beelden per MSI (een momentopname). Daaruit komt het vaste regime van de Ring in `roadsigns/msi.js REGIME`, als getallen, niet als bestand.
- Referentiefoto's van Wikimedia Commons: alleen links, in docs/SNELWEGBEBORDING.md.

## Wegen, overwegen en bruggen (#1460, #1712)

Geen bron buiten OSM. De wegregels (maxspeed met richting en voorwaarde, zone, laadvenster, fiets tegen de richting in,
fietsstroken, trottoirs, wegdek, maxheight) en de overwegsoort (crossing:barrier/light/bell) komen uit dezelfde
Geofabrik-extract van OpenStreetMap (ODbL, zie docs/LICENTIES.md), alleen met meer tags bewaard (`scripts/world/fetch_corridor.py KEEP`).
De breedte van stegen komt uit de gebouwen van die extract (en 3D BAG, al in gebruik). BGT en NWB (PDOK) zijn niet gebruikt.
Zie docs/WEGEN-REALISME.md.

## Databronnen voor de wereldbouw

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

## Databronnen van de echte wereld

Welke openbare bronnen de wereldbouw gebruikt om de provincie te laten kloppen, met licentie, script en waar de data staat.
De licentieregels en naamsvermeldingen staan in [LICENTIES.md](LICENTIES.md) en [NOTICE.md](../NOTICE.md); de dekking per
kenmerk in [ECHTE-WERELD-DEKKING.md](ECHTE-WERELD-DEKKING.md).

Vaste afspraken (constitution 4, ADR 0070-lijn): deze bronnen worden alleen tijdens het BOUWEN van de wereld opgehaald, door een
script in `scripts/world/`, nooit door het spel zelf. De ruwe downloads staan buiten git (`data/cache/`, gitignored), het spel krijgt
alleen de afgeleide tegels en bestanden in `game/world/`. Geen spelergegevens, geen namen of adressen van mensen. Echte plaats-,
straat- en waternamen mogen; merken en bedrijfsnamen uit een bron komen nooit in speltekst of beeld.

| Bron | Wat we eruit halen | Script | Ruwe data | Licentie |
| --- | --- | --- | --- | --- |
| OpenStreetMap (Geofabrik-extracten Groningen en Drenthe) | wegen, spoor, water, gebouwen, landgebruik, straatmeubilair, windturbines, hoogspanningsmasten en -lijnen, plaatsen | `extract_province.py` | `data/cache/*.osm.pbf`, `data/cache/province/` | ODbL |
| 3DBAG (TU Delft, 3DGI) | gebouwhoogte en dakvorm | `fetch_3dbag.py` | `data/cache/3dbag-province/`, `data/world/3dbag*.json.gz` | CC BY 4.0 |
| BAG-pandlaag (Kadaster, PDOK) | gebruiksdoel, verblijfsobjecten, bouwjaar | `fetch_bag_pand.mjs` | `data/world/bag_pand.json.gz` | CC0 1.0 |
| Rijksmonumenten (RCE, PDOK) | plek en nummer | `fetch_rijksmonumenten.mjs` | `data/world/rijksmonumenten.json.gz` | CC BY 4.0 |
| AHN (PDOK) | terreinhoogte | `fetch_ahn.py` | `data/cache/ahn/`, `data/world/ahn/` | CC0 |
| Bestuurlijke gebieden, BAG-woonplaatsen, CBS-wijken en -buurten (PDOK) | grenzen van gemeenten, woonplaatsen, wijken, buurten | `fetch_grenzen.mjs` | `data/cache/grenzen/` | CC BY 4.0 / PDM 1.0 |
| **BRP Gewaspercelen (RVO, PDOK)** | het gewas per landbouwperceel (peildatum 15 mei; jaar 2025 bij de eerste download op 19-12-2026), welke gazons graslanden zijn | `fetch_brp.mjs` | `data/cache/brp/brp_gewassen.json.gz` (ca. 4 MB, 153.847 percelen, 221 gewassen) | Public Domain Mark 1.0 |
| OVapi GTFS (dienstregeling) | vertrektijden en sporen | zie LICENTIES.md | `game/trainschedule.json` | CC0 |

## BRP Gewaspercelen

- **Ophalen:** `node scripts/world/fetch_brp.mjs` (ca. 4 tot 10 minuten, ca. 330 pagina's van 1.000 features, ca. 1 GB verkeer
  in geometrie; schrijft 4 MB). Het RD-vak is dat van de rijksmonumenten (provincie met Drenthe-strook). Landschapselementen
  (sloten, heggen, bomenrijen) slaan we over; die heeft de kaart al uit OSM.
- **Bewaard:** per perceel de gewascode, het oppervlak en de buitenste ring (2 m vereenvoudigd, op 1 m afgerond, wereldframe).
  Plus de tabel code -> [gewasnaam, categorie]. Geen bedrijfsnummers, geen eigenaren (de BRP-uitsnede van PDOK heeft die niet).
- **Afleiding:** `scripts/world/brp_gewas.mjs` zet de gewasnaam om naar wat het spel kan tekenen (aardappelen, bieten, graan, uien,
  mais, koolzaad, gras, fruit; de rest 'overig') en kent elk perceel van de wereld het gewas toe met de meeste steekproefpunten.
- **Waar het in komt:** `bezit-percelen.json` (kolom 9 + `crops`, `cropSource`), de tegelsectie PARCELS (`use: 'grasland'`) en de
  rotatielijsten in `game/js/ruralarea.js` (gemaakt met `gewas_realisme_audit.mjs --sets`).
- **Bijwerken:** eens per jaar na de nieuwe peildatum: opnieuw ophalen, `bezit_index.mjs` en de provinciebouw draaien en de
  rotatie met `--sets` vernieuwen. Het spel blijft altijd zomer: een gewas wordt in zijn zomerstadia getekend.

## Nog niet gebruikt (kandidaten, zie ECHTE-WERELD-DEKKING.md)

| Bron | Waarvoor | Licentie | Opmerking |
| --- | --- | --- | --- |
| NWB-wegen (Rijkswaterstaat, PDOK) | maximumsnelheden en wegnummers waar OSM gaten heeft | CC0 | bij branch v077-g-wegen |
| NDW-verkeersintensiteiten | drukte per uur per weg (indicatief, voor het dagritme van het verkeer) | open data NDW (gebruiksvoorwaarden nalopen) | alleen als vast profiel per wegsoort, nooit live |
| CBS Landbouwtelling per gemeente | vee per soort per gemeente (dichtheid van kuddes) | CC BY 4.0 | koppeling met `parcelambience.js` FAUNA |
| Rijkswaterstaat getijtafels (Waddenzee, Eems) | getijzones en waterstand | open data RWS | het spel heeft nu een vast peil per waterlichaam (`waterlevels.js`) |
| Vaarwegen-informatie (RWS FIS) | bedieningstijden van bruggen en sluizen | open data RWS | sluizen en beweegbare bruggen staan al op de echte plek |
## Databronnen van de echte-data-bestanden (verkeer)

Alles hieronder is tijdens de ONTWIKKELING opgehaald (nooit door het spel zelf), met een generieke User-Agent (`GDE-Groningen-dev/1.0`, zonder persoonsgegevens) en hooguit één verzoek per seconde.
De ruwe bestanden staan buiten git (`data/cache/ov/` van de integratieworktree); alleen de compacte afgeleiden staan in de repo. Uitleg en methode: [ECHTE-DATA-VERKEER.md](ECHTE-DATA-VERKEER.md).

| Bestand in de repo | Bron | Licentie | Opgehaald | Bouwscript |
|---|---|---|---|---|
| `game/data/dienstregeling_groningen.json` | OVapi, statische GTFS `https://gtfs.ovapi.nl/nl/gtfs-nl.zip` (230 MB, feed 18-12-2026 tot 11-12-2027). Gebruikt: `routes`, `stops`, `trips`, `stop_times`, `calendar_dates`; `shapes` (ODbL) niet | CC0-1.0 (de gebruikte tabellen) | 19-12-2026 | `scripts/data/gtfs_filter.mjs` |
| `game/data/drukte_profielen.json` (auto's) | Rijkswaterstaat, INWEVA 2024: WFS `https://geo.rijkswaterstaat.nl/services/ogc/gdr/inweva/ows`, lagen `uurverdeling_werkdagen_2024` en `uurverdeling_weekdagen_2024`, BBOX RD 190000,550000,275000,620000 (658 wegvakken) | CC0 1.0 | 19-12-2026 | `scripts/data/drukte_build.mjs` |
| `game/data/drukte_profielen.json` (straten) | gemeente Groningen, telcijfers autoverkeer op een gemiddelde werkdag `https://data.groningen.nl/sites/default/files/open-data/tellingen_autoverkeer_werkdag.csv` (2010 tot en met 2020; gebruikt 2019) | CC BY 4.0 (naamsvermelding: de aftiteling) | 19-12-2026 | idem |
| `game/data/drukte_profielen.json` (fietsers) | gemeente Utrecht, fietstellingen 2016 `https://open.utrecht.nl/sites/default/files/open-data/utrecht-fietstellingen-2016-totaal.xlsx` (stand-in voor het fietsritme) | CC0 1.0 | 19-12-2026 | idem |

Niet gebruikt, met reden: NDW Dexter (open-data-export per e-mailrapport), Fietstelweek (geen direct downloadbaar segmentbestand gevonden), NDW-fietsintensiteitsklassen (alleen Zuid-Holland).

## Databronnen van het spel

Constitution 4: het SPEL haalt niets op bij het spelen (behalve de bestaande opt-in live bussen en treinen). Alle bronnen hieronder zijn tijdens de ONTWIKKELING opgehaald (beleefd, hooguit 1 verzoek per seconde, User-Agent `GDE-Groningen-dev/1.0`, zonder persoonsgegevens), de ruwe bestanden staan buiten git en alleen het compacte afgeleide bestand staat in de repo. Methode per onderdeel: [ECHTE-DATA-OMGEVING.md](ECHTE-DATA-OMGEVING.md). Opgehaald op 19-12-2026 (#1460).

## Getij (game/js/getij_constanten.js)
- **Bron:** Rijkswaterstaat, Waterwebservices (open data), de astronomische waterhoogte (grootheid WATHTE, procestype astronomisch, cm t.o.v. NAP, 10 minuten). Stations: Eemshaven (haven), Delfzijl, Lauwersoog (Waddenzee), Schiermonnikoog (Waddenzee) en Nieuwe Statenzijl (Dollard).
- **Periode:** 1 tot en met 30 juni 2025 (30 dagen, 4320 waarden per station).
- **Licentie:** open data van Rijkswaterstaat (CC0 volgens de dienst); naamsvermelding: Rijkswaterstaat.
- **Verwerking:** `scripts/data/getij_fit.mjs` past met kleinste kwadraten 14 componenten (M2, S2, N2, 2N2, MU2, K1, O1, Q1, M4, MS4, MN4, M6, 2MS6, MSf) plus een gemiddelde aan. Rest (rms) 0,08 tot 0,14 m: K2, P1 en L2 zijn in 30 dagen niet te scheiden van S2, K1 en M2.

## Omgevingsgeluid (game/data/geluid_lden.bin)
- **Bron:** RIVM, geluidbelastingkaarten Lden via Atlas Leefomgeving, WCS `https://data.rivm.nl/geo/alo/wcs`. Lagen: wegverkeer 2022, treinverkeer 2023, industrie 2024 en vliegverkeer 2022.
- **Licentie:** open data van de overheid (de dienst meldt AccessConstraints en Fees: NONE). Een expliciete licentietekst is niet gevonden: controleer die op data.overheid.nl voor het publiceren. Naamsvermelding: RIVM, Atlas Leefomgeving.
- **Verwerking:** WCS GetCoverage in blokken van 10 x 10 km (10 m pixels, dB direct), energiegemiddeld naar 250 m, klassen van 2,5 dB, run-length opgeslagen. Zie [GELUID-LDEN.md](GELUID-LDEN.md).

## Dieren (game/data/fauna_grid.json)
- **Bron:** GBIF.org, occurrence-dichtheid via de kaart-API (`https://api.gbif.org/v2/map/occurrence/adhoc/{z}/{x}/{y}.mvt`, vierkante bins). Filters: country NL, licentie CC0 en CC-BY 4.0, jaren 2015 tot 2025, maanden juni tot september, een taxon per soortgroep, kader provincie Groningen. Er is geen GBIF-download gedaan, dus geen download-DOI; citeer als "GBIF.org (19 december 2026) GBIF Occurrence Data, kaart-API".
- **Grootste bijdragende datasets** (99.452 records in totaal): LBBG_SCHIERMONNIKOOG (CC0, 10.5281/zenodo.22297322), eBird Observation Dataset (CC-BY, 10.15468/aomfnb), iNaturalist Research-grade Observations (alleen CC-BY en CC0, 10.15468/ab3s5x), O_ASSEN (CC0, 10.5281/zenodo.10053903), EcoCertified cameraTrap survey (CC-BY, 10.15468/m9b3e4), O_VLIELAND (CC0, 10.5281/zenodo.10053988), NABU|naturgucker (CC-BY, 10.15468/uc1apo).
- **Verwerking:** 1 km-cellen in het speelkader, per soortgroep een klasse 0 tot 4 (rang van de niet-lege cellen). Geen waarnemers en geen exacte coördinaten in de repo. Beperking: waarnemingen volgen deels de waarneemdruk; één GPS-dataset van gezenderde meeuwen bepaalt de meeuwdichtheid.

## Niet gelukt
- **Platen van het Wad (OSM):** de Overpass-servers waren op 19-12-2026 niet bereikbaar (502/504), dus de platen zijn gegenereerd, niet getekend naar OSM. Zie ECHTE-DATA-OMGEVING.md.
