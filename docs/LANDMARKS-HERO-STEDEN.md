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

## Gebouwen (229)

| Gebouw | Plaats | Soort | Hoogte | Voetafdruk | J | Niv. 0 | Niv. 1 | Niv. 3 | Bouw (stap) | Bron uiterlijk | OSM | BAG |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| De Maarshorst | Stadskanaal | flat/toren | 56 m (osm) | 21 x 20.8 m, ortho | 1.000 | 35712 | 1640 | 24 | 34 ms (4.5) | straatbeeld | way/286571192 | 0037100000002584 |
| De Hoge Poort | Hoogezand | flat/toren | 43.6 m (3dbag) | 44 x 27 m, poly | 0.980 | 43664 | 2368 | 64 | 48 ms (3.2) | straatbeeld | way/295910861 | 0018100000053010 |
| Hoogbouwflat Veendam | Veendam | flat/toren | 27.4 m (3dbag) | 18.2 x 15.1 m, ortho | 1.000 | 19388 | 916 | 56 | 26 ms (2.2) | straatbeeld | way/280320551 | 0047100000276213 |
| Kroonflat | Hoogezand | flat/toren | 27.1 m (3dbag) | 34.2 x 22 m, poly | 0.997 | 32880 | 1268 | 40 | 22 ms (5.0) | geschat | way/435581507 | 0018100000123831 |
| Havenflat Delfzijl | Delfzijl | flat/strook | 37.1 m (3dbag) | 83.1 x 19.4 m, poly | 0.996 | 56728 | 2580 | 72 | 62 ms (5.6) | geschat | way/48354831 | 0010100000015477 |
| Flat Zuidhorn | Zuidhorn | flat/strook | 22.6 m (3dbag) | 95.1 x 61.3 m, poly | 0.994 | 48092 | 3004 | 72 | 32 ms (3.1) | geschat | way/278924516 | 0056100000001597 |
| Zorgflat Delfzijl | Delfzijl | zorg/strook | 11.2 m (3dbag) | 170.2 x 65.4 m, poly | 0.992 | 39248 | 3084 | 56 | 44 ms (4.9) | geschat | way/278945560 | 0010100000018943 |
| Veenschouwburg | Veendam | theater/theater | 14 m (osm) | 88 x 48.3 m, poly | 0.987 | 12460 | 2812 | 64 | 6 ms (1.0) | straatbeeld | way/280318071 | 0047100000266412 |
| Klinkerhuis | Winschoten | theater/theater | 15.4 m (3dbag) | 88.4 x 43.5 m, poly | 0.992 | 11344 | 1120 | 72 | 6 ms (0.8) | straatbeeld | way/193971675 | 1895100000030338 |
| Raadhuis Haren | Haren | raadhuis/kantoor | 20.6 m (3dbag) | 42 x 27.2 m, poly | 0.961 | 11972 | 1364 | 64 | 17 ms (2.6) | geschat | way/150593719 | 0017100000013421 |
| Gemeentehuis Hoogezand-Sappemeer | Hoogezand | raadhuis/kantoor | 9.8 m (3dbag) | 126 x 66.2 m, poly | 0.991 | 22056 | 2376 | 64 | 16 ms (2.5) | geschat | way/295743776 | 0018100000130202 |
| De Burcht | Hoogezand | zorg/kantoor | 22.2 m (3dbag) | 82.1 x 43.4 m, poly | 0.978 | 28084 | 2728 | 56 | 21 ms (2.9) | straatbeeld | way/295743624 | 0018100000109958 |
| Eemsmondgebouw | Delfzijl | kantoor/kantoor | 28 m (3dbag) | 61.7 x 24 m, poly | 0.996 | 30540 | 2076 | 72 | 52 ms (7.6) | straatbeeld | way/48353799 | 0010100000010898 |
| Ziekenhuis Stadskanaal | Stadskanaal | zorg/ziekenhuis | 14.1 m (3dbag) | 156 x 132.4 m, poly | 0.991 | 54016 | 7968 | 56 | 42 ms (3.2) | straatbeeld | way/286569431 | 0037100000017250 |
| Medisch Centrum Hoogezand | Hoogezand | zorg/ziekenhuis | 6.5 m (3dbag) | 106.4 x 64.4 m, poly | 0.999 | 14060 | 1672 | 56 | 14 ms (2.8) | geschat | way/295734544 | 0018100000092464 |
| Campus Winschoten | Winschoten | school/school | 12.2 m (3dbag) | 150.6 x 68.2 m, poly | 0.998 | 27344 | 2812 | 64 | 23 ms (1.6) | geschat | way/184236634 | 1895100000012277 |
| College Winschoten | Winschoten | school/school | 12.2 m (3dbag) | 140.2 x 60.8 m, poly | 0.977 | 29332 | 3092 | 72 | 18 ms (2.1) | straatbeeld | way/195039171 | 1895100000030274 |
| Landbouwschool Winsum | Winsum | school/school | 6.1 m (3dbag) | 100.1 x 56.5 m, poly | 0.979 | 7444 | 1516 | 56 | 6 ms (0.7) | geschat | way/126867616 | 0053100000003703 |
| Winkelcentrum De Brinken | Haren | winkel/winkelcentrum | 16.1 m (3dbag) | 79.2 x 52.5 m, poly | 0.986 | 15836 | 2088 | 56 | 13 ms (1.6) | straatbeeld | way/276714107 | 0017100000007341 |
| Winkelcentrum De Liekeblom | Leek | winkel/winkelcentrum | 6.6 m (3dbag) | 101.7 x 77.2 m, poly | 0.991 | 8332 | 1696 | 64 | 15 ms (1.0) | geschat | way/278664354 | 0022100000000253 |
| Winkelcentrum Veeno | Bedum | winkel/winkelcentrum | 3.5 m (3dbag) | 158 x 65 m, poly | 0.998 | 8576 | 1704 | 72 | 7 ms (0.6) | geschat | way/270477602 | 0005100000005808 |
| Hoogmagazijn Hoogezand | Hoogezand | industrie/fabriek | 32.4 m (3dbag) | 155.9 x 113.6 m, poly | 0.997 | 13612 | 1960 | 72 | 7 ms (1.0) | geschat | way/497695413 | 0018100000138036 |
| Oude fabriek Hoogezand | Hoogezand | industrie/fabriek | 24.6 m (3dbag) | 113.1 x 61.2 m, poly | 0.999 | 10752 | 1560 | 72 | 13 ms (0.7) | geschat | way/295865649 | 0018100000091854 |
| Steenfabriek Pekela | Pekela | industrie/fabriek | 9.9 m (3dbag) | 252.4 x 153.5 m, poly | 0.996 | 17344 | 2584 | 64 | 13 ms (1.5) | geschat | way/285650209 | 0765100000003012 |
| Steenfabriek Delfzijl | Delfzijl | industrie/fabriek | 5.5 m (3dbag) | 89.6 x 86.3 m, poly | 0.998 | 8356 | 1700 | 72 | 4 ms (0.5) | geschat | way/48352575 | 0010100000012118 |
| Hotel Delfzijl | Delfzijl | hotel/hotel | 10.4 m (3dbag) | 56.7 x 17.4 m, poly | 0.993 | 9776 | 1000 | 56 | 10 ms (1.0) | geschat | way/278874997 | 0010100000010039 |
| Sportcentrum Hoogezand | Hoogezand | sport/sporthal | 10.2 m (3dbag) | 117.4 x 64.2 m, poly | 0.989 | 9524 | 2112 | 72 | 6 ms (0.8) | geschat | way/295860174 | 0018100000104085 |
| Sportcentrum De Beemden | Bedum | sport/sporthal | 6.1 m (3dbag) | 110.4 x 55.7 m, poly | 0.996 | 9604 | 1812 | 72 | 8 ms (1.1) | geschat | way/270479528 | 0005100000005418 |
| Sportcentrum Uithuizen | Uithuizen | sport/sporthal | 10.2 m (3dbag) | 95.8 x 51.1 m, poly | 0.999 | 6968 | 1328 | 72 | 6 ms (0.8) | geschat | way/278289220 | 1651100000013685 |
| Woonflat Stadskanaal-Noord | Stadskanaal | flat/strook | 36.3 m (3dbag) | 70.5 x 17.8 m, ortho | 0.995 | 49508 | 2512 | 56 | 49 ms (5.3) | geschat | way/286650114 | 0037100000014288 |
| Woonflat Stadskanaal-Centrum | Stadskanaal | flat/toren | 32.3 m (3dbag) | 40.1 x 27.7 m, poly | 0.989 | 37488 | 1844 | 64 | 30 ms (4.0) | straatbeeld | way/286570337 | 0037100000015088 |
| Woonflat Hoogezand-Zuid | Hoogezand | flat/strook | 31.2 m (3dbag) | 66.5 x 24.2 m, poly | 0.981 | 39948 | 3780 | 56 | 52 ms (3.1) | geschat | way/295744135 | 0018100000006349 |
| Woonflat Hoogezand-Oost | Hoogezand | flat/strook | 31 m (3dbag) | 67.3 x 37.6 m, ortho | 0.989 | 49924 | 3360 | 56 | 31 ms (3.1) | geschat | way/295744177 | 0018100000083874 |
| Woonflat Hoogezand-West | Hoogezand | flat/strook | 30.7 m (3dbag) | 68.4 x 18.4 m, ortho | 0.996 | 46960 | 2508 | 72 | 27 ms (3.6) | straatbeeld | way/295743607 | 0018100000118957 |
| Woonflat Delfzijl-Noord | Delfzijl | flat/strook | 37.2 m (3dbag) | 73.4 x 19.1 m, poly | 0.999 | 34264 | 2444 | 72 | 49 ms (4.3) | geschat | way/278852286 | 0010100000016522 |
| Kadijktoren Delfzijl | Delfzijl | flat/toren | 37.1 m (3dbag) | 23.7 x 23.6 m, ortho | 0.998 | 37960 | 1308 | 24 | 50 ms (6.7) | geschat | way/278853678 | 0010100000007267 |
| Woonflat Delfzijl-Zuid | Delfzijl | flat/strook | 37.1 m (3dbag) | 82.8 x 19.1 m, ortho | 0.997 | 54964 | 3168 | 72 | 37 ms (4.4) | geschat | way/278852134 | 0010100000017399 |
| Woonflat Ter Apel | Ter Apel | flat/toren | 31 m (3dbag) | 25.6 x 20.3 m, ortho | 0.998 | 25884 | 1364 | 40 | 39 ms (3.0) | geschat | way/286793376 | 0048100000010057 |
| Woonflat Musselkanaal | Musselkanaal | flat/toren | 29.2 m (3dbag) | 36.7 x 27.3 m, poly | 0.976 | 20512 | 1968 | 56 | 20 ms (1.1) | straatbeeld | way/286679544 | 0037100000016643 |
| Zorgflat Delfzijl-Oost | Delfzijl | zorg/strook | 29.1 m (3dbag) | 84.4 x 25.5 m, poly | 0.985 | 48824 | 3028 | 64 | 42 ms (7.7) | geschat | way/278852321 | 0010100000016822 |
| Woonflat Winschoten | Winschoten | flat/toren | 22.9 m (3dbag) | 40.6 x 22 m, poly | 0.981 | 26200 | 1644 | 48 | 21 ms (3.2) | geschat | way/195039218 | 1895100000003336 |
| Woonflat Hoogezand-Park | Hoogezand | flat/strook | 24.6 m (3dbag) | 84.7 x 27.6 m, poly | 0.977 | 50256 | 2984 | 40 | 36 ms (3.7) | geschat | way/295910844 | 0018100000024551 |
| Woonflat Het Raethuis | Stadskanaal | flat/toren | 23.5 m (3dbag) | 43.6 x 31.2 m, poly | 0.988 | 28032 | 2060 | 64 | 24 ms (5.0) | straatbeeld | way/286572942 | 0037100000014429 |
| Woonflat Veendam | Veendam | flat/toren | 25.2 m (3dbag) | 32.5 x 21.6 m, poly | 0.950 | 21600 | 1664 | 48 | 17 ms (1.7) | geschat | way/280312560 | 0047100000277994 |
| De Veste Hoogezand | Hoogezand | kantoor/kantoor | 26.5 m (3dbag) | 31.9 x 31.9 m, ortho | 0.980 | 16988 | 1592 | 56 | 16 ms (2.4) | geschat | way/697287837 | 1952100000001130 |
| Kantoor Stadskanaal | Stadskanaal | kantoor/kantoor | 23 m (3dbag) | 74.1 x 29 m, ortho | 0.997 | 27636 | 2064 | 72 | 20 ms (3.5) | straatbeeld | way/286575715 | 0037100000017213 |
| Kantoor Veendam | Veendam | kantoor/kantoor | 23.5 m (3dbag) | 54.7 x 33.3 m, poly | 0.994 | 27592 | 1960 | 72 | 29 ms (2.8) | straatbeeld | way/280311265 | 0047100000267415 |
| Fabriekshal Delfzijl | Delfzijl | industrie/fabriek | 22.9 m (3dbag) | 104.8 x 64.6 m, poly | 0.996 | 7292 | 1364 | 72 | 5 ms (0.8) | geschat | way/278901767 | 0010100000019152 |
| Distributiecentrum Musselkanaal | Musselkanaal | industrie/fabriek | 22.3 m (3dbag) | 243.9 x 123.6 m, poly | 0.999 | 14544 | 2208 | 56 | 9 ms (1.9) | geschat | way/1272025158 | 1950100000100305 |
| Lange flat Haren | Haren | flat/strook | 16.8 m (3dbag) | 224.3 x 66.5 m, poly | 0.992 | 42896 | 3400 | 56 | 40 ms (3.1) | geschat | way/276708699 | 0017100000005122 |
| Woonflat Haren-Zuid | Haren | flat/strook | 16.4 m (3dbag) | 170.2 x 75.6 m, ortho | 0.999 | 34192 | 2532 | 72 | 39 ms (3.8) | geschat | way/53612528 | 0017100000005167 |
| Woonflat Haren-Oost | Haren | flat/strook | 16.8 m (3dbag) | 149.3 x 70.6 m, poly | 0.979 | 50140 | 3916 | 48 | 87 ms (2.2) | geschat | way/276708658 | 0017100000005190 |
| Zorgcomplex Veendam | Veendam | zorg/strook | 8.9 m (3dbag) | 157.7 x 102.7 m, poly | 0.990 | 51604 | 5356 | 72 | 55 ms (6.0) | geschat | way/281086863 | 0047100000271116 |
| Lange flat Hoogezand | Hoogezand | flat/strook | 15.2 m (3dbag) | 192.6 x 69.8 m, ortho | 0.981 | 51896 | 4272 | 72 | 76 ms (2.6) | geschat | way/295748260 | 0018100000074507 |
| Schoolcampus Appingedam | Appingedam | school/school | 9.5 m (3dbag) | 180.3 x 133.5 m, poly | 0.998 | 37368 | 4416 | 72 | 25 ms (2.2) | geschat | way/1040217183 | 0003100000144079 |
| Schoolcampus Veendam | Veendam | school/school | 7.9 m (3dbag) | 131.3 x 104.8 m, poly | 0.996 | 27784 | 4468 | 72 | 91 ms (2.5) | geschat | way/280310276 | 0047100000275363 |
| School Stadskanaal | Stadskanaal | school/school | 17.4 m (3dbag) | 73.7 x 66.1 m, poly | 0.995 | 31120 | 3072 | 40 | 26 ms (3.0) | geschat | way/474020990 | 0037100000023997 |
| Oude school Ter Apel | Ter Apel | school/school | 21 m (3dbag) | 91.1 x 44.2 m, poly | 0.990 | 31760 | 2964 | 64 | 21 ms (3.1) | geschat | way/286796972 | 0048100000002619 |
| School Leek-Noord | Leek | school/school | 9.7 m (3dbag) | 113 x 74.5 m, poly | 0.998 | 24148 | 2548 | 64 | 25 ms (1.5) | geschat | way/278662704 | 0022100000007686 |
| School Leek-Zuid | Leek | school/school | 10.1 m (3dbag) | 123.8 x 65.8 m, poly | 0.997 | 27772 | 2612 | 64 | 19 ms (2.7) | straatbeeld | way/504026143 | 0022100000007775 |
| School Winschoten-West | Winschoten | school/school | 8.2 m (3dbag) | 90.4 x 80.8 m, poly | 0.998 | 14880 | 2516 | 72 | 15 ms (1.4) | geschat | way/192761891 | 1895100000011941 |
| Winkelcentrum Marum | Marum | winkel/winkelcentrum | 8.3 m (3dbag) | 217.4 x 151.5 m, poly | 0.999 | 13036 | 2340 | 72 | 10 ms (0.7) | geschat | way/279049011 | 0025100000002459 |
| Winkelcentrum Leek | Leek | winkel/winkelcentrum | 12.1 m (3dbag) | 124.2 x 105.6 m, poly | 0.997 | 28908 | 3540 | 72 | 20 ms (1.8) | geschat | way/1447099210 | 0022100000008810 |
| Winkelcentrum Veendam | Veendam | winkel/winkelcentrum | 8.2 m (3dbag) | 154.2 x 92.7 m, poly | 0.998 | 10684 | 2464 | 64 | 9 ms (1.4) | geschat | way/280312590 | 0047100000263143 |
| Winkelplein Haren | Haren | winkel/winkelcentrum | 15.9 m (3dbag) | 89.8 x 89 m, poly | 0.990 | 27828 | 3076 | 56 | 23 ms (2.7) | geschat | way/276707190 | 0017100000000128 |
| Winkelcentrum Musselkanaal | Musselkanaal | winkel/winkelcentrum | 17.9 m (3dbag) | 107.8 x 60.3 m, ortho | 1.000 | 24052 | 2196 | 24 | 20 ms (4.6) | geschat | way/286678632 | 0037100000017656 |
| Winkelcentrum Hoogezand | Hoogezand | winkel/winkelcentrum | 11.3 m (3dbag) | 147.3 x 66.3 m, ortho | 0.999 | 22672 | 2256 | 72 | 25 ms (3.9) | straatbeeld | way/279565336 | 0040100000015255 |
| Winkelcentrum Appingedam | Appingedam | winkel/winkelcentrum | 8.3 m (3dbag) | 182.7 x 50.3 m, poly | 1.000 | 9564 | 1516 | 32 | 8 ms (0.7) | geschat | way/279351389 | 0003100000117493 |
| Zorgcentrum Stadskanaal-Park | Stadskanaal | zorg/ziekenhuis | 11.6 m (3dbag) | 117.5 x 76.6 m, poly | 0.997 | 36976 | 4176 | 72 | 37 ms (4.7) | straatbeeld | way/286573687 | 0037100000017251 |
| Zorgcentrum Winschoten | Winschoten | zorg/ziekenhuis | 9.1 m (3dbag) | 151.2 x 144.8 m, poly | 0.985 | 38312 | 6104 | 64 | 40 ms (4.4) | geschat | way/184796252 | 1895100000006952 |
| Zorgcentrum Uithuizen | Uithuizen | zorg/ziekenhuis | 10.4 m (3dbag) | 137.9 x 122.3 m, poly | 0.980 | 32692 | 3328 | 72 | 30 ms (3.9) | straatbeeld | way/278295981 | 1651100000003003 |
| Zorgcentrum Leek | Leek | zorg/ziekenhuis | 7.5 m (3dbag) | 137.1 x 106.5 m, poly | 0.996 | 33300 | 4944 | 64 | 33 ms (4.3) | straatbeeld | way/278665916 | 0022100000001072 |
| Vakantiehotel Muntendam | Muntendam | hotel/hotel | 9 m (3dbag) | 232.1 x 173.4 m, poly | 0.998 | 49052 | 5136 | 72 | 54 ms (2.8) | geschat | way/272604885 | 1987100000002496 |
| Bedrijfshal Zoutkamp 1 | Zoutkamp | industrie/fabriek | 16.4 m (3dbag) | 384.8 x 178.4 m, ortho | 0.996 | 23760 | 3744 | 56 | 20 ms (1.6) | geschat | way/47350102 | 1663100000008480 |
| Bedrijfshal Hoogezand 1 | Hoogezand | industrie/fabriek | 17.1 m (3dbag) | 443 x 131.7 m, ortho | 1.000 | 23516 | 3620 | 64 | 17 ms (1.6) | geschat | way/279565398 | 0040100000009173 |
| Kantoorgebouw Hoogkerk 1 | Hoogkerk | kantoor/kantoor | 13.4 m (3dbag) | 305.3 x 138.4 m, poly | 0.999 | 49868 | 5468 | 56 | 50 ms (4.5) | geschat | way/957894250 | 0014100040020117 |
| Bedrijfshal Delfzijl 1 | Delfzijl | industrie/fabriek | 16.6 m (3dbag) | 184.8 x 153.5 m, poly | 0.996 | 13960 | 2320 | 72 | 12 ms (1.5) | geschat | way/278874983 | 0010100000024085 |
| Bedrijfshal Musselkanaal 1 | Musselkanaal | industrie/fabriek | 18 m (3dbag) | 182.4 x 128.5 m, poly | 0.999 | 13548 | 2136 | 48 | 10 ms (0.9) | geschat | way/286779154 | 0048100000009756 |
| Bedrijfshal Hoogezand 2 | Hoogezand | industrie/fabriek | 12.4 m (3dbag) | 211.1 x 156.2 m, poly | 1.000 | 15028 | 2584 | 72 | 22 ms (1.3) | geschat | way/295865554 | 0018100000114139 |
| Bedrijfshal Pekela 1 | Pekela | industrie/fabriek | 7.3 m (3dbag) | 313.7 x 152.2 m, poly | 0.998 | 19828 | 3348 | 72 | 20 ms (2.0) | geschat | way/285639686 | 0765100000002983 |
| Bedrijfshal Sappemeer 1 | Sappemeer | industrie/fabriek | 7.7 m (3dbag) | 216 x 185.3 m, ortho | 0.990 | 17492 | 2900 | 64 | 18 ms (1.4) | geschat | way/295920802 | 0018100000007449 |
| Bedrijfshal Pekela 2 | Pekela | industrie/fabriek | 10.2 m (3dbag) | 176.9 x 176.8 m, poly | 0.999 | 14272 | 2032 | 64 | 11 ms (1.7) | geschat | way/285650195 | 0765100000003013 |
| Bedrijfshal Marum 1 | Marum | industrie/fabriek | 10.5 m (3dbag) | 211.4 x 135.6 m, poly | 0.998 | 23312 | 4080 | 64 | 20 ms (1.2) | geschat | way/279042732 | 0025100000007088 |
| Bedrijfshal Delfzijl 2 | Delfzijl | industrie/fabriek | 9.4 m (3dbag) | 219.2 x 145.9 m, poly | 1.000 | 15124 | 2236 | 72 | 91 ms (0.9) | geschat | way/278901874 | 0010100000008564 |
| Bedrijfshal Veendam 1 | Veendam | industrie/fabriek | 8.5 m (3dbag) | 202.8 x 171.4 m, ortho | 1.000 | 14776 | 2188 | 72 | 13 ms (1.4) | geschat | way/280310766 | 0047100000265914 |
| Kantoorgebouw Ter Apel 1 | Ter Apel | kantoor/kantoor | 18.8 m (3dbag) | 142.9 x 103.7 m, poly | 0.998 | 42804 | 3288 | 72 | 88 ms (5.7) | geschat | way/286791199 | 0048100000002731 |
| Bedrijfshal Hoogkerk 1 | Hoogkerk | industrie/fabriek | 9.2 m (3dbag) | 231.1 x 127.9 m, poly | 1.000 | 16116 | 2388 | 72 | 13 ms (1.4) | geschat | way/268594000 | 0014100022186269 |
| Bedrijfshal Leek 1 | Leek | industrie/fabriek | 10.5 m (3dbag) | 176.9 x 126.9 m, ortho | 1.000 | 12972 | 2508 | 64 | 12 ms (1.1) | geschat | way/278642418 | 0022100000005677 |
| Kantoorgebouw Hoogezand 1 | Hoogezand | kantoor/kantoor | 8.9 m (3dbag) | 209.9 x 118.6 m, ortho | 0.997 | 32796 | 4808 | 64 | 35 ms (3.4) | straatbeeld | way/295866724 | 0018100000035946 |
| Bedrijfshal Veendam 2 | Veendam | industrie/fabriek | 10.8 m (3dbag) | 182.1 x 112 m, poly | 1.000 | 11216 | 1400 | 40 | 9 ms (1.6) | geschat | way/280310274 | 0047100000276363 |
| Woonflat Musselkanaal 1 | Musselkanaal | flat/strook | 17.1 m (3dbag) | 148.3 x 85.4 m, ortho | 0.994 | 51256 | 4276 | 72 | 51 ms (3.4) | geschat | way/286679038 | 0037100000017298 |
| Bedrijfshal Winschoten 1 | Winschoten | industrie/fabriek | 7.6 m (3dbag) | 197.1 x 135.1 m, poly | 0.996 | 13316 | 2288 | 64 | 13 ms (1.0) | geschat | way/195376472 | 1895100000007309 |
| Bedrijfshal Scheemda 1 | Scheemda | industrie/fabriek | 8.7 m (3dbag) | 218.7 x 109.3 m, poly | 0.999 | 14004 | 2008 | 72 | 10 ms (1.1) | geschat | way/191464919 | 1895100000022741 |
| Bedrijfshal Veendam 3 | Veendam | industrie/fabriek | 17.1 m (3dbag) | 116.7 x 100.5 m, ortho | 0.993 | 10196 | 1856 | 72 | 18 ms (0.6) | geschat | way/280312566 | 0047100000266392 |
| Bedrijfshal Stadskanaal 1 | Stadskanaal | industrie/fabriek | 15.2 m (3dbag) | 173.1 x 74.7 m, ortho | 0.993 | 11676 | 2472 | 64 | 21 ms (1.3) | geschat | way/286623877 | 0037100000017262 |
| Bedrijfshal Marum 2 | Marum | industrie/fabriek | 11.8 m (3dbag) | 119 x 101.4 m, poly | 0.998 | 8004 | 1464 | 56 | 6 ms (0.6) | geschat | way/279039683 | 0025100000004668 |
| Bedrijfshal Veendam 4 | Veendam | industrie/fabriek | 16 m (3dbag) | 160.4 x 72 m, ortho | 1.000 | 9468 | 1320 | 24 | 5 ms (1.1) | geschat | way/496934241 | 0047100000311699 |
| Bedrijfshal Veendam 5 | Veendam | industrie/fabriek | 8.8 m (3dbag) | 207.9 x 97.4 m, poly | 0.998 | 15736 | 2488 | 72 | 11 ms (1.3) | geschat | way/280527192 | 0047100000275621 |
| Woonflat Pekela 1 | Pekela | flat/strook | 10 m (3dbag) | 159.4 x 108.3 m, poly | 0.984 | 51356 | 5668 | 72 | 45 ms (5.1) | geschat | way/285636851 | 0765100000003994 |
| Bedrijfshal Ter Apel 1 | Ter Apel | industrie/fabriek | 20.1 m (3dbag) | 92.1 x 89.5 m, poly | 1.000 | 8160 | 1236 | 72 | 6 ms (0.7) | geschat | way/286790611 | 0048100000004092 |
| Bedrijfshal Veendam 6 | Veendam | industrie/fabriek | 11.7 m (3dbag) | 127.9 x 110.5 m, ortho | 0.999 | 10220 | 1556 | 72 | 7 ms (0.8) | geschat | way/281044645 | 0047100000262594 |
| Bedrijfshal Delfzijl 3 | Delfzijl | industrie/fabriek | 13.7 m (3dbag) | 147.7 x 80.6 m, ortho | 1.000 | 9468 | 1140 | 24 | 9 ms (1.6) | geschat | way/278874985 | 0010100000013957 |
| Bedrijfshal Musselkanaal 2 | Musselkanaal | industrie/fabriek | 16.9 m (3dbag) | 135.8 x 68.3 m, ortho | 0.996 | 9532 | 1556 | 72 | 11 ms (0.8) | geschat | way/286779182 | 0048100000005687 |
| Bedrijfshal Musselkanaal 3 | Musselkanaal | industrie/fabriek | 15.3 m (3dbag) | 134.6 x 76 m, ortho | 0.999 | 8872 | 1336 | 56 | 6 ms (0.7) | geschat | way/286779012 | 0048100000003870 |
| Bedrijfshal Stadskanaal 2 | Stadskanaal | industrie/fabriek | 16.1 m (3dbag) | 158 x 61.5 m, poly | 0.999 | 10240 | 2152 | 64 | 8 ms (0.7) | geschat | way/286623932 | 0037100000015324 |
| Bedrijfshal Veendam 7 | Veendam | industrie/fabriek | 8.8 m (3dbag) | 166 x 100.4 m, ortho | 0.993 | 12416 | 2528 | 72 | 10 ms (1.4) | geschat | way/281044730 | 0047100000268547 |
| Bedrijfshal Delfzijl 4 | Delfzijl | industrie/fabriek | 14.1 m (3dbag) | 147.1 x 69.2 m, ortho | 0.990 | 9060 | 1140 | 24 | 9 ms (1.2) | geschat | way/278874987 | 0010100000014091 |
| Bedrijfshal Winschoten 2 | Winschoten | industrie/fabriek | 8.2 m (3dbag) | 131.9 x 120.9 m, ortho | 0.998 | 10844 | 1688 | 56 | 9 ms (1.5) | geschat | way/195398155 | 1895100000007189 |
| Woonflat Zuidhorn 1 | Zuidhorn | flat/strook | 10.5 m (3dbag) | 134.4 x 91.7 m, poly | 0.994 | 47388 | 4632 | 72 | 46 ms (4.2) | geschat | way/278928279 | 0056100000012290 |
| Kantoorgebouw Ter Apel 2 | Ter Apel | kantoor/kantoor | 18.1 m (3dbag) | 120.5 x 58.4 m, poly | 0.996 | 41124 | 3228 | 72 | 47 ms (3.3) | geschat | way/286792032 | 0048100000003804 |
| Woonflat Leek 1 | Leek | flat/strook | 10.8 m (3dbag) | 114.8 x 77.9 m, poly | 0.991 | 29496 | 2900 | 40 | 26 ms (2.1) | geschat | way/278662696 | 0022100000000383 |
| Bedrijfshal Appingedam 1 | Appingedam | industrie/fabriek | 8.2 m (3dbag) | 172.1 x 68.4 m, ortho | 0.998 | 12640 | 2260 | 72 | 34 ms (3.1) | geschat | way/279344454 | 0003100000118472 |
| Kantoorgebouw Ter Apel 3 | Ter Apel | kantoor/kantoor | 16.5 m (3dbag) | 87.7 x 86.3 m, poly | 0.992 | 41308 | 3256 | 72 | 42 ms (5.4) | geschat | way/286792005 | 0048100000000534 |
| Bedrijfshal Leek 2 | Leek | industrie/fabriek | 7.7 m (3dbag) | 127.5 x 119.1 m, poly | 0.995 | 12324 | 2484 | 72 | 13 ms (1.3) | geschat | way/278682291 | 0022100000004000 |
| Woonflat Ter Apel 1 | Ter Apel | flat/strook | 22.7 m (3dbag) | 83.2 x 45.6 m, poly | 0.994 | 41816 | 3004 | 56 | 39 ms (4.3) | geschat | way/286791840 | 0048100000002977 |
| Woonflat Ter Apel 2 | Ter Apel | flat/strook | 22.1 m (3dbag) | 80.3 x 61.2 m, poly | 0.993 | 57384 | 3692 | 64 | 65 ms (5.1) | geschat | way/286795091 | 0048100000013280 |
| Woonflat Leek 2 | Leek | flat/strook | 9.2 m (3dbag) | 101.4 x 89.2 m, poly | 0.995 | 32700 | 3500 | 64 | 34 ms (7.9) | straatbeeld | way/278640492 | 0022100000011622 |
| Woonflat Haren 1 | Haren | flat/strook | 16.4 m (3dbag) | 126.9 x 51.3 m, poly | 0.992 | 42896 | 3400 | 56 | 40 ms (3.1) | geschat | way/276708701 | 0017100000004922 |
| Woonflat Noordbroek 1 | Noordbroek | flat/strook | 8.5 m (3dbag) | 137.3 x 91.2 m, poly | 0.987 | 27764 | 3676 | 72 | 63 ms (3.2) | geschat | way/272615890 | 1987100000002864 |
| Bedrijfshal Winschoten 3 | Winschoten | industrie/fabriek | 7.3 m (3dbag) | 147.3 x 89.9 m, poly | 0.998 | 9988 | 1324 | 64 | 9 ms (1.2) | geschat | way/195197197 | 1895100000010285 |
| Bedrijfshal Sappemeer 2 | Sappemeer | industrie/fabriek | 10.4 m (3dbag) | 201.9 x 50.1 m, poly | 0.998 | 13372 | 2748 | 72 | 58 ms (1.2) | geschat | way/295910883 | 0018100000093836 |
| Kantoorgebouw Ter Apel 4 | Ter Apel | kantoor/kantoor | 18.1 m (3dbag) | 80.8 x 71.2 m, poly | 0.996 | 28424 | 2132 | 64 | 19 ms (2.2) | geschat | way/286791043 | 0048100000011138 |
| Bedrijfshal Musselkanaal 5 | Musselkanaal | industrie/fabriek | 14.6 m (3dbag) | 90.6 x 78.2 m, poly | 0.998 | 8448 | 1800 | 72 | 6 ms (0.6) | geschat | way/286677483 | 0037100000017645 |
| Bedrijfshal Zuidhorn 1 | Zuidhorn | industrie/fabriek | 8.8 m (3dbag) | 128.9 x 91.1 m, ortho | 0.986 | 10468 | 1732 | 56 | 8 ms (0.9) | geschat | way/278912801 | 0056100000001573 |
| Woonflat Delfzijl 1 | Delfzijl | flat/strook | 9.8 m (3dbag) | 145.5 x 53.5 m, poly | 0.999 | 34264 | 2444 | 72 | 49 ms (4.3) | geschat | way/278854365 | 0010100000018942 |
| Bedrijfshal Hoogezand 3 | Hoogezand | industrie/fabriek | 8.5 m (3dbag) | 150.9 x 75.7 m, poly | 1.000 | 9604 | 1384 | 56 | 13 ms (0.9) | geschat | way/295865910 | 0018100000005870 |
| Bedrijfshal Leek 3 | Leek | industrie/fabriek | 8 m (3dbag) | 158.2 x 75.5 m, poly | 0.998 | 10780 | 2404 | 72 | 11 ms (1.8) | geschat | way/278681189 | 0022100000009909 |
| Bedrijfshal Winschoten 4 | Winschoten | industrie/fabriek | 7.8 m (3dbag) | 133 x 89.7 m, poly | 0.995 | 9392 | 1232 | 40 | 12 ms (1.4) | geschat | way/195376492 | 1895100000002830 |
| Bedrijfshal Delfzijl 5 | Delfzijl | industrie/fabriek | 13.6 m (3dbag) | 84.6 x 80.6 m, ortho | 1.000 | 6804 | 804 | 24 | 31 ms (1.5) | geschat | way/278874993 | 0010100000009118 |
| Bedrijfshal Uithuizen 1 | Uithuizen | industrie/fabriek | 8.4 m (3dbag) | 124.7 x 87.2 m, ortho | 0.992 | 11720 | 2516 | 72 | 8 ms (1.1) | geschat | way/278289648 | 1651100000015193 |
| Bedrijfshal Delfzijl 6 | Delfzijl | industrie/fabriek | 10 m (3dbag) | 100.3 x 90.5 m, ortho | 1.000 | 8872 | 1192 | 56 | 7 ms (0.7) | geschat | way/278904558 | 0010100000019184 |
| Bedrijfshal Sappemeer 3 | Sappemeer | industrie/fabriek | 7.4 m (3dbag) | 123.1 x 70.1 m, ortho | 0.996 | 7964 | 1484 | 64 | 11 ms (0.9) | geschat | way/295920296 | 0018100000098388 |
| Bedrijfshal Stadskanaal 3 | Stadskanaal | industrie/fabriek | 13.7 m (3dbag) | 134.8 x 48.5 m, ortho | 0.997 | 8092 | 1300 | 56 | 6 ms (1.0) | geschat | way/281206415 | 1681100000017969 |
| Sportcentrum Haren 1 | Haren | sport/sporthal | 11.5 m (3dbag) | 122.5 x 48.5 m, poly | 0.998 | 10652 | 1752 | 72 | 11 ms (1.2) | geschat | way/276688239 | 0017100000005283 |
| Kantoorgebouw Musselkanaal 1 | Musselkanaal | kantoor/kantoor | 18.8 m (3dbag) | 101 x 45.7 m, ortho | 0.995 | 32924 | 2372 | 64 | 46 ms (4.9) | geschat | way/286779072 | 0048100000003867 |
| Bedrijfshal Leek 4 | Leek | industrie/fabriek | 9 m (3dbag) | 116.1 x 81.8 m, poly | 0.998 | 11008 | 2404 | 72 | 10 ms (1.5) | geschat | way/278629659 | 0022100000005238 |
| Bedrijfshal Hoogezand 4 | Hoogezand | industrie/fabriek | 8.3 m (3dbag) | 101.5 x 100.3 m, ortho | 0.998 | 8436 | 1008 | 24 | 14 ms (1.2) | geschat | way/279567026 | 0040100000012849 |
| Bedrijfshal Winschoten 5 | Winschoten | industrie/fabriek | 12.8 m (3dbag) | 123.8 x 52.9 m, ortho | 1.000 | 7448 | 1100 | 40 | 6 ms (0.9) | geschat | way/195376440 | 1895100000006422 |
| Woonflat Winschoten 1 | Winschoten | flat/strook | 11.9 m (3dbag) | 97.9 x 71.1 m, poly | 0.996 | 38508 | 2828 | 72 | 31 ms (3.0) | geschat | way/184359272 | 1895100000008653 |
| Woonflat Hoogezand 1 | Hoogezand | flat/strook | 10 m (3dbag) | 121.9 x 67.9 m, poly | 0.981 | 39948 | 3780 | 56 | 52 ms (3.1) | geschat | way/295909124 | 0018100000006924 |
| Bedrijfshal Winschoten 6 | Winschoten | industrie/fabriek | 11.3 m (3dbag) | 93.3 x 76.5 m, ortho | 0.995 | 7268 | 1328 | 64 | 7 ms (1.0) | geschat | way/195376484 | 1895100000002355 |
| Woonflat Haren 2 | Haren | flat/strook | 11.6 m (3dbag) | 92.4 x 73.1 m, poly | 0.999 | 34192 | 2532 | 72 | 39 ms (3.8) | geschat | way/276713008 | 0017100000005236 |
| Woonflat Sappemeer 1 | Sappemeer | flat/strook | 9.5 m (3dbag) | 100.9 x 80 m, poly | 0.987 | 38824 | 2908 | 72 | 46 ms (4.3) | geschat | way/295910210 | 0018100000069094 |
| Woonflat Zoutkamp 1 | Zoutkamp | flat/strook | 8.2 m (3dbag) | 107 x 66.8 m, poly | 0.984 | 21640 | 2724 | 56 | 22 ms (5.2) | geschat | way/272893945 | 1663100000007972 |
| School Haren 1 | Haren | school/school | 8.4 m (3dbag) | 86.2 x 80.8 m, poly | 0.988 | 18576 | 3388 | 64 | 112 ms (1.3) | geschat | way/276688155 | 0017100000004845 |
| Bedrijfshal Appingedam 2 | Appingedam | industrie/fabriek | 7.3 m (3dbag) | 108 x 87.5 m, ortho | 0.999 | 9364 | 1624 | 56 | 8 ms (0.8) | geschat | way/279312323 | 0003100000118470 |
| Woonflat Veendam 1 | Veendam | flat/strook | 9.7 m (3dbag) | 164.8 x 89.8 m, poly | 0.988 | 46156 | 5020 | 56 | 40 ms (2.8) | geschat | way/281078310 | 0047100000269053 |
| Bedrijfshal Veendam 8 | Veendam | industrie/fabriek | 10.5 m (3dbag) | 132.6 x 86.1 m, poly | 0.997 | 11948 | 1988 | 72 | 26 ms (1.7) | geschat | way/280428040 | 0047100000279335 |
| Woonflat Veendam 2 | Veendam | flat/strook | 13.4 m (3dbag) | 126.8 x 52.2 m, poly | 0.983 | 36184 | 2992 | 56 | 31 ms (4.5) | straatbeeld | way/281084785 | 0047100000271672 |
| Zorgcentrum Winschoten 1 | Winschoten | zorg/ziekenhuis | 7.7 m (3dbag) | 136.6 x 68 m, poly | 0.991 | 27040 | 3952 | 56 | 18 ms (1.3) | geschat | way/193923766 | 1895100000005755 |
| Bedrijfshal Veendam 9 | Veendam | industrie/fabriek | 9.1 m (3dbag) | 128.1 x 76.7 m, poly | 0.994 | 12884 | 2696 | 72 | 8 ms (0.9) | geschat | way/280317267 | 0047100000270125 |
| Winkelcentrum Veendam 1 | Veendam | winkel/winkelcentrum | 7 m (3dbag) | 134.1 x 81.7 m, poly | 0.999 | 8780 | 1660 | 64 | 6 ms (0.6) | geschat | way/280312600 | 0047100000277266 |
| Bedrijfshal Veendam 10 | Veendam | industrie/fabriek | 7.1 m (3dbag) | 119.9 x 84.5 m, poly | 0.996 | 8668 | 1564 | 72 | 7 ms (0.9) | geschat | way/280311075 | 0047100000275729 |
| Woonflat Delfzijl 3 | Delfzijl | flat/strook | 10.7 m (3dbag) | 110.6 x 52.2 m, poly | 0.998 | 28104 | 2516 | 64 | 24 ms (3.0) | straatbeeld | way/278939450 | 0010100000014400 |
| Bedrijfshal Delfzijl 7 | Delfzijl | industrie/fabriek | 13.1 m (3dbag) | 80.4 x 75.4 m, ortho | 1.000 | 6348 | 792 | 24 | 4 ms (0.5) | geschat | way/278903302 | 0010100000011095 |
| Bedrijfshal Veendam 12 | Veendam | industrie/fabriek | 10.9 m (3dbag) | 90.5 x 75.5 m, poly | 1.000 | 6792 | 852 | 24 | 5 ms (0.7) | geschat | way/281044893 | 0047100000265089 |
| Bedrijfshal Nieuweschans 1 | Nieuweschans | industrie/fabriek | 7.2 m (3dbag) | 122.4 x 75.5 m, ortho | 0.997 | 8288 | 1160 | 40 | 12 ms (1.0) | geschat | way/186581179 | 1895100000027561 |
| Woonflat Appingedam 1 | Appingedam | flat/strook | 14.8 m (3dbag) | 80.4 x 62.1 m, ortho | 0.982 | 35680 | 2424 | 48 | 29 ms (4.2) | geschat | way/279344433 | 0003100000118023 |
| Bedrijfshal Winschoten 7 | Winschoten | industrie/fabriek | 10.3 m (3dbag) | 99.9 x 71.6 m, poly | 1.000 | 7764 | 1632 | 56 | 7 ms (0.9) | geschat | way/195939014 | 1895100000005031 |
| Woonflat Hoogezand 6 | Hoogezand | flat/strook | 15.5 m (3dbag) | 133.3 x 35.6 m, poly | 0.998 | 39704 | 2956 | 72 | 40 ms (3.9) | geschat | way/295744123 | 0018100000046872 |
| Bedrijfshal Leek 5 | Leek | industrie/fabriek | 7.8 m (3dbag) | 107.6 x 85.2 m, poly | 0.997 | 7592 | 1580 | 64 | 5 ms (0.3) | geschat | way/278681088 | 0022100000005805 |
| Woonflat Veendam 3 | Veendam | flat/strook | 12.6 m (3dbag) | 90.1 x 49.3 m, poly | 0.999 | 31808 | 2476 | 56 | 26 ms (3.2) | geschat | way/280312451 | 0047100000274162 |
| Bedrijfshal Marum 3 | Marum | industrie/fabriek | 10.3 m (3dbag) | 88.4 x 79.7 m, poly | 0.997 | 6764 | 1172 | 56 | 5 ms (0.8) | geschat | way/279039623 | 0025100000004464 |
| Bedrijfshal Scheemda 2 | Scheemda | industrie/fabriek | 7.5 m (3dbag) | 119.5 x 75 m, ortho | 1.000 | 7884 | 972 | 24 | 6 ms (0.9) | geschat | way/191464920 | 1895100000019493 |
| Bedrijfshal Veendam 13 | Veendam | industrie/fabriek | 9.6 m (3dbag) | 94.6 x 77.5 m, poly | 0.998 | 7872 | 1608 | 72 | 4 ms (0.5) | geschat | way/281044699 | 0047100000277277 |
| School Ter Apel 1 | Ter Apel | school/school | 18.2 m (3dbag) | 71.5 x 53 m, poly | 1.000 | 27616 | 2748 | 64 | 25 ms (4.6) | geschat | way/864949972 | 1950100000100169 |
| Woonflat Ten Boer 1 | Ten Boer | flat/strook | 13.2 m (3dbag) | 102.2 x 50.3 m, poly | 0.968 | 38032 | 2696 | 72 | 35 ms (3.1) | geschat | way/270330994 | 0009100007678269 |
| Woonflat Ter Apel 3 | Ter Apel | flat/strook | 15.6 m (3dbag) | 92.2 x 47.1 m, poly | 0.986 | 41072 | 3636 | 64 | 42 ms (3.0) | straatbeeld | way/286794403 | 0048100000003151 |
| Winkelcentrum Winschoten 1 | Winschoten | winkel/winkelcentrum | 12.3 m (3dbag) | 90.6 x 60.4 m, poly | 0.999 | 16916 | 1656 | 72 | 36 ms (2.0) | geschat | way/907324881 | 1895100000033725 |
| Bedrijfshal Hoogkerk 2 | Hoogkerk | industrie/fabriek | 7.4 m (3dbag) | 168.3 x 49.8 m, poly | 0.994 | 10336 | 2104 | 72 | 7 ms (1.5) | geschat | way/268584184 | 0014100010918177 |
| Woonflat Hoogezand 7 | Hoogezand | flat/strook | 12.7 m (3dbag) | 81.3 x 64.8 m, ortho | 0.991 | 30056 | 2632 | 56 | 22 ms (2.7) | straatbeeld | way/295744147 | 0018100000029922 |
| Woonflat Bedum 1 | Bedum | flat/strook | 8.9 m (3dbag) | 76.2 x 74.9 m, poly | 0.997 | 28184 | 2060 | 64 | 27 ms (2.8) | geschat | way/270479632 | 0005100000006086 |
| Sportcentrum Leek 1 | Leek | sport/sporthal | 8 m (3dbag) | 124.2 x 66.4 m, poly | 0.994 | 8508 | 1332 | 56 | 52 ms (0.9) | geschat | way/278681140 | 0022100000000160 |
| Woonflat Stadskanaal 3 | Stadskanaal | flat/strook | 18.1 m (3dbag) | 64.9 x 56.1 m, poly | 0.978 | 40264 | 2868 | 72 | 50 ms (7.6) | geschat | way/286573686 | 0037100000004377 |
| Bedrijfshal Marum 4 | Marum | industrie/fabriek | 10.4 m (3dbag) | 112.2 x 56.4 m, poly | 0.992 | 9820 | 2504 | 48 | 10 ms (1.5) | geschat | way/279034557 | 0025100000006414 |
| School Haren 2 | Haren | school/school | 18 m (3dbag) | 81 x 45 m, ortho | 1.000 | 25696 | 1596 | 24 | 55 ms (5.4) | geschat | way/411775246 | 0017100000014524 |
| Kantoorgebouw Ter Apel 5 | Ter Apel | kantoor/kantoor | 17.9 m (3dbag) | 75.6 x 48.3 m, poly | 0.989 | 26200 | 1756 | 56 | 31 ms (3.4) | geschat | way/286790457 | 0048100000000538 |
| School Ter Apel 2 | Ter Apel | school/school | 14.7 m (3dbag) | 83.9 x 52.9 m, poly | 0.995 | 21440 | 2332 | 64 | 33 ms (5.5) | geschat | way/864949973 | 1950100000100168 |
| Winkelcentrum Stadskanaal 1 | Stadskanaal | winkel/winkelcentrum | 15.2 m (3dbag) | 163.8 x 26.1 m, poly | 0.967 | 25548 | 3164 | 40 | 47 ms (2.1) | straatbeeld | way/286570409 | 0037100000014340 |
| Bedrijfshal Wildervank 1 | Wildervank | industrie/fabriek | 8.9 m (3dbag) | 141.7 x 51.4 m, ortho | 1.000 | 8212 | 916 | 24 | 9 ms (1.4) | geschat | way/280316199 | 0047100000279532 |
| Sportcentrum Leek 2 | Leek | sport/sporthal | 13.1 m (3dbag) | 70.7 x 69.7 m, poly | 0.999 | 7052 | 1256 | 40 | 6 ms (0.8) | geschat | way/278683444 | 0022100000003005 |
| Woonflat Delfzijl 4 | Delfzijl | flat/strook | 13.3 m (3dbag) | 145.9 x 33.1 m, poly | 0.993 | 40912 | 2952 | 64 | 38 ms (5.5) | straatbeeld | way/278939409 | 0010100000018975 |
| Winkelcentrum Stadskanaal 2 | Stadskanaal | winkel/winkelcentrum | 18.7 m (3dbag) | 71.3 x 47.9 m, poly | 0.991 | 17396 | 1800 | 72 | 12 ms (2.1) | geschat | way/286573097 | 0037100000017209 |
| Bedrijfshal Muntendam 1 | Muntendam | industrie/fabriek | 9 m (3dbag) | 127.7 x 55.2 m, poly | 0.997 | 8096 | 1328 | 64 | 7 ms (1.0) | geschat | way/497341696 | 1987100000011646 |
| Winkelcentrum Winsum 1 | Winsum | winkel/winkelcentrum | 7.5 m (3dbag) | 130 x 60.8 m, ortho | 0.996 | 7648 | 1244 | 40 | 8 ms (2.0) | geschat | way/271235789 | 0053100000007404 |
| Winkelcentrum Leek 1 | Leek | winkel/winkelcentrum | 9.7 m (3dbag) | 108.1 x 60.2 m, poly | 1.000 | 13128 | 1928 | 64 | 9 ms (0.9) | geschat | way/278639020 | 0022100000010585 |
| Bedrijfshal Scheemda 3 | Scheemda | industrie/fabriek | 7.3 m (3dbag) | 105.4 x 74.6 m, poly | 0.996 | 8556 | 1800 | 72 | 7 ms (1.0) | geschat | way/191464928 | 1895100000014625 |
| Woonflat Hoogezand 8 | Hoogezand | flat/strook | 21.1 m (3dbag) | 76.2 x 38.9 m, poly | 0.967 | 43376 | 3292 | 64 | 41 ms (4.2) | geschat | way/295914357 | 0018100000127498 |
| Woonflat Hoogezand 9 | Hoogezand | flat/strook | 15.5 m (3dbag) | 130.9 x 30.8 m, ortho | 0.995 | 39736 | 2976 | 48 | 31 ms (4.2) | straatbeeld | way/295744149 | 0018100000098982 |
| Woonflat Uithuizen 1 | Uithuizen | flat/strook | 13.6 m (3dbag) | 101.7 x 34.6 m, poly | 0.989 | 30968 | 2836 | 56 | 29 ms (2.3) | straatbeeld | way/278289628 | 1651100000013937 |
| Bedrijfshal Delfzijl 8 | Delfzijl | industrie/fabriek | 8.9 m (3dbag) | 84.5 x 82.4 m, ortho | 1.000 | 6852 | 804 | 24 | 9 ms (1.5) | geschat | way/278902378 | 0010100000024121 |
| Woonflat Ten Boer 2 | Ten Boer | flat/strook | 13.3 m (3dbag) | 75.9 x 61.2 m, poly | 0.992 | 30276 | 2188 | 64 | 22 ms (3.5) | geschat | way/270330917 | 0009100007677483 |
| Woonflat Musselkanaal 2 | Musselkanaal | flat/strook | 23.1 m (3dbag) | 76.5 x 34.8 m, poly | 0.982 | 42748 | 2380 | 64 | 32 ms (4.3) | geschat | way/286679039 | 0037100000017599 |
| Winkelcentrum Musselkanaal 1 | Musselkanaal | winkel/winkelcentrum | 16 m (3dbag) | 82.2 x 46.4 m, poly | 1.000 | 19956 | 2028 | 72 | 20 ms (2.2) | geschat | way/286679538 | 0037100000017629 |
| Kantoorgebouw Hoogezand 2 | Hoogezand | kantoor/kantoor | 9.5 m (3dbag) | 80 x 79.7 m, ortho | 0.999 | 20160 | 1656 | 72 | 24 ms (1.5) | geschat | way/295865750 | 0018100000074756 |
| Woonflat Winschoten 2 | Winschoten | flat/strook | 12.3 m (3dbag) | 86.5 x 56.8 m, poly | 0.968 | 31484 | 2776 | 72 | 31 ms (5.9) | geschat | way/194664731 | 1895100000001976 |
| Bedrijfshal Wildervank 2 | Wildervank | industrie/fabriek | 8.6 m (3dbag) | 87.3 x 80.4 m, poly | 0.999 | 6720 | 1128 | 72 | 5 ms (0.5) | geschat | way/280311436 | 0047100000278493 |
| Woonflat Ter Apel 4 | Ter Apel | flat/strook | 24.2 m (3dbag) | 107.7 x 23.1 m, poly | 0.997 | 49912 | 3216 | 56 | 46 ms (5.0) | geschat | way/286791331 | 0048100000005600 |
| Woonflat Stadskanaal 4 | Stadskanaal | flat/strook | 24.4 m (3dbag) | 71.4 x 34.2 m, poly | 0.996 | 45556 | 2460 | 64 | 47 ms (2.6) | straatbeeld | way/286570457 | 0037100000002358 |
| Bedrijfshal Oldehove 1 | Oldehove | industrie/fabriek | 7.5 m (3dbag) | 101.4 x 72 m, poly | 0.996 | 8388 | 2004 | 64 | 9 ms (0.5) | geschat | way/278878777 | 0056100000002303 |
| Bedrijfshal Marum 5 | Marum | industrie/fabriek | 8.1 m (3dbag) | 119.4 x 60 m, ortho | 0.994 | 7708 | 1168 | 56 | 9 ms (1.1) | geschat | way/279043788 | 0025100000004244 |
| Winkelcentrum Stadskanaal 3 | Stadskanaal | winkel/winkelcentrum | 11.2 m (3dbag) | 101.5 x 51 m, poly | 1.000 | 17808 | 1836 | 72 | 18 ms (2.2) | straatbeeld | way/286622175 | 0037100000017289 |
| Winkelcentrum Stadskanaal 4 | Stadskanaal | winkel/winkelcentrum | 10.5 m (3dbag) | 81.8 x 67.2 m, poly | 0.996 | 11252 | 1680 | 72 | 12 ms (1.2) | geschat | way/286570359 | 0037100000015579 |
| Bedrijfshal Hoogezand 5 | Hoogezand | industrie/fabriek | 7.6 m (3dbag) | 108 x 66.1 m, poly | 0.997 | 8156 | 1628 | 64 | 36 ms (1.5) | geschat | way/279565397 | 0040100000009552 |
| Winkelcentrum Ter Apel 1 | Ter Apel | winkel/winkelcentrum | 18 m (3dbag) | 105.6 x 30 m, ortho | 0.976 | 23092 | 2624 | 72 | 15 ms (2.2) | geschat | way/286794487 | 0048100000003108 |
| Winkelcentrum Musselkanaal 2 | Musselkanaal | winkel/winkelcentrum | 14.3 m (3dbag) | 68 x 57.2 m, poly | 0.987 | 20124 | 2428 | 64 | 68 ms (1.8) | geschat | way/286680310 | 0037100000016242 |
| Bedrijfshal Hoogezand 6 | Hoogezand | industrie/fabriek | 7.3 m (3dbag) | 129.3 x 53.6 m, poly | 1.000 | 7640 | 1160 | 40 | 8 ms (1.2) | geschat | way/279566649 | 0040100000000657 |
| Woonflat Ter Apel 5 | Ter Apel | flat/strook | 18.2 m (3dbag) | 71.8 x 42.4 m, poly | 0.997 | 38552 | 2884 | 56 | 28 ms (3.9) | straatbeeld | way/286791974 | 0048100000003550 |
| Winkelcentrum Stadskanaal 5 | Stadskanaal | winkel/winkelcentrum | 14.3 m (3dbag) | 80.5 x 47.3 m, poly | 1.000 | 14816 | 1800 | 40 | 10 ms (1.5) | geschat | way/286570389 | 0037100000017260 |
| Bedrijfshal Hoogkerk 3 | Hoogkerk | industrie/fabriek | 8.7 m (3dbag) | 199.6 x 31.1 m, ortho | 1.000 | 10044 | 1332 | 24 | 25 ms (1.2) | geschat | way/268584158 | 0014100010912336 |
| Bedrijfshal Delfzijl 9 | Delfzijl | industrie/fabriek | 7.2 m (3dbag) | 130.3 x 50.9 m, poly | 0.997 | 8676 | 1796 | 72 | 6 ms (0.8) | geschat | way/278902182 | 0010100000010912 |
| Hotel Muntendam 1 | Muntendam | hotel/hotel | 7.7 m (3dbag) | 104 x 63.6 m, ortho | 0.999 | 14880 | 1664 | 40 | 13 ms (1.8) | straatbeeld | way/272606542 | 1987100000002494 |
| School Leek 3 | Leek | school/school | 7.2 m (3dbag) | 122.7 x 53.6 m, poly | 0.997 | 15496 | 2604 | 64 | 11 ms (1.6) | geschat | way/278662737 | 0022100000002853 |
| School Zuidhorn 1 | Zuidhorn | school/school | 14 m (3dbag) | 61.4 x 61.1 m, poly | 0.986 | 17888 | 2164 | 72 | 154 ms (1.4) | geschat | way/456103507 | 0056100000013983 |
| Woonflat Musselkanaal 3 | Musselkanaal | flat/strook | 21.4 m (3dbag) | 51.7 x 47.3 m, poly | 0.971 | 43116 | 2724 | 64 | 37 ms (3.7) | geschat | way/286679087 | 0037100000016752 |
| Kantoorgebouw Ter Apel 6 | Ter Apel | kantoor/kantoor | 16.5 m (3dbag) | 67.3 x 46.5 m, poly | 0.998 | 25920 | 2148 | 72 | 21 ms (2.7) | geschat | way/286791531 | 0048100000000537 |
| Woonflat Haren 4 | Haren | flat/strook | 7.4 m (3dbag) | 90.3 x 70.5 m, poly | 0.992 | 17408 | 2452 | 64 | 25 ms (1.7) | geschat | way/276708705 | 0017100000005114 |
| Bedrijfshal Hoogezand 7 | Hoogezand | industrie/fabriek | 8.3 m (3dbag) | 88.5 x 69.1 m, poly | 1.000 | 7124 | 1700 | 64 | 13 ms (0.4) | geschat | way/295865925 | 0018100000045927 |
| Woonflat Hoogezand 10 | Hoogezand | flat/strook | 15.2 m (3dbag) | 82.4 x 40 m, poly | 0.971 | 26896 | 2280 | 72 | 68 ms (1.7) | geschat | way/295747644 | 0018100000101368 |
| Woonflat Stadskanaal 5 | Stadskanaal | flat/strook | 14.5 m (3dbag) | 71.5 x 48.2 m, ortho | 0.997 | 29156 | 1780 | 56 | 30 ms (3.6) | geschat | way/286570435 | 0037100000017119 |
| Woonflat Hoogezand 11 | Hoogezand | flat/strook | 15.2 m (3dbag) | 82.4 x 39.8 m, poly | 0.964 | 26612 | 2152 | 72 | 30 ms (2.8) | geschat | way/295747641 | 0018100000045023 |
| Winkelcentrum Stadskanaal 6 | Stadskanaal | winkel/winkelcentrum | 12.1 m (3dbag) | 84.4 x 48.4 m, ortho | 1.000 | 15484 | 1676 | 64 | 12 ms (1.1) | geschat | way/286622440 | 0037100000014307 |
| Kantoorgebouw Leek 1 | Leek | kantoor/kantoor | 10.5 m (3dbag) | 107.7 x 43.6 m, poly | 0.999 | 18700 | 1552 | 56 | 9 ms (1.3) | geschat | way/498299453 | 0022100000013810 |
| Huis met hangende keuken Appingedam 1 | Appingedam | cultuur/keuken | 10.5 m (3dbag) | 17.2 x 15.7 m, poly | 0.978 | 4576 | 832 | 56 | 3 ms (0.7) | straatbeeld | way/279343448 | 0003100000121185 |
| Huis met hangende keuken Appingedam 2 | Appingedam | cultuur/keuken | 9 m (3dbag) | 19 x 8.2 m, poly | 0.997 | 3872 | 512 | 24 | 4 ms (0.8) | geschat | way/279348953 | 0003100000121186 |
| Huis met hangende keuken Appingedam 3 | Appingedam | cultuur/keuken | 7.6 m (3dbag) | 19.9 x 6.9 m, poly | 0.977 | 3872 | 512 | 24 | 2 ms (0.8) | straatbeeld | way/279351105 | 0003100000121187 |
| Huis met hangende keuken Appingedam 4 | Appingedam | cultuur/keuken | 8.9 m (3dbag) | 13.6 x 11.3 m, poly | 1.000 | 3472 | 592 | 40 | 2 ms (0.5) | geschat | way/279350509 | 0003100000117663 |
| Huis met hangende keuken Appingedam 5 | Appingedam | cultuur/keuken | 6.6 m (3dbag) | 15.2 x 6.7 m, ortho | 0.981 | 2140 | 568 | 40 | 2 ms (0.5) | geschat | way/279342706 | 0003100000122696 |
| Gemeentehuis Zoutkamp | Zoutkamp | raadhuis/kantoor | 8.8 m (3dbag) | 16.6 x 13.6 m, ortho | 0.988 | 3680 | 968 | 32 | 2 ms (0.3) | geschat | way/272879489 | 1663100000010655 |

Geschat (niet uit beelden of data): de kleur en het ritme van de ramen bij alle gebouwen met bron "geschat", de plek van schoorstenen, silo's en torens, alles op het dak, en de indeling van de begane grond. Echt (uit data): omtrek, plek, hoogte (OSM of 3D BAG `h50`).

## Straatbeeld (Mapillary, CC BY-SA 4.0)

Van een deel van de gebouwen zijn beelden bekeken (kleine zoekvakken rond het gebouw, hooguit enkele tientallen aanvragen per gebouw, kijkrichting naar de gevel). **Er staan geen beelden in git, docs of galerij**: alleen wat erop te zien was, als data in `herosteden_look.js` (materiaal, kleurcodes, ritme, balkons, zonneschermen, entree, kolommen, tent, dak). De beeld-id's staan in een logboek buiten git (`data/cache/mapillary-hero/bronnen.log`); beelden gaan in `data/cache/mapillary-hero/`. Gezichten en kentekens zijn door Mapillary vervaagd en staan nergens in de data; bedrijfsnamen en logo's op de gebouwen zijn niet overgenomen (alle bordjes zijn blanco vlakken in kleur). Bronvermelding: afbeeldingen van Mapillary-bijdragers, CC BY-SA 4.0. Het token komt alleen uit `mapillary_token.mjs` van de tak v077-d-mapillary (niet gemerged; de twee hulpbestanden staan als kopie in `data/cache/mapillary-hero/lib/`, buiten git) en gaat alleen als `access_token` naar graph.mapillary.com. De zoekopdracht is `scripts/hero_steden/mapillary_zoek.mjs`.

## Daken (3D BAG LoD 2.2, per pand samengevat)

Bron: `data/world/3dbag_dak.json.gz` (`fetch_3dbag_dak.py`, 3D BAG CC BY 4.0): per pand de dakvorm (plat, zadel, schild, mansarde, lessenaar), goot, nok, nokrichting, helling, aantal noken en het platte aandeel van het dakoppervlak. De dakvlakken zelf (geometrie per vlak) staan niet in dat bestand en zijn niet lokaal opgehaald (geen download gedaan); de test toetst dus vorm, hoogtes en aandeel, niet vlak voor vlak. Van de 229 gebouwen heeft 3D BAG er 21 een hellend dak (de rest is plat); die krijgen `herosteden_roof.js`: het dakplan (vleugels uit `roofwings.js` van `v077-g-realisme` (een identieke kopie), of een rastersnede voor een te ingewikkelde omtrek) wordt bij het maken van de data uitgerekend (`planRoof`) en in `herosteden_data.js` bewaard; het spel bouwt er alleen gesloten massieven van. Een brede vleugel krijgt meerdere noken naast elkaar met de gemeten helling (een shedhal heeft een rij zadels, geen één dak). Een dakrecord waarvan de goot ver onder de mediane dakhoogte ligt (een laag deel naast een hoge toren op dezelfde voetafdruk) telt niet als dak van het gebouw (zelfde regel als `buildingheights.js`). Toets (`hero_steden_test.mjs`): goot en nok binnen 1 m van 3D BAG, de vorm, de helling (klasse binnen 12 graden, of de gemeten hoogte), het hellende dakoppervlak haalt 90% van het gemeten deel, het dakplan dekt de omtrek (binnen 20%). De hoogte van een gebouw met een hellend dak is de nok van 3D BAG.

## Plaatsing op een gebouwde tegelwereld

`node scripts/hero_steden/plaatsing.mjs --world=<wereldmap>` (alleen lezen; `GAME_WORLD`, `desktop/build/game/world`) leest de gebouwen uit de echte tegels en koppelt elk model. Gemeten op de wereld van `integratie-0.74`: **elk model koppelt aan precies één tegelgebouw** (zwaartepunt binnen 9 m en oppervlak binnen 30%; de afwijking is 0,01 m: de tegelbouw verschuift deze gebouwen niet en laat hun omtrek intact), en het tegelgebouw draagt zijn OSM-id (`b.osm`). De koppeling in het spel gaat daarom op **OSM-id** (met het midden van de grenzen en het oppervlak als terugval). Eén model viel af omdat de tegels er geen gebouw voor hebben (de werkplaats bij Haren). Andere tegelgebouwen binnen een hero-voetafdruk (een garage, een duplicaat, een deel van hetzelfde pand; 14 stuks) staan als `covers` in de data en worden niet getekend (`isHeroCovered`, `models3d_buildings.js`), zodat ze niet met het heromodel vechten; een tegelgebouw dat een hero is wordt zelf al vervangen. De z-fight met het tegelgebouw is dus afwezig; wat in Delfzijl als duplicaat opviel was een rommelig 45-graden-gebouw (geschrapt).

## Entrees

De OSM-extracten in de repo bevatten geen entrance-knopen (0 van 22.000 getagde knopen in 30 tegels) en BAG-adrespunten zijn niet lokaal aanwezig. De ingang staat daarom op **de zijde naar de dichtstbijzijnde straat** (`voorkant.json`, uit de wegen van de tegelwereld door `plaatsing.mjs`; een lange wand telt iets zwaarder). Waar een gebouw zijn eigen regel heeft (`frontEdge`) wint die.

## Straatbeeld: dekking

Mapillary-dekking per gebouw (`node scripts/hero_steden/mapillary_blad.mjs alles --tel`, alleen tellen): van 220 gebouwen die in de telling zaten hebben er 68 minstens 2 bruikbare beelden (kijkrichting naar het gebouw, 15 tot 85 m), 43 beelden van minstens 2 zijden, **140 geen enkel beeld**. Het uiterlijk is voor 37 gebouwen uit beelden afgeleid (kolom "Bron uiterlijk"); de meeste beelden zijn dashcambeelden langs de weg waarop het gebouw ver weg of schuin staat. Meer dan dit is met deze bron niet te onderbouwen: de rest blijft `geschat`. De bekeken beelden zijn contactbladen (3 beelden per gebouw, `mapillary_blad.mjs`, buiten git).

## Beeldvergelijking (v077-x-herovergelijk)

`gebouw_beeldvergelijk.mjs` (van de tak `v077-x-herovergelijk`, niet gemerged; de zeven hulpbestanden staan als kopie buiten git) is gedraaid op de 80 gebouwen met de meeste beelden: 68 hadden een bruikbaar beeld (8 geen), gemiddelde score 0,50; 34 ok, 26 verdacht (palet te anders 33 keer, ritme 32, silhouet 11, per beeld geteld). De maat is ruw bij dashcambeelden (het masker van het model valt vaak op lucht of bomen). Hersteld: van de 17 afwijkers zonder handgeschreven uiterlijk is de gevelkleur gezet uit de middentonen van de beeldpaletten (`scripts/hero_steden/palet_herstel.mjs` naar `herosteden_palet.js`, zonder groen en lucht); de rest van de afwijkingen (ritme, silhouet) is niet hersteld: daar zijn de beelden te schuin of te ver voor een betrouwbare maat.

## Geheugen (ADR 0077: alle heroes samen binnen 40 MB)

Resident zijn hooguit vier keer niveau 0 (de dichtstbijzijnde), niveau 1 binnen 3 x 400 m (daarbuiten laat `herolayer3d.js` het los) en de verre niveaus. Het aandeel van deze laag in het ergste geval: **19,2 MB** (vier keer niveau 0 en niveau 1 binnen 1,2 km rond de flats van Hoogezand, plus alle verre niveaus; 78 bytes per driehoek); de 17 stadshero's staan > 4,8 km ervandaan, dus het totaal is het grootste van de twee, niet de som. De test eist <= 25 MB voor deze laag.

## Samen spelen

Statische, deterministische wereld: dezelfde omtrek en dezelfde data geven voor elke speler dezelfde driehoeken; het niveau hangt alleen van de eigen camera en kwaliteitsstand af. Niets gaat over het net, er is geen toestand, beloning of voortgang. De bezienswaardigheden (kaartpunt en ontdekmelding, `map.meta.landmarks`) zijn per speler, zoals de ontdekkingen van de stad (de prestatieset). Gedekt door `scripts/hero_steden_test.mjs` (determinisme) en `scripts/coop_coverage.json` (`landmarks/*`).

## Schakelaar en budget

`?perfoff=herolandmarks` zet alle hero's uit, ook deze (de oude kits en tegels staan er dan weer). Het gedeelde budget van `herolod.js` geldt onveranderd: hooguit drie heroes op niveau 0, 250.000 driehoeken in beeld, hooguit vier keer niveau 0 resident. De 17 stadshero's hebben hun eigen test; de modellen van deze laag (id `steden-...`) zijn daar uitgezonderd (`herotest_lib.instances`) en staan in `hero_steden_test`.

## Wat niet is gezien

**Niets hiervan is in beeld gezien in het spel** (geen Electron). Alleen getallen en de eigen controles. Te beoordelen in Electron: of de gebouwen op de goede plek staan (herkenning op het midden van de grenzen; de tegelbouw duwt een omtrek soms 1,5 m van een weg), of de schuine en gebogen omtrekken (`poly`) bij de wanden netjes sluiten, de kleuren en het ritme (alle "geschat"), de ingangen en tenten, 's nachts de verlichte ramen, popping tussen de niveaus, de frametijd bij een stad met veel flats in beeld (Hoogezand, Delfzijl, Stadskanaal), en de galerij zelf (`docs/hero-steden.html`, ook niet in een browser geopend).

## Wat niet is gedaan

- **Dakvlakken per vlak:** alleen de samenvatting per pand staat lokaal (zie Daken); de hellende daken van 21 gebouwen zijn gebouwd, de rest is volgens 3D BAG plat.
- **Binnenplaatsen:** een omtrek met een gat (een U-vorm met dichte binnenplaats) krijgt geen gat; de ring is de buitenomtrek.
- **Appingedam, hangende keukens:** vijf huizen aan het Damsterdiep (de noordoever in het centrum, de panden dichtst bij het water) hebben nu uitkragende keukens op de wand naar het water, met het echte steile dak. **Welke huizen precies de beroemde hangende keukens zijn is niet vastgesteld** (de kaartdata noemt ze niet; het zijn gokken op de plek); de bronregel in de look zegt `geschat`. Twee beelden bevestigden alleen dat het bakstenen en gepleisterde grachtenhuizen aan het water zijn.
- **Gemeentehuizen van Winschoten, Veendam, Delfzijl, Appingedam en Leek:** niet te vinden: de OSM-tegels hebben geen gebouw met amenity townhall of een naam als gemeentehuis, raadhuis of stadhuis in die plaatsen (alleen Haren en een klein gemeentehuis bij Zoutkamp), en BAG-gebruiksfuncties zijn alleen met een vermoeden te koppelen. Gedaan: Raadhuis Haren, gemeentehuis Hoogezand-Sappemeer, gemeentehuis Zoutkamp.
- **Plaatsingsproef in de tegelwereld:** de herkenning is getest op de omtrekken uit de OSM-tegels, niet op een gebouwde tegelwereld.

## Inventaris op prioriteit: nog niet gebouwd (de eerste 60)

| Score | Naam | Plaats | Soort | Afmeting | Hoogte | Jaar | OSM |
|---|---|---|---|---|---|---|---|
| 70 | Almaheert | Eenrum | cultuur | 52.4 x 35.1 m | 8.4 m | 1850 | way/51883794 |
| 67 | 't Huis de Wolf | Haren | cultuur | 18.1 x 15.4 m | 22 m | 1892 | way/53611410 |
| 66 | d'Olle Witte | Winschoten | flat | 9.2 x 8.5 m | 33.1 m | 1450 | way/195118895 |
| 65 | ColliCare Logistics | Hoogkerk | industrie | 57.4 x 56.4 m | 12.3 m | 2019 | way/514202466 |
| 65 | Adam | Delfzijl | cultuur | 10.8 x 10.6 m | 15.7 m | 1875 | way/278934511 |
| 64 | werkplaats Nedtrain | Haren | kantoor | 267.3 x 106 m | 11.5 m | 1985 | way/53618422 |
| 63 | Sterreborg | Winschoten | flat | 67.8 x 42.7 m | 11.7 m | 1991 | way/194690667 |
| 62 | Optisport De Holten | Marum | sport | 72 x 43.4 m | 10.2 m | 1977 | way/279039725 |
| 62 | De Roode Beuck | Veendam | flat | 57.5 x 34.5 m | 19 m | 1995 | way/280312436 |
| 62 | Nieuw Buitenwoel | Veendam | flat | 109.6 x 40.4 m | 10.1 m | 1988 | way/280312591 |
| 62 | Prins Hendrikstaete | Veendam | flat | 83.1 x 37 m | 10.3 m | 1988 | way/280318785 |
| 62 | - | Nieuweschans | cultuur | 78.3 x 31.4 m | 9.4 m | 1877 | way/186354698 |
| 61 | Dingeheerd | Uithuizen | flat | 93.1 x 46 m | 9.3 m | 2024 | way/1357176844 |
| 61 | Sluisstaete | Delfzijl | flat | 57.6 x 37.3 m | 14.9 m | 2006 | way/48353726 |
| 61 | Dollard College | Pekela | school | 63.9 x 62.9 m | 8.9 m | 1990 | way/285636965 |
| 60 | Betingeborgh | Delfzijl | flat | 56.1 x 44.1 m | 11.9 m | 2000 | way/278852296 |
| 60 | Oldenij | Delfzijl | flat | 49.5 x 45.7 m | 13.3 m | 2008 | way/278938186 |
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
| 55 | kalkoven | Zoutkamp | cultuur | 5.3 x 5.3 m | 8.4 m | 2015 | way/728740947 |
| 55 | Groningen Seaports | Delfzijl | kantoor | 47.1 x 26.4 m | 23.3 m | 2005 | way/48355002 |
| 55 | Ede Staal Staete | Delfzijl | flat | 48.3 x 45.9 m | 9.8 m | 2012 | way/153741035 |
| 55 | - | Delfzijl | flat | 58.1 x 53.6 m | 17.3 m | 1998 | way/278934857 |
| 55 | - | Veendam | industrie | 60.5 x 51 m | 17.1 m | 1964 | way/281044733 |
| 55 | - | Stadskanaal | industrie | 73.6 x 62.1 m | 17.4 m | 1997 | way/286622669 |
| 55 | Wijklokaal Maarsveld | Stadskanaal | theater | 56.1 x 40.7 m | 9.5 m | 1970 | way/286647794 |
| 55 | - | Winschoten | industrie | 137.8 x 29.8 m | 18.3 m | 1987 | way/195376477 |
| 55 | - | Ter Apel | industrie | 92.8 x 63.3 m | 18.5 m | 2011 | way/286791481 |
| 55 | - | Ter Apel | industrie | 87.4 x 54.6 m | 16.4 m | 1980 | way/286792086 |
| 55 | - | Ter Apel | industrie | 83.1 x 55.8 m | 18.3 m | 1980 | way/286796632 |
| 54 | Dokstate | Delfzijl | flat | 64.8 x 20 m | 15.1 m | 1998 | way/278934521 |
| 54 | De Waterborgh | Veendam | flat | 44.1 x 43.2 m | 11 m | 1993 | way/280312614 |
| 54 | - | Delfzijl | industrie | 93 x 36.9 m | 15.6 m | 1967 | way/278902052 |
| 54 | - | Ter Apel | industrie | 106.3 x 42.2 m | 15.9 m | 1978 | way/286791896 |
| 54 | - | Ter Apel | industrie | 94.7 x 41.3 m | 15.7 m | 1996 | way/286794405 |
| 54 | - | Ter Apel | school | 101.8 x 28.6 m | 19.2 m | 2020 | way/894739703 |
| 53 | Waterborgh | Leek | flat | 32.5 x 29.3 m | 21.5 m | 1996 | way/278666387 |
| 53 | - | Leek | industrie | 126.8 x 40.5 m | 14.6 m | 1966 | way/1352938525 |
| 53 | VISIO De Heukelom | Haren | school | 49.5 x 45 m | 8.1 m | 2009 | way/276707661 |
| 53 | Kindcentrum Ten Boer | Ten Boer | theater | 51.3 x 40.2 m | 8.8 m | 2020 | way/740400934 |
| 53 | - | Hoogezand | industrie | 59.3 x 52.9 m | 14.9 m | 2009 | way/279566976 |
| 53 | - | Delfzijl | industrie | 117 x 39.2 m | 15.1 m | 1970 | way/278901819 |
| 53 | - | Delfzijl | industrie | 82.8 x 60.4 m | 14.8 m | 1997 | way/698330340 |
| 53 | - | Stadskanaal | flat | 66.9 x 45.1 m | 14.7 m | 2011 | way/286570493 |
| 53 | - | Stadskanaal | industrie | 122 x 32 m | 14.8 m | 1991 | way/286622693 |
| 53 | - | Stadskanaal | industrie | 80.2 x 60.5 m | 14.7 m | 2000 | way/286623796 |
| 53 | - | Musselkanaal | industrie | 88.4 x 30.8 m | 17.1 m | 2001 | way/286779798 |
| 53 | - | Ter Apel | industrie | 81.5 x 70.2 m | 15 m | 1975 | way/286792107 |
