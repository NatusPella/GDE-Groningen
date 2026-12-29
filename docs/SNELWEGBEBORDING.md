# Snelwegbebording, matrixborden en de Ring

Naslag bij `game/js/roadsigns/msi.js` en `msi3d.js` (zie ook [VERKEERSBORDEN.md](VERKEERSBORDEN.md) en [BEWEGWIJZERING.md](BEWEGWIJZERING.md)). De eigenaar wil echte bebording rond de snelwegen, matrixborden waar ze in het echt staan, en de gele lampen zoals op de Ring.

## Matrixportalen op de echte plekken

- **Bron:** NDW open data (CC0), `ndw_msi_shapefiles_latest.zip`. Dat zijn punten in WGS84 met weg, rijbaan, strook, km, richting en wegbeheerder: 18.293 MSI in heel Nederland. Zie [DATA-BRONNEN.md](DATA-BRONNEN.md). Het spel haalt niets op.
- **Extractie (ontwikkeling):**
  ```
  # in data/cache/ndw (buiten git; dezelfde cache als de wereldbouw)
  curl -o data/cache/ndw/ndw_msi_shapefiles_latest.zip https://opendata.ndw.nu/ndw_msi_shapefiles_latest.zip
  curl -o data/cache/ndw/dynamische_route_informatie_paneel.xml.gz https://opendata.ndw.nu/dynamische_route_informatie_paneel.xml.gz
  node scripts/world/extract_msi.mjs --datum=JJJJ-MM-DD      # of --cache=<map>, --zip=..., --drip=...
  ```
  De zip blijft buiten git. Het script heeft een eigen zip-, dbf- en shp-lezer en zet de punten om naar wereldmeters (`rdnew.js`). Het groepeert per weg, rijbaan en km tot een portaal en schrijft `game/data/msi_groningen.json` (7 KB).
- **Stand 19-12:** 77 portalen, 230 MSI binnen de wereld (A28 11, N7 63, N370 2, N46 1) en 33 DRIP's. De downloads staan in `integratie-0.74/data/cache/ndw`.
- **Plaatsing in het spel:** het portaal komt op de rijbaan in zijn richting die het dichtst bij het NDW-punt ligt (≤ 45 m). De stroken liggen over de breedte van die rijbaan, strook 1 links. Waar de bron geen portaal heeft, komt er ook geen.
- **Audit:** `GAME_WORLD=… node scripts/world/snelwegbebording_audit.mjs [--zip=…]` controleert:
  - het aantal tegen de bron, tolerantie 5 % (nu 77 = 77);
  - een portaal ligt ≤ 25 m boven een rijbaan (73 van 77; 3 vallen buiten de gebouwde wegen bij km 193,95, 1 heeft geen rijbaan in zijn richting);
  - het wegnummer en de stroken;
  - de limiet die AI en boete 100 m verder gebruiken is die van het beeld (59 van 63; de 4 andere liggen op het Julianaplein, waar 100 m verder al een verbindingsweg ligt);
  - elk Ring-portaal toont een snelheid;
  - hectometerpaaltjes elke 100 m.

## Wat een matrixbord toont (msi.js, één bron van waarheid)

1. **Ongeluk** (een wrak op de rijbaan stroomafwaarts):
   - binnen 500 m: een rood kruis boven de strook, een schuine witte pijl op de strook ernaast (weg van het kruis) en 50 op de rest, met flitsers;
   - tot 1,5 km: 70 met flitsers.
2. **File** (drie of meer auto's onder 30 km/h stroomafwaarts): binnen 700 m 50, tot 2 km 70, met flitsers. Dit is de AID-reeks "70 dan 50".
3. **Vast regime** (data per wegdeel in `REGIME`: wegnummer, km-bereik, snelheid, altijd aan):

   | weg | km | snelheid |
   |---|---|---|
   | N7 Ring Zuid | 195,2 – 201,0 | 80, altijd (sinds 1-9-2024) |
   | A28 Julianaplein | 199,0 – 200,5 | 80 |
   | A28 verbindingswegen | | 50 |
   | N370 | 3,5 – 4,0 | 70 |
   | N46 | 3,8 – 4,0 | 70 |

   Een regime toont de snelheid altijd, zonder flitsers. Een snelheid op een MSI is bindend, ook zonder rode rand (RVV, A3).
4. **Regen** (`weather.wet > 0,5`): 80 als spelregel, zonder flitsers, tenzij het regime lager is.
5. **Anders:** leeg.

**Systeem uit:** zonder portaaldata (bestand ontbreekt) is er geen dynamische limiet en gelden de borden langs de weg. Dat is de terugval.

**De limiet:** `msiLimitAt(road, x, y)` geeft het beeld van het laatste portaal achter je in je rijrichting, tot 900 m ver. Het is als dynamische limiet in `speedlimit.js` geregistreerd. De AI (`cruiseCapMs`), de boete (`offences.js`, `flitspaal.js`) en het bordje bij de meter lezen dezelfde waarde. De vaste borden langs de weg rekenen zonder.

## Flitsers (de gele lampen)

Elk matrixbord heeft vier amberkleurige lampen in de hoeken. In het echt knipperen ze als het beeld een snelheid of kruis toont die door de verkeerssituatie komt (file, ongeluk, werk): eerst het bovenste paar (0,6 s), dan het onderste paar (0,6 s), dan 0,8 s uit. Dat is 0,5 Hz per lamp, nooit boven 3 Hz. Bij een vast regime, zoals de 80 op de Ring Zuid, knipperen ze niet.

In het spel zijn het twee InstancedMeshes (boven en onder). Per beeld gaan ze aan of uit volgens `flasherPhase`, wat alleen de zichtbaarheid verandert.
Met **Flitsen beperken** of **Minder beweging** in Instellingen (of de systeeminstelling voor minder beweging) staan alle vier constant aan.

## Visuele specificatie per element

Gebaseerd op foto's met een vrije licentie, alleen gelinkt (zie Referenties). Er staan geen foto's in de repo of in het spel.

- **Portaal.** Een grijze stalen vakwerkligger dwars over de rijbaan op ongeveer 7 m, met twee poten naast de vluchtstrook. In het spel een balk met twee poten, gegalvaniseerd grijs.
- **MSI.**
  - Een vierkante zwarte kast (ongeveer 1,3 m) per strook, recht boven het midden van de strook.
  - Het beeld bestaat uit losse leds: wit getal in een rode ring, rood kruis, witte schuine pijl omlaag naar links of rechts, groene pijl omlaag, witte "einde"-strepen.
  - In het spel een LED-atlas met een zwart puntraster en een onverlicht materiaal, dus 's nachts even helder.
- **Flitsers.** Vier ronde amber lampen buiten de hoeken van het beeld.
- **DRIP** (tekstpaneel naast of boven de weg): oud amber op zwart, nieuw wit. In het spel staan de 33 DRIP's uit de NDW-tabel op hun echte plek: een donker ledpaneel van 4 × 1,6 m, in de berm op twee poten of aan een portaal. Ze tonen nog geen tekst, want de echte teksten zijn live en worden niet opgehaald.
- **Hectometerpaaltje.** Groen paaltje met een witte rand, een rood A- of geel N-schildje en een wit getal, elke 100 m (`streetfurniture.js`). Het bestaande model is groen met een wit plaatje; het schildje staat in de catalogus, maar het 3D-model is nog het oude.
- **Kilometerbord.** Om de km, met een zwart bovenbord met de limiet. Staat in de catalogus, nog niet geplaatst.
- **SOS-palen / praatpalen:** bestaan niet meer. Rijkswaterstaat heeft ze per 1-7-2017 verwijderd, omdat bijna iedereen een telefoon heeft. In het spel staan ze dus niet (bewust).

## Nog niet gedaan

- Strookpijlen en bestemmingen op portalen bij afritten (de bestaande portalen van `streetfurniture.js` blijven tot dan).
- Voorwegwijzers op 1000/500/250 m met "Uitrit".
- Afritnummers.
- Toeritdosering en lichten op afritten.
- Tunnelportalen.
- Trajectcontrole (L217 staat in de catalogus).
- P-borden.
- De halo-sprite van de matrixborden 's nachts op afstand.

## Camerapunten voor de Electron-beeldronde (coördinator)

Wereldmeters (x oost, y zuid, vanaf het midden van de stad). Elk punt dag en nacht, met en zonder regen.

1. **Portaal ver:** N7 Ring Zuid richting oost, camera op (-2300, 2700) kijkend naar het oosten. Twee à drie portalen op een rij, alle 80.
2. **Portaal dichtbij:** onder het portaal N7 L km 196,01 bij (-1115, 2298), camera 30 m ervoor op 1,5 m hoogte.
3. **Nacht:** punt 2 om 23:00. De leds zijn helder, de kast valt weg.
4. **Regen:** punt 1 met regen. Buiten het regime 80 zonder flitsers (bijv. A28 R km 199,049 bij (-19, 2917) staat in het regime; N7 L km 193,95 erbuiten).
5. **Flitsers:** zet een wrak of file stroomafwaarts op de A28 bij (-99, 2619) en kijk 0,6 s boven, 0,6 s onder, 0,8 s uit. Herhaal met Flitsen beperken aan: alle vier constant.
6. **Ring Zuid:** de verdiepte ligging tussen Julianaplein en Europaplein, rond (0, 2400) tot (1500, 2200).
7. **Julianaplein:** A28 km 200,0 bij (57, 1993). Verbindingswegen 50, hoofdbaan 80.
8. **Afrit-bewegwijzering:** een K6 en een bevestigingsbord buiten de kom, bijv. de eerste K6 in `docs/bewegwijzering_steekproef.md`.
9. **Kilometerbord:** nog niet geplaatst; overslaan.
10. **SOS-paal:** bestaat niet meer (zie boven). Controleer dat er geen staat.

## Referenties (alleen links, vrije licenties; geen foto's in de repo)

- [Amsterdam Ringweg A10 matrixborden](https://commons.wikimedia.org/wiki/File:Amsterdam_Ringweg_A10_matrixborden_20090516.jpg) (publiek domein)
- [Matrixborden](https://commons.wikimedia.org/wiki/File:Matrixborden.jpg) (CC BY-SA 3.0)
- [Dynamisch Route Informatie Paneel (DRIP)](https://commons.wikimedia.org/wiki/File:Dynamisch_Route_Informatie_Paneel_(DRIP).jpg) (publiek domein)
- [Berm-DRIP A15](https://commons.wikimedia.org/wiki/File:Berm-DRIP_A15_Li_hmp_61.8.jpg) (CC BY-SA 2.0)
- [Hectometerpaal A28](https://commons.wikimedia.org/wiki/File:Hectometerpaal_A28.jpg) (publiek domein)
- [Hectometerpaal N44](https://commons.wikimedia.org/wiki/File:Hectometerpaal_N44.jpg) (CC BY-SA 4.0)
- [A2 afslag A9 bij Abcoude](https://commons.wikimedia.org/wiki/File:A2_-afslag_A9_bij_Abcoude_-_panoramio.jpg) (CC BY 3.0)
- [Motorway 12 near The Hague](https://commons.wikimedia.org/wiki/File:Motorway_12_near_The_Hague_2006.JPG) (CC BY-SA 4.0)
- [Nederlands verkeersbord H1](https://commons.wikimedia.org/wiki/File:Nederlands_verkeersbord_H1.svg) (publiek domein)

Onze renders van dezelfde elementen staan in de [galerij](verkeersborden-galerij.html) onder "Matrixborden met en zonder flitsers".

## Godot-versie: afritten, heuvels, laadvensters en tunnels (29-12, #1712 en #1714)

- **Bron:** het al aanwezige OpenStreetMap-uittreksel (ODbL), zonder nieuwe download: `Gde.Baker osm-roads <groningen.osm.pbf> godot/data-src/roads/osm-road-features.json`.
- **Afritten** (`Gde.World/RoadFeatures.cs`, getekend door `Gde.Baker/RoadFeatureMeshes.cs`): per genummerd knooppunt met een afrit een bord op 1000 en 500 m in de rechterberm, een portaal 150 m voor de splitsing (doorgaande stroken met pijl omlaag, de afrit met nummer en schuine pijl; vervangt daar het verzonnen portaal) en een bordje in de punt. Bestemmingen komen uit `destination`; ontbreken ze, dan staat de naam van het knooppunt er.
- **Verkeersheuvels:** gemapte vlakken, en op een tweerichtingsweg van 5,5 m of breder twee halve heuvels met pijlbord bij `crossing:island=yes`.
- **Laadvenster:** borden aan beide einden; binnen de tijden is een auto er niet in overtreding.
- **Tunnels en spoorbruggen:** uit de wegtabel en de sporen, zonder extra gegevens.
- **Niet in de gegevens:** spitsstroken (OSM heeft in Groningen geen `lanes:conditional` op een autosnelweg) en toeritdosering (geen `ramp_meter`). Nodig: de lijst van Rijkswaterstaat of NDW met spitsstroken en toeritdoseerinstallaties.

### Portalen, lichten en echte plekken (29-12)

- **Portalen** (afritten en matrix, één regel: `Gde.World/GantryFit.cs`): de poten staan naast elke rijbaan, elke strook heeft haar pijl of bord recht boven zich. Ligt links een tweede rijbaan in dezelfde richting, dan krijgt die op hetzelfde portaal een eigen bord. Het staalwerk is een vakwerkligger op A-vormige poten; onder de afritborden hangen (gedoofde) matrixkasten, tenzij het NDW-matrixportaal er al staat.
- **Verkeerslichten:** de plek komt van OpenStreetMap (hele provincie) en, in de stad, van de gefotografeerde palen (Mapillary); valt een paal volgens de kaart op een rijbaan, dan schuift hij ernaast (hooguit 10 meter); de fasen zijn een verzonnen vaste regeling per kruispunt, voor alle spelers gelijk.
- **Controles** (op een gebakken wereld, `GDE_WORLD`, voor de borden ook `GDE_SCENERY`): `Gde.Tests.dll PlacementAuditTests` (borden, lichten, overwegen, matrix, portalen, niets over de stroken van hoofdwegen) en `SignalTests` (geen twee kruisende stromen tegelijk groen).
- **Niet in de gegevens:** echte fasen en aftellers; echte lichten en borden buiten de stad (Mapillary dekt alleen de stad); fietslichten; teksten van de DRIP-panelen.
