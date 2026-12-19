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
| Appingedam | 19593, -12190 | geen | geen drager in de kaartdata | niet gebouwd: geen pand om op te zetten |
| Bad Nieuweschans | 42540, 2983 | geen | 1 halte | gebouwd |
| Baflo | -3331, -15703 | getagd (OSM) | 1 streekstation, 1 halte | gebouwd |
| Bedum | 1688, -9760 | geen | 2 halte | gebouwd |
| Delfzijl | 23687, -13162 | geschat | 1 streekstation | gebouwd |
| Delfzijl West | 22578, -12947 | geen | geen drager in de kaartdata | niet gebouwd: geen pand om op te zetten |
| Eemshaven | 17218, -26931 | geen | 1 halte | gebouwd |
| Grijpskerk | -17092, -3789 | geen | geen drager in de kaartdata | niet gebouwd: geen pand om op te zetten |
| Groningen | -43, 1007 | bestaand hero (Noordrail) | 2 busoverkapping, 3 halte, 5 perrondak | gebouwd |
| Groningen Europapark | 1417, 1624 | geen | 3 perrondak | gebouwd |
| Groningen Noord | -582, -1173 | geen | 2 perrondak | gebouwd |
| Haren | 3630, 4908 | geen | geen drager in de kaartdata | niet gebouwd: geen pand om op te zetten |
| Hoogezand-Sappemeer | 13880, 6399 | getagd (OSM) | 1 streekstation | gebouwd |
| Kropswolde | 10667, 6260 | geen | geen drager in de kaartdata | niet gebouwd: geen pand om op te zetten |
| Loppersum | 11942, -13044 | geen | 2 halte | gebouwd |
| Martenshoek | 11844, 6325 | geen | geen drager in de kaartdata | niet gebouwd: geen pand om op te zetten |
| Roodeschool | 12487, -22653 | geen | 1 halte | gebouwd |
| Sauwerd | -1772, -7993 | getagd (OSM) | 1 streekstation | gebouwd |
| Scheemda | 27712, 5486 | getagd (OSM) | 1 streekstation | gebouwd |
| Stedum | 7959, -12032 | geen | 1 halte | gebouwd |
| Uithuizen | 6946, -21283 | geen | 1 halte, 1 perrondak | gebouwd |
| Uithuizermeeden | 9968, -21818 | geen | 1 halte | gebouwd |
| Usquert | 2630, -20243 | geen | 1 fietsenstalling | gebouwd |
| Veendam | 21721, 12343 | geen | 1 halte | gebouwd |
| Warffum | -188, -18992 | geen | 1 halte | gebouwd |
| Winschoten | 31634, 8324 | geschat | 1 stationsgebouw | gebouwd |
| Winsum | -3180, -12259 | geen | 1 fietsenstalling | gebouwd |
| Zuidbroek | 20291, 6322 | getagd (OSM) | 1 streekstation | gebouwd |
| Zuidhorn | -10616, -3026 | geen | 1 busoverkapping, 1 perrondak | gebouwd |

## Modellen per type

| Type | Driehoeken niveau 0 (spec) | niveau 1 | Opmerking |
|---|---|---|---|
| streekstation | 3000 tot 25000 | 400 tot 6500 | kleine stationsgebouwen: hero-licht (spec 6.000 tot 20.000; de kleinste, Sauwerd en Hoogezand, komen op ca. 3.800 omdat het gebouw maar 70 tot 100 m2 is) |
| stationsgebouw | 8000 tot 30000 | 800 tot 6500 | het grote gebouw met middenpaviljoen (Winschoten) |
| perrondak | 3000 tot 30000 | 300 tot 6500 | lange daken, de rafters en kolommen groeien mee met de lengte |
| halte | 900 tot 20000 | 200 tot 6500 | een schuilhuisje van 20 tot 40 m2: kleiner dan het hero-licht van de spec |
| busoverkapping | 800 tot 20000 | 250 tot 6500 | rij abri's met windschermen, banken, zuil en fietsrek |
| fietsenstalling | 2000 tot 20000 | 300 tot 6500 | gebogen glazen dak met rekken |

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
| Groningen | perrondak | 1394027050 | - | 153.6 x 12.3 | 5.4 (type) | 0.88 (gelijke opp.) | -, 0.5 |
| Groningen | busoverkapping | 1499173916 | - | 163.5 x 10.9 | 3.4 (type) | 1 | +, 20.3 |
| Groningen | perrondak | 1549110434 | - | 317.4 x 12.4 | 5.4 (type) | 0.88 (gelijke opp.) | -, 2.4 |
| Groningen | perrondak | 1549110435 | - | 153.7 x 11.8 | 5.4 (type) | 0.88 (gelijke opp.) | +, 1.3 |
| Groningen | perrondak | 1559246485 | - | 155.2 x 10.6 | 5.4 (type) | 0.93 | -, 24.6 |
| Groningen | halte | 1565651644 | - | 21.1 x 5 | 3 (type) | 0.94 | -, 49.5 |
| Groningen Europapark | perrondak | 520810640 | - | 61.3 x 8.7 | 5.4 (type) | 0.98 | -, 1.2 |
| Groningen Europapark | perrondak | 520810642 | - | 47.8 x 12.1 | 5.4 (type) | 0.99 | +, 0.5 |
| Groningen Europapark | perrondak | 807243752 | - | 47.6 x 12.4 | 5.4 (type) | 0.98 | +, 2.5 |
| Groningen Noord | perrondak | 796092474 | - | 76 x 5.7 | 5.4 (type) | 0.98 | +, 3.4 |
| Groningen Noord | perrondak | 796092475 | - | 75.9 x 5.8 | 5.4 (type) | 0.98 | +, 4.4 |
| Hoogezand-Sappemeer | streekstation | 295909598 | 0018100000048787 | 11.4 x 6.7 | 5.4 (3dbag) | 0.34 (gelijke opp.) | -, 7.9 |
| Loppersum | halte | 1370084560 | - | 7 x 1.8 | 3 (type) | 1 | -, 2.5 |
| Loppersum | halte | 1370084561 | - | 7.1 x 1.9 | 3 (type) | 0.96 | -, 2.5 |
| Roodeschool | halte | 1013482396 | - | 3.9 x 2.6 | 3 (type) | 0.99 | -, 9.1 |
| Sauwerd | streekstation | 270539693 | 0053100000000234 | 12.1 x 8.5 | 8.8 (3dbag) | 0.72 (gelijke opp.) | +, 7.5 |
| Scheemda | streekstation | 191464960 | 1895100000014348 | 16.5 x 6.9 | 11.5 (3dbag) | 1 | -, 5 |
| Stedum | halte | 1369683267 | - | 14.2 x 1.9 | 3 (type) | 0.96 | +, 2.5 |
| Uithuizen | halte | 1328486103 | - | 8.6 x 8.5 | 3 (type) | 0.98 | -, 33.5 |
| Uithuizen | perrondak | 1328486268 | - | 42.5 x 13.7 | 5.4 (type) | 1 | +, 3 |
| Uithuizermeeden | halte | 499036746 | - | 9.5 x 2.8 | 3 (type) | 1 | -, 4.1 |
| Usquert | fietsenstalling | 144057990 | - | 9.4 x 4.5 | 2.8 (type) | 0.97 | +, 6.3 |
| Veendam | halte | 1327613064 | - | 20.1 x 5.5 | 3 (type) | 0.99 | -, 13.9 |
| Warffum | halte | 278038069 | - | 9.6 x 3 | 3 (type) | 0.97 | +, 4.2 |
| Winschoten | stationsgebouw (geschat) | 194936134 | 1895100000011812 | 45.5 x 10.7 | 12.9 (3dbag) | 0.77 (gelijke opp.) | -, 8 |
| Winsum | fietsenstalling | 270977996 | 0053100000009187 | 12 x 5.6 | 2.8 (type) | 1 | +, 46 |
| Zuidbroek | streekstation | 272604253 | 1987100000001914 | 41.3 x 10.6 | 14 (3dbag) | 0.84 (gelijke opp.) | -, 7.4 |
| Zuidhorn | busoverkapping | 512298717 | - | 8.1 x 8 | 3.4 (type) | 0.79 (gelijke opp.) | -, 43.8 |
| Zuidhorn | perrondak | 1090232456 | - | 45.8 x 5 | 5.4 (type) | 1 | +, 16.4 |

Een rechthoek haalt Jaccard 0,9 alleen op een rechthoekige omtrek. Bij de L-vormige of scheve omtrekken (Sauwerd, Hoogezand-Sappemeer, Winschoten, Zuidbroek) krijgt het model een rechthoek van gelijke oppervlakte (`mlen` x `mwid`, minstens 0,6 maal de maat): beter te klein dan in het perron. Een echte polygooncontour per stuk is een vervolgstap.

## Uiterlijk uit Mapillary (CC BY-SA 4.0)

Per station zijn per zoekopdracht (een vak van ca. 120 m rond het pand) hooguit enkele beelden gekozen met de kijkrichting naar het gebouw, bekeken en als data genoteerd (`herostations_looks.js`). De beelden staan buiten git (`data/cache/mapillary-hero/`, image-id's in `log.json` daar); in de repo en de galerij staan geen foto's. Bron: Mapillary-bijdragers, CC BY-SA 4.0. Het token komt uitsluitend uit `scripts/lib/mapillary_token.mjs` (van de branch v077-d-mapillary; die twee scripts staan hier als kopie, bij het samenvoegen identiek).

- **Baflo** (beeld bekeken): twee bouwlagen, wit gepleisterd, donker grijs pannendak met overstek, ronde ramen op de begane grond en rechte erboven, kleine glazen portiekkap boven de deur; ernaast een moderne glazen perronhalte.
- **Sauwerd** (beeld bekeken): wit gepleisterd huisvormig stationsgebouw, donker dak, schoorstenen, lijstwerk in crème; geen perronluifel.
- **Scheemda** (beeld bekeken): rode baksteen, lange luifel van staal en glas langs het perron op gietijzeren kolommen, sierlijk hekwerk, klok onder de luifel.
- **Zuidbroek** (geschat): geen beeld in de kaartlaag gevonden; schatting: stationsgebouw uit 1868 in baksteen met luifel (zusterstation van Scheemda en Winschoten).
- **Delfzijl** (beeld bekeken): rode baksteen met hoge ramen aan het plein; welk pand het stationsgebouw is staat niet getagd: het oudste openbare pand naast het perron is gekozen (geschat).
- **Hoogezand-Sappemeer** (beeld bekeken): jaren-80-gebouw, oranje pleisterwerk, glazen kap met groen kozijn boven de ingang, gebogen glazen fietsenstalling ernaast.
- **Winschoten** (beeld bekeken): groot gebouw uit 1868 in rode baksteen met crème gepleisterde rondbogen op pilasters, lange luifel van staal en glas op donkergroene gietijzeren kolommen met spanten, klok onder de luifel.
- **Groningen Noord** (beeld bekeken): het perron ligt op een betonnen viaduct boven de weg: betonbalken, een blauwe bandbord, voetgangersdoorgang eronder; de perrondaken zijn twee lange smalle daken erop.

## Wat nog ontbreekt (eerlijk)

- **Stations zonder drager in de kaartdata:** Appingedam, Delfzijl West, Grijpskerk, Haren, Kropswolde, Martenshoek. De perronkappen en schuilhuisjes zijn daar een attribuut van het perron (`shelter=yes`), geen pand. Een model heeft een pand nodig als drager; een eigen perronlaag (modellen op de perronstrook uit `map.perrons`, met de perronhoogte) is een aparte opdracht.
- **Stationsgebouwen die niet getagd zijn** (Delfzijl, Winschoten): het oudste openbare pand naast het perron; beoordelen in Electron of het klopt.
- **Busstations en P+R:** alleen de OSM-daken met een bushalte erbij (Groningen 2, Zuidhorn 1). De grote busknooppunten (Europaplein, Zuidhorn, Hoogezand, Veendam, Stadskanaal, Delfzijl, Winschoten, Eemshaven) en de P+R-locaties (Haren, Reitdiep, Kardinge, Hoogkerk, Euroborg) hebben in de kaartdata geen overkapping als pand; ze komen met de perronlaag of een haltelaag.
- **Voetgangersbruggen, tunnels, kiosken, informatiezuilen:** alleen de zuil en de borden in de busoverkapping; trappenhuizen en tunnels horen bij de interieuropdracht.
- **Het perronhoogte-effect:** de modellen staan op de hoogte van het pand (zoals elk gebouw). Op een verhoogd perron (Groningen Noord, 5,6 m) hangt het perrondak dan op maaiveld: in Electron beoordelen.
- **Groningen Hoofdstation:** niet aangeraakt; de perrondaken ernaast zijn de 5 OSM-daken (laag 1) en komen hier als perrondak.

## Test en cijfers

`node scripts/stations_hero_test.mjs`: registratie en plaatsmatch, Jaccard, driehoeken per type en niveau, omhullende en luifelreikwijdte, hoogte binnen 5%, gesloten massieven, z-fight, bouwstap <= 8 ms, determinisme, geheugen <= 24 MB, de haak in de gebouwenbouw en `?perfoff`. Bestaande tests (`landmarks_hero_test`, `perrons_test`, `perron_vloer_test`) blijven groen; `train_speed_test` en de echte-kaart-delen sloegen zonder `game/world` over.

Opnieuw maken: `node scripts/stations_inventory.mjs` (OSM-cache nodig), `node scripts/stations_hero_footprints.mjs --write`, `node scripts/stations_hero_gallery.mjs`, `node scripts/stations_hero_doc.mjs`.
