# Hero-landmarks stad 2: onderwijs, zorg, cultuur, sport en hoogbouw

Gegenereerd door `node scripts/hero_stad2_doc.mjs` (cijfers gemeten in node, geen beeld). Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md);
de eerste zeventien: [LANDMARKS-HERO.md](LANDMARKS-HERO.md). Galerij met plattegrond, 3D en feedbackknoppen: [hero-stad2.html](hero-stad2.html). Issue: #1746 "Hero-landmarks stad 2: onderwijs, zorg, cultuur, sport en hoogbouw", epic #1460.

## Doel

Het maximale aantal herkenbare gebouwen van de stad Groningen als hero-model (eigen model op de ECHTE omtrek en hoogte, vier niveaus: 0 hero tot 60.000 driehoeken, 1 massa, 2 silhouet, 3 ver),
naast de zeventien van LANDMARKS-HERO.md, in de categorieën onderwijs, zorg, cultuur, sport, hoogbouw, winkels en hotels. Kantoren, erfgoed, steden buiten Groningen, stations en de oude zeventien
horen bij andere opdrachten en zijn hier niet gebouwd.

**Stand: 212 gebouwen, 143 daarvan met 15.000 driehoeken of meer op niveau 0, alle onder 60.000.** Niets hiervan is in beeld bekeken in het spel (geen Electron): zie "Wat nog beoordeeld moet worden".

## Bronnen

- **Omtrek:** OpenStreetMap (ODbL, Geofabrik-extract groningen-latest.osm.pbf, in de cel-bestanden van `data/cache/province`), de BAG-omtrek (Kadaster, CC0) zoals OSM hem draagt; vereenvoudigd tot de hoeken die ertoe doen (Douglas-Peucker, 0,4 m, daarna ruimer als er te veel hoeken overblijven), controle: Jaccard tegen de volle omtrek minstens 0,95 (`jac` hieronder).
- **Hoogte:** 3D BAG (`hmax`, boven maaiveld) via de sleutel `ref:bag`; `h50` (mediane dakhoogte) bepaalt de dakrand, het verschil is het liftdak of de mast. Zonder BAG-hoogte: de OSM-hoogte.
- **Uiterlijk:** de bouwtijd en het type (BAG/OSM) geven een preset (`herocity2_presets.js`); voor 11 gebouwen zijn waarnemingen uit Mapillary-straatbeeld vastgelegd als data (veld `look` in de groepsbestanden). De rest is een schatting.
- **Mapillary (CC BY-SA 4.0, Mapillary-bijdragers):** een klein vak rond het gebouw (hooguit drie verzoeken per gebouw: zoeken en één of twee miniaturen van 1.024 px), beelden gekozen op afstand en kijkrichting naar de gevel, bekeken en beschreven als data (materiaal, kleurcode, ritme). **Geen beeld staat in git, in de docs of in de galerij.** De beeld-id's staan in een log buiten git (`data/cache/mapillary-hero/log.json`); personen en kentekens zijn door Mapillary vervaagd en komen nergens in de data. Beelden zonder bruikbare gevel (parkeergarage, verkeerskruising op afstand) zijn niet gebruikt.
- Op geen enkele gevel staat een opschrift of logo; echte bedrijfsnamen zijn niet gebruikt. Kaartnamen als `key` zijn die van de gebouwen zelf (echte plaatsen mogen); gebouwen zonder kaartnaam hebben een werknaam.

## Hoe een model gebouwd wordt

`game/js/landmarks/herocity2_kit.js` bouwt elk gebouw uit **gesloten massieven** (zelfde regel als herokit.js):

- **Het wandblok** is één prisma van de echte omtrek (met de klok mee), dus de schil heeft geen naden en geen open zijkanten; een plat dak krijgt een eigen dakplaat (niet wandkleurig).
- **Gevelreliëf** (banden per verdieping, penanten, latei, dorpel, balkonplaten, glasruiten, kozijnen) zijn dozen of ringen die het wandblok raken maar nooit een ander deel overlappen (ringen met mijterhoeken volgen de omtrek, dus ook schuine en geknikte gevels). Ramen zijn de openingen tussen het reliëf, met de ruit erin.
- **Gevelsoorten** (`mode`): `punched` (ramen in de gevel), `ribbon` (raamstroken), `curtain` (glazen vlies met stijlen), `blind` (hallen: ribben en strook bovenin). Plint, glazen begane grond, entree met luifel en trap, balkons, setback, parapet, technieklaag (airco's, liftdak, mast), hellend dak voor bijna-rechthoekige plattegronden (nok of schild met pannenribben).
- **Detailniveau D** (1 tot 4) en een baaibreedtefactor (`pm`) per gebouw staan vast in `herocity2_data.js` zodat het heroniveau onder 58.000 driehoeken blijft; de generator (`scripts/data/hero_stad2_sites.mjs`) probeert van rijk naar zuinig.
- **Niveaus:** 0 hero (alles), 1 massa (ruitstroken per verdieping, geen kozijnen; hooguit 6.500), 2 silhouet (de oude vorm als die er is, anders staat niveau 1 ervoor in), 3 ver (een blok met dak, onder 200 driehoeken). Afstanden en hysterese zoals in LANDMARKS-HERO.md.
- **Nacht:** de ruiten volgen het herokit-patroon (ruim een derde brandt, per hash), dezelfde zes gedeelde landmarkmaterialen en `setLandmarkNight`; geen nieuwe shaders of lichten.
- **Plaatsing:** elk model heeft een vaste doos (`fp`: midden, hoek, lengte, breedte) en de omtrek in het lokale frame; het kaartgebouw wordt herkend op plaats (zwaartepunt binnen 9 m) en grootte (oppervlak binnen 30%), want de meeste gebouwen hebben geen naam die het spel kent (`herocity2_registry.js`; in `heroregistry.js`, `herolayer3d.js` en `landmarks3d.js` is alleen de kleinste koppeling toegevoegd).
- **Schakelaar:** `?perfoff=herolandmarks` zet ook deze gebouwen uit (dezelfde `heroEnabled()`).

## Samen spelen

Wereldmodel, statisch en deterministisch: dezelfde omtrek geeft dezelfde driehoeken voor elke speler, niets gaat over het net, er is geen toestand, beloning of voortgang. Welk niveau een speler ziet hangt van zijn eigen camera en instelling af;
een gast die later aansluit bouwt zelf. Dekking: `scripts/hero_stad2_test.mjs` (determinisme, twee bouwen met gelijke punten); `scripts/coop_coverage.json` rekent `landmarks/*` bij "Beeld, performance, build en tooling zonder spelregel".

## Inventaris en meting per gebouw

Kolommen: bouwjaar (BAG), oppervlak, hoogte BAG en van het model, `jac` = omtrek-Jaccard (vereenvoudigd tegen BAG), `dak` = Jaccard van de dakprojectie van het model tegen de omtrek, `dekking` = deel van de omtrek met een wand erop,
driehoeken op niveau 0 / 1 / 3, Mapillary: ja (waargenomen) of nee (geschat). De test eist Jaccard 0,9, hoogte binnen 5%, dekking 99%, niveau 0 hooguit 60.000.

### Onderwijs (universiteit, hogescholen, colleges en scholen) (45)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| Linnaeusborg | 268450359 | 2011 | 9541 | 39 | 39,0 | 1 | 1,000 | 100,0% | 27988 / 1976 / 44 | ja |
| College Europapark | 268957113 | 2013 | 1993 | 35 | 35,0 | 0,999 | 0,982 | 100,0% | 17280 / 676 / 32 | nee |
| Bernoulliborg | 833927800 | 2007 | 2852 | 32 | 32,0 | 1 | 1,000 | 100,0% | 19824 / 460 / 24 | ja |
| Universiteitsgebouw Broerstraat | 270163863 | 1985 | 3366 | 30,6 | 30,6 | 1 | 0,983 | 100,0% | 12084 / 1468 / 56 | nee |
| Calmershuis | 47469165 | 1250 | 258 | 29,4 | 29,4 | 1 | 0,982 | 100,0% | 53044 / 404 / 24 | nee |
| Harmoniegebouw | 898083900 | 1850 | 6573 | 28,5 | 28,5 | 0,997 | 0,978 | 100,0% | 42972 / 4684 / 56 | ja |
| Energy Academy Europe | 450090592 | 2017 | 4030 | 28,3 | 28,3 | 0,993 | 1,000 | 100,0% | 23952 / 604 / 32 | ja |
| Collegegebouw Zuid | 268676006 | 1986 | 3218 | 27,4 | 27,4 | 0,997 | 0,980 | 100,0% | 15364 / 920 / 40 | nee |
| Heymansgebouw | 270143595 | 1901 | 1986 | 26,8 | 26,8 | 0,998 | 0,980 | 100,0% | 51120 / 1324 / 48 | nee |
| Academie Minerva | 47470495 | 1984 | 3432 | 26 | 26,0 | 0,996 | 0,980 | 100,0% | 55104 / 2228 / 48 | ja |
| Muntinggebouw | 47468772 | 2001 | 845 | 25,8 | 25,8 | 1 | 1,000 | 100,0% | 15180 / 1284 / 48 | nee |
| Rölinggebouw | 47469174 | 1992 | 2011 | 25,7 | 25,7 | 0,999 | 0,970 | 100,0% | 13368 / 1204 / 56 | nee |
| Noorderpoort | 270114443 | 1892 | 3469 | 24,7 | 24,7 | 0,998 | 0,976 | 100,0% | 54368 / 2508 / 52 | ja |
| Praedinius Gymnasium (aanbouw) | 47469518 | 1915 | 735 | 23,6 | 23,7 | 0,998 | 0,954 | 100,0% | 53296 / 260 / 24 | nee |
| Nijenborgh | 268450371 | 1969 | 10673 | 22,9 | 22,9 | 0,998 | 0,977 | 100,0% | 34520 / 3896 / 56 | nee |
| Nieuwenhuisgebouw | 270143640 | 1936 | 977 | 21,4 | 21,4 | 0,994 | 0,982 | 100,0% | 57240 / 724 / 44 | nee |
| Gomaruscollege bovenbouw | 47479654 | 1967 | 2341 | 21,4 | 21,4 | 0,998 | 0,969 | 100,0% | 18288 / 2204 / 56 | nee |
| Praedinius Gymnasium (hoofdgebouw) | 47469595 | 1882 | 1474 | 21,3 | 21,3 | 0,975 | 0,981 | 100,0% | 35156 / 876 / 44 | ja |
| Mercator | 268450366 | 1991 | 1348 | 20,7 | 20,7 | 1 | 0,999 | 100,0% | 12288 / 892 / 44 | nee |
| Universiteitsgebouw Oost | 269712248 | 1985 | 2619 | 20,5 | 20,5 | 0,995 | 0,977 | 100,0% | 11888 / 2048 / 56 | nee |
| Smitsborg | 268450386 | 2002 | 1187 | 20,3 | 20,3 | 0,985 | 0,999 | 100,0% | 5280 / 988 / 52 | nee |
| Boumangebouw | 270144175 | 1899 | 735 | 19,7 | 19,7 | 0,986 | 0,974 | 100,0% | 43224 / 660 / 56 | nee |
| Noorderpoort Technologie & ICT | 47479678 | 1964 | 3770 | 19,3 | 19,3 | 0,994 | 1,000 | 100,0% | 9016 / 848 / 48 | nee |
| Menso Altingcollege | 47479709 | 1999 | 1431 | 19,1 | 19,1 | 1 | 1,000 | 100,0% | 8944 / 420 / 32 | nee |
| Kernfysisch Versneller Instituut | 47458765 | 1969 | 4897 | 19 | 19,0 | 0,999 | 0,999 | 100,0% | 8888 / 1460 / 44 | nee |
| Gadourekgebouw | 270143936 | 2014 | 460 | 18,8 | 18,8 | 0,995 | 0,960 | 100,0% | 41640 / 612 / 48 | nee |
| Gomaruscollege vmbo | 47479371 | 1996 | 2773 | 18,5 | 18,5 | 0,998 | 1,000 | 100,0% | 14796 / 688 / 56 | nee |
| Schoolgebouw Oranjewijk | 269642790 | 1957 | 4158 | 18,3 | 18,3 | 0,998 | 0,971 | 100,0% | 20628 / 2172 / 56 | nee |
| University College Groningen | 270111885 | 1934 | 1019 | 18 | 18,0 | 0,986 | 0,968 | 100,0% | 47976 / 596 / 40 | nee |
| Schoolgebouw 1915 | 47469552 | 1915 | 2767 | 17,8 | 17,8 | 0,996 | 0,975 | 100,0% | 56952 / 1300 / 48 | nee |
| Willem Lodewijk Gymnasium | 1474773795 | 1969 | 3368 | 17,5 | 17,5 | 0,998 | 0,978 | 100,0% | 14324 / 1712 / 48 | nee |
| Wiebengacomplex | 47469454 | 1997 | 8832 | 17,2 | 17,2 | 0,999 | 0,986 | 100,0% | 19960 / 1988 / 48 | nee |
| Aletta Jacobshal | 268450344 | 2010 | 5156 | 16,8 | 16,8 | 0,997 | 0,991 | 100,0% | 6648 / 640 / 52 | nee |
| Kamerlingh Onnes-gebouw | 47461186 | 1980 | 4247 | 15,7 | 15,7 | 1 | 0,991 | 100,0% | 9640 / 1028 / 40 | nee |
| Gomaruscollege (1975) | 47461267 | 1975 | 1971 | 15,3 | 15,3 | 0,995 | 1,000 | 100,0% | 9096 / 1588 / 56 | nee |
| Reitdiep College Leon van Gelder | 268554453 | 2004 | 2022 | 15,2 | 15,2 | 0,999 | 1,000 | 100,0% | 15380 / 1076 / 48 | nee |
| Schoolgebouw Oosterpark | 270055894 | 1955 | 1150 | 15,1 | 15,1 | 1 | 0,982 | 100,0% | 57720 / 628 / 48 | nee |
| Universiteitsgebouw Zernike Oost | 530585654 | 1981 | 7656 | 14,9 | 14,9 | 0,996 | 0,976 | 100,0% | 21120 / 3584 / 56 | nee |
| Coenraad Bron Center | 907001045 | 2021 | 575 | 14,4 | 14,4 | 1 | 1,000 | 100,0% | 4092 / 360 / 32 | nee |
| Kindcentrum Oosterpark | 816174888 | 2021 | 1066 | 14,1 | 14,1 | 0,996 | 0,982 | 100,0% | 3660 / 472 / 40 | nee |
| Marie Kamphuisborg | 268450362 | 1975 | 7304 | 13,8 | 13,8 | 0,998 | 0,978 | 100,0% | 25692 / 4276 / 40 | nee |
| Gomaruscollege onderbouw | 47479376 | 1967 | 2372 | 13,7 | 13,7 | 1 | 0,972 | 100,0% | 7944 / 1004 / 52 | nee |
| Schoolgebouw Gebouw A | 269672978 | 1958 | 1612 | 13,5 | 13,5 | 0,992 | 0,946 | 100,0% | 10284 / 1760 / 36 | nee |
| Studentencentrum | 268450597 | 2001 | 558 | 13,1 | 13,1 | 1 | 0,994 | 100,0% | 2904 / 316 / 32 | nee |
| Schoolgebouw Gebouw B | 269669514 | 1992 | 1069 | 12,2 | 12,2 | 0,998 | 0,983 | 100,0% | 4164 / 572 / 44 | nee |

### Zorg (UMCG-terrein en andere zorggebouwen) (13)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| UMCG De Brug | 502518959 | 2005 | 5501 | 45,3 | 45,3 | 0,999 | 0,981 | 100,0% | 33188 / 3536 / 52 | ja |
| UMCG bedtoren | 502518947 | 1965 | 3284 | 33,4 | 33,4 | 0,996 | 0,964 | 100,0% | 33600 / 3856 / 52 | nee |
| UMCG Zusterhuis | 502518948 | 1938 | 2765 | 30,7 | 30,7 | 0,998 | 0,975 | 100,0% | 37468 / 3236 / 56 | nee |
| UMCG laboratorium | 502518946 | 1944 | 1010 | 24,4 | 24,4 | 0,998 | 0,979 | 100,0% | 6468 / 772 / 32 | nee |
| UMCG polikliniek | 270068906 | 1965 | 1597 | 24 | 24,0 | 0,998 | 0,970 | 100,0% | 6776 / 800 / 44 | nee |
| Huize Tavenier | 270164742 | 1904 | 414 | 20,2 | 20,2 | 0,996 | 0,985 | 100,0% | 21432 / 564 / 56 | nee |
| Protonentherapiecentrum | 1172724163 | 2018 | 2903 | 18,9 | 18,9 | 0,998 | 1,000 | 100,0% | 11540 / 260 / 24 | nee |
| Gezondheidscentrum Hoendiep | 269628731 | 1988 | 2505 | 18,7 | 18,7 | 0,998 | 0,978 | 100,0% | 8176 / 1028 / 48 | nee |
| Zorgcentrum Talma | 47479339 | 1990 | 1726 | 17,7 | 17,7 | 0,996 | 0,969 | 100,0% | 7920 / 1360 / 56 | nee |
| Verpleeghuis Blauwbörgje | 269551851 | 1975 | 3350 | 17,6 | 17,6 | 1 | 0,981 | 100,0% | 9808 / 1248 / 48 | nee |
| UMCG Singelgebouw | 262199102 | 1948 | 1283 | 14,7 | 14,7 | 0,996 | 0,959 | 100,0% | 9400 / 1364 / 56 | nee |
| UMCG dienstgebouw | 270070122 | 1965 | 492 | 14,4 | 14,4 | 1 | 0,948 | 100,0% | 2112 / 212 / 24 | nee |
| UMCG Poortgebouw | 270069014 | 1900 | 528 | 14,1 | 14,1 | 0,995 | 0,936 | 100,0% | 37072 / 716 / 56 | nee |

### Cultuur, winkels en hotels (21)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| Gebouw Oosterstraat | 270166073 | 1964 | 1027 | 40,3 | 40,3 | 0,991 | 0,961 | 100,0% | 14872 / 1844 / 44 | nee |
| Groot Handelshuis | 270164745 | 1954 | 2228 | 40,1 | 40,1 | 0,998 | 0,980 | 100,0% | 14120 / 1236 / 40 | nee |
| Graanfabriek | 269780489 | 1970 | 3082 | 31,1 | 31,1 | 1 | 0,988 | 100,0% | 56160 / 740 / 40 | nee |
| Het Kasteel | 47468371 | 1898 | 613 | 30,5 | 30,5 | 0,997 | 0,952 | 100,0% | 37080 / 860 / 52 | nee |
| Martini Staete | 370850293 | 2002 | 1067 | 29,4 | 29,4 | 0,995 | 0,985 | 100,0% | 8492 / 1368 / 52 | nee |
| Hotel Zuidwest | 453936500 | 2017 | 2951 | 28,3 | 28,3 | 0,999 | 0,999 | 100,0% | 19888 / 1680 / 40 | nee |
| Noordelijk Trade Centre | 269642864 | 1991 | 1232 | 26,5 | 26,5 | 0,997 | 1,000 | 100,0% | 9508 / 356 / 28 | nee |
| Hete Kolen | 492405580 | 2015 | 1336 | 26,4 | 26,4 | 1 | 0,969 | 100,0% | 5528 / 308 / 24 | nee |
| De Brink | 503540706 | 2016 | 1872 | 26,3 | 26,3 | 0,997 | 1,000 | 100,0% | 17472 / 680 / 36 | nee |
| De Studio | 269785372 | 1988 | 4809 | 23,9 | 23,9 | 0,994 | 0,983 | 100,0% | 12888 / 1004 / 48 | nee |
| Retailpark Noord | 29091243 | 2005 | 27777 | 22,9 | 22,9 | 1 | 0,995 | 100,0% | 7296 / 404 / 48 | nee |
| De Faun | 270164712 | 1935 | 684 | 22,7 | 22,7 | 0,993 | 0,923 | 100,0% | 34052 / 308 / 36 | nee |
| DOT | 298006467 | 2013 | 1128 | 20,8 | 20,8 | 0,987 | 1,000 | 100,0% | 7624 / 1136 / 44 | nee |
| Woonwinkelcentrum Vesta | 268619947 | 1991 | 12715 | 19,8 | 19,8 | 0,994 | 0,995 | 100,0% | 10312 / 1412 / 56 | nee |
| Hotel Binnenstad | 270164644 | 1999 | 596 | 19,6 | 19,6 | 0,994 | 0,981 | 100,0% | 6000 / 892 / 36 | nee |
| Het Kwadraat | 269780468 | 1993 | 6978 | 19,4 | 19,4 | 0,998 | 0,987 | 100,0% | 12284 / 1592 / 48 | nee |
| MAAS | 270164334 | 1650 | 655 | 18,4 | 18,5 | 1 | 0,908 | 100,0% | 44512 / 276 / 24 | nee |
| Puddingfabriek | 269669663 | 1931 | 1090 | 18,4 | 18,4 | 0,998 | 0,973 | 100,0% | 31444 / 636 / 56 | nee |
| Navigator | 655655120 | 2012 | 1638 | 18,4 | 18,4 | 0,998 | 0,999 | 100,0% | 12900 / 388 / 32 | nee |
| De Machinefabriek | 270068890 | 1915 | 1578 | 14,8 | 14,8 | 0,996 | 0,980 | 100,0% | 29076 / 640 / 44 | nee |
| Winkelcentrum Lewenborg | 269062937 | 1977 | 10236 | 14 | 14,0 | 0,994 | 1,000 | 100,0% | 9396 / 1828 / 40 | nee |

### Sport (zwembaden, hallen) (12)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| Noorderbad | 47463983 | 1930 | 1284 | 23 | 23,0 | 0,989 | 0,972 | 100,0% | 6816 / 964 / 56 | nee |
| Universiteitssportcentrum | 268450381 | 2008 | 6722 | 18,6 | 18,6 | 0,995 | 0,999 | 100,0% | 6412 / 1092 / 52 | nee |
| Sporthal Lewenborg | 269069247 | 2010 | 1746 | 18,2 | 18,2 | 1 | 1,000 | 100,0% | 2692 / 384 / 36 | nee |
| Topzorg Sportcentrum | 530570917 | 2018 | 2115 | 17,9 | 17,9 | 1 | 1,000 | 100,0% | 2816 / 212 / 24 | nee |
| Gymzalen Violenstraat | 453861120 | 2015 | 524 | 16,8 | 16,8 | 0,996 | 1,000 | 100,0% | 1512 / 340 / 28 | nee |
| Helperzwembad | 47479279 | 1930 | 2184 | 16,1 | 16,1 | 0,996 | 0,999 | 100,0% | 2464 / 468 / 32 | nee |
| Sportcentrum Europapark | 530567546 | 2019 | 3826 | 16,1 | 16,1 | 1 | 0,999 | 100,0% | 4744 / 468 / 28 | nee |
| Sportcentrum Kardinge | 269069955 | 1993 | 25743 | 15,4 | 15,4 | 0,998 | 1,000 | 100,0% | 7792 / 1436 / 48 | nee |
| Sportcentrum Oost | 269125756 | 2006 | 3516 | 15,1 | 15,1 | 1 | 0,999 | 100,0% | 3524 / 332 / 28 | nee |
| Sporthal Vinkhuizen | 268555161 | 1968 | 1967 | 11,4 | 11,4 | 1 | 0,999 | 100,0% | 2040 / 244 / 32 | nee |
| Sporthal Beijum | 269132304 | 1979 | 1982 | 10,9 | 10,9 | 0,998 | 1,000 | 100,0% | 2912 / 908 / 48 | nee |
| Roeivereniging | 47470376 | 1992 | 965 | 10,4 | 10,4 | 0,996 | 1,000 | 100,0% | 2884 / 344 / 28 | nee |

### Hoogbouw (woontorens, flats, torens) (121)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| Stoker | 268957116 | 2009 | 659 | 81,7 | 81,7 | 1 | 0,973 | 100,0% | 31128 / 1972 / 24 | nee |
| Brander | 268957093 | 2011 | 661 | 81,4 | 81,4 | 1 | 0,964 | 100,0% | 31104 / 1972 / 24 | nee |
| House of Groningen | 749915414 | 2021 | 1270 | 71,5 | 71,5 | 0,999 | 0,979 | 100,0% | 40080 / 1684 / 32 | ja |
| De Helix | 648569358 | 2020 | 530 | 71,4 | 71,4 | 1 | 0,974 | 100,0% | 57960 / 2632 / 44 | nee |
| Polaris | 543533743 | 2019 | 521 | 65,8 | 65,8 | 1 | 0,973 | 100,0% | 48132 / 2528 / 36 | nee |
| De Rokade | 268635889 | 2007 | 1753 | 64,8 | 64,8 | 0,994 | 0,970 | 100,0% | 44368 / 1028 / 24 | nee |
| De Regentes | 117689185 | 2001 | 3469 | 63,5 | 63,5 | 0,999 | 0,964 | 100,0% | 57888 / 4368 / 52 | ja |
| De Groenling | 161908697 | 2013 | 2407 | 62,4 | 62,4 | 0,997 | 0,969 | 100,0% | 24244 / 2064 / 44 | nee |
| Toren Binnenstad | 47468805 | 1912 | 264 | 59 | 59,0 | 1 | 1,000 | 100,0% | 2912 / 996 / 40 | nee |
| Orion | 47468685 | 2008 | 1753 | 58,7 | 58,7 | 0,999 | 0,976 | 100,0% | 36108 / 2420 / 44 | nee |
| Woontoren 269672849 | 269672849 | 2008 | 544 | 56,7 | 56,7 | 0,998 | 0,978 | 100,0% | 40920 / 1468 / 32 | nee |
| Dinkelpark | 117689186 | 2008 | 3784 | 55,3 | 55,3 | 0,988 | 0,980 | 100,0% | 54232 / 3836 / 56 | nee |
| Campertoren | 47469692 | 1997 | 420 | 55,1 | 55,1 | 0,998 | 0,972 | 100,0% | 46868 / 1860 / 36 | nee |
| Black Box | 47470320 | 1976 | 1364 | 54,1 | 54,1 | 0,997 | 0,969 | 100,0% | 20772 / 2116 / 40 | ja |
| Fortuna | 268554425 | 2007 | 1354 | 53,9 | 53,9 | 1 | 0,988 | 100,0% | 32180 / 836 / 24 | nee |
| Atlas | 749915415 | 2020 | 637 | 53,5 | 53,5 | 1 | 0,975 | 100,0% | 56160 / 1120 / 32 | nee |
| Gebouw 518569490 | 518569490 | 1976 | 2688 | 53,3 | 53,3 | 0,997 | 0,988 | 100,0% | 24192 / 2836 / 52 | nee |
| Beukenhorst | 648569191 | 2019 | 425 | 52,5 | 52,5 | 0,974 | 0,971 | 100,0% | 38648 / 2300 / 40 | nee |
| Woontoren 385911761 | 385911761 | 2015 | 4808 | 51,7 | 51,7 | 0,985 | 0,961 | 100,0% | 56572 / 1844 / 40 | nee |
| Woldring Locatie | 631753907 | 2019 | 3466 | 51,1 | 51,1 | 0,999 | 0,965 | 100,0% | 42708 / 3748 / 40 | nee |
| Woontoren 542701236 | 542701236 | 2018 | 474 | 50,5 | 50,5 | 1 | 0,983 | 100,0% | 56972 / 1356 / 24 | nee |
| Upsilon | 465911983 | 2017 | 2641 | 48,7 | 48,7 | 1 | 0,986 | 100,0% | 49728 / 4116 / 52 | nee |
| Watertoren Noord | 47469345 | 1908 | 228 | 46,6 | 46,6 | 0,98 | 0,997 | 100,0% | 2176 / 772 / 40 | nee |
| Woontoren 908459782 | 908459782 | 2023 | 634 | 46,1 | 46,1 | 0,997 | 0,980 | 100,0% | 49056 / 788 / 24 | nee |
| Groenesteinflat | 47509566 | 1971 | 1290 | 45,4 | 45,4 | 1 | 0,967 | 100,0% | 30000 / 2616 / 56 | nee |
| Vondelflat | 268675853 | 1970 | 1429 | 43,6 | 43,6 | 0,989 | 0,975 | 100,0% | 30096 / 2304 / 48 | nee |
| Woontoren 908459777 | 908459777 | 2023 | 585 | 43,4 | 43,4 | 1 | 0,982 | 100,0% | 55888 / 740 / 24 | nee |
| Aquamarijnflat | 268490850 | 1973 | 696 | 43,1 | 43,1 | 1 | 0,970 | 100,0% | 16144 / 1412 / 40 | nee |
| Scholeksterflat | 268490859 | 1972 | 691 | 43,1 | 43,1 | 1 | 0,961 | 100,0% | 16348 / 1412 / 40 | nee |
| Kievitflat | 268490853 | 1972 | 698 | 43 | 43,0 | 0,999 | 0,978 | 100,0% | 16156 / 1256 / 40 | nee |
| Reigerflat | 268490856 | 1972 | 687 | 43 | 43,0 | 0,999 | 0,990 | 100,0% | 15892 / 1256 / 40 | nee |
| Bergeendflat | 268490851 | 1972 | 687 | 42,9 | 42,9 | 1 | 0,960 | 100,0% | 16324 / 1412 / 40 | nee |
| Leeuwerikflat | 268490854 | 1972 | 700 | 42,9 | 42,9 | 0,999 | 0,964 | 100,0% | 16072 / 1256 / 40 | nee |
| Villaparkflat | 268698313 | 1965 | 524 | 42,6 | 42,6 | 0,998 | 0,968 | 100,0% | 16832 / 2228 / 56 | nee |
| Woontoren 268699149 | 268699149 | 2001 | 622 | 40 | 40,0 | 0,981 | 0,975 | 100,0% | 43060 / 1788 / 44 | nee |
| Berberistoren | 47461190 | 1997 | 533 | 39,9 | 39,9 | 1 | 0,988 | 100,0% | 11984 / 1448 / 40 | nee |
| Westertoren | 270111601 | 1970 | 479 | 38,9 | 38,9 | 1 | 0,961 | 100,0% | 9908 / 1532 / 36 | nee |
| Gebouw 395047879 | 395047879 | 2013 | 1361 | 38,4 | 38,4 | 0,997 | 0,965 | 100,0% | 11896 / 1184 / 48 | nee |
| Palladium | 268554452 | 2007 | 596 | 38,3 | 38,3 | 1 | 0,944 | 100,0% | 47912 / 692 / 24 | nee |
| De Fonteine | 268675803 | 2009 | 638 | 37,8 | 37,8 | 1 | 1,000 | 100,0% | 55496 / 692 / 24 | nee |
| Mercado | 984687991 | 2023 | 1006 | 37,2 | 37,2 | 1 | 0,968 | 100,0% | 52344 / 644 / 24 | nee |
| Kleine Beer | 269495761 | 2013 | 1297 | 36,6 | 36,6 | 1 | 0,968 | 100,0% | 41736 / 644 / 24 | nee |
| Hotel 376679361 | 376679361 | 2015 | 1906 | 36,5 | 36,5 | 0,996 | 0,999 | 100,0% | 25616 / 1908 / 44 | nee |
| Archipelflat | 270091849 | 1994 | 1541 | 36,4 | 36,4 | 1 | 0,986 | 100,0% | 56480 / 1884 / 52 | nee |
| Niemeyer | 269643054 | 1904 | 5451 | 36 | 36,0 | 1 | 0,988 | 100,0% | 19500 / 2084 / 52 | nee |
| Woontoren 984692574 | 984692574 | 2022 | 1633 | 36 | 36,0 | 1 | 0,977 | 100,0% | 36564 / 1460 / 44 | nee |
| Campus Zonnelaan | 439773443 | 2016 | 1408 | 36 | 36,0 | 1 | 0,970 | 100,0% | 30348 / 964 / 32 | nee |
| Gebouw 269643055 | 269643055 | 1904 | 6406 | 35,9 | 35,9 | 0,999 | 0,986 | 100,0% | 20712 / 1772 / 56 | nee |
| Utopia | 269493766 | 1971 | 1734 | 34,6 | 34,6 | 0,997 | 0,968 | 100,0% | 31944 / 3976 / 40 | nee |
| Dragant | 269493603 | 1970 | 1087 | 34,6 | 34,6 | 0,997 | 0,981 | 100,0% | 20332 / 1992 / 56 | nee |
| Acero | 269493602 | 1970 | 905 | 34,6 | 34,6 | 1 | 0,974 | 100,0% | 16528 / 1236 / 24 | nee |
| Cornus | 269493601 | 1969 | 880 | 34,5 | 34,5 | 0,971 | 0,957 | 100,0% | 20404 / 1596 / 40 | nee |
| Woontoren 270144197 | 270144197 | 1890 | 837 | 34,5 | 34,5 | 0,996 | 0,966 | 100,0% | 16576 / 1596 / 52 | nee |
| Dondersflat | 47479405 | 1963 | 1174 | 34,4 | 34,4 | 0,998 | 0,988 | 100,0% | 19636 / 924 / 32 | nee |
| Admiraal de Ruyter | 269643060 | 1976 | 1438 | 34,2 | 34,2 | 0,999 | 0,954 | 100,0% | 26724 / 2716 / 52 | nee |
| Hotel 270070998 | 270070998 | 2001 | 614 | 34,1 | 34,1 | 0,999 | 0,999 | 100,0% | 12064 / 452 / 24 | nee |
| Hoog Paddepoel | 47468673 | 1972 | 1077 | 33,8 | 33,8 | 1 | 0,957 | 100,0% | 17816 / 972 / 32 | nee |
| Hotel 661573903 | 661573903 | 2020 | 1080 | 33,5 | 33,5 | 1 | 1,000 | 100,0% | 15664 / 788 / 32 | nee |
| Hotel 270164601 | 270164601 | 1960 | 1546 | 33,3 | 33,3 | 0,998 | 1,000 | 100,0% | 18144 / 592 / 32 | nee |
| Woontoren 150777129 | 150777129 | 2002 | 2328 | 33 | 33,0 | 0,995 | 0,984 | 100,0% | 55192 / 1532 / 40 | nee |
| Hoendiepflat I | 269642946 | 1966 | 794 | 32,9 | 32,9 | 1 | 0,958 | 100,0% | 16368 / 1252 / 44 | nee |
| Woontoren 268643942 | 268643942 | 1964 | 1427 | 32,7 | 32,7 | 1 | 0,931 | 100,0% | 29016 / 1876 / 52 | nee |
| Planetenflat | 47461120 | 1973 | 693 | 32,6 | 32,6 | 0,997 | 0,976 | 100,0% | 12664 / 1244 / 48 | nee |
| Woontoren 269555648 | 269555648 | 1974 | 708 | 32,6 | 32,6 | 0,998 | 1,000 | 100,0% | 10440 / 1204 / 52 | nee |
| Woontoren 269062932 | 269062932 | 1971 | 1243 | 32,4 | 32,4 | 0,999 | 0,991 | 100,0% | 28164 / 2284 / 36 | nee |
| Woontoren 269493754 | 269493754 | 1979 | 1395 | 32,3 | 32,3 | 0,997 | 0,949 | 100,0% | 24328 / 1580 / 40 | nee |
| Saffierflat | 268490857 | 1973 | 1630 | 32,2 | 32,2 | 0,973 | 0,971 | 100,0% | 24464 / 1380 / 40 | nee |
| Goudflat | 268554426 | 1970 | 1498 | 32,2 | 32,2 | 0,992 | 0,961 | 100,0% | 25232 / 1260 / 40 | nee |
| Stad en Lande | 268490860 | 1969 | 1502 | 32,2 | 32,2 | 0,998 | 0,953 | 100,0% | 24936 / 1396 / 40 | nee |
| Veldspaat | 268554456 | 1972 | 3870 | 32,1 | 32,1 | 0,983 | 0,980 | 100,0% | 37628 / 1844 / 48 | nee |
| Parelflat | 268490855 | 1972 | 1684 | 32,1 | 32,1 | 0,987 | 1,000 | 100,0% | 27072 / 2308 / 48 | nee |
| De Ommelanden | 268490852 | 1970 | 1496 | 32,1 | 32,1 | 0,998 | 0,961 | 100,0% | 24944 / 1260 / 40 | nee |
| Metaalflat | 268554451 | 1970 | 1489 | 32 | 32,0 | 0,991 | 0,970 | 100,0% | 24912 / 1396 / 40 | nee |
| Wielewaalflat | 47463585 | 1957 | 836 | 32 | 32,0 | 0,991 | 0,963 | 100,0% | 15400 / 1412 / 44 | nee |
| Woontoren 269709531 | 269709531 | 2000 | 1021 | 31,9 | 31,9 | 0,995 | 0,959 | 100,0% | 45696 / 1036 / 36 | nee |
| Woontoren 269062926 | 269062926 | 1979 | 955 | 31,9 | 31,9 | 0,99 | 1,000 | 100,0% | 11548 / 1196 / 48 | nee |
| Woontoren 268462231 | 268462231 | 2011 | 672 | 31,9 | 31,9 | 1 | 0,956 | 100,0% | 47304 / 892 / 32 | nee |
| de Branding | 47475620 | 2001 | 568 | 31,8 | 31,8 | 0,986 | 0,981 | 100,0% | 39400 / 824 / 16 | nee |
| Woontoren 268462300 | 268462300 | 2011 | 673 | 31,7 | 31,7 | 1 | 0,955 | 100,0% | 38640 / 748 / 32 | nee |
| Woontoren 270055905 | 270055905 | 2012 | 844 | 31,3 | 31,3 | 1 | 0,973 | 100,0% | 44552 / 884 / 24 | nee |
| De Es | 494732851 | 2016 | 2320 | 31 | 31,0 | 0,995 | 0,996 | 100,0% | 56148 / 1292 / 36 | nee |
| Woontoren 269709598 | 269709598 | 2000 | 586 | 30,7 | 30,7 | 0,984 | 0,967 | 100,0% | 45736 / 1260 / 44 | nee |
| Leyhoeve | 528131307 | 2018 | 6397 | 30,3 | 30,3 | 0,999 | 0,976 | 100,0% | 50964 / 3856 / 56 | nee |
| Woontoren 270055928 | 270055928 | 1957 | 451 | 30,3 | 30,3 | 0,992 | 0,939 | 100,0% | 9704 / 900 / 32 | nee |
| Woontoren 268645203 | 268645203 | 2008 | 1140 | 30,1 | 30,1 | 0,999 | 0,979 | 100,0% | 51544 / 972 / 36 | nee |
| de Waterman | 47468627 | 1974 | 1012 | 30,1 | 30,1 | 1 | 0,992 | 100,0% | 15352 / 548 / 24 | nee |
| Woontoren 268651462 | 268651462 | 1975 | 841 | 30 | 30,0 | 1 | 0,980 | 100,0% | 17688 / 2428 / 56 | nee |
| Avondsterflat | 269553911 | 1974 | 1014 | 30 | 30,0 | 1 | 0,995 | 100,0% | 15376 / 548 / 24 | nee |
| Woontoren 268651464 | 268651464 | 1975 | 855 | 29,9 | 29,9 | 1 | 0,964 | 100,0% | 17784 / 2548 / 56 | nee |
| Woontoren 268651465 | 268651465 | 1975 | 861 | 29,9 | 29,9 | 1 | 0,954 | 100,0% | 17280 / 2308 / 56 | nee |
| Woontoren 911692443 | 911692443 | 2021 | 615 | 29,9 | 29,9 | 1 | 1,000 | 100,0% | 52784 / 548 / 24 | nee |
| Woontoren 268651422 | 268651422 | 1975 | 1249 | 29,9 | 29,9 | 0,984 | 0,979 | 100,0% | 16424 / 1668 / 40 | nee |
| Spicaflat | 47465995 | 1974 | 1014 | 29,9 | 29,9 | 1 | 1,000 | 100,0% | 13728 / 500 / 24 | nee |
| Gebouw 269068737 | 269068737 | 1980 | 3495 | 29,5 | 29,5 | 0,998 | 0,975 | 100,0% | 22736 / 2876 / 56 | nee |
| Morgensterflat | 269493719 | 1970 | 2366 | 29,4 | 29,4 | 1 | 0,956 | 100,0% | 31140 / 1136 / 40 | nee |
| Hotel 269645883 | 269645883 | 1974 | 1192 | 29,4 | 29,4 | 0,981 | 0,999 | 100,0% | 16312 / 1968 / 52 | nee |
| Polluxflat | 269493680 | 1969 | 2381 | 29,3 | 29,3 | 0,999 | 0,945 | 100,0% | 30840 / 1136 / 44 | nee |
| Castorflat | 269493703 | 1969 | 2349 | 29,3 | 29,3 | 0,999 | 0,972 | 100,0% | 30864 / 1136 / 40 | nee |
| Woontoren 984674451 | 984674451 | 2022 | 776 | 29,3 | 29,3 | 1 | 0,973 | 100,0% | 55960 / 1092 / 40 | nee |
| Gebouw 395047877 | 395047877 | 2015 | 1247 | 29,3 | 29,3 | 0,992 | 0,990 | 100,0% | 7468 / 732 / 32 | nee |
| Woontoren 984674450 | 984674450 | 2022 | 777 | 29,2 | 29,2 | 1 | 0,982 | 100,0% | 56056 / 1092 / 40 | nee |
| Gebouw 270164411 | 270164411 | 1963 | 1273 | 29,1 | 29,1 | 0,996 | 0,986 | 100,0% | 7512 / 760 / 40 | nee |
| Woontoren 269780320 | 269780320 | 1965 | 1420 | 28,8 | 28,8 | 0,995 | 0,976 | 100,0% | 16608 / 1732 / 52 | nee |
| Gebouw 270165267 | 270165267 | 1909 | 2399 | 28,3 | 28,3 | 0,999 | 0,968 | 100,0% | 18308 / 2612 / 48 | nee |
| Gebouw 47500245 | 47500245 | 1982 | 4287 | 28,1 | 28,1 | 0,997 | 0,996 | 100,0% | 55932 / 3172 / 56 | nee |
| Woontoren 269669102 | 269669102 | 1961 | 627 | 28 | 28,0 | 1 | 0,958 | 100,0% | 11952 / 1060 / 40 | nee |
| Nebo | 47479377 | 1962 | 1078 | 27,8 | 27,8 | 0,994 | 0,955 | 100,0% | 17772 / 1696 / 52 | nee |
| Titaniumflat | 268554455 | 1975 | 1294 | 26,8 | 26,8 | 0,999 | 1,000 | 100,0% | 12856 / 848 / 36 | nee |
| Superlofts | 779821459 | 2021 | 936 | 25,6 | 25,6 | 0,997 | 0,983 | 100,0% | 53560 / 836 / 36 | nee |
| De Frontier | 268841014 | 2009 | 3517 | 24,8 | 24,8 | 0,997 | 0,965 | 100,0% | 54620 / 2148 / 52 | nee |
| Venusflat | 47461017 | 1997 | 1860 | 22,8 | 22,8 | 0,996 | 0,976 | 100,0% | 46572 / 1948 / 56 | nee |
| Auke Brugmanflat | 47469677 | 1960 | 1203 | 22,2 | 22,2 | 1 | 0,988 | 100,0% | 11832 / 740 / 40 | nee |
| Callisto | 269493750 | 2010 | 1060 | 20,1 | 20,1 | 0,988 | 0,969 | 100,0% | 46152 / 740 / 36 | nee |
| Korrezoom | 220563026 | 2010 | 2468 | 19,2 | 19,2 | 0,999 | 0,973 | 100,0% | 51120 / 2284 / 48 | nee |
| De Jakobijn | 536984725 | 2017 | 1564 | 19 | 19,0 | 1 | 0,986 | 100,0% | 41772 / 372 / 12 | nee |
| Goudriaan | 269669156 | 2008 | 1437 | 18,8 | 18,8 | 0,98 | 0,970 | 100,0% | 49296 / 2476 / 56 | nee |
| Talmahuis | 47479737 | 1991 | 1192 | 18,3 | 18,3 | 0,999 | 0,987 | 100,0% | 52716 / 856 / 48 | nee |
| Bloemhof | 127070919 | 2010 | 1842 | 17,8 | 17,8 | 0,993 | 0,981 | 100,0% | 40920 / 652 / 36 | nee |
| Helperberg | 268682632 | 2007 | 889 | 17,1 | 17,1 | 0,994 | 0,980 | 100,0% | 43040 / 648 / 24 | nee |
| Menno Lutterhuis | 47479476 | 1962 | 2044 | 15,2 | 15,2 | 0,984 | 0,966 | 100,0% | 13016 / 1764 / 56 | nee |
| Ebbingedwinger | 98344083 | 2009 | 976 | 14,8 | 14,8 | 0,993 | 0,961 | 100,0% | 36972 / 460 / 20 | nee |

Samen: 212 gebouwen, 5543332 driehoeken op niveau 0 (alle tegelijk resident zou 412 MB zijn; in het spel staat hooguit vier keer niveau 0 tegelijk en nooit meer dan drie op het scherm), 296364 op niveau 1, mediane bouwtijd niveau 0 21 ms in node (in plakken van hooguit 8 ms).

## Nog niet gebouwd in deze categorieën (44 kandidaten, op oppervlak)

Grote of hoge gebouwen met een naam of minstens 28 m, geen kantoor, kerk of industrie (die horen bij andere opdrachten). Vervolg: voeg een spec toe in het passende groepsbestand en draai `node scripts/data/hero_stad2_sites.mjs`.

| Gebouw | OSM-way | Type | m2 | h | Jaar |
|---|---|---|---|---|---|
| Solidus Solutions | 47456496 | yes | 21681 | 19,5 | 1914 |
| Hornbach | 47459290 | retail | 11780 | 14,8 | 2002 |
| oRKZ | 47480228 | yes | 7017 | 26,8 | 1923 |
| Provinciehuis | 47468731 | civic | 6836 | 30,8 | 1995 |
| (zonder naam) | 270112914 | retail | 6311 | 30,9 | 2007 |
| Sociale Zaken en Werk | 131197590 | yes | 4386 | 27,2 | 2013 |
| Gerechtsgebouw | 47469213 | civic | 3931 | 29,1 | 1740 |
| Academiegebouw | 270166860 | university | 3904 | 64,5 | 1909 |
| (zonder naam) | 270099336 | retail | 3811 | 29,3 | 2002 |
| The Rock | 268554624 | commercial | 3550 | 14,8 | 1979 |
| (zonder naam) | 269493727 | retail | 3012 | 43,8 | 1994 |
| (zonder naam) | 270112643 | commercial | 2784 | 33,6 | 1979 |
| Forum Groningen | 1353687744 | public | 2312 | 52,9 | 2020 |
| Forum Groningen | 133261674 | public | 2310 | 52,9 | 2020 |
| (zonder naam) | 269671063 | commercial | 2210 | 34,1 | 1990 |
| Plus Ultra Groningen | 1392760295 | data_center | 1932 | 21,6 | 2023 |
| Pepergasthuis | 270166074 | apartments | 1682 | 19,7 | 1350 |
| Bytesnet d'ROOT | 588634808 | commercial | 1646 | 17,6 | 2019 |
| Provinciehuis | 47468737 | civic | 1615 | 42,3 | 1450 |
| De Rozenburg | 268620673 | commercial | 1556 | 15,9 | 1999 |
| Stadsschouwburg | 47469594 | yes | 1552 | 30,4 | 1883 |
| Atomion | 268554504 | commercial | 1422 | 15,1 | 1974 |
| Korenbeurs | 47470538 | retail | 1357 | 20,6 | 1865 |
| (zonder naam) | 268957141 | commercial | 1325 | 44,8 | 2009 |
| (zonder naam) | 270164500 | yes | 1311 | 33,7 | 1813 |
| Prinsenhof | 387662989 | yes | 1307 | 22,1 | 1450 |
| (zonder naam) | 270164700 | commercial | 1228 | 30,2 | 1958 |
| Hunzehuys | 1358376992 | commercial | 1151 | 34,5 | 1986 |
| (zonder naam) | 269669468 | commercial | 1074 | 33,5 | 1988 |
| (zonder naam) | 270164713 | yes | 1030 | 29 | 1250 |
| Magnalia Dei Kerk | 47479410 | yes | 959 | 17,9 | 1960 |
| Apostolisch Genootschap | 47478936 | yes | 936 | 14,7 | 1973 |
| Refajahkerk | 47479031 | yes | 914 | 15,2 | 1964 |
| (zonder naam) | 268957348 | commercial | 870 | 33,9 | 2008 |
| (zonder naam) | 269709175 | commercial | 869 | 50,2 | 1975 |
| Libertas | 983881233 | apartments | 829 | 20,6 | 2022 |
| Coendersborg | 47509452 | yes | 823 | 14,1 | 1800 |
| Treindienstleiding Groningen | 269672309 | yes | 795 | 14,7 | 1983 |
| (zonder naam) | 269669577 | commercial | 786 | 33,5 | 1986 |
| Bernlef | 47461045 | yes | 784 | 37,1 | 1971 |
| (zonder naam) | 270166180 | commercial | 764 | 32,1 | 1996 |
| Synagoge | 270166076 | synagogue | 750 | 22,3 | 1906 |
| De Kroon | 983517870 | apartments | 745 | 16,4 | 2023 |
| Hoendiepflat II | 269643061 | apartments | 700 | 20,9 | 1971 |

Bewust niet gedaan: kantoren (Gasunie-gebouw, Rijkskantoor, Menzistoren), kerken, het Stadsschouwburg, Forum en de Der Aa-kerk (staan al bij de eerste zeventien of horen bij erfgoed), de Oosterpoort en Vera (geen herkenbaar kaartgebouw met naam in de OSM-laag, alleen te vinden op plaats), bruggen (geen gebouwen; roadstructures3d.js), het Noorderplantsoen (geen benoemd gebouw groter dan de drempel; een theekoepel van 73 m2 is een prop).

## Wat geschat is

- Kleuren, ritme en gevelsoort van de gebouwen zonder `look`: uit bouwjaar en type, niet uit waarneming.
- Plaats van de entree: de langste gevel, het midden (geen waarneming).
- Hellende daken alleen waar de plattegrond bijna rechthoekig is; anders plat met parapet, ook als het echte dak schuin is (Harmonie, Noorderpoort, Minerva).
- Gevelplastiek (ornament, beeldhouwwerk), schoorstenen en dakkapellen ontbreken.

## Wat in Electron beoordeeld moet worden (niets is in beeld gezien)

1. Herkenbaarheid van de top vijf (Linnaeusborg, Energy Academy Europe, UMCG De Brug, House of Groningen, De Regentes) naast de foto-indruk; de galerij toont alleen vorm, omtrek en massa.
2. Frametijd bij het naderen van een dichte groep (Zernike, UMCG, Europapark, Paddepoel) met veel heroes tegelijk (hooguit drie op niveau 0, wel tientallen op niveau 1), en de bouwplakken (`census().hero.maxSliceMs`).
3. Het totale geheugen: `census().hero.residentMB` met veel stad-2-gebouwen in beeld.
4. De ruiten 's nachts (ruim een derde brandt) en de glazen gevels (`curtain`) tegen de zon.
5. Dat de herkenning op plaats en oppervlak geen verkeerd gebouw pakt (de koppeling vergelijkt zwaartepunt en oppervlak met de OSM-omtrek; de kaart van het spel kan een andere samenvoeging hebben).
6. Of de zes gedeelde materialen de gekozen kleuren goed weergeven (de wereldkleurpas trekt ze naar het ontwerpsysteem).

## Brongegevens en licentie

Kaartgegevens: OpenStreetMap-bijdragers (ODbL); BAG en 3D BAG: Kadaster / TU Delft (CC0, CC BY); straatbeeldwaarnemingen: Mapillary-bijdragers (CC BY-SA 4.0), alleen als beschreven data.
