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

## Gebouwen (147)

| Gebouw | Plaats | Soort | Hoogte | Voetafdruk | J | Niv. 0 | Niv. 1 | Niv. 3 | Bouw (stap) | Bron uiterlijk | OSM | BAG |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| De Maarshorst | Stadskanaal | flat/toren | 56 m (osm) | 21 x 20.8 m, ortho | 1.000 | 35800 | 1644 | 24 | 32 ms (3.4) | straatbeeld | way/286571192 | 0037100000002584 |
| De Hoge Poort | Hoogezand | flat/toren | 43.6 m (3dbag) | 44 x 27 m, poly | 0.980 | 43664 | 2368 | 64 | 29 ms (2.9) | straatbeeld | way/295910861 | 0018100000053010 |
| Hoogbouwflat Veendam | Veendam | flat/toren | 27.4 m (3dbag) | 18.2 x 15.1 m, ortho | 1.000 | 19388 | 916 | 56 | 13 ms (1.2) | straatbeeld | way/280320551 | 0047100000276213 |
| Kroonflat | Hoogezand | flat/toren | 27.1 m (3dbag) | 34.2 x 22 m, poly | 0.997 | 32880 | 1268 | 40 | 21 ms (5.0) | geschat | way/435581507 | 0018100000123831 |
| Havenflat Delfzijl | Delfzijl | flat/strook | 37.1 m (3dbag) | 83.1 x 19.4 m, poly | 0.996 | 56728 | 2580 | 72 | 31 ms (4.0) | geschat | way/48354831 | 0010100000015477 |
| Flat Zuidhorn | Zuidhorn | flat/strook | 22.6 m (3dbag) | 95.1 x 61.3 m, poly | 0.994 | 48092 | 3004 | 72 | 21 ms (2.1) | geschat | way/278924516 | 0056100000001597 |
| Zorgflat Delfzijl | Delfzijl | zorg/strook | 11.2 m (3dbag) | 170.2 x 65.4 m, poly | 0.992 | 39248 | 3084 | 56 | 17 ms (2.1) | geschat | way/278945560 | 0010100000018943 |
| Veenschouwburg | Veendam | theater/theater | 14 m (osm) | 88 x 48.3 m, poly | 0.987 | 12640 | 2908 | 64 | 9 ms (1.5) | straatbeeld | way/280318071 | 0047100000266412 |
| Klinkerhuis | Winschoten | theater/theater | 15.4 m (3dbag) | 88.4 x 43.5 m, poly | 0.992 | 11356 | 1120 | 72 | 18 ms (2.6) | straatbeeld | way/193971675 | 1895100000030338 |
| Raadhuis Haren | Haren | raadhuis/kantoor | 20.6 m (3dbag) | 42 x 27.2 m, poly | 0.961 | 11972 | 1364 | 64 | 4 ms (1.3) | geschat | way/150593719 | 0017100000013421 |
| Gemeentehuis Hoogezand-Sappemeer | Hoogezand | raadhuis/kantoor | 9.8 m (3dbag) | 126 x 66.2 m, poly | 0.991 | 22056 | 2376 | 64 | 12 ms (1.5) | geschat | way/295743776 | 0018100000130202 |
| De Burcht | Hoogezand | zorg/kantoor | 22.2 m (3dbag) | 82.1 x 43.4 m, poly | 0.978 | 28084 | 2728 | 56 | 17 ms (2.0) | straatbeeld | way/295743624 | 0018100000109958 |
| Eemsmondgebouw | Delfzijl | kantoor/kantoor | 28 m (3dbag) | 61.7 x 24 m, poly | 0.996 | 30540 | 2076 | 72 | 48 ms (2.3) | straatbeeld | way/48353799 | 0010100000010898 |
| Ziekenhuis Stadskanaal | Stadskanaal | zorg/ziekenhuis | 14.1 m (3dbag) | 156 x 132.4 m, poly | 0.991 | 54016 | 7968 | 56 | 34 ms (2.9) | straatbeeld | way/286569431 | 0037100000017250 |
| Medisch Centrum Hoogezand | Hoogezand | zorg/ziekenhuis | 6.5 m (3dbag) | 106.4 x 64.4 m, poly | 0.999 | 14060 | 1672 | 56 | 12 ms (0.8) | geschat | way/295734544 | 0018100000092464 |
| Campus Winschoten | Winschoten | school/school | 12.2 m (3dbag) | 150.6 x 68.2 m, poly | 0.998 | 27344 | 2812 | 64 | 16 ms (1.3) | geschat | way/184236634 | 1895100000012277 |
| College Winschoten | Winschoten | school/school | 12.2 m (3dbag) | 140.2 x 60.8 m, poly | 0.977 | 29332 | 3092 | 72 | 20 ms (2.2) | geschat | way/195039171 | 1895100000030274 |
| Landbouwschool Winsum | Winsum | school/school | 6.1 m (3dbag) | 100.1 x 56.5 m, poly | 0.979 | 7444 | 1516 | 56 | 6 ms (0.6) | geschat | way/126867616 | 0053100000003703 |
| Winkelcentrum De Brinken | Haren | winkel/winkelcentrum | 16.1 m (3dbag) | 79.2 x 52.5 m, poly | 0.986 | 15836 | 2088 | 56 | 35 ms (3.7) | straatbeeld | way/276714107 | 0017100000007341 |
| Winkelcentrum De Liekeblom | Leek | winkel/winkelcentrum | 6.6 m (3dbag) | 101.7 x 77.2 m, poly | 0.991 | 8332 | 1696 | 64 | 4 ms (0.4) | geschat | way/278664354 | 0022100000000253 |
| Winkelcentrum Veeno | Bedum | winkel/winkelcentrum | 3.5 m (3dbag) | 158 x 65 m, poly | 0.998 | 8576 | 1704 | 72 | 5 ms (0.6) | geschat | way/270477602 | 0005100000005808 |
| Hoogmagazijn Hoogezand | Hoogezand | industrie/fabriek | 32.4 m (3dbag) | 155.9 x 113.6 m, poly | 0.997 | 13612 | 1960 | 72 | 33 ms (1.5) | geschat | way/497695413 | 0018100000138036 |
| Oude fabriek Hoogezand | Hoogezand | industrie/fabriek | 24.6 m (3dbag) | 113.1 x 61.2 m, poly | 0.999 | 10752 | 1560 | 72 | 5 ms (0.6) | geschat | way/295865649 | 0018100000091854 |
| Steenfabriek Pekela | Pekela | industrie/fabriek | 9.9 m (3dbag) | 252.4 x 153.5 m, poly | 0.996 | 18096 | 3336 | 64 | 10 ms (1.0) | geschat | way/285650209 | 0765100000003012 |
| Steenfabriek Delfzijl | Delfzijl | industrie/fabriek | 5.5 m (3dbag) | 89.6 x 86.3 m, poly | 0.998 | 8620 | 1964 | 72 | 7 ms (0.7) | geschat | way/48352575 | 0010100000012118 |
| Hotel Delfzijl | Delfzijl | hotel/hotel | 10.4 m (3dbag) | 56.7 x 17.4 m, poly | 0.993 | 9776 | 1000 | 56 | 6 ms (0.8) | geschat | way/278874997 | 0010100000010039 |
| Sportcentrum Hoogezand | Hoogezand | sport/sporthal | 10.2 m (3dbag) | 117.4 x 64.2 m, poly | 0.989 | 9524 | 2112 | 72 | 6 ms (0.7) | geschat | way/295860174 | 0018100000104085 |
| Sportcentrum De Beemden | Bedum | sport/sporthal | 6.1 m (3dbag) | 110.4 x 55.7 m, poly | 0.996 | 9604 | 1812 | 72 | 5 ms (0.4) | geschat | way/270479528 | 0005100000005418 |
| Sportcentrum Uithuizen | Uithuizen | sport/sporthal | 10.2 m (3dbag) | 95.8 x 51.1 m, poly | 0.999 | 6968 | 1328 | 72 | 4 ms (0.5) | geschat | way/278289220 | 1651100000013685 |
| Woonflat Stadskanaal-Noord | Stadskanaal | flat/strook | 36.3 m (3dbag) | 70.5 x 17.8 m, ortho | 0.995 | 49508 | 2512 | 56 | 33 ms (4.2) | geschat | way/286650114 | 0037100000014288 |
| Woonflat Stadskanaal-Centrum | Stadskanaal | flat/toren | 32.3 m (3dbag) | 40.1 x 27.7 m, poly | 0.989 | 37488 | 1844 | 64 | 24 ms (2.5) | geschat | way/286570337 | 0037100000015088 |
| Woonflat Hoogezand-Zuid | Hoogezand | flat/strook | 31.2 m (3dbag) | 66.5 x 24.2 m, poly | 0.981 | 39948 | 3780 | 56 | 33 ms (3.7) | geschat | way/295744135 | 0018100000006349 |
| Woonflat Hoogezand-Oost | Hoogezand | flat/strook | 31 m (3dbag) | 67.3 x 37.6 m, ortho | 0.989 | 49924 | 3360 | 56 | 47 ms (5.0) | geschat | way/295744177 | 0018100000083874 |
| Woonflat Hoogezand-West | Hoogezand | flat/strook | 30.7 m (3dbag) | 68.4 x 18.4 m, ortho | 0.996 | 46744 | 2508 | 72 | 41 ms (4.5) | geschat | way/295743607 | 0018100000118957 |
| Woonflat Delfzijl-Noord | Delfzijl | flat/strook | 37.2 m (3dbag) | 73.4 x 19.1 m, poly | 0.999 | 34264 | 2444 | 72 | 27 ms (2.6) | geschat | way/278852286 | 0010100000016522 |
| Kadijktoren Delfzijl | Delfzijl | flat/toren | 37.1 m (3dbag) | 23.7 x 23.6 m, ortho | 0.998 | 37960 | 1308 | 24 | 40 ms (4.6) | geschat | way/278853678 | 0010100000007267 |
| Woonflat Delfzijl-Zuid | Delfzijl | flat/strook | 37.1 m (3dbag) | 82.8 x 19.1 m, ortho | 0.997 | 54964 | 3168 | 72 | 24 ms (3.5) | geschat | way/278852134 | 0010100000017399 |
| Woonflat Ter Apel | Ter Apel | flat/toren | 31 m (3dbag) | 25.6 x 20.3 m, ortho | 0.998 | 25884 | 1364 | 40 | 25 ms (2.7) | geschat | way/286793376 | 0048100000010057 |
| Woonflat Musselkanaal | Musselkanaal | flat/toren | 29.2 m (3dbag) | 36.7 x 27.3 m, poly | 0.976 | 20512 | 1968 | 56 | 13 ms (1.1) | geschat | way/286679544 | 0037100000016643 |
| Zorgflat Delfzijl-Oost | Delfzijl | zorg/strook | 29.1 m (3dbag) | 84.4 x 25.5 m, poly | 0.985 | 48824 | 3028 | 64 | 35 ms (2.8) | geschat | way/278852321 | 0010100000016822 |
| Woonflat Winschoten | Winschoten | flat/toren | 22.9 m (3dbag) | 40.6 x 22 m, poly | 0.981 | 26200 | 1644 | 48 | 11 ms (1.9) | geschat | way/195039218 | 1895100000003336 |
| Woonflat Hoogezand-Park | Hoogezand | flat/strook | 24.6 m (3dbag) | 84.7 x 27.6 m, poly | 0.977 | 50256 | 2984 | 40 | 29 ms (2.2) | geschat | way/295910844 | 0018100000024551 |
| Woonflat Het Raethuis | Stadskanaal | flat/toren | 23.5 m (3dbag) | 43.6 x 31.2 m, poly | 0.988 | 28032 | 2060 | 64 | 25 ms (3.1) | geschat | way/286572942 | 0037100000014429 |
| Woonflat Veendam | Veendam | flat/toren | 25.2 m (3dbag) | 32.5 x 21.6 m, poly | 0.950 | 21600 | 1664 | 48 | 12 ms (1.2) | geschat | way/280312560 | 0047100000277994 |
| De Veste Hoogezand | Hoogezand | kantoor/kantoor | 26.5 m (3dbag) | 31.9 x 31.9 m, ortho | 0.980 | 16988 | 1592 | 56 | 11 ms (1.6) | geschat | way/697287837 | 1952100000001130 |
| Kantoor Stadskanaal | Stadskanaal | kantoor/kantoor | 23 m (3dbag) | 74.1 x 29 m, ortho | 0.997 | 27636 | 2064 | 72 | 43 ms (3.0) | geschat | way/286575715 | 0037100000017213 |
| Kantoor Veendam | Veendam | kantoor/kantoor | 23.5 m (3dbag) | 54.7 x 33.3 m, poly | 0.994 | 27592 | 1960 | 72 | 20 ms (3.1) | geschat | way/280311265 | 0047100000267415 |
| Fabriekshal Delfzijl | Delfzijl | industrie/fabriek | 22.9 m (3dbag) | 104.8 x 64.6 m, poly | 0.996 | 7292 | 1364 | 72 | 6 ms (0.5) | geschat | way/278901767 | 0010100000019152 |
| Distributiecentrum Musselkanaal | Musselkanaal | industrie/fabriek | 22.3 m (3dbag) | 243.9 x 123.6 m, poly | 0.999 | 14544 | 2208 | 56 | 11 ms (1.4) | geschat | way/1272025158 | 1950100000100305 |
| Lange flat Haren | Haren | flat/strook | 16.8 m (3dbag) | 224.3 x 66.5 m, poly | 0.992 | 42896 | 3400 | 56 | 34 ms (4.9) | geschat | way/276708699 | 0017100000005122 |
| Woonflat Haren-Zuid | Haren | flat/strook | 16.4 m (3dbag) | 170.2 x 75.6 m, ortho | 0.999 | 34192 | 2532 | 72 | 25 ms (4.1) | geschat | way/53612528 | 0017100000005167 |
| Woonflat Haren-Oost | Haren | flat/strook | 16.8 m (3dbag) | 149.3 x 70.6 m, poly | 0.979 | 50140 | 3916 | 48 | 34 ms (2.0) | geschat | way/276708658 | 0017100000005190 |
| Zorgcomplex Veendam | Veendam | zorg/strook | 8.9 m (3dbag) | 157.7 x 102.7 m, poly | 0.990 | 51604 | 5356 | 72 | 88 ms (7.0) | geschat | way/281086863 | 0047100000271116 |
| Lange flat Hoogezand | Hoogezand | flat/strook | 15.2 m (3dbag) | 192.6 x 69.8 m, ortho | 0.981 | 51896 | 4272 | 72 | 119 ms (2.5) | geschat | way/295748260 | 0018100000074507 |
| Schoolcampus Appingedam | Appingedam | school/school | 9.5 m (3dbag) | 180.3 x 133.5 m, poly | 0.998 | 37496 | 4508 | 72 | 25 ms (2.1) | geschat | way/1040217183 | 0003100000144079 |
| Schoolcampus Veendam | Veendam | school/school | 7.9 m (3dbag) | 131.3 x 104.8 m, poly | 0.996 | 27784 | 4468 | 72 | 22 ms (2.4) | geschat | way/280310276 | 0047100000275363 |
| School Stadskanaal | Stadskanaal | school/school | 17.4 m (3dbag) | 73.7 x 66.1 m, poly | 0.995 | 31120 | 3072 | 40 | 37 ms (4.6) | geschat | way/474020990 | 0037100000023997 |
| Oude school Ter Apel | Ter Apel | school/school | 21 m (3dbag) | 91.1 x 44.2 m, poly | 0.990 | 31760 | 2964 | 64 | 20 ms (2.1) | geschat | way/286796972 | 0048100000002619 |
| School Leek-Noord | Leek | school/school | 9.7 m (3dbag) | 113 x 74.5 m, poly | 0.998 | 24148 | 2548 | 64 | 11 ms (1.1) | geschat | way/278662704 | 0022100000007686 |
| School Leek-Zuid | Leek | school/school | 10.1 m (3dbag) | 123.8 x 65.8 m, poly | 0.997 | 27772 | 2612 | 64 | 13 ms (1.2) | geschat | way/504026143 | 0022100000007775 |
| School Winschoten-West | Winschoten | school/school | 8.2 m (3dbag) | 90.4 x 80.8 m, poly | 0.998 | 14880 | 2516 | 72 | 13 ms (1.2) | geschat | way/192761891 | 1895100000011941 |
| Winkelcentrum Marum | Marum | winkel/winkelcentrum | 8.3 m (3dbag) | 217.4 x 151.5 m, poly | 0.999 | 13804 | 2676 | 72 | 9 ms (0.6) | geschat | way/279049011 | 0025100000002459 |
| Winkelcentrum Leek | Leek | winkel/winkelcentrum | 12.1 m (3dbag) | 124.2 x 105.6 m, poly | 0.997 | 28908 | 3540 | 72 | 20 ms (2.4) | geschat | way/1447099210 | 0022100000008810 |
| Winkelcentrum Veendam | Veendam | winkel/winkelcentrum | 8.2 m (3dbag) | 154.2 x 92.7 m, poly | 0.998 | 10684 | 2464 | 64 | 10 ms (1.2) | geschat | way/280312590 | 0047100000263143 |
| Winkelplein Haren | Haren | winkel/winkelcentrum | 15.9 m (3dbag) | 89.8 x 89 m, poly | 0.990 | 27828 | 3076 | 56 | 23 ms (2.5) | geschat | way/276707190 | 0017100000000128 |
| Winkelcentrum Musselkanaal | Musselkanaal | winkel/winkelcentrum | 17.9 m (3dbag) | 107.8 x 60.3 m, ortho | 1.000 | 24052 | 2196 | 24 | 20 ms (2.8) | geschat | way/286678632 | 0037100000017656 |
| Winkelcentrum Hoogezand | Hoogezand | winkel/winkelcentrum | 11.3 m (3dbag) | 147.3 x 66.3 m, ortho | 0.999 | 23424 | 2480 | 72 | 24 ms (2.4) | geschat | way/279565336 | 0040100000015255 |
| Winkelcentrum Appingedam | Appingedam | winkel/winkelcentrum | 8.3 m (3dbag) | 182.7 x 50.3 m, poly | 1.000 | 9564 | 1516 | 32 | 8 ms (0.4) | geschat | way/279351389 | 0003100000117493 |
| Zorgcentrum Stadskanaal-Park | Stadskanaal | zorg/ziekenhuis | 11.6 m (3dbag) | 117.5 x 76.6 m, poly | 0.997 | 36976 | 4176 | 72 | 26 ms (2.9) | geschat | way/286573687 | 0037100000017251 |
| Zorgcentrum Winschoten | Winschoten | zorg/ziekenhuis | 9.1 m (3dbag) | 151.2 x 144.8 m, poly | 0.985 | 38312 | 6104 | 64 | 32 ms (3.4) | geschat | way/184796252 | 1895100000006952 |
| Zorgcentrum Uithuizen | Uithuizen | zorg/ziekenhuis | 10.4 m (3dbag) | 137.9 x 122.3 m, poly | 0.980 | 32692 | 3328 | 72 | 24 ms (2.9) | geschat | way/278295981 | 1651100000003003 |
| Zorgcentrum Leek | Leek | zorg/ziekenhuis | 7.5 m (3dbag) | 137.1 x 106.5 m, poly | 0.996 | 33300 | 4944 | 64 | 41 ms (2.4) | geschat | way/278665916 | 0022100000001072 |
| Vakantiehotel Muntendam | Muntendam | hotel/hotel | 9 m (3dbag) | 232.1 x 173.4 m, poly | 0.998 | 49052 | 5136 | 72 | 56 ms (3.9) | geschat | way/272604885 | 1987100000002496 |
| Bedrijfshal Zoutkamp 1 | Zoutkamp | industrie/fabriek | 16.4 m (3dbag) | 384.8 x 178.4 m, ortho | 0.996 | 23760 | 3744 | 56 | 20 ms (1.8) | geschat | way/47350102 | 1663100000008480 |
| Bedrijfshal Hoogezand 1 | Hoogezand | industrie/fabriek | 17.1 m (3dbag) | 443 x 131.7 m, ortho | 1.000 | 23516 | 3620 | 64 | 17 ms (2.1) | geschat | way/279565398 | 0040100000009173 |
| Kantoorgebouw Hoogkerk 1 | Hoogkerk | kantoor/kantoor | 13.4 m (3dbag) | 305.3 x 138.4 m, poly | 0.999 | 49868 | 5468 | 56 | 40 ms (5.5) | geschat | way/957894250 | 0014100040020117 |
| Bedrijfshal Delfzijl 1 | Delfzijl | industrie/fabriek | 16.6 m (3dbag) | 184.8 x 153.5 m, poly | 0.996 | 13960 | 2320 | 72 | 13 ms (1.8) | geschat | way/278874983 | 0010100000024085 |
| Kantoorgebouw Haren 1 | Haren | kantoor/kantoor | 11.5 m (3dbag) | 267.3 x 106 m, poly | 0.996 | 46200 | 4872 | 72 | 39 ms (3.3) | geschat | way/53618422 | 0017100000006264 |
| Bedrijfshal Musselkanaal 1 | Musselkanaal | industrie/fabriek | 18 m (3dbag) | 182.4 x 128.5 m, poly | 0.999 | 13548 | 2136 | 48 | 14 ms (1.3) | geschat | way/286779154 | 0048100000009756 |
| Bedrijfshal Hoogezand 2 | Hoogezand | industrie/fabriek | 12.4 m (3dbag) | 211.1 x 156.2 m, poly | 1.000 | 15028 | 2584 | 72 | 13 ms (1.3) | geschat | way/295865554 | 0018100000114139 |
| Bedrijfshal Pekela 1 | Pekela | industrie/fabriek | 7.3 m (3dbag) | 313.7 x 152.2 m, poly | 0.998 | 19828 | 3348 | 72 | 18 ms (1.7) | geschat | way/285639686 | 0765100000002983 |
| Bedrijfshal Sappemeer 1 | Sappemeer | industrie/fabriek | 7.7 m (3dbag) | 216 x 185.3 m, ortho | 0.990 | 17492 | 2900 | 64 | 15 ms (1.2) | geschat | way/295920802 | 0018100000007449 |
| Bedrijfshal Pekela 2 | Pekela | industrie/fabriek | 10.2 m (3dbag) | 176.9 x 176.8 m, poly | 0.999 | 14272 | 2032 | 64 | 14 ms (1.4) | geschat | way/285650195 | 0765100000003013 |
| Bedrijfshal Marum 1 | Marum | industrie/fabriek | 10.5 m (3dbag) | 211.4 x 135.6 m, poly | 0.998 | 23312 | 4080 | 64 | 19 ms (1.3) | geschat | way/279042732 | 0025100000007088 |
| Bedrijfshal Delfzijl 2 | Delfzijl | industrie/fabriek | 9.4 m (3dbag) | 219.2 x 145.9 m, poly | 1.000 | 15124 | 2236 | 72 | 87 ms (0.9) | geschat | way/278901874 | 0010100000008564 |
| Bedrijfshal Veendam 1 | Veendam | industrie/fabriek | 8.5 m (3dbag) | 202.8 x 171.4 m, ortho | 1.000 | 14776 | 2188 | 72 | 10 ms (0.9) | geschat | way/280310766 | 0047100000265914 |
| Kantoorgebouw Ter Apel 1 | Ter Apel | kantoor/kantoor | 18.8 m (3dbag) | 142.9 x 103.7 m, poly | 0.998 | 42804 | 3288 | 72 | 53 ms (3.6) | geschat | way/286791199 | 0048100000002731 |
| Bedrijfshal Hoogkerk 1 | Hoogkerk | industrie/fabriek | 9.2 m (3dbag) | 231.1 x 127.9 m, poly | 1.000 | 16116 | 2388 | 72 | 18 ms (1.0) | geschat | way/268594000 | 0014100022186269 |
| Bedrijfshal Leek 1 | Leek | industrie/fabriek | 10.5 m (3dbag) | 176.9 x 126.9 m, ortho | 1.000 | 12972 | 2508 | 64 | 13 ms (0.9) | geschat | way/278642418 | 0022100000005677 |
| Kantoorgebouw Hoogezand 1 | Hoogezand | kantoor/kantoor | 8.9 m (3dbag) | 209.9 x 118.6 m, ortho | 0.997 | 32796 | 4808 | 64 | 25 ms (2.2) | geschat | way/295866724 | 0018100000035946 |
| Bedrijfshal Veendam 2 | Veendam | industrie/fabriek | 10.8 m (3dbag) | 182.1 x 112 m, poly | 1.000 | 11216 | 1400 | 40 | 11 ms (1.4) | geschat | way/280310274 | 0047100000276363 |
| Woonflat Musselkanaal 1 | Musselkanaal | flat/strook | 17.1 m (3dbag) | 148.3 x 85.4 m, ortho | 0.994 | 51256 | 4276 | 72 | 38 ms (3.3) | geschat | way/286679038 | 0037100000017298 |
| Bedrijfshal Winschoten 1 | Winschoten | industrie/fabriek | 7.6 m (3dbag) | 197.1 x 135.1 m, poly | 0.996 | 13316 | 2288 | 64 | 13 ms (0.8) | geschat | way/195376472 | 1895100000007309 |
| Bedrijfshal Scheemda 1 | Scheemda | industrie/fabriek | 8.7 m (3dbag) | 218.7 x 109.3 m, poly | 0.999 | 14660 | 2664 | 72 | 12 ms (1.3) | geschat | way/191464919 | 1895100000022741 |
| Bedrijfshal Veendam 3 | Veendam | industrie/fabriek | 17.1 m (3dbag) | 116.7 x 100.5 m, ortho | 0.993 | 10196 | 1856 | 72 | 8 ms (1.0) | geschat | way/280312566 | 0047100000266392 |
| Bedrijfshal Stadskanaal 1 | Stadskanaal | industrie/fabriek | 15.2 m (3dbag) | 173.1 x 74.7 m, ortho | 0.993 | 11676 | 2472 | 64 | 11 ms (1.3) | geschat | way/286623877 | 0037100000017262 |
| Bedrijfshal Marum 2 | Marum | industrie/fabriek | 11.8 m (3dbag) | 119 x 101.4 m, poly | 0.998 | 8004 | 1464 | 56 | 8 ms (0.9) | geschat | way/279039683 | 0025100000004668 |
| Bedrijfshal Veendam 4 | Veendam | industrie/fabriek | 16 m (3dbag) | 160.4 x 72 m, ortho | 1.000 | 9468 | 1320 | 24 | 6 ms (1.1) | geschat | way/496934241 | 0047100000311699 |
| Bedrijfshal Veendam 5 | Veendam | industrie/fabriek | 8.8 m (3dbag) | 207.9 x 97.4 m, poly | 0.998 | 15736 | 2488 | 72 | 21 ms (1.8) | geschat | way/280527192 | 0047100000275621 |
| Woonflat Pekela 1 | Pekela | flat/strook | 10 m (3dbag) | 159.4 x 108.3 m, poly | 0.984 | 51356 | 5668 | 72 | 65 ms (5.4) | geschat | way/285636851 | 0765100000003994 |
| Bedrijfshal Ter Apel 1 | Ter Apel | industrie/fabriek | 20.1 m (3dbag) | 92.1 x 89.5 m, poly | 1.000 | 8160 | 1236 | 72 | 7 ms (0.9) | geschat | way/286790611 | 0048100000004092 |
| Bedrijfshal Veendam 6 | Veendam | industrie/fabriek | 11.7 m (3dbag) | 127.9 x 110.5 m, ortho | 0.999 | 10220 | 1556 | 72 | 7 ms (0.8) | geschat | way/281044645 | 0047100000262594 |
| Bedrijfshal Delfzijl 3 | Delfzijl | industrie/fabriek | 13.7 m (3dbag) | 147.7 x 80.6 m, ortho | 1.000 | 9468 | 1140 | 24 | 9 ms (1.4) | geschat | way/278874985 | 0010100000013957 |
| Bedrijfshal Musselkanaal 2 | Musselkanaal | industrie/fabriek | 16.9 m (3dbag) | 135.8 x 68.3 m, ortho | 0.996 | 9892 | 1916 | 72 | 8 ms (0.8) | geschat | way/286779182 | 0048100000005687 |
| Bedrijfshal Musselkanaal 3 | Musselkanaal | industrie/fabriek | 15.3 m (3dbag) | 134.6 x 76 m, ortho | 0.999 | 8872 | 1336 | 56 | 9 ms (1.2) | geschat | way/286779012 | 0048100000003870 |
| Bedrijfshal Stadskanaal 2 | Stadskanaal | industrie/fabriek | 16.1 m (3dbag) | 158 x 61.5 m, poly | 0.999 | 10240 | 2152 | 64 | 40 ms (0.9) | geschat | way/286623932 | 0037100000015324 |
| Bedrijfshal Veendam 7 | Veendam | industrie/fabriek | 8.8 m (3dbag) | 166 x 100.4 m, ortho | 0.993 | 12416 | 2528 | 72 | 9 ms (1.0) | geschat | way/281044730 | 0047100000268547 |
| Bedrijfshal Delfzijl 4 | Delfzijl | industrie/fabriek | 14.1 m (3dbag) | 147.1 x 69.2 m, ortho | 0.990 | 9060 | 1140 | 24 | 8 ms (1.4) | geschat | way/278874987 | 0010100000014091 |
| Bedrijfshal Winschoten 2 | Winschoten | industrie/fabriek | 8.2 m (3dbag) | 131.9 x 120.9 m, ortho | 0.998 | 10844 | 1688 | 56 | 11 ms (1.8) | geschat | way/195398155 | 1895100000007189 |
| Woonflat Zuidhorn 1 | Zuidhorn | flat/strook | 10.5 m (3dbag) | 134.4 x 91.7 m, poly | 0.994 | 47468 | 4628 | 72 | 63 ms (3.7) | geschat | way/278928279 | 0056100000012290 |
| Kantoorgebouw Ter Apel 2 | Ter Apel | kantoor/kantoor | 18.1 m (3dbag) | 120.5 x 58.4 m, poly | 0.996 | 41124 | 3228 | 72 | 34 ms (2.6) | geschat | way/286792032 | 0048100000003804 |
| Woonflat Leek 1 | Leek | flat/strook | 10.8 m (3dbag) | 114.8 x 77.9 m, poly | 0.991 | 29496 | 2900 | 40 | 21 ms (2.2) | geschat | way/278662696 | 0022100000000383 |
| Bedrijfshal Appingedam 1 | Appingedam | industrie/fabriek | 8.2 m (3dbag) | 172.1 x 68.4 m, ortho | 0.998 | 12640 | 2260 | 72 | 11 ms (1.3) | geschat | way/279344454 | 0003100000118472 |
| Kantoorgebouw Ter Apel 3 | Ter Apel | kantoor/kantoor | 16.5 m (3dbag) | 87.7 x 86.3 m, poly | 0.992 | 41308 | 3256 | 72 | 25 ms (3.3) | geschat | way/286792005 | 0048100000000534 |
| Bedrijfshal Leek 2 | Leek | industrie/fabriek | 7.7 m (3dbag) | 127.5 x 119.1 m, poly | 0.995 | 12324 | 2484 | 72 | 10 ms (0.6) | geschat | way/278682291 | 0022100000004000 |
| Woonflat Ter Apel 1 | Ter Apel | flat/strook | 22.7 m (3dbag) | 83.2 x 45.6 m, poly | 0.994 | 41816 | 3004 | 56 | 29 ms (3.8) | geschat | way/286791840 | 0048100000002977 |
| Woonflat Ter Apel 2 | Ter Apel | flat/strook | 22.1 m (3dbag) | 80.3 x 61.2 m, poly | 0.993 | 57384 | 3692 | 64 | 48 ms (3.4) | geschat | way/286795091 | 0048100000013280 |
| Woonflat Leek 2 | Leek | flat/strook | 9.2 m (3dbag) | 101.4 x 89.2 m, poly | 0.995 | 32700 | 3500 | 64 | 26 ms (2.3) | geschat | way/278640492 | 0022100000011622 |
| Woonflat Haren 1 | Haren | flat/strook | 16.4 m (3dbag) | 126.9 x 51.3 m, poly | 0.992 | 42896 | 3400 | 56 | 34 ms (4.9) | geschat | way/276708701 | 0017100000004922 |
| Woonflat Noordbroek 1 | Noordbroek | flat/strook | 8.5 m (3dbag) | 137.3 x 91.2 m, poly | 0.987 | 27764 | 3676 | 72 | 17 ms (2.5) | geschat | way/272615890 | 1987100000002864 |
| Bedrijfshal Winschoten 3 | Winschoten | industrie/fabriek | 7.3 m (3dbag) | 147.3 x 89.9 m, poly | 0.998 | 10404 | 1740 | 64 | 10 ms (0.8) | geschat | way/195197197 | 1895100000010285 |
| Bedrijfshal Sappemeer 2 | Sappemeer | industrie/fabriek | 10.4 m (3dbag) | 201.9 x 50.1 m, poly | 0.998 | 13372 | 2748 | 72 | 7 ms (0.9) | geschat | way/295910883 | 0018100000093836 |
| Kantoorgebouw Ter Apel 4 | Ter Apel | kantoor/kantoor | 18.1 m (3dbag) | 80.8 x 71.2 m, poly | 0.996 | 28424 | 2132 | 64 | 28 ms (2.4) | geschat | way/286791043 | 0048100000011138 |
| Bedrijfshal Musselkanaal 5 | Musselkanaal | industrie/fabriek | 14.6 m (3dbag) | 90.6 x 78.2 m, poly | 0.998 | 8448 | 1800 | 72 | 7 ms (0.5) | geschat | way/286677483 | 0037100000017645 |
| Bedrijfshal Zuidhorn 1 | Zuidhorn | industrie/fabriek | 8.8 m (3dbag) | 128.9 x 91.1 m, ortho | 0.986 | 10468 | 1732 | 56 | 8 ms (0.9) | geschat | way/278912801 | 0056100000001573 |
| Woonflat Delfzijl 1 | Delfzijl | flat/strook | 9.8 m (3dbag) | 145.5 x 53.5 m, poly | 0.999 | 34264 | 2444 | 72 | 27 ms (2.6) | geschat | way/278854365 | 0010100000018942 |
| Bedrijfshal Hoogezand 3 | Hoogezand | industrie/fabriek | 8.5 m (3dbag) | 150.9 x 75.7 m, poly | 1.000 | 9604 | 1384 | 56 | 6 ms (1.1) | geschat | way/295865910 | 0018100000005870 |
| Bedrijfshal Leek 3 | Leek | industrie/fabriek | 8 m (3dbag) | 158.2 x 75.5 m, poly | 0.998 | 10780 | 2404 | 72 | 8 ms (0.7) | geschat | way/278681189 | 0022100000009909 |
| Bedrijfshal Winschoten 4 | Winschoten | industrie/fabriek | 7.8 m (3dbag) | 133 x 89.7 m, poly | 0.995 | 9392 | 1232 | 40 | 6 ms (1.0) | geschat | way/195376492 | 1895100000002830 |
| Bedrijfshal Delfzijl 5 | Delfzijl | industrie/fabriek | 13.6 m (3dbag) | 84.6 x 80.6 m, ortho | 1.000 | 6804 | 804 | 24 | 4 ms (0.6) | geschat | way/278874993 | 0010100000009118 |
| Bedrijfshal Uithuizen 1 | Uithuizen | industrie/fabriek | 8.4 m (3dbag) | 124.7 x 87.2 m, ortho | 0.992 | 11720 | 2516 | 72 | 12 ms (2.1) | geschat | way/278289648 | 1651100000015193 |
| Bedrijfshal Delfzijl 6 | Delfzijl | industrie/fabriek | 10 m (3dbag) | 100.3 x 90.5 m, ortho | 1.000 | 8872 | 1192 | 56 | 7 ms (0.8) | geschat | way/278904558 | 0010100000019184 |
| Bedrijfshal Sappemeer 3 | Sappemeer | industrie/fabriek | 7.4 m (3dbag) | 123.1 x 70.1 m, ortho | 0.996 | 7964 | 1484 | 64 | 6 ms (0.6) | geschat | way/295920296 | 0018100000098388 |
| Bedrijfshal Stadskanaal 3 | Stadskanaal | industrie/fabriek | 13.7 m (3dbag) | 134.8 x 48.5 m, ortho | 0.997 | 8092 | 1300 | 56 | 22 ms (1.7) | geschat | way/281206415 | 1681100000017969 |
| Sportcentrum Haren 1 | Haren | sport/sporthal | 11.5 m (3dbag) | 122.5 x 48.5 m, poly | 0.998 | 10652 | 1752 | 72 | 9 ms (1.1) | geschat | way/276688239 | 0017100000005283 |
| Kantoorgebouw Musselkanaal 1 | Musselkanaal | kantoor/kantoor | 18.8 m (3dbag) | 101 x 45.7 m, ortho | 0.995 | 32924 | 2372 | 64 | 32 ms (5.0) | geschat | way/286779072 | 0048100000003867 |
| Bedrijfshal Leek 4 | Leek | industrie/fabriek | 9 m (3dbag) | 116.1 x 81.8 m, poly | 0.998 | 11008 | 2404 | 72 | 9 ms (1.2) | geschat | way/278629659 | 0022100000005238 |
| Bedrijfshal Hoogezand 4 | Hoogezand | industrie/fabriek | 8.3 m (3dbag) | 101.5 x 100.3 m, ortho | 0.998 | 8436 | 1008 | 24 | 32 ms (0.7) | geschat | way/279567026 | 0040100000012849 |
| Bedrijfshal Winschoten 5 | Winschoten | industrie/fabriek | 12.8 m (3dbag) | 123.8 x 52.9 m, ortho | 1.000 | 7448 | 1100 | 40 | 9 ms (1.1) | geschat | way/195376440 | 1895100000006422 |
| Woonflat Winschoten 1 | Winschoten | flat/strook | 11.9 m (3dbag) | 97.9 x 71.1 m, poly | 0.996 | 38508 | 2828 | 72 | 46 ms (3.9) | geschat | way/184359272 | 1895100000008653 |
| Woonflat Hoogezand 1 | Hoogezand | flat/strook | 10 m (3dbag) | 121.9 x 67.9 m, poly | 0.981 | 39948 | 3780 | 56 | 33 ms (3.7) | geschat | way/295909124 | 0018100000006924 |
| Bedrijfshal Winschoten 6 | Winschoten | industrie/fabriek | 11.3 m (3dbag) | 93.3 x 76.5 m, ortho | 0.995 | 7268 | 1328 | 64 | 4 ms (0.5) | geschat | way/195376484 | 1895100000002355 |
| Woonflat Haren 2 | Haren | flat/strook | 11.6 m (3dbag) | 92.4 x 73.1 m, poly | 0.999 | 34192 | 2532 | 72 | 25 ms (4.1) | geschat | way/276713008 | 0017100000005236 |
| Woonflat Sappemeer 1 | Sappemeer | flat/strook | 9.5 m (3dbag) | 100.9 x 80 m, poly | 0.987 | 38824 | 2908 | 72 | 46 ms (4.6) | geschat | way/295910210 | 0018100000069094 |
| Woonflat Zoutkamp 1 | Zoutkamp | flat/strook | 8.2 m (3dbag) | 107 x 66.8 m, poly | 0.984 | 21640 | 2724 | 56 | 22 ms (1.6) | geschat | way/272893945 | 1663100000007972 |
| School Haren 1 | Haren | school/school | 8.4 m (3dbag) | 86.2 x 80.8 m, poly | 0.988 | 18576 | 3388 | 64 | 12 ms (1.2) | geschat | way/276688155 | 0017100000004845 |
| Bedrijfshal Appingedam 2 | Appingedam | industrie/fabriek | 7.3 m (3dbag) | 108 x 87.5 m, ortho | 0.999 | 9364 | 1624 | 56 | 77 ms (1.3) | geschat | way/279312323 | 0003100000118470 |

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
| 67 | 't Huis de Wolf | Haren | cultuur | 18.1 x 15.4 m | 22 m | 1892 | way/53611410 |
| 66 | Havenzicht | Uithuizen | flat | 101.7 x 34.6 m | 13.6 m | 2011 | way/278289628 |
| 66 | Huize St. Fransiscus | Veendam | flat | 126.8 x 52.2 m | 13.4 m | 1930 | way/281084785 |
| 66 | d'Olle Witte | Winschoten | flat | 9.2 x 8.5 m | 33.1 m | 1450 | way/195118895 |
| 65 | ColliCare Logistics | Hoogkerk | industrie | 57.4 x 56.4 m | 12.3 m | 2019 | way/514202466 |
| 65 | Adam | Delfzijl | cultuur | 10.8 x 10.6 m | 15.7 m | 1875 | way/278934511 |
| 65 | Oranjeborgh | Veendam | flat | 90.1 x 49.3 m | 12.6 m | 2002 | way/280312451 |
| 63 | De Zijlen | Delfzijl | flat | 110.6 x 52.2 m | 10.7 m | 1996 | way/278939450 |
| 63 | Sterreborg | Winschoten | flat | 67.8 x 42.7 m | 11.7 m | 1991 | way/194690667 |
| 62 | Optisport De Holten | Marum | sport | 72 x 43.4 m | 10.2 m | 1977 | way/279039725 |
| 62 | De Roode Beuck | Veendam | flat | 57.5 x 34.5 m | 19 m | 1995 | way/280312436 |
| 62 | Nieuw Buitenwoel | Veendam | flat | 109.6 x 40.4 m | 10.1 m | 1988 | way/280312591 |
| 62 | Prins Hendrikstaete | Veendam | flat | 83.1 x 37 m | 10.3 m | 1988 | way/280318785 |
| 62 | - | Nieuweschans | cultuur | 78.3 x 31.4 m | 9.4 m | 1877 | way/186354698 |
| 61 | Arendshorst | Bedum | flat | 76.2 x 74.9 m | 8.9 m | 2006 | way/270479632 |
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
| 55 | - | Haren | school | 81 x 45 m | 18 m | 2015 | way/411775246 |
| 55 | - | Hoogezand | flat | 76.2 x 38.9 m | 21.1 m | 2009 | way/295914357 |
| 55 | Groningen Seaports | Delfzijl | kantoor | 47.1 x 26.4 m | 23.3 m | 2005 | way/48355002 |
| 55 | Ede Staal Staete | Delfzijl | flat | 48.3 x 45.9 m | 9.8 m | 2012 | way/153741035 |
| 55 | - | Delfzijl | flat | 58.1 x 53.6 m | 17.3 m | 1998 | way/278934857 |
| 55 | - | Veendam | industrie | 60.5 x 51 m | 17.1 m | 1964 | way/281044733 |
| 55 | - | Stadskanaal | winkel | 71.3 x 47.9 m | 18.7 m | 1999 | way/286573097 |
| 55 | - | Stadskanaal | flat | 64.9 x 56.1 m | 18.1 m | 2002 | way/286573686 |
| 55 | - | Stadskanaal | industrie | 73.6 x 62.1 m | 17.4 m | 1997 | way/286622669 |
| 55 | Wijklokaal Maarsveld | Stadskanaal | theater | 56.1 x 40.7 m | 9.5 m | 1970 | way/286647794 |
| 55 | - | Winschoten | industrie | 137.8 x 29.8 m | 18.3 m | 1987 | way/195376477 |
| 55 | - | Ter Apel | kantoor | 75.6 x 48.3 m | 17.9 m | 2000 | way/286790457 |
| 55 | - | Ter Apel | industrie | 92.8 x 63.3 m | 18.5 m | 2011 | way/286791481 |
| 55 | - | Ter Apel | kantoor | 67.3 x 46.5 m | 16.5 m | 1997 | way/286791531 |
| 55 | - | Ter Apel | flat | 71.8 x 42.4 m | 18.2 m | 1967 | way/286791974 |
| 55 | - | Ter Apel | industrie | 87.4 x 54.6 m | 16.4 m | 1980 | way/286792086 |
| 55 | - | Ter Apel | winkel | 105.6 x 30 m | 18 m | 2003 | way/286794487 |
| 55 | - | Ter Apel | industrie | 83.1 x 55.8 m | 18.3 m | 1980 | way/286796632 |
| 55 | - | Ter Apel | school | 71.5 x 53 m | 18.2 m | 2011 | way/864949972 |
| 54 | - | Hoogezand | flat | 133.3 x 35.6 m | 15.5 m | 1974 | way/295744123 |
| 54 | - | Hoogezand | flat | 130.9 x 30.8 m | 15.5 m | 1973 | way/295744149 |
| 54 | Dokstate | Delfzijl | flat | 64.8 x 20 m | 15.1 m | 1998 | way/278934521 |
| 54 | De Waterborgh | Veendam | flat | 44.1 x 43.2 m | 11 m | 1993 | way/280312614 |
| 54 | - | Delfzijl | industrie | 93 x 36.9 m | 15.6 m | 1967 | way/278902052 |
