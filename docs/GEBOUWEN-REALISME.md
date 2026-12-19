# Gebouwen realistischer: het gebouwprofiel (#1504)

Opdracht van de eigenaar (19-12): de gebouwen flink realistischer in match met de echte wereld, niet per se in artstijl: een huis waar
een huis staat, oude gebouwen als oude gebouwen, de echte dakvorm, de echte dakkleur, gevels en kozijnen uit de tijd. Dit document is de
naslag van de data- en generatorkant (branch `v077-g-realisme`); de spec is `.specs-fire/standards/wereld.md`, het besluit over BAG
staat in [ADR 0070](../.specs-fire/standards/adr/0070-bag-gebruiksdoel-en-bouwjaar-bepalen-type-en-stijl.md) en de bronnen in
[DATA-BRONNEN.md](DATA-BRONNEN.md). Gevel- en dakDETAILS (#1353) zijn van de squad `v077-r-wereld`, interieurs van `v077-g-interieur`:
die lezen het profiel via de interface hieronder.

## De keten

```
OSM (vorm, tags) ─┐
BAG-pand (gebruik, objecten, bouwjaar) ─┤
3D BAG pand (hoogte, bouwlagen) ─┤  wereldbouw: worldbuilder.js buildBuilding  ──>  tegelrij  ──>  buildingprofile.js  ──>  models3d_buildings.js
3D BAG dakvlakken (vorm, goot, nok, nokrichting) ─┤  (build_province.mjs, pack_tiles.mjs)        (gdt)       (bij het opbouwen      (gevel, ramen, dak,
RCE (rijksmonument) ─┤                                                                                         van het mesh)          kleur, details)
luchtfoto (dakkleur) ─┘
```

Het **profiel staat niet in de tegel**: het wordt bij het opbouwen van het mesh uit de rijvelden afgeleid (puur, ca. 10 us per pand).
Alleen drie kleine bronvelden zijn nieuw in de rij: `rd`, `dk` en `her`, plus `colour`, `rcolour` en `mat` die nu ook in de provinciebouw
uit OSM komen (de stad had ze al). Zo verandert het tegelformaat niet en hoeven opgeslagen tegels of saves niet te migreren.

## Interface (voor `v077-r-wereld`, `v077-g-interieur` en andere squads)

`game/js/buildingprofile.js` (puur: geen DOM, geen three.js, geen opslag, geen `Math.random`):

```js
import { buildingProfile, kindOf, styleOf, packProfile, unpackProfile, ROOF_COLOURS, WALL_TONES } from './buildingprofile.js';
const p = buildingProfile(b, cx, cy); // b: de gebouwrij, (cx, cy): het midden van de voetafdruk (wereld, m)
// models3d_buildings.js cachet het als b._prof (niet-opsombaar) via profileOf(b, box)
```

| Veld | Waarde | Bron |
|---|---|---|
| `key` | positieId (`positieid.js`, soort `building`): de sleutel van het pand, alleen afhankelijk van de plek | midden van de voetafdruk |
| `kind` | `rijtjeshuis`, `twee-onder-een-kap`, `vrijstaand`, `woning`, `portiekflat`, `galerijflat`, `hoogbouw`, `winkelpand`, `winkel`, `kantoor`, `kantoortoren`, `loods`, `school`, `zorg`, `publiek`, `kerk`, `boerderij`, `schuur`, `garage`, `molen`, `woonboot`, `kas`, `bouwplaats`, `overig` | `type`, `bk`, `h`, `ug` |
| `use` | `woon`, `winkel`, `kantoor`, `industrie`, `maatschappelijk`, `agrarisch`, `bijgebouw`, `overig` | uit `kind` |
| `style` | `historisch` (voor 1900, rijksmonument, oud lokaal monument), `vooroorlogs` (1900-44), `wederopbouw` (1945-69), `jaren70` (1970-89), `nieuwbouw` (vanaf 1990), `systeembouw` (flats 1960-85), `onbekend` | `year`, `mon`, `her` |
| `era` | 0..5 (`buildingtype.js eraOf`) | `year` |
| `region` | `binnenstad`, `stad`, `noord` (Hogeland, Eemsdelta), `oost` (Oldambt, Veenkolonien), `west` (Westerkwartier), `midden` | plek |
| `levels` | bouwlagen (`b.h`) | BAG `lv`, 3D BAG-goot, OSM |
| `roof`, `roofSrc` | `flat`, `gable`, `hip`, `mansard`, `shed` (of null); `3dbag` of `stijl` | `rk` (3D BAG-dakvlakken of OSM), anders de stijl |
| `ridgeDir` | nokrichting in graden (0..179, wereldvlak) of null | `rd` (3D BAG) |
| `wall`, `wallHex`, `wallSrc`, `brick` | gevelklasse (`baksteen-rood`, `-oranje`, `-bruin`, `-donker`, `-geel`, `pleister-wit`, `pleister-creme`, `beton`, `hout`, `metaal`, `glas`), de tint, de bron (`osm-kleur`, `osm-materiaal`, `stijl`, `generator`) | OSM, anders stijl + streek + gebruik |
| `roofColour`, `roofHex`, `flatRoofHex`, `roofColourSrc` | dakkleurklasse (`ROOF_COLOURS`), de tint voor pannen, de toon voor een plat dak, de bron (`luchtfoto`, `osm-kleur`, `stijl`) | `dk`, OSM `roof:colour`, stijl |
| `frame`, `door` | kozijn- en deurkleur (vertexkleur) | bouwperiode |
| `rhythm` | `{ w, bay, hRatio }`: halve raambreedte, breedte van een gevelvak, raamhoogte / verdiepingshoogte | stijl |
| `chimney`, `dormer`, `stepped` | kans op een schoorsteen, een dakkapel per dakvlak, een trapgevel | stijl, soort, streek |
| `shopfront` | `true`/`false`: een etalage alleen waar BAG een winkel of horeca ziet; `null` zonder BAG (de oude regel) | `ug` |
| `bands` | kans op verdiepingsbanden (galerij en hoogbouw altijd) | `bk`, stijl |
| `monument` | rijksmonument | `mon` |

`packProfile(p)` geeft een getal van 21 bits (soort 5, stijl 3, dak 3, gevel 4, dakkleur 4, etalage 1, monument 1), `unpackProfile` terug:
voor logs, audits en vergelijkingen tussen squads. Een `null` in een kans betekent: geen data, de generator houdt zijn oude regel.

**Voor de gevel- en dakdetails (#1353):** lees `chimney`, `dormer` en `stepped` (en `style`, `rhythm`) in plaats van eigen vaste kansen;
`models3d_buildings.js` doet dat al voor de schoorsteen, de dakkapellen en de trapgevel. **Voor de interieurs:** `kind`, `use` en `style`
zeggen wat er achter de gevel hoort (een jaren-30-woning, een portiekflat, een winkelpand met een woning erboven).

## Wat de generator ermee doet (`models3d_buildings.js`)

Alleen andere waarden in dezelfde generatoren, dezelfde materialen en dezelfde draw calls (`scripts/buildingtype_render_test.mjs`):

- **Gevel- en dakkleur** (`pickColors`): de tint van het profiel. De tinten zijn bestaande kleuren van de generator (`PALETTE_FAMILIES`,
  `HISTORIC_FACADE`, `INDUSTRIAL_WALLS`, de dakkleuren en `FLAT_ROOF_TONES`), dus er komen geen materialen bij; dat toetst
  `scripts/buildingprofile_test.mjs`. De luchtfotokleur geldt ook in een monumentgebied en op een loods. Een garage of schuur houdt zijn
  baksteen of hout. Een plat dak krijgt de toon van de luchtfoto (`flatRoofIndex`, ook voor het verre mesh).
- **Gevelritme** (`buildDetailGeometry`): `rhythm` per stijl, ook `systeembouw` (brede vakken, lage ramen).
- **Etalage**: alleen waar BAG een winkel of horeca ziet (geen etalage meer op een woonhuis in het centrum); een echte winkel uit
  `shopspots.js` en een verhaalgevel houden de hunne.
- **Dakvorm**: het gemeten dak (`rk`) gaat voor; zonder meting de dakvorm van het profiel (een galerijflat uit 1972 plat, een
  boerderij een schilddak), daarna de oude regel. Het verre mesh (`buildingLodStyle`) volgt dezelfde keuze.
- **Nokrichting**: `frameMapper(frame, prof.ridgeDir)` legt de nok zoals de 3D BAG hem meet, als de overspanning eronder te dragen is
  (tot 16 m); anders de lange zijde zoals altijd. Een rijtjeshuis krijgt zo de nok evenwijdig aan de straat in plaats van de diepte in.
- **Schoorsteen, dakkapel, trapgevel, verdiepingsbanden**: de kansen van het profiel.

## Bouwlagen en hoogte (3D BAG, AHN)

De hoogte komt uit de 3D BAG (zelf gemaakt uit de AHN): `hm` (nok boven maaiveld), en nu ook de **goot** uit de dakvlakken: de
oppervlak-gewogen mediaan van de onderranden van de hoofddakvlakken. `buildingheights.js heightOf` gebruikt die goot als wandhoogte en de
gemeten dakvorm (`rs`) in plaats van de schatting uit de mediane dakhoogte; de bouwlagen (`h`) volgen uit de goot (`levelsFor`) en het
BAG-aantal bouwlagen gaat voor waar het er is (`bagLevels`, v077-a-wasm). Een groot laag gebouw met een kleine hoge toren blijft plat op
de mediaan (`bigLowBulk`). Zonder dakvlakken: de oude keten (`b3_dak_type`, mediaan, OSM, standaard).

## De dakvorm uit de 3D BAG-dakvlakken

`scripts/world/fetch_3dbag_dak.py` leest per tegel de LoD 2.2-dakvlakken (`lod22_2d`: azimut, hellingshoek, laagste en hoogste punt en
oppervlak per vlak) en de pandtabel (`b3_h_maaiveld`, `b3_h_nok`, `b3_n_nok`), en schrijft per pand acht getallen (geen geometrie):

- vlakken steiler dan 12 graden zijn schuin; minder dan 30 % schuin is een **plat dak**;
- de hoofdas: het oppervlak-gewogen cirkelgemiddelde van 4 x azimut (zadel- en schilddaken zijn het daarover eens);
- de dakvlakken per kwadrant ten opzichte van die as: twee tegenover elkaar (elk meer dan 15 %) is een **zadeldak**, met ook de
  kopse kanten (elk meer dan 7 %, samen meer dan 18 %) een **schilddak**, een kant alleen een **lessenaarsdak**, en binnen het zadel
  steile (vanaf 55 graden) en vlakke (tot 40 graden) vlakken elk boven 20 % een **mansardedak**;
- de nokrichting staat haaks op de azimut van de hoofdvlakken (de azimut is de richting waar het vlak naar afloopt, gecontroleerd op
  400 dakvlakken van de binnenstad: 400 van de 400 binnen 15 graden van de helling van de vlakgeometrie).

Resultaat voor de provincie (3D BAG v20250903, 436 tegels, 19-12): **510.766 panden: plat 32,1 %, zadel 56,5 %, schild 6,3 %,
mansarde 0,4 %, lessenaar 4,6 %**; 454.941 daarvan koppelen aan een pand met hoogte. De ruwe tegels (5 tot 35 MB per tegel) zijn na het
uitlezen meteen weer weg; het hele ophalen duurde ca. 20 minuten.

## Dakkleur uit de luchtfoto

`scripts/world/fetch_dakkleur.mjs` vraagt de luchtfoto per vak van 500 m bij PDOK op (WMS, JPEG, 0,5 m per pixel; een eigen JPEG-lezer
`scripts/lib/jpeg_decode.mjs`, want PDOK levert alleen JPEG), normaliseert per kanaal (1e en 99e percentiel: de waas en de blauwe zweem
van de voorjaarsopname eraf, "zomerlicht"), neemt per voetafdruk de pixels die minstens 1 m van de rand liggen (een klein dak 0,5 m),
zonder diepe schaduw en schittering, en hun mediaan. Die kleur wordt een klasse (`scripts/world/dakkleur_lib.mjs classifyRoof`):

| `dk` | klasse | pannentint | plat dak | herkend aan |
|---|---|---|---|---|
| 1 | pannen-rood | `0x8a4a33` | - | rood (tint 0-40 of 340-360, verzadiging vanaf 0,18) |
| 2 | pannen-oranje | `0x8a3a28` | - | oranjerood, licht |
| 3 | pannen-bruin | `0x6b3a2a` | - | rood-bruin, donker |
| 4 | pannen-antraciet | `0x3e4449` | - | donker of middengrijs (de gesmoorde Groninger pan; blauwig van de lucht) |
| 5 | grijs | `0x464b52` | - | licht, onverzadigd |
| 6 | groen | `0x464b52` | - | groen (mos, sedum, geglazuurd) |
| 7 | blauw-geglazuurd | `0x3e4449` | - | blauw, licht |
| 8 | plat-donker | - | `0x5e5f63` | plat, donker bitumen |
| 9 | plat-grijs | - | `0x7e7a73` | plat, licht |
| 10 | grind | - | `0x7e7a73` | plat, warm en licht |
| 11 | zonnepanelen | `0x3e4449` | `0x5e5f63` | donker en sterk blauw |
| 12 | riet | `0x6b3a2a` | - | geelbruin, matig verzadigd |

Groen, blauw, zonnepanelen en riet worden als data bewaard maar op de dichtstbijzijnde bestaande tint getekend: geen nieuw materiaal
(een eigen riet- of groene pan is een latere keuze voor de beeldsquad; het profiel heeft de klasse al).

Gemeten (19-12): de 14 wijken van `scripts/world/gebouwtype_plekken.json`, 100 vakken, 15.568 daken (945 niet: half buiten een vak of te
weinig pixels). De hele provincie (19-12, 6.542 vakken, 81 minuten, ca. 1 GB beelden in de cache): **353.010 daken gemeten**, 21.374
niet (half buiten een vak of te weinig pixels).

## Gevelkleur en -materiaal

De gevel is op de luchtfoto niet te zien. Daarom: eerst OSM (`building:colour` op de dichtstbijzijnde gevelklasse, `building:material`
op zijn klasse), anders een gewogen keuze per stijl, gebruik en streek. De gewichten zijn een **schatting** (geen gemeten bron; de
rijen in de kleurplaat laten ze zien):

- historisch: rode, bruine, donkere en oranje baksteen, wit en creme pleister (de binnenstad meer pleister);
- vooroorlogs (jaren 30): rode, bruine, donkere (paarse klinker) en oranje baksteen;
- wederopbouw: rode, bruine en gele baksteen, creme, wat beton;
- systeembouw: beton (prefab grijs), bruine en gele baksteen;
- jaren 70: bruine en donkere baksteen, wat geel en beton;
- nieuwbouw: rode, donkere en gele baksteen, wit en creme pleister, wat beton;
- loods: metaal (golfplaat) en beton; schuur: hout (donker), rode en donkere baksteen; kantoortoren: glas en beton; kas: glas;
- streek: het Hogeland en het Westerkwartier roder, het oosten (Veenkolonien, Oldambt) meer oranje en geel, de binnenstad meer pleister;
- samenhang: een rij of blok uit hetzelfde jaar in dezelfde cel van 40 m heeft dezelfde baksteen en dezelfde pannen; kozijn en deur
  verschillen per pand (positieId);
- kozijnen: voor 1945 wit, Gronings groen en rood; wederopbouw wit en groen; jaren 70 bruin hout; nieuwbouw antraciet en wit.

De dakkleur zonder luchtfoto (de terugval) is per stijl wel **gemeten**: de verdeling van 9.400 schuine daken uit de 14 wijken
(Groningen heeft veel donkere, gesmoorde pannen, ook voor 1945: ca. de helft antraciet in elke periode). Alle tinten zitten in de
bestaande band van de wereld en gaan door dezelfde DS3-menging (`worldpalette.js dsWereld`, ADR 0040): geen verzadigder kleuren.

Kleurplaat per tijdperk en streek (voor de beeldcontrole later): `docs/gebouwen-realisme/kleurplaat.html`, te maken met
`node scripts/world/gebouwrealisme_kleurplaat.mjs` (met het rapport van de audit eronder als `data/cache/gebouwrealisme.json` er is).

## Bewijs: audit en tests (deterministisch, zonder beeld)

- `node scripts/buildingprofile_test.mjs` (42): afleiding, determinisme, positieId, etalage alleen bij winkel, OSM-kleur en -materiaal,
  luchtfoto gaat voor, samenhang in een rij, jaren-30 baksteen, schoorstenen, alleen bestaande tinten, pack/unpack, dakvlakken in de
  hoogteketen.
- `node scripts/dakkleur_test.mjs` (18): klassen, mediaan zonder rand en schittering, normalisatie, JPEG-lezer.
- `node scripts/buildingtype_render_test.mjs` (9): evenveel meshes met en zonder profielvelden (`rd`, `dk`, `colour`).
- `node scripts/world/gebouwrealisme_audit.mjs [--world=<map>] [--grootte] [--strict] [--json=pad]`: de testkaart (altijd) en per wijk
  de vergelijking met de bron.

Stand 19-12 op de bestaande wereld (`integratie-0.74`, gebouwd zonder dakvlakken en zonder luchtfoto; "na" is wat de wereldbouw met de
nieuwe bestanden zet, uitgerekend met dezelfde `heightOf`):

| wijk | panden | gebruik gelijk aan BAG (grootste verschil in aandeel) | tijdperk | wanden binnen gemeten hoogte | dakvorm nu / na (dak past niet) | dakkleur rood-bruin / donker / plat: foto, spel nu, na |
|---|---|---|---|---|---|---|
| Binnenstad | 2589 | 83 % (4,8 pp) | 100 % | 99,4 % | 65,8 / 85,3 % (14,7 %) | 15/30/55, 11/32/57, 14/20/66 |
| Helpman (jaren 30) | 1434 | 96,9 % (0,9 pp) | 100 % | 100 % | 81,8 / 89,6 % (10 %) | 7/27/66, 9/23/68, 6/21/73 |
| Noordwest-flatwijk | 2773 | 96,4 % (3,1 pp) | 100 % | 100 % | 76,9 / 78,5 % (21,1 %) | 3/50/48, 6/47/48, 2/31/67 |
| Zuid-flatwijk | 1603 | 97,9 % (1,1 pp) | 100 % | 100 % | 89,2 / 92,1 % (6,9 %) | 1/36/64, 7/27/66, 0/18/81 |
| Beijum | 777 | 97,1 % (2,6 pp) | 100 % | 100 % | 83,8 / 88,6 % (10,8 %) | 2/30/68, 4/25/72, 1/22/77 |
| Lewenborg | 224 | 100 % | 100 % | 100 % | 50,2 / 58,9 % (39,6 %) | 12/45/43, 9/42/49, 8/30/62 |
| Meerstad | 116 | 100 % | 100 % | 100 % | 59,8 / 72,9 % (27,1 %) | 19/46/35, 18/47/34, 12/30/59 |
| Zuidhorn | 1702 | 98,1 % (0,9 pp) | 100 % | 100 % | 54,9 / 63,2 % (35,6 %) | 5/61/35, 12/49/38, 3/31/67 |
| Winschoten | 1888 | 95,3 % (1,7 pp) | 100 % | 100 % | 64,1 / 72 % (27,6 %) | 13/36/51, 10/36/54, 7/15/78 |
| Veendam | 1536 | 95,9 % (1,0 pp) | 100 % | 100 % | 57,6 / 66,7 % (32,7 %) | 16/39/45, 11/42/47, 11/19/70 |
| Delfzijl | 2302 | 94,1 % (3,1 pp) | 100 % | 100 % | 56,9 / 65,2 % (33,3 %) | 6/40/55, 7/39/54, 3/16/81 |
| Appingedam | 1465 | 95,8 % (1,7 pp) | 100 % | 100 % | 65,2 / 75,9 % (22,9 %) | 14/45/41, 11/43/41, 11/29/61 |
| Warffum | 1442 | 98,1 % (1,1 pp) | 100 % | 100 % | 49,1 / 62,8 % (36 %) | 9/50/41, 10/47/42, 6/28/67 |

Lezen: het gebruik volgt BAG op 94-100 % van de panden (de binnenstad 83 %: winkelpanden met wonen erboven tellen in BAG soms als woon);
de stijl volgt het bouwjaar overal; de wanden passen in de gemeten hoogte. De dakvorm wordt met de dakvlakken 2 tot 14 procentpunt beter.
**De grootste resterende afwijking is "dak past niet"**: 7 tot 40 % van de panden met een schuin dak heeft een voetafdruk die geen
rechthoek vult (een L-vorm, een aanbouw), en de generator tekent dan plat (`rectangularFrame`, `pitchedFits`, 85 % vulling). Dat is de
volgende stap voor de dakgenerator (een zadeldak op het hoofdvolume en een plat dak op de aanbouw), niet voor de data. Daardoor stijgt na
de herbouw ook het aandeel plat in de dakkleur (het spel tekent die panden plat, de luchtfoto ziet pannen).

De testkaart (200 panden met bekende BAG-gegevens, buiten de binnenstad): gebruik 100 %, stijl 100 %, wanden 100 %, etalage alleen op de
20 winkelpanden, jaren 30 vooroorlogse baksteen, voor 1900 historisch, industrie loodsen, alleen bestaande tinten, elk pand een eigen
positieId.

## Budgetten (gemeten 19-12, node)

- **Draw calls en materialen**: geen extra per pand; alle tinten bestaan al (test). Het aantal shaderprogramma's blijft gelijk.
- **Bouwtijd**: buildBuilding + profiel voor 200 panden 12 ms (61 us per pand, met het eerste laden); het profiel alleen ca. 10 us per pand
  (600 panden 6 ms). 600 gebouwmeshes: 377 ms zonder en 205 ms met profielvelden (ruis van de JIT; niet trager).
- **Tegelgrootte** (`--grootte` op de 3036 tegels van de bestaande wereld, met `rd` op 262.229 panden en `dk` op alle 439.359 panden als
  bovengrens): **67,6 MB naar 68,3 MB (+0,9 %)**, grootste tegel 336 kB naar 339 kB; decodeertijd van alle tegels in node 3,77 s naar
  3,89 s (+3 %). Geen verruiming van een grenswaarde nodig; de webversie groeit niet in het eerste-startpakket (alleen de streamende
  tegels worden iets groter). De ruimte die de eigenaar gaf (+30 tot +50 %) is dus niet gebruikt.
- **Repo**: `data/world/3dbag_dak.json.gz` 3,75 MB; `data/world/dakkleur.json.gz` 4,05 MB voor de hele provincie (353.010 daken, zeven
  getallen per dak).

## Samen spelen

Elke speler ziet hetzelfde pand: het profiel hangt alleen af van de tegelrij en de plek (positieId), niet van de volgorde van laden, en
er wordt niets gestuurd. Host en gast lezen dezelfde tegels. Geen spelstaat, geen opslag, geen netwerk (`scripts/coop_coverage.json`,
regel `buildingprofile`).

## Saves en id's

Het profiel krijgt zijn sleutel uit `positieid.js` (soort `building`), dus een nieuwe wereldbouw met een andere volgorde geeft hetzelfde
profiel. Er wordt geen profiel of id opgeslagen; een save hoeft niet te migreren. Wie later per pand iets wil bewaren (een eigen kleur,
een bezit) gebruikt dezelfde positieId en `migreerId` voor oude volgorde-id's.

## Voor de coordinator: wat er nog moet draaien

1. **De wereld opnieuw bouwen** (niet door de agent): de tegels krijgen dan `rk` uit de dakvlakken, de echte goot, `rd`, `dk`, `her`,
   `colour`, `rcolour` en `mat`. Lokaal `cd desktop && GDE_BAKE_AO=1 npm run stage` (de provincie, ca. 15 minuten lokaal; in Actions
   `world-build.yml`, de stap `npm run stage` 43 tot 55 minuten). Daarna, zoals bij elke wereldbouw met andere gebouwen, de wereldchecks
   (`gaten_gebouwen_audit`, `building_on_road_audit`, `prop_conflict_audit --strict`) en `vaarnet.mjs --fixes` (10 tot 15 minuten).
2. **De audit op de nieuwe wereld**: `GAME_WORLD=<map> node scripts/world/gebouwrealisme_audit.mjs --grootte --json=data/cache/gebouwrealisme.json`
   (ca. 2 minuten; met `--grootte` ca. 4 minuten), dan `node scripts/world/gebouwrealisme_kleurplaat.mjs`. Verwacht: dakvorm "nu" gelijk
   aan "na" in de tabel hierboven; dakkleur "spel nu" gelijk aan "na".
3. **De dakkleur van de hele provincie** staat al in `data/world/dakkleur.json.gz` (19-12, 353.010 daken). Opnieuw (alleen bij een
   nieuwe luchtfoto of andere voetafdrukken): `GAME_WORLD=<map> node scripts/world/fetch_dakkleur.mjs --province` (6.542 vakken, ca. 80 minuten, ca. 1 GB beelden in
   `data/cache/luchtfoto`; hervat vanzelf uit de cache, `--offline` rekent alleen uit de cache).
4. **De dakvlakken verversen** (alleen bij een nieuwe 3D BAG-versie): `python scripts/world/fetch_3dbag_dak.py --province
   [--province-src <data/cache/province/province.json.gz>]` (436 tegels, ca. 20 minuten, per tegel 5 tot 35 MB even op schijf).
5. **Beeld** (nog niet bekeken): de kleurplaat en het spel op de wijken van de audit; Electron is voor deze squad niet gebruikt.

## Beperkingen en open punten

- Gevelkleuren zijn niet gemeten (geen open bron die gevels laat zien); de gewichten zijn een schatting per tijdperk en streek.
- De luchtfoto is een voorjaarsopname en geen ware orthofoto: hoge panden hellen over, schaduwen vallen op daken. De mediaan en de
  marge van 1 m dempen dat; de klassen zijn bedoeld voor het aandeel per buurt, niet voor elk pand. Een pand dat over een vakgrens
  valt wordt niet gemeten (ca. 6 %).
- Riet, groen en blauw geglazuurd worden op een bestaande tint getekend (geen nieuw materiaal).
- L-vormige en samengestelde panden krijgen nog een plat dak (zie de audit). Dat is werk voor de dakgenerator.
- Molens hebben in de tegels geen eigen soort (`windmill` komt niet voor); het profiel kent de soort, de generator niet.
- De 3D BAG-koppeling in de provincie gaat op de plek (midden in de voetafdruk, oppervlak binnen 25 %), niet op het BAG-id.
