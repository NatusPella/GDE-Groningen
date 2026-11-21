# Code-review 21-11: correctheid (v0.64.0 tot origin/main 828ec9f57)

Aspect: logicafouten, null/NaN, races bij async laden, foutafhandeling, savegame-compatibiliteit, lekken, onbehandelde uitzonderingen in update-lussen.
Basis: `git diff v0.64.0..origin/main` (399 commits, 984 bestanden, +36.7k/-3.2k regels). Gelezen en geredeneerd tegen de omliggende code; waar het kon met een kleine node-controle (geen Electron, geen wereldbouw).

Kernuitkomst: geen blokkerende fouten gevonden. Drie punten van gewicht (belangrijk), allemaal PLAUSIBEL (het gat in de code is bevestigd, het gevolg hangt van timing of toeval af), plus zeven kleinere punten. De nieuwe kernmodules (roadindex, tilestream, ditchsweep, worldedge-pseudonormaal, ritroute, fatbikedodge, qte, propfilter) zijn op hun eigen regels correct bevonden.

Legenda zekerheid: BEVESTIGD = uit de code of een controle volgt het gedrag zonder aanname; PLAUSIBEL = het gat is er, het gevolg vraagt een bepaalde volgorde of staat die ik niet kon naspelen.

## Bevindingen (gesorteerd op ernst)

| # | Ernst | Bestand:regel | Wat | Zekerheid |
|---|-------|---------------|-----|-----------|
| 1 | belangrijk | game/js/tileplace.js:174 (gebruikers: padel.js:431, dorpsuitjes.js:223, spotcheck.js:104, cheats.js:272 en :305) | `tilesIn()` zegt "tegels binnen" zodra de store ze heeft, niet zodra hun rijen in de rasters zitten | PLAUSIBEL (gat BEVESTIGD) |
| 2 | belangrijk | game/js/missions_nieuw.js:25-37, game/js/containerplan.js:91 | M13-verschuiving: beslist op een deels gevulde kaart, controleert minder dan hij zoekt, en muteert exportconstanten onomkeerbaar | PLAUSIBEL |
| 3 | belangrijk | game/js/helirun.js:620-680 | Tweede helft van `cleanup()` is niet beschermd; een worp daar slaat `onFinish` over en de missie hangt | PLAUSIBEL |
| 4 | nit | game/js/vehicle/roadfit.js:36 | `_fit`-cache vervalt alleen op `_buildingVer`; water dat later komt, haalt een verouderd `wet`/`endWet` niet weg | PLAUSIBEL |
| 5 | nit | game/js/scene3d/vaarlijn3d.js:86-88 | Sleutel wordt gezet voor de bouw: een fout laat een oude lijn staan tot de boot 2 m verder is | PLAUSIBEL |
| 6 | nit | game/js/gpudiag.js:329-360 | `showTechInfo` kent geen annulering: meting en automatisch kopiëren lopen door na sluiten of dubbel openen | BEVESTIGD |
| 7 | nit | game/js/edgeguard.js:26,91,120 | `lastSafe` is modulestaat die een save- of modewissel overleeft en modus-afhankelijk "veilig" is | PLAUSIBEL |
| 8 | nit | game/js/scene3d/airline3d.js:96 | `ensure(scene)` bouwt bij een andere scene opnieuw zonder het oude te ruimen; bouwt ook voor wie nooit vliegt | PLAUSIBEL |
| 9 | nit | game/js/compileplanner.js:42 | Compilatiefouten gaan ongelogd in een onbegrensde lijst; een kapot programma blijft onzichtbaar | BEVESTIGD |
| 10 | nit | game/js/tilestream.js:19 | Commentaar en constante beloven "in één keer, hangt nooit", de code neemt 3x de portie | BEVESTIGD |

Telling: blokkerend 0, belangrijk 3, nit 7.

## Uitwerking per bevinding

### 1. `tilesIn()` kijkt niet naar de rijen (belangrijk, PLAUSIBEL)
`tilesIn` (tileplace.js:174) vraagt `store.missing(keys)`, en dat telt een tegel als binnen zodra de store `ready` is. Sinds #1052 gaan de rijen van een tegel die een achtergrondvenster vroeg naar `map.bgQueue` (tileworld.js, `queueTile`) en wordt die alleen gewerkt in `follow()` met een halve portie, of door het venster dat erom vroeg (`drainSliced`, `until: !tilesPending`). Een tweede aanroeper die dezelfde tegels via `tilesIn` ziet, draait zijn `fn` meteen: `padel.js:431` (`if (tilesIn(...)) place()`), `spotcheck.js:104`, `dorpsuitjes.js:223` (`tilesReady`) en de teleports van `cheats.js:272`/`:305` (host-overdracht, #439) die zo de urgente `withTiles` overslaan.
Faalscenario: een achtergrondvenster (bijvoorbeeld de placement van faciliteiten) heeft tegel T geladen, zijn rijen staan nog in `bgQueue` (3 ms per frame, of bevroren onder een film: `backgroundHeld`, tot 180 s). De host-overdracht verplaatst een voertuig of speler naar T: `tilesIn` is waar, `teleportNow` draait, `buildingAt`/`roadNear` zien een lege tegel en de speler of het voertuig komt in een later verschijnende gevel of op een plek zonder weg terecht (het patroon van #261, dat story.js:1475 juist met een tweede kijkronde afvangt).
Dat deze situatie voor #1052 ook al kon (tegels via prefetch met rijen in `tileQueue`) maakt het gat niet kleiner: de achtergrondwachtrij is nu minder haast en wordt onder een film helemaal vastgehouden.
Oplossing: laat `tilesIn` ook `map.tilesPending(keys)` meewegen (de methode bestaat al, tileworld.js), bijvoorbeeld `return !(map.tilesPending && map.tilesPending(allKeys))`.
Niet gereproduceerd: een echte TileWorld bouwen is hier uitgesloten.

### 2. M13-plan verschuiven (belangrijk, PLAUSIBEL)
`snapM13Spots` (missions_nieuw.js:25) bepaalt de verschuiving van het hele plan op wat de kaart nu zegt:
- Het vertrouwt op `map.resident` (de tegelsleutel staat daar al vanaf de eerste stap van `addTileSteps`, tileworld.js:358), niet op voltooide rijen. Zie 1: met rijen in de wachtrij kan `m13Problems` "alles vrij" of "nergens plek" melden op een half gevulde kaart.
- Het controleert alleen de vier plekken en de container +-40 m, terwijl `shiftM13Plan` tot 120 m ver zoekt en de footprints zelf ook ~100 m beslaan (TILE_M is 1000). Ligt een tegelgrens binnen ~200 m van het plan, dan beslist de verschuiving op een kaart waar een buurtegel ontbreekt.
- `applyM13Shift` (containerplan.js:91) schuift de exportconstanten (`M13_QUAY` enz., `CONTAINER_STACKS`, `CABLE_REELS`) zelf op. Er is geen terugdraaien en geen markering: een verkeerde eerste uitkomst blijft de hele sessie en een tweede aanroep ziet "klopt al".
- De opmerking in de code belooft dat een gast "niet anders kiest dan de host"; dat geldt alleen als beide dezelfde tegels en rijen hadden. De gast (zonder `updateGameplay`) leest de constanten uit zijn eigen import; verschillen in geladen tegels geven verschillende plekken.
Oplossing: eerst `withTiles` voor het hele zoekgebied (radius ruim 250 m rond het anker) en dan pas beslissen, en de beslissing als waarde (dx, dy) opslaan en in de missiedef meesturen in plaats van constanten te muteren. Of de uitkomst deterministisch uit de anker-coördinaten laten komen via de audit (`mission_prop_audit.mjs`) en vastzetten in `PLEK_FIX`.
Niet gereproduceerd: hangt af van tegelvolgorde in een echte wereld.

### 3. `cleanup()` in helirun.js (belangrijk, PLAUSIBEL)
De nieuwe `try` rond het opruimen (helirun.js:624-634) dekt de eerste helft. De tweede helft (`pl.x = ...`, `w.camYaw`, `c.x = ...` voor de companion, `w.input.reset()` op regel 673) staat daarbuiten, en `run = null` is dan al gezet. Een worp daar (bijvoorbeeld een companion zonder `x`, of `input` zonder `reset`) laat `onFinish` (regel 679) nooit lopen. De buitenste vangst in `updateHeliRun` zet de vlaggen goed (HUD, `heliRun`, camera) maar roept `onFinish` ook niet aan.
Gevolg: `missions.js:2826` zet `S.started = true` en wacht op `S.result`; die komt nooit, de H15/M12-stap hangt, ook niet af te breken zonder de missie te verlaten.
Oplossing: roep in de buitenste `catch` van `updateHeliRun` en in `abortHeliRun` de `onFinish` met `{ aborted: true, success: false }` aan als die nog niet liep (een vlag `r.finished`), of verplaats de `onFinish`-aanroep naar een `finally` in `cleanup`.

### 4. roadfit-cache (nit, PLAUSIBEL)
`roadClearance` (vehicle/roadfit.js:36) bewaart `road._fit` met `ver = map._buildingVer`. Het resultaat hangt ook af van `map.inWaterRaw` (velden `wet`, `endWet`), maar water dat later binnenkomt (een tegel met water en zonder gebouwen) verhoogt `_buildingVer` niet. Een weg die ten tijde van de eerste vraag nog geen water zag, blijft `wet=false`. Vraag (niet vastgesteld): `_buildingVer` stijgt per gebouwrij tijdens het streamen (tileworld.js, `kind === 'buildings'`); elke `canUseRoad` na een tegel rekent de hartlijn van die weg opnieuw (lengte/2,5 stappen keer `buildingsNear`). Is dat in de eerste minuten merkbaar in de verkeers-AI-tijd? Alleen met een profielrun te beantwoorden.
Oplossing als het nodig blijkt: de sleutel `_buildingVer + ':' + _waterVer` en de versie per tegel in plaats van per rij.

### 5. vaarlijn3d: sleutel voor de bouw (nit, PLAUSIBEL)
`updateVaarlijn3D` zet `key = sleutel` (regel 88) voor het opbouwen. `route.pts[route.idx]` (regel 99) of `getAhead` kan werpen; routeribbon3d.js vangt dat op, maar de sleutel staat dan al vast en de oude buffer blijft zichtbaar tot de boot 2 m verder is. Voor de grondstrook is precies dit al opgelost ("de sleutel pas na een gelukte bouw zetten", routeribbon3d.js). Oplossing: dezelfde volgorde, `key = sleutel` pas na `setDrawRange`.

### 6. `showTechInfo` (nit, BEVESTIGD)
gpudiag.js:329-360: sluiten (`dlg.hidden = true`) breekt de lopende `techInfoText()` niet af, en na de meting schrijft `writeClipboard` alsnog naar het klembord, ook als de speler het venster al sloot of een nieuwe meting startte (twee metingen schrijven om beurten in dezelfde `<pre>`). Gevolg: het klembord van de speler wordt zonder dat het venster nog open is overschreven. Oplossing: een teller `meting = ++n` en na de `await` alleen schrijven als `meting === n && !dlg.hidden`.

### 7. edgeguard `lastSafe` (nit, PLAUSIBEL)
edgeguard.js:26: moduleveld, nooit gewist bij laden van een andere save of respawn. `chooseBackSpot` (edgescene.js:127) valt er als laatste redmiddel op terug en test hem met de modus van nu (`inside(lastSafe)` met `edgeRule` van de huidige modus). Een landplek is voor een boot (alleen zeeregel) "veilig": de speler komt dan op land. Alleen bereikbaar als de 3000 m-zoektocht niets vindt, dus zeldzaam. Oplossing: `lastSafe` met de modus opslaan en wissen bij `noteLost`/save-wissel; alleen gebruiken als de modus gelijk is.

### 8. airline3d (nit, PLAUSIBEL)
airline3d.js:96: `ensure(scene)` bouwt een nieuwe `root` als `sceneRef !== scene`, zonder `dispose` van de oude geometrie en textuur (`chevronTexture`, drie geometrieën). Dit bestaat alleen als de scene tijdens de sessie vervangen wordt; in het normale pad is er een scene. Wel bouwt het elk spel de volledige lijn en een CanvasTexture bij het eerste frame, ook als de speler nooit vliegt (`updateAirLine3D` wordt elk frame aangeroepen vanuit routeribbon3d.js, vóór de `wanted`-controle), en `new THREE.Color(...)` per frame. Oplossing: pas bouwen bij de eerste `wanted`, kleur cachen.

### 9. compileplanner errors (nit, BEVESTIGD)
compileplanner.js:42: een worp in `it.run()` gaat in `this.errors` (onbegrensd, in game/js leest niets hem) en wordt nergens gelogd. Een groep waarvan `renderer.compile` werpt, blijft ongecompileerd en veroorzaakt dan juist de eerste-draw-hapering waarvoor #1046 dit maakte, zonder spoor in het foutenlogboek. Oplossing: `console.warn` bij de eerste fout per sleutel en de lijst begrenzen (bijvoorbeeld 20).

### 10. tilestream-commentaar (nit, BEVESTIGD)
tilestream.js:19-20: "after this long works the rest in one go (never hangs)". `drainSliced` neemt na `maxMs` alleen een portie van 3x (regel 87) en blijft tot de wachtrij leeg is of `until()` waar is. `withTiles` geeft `until` mee voor een TileWorld, dus daar loopt het af; voor een kaart zonder `tilesPending` (alleen testkaarten) kan een steeds gevulde wachtrij het venster eindeloos laten wachten. Oplossing: commentaar gelijkzetten met de code, of na `maxMs` echt `queue.run(1e9)`.

## Wat is wel goed bevonden (gecontroleerd, geen bevinding)
- roadindex.js: 20.000 willekeurige add/remove-stappen tegen een naïeve index (knoopaantal, lijsten, `nodesOfRoad`, hergebruik van knoop-ID's, dubbele hoekpunten en gesloten wegen): 0 afwijkingen. `since(version)` rond de logsnede (logBase 12288) klopt (null alleen als de versie ouder is dan het log).
- vehicle/traffic.js `applyRoadDelta`/`unregisterRoad`/`stitchEnds`: administratie van aansluitingen (`stitchOf`/`stitchedTo`) en lege lijsten consistent; geen weeslijsten gevonden bij lezen.
- tilestream.js: `addPriority` blijft in [1, 1,9]; `joinQueues`, `holdBackground` (nooit negatief) en `whenReady` (budget) kloppen. `FrameQueue.run` neemt `now` als tweede parameter.
- worldedge.js `outsideDist`: pseudonormaal op hoekpunten en `pre`/`post` bij `borderByData` (indexen `first`, `last`) kloppen; vrij einde geeft "niet buiten".
- vehicle/ditchsweep.js en offroadDrag: eerste monster (`far`), verplaatsing groter dan 12 m (teleport) en n=1 (stilstaand) leveren geen NaN op; `halfWid` ontbreekt geeft `off` NaN, `off > 0` is dan onwaar.
- ritroute.js: `ritRoute(null)` werpt (lege `P`), maar de enige aanroeper (reisrit3d.js:49) wordt eerst door `ritKanEcht` gehouden (minstens 2 punten, 30 m); geen pad naar de worp.
- fatbikedodge.js, qte.js, stagetiming.js: teller, herstart, `tempoTick` met dt 0, `qtePas` zonder ronden en `goodAt` begrensd. Alles puur en deterministisch.
- routeribbon3d.js (waakhond, sleutel na bouw, `dispose` na vervanging), cull3d.js (`restoreCulledActors` in een `finally`), gpuherstel.js (timers worden gewist).
- coopsave.js: een oude installatie met een IP-code op schijf wordt bij het lezen herschreven zonder adres (constitutie 10); geen bewaarde waarde meer.
- Savegame-compatibiliteit: geen nieuw savevorm- of sleutelveld in savegame.js, savemigrate.js of de wereldstaat. Nieuw zijn alleen `gde-audioglitch-v1` en `gde-uitleg-niet-meer` (beide met try/catch en veilige standaard) en `ctx`-logica in saveplek.js (`laadtOpOpslagplek`) die een oude save zonder `ctx` in de flat laat beginnen. Het veld `fallen`/`roll` van omgevallen fietsen (#1018) komt in geen savecode voor (bij laden staat de fiets dus rechtop; niet nader getest).
- `node scripts/undef_check.mjs` (2778 modules, 0 problemen) en `node scripts/import_check.mjs` (3021 bestanden ok) zijn groen op deze stand; `node --check` op alle gewijzigde `game/js`-bestanden is schoon.

## Dekking: wat ik NIET (of maar deels) heb kunnen reviewen
- Niet uitgevoerd: geen Electron, geen wereldbouw, geen `test_all`, geen perf- of fps-meting. Alles wat een draaiende wereld of een GPU vraagt (tegelvolgorde, rijen in wachtrijen, `bgQueue`-gedrag onder een film, shaderporties) is gelezen en geredeneerd, niet gereproduceerd. Dat is de reden dat 1, 2 en 3 PLAUSIBEL heten.
- Alleen globaal gelezen (niet regel voor regel): scene3d.js (de 758 verwijderde regels zijn grotendeels uitgesplitst naar scene3d/*.js; ik las de nieuwe plekken, niet de hele verplaatsing), prewarm3d.js (uitsplitsing, de logica oogt gelijk aan de oude), pausemenu.js/spullen.js/hudstapel.js/uitleg*.js (UI: ik keek naar weggooien, selectie en luisteraars, niet naar opmaak), main.js (laadplan en `setHoldProbe`; niet de hele opstartvolgorde), startscreen.js, audio.js/audiodiag.js/sfx/*, trailer.js, kaartkleuren.js, farmmodel.js/farmcards.js, bezorgteam.js/sidejob_bezorger.js, akte34_beats.js/bijbaanbeats.js, pigeonguide*.js (alleen dispose en timers), penalty.js (gelezen, geen fout gevonden: de camera- en HUD-staat wordt in `end()` opgeruimd).
- Niet bekeken: scripts/ (audits en tests: ik heb de testdekking van de nieuwe modules niet beoordeeld), desktop/, ontwerp- en designsysteemwijzigingen (CSS, tokens), de Samen-spelen-paden van `coopspelersui.js`, `samenposten.js`, `coopstartmeting.js` en alles in `docs/`.
- Vragen aan de eigenaar of coördinator: (a) is het gewenst dat de teleports van de host-overdracht (#439) `tilesIn` mogen gebruiken, of moeten die altijd door `withTiles`? (b) staat de verschuiving van M13 bedoeld als eenmalige meting (audit) of als runtime-beslissing? Bij de tweede is bevinding 2 de moeite waard.
- De bevindingen 4 (prestatiedeel), 7 en 8 zijn klein en alleen met een lopende sessie af te maken.
