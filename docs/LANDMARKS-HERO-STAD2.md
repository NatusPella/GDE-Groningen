# Hero-landmarks stad 2: onderwijs, zorg, cultuur, sport en hoogbouw

Gegenereerd door `node scripts/hero_stad2_doc.mjs` (cijfers gemeten in node, geen beeld). Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md);
de eerste zeventien: [LANDMARKS-HERO.md](LANDMARKS-HERO.md). Galerij met plattegrond, 3D en feedbackknoppen: [hero-stad2.html](hero-stad2.html). Issue: #1746 "Hero-landmarks stad 2: onderwijs, zorg, cultuur, sport en hoogbouw", epic #1460.

## Doel

Het maximale aantal herkenbare gebouwen van de stad Groningen als hero-model (eigen model op de ECHTE omtrek en hoogte, vier niveaus: 0 hero tot 60.000 driehoeken, 1 massa, 2 silhouet, 3 ver),
naast de zeventien van LANDMARKS-HERO.md, in de categorieën onderwijs, zorg, cultuur, sport, hoogbouw, winkels en hotels. Kantoren, erfgoed, steden buiten Groningen, stations en de oude zeventien
horen bij andere opdrachten en zijn hier niet gebouwd.

**Stand: 222 gebouwen, 134 daarvan met 15.000 driehoeken of meer op niveau 0, alle onder 60.000.** Niets hiervan is in beeld bekeken in het spel (geen Electron): zie "Wat nog beoordeeld moet worden".

## Bronnen

- **Omtrek:** OpenStreetMap (ODbL, Geofabrik-extract groningen-latest.osm.pbf, in de cel-bestanden van `data/cache/province`), de BAG-omtrek (Kadaster, CC0) zoals OSM hem draagt; vereenvoudigd tot de hoeken die ertoe doen (Douglas-Peucker, 0,4 m, daarna ruimer als er te veel hoeken overblijven), controle: Jaccard tegen de volle omtrek minstens 0,95 (`jac` hieronder).
- **Hoogte:** 3D BAG (`hmax`, boven maaiveld) via de sleutel `ref:bag`; `h50` (mediane dakhoogte) bepaalt de dakrand, het verschil is het liftdak of de mast. Zonder BAG-hoogte: de OSM-hoogte.
- **Uiterlijk:** de bouwtijd en het type (BAG/OSM) geven een preset (`herocity2_presets.js`); voor 22 gebouwen zijn waarnemingen uit Mapillary-straatbeeld vastgelegd als data (veld `look` in de groepsbestanden). Daarnaast zijn ruim 70 beelden voor andere gebouwen gedownload (zoekvak rond de entree of de straatzijde, beelden binnen 40 m van de gevel met de kijkrichting naar het gebouw, hooguit 8 zoekopdrachten per gebouw) en bekeken; ze gaven nog data voor een tiental extra gebouwen, maar de meeste tonen het gebouw niet of op te grote afstand (straatbeelden vanaf de weg, bomen ervoor) en gaven geen bruikbare data; die gebouwen (176) staan in de specs als `geschat: true` en zijn een schatting uit bouwjaar en type, dus niet onderbouwd.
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

### Onderwijs (universiteit, hogescholen, colleges en scholen) (42)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| College Europapark | 268957113 | 2013 | 1993 | 35 | 35,0 | 0,999 | 0,982 | 100,0% | 17280 / 676 / 32 | nee |
| Bernoulliborg | 833927800 | 2007 | 2852 | 32 | 32,0 | 1 | 1,000 | 100,0% | 26916 / 580 / 12 | ja |
| Universiteitsgebouw Broerstraat | 270163863 | 1985 | 3366 | 30,6 | 30,6 | 1 | 0,983 | 100,0% | 8544 / 1012 / 52 | nee |
| Calmershuis | 47469165 | 1250 | 258 | 29,4 | 29,4 | 1 | 0,982 | 100,0% | 26636 / 236 / 20 | nee |
| Collegegebouw Zuid | 268676006 | 1986 | 3218 | 27,4 | 27,4 | 0,997 | 0,980 | 100,0% | 15364 / 920 / 40 | nee |
| Heymansgebouw | 270143595 | 1901 | 1986 | 26,8 | 26,8 | 0,998 | 0,980 | 100,0% | 51360 / 1564 / 48 | nee |
| Academie Minerva | 47470495 | 1984 | 3432 | 26 | 26,0 | 0,996 | 0,980 | 100,0% | 55104 / 2228 / 48 | ja |
| Muntinggebouw | 47468772 | 2001 | 845 | 25,8 | 25,8 | 1 | 1,000 | 100,0% | 4456 / 524 / 44 | nee |
| Rölinggebouw | 47469174 | 1992 | 2011 | 25,7 | 25,7 | 0,999 | 0,970 | 100,0% | 11544 / 1060 / 56 | nee |
| Noorderpoort | 270114443 | 1892 | 3469 | 24,7 | 24,7 | 0,998 | 0,976 | 100,0% | 54368 / 2508 / 52 | ja |
| Praedinius Gymnasium (aanbouw) | 47469518 | 1915 | 735 | 23,6 | 23,6 | 0,998 | 0,970 | 100,0% | 51604 / 284 / 20 | nee |
| Nijenborgh | 268450371 | 1969 | 10673 | 22,9 | 22,9 | 0,998 | 0,977 | 100,0% | 34520 / 3896 / 56 | ja |
| Nieuwenhuisgebouw | 270143640 | 1936 | 977 | 21,4 | 21,4 | 0,994 | 0,982 | 100,0% | 42984 / 1012 / 44 | nee |
| Gomaruscollege bovenbouw | 47479654 | 1967 | 2341 | 21,4 | 21,4 | 0,998 | 0,969 | 100,0% | 18096 / 2192 / 44 | nee |
| Praedinius Gymnasium (hoofdgebouw) | 47469595 | 1882 | 1474 | 21,3 | 21,3 | 0,975 | 0,981 | 100,0% | 35044 / 612 / 40 | ja |
| Mercator | 268450366 | 1991 | 1348 | 20,7 | 20,7 | 1 | 0,999 | 100,0% | 15648 / 976 / 32 | nee |
| Universiteitsgebouw Oost | 269712248 | 1985 | 2619 | 20,5 | 20,5 | 0,995 | 0,977 | 100,0% | 11888 / 2048 / 56 | nee |
| Smitsborg | 268450386 | 2002 | 1187 | 20,3 | 20,3 | 0,985 | 1,000 | 100,0% | 5472 / 1084 / 52 | ja |
| Boumangebouw | 270144175 | 1899 | 735 | 19,7 | 19,7 | 0,986 | 0,974 | 100,0% | 32412 / 560 / 52 | nee |
| Noorderpoort Technologie & ICT | 47479678 | 1964 | 3770 | 19,3 | 19,3 | 0,994 | 1,000 | 100,0% | 8836 / 848 / 36 | ja |
| Menso Altingcollege | 47479709 | 1999 | 1431 | 19,1 | 19,1 | 1 | 1,000 | 100,0% | 8848 / 420 / 32 | nee |
| Kernfysisch Versneller Instituut | 47458765 | 1969 | 4897 | 19 | 19,0 | 0,999 | 0,982 | 100,0% | 11212 / 1460 / 32 | ja |
| Gadourekgebouw | 270143936 | 2014 | 460 | 18,8 | 18,8 | 0,995 | 0,960 | 100,0% | 41768 / 740 / 48 | nee |
| Gomaruscollege vmbo | 47479371 | 1996 | 2773 | 18,5 | 18,5 | 0,998 | 1,000 | 100,0% | 10356 / 484 / 52 | nee |
| Schoolgebouw Oranjewijk | 269642790 | 1957 | 4158 | 18,3 | 18,5 | 0,998 | 0,971 | 100,0% | 8752 / 1144 / 52 | nee |
| University College Groningen | 270111885 | 1934 | 1019 | 18 | 18,0 | 0,986 | 0,966 | 100,0% | 6496 / 816 / 28 | ja |
| Schoolgebouw 1915 | 47469552 | 1915 | 2767 | 17,8 | 17,8 | 0,996 | 0,975 | 100,0% | 50112 / 1804 / 36 | nee |
| Willem Lodewijk Gymnasium | 1474773795 | 1969 | 3368 | 17,5 | 17,5 | 0,998 | 0,978 | 100,0% | 14324 / 1712 / 48 | nee |
| Wiebengacomplex | 47469454 | 1997 | 8832 | 17,2 | 17,2 | 0,999 | 0,986 | 100,0% | 24452 / 2324 / 36 | nee |
| Aletta Jacobshal | 268450344 | 2010 | 5156 | 16,8 | 16,8 | 0,997 | 0,991 | 100,0% | 8448 / 760 / 40 | ja |
| Kamerlingh Onnes-gebouw | 47461186 | 1980 | 4247 | 15,7 | 15,7 | 1 | 0,991 | 100,0% | 9448 / 1016 / 28 | nee |
| Gomaruscollege (1975) | 47461267 | 1975 | 1971 | 15,3 | 15,3 | 0,995 | 1,000 | 100,0% | 9096 / 1588 / 44 | nee |
| Reitdiep College Leon van Gelder | 268554453 | 2004 | 2022 | 15,2 | 15,2 | 0,999 | 1,000 | 100,0% | 15248 / 1064 / 36 | nee |
| Schoolgebouw Oosterpark | 270055894 | 1955 | 1150 | 15,1 | 15,1 | 1 | 0,982 | 100,0% | 57624 / 712 / 36 | nee |
| Universiteitsgebouw Zernike Oost | 530585654 | 1981 | 7656 | 14,9 | 14,9 | 0,996 | 0,976 | 100,0% | 27136 / 4280 / 44 | nee |
| Coenraad Bron Center | 907001045 | 2021 | 575 | 14,4 | 14,4 | 1 | 1,000 | 100,0% | 3840 / 348 / 20 | nee |
| Kindcentrum Oosterpark | 816174888 | 2021 | 1066 | 14,1 | 14,1 | 0,996 | 0,982 | 100,0% | 4440 / 520 / 28 | nee |
| Marie Kamphuisborg | 268450362 | 1975 | 7304 | 13,8 | 13,8 | 0,998 | 0,978 | 100,0% | 25680 / 4264 / 40 | nee |
| Gomaruscollege onderbouw | 47479376 | 1967 | 2372 | 13,7 | 13,7 | 1 | 0,972 | 100,0% | 10312 / 1220 / 52 | nee |
| Schoolgebouw Gebouw A | 269672978 | 1958 | 1612 | 13,5 | 13,5 | 0,992 | 0,946 | 100,0% | 3972 / 784 / 44 | nee |
| Studentencentrum | 268450597 | 2001 | 558 | 13,1 | 13,1 | 1 | 0,994 | 100,0% | 2712 / 304 / 20 | nee |
| Schoolgebouw Gebouw B | 269669514 | 1992 | 1069 | 12,2 | 12,2 | 0,998 | 0,983 | 100,0% | 4164 / 572 / 44 | nee |

### Zorg (UMCG-terrein en andere zorggebouwen) (13)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| UMCG De Brug | 502518959 | 2005 | 5501 | 45,3 | 45,3 | 0,999 | 0,981 | 100,0% | 36216 / 3800 / 40 | ja |
| UMCG bedtoren | 502518947 | 1965 | 3284 | 33,4 | 33,4 | 0,996 | 0,964 | 100,0% | 35448 / 3856 / 52 | ja |
| UMCG Zusterhuis | 502518948 | 1938 | 2765 | 30,7 | 30,7 | 0,998 | 0,975 | 100,0% | 46428 / 1552 / 52 | ja |
| UMCG laboratorium | 502518946 | 1944 | 1010 | 24,4 | 24,4 | 0,998 | 0,979 | 100,0% | 6288 / 772 / 20 | nee |
| UMCG polikliniek | 270068906 | 1965 | 1597 | 24 | 24,0 | 0,998 | 0,970 | 100,0% | 6776 / 800 / 44 | nee |
| Huize Tavenier | 270164742 | 1904 | 414 | 20,2 | 20,2 | 0,996 | 0,985 | 100,0% | 16084 / 492 / 52 | nee |
| Protonentherapiecentrum | 1172724163 | 2018 | 2903 | 18,9 | 18,9 | 0,998 | 1,000 | 100,0% | 11480 / 260 / 24 | ja |
| Gezondheidscentrum Hoendiep | 269628731 | 1988 | 2505 | 18,7 | 18,7 | 0,998 | 0,978 | 100,0% | 9836 / 1196 / 36 | nee |
| Zorgcentrum Talma | 47479339 | 1990 | 1726 | 17,7 | 17,7 | 0,996 | 0,969 | 100,0% | 9540 / 1588 / 44 | nee |
| Verpleeghuis Blauwbörgje | 269551851 | 1975 | 3350 | 17,6 | 17,6 | 1 | 0,981 | 100,0% | 11940 / 1464 / 36 | nee |
| UMCG Singelgebouw | 262199102 | 1948 | 1283 | 14,7 | 14,7 | 0,996 | 0,964 | 100,0% | 39560 / 1352 / 44 | ja |
| UMCG dienstgebouw | 270070122 | 1965 | 492 | 14,4 | 14,4 | 1 | 0,948 | 100,0% | 2488 / 248 / 12 | nee |
| UMCG Poortgebouw | 270069014 | 1900 | 528 | 14,1 | 14,1 | 0,995 | 0,944 | 100,0% | 36880 / 704 / 44 | nee |

### Cultuur, winkels en hotels (44)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| Kantoortoren 1975 | 269709175 | 1975 | 869 | 50,2 | 50,2 | 1 | 0,975 | 100,0% | 12304 / 1412 / 48 | nee |
| Kantoorblok Europapark | 268957141 | 2009 | 1325 | 44,8 | 44,8 | 1 | 1,000 | 100,0% | 36436 / 1484 / 48 | nee |
| Winkelblok 1994 | 269493727 | 1994 | 3012 | 43,8 | 43,8 | 1 | 0,992 | 100,0% | 11928 / 1240 / 40 | nee |
| Gebouw Oosterstraat | 270166073 | 1964 | 1027 | 40,3 | 40,3 | 0,991 | 0,961 | 100,0% | 13476 / 1700 / 44 | nee |
| Kantoorblok Stationsgebied Oost | 1358376992 | 1986 | 1151 | 34,5 | 34,5 | 1 | 0,957 | 100,0% | 14280 / 1576 / 48 | nee |
| Kantoorblok Stationsgebied West | 1358376991 | 1986 | 603 | 34,5 | 34,5 | 0,989 | 0,943 | 100,0% | 12000 / 1868 / 52 | nee |
| Kantoorblok 1990 | 269671063 | 1990 | 2210 | 34,1 | 34,1 | 0,997 | 1,000 | 100,0% | 26840 / 1496 / 48 | nee |
| Kantoorblok 2008 | 268957348 | 2008 | 870 | 33,9 | 33,9 | 1 | 1,000 | 100,0% | 16180 / 1040 / 48 | nee |
| Kantoorblok 1979 | 270112643 | 1979 | 2784 | 33,6 | 33,6 | 0,993 | 0,975 | 100,0% | 21396 / 3452 / 36 | nee |
| Kantoorblok 1988 | 269669468 | 1988 | 1074 | 33,5 | 33,5 | 0,994 | 0,975 | 100,0% | 5908 / 740 / 36 | nee |
| Kantoorblok 1986 | 269669577 | 1986 | 786 | 33,5 | 33,5 | 0,998 | 0,980 | 100,0% | 9120 / 1136 / 44 | nee |
| Kantoorblok 1996 | 270166180 | 1996 | 764 | 32,1 | 32,1 | 0,995 | 1,000 | 100,0% | 12896 / 404 / 24 | nee |
| Graanfabriek | 269780489 | 1970 | 3082 | 31,1 | 31,1 | 1 | 0,988 | 100,0% | 27124 / 284 / 36 | nee |
| Winkelblok Zuidoost | 270112914 | 2007 | 6311 | 30,9 | 30,9 | 0,991 | 0,995 | 100,0% | 9588 / 688 / 32 | nee |
| Kantoorblok 1958 | 270164700 | 1958 | 1228 | 30,2 | 30,2 | 0,996 | 0,962 | 100,0% | 6764 / 876 / 40 | nee |
| Martini Staete | 370850293 | 2002 | 1067 | 29,4 | 29,4 | 0,995 | 0,985 | 100,0% | 8492 / 1368 / 52 | nee |
| Winkelblok Noord | 270099336 | 2002 | 3811 | 29,3 | 29,3 | 1 | 0,991 | 100,0% | 7224 / 628 / 32 | nee |
| Hotel Zuidwest | 453936500 | 2017 | 2951 | 28,3 | 28,3 | 0,999 | 0,999 | 100,0% | 19888 / 1680 / 40 | nee |
| Gemeentekantoor Zuid | 131197590 | 2013 | 4386 | 27,2 | 27,2 | 1 | 1,000 | 100,0% | 24276 / 356 / 24 | nee |
| Noordelijk Trade Centre | 269642864 | 1991 | 1232 | 26,5 | 26,5 | 0,997 | 1,000 | 100,0% | 9508 / 356 / 28 | nee |
| Hete Kolen | 492405580 | 2015 | 1336 | 26,4 | 26,4 | 1 | 0,969 | 100,0% | 6552 / 356 / 24 | nee |
| De Brink | 503540706 | 2016 | 1872 | 26,3 | 26,3 | 0,997 | 1,000 | 100,0% | 17376 / 680 / 36 | nee |
| De Studio | 269785372 | 1988 | 4809 | 23,9 | 23,9 | 0,994 | 0,983 | 100,0% | 4460 / 404 / 44 | nee |
| Poppodium aan de Oosterstraat | 270164610 | 1325 | 630 | 23,9 | 23,9 | 0,985 | 0,952 | 100,0% | 39552 / 532 / 24 | nee |
| Retailpark Noord | 29091243 | 2005 | 27777 | 22,9 | 22,9 | 1 | 0,995 | 100,0% | 7720 / 524 / 36 | ja |
| De Faun | 270164712 | 1935 | 684 | 22,7 | 22,7 | 0,993 | 0,983 | 100,0% | 34124 / 380 / 32 | nee |
| Datacentrum Noord | 1392760295 | 2023 | 1932 | 21,6 | 21,6 | 1 | 0,999 | 100,0% | 2420 / 212 / 12 | nee |
| Concertzaal Oosterpoort | 269711283 | 1978 | 1937 | 21,1 | 21,1 | 0,998 | 0,983 | 100,0% | 6224 / 1164 / 48 | nee |
| Concertzaal Oosterpoort (vleugel) | 269711285 | 1978 | 1350 | 21,1 | 21,1 | 0,999 | 0,988 | 100,0% | 7224 / 1472 / 48 | nee |
| Concertzaal Oosterpoort (kantoor) | 269709055 | 1990 | 778 | 20,9 | 20,9 | 1 | 0,983 | 100,0% | 4008 / 388 / 32 | nee |
| DOT | 298006467 | 2013 | 1128 | 20,8 | 20,0 | 0,987 | 1,000 | 100,0% | 2956 / 536 / 40 | nee |
| Woonwinkelcentrum Vesta | 268619947 | 1991 | 12715 | 19,8 | 19,8 | 0,994 | 0,995 | 100,0% | 10312 / 1412 / 56 | nee |
| Hotel Binnenstad | 270164644 | 1999 | 596 | 19,6 | 19,6 | 0,994 | 0,981 | 100,0% | 6000 / 892 / 36 | nee |
| Het Kwadraat | 269780468 | 1993 | 6978 | 19,4 | 19,4 | 0,998 | 0,987 | 100,0% | 12284 / 1592 / 48 | nee |
| MAAS | 270164334 | 1650 | 655 | 18,4 | 18,4 | 1 | 0,972 | 100,0% | 10796 / 136 / 20 | nee |
| Puddingfabriek | 269669663 | 1931 | 1090 | 18,4 | 18,4 | 0,998 | 0,973 | 100,0% | 41864 / 932 / 56 | nee |
| Navigator | 655655120 | 2012 | 1638 | 18,4 | 18,4 | 0,998 | 0,999 | 100,0% | 12900 / 388 / 32 | nee |
| Bedrijfsgebouw Zernike | 588634808 | 2019 | 1646 | 17,6 | 17,6 | 1 | 1,000 | 100,0% | 8764 / 420 / 12 | nee |
| Bedrijfsgebouw Zuidwest | 268620673 | 1999 | 1556 | 15,9 | 15,9 | 0,996 | 1,000 | 100,0% | 11496 / 1048 / 32 | nee |
| Bedrijfsgebouw Zernike West | 268554504 | 1974 | 1422 | 15,1 | 15,1 | 0,997 | 0,984 | 100,0% | 4184 / 504 / 28 | nee |
| De Machinefabriek | 270068890 | 1915 | 1578 | 14,8 | 14,2 | 0,996 | 0,979 | 100,0% | 19320 / 400 / 40 | nee |
| Bouwmarkt Oost | 47459290 | 2002 | 11780 | 14,8 | 14,8 | 0,999 | 0,994 | 100,0% | 9232 / 1100 / 40 | nee |
| Bedrijfsgebouw Zernikelaan | 268554624 | 1979 | 3550 | 14,8 | 14,8 | 0,991 | 0,980 | 100,0% | 8592 / 760 / 36 | nee |
| Winkelcentrum Lewenborg | 269062937 | 1977 | 10236 | 14 | 14,0 | 0,994 | 1,000 | 100,0% | 9396 / 1828 / 40 | nee |

### Sport (zwembaden, hallen) (13)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| Expositie- en sporthal Martiniplaza | 47479531 | 1970 | 16452 | 24,1 | 24,1 | 0,999 | 1,000 | 100,0% | 14200 / 2292 / 52 | ja |
| Noorderbad | 47463983 | 1930 | 1284 | 23 | 23,0 | 0,989 | 0,972 | 100,0% | 3500 / 516 / 52 | nee |
| Universiteitssportcentrum | 268450381 | 2008 | 6722 | 18,6 | 18,6 | 0,995 | 0,999 | 100,0% | 6032 / 892 / 48 | ja |
| Sporthal Lewenborg | 269069247 | 2010 | 1746 | 18,2 | 18,2 | 1 | 1,000 | 100,0% | 2692 / 384 / 36 | nee |
| Topzorg Sportcentrum | 530570917 | 2018 | 2115 | 17,9 | 17,9 | 1 | 1,000 | 100,0% | 2816 / 212 / 24 | nee |
| Gymzalen Violenstraat | 453861120 | 2015 | 524 | 16,8 | 16,8 | 0,996 | 1,000 | 100,0% | 1704 / 352 / 40 | nee |
| Helperzwembad | 47479279 | 1930 | 2184 | 16,1 | 16,1 | 0,996 | 0,999 | 100,0% | 2464 / 468 / 32 | nee |
| Sportcentrum Europapark | 530567546 | 2019 | 3826 | 16,1 | 16,1 | 1 | 0,999 | 100,0% | 4744 / 468 / 28 | nee |
| Sportcentrum Kardinge | 269069955 | 1993 | 25743 | 15,4 | 15,4 | 0,998 | 1,000 | 100,0% | 4116 / 964 / 44 | nee |
| Sportcentrum Oost | 269125756 | 2006 | 3516 | 15,1 | 15,1 | 1 | 0,999 | 100,0% | 3524 / 332 / 28 | nee |
| Sporthal Vinkhuizen | 268555161 | 1968 | 1967 | 11,4 | 11,4 | 1 | 0,999 | 100,0% | 1848 / 232 / 20 | nee |
| Sporthal Beijum | 269132304 | 1979 | 1982 | 10,9 | 10,9 | 0,998 | 1,000 | 100,0% | 2912 / 908 / 48 | nee |
| Roeivereniging | 47470376 | 1992 | 965 | 10,4 | 10,4 | 0,996 | 1,000 | 100,0% | 2896 / 356 / 28 | nee |

### Hoogbouw (woontorens, flats, torens) (110)

| Gebouw | OSM-way | Jaar | m2 | h BAG | h model | jac | dak | dekking | tri 0 / 1 / 3 | Mapillary |
|---|---|---|---|---|---|---|---|---|---|---|
| De Groenling | 161908697 | 2013 | 2407 | 62,4 | 62,4 | 0,997 | 0,969 | 100,0% | 25440 / 2160 / 32 | nee |
| Woontoren 269672849 | 269672849 | 2008 | 544 | 56,7 | 56,7 | 0,998 | 0,978 | 100,0% | 40920 / 1468 / 32 | nee |
| Dinkelpark | 117689186 | 2008 | 3784 | 55,3 | 55,3 | 0,988 | 0,980 | 100,0% | 57364 / 3836 / 56 | nee |
| Fortuna | 268554425 | 2007 | 1354 | 53,9 | 53,9 | 1 | 0,988 | 100,0% | 34120 / 872 / 12 | nee |
| Beukenhorst | 648569191 | 2019 | 425 | 52,5 | 52,5 | 0,974 | 0,971 | 100,0% | 38648 / 2300 / 40 | nee |
| Woontoren 385911761 | 385911761 | 2015 | 4808 | 51,7 | 51,7 | 0,985 | 0,961 | 100,0% | 59832 / 1940 / 28 | nee |
| Woldring Locatie | 631753907 | 2019 | 3466 | 51,1 | 51,1 | 0,999 | 0,964 | 100,0% | 57896 / 2148 / 36 | ja |
| Woontoren 542701236 | 542701236 | 2018 | 474 | 50,5 | 50,5 | 1 | 0,983 | 100,0% | 53692 / 1284 / 24 | nee |
| Upsilon | 465911983 | 2017 | 2641 | 48,7 | 48,7 | 1 | 0,986 | 100,0% | 50076 / 4104 / 40 | ja |
| Woontoren 908459782 | 908459782 | 2023 | 634 | 46,1 | 46,1 | 0,997 | 0,980 | 100,0% | 49056 / 788 / 24 | nee |
| Groenesteinflat | 47509566 | 1971 | 1290 | 45,4 | 45,4 | 1 | 0,967 | 100,0% | 32024 / 2772 / 56 | nee |
| Vondelflat | 268675853 | 1970 | 1429 | 43,6 | 43,6 | 0,989 | 0,975 | 100,0% | 29904 / 2292 / 36 | nee |
| Woontoren 908459777 | 908459777 | 2023 | 585 | 43,4 | 43,4 | 1 | 0,982 | 100,0% | 48984 / 776 / 12 | nee |
| Aquamarijnflat | 268490850 | 1973 | 696 | 43,1 | 43,1 | 1 | 0,970 | 100,0% | 18360 / 1592 / 28 | nee |
| Scholeksterflat | 268490859 | 1972 | 691 | 43,1 | 43,1 | 1 | 0,961 | 100,0% | 18660 / 1592 / 28 | nee |
| Kievitflat | 268490853 | 1972 | 698 | 43 | 43,0 | 0,999 | 0,978 | 100,0% | 18408 / 1412 / 28 | nee |
| Reigerflat | 268490856 | 1972 | 687 | 43 | 43,0 | 0,999 | 0,990 | 100,0% | 18060 / 1412 / 28 | nee |
| Bergeendflat | 268490851 | 1972 | 687 | 42,9 | 42,9 | 1 | 0,960 | 100,0% | 18636 / 1592 / 28 | nee |
| Leeuwerikflat | 268490854 | 1972 | 700 | 42,9 | 42,9 | 0,999 | 0,964 | 100,0% | 18336 / 1412 / 28 | nee |
| Villaparkflat | 268698313 | 1965 | 524 | 42,6 | 42,6 | 0,998 | 0,968 | 100,0% | 15676 / 2084 / 56 | nee |
| Woontoren 268699149 | 268699149 | 2001 | 622 | 40 | 40,0 | 0,981 | 0,975 | 100,0% | 43060 / 1788 / 44 | nee |
| Berberistoren | 47461190 | 1997 | 533 | 39,9 | 39,9 | 1 | 0,988 | 100,0% | 15056 / 1760 / 28 | nee |
| Westertoren | 270111601 | 1970 | 479 | 38,9 | 38,9 | 1 | 0,961 | 100,0% | 9908 / 1532 / 36 | nee |
| Gebouw 395047879 | 395047879 | 2013 | 1361 | 38,4 | 38,4 | 0,997 | 0,965 | 100,0% | 11896 / 1184 / 48 | nee |
| Palladium | 268554452 | 2007 | 596 | 38,3 | 38,3 | 1 | 0,944 | 100,0% | 47720 / 680 / 12 | nee |
| De Fonteine | 268675803 | 2009 | 638 | 37,8 | 37,8 | 1 | 1,000 | 100,0% | 55304 / 680 / 12 | nee |
| Mercado | 984687991 | 2023 | 1006 | 37,2 | 37,2 | 1 | 0,968 | 100,0% | 53216 / 548 / 24 | nee |
| Bernlef | 47461045 | 1971 | 784 | 37,1 | 37,1 | 1 | 0,974 | 100,0% | 48768 / 2020 / 40 | nee |
| Kleine Beer | 269495761 | 2013 | 1297 | 36,6 | 36,6 | 1 | 0,968 | 100,0% | 41544 / 632 / 12 | nee |
| Hotel 376679361 | 376679361 | 2015 | 1906 | 36,5 | 36,5 | 0,996 | 0,999 | 100,0% | 29028 / 2100 / 32 | nee |
| Archipelflat | 270091849 | 1994 | 1541 | 36,4 | 36,4 | 1 | 0,986 | 100,0% | 31652 / 2016 / 40 | nee |
| Niemeyer | 269643054 | 1904 | 5451 | 36 | 36,0 | 1 | 0,990 | 100,0% | 43508 / 2720 / 40 | ja |
| Woontoren 984692574 | 984692574 | 2022 | 1633 | 36 | 36,0 | 1 | 0,977 | 100,0% | 36516 / 1448 / 32 | nee |
| Campus Zonnelaan | 439773443 | 2016 | 1408 | 36 | 36,0 | 1 | 0,970 | 100,0% | 30300 / 952 / 20 | nee |
| Gebouw 269643055 | 269643055 | 1904 | 6406 | 35,9 | 35,9 | 0,999 | 0,986 | 100,0% | 20712 / 1772 / 56 | nee |
| Utopia | 269493766 | 1971 | 1734 | 34,6 | 34,6 | 0,997 | 0,968 | 100,0% | 31956 / 3988 / 40 | nee |
| Dragant | 269493603 | 1970 | 1087 | 34,6 | 34,6 | 0,997 | 0,981 | 100,0% | 21984 / 2136 / 44 | nee |
| Acero | 269493602 | 1970 | 905 | 34,6 | 34,6 | 1 | 0,974 | 100,0% | 17844 / 1332 / 12 | nee |
| Cornus | 269493601 | 1969 | 880 | 34,5 | 34,5 | 0,971 | 0,957 | 100,0% | 22068 / 1716 / 28 | nee |
| Woontoren 270144197 | 270144197 | 1890 | 837 | 34,5 | 34,5 | 0,996 | 0,966 | 100,0% | 10380 / 988 / 48 | nee |
| Dondersflat | 47479405 | 1963 | 1174 | 34,4 | 34,4 | 0,998 | 0,988 | 100,0% | 19636 / 924 / 32 | nee |
| Admiraal de Ruyter | 269643060 | 1976 | 1438 | 34,2 | 34,2 | 0,999 | 0,954 | 100,0% | 26724 / 2716 / 52 | nee |
| Hotel 270070998 | 270070998 | 2001 | 614 | 34,1 | 34,1 | 0,999 | 0,999 | 100,0% | 11764 / 440 / 12 | nee |
| Hoog Paddepoel | 47468673 | 1972 | 1077 | 33,8 | 33,8 | 1 | 0,957 | 100,0% | 21168 / 1128 / 20 | nee |
| Hotel 661573903 | 661573903 | 2020 | 1080 | 33,5 | 33,5 | 1 | 1,000 | 100,0% | 13448 / 704 / 32 | nee |
| Hotel 270164601 | 270164601 | 1960 | 1546 | 33,3 | 33,3 | 0,998 | 1,000 | 100,0% | 17904 / 592 / 32 | nee |
| Woontoren 150777129 | 150777129 | 2002 | 2328 | 33 | 33,0 | 0,995 | 0,984 | 100,0% | 55192 / 1532 / 28 | nee |
| Hoendiepflat I | 269642946 | 1966 | 794 | 32,9 | 32,9 | 1 | 0,958 | 100,0% | 17664 / 1336 / 32 | nee |
| Woontoren 268643942 | 268643942 | 1964 | 1427 | 32,7 | 32,7 | 1 | 0,931 | 100,0% | 28824 / 1864 / 40 | nee |
| Planetenflat | 47461120 | 1973 | 693 | 32,6 | 32,6 | 0,997 | 0,976 | 100,0% | 13952 / 1352 / 36 | nee |
| Woontoren 269555648 | 269555648 | 1974 | 708 | 32,6 | 32,6 | 0,998 | 1,000 | 100,0% | 11304 / 1312 / 40 | nee |
| Woontoren 269062932 | 269062932 | 1971 | 1243 | 32,4 | 32,4 | 0,999 | 0,991 | 100,0% | 28164 / 2284 / 36 | nee |
| Woontoren 269493754 | 269493754 | 1979 | 1395 | 32,3 | 32,3 | 0,997 | 0,949 | 100,0% | 26540 / 1700 / 28 | nee |
| Saffierflat | 268490857 | 1973 | 1630 | 32,2 | 32,2 | 0,973 | 0,971 | 100,0% | 26836 / 1488 / 28 | nee |
| Goudflat | 268554426 | 1970 | 1498 | 32,2 | 32,2 | 0,992 | 0,961 | 100,0% | 27568 / 1356 / 28 | nee |
| Stad en Lande | 268490860 | 1969 | 1502 | 32,2 | 32,2 | 0,998 | 0,953 | 100,0% | 27336 / 1504 / 28 | nee |
| Veldspaat | 268554456 | 1972 | 3870 | 32,1 | 32,1 | 0,983 | 0,980 | 100,0% | 37436 / 1832 / 36 | nee |
| Parelflat | 268490855 | 1972 | 1684 | 32,1 | 32,1 | 0,987 | 1,000 | 100,0% | 29688 / 2500 / 36 | nee |
| De Ommelanden | 268490852 | 1970 | 1496 | 32,1 | 32,1 | 0,998 | 0,961 | 100,0% | 27208 / 1356 / 28 | nee |
| Metaalflat | 268554451 | 1970 | 1489 | 32 | 32,0 | 0,991 | 0,970 | 100,0% | 27276 / 1504 / 28 | nee |
| Wielewaalflat | 47463585 | 1957 | 836 | 32 | 32,0 | 0,991 | 0,963 | 100,0% | 15400 / 1412 / 44 | nee |
| Woontoren 269709531 | 269709531 | 2000 | 1021 | 31,9 | 31,9 | 0,995 | 0,959 | 100,0% | 45696 / 1036 / 36 | nee |
| Woontoren 269062926 | 269062926 | 1979 | 955 | 31,9 | 31,9 | 0,99 | 1,000 | 100,0% | 13900 / 1424 / 36 | nee |
| Woontoren 268462231 | 268462231 | 2011 | 672 | 31,9 | 31,9 | 1 | 0,956 | 100,0% | 47112 / 880 / 20 | nee |
| de Branding | 47475620 | 2001 | 568 | 31,8 | 31,8 | 0,986 | 0,981 | 100,0% | 57824 / 764 / 28 | nee |
| Woontoren 268462300 | 268462300 | 2011 | 673 | 31,7 | 31,7 | 1 | 0,955 | 100,0% | 46944 / 880 / 20 | nee |
| Woontoren 270055905 | 270055905 | 2012 | 844 | 31,3 | 31,3 | 1 | 0,973 | 100,0% | 44372 / 884 / 12 | nee |
| De Es | 494732851 | 2016 | 2320 | 31 | 31,0 | 0,995 | 0,996 | 100,0% | 44564 / 1412 / 24 | nee |
| Woontoren 269709598 | 269709598 | 2000 | 586 | 30,7 | 30,7 | 0,984 | 0,967 | 100,0% | 45736 / 1260 / 44 | nee |
| Leyhoeve | 528131307 | 2018 | 6397 | 30,3 | 30,3 | 0,999 | 0,976 | 100,0% | 50964 / 3856 / 56 | nee |
| Woontoren 270055928 | 270055928 | 1957 | 451 | 30,3 | 30,3 | 0,992 | 0,939 | 100,0% | 10480 / 972 / 20 | nee |
| Woontoren 268645203 | 268645203 | 2008 | 1140 | 30,1 | 30,1 | 0,999 | 0,979 | 100,0% | 51544 / 972 / 36 | nee |
| de Waterman | 47468627 | 1974 | 1012 | 30,1 | 30,1 | 1 | 0,992 | 100,0% | 15352 / 548 / 24 | nee |
| Woontoren 268651462 | 268651462 | 1975 | 841 | 30 | 30,0 | 1 | 0,980 | 100,0% | 17508 / 2428 / 44 | nee |
| Avondsterflat | 269553911 | 1974 | 1014 | 30 | 30,0 | 1 | 0,995 | 100,0% | 15376 / 548 / 12 | nee |
| Woontoren 268651464 | 268651464 | 1975 | 855 | 29,9 | 29,9 | 1 | 0,964 | 100,0% | 17592 / 2536 / 44 | nee |
| Woontoren 268651465 | 268651465 | 1975 | 861 | 29,9 | 29,9 | 1 | 0,954 | 100,0% | 17088 / 2296 / 44 | nee |
| Woontoren 911692443 | 911692443 | 2021 | 615 | 29,9 | 29,9 | 1 | 1,000 | 100,0% | 42304 / 452 / 24 | nee |
| Woontoren 268651422 | 268651422 | 1975 | 1249 | 29,9 | 29,9 | 0,984 | 0,979 | 100,0% | 16232 / 1656 / 28 | nee |
| Spicaflat | 47465995 | 1974 | 1014 | 29,9 | 29,9 | 1 | 1,000 | 100,0% | 15280 / 548 / 12 | nee |
| Gebouw 269068737 | 269068737 | 1980 | 3495 | 29,5 | 29,5 | 0,998 | 0,975 | 100,0% | 22736 / 2876 / 56 | nee |
| Morgensterflat | 269493719 | 1970 | 2366 | 29,4 | 29,4 | 1 | 0,956 | 100,0% | 34648 / 1244 / 28 | nee |
| Hotel 269645883 | 269645883 | 1974 | 1192 | 29,4 | 29,4 | 0,981 | 0,999 | 100,0% | 16312 / 1968 / 52 | nee |
| Polluxflat | 269493680 | 1969 | 2381 | 29,3 | 29,3 | 0,999 | 0,945 | 100,0% | 34360 / 1244 / 32 | nee |
| Castorflat | 269493703 | 1969 | 2349 | 29,3 | 29,3 | 0,999 | 0,972 | 100,0% | 34456 / 1244 / 28 | nee |
| Woontoren 984674451 | 984674451 | 2022 | 776 | 29,3 | 29,3 | 1 | 0,973 | 100,0% | 50352 / 996 / 40 | nee |
| Gebouw 395047877 | 395047877 | 2015 | 1247 | 29,3 | 29,3 | 0,992 | 0,990 | 100,0% | 7468 / 732 / 32 | nee |
| Woontoren 984674450 | 984674450 | 2022 | 777 | 29,2 | 29,2 | 1 | 0,982 | 100,0% | 50424 / 996 / 40 | nee |
| Gebouw 270164411 | 270164411 | 1963 | 1273 | 29,1 | 29,1 | 0,996 | 0,986 | 100,0% | 6504 / 676 / 40 | nee |
| Woontoren 269780320 | 269780320 | 1965 | 1420 | 28,8 | 28,8 | 0,995 | 0,976 | 100,0% | 20784 / 2092 / 52 | nee |
| Gebouw 270165267 | 270165267 | 1909 | 2399 | 28,3 | 28,3 | 0,999 | 0,968 | 100,0% | 7936 / 1220 / 44 | nee |
| Gebouw 47500245 | 47500245 | 1982 | 4287 | 28,1 | 28,1 | 0,997 | 0,996 | 100,0% | 55932 / 3172 / 56 | nee |
| Woontoren 269669102 | 269669102 | 1961 | 627 | 28 | 28,0 | 1 | 0,958 | 100,0% | 14856 / 1276 / 28 | nee |
| Nebo | 47479377 | 1962 | 1078 | 27,8 | 27,8 | 0,994 | 0,955 | 100,0% | 19464 / 1840 / 40 | nee |
| Titaniumflat | 268554455 | 1975 | 1294 | 26,8 | 26,8 | 0,999 | 1,000 | 100,0% | 14152 / 920 / 24 | nee |
| Superlofts | 779821459 | 2021 | 936 | 25,6 | 25,6 | 0,997 | 0,984 | 100,0% | 49272 / 908 / 24 | nee |
| De Frontier | 268841014 | 2009 | 3517 | 24,8 | 24,8 | 0,997 | 0,965 | 100,0% | 37884 / 1716 / 52 | ja |
| Venusflat | 47461017 | 1997 | 1860 | 22,8 | 22,8 | 0,996 | 0,976 | 100,0% | 53016 / 2152 / 44 | nee |
| Auke Brugmanflat | 47469677 | 1960 | 1203 | 22,2 | 22,2 | 1 | 0,988 | 100,0% | 13804 / 836 / 40 | nee |
| Hoendiepflat II | 269643061 | 1971 | 700 | 20,9 | 20,9 | 0,99 | 0,957 | 100,0% | 36824 / 1368 / 36 | nee |
| Libertas | 983881233 | 2022 | 829 | 20,6 | 20,6 | 1 | 1,000 | 100,0% | 54632 / 404 / 12 | nee |
| Callisto | 269493750 | 2010 | 1060 | 20,1 | 20,1 | 0,988 | 0,969 | 100,0% | 53624 / 824 / 24 | nee |
| Korrezoom | 220563026 | 2010 | 2468 | 19,2 | 19,2 | 0,999 | 0,973 | 100,0% | 51120 / 2284 / 48 | nee |
| De Jakobijn | 536984725 | 2017 | 1564 | 19 | 19,0 | 1 | 0,986 | 100,0% | 41772 / 372 / 12 | nee |
| Talmahuis | 47479737 | 1991 | 1192 | 18,3 | 18,3 | 0,999 | 0,987 | 100,0% | 38868 / 988 / 36 | nee |
| Bloemhof | 127070919 | 2010 | 1842 | 17,8 | 17,8 | 0,993 | 0,981 | 100,0% | 40728 / 640 / 24 | nee |
| Helperberg | 268682632 | 2007 | 889 | 17,1 | 17,1 | 0,994 | 0,980 | 100,0% | 34480 / 564 / 24 | nee |
| De Kroon | 983517870 | 2023 | 745 | 16,4 | 16,4 | 0,999 | 0,994 | 100,0% | 38920 / 296 / 12 | nee |
| Menno Lutterhuis | 47479476 | 1962 | 2044 | 15,2 | 15,2 | 0,984 | 0,966 | 100,0% | 15976 / 2052 / 44 | nee |
| Ebbingedwinger | 98344083 | 2009 | 976 | 14,8 | 14,8 | 0,993 | 0,961 | 100,0% | 36972 / 460 / 20 | nee |

Samen: 222 gebouwen, 5254000 driehoeken op niveau 0 (alle tegelijk resident zou 391 MB zijn; in het spel staat hooguit vier keer niveau 0 tegelijk en nooit meer dan drie op het scherm), 285836 op niveau 1, mediane bouwtijd niveau 0 15 ms in node (in plakken van hooguit 8 ms).

## Nog niet gebouwd in deze categorieën (6 kandidaten, op oppervlak)

Grote of hoge gebouwen met een naam of minstens 28 m, geen kantoor, kerk of industrie (die horen bij andere opdrachten). Vervolg: voeg een spec toe in het passende groepsbestand en draai `node scripts/data/hero_stad2_sites.mjs`.

| Gebouw | OSM-way | Type | m2 | h | Jaar |
|---|---|---|---|---|---|
| oRKZ | 47480228 | yes | 7017 | 26,8 | 1923 |
| (zonder naam) | 518569490 | yes | 2688 | 53,3 | 1976 |
| Goudriaan | 269669156 | apartments | 1437 | 18,8 | 2008 |
| Magnalia Dei Kerk | 47479410 | yes | 959 | 17,9 | 1960 |
| Apostolisch Genootschap | 47478936 | yes | 936 | 14,7 | 1973 |
| Refajahkerk | 47479031 | yes | 914 | 15,2 | 1964 |

Bewust niet gedaan (en zie 'Overgedragen aan bestaande modellen'): kantoren (Gasunie-gebouw, Rijkskantoor, Menzistoren), kerken, het Stadsschouwburg, Forum en de Der Aa-kerk (staan al bij de eerste zeventien of horen bij erfgoed), de Oosterpoort en Vera (geen herkenbaar kaartgebouw met naam in de OSM-laag, alleen te vinden op plaats), bruggen (geen gebouwen; roadstructures3d.js), het Noorderplantsoen (geen benoemd gebouw groter dan de drempel; een theekoepel van 73 m2 is een prop).

## Daken (3D BAG-dakvlakken en dakplan)

Het dak volgt de 3D BAG-dakvlakken (`data/world/3dbag_dak.json.gz` van branch v077-g-realisme, alleen gelezen, geen download: per pand vorm, goot, nok en nokrichting): 195 van 222 gebouwen hebben volgens de data een **plat dak** (de gebouwen die ik eerder op de BAG-klasse `slanted` schuin maakte, waren bijna allemaal plat met een liftkop), 27 een schuin dak (zadel, schild, mansarde of lessenaar). De goot ligt op de datagoot en de nok op de datanok (een toren erboven reikt tot de BAG-hoogte); de plattegrond wordt in vleugels gesneden met het dakplan van `roofwings.js` (kopie in `herocity2_wings.js`, uit branch v077-g-realisme; L-, T- en U-vormen, de nokrichting van de hoofdvleugel volgens de data, schildeinden bij schild- en mansardedaken; zo nodig op een grovere omtrek tot 2 m en tot 40 rasterlijnen en 8 vleugels, overspanning tot 250 m). Het dakplan wordt bij het maken van de data uitgerekend en in `herocity2_data.js` bewaard (`rp`): de zoektocht in het raster was de langste bouwstap. Elke vleugel is een gesloten schil; wat geen vleugel dekt blijft plat. Platte daken staan op de goot van de data (`eave`) in plaats van op `h50`. minerva, hotel_zuidwest houden een plat dak: de plattegrond draagt geen dakplan (te weinig wing-dekking).

**Toets** (`scripts/hero_stad2_test.mjs`): dakklasse (plat of schuin) en nokrichting van de hoofdvleugel (binnen 15 graden, modulo 180) tegen de dakdata per gebouw, minstens 90% overeenkomst (nu `218 van 222 gebouwen (98%), nokrichting 23 van 25`), de goot binnen 1 m van de datagoot, de nok binnen 1 m van de datanok of een toren erboven. De gable of schild per vleugel en de helling per vlak (LoD 2.2) zijn niet apart getoetst: de data geeft alleen de vorm van het pand, niet per vleugel.

## Entree

De entree ligt op een OSM-ingang (`entrance=*` uit `groningen-latest.osm.pbf`, gelezen met `scripts/data/osm_pbf_nodes.mjs`; een ingangsknoop binnen 3 m van de omtrek, liefst `main`), anders op de gevel die het dichtst bij een weg ligt (OSM-wegen uit de cel-bestanden; woonstraten en voetgangersgebied tellen zwaarder dan een achterpad; het punt dat het dichtst bij de weg ligt). 58 gebouwen hebben een echte OSM-ingang, 163 de straatzijde. BAG-adrespunten (verblijfsobjecten) staan niet in de lokale data; OSM-adresknopen zijn er wel (`addr:housenumber`) maar zonder positie van de deur.

## Overgedragen aan bestaande modellen (laten vallen)

Een gebouw met een eigen model krijgt geen tweede (opdracht coordinator 19-12). Uit mijn lijst zijn gehaald: **House of Groningen** en **Atlas** (`thuis3d.js`, `home.js`, `homefootprint.js`), de gebouwen die stad 3 al als hero heeft (Harmoniegebouw, Linnaeusborg, Energy Academy Europe, Het Groot Handelshuis, Stoker, Brander, De Helix, Polaris, De Rokade, De Regentes, Orion, Black Box, Campertoren) en de erfgoedgebouwen Het Kasteel, Watertoren Noord en de Watertoren Oost. De Mapillary-waarnemingen voor Harmonie, Linnaeusborg, Energy Academy, House of Groningen en Black Box zijn als data te hergebruiken door de eigenaar van die modellen: Harmonie rij oude stadshuizen in donkerrode baksteen (ca. #8a4a38) met witte kozijnen en hoge schuiframen in drie lagen; Linnaeusborg groene golvende panelen (ca. #3f8f68) met horizontale raamstroken in witte kaders; Energy Academy glazen onderbouw met schuine stijlen en blauwe glasplaten met zilveren bevestigingspunten; House of Groningen bruinrode baksteen met lichtgrijze gevelstroken en uitkragende balkons; Black Box antracietkleurig (ca. #3a3c3e) met raamstroken.
**Regel in de code:** `landmarks3d.js` geeft een herocity2-model niet aan een gebouw met `b.model`, `b.landmark` of een naam uit BUILDERS of NAMED. **Test:** `scripts/hero_dubbel_test.mjs` (lijst `scripts/lib/hero_bestaande_modellen.json`, uit te breiden) weigert dubbele dekking binnen 15 m of meer dan 50% overlap tussen alle heromodellen, de eerste zeventien en de bekende bestaande modellen.

## Koppeling aan de tegelwereld

`GAME_WORLD=<map> node scripts/hero_stad2_koppeling.mjs` leest de gebouwen uit de gebouwde tegels (niet alleen `loadCityData`): 222 van 222 modellen koppelen aan precies een gebouw (zwaartepunt binnen 9 m, oppervlak binnen 30%). Twee panden uit de eerste lijst (Goudriaan en het pand OSM 518569490) hebben in de tegelwereld geen gebouw op die plek en zijn laten vallen.

## Geheugen (ADR 0077: 40 MB voor alle heroes samen)

Per niveau voor alle 222: niveau 0 391 MB, niveau 1 21.3 MB, niveau 3 0.6 MB (78 byte per driehoek, als alles tegelijk resident zou zijn; dat gebeurt nooit). In het spel staat hooguit vier keer niveau 0 tegelijk en wordt het na 2,2 keer de heroafstand losgelaten (`evictHero0`), het massaniveau wordt gebouwd binnen 600 m en nu (nieuw voor deze gebouwen, `herolayer3d.js`) losgelaten voorbij 1.000 m, en het verre niveau (onder 200 driehoeken) blijft. Slechtste geval: vier zwaarste niveau 0 17.3 MB + massa binnen 1.000 m 5.1 MB + ver 0.6 MB + de eerste zeventien in het spel 6,6 MB (census) = **29.6 MB, binnen de 40 MB** (de test `hero_stad2_test.mjs` bewaakt dit). De geometrie wordt per model gedeeld en na 3 s zonder gebruiker vrijgegeven (`sweepGeo`), zoals bij de eerste zeventien. Alle heroes van andere branches (stad 3, erfgoed, steden, provincie) tellen mee in dezelfde 40 MB; hun bijdrage is hier niet gemeten.

## Kaartpunten

De 29 bekendste gebouwen krijgen een ontdekking zoals de andere landmarks (`herocity2_points.js`, gelezen in `cinematics.js checkLandmarks`: dichtbij komen geeft de ontdekmelding, eenmaal per speler). De 18 landmarks van `stad.json` en de prestaties tellen ze niet mee; een markering op de kaart is er niet. De regels zijn korte Nederlandse zinnen over het gebouw.

## Beeldvergelijking (`scripts/world/gebouw_beeldvergelijk.mjs`, branch v077-x-herovergelijk)

Gedraaid op 36 gebouwen (ok 29, verdacht 6, geen beeld 1). Het hulpmiddel vergelijkt palet, ritme, rand en dak van het model met Mapillary-straatbeeld (geen beelden in git). De referentiebeelden liggen vaak op 60 tot 130 m afstand en tonen ook bomen en auto's, dus de score is een signaal, geen oordeel; de afwijkers zijn: praedinius_oud, umcg_1965, umcg_zusterhuis, retailpark_noord, woldring, martiniplaza. Ze zijn niet automatisch gerepareerd omdat het referentiepalet bij die beelden meestal bomen of een ander pand dekt (praedinius_oud, kvi); herbeoordeling in Electron.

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
