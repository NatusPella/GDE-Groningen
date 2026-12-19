# Hero-landmarks provincie: haven, industrie, energie en kust

Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md). Spec: [wereld](../.specs-fire/standards/wereld.md). Zuster van [LANDMARKS-HERO.md](LANDMARKS-HERO.md) (de stad Groningen, 17 modellen) en [LANDMARKS-PROVINCIE.md](LANDMARKS-PROVINCIE.md) (de OSM-kits en het gebouwdetail).
Galerij met plattegrond, cijfers en 3D-beeld (massaniveau): [hero-provincie.html](hero-provincie.html). Issue: "Hero-landmarks provincie: haven, industrie, energie en kust" (#1738), epic #1460.

## Doel

De eigenaar (19-12) wil het maximale aantal hero-gebouwen: een eigen model op de echte omtrek en hoogte, 6.000 tot 60.000 driehoeken op niveau 0 (kleine gebouwen vanaf 6.000, de kleinste gemalen vanaf 2.000), daarna 1 massa, 2 silhouet (waar er een oude vorm is), 3 ver.
Deze ronde doet de industrie, haven, energie en kust van de provincie. De stad (kantoren, onderwijs, erfgoed), de steden buiten Groningen en de stations zijn van andere agents. Constitution 2: echte gebouwen mogen, geen echte merken, bedrijven of personen in speltekst of beeld; de werktitels in deze ronde zijn verzonnen ("Ketelhuis Eemshaven Oost", "Gasunit Noordkust 1", "Silo Zeehaven"). Geen bord krijgt tekst.

## A. Inventaris op prioriteit

Bron: de OSM-pakketten van de provincie (`data/cache/province`, Geofabrik-uittreksel, ODbL) en het volledige uittreksel `groningen-latest.osm.pbf` (osmium, alleen lezen), hoogtes uit 3D BAG (CC BY, `3dbag_province.json.gz`, hoogste punt min maaiveld). Herkenbaarheid: grootte, hoogte, `man_made`, naam, wikidata.

| Prio | Kandidaat | Wat de data zegt | Stand |
| --- | --- | --- | --- |
| 1 | Eemshaven: ketelgebouw (120 m in OSM, 211 m met de schoorsteen in 3D BAG), ketelhuis en turbinehal van de gascentrale, drie gaseenheden (39 en 57 m), schoorsteen 110 m | gebouwen met BAG-id, 25.000 tot 31.000 m2 | gebouwd (6 modellen) |
| 1 | Eemshaven: tankpark, 11 witte tanks (61 m, 36 m hoog) | OSM `storage_tank` met hoogte en kleur wit | gebouwd (1 model op 11 plaatsen) |
| 1 | Eemshaven: vijf datacenters (13.000 tot 22.000 m2, 18 tot 25 m) | OSM `data_center`, BAG-id | gebouwd (4 modellen op 5 plaatsen) |
| 1 | Hoogkerk: de silo's van de voormalige suikerfabriek (50 tot 55 m) en de fabrieksloods | OSM `silo` met hoogte, BAG | gebouwd (3 silo's, 1 hal) |
| 1 | Groningen: watertorens (43 en 57 m) | OSM `water_tower`, BAG | gebouwd (2 modellen) |
| 1 | Lauwersoog: visafslag, werelderfgoedcentrum | OSM-namen, BAG | gebouwd (visafslag met Mapillary-uiterlijk; het centrum met geschatte hoogte) |
| 2 | Delfzijl: Chemie Park (procesgebouwen 52 en 59 m, fabriekshal), afvalenergiecentrale met schoorsteen 70 m | OSM-gebouwen met hoogte, `chimney` met hoogte | gebouwd |
| 2 | Industriehallen van Eemshaven, Delfzijl, Hoogkerk, Zoutkamp en Nieuwdorp (de 22 grootste, 8.000 tot 62.000 m2) | BAG-id, hoogte uit 3D BAG | gebouwd (22 hallen) |
| 2 | Gemalen (Rozema, Stad en Lande, Duurswold, De Waterwolf en de benoemde kleine) | `pumping_station` met naam | gebouwd (met uiterlijk van Rozema uit Mapillary) |
| 2 | Silo's en tanks elders in de provincie (silo vanaf 130 m2 met een bekende hoogte, tank vanaf 400 m2; de tanks van het Chemie Park en Hoogkerk) | OSM `silo` en `storage_tank` | gebouwd (automatisch gekozen; de hoogte komt uit 3D BAG waar een BAG-pand op de plek staat (26 tanks) of uit de OSM-hoogte (11); voor 57 tanks zonder enige hoogte in de data is hij geschat: 0,45 x de diameter, minstens 7 m) |
| 3 | Oostwold: hangars van het vliegveld | OSM `hangar` | gebouwd (2 hangars met boogdak) |
| 3 | Zendmasten en -torens met hoogte (20 tot 132 m; de hoogste van een groep binnen 10 m) | OSM `man_made=mast/tower` met `tower:type=communication` en een hoogte | gebouwd (188 plaatsen; roosterbouw met platforms, antennes, schotels, ladder, rode lichten) |
| 3 | Sluiswachtershuizen (het dichtstbijzijnde kleine pand binnen 45 m van een sluis uit `sluizen.json`) | OSM-gebouwen, hoogte uit 3D BAG | gebouwd (38 huizen; kolk en deuren blijven `sluizen.js`, de bruggenlaag is niet aangeraakt) |
| 3 | Pieterburen (grootste pand en een vleugel, niet bevestigd als opvang), Noordpolderzijl (zijlhuis, paviljoen, zijlgebouw), Termunterzijl (drie havenhuizen), Zoutkamp (havenloodsen, sloepenloods), Lauwersoog (havenkantoor, vijf havenloodsen) | OSM-gebouwen, 3D BAG | gebouwd (huis, hal, gemaal en bezoekerscentrum op de omtrek) |
| 3 | Havenlichten van de Eemshaven (`seamark:type=light_major`) | twee punten zonder gebouw en zonder hoogte | gebouwd (1 baken na samenvoegen van twee punten binnen 60 m; hoogte 12 m geschat) |
| - | Vuurtorens | opnieuw gezocht in het volledige uittreksel (`man_made=lighthouse/beacon`, `tower:type=lighthouse/landmark`, `seamark:type=light_*`): in de provincie staat er geen; alleen de Duitse lichten bij Emden (`Westmole`, `Ostmole`, ligt buiten de provincie) en leidlichten (`light_minor`) zonder gebouw | niet gedaan: er is geen vuurtoren in de data |
| - | Groningen Airport Eelde | ligt in Drenthe | overgeslagen (op verzoek) |
| - | Schiermonnikoog-veerhaven, de veerdienst bij Lauwersoog | de data heeft alleen veerpunten (`ferry_terminal`) en geen terminalgebouw of steiger; Schiermonnikoog zelf zit niet in de OSM-pakketten van de wereld | niet gedaan |
| - | Windmolenparken (voet) | de turbines zijn een eigen geinstancede laag; een hero-voet erbij zou dubbel in dezelfde plek staan | niet gedaan |
| - | Zeedijkgebouwen, olie- en gasterminals | geen benoemde panden; de tanks van de Eemshaven en het Chemie Park zijn gedaan | gedeeltelijk (tanks) |
| - | Brugwachtershuisjes en bruggen | de bruggenlaag blijft met rust; de kleine panden bij bruggen zijn niet apart in de data te herkennen | niet gedaan |
| - | Gasunie-achtig complex, kantoren | andere agent | niet gedaan |

## B. Opbouw

- **Plaatsen en maten** (`scripts/hero_provincie_sites.mjs`, schrijft `game/js/landmarks/heroprovincie_sites.js`): per object de omtrek uit OSM, de minimale omhullende rechthoek (`landmarkkit.outlineBox`, dezelfde als bij de stad), de omtrek in het eigen vlak van het model (vereenvoudigd tot hooguit 36 punten, 0,9 m) en de hoogte (3D BAG, anders de OSM-hoogte, anders geschat en zo gemarkeerd). Gelijke gebouwen (zelfde familie, hoogte en maat binnen 0,4 m) delen een model en dus de geometrie (de 11 tanks zijn een model). Een schoorsteen heeft geen omtrek in de data: zijn voetafdruk is een cirkel uit de hoogte (geschat).
- **Modellen** (`game/js/landmarks/heroprovincie_*.js`, een eigen bestand per groep): `heroprovincie_rond.js` (tank, silo, schoorsteen, watertoren), `heroprovincie_hal.js` (energiehal, ketelgebouw, gaseenheid, datacenter, fabrieks- en opslaghal, procestoren, gemaal, visafslag, bezoekerscentrum, hangar), `heroprovincie_kit.js` (de gedeelde onderdelen: portalen, leidingen, ladders met kooi, hekwerk, dakunits), `heroprovincie_looks.js` (het uiterlijk uit Mapillary, als gegevens), `heroprovincie_registry.js` (de regels per model: bouwer, verre vorm, driehoekgrenzen, `reach`).
  De bouwer is een generator op de HeroBuilder van de stad (`herokit.js`): alleen gesloten massieven, de zes gedeelde landmarkmaterialen, geen nieuw programma, geen dynamisch licht. Hallen staan op de **echte omtrek** (de prisma van de polygoon, dakplaat, parapet, ribben per gevel, stalen portalen, ramen, rolpoorten, regenpijpen, dakunits). De schoorstenen hebben vliegtuiglichten in de verlichte groep (branden 's nachts), ramen branden voor een deel.
- **Laag** (`heroprovincie_layer3d.js`): per plaats een `HeroLOD` van de stad (dezelfde vier niveaus, hysterese, budgetten en plakken: hooguit 3 heroes op niveau 0 en 250.000 driehoeken samen, 8 ms per plak); de plaats bestaat binnen 4.200 m van het zicht en wordt na 5.200 m losgelaten; tegelgebouwen waarvan het midden binnen de omtrek valt worden verborgen (`setBuildingHidden`, zoals bij de landmarkkits). `?perfoff=herolandmarks` laat deze laag ook uit. De haak in `scene3d.js` is een regel.
- **Hoogte**: gelijk aan het model (hoogste punt binnen 5%); een schoorsteen of ketel hoger dan de hal is een eigen onderdeel dat precies op de hoogte eindigt.

### Modellen en plaatsen (gegenereerd: `node scripts/hero_provincie_doc.mjs`)

<!-- modellen:start -->
391 plaatsen, 173 modellen (powerhall: 2 modellen op 2 plaatsen; stack: 2 modellen op 2 plaatsen; boilerhouse: 1 modellen op 1 plaatsen; ccgt: 2 modellen op 3 plaatsen; tank: 34 modellen op 94 plaatsen; datacenter: 4 modellen op 5 plaatsen; hall: 32 modellen op 32 plaatsen; tower: 2 modellen op 2 plaatsen; silo: 3 modellen op 4 plaatsen; watertower: 2 modellen op 2 plaatsen; visafslag: 1 modellen op 1 plaatsen; expo: 2 modellen op 2 plaatsen; gemaal: 12 modellen op 12 plaatsen; hangar: 2 modellen op 2 plaatsen; huis: 38 modellen op 38 plaatsen; mast: 33 modellen op 188 plaatsen; baken: 1 modellen op 1 plaatsen).

| Model (werktitel) | Familie | Bron | Voetafdruk (m) | Hoogte (m) | Driehoeken niveau 0 / 1 / ver |
| --- | --- | --- | --- | --- | --- |
| Ketelhuis Eemshaven Oost | powerhall | way/267631975 | 265.6 x 174.6 | 70 (3dbag) | 56.372 / 4.376 / 24 |
| Turbinehal Eemshaven Oost | powerhall | way/267631981 | 117.9 x 69 | 48.3 (3dbag) | 24.424 / 1.988 / 24 |
| Schoorsteen Eemshaven Oost | stack | punt | 13.5 x 13.5 | 110 (opgegeven) | 25.288 / 1.988 / 32 |
| Ketelgebouw Eemshaven Noord | boilerhouse | way/267631996 | 283.2 x 175.3 | 210.8 (3dbag) | 59.940 / 5.668 / 24 |
| Gasunit Noordkust 1 (+1) | ccgt | way/259788727 | 88.9 x 61.1 | 39.4 (3dbag) | 21.532 / 2.672 / 24 |
| Gasunit Noordkust 2 | ccgt | way/259788728 | 88.8 x 61.1 | 56.6 (3dbag) | 25.252 / 3.152 / 24 |
| Tank Eemshaven 1 (+10) | tank | way/267632002 | 61.3 x 61.2 | 36 (osm) | 23.820 / 2.408 / 80 |
| Datacenter Eemshaven A | datacenter | way/452352451 | 183.3 x 141.4 | 23.6 (3dbag) | 43.612 / 3.012 / 24 |
| Datacenter Eemshaven B (+1) | datacenter | way/881474214 | 124.7 x 116.8 | 24.4 (3dbag) | 39.112 / 2.512 / 24 |
| Datacenter Eemshaven D | datacenter | way/452352450 | 129.6 x 103.4 | 23.5 (3dbag) | 31.072 / 2.432 / 24 |
| Datacenter Eemshaven E | datacenter | way/452352449 | 129.5 x 103.4 | 22.8 (3dbag) | 31.800 / 2.432 / 24 |
| Opslaghal Eemshaven | hall | way/267632412 | 112.8 x 67.3 | 31.4 (3dbag) | 19.108 / 892 / 24 |
| Proceshal Chemiepark 1 | tower | way/278901782 | 84.8 x 49 | 52.1 (3dbag) | 16.484 / 2.124 / 24 |
| Proceshal Chemiepark 2 | tower | way/278904906 | 89.1 x 40.2 | 59.3 (3dbag) | 16.240 / 2.112 / 24 |
| Schoorsteen Afvalcentrale Delfzijl | stack | punt | 9.5 x 9.5 | 70 (opgegeven) | 17.448 / 1.592 / 32 |
| Fabriekshal Chemiepark | hall | way/278901880 | 133 x 46.3 | 38.8 (3dbag) | 19.248 / 1.184 / 24 |
| Suikersilo 1 | silo | way/268594021 | 41.6 x 41.5 | 51.8 (3dbag) | 25.440 / 2.832 / 80 |
| Suikersilo 2 | silo | way/268594022 | 46.9 x 46.8 | 56.5 (3dbag) | 27.348 / 2.964 / 80 |
| Suikersilo 3 (+1) | silo | way/268598888 | 30.5 x 30.4 | 49.3 (3dbag) | 24.684 / 2.700 / 80 |
| Fabriekshal Hoogkerk | hall | way/268596825 | 186.1 x 73.3 | 45.4 (3dbag) | 27.436 / 1.980 / 24 |
| Watertoren Noord | watertower | way/47469345 | 17.3 x 16.7 | 42.8 (3dbag) | 19.880 / 1.896 / 96 |
| Watertoren Oost | watertower | way/47468805 | 17.9 x 17.9 | 56.9 (3dbag) | 18.652 / 2.508 / 96 |
| Visafslag Lauwersoog | visafslag | way/272879932 | 159.1 x 36 | 9.8 (3dbag) | 15.524 / 3.356 / 24 |
| Waddencentrum Lauwersoog | expo | way/1164538644 | 52.6 x 52.2 | 9 (geschat) | 18.260 / 700 / 24 |
| Gemaal Rozema | gemaal | way/278831354 | 57 x 19.6 | 15.4 (3dbag) | 39.524 / 972 / 24 |
| Gemaal Stad en Lande | gemaal | way/47459275 | 29.3 x 10.7 | 8.2 (3dbag) | 10.028 / 612 / 24 |
| Gemaal Duurswold | gemaal | way/48353805 | 39.4 x 19.4 | 11.3 (3dbag) | 18.276 / 712 / 24 |
| Gemaal De Waterwolf | gemaal | way/278879378 | 52.9 x 17 | 16.5 (3dbag) | 28.888 / 668 / 24 |
| Hangar Oostwold 1 | hangar | way/190113940 | 30.3 x 21.2 | 9.9 (3dbag) | 15.684 / 56 / 24 |
| Hangar Oostwold 2 | hangar | way/703279260 | 21.3 x 20.3 | 10 (3dbag) | 11.244 / 56 / 24 |
| Zeehondenopvang Pieterburen (hoofdgebouw) | expo | way/273206024 | 89.9 x 88.4 | 11.7 (3dbag) | 35.660 / 1.028 / 24 |
| Zeehondenopvang Pieterburen (vleugel) | huis | way/273206338 | 48.6 x 25 | 12.6 (3dbag) | 16.560 / 632 / 24 |
| Zijlhuis Noordpolderzijl | huis | way/278110002 | 21.3 x 20.7 | 7.3 (3dbag) | 3.908 / 304 / 24 |
| Paviljoen Noordpolderzijl | huis | way/278111417 | 15.2 x 10.7 | 12.3 (3dbag) | 7.724 / 304 / 24 |
| Zijlgebouw Noordpolderzijl | gemaal | way/278109954 | 19 x 12 | 8.7 (3dbag) | 7.672 / 464 / 24 |
| Havenhuis Termunterzijl 1 | huis | way/278830754 | 26.5 x 13.2 | 5.6 (3dbag) | 3.280 / 240 / 24 |
| Havenhuis Termunterzijl 2 | huis | way/278830815 | 25 x 23.6 | 9.9 (3dbag) | 7.924 / 528 / 24 |
| Havenhuis Termunterzijl 3 | huis | way/278830814 | 35 x 22.6 | 10.3 (3dbag) | 10.496 / 616 / 24 |
| Sloepenloods Zoutkamp | hall | way/154342635 | 23.8 x 21.2 | 13.5 (3dbag) | 4.516 / 356 / 24 |
| Havenloods Zoutkamp 1 | hall | way/272894164 | 86.7 x 28.2 | 7.9 (3dbag) | 11.808 / 824 / 24 |
| Havenloods Zoutkamp 2 | hall | way/272894336 | 48.6 x 23.8 | 6.6 (3dbag) | 7.508 / 876 / 24 |
| Havenloods Zoutkamp 3 | hall | way/272894539 | 39.1 x 24.1 | 6.7 (3dbag) | 6.244 / 500 / 24 |
| Havenkantoor Lauwersoog | huis | way/272879905 | 37.8 x 19.7 | 6.1 (3dbag) | 5.384 / 460 / 24 |
| Havenloods Lauwersoog 1 | hall | way/272881894 | 60.2 x 50.3 | 8.2 (3dbag) | 12.772 / 632 / 24 |
| Havenloods Lauwersoog 2 | hall | way/272882433 | 45.3 x 44 | 8.8 (3dbag) | 9.816 / 592 / 24 |
| Havenloods Lauwersoog 3 | hall | way/272881413 | 90.3 x 25 | 9 (3dbag) | 12.176 / 668 / 24 |
| Havenloods Lauwersoog 4 | hall | way/272882196 | 59.8 x 35.3 | 11.6 (3dbag) | 10.484 / 716 / 24 |
| Havenloods Lauwersoog 5 | hall | way/272879442 | 39.4 x 10.5 | 12 (3dbag) | 4.664 / 408 / 24 |
| Sluiswachtershuis 76198999 | huis | way/268460929 | 11.4 x 6.6 | 5.8 (3dbag) | 2.044 / 252 / 24 |
| Sluiswachtershuis 28506453 | huis | way/268461978 | 16.7 x 11.1 | 10 (3dbag) | 5.316 / 308 / 24 |
| Sluiswachtershuis 65875508 | huis | way/269643770 | 8.8 x 6.3 | 6.2 (3dbag) | 1.524 / 152 / 24 |
| Sluiswachtershuis 13468129 | huis | way/276409689 | 15.2 x 9.2 | 9.3 (3dbag) | 5.672 / 352 / 24 |
| Sluiswachtershuis 76202990 | huis | way/278972960 | 10.8 x 8.1 | 9.1 (3dbag) | 4.152 / 248 / 24 |
| Sluiswachtershuis 72938151 | huis | way/273018321 | 17.7 x 6.1 | 6.8 (3dbag) | 3.556 / 276 / 24 |
| Sluiswachtershuis 20133977 | huis | way/278587640 | 10.4 x 5.9 | 4.8 (3dbag) | 1.320 / 152 / 24 |
| Sluiswachtershuis 14775783 | huis | way/295852256 | 20 x 13.1 | 9.2 (3dbag) | 5.568 / 428 / 24 |
| Sluiswachtershuis 30823143 | huis | way/280201857 | 14.6 x 12.3 | 7.3 (3dbag) | 2.648 / 208 / 24 |
| Sluiswachtershuis 9168431 | huis | way/278945918 | 15.5 x 11 | 7.4 (3dbag) | 2.588 / 184 / 24 |
| Sluiswachtershuis 69567850 | huis | way/499820609 | 9.4 x 7.6 | 6.6 (3dbag) | 1.560 / 152 / 24 |
| Sluiswachtershuis 14586818 | huis | way/280317276 | 11.4 x 4.9 | 8.2 (3dbag) | 4.724 / 268 / 24 |
| Sluiswachtershuis 14580188 | huis | way/280530807 | 11.8 x 11.7 | 8.2 (3dbag) | 3.264 / 296 / 24 |
| Sluiswachtershuis 7720206 | huis | way/280529123 | 11 x 10 | 7.4 (3dbag) | 2.016 / 152 / 24 |
| Sluiswachtershuis 7720200 | huis | way/281003269 | 16.5 x 10.1 | 6.9 (3dbag) | 2.208 / 152 / 24 |
| Sluiswachtershuis 14999515 | huis | way/286548678 | 13.6 x 9.4 | 7.9 (3dbag) | 3.604 / 360 / 24 |
| Sluiswachtershuis 14570253 | huis | way/286550459 | 11.5 x 10.8 | 8.4 (3dbag) | 3.448 / 324 / 24 |
| Sluiswachtershuis 92167477 | huis | way/192167474 | 14.9 x 8.5 | 8.8 (3dbag) | 5.608 / 384 / 24 |
| Sluiswachtershuis 14999467 | huis | way/285650234 | 12.8 x 9.1 | 6.4 (3dbag) | 1.848 / 152 / 24 |
| Sluiswachtershuis 43838652 | huis | way/285668759 | 15.4 x 8.4 | 7.3 (3dbag) | 3.176 / 316 / 24 |
| Sluiswachtershuis 14564477 | huis | way/286569809 | 21.8 x 7.5 | 7.6 (3dbag) | 5.024 / 376 / 24 |
| Sluiswachtershuis 14558245 | huis | way/286623984 | 18.8 x 7.5 | 10 (3dbag) | 7.288 / 336 / 24 |
| Sluiswachtershuis 14556478 | huis | way/286676626 | 16.6 x 9.3 | 8 (3dbag) | 3.836 / 340 / 24 |
| Sluiswachtershuis 22452993 | huis | way/285690619 | 14.8 x 9 | 7.9 (3dbag) | 3.656 / 328 / 24 |
| Sluiswachtershuis 14999431 | huis | way/286129962 | 13.5 x 9.4 | 8.6 (3dbag) | 4.360 / 348 / 24 |
| Sluiswachtershuis 14547297 | huis | way/286779437 | 6.8 x 6.6 | 9.3 (3dbag) | 3.384 / 200 / 24 |
| Sluiswachtershuis 14521580 | huis | way/286793308 | 8 x 6.7 | 6.7 (3dbag) | 2.112 / 224 / 24 |
| Sluiswachtershuis 14999391 | huis | way/286795652 | 12.8 x 5.7 | 6.5 (3dbag) | 2.832 / 248 / 24 |
| Sluiswachtershuis 96655078 | huis | way/273539711 | 25.2 x 10.8 | 7.8 (3dbag) | 5.132 / 460 / 24 |
| Sluiswachtershuis 7714175 | huis | way/286772283 | 19 x 12.9 | 6.9 (3dbag) | 3.260 / 292 / 24 |
| Sluiswachtershuis 7713935 | huis | way/286772859 | 13.9 x 8.6 | 7.2 (3dbag) | 2.480 / 208 / 24 |
| Zendmast Groningen 132 m | mast | punt | 15.7 x 15.7 | 132 (osm) | 16.004 / 2.084 / 12 |
| Zendmast Groningen 103 m | mast | punt | 12.8 x 12.8 | 103 (osm) | 12.764 / 1.724 / 12 |
| Zendmast Groningen 66 m (+1) | mast | punt | 9.1 x 9.1 | 66 (osm) | 8.492 / 1.292 / 12 |
| Zendmast Groningen 52 m | mast | punt | 7.7 x 7.7 | 52 (osm) | 6.884 / 1.076 / 12 |
| Zendmast Groningen 50 m (+1) | mast | punt | 7.5 x 7.5 | 50 (osm) | 6.812 / 1.076 / 12 |
| Zendmast Groningen 49 m | mast | punt | 7.4 x 7.4 | 49 (osm) | 6.596 / 1.076 / 12 |
| Zendmast Groningen 48 m (+1) | mast | punt | 7.3 x 7.3 | 48 (osm) | 6.560 / 1.076 / 12 |
| Zendmast Groningen 46 m | mast | punt | 7.1 x 7.1 | 46 (osm) | 6.308 / 1.004 / 12 |
| Zendmast Groningen 44 m (+1) | mast | punt | 6.9 x 6.9 | 44 (osm) | 6.044 / 1.004 / 12 |
| Zendmast Groningen 43 m (+2) | mast | punt | 6.8 x 6.8 | 43 (osm) | 6.008 / 1.004 / 12 |
| Zendmast Groningen 42 m (+2) | mast | punt | 6.7 x 6.7 | 42 (osm) | 5.792 / 1.004 / 12 |
| Zendmast Groningen 41 m (+5) | mast | punt | 6.6 x 6.6 | 41 (osm) | 5.756 / 932 / 12 |
| Zendmast Groningen 40 m (+4) | mast | punt | 6.5 x 6.5 | 40 (osm) | 5.540 / 932 / 12 |
| Zendmast Groningen 39 m (+8) | mast | punt | 6.4 x 6.4 | 39 (osm) | 5.504 / 932 / 12 |
| Zendmast Groningen 38 m (+4) | mast | punt | 6.3 x 6.3 | 38 (osm) | 5.468 / 932 / 12 |
| Zendmast Groningen 37 m | mast | punt | 6.2 x 6.2 | 37 (osm) | 5.240 / 932 / 12 |
| Zendmast Groningen 36 m (+15) | mast | punt | 6.1 x 6.1 | 36 (osm) | 5.204 / 932 / 12 |
| Zendmast Groningen 35 m (+27) | mast | punt | 6 x 6 | 35 (osm) | 4.952 / 824 / 12 |
| Zendmast Groningen 34 m (+8) | mast | punt | 5.9 x 5.9 | 34 (osm) | 4.916 / 824 / 12 |
| Zendmast Groningen 33 m (+5) | mast | punt | 5.8 x 5.8 | 33 (osm) | 4.880 / 824 / 12 |
| Zendmast Groningen 32 m (+8) | mast | punt | 5.8 x 5.8 | 32 (osm) | 4.664 / 824 / 12 |
| Zendmast Groningen 31 m (+8) | mast | punt | 5.7 x 5.7 | 31 (osm) | 4.628 / 824 / 12 |
| Zendmast Groningen 30 m (+8) | mast | punt | 5.6 x 5.6 | 30 (osm) | 4.412 / 824 / 12 |
| Zendmast Hoogkerk 29 m (+3) | mast | punt | 5.5 x 5.5 | 29 (osm) | 4.364 / 752 / 12 |
| Zendmast Groningen 28 m (+6) | mast | punt | 5.4 x 5.4 | 28 (osm) | 4.148 / 752 / 12 |
| Zendmast Groningen 27 m (+8) | mast | punt | 5.3 x 5.3 | 27 (osm) | 4.112 / 752 / 12 |
| Zendmast Groningen 26 m (+4) | mast | punt | 5.2 x 5.2 | 26 (osm) | 4.076 / 752 / 12 |
| Zendmast Groningen 25 m (+10) | mast | punt | 5.1 x 5.1 | 25 (osm) | 3.860 / 752 / 12 |
| Zendmast Groningen 24 m (+6) | mast | punt | 5 x 5 | 24 (osm) | 3.824 / 752 / 12 |
| Zendmast Groningen 23 m (+1) | mast | punt | 4.9 x 4.9 | 23 (osm) | 3.608 / 680 / 12 |
| Zendmast Groningen 22 m (+1) | mast | punt | 4.8 x 4.8 | 22 (osm) | 3.572 / 680 / 12 |
| Zendmast Groningen 21 m (+3) | mast | punt | 4.7 x 4.7 | 21 (osm) | 3.524 / 680 / 12 |
| Zendmast Hoogkerk 20 m (+5) | mast | punt | 4.6 x 4.6 | 20 (osm) | 3.308 / 680 / 12 |
| Havenlicht Eemshaven | baken | punt | 4.4 x 4.4 | 12 (geschat) | 1.836 / 560 / 24 |
| Tank Groningen 311 (+9) | tank | way/47459311 | 22.6 x 22.4 | 10.1 (geschat) | 17.832 / 2.048 / 80 |
| Tank Groningen 208 (+3) | tank | way/47464208 | 26.4 x 26.3 | 11.9 (geschat) | 18.300 / 2.072 / 80 |
| Silo Groningen 866 | tank | way/270382866 | 16.9 x 16.7 | 6.5 (3dbag) | 16.956 / 2.000 / 80 |
| Tank Groningen 828 | tank | way/499261828 | 30 x 29.9 | 13.5 (geschat) | 18.636 / 2.096 / 80 |
| Tank Hoogkerk 190 (+1) | tank | way/268584190 | 64 x 63.9 | 28.8 (3dbag) | 22.236 / 2.312 / 80 |
| Tank Hoogkerk 191 | tank | way/268584191 | 62.5 x 62.3 | 28.7 (3dbag) | 22.176 / 2.312 / 80 |
| Tank Groningen 295 (+6) | tank | way/661437295 | 25.3 x 25 | 11.3 (geschat) | 18.132 / 2.072 / 80 |
| Tank Groningen 567 (+1) | tank | way/1127971567 | 26 x 25.8 | 11.6 (geschat) | 18.168 / 2.072 / 80 |
| Tank Groningen 869 (+9) | tank | way/278873869 | 23.2 x 23.2 | 10.5 (geschat) | 17.916 / 2.060 / 80 |
| Tank Groningen 749 (+1) | tank | way/491723749 | 25.2 x 25.2 | 8.6 (3dbag) | 17.472 / 2.024 / 80 |
| Tank Groningen 407 | tank | way/278972407 | 21.9 x 21.9 | 9.9 (geschat) | 17.784 / 2.048 / 80 |
| Tank Groningen 412 (+1) | tank | way/278972412 | 27.4 x 27.3 | 12.3 (geschat) | 18.372 / 2.084 / 80 |
| Gemaal H.D. Louwes | gemaal | way/272895954 | 25.8 x 10.5 | 7.3 (3dbag) | 6.912 / 472 / 24 |
| Tank Groningen 471 | tank | way/279032471 | 31.2 x 31.2 | 14.1 (geschat) | 18.768 / 2.108 / 80 |
| Rioolgemaal | gemaal | way/270068946 | 28.1 x 15.5 | 10.1 (3dbag) | 14.344 / 740 / 24 |
| Gemaal Den Deel | gemaal | way/278492886 | 28.3 x 13.9 | 9.2 (3dbag) | 12.328 / 668 / 24 |
| Gemaal Usquert | gemaal | way/499027233 | 9.3 x 8.7 | 4.8 (3dbag) | 2.224 / 308 / 24 |
| Tank Groningen 539 (+2) | tank | way/497831539 | 22.7 x 22.7 | 8.7 (3dbag) | 17.532 / 2.036 / 80 |
| Tank Groningen 744 (+2) | tank | way/499238744 | 37.3 x 37.1 | 16.7 (geschat) | 19.452 / 2.144 / 80 |
| Gemaal Woudbloem | gemaal | way/280191237 | 19.7 x 14.4 | 8 (3dbag) | 6.964 / 464 / 24 |
| Tank Groningen 158 | tank | way/295718158 | 38.7 x 38.7 | 31.9 (3dbag) | 22.908 / 2.348 / 80 |
| Tank Groningen 12 | tank | way/1283751012 | 26.1 x 26 | 7.8 (3dbag) | 17.268 / 2.012 / 80 |
| Tank Groningen 202 | tank | way/496934202 | 28.5 x 28.3 | 12.8 (geschat) | 18.468 / 2.084 / 80 |
| Tank Groningen 82 | tank | way/553585082 | 27.8 x 27.7 | 12.5 (geschat) | 18.432 / 2.084 / 80 |
| Tank Delfzijl 607 (+2) | tank | way/278901607 | 32.4 x 32.3 | 14.6 (geschat) | 18.936 / 2.120 / 80 |
| Tank Delfzijl 228 | tank | way/278902228 | 35.9 x 35.9 | 16.2 (geschat) | 19.284 / 2.132 / 80 |
| Tank Delfzijl 291 (+3) | tank | way/278904291 | 29.5 x 29.5 | 13.3 (geschat) | 18.612 / 2.096 / 80 |
| Tank Delfzijl 294 (+2) | tank | way/278904294 | 24.7 x 24.7 | 11.1 (geschat) | 18.072 / 2.060 / 80 |
| Tank Delfzijl 304 | tank | way/278904304 | 30.5 x 30.4 | 13.7 (geschat) | 18.684 / 2.096 / 80 |
| Tank Groningen 190 (+1) | tank | way/288012190 | 31.4 x 31.4 | 9.7 (3dbag) | 17.736 / 2.048 / 80 |
| Tank Groningen 487 | tank | way/286373487 | 48 x 47.8 | 20.8 (3dbag) | 20.424 / 2.204 / 80 |
| Tank Groningen 601 | tank | way/286380601 | 25.4 x 25.3 | 6.4 (3dbag) | 16.956 / 2.000 / 80 |
| Tank Groningen 7 (+2) | tank | way/286549007 | 26.7 x 26.6 | 13.4 (3dbag) | 18.636 / 2.096 / 80 |
| Silo Groningen 760 (+5) | tank | way/286622760 | 23.5 x 23.4 | 8.5 (3dbag) | 17.472 / 2.024 / 80 |
| Gemaal Mr. V.M. Vennix | gemaal | way/610327126 | 11 x 8.2 | 5.2 (3dbag) | 2.420 / 300 / 24 |
| Tank Oldambt 807 | tank | way/49822807 | 25 x 25 | 9.3 (3dbag) | 17.616 / 2.036 / 80 |
| Tank Groningen 903 | tank | way/496606903 | 35.2 x 35 | 10.5 (3dbag) | 17.916 / 2.060 / 80 |
| Aanvoergemaal Ter Apelkanaal | gemaal | way/286779055 | 8.6 x 7.8 | 7.6 (3dbag) | 4.412 / 360 / 24 |
| Tank Groningen 896 | tank | way/871891896 | 22.8 x 22.7 | 8 (3dbag) | 17.304 / 2.024 / 80 |
| Tank Groningen 52 | tank | way/495419052 | 24.3 x 24.2 | 10.9 (geschat) | 18.036 / 2.060 / 80 |
| Industriehal Eemshaven 980 | hall | way/267631980 | 262.5 x 97 | 21.4 (3dbag) | 28.412 / 1.600 / 24 |
| Industriehal Eemshaven 166 | hall | way/267632166 | 160.4 x 80.6 | 12.8 (3dbag) | 24.060 / 896 / 24 |
| Industriehal Eemshaven 997 | hall | way/267631997 | 134.1 x 92.9 | 12.4 (3dbag) | 24.788 / 1.572 / 24 |
| Industriehal Delfzijl 874 | hall | way/278901874 | 219.2 x 145.9 | 14 (3dbag) | 28.388 / 1.468 / 24 |
| Industriehal Delfzijl 983 | hall | way/278874983 | 184.8 x 153.5 | 13.6 (3dbag) | 28.496 / 1.600 / 24 |
| Industriehal Delfzijl 946 | hall | way/278901946 | 135.7 x 104.2 | 8.4 (3dbag) | 24.932 / 1.288 / 24 |
| Industriehal Delfzijl 985 | hall | way/278874985 | 147.7 x 80.6 | 9.7 (3dbag) | 22.960 / 860 / 24 |
| Industriehal Delfzijl 987 | hall | way/278874987 | 147.1 x 69.2 | 10.1 (3dbag) | 22.024 / 848 / 24 |
| Industriehal Delfzijl 562 | hall | way/278903562 | 172 x 55.1 | 8.6 (3dbag) | 23.044 / 896 / 24 |
| Industriehal Delfzijl 558 | hall | way/278904558 | 100.3 x 90.5 | 11.9 (3dbag) | 22.308 / 1.000 / 24 |
| Industriehal Delfzijl 994 | hall | way/278874994 | 90.5 x 83.7 | 10 (3dbag) | 18.340 / 772 / 24 |
| Industriehal Delfzijl 99 | hall | way/48355099 | 179.6 x 112.8 | 15.5 (3dbag) | 27.480 / 1.424 / 24 |
| Industriehal Delfzijl 686 | hall | way/278903686 | 351.9 x 121.3 | 26.5 (3dbag) | 33.612 / 2.560 / 24 |
| Industriehal Hoogkerk 0 | hall | way/268594000 | 231.1 x 127.9 | 15 (3dbag) | 29.340 / 1.556 / 24 |
| Industriehal Hoogkerk 496 | hall | way/47456496 | 185.8 x 178.4 | 19.6 (3dbag) | 33.576 / 2.392 / 24 |
| Industriehal Hoogkerk 175 | hall | way/268584175 | 117.8 x 109.9 | 13.9 (3dbag) | 23.584 / 1.172 / 24 |
| Industriehal Zoutkamp 102 | hall | way/47350102 | 384.8 x 178.4 | 16.7 (3dbag) | 36.544 / 2.572 / 24 |
| Industriehal Delfzijl 318 | hall | way/278889318 | 252.5 x 113.1 | 14.9 (3dbag) | 31.248 / 2.172 / 24 |
| Industriehal Delfzijl 537 | hall | way/278883537 | 113.5 x 104.8 | 7.3 (3dbag) | 30.212 / 1.512 / 24 |
| Industriehal Delfzijl 434 | hall | way/278883434 | 98.7 x 81.8 | 11.6 (3dbag) | 25.824 / 1.144 / 24 |
<!-- modellen:end -->

## C. Controle

`node scripts/hero_provincie_test.mjs` (zonder browser; `--snel` slaat de z-fight-controle over, `--model=<deel van id>` doet een model):

- driehoeken per niveau binnen de grenzen van het model (15.000 tot 60.000 op niveau 0, kleinere gebouwen vanaf 6.000 of 2.000; niveau 1 tot 6.500);
- omhullende binnen de voetafdruk + 3 m, hoogte binnen 5% van de echte hoogte;
- alle massieven gesloten (elke rand eenmaal per richting), geen NaN;
- **gesloten schil**: de omtrekdekking (monsters langs de omtrek, een haar naar binnen, op 0,8 en 1,8 m; een boogdak op 0,8 m naar binnen) >= 99%: elk monster ligt in een gesloten massief (straal-pariteit);
- **voetafdruk tegen de omtrek**: Jaccard van de grondvlakken van het model (de naar beneden kijkende vlakken op de grond, op een raster) tegen de omtrek, >= 0,9 (gemeten 0,97 tot 1,00; de schoorstenen tegen hun geschatte cirkel);
- geen z-fight (zichtbare coplanaire overlap, elk <= 1 m2 en samen <= 40 m2). De controle van `herotest_lib.mjs` meet nu de afstand tussen de vlakken in het midden van de overlap: twee bijna-evenwijdige vlakken met een verschillende normaal telden eerder als een vlak;
- bouwtijd per model en de langste stap <= 8 ms (de plak), deterministisch (drie bouwen geven dezelfde punten);
- het verre niveau < 200 driehoeken;
- geheugen: het slechtste cluster in het spel (vier heroes op niveau 0 plus alle massaniveaus binnen 600 m, waar niveau 1 gebouwd wordt) <= 40 MB (gemeten 12,4 MB bij de datacenters; alle niveaus samen zijn 159 MB, een bovengrens die nooit resident is);
- de laag met een nepcamera en nepscene: aanmaken in de buurt, weghalen ver weg, tegelgebouwen verbergen, hooguit 3 op niveau 0, `?perfoff=herolandmarks`.

De stadstests (`landmarks_hero_test.mjs`, `scenebudget_test.mjs`) lopen ongewijzigd groen.

## D. Uiterlijk uit Mapillary

Alleen in de ontwikkeling, buiten git (`data/cache/mapillary-hero`, genegeerd), met het token alleen via het script van de Mapillary-tak (`scripts/lib/mapillary_token.mjs`; `.env` is nooit gelezen of getoond). Per object zijn enkele tientallen verzoeken gedaan (Search per vak van 0,0072 x 0,012 graden, beelden die naar het object kijken, miniaturen van 1.024 px). De beelden zijn bekeken en uitgeschreven als gegevens in `heroprovincie_looks.js` (kleur, vorm, ritme); er staat geen afbeelding in git, docs of galerij. Bijdragers van het straatbeeld: Mapillary-bijdragers, CC BY-SA 4.0; de beeld-id's staan in een log buiten git. Gezichten en kentekens zijn door Mapillary vervaagd en zijn nergens in de gegevens terechtgekomen.

| Object | Wat gezien | Verwerkt |
| --- | --- | --- |
| Eemshaven, tankpark (op 500 m) | witte cilinders met een koepeldak, laag bij de grond, in een rij | koepeldak (acht ringen) in plaats van een kegel, witte schil |
| Lauwersoog, visafslag | lage baksteenhal (bruinrood), daklijn met een rij ronde crèmekleurige schaaldaken, stalen buitentrap, grijze rolpoorten; ernaast een paviljoen met puntgevels in vier kleuren | baksteenwand, tonvormige schaaldaken per 4,4 m, buitentrap, rolpoorten |
| Gemaal Rozema | hoge oranjerode baksteendoos met een laag dak en een rij ramen hoog onder de dakrand | baksteenkleur, laag dak |
| Hoogkerk, silo's (op 250 m, achter bomen) | lichtgrijs beton, donkerder voet | schil- en voetkleur |
| Eemshaven, datacenters (op 400 m) | hoog hekwerk met hoekige armen langs de weg; in de verte een lichte betonnen toren (een windturbine, geen schoorsteen) | niets aangepast; het hek valt buiten de omtrek |
| Watertoren Noord en Oost, Delfzijl, Pieterburen | geen beeld waarop het object te zien is (woonstraat, bochtige of onscherpe beelden, niets in het vak) | niets aangepast: vorm uit de omtrek en de hoogte |

Wat Mapillary hier niet gaf, staat als "geschat" of "algemeen type" in de tabel: het uiterlijk van de meeste industrie ligt achter hekken buiten bereik van het straatbeeld.

Tweede ronde (clusters, beelden binnen 150 m van de weg): het Chemie Park (leidingbruggen van staal langs de weg, bleke witgrijze bouw), Hoogkerk (idem), Noordpolderzijl (de dijk met een hek, huizen met donkerrode daken, een dunne witte mast), Termunterzijl (huizen met rode pannendaken en heggen), de havenloodsen van Lauwersoog (lichtblauwgroene geprofileerde beplating, witte sectionaalpoort met glasband, witte dakrand). Verwerkt: de beplating van de loodsen van Lauwersoog en de kleur van Hoogkerk (`hall-lauwersoog-*`, `hall-hoogkerk-*` in `heroprovincie_looks.js`). Zonder bruikbaar beeld (geen weg of pad met zicht, of beelden die niet naar het object kijken): de Eemshaven (energie, tankpark, datacenters), Delfzijl, Zoutkamp en Pieterburen; die staan als "geschat".

## G. Beeldvergelijking (pijplijn van de tak v077-x-herovergelijk)

`scripts/world/gebouw_beeldvergelijk_provincie.mjs` importeert alleen de bibliotheken van `scripts/world/gebouw_beeldvergelijk.mjs` (die tak) en leest de plaatsen uit `heroprovincie_registry.js`; het raakt geen bestand van de basis aan, dus de merge-agent kan het overnemen zonder conflict (het draait pas na de merge van die tak; voor deze ronde is het in een losse werkboom van die tak gedraaid). Uitvoer: `data/cache/gebouwvergelijk/score_provincie.json` (buiten git) en de samenvatting [gebouw-beeldvergelijk-provincie.json](gebouw-beeldvergelijk-provincie.json).

Volledige run over alle 391 plaatsen (Mapillary, hoogstens 3 beelden per plaats, ca. 10 minuten): **104 ok, 35 verdacht (score < 0,45 of een afwijkende metriek), 252 zonder beeld** (privaat terrein, geen weg of pad met zicht, of geen beeld dat naar het object kijkt: vooral de Eemshaven, Delfzijl en de meeste masten). Gemiddelde score per familie (0 tot 1): hangar 0,58, visafslag 0,57, mast 0,57 (85 met beeld), bezoekerscentrum 0,56, hal 0,52, watertoren 0,51, tank 0,49, gemaal 0,47, huis 0,42 (23 met beeld). 47 plaatsen scoren onder 0,5.

Wat er is bijgesteld: de huizen kregen een donkerder baksteen en dak (`huis` in `heroprovincie_looks.js`, gemeten palet te rood), de hallen een bleek grijs in plaats van zand als standaard (de beelden van het Chemie Park en Hoogkerk), de loodsen van Lauwersoog hun blauwgroene beplating. Daarna: huis 0,40 naar 0,42, hal 0,51 naar 0,52.

Wat niet is hersteld, en waarom: de lage scores van de huizen en de masten komen vooral door het beeld, niet door het model. De beelden tonen meestal een weg met bomen en een stukje van het pand (het silhouet "te anders" is dan een verdekt of afgesneden pand); de metriek meet een grof palet en ritme. In een zij-aan-zij-beeld (Havenhuis Termunterzijl 3) zijn kleur en vorm van het model plausibel naast het echte dorpsbeeld. De dunne roostermasten scoren per definitie laag op een metriek voor gevels. De verdachte plekken uit de eerste steekproef: Zijlhuis Noordpolderzijl (0,44) en Fabriekshal Hoogkerk (0,39) blijven onder 0,5 (de beelden tonen een stuk pand achter bomen en een leidingbrug). Een betere herstelstap vraagt een beoordeling in Electron naast de foto.

## H. Geheugen (budget ADR 0077: alle heroes samen binnen 40 MB resident)

Het besluit is een harde grens voor het residente geheugen van alle hero-geometrie samen op de client (stad en provincie). De grens wordt gehandhaafd door de bouwcache met LRU in `herolayer3d.js` (met `evictByBytes` in `herolod.js`): hooguit 3 heroes op niveau 0 (4 resident, samen hoogstens 16 MB), massaniveaus binnen 400 tot 600 m (samen hoogstens 12 MB, een massaniveau gaat los voorbij 1.650 m), de rest op niveaus van enkele tientallen driehoeken. De provinciebouwers vallen er vanzelf onder: ze zijn generatoren die in plakken worden gebouwd en delen hun geometrie per model.

- **Scenario in de test** (`hero_provincie_test.mjs` 4b): de camera loopt door de clusters (datacenters, ketelgebouw, tankrij, gaseenheden, Delfzijl, Hoogkerk) met de 17 stadsheroes aanwezig: alle hero-geometrie samen is hoogstens **14,2 MB** resident (bij het ketelgebouw), hooguit 3 heroes op niveau 0.
- Het slechtste cluster zonder LRU (vier zwaarste heroes plus alle massaniveaus binnen 600 m) is 12,4 MB bij de datacenters.
- Bovengrens van alle modellen op alle niveaus tegelijk: provincie 198 MB, stad 37,4 MB; dat wordt nooit resident en is geen budget.
- Het grootste model (het ketelgebouw) heeft 59.940 driehoeken (4,7 MB); een lager plafond voor de grootste modellen of meer instancing bleek niet nodig. Tanks en datacenters delen hun geometrie per maat al (een geometrie, meerdere plaatsen).
- Het rekenmodel van de stad staat in `docs/LANDMARKS-GEHEUGEN.md`.

## E. Samen spelen

Ontdekpunten zijn per speler en lokaal (de prestatieset van elke speler); een gast vult zijn eigen lijst.

Regel voor `docs/COOP-GAST.md`: van wie het spel opende? Niemand: de plaatsen zijn wereldgegevens (dezelfde tabel voor elke speler) en de modellen zijn statisch en deterministisch; elke speler bouwt ze zelf uit dezelfde data, het niveau hangt alleen van de eigen camera en kwaliteitsstand af. Er is geen snapshot, geen EXTRA-bericht, geen beloning en geen voortgang, dus niets om te herstellen bij wegvallen of later aansluiten. Gedekt door de pure test `hero_provincie_test.mjs` (determinisme, laag). `scripts/coop_coverage.json` rekent `landmarks/*` bij "Beeld, performance, build en tooling zonder spelregel".

## F. In Electron te beoordelen (niets hiervan is in beeld bekeken)

1. Het beeld: herkenbaarheid van de modellen (de tankpark-koepels, de schoorstenen met banden, de datacenters, de silo's van Hoogkerk, de visafslag met schaaldaken), kleuren en schaal naast de tegelwereld.
2. Dat de plaatsen precies op de tegelgebouwen staan en die verbergen (geen dubbele gebouwen, geen gaten); de grootste (de ketelgebouwen van 265 x 175 m en de hallen tot 385 x 178 m).
3. Frametijd bij Eemshaven (veel heroes dicht bij elkaar: het gedeelde budget van drie op niveau 0) en bij het naderen van de tankrij; het bouwen in plakken (`__scene3d.census().hero.maxSliceMs`).
4. Popping tussen niveaus (zonder cross-fade); de verre niveaus als blokken op 1,5 tot 4 km.
5. Nachtverlichting: de vliegtuiglichten op de schoorstenen en de verlichte ramen van hallen en datacenters.
6. De bouw van de grootste modellen (het ketelgebouw 55.000 driehoeken) op een trage machine.

## Niet gedaan (eerlijk)

- Interieurs (aparte opdracht), vuurtorens (geen in de data), Eelde (Drenthe), de veerhaven van Schiermonnikoog en een terminal bij Lauwersoog (geen gebouw in de data).
- Windmolenpark-voeten, bruggen en de bruggenlaag, sluiskolken (`sluizen.js`); het Gasunie-achtige complex (andere agent).
- Kaartpunten op de kaart en in het album: de 22 herkenbaarste plaatsen zijn wel ontdekpunten (`heroprovincie_points.js`: eenmalig een melding binnen 175 m, per speler, prestatieset `industriepunten`, het album van 574 telt ze niet mee); een kaartsymbool per plaats is niet gedaan.
- Een silhouet-niveau (2) van de oude soort bestaat voor deze plaatsen niet: niveau 1 staat ervoor in (zie ADR 0077).
- Mapillary zonder bruikbaar beeld voor de meeste objecten: uiterlijk geschat.
