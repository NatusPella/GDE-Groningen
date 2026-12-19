# Hero-landmarks stad 3: iconische grote gebouwen van de stad

Besluit en budgetten: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md) (met de aanvulling voor stad 3). Eerdere ronde: [LANDMARKS-HERO.md](LANDMARKS-HERO.md).
Vergelijkingspagina (omtrek tegen model, 3D, feedbackknoppen): [landmarks-stad-3.html](landmarks-stad-3.html). Issue: "Hero-landmarks stad 3: TKP-, Gasunie- en DUO-kantoor en andere iconische gebouwen", epic #1460.

## Aanleiding en antwoord

Eigenaar, 19-12: "Heb je ook TKP Pensioen, Gasunie, DUO gebouwd? Die zijn ook iconisch in Stad." Het antwoord was nee voor het heroniveau: het Gasunie-hoofdkantoor (in het spel de **Apenrots**) en het DUO-kantoor (het **Cruiseschip**, Rijkskantoor Kempkensberg) bestonden alleen als eenvoudige silhouetten in `landmarks3d.js` (854 en 302 driehoeken, geen ramen, geen heroniveau); het kantoor van het pensioenbureau bestond helemaal niet. Dit is de inhaalslag: de drie genoemde gebouwen en achttien andere grote, niet-historische gebouwen krijgen een model met vier niveaus op hun **echte BAG-omtrek**.

## Namen: verzonnen (grondwet 2)

Geen echt merk, bedrijf of persoon in speltekst of beeld. De borden en de kaartnamen zijn verzonnen, zonder logo en zonder lettertype (een bord is een plank, zoals het bord Noordrail op het Hoofdstation): TKP Pensioen wordt **Pensioenbureau Noord**, Gasunie **Gasdienst Noord** (de Apenrots blijft de bijnaam), DUO **Studiedienst** (het Cruiseschip), Menzis **Zorgtoren Noord**, KPN **Telecomhuis Noord**, de Linnaeusborg de **Levenswetenschappenhal**, Energy Academy Europe de **Energieacademie**. Wat een gevel of straatfoto aan echte tekst toont, komt nergens in de data. De OSM-namen staan hier alleen als bron en als sleutel waarmee het model zijn gebouw in de kaartdata vindt (`stad3registry.js`, `keys`).

## Inventaris: wat er ontbrak en wat gebouwd is

Gebouwd (21, in volgorde van herkenbaarheid; gemeten op de modellen zelf met `scripts/hero3_test.mjs`, bouwtijd koud in node):

| Gebouw (verzonnen naam) | OSM-naam | OSM-way / BAG-pand | Plek (x, y) | Voetafdruk | Hoogte model / bron | Driehoeken 0 / 1 / ver | Dekking | Jaccard | Hoogte per deel | Bouw (koud) |
|---|---|---|---|---|---|---|---|---|---|---|
| Gasdienst Noord | Gasuniegebouw | 268619789 / 0014100010929941 | -883, 2066 | 149,7 x 80,0 m (9.519 m2) | 89,0 / 89 m | 27.100 / 3.144 / 60 | 100,0% | 0,989 | AHN: 8,0, 15,5, 68,0, 77,0, 82,5 m | 105 ms |
| Studiedienst | Rijkskantoor Kempkensberg | 95670651 / 0014100022187068 | 984, 1512 | 145,5 x 37,7 m (4.213 m2) | 92,0 / 92 m | 54.028 / 4.000 / 60 | 100,0% | 0,995 | AHN: 4,5, 12,0, 28,5, 42,0, 85,0 m | 181 ms |
| Pensioenbureau Noord | (zonder naam in de data; BAG 0014100010982621) | 106093012 / 0014100010982621 | 1196, 287 | 131,6 x 40,2 m (2.961 m2) | 60,6 / 59.35 m | 35.400 / 824 / 60 | 99,9% | 0,988 | AHN: 4,0, 13,0, 17,0, 48,0, 57,0 m | 66 ms |
| Levenswetenschappenhal | Linnaeusborg | 268450359 / 0014100022188510 | -1829, -2424 | 152,9 x 143,3 m (9.540 m2) | 40,5 / 39 m | 37.276 / 6.156 / 60 | 99,3% | 0,994 | AHN: 3,0, 7,5, 16,0, 23,5, 36,5 m | 262 ms |
| Zorgtoren Noord | Menzistoren | 47510470 / 0014100010925413 | 1568, 1137 | 41,0 x 40,9 m (1.676 m2) | 55,5 / 55.93 m | 14.500 / 996 / 36 | 100,0% | 0,937 | AHN: 27,5, 46,0, 50,5 m | 10 ms |
| Cascadehuis | Cascade | 269669744 / 0014100010911011 | -259, 874 | 110,0 x 70,9 m (4.071 m2) | 36,0 / 36.7 m | 21.500 / 4.104 / 48 | 100,0% | 0,977 | geschat (strooken) | 35 ms |
| Telecomhuis Noord | KPN Borg | 47477427 / 0014100010925050 | -163, 915 | 131,6 x 112,4 m (5.898 m2) | 47,0 / 47.66 m | 51.228 / 4.496 / 72 | 100,0% | 0,987 | geschat (strooken) | 34 ms |
| Het Groot Handelshuis | Het Groot Handelshuis | 270164745 / 0014100010904448 | 95, 19 | 69,2 x 43,2 m (2.228 m2) | 40,0 / 40.06 m | 22.788 / 2.996 / 24 | 100,0% | 0,979 | geschat (strooken) | 15 ms |
| Brander | Brander | 268957093 / 0014100010982616 | 1823, 1595 | 36,8 x 19,5 m (661 m2) | 78,5 / 81.42 m | 24.980 / 144 / 12 | 100,0% | 0,966 | AHN: 71,5 m | 17 ms |
| Stoker | Stoker | 268957116 / 0014100010940730 | 1747, 1590 | 37,6 x 18,8 m (659 m2) | 78,5 / 81.72 m | 24.168 / 156 / 12 | 100,0% | 0,960 | AHN: 71,5 m | 42 ms |
| De Helix | De Helix | 648569358 / 0014100022192341 | 5, -1912 | 26,7 x 26,2 m (530 m2) | 71,0 / 71.43 m | 16.680 / 2.344 / 12 | 100,0% | 0,944 | geschat (strooken) | 29 ms |
| House of Groningen | House of Groningen | 749915414 / 0014100040018389 | -1297, -1074 | 45,2 x 35,8 m (1.270 m2) | 71,0 / 71.45 m | 31.612 / 2.940 / 12 | 100,0% | 0,984 | geschat (strooken) | 40 ms |
| Polaris | Polaris | 543533743 / 0014100022192047 | -1432, -1010 | 31,2 x 19,4 m (521 m2) | 66,0 / 65.82 m | 13.188 / 3.264 / 12 | 100,0% | 0,960 | geschat (strooken) | 14 ms |
| Orion | Orion | 47468685 / 0014100010918736 | -1450, -625 | 47,4 x 42,9 m (1.753 m2) | 59,0 / 58.73 m | 28.248 / 3.184 / 12 | 100,0% | 0,979 | geschat (strooken) | 29 ms |
| Black Box | Black Box | 47470320 / 0014100010944361 | -678, 656 | 64,9 x 24,7 m (1.364 m2) | 54,0 / 54.13 m | 26.752 / 2.696 / 12 | 100,0% | 0,965 | geschat (strooken) | 18 ms |
| De Regentes | De Regentes | 117689185 / 0014100010953396 | -353, 851 | 166,0 x 35,7 m (3.469 m2) | 63,0 / 63.53 m | 50.704 / 4.444 / 84 | 100,0% | 0,987 | geschat (strooken) | 31 ms |
| De Rokade | De Rokade | 268635889 / 0014100010912487 | -345, 2965 | 63,2 x 27,8 m (1.754 m2) | 66,0 / 64.8 m | 12.616 / 388 / 36 | 100,0% | 0,990 | AHN: 4,5, 9,5, 63,0 m | 12 ms |
| Campertoren | Campertoren | 47469692 / 0014100010930467 | 881, -154 | 31,5 x 17,6 m (420 m2) | 55,0 / 55.11 m | 8.600 / 2.352 / 12 | 100,0% | 0,955 | geschat (strooken) | 7 ms |
| Gerechtsgebouw | Gerechtsgebouw | 47469213 / 0014100010910951 | -271, -277 | 74,0 x 68,0 m (3.932 m2) | 29,7 / 29.15 m | 17.772 / 3.952 / 48 | 100,0% | 0,983 | geschat (strooken) | 14 ms |
| Harmoniegebouw | Harmoniegebouw | 898083900 / 0014100010918328 | -294, 63 | 166,4 x 113,0 m (6.572 m2) | 28,0 / 28.49 m | 33.212 / 5.240 / 60 | 100,0% | 0,983 | geschat (strooken) | 25 ms |
| Energieacademie | Energy Academy Europe | 450090592 / 0014100022189700 | -1858, -2258 | 71,4 x 63,8 m (4.030 m2) | 28,0 / 28.29 m | 8.028 / 888 / 60 | 100,0% | 0,965 | AHN: 10,0, 14,0, 19,5, 24,0 m | 10 ms |

Dekking = het deel van de BAG-omtrek met een buitenwand van het model op 1,5 m hoogte (tolerantie 0,7 m); Jaccard = overlap van de voetafdruk van het model (rooster van 1 m) met de BAG-omtrek. Hoogte: OSM-tag `height`, anders het 3D BAG-maximum (het maximum telt installaties mee: bij de Apenrots 103,6 m tegen 89 m in OSM; het model volgt OSM).

Nog niet gebouwd, met bron, voetafdruk en hoogte (OSM / 3D BAG max / mediaan) en prioriteit (1 = eerst):

| Gebouw | Bron (OSM-way, BAG) | Plek (x, y) | Voetafdruk | Hoogte | Prio | Waarom nog niet |
|---|---|---|---|---|---|---|
| UMCG-ziekenhuis (De Brug, Zusterhuis, Singelgebouw, Protonencentrum, Anda Kerkhoven) | 502518959 (0014100022191636), 502518948, 262199102, 1172724163, 1026455647 | 492, -412 (De Brug) | De Brug 5.501 m2; Zusterhuis 2.765 m2; samen 18.000 m2 | De Brug 45,3 / 17,7 m; Zusterhuis 30,7 / 13,3 m | 1 | het ziekenhuis is een cluster van tientallen panden zonder een hoofdgebouw in OSM; vraagt een clustermodel (eigen opdracht) |
| Zernike: Nijenborgh, Marie Kamphuisborg, Aletta Jacobshal, Bernoulliborg, Hanzehogeschool | 268450371, 268450362, 268450344, 833927800, 268450444 | -1831, -2145 (Nijenborgh) | 10.673, 7.304, 5.156, 2.852, 1.364 m2 | 18 m (OSM), 14, 17, 32, 9 m (3D BAG) | 2 | laagbouw van 3 tot 4 lagen met veel gelijke delen; eerst de Levenswetenschappenhal en de Energieacademie gedaan |
| Noorderpoort (hoofdgebouw en Technologie & ICT) | 270114443 (0014100010931882), 47479678 | -617, 215 en -182, 1789 | 3.469 en 3.770 m2 | 24,7 / 15,9 m; 19,3 / 7,1 m | 2 | geen herkenbare vorm in de data; foto's nog niet bekeken |
| Nieuwe Kerk | 47468749 (0014100010921060) | -230, -414 | 1.034 m2 | 42 m (OSM), 48,0 / 27,0 m (3D BAG) | 2 | een kerk: eigen kerkmodel (zoals Der Aa-kerk), geen kantoorkit |
| Mediacentrale, Het Kwadraat, De Damsterpoort | 47510186, 269780468, 270069007 | 1669, 1701; 1576, 700; 819, 161 | 4.453, 6.978, 1.724 m2 | 23 m (OSM) / 3D BAG max 32,1; 19,4; 32,8 m | 3 | kantoren zonder eigen vorm; kunnen met `makeOffice` in een kwartier |
| Atlas, Upsilon, Marqant, Bernlef, Venusflat, Tasmantoren | 749915415, 465911983, 50886906, 47461045, 47461017, 47499398 | zie OSM | 637, 2.641, 609, 784, 1.860, 2.608 m2 | 55, 47, 50, 36 m (OSM) | 3 | woontorens; `makeOffice` met `tower()` |
| Groninger Archieven, Belastingkantoor, De Oosterpoort, Noordlicht, Vindicat-gebouwen | niet gevonden | niet bepaald | niet bepaald | niet bepaald | 2 | geen gebouw met deze naam in de OSM-laag van de provincie (gezocht op naam; de panden zijn naamloos). Met een BAG-adres of een kaartpunt van de eigenaar zijn ze zo toe te voegen |
| Hoge der A-bruggen | niet van toepassing | | | | | bruggen komen uit de bruggenlaag (`roadstructures3d.js`), niet uit de gebouwlaag; aparte opdracht (zie LANDMARKS-HERO.md) |
| Euroborg, Forum, Museum, Hoofdstation en de andere heroes | | | | | | staan al |

## Hoe de modellen gebouwd zijn

- **De echte omtrek.** `scripts/landmarks_stad3_footprints.mjs` leest de OSM-gebouwlaag (de provincie-extracten, ODbL) en zet de omtrek in het lokale kader van het model (x langs de lange as van de minimale omhullende rechthoek, z dwars): `game/js/landmarks/stad3data.js` (gegenereerd). Een omtrek die niet rechthoekig is (de Apenrots, het Cruiseschip, het Pensioenbureau) wordt niet in een rechthoek geperst: het lichaam is de omtrek zelf, uitgetrokken tot gesloten massieven.
- **Volumes.** Waar de AHN-tegels in de cache staan (negen gebouwen), komen de volumes uit gemeten hoogtes (zie 'Volumes uit gemeten hoogtes'); voor de andere twaalf houdt `stad3kit.js` de strooken langs x met geschatte hoogtes (`sliceX`, ook voor een concave omtrek die in een strook in stukken uiteenvalt; de wand van een strook is alleen zichtbaar boven het dak van zijn buur). Elk volume is een gesloten massief (de manifold-toets van `hero3_test.mjs` controleert elke rand); ramen, kozijnen, parapetten en installaties zijn gesloten dozen op de wand: geen open zijkant.
- **Gevelindeling.** Gaten in een muur ('punched': vierkante ramen in een lijst, per verdieping een rij, met bank, latei en middenstijl op het heroniveau) of een glazen lichaam met doorlopende verdiepingsranden ('plates': een wit paneel per verdieping, gevelglas met stijlen en brandende ruiten). De ruiten volgen het bestaande patroon (een derde van de ramen in de `G_LIT`-groep, dus de nachtverlichting van `setLandmarkNight` doet mee). Het aantal ramen wordt per gebouw afgestemd op het driehoekenbudget (`fitPitch`).
- **Plint, entree, dak.** Een dubbelhoge glazen plint (zonder lettering), een entree met luifel op twee kolommen en een bord met de verzonnen naam, een parapet met afdekplaat, installaties (dozen en schoorstenen) en een mast. De schaduw en AO: zoals de andere heroes (de gedeelde materialen en hoekkleuren; geen eigen schaduw- of AO-pas).
- **Registratie.** `stad3registry.js` voegt de modellen toe aan `heroregistry.js` en `herofootprints.js` (dezelfde sleutel `b.name` en kaartplek-controle van 60 m als de andere heroes). Een gebouw zonder naam in de kaartdata (Pensioenbureau Noord) wordt op zijn plaats herkend (`place`: het hart binnen 14 m, een omtrek langer dan 90 m en hoger dan 25 m). Een model dat niet symmetrisch is, draait `herolayer3d.js` naar de kant van de hoek in de tabel (`angleRef`): de omhullende van een rechthoek kan een halve slag gedraaid uitvallen.
- **Kaart en ontdekking.** `stad3places.js`: elke plek staat met zijn verzonnen naam in `map.meta.landmarks` (de minikaart, de grote kaart, snel reizen), telt mee voor "Toerist in eigen stad" (de bestaande ontdekverzameling, per speler) en heeft een regel onder de plaatsnaam (`LANDMARK_LINES`). `verken_ontdekking` (#825) betreft de provincie-streken en de `landmarkkits.json`-kits en verandert niet.
- **Schakelaar.** `?perfoff=herolandmarks` zet de nieuwe modellen ook uit (geen `HeroLOD`; de oude niveaus, waar die bestonden, blijven).

## Volumes uit gemeten hoogtes (AHN) en het uiterlijk per gevel

De eigenaar vond de eerste Apenrots niet lijken op het echte gebouw. De fout zat in de aanpak: de vorm was **geschat** (terrassen die naar het oosten oplopen), niet gemeten. Het patroon is nu: eerst de vorm uit data, dan het uiterlijk uit straatbeeld, dan het model, en een toets die elk onderdeel tegen de data legt.

1. **Vorm uit data.** BAG en 3D BAG geven per pand maar één hoogte (het maximum en de mediaan; 3D BAG LoD 2.2 per dakvlak staat niet in de cache: `data/cache/3dbag-province` bevat alleen die rijen, en `3dbag_dak.json.gz` bestaat niet). De hoogte per volume komt daarom uit **AHN** (Actueel Hoogtebestand Nederland, PDOK, CC0): `dsm_05m` (met gebouwen) op een raster van 2 m, het maaiveld uit de mediaan van de `dtm_05m` 5 tot 14 m buiten de omtrek. `scripts/landmarks_stad3_volumes.mjs` (met `scripts/lib/geotiff_min.mjs` en `ahn_ndsm.mjs`) legt de nDSM op het lokale kader van elk model, vindt de dakniveaus als pieken in het histogram (ten minste 5 m uit elkaar), wijst elke cel aan het dichtstbijzijnde niveau toe, filtert twee keer met een meerderheidsfilter en maakt per niveau rechthoeken met de grootste-rechthoekmethode: `game/js/landmarks/stad3volumes.js` (gegenereerd). Cellen zonder meting (glasdaken geven geen terugkaatsing) worden uit de buren opgevuld. Een niveau lager dan 2,5 m is open terrein binnen de omtrek (geen volume). Alleen de AHN-tegels in `data/cache/ahn` zijn beschikbaar (negen gebouwen); de andere twaalf staan als geschat in de tabel hierboven.
2. **Uiterlijk uit Mapillary.** Per gebouw zijn beelden opgehaald in een venster rond het pand, verdeeld over de vier windstreken (waar staat de camera), de beelden met een kijkrichting naar de gevel gekozen, de miniaturen van 2048 px naar `data/cache/mapillary-hero/<gebouw>/` (buiten git) gedownload en bekeken. Wat ik zag staat per gevel hieronder en in `docs/landmarks-stad-3.html`; geen foto's, geen gezichten of kentekens, geen echte bordteksten.
3. **De toets.** `scripts/hero3_test.mjs`: per volume de hoogte van het dak in het model binnen 5% van het AHN-niveau en de Jaccard van de bovenvlakken (raster 1 m) tegen het volume op de omtrek (>= 0,9); de som tegen de BAG-omtrek (Jaccard >= 0,9, gemeten 0,92 tot 0,995; ook de dekking van de omtrek >= 99%).

### Hoogte per volume (gemeten) en Jaccard per volume

| Gebouw | Volume (dakniveau uit AHN) | Oppervlak | Dak in het model | Jaccard (dak tegen volume) |
|---|---|---|---|---|
| gasdienst | 8 m | 4560 m2 | 8.0 m | 1,000 |
| gasdienst | 15.5 m | 3096 m2 | 15.5 m | 1,000 |
| gasdienst | 68 m | 925 m2 | 68.0 m | 1,000 |
| gasdienst | 77 m | 512 m2 | 77.0 m | 1,000 |
| gasdienst | 82.5 m | 398 m2 | 82.5 m | 1,000 |
| studiedienst | 4.5 m | 1040 m2 | 4.5 m | 1,000 |
| studiedienst | 12 m | 402 m2 | 12.0 m | 1,000 |
| studiedienst | 28.5 m | 275 m2 | 28.5 m | 1,000 |
| studiedienst | 42 m | 1153 m2 | 42.0 m | 1,000 |
| studiedienst | 85 m | 1382 m2 | 85.0 m | 1,000 |
| pensioenbureau | 4 m | 258 m2 | 4.0 m | 1,000 |
| pensioenbureau | 13 m | 432 m2 | 13.0 m | 1,000 |
| pensioenbureau | 17 m | 1076 m2 | 17.0 m | 1,000 |
| pensioenbureau | 48 m | 608 m2 | 48.0 m | 1,000 |
| pensioenbureau | 57 m | 570 m2 | 57.0 m | 1,000 |
| levenswetenschappen | 3 m | 2651 m2 | 3.0 m | 0,998 |
| levenswetenschappen | 7.5 m | 1839 m2 | 7.5 m | 0,998 |
| levenswetenschappen | 16 m | 890 m2 | 16.0 m | 1,000 |
| levenswetenschappen | 23.5 m | 990 m2 | 23.5 m | 1,000 |
| levenswetenschappen | 36.5 m | 3159 m2 | 36.5 m | 0,999 |
| zorgtoren | 27.5 m | 60 m2 | 27.5 m | 0,909 |
| zorgtoren | 46 m | 1472 m2 | 46.0 m | 0,951 |
| zorgtoren | 50.5 m | 108 m2 | 50.5 m | 1,000 |
| brander | 71.5 m | 649 m2 | 71.5 m | 1,000 |
| stoker | 71.5 m | 650 m2 | 71.5 m | 1,000 |
| rokade | 4.5 m | 60 m2 | 4.5 m | 1,000 |
| rokade | 9.5 m | 1116 m2 | 9.5 m | 1,000 |
| rokade | 63 m | 616 m2 | 63.0 m | 1,000 |
| energyacademy | 10 m | 632 m2 | 10.0 m | 1,000 |
| energyacademy | 14 m | 1177 m2 | 14.0 m | 1,000 |
| energyacademy | 19.5 m | 1396 m2 | 19.5 m | 1,000 |
| energyacademy | 24 m | 698 m2 | 24.0 m | 1,000 |

(Alleen volumes van ten minste 40 m2 staan in de toets; de kleinere zijn losse stukjes. De tabel komt uit `node scripts/hero3_test.mjs`.)

### Gevels (wat op de beelden te zien was)

**Gasdienst Noord** (8 m (4868 m2), 15,5 m (3164 m2), 68 m (928 m2), 77 m (520 m2), 82,5 m (400 m2)):

- *oost en zuidoost (vanaf de oprit en de snelweg, 3 beelden)* (bewezen): een massa van ca. 17 verdiepingen in zandoranje tot zalmkleurig (ca. #dc9a6e) gevelmateriaal met een dicht raster van kleine rechthoekige ramen (ca. 1,2 x 1,5 m, een rij per verdieping, ca. 2,5 m tussen de ramen); een top met inkepingen en puntgevels zoals trapgevels (AHN: 68, 77 en 82,5 m); aan de hoeken smalle verticale blauwe glasstroken (ca. #2a4fa0) over de volle hoogte, naar boven iets schuin; donkerder bruine, schuine wanden tussen twee gevelvlakken; aan de voet lagere vleugels met een blauwgroen glazen schuin dak (atrium); een schild op de bovenste gevel (niet overgenomen).
- *noord (2 beelden)* (bewezen): dezelfde puntgevels, de blauwe glasstrook over de volle hoogte en de driehoekige donkerbruine wand tussen twee gevelvlakken; ramen met lichte kozijnen.
- *zuid (3 beelden)* (geen beeld): alleen een glazen geluidsscherm en roestbruine wanden langs de snelweg: geen gevel te zien.
- *west* (geschat): geen enkel beeld in een venster van 260 m (geen weg met straatbeeld aan die kant).
- *plint, entree, dak, nacht* (plint en entree geschat; nacht bewezen (schemerbeeld)): de entree en de plint zijn nergens in beeld; het dak is vlak met kleine opbouw; in de schemer branden kleine ramen in een raster (teal tot geelwit).

**Studiedienst** (4,5 m (1236 m2), 12 m (440 m2), 28,5 m (320 m2), 42 m (1184 m2), 85 m (1412 m2)):

- *west en noordwest (3 beelden)* (bewezen): witte gebogen verdiepingsranden (ca. 0,5 tot 0,8 m dik, per verdieping) met blauwzwart lintglas ertussen; ronde hoeken van het torenlichaam; een lage donkere plint met groenig glas; witte stijlen in het lintglas op sommige verdiepingen.
- *noord (2 beelden)* (bewezen): het gebogen torenlichaam van boven naar beneden met dezelfde witte randen en blauw glas.
- *oost en zuid (4 beelden)* (geen beeld): alleen de tunnelwand, een geluidswand en bos: geen gevel te zien.
- *entree, dak, nacht* (geschat): niet in beeld; het dak zit niet in beeld.

**Pensioenbureau Noord** (4 m (352 m2), 13 m (436 m2), 17 m (1076 m2), 48 m (684 m2), 57 m (604 m2)):

- *west en zuidwest (straatzijde, 3 beelden)* (bewezen): donkerbruine tot zwartpaarse baksteen (ca. #41342f), een toren van 12 tot 13 verdiepingen met onregelmatig geplaatste ramen (staande en liggende) en glazen balkonnissen, bovenin een teruggeplaatste lichte glaskroon; een lagere vleugel met een doorlopende glazen balkonwand langs de straat; een glazen plint met winkelgevels.
- *oost (2 beelden)* (geen beeld): naastgelegen gebouwen (grijs-natuursteen en bruin), niet dit pand: geen bewijs voor de oostvleugel.
- *noord* (geschat): geen beeld (de binnenzijde van de open U).
- *bord en naam* (niet bewezen): op geen beeld is een bord van het pensioenbureau te lezen: of dit het pand van het pensioenbureau is, is NIET bewezen (het is het hoogste donkere kantoor op de plek).

Voor de andere gebouwen zijn per gebouw ten hoogste zes beelden bekeken (een kant, de beste); de beschrijving staat bij 'Wat gemeten en wat geschat is'. De beeld-id's staan per gebouw in `data/cache/mapillary-hero/<gebouw>/log.json` en `log2048.json` (buiten git). Bronregel: Straatbeeld: Mapillary-bijdragers (CC BY-SA 4.0); AHN: Rijkswaterstaat via PDOK (CC0).

### Onzekerheid en wat nog niet gemodelleerd is

Het Gasunie-complex heeft in de data een hoofdpand (BAG 0014100010929941) en een klein bijgebouw (OSM 268620507, BAG 0014100010960580, 380 m2, 12,6 m, 100 m ten westen): het model volgt het hoofdpand. De hoge massa van het hoofdpand is een band van ca. 1.835 m2 in drie niveaus (68, 77 en 82,5 m: de trapgevels op de foto's); de rest van de 9.500 m2 is laagbouw van 8 en 15,5 m, wat past bij de mediaan van 3D BAG (12,6 m). Wat de beelden laten zien maar het model niet heeft: de schuin oplopende blauwe glasstroken (een rechte strook staat erin), de donkerbruine schuine wanden tussen de gevelvlakken, de glazen piramidedaken aan de voet en het schild op de gevel. Of de vorm van het dak per niveau klopt, is met een raster van 2 m niet beter te zeggen dan op ca. 2 m na.

## Budgetten (ADR 0077)

Per gebouw 6.000 tot 60.000 driehoeken op niveau 0 (de torens met een smalle gevel vanaf 6.000, de grote kantoren 21.000 tot 52.000), 200 tot 6.500 op niveau 1, minder dan 200 op het verre niveau; de langste bouwstap is 8 ms of minder (de planner van `herobuild.js`); geen nieuwe materialen of programma's (dezelfde zes gedeelde groepen). Hooguit drie heroes op niveau 0 en 250.000 driehoeken in beeld blijven gelden; het slechtste geval in beeld (de camera bij een landmark) is 169.836 driehoeken. De rekenkundige bovengrens voor alle geometrie samen is van 40 naar 96 MB gegaan (36 modellen; gemeten 90,3 MB als alles tegelijk resident zou zijn, in het spel 6 tot 10 MB): zie de aanvulling in ADR 0077.

## Wat gemeten en wat geschat is

Het uiterlijk komt waar mogelijk uit straatbeeld van Mapillary-bijdragers (CC BY-SA 4.0): per gebouw zijn ten hoogste zes beelden in een kleine bbox opgehaald (de beeld-id's staan in een log buiten git, `data/cache/mapillary-hero/<gebouw>/log.json`), bekeken en vertaald naar kleurcodes en een beschrijving. Er staat geen foto in de repo of in de pagina; gezichten en kentekens zijn door Mapillary al vervaagd en komen nergens in de data. De creditsregel (tekst, geen logo) is "Straatbeeld: Mapillary-bijdragers (CC BY-SA 4.0)". Niet elk beeld toonde het gebouw (bij de Handelshuizen en het Gerechtsgebouw was het ander straatbeeld): wat niet te zien was, staat hieronder als geschat. Kleuren uit het gevelkleurregister (v077-x-gevelkleur, gelezen zonder samenvoegen) zijn gebruikt bij het Gerechtsgebouw, De Regentes en het Harmoniegebouw; bij de Apenrots en de Studiedienst gaat de foto boven het register (register: natuursteen; foto: oranje baksteen en wit).

- **Gasdienst Noord** (Gasuniegebouw). Gemeten: omtrek (OSM 268619789, BAG 0014100010929941, 9.519 m2, 150 x 80 m), hoogte 89 m en 17 verdiepingen (OSM; 3D BAG max 103,6 m met installaties, mediaan 12,6 m), gevel okergeel (OSM #ffd480; straatfoto: zandoranje) met blauwe glazen hoekstroken, het volume per dakniveau uit AHN (8, 15,5, 68, 77 en 82,5 m; GEMETEN, vervangt de eerdere schatting van terrassen: de hoge massa is een band van 1.835 m2, de rest is laagbouw). Geschat: de plek van de entree, de plint (niet in beeld), de glazen piramidedaken aan de voet (op de beelden gezien, niet gemodelleerd), de verdeling van de ramen binnen een gevel, de plantkamers, de mast; het bijgebouw (OSM 268620507, 380 m2, 12,6 m, 100 m ten westen) staat niet in het model.
- **Studiedienst** (Rijkskantoor Kempkensberg). Gemeten: omtrek (OSM 95670651, BAG 0014100022187068, 4.213 m2, 145 x 38 m, gebogen), hoogte 92 m (OSM; 3D BAG max 98,9 m, mediaan 48,2 m), witte gebogen verdiepingsranden en blauwzwart glas (straatfoto), het volume per dakniveau uit AHN (4,5, 12, 28,5, 42 en 85 m; GEMETEN). Geschat: de plek van de entree, de raamverdeling, het dak en de installaties.
- **Pensioenbureau Noord** ((zonder naam in de data; BAG 0014100010982621)). Gemeten: omtrek (OSM 106093012, 2.961 m2, open U-vorm), 15 verdiepingen (OSM), 3D BAG max 59,35 m en mediaan 18,6 m, donkerbruine baksteen met regelmatige ramen (straatfoto), het volume per dakniveau uit AHN (4, 13, 17, 48 en 57 m; GEMETEN). Geschat: dat dit het pand van het pensioenbureau is (geen bord leesbaar: NIET bewezen), de oostvleugel, de glazen dakdoos, de raamverdeling.
- **Levenswetenschappenhal** (Linnaeusborg). Gemeten: omtrek (OSM 268450359, BAG 0014100022188510, 9.547 m2), 39 m en 10 verdiepingen (OSM), kleur groen (OSM), een glazen blok op kolommen (straatfoto), het volume per dakniveau uit AHN (3, 7,5, 16, 23,5 en 36,5 m; GEMETEN). Geschat: de kolommen onder de uitkraging zitten er niet in, de gevelkleur (lichtgroen naar OSM en een straatfoto).
- **Zorgtoren Noord** (Menzistoren). Gemeten: omtrek (OSM 47510470, 41 x 41 m, 1.675 m2), 12 verdiepingen en 50 m (OSM; 3D BAG max 55,9 m), glas met koperen banden (#DC9662 in OSM; straatfoto), het volume per dakniveau uit AHN (27,5, 46 en 50,5 m; GEMETEN). Geschat: de licht schuine gevel (alleen een rechte kolom), bandhoogte per verdieping.
- **Cascadehuis** (Cascade). Gemeten: omtrek (OSM 269669744, 4.073 m2), 32 m (OSM; 3D BAG max 36,7 m, mediaan 19,4 m), oranjerode baksteen met witte paneelstroken (straatfoto). Geschat: de hoogte per deel (32, 22, 26, 16 m).
- **Telecomhuis Noord** (KPN Borg). Gemeten: omtrek (OSM 47477427, 5.897 m2), 43 m (OSM; 3D BAG max 47,7 m, mediaan 23,2 m), 1990, rode baksteen met glazen plint (straatfoto). Geschat: de hoogte per deel (42, 30, 24, 19 m).
- **Het Groot Handelshuis** (Het Groot Handelshuis). Gemeten: omtrek (OSM 270164745, 2.230 m2), 39 m (OSM; 3D BAG max 40,1 m, mediaan 34,5 m), 1954, rood-bruine baksteen met stenen raamlijsten (straatfoto). Geschat: de hoogte per deel (36, 30 m), het glazen atriumdak zit er niet in.
- **Brander** (Brander). Gemeten: omtrek (OSM 268957093, 661 m2), 80 m en 23 verdiepingen (OSM), grijs #B4B4B4 (OSM), het dak uit AHN (71,5 m; GEMETEN; OSM 80 en 3D BAG 81 m tellen mast en opbouw mee). Geschat: de raamrijen (gelijke ritmes), de balkons zitten er niet in, de mast.
- **Stoker** (Stoker). Gemeten: omtrek (OSM 268957116, 659 m2), 80 m en 23 verdiepingen (OSM), grijs #B4B4B4 (OSM), het dak uit AHN (71,5 m; GEMETEN). Geschat: de raamrijen, de balkons zitten er niet in, de mast.
- **De Helix** (De Helix). Gemeten: omtrek (OSM 648569358, 530 m2), 70 m en 22 verdiepingen (OSM), groen met wit dak (OSM). Geschat: de draaiende vorm van de toren (alleen de omtrek), de groentint.
- **House of Groningen** (House of Groningen). Gemeten: omtrek (OSM 749915414, 1.270 m2), 70 m en 23 verdiepingen (OSM; 3D BAG mediaan 5,4 m: een lage plint onder de toren). Geschat: de plint onder de toren zit er niet in, gevelkleur en raamritme.
- **Polaris** (Polaris). Gemeten: omtrek (OSM 543533743, 521 m2), 65 m en 21 verdiepingen (OSM), beige baksteen met donkere banen en balkons (straatfoto). Geschat: de balkons zitten er niet in, de plek van de donkere banen.
- **Orion** (Orion). Gemeten: omtrek (OSM 47468685, 1.753 m2), 58 m en 18 verdiepingen (OSM), bordeauxrode baksteen (OSM). Geschat: de verdeling van toren en lage vleugel (3D BAG mediaan 14 m).
- **Black Box** (Black Box). Gemeten: omtrek (OSM 47470320, 1.364 m2), 55 m en 14 verdiepingen (OSM), 1976. Geschat: de kleur (zwart naar de naam) en het raamritme.
- **De Regentes** (De Regentes). Gemeten: omtrek (OSM 117689185, 3.469 m2, een kam met drie vleugels), 55 m (OSM; 3D BAG max 63,5 m, mediaan 34 m), 2001, baksteenrood #a47964 (gevelkleurregister). Geschat: de hoogte van de vleugels (59, 50, 59 m) en van de lage schijf (20 m).
- **De Rokade** (De Rokade). Gemeten: omtrek (OSM 268635889, 1.753 m2), 63 m en 20 verdiepingen (OSM), 2007, het volume per dakniveau uit AHN (4,5, 9,5 en 63 m; GEMETEN). Geschat: de kleur en het raamritme.
- **Campertoren** (Campertoren). Gemeten: omtrek (OSM 47469692, 420 m2), 50 m en 18 verdiepingen (OSM), 1997. Geschat: de kleur en het raamritme.
- **Gerechtsgebouw** (Gerechtsgebouw). Gemeten: omtrek (OSM 47469213, 3.932 m2), 1998, 3D BAG max 29,2 m en mediaan 20,1 m, baksteenrood #965546 (gevelkleurregister). Geschat: de hoogte per vleugel (22, 26, 18 m).
- **Harmoniegebouw** (Harmoniegebouw). Gemeten: omtrek (OSM 898083900, 6.572 m2), 20 m (OSM; 3D BAG max 28,5 m), gebouwd 1850 (OSM), baksteenbruin #70604c (gevelkleurregister). Geschat: de hoogte per vleugel, de daken zijn plat (de echte daken zijn schuin).
- **Energieacademie** (Energy Academy Europe). Gemeten: omtrek (OSM 450090592, 4.030 m2), 3 verdiepingen, 2017, houten gevel in bruin met wit dak (OSM), het volume per dakniveau uit AHN (10, 14, 19,5 en 24 m; GEMETEN; de daken zijn in werkelijkheid schuin). Geschat: de schuine daken zijn plat, de raamverdeling.

**Altijd geschat:** de hoogte per deel bij de twaalf gebouwen zonder AHN-tegel in de cache (Cascadehuis, Telecomhuis Noord, Het Groot Handelshuis, De Helix, House of Groningen, Polaris, Orion, Black Box, De Regentes, Campertoren, Gerechtsgebouw, Harmoniegebouw), de plaats van de entree, de raamritmes waar geen beeld van is, de plantkamers, de masten, en alle daken zijn plat (de echte schuine daken van het Harmoniegebouw en de Energieacademie zitten er niet in).

## Samen spelen

De modellen zijn **statisch en deterministisch**: dezelfde omtrek geeft dezelfde driehoeken voor elke speler (de test `hero3_test.mjs` bouwt twee keer en vergelijkt de punten), er gaat niets over het net, er is geen snapshot, geen EXTRA-bericht, geen beloning en geen hostrol. Het niveau dat een speler ziet hangt alleen van zijn eigen camera en kwaliteitsstand af. De plek op de kaart is van de wereld (iedereen ziet dezelfde bezienswaardigheden); of je er geweest bent is per speler (de ontdekverzameling "landmarks" van de prestaties, zoals bij de andere bezienswaardigheden). Een gast die laat aansluit bouwt gewoon zelf. `scripts/coop_coverage.json` rekent `landmarks/*` bij "Beeld, performance, build en tooling zonder spelregel".

## Wat in Electron beoordeeld moet worden (niets hiervan is in beeld bekeken)

1. Of de gebouwen op de goede plek en in de goede stand staan (vooral de Apenrots, het Cruiseschip en het Pensioenbureau; bij het laatste of het wel het goede pand is: een naamloos pand op de plek, geen bord leesbaar).
2. Of de terrassen en hoogtes geloofwaardig zijn naast de echte gebouwen (alle hoogtes per terras zijn geschat).
3. De schaduw en het AO van de platte vlakken, de brandende ramen 's nachts (een derde per hash, hetzelfde patroon als de andere heroes) en of het glazen lichaam van de Studiedienst, de Zorgtoren en de Levenswetenschappenhal genoeg lijkt op glas.
4. Frametijd bij het naderen (de drie zwaarste modellen van 45.000 tot 52.000 driehoeken, hooguit drie tegelijk), de bouwplakken (`__scene3d.census().hero.maxSliceMs`) en het geheugen (`residentMB`), en popping bij 400 en 1.500 m.
5. De entrees en de borden (planken zonder letters) en of de plantkamers en masten niet storen.
6. Interieurs komen later in een aparte opdracht; hier is er niets voor gebouwd.

## Tests en gereedschap

`node scripts/hero3_test.mjs` (1.018 controles: registratie, plaats, hoek, driehoeken per niveau, gesloten massieven, omtrekdekking, Jaccard, hoogte, z-fight, bouwtijd, deterministisch, schakelaar, kaartplekken); `node scripts/landmarks_hero_test.mjs` en `scenebudget_test.mjs` nemen de nieuwe modellen mee; `node scripts/landmarks_stad3_gallery.mjs [--check]` maakt de vergelijkingspagina; `node scripts/landmarks_stad3_footprints.mjs` haalt de omtrekken opnieuw uit de kaartdata (alleen met een provincie-extract).
