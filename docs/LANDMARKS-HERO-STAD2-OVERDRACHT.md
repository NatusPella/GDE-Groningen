# Hero-landmarks stad 2: overdracht van waarnemingen aan de andere hero-agents

De volgende gebouwen had stad 2 als hero gebouwd, maar ze hebben al een eigen model (opdracht coordinator 19-12: nooit twee modellen op een plek) en zijn uit `herocity2_*` gehaald.
Hieronder wat stad 2 over hun echte uiterlijk heeft vastgelegd, als data: materiaal, kleurcodes (ca., uit straatbeeld bij daglicht, daarna door de wereldkleurpas gezacht), ritme en de maten uit OSM en 3D BAG.
Bron van het uiterlijk: Mapillary-straatbeeld (Mapillary-bijdragers, CC BY-SA 4.0), bekeken en beschreven; geen beelden in git en geen personen of kentekens in de data. Omtrek: OpenStreetMap (ODbL) / BAG; hoogte en dak: 3D BAG (CC BY 4.0).
Geen opschriften of logo's op gevels; echte bedrijfsnamen zijn nergens gebruikt.

| Gebouw | Eigenaar van het model | OSM-way | Bouwjaar | m2 | hmax (m) | Waarneming (data) |
|---|---|---|---|---|---|---|
| Harmoniegebouw | stad 3 | 898083900 | 1850 | 6573 | 28,5 | Rij oude stadshuizen in donkerrode baksteen (ca. #8a4a38), witte kozijnen, hoge schuiframen in drie lagen met lichte tandlijsten, zwarte plint (ca. #1d1c1a), aan de zijstraat geschakelde gevels met verspringende nok en schuine pannendaken, bakstenen sierbanden. Dakdata 3D BAG: plat deel (vorm 0) tot 25,2 m. |
| Linnaeusborg | stad 3 | 268450359 | 2011 | 9541 | 39,0 | Gevel van groene golvende platen (ca. #3f8f68) met lichtere lijntekening; ramen als lage horizontale stroken in witte kaders, ritme onregelmatig (een strook per verdieping, per veld anders van lengte), hellend glasvlak bij de hoek; veelhoekige plattegrond (zigzag, 17 hoeken), plat dak met installaties. |
| Energy Academy Europe | stad 3 | 450090592 | 2017 | 4030 | 28,3 | Onderbouw van glas met schuine stijlen en een ronde draaideur, donkere luifel; bovenbouw van blauwe glasplaten (ca. #24365f) met zilveren puntbevestigingen en kleine onregelmatig geplaatste ramen; bovenvolume kraagt uit over de onderbouw. |
| Black Box | stad 3 | 47470320 | 1976 | 1364 | 54,1 | Donker antracietkleurige gevel (ca. #3a3c3e) met horizontale raamstroken, aan de waterzijde zandkleurige kozijnen en glazen begane grond; hoge blokvorm met platte kroon. |
| House of Groningen | thuis3d.js (b.model) | 749915414 | 2021 | 1270 | 71,5 | Woontoren in bruinrode baksteen (ca. #8e4a3c) met lichtgrijze gevelstroken, hoge raamkolommen in wit, uitkragende balkons; (de bestaande `thuis3d.js` beschrijft hem uitvoeriger: gecementeerde baksteen, Franse balkons, parkeerplint). |
| De Regentes | stad 3 | 117689185 | 2001 | 3469 | 63,5 | Toren met oranjerode baksteen (ca. #a84a30) en lichtgrijs bovenstuk, onderaan een open zuilengang met kolommen en een glazen plint. |
| Stoker, Brander, De Helix, Polaris, De Rokade, Orion, Campertoren, Groot Handelshuis | stad 3 | 268957116, 268957093, 648569358, 543533743, 268635889, 47468685, 47469692, 270164745 | 1954 tot 2020 | | | Geen eigen waarneming; stad 2 had alleen een preset naar bouwjaar (witte of bakstenen flat met balkons). |
| Het Kasteel, Watertoren Noord, Watertoren Oost | erfgoed / provincie / kits | 47468371, 47469345, 47468805 | | | | Geen eigen waarneming. |

Wat stad 2 verder voor deze plaatsen heeft: de omtrekken in lokale vlakken (`game/js/landmarks/herocity2_data.js` in git-geschiedenis, commits voor `d49604cbf`), de dakdata uit `data/world/3dbag_dak.json.gz` (vorm, goot, nok, nokrichting) en de entreepunten (OSM-ingangsknopen en de straatzijde, `scripts/data/hero_stad2_sites.mjs`); de scripts `scripts/data/osm_pbf_nodes.mjs` (ingangen uit de pbf) en `scripts/data/hero_stad2_scan.mjs` zijn te hergebruiken.
