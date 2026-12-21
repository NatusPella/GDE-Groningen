# Perf-meting 20-12: haperingen (v077-p-hitches)

Doel (eigenaar, 19-12): als 30 fps niet haalbaar is, dan geen freezes (geen beeld > 100 ms) en geen dips onder 20 fps.
Meting: `node scripts/perf/norm30.mjs --regelaar --profielen=referentie --zonder-popin` (stand vlot, CPU 1,5x gethrottled, 1 run per route,
uitvoer van integratie-0.75 met de wereld van die worktree).

## Eerlijk over de meting

- De machine was **niet stil**: een Electron van een andere agent draaide mee (CPU 20 tot 90% voor de run). `--stil=20` gaf na 20 minuten
  op; daarna is zonder `--stil` gemeten. De absolute cijfers (p50 100 tot 230 ms) liggen dus slechter dan in de ronde van 20-12 (p50 83 tot 100).
  Voor en na zijn onder dezelfde omstandigheden gemeten (zelfde dag, zelfde machine), maar het zijn enkele runs: lees verschillen onder
  ca. 20% niet als effect. Aantal frames per route verschilt (de route loopt 45 s).
- Geen pop-in-meting (`--zonder-popin`), geen zwak profiel. Niets gezien in beeld: wat de speler ziet is "nog niet bekeken".
- De hapering-log houdt 40 vermeldingen per route; de bronlijsten hieronder zijn dus steekproeven.

## Voor en na (referentieprofiel)

p50 / p99 / p99.9 / max (ms), frames > 50 ms en > 100 ms, renders per beeld, laatste regelaarniveau.

| route | voor (basis 51ca553f6) | na (8cc9f42f3) |
|---|---|---|
| ring | 133 / 1067 / 1517 / 1517, 251 / 165, 15,4 renders, niveau 17 | 100 / 383 / 917 / 917, 334 / 168, 3,1 renders, niveau 12 |
| a7 | 133 / 1617 / 2533 / 2533, 232 / 156, 15,4 renders, niveau 18 | 183 / 1033 / 5600 / 5600, 249 / 189, 2,9 renders, niveau 12 |
| foot (info) | 150 / 850 / 1067 / 1067, 225 / 170, 15,5 renders, niveau 17 | 100 / 283 / 517 / 517, 421 / 147, 3,4 renders, niveau 18 |
| spoor | 133 / 917 / 1217 / 1217, 249 / 181, 15,3 renders, niveau 18 | 233 / 1217 / 1250 / 1250, 149 / 142, 3,1 renders, niveau 12 |

Gemiddelde ms per beeld van het systeem "streaming" (framebudget, ring): 73 voor, 34 na.

De norm (geen beeld > 100 ms, geen dip < 20 fps) is **niet gehaald**: op alle routes blijven 140 tot 190 beelden boven 100 ms. Dat is nu geen
reeks losse haperingen meer maar een te zware gewone beeldtijd (hoofdthread 100 tot 270 ms per beeld op deze belaste machine). De uitschieters
van de ring en foot zijn wel sterk teruggebracht; a7 en spoor lopen op deze machine nog uit door de punten onder "Niet gehaald".

## Wat is gefixt

1. **Straatmeubilair, de grootste hapering** (`3d:roads:meubilair`, 83 haperingen tot 475 ms). De oorzaak zat niet in de tegelbouw maar in
   `updateRoadSigns3D`: de plaatsing van alle verkeersborden van de hele kaart (`roadSignsForMap`) draaide synchroon en kostte 400 tot 800 ms
   (een keer 1,1 s) elke keer dat een gestreamde tegel de kruispunten veranderde. Nu is het een generator
   (`roadSignsForMapSteps`, `junctionIndexSteps`, `yieldArmsSteps`) die per beeld 2 ms krijgt (`signs3d.js`). De uitvoer is gelijk (de
   synchrone `roadSignsForMap` draait dezelfde generator uit; `roadsigns_placement_test` 22/22). Na de fix staat meubilair niet meer in de
   topbronnen van ring en foot (voor: 19 tot 21 haperingen, samen 9,7 tot 11,5 s).
2. Meubilairtegel: de plaatsnaamborden (`placeSignItemsSteps`) en de wegenlus slicen nu op tijd (2 ms) in plaats van per 6 wegen; ook de
   vangraillus yieldt. Een stap van 100 tot 166 ms (stapnummer 21 tot 33 in de log) is zo verdeeld. Herbouw van de instances na een klaar
   geworden tegel hoogstens elke 150 ms (geen nieuwe pop-in: de tegel zelf komt even snel klaar, alleen de tekenlijst volgt tot 150 ms later).
3. Voetgangersplanning: `findWalkPath` (via `walkPathHook`) bouwt een bestaande routegraaf niet meer in een beeld opnieuw (~350 ms);
   `updateRouting` doet dat per portie. Missies en heist roepen de oude, strikte variant aan.
4. Renders per beeld: 15,4 naar 3,1 (zie hieronder).

## Renders per beeld (stap 3)

De 14,6 renders bestonden voor ongeveer twaalf uit de bloom-pass (`UnrealBloomPass`: helderheidsfilter plus vijf mips met twee blurpassen
plus samenstelling) van de stand "hoog". De regelaar heeft nu als **eerste noodtrede** (stap 15, `bloom`, alleen bij EMA > 40 ms of staart
> 50 ms) bloom uit: `postfx.setBloom(false)` zet de pass uit en de `uBloomOn`-uniform van de graadpass op 0, zonder herbouw van de
nabewerking. Kijk- en LOD-afstanden blijven ongemoeid. Bij een gewone, niet overbelaste machine blijft bloom aan. In de meting kwam de regelaar
daardoor op 3,1 renders per beeld; de GPU-winst zelf is niet apart gemeten (de machine was niet stil).
Niet gedaan: schaduwcascades, minimap en reflecties adaptief maken (geen aparte meting van hun aandeel; zie "Niet gehaald").

## Regelaar (stap 4)

`qualitygovernor_test` blijft groen. De regelaar bereikte in elke run zijn laatste stap binnen de eerste seconden (niveau 12 tot 18, met
3 stappen tegelijk bij nood). Losse haperingen (een beeld tussen twee snelle beelden) tellen bewust niet mee in de staart
(`min(beeld, vorig beeld)`), omdat kwaliteit verlagen daar niet helpt; dat blijft zo. De tail < 50 ms is daarom alleen te halen door de
haperingsbronnen zelf weg te nemen (zie boven), niet door de regelaar.

## Niet gehaald, volgende kandidaten (uit de hapering-log van de na-run)

- `3d:vehicles` (10 tot 16 haperingen per route, 60 tot 460 ms per hapering) is nu de grootste bron, gevolgd door `3d:roads:reliëf`
  (`ReliefPatches.sync`, 100 tot 250 ms) en `3d:peds` (50 tot 100 ms).
- `tegelwerk add:x,y` van de tilestore: een enkel stuk van 25 tot 760 ms (a7: `tegelwerk add:1,0` 760 ms in een beeld).
- `gras: splitsing` telt cumulatief tot 5,9 s (51.969 knopen), verspreid over beelden in porties van 800 knopen (de vermelding is het totaal,
  geen enkel beeld); de a7-run had een los beeld van 5,6 s dat niet in de 40 vermeldingen van de log staat: oorzaak onbekend.
- `populate-pre` en `grassync` kwamen in deze runs niet als hapering boven (populate-pre 3 tot 55 ms in de top van enkele beelden); ze zijn
  niet aangeraakt.
- De gewone beeldtijd (hoofdthread 100 tot 270 ms per beeld in de na-run) is de kern: 982.000 driehoeken en de GPU (44 ms) liggen buiten
  dit werk. Een schone meting op een stille machine blijft nodig (`--stil=20`).

## Ronde 2 (v077-p-hitches2)

Zelfde meting (`norm30.mjs --regelaar --profielen=referentie --zonder-popin`, 1 run per route, stand vlot, CPU 1,5x), nu op een stillere machine
dan in ronde 1 (geen andere Electron; p50 66 tot 83 ms in plaats van 100 tot 230), de wereld van `game/world` met alleen de JS opnieuw gestaged.
"Basis" is commit 3fcaa86d3 zonder wijzigingen, "na" de laatste commit van deze ronde. Lees verschillen onder ca. 20% niet als effect (een run per route).

| route | basis: p50 / p99 / max (ms), > 50 / > 100 ms | na: p50 / p99 / max (ms), > 50 / > 100 ms |
|---|---|---|
| foot (info) | 100 / 350 / 683, 378 / 162 | 66,7 / 166,7 / 266,7, 468 / 57 (tussenrun zonder animeerbudget: 35) |
| ring | 66,7 / 200 / 350, 448 / 97 | 50,1 / 150 / 1300 (één render-uitschieter), 381 / 38 (tussenrun: 49) |
| a7 | 83,2 / 349,9 / 1300, 501 / 178 | 66,6 / 166,7 / 883, 536 / 106 (tussenrun: 139) |
| spoor | 83,4 / 733 / 1367, 382 / 151 | 66,8 / 650 / 1550, 395 / 97 (tussenrun: 103) |

De norm (geen beeld > 100 ms) is **niet gehaald**, maar de bouwhaperingen zijn weg: op foot en ring blijven alleen losse uitschieters over, op a7 en spoor
zijn de resterende grote beelden bijna allemaal een stilstaande renderaanroep (zie "Niet gehaald").

### Wat is gedaan

De hapering-log kreeg meer namen (`slowNote` in `scene3d.js`, `tegelstap <fase>` en `tegellistener` in `tileworld.js`, `voertuigmodel` en `fiets` in
`models3d_vehicles.js`), want de eerste ronde noemde alleen het segment (`3d:vehicles`). Daaruit kwam:

1. **`3d:vehicles` (60 tot 460 ms): de LOD-keten van een nieuw model.** Elke fiets (en elk ander model dat `makeLodObject` krijgt) bouwde bij de eerste
   keer van een variant (stijl, mand, tassen, staat: de sleutel is hoekpuntentelling plus maten) zijn LOD-keten (vertexclustering, `lodsimplify.js`)
   in één beeld: 130 tot 245 ms per nieuwe variant ("fiets geo 3 wielen 1 rijder 17 lod 197"). De rijder zelf kost 17 ms, de geometrie 3 ms.
   Nu is de keten een generator (`simplifyClusteredSteps`, `buildLodChainSteps`, `buildLodChainGroupsSteps`, `simplifyToTargetSteps`,
   `makeLodGeometriesSteps`; een yield elke 512 hoekpunten of driehoeken en bij elke stap van de keten) en `stepLodChains` (`lodkit3d.js`, uit
   `updateLodObjects`) geeft hem 2 ms per beeld (3 ms bij meer dan 4 wachtende). Tot de keten klaar is staat het model op niveau 0 (zijn eigen
   geometrie, zoals het dichtbij toch al staat); daarna komen de lichtere niveaus erbij op dezelfde plek (de entry wordt ter plekke gevuld).
   Kijk- en LOD-afstanden zijn niet veranderd. Alleen in het spel (`init3D` zet `setLodChainsLazy`; `?perfoff=lodketenplakken` zet het uit);
   tests en scripts bouwen synchroon en de uitkomst is gelijk (`lod_audit_test`: nieuwe controle op de plakken en op gelijke niveaus).
   Effect: de fietsbouw van 130 tot 245 ms (13 keer op foot) is uit de log; foot ging van 162 naar 35 tot 57 beelden > 100 ms, max 683 naar 267.
2. **`3d:roads:reliëf` (100 tot 250 ms): `ReliefPatches.sync`** bouwde een heel patroon (`reliefPatchArrays`, een raster van 1 km) in één beeld. Nu
   `reliefPatchSteps` (generator, een yield per rij) en `sync` werkt er 2 ms per beeld aan; het oude patroon blijft staan tot het nieuwe klaar is
   (geen gat in de grond). `terrainprofiel_test` toetst dat de plakken hetzelfde patroon geven. Niet apart gemeten: reliëf kwam in de basisrun van deze ronde ook niet boven (de 100 tot 250 ms komt uit ronde 1).
3. **`3d:peds` (50 tot 100 ms):** het bouwen zat al in een budget (3 tot 40 ms per mens, de eerste altijd); wat overbleef was de animatielus van een
   crowd (75 tot 106 ms in één beeld op CPU 1,5x). Verre wandelaars (tier > 1) krijgen nu samen 8 ms per beeld (`PED_ANIM_BUDGET_MS`); is het op,
   dan wacht hij een beurt (hoogstens twee keer achter elkaar, zijn looptijd loopt door in `animAcc`, dichtbij animeert iedereen altijd).
4. **`tegelwerk add` (tot 760 ms):** de log noemt nu de fase (`tegelstap rijen|profielen|droogmaken|water|gebouwtoets|listeners|groen`) en de listener
   die lang duurde. In de runs van deze ronde kwam geen stap boven ca. 90 ms uit (`tegelstap groen` 32 tot 92 ms, `tegellistener 1` 21 tot 87 ms); de
   uitschieter van 485 ms (`add:6,2`) in de basisrun is niet meer gezien. Niets gewijzigd aan de tegelbouw zelf: nog niet bekeken of het aan het
   reliëf lag (dat nu per beeld 2 ms krijgt) of aan de meting.
5. **`populate-pre` (428 ms) en `grassync`:** `populate-pre` kwam in een run op a7 weer boven (421 ms, geen noot erbij: het is het segment sinds de
   vorige mark, dus meestal wat daarvoor liep). `gras: splitsing` is al per portie van 800 knopen; de vermelding is het cumulatieve totaal (3,7 tot 8,4 s
   in een run), geen enkel beeld.

### Niet gehaald

- **Stilstaande renderaanroep, de 5,6-s-uitschieter.** Op a7 en spoor (soms ring) staan 8 tot 13 beelden van 600 tot 1600 ms waarin `3d:render:hoofdpas+post`
  500 tot 1600 ms is en de hoofdthread verder niets doet (cpu 40 tot 70 ms voor de rest, geen nieuw shaderprogramma, geen tegelwerk in de log). Het is
  dezelfde soort als het losse beeld van 5,6 s van ronde 1 (toen buiten de 40 vermeldingen van de log). Niet aan de GPU-timerquery van de meting:
  met `PERF_NOGPU=1` bleven ze (spoor 12 stuks). Het zijn blokkades in GL (uploadwachtrij, `bufferData`, texturen of de GPU-wachtrij) bij snelle ritten
  door nieuw gebied; de oorzaak is niet gevonden, wel uitgesloten: shaders, de timerquery, tegelbouw, voertuigen. Volgende stap: per aanroep van
  `texImage2D`/`bufferData` in `hoofdpas` de tijd en de grootte loggen (PERF_DIAG), en kijken of de uploads (`stepTextureWarm`, batches) in een beeld
  samenvallen.
- **Voertuigbouw blijft 25 tot 60 ms per nieuwe auto** (romp, per kleur; ook 281 ms voor een motorfiets) en 20 tot 35 ms per bestuurder: geometrie wordt per
  kleur gecachet (`cached(...)`) en is niet in plakken te bouwen zonder de bouwers zelf om te zetten naar generators. Voorbouwen buiten het beeld (zoals `parkedPre`) staat al voor geparkeerde auto's.
- **`hud` (165 tot 626 ms in een enkel beeld op a7)** en `mapfollow` (178 ms op foot) zijn niet aangeraakt; `interieur: figuur bouwen` (tot 164 ms op foot in de basisrun)
  idem.
- Geen pop-in-meting en geen zwak profiel gedraaid; wat de speler ziet is nog niet bekeken. De runs zijn enkele metingen, geen herhaling.

## Ronde 3: render-stall (v077-p-render-stall)

Meting als ronde 2 (`norm30.mjs --regelaar --profielen=referentie --zonder-popin`, een run per route, `--config` met alleen a7 of spoor; verse JS met de wereld van `game/world`).
Machine drukker dan in ronde 2 (p50 84 tot 117 ms); een run per route, lees kleine verschillen niet als effect.

**De stilstaande hoofdpas is niet teruggekomen.** Nieuw in `scene3d.js`: een beeld waarin `postfx.render()` 120 ms of meer duurt, schrijft
`hoofdpas geo+N tex+N prog+N schaduw=0|1 calls tri geoTot texTot q` in de hapering-log (nieuwe geometrieen, texturen en programma's in dat beeld,
of de schaduwpas liep). In vier runs (a7 twee keer, spoor twee keer) kwam er één hoofdpas-vermelding boven de drempel: 127 ms met geo+6, tex+1,
prog+0, schaduwpas uit, wachtrij leeg. Dus geen bewijs voor shaders of een schaduwreallocatie; de uitschieters van 600 tot 1600 ms zijn niet
gereproduceerd en de oorzaak blijft **niet bewezen**. Wel is de tool er: bij de volgende run met de stall staat de samenhang in de log.

**Wat de runs wel lieten zien: een veel grotere stilstand, niet in GL maar in `3d:roads:meubilair`.** In a7 en spoor stonden 2 tot 3 beelden van 2,3 tot
3,1 s ("straatmeubilair: borden 2259 ms") direct nadat de bordenplaatsing klaar was. Oorzaak: `mergeSigns` (`mapillarysigns.js`) deed per echt bord
(14.338) een `planned.some(...)` over alle 16.861 beoogde borden (kwadratisch, in één beeld). Nu een raster van r m (alleen de buurcellen), zelfde
uitkomst (`mapillary_borden_test` 53/53, `mapillary_modules_test` 15/15). `signs3d.js` noteert het samenvoegen nu als `borden: samenvoegen`.

| route | voor: p50 / p99 / max (ms), > 100 ms | na: p50 / p99 / max (ms), > 100 ms |
|---|---|---|
| a7 | 99,9 / 266,7 / 3117, 192 | 83,5 / 283,2 / 567, 216 |
| spoor | 116,6 / 333,3 / 3000, 186 | 116,6 / 250,0 / 383, 202 |

Max gaat van 3 s naar 0,4 tot 0,6 s; het aantal beelden > 100 ms blijft hoog (de machine staat op p50 84 tot 117 ms; de norm is niet gehaald). Samenvoegen kost nog 87 ms in
één beeld (nog niet in plakken). Overige uitschieters nu: `3d:vehicles` 105 tot 150 ms, `systems` 155 tot 190 ms, `populate-pre` 412 ms, `traffic` 149 ms. Niet in beeld bekeken.

## Ronde 5: render-stall opnieuw gemeten (agent a228ffe, branch worktree-agent-a228ffe67b69bc3f8)

Meting: `norm30.mjs --regelaar --profielen=referentie --zonder-popin`, PERF_DIAG=1, een route per run (a7 of spoor), JS op basis fd4d648be gestaged met de wereld van `game/world`. Zes runs op een stille machine (geen andere Electron, GPU 1,5 van 12 GB in gebruik), vier runs met een tweede Electron tegelijk (norm30 van de andere route, eigen slot en profiel; dat is de situatie als meerdere agents samen meten).

**Nieuw in de log:** `postfx3d.js` meet per pass (scène, bloom, grade) de tijd van het laatste beeld (`postfx.passMs`); de hoofdpas-vermelding in `scene3d.js` (>= 120 ms) toont nu `passen=scene/bloom/grade` in plaats van de nuttelooze `calls=1 tri=1` (renderer.info staat na de laatste pass op de laatste quad).

| runs | route | p50 / max (ms) | beelden >= 500 ms | hoofdpas max (ms) |
|---|---|---|---|---|
| stil (6) | a7 x3, spoor x3 | 83 tot 108 / 283 tot 450 | 0 | 31 tot 129 |
| tweede Electron tegelijk (4) | a7 x3, spoor x2 | 100 tot 133 / 317 tot 617 | 3 (in één a7-run, geen hoofdpas) | tot 316 |

**Uitkomst, eerlijk: de oorzaak van de 300 tot 1400 ms-hoofdpas is niet bewezen.** Op de stille machine kwam de stall in zes runs niet terug (max 283 tot 450 ms, geen beeld >= 500 ms, hoofdpas hoogstens 129 ms). Wat wel vaststaat:
- Het is geen shader, geen bloom en geen grade: in de enige hoofdpas-vermelding boven 300 ms (316 ms, geo+8 tex+3 prog+0, schaduwpas uit) staat `passen=315/1/0`: de hele tijd zit in de scènepass (de tekenaanroepen, de opwaartse uploads van de nieuwe geometrie en texturen en het wachten van de GL-wachtrij), bloom en grade kosten 1 en 0 ms.
- De stall hangt aan belasting van de machine, niet aan de route: met een tweede Electron ernaast stijgt de hoofdpas van ca. 30 ms naar 240 tot 316 ms in beelden met slechts geo+2 tot +8, tex+0 tot +3 (vorige ronde: 127 ms bij geo+6). De 600 tot 1600 ms van ronde 2 kwamen op een drukke machine (veel agents tegelijk), dus het patroon past bij GPU- of driverwachtrij onder gedeelde belasting (de frame-in-vlucht-limiet van de GPU-proces laat de hoofdthread in de eerste grote GL-aanroep wachten), niet bij een eigen bug. Dat is een hypothese: geen A/B met een schakelaar die haar bevestigt of weerlegt, omdat de stall op de stille machine niet te maken is.
- Er is dus geen code gewijzigd die de stall zou moeten oplossen; een gok (voorwarmen, compileAsync) zou niet meetbaar zijn. Dat shaders niet de oorzaak zijn, was al uitgesloten (prog+0).
- Overige uitschieters in deze runs (niet in de hoofdpas): `pre:mapview` 333 tot 418 ms, `3d:vehicles` 188 tot 237 ms (voertuigbouw), `systems` 180 ms, `3d:render:pre` 165 ms, `3d:render` 144 tot 167 ms buiten de hoofdpas-segmenten, `traffic` 123 ms. Die zijn voor de norm (geen beeld > 100 ms) belangrijker dan de hoofdpas, die op een stille machine geen vastloper is. Op een stille machine is p50 al 83 tot 108 ms (cpu 80 tot 95 ms per beeld bij 1,5x throttle): de norm wordt daar al door het gewone CPU-werk per beeld gemist, niet door een stall.

**Volgende stap voor wie de stall wel ziet:** draai met `PERF_DIAG=1`; de vermelding `hoofdpas ... passen=a/b/c` zegt of het de scènepass is. Is dat zo, log dan per `texImage2D`/`bufferData` de grootte (nog niet gedaan) en toets of de GPU-timerquery (`gpu` in de reeks) in dat beeld hoog is: hoog = GPU-wachtrij onder belasting, laag = upload of driver.

## Ronde 6: uitschieters buiten de hoofdpas (agent aa638fd, branch worktree-agent-aa638fd7856c5914b)

Meting: `norm30.mjs --regelaar --profielen=referentie --zonder-popin`, PERF_DIAG=1 en `PERF_HITCH_MS=100` (alle beelden vanaf 100 ms in `hitchAll`, nu met de notities van de laatste 1,5 s erbij), stand vlot, CPU 1,5x, een Electron tegelijk, alleen JS opnieuw gestaged met de wereld van `game/world`. "Basis" is 59fbb8c93, "na" de laatste commit van deze ronde. Gemiddelde van twee runs per route. De ruis: dezelfde basiscode twee keer gemeten gaf avg 104 en 105 ms (a7), 118 en 124 ms (spoor), beelden > 100 ms 235 en 228 (a7), 213 en 223 (spoor): lees verschillen onder ca. 5% (avg) en ca. 10 beelden (> 100 ms) niet als effect.

| route | basis: avg / p50 / p99 / max (ms), > 100 ms | na: avg / p50 / p99 / max (ms), > 100 ms |
|---|---|---|
| a7 | 104 / 100 / 242 / 375, 235 | 93 / 83 / 208 / 350, 202 |
| spoor | 118 / 117 / 283 / 400, 213 | 111 / 100 / 225 / 333, 193 |
| ring | 80 / 67 / 192 / 258, 103 | 76 / 67 / 158 / 258, 68 |

De norm (geen beeld > 100 ms) is **niet gehaald**: op a7 en spoor ligt p50 nog op 83 tot 100 ms, dat is gewoon CPU-werk per beeld (zie ronde 5). Wel zijn de uitschieters kleiner: maximum per segment in de beelden >= 100 ms (top 6 per beeld; basis 4 runs, na 6 runs): `3d:vehicles` 217 naar 141, `systems` 159 naar 72, `traffic` 205 naar 91 ms; de som van `3d:vehicles` in die beelden gaat op a7 van 8133 naar 3467 ms, op spoor van 7627 naar 4151, op ring van 5529 naar 2477. Het aantal beelden tussen 50 en 100 ms is juist iets gestegen (a7 529 naar 582): wat boven 100 ms uitkwam, zit nu er net onder.

### Wat is gedaan (en wat de log liet zien)

1. **`3d:vehicles`: de geometriecache van voertuigen liep elke rit vol.** De hapering-log kreeg een regel per gedeelde geometrie die >= 8 ms kost om te bouwen (`geocache <sleutel> <grootte>/<verdringingen>`): de cache (180 plekken, LRU) stond vol en verdrong 500 tot 800 keer per rit van 45 s (catalogusmodellen, hun interieur en onderdelen, per lak). Nu 520 plekken (`models3d_vehicles.js`; een romp is ca. 260 KB, een interieur 90 KB, de rest klein); verdringingen per rit 160 tot 280.
2. **Bestuurder en rijder: een eigen geometrie per voertuig-id.** Het profiel (cpuprofile van de a7-route, `scripts/perf/callees.mjs`): `buildModularPerson` 1978 ms in 15 s, daarvan `geometryFor` 1943 ms; de rijder van een fiets, scooter of motor 265 ms van de 905 ms voertuigbouw. Het zaad was `id * 3,7 + 1` of `id * 5,3 + 11`, dus nooit een treffer. Nu `lookseed.js`: 16 varianten voor bestuurders en 6 voor rijders (`id` modulo het aantal); de mens die uitstapt (`pedestrians.js`) gebruikt hetzelfde zaad, dus hij blijft dezelfde als die zat. De persoonsgeometriecache (`modularpeople.js`) ging van 120 naar 400 plekken, anders verdrongen de voetgangers de varianten. Effect: `voertuigmodel scooter|bike|motor ... romp 26 tot 29 ms` en `fiets ... rijder 17 ms` zijn uit de log; `voertuig bouwen` in de beelden >= 100 ms ging op a7 en spoor van ca. 3400 naar ca. 650 ms in de som. Prijs: bestuurders en fietsers zien er minder gevarieerd uit (16 en 6 varianten); niet in beeld bekeken.
3. **`3d:peds` wijkt voor een zwaar voertuigenblok** (`scene3d.js`): kostte het voertuigenblok al 40 ms of meer, dan bouwt het mensenblok in dat beeld geen verre voetganger (hoogstens 3 beelden achter elkaar, nabije mensen en een instant-opbouw gaan voor). Het maximum van `3d:peds` ging van 199 naar 190 ms: geen aantoonbaar effect, en de som van `3d:peds` is niet gedaald (a7 7748 naar 8293, spoor 8027 naar 8736: binnen de ruis of iets erger); de voetgangersbouw is nu de grootste post (`voetganger bouwen` ca. 25 ms, 10 s in de som van de beelden >= 100 ms op a7) en is niet aangepakt.
4. **`systems` (180 ms): `activiteit beppe`.** Niet de tuin (die was al in plakken) maar het zoeken van de grensovergang naar Friesland (`westernFrieslandCrossing`, over alle wegrijen, 150 ms in één beeld). Nu een generator (`beppe_garden.js`, 3 ms per beeld); de kaartmarker van Beppe komt dus enkele seconden later in het spel (de test wacht erop). Extra `lap`-regels in het systemenblok (`main.js`, drempel 15 ms) laten zien dat dit het enige stuk was: de rest blijft onder 25 ms. Maximum `systems` 159 naar 72 ms.
5. **`traffic` (123 tot 205 ms).** De notities per auto-stap (`verkeer: ai ... gevelbotsing ... <model>`, `verkeer: weg volgen ... pad ...`, `verkeer: wegennet bijwerken (<reden>)`) wezen één oorzaak aan: `roadGraph` (traffic.js) deed een volledige herbouw van het wegennet in de stap van één auto (80 tot 115 ms, op de ring ca. 17 keer per rit). Die gaat nu in stappen (`rebuildSteps`, een yield per 16 wegen, hetzelfde meetpunt als de wijzigingslijst; tot hij klaar is blijft de oude graaf in gebruik; zonder levend meetpunt of zonder oude graaf in één keer). Test: `roadindex_test` (nieuw blok). Maximum `traffic` 205 naar 91 ms. In de laatste meetrun zijn de resterende stappen 15 tot 22 ms.
6. **`3d:render:pre` (165 ms): een formaatwijziging.** Niet de schaduwkeuze maar `applyRenderSize`: de resolutieschaal van de regelaar (`schaal 0,85 (buffer en postfx)`, 70 tot 128 ms: `setDrawingBufferSize` plus het opnieuw maken van alle postfx-rendertargets). Nu met een eigen regel in de log. **Niet opgelost**: hij is niet in stukken te knippen; een oplossing is minder en grotere stappen van de regelaar of de rendertargets op de grootste schaal laten staan en met een viewport tekenen (grotere ingreep).
7. **`pre:mapview` (333 tot 418 ms): niet gezien.** In 14 runs (a7, spoor, ring, foot) is het maximum van `pre:mapview` 13 ms; de uitschieter uit ronde 5 kwam niet terug en er is niets gewijzigd. Vermoeden (niet bewezen): `updateRouting` met een eerste synchrone bouw van de routegraaf (`ensureGraph(map, Infinity)` zonder bestaande graaf) of een `computeRoute` na een afwijking van de route.
8. **Instrumentatie** voor de volgende ronde: `hitchAll` bevat nu `recent` (`scripts/perf/routes.js`); `hitchlog`-notities voor `geocache`, `verkeer: ...`, `schaal` en de `lap`-regels; `scripts/perf` heeft geen nieuwe schakelaars.

### Niet gehaald en volgende stap

- **De norm.** p50 blijft 67 (ring) tot 100 ms (a7, spoor); 193 tot 202 beelden > 100 ms op a7 en spoor. De grootste posten in die beelden zijn nu `3d:peds` (ca. 8,5 s in de som per run, `voetganger bouwen` 25 ms, `geometryFor` van modulaire mensen) en `geparkeerde laag` (proto-bouw van een geparkeerde auto 20 tot 60 ms, ca. 7 s).
- **Voertuigbouw (lak per romp).** Een nieuwe hybride romp per lak kost nog 15 tot 30 ms (`hybridBody`: de deurgaten uitknippen, de eilanden opruimen) terwijl alleen de kleuren van de lak verschillen. Voorstel: de geometrie zonder lak als sjabloon cachen (gebouwd met een vaste testlak) en per lak de kleurattributen herschrijven (de kleuren uit de lak zijn exact `paint`, `shadeHex(paint, 0,72)` en `shadeHex(paint, 0,45)`); ook de LOD-set (`vehiclelod3d.js` `lodGeos` per romp) kan dan delen. Daarnaast voorbouwen van de catalogusmodellen in de laadtijd.
- **Voetgangers (`geometryFor` per look).** Zelfde idee als bij de bestuurders, maar met meer visuele gevolgen; niet gedaan.
- **Niet in beeld bekeken**, geen pop-in-run, geen zwak profiel; per route twee runs. De beeldtijden zijn in een zwaar belaste a7-rit gemeten (CPU 1,5x).
