# Hero-landmarks stad 3: iconische kantoren van de stad

Besluit en budgetten: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md) (aanvullingen over het geheugen); geheugen: [LANDMARKS-GEHEUGEN.md](LANDMARKS-GEHEUGEN.md); eerdere ronde: [LANDMARKS-HERO.md](LANDMARKS-HERO.md).
Vergelijkingspagina (omtrek tegen model, volumes per kleur, 3D, feedbackknoppen): [landmarks-stad-3.html](landmarks-stad-3.html). Issue: #1748 "Hero-landmarks stad 3: TKP-, Gasunie- en DUO-kantoor en andere iconische gebouwen", epic #1460.

## Aanleiding en antwoord

Eigenaar, 19-12: "Heb je ook TKP Pensioen, Gasunie, DUO gebouwd? Die zijn ook iconisch in Stad." Het Gasunie-hoofdkantoor (in het spel de **Apenrots**) en het DUO-kantoor (het **Cruiseschip**, Rijkskantoor Kempkensberg) bestonden alleen als eenvoudige silhouetten in `landmarks3d.js` (854 en 302 driehoeken, geen ramen, geen heroniveau). Dit is de inhaalslag voor de grote kantoren, op de **echte BAG-omtrek**, met vier niveaus.

## Namen: verzonnen (grondwet 2)

Geen echt merk of bedrijf in speltekst of beeld. De borden en de kaartnamen zijn verzonnen, zonder logo en zonder lettertype (een bord is een plank, zoals het bord Noordrail op het Hoofdstation): TKP Pensioen wordt **Pensioenbureau Noord**, Gasunie **Gasdienst Noord** (de Apenrots blijft de bijnaam), DUO **Studiedienst** (het Cruiseschip), Menzis **Zorgtoren Noord**, KPN **Telecomhuis Noord**. De Oosterpoort is een openbare zaal (echte plaats als decor, zoals de Euroborg). De OSM-namen staan hier alleen als bron en als sleutel waarmee het model zijn gebouw in de kaartdata vindt.

## Adressen en identificatie (wat bewezen is)

| Wie | Adres (BAG, PDOK Locatieserver) | Pand | Bewijs |
|---|---|---|---|
| TKP Pensioen | Europaweg 27, 9723 AS (adrespunt 235125,581197 RD = kaart 1455, 878) | OSM 269709175 (869 m2, 13 lagen, 46 m, 1975) 17 m van het adrespunt | adres uit openbare bedrijfsgegevens en een vergunning van het waterschap; het adrespunt ligt in dat pand. **Mijn eerste keuze (OSM 106093012, 1195, 287) was fout** en is verwijderd. Dit pand is door **stad 2** al gebouwd (als naamloos kantoor): de samenvoeg-agent moet er het bord `Pensioenbureau Noord` aan geven; de kaartplek `Pensioenbureau Noord` staat in `stad3places.js` (`STAD3_EXTRA_PLACES`). TKP Investments (Europaweg 31) is een buurpand van 1.565 m2 (OSM 269709415). |
| Gasunie | Concourslaan 17, 9727 KC (adrespunt 232746,579999 RD) | OSM 268619789 (de Apenrots) | het adrespunt ligt in het pand |
| DUO en Belastingdienst | Kempkensberg 12, 9722 TB (adrespunt 234632,580594 RD): **beide** | OSM 95670651 (Rijkskantoor Kempkensberg, de Studiedienst) | het Belastingdienst-kantoor Groningen en DUO delen dit adres: het Belastingkantoor is dit gebouw, niet een apart pand. (Het gemeentelijke Noordelijk Belastingkantoor aan de Trompsingel is een ander, kleiner baksteenkantoor.) |
| Groninger Archieven | Cascadeplein 4, 9726 AD (adrespunt 233384,581183 RD = kaart -286, 893) | 37 m van Cascade (OSM 269669744, mijn Cascadehuis), 56 m van een kleiner kantoor (OSM 269668949) | **niet bewezen** welk van de twee het archief is; niet apart gebouwd |
| De Oosterpoort | Trompsingel 27, 9724 DA (adrespunt 234386,581495 RD = kaart 716, 580) | OSM-multipolygon 3609654 (BAG 0014100010925285, 9.356 m2, 1972) | het adrespunt ligt binnen de omtrek; de relatie heeft geen naam; gebouwd (hoogte per volume uit AHN, tegel 234_581) |
| Noordlicht, Waagstraat | niet gevonden | niet bepaald | geen adres bekend; niet gebouwd |
| UMCG, Zernike (Nijenborgh, Marie Kamphuisborg, Aletta Jacobshal, Bernoulliborg), Noorderpoort, Gerechtsgebouw, torens | | | **stad 2** bouwt ze (zie "Wat is laten vallen") |

## Inventaris: wat gebouwd is

| Gebouw (verzonnen naam) | OSM-naam | OSM / BAG-pand | Plek (x, y) | Voetafdruk | Hoogte model / bron | Driehoeken 0 / 1 / ver | Dekking | Jaccard | Hoogte per deel | Bouw (koud) |
|---|---|---|---|---|---|---|---|---|---|---|
| Gasdienst Noord | Gasuniegebouw | 268619789 / 0014100010929941 | -883, 2066 | 149,7 x 80,0 m (9.519 m2) | 89,0 / 89 m | 27.116 / 3.160 / 60 | 100,0% | 0,988 | AHN: 8,0, 15,5, 68,0, 77,0, 82,5 m | 134 ms |
| Studiedienst | Rijkskantoor Kempkensberg | 95670651 / 0014100022187068 | 984, 1512 | 145,5 x 37,7 m (4.213 m2) | 92,0 / 92 m | 54.036 / 4.008 / 60 | 100,0% | 0,995 | AHN: 4,5, 12,0, 28,5, 42,0, 85,0 m | 79 ms |
| Zorgtoren Noord | Menzistoren | 47510470 / 0014100010925413 | 1568, 1137 | 41,0 x 40,9 m (1.676 m2) | 55,5 / 55.93 m | 14.500 / 996 / 36 | 100,0% | 0,937 | AHN: 27,5, 46,0, 50,5 m | 32 ms |
| Cascadehuis | Cascade | 269669744 / 0014100010911011 | -259, 874 | 110,0 x 70,9 m (4.071 m2) | 36,0 / 36.7 m | 21.500 / 4.104 / 48 | 100,0% | 0,977 | geschat (strooken) | 24 ms |
| Telecomhuis Noord | KPN Borg | 47477427 / 0014100010925050 | -163, 915 | 131,6 x 112,4 m (5.898 m2) | 47,0 / 47.66 m | 51.228 / 4.496 / 72 | 100,0% | 0,987 | geschat (strooken) | 51 ms |
| Gasdienst Noord, bijgebouw | (bijgebouw van het Gasuniegebouw, zonder naam) | 268620507 / 0014100010960580 | -980, 2106 | 23,7 x 23,4 m (380 m2) | 12,5 / 12.58 m | 1.428 / 428 / 24 | 100,0% | 0,970 | AHN: 6,0, 10,5 m | 5 ms |
| De Oosterpoort | De Oosterpoort (OSM-relatie zonder naam) | 3609654 / 0014100010925285 | 767, 616 | 134,6 x 105,3 m (9.356 m2) | 24,0 / 24.79 m | 9.492 / 1.756 / 36 | 100,0% | 0,994 | AHN: 4,0, 8,0, 19,0 m | 37 ms |

Dekking = het deel van de BAG-omtrek met een buitenwand van het model op 1,5 m hoogte (tolerantie 0,7 m; open terrein binnen de omtrek wordt overgeslagen); Jaccard = overlap van de voetafdruk van het model (rooster van 1 m) met de BAG-omtrek. Hoogte: OSM-tag `height`, anders het 3D BAG-maximum.

## Wat is laten vallen (dubbele dekking)

De eerste ronde bouwde 21 gebouwen. Vijftien daarvan staan al in een model van een andere branch of in het spel en zijn **verwijderd** (specs, data, galerij, doc, tests, register), zodat er geen tweede model op dezelfde plek staat: Linnaeusborg, Harmoniegebouw, Energy Academy Europe, Het Groot Handelshuis, Brander, Stoker, De Helix, Polaris, Orion, De Rokade, De Regentes, Campertoren, Black Box, Gerechtsgebouw (alle in **stad 2**, `docs/LANDMARKS-HERO-STAD2.md`, getoetst op OSM-id) en **House of Groningen** (het bestond al in `thuis3d.js` met Atlas; zie hieronder). Het eerste pand dat ik voor TKP nam was het verkeerde (zie boven). Houd je de AHN-gereedschappen, dan kunnen de stad-2-modellen dezelfde hoogte per volume krijgen: `scripts/landmarks_stad3_volumes.mjs` werkt op elke omtrek.

## House of Groningen (bestaand model verbeterd)

Het model bestaat in `game/js/thuis3d.js` (`hogToren`, de toren; `home3d.js`/`home.js` de garage in de plint, de woning, lift en trappenhuis; `homefootprint.js` de ene bron van de voetafdruk). Ik heb het **verbeterd, niet vervangen**:

- **Gemeten (BAG/3D BAG/OSM):** OSM 749915414 is toren plus parkeerplint in één omtrek (1.270 m2, 45,2 x 35,8 m); de toren is 20,5 x 27,5 m (`HOME_TOWER`), 23 verdiepingen, 70 m (OSM) en 71,45 m (3D BAG max); de **mediaan van 3D BAG is 5,4 m**: de plint (de garage, twee lagen met een dek) beslaat het grootste deel van het pand. `GARAGE_HEIGHT` in `homefootprint.js` is 3,4 m: de mediaan wijst op een garagedak van ca. 5,4 m; ik heb de plint **niet** verhoogd (het zou de garage-gameplay en haar tests raken) en meld het hier als bevinding. Er is geen AHN-tegel in de cache voor deze plek (232_583).
- **Uit Mapillary (4 beelden: west, oost en de bouwplaats):** de gevel is tweekleurig: bruin-oranje baksteen met verticale, crèmekleurige banen; een stapel donkere stalen balkons op de gevel aan de smalle zijde; de plint is een garage met een luifelplek en een donker blok; in 2020 stond er nog steiger. Wat ik gebruikt heb staat als code in `thuis3d.js`.
- **Toegevoegd:** de crèmekleurige kolommen (`HOG.cream`, elke derde baai), dorpels, latei en een middenstijl bij gewone ramen, een stapel stalen balkons op de smalle gevels vanaf verdieping 10, ramen die 's nachts branden (een derde, de bestaande `G_LIT`-groep) en de dakkap met een liftmachinekamer, airco's en een mast. De niveaus volgen `B.lod`: niveau 0 ca. 20.000 driehoeken, niveau 1 10.000 en niveau 2 6.000 (voorheen één detailniveau).
- **Geschat:** het dak (geen beeld), de plek van de balkons op de smalle gevels (alleen de stapel is bewezen), de entreeluifel.
- **Niet aangeraakt:** de woning, de garage, het trappenhuis en de lift, het interieur, `homefootprint.js` en alle bezoek-logica; de tests `home_*`, `flat*` en `interieur_*` blijven groen.

## Volumes uit gemeten hoogtes (AHN) en het uiterlijk per gevel

De eerste Apenrots lag fout omdat de vorm **geschat** was (terrassen die naar het oosten oplopen). Het patroon is nu: eerst de vorm uit data, dan het uiterlijk uit straatbeeld, dan het model, en een toets die elk onderdeel tegen de data legt.

1. **Vorm uit data.** BAG en 3D BAG geven per pand maar één hoogte (maximum en mediaan; LoD 2.2 per dakvlak staat niet in de cache: `data/cache/3dbag-province` bevat alleen die rijen, en `3dbag_dak.json.gz` bestaat niet). De hoogte per volume komt daarom uit **AHN** (PDOK, CC0): `dsm_05m` op een raster van 2 m, het maaiveld uit de mediaan van de `dtm_05m` 5 tot 14 m buiten de omtrek. `scripts/landmarks_stad3_volumes.mjs` (met `scripts/lib/geotiff_min.mjs` en `ahn_ndsm.mjs`) vindt de dakniveaus als pieken in het histogram (ten minste 5 m uit elkaar), maakt per niveau rechthoeken met de grootste-rechthoekmethode en vindt **glasdaken** als compacte stukken van ten minste 6 cellen zonder meting (glas geeft geen terugkaatsing): `game/js/landmarks/stad3volumes.js` (gegenereerd). **Gebruikte AHN-tegels** (RD-kilometer, 2 m, uit `data/cache/ahn` van de integratie-worktree, alleen gelezen): `232_579`, `232_580` (de Apenrots en het bijgebouw), `232_581` en `234_580`/`234_581` voor de Studiedienst (dsm en dtm, `05m_2m`); de Zorgtoren (`235_581`) en Cascade, Telecomhuis en De Oosterpoort hebben geen tegel in de cache en staan als geschat.
2. **Uiterlijk uit Mapillary.** Per gebouw zijn beelden opgehaald in een venster rond het pand, verdeeld over de vier windstreken, de beelden met een kijkrichting naar de gevel gekozen, de miniaturen van 2048 px naar `data/cache/mapillary-hero/<gebouw>/` (buiten git) gedownload en bekeken. Geen foto's in de repo of de pagina; geen gezichten, kentekens of bedrijfsteksten.
3. **De toets.** `scripts/hero3_test.mjs`: per volume de hoogte van het dak binnen 5% van het AHN-niveau en de Jaccard van de bovenvlakken tegen het volume (>= 0,9); de som tegen de BAG-omtrek (Jaccard >= 0,9; omtrekdekking >= 99%).

### Hoogte per volume (gemeten) en Jaccard per volume

| Gebouw | Volume (dakniveau uit AHN) | Oppervlak | Dak in het model | Jaccard (dak tegen volume) |
|---|---|---|---|---|
| gasdienst | 8 m | 4560 m2 | 8,0 m | 1,000 |
| gasdienst | 15,5 m | 3096 m2 | 15,5 m | 1,000 |
| gasdienst | 68 m | 925 m2 | 68,0 m | 1,000 |
| gasdienst | 77 m | 512 m2 | 77,0 m | 1,000 |
| gasdienst | 82,5 m | 398 m2 | 82,5 m | 1,000 |
| studiedienst | 4,5 m | 1040 m2 | 4,5 m | 1,000 |
| studiedienst | 12 m | 402 m2 | 12,0 m | 1,000 |
| studiedienst | 28,5 m | 275 m2 | 28,5 m | 1,000 |
| studiedienst | 42 m | 1153 m2 | 42,0 m | 1,000 |
| studiedienst | 85 m | 1382 m2 | 85,0 m | 1,000 |
| zorgtoren | 27,5 m | 60 m2 | 27,5 m | 0,909 |
| zorgtoren | 46 m | 1472 m2 | 46,0 m | 0,951 |
| zorgtoren | 50,5 m | 108 m2 | 50,5 m | 1,000 |
| gasdienstbijgebouw | 6 m | 190 m2 | 6,0 m | 1,000 |
| gasdienstbijgebouw | 10,5 m | 199 m2 | 10,5 m | 1,000 |
| oosterpoort | 4 m | 1799 m2 | 4,0 m | 1,000 |
| oosterpoort | 8 m | 6078 m2 | 8,0 m | 1,000 |
| oosterpoort | 19 m | 1448 m2 | 19,0 m | 1,000 |

(Alleen volumes van ten minste 40 m2 staan in de toets. De tabel komt uit `node scripts/hero3_test.mjs`.)

### Gevels (wat op de beelden te zien was)

**Gasdienst Noord**:

- *oost en zuidoost (vanaf de oprit en de snelweg, 3 beelden)* (bewezen): een massa van ca. 17 verdiepingen in zandoranje tot zalmkleurig (ca. #dc9a6e) gevelmateriaal met een dicht raster van kleine rechthoekige ramen (ca. 1,2 x 1,5 m, een rij per verdieping, ca. 2,5 m tussen de ramen); een top met inkepingen en puntgevels zoals trapgevels (AHN: 68, 77 en 82,5 m); aan de hoeken smalle verticale blauwe glasstroken (ca. #2a4fa0) over de volle hoogte, naar boven iets schuin; donkerder bruine, schuine wanden tussen twee gevelvlakken; aan de voet lagere vleugels met een blauwgroen glazen schuin dak (atrium); een schild op de bovenste gevel (niet overgenomen).
- *noord (2 beelden)* (bewezen): dezelfde puntgevels, de blauwe glasstrook over de volle hoogte en de driehoekige donkerbruine wand tussen twee gevelvlakken; ramen met lichte kozijnen.
- *zuid (3 beelden)* (geen beeld): alleen een glazen geluidsscherm en roestbruine wanden langs de snelweg: geen gevel te zien.
- *west* (geschat): geen enkel beeld in een venster van 260 m (geen weg met straatbeeld aan die kant).
- *plint, entree, dak, nacht* (plint en entree geschat; nacht bewezen (schemerbeeld)): de entree en de plint zijn nergens in beeld; het dak is vlak met kleine opbouw; in de schemer branden kleine ramen in een raster (teal tot geelwit).

**Studiedienst**:

- *west en noordwest (3 beelden)* (bewezen): witte gebogen verdiepingsranden (ca. 0,5 tot 0,8 m dik, per verdieping) met blauwzwart lintglas ertussen; ronde hoeken van het torenlichaam; een lage donkere plint met groenig glas; witte stijlen in het lintglas op sommige verdiepingen.
- *noord (2 beelden)* (bewezen): het gebogen torenlichaam van boven naar beneden met dezelfde witte randen en blauw glas.
- *oost en zuid (4 beelden)* (geen beeld): alleen de tunnelwand, een geluidswand en bos: geen gevel te zien.
- *entree, dak, nacht* (geschat): niet in beeld; het dak zit niet in beeld.

Bronregel: Straatbeeld: Mapillary-bijdragers (CC BY-SA 4.0); AHN: Rijkswaterstaat via PDOK (CC0); adressen: BAG via de PDOK Locatieserver (CC0).

### Onzekerheid

Het Gasunie-complex heeft een hoofdpand en een bijgebouw (OSM 268620507, 380 m2, 12,6 m, 100 m naar het westen): het bijgebouw is een eigen model (`gasdienstbijgebouw`, herkend op plaats). De hoge massa van de Apenrots is een band van ca. 1.835 m2 in drie niveaus (68, 77 en 82,5 m: de trapgevels op de foto's); de rest van de 9.500 m2 is laagbouw van 8 en 15,5 m (past bij de mediaan van 3D BAG, 12,6 m). De glasdaken zitten op de plekken waar de AHN niets meet (vijf compacte stukken, het grootste ca. 320 m2); de vorm (een glazen schilddak) komt van de foto, niet uit data. Wat de beelden laten zien maar het model niet heeft: de schuin oplopende blauwe glasstroken (een rechte strook staat erin), de donkerbruine schuine wanden en het schild op de gevel. Een raster van 2 m is niet beter dan ca. 2 m.

## Hoe de modellen gebouwd zijn

- **De echte omtrek.** `scripts/landmarks_stad3_footprints.mjs` leest de OSM-gebouwlaag (de provincie-extracten, ODbL; ook multipolygon-relaties) en zet de omtrek in het lokale kader van het model: `game/js/landmarks/stad3data.js` (gegenereerd). Een omtrek die niet rechthoekig is wordt niet in een rechthoek geperst: het lichaam is de omtrek zelf, uitgetrokken tot gesloten massieven.
- **Volumes.** Waar AHN-tegels beschikbaar zijn, een massief per rechthoek van een dakniveau, op de omtrek geknipt (`sliceBox`); anders strooken langs x met geschatte hoogtes. Elk volume is een gesloten massief (de manifold-toets controleert elke rand); ramen, kozijnen, parapetten en installaties zijn gesloten dozen op de wand: geen open zijkant.
- **Gevelindeling.** 'punched' (vierkante ramen in een lijst, per verdieping een rij; hero: bank, latei, middenstijl) of 'plates' (een glazen lichaam met doorlopende witte verdiepingsranden, glas met stijlen en brandende ruiten). Een derde van de ruiten brandt 's nachts (`G_LIT`). Het aantal ramen wordt per gebouw afgestemd op het driehoekenbudget.
- **Plint, entree, dak.** Een dubbelhoge glazen plint, een entree met luifel en een bord met de verzonnen naam, een parapet met afdekplaat, installaties en een mast, en de glasdaken uit de AHN-gaten.
- **Registratie.** `stad3registry.js` voegt de modellen toe aan `heroregistry.js` en `herofootprints.js` (sleutel `b.name` en kaartplek-controle van 60 m); een gebouw zonder naam in de kaartdata (het bijgebouw, De Oosterpoort) wordt op zijn plaats herkend (`place`). Een model dat niet symmetrisch is, draait `herolayer3d.js` naar de kant van de hoek in de tabel (`angleRef`).
- **Kaart en ontdekking.** `stad3places.js`: elke plek staat met zijn verzonnen naam in `map.meta.landmarks` (minikaart, grote kaart, snel reizen), telt mee voor "Toerist in eigen stad" (de bestaande ontdekverzameling, per speler) en heeft een regel onder de plaatsnaam.
- **Schakelaar.** `?perfoff=herolandmarks` zet de nieuwe modellen ook uit.

## Wat gemeten en wat geschat is

- **Gasdienst Noord** (Gasuniegebouw). Gemeten: omtrek (OSM 268619789, BAG 0014100010929941, 9.519 m2, 150 x 80 m), hoogte 89 m en 17 verdiepingen (OSM; 3D BAG max 103,6 m met installaties, mediaan 12,6 m), gevel okergeel (OSM #ffd480; straatfoto: zandoranje) met blauwe glazen hoekstroken, het volume per dakniveau uit AHN (8, 15,5, 68, 77 en 82,5 m; GEMETEN, vervangt de eerdere schatting van terrassen: de hoge massa is een band van 1.835 m2, de rest is laagbouw). Geschat: de plek van de entree, de plint (niet in beeld), de vorm van de glasdaken aan de voet (de plaats volgt uit AHN-gaten, de vorm uit de foto's), de verdeling van de ramen binnen een gevel, de plantkamers, de mast; het bijgebouw (OSM 268620507) is een eigen model.
- **Studiedienst** (Rijkskantoor Kempkensberg). Gemeten: omtrek (OSM 95670651, BAG 0014100022187068, 4.213 m2, 145 x 38 m, gebogen), hoogte 92 m (OSM; 3D BAG max 98,9 m, mediaan 48,2 m), witte gebogen verdiepingsranden en blauwzwart glas (straatfoto), het volume per dakniveau uit AHN (4,5, 12, 28,5, 42 en 85 m; GEMETEN). Geschat: de plek van de entree, de raamverdeling, het dak en de installaties.
- **Zorgtoren Noord** (Menzistoren). Gemeten: omtrek (OSM 47510470, 41 x 41 m, 1.675 m2), 12 verdiepingen en 50 m (OSM; 3D BAG max 55,9 m), glas met koperen banden (#DC9662 in OSM; straatfoto), het volume per dakniveau uit AHN (27,5, 46 en 50,5 m; GEMETEN). Geschat: de licht schuine gevel (alleen een rechte kolom), bandhoogte per verdieping.
- **Cascadehuis** (Cascade). Gemeten: omtrek (OSM 269669744, 4.073 m2), 32 m (OSM; 3D BAG max 36,7 m, mediaan 19,4 m), oranjerode baksteen met witte paneelstroken (straatfoto). Geschat: de hoogte per deel (32, 22, 26, 16 m).
- **Telecomhuis Noord** (KPN Borg). Gemeten: omtrek (OSM 47477427, 5.897 m2), 43 m (OSM; 3D BAG max 47,7 m, mediaan 23,2 m), 1990, rode baksteen met glazen plint (straatfoto). Geschat: de hoogte per deel (42, 30, 24, 19 m).
- **Gasdienst Noord, bijgebouw** ((bijgebouw van het Gasuniegebouw, zonder naam)). Gemeten: omtrek (OSM 268620507, BAG 0014100010960580, 380 m2), 12,6 m (3D BAG max; mediaan 8,5 m), twee dakniveaus uit AHN (6 en 10,5 m), gebouwd 1994, bij het hoofdpand 100 m naar het westen. Geschat: de kleur (die van het hoofdpand) en alle gevelrijen; geen beeld van dit pand.
- **De Oosterpoort** (De Oosterpoort (OSM-relatie zonder naam)). Gemeten: omtrek (OSM multipolygon 3609654, BAG 0014100010925285, 9.356 m2, 134 x 105 m), gebouwd 1972, 3D BAG max 24,8 m en mediaan 11,9 m, het volume per dakniveau uit AHN (4, 8 en 19 m; GEMETEN); het adres Trompsingel 27 (BAG-adrespunt 234386,581495 RD) ligt binnen de omtrek. Geschat: de gevel (rood-bruine baksteen met glasbanden uit straatbeeld van de buurt; of die beelden dit pand tonen is niet zeker), de entree.

**Altijd geschat:** de hoogte per deel waar geen AHN-tegel is (Cascadehuis, Telecomhuis Noord), de plaats van de entree, de raamritmes waar geen beeld van is, de plantkamers, de masten en alle daken zijn plat.

## Budgetten (ADR 0077)

Niveau 0: 1.400 tot 60.000 driehoeken (de grote kantoren 15.000 tot 54.000), niveau 1: 100 tot 6.500, het verre niveau minder dan 200; de langste bouwstap is 8 ms of minder; geen nieuwe materialen. Het geheugen telt als **residente** geometrie (40 MB), met een bouwcache met regels: zie [LANDMARKS-GEHEUGEN.md](LANDMARKS-GEHEUGEN.md).

## Samen spelen

De modellen zijn **statisch en deterministisch**: dezelfde omtrek geeft dezelfde driehoeken voor elke speler (de test bouwt twee keer en vergelijkt de punten), er gaat niets over het net, er is geen snapshot, geen EXTRA-bericht, geen beloning en geen hostrol. Het niveau hangt van de eigen camera en kwaliteitsstand af. De plek op de kaart is van de wereld; of je er geweest bent is per speler (de ontdekverzameling "landmarks"). `scripts/coop_coverage.json` rekent `landmarks/*` bij "Beeld, performance, build en tooling zonder spelregel". Voor de House of Groningen verandert de Samen-regel niet (een statisch model; de woning is van de wereld).

## Wat in Electron beoordeeld moet worden (niets hiervan is in beeld bekeken)

1. Of de gebouwen op de goede plek en in de goede stand staan (de Apenrots, het Cruiseschip, het bijgebouw, De Oosterpoort), en of de glasdaken van de Apenrots op de goede plek zitten.
2. Of de niveaus van de Apenrots en het Cruiseschip geloofwaardig zijn naast de echte gebouwen.
3. De schaduw, de brandende ramen 's nachts en of glas als glas leest; de House of Groningen: de tweekleurige gevel, de balkons en de lichten, op afstand en dichtbij.
4. Frametijd en geheugen bij het naderen (`__scene3d.census().hero`, `residentMB`), de bouwplakken en popping bij 400 en 1.500 m.
5. Interieurs komen later in een aparte opdracht; hier is er niets voor gebouwd.

## Tests en gereedschap

`node scripts/hero3_test.mjs`; `landmarks_hero_test.mjs`, `scenebudget_test.mjs` en `hero_geheugen_test.mjs` nemen de nieuwe modellen mee; `node scripts/landmarks_stad3_gallery.mjs [--check]` maakt de vergelijkingspagina; `node scripts/landmarks_stad3_footprints.mjs` en `landmarks_stad3_volumes.mjs [--check]` halen omtrekken en volumes opnieuw uit de kaartdata en de AHN (alleen met de extracten).
