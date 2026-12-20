# Stations als hero: alle treinstations en grote busstations

Issue: "Stations: alle treinstations en grote busstations als hero/hero-licht" (epic #1460). Besluit en niveaus: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md), [LANDMARKS-HERO.md](LANDMARKS-HERO.md). Galerij met plattegrond, 3D en feedbackknoppen: [stations-hero.html](stations-hero.html).

## Aanpak

- **Drager:** een stationsmodel staat op een bestaand OSM-pand (het stationsgebouw, een perrondak, een perronhalte, een bus- of fietsenoverkapping). De stations hebben geen naam in de kaartdata, dus de **plaats** is de sleutel: een pand waarvan het midden binnen 8 m van een rij in `herostationfootprints.js` ligt krijgt het model (`herostations_registry.js`). Een model verplaatst nooit een perron en bouwt nooit in de baan: de luifel reikt hoogstens tot 0,5 m van de perronrand (`over`, uit de afstand tot het spoor), alle rekwisieten staan op of binnen die lijn.
- **Richting:** het spoor ligt altijd aan de +z-kant van het model. De tabel zegt aan welke kant het spoor ligt (`side`); de laag draait het model 180 graden als de levende omtrek de andere kant op wijst (test).
- **Typenbibliotheek** (`stationkit.js`, `herostations_buildings.js`, `herostations_canopies.js`): streekstation en stationsgebouw uit data (`wall` stucco/brick/render, `roof` hip/gable/flat, `arch`, `pavilion`, `canopy` cast/steel/none, `lantern`, `clock`), perrondak (staal of gietijzer), perronhalte (gebogen glazen kap), busoverkapping, fietsenstalling met gebogen glazen dak. Alles gesloten massieven met de bestaande `HeroBuilder`; geen nieuwe materialen of shaders.
- **Hoogte:** 3D BAG (nok min maaiveld) voor de gebouwen, een vaste waarde per type voor de OSM-daken (perrondak 5,4 m, halte 3,0 m, bus 3,4 m, fietsen 2,8 m). De test eist 5%.
- **Samen spelen:** een stationsmodel is wereldmodel: statisch en deterministisch (twee bouwen geven dezelfde geometrie, getest), niets over het net, niets per speler; elke speler ziet hetzelfde op dezelfde plek. `?perfoff=herolandmarks` zet ze uit.

## Inventaris per station

Bron: OSM (Geofabrik, `groningen-latest.osm.pbf`) via de provinciecache, straal 220 m rond het stationspunt; het OV-bestand (`trainschedule.json`) kent 26 stations (waaronder Assen en Leer/Duitsland buiten de provincie). Het Hoofdstation (Noordrail) is het bestaande hero van de stad.

| Station | x, y (kaart) | Stationsgebouw | Stukken (modellen) | Status |
|---|---|---|---|---|
| Appingedam | 19593, -12190 | geen | geen drager in de kaartdata | geen pand: perronset op de perronstrook + busoverkapping, kiosk, fietsenstalling |
| Bad Nieuweschans | 42540, 2983 | geen | 1 halte | gebouwd + fietsenstalling |
| Baflo | -3331, -15703 | getagd (OSM) | 1 streekstation, 1 halte | gebouwd + fietsenstalling |
| Bedum | 1688, -9760 | geen | 2 halte | gebouwd + kiosk, fietsenstalling |
| Delfzijl | 23687, -13162 | geschat | 1 streekstation | gebouwd + busoverkapping, kiosk, fietsenstalling |
| Delfzijl West | 22578, -12947 | geen | geen drager in de kaartdata | geen pand: perronset op de perronstrook + fietsenstalling, trappenhuis |
| Eemshaven | 17218, -26931 | geen | 1 halte | gebouwd + kiosk, fietsenstalling |
| Grijpskerk | -17092, -3789 | geen | geen drager in de kaartdata | geen pand: perronset op de perronstrook |
| Groningen | -43, 1007 | bestaand hero (Noordrail) | 2 busoverkapping, 3 halte, 5 perrondak | gebouwd + busoverkapping, kiosk, fietsenstalling, liftkoker |
| Groningen Europapark | 1417, 1624 | geen | 3 perrondak | gebouwd + busoverkapping, kiosk, fietsenstalling, liftkoker |
| Groningen Noord | -582, -1173 | geen | 2 perrondak | gebouwd + busoverkapping, kiosk, fietsenstalling |
| Haren | 3630, 4908 | geen | geen drager in de kaartdata | geen pand: perronset op de perronstrook + busoverkapping, kiosk, fietsenstalling |
| Hoogezand-Sappemeer | 13880, 6399 | getagd (OSM) | 1 streekstation | gebouwd |
| Kropswolde | 10667, 6260 | geen | geen drager in de kaartdata | geen pand: perronset op de perronstrook + fietsenstalling |
| Loppersum | 11942, -13044 | geen | 2 halte | gebouwd + busoverkapping, kiosk, fietsenstalling |
| Martenshoek | 11844, 6325 | geen | geen drager in de kaartdata | geen pand: perronset op de perronstrook + fietsenstalling |
| Roodeschool | 12487, -22653 | geen | 1 halte | gebouwd + busoverkapping |
| Sauwerd | -1772, -7993 | getagd (OSM) | 1 streekstation | gebouwd + kiosk, fietsenstalling |
| Scheemda | 27712, 5486 | getagd (OSM) | 1 streekstation | gebouwd + busoverkapping, kiosk, fietsenstalling |
| Stedum | 7959, -12032 | geen | 1 halte | gebouwd + fietsenstalling |
| Uithuizen | 6946, -21283 | geen | 1 halte, 1 perrondak | gebouwd |
| Uithuizermeeden | 9968, -21818 | geen | 1 halte | gebouwd + fietsenstalling |
| Usquert | 2630, -20243 | geen | 1 fietsenstalling | gebouwd + fietsenstalling |
| Veendam | 21721, 12343 | geen | 1 halte | gebouwd + busoverkapping, kiosk, fietsenstalling |
| Warffum | -188, -18992 | geen | 1 halte | gebouwd + kiosk, fietsenstalling |
| Winschoten | 31634, 8324 | geschat | 1 stationsgebouw | gebouwd + kiosk, fietsenstalling, liftkoker |
| Winsum | -3180, -12259 | geen | 1 fietsenstalling | gebouwd + busoverkapping, kiosk, fietsenstalling |
| Zuidbroek | 20291, 6322 | getagd (OSM) | 1 streekstation | gebouwd + kiosk, fietsenstalling |
| Zuidhorn | -10616, -3026 | geen | 1 busoverkapping, 1 perrondak | gebouwd + busoverkapping, kiosk, fietsenstalling |

## Modellen per type

| Type | Driehoeken niveau 0 (spec) | niveau 1 | Opmerking |
|---|---|---|---|
| streekstation | 3000 tot 30000 | 400 tot 6500 | kleine stationsgebouwen: hero-licht (spec 6.000 tot 20.000; de kleinste, Sauwerd en Hoogezand, komen op ca. 3.800 omdat het gebouw maar 70 tot 100 m2 is) |
| stationsgebouw | 8000 tot 30000 | 800 tot 6500 | het grote gebouw met middenpaviljoen (Winschoten) |
| perrondak | 3000 tot 30000 | 300 tot 6500 | lange daken, de rafters en kolommen groeien mee met de lengte |
| halte | 900 tot 20000 | 200 tot 6500 | een schuilhuisje van 20 tot 40 m2: kleiner dan het hero-licht van de spec |
| busoverkapping | 800 tot 20000 | 250 tot 6500 | rij abri's met windschermen, banken, zuil en fietsrek |
| fietsenstalling | 2000 tot 20000 | 300 tot 6500 | gebogen glazen dak met rekken |
| perronset | 1500 tot 15000 | 150 tot 4000 | undefined |
| kiosk | 400 tot 8000 | 100 tot 3000 | undefined |
| trappenhuis | 1500 tot 20000 | 300 tot 5000 | undefined |
| liftkoker | 400 tot 8000 | 100 tot 3000 | undefined |

Verre niveaus: een eenvoudig blok of een dak (< 200 driehoeken, getest). Niveau 2 (silhouet) is het oude model als dat bestond, anders staat niveau 1 ervoor in.

## De stukken (herostationfootprints.js)

| Station | Type | OSM-pand | BAG | Rechthoek (m) | Hoogte (m) | Jaccard omtrek/rechthoek | Spoorkant, vrij (m) |
|---|---|---|---|---|---|---|---|
| Bad Nieuweschans | halte | 956255703 | - | 10.1 x 3.3 | 3 (type) | 0.99 | +, 8.8 |
| Baflo | streekstation | 271249794 | 0053100000004360 | 17.8 x 7 | 10.8 (3dbag) | 1 | -, 10.2 |
| Baflo | halte | 271250309 | 0053100000004340 | 9.6 x 2.9 | 3 (type) | 1 | +, 10 |
| Bedum | halte | 1303770891 | - | 10.8 x 2.8 | 3 (type) | 0.99 | +, 6.1 |
| Bedum | halte | 1368102009 | - | 14.2 x 2 | 3 (type) | 0.99 | -, 2.4 |
| Delfzijl | streekstation (geschat) | 278854203 | 0010100000014533 | 20.9 x 9.7 | 11 (3dbag) | 0.99 | -, 8.8 |
| Eemshaven | halte | 575216867 | - | 7.3 x 2.6 | 3 (type) | 1 | -, 3.9 |
| Groningen | busoverkapping | 21047965 | - | 61.5 x 11.3 | 3.4 (type) | 0.99 | -, 27.3 |
| Groningen | halte | 604914330 | - | 24.1 x 5.1 | 3 (type) | 0.97 | -, 41 |
| Groningen | halte | 604914338 | - | 23.8 x 4.8 | 3 (type) | 1 | +, 43.3 |
| Groningen | perrondak | 1394027047 | - | 163.3 x 14.4 | 5.4 (type) | 0.91 | -, 1.5 |
| Groningen | perrondak | 1394027050 | - | 153.6 x 12.3 | 5.4 (type) | 0.88 | -, 0.5 |
| Groningen | busoverkapping | 1499173916 | - | 163.5 x 10.9 | 3.4 (type) | 1 | +, 20.3 |
| Groningen | perrondak | 1549110434 | - | 317.4 x 12.4 | 5.4 (type) | 0.88 | -, 2.4 |
| Groningen | perrondak | 1549110435 | - | 153.7 x 11.8 | 5.4 (type) | 0.88 | +, 1.3 |
| Groningen | perrondak | 1559246485 | - | 155.2 x 10.6 | 5.4 (type) | 0.93 | -, 24.6 |
| Groningen | halte | 1565651644 | - | 21.1 x 5 | 3 (type) | 0.94 | -, 49.5 |
| Groningen Europapark | perrondak | 520810640 | - | 61.3 x 8.7 | 5.4 (type) | 0.98 | -, 1.2 |
| Groningen Europapark | perrondak | 520810642 | - | 47.8 x 12.1 | 5.4 (type) | 0.99 | +, 0.5 |
| Groningen Europapark | perrondak | 807243752 | - | 47.6 x 12.4 | 5.4 (type) | 0.98 | +, 2.5 |
| Groningen Noord | perrondak | 796092474 | - | 76 x 5.7 | 5.4 (type) | 0.98 | +, 3.4 |
| Groningen Noord | perrondak | 796092475 | - | 75.9 x 5.8 | 5.4 (type) | 0.98 | +, 4.4 |
| Hoogezand-Sappemeer | streekstation | 295909598 | 0018100000048787 | 19 x 11.2 | 5.4 (3dbag) | 0.9 (was 0.34) | -, 7.9 |
| Loppersum | halte | 1370084560 | - | 7 x 1.8 | 3 (type) | 1 | -, 2.5 |
| Loppersum | halte | 1370084561 | - | 7.1 x 1.9 | 3 (type) | 0.96 | -, 2.5 |
| Roodeschool | halte | 1013482396 | - | 3.9 x 2.6 | 3 (type) | 0.99 | -, 9.1 |
| Sauwerd | streekstation | 270539693 | 0053100000000234 | 14.3 x 10 | 8.8 (3dbag) | 0.93 (was 0.72) | +, 7.5 |
| Scheemda | streekstation | 191464960 | 1895100000014348 | 16.5 x 6.9 | 11.5 (3dbag) | 1 | -, 5 |
| Stedum | halte | 1369683267 | - | 14.2 x 1.9 | 3 (type) | 0.96 | +, 2.5 |
| Uithuizen | halte | 1328486103 | - | 8.6 x 8.5 | 3 (type) | 0.98 | -, 33.5 |
| Uithuizen | perrondak | 1328486268 | - | 42.5 x 13.7 | 5.4 (type) | 1 | +, 3 |
| Uithuizermeeden | halte | 499036746 | - | 9.5 x 2.8 | 3 (type) | 1 | -, 4.1 |
| Usquert | fietsenstalling | 144057990 | - | 9.4 x 4.5 | 2.8 (type) | 0.97 | +, 6.3 |
| Veendam | halte | 1327613064 | - | 20.1 x 5.5 | 3 (type) | 0.99 | -, 13.9 |
| Warffum | halte | 278038069 | - | 9.6 x 3 | 3 (type) | 0.97 | +, 4.2 |
| Winschoten | stationsgebouw (geschat) | 194936134 | 1895100000011812 | 51.9 x 12.2 | 12.9 (3dbag) | 0.97 (was 0.77) | -, 8 |
| Winsum | fietsenstalling | 270977996 | 0053100000009187 | 12 x 5.6 | 2.8 (type) | 1 | +, 46 |
| Zuidbroek | streekstation | 272604253 | 1987100000001914 | 45.1 x 11.6 | 14 (3dbag) | 0.95 (was 0.84) | -, 7.4 |
| Zuidhorn | busoverkapping | 512298717 | - | 8.1 x 8 | 3.4 (type) | 0.79 | -, 43.8 |
| Zuidhorn | perrondak | 1090232456 | - | 45.8 x 5 | 5.4 (type) | 1 | +, 16.4 |

De kolom Jaccard is die van het model tegen de echte omtrek; de L-, T- en U-vormige omtrekken zijn als rechthoeken op de echte contour gebouwd (zie Voor en na).

## Uiterlijk uit Mapillary (CC BY-SA 4.0)

Per station zijn per zoekopdracht (een vak van ca. 120 m rond het pand) hooguit enkele beelden gekozen met de kijkrichting naar het gebouw, bekeken en als data genoteerd (`stations_looks.mjs`). De beelden staan buiten git (`data/cache/mapillary-hero/`, image-id's in `log.json` daar); in de repo en de galerij staan geen foto's. Bron: Mapillary-bijdragers, CC BY-SA 4.0. Het token komt uitsluitend uit `scripts/lib/mapillary_token.mjs` (van de branch v077-d-mapillary; die twee scripts staan hier als kopie, bij het samenvoegen identiek).

- **Baflo** (beeld bekeken): twee bouwlagen, wit gepleisterd, donker grijs pannendak met overstek, ronde ramen op de begane grond en rechte erboven, kleine glazen portiekkap boven de deur; ernaast een moderne glazen perronhalte.
- **Sauwerd** (beeld bekeken): wit gepleisterd huisvormig stationsgebouw, donker dak, schoorstenen, lijstwerk in crème; geen perronluifel.
- **Scheemda** (beeld bekeken): rode baksteen, lange luifel van staal en glas langs het perron op gietijzeren kolommen, sierlijk hekwerk, klok onder de luifel.
- **Zuidbroek** (geschat): geen beeld in de kaartlaag gevonden; schatting: stationsgebouw uit 1868 in baksteen met luifel (zusterstation van Scheemda en Winschoten).
- **Delfzijl** (beeld bekeken): rode baksteen met hoge ramen aan het plein; welk pand het stationsgebouw is staat niet getagd: het oudste openbare pand naast het perron is gekozen (geschat).
- **Hoogezand-Sappemeer** (beeld bekeken): jaren-80-gebouw, oranje pleisterwerk, glazen kap met groen kozijn boven de ingang, gebogen glazen fietsenstalling ernaast.
- **Winschoten** (beeld bekeken): groot gebouw uit 1868 in rode baksteen met crème gepleisterde rondbogen op pilasters, lange luifel van staal en glas op donkergroene gietijzeren kolommen met spanten, klok onder de luifel.
- **Groningen Noord** (beeld bekeken): het perron ligt op een betonnen viaduct boven de weg: betonbalken, een blauwe bandbord, voetgangersdoorgang eronder; de perrondaken zijn twee lange smalle daken erop.

## Voor en na (Jaccard)

| Stationsgebouw | voor: rechthoek | na: echte omtrek als rechthoeken |
|---|---|---|
| Hoogezand-Sappemeer (295909598) | 0.34 | 0.9 met 3 rechthoeken (1 gedraaid) |
| Sauwerd (270539693) | 0.72 | 0.93 met 3 rechthoeken (0 gedraaid) |
| Winschoten (194936134) | 0.77 | 0.97 met 3 rechthoeken (0 gedraaid) |
| Zuidbroek (272604253) | 0.84 | 0.95 met 2 rechthoeken (0 gedraaid) |

De omtrek wordt in het lokale vlak van het model op een raster van 0,25 m opgedeeld in de grootste vrije rechthoeken, plus een gedraaide rechthoek voor een vleugel onder een andere hoek (`scripts/lib/stations_rects.mjs`). De grootste rechthoek is het hoofdgebouw met luifel en ingang, de rest zijn vleugels met een lager dak (`HeroBuilder.xf` plaatst een deel op het grondplan). De galerij toont beide.

## De perronlaag: stations zonder pand en elk perron

De perronrijen van de kaart (`map.perrons`: de stadsstations en een strook per landhalte) krijgen een **perronset** (`herostations_platform.js`, `herostations_layer3d.js`): een dak op palen met spant, een klok, banken, een lamp, een dienstregelingkast en borden, op de strook zelf. De set staat op de hoogte van de perronvloer (`y0` = bovenkant van de strook: Groningen Noord 6,6 m, een halte 1,0 m), is smaller dan het perron min 0,5 m aan elke kant (dus nooit tot de spoorruimte), blijft 8 m uit de uiteinden (trappen en hellingen), uit de buurt van het bestaande halteluifeltje van de landhaltes en uit de OSM-daken en stationsgebouwen die al een model hebben. Op de echte kaart (de test met `GAME_WORLD`) zijn dat 95 sets bij alle 29 stations, waaronder Appingedam, Delfzijl West, Grijpskerk, Haren, Kropswolde en Martenshoek, die geen pand in de kaartdata hebben. Perron, hoogtemodel en `perrons.js` zijn niet aangeraakt: alles staat erbovenop.

## Busknooppunten, P+R, kiosken en fietsenstallingen (vrijstaand)

Plaatsing op de OSM-haltepunten van de knooppunten (haltes met Station, P+R of een plein in de naam, in clusters van 150 m) en op vrije grond (geen gebouw, geen weg binnen 2,2 m, geen spoor binnen 3,6 m; `scripts/stations_sites.mjs`). Een abri staat achter de stoeprand met de voorkant naar de weg; hij heeft windschermen, banken, dienstregelingkasten (leeg, zonder tekst), een informatiezuil, bordjes in de verzonnen Noordrail-kleuren en fietsrekken. Een kiosk (loket met balie, luifel en bord) en een fietsenstalling met glazen dak staan 16 tot 90 m van het station op vrije grond.

| Knooppunt | abri's | kiosk | fietsenstalling |
|---|---|---|---|
| Groningen Noord | 1 | 1 | 1 |
| P+R Reitdiep | 1 | 0 | 0 |
| Winsum | 1 | 1 | 1 |
| Groningen | 9 | 1 | 2 |
| P+R Hoogkerk A7 | 5 | 0 | 0 |
| Zuidhorn | 1 | 1 | 1 |
| P+R Leek A7 | 2 | 0 | 0 |
| P+R Marum | 3 | 0 | 0 |
| P+R Kardinge | 5 | 0 | 0 |
| P+R Meerstad | 1 | 0 | 0 |
| P+R Euroborg | 1 | 0 | 0 |
| Groningen Europapark | 4 | 1 | 1 |
| Haren | 2 | 1 | 1 |
| Loppersum | 1 | 1 | 1 |
| Roodeschool | 1 | 0 | 0 |
| Appingedam | 1 | 1 | 1 |
| Appingedam busstation | 1 | 0 | 0 |
| Delfzijl | 2 | 1 | 1 |
| Veendam | 1 | 1 | 1 |
| Scheemda | 2 | 1 | 1 |
| Stadskanaal busstation | 1 | 0 | 0 |
| Bad Nieuweschans | 0 | 0 | 1 |
| Baflo | 0 | 0 | 1 |
| Bedum | 0 | 1 | 1 |
| Delfzijl West | 0 | 0 | 1 |
| Eemshaven | 0 | 1 | 1 |
| Kropswolde | 0 | 0 | 1 |
| Martenshoek | 0 | 0 | 1 |
| Sauwerd | 0 | 1 | 1 |
| Stedum | 0 | 0 | 1 |
| Uithuizermeeden | 0 | 0 | 1 |
| Usquert | 0 | 0 | 1 |
| Warffum | 0 | 1 | 1 |
| Winschoten | 0 | 1 | 1 |
| Zuidbroek | 0 | 1 | 1 |

In totaal 96 plekken. Gemeten: abri 924 tot 13.236 driehoeken, kiosk ca. 500, fietsenstalling 3.248 tot 5.028.

## Geen dubbele abri's of luifels

`bushalte.js` zet bij elke halte een paal met bord en bij ongeveer elke tweede halte een abri (dak en glas); `stationtravel.js` zet bij elke landhalte een luifeltje (dak en achterwand, 6 x 1,8 m) op het perron. Waar een heromodel staat laat de oude code zijn eigen element weg: `bushalte.js` slaat zijn abri over als `heroAbriNear` een heroabri binnen 3,5 m van die abri (of 4,5 m van de paal) meldt, en beide perronbouwers in `stationtravel.js` laten het luifeltje weg zolang de heroes aan staan (`oudeKapAan`; elke landhalte heeft twee perronsets). De haltepaal met bord blijft, het is het enige halteteken. Met `?perfoff=herolandmarks` komen abri en luifeltje terug. Test: `stations_hero_test` sectie 5 (elke heroabri wordt gemeld, nooit twee heroabri's binnen 3 m, beide perronbouwers en `bushalte.js` vragen het).

## Voetgangersbruggen en tunnels

De bruggenlaag (`roadstructures3d.js`) tekent het dek, de pijlers, het tunneldak, de lampen en de portalen van elke brug of tunnel in de wegen, ook van fiets- en voetpaden. Daar komt niets bij: het trappenhuis en het lifthuis staan op de uiteinden. **Trappenhuis** (brug; glazen liftschacht, trap in twee vluchten van 18 treden om een bordes, bovenbordes onder een glazen kap, leuningen, lamp, bord, bank; 9,6 x 3,6 x 7,2 m): Delfzijl West (twee uiteinden van de brug van 91 m). **Lifthuis met luifel** (tunnel; glazen liftbehuizing, trapkap met leuningen, lamp, bord; 4 x 3 x 3,6 m): Groningen Europapark (de tunnel van 41 m), Groningen, Winschoten. Alleen paden van 15 m of langer binnen 140 m van een station en binnen 30 m van het spoor, op vrije grond. Haren heeft alleen een tunnel van 8 m (te kort).

## Vertrekborden (de koppeling)

`scripts/hero/stationborden.mjs (nog niet in het spel gekoppeld: het bord op de zuil wacht op de koppeling met echtedienst.js)` is een pure functie `vertrekborden(bron, plek, tijd)`: ze kent zelf geen dienstregeling. `bron` is de ingelezen `game/data/dienstregeling_groningen.json` plus de functies van `game/js/echtedienst.js` (`vertrekkenBijHalte`, `haltesMetNaam`, `klokTekst`, `dagsoortVan`) van de branch `v077-d-verkeer`; `plek` is `{ naam, soort }` (de heroabri's hebben het veld `board`, "Plaats, Halte" zoals in de dienstregeling; een perronset heeft de stationsnaam en soort `trein`); `tijd` is `{ weekdag, s }` uit de speltijd. Uitkomst: `regels`, bijvoorbeeld `Volgende bus 17: 14:03`, `17 Scheemda 14:03`, `12 Bellingwolde 14:08`, na de laatste rit van de dag de eerste van morgen. Echte plaatsnamen staan op het bord, de dienstregeling kent geen vervoerder (geen echt bedrijf op een bord). Getest met een mock (`scripts/stationborden_test.mjs`, 12 controles) en eenmalig, buiten de repo, tegen de echte `echtedienst.js` en het JSON-bestand (Winschoten, Zuidhorn, Groningen: juiste lijnen en tijden).

**Wat de merge-agent moet koppelen:** (1) `bron` samenstellen uit de ingelezen data en `echtedienst.js`; (2) de modellen hebben alleen geometrie: een bord met tekst is een canvas-textuur op de lichte vlakken (`G_LIT`) of op de bestaande naam-label van `bushalte.js` (`zetNaam`, het label van de dichtstbijzijnde halte): laat dat label de regels van `vertrekborden` tonen, één keer per game-minuut ververst; (3) per perronset de stationsnaam als `plek` (`row.st` uit de perronrij). Niet gekoppeld hier: de borden tonen nog geen tekst.

## De perronstrook van het spel (afwijking, #1745)

De perronstrook die het spel bij een landhalte bijzet (`countryPlatformRow`, 80 m) staat op een echt spoor: bij 21 van de 26 haltes ligt hij binnen 5 m van een OSM-perron. Langs het spoor ligt hij 40 tot 70 m naast het OSM-stationspunt en het stationsgebouw (de OV-haltepositie, niet het perron); bij Scheemda (58 m dwars van een OSM-perron) en Zuidbroek (14 m) ook zijdelings. Gecontroleerd op de luchtfoto (PDOK 2025) bij Zuidbroek en Scheemda. Coordinaten en voorstel: issue #1745. `perrons.js` en de spoorgeometrie zijn niet aangeraakt. De modellen volgen beide: de **stationsgebouwen** staan bij het echte pand (test: hooguit 30 m van een OSM-perron), de **perronsets** staan op de perronstrook van het spel (test op de echte kaart: op de strook, op zijn hoogte). Waar de twee uit elkaar liggen (tot ca. 100 m) staat het gebouw dus naast een ander stuk perron dan de set; in de kolom `dStrook` van `herostationfootprints.js` staat de afstand per stuk.

## Hoogezand-Sappemeer: Jaccard 0,90 bewust geaccepteerd

De omtrek (72 m2) is een hoofdgebouw van 12,25 x 4,75 m met een klein deel van 2 x 1,5 m en een gedraaide vleugel van 6,75 x 0,75 m onder 30 graden (een luifel of uitbouw). Zonder de gedraaide vleugel is de Jaccard 0,83 en met 0,90 (raster 0,25 m). Verfijnen kan alleen met een smallere vleugel of een echte polygoonextrusie; een vleugel van 0,75 m is al de ondergrens (`stations_rects.mjs`) en weinig zichtbaar. 0,90 is nipt gehaald en hier **expliciet geaccepteerd**.

## Wat nog ontbreekt (eerlijk)

- **Eemshaven en Hoogezand als busstation:** in de OSM-haltepunten staan voor Eemshaven en Hoogezand geen haltes met Station in de naam; die twee hebben alleen de stationsplek zelf en een fietsenstalling.
- **Het "Groningen"-busstation als gebouw:** de platforms bij het Hoofdstation en de Europaplein krijgen abri's op de haltepunten; een eigen busstationshal bestaat in de kaartdata niet en is niet verzonnen.
- **Tekst op de borden:** de logica staat (zie Vertrekborden), de tekst op de geometrie nog niet.
- **Tunnelbuizen, trappen onder het maaiveld, loketten binnen:** interieuropdracht. Haren (tunnel 8 m) heeft geen lifthuis.
- **Delfzijl en Winschoten:** het stationsgebouw is niet getagd en geschat (oudste openbare pand naast het perron).
- **Perronhoogte van OSM-daken:** `y0` komt uit de dichtstbijzijnde perronstrook binnen 8 m; verder weg staat het model op maaiveld.
- **Groningen Hoofdstation:** niet aangeraakt.

## Controlelijst voor de Electron-ronde (per type)

Beoordeel steeds: staat het op de goede plek en hoogte, niet in iets anders, zonder gaten of flikkering (ook `?perfoff=herolandmarks` aan en uit), en blijft de framerate stabiel 30 fps of beter (de perronsets, abri's en andere stationsplekken tellen mee voor de grens van drie heroes en de 250.000 driehoeken; 96 vrijstaande plekken en 95 perronsets).

| Type | Controleer in Electron |
|---|---|
| Streekstation, stationsgebouw | echte plek en voorkant naar het perron; luifel aan de spoorkant en niet over de perronrand; L-/U-vorm klopt met het echte gebouw (Sauwerd, Hoogezand-Sappemeer, Winschoten, Zuidbroek); ramen 's nachts verlicht; Delfzijl en Winschoten: is dit het echte stationsgebouw? |
| Perronset | dak op de perronvloer (Noord 6,6 m, halte 1,0 m): niet zwevend of verzonken; past in het perron zonder trein of spoor te raken (laat een trein langs rijden, vooral op de landhaltes van 3,2 m); het oude luifeltje van de landhalte is weg; klok, banken, lamp, kast aanwezig |
| Perrondak (OSM) | over het goede perron en op de goede hoogte (Noord, Europapark, Hoofdstation); geen dubbel dak met een perronset |
| Halte, busoverkapping (abri) | op de stoep, niet op de rijbaan of in een tuin; voorkant naar de weg; geen tweede abri bij dezelfde halte; de haltepaal met bord blijft; de abri's van `bushalte.js` ontbreken waar een heroabri staat |
| Kiosk, fietsenstalling | op vrije grond, niet op een fietspad of in een tuin; kiosk kijkt naar het perron; fietsenstalling niet in de weg van de ingang |
| Trappenhuis (brug) | staat aan het uiteinde van de brug en sluit aan op het dek van de bruggenlaag (bovenbordes op dekhoogte); geen tweede dek of trap; Delfzijl West |
| Lifthuis (tunnel) | naast de tunnelmond, niet in de insnijding of op het fietspad; Europapark, Groningen, Winschoten |
| Vertrekborden | na het koppelen: lijn, bestemming en tijd kloppen met de speltijd; geen echte vervoerder op het bord |

## Test en cijfers

`GAME_WORLD=<wereld> node scripts/stations_hero_test.mjs` (zonder wereld wordt het deel op de echte kaart overgeslagen): registratie en plaatsmatch, Jaccard, driehoeken per type en niveau, omhullende en luifelreikwijdte, hoogte binnen 5%, gesloten massieven, z-fight, bouwstap <= 8 ms, determinisme, geheugen <= 24 MB, de haak in de gebouwenbouw en `?perfoff`. `perron_vloer_test` (18 controles) en `train_speed_test` (21) zijn met de echte wereld gedraaid en groen, net als `landmarks_hero_test` en `perrons_test`.

Opnieuw maken: `node scripts/stations_inventory.mjs` en `node scripts/stations_bus_scan.mjs` (OSM-cache nodig), `node scripts/stations_hero_footprints.mjs --write` (met `GAME_WORLD` voor de perronhoogtes), `node scripts/stations_sites.mjs --write`, `node scripts/stations_hero_gallery.mjs`, `node scripts/stations_hero_doc.mjs`.
