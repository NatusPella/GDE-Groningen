# Echte data: parkeren (#1460)

Alle parkeerplekken uit echte data, een bezetting die de klok volgt, onvolmaakt parkeren en het parkeerbeleid van de gemeente Groningen. Spec-kant: [AGENTS.md](../AGENTS.md) (constitution 4: het spel haalt niets op), [COOP-GAST.md](COOP-GAST.md) (sectie Parkeren), plaat: [parkeren-paddepoel.html](parkeren-paddepoel.html) (open in een browser; schuifbalk voor uur en weekdag, feedbackknoppen).

## Bronnen en licentie (bronregel voor docs/DATA-BRONNEN.md)

| bron | wat | licentie | bestand |
|---|---|---|---|
| Gemeente Groningen, WFS maps.groningen.nl/geoserver/geo_info (lagen Parkeervakken, Parkeerzones, Parkeerautomaten, Schilwijk parkeren) | 34.957 vakken (36.0 duizend plekken), 40 zones met tarief, maximale duur en betaaltijden, 357 automaten | CC BY 4.0 | game/data/parkeren_groningen.json.gz (208 kB) |
| Basisregistratie Grootschalige Topografie (PDOK), laag wegdeel, functie parkeervlak (hele provincie, uit de BGT-cache van de grondbouw) | 38.353 parkeervlakken (4,4 km2) gevuld met rijen en gangpaden tot 178.146 plekken; 3.760 vlakken waren al gedekt door de gemeente of OSM | CC0 | game/data/parkeren_bgt.json.gz (922 kB) |
| OpenStreetMap-bijdragers, Geofabrik-extract Groningen | losse plekken (parking_space), parkeerterreinen met fee/maxstay/access/capaciteit/P+R, opritten (highway=service + service=driveway), fietsstallingen, laadpunten, wegen met parkeerverbod (parking:both=no) | ODbL | game/data/parkeren_osm.json.gz (416 kB), ruw: data/parkeren_osm_raw.json.gz |

Opgehaald op 19-12 tijdens de ONTWIKKELING (constitution 4); het spel leest alleen de twee bestanden uit zijn eigen map. Geen namen, exploitanten, merken of kentekens in de data (`parkeerdata_test` keurt de sleutels van het ruwbestand). De BGT is gelezen uit de cache van integratie-0.74 (`--bgt=<map>`); alleen wegdeel met functie parkeervlak. Een inrit (functie inrit) is geen plek: dat is de verlaagde band over het trottoir.

## Methode

1. `node scripts/world/fetch_parkeren.mjs <cachemap>` haalt de vier WFS-lagen (RD New, 1 verzoek per 2 s).
2. `data/cache/venv/Scripts/python.exe scripts/world/parkeren_osm.py <pbf> data/parkeren_osm_raw.json.gz` (pyosmium) haalt de OSM-kenmerken.
3. `node scripts/world/build_parkeren.mjs <cachemap> --bgt=<data/cache/bgt>` bouwt de drie databestanden. Een vlak met meer plekken (rijen, strook) wordt in plekken gesplitst met de kleinste omsluitende rechthoek; plekken liggen per cel van 256 m als decimeters, met hoek, soort (groep, vorm, markering, informeel) en zone. OSM-plekken die binnen 3 m van een gemeentevak liggen vallen weg (189 dubbelen). Een oprit krijgt 1 auto (kort), 2 (7-13 m) of 3 (langer), langs de oprit, in het middenstuk.
4. `node scripts/world/parkeren_plaat.mjs --tabel` maakt de plaat en de bezettingstabel; `node scripts/world/parkeren_tabel.mjs` de tabel per gemeente.

**Wereldbouw: geen herbouw nodig.** De plekken staan in eigen databestanden die het spel zelf laadt (`main.js` na initFacilities); de tegels veranderen niet (tegelgroei 0 kB, bouwtijd per tegel 0 ms). Alleen bij een nieuwe extractie draai je stap 1 tot 3 opnieuw.

## Getallen

Totaal 254.533 plekken (76.387 uit gemeente en OSM, 178.146 uit de BGT). Gemeente Groningen: betaald 33.753, vergunning 445, laadpaal 761, deelauto 112, laden en lossen 209, invalide 521, taxi 29, arts 5, kiss and ride 76, overig 70; vorm: langs 25.555, haaks 8.701, visgraat 1.282, onbekend 443. OSM: 9.062 losse plekken, 31.344 oprit-plekken (14.092 opritten), 4.971 terreinen, 1.291 fietsstallingen, 362 laadpunten, 198 wegstukken met parkeerverbod.

| gemeente | plekken | gemeentevakken | OSM-plekken | opritten | terreinen | betaald (fee=yes) | gratis (fee=no) | onbekend | garages | P+R | invalide | laadpalen |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Groningen | 43913 | 35981 | 7932 | 1356 | 1340 | 155 | 234 | 951 | 40 | 10 | 521 | 761 |
| Oldambt | 25724 | 0 | 25724 | 25588 | 340 | 0 | 60 | 280 | 1 | 4 | 0 | 0 |
| Westerkwartier | 2405 | 0 | 2405 | 1317 | 944 | 0 | 146 | 798 | 2 | 7 | 0 | 0 |
| Het Hogeland | 1462 | 0 | 1462 | 1309 | 906 | 6 | 362 | 538 | 2 | 3 | 0 | 0 |
| Midden-Groningen | 823 | 0 | 823 | 403 | 403 | 1 | 33 | 369 | 1 | 5 | 0 | 0 |
| (buiten) | 760 | 0 | 760 | 214 | 46 | 0 | 22 | 24 | 0 | 4 | 0 | 0 |
| Eemsdelta | 735 | 0 | 735 | 727 | 329 | 0 | 59 | 270 | 0 | 3 | 0 | 0 |
| Veendam | 221 | 0 | 221 | 112 | 254 | 0 | 122 | 132 | 0 | 1 | 0 | 0 |
| Westerwolde | 210 | 0 | 210 | 210 | 108 | 0 | 23 | 85 | 0 | 1 | 0 | 0 |
| Stadskanaal | 74 | 0 | 74 | 74 | 223 | 1 | 18 | 204 | 1 | 1 | 0 | 0 |
| Pekela | 60 | 0 | 60 | 34 | 78 | 0 | 6 | 72 | 0 | 0 | 0 | 0 |

Let op: Oldambt telt 25.588 oprit-plekken omdat OSM daar (bijna) elke oprit kent; elders zijn opritten schaars gemapt. Dat is de data, geen aanname; het verschil in dichtheid tussen gemeenten is dus deels een verschil in kaartkwaliteit.

Paddepoel (buurten Paddepoel-Noord en -Zuid plus 300 m ring, de testwijk): 6.638 plekken: langs 5.369, haaks 1.164, visgraat 80; betaald 5.772, overig (OSM) 601, laadpaal 106, invalide 83, deelauto 19, kiss and ride 13, taxi 2, laden 4, oprit 38. 6.779 vakken krijgen een auto-positie (6.460 onvolmaakt), nul overlappen (ook niet over celgrenzen).

## Bezetting

`parkeerbezetting.js`: een plek is bezet als `h32(plek, speldag) < kans`. De kans komt uit een curve per soort plek (woon, wijk, schil, centrum, winkel, station, evenement, kantoor, terrein, garage, pr, dorp, oprit, laadpaal, deelauto, invalide, laden, taxi, kiss) en dagsoort (werk, za, zo), lineair tussen knikpunten en rond om middernacht, plus: koopavond op donderdag (winkel), uitgaan vrijdag en zaterdag (centrum), schoolvakantie op de eerste drie dagen van de kalender (minder kantoor en P+R, iets minder in de wijk overdag, meer centrum). De soort volgt uit de data: een zone van de gemeente geeft zijn klasse (tarief 5,00 = centrum, 4,50 = schil, 2,70 = wijk, winkelcentra, station, evenementenzones); een OSM-terrein wordt garage, P+R, kantoor (privé of vergunning), winkel (klanten) of terrein; buiten de stad dorp. Omdat het een drempel op een vaste waarde is, komen er bij een stijgende kans alleen auto's bij en bij een dalende alleen weg; er springt niets heen en weer (test). Per speldag wisselen de auto's (ander model per dag op echte plekken; opritten houden hun auto per pand).

Een auto komt of gaat alleen buiten het zicht: bijkomen kan pas verder dan 60 m van een speler (`NO_POP_R`, met de fade van `parkedfade.js`), weggaan pas verder dan de tekenring min 25 m. Uitzondering voor wie rijdt (#1548, `ruilRichting`): is het budget op, dan maakt een slapende auto verder dan 90 m achter je (`RUIL_MIN_R`) plaats voor een vak vooruit; te voet, stil, in een filmpje of met losse groepen spelers niet. **Geen rij- of inparkeeranimatie** (niet gedaan). Budgetten van `parkedcars.js` blijven leidend: hoogstens 60 actieve auto's, 20 plekken per cel in terreinen, geen extra meshes of materialen (de gebakken laag van `parked3d.js` tekent ze).

### Tabel: kans per soort plek (percentage bezet)

| soort plek | dag | 0u | 3u | 6u | 8u | 10u | 12u | 14u | 16u | 18u | 20u | 22u | verloop 0-24 uur |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| woon | ma-vr | 92% | 91% | 90% | 72% | 61% | 55% | 55% | 55% | 72% | 81% | 88% | ██████▇▇▆▆▅▅▅▅▅▅▅▆▆▇▇▇██ |
| woon | za | 90% | 87% | 84% | 82% | 74% | 66% | 67% | 68% | 72% | 80% | 86% | ██▇▇▇▇▇▇▇▇▆▆▆▆▆▆▆▆▆▇▇▇▇█ |
| woon | zo | 90% | 88% | 86% | 85% | 82% | 77% | 72% | 75% | 78% | 83% | 88% | ████▇▇▇▇▇▇▇▇▇▆▆▆▇▇▇▇▇▇██ |
| wijk | ma-vr | 85% | 84% | 83% | 60% | 50% | 45% | 45% | 45% | 64% | 73% | 80% | ▇▇▇▇▇▇▇▆▅▅▄▄▄▄▄▄▄▅▆▆▇▇▇▇ |
| wijk | za | 84% | 81% | 77% | 75% | 70% | 62% | 59% | 60% | 62% | 71% | 80% | ▇▇▇▇▇▇▇▇▆▆▆▆▅▅▅▅▅▅▆▆▆▇▇▇ |
| wijk | zo | 84% | 82% | 79% | 78% | 76% | 70% | 65% | 64% | 69% | 74% | 79% | ▇▇▇▇▇▇▇▇▇▇▆▆▆▆▆▆▆▆▆▆▇▇▇▇ |
| schil | ma-vr | 90% | 89% | 88% | 70% | 63% | 60% | 61% | 62% | 74% | 83% | 88% | ██████▇▆▆▆▅▅▅▅▅▅▆▆▇▇▇▇██ |
| schil | za | 88% | 83% | 79% | 76% | 73% | 71% | 71% | 74% | 76% | 81% | 86% | ▇▇▇▇▇▇▇▇▆▆▆▆▆▆▆▆▆▇▇▇▇▇▇▇ |
| schil | zo | 88% | 83% | 77% | 74% | 70% | 70% | 70% | 70% | 75% | 80% | 84% | ▇▇▇▇▇▇▇▆▆▆▆▆▆▆▆▆▆▆▇▇▇▇▇▇ |
| centrum | ma-vr | 45% | 41% | 36% | 55% | 84% | 91% | 94% | 93% | 87% | 78% | 63% | ▄▄▄▄▄▃▄▅▅▇▇███████▇▇▆▆▅▄ |
| centrum | za | 50% | 42% | 35% | 50% | 86% | 92% | 97% | 95% | 92% | 88% | 89% | ▄▄▄▄▄▃▃▄▅▇▇████████▇██▇▆ |
| centrum | zo | 46% | 40% | 34% | 30% | 45% | 60% | 73% | 77% | 70% | 63% | 55% | ▄▄▄▄▃▃▃▃▃▄▄▅▆▆▇▇▆▆▆▆▅▅▅▄ |
| winkel | ma-vr | 6% | 7% | 8% | 27% | 65% | 84% | 85% | 86% | 60% | 22% | 14% | ▁▁▁▁▁▁▁▂▃▅▆▇▇▇▇▇▇▆▅▃▂▂▁▁ |
| winkel | za | 6% | 8% | 11% | 12% | 72% | 88% | 94% | 89% | 63% | 35% | 24% | ▁▁▁▁▁▁▁▁▃▅▇▇████▇▆▅▃▃▃▂▂ |
| winkel | zo | 5% | 7% | 9% | 10% | 11% | 27% | 42% | 41% | 26% | 11% | 8% | ▁▁▁▁▁▁▁▁▁▁▁▂▃▄▄▄▄▃▂▁▁▁▁▁ |
| kantoor | ma-vr | 4% | 5% | 5% | 59% | 88% | 87% | 87% | 86% | 34% | 8% | 6% | ▁▁▁▁▁▁▂▄▆██▇▇▇▇▇▆▄▃▂▁▁▁▁ |
| kantoor | za | 3% | 6% | 9% | 11% | 13% | 14% | 16% | 12% | 9% | 5% | 4% | ▁▁▁▁▁▁▁▁▁▁▂▂▂▂▂▂▁▁▁▁▁▁▁▁ |
| kantoor | zo | 3% | 4% | 5% | 5% | 5% | 6% | 6% | 5% | 5% | 4% | 4% | ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁ |
| terrein | ma-vr | 22% | 21% | 20% | 47% | 63% | 69% | 71% | 68% | 57% | 40% | 31% | ▂▂▂▂▂▂▃▄▅▅▆▆▆▆▆▆▆▅▅▄▄▃▃▂ |
| terrein | za | 22% | 30% | 37% | 42% | 51% | 64% | 67% | 61% | 55% | 44% | 33% | ▂▃▃▃▃▃▄▄▄▄▅▅▆▆▆▅▅▅▅▄▄▃▃▂ |
| terrein | zo | 20% | 25% | 29% | 32% | 35% | 38% | 37% | 36% | 34% | 29% | 25% | ▂▂▂▃▃▃▃▃▃▃▃▃▄▃▃▃▃▃▃▃▃▃▂▂ |
| garage | ma-vr | 46% | 44% | 42% | 65% | 77% | 80% | 82% | 76% | 70% | 63% | 55% | ▄▄▄▄▄▄▄▅▆▇▇▇▇▇▇▇▆▆▆▆▅▅▅▄ |
| garage | za | 50% | 53% | 57% | 59% | 65% | 76% | 86% | 81% | 77% | 72% | 61% | ▅▅▅▅▅▅▅▅▅▆▆▆▇▇▇▇▇▇▇▆▆▆▅▅ |
| garage | zo | 46% | 47% | 48% | 49% | 50% | 53% | 60% | 66% | 61% | 55% | 50% | ▄▄▄▄▄▄▄▄▄▄▄▅▅▅▅▆▆▅▅▅▅▅▄▄ |
| pr | ma-vr | 10% | 13% | 16% | 80% | 81% | 81% | 82% | 82% | 58% | 36% | 16% | ▁▁▁▂▂▂▃▆▇▇▇▇▇▇▇▇▇▆▅▄▃▂▂▁ |
| pr | za | 10% | 19% | 27% | 33% | 37% | 39% | 40% | 42% | 32% | 21% | 14% | ▁▂▂▂▂▃▃▃▃▃▃▄▄▄▄▄▄▃▃▂▂▂▂▁ |
| pr | zo | 10% | 15% | 20% | 23% | 27% | 30% | 30% | 30% | 27% | 21% | 16% | ▁▁▂▂▂▂▂▂▂▃▃▃▃▃▃▃▃▃▃▂▂▂▂▁ |
| dorp | ma-vr | 58% | 56% | 55% | 42% | 36% | 35% | 35% | 34% | 42% | 49% | 56% | ▅▅▅▅▅▅▅▄▄▃▃▃▃▃▃▃▃▄▄▄▅▅▅▅ |
| dorp | za | 56% | 52% | 48% | 45% | 44% | 43% | 42% | 44% | 48% | 52% | 55% | ▅▅▅▅▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▅▅▅▅▅ |
| dorp | zo | 56% | 53% | 51% | 49% | 47% | 46% | 47% | 48% | 50% | 53% | 56% | ▅▅▅▅▅▅▅▄▄▄▄▄▄▄▄▄▄▄▅▅▅▅▅▅ |
| oprit | ma-vr | 86% | 85% | 84% | 50% | 37% | 30% | 31% | 32% | 60% | 73% | 82% | ▇▇▇▇▇▇▇▅▄▄▃▃▃▃▃▃▄▅▆▆▇▇▇▇ |
| oprit | za | 86% | 81% | 77% | 74% | 70% | 65% | 60% | 65% | 70% | 75% | 80% | ▇▇▇▇▇▇▇▆▆▆▆▆▆▅▅▆▆▆▆▆▇▇▇▇ |
| oprit | zo | 86% | 84% | 81% | 80% | 78% | 76% | 74% | 72% | 76% | 80% | 83% | ▇▇▇▇▇▇▇▇▇▇▇▇▇▆▆▆▆▆▇▇▇▇▇▇ |
| invalide | ma-vr | 30% | 33% | 37% | 39% | 40% | 40% | 40% | 39% | 37% | 34% | 32% | ▃▃▃▃▃▃▃▄▄▄▄▄▄▄▄▄▄▃▃▃▃▃▃▃ |
| invalide | za | 30% | 31% | 31% | 31% | 32% | 32% | 32% | 33% | 33% | 33% | 34% | ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃ |
| invalide | zo | 28% | 28% | 29% | 29% | 29% | 29% | 29% | 29% | 30% | 30% | 30% | ▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃▃ |
| laden | ma-vr | 3% | 5% | 6% | 34% | 32% | 30% | 27% | 24% | 15% | 7% | 5% | ▁▁▁▁▁▁▂▃▃▃▃▃▃▃▃▂▂▂▁▁▁▁▁▁ |
| laden | za | 3% | 9% | 16% | 20% | 21% | 20% | 18% | 15% | 12% | 9% | 6% | ▁▁▁▁▁▂▂▂▂▂▂▂▂▂▂▂▂▂▁▁▁▁▁▁ |
| laden | zo | 2% | 2% | 3% | 3% | 3% | 3% | 3% | 3% | 4% | 4% | 4% | ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁ |
| laad | ma-vr | 72% | 69% | 67% | 59% | 44% | 45% | 45% | 46% | 51% | 60% | 67% | ▆▆▆▆▆▆▆▅▅▄▄▄▄▄▄▄▄▄▅▅▅▆▆▆ |
| laad | za | 70% | 65% | 59% | 55% | 52% | 48% | 52% | 55% | 59% | 63% | 66% | ▆▆▆▆▅▅▅▅▅▅▅▄▄▅▅▅▅▅▅▅▆▆▆▆ |
| laad | zo | 70% | 65% | 60% | 57% | 53% | 50% | 53% | 57% | 60% | 63% | 67% | ▆▆▆▆▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▅▆▆▆▆ |

De plaat toont dezelfde curven als grafiek en de plekken op de kaart.

## Onvolmaakt parkeren

`onvolmaakt(plek, soort, auto, vak)`: vast per plek (seed uit het plek-id), voor elke speler gelijk. Hoekfout 2 tot 6 graden (geschaald met de slordigheid), bij 4% x slordigheid een schuine auto van 8 tot 15 graden; zijwaartse afwijking 5 tot 25 cm; bumper-aan-bumper of ruim in de lengte van het vak; 3% x slordigheid staat op de streep (tot 20 cm buiten het vak, alleen als er geen buurvak naast ligt). De auto blijft altijd binnen het vak plus 12 cm (streep 20 cm); wat toch een buurauto, een gebouw of water raakt valt terug op een recht geparkeerde auto of vervalt. Slordigheid per soort (eigen eenvoudige verdeling, klaar voor buurtMix): winkel 0,85, dorp 0,75, laden 0,70, oprit 0,70, woon en wijk 0,60, schil 0,50, centrum 0,25, kantoor 0,20, invalide 0,15. Verdeling in Paddepoel (hoekfout, vakjes van 2 graden): 1.674, 17.815, 15.596, 3.686, 485, 303, 279, 162 van 40.000 monsters; 7,6% schuiner dan 7 graden, 3,9% op de streep. **Niet gedaan:** dubbel parkeren met alarmlichten en terreinhoogte onder de wielen (de bestaande hoogtevolging van de voertuigen blijft). De richting per vak volgt wel de oriëntatie (zie Richting en ijking).

## Parkeerbeleid van de gemeente Groningen

`parkeerbeleid.js` (puur), `parkeerbon.js` (de beoordeling van je stilstaande eigen voertuig), `parkeerpaal.js` (betalen), `offences.js` (de bon van de eigenaar). Instelling **Parkeerbeleid** (Instellingen, tabblad Spel, standaard aan): uit = overal gratis en zonder bon. `?perfoff=parkeerbezetting` zet de dynamische bezetting uit (vaste vulling), `?perfoff=parkeerdata` de echte plekken en `?perfoff=parkeerslordig` het onvolmaakte parkeren.

| onderdeel | herkomst |
|---|---|
| tarief per uur (5,00 binnenstad, 4,50 schil, 2,70 rand), inloopregel (eerste 90 minuten 0,50; eerste 3 uur 0,50 per 1,5 uur), dagkaart (13,00 Martiniplaza), dagmaximum | **data** (Parkeerzones, Parkeerautomaten) |
| maximale parkeertijd (30 min tot 24 uur) per zone | **data** |
| betaaltijden per dag (ma-za 09-19 of 09-24, zondag 12-17, vrijdag tot 20, gratis daarbuiten) | **data** (tekstvelden gelezen met `parkeren_parse.mjs`) |
| feestdagen gratis | in de data genoemd, maar de verzonnen kalender (augustus en september) kent ze niet: niet toegepast |
| automaten op hun echte plek | **data** (357) |
| vakgroepen (invalide, laden en lossen, vergunninghouders, taxi, arts, laadpaal, deelauto, kiss and ride) | **data** |
| tarief van terreinen, garages en P+R: 1,50 per uur (terrein, max 9), 2,50 (garage, max 18), 1,00 (P+R, max 5) | **benaderd**: OSM kent alleen fee=yes/no |
| toeslag van een naheffing (15 euro) en de boetes (invalide 50, laden en lossen 35, vergunninghouders 40) | **benaderd**, bewust laag |
| blauwe zone: buiten de betaaltijden geldt in een betaalzone met een maximale parkeertijd de parkeerschijf; langer staan geeft 15 euro (`parkeerBlauw`) | **benaderd**: de gemeentedata kent geen blauwe zones |
| parkeerwacht als figuur (verzonnen, `parkeerwacht.js` en `parkeerwacht3d.js`): loopt aan, schrijft drie seconden, loopt weg; geen bon als de eigenaar terugkomt of wegrijdt | gedaan, **niet in beeld bekeken** |
| bewonersvergunning kopen, brandweertoegang en stoep als boete | **niet gedaan** (geen open data) |

Spelregels: je eigen voertuig staat stil en jij bent 12 m of verder weg. Na een spelhuur (60 seconden) in een betaalzone tijdens betaaltijd zonder betaald stuk volgt een naheffing (tarief van een uur plus toeslag: 20 euro in centrum en schil, 18 in de rand); langer dan de maximale duur ook als je betaald hebt; een invalideplek of een vergunningplek zonder pas na een uur, een laadplek voor laden en lossen na 20 minuten. Betalen: bij een Parkeerpaal (de automaten van de gemeente) met E, stappen van 30 minuten voor het tarief van de zone, tot de maximale tijd; het betaalde stuk staat op je voertuig (`v.bon.betaaldTot`). Een parkeerterrein of garage met fee vraagt zijn tarief bij het wegrijden (de bedragen gaan als zes soorten bon over de lijn: 2, 4, 6, 9, 12 en 18 euro). Alles via het bestaande boetesysteem (`charge`: geld, geen ster, geen getoond geweld).

Buiten de stad: geen kantparkeren langs gewone wegen buiten de bebouwde kom (alleen langs woonstraten, op echte plekken en bij opritten); dorpen en kleine steden zijn gratis (OSM zegt het ook: 155 betaalde en 234 gratis terreinen in Groningen, 6 betaalde in Het Hogeland, 1 in Midden-Groningen en Stadskanaal, 0 elders). Veerhavens en strandparkeren: alleen als OSM fee=yes heeft; geen eigen aanname.

## Data en aanname

| deel | data | aanname |
|---|---|---|
| plekken in de stad en provincie | 35.981 gemeentevakken, 9.062 OSM-plekken, 38.353 BGT-parkeervlakken | splitsing van strookvlakken in plekken, rijen en gangpaden in een BGT-vlak, schuiven naar de berm |
| opritten | 14.092 OSM-opritten | aantal auto's per oprit naar lengte, midden van de oprit |
| tarieven in Groningen | alle zones | naheffing en boetes |
| terreinen en garages | fee, maxstay, access, P+R uit OSM | tarief per uur |
| bezetting | (geen telling beschikbaar) | alle curven per soort plek: redelijke aannames, te ijken met tellingen of het verkeersmodel van v077-d-verkeer (`drukte.js`, interface klaar via de `drukte`-factor van `bezettingKansDag`) |
| slordigheid | (geen) | alle getallen, de verdeling per soort plek; alleen gecontroleerd tegen een kleine steekproef in Paddepoel (zie Richting en ijking) |

## Meting

- Laden (gemeente en OSM, voor de BGT erbij): 37 ms parsen, 33 ms indexeren, 18 MB heap; de BGT voegt ongeveer 0,9 miljoen getallen toe. Per cel ca. 7 tot 13 microseconden per vak; de 10.400 vakken van Paddepoel in 100 tot 130 ms. Geen toewijzingen in de bezettingslus (test: 2 miljoen aanroepen).
- Tegelgroei en bouwtijd per tegel: nul (aparte bestanden); de bestanden samen zijn 1,55 MB gz (gemeente 208 kB, OSM 416 kB, BGT 922 kB).
- **Met de echte wereld** (`GAME_WORLD=<integratie-0.74/desktop/build/game/world> node scripts/parkeren_wereld_meting.mjs`, alleen lezen): zeven plekken (drie in Paddepoel, centrum, Oosterpoort, Helpman, een dorp), 303 geparkeerde auto's op 3 uur s nachts: **0 overlappen, 0 in een gebouw, 0 in het water, 0 in een rijbaan**. Eerste meting zonder correctie: 51 auto's in de rijbaan, want de parkeerstrook van de gemeente valt in het spel binnen de wegbreedte; vakken schuiven daarom hoogstens 1,2 m naar de berm (`naarBerm`) of vervallen. De oude verzonnen plekken gaven op dezelfde plekken 217 auto's met 1 overlap.
- Overlap ook over celgrenzen heen: een vak bij de rand van een cel kijkt naar de vakken van de buurcel (`raaktBuurcel`), het vak met het hoogste plek-id geeft toe.
- Drawcalls en driehoeken: ongewijzigd, want de geparkeerde auto's blijven de gebakken laag van `parked3d.js` (hoogstens 60 actieve auto's). **Niet gemeten** met de scenebudget- en census-tests; wel is de bovengrens van de straat met veel auto's dezelfde als voorheen.

## Aansluiting op het drukte-model van het verkeer (voor de merge-agent)

Branch v077-d-verkeer heeft `game/js/drukte.js` met `drukte(segment { klasse, index }, uur, weekdag (0 = zondag), { vakantie })` (0..1 of null). Dit werk importeert dat bestand niet (het staat nog niet op deze basis) maar heeft het aansluitpunt klaar in `parkeerbezetting.js`: `zetDrukteBron(fn)`, `drukteFactor(klasse, uur, jsDag, vakantie, bron)` en `bezettingKansDag`, die de factor al meeneemt. De merge-agent hoeft maar een regel toe te voegen naast waar de profielen geladen worden (main.js): `import { drukte } from './drukte.js'; zetDrukteBron(drukte);`. Ritgebonden plekken (kantoor, P+R, winkel, centrum, station, evenement, garage, terrein) volgen dan voor 35% het uurverloop van de wegen (klasse regionaal, ring of straat), bewonersplekken lopen er licht tegenin (hoogstens 7%). De vakantie is gelijk gekozen: dag 1 tot en met 3 (`VAKANTIE_DAGEN`, dezelfde regel als `isVakantie`). Test: `parkeerbezetting_test` (blok aansluiting, met een stand-in van dezelfde vorm).

## Terreinen zonder fee-tag

In Groningen hebben 951 van de 1.340 terreinen geen fee-tag. `terreinTarief(terrein, zone)` leidt het af (AANNAME): binnen een betaalzone en voor iedereen open = betaald (1,50 per uur), een garage of P+R = betaald, privé, vergunning of klanten = nooit betaald, de rest gratis. Uitkomst voor die 951: 163 betaald (binnen een betaalzone, garage of P+R), 253 privé of beperkte toegang, 535 gratis (`node scripts/world/parkeren_tabel.mjs`).

## De Parkeerpaal

De 357 automaten van de gemeente staan als straatmeubilair op hun echte plek (`streetdetail.js` gebruikt `parkeerdata.automatenIn`, het scherm naar de weg; dezelfde instanced soort `parkeerautomaat` als voorheen, dus geen extra drawcalls of materialen). Met de data aan vervallen de verzonnen automaten langs de straten. E bij de paal koopt parkeertijd (zie Parkeerbeleid). Een bordje voor de betaalzone is er niet. Een gast koopt tijd via de host (berichten parkeerbetaal en parkeerant, multiplayerparkeren.js): de host beoordeelt het voertuig van de gast, de gast betaalt zelf.

## Richting en ijking

Richting per vak (`neusInKans`): haaks en schuin meestal neus in (55 tot 90%, naar buurt), langs meestal met het verkeer mee (78 tot 98%), via de dichtstbijzijnde gewone weg (`richtingKeuze`).

IJking op Paddepoel (eigen oordeel, geen telling): 10 Mapillary-beelden (CC BY-SA 4.0, alleen gekeken, niets bewaard in git; gebruikersgegevens, kentekens en mensen niet vastgelegd) en de luchtfoto van tegel 232_583 (zomer, overdag).
- Brede lanen (Saturnuslaan en dergelijke) op een werkdagochtend 9:20: langs de rechterkant een handvol auto's per 100 m, netjes parallel dicht bij de band, met wisselende gaten van 1 tot 5 m; geen rij van bumper tot bumper. Dat past bij wijk overdag (45%).
- Smalle woonstraten op een werkdag rond 12:50 en 17:00: een paar auto's per straatstuk, de meeste in dezelfde rijrichting, een enkele schuin of half op de band; veel dagbezit op opritten en in de kleine parkeerhoven.
- Luchtfoto: het winkelcentrum bij de grote bouwvolume linksonder heeft een groot terrein met haakse rijen dat rond de middag goed vol staat (winkel overdag 85%); de woonstraten staan overdag dun; de hoven bij de flats zijn deels vol.
Gevolg: geen getal aangepast; de curven en de slordigheid blijven wat ze zijn. Wat de beelden niet konden zeggen: garageboxen, de bezetting 's nachts en het voertuigtype (op de beelden vooral hatchbacks en kleine suv's in grijs, zwart en wit; de mix van het spel past daar redelijk bij).

## Niet gedaan en niet gezien

Niets in Electron gezien. Niet gedaan:
- Een bordje voor betaalzones en de blauwe zone (OSM heeft geen parkeerschijf-tags in dit extract: 0 van 428 wegstukken en 0 terreinen). De blauwe zone zelf is afgeleid uit de maximale parkeertijd, zie boven.
- De parkeerwacht is er (`parkeerwacht3d.js`, een gewone mensfiguur met pet), maar nooit in Electron gezien: loopt hij goed over de stoep, staat hij in de rijbaan, kijkt hij de goede kant op? Hij loopt in een rechte lijn zonder routezoeker en kent geen gebouwen. Een gast ziet hem niet (hij zit niet in het snapshot), maar krijgt zijn bon wel. Alleen de bonnen van het parkeerbeleid gaan via de wacht, niet de gele bon op het fietspad.
- Een uitlegtip (de prompt van de Parkeerpaal en de melding bij een bon leggen het uit; een tip in het hintsysteem raakt meerdere tests).
- Dubbel parkeren met alarmlichten (de gebakken laag van parked3d.js en het voertuigmodel kennen geen alarmlichten) en rij- of inparkeeranimaties. Reden: een geparkeerde auto slaapt buiten `world.vehicles` en is een bevroren blok in `parked3d.js`; bewegen vraagt hem wakker te maken (een voertuig met fysica, botsing en eigen mesh) of een tweede teken- en padsysteem, en in Samen spelen moeten beide spelers dezelfde beweging zien. Dat past niet in het huidige budget zonder een eigen ontwerp.
- Fietsen parkeren en terugvinden, terreinhoogte onder de wielen (de bestaande hoogtevolging van de voertuigen blijft).
- Een scenebudget- of census-meting van een straat met 40+ auto's (de meting met de wereld in dit document gaat over plaatsing, niet over tekenkosten).

## In Electron te beoordelen

1. Staan de auto's recht genoeg en scheef genoeg in de Paddepoel-straten, op de winkelcentrumparkeerplaats en op opritten; blijven ze uit de gebouwen, van de stoep en van elkaar.
2. Verschijnen auto's niet voor je ogen; neemt de straat overdag en 's nachts zichtbaar toe en af als je ver weg staat en terugkomt.
3. De Parkeerpaal: prompt, betalen, naheffing na een uur, invalideplek, garage bij het wegrijden; de melding en het bedrag.
4. Frametijd in de binnenstad (veel vakken per cel) en bij het laden.
5. Samen spelen: dezelfde straat bij dezelfde tijd; de bon van een gast.
