# Wereldbouw-draaiboek 19-12: de ontwikkelingsdata en de volgorde van commando's

Dit draaiboek hoort bij de wereldbouw met de nieuwe code van de v077-g-branches (echt, realisme, grond, bomen, wegen, borden).
Alle data is OPENBARE ONTWIKKELINGSDATA (constitution 4): alleen opgehaald door scripts tijdens het bouwen, nooit door het spel,
zonder spelergegevens, buiten git (`data/cache/`, `data/world/ahn_chm/`), geen `.env` geraakt. Alles staat in de worktree
`integratie-0.74` (`C:\Users\abuis\GIT\GDE-Groningen\.claude\worktrees\integratie-0.74`), de plek waar de scripts het verwachten.

## 1. Stand per bron (19-12, 13:45)

| # | Bron (licentie) | Script (branch) | Stand | Waar | Grootte |
|---|---|---|---|---|---|
| 1a | AHN DTM, maaiveld 25 m (PDOK, CC0) | `fetch_ahn.py --province` | al aanwezig, 2.978 tegels, `coverage dtm_05m` | `data/world/ahn`, `data/cache/ahn` | 23 MB rasters |
| 1b | **AHN DSM min DTM, kroonhoogtemodel 2 m** (PDOK, CC0) | `fetch_ahn.py --chm --province --fetch` (bomen) | **LOOPT** (hervatbaar, 4 verzoeken tegelijk, BelowNormal), zie 2 | `data/world/ahn_chm`, ruw `data/cache/ahn/dsm_05m_2m_*`, `dtm_05m_2m_*` | eindstand ca. 750 MB + ca. 5 GB ruw |
| 2 | BRP Gewaspercelen 2025 (RVO via PDOK, Public Domain Mark) | `fetch_brp.mjs` (echt) | **klaar**: gekopieerd uit worktree v077-s-voetbal (153.847 percelen, 221 gewassen, jaar 2025, `fetched` 2026-12-19, vak 195000,555000,275000,610000 = dat van het script) | `data/cache/brp/brp_gewassen.json.gz` | 4,3 MB |
| 3a | BAG-pandlaag (Kadaster, CC0) | `fetch_bag_pand.mjs` | al aanwezig (15-12), geen nieuwere bron nodig | `data/world/bag_pand.json.gz` | 6,7 MB |
| 3b | 3D BAG pandtabel v20250903 (TU Delft/3DGI, CC BY 4.0) | `fetch_3dbag.py --province` | al aanwezig (15-12), nieuwste versie in de tegelindex is `v20250903` | `data/world/3dbag_province.json.gz`, `data/cache/3dbag-province` | 7 MB + 15 MB |
| 3c | 3D BAG LoD 2.2-dakvlakken | `fetch_3dbag_dak.py --province` (realisme) | **hoeft niet**: het resultaat `data/world/3dbag_dak.json.gz` (3,75 MB, 510.766 panden) staat al in git op v077-g-realisme; komt met de merge | - | - |
| 4a | Luchtfoto RGB `2025_ortho25`, 1 m per pixel, per spelegel (Beeldmateriaal NL via PDOK, CC BY 4.0) | `aerialphoto.mjs --fetch --province` (grond) | **klaar**: 2.952 van 2.994 tegels (2.978 provincie + stad; de 99 al opgehaalde tegels van v077-g-grond zijn meegekopieerd). 42 tegels mislukten: PDOK geeft daar geen beeld (XML-uitzondering): open water noord/west (RD-km 230 tot 233 x 579 tot 586: Waddenzee/Lauwersmeer). Is geen fout, de grond valt daar terug op de klasse water. | `data/cache/luchtfoto/2025_ortho25/1m` | 591 MB (JPEG, kleiner dan de geschatte 1,3 GB) |
| 4b | Luchtfoto 0,5 m (`Actueel_orthoHR`) per vak van 500 m voor dakkleur | `fetch_dakkleur.mjs --province` (realisme) | **nog niet**: heeft de GEBOUWDE wereld nodig (voetafdrukken uit tegelrijen); `game/world` heeft nu alleen `index-provincie.json`. Zie stap C6 | `data/cache/luchtfoto` | ca. 1,5 GB, ca. 2 uur |
| 5a | BGT wegdeel, ondersteunend wegdeel, waterdeel, stad (58 tegels) (PDOK, CC0) | `bgt_fetch.mjs --fetch --city` (grond) | **klaar**: de 58 stadstegels uit v077-g-grond zijn gekopieerd (volledig; `--city` zelf werkt alleen met een stadswereld in `game/world/index.json` en stopt anders; de bestanden zijn er al) | `data/cache/bgt/{wegdeel,ondersteunendwegdeel,waterdeel}` | 16 MB |
| 5b | BGT voor de hele provincie | - | **bewust niet**: ca. 10 MB GeoJSON per 1.000 wegdelen, ca. 24 s per pagina; de grondbouw gebruikt het alleen in de stad (`GDE_GROUNDCOLOR_CITY=1`). Top10NL: niet gebruikt | - | - |
| 6 | OSM-extract Geofabrik groningen + drenthe (ODbL), 19-12 13:17 | `extract_province.py` (echt + bomen + wegen, samengevoegd) | **klaar**, in een NIEUWE map naast de oude (zie A2 voor het omwisselen): 89 packs, 730.105 elementen, 796 plaatsen, 29 stations, 252 busroutes, 10.095 voorzieningen; Drenthe-strook 17 packs, 28.336 elementen. Nieuw tegenover het extract van 18-12: 570 hoogspanningslijnen (`power=line`), 88 soorttags (`species`/`genus`), 25 `maxspeed:forward`, 4.581 `crossing:markings` (was 4.196) | `data/cache/_neu/province`, `data/cache/_neu/province-drenthe`, ruwe PBF `data/cache/_neu/*.osm.pbf` | 51 + 2,2 MB (PBF 57 + 64 MB) |
| 7 | NDW/RWS matrixsignalen (MSI/DRIP) en snelwegdata | - | **geen script vraagt erom** (borden en wegen gebruiken alleen OSM en `roadrules.js`); niet opgehaald | - | - |
| 8 | NWB-wegen (maximumsnelheid) | - | **niet gevraagd** door de wegen-agent ("BGT/NWB: niet gebruikt", WEGEN-REALISME.md); niet opgehaald. Maximumsnelheid komt uit OSM `maxspeed*` met regels per wegsoort | - | - |

Waarom het OSM-extract in `_neu` staat: `desktop/build.mjs` leest ALLE mappen `data/cache/province*` in. Twee extracten naast elkaar zouden
dubbele elementen geven. `_neu` valt buiten dat patroon.

## 2. Wat nog loopt na dit rapport (de coördinator kan het volgen)

**AHN-kroonhoogtemodel (DSM)**: 2.978 tegels, 2 aanvragen per tegel bij PDOK (WCS), hervatbaar (afgeronde tegels staan in
`data/world/ahn_chm/index.json`; een onderbreking kost niets: dezelfde opdracht opnieuw starten pakt de rest op).

- Proces: Python-PID **3732** (de startproces-PID is 8896), prioriteit BelowNormal, 4 parallelle verzoeken.
- Log: `data/cache/ahn_chm_fetch.log` (regel `<sleutel>: 500 x 500 canopy model` per klare tegel).
- Voortgang: `ls data/world/ahn_chm | wc -l` min 1 (het `index.json`) = tegels klaar. Stand 13:45: ca. 400 van 2.978; tempo ca. 10 tot 15 per minuut,
  dus klaar rond 17:00 tot 18:00. Het is niet erg als het om 20:30 nog niet af is: `canopy_trees.mjs` valt per tegel terug op de regels zonder model.
- Opnieuw starten (na een crash of reboot), vanuit een worktree met `fetch_ahn.py` van deze branch:
  `GDE_DATA_ROOT=<pad naar integratie-0.74> python -u scripts/world/fetch_ahn.py --chm --province --fetch --workers 4`
  (in integratie-0.74 zelf is die variabele niet nodig).
- Wat ik aan `fetch_ahn.py` (v077-g-bomen) veranderde: (1) `--workers n` (hoogstens 4) downloadt parallel terwijl de hoofdlus
  in volgorde decodeert, (2) de gatenvuller `fill_nodata` liep vast op tegels die grotendeels water zijn (kwadratisch in de ringen; een
  tegel kostte minuten) en gaat nu per rand (zelfde uitkomst), (3) `GDE_DATA_ROOT`, (4) `data/world/ahn_chm/` in `.gitignore`.
  **Merge eerst v077-g-bomen, dan v077-d-data** (mijn wijziging bouwt op die versie van het bestand).

Geen ander proces van mij blijft draaien.

## 3. Volgorde van de wereldbouw (coördinator, na de eindmerge)

Schijf: nu ca. 159 GB vrij (stop onder 60 GB). Het AHN-model voegt nog ca. 3 GB ruw en 0,65 GB rasters toe; de bouw zelf komt daarbovenop.

### A. Voor de bouw (minuten)

1. Controle dat de gegevens er zijn: `ls data/cache/brp data/cache/luchtfoto/2025_ortho25/1m data/cache/bgt data/cache/_neu data/world/ahn_chm`.
2. **OSM-extract omwisselen** (2 minuten):
   ```
   cd data/cache
   mkdir _oud && mv province _oud/province && mv province-drenthe _oud/province-drenthe
   mv _neu/province province && mv _neu/province-drenthe province-drenthe
   mv groningen-latest.osm.pbf _oud/ ; mv drenthe-latest.osm.pbf _oud/ ; mv _neu/groningen-latest.osm.pbf . ; mv _neu/drenthe-latest.osm.pbf .
   ```
   Terugdraaien: dezelfde zetten andersom (`_oud` blijft staan tot de wereld goed is). `_oud` en `_neu` zijn geen `province*`-mappen, dus de bouw leest ze niet.
   Opnieuw maken kan (ca. 6 en 2 minuten): `python scripts/world/extract_province.py` en daarna
   `python scripts/world/extract_province.py --pbf data/cache/drenthe-latest.osm.pbf --bbox 53.100,6.440,53.170,6.620 --out data/cache/province-drenthe`
   (venv met `osmium`: `data/cache/venv` in de hoofdmap).
3. Perceelindex met de echte gewassen (ca. 8 s, op een bestaande of net gebouwde wereld): `node scripts/world/bezit_index.mjs --world <game/world>`.

### B. De wereldbouw zelf

4. `cd desktop && GDE_BAKE_AO=1 npm run stage` (ca. 15 min lokaal volgens echt/realisme; `world-build.yml` 43 tot 55 minuten). Hij gebruikt:
   `data/cache/province*`, `data/world/ahn` (DTM), `data/world/ahn_chm` (kronen, per tegel terugval), `data/world/3dbag*.json.gz`,
   `data/world/bag_pand.json.gz`, `data/cache/brp`, `data/world/3dbag_dak.json.gz` en (kleine) `data/world/dakkleur.json.gz` uit git.
   Zonder `--zonder-ahn-bomen` pakt `build_province.mjs` het kroonmodel zelf op.
5. De stage doet zelf de grondkleur-bak (`groundcolor_bake.mjs`, ca. 35 min de eerste keer voor de provincie, daarna uit `data/cache/groundcolor`).
   Hij heeft de gebouwde tegels nodig, dus ik kon hem niet vooraf draaien. Los (idempotent, `--plan` telt alleen):
   `node scripts/world/groundcolor_bake.mjs --world=<map>` (stad erbij: `--city` met `GDE_GROUNDCOLOR_CITY=1`, besluit coördinator/eigenaar).
   De luchtfoto en BGT staan al in de standaardmappen; `GDE_AERIAL_DIR` en `GDE_BGT_DIR` hoeven niet gezet.

### C. Na de bouw

6. **Dakkleur voor de hele provincie** (optioneel; de 14 wijken in git werken zonder):
   `GAME_WORLD=<gebouwde map> node scripts/world/fetch_dakkleur.mjs --province --out=data/cache/dakkleur_provincie.json.gz`
   (6.542 vakken, ca. 2 uur, ca. 1,5 GB beelden in `data/cache/luchtfoto`, hervatbaar). Gebruik `--out` buiten `data/world`: dat bestand
   staat in git (v077-g-realisme) en een los bestand zou de merge laten botsen; kopieer het resultaat na de merge naar `data/world/dakkleur.json.gz`
   en commit het.
7. Audits (zie de docs van elke branch voor de verwachte uitslag): `gewas_realisme_audit.mjs --strict` (gewassen ca. 87 %),
   `echte_wereld_realisme_audit.mjs --strict`, `grond_realisme_audit.mjs --world=<map> --base=<wereld vóór de bak> --ahn=data/world/ahn --osm=data/cache/province`,
   `boomrealisme_audit.mjs --world=desktop/build/game/world --alle-packs`, `gebouwrealisme_audit.mjs`, `wegen_realisme_audit.mjs`,
   `tegel_afstand_audit.mjs`, `prop_conflict_audit.mjs --strict`, `vaarnet.mjs --fixes`.

## 4. Downloadlog (compatibel met `docs/DATA-BRONNEN.md`)

| Datum | Bron | Bestand of map | Grootte | Licentie | Opmerking |
|---|---|---|---|---|---|
| 19-12-2026 | PDOK AHN WCS `dsm_05m` en `dtm_05m`, 2 m, per spelegel | `data/cache/ahn/{dsm,dtm}_05m_2m_<sleutel>.tif`, `data/world/ahn_chm/<sleutel>.bin`, `index.json` | loopt: ca. 5 GB ruw, 0,65 GB uitvoer | CC0 | `fetch_ahn.py --chm`; steekproef 234_581 en 240_590 eerst gecontroleerd |
| 19-12-2026 | RVO BRP Gewaspercelen 2025 (PDOK), kopie uit v077-s-voetbal | `data/cache/brp/brp_gewassen.json.gz` | 4,3 MB | Public Domain Mark 1.0 | niet opnieuw opgehaald (1 GB verkeer bespaard); de kopie is van dezelfde dag |
| 19-12-2026 | PDOK Luchtfoto RGB `2025_ortho25`, 1 m/pixel | `data/cache/luchtfoto/2025_ortho25/1m/<sleutel>.jpg` (2.952) | 591 MB | CC BY 4.0 | 42 tegels (open water) leveren geen beeld |
| 19-12-2026 | PDOK BGT (OGC API Features), 58 stadstegels, uit v077-g-grond gekopieerd | `data/cache/bgt/{wegdeel,ondersteunendwegdeel,waterdeel}` | 16 MB | CC0 | geen netwerk nodig |
| 19-12-2026 | Geofabrik `groningen-latest.osm.pbf` | `data/cache/_neu/groningen-latest.osm.pbf` | 57 MB | ODbL | https://download.geofabrik.de/europe/netherlands/groningen-latest.osm.pbf |
| 19-12-2026 | Geofabrik `drenthe-latest.osm.pbf` | `data/cache/_neu/drenthe-latest.osm.pbf` | 64 MB | ODbL | https://download.geofabrik.de/europe/netherlands/drenthe-latest.osm.pbf |
| 19-12-2026 | afgeleid: `extract_province.py` over beide PBF's | `data/cache/_neu/province`, `province-drenthe` | 51 + 2,2 MB | ODbL (afgeleide database) | zie 1, rij 6 |

Niet opgehaald en waarom: 3D BAG-dakvlakken (staan al in git), BAG en 3D BAG pandtabel (aanwezig en actueel), NDW/MSI, NWB, Top10NL, BGT provincie
(zie de tabel). Geen persoonsgegevens, geen geheimen, niets in de repo behalve dit draaiboek en de scriptwijzigingen.

## 5. Valkuilen

- Het AHN-model groeit de schijf met ca. 1 GB per 30 minuten; stop het proces (`Stop-Process -Id 3732,8896`) als de vrije ruimte onder 60 GB komt.
- `fetch_ahn.py` laat de TIFF's staan (`data/cache/ahn`); na een geslaagde bouw kunnen de `*_2m_*.tif` (ca. 5 GB) weg, de rasters in `ahn_chm` blijven nodig.
- `aerialphoto.mjs` en `bgt_fetch.mjs` bepalen hun map via de scriptlocatie; `GDE_AERIAL_DIR` en `GDE_BGT_DIR` verleggen die.
