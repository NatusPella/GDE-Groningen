# Hero-steden: grote gebouwen buiten de stad Groningen

Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md) (de niveaus en budgetten zijn die van de 17 stadshero's, zie [LANDMARKS-HERO.md](LANDMARKS-HERO.md)). Galerij met feedbackknoppen: [hero-steden.html](hero-steden.html). Test: `node scripts/hero_steden_test.mjs`. Issue: "Hero-landmarks steden: grote gebouwen buiten de stad Groningen", epic #1460.

## Doel en grens

De eigenaar (19-12) wil zoveel mogelijk hero-gebouwen: een eigen model op de ECHTE omtrek en hoogte met 15.000 tot 60.000 driehoeken op niveau 0 (kleinere gebouwen vanaf 3.500), daarna 1 massa, 2 het oude silhouet (waar er een was) en 3 ver (minder dan 200 driehoeken). Deze laag doet de herkenbare, grote gebouwen in de steden en grote dorpen **buiten de stad Groningen**: flats en torens, schouwburgen en podia, gemeentehuizen en kantoren, ziekenhuizen en zorgcentra, scholen, winkelcentra, fabrieken en magazijnen, een hotel en sportcentra. Kerken, borgen, kastelen, poorten, stations en de kust zijn van andere agents; de 17 stadshero's blijven onaangeroerd.

## Bronnen (alleen lezen)

- **OSM-omtrekken** van de provincie (`data/cache/province`, Geofabrik-extract; de gebouwomtrekken komen uit de BAG): voetafdruk, naam, tags (wikidata, erfgoed, tourism, amenity).
- **3D BAG** (`3dbag_province.json.gz`): hoogte (`h50`, de dakhoogte) en hoogste punt (`hmax`) per pand-id; **BAG-pand** (`bag_pand.json.gz`): het oppervlak, als controle op de omtrek.
- **Mapillary** (CC BY-SA 4.0) voor het echte uiterlijk van een deel van de gebouwen: zie "Straatbeeld" hieronder.

De inventaris (`node scripts/hero_steden/inventaris.mjs`) vond 7536 kandidaten in 36 plaatsen (buiten 4,8 km van het stadscentrum), gerangschikt op herkenbaarheid: wikidata of wikipedia (40), erfgoed (20), een naam (15), grootte (tot 25), hoogte (tot 20) en soort (10).

## Hoe een model past

Elk model is een **ring** (`game/js/landmarks/herosteden_data.js`, gegenereerd door `scripts/hero_steden/maak_data.mjs`): de echte omtrek in het vlak van de omhullende rechthoek, rechthoekig gemaakt (`ortho`: horizontale en verticale zijden, trappen voor schuine zijden) of als vereenvoudigde omtrek (`poly`: Douglas-Peucker 0,8 m), wat het best past (raster-Jaccard). De muren zijn dezelfde pieren, borstweringen en lateien met inspringende ramen als bij de 17 hero's (`herokit.windowWall`); alles is een gesloten massief. Het spel herkent een gebouw aan de **plek**: het midden van zijn grenzen binnen 3 m en een oppervlak binnen 20% (de meeste hebben geen naam in de kaartdata).

Bestanden (alles in `game/js/landmarks/`): `herosteden_kit.js` (muren langs een ring, dakrand, balkons, ingangen, kolommen, tenten), `herosteden_core.js` (de algemene ringbouw: muren in hoogteniveaus, dakplaat, extra's), `herosteden_flats.js`, `herosteden_publiek.js`, `herosteden_hallen.js` (de vormen per groep), `herosteden_look.js` (het uiterlijk als DATA, plus een automatische stijl voor wat niemand bekeken heeft), `herosteden_registry.js`, `herosteden_footprints.js`, `herosteden_markers.js`, `herosteden_ortho.js`. In gedeelde bestanden staan alleen kleine regels: één regel in `heroregistry.js` (`...STEDEN_ENTRIES` en de herkenning op plek), één in `herofootprints.js`, één in `landmarks3d.js` (`isHeroBuilding` vraagt niet meer om een naam) en één in `mapdata.js` (de kaartpunten).

## Controle per gebouw (`scripts/hero_steden_test.mjs`)

Footprint tegen de omtrek: raster-Jaccard >= 0,9 (alle gebouwen >= 0,95); oppervlak tegen het BAG-pand binnen 25%; hoogte van het model binnen 5% van de echte hoogte; driehoeken per niveau binnen het budget; gesloten schil per massief (manifold, elk niveau); omtrekdekking >= 99% (elke zijde van de ring heeft een wand over >= 99% van zijn lengte); z-fight (elke overlap <= 1 m2, samen <= 40 m2); langste bouwstap <= 8 ms; alleen de zes gedeelde materiaalgroepen (geen extra materialen of shaderprogramma's); deterministisch; herkenning op plek (ook met een gesloten omtrek, en 60 m ernaast niet); geen merk in naam of uiterlijkdata.

## Gebouwen (73)

| Gebouw | Plaats | Soort | Hoogte | Voetafdruk | J | Niv. 0 | Niv. 1 | Niv. 3 | Bouw (stap) | Bron uiterlijk | OSM | BAG |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| De Maarshorst | Stadskanaal | flat/toren | 56 m (osm) | 21 x 20.8 m, ortho | 1.000 | 35800 | 1596 | 24 | 57 ms (7.3) | straatbeeld | way/286571192 | 0037100000002584 |
| De Hoge Poort | Hoogezand | flat/toren | 43.6 m (3dbag) | 44 x 27 m, poly | 0.980 | 43664 | 2368 | 64 | 45 ms (4.4) | straatbeeld | way/295910861 | 0018100000053010 |
| Hoogbouwflat Veendam | Veendam | flat/toren | 27.4 m (3dbag) | 18.2 x 15.1 m, ortho | 1.000 | 19388 | 916 | 56 | 19 ms (2.7) | straatbeeld | way/280320551 | 0047100000276213 |
| Kroonflat | Hoogezand | flat/toren | 27.1 m (3dbag) | 34.2 x 22 m, poly | 0.997 | 32880 | 1268 | 40 | 22 ms (5.2) | geschat | way/435581507 | 0018100000123831 |
| Havenflat Delfzijl | Delfzijl | flat/strook | 37.1 m (3dbag) | 83.1 x 19.4 m, poly | 0.996 | 56728 | 2580 | 72 | 42 ms (6.4) | geschat | way/48354831 | 0010100000015477 |
| Flat Zuidhorn | Zuidhorn | flat/strook | 22.6 m (3dbag) | 95.1 x 61.3 m, poly | 0.996 | 48936 | 2972 | 72 | 35 ms (3.4) | geschat | way/278924516 | 0056100000001597 |
| Zorgflat Delfzijl | Delfzijl | zorg/strook | 11.2 m (3dbag) | 170.2 x 65.4 m, poly | 0.992 | 39248 | 3084 | 56 | 33 ms (2.8) | geschat | way/278945560 | 0010100000018943 |
| Veenschouwburg | Veendam | theater/theater | 14 m (osm) | 88 x 48.3 m, poly | 0.987 | 12680 | 2960 | 64 | 10 ms (2.0) | straatbeeld | way/280318071 | 0047100000266412 |
| Klinkerhuis | Winschoten | theater/theater | 15.4 m (3dbag) | 88.4 x 43.5 m, poly | 0.992 | 11356 | 1120 | 72 | 8 ms (1.4) | straatbeeld | way/193971675 | 1895100000030338 |
| Raadhuis Haren | Haren | raadhuis/kantoor | 20.6 m (3dbag) | 42 x 27.2 m, poly | 0.972 | 12204 | 1392 | 64 | 11 ms (1.7) | geschat | way/150593719 | 0017100000013421 |
| Gemeentehuis Hoogezand-Sappemeer | Hoogezand | raadhuis/kantoor | 9.8 m (3dbag) | 126 x 66.2 m, poly | 0.988 | 21944 | 2456 | 64 | 50 ms (2.1) | geschat | way/295743776 | 0018100000130202 |
| De Burcht | Hoogezand | zorg/kantoor | 22.2 m (3dbag) | 82.1 x 43.4 m, poly | 0.978 | 28084 | 2728 | 56 | 24 ms (2.0) | straatbeeld | way/295743624 | 0018100000109958 |
| Eemsmondgebouw | Delfzijl | kantoor/kantoor | 28 m (3dbag) | 61.7 x 24 m, poly | 0.996 | 30540 | 2076 | 72 | 19 ms (3.3) | straatbeeld | way/48353799 | 0010100000010898 |
| Ziekenhuis Stadskanaal | Stadskanaal | zorg/ziekenhuis | 14.1 m (3dbag) | 156 x 132.4 m, poly | 0.991 | 55144 | 7968 | 56 | 55 ms (3.6) | straatbeeld | way/286569431 | 0037100000017250 |
| Medisch Centrum Hoogezand | Hoogezand | zorg/ziekenhuis | 6.5 m (3dbag) | 106.4 x 64.4 m, poly | 0.999 | 14060 | 1672 | 56 | 15 ms (1.9) | geschat | way/295734544 | 0018100000092464 |
| Campus Winschoten | Winschoten | school/school | 12.2 m (3dbag) | 150.6 x 68.2 m, poly | 0.997 | 27276 | 2876 | 64 | 20 ms (1.8) | geschat | way/184236634 | 1895100000012277 |
| College Winschoten | Winschoten | school/school | 12.2 m (3dbag) | 140.2 x 60.8 m, poly | 0.982 | 29344 | 3092 | 72 | 85 ms (2.4) | geschat | way/195039171 | 1895100000030274 |
| Landbouwschool Winsum | Winsum | school/school | 6.1 m (3dbag) | 100.1 x 56.5 m, poly | 0.979 | 7444 | 1516 | 56 | 6 ms (0.5) | geschat | way/126867616 | 0053100000003703 |
| Winkelcentrum De Brinken | Haren | winkel/winkelcentrum | 16.1 m (3dbag) | 79.2 x 52.5 m, poly | 0.985 | 15836 | 2088 | 56 | 12 ms (1.4) | straatbeeld | way/276714107 | 0017100000007341 |
| Winkelcentrum De Liekeblom | Leek | winkel/winkelcentrum | 6.6 m (3dbag) | 101.7 x 77.2 m, poly | 0.992 | 8508 | 1696 | 64 | 5 ms (0.6) | geschat | way/278664354 | 0022100000000253 |
| Winkelcentrum Veeno | Bedum | winkel/winkelcentrum | 3.5 m (3dbag) | 158 x 65 m, poly | 0.998 | 8576 | 1704 | 72 | 6 ms (0.9) | geschat | way/270477602 | 0005100000005808 |
| Hoogmagazijn Hoogezand | Hoogezand | industrie/fabriek | 32.4 m (3dbag) | 155.9 x 113.6 m, poly | 0.997 | 13628 | 2036 | 72 | 19 ms (1.1) | geschat | way/497695413 | 0018100000138036 |
| Oude fabriek Hoogezand | Hoogezand | industrie/fabriek | 24.6 m (3dbag) | 113.1 x 61.2 m, poly | 0.999 | 10752 | 1560 | 72 | 7 ms (0.8) | geschat | way/295865649 | 0018100000091854 |
| Steenfabriek Pekela | Pekela | industrie/fabriek | 9.9 m (3dbag) | 252.4 x 153.5 m, poly | 0.996 | 18096 | 3336 | 64 | 12 ms (1.2) | geschat | way/285650209 | 0765100000003012 |
| Steenfabriek Delfzijl | Delfzijl | industrie/fabriek | 5.5 m (3dbag) | 89.6 x 86.3 m, poly | 0.998 | 8620 | 1964 | 72 | 7 ms (0.7) | geschat | way/48352575 | 0010100000012118 |
| Hotel Delfzijl | Delfzijl | hotel/hotel | 10.4 m (3dbag) | 56.7 x 17.4 m, poly | 0.993 | 9776 | 1000 | 56 | 9 ms (1.5) | geschat | way/278874997 | 0010100000010039 |
| Sportcentrum Hoogezand | Hoogezand | sport/sporthal | 10.2 m (3dbag) | 117.4 x 64.2 m, poly | 0.989 | 9524 | 2112 | 72 | 7 ms (0.8) | geschat | way/295860174 | 0018100000104085 |
| Sportcentrum De Beemden | Bedum | sport/sporthal | 6.1 m (3dbag) | 110.4 x 55.7 m, poly | 0.996 | 9604 | 1812 | 72 | 9 ms (1.0) | geschat | way/270479528 | 0005100000005418 |
| Sportcentrum Uithuizen | Uithuizen | sport/sporthal | 10.2 m (3dbag) | 95.8 x 51.1 m, poly | 0.999 | 6968 | 1328 | 72 | 5 ms (0.7) | geschat | way/278289220 | 1651100000013685 |
| Woonflat Stadskanaal-Noord | Stadskanaal | flat/strook | 36.3 m (3dbag) | 70.5 x 17.8 m, ortho | 0.995 | 49508 | 2512 | 56 | 34 ms (6.2) | geschat | way/286650114 | 0037100000014288 |
| Woonflat Stadskanaal-Centrum | Stadskanaal | flat/toren | 32.3 m (3dbag) | 40.1 x 27.7 m, poly | 0.989 | 37488 | 1844 | 64 | 33 ms (5.4) | geschat | way/286570337 | 0037100000015088 |
| Woonflat Hoogezand-Zuid | Hoogezand | flat/strook | 31.2 m (3dbag) | 66.5 x 24.2 m, poly | 0.989 | 45432 | 2564 | 56 | 61 ms (6.7) | geschat | way/295744135 | 0018100000006349 |
| Woonflat Hoogezand-Oost | Hoogezand | flat/strook | 31 m (3dbag) | 67.3 x 37.6 m, ortho | 0.989 | 49924 | 3360 | 56 | 44 ms (7.3) | geschat | way/295744177 | 0018100000083874 |
| Woonflat Hoogezand-West | Hoogezand | flat/strook | 30.7 m (3dbag) | 68.4 x 18.4 m, ortho | 0.996 | 46744 | 2508 | 72 | 66 ms (5.5) | geschat | way/295743607 | 0018100000118957 |
| Woonflat Delfzijl-Noord | Delfzijl | flat/strook | 37.2 m (3dbag) | 73.4 x 19.1 m, poly | 0.996 | 50500 | 2808 | 72 | 39 ms (6.2) | geschat | way/278852286 | 0010100000016522 |
| Kadijktoren Delfzijl | Delfzijl | flat/toren | 37.1 m (3dbag) | 23.7 x 23.6 m, ortho | 0.998 | 37960 | 1308 | 24 | 28 ms (5.3) | geschat | way/278853678 | 0010100000007267 |
| Woonflat Delfzijl-Zuid | Delfzijl | flat/strook | 37.1 m (3dbag) | 82.8 x 19.1 m, ortho | 0.997 | 54964 | 3168 | 72 | 77 ms (6.2) | geschat | way/278852134 | 0010100000017399 |
| Woonflat Ter Apel | Ter Apel | flat/toren | 31 m (3dbag) | 25.6 x 20.3 m, ortho | 0.998 | 25884 | 1364 | 40 | 21 ms (4.7) | geschat | way/286793376 | 0048100000010057 |
| Woonflat Musselkanaal | Musselkanaal | flat/toren | 29.2 m (3dbag) | 36.7 x 27.3 m, poly | 0.976 | 20512 | 1968 | 56 | 15 ms (1.4) | geschat | way/286679544 | 0037100000016643 |
| Zorgflat Delfzijl-Oost | Delfzijl | zorg/strook | 29.1 m (3dbag) | 84.4 x 25.5 m, poly | 0.985 | 48824 | 3028 | 64 | 34 ms (4.3) | geschat | way/278852321 | 0010100000016822 |
| Woonflat Winschoten | Winschoten | flat/toren | 22.9 m (3dbag) | 40.6 x 22 m, poly | 0.981 | 26200 | 1644 | 48 | 23 ms (3.5) | geschat | way/195039218 | 1895100000003336 |
| Woonflat Hoogezand-Park | Hoogezand | flat/strook | 24.6 m (3dbag) | 84.7 x 27.6 m, poly | 0.975 | 49756 | 3108 | 40 | 34 ms (3.7) | geschat | way/295910844 | 0018100000024551 |
| Woonflat Het Raethuis | Stadskanaal | flat/toren | 23.5 m (3dbag) | 43.6 x 31.2 m, poly | 0.988 | 28032 | 2060 | 64 | 33 ms (3.9) | geschat | way/286572942 | 0037100000014429 |
| Woonflat Veendam | Veendam | flat/toren | 25.2 m (3dbag) | 32.5 x 21.6 m, poly | 0.950 | 21600 | 1664 | 48 | 17 ms (1.7) | geschat | way/280312560 | 0047100000277994 |
| De Veste Hoogezand | Hoogezand | kantoor/kantoor | 26.5 m (3dbag) | 31.9 x 31.9 m, ortho | 0.980 | 16988 | 1592 | 56 | 16 ms (1.8) | geschat | way/697287837 | 1952100000001130 |
| Kantoor Stadskanaal | Stadskanaal | kantoor/kantoor | 23 m (3dbag) | 74.1 x 29 m, ortho | 0.997 | 27636 | 2064 | 72 | 20 ms (3.1) | geschat | way/286575715 | 0037100000017213 |
| Kantoor Veendam | Veendam | kantoor/kantoor | 23.5 m (3dbag) | 54.7 x 33.3 m, poly | 0.994 | 27740 | 2024 | 72 | 18 ms (3.4) | geschat | way/280311265 | 0047100000267415 |
| Fabriekshal Delfzijl | Delfzijl | industrie/fabriek | 22.9 m (3dbag) | 104.8 x 64.6 m, poly | 0.996 | 7292 | 1364 | 72 | 7 ms (0.6) | geschat | way/278901767 | 0010100000019152 |
| Distributiecentrum Musselkanaal | Musselkanaal | industrie/fabriek | 22.3 m (3dbag) | 243.9 x 123.6 m, poly | 0.999 | 14544 | 2208 | 56 | 21 ms (1.9) | geschat | way/1272025158 | 1950100000100305 |
| Lange flat Haren | Haren | flat/strook | 16.8 m (3dbag) | 224.3 x 66.5 m, poly | 0.981 | 58288 | 4688 | 64 | 53 ms (3.8) | geschat | way/276708699 | 0017100000005122 |
| Woonflat Haren-Zuid | Haren | flat/strook | 16.4 m (3dbag) | 170.2 x 75.6 m, ortho | 0.996 | 53320 | 4836 | 72 | 51 ms (4.0) | geschat | way/53612528 | 0017100000005167 |
| Woonflat Haren-Oost | Haren | flat/strook | 16.8 m (3dbag) | 149.3 x 70.6 m, poly | 0.987 | 49832 | 3916 | 48 | 40 ms (2.8) | geschat | way/276708658 | 0017100000005190 |
| Zorgcomplex Veendam | Veendam | zorg/strook | 8.9 m (3dbag) | 157.7 x 102.7 m, poly | 0.991 | 51868 | 5332 | 72 | 74 ms (7.2) | geschat | way/281086863 | 0047100000271116 |
| Lange flat Hoogezand | Hoogezand | flat/strook | 15.2 m (3dbag) | 192.6 x 69.8 m, ortho | 0.981 | 51896 | 4272 | 72 | 125 ms (3.0) | geschat | way/295748260 | 0018100000074507 |
| Schoolcampus Appingedam | Appingedam | school/school | 9.5 m (3dbag) | 180.3 x 133.5 m, poly | 0.998 | 37496 | 4508 | 72 | 42 ms (3.3) | geschat | way/1040217183 | 0003100000144079 |
| Schoolcampus Veendam | Veendam | school/school | 7.9 m (3dbag) | 131.3 x 104.8 m, poly | 0.996 | 27784 | 4468 | 72 | 25 ms (2.4) | geschat | way/280310276 | 0047100000275363 |
| School Stadskanaal | Stadskanaal | school/school | 17.4 m (3dbag) | 73.7 x 66.1 m, poly | 0.995 | 31120 | 3072 | 40 | 31 ms (2.5) | geschat | way/474020990 | 0037100000023997 |
| Oude school Ter Apel | Ter Apel | school/school | 21 m (3dbag) | 91.1 x 44.2 m, poly | 0.990 | 31760 | 2964 | 64 | 26 ms (3.0) | geschat | way/286796972 | 0048100000002619 |
| School Leek-Noord | Leek | school/school | 9.7 m (3dbag) | 113 x 74.5 m, poly | 0.998 | 24148 | 2548 | 64 | 28 ms (2.6) | geschat | way/278662704 | 0022100000007686 |
| School Leek-Zuid | Leek | school/school | 10.1 m (3dbag) | 123.8 x 65.8 m, poly | 0.998 | 27704 | 2716 | 56 | 31 ms (3.7) | geschat | way/504026143 | 0022100000007775 |
| School Winschoten-West | Winschoten | school/school | 8.2 m (3dbag) | 90.4 x 80.8 m, poly | 0.998 | 14880 | 2516 | 72 | 13 ms (1.5) | geschat | way/192761891 | 1895100000011941 |
| Winkelcentrum Marum | Marum | winkel/winkelcentrum | 8.3 m (3dbag) | 217.4 x 151.5 m, poly | 0.999 | 13804 | 2676 | 72 | 11 ms (1.0) | geschat | way/279049011 | 0025100000002459 |
| Winkelcentrum Leek | Leek | winkel/winkelcentrum | 12.1 m (3dbag) | 124.2 x 105.6 m, poly | 0.997 | 28908 | 3540 | 72 | 22 ms (2.4) | geschat | way/1447099210 | 0022100000008810 |
| Winkelcentrum Veendam | Veendam | winkel/winkelcentrum | 8.2 m (3dbag) | 154.2 x 92.7 m, poly | 0.998 | 10684 | 2464 | 64 | 8 ms (1.1) | geschat | way/280312590 | 0047100000263143 |
| Winkelplein Haren | Haren | winkel/winkelcentrum | 15.9 m (3dbag) | 89.8 x 89 m, poly | 0.990 | 27828 | 3076 | 56 | 24 ms (2.6) | geschat | way/276707190 | 0017100000000128 |
| Winkelcentrum Musselkanaal | Musselkanaal | winkel/winkelcentrum | 17.9 m (3dbag) | 107.8 x 60.3 m, ortho | 1.000 | 24052 | 2196 | 24 | 15 ms (1.8) | geschat | way/286678632 | 0037100000017656 |
| Winkelcentrum Hoogezand | Hoogezand | winkel/winkelcentrum | 11.3 m (3dbag) | 147.3 x 66.3 m, ortho | 0.999 | 23424 | 2480 | 72 | 27 ms (2.1) | geschat | way/279565336 | 0040100000015255 |
| Winkelcentrum Appingedam | Appingedam | winkel/winkelcentrum | 8.3 m (3dbag) | 182.7 x 50.3 m, poly | 1.000 | 9564 | 1516 | 32 | 7 ms (0.6) | geschat | way/279351389 | 0003100000117493 |
| Zorgcentrum Stadskanaal-Park | Stadskanaal | zorg/ziekenhuis | 11.6 m (3dbag) | 117.5 x 76.6 m, poly | 0.997 | 36976 | 4176 | 72 | 34 ms (2.9) | geschat | way/286573687 | 0037100000017251 |
| Zorgcentrum Winschoten | Winschoten | zorg/ziekenhuis | 9.1 m (3dbag) | 151.2 x 144.8 m, poly | 0.985 | 38312 | 6104 | 64 | 30 ms (3.6) | geschat | way/184796252 | 1895100000006952 |
| Zorgcentrum Uithuizen | Uithuizen | zorg/ziekenhuis | 10.4 m (3dbag) | 137.9 x 122.3 m, poly | 0.983 | 32880 | 3328 | 72 | 27 ms (3.2) | geschat | way/278295981 | 1651100000003003 |
| Zorgcentrum Leek | Leek | zorg/ziekenhuis | 7.5 m (3dbag) | 137.1 x 106.5 m, poly | 0.996 | 33300 | 4944 | 64 | 43 ms (2.8) | geschat | way/278665916 | 0022100000001072 |
| Vakantiehotel Muntendam | Muntendam | hotel/hotel | 9 m (3dbag) | 232.1 x 173.4 m, poly | 0.999 | 49416 | 5136 | 72 | 45 ms (4.1) | geschat | way/272604885 | 1987100000002496 |

Geschat (niet uit beelden of data): de kleur en het ritme van de ramen bij alle gebouwen met bron "geschat", de plek van schoorstenen, silo's en torens, alles op het dak, en de indeling van de begane grond. Echt (uit data): omtrek, plek, hoogte (OSM of 3D BAG `h50`).

## Straatbeeld (Mapillary, CC BY-SA 4.0)

Van een deel van de gebouwen zijn beelden bekeken (kleine zoekvakken rond het gebouw, hooguit enkele tientallen aanvragen per gebouw, kijkrichting naar de gevel). **Er staan geen beelden in git, docs of galerij**: alleen wat erop te zien was, als data in `herosteden_look.js` (materiaal, kleurcodes, ritme, balkons, zonneschermen, entree, kolommen, tent, dak). De beeld-id's staan in een logboek buiten git (`data/cache/mapillary-hero/bronnen.log`); beelden gaan in `data/cache/mapillary-hero/`. Gezichten en kentekens zijn door Mapillary vervaagd en staan nergens in de data; bedrijfsnamen en logo's op de gebouwen zijn niet overgenomen (alle bordjes zijn blanco vlakken in kleur). Bronvermelding: afbeeldingen van Mapillary-bijdragers, CC BY-SA 4.0. Het token komt alleen uit `mapillary_token.mjs` van de tak v077-d-mapillary (niet gemerged; de twee hulpbestanden staan als kopie in `data/cache/mapillary-hero/lib/`, buiten git) en gaat alleen als `access_token` naar graph.mapillary.com. De zoekopdracht is `scripts/hero_steden/mapillary_zoek.mjs`.

## Samen spelen

Statische, deterministische wereld: dezelfde omtrek en dezelfde data geven voor elke speler dezelfde driehoeken; het niveau hangt alleen van de eigen camera en kwaliteitsstand af. Niets gaat over het net, er is geen toestand, beloning of voortgang. De bezienswaardigheden (kaartpunt en ontdekmelding, `map.meta.landmarks`) zijn per speler, zoals de ontdekkingen van de stad (de prestatieset). Gedekt door `scripts/hero_steden_test.mjs` (determinisme) en `scripts/coop_coverage.json` (`landmarks/*`).

## Schakelaar en budget

`?perfoff=herolandmarks` zet alle hero's uit, ook deze (de oude kits en tegels staan er dan weer). Het gedeelde budget van `herolod.js` geldt onveranderd: hooguit drie heroes op niveau 0, 250.000 driehoeken in beeld, hooguit vier keer niveau 0 resident. De 17 stadshero's hebben hun eigen test; de modellen van deze laag (id `steden-...`) zijn daar uitgezonderd (`herotest_lib.instances`) en staan in `hero_steden_test`.

## Wat niet is gezien

**Niets hiervan is in beeld gezien in het spel** (geen Electron). Alleen getallen en de eigen controles. Te beoordelen in Electron: of de gebouwen op de goede plek staan (herkenning op het midden van de grenzen; de tegelbouw duwt een omtrek soms 1,5 m van een weg), of de schuine en gebogen omtrekken (`poly`) bij de wanden netjes sluiten, de kleuren en het ritme (alle "geschat"), de ingangen en tenten, 's nachts de verlichte ramen, popping tussen de niveaus, de frametijd bij een stad met veel flats in beeld (Hoogezand, Delfzijl, Stadskanaal), en de galerij zelf (`docs/hero-steden.html`, ook niet in een browser geopend).

## Wat niet is gedaan

- **Dakvormen:** alle daken zijn plat met een dakrand (de echte daken van o.a. scholen, het hotel en sommige winkelcentra zijn hellend of zadeldaken); de 3D BAG-dakvorm (`roof`) is niet gebruikt.
- **Binnenplaatsen:** een omtrek met een gat (een U-vorm met dichte binnenplaats) krijgt geen gat; de ring is de buitenomtrek.
- **Appingedam, hangende keukens:** de rij huizen aan de Damsterdiep staat in de kaartdata als gewone panden zonder naam; zonder een betrouwbare plek is er geen model. Aanpak: een gevelrij-module (zoals bij de Noorderhaven in LANDMARKS-HERO.md).
- **Gemeentehuizen van Winschoten, Veendam, Delfzijl, Appingedam en Leek, en de silo's van Delfzijl:** niet als eigen pand in de kaartdata te herkennen (geen naam, geen gebouwsoort); de Raadhuis van Haren en het gemeentehuis van Hoogezand-Sappemeer zijn wel gedaan.
- **Plaatsingsproef in de tegelwereld:** de herkenning is getest op de omtrekken uit de OSM-tegels, niet op een gebouwde tegelwereld.

## Inventaris op prioriteit: nog niet gebouwd (de eerste 60)

| Score | Naam | Plaats | Soort | Afmeting | Hoogte | Jaar | OSM |
|---|---|---|---|---|---|---|---|
| 70 | Almaheert | Eenrum | cultuur | 52.4 x 35.1 m | 8.4 m | 1850 | way/51883794 |
| 70 | Heemborgh | Ter Apel | flat | 83.2 x 45.6 m | 22.7 m | 1982 | way/286791840 |
| 67 | 't Huis de Wolf | Haren | cultuur | 18.1 x 15.4 m | 22 m | 1892 | way/53611410 |
| 66 | Distributiecentrum ALDI | Hoogkerk | kantoor | 305.3 x 138.4 m | 13.4 m | 2022 | way/957894250 |
| 66 | Havenzicht | Uithuizen | flat | 101.7 x 34.6 m | 13.6 m | 2011 | way/278289628 |
| 66 | Huize St. Fransiscus | Veendam | flat | 126.8 x 52.2 m | 13.4 m | 1930 | way/281084785 |
| 66 | d'Olle Witte | Winschoten | flat | 9.2 x 8.5 m | 33.1 m | 1450 | way/195118895 |
| 65 | ColliCare Logistics | Hoogkerk | industrie | 57.4 x 56.4 m | 12.3 m | 2019 | way/514202466 |
| 65 | Adam | Delfzijl | cultuur | 10.8 x 10.6 m | 15.7 m | 1875 | way/278934511 |
| 65 | Oranjeborgh | Veendam | flat | 90.1 x 49.3 m | 12.6 m | 2002 | way/280312451 |
| 64 | BIES draai en freeswerk | Marum | industrie | 119 x 101.4 m | 11.8 m | 1988 | way/279039683 |
| 64 | werkplaats Nedtrain | Haren | kantoor | 267.3 x 106 m | 11.5 m | 1985 | way/53618422 |
| 64 | Tennis en Squash Haren | Haren | sport | 122.5 x 48.5 m | 11.5 m | 1978 | way/276688239 |
| 63 | Leeksterheem | Leek | flat | 114.8 x 77.9 m | 10.8 m | 1976 | way/278662696 |
| 63 | De Zijlen | Delfzijl | flat | 110.6 x 52.2 m | 10.7 m | 1996 | way/278939450 |
| 63 | Sterreborg | Winschoten | flat | 67.8 x 42.7 m | 11.7 m | 1991 | way/194690667 |
| 62 | Optisport De Holten | Marum | sport | 72 x 43.4 m | 10.2 m | 1977 | way/279039725 |
| 62 | Zonnehuis Thuis BetingeStaete | Delfzijl | flat | 145.5 x 53.5 m | 9.8 m | 2009 | way/278854365 |
| 62 | De Roode Beuck | Veendam | flat | 57.5 x 34.5 m | 19 m | 1995 | way/280312436 |
| 62 | Nieuw Buitenwoel | Veendam | flat | 109.6 x 40.4 m | 10.1 m | 1988 | way/280312591 |
| 62 | Prins Hendrikstaete | Veendam | flat | 83.1 x 37 m | 10.3 m | 1988 | way/280318785 |
| 62 | - | Nieuweschans | cultuur | 78.3 x 31.4 m | 9.4 m | 1877 | way/186354698 |
| 61 | Tolberterheem | Leek | flat | 101.4 x 89.2 m | 9.2 m | 1982 | way/278640492 |
| 61 | Arendshorst | Bedum | flat | 76.2 x 74.9 m | 8.9 m | 2006 | way/270479632 |
| 61 | Dingeheerd | Uithuizen | flat | 93.1 x 46 m | 9.3 m | 2024 | way/1357176844 |
| 61 | Sluisstaete | Delfzijl | flat | 57.6 x 37.3 m | 14.9 m | 2006 | way/48353726 |
| 61 | Dollard College | Pekela | school | 63.9 x 62.9 m | 8.9 m | 1990 | way/285636965 |
| 60 | Noorderschans | Zoutkamp | flat | 107 x 66.8 m | 8.2 m | 2006 | way/272893945 |
| 60 | Kentalis Guyotschool SO | Haren | school | 86.2 x 80.8 m | 8.4 m | 1984 | way/276688155 |
| 60 | Betingeborgh | Delfzijl | flat | 56.1 x 44.1 m | 11.9 m | 2000 | way/278852296 |
| 60 | Oldenij | Delfzijl | flat | 49.5 x 45.7 m | 13.3 m | 2008 | way/278938186 |
| 60 | Bollegraaf Recycling Solutions | Appingedam | industrie | 172.1 x 68.4 m | 8.2 m | 1994 | way/279344454 |
| 58 | Barmerhoek | Uithuizen | cultuur | 17.8 x 12.3 m | 9.2 m | 1916 | way/278155160 |
| 58 | De Westerwierde | Uithuizen | flat | 82.5 x 22.3 m | 14.4 m | 2008 | way/278289448 |
| 57 | kindcentrum Uithuizen | Uithuizen | school | 57.4 x 45.8 m | 8.7 m | 2017 | way/499016355 |
| 57 | De Eshof | Haren | cultuur | 22.6 x 9 m | 8.9 m | 1919 | way/53612246 |
| 57 | MFC de Noordsuythoeve | Noordbroek | theater | 54.9 x 48.2 m | 8.1 m | 2013 | way/272614987 |
| 57 | Nia Domo | Winschoten | cultuur | 18.2 x 11 m | 8.7 m | 1935 | way/195039184 |
| 57 | De Koepel | Winschoten | cultuur | 15 x 13.1 m | 8.8 m | 1934 | way/195039185 |
| 57 | Kanaalzicht | Stadskanaal | flat | 57.8 x 24.2 m | 20 m | 1999 | way/286570408 |
| 56 | Floraborg | Winsum | flat | 56.5 x 40 m | 9.8 m | 2013 | way/270981825 |
| 56 | Boshal | Loppersum | sport | 49 x 46.2 m | 9.8 m | 1995 | way/50985890 |
| 56 | Actemium | Veendam | kantoor | 40.4 x 34.1 m | 17 m | 1990 | way/280312609 |
| 56 | Theekoepel Oude Werf | Winschoten | cultuur | 7.3 x 7 m | 9.1 m | 1831 | way/193757496 |
| 55 | - | Hoogkerk | industrie | 64 x 63.9 m | 22 m | 2013 | way/268584190 |
| 55 | - | Hoogkerk | industrie | 62.5 x 62.3 m | 23.9 m | 2012 | way/268584191 |
| 55 | - | Zoutkamp | industrie | 384.8 x 178.4 m | 16.4 m | 1999 | way/47350102 |
| 55 | kalkoven | Zoutkamp | cultuur | 5.3 x 5.3 m | 8.4 m | 2015 | way/728740947 |
| 55 | - | Haren | flat | 126.9 x 51.3 m | 16.4 m | 1970 | way/276708701 |
| 55 | - | Haren | school | 81 x 45 m | 18 m | 2015 | way/411775246 |
| 55 | - | Hoogezand | industrie | 443 x 131.7 m | 17.1 m | 2004 | way/279565398 |
| 55 | - | Hoogezand | flat | 76.2 x 38.9 m | 21.1 m | 2009 | way/295914357 |
| 55 | Groningen Seaports | Delfzijl | kantoor | 47.1 x 26.4 m | 23.3 m | 2005 | way/48355002 |
| 55 | Ede Staal Staete | Delfzijl | flat | 48.3 x 45.9 m | 9.8 m | 2012 | way/153741035 |
| 55 | - | Delfzijl | flat | 58.1 x 53.6 m | 17.3 m | 1998 | way/278934857 |
| 55 | - | Veendam | industrie | 116.7 x 100.5 m | 17.1 m | 1998 | way/280312566 |
| 55 | - | Veendam | industrie | 60.5 x 51 m | 17.1 m | 1964 | way/281044733 |
| 55 | - | Delfzijl | industrie | 184.8 x 153.5 m | 16.6 m | 2007 | way/278874983 |
| 55 | - | Stadskanaal | winkel | 71.3 x 47.9 m | 18.7 m | 1999 | way/286573097 |
| 55 | - | Stadskanaal | flat | 64.9 x 56.1 m | 18.1 m | 2002 | way/286573686 |
