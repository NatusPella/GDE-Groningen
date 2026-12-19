# Echte wereld: dekking per kenmerk (19-12)

Opdracht van de eigenaar: "alles wat we kunnen baseren op de echte wereld kloppend maken". Dit document is de dekkingsaudit: per
kenmerkklasse de bron, hoeveel ervan in de gebouwde wereld terechtkomt, of het klopt en wat het kost om het te laten kloppen.
Spec: [.specs-fire/standards/wereld.md](../.specs-fire/standards/wereld.md). Bronnen en licenties: [DATA-BRONNEN.md](DATA-BRONNEN.md).
Issue: #1460 (stand) en de issues per onderwerp.

Afbakening (coördinator, 19-12): de wegen zelf (rijstroken, richtingen, eenrichting en inrijverboden, maximumsnelheid per wegvak,
markering, overwegen, bruggen) zijn van branch **v077-g-wegen**; gebouwprofielen van **v077-g-realisme**, interieurs van
**v077-g-interieur**, bomen van **v077-g-bomen**. Die klassen staan hieronder wel met hun bronanalyse, gemarkeerd met de eigenaar.

## Hoe gemeten

`node scripts/world/echte_wereld_realisme_audit.mjs --world=<wereld> --osm=<data/cache/province>` leest het OSM-extract van de
provincie (de bron van de tegels) en alle tegels (stad en provincie), het landbestand, de busbestanden en de perceelindex, en telt
per klasse: wat de bron heeft, en wat de wereld ervan heeft. Waar het kan via het **OSM-id** (dezelfde node of way in een
FURNITURE-, ROADS- of BUILDINGS-rij), anders als telling. Duur ca. 15 s. `--strict` faalt als een klasse onder haar vloer zakt
(lampen, bankjes, afvalbakken, turbines, masten, stations). De gewassen hebben een eigen bewijs:
`node scripts/world/gewas_realisme_audit.mjs` (gewasverdeling op de percelen tegen de BRP, tolerantie 6 procentpunt).

Gemeten op de wereld van integratie-0.74 (`desktop/build/game/world`, 18-12) met het extract van 18-12. Een dekking boven 100 %
betekent dat de wereld een bronvlak in stukken deelt (per tegel geknipt) of meer bronnen heeft dan OSM alleen.

## De tabel

Kolommen: **bron**, **dekking voor** (gemeten 19-12), **na** (na de commits van deze branch en een wereldbouw; gemeten waar het
zonder wereldbouw kon, anders verwacht), **klopt** (ja / deels / nee), **kosten** (S/M/L: werk om het verder te laten kloppen).

### Wegen (bij v077-g-wegen)

| Klasse | Bron | In de bron | Dekking voor | Na | Klopt | Kosten | Opmerking |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| Maximumsnelheid | OSM `maxspeed` (56 % van de autowegen) | 33.803 wegen | 0 % (de AI-snelheid komt uit de wegklasse, `worldbuilder.js ROAD_SPEC`; borden en flitspaal uit een regel, `roadsignrules.js`) | — | nee | M | bij v077-g-wegen; NWB (RWS, CC0) vult de gaten |
| Rijstroken | OSM `lanes`, `lanes:*`, `turn:lanes` | 7.643 | 100 % | — | ja | — | `laneFields` |
| Eenrichting | OSM `oneway` | 7.289 | 100 % | — | ja | — | |
| Wegdek | OSM `surface` (41 %) | 24.690 | 0 % | — | nee | M | geen kolom; klinkers/asfalt/onverhard tekent nu de wegklasse |
| Verlichting | OSM `lit` (10 %) | 6.192 | 0 % (de lantaarnpalen zelf: 97,7 %) | — | deels | S | de palen staan er; de vlag niet |
| Straatnamen | OSM `name` | 32.002 | 100 % | — | ja | — | in de ROADS-rij; straatnaamborden met de echte naam: nog geen bord (zie "Objecten") |
| Fietspaden | OSM `highway=cycleway` | 9.367 | 100 % | — | ja | — | |
| Rotondes | OSM `junction=roundabout` | 1.034 | 100 % | — | ja | — | |
| Bruggen | OSM `bridge` | 3.600 | 81,5 % | — | deels | M | een deel is fiets/voet in de stad (eigen oplosser) |
| Tunnels | OSM `tunnel` | 451 | 45,7 % | — | deels | M | duikers (`culvert`) tellen in de bron mee |
| Verkeerslichten | OSM `traffic_signals` | 612 | 37,7 % via het id (+ 380 automatische in kruisingen) | — | deels | M | de stad heeft een eigen lijst (`meta.trafficLights`); de knooppuntsnap verandert het id |
| Voorrangsborden | OSM `give_way` | 3.114 | 83,2 % | — | ja | S | |
| Oversteekplaatsen | OSM `crossing` zebra/marked/uncontrolled | 1.924 | 70,7 % | — | deels | S | |
| Overwegen | OSM `railway=level_crossing` | 314 | niet gemeten | — | ? | M | |
| Bushaltes en lijnen | OSM `highway=bus_stop`, `route=bus` | 2.247 haltes | 100 % (2.409 haltes in 252 lijnen) | — | ja | — | `provincie-bus.json`; de live-bussen gebruiken ze; merknamen van lijnen worden gefilterd (`busroutes.js`) |
| Flitspalen | OSM `highway=speed_camera` | 14 | 0 % | 14 (als `speedcam`-rij in de tegel) | deels | S | `flitspaal.js` kiest zijn 12 palen nog deterministisch zelf; koppeling aan de echte plekken is de volgende stap (de limiet hangt aan v077-g-wegen) |
| Drukte per uur (NDW) | NDW-intensiteiten | — | ontbreekt | — | nee | L | alleen als vast dagprofiel per wegsoort, nooit live; eerst de gebruiksvoorwaarden van NDW nalopen |

### Spoor

| Klasse | Bron | In de bron | Dekking voor | Na | Klopt | Kosten | Opmerking |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| Spoorlijnen | OSM `railway=rail` | 1.099 ways | 100 % (1.664 rijen, per tegel geknipt) | — | ja | — | 10 routes in `global.routes` |
| Stations en haltes | OSM `station`/`halt` | 29 | 100 % (30) | — | ja | — | |
| Dienstregeling | OVapi GTFS | 26 stations | 100 % | — | ja | — | `game/trainschedule.json`, zonder vervoerder |
| Seinen en wissels | OSM `railway=signal`, `switch` | 1.006 seinen | 0 % | — | nee | M | de machinistenmodus heeft eigen seinen (`machinistrules.js`) |

### Water

| Klasse | Bron | In de bron | Dekking voor | Na | Klopt | Kosten | Opmerking |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| Sluizen | OSM `lock=yes`, `lock_gate` | 122 | 100 % (123 met naam en breedte) | — | ja | — | `global.locks`, `sluizen.mjs` |
| Vaarwegen met naam | OSM `waterway=canal/river` + `name` | 783 namen | 49,3 % (386 namen op wateroppervlak) | — | deels | M | een benoemde waterlijn zonder vlak krijgt geen naam op het vlak |
| Peil per waterlichaam | `waterlevels.js` | 18.169 lichamen | ja (vast peil) | — | deels | — | |
| Diepte | `dp` per vlak (uit soort en breedte) | — | regel, geen meting | — | deels | L | geen open dieptekaart voor het binnenwater |
| Getij, wad en kwelders | RWS getijtafels; OSM `wetland=tidalflat/saltmarsh` | 1.524 wetland | kust als `edge.coast` (wad); geen getij | — | deels | L | altijd zomer, vast peil; getij raakt `waterAt` overal (zie "Nog te doen") |
| Bediening bruggen en sluizen | RWS Vaarweginformatie | — | ontbreekt | — | nee | M | |

### Landgebruik, gewassen en vee

| Klasse | Bron | In de bron | Dekking voor | Na | Klopt | Kosten | Opmerking |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| Akkers / weiden / boomgaarden | OSM `landuse=farmland/meadow/orchard` | 11.207 / 3.085 / 124 | 100 % (21.408 / 4.143 / 114 stukken) | — | ja | — | PARCELS |
| **Echt gewas per perceel** | **BRP Gewaspercelen 2025** | 13.664 percelen | **0 %** (de streek koos een rotatie) | **87,3 %** (11.923 percelen; gemeten met `bezit_index.mjs` op een kopie) | **ja** | — | `gewas_realisme_audit.mjs`: per gewas hoogstens 5 procentpunt naast de BRP op dezelfde grond |
| **Gewasrotatie per streek** (percelen zonder BRP-gewas) | BRP 2025, per streek naar oppervlak | 11 streken | gegokt (koolzaad 20-25 %, echt 0-2 %) | uit de BRP (20 plekken, gespreid) | **ja** | — | `ruralarea.js CROP_SETS`, opnieuw met `--sets` |
| **Graslanden als weide** | OSM `landuse=grass` dat de BRP als grasland kent | 17.508 gazons van 1 ha of meer | 0 (vee alleen op de 4.143 OSM-weiden) | **+13.400 weidepercelen, 42.709 ha** (verwacht na de provinciebouw) | **ja** | — | `use: 'grasland'`, buiten Bezit; het platteland ziet het als weide |
| BRP-grond buiten de wereldpercelen | BRP | 166.000 ha | — | 116.000 ha gras, 46.000 ha akker zonder OSM-vlak | deels | M | waar OSM niets mapt; een BRP-perceel als eigen PARCELS-vlak is de volgende stap |
| Boomkwekerijen en kassen | OSM `plant_nursery`, `greenhouse_horticulture` | 120 | 0 % | — | nee | S | eigen groen-soort en een kassenvlak |
| Vee-dichtheid en stallen | CBS Landbouwtelling | — | ontbreekt (`parcelambience.js FAUNA` is een gok per streek) | — | nee | M | |
| Begraafplaatsen | OSM `landuse=cemetery` | 323 | 100 % | — | ja | — | |
| Sportvelden | OSM `leisure=pitch` | 1.250 | 100 % | — | ja | — | plus `sportplekken.py` |

### Hoge dingen en energie

| Klasse | Bron | In de bron | Dekking voor | Na | Klopt | Kosten | Opmerking |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| Windturbines | OSM `generator:source=wind` | 457 | 100 % (459, draaiende wieken, knipperlicht) | — | ja | — | `farprops.js`; ashoogte uit `height` of 78-96 m |
| Hoogspanningsmasten | OSM `power=tower` | 1.121 | 97,1 % (1.089) | — | ja | — | |
| **Hoogspanningslijnen** | OSM `power=line` | niet in het extract | gegokt (dichtstbijzijnde buur) | **langs de echte lijn** (na een nieuw extract) | **ja** | — | `extract_province.py` houdt `power=line`; `farprops.mjs` volgt de lijn |
| Zonneparken | OSM `plant:source=solar` | niet in het extract (2 in de cache) | 0 % | — | nee | M | extract + een vlak met panelenrijen (instancing) |
| Molens | OSM `man_made=windmill` | 98 | 71,4 % als gebouw | — | deels | S | 28 als punt zonder gebouw |
| Kerken | OSM `place_of_worship` (vlak) | 286 | 98,6 % | — | ja | — | kerkkits, `kerk_audit.mjs` |
| Watertorens | OSM `water_tower` | 3 | 100 % | — | ja | — | |
| Rijksmonumenten | RCE via PDOK | — | 2.202 panden met `mon` | — | ja | — | v077-g-realisme |

### Objecten en plekken

| Klasse | Bron | In de bron | Dekking voor | Na | Klopt | Kosten | Opmerking |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| Lantaarnpalen | OSM `street_lamp` | 7.379 | 97,7 % | — | ja | — | |
| Bankjes | OSM `bench`, `picnic_table` | 5.945 | 77,1 % | — | deels | S | picknicktafels als way vallen weg |
| Afvalbakken | OSM `waste_basket` | 1.547 | 76,9 % | — | deels | S | |
| Paaltjes | OSM `bollard` | 3.730 | 91,2 % | — | ja | — | |
| Brievenbussen | OSM `post_box` | 421 | 90,3 % | — | ja | — | |
| Hectometerpalen | OSM `milestone` | 124 | 0 % (regel langs de snelweg, `streetfurniture.js`) | — | deels | S | de regel geeft er meer dan OSM; de nummering is verzonnen |
| Verkeersborden | regel (`roadsignrules.js`) | — | regel | — | deels | M | bij v077-g-wegen |
| Straatnaamborden | OSM `name` | 32.002 namen | geen bord | — | nee | M | een bordje met de echte straatnaam op de hoek: de naam mag echt (constitution 2) |
| Plaatsnaamborden (Gronings/Fries) | OSM `name:gos`, `name:fy` | 0 / 110 | het spel tekent de Nederlandse naam | — | ja | — | officiële borden in Groningen zijn Nederlands; dubbele Friese borden alleen over de grens |
| Tankstations | OSM `amenity=fuel` (facilities) | 180 | als plek, verzonnen namen | — | ja | — | geen echte merken (constitution 2) |
| Scholen, ziekenhuizen | OSM `amenity=school/hospital` | 67 / 5 | als gebouw en plek | — | ja | — | |
| Campings, jachthavens | OSM `camp_site`, `marina` | 3 / 43 | jachthavens 100 % (`marinas.mjs`) | — | ja | — | |
| Terreinhoogte | AHN via PDOK | elke tegel | 100 % (RASTER per tegel) | — | ja | — | |

## Wat deze branch deed (v077-g-echt)

1. **BRP Gewaspercelen** als ontwikkelingsdata (`scripts/world/fetch_brp.mjs`, publiek domein, buiten git) en de afleiding
   (`scripts/world/brp_gewas.mjs`): het gewas per perceel komt in `bezit-percelen.json` (kolom 9) en het akkerdecor
   (`parcelambience.js`) toont het echte gewas; BRP-gras maakt van een OSM-akker een weide voor het beeld (de Bezit-soort blijft).
2. **Gewasrotatie per streek uit de BRP** (`ruralarea.js CROP_SETS`).
3. **Echte graslanden** als weideperceel (`worldbuilder.js fromOsm` met `ctx.grassland`, `build_province.mjs`), zodat het vee
   op echte weiden graast; `use: 'grasland'` houdt ze buiten Bezit (de perceel-id's van Bezit veranderen niet).
4. **Hoogspanningsdraden langs de echte lijnen** (`extract_province.py` houdt `power=line`, `farprops.mjs`).
5. **Echte flitspalen** als `speedcam`-rij in de tegel (`streetfurniture.js mappedSignsFromOsm`).
6. **Audits:** `echte_wereld_realisme_audit.mjs` (deze tabel) en `gewas_realisme_audit.mjs` (gewassen tegen de BRP);
   tests `brp_gewas_test.mjs`, `farprops_lines_test.mjs`, `echte_wereld_test.mjs`.

Samen spelen: alles is een pure functie van de wereldbestanden (tegels, perceelindex). Elke speler laadt dezelfde bestanden en ziet
dezelfde gewassen, weiden en draden; er gaat niets over het net. Geen nieuwe spelmodule, dus geen nieuwe regel in coop_coverage.json.

## Wat de coördinator moet draaien (in de integratie-worktree)

| Stap | Commando | Duur | Nodig voor |
| --- | --- | --- | --- |
| 1. BRP ophalen | `node scripts/world/fetch_brp.mjs` | 4-10 min (ca. 1 GB verkeer, schrijft 4 MB in `data/cache/brp/`) | 2, 3, 5 (of kopieer `data/cache/brp/brp_gewassen.json.gz` uit worktree v077-s-voetbal) |
| 2. Perceelindex met gewassen | `node scripts/world/bezit_index.mjs --world <game/world>` | ca. 8 s | echte gewassen op het akkerdecor (zonder wereldbouw) |
| 3. Nieuw extract (hoogspanningslijnen) | `data/cache/venv/bin/python scripts/world/extract_province.py` (en de Drenthe-strook, PROVINCIE-PLAN.md) | enkele minuten | echte draden |
| 4. Provinciebouw | `cd desktop && npm run stage` (bouwt de provincie opnieuw) | ca. 15 min, veel RAM | graslanden, draden, `speedcam`-rijen |
| 5. Bewijs | `node scripts/world/gewas_realisme_audit.mjs --strict` en `node scripts/world/echte_wereld_realisme_audit.mjs --strict` | 2 s en 15 s | |

Na stap 4 hoort de audit te geven: gewassen ca. 87 %, flitspalen 14 van 14, graslanden als PARCELS `grasland` ca. 13.400.

## Grootte en laadkosten

Gemeten in node op de wereld van 18-12 (`index-provincie.json`, 2.978 tegels) en geschat voor de graslanden door hun PARCELS-rijen
per tegel te coderen zoals de bouw dat doet (`gdt.js encodeBlob`, deflate; ongeknipt, dus een bovengrens):

| | Voor | Na (schatting) |
| --- | ---: | ---: |
| Provincietegels totaal | 60,08 MB | 61,51 MB (+1,43 MB, +2,4 %) |
| Per tegel gemiddeld / max | 19,7 KB / 212,8 KB | 20,2 KB / 212,8 KB (de grootste tegel krijgt er niets bij; de grootste toename per tegel is 5,0 KB) |
| Decodeertijd (inflate + `decodeBlob`) | 4.344 ms totaal, 1,46 ms per tegel | ca. +2,4 % (evenredig met de bytes) |
| `bezit-percelen.json` (lui geladen, alleen bij Bezit en het akkerdecor) | 712.810 B | 731.650 B (+2,6 %) |

Het eerste-startpakket van de webversie groeit niet: de tegels en de perceelindex worden gestreamd of lui geladen. Geen
tegelgrootte-limiet in de tests aangepast. De draden veranderen alleen de spans in `provincie-land.json` (hooguit enkele KB).

## Nog te doen, op volgorde van speelwaarde

1. **Flitspalen op de echte plekken** (S): `flitspaal.js kiesFlitspunten` eerst de `speedcam`-rijen laten nemen, aanvullen tot 12;
   de limiet volgt de echte maximumsnelheid zodra v077-g-wegen die in de tegel zet.
2. **BRP-percelen zonder OSM-vlak** (M): 116.000 ha gras en 46.000 ha akker liggen in de BRP maar niet als vlak in OSM. Een
   BRP-perceel als eigen PARCELS-vlak (zonder Bezit, net als `grasland`) maakt het platteland bijna overal echt; +5 tot 8 % tegelgrootte.
3. **Zonneparken** (M): `plant:source=solar` in het extract, een vlak met panelenrijen (één InstancedMesh), op de echte plekken.
4. **Straatnaamborden** (M): een bordje op de hoek met de echte straatnaam (de naam staat al in de ROADS-rij).
5. **Kassen en boomkwekerijen** (S): een eigen groen-soort.
6. **Vee-dichtheid uit de CBS-landbouwtelling** (M): `FAUNA` per streek uit de echte aantallen.
7. **Getij** (L): een getijstand voor wad, Dollard en Eems (RWS), zonder het vaste peil van het binnenwater te raken.
8. **Drukte per uur** (L, met v077-g-wegen): een vast dagprofiel per wegsoort uit NDW-intensiteiten.
