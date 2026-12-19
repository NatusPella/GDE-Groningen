# Terreinreliëf als standaard (#269)

Naslag bij ADR 0082 en `.specs-fire/standards/wereld.md`. Stand 19-12 (branch `v077-f-terrain`).

## Wat er standaard aan staat

Zonder vlag staat het reliëf (`terrain: 'auto'`) aan in een wereld die het **standaardreliëf** draagt: de wereldbouw schrijft het
AHN-reliëf in de tegels (RASTER) met een masker (`scripts/world/reliefmask.mjs`) en zet `reliefMask: 1` in de globale META. Een
oudere wereld zonder die vlag blijft vlak, net als een wereld zonder AHN (CI, een checkout zonder `data/world/ahn`).

Het masker (alle maten in m):

| Waar | Vlak tot | Vol reliëf vanaf |
| --- | --- | --- |
| Onder en naast een kunstwerk: brug, viaduct, tunnel, oprit, spoorbrug, alles met een hoogteprofiel `z` | 12 naast de rand | daarna stijgt het reliëf met hooguit 5 % (de eerste 30 m zacht ingezet, zacht afgerond waar het het volle reliëf raakt); een dijk van 5 m is zo na ~120 m op hoogte |
| In het water (de polygoon zelf) | overal | — |
| Langs de oever | 1 | 12 (smoothstep) |
| Rond perrons en overwegen | 8 | 40 (smoothstep) |
| Naar een tegel zonder AHN-raster (gat in de data) | de tegelrand | met hooguit 5 % de tegel in |

Uitzondering: een weg of pad zonder profiel houdt het reliëf onder zich (tot 3 m naast de rand), ook naast het water: een dijkweg
langs een kanaal zakt niet naar het water, het kanaal zelf ligt vlak. De naden tussen tegels worden vóór het masker gesloten
(`stitchReliefSeams` in `relief.mjs`: beide randcellen de hoogste van de twee).

Over het gemaskeerde reliëf gelden de **vlakke profielen** (`z`). Alles wat op de vlakke wereld klopt (onderdoorgangen, brughoogtes,
vaarwegen, de ring) klopt daardoor ook op het standaardreliëf: onder een kunstwerk is de grond 0.

Uitzetten: `?terrain=0`, `?perfoff=terrain` of Instellingen > Beeld > Terreinreliëf (na een herstart). `?terrain` dwingt het aan;
in een oudere wereld is dat de oude stand met de terreinprofielen `zt`. `GDE_RELIEF_MASK=0` bij de wereldbouw schrijft het volle
reliëf zonder masker (en zonder `reliefMask`), voor onderzoek met `zt`.

## Wat er op het reliëf ligt

- Wegen, gebouwen, bomen en props (al sinds oktober, `terrainlift.js`).
- Muren en vangrails in absolute hoogtes (`elevation.js buildWalls`: een berm of ingraving telt tegen de grond ernaast, niet tegen 0).
- Gras, bloemen, struiken en heggen (`grass.js`: gazons per hoekpunt opgetild, plukjes per instantie; geen extra tekencalls).
- Spoor, treinen, perrons en overwegen (`railway.js railZ` is het profiel over de grond; perrons en overwegen liggen in het vlakke
  deel van het masker).
- Interieurs: de vloer op de laagste grond onder de voet van het gebouw (`interiors.js`, zoals het gebouw zelf).
- Een geladen save zet de speler op de grond (`savegame.js`); er staan geen hoogtes in saves.
- Samen spelen: iedere speler leest hetzelfde reliëf uit dezelfde tegels; een gast leest de hoogte van een voertuig van de host over
  zijn eigen reliëf (`terrainlift.js remoteVehicleZ`, docs/COOP-GAST.md).
- Verre weergave (`farlod.js`): gebouwen en wegen worden opgetild; de verre groen- en watervlakken blijven op 0 (water is gemaskeerd,
  groen ligt onder een heuvel in de grond). Nog niet in beeld bekeken.

## Metingen (node, bestaande wereld van integratie-0.74, alleen-lezen)

De bestaande wereld is gebouwd zonder masker. De audits leggen het masker in het geheugen over die wereld (`--veilig`), precies zoals
de wereldbouw het in de tegels zet.

### terrain_hoogte_audit

| Stand | Harde fouten | Sprongen ≥ 0,8 m | Voegen > 10 cm | Steiler dan 18 % |
| --- | --- | --- | --- | --- |
| `?terrain` met `zt` (voor) | 3: N355 Friesestraatweg 7,4 m en 87 % bij -5664,-2739; brug alleen met de vlag 0,80 m te laag | 270 | 98 | 53 |
| standaard (`--veilig`), eerste masker | 3: N370 Noordzeeweg 3,6 m en 45 % bij 382,-2928; voeg 5,7 m bij 12961,7160 | 1356 | 12 | 134 |
| standaard (`--veilig`), na naden en datagaten | 0 | 1504 (414 op wegen met een profiel) | 12 | 84 (20) |
| standaard (`--veilig`), helling naast kunstwerken hooguit 5 % | **0** | 835 (44) | 12 (10) | 59 (6) |
| ter vergelijking: vlak, zonder reliëf | 2 (datafouten) | 47 (33) | 12 (10) | 14 (6) |

- De voeg van 5,7 m bij 12961,7160 (service) en de helling van 35 % op de Hoofdweg bij 16191,-95 staan ook in de vlakke wereld
  (`--flat`): een fout in de data, niet van het reliëf. De audit telt zulke plekken (binnen 20 m van dezelfde fout zonder de vlag)
  niet meer als harde fout van het reliëf.
- De N355-brug en de onderdoorgang die met `zt` te laag werd, bestaan in de standaard niet: daar is de grond vlak en geldt `z`.
- De N46 bij 14330,-22518 (een dijkkruin precies op een tegelrand: 5,1 m aan de ene kant, 1,0 m aan de andere) is opgelost met de
  naden (`stitchReliefSeams`).
- De N370 bij 382,-2928 lag op de rand van stadstegel 234_584, die geen AHN-raster heeft (16 van de 58 stadstegels missen er een):
  het reliëf loopt nu naar zo'n tegel zacht naar 0.
- Meer sprongen dan met `zt` is verwacht: een weg zonder profiel volgt het terrein en een sprong van ≥ 0,8 m binnen 12 m is daar een
  dijkoprit of een wierderand, geen fout. Hard is pas een sprong van 3 m of meer op een weg met een profiel.
- Water: 1241 bruggen over water, 56 vaste bruggen over vaarwater onder 3,50 m, met en zonder het reliëf gelijk (0 alleen door het
  reliëf).

### network_drive_test (alle hoofdwegen en wegen met een profiel van de stad, beide richtingen)

Commando: `GDE_PROVINCE_SRC=<provinciecache> node scripts/network_drive_test.mjs [--terrain [--veilig]] --lijst=<bestand>`
(stad, ~40 min per stand).

| Stand | Mislukte ritten | Waterovergangen (ring, elke rijstrook beide kanten) |
| --- | --- | --- |
| `?terrain` met `zt` (voor) | 39 van 2996 (1,3 %): Crematoriumlaan, Hoogeweg, service | — (niet gehaald: eerste check faalde) |
| vlak, zonder reliëf | 0 van 2580 | 0 van 412 |
| standaard, eerste masker (smoothstep over 48 m) | 32 van 2580 (1,2 %): N370 Plataanlaan en Noordzeeweg op de rand van stadstegels zonder AHN | — |
| standaard, na naden en datagaten | 13 van 2580 (0,5 %): A28 Julianaweg, N46 Beneluxweg, Europaweg (helling van de smoothstep naast een viaduct) | 0 van 412 |
| **standaard, helling naast kunstwerken hooguit 5 %** | **0 van 2580** | **0 van 412** |

Geen nieuwe fouten op de N7, N46, A7, A28, het Emmaviaduct of de ring tegenover de vlakke wereld.

### Overige

- terrainprofiel_test 55/55, terrain_pariteit_test 10/10, terrain_standaard_test (nieuw), terrain_test 24/24, terrainaudit_test
  21/21, terraincache_test 37/37, ditchterrain_test, underpass_audit_test 30/30, train_overlap_test 23/23, lod_audit_test,
  scenebudget_test 76/76, grass_road_depth_test, interieur_*-tests, coop434_test, devflags_test, instellingen_audit_test,
  settingsrules_test, empty_catch_test.
- Bouwtijd van het masker: ~11 ms per tegel in node (2951 rasters in 33 s: naden 3 s, masker 30 s), alleen bij de wereldbouw. Het spel
  rekent niets extra: het masker zit al in de tegel. Daarom geen 1-ms-budget in het spel nodig.
- Niet gedraaid: `onderdoor_hitch_test` (staat op `v077-f-onderdoor`, niet in deze branch), de volledige wereldbouw met het masker
  (de coördinator, vannacht), perf-routes en Electron.

## Nog niet bekeken (Electron, na de wereldbouw met het masker)

- Een dorp op een wierde (Ezinge, Wierhuizen) en de terp van de binnenstad.
- Rijden over een dijk (de Waddendijk, de Eemshavenweg N46) en een dijkoprit.
- Een oever naast een dijk: het kanaal ligt vlak, de dijkweg ernaast niet.
- Een brug of viaduct in een dijk: de dijk zakt met hooguit 5 % naar de vlakke brug.
- De verre weergave (gebouwen op een heuvel, groen en water op 0) en de naden tussen tegels.
- Gazons en wegranden op een helling; spoor, treinen en overwegen op het reliëf.
- Samen spelen: host en gast met hetzelfde reliëf; een gast met het reliëf uit en een host met het aan.
- De perf-routes (`scripts/perf/routes.js`) draaien met het reliëf aan zodra de wereld het draagt: de ijkrun verschuift mogelijk.
