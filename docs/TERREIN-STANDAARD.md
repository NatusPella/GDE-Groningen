# Terreinreliëf: één manier voor alle spelers (#269)

Naslag bij ADR 0082 en `.specs-fire/standards/wereld.md`. Stand 19-12 (branch `v077-f-terrain`).

**Besluit eigenaar (19-12):** "Er moet maar een manier van terrein in de game zijn, voor alle spelers." Er is geen schakelaar: geen
vlag `?terrain`, geen `?perfoff=terrain`, geen instelling, geen tweede oplosmodus (`zt`). Het reliëf is **data van de wereld**.

**ADR-nummer:** 0082 kan botsen met een ADR van een andere v077-branch; de merge-agent hernummert dan (en past de verwijzingen hier,
in `wereld.md`, `ONTWIKKELEN.md` en de ADR-index aan).

## Hoe het werkt

De wereldbouw schrijft het AHN-reliëf in de tegels (RASTER) met een masker (`scripts/world/reliefmask.mjs`) en zet `reliefMask: 1`
in de globale META. Het spel leest het reliëf in elke wereld met die markering (`tileworld.js worldHasRelief`). Een wereld zonder
reliëf (oudere tegels, ook met ruwe rasters, een bouw zonder `data/world/ahn`, CI en Pages) is vlak, zonder fout en zonder modus.
`GDE_RELIEF=0` bij de wereldbouw (`pack_tiles.mjs`, `build_province.mjs`) maakt een vlakke testwereld voor perf A/B; dat is geen
spelerfunctie en bestaat niet in het spel.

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

Een oude instelling `terrainRelief` in de opslag van een speler wordt bij het laden genegeerd en bij het opslaan weggelaten (settings.js
leest alleen bekende sleutels); saves hebben geen hoogtes en laden zoals ze waren. Oude HEIGHTS-rijen met `zt`/`stt`/`zf` worden genegeerd.

## Wat er op het reliëf ligt

- Wegen, gebouwen, bomen en props (al sinds oktober, `terrainlift.js`).
- Muren en vangrails in absolute hoogtes (`elevation.js buildWalls`: een berm of ingraving telt tegen de grond ernaast, niet tegen 0).
- Gras, bloemen, struiken en heggen (`grass.js`: gazons per hoekpunt opgetild, plukjes per instantie; geen extra tekencalls).
- Spoor, treinen, perrons en overwegen (`railway.js railZ` is het profiel over de grond; perrons en overwegen liggen in het vlakke
  deel van het masker).
- Interieurs: de vloer op de laagste grond onder de voet van het gebouw (`interiors.js`, zoals het gebouw zelf).
- Een geladen save zet de speler op de grond (`savegame.js`); er staan geen hoogtes in saves.
- Samen spelen: iedere speler leest hetzelfde reliëf uit dezelfde tegels. De handshake vergelijkt de geladen wereld
  (`tileworld.js worldTilesId`, een hash over de tegelhashes, dus ook over het reliëf): een gast met een andere wereldbouw wordt
  geweigerd (`tegels`). In de wachtkamer vóór het laden telt alleen de versie (docs/COOP-GAST.md).
- Verre weergave (`farlod.js`): gebouwen en wegen worden opgetild; de verre groen- en watervlakken blijven op 0 (water is gemaskeerd,
  groen ligt onder een heuvel in de grond). Nog niet in beeld bekeken.

## Metingen (node, bestaande wereld van integratie-0.74, alleen-lezen)

De bestaande wereld is gebouwd zonder masker. De audits leggen het masker in het geheugen over die wereld (destijds `--veilig`, nu
vanzelf voor een wereld zonder `reliefMask`), precies zoals de wereldbouw het in de tegels zet. De regels "`zt`" hieronder zijn de oude
tweede modus die nu weg is, ter vergelijking.

### terrain_hoogte_audit

| Stand | Harde fouten | Sprongen ≥ 0,8 m | Voegen > 10 cm | Steiler dan 18 % |
| --- | --- | --- | --- | --- |
| `?terrain` met `zt` (voor) | 3: N355 Friesestraatweg 7,4 m en 87 % bij -5664,-2739; brug alleen met de vlag 0,80 m te laag | 270 | 98 | 53 |
| standaard (`--veilig`), eerste masker | 3: N370 Noordzeeweg 3,6 m en 45 % bij 382,-2928; voeg 5,7 m bij 12961,7160 | 1356 | 12 | 134 |
| standaard (`--veilig`), na naden en datagaten | 0 | 1504 (414 op wegen met een profiel) | 12 | 84 (20) |
| standaard (`--veilig`), helling naast kunstwerken hooguit 5 % | 0 | 835 (44) | 12 (10) | 59 (6) |
| één manier (zonder `zt`, vlag en instelling), zelfde masker | 0 | 835 (44) | 12 (10) | 59 (6) |
| **één manier, randcellen testen het water op de tegelrand** | **0** | **805 (44)** | **12 (10)** | **57 (6)** |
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

Commando: `GDE_PROVINCE_SRC=<provinciecache> node scripts/network_drive_test.mjs [--terrain] --lijst=<bestand>` (`--terrain`: het reliëf
met het masker zoals de bouw het schrijft; destijds `--terrain --veilig`)
(stad, ~40 min per stand).

| Stand | Mislukte ritten | Waterovergangen (ring, elke rijstrook beide kanten) |
| --- | --- | --- |
| `?terrain` met `zt` (voor) | 39 van 2996 (1,3 %): Crematoriumlaan, Hoogeweg, service | — (niet gehaald: eerste check faalde) |
| vlak, zonder reliëf | 0 van 2580 | 0 van 412 |
| standaard, eerste masker (smoothstep over 48 m) | 32 van 2580 (1,2 %): N370 Plataanlaan en Noordzeeweg op de rand van stadstegels zonder AHN | — |
| standaard, na naden en datagaten | 13 van 2580 (0,5 %): A28 Julianaweg, N46 Beneluxweg, Europaweg (helling van de smoothstep naast een viaduct) | 0 van 412 |
| standaard, helling naast kunstwerken hooguit 5 % | 0 van 2580 | 0 van 412 |
| één manier (zonder `zt`, vlag en instelling), zelfde masker | 0 van 2580 | 0 van 412 |
| **één manier, randcellen testen het water op de tegelrand** | **0 van 2580** | **0 van 412** |

Geen nieuwe fouten op de N7, N46, A7, A28, het Emmaviaduct of de ring tegenover de vlakke wereld.

### Overige

- Na het besluit "één manier" (zonder vlag, instelling en `zt`): terrain_standaard_test 42/42 (geen schakelaar, wereld-id en
  handshake), terrain_pariteit_test 9/9, terrainprofiel_test 27/27 (de `zt`-blokken weg), province_profile_test 30/30, terrain_test
  24/24, terrainaudit_test 21/21, terraincache_test 37/37, underpass_audit_test 30/30, train_overlap_test 23/23, scenebudget_test
  76/76, grass_road_depth_test 7/7, perron_vloer_test, elevation_rail_parity_test, interieur_gang/dekking/doorgang, coop434_test,
  net_protocol_test 6/6, devflags_test 2470/2470, instellingen_audit_test, settingsrules_test, empty_catch_test, dead_code (8, gelijk
  aan het budget). `tileworld_test` en `world_tiles_test` hebben `data/cache/province` in de werkboom nodig (niet in deze worktree;
  de coördinator draait ze bij de bouw).
- Bouwtijd van het masker: ~11 ms per tegel in node (2951 rasters in 33 s: naden 3 s, masker 30 s), alleen bij de wereldbouw. Het spel
  rekent niets extra: het masker zit al in de tegel. Daarom geen 1-ms-budget in het spel nodig.
- Niet gedraaid: `onderdoor_hitch_test` (staat op `v077-f-onderdoor`, niet in deze branch), de volledige wereldbouw met het masker
  (de coördinator, vannacht), perf-routes en Electron.

## Wereldbouw met het reliëf (coördinator)

Het masker zit in de gewone bouw; er is geen aparte stap of vlag. `desktop/build.mjs` geeft `--terrain` aan `build_province.mjs` zodra
`data/world/ahn/index.json` er is, en `pack_tiles.mjs` leest de rasters zelf; beide maskeren en zetten `reliefMask: 1`.

**Volgorde** (met het draaiboek `docs/WERELDBOUW-DRAAIBOEK-19-12.md` van v077-d-data, in de worktree `integratie-0.74` na de eindmerge):

1. Draaiboek A1 tot A3 (gegevens controleren, OSM-extract omwisselen, perceelindex). Daarnaast: `ls data/world/ahn/index.json` (2.978
   rasters; zonder dit bestand wordt de wereld vlak, zonder fout).
2. Optioneel, 2 minuten, vóór de bouw: de proef van het masker in de bouw op een uitsnede (zie hieronder).
3. Draaiboek B4: `cd desktop && GDE_BAKE_AO=1 npm run stage`. Het reliëf kost daarin ca. 25 s om de rasters te laden en de naden te sluiten
   en ca. 11 ms per tegel voor het masker (2.951 rasters: ca. 35 s per laag), dus ca. 1 tot 1,5 minuut bovenop de ca. 15 minuten van de
   stage. De wereldcache (`desktop/.world-cache`) hangt af van `relief.mjs`, `reliefmask.mjs` en de AHN-rasters: na de merge bouwt hij
   sowieso opnieuw.
4. Draaiboek B5 (grondkleur-bak) en C6/C7 (dakkleur, audits), dan de controles van het reliëf:
   - `node scripts/world/terrain_hoogte_audit.mjs --world=desktop/build/game/world` (ca. 1 minuut; moet `met reliëf` en geen
     "oudere wereld"-regel tonen, 0 harde fouten),
   - `GDE_PROVINCE_SRC=data/cache/province node scripts/network_drive_test.mjs --terrain --lijst=<bestand>` (ca. 40 minuten; 0 mislukt),
   - `underpass_audit_test`, `train_overlap_test` met `GAME_WORLD=desktop/build/game/world`.
5. Perf A/B (alleen als iemand de kosten van het reliëf wil zien): dezelfde stage met `GDE_RELIEF=0` in een tweede map geeft een vlakke
   wereld (de cachesleutel telt die variabele mee); niet voor spelers.

**Proef: het masker in de bouw over een packgrens** (`scripts/world/relief_build_check.mjs`, node, bronnen alleen-lezen, uitvoer naar
een eigen map): bouwt de uitsnede plus een ring van tegels eromheen met `buildProvince` en de echte AHN-rasters, leest de
RASTER-secties uit de geschreven packs terug en vergelijkt ze met `reliefmask.mjs` in het geheugen (met de rijen zoals de tegels ze
hebben). Daarnaast meet hij elke naad tussen twee gebouwde tegels: de trede die het masker toevoegt bovenop wat het reliëf zelf al
heeft. Faalt bij minder dan 99,9 % gelijke binnencellen, een verschil boven 0,25 m of een trede van het masker op een naad.

```
node scripts/world/relief_build_check.mjs data/cache/province .scr/reliefproef 247_604,248_604,249_604,250_604,247_603,248_603,249_603,250_603
```

| Uitsnede (met ring) | Packs | Inhoud (met ring) | Binnencellen gelijk (1 cm) | Randcellen gelijk | Naden: trede door het masker | Duur |
| --- | --- | --- | --- | --- | --- | --- |
| 247..250 x 603..604: N46-noord, Waddendijk, Eemshaven (24 tegels) | 2 | 631 wegstukken (7 bruggen, 2 tunnels, 15 met profiel), 14 spoor, 237 water | 11.552 van 11.552 | 1.248 van 1.248 | 0 m over 1.460 naadcellen (18 met een trede in het AHN zelf) | 48 s |
| 236..238 x 587..589: Boterdiep, Bedum-zuid (25 tegels) | 2 | 828 wegstukken (29 bruggen, 16 met profiel), 267 water | 12.996 van 12.996 | 1.342 van 1.404 | 0 m over 1.480 naadcellen | 5 min |

Wat de proef vond en wat er nu anders is (commit 3e95f2ed2): een randcel testte het water op zijn midden, terwijl het masker hem op de
tegelrand rekent. Een kanaal op de rand (de haven bij 251_604, het Boterdiep op 236_588) was dan aan de ene kant water (0) en aan de
andere niet: een trede tot 1,0 m op de naad. Nu test een randcel het water op de rand zelf: beide kanten gelijk. De 62 randcellen die
nog verschillen liggen langs het Boterdiep op de tegelrand: de bouw rekent met het hele kanaal, de vergelijking met de rijen die op de
tegelrand zijn afgeknipt (een afgeknipte veelhoek heeft een rand precies op de tegelgrens); de gebouwde tegels sluiten daar zonder
trede aan. Het Emmaviaduct ligt in de stadstegels (`pack_tiles.mjs`, dezelfde `maskReliefRasters`); dat deel is gemeten met de rijtest
en de hoogte-audit hierboven, niet met deze proef.

## Nog niet bekeken (Electron, na de wereldbouw met het masker)

- Een dorp op een wierde (Ezinge, Wierhuizen) en de terp van de binnenstad.
- Rijden over een dijk (de Waddendijk, de Eemshavenweg N46) en een dijkoprit.
- Een oever naast een dijk: het kanaal ligt vlak, de dijkweg ernaast niet.
- Een brug of viaduct in een dijk: de dijk zakt met hooguit 5 % naar de vlakke brug.
- De verre weergave (gebouwen op een heuvel, groen en water op 0) en de naden tussen tegels.
- Gazons en wegranden op een helling; spoor, treinen en overwegen op het reliëf.
- Samen spelen: host en gast samen op een dijk; een gast met een oudere wereldbouw krijgt de melding 'De wereldbestanden zijn
  verschillend' (alleen in de test gezien).
- De perf-routes (`scripts/perf/routes.js`) draaien met het reliëf aan zodra de wereld het draagt: de ijkrun verschuift mogelijk.
