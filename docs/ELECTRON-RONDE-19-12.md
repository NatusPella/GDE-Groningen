# Electron-ronde aan het eind van de bouwgolf v0.77 (19-12)

Draaiboek voor de coördinator. De bouwsquads hebben alles met node-tests gecontroleerd en zeggen in hun stand-comments op
[#1460](https://github.com/NatusPella/GDE-Groningen/issues/1460) steeds hetzelfde: "niet in Electron bekeken". Deze ronde
haalt dat in, op één stille machine, in één keer. Eén commando doet het werk: `scripts/qa/electron_ronde.mjs`.
Spec en regels: [AGENTS.md](../AGENTS.md) (één Electron tegelijk, fps-metingen exclusief, geen poort 9000, geen installatie
aanraken), [TESTEN.md](TESTEN.md), [RELEASEGATE.md](RELEASEGATE.md) en [COOP-GAST.md](COOP-GAST.md).

Wat dit draaiboek niet doet: pushen, mergen, taggen of releasen. Dat blijft aan de coördinator, na een groen rapport.

## In het kort

```
# 1. droge run: print het plan, start niets
node scripts/qa/electron_ronde.mjs --onderdeel=alles --droog --stage=<eindstage>

# 2. de echte ronde (alles, in de vaste volgorde, ca. 6 tot 9 uur)
node scripts/qa/electron_ronde.mjs --onderdeel=alles --stage=<eindstage> --out=<worktree>\.scr\ronde-19-12
```

Resultaat in één map: `rapport.md` (Nederlands, per stap een status), `resultaat.json` (zelfde, machineleesbaar),
`beelden.html` (alle beelden, met A/B-paren) en per stap een submap met `stap.log`, beelden en `events.jsonl`.
Exit 0: geen FAIL of TIMEOUT. 1: fout. 2: verkeerd gebruik. 3: niets gedraaid.

## 0. Voorwaarden

- Eén ronde, één machine, niemand anders eraan: geen andere agents, geen builds (geen nieuwe agents tijdens deze ronde),
  geen andere Electron. De ronde weigert te starten als er een andere Electron draait (`--force` is alleen voor een
  deelrun). Poort 9000 en de geïnstalleerde app blijven buiten beeld (constitution 9).
- De eindversie is gemerged op één branch (de coördinator), de werkboom is schoon en `node scripts/spec_check.mjs` is groen.
- Draai het script **vanuit de worktree van de eindversie**. De stage komt van die checkout.
- De machine is stil: scherm niet aanraken, geen video, geen editor-builds. De voorcontrole van de perf-stap (`perf_preflight`)
  eist CPU onder 15% over drie vensters en geen zware node-processen of encoders.
- Schijf: de stage en de beelden van de ronde nemen samen enkele GB; houd ruim schijfruimte vrij (stage plus een volle testbank-run met beelden).

## 1. Staging van de eindversie

Een stage is een map met `index.html`, `js/` en `world/`. Elke codewijziging vraagt een nieuwe stage in een nieuwe map: een
draaiende run leest zijn map.

**Snel (aanbevolen, ca. 20 s):** de wereld van een recente bouw hergebruiken.

```
node scripts/qa/electron_ronde.mjs --onderdeel=stage --bouw-stage ^
  --wereld=C:\Users\abuis\GIT\GDE-Groningen\.claude\worktrees\integratie-0.74\desktop\build\game\world ^
  --out=<worktree>\.scr\ronde-19-12
```

Dit draait `desktop/build.mjs` met `GDE_PREBUILT_WORLD` en `GDE_STAGE_OUT=<out>\game`. Handmatig is hetzelfde:
`set GDE_PREBUILT_WORLD=<wereld>& set GDE_STAGE_OUT=<map>\game& node desktop/build.mjs`.

**Vers (alleen als de wereld of de tegelbouw veranderd is):** `cd desktop && npm run stage` met het stage-slot. Dat bouwt de
provincie (10 tot 50 minuten, schijfzwaar). Is het vaarnet veranderd, eerst `vaarnet_na_wereld.mjs` (RELEASEGATE.md, stap 0).
Maak **geen** junction `game/world` naar `desktop/build/game/world`.

Controle van de stage: `GDE_GAME_DIR` moet met **backslashes** (`C:\...\game`); met schuine strepen laadt het spel niet
(smoke `ready:false`). Het script zet het goed.

Een stage zonder `world/` (of een oudere stage) gebruiken voor perf is zinloos: de A/B-meting kijkt in de stage of de
`?perfoff=`-schakelaar bestaat en slaat een ontbrekende schakelaar over met een melding.

## 2. Slot-protocol, profielen, opruimen

- **Sloten.** De ronde neemt alle Electron-sloten in `GDE_LOCKS` (standaard `~\gde-locks`, `electron-1` t/m `electron-4`,
  met `eigenaar.json` zodat een verweesd slot herkenbaar is) en het perf-slotbestand `.scr-electron.lock`. De stappen krijgen een
  eigen slotenmap `<out>\locks`, zodat de testbank (tot 4 sloten) en de spelbot hun eigen sloten gewoon nemen zonder dat een
  ander ertussen komt. Alles wordt in `finally` vrijgegeven, ook na een fout of Ctrl+C. Wacht tot 90 minuten op bezette sloten.
- **Profielen.** Elk Electron-proces heeft een wegwerpprofiel: `GDE_TEST_PROFILE=gde-ronde-<pid>-<stap>` (spelbot, smoke),
  `GDE_COOP_PROFILE_DIR=<out>\coopprof` (testbank), `PERF_PROFILE_DIR=<out>\prof` (perf). Alles staat in de eigen worktree
  (de sandbox weigert Electron daarbuiten met "Lock file can not be created"). Aan het eind worden ze verwijderd, behalve
  met `--bewaar-profielen`. Tests schrijven nooit naar echte opslag (`gde-save-v1`, `gde-settings`, `gde-prestaties-v1`).
- **Tijdslimiet en opruimen.** Elke stap heeft een eigen limiet; daarna wordt de boom van die stap gestopt met
  `taskkill /PID <pid> /T /F` op de PID die het script zelf startte. Nooit op naam (`taskkill /IM electron.exe` sloot eens de
  Chrome van de eigenaar). `--max-min=<min>` stopt de rest van de ronde als het totaal op is (de rest is SKIP).
- **Prioriteit.** Het script en alle stappen draaien op BelowNormal (`--prioriteit=normaal` zet dat uit). Perf-uitslagen zijn
  gepaard en dus relatief; absolute normen (ADR 0074) meet je met `--prioriteit=normaal`.
- **Geen Electron-binnenvenster.** Het spel draait nooit in het ingebouwde browservenster van de app.

## 3. Volgorde

De ronde sorteert zelf; dit is de volgorde en waarom.

| # | Stap | Onderdeel | Waarom hier | Duur (limiet) |
|---|---|---|---|---|
| 0 | stage bouwen | `stage` | zonder stage niets | 1 min (snel) |
| 1 | smoke-run en wereldpoort | `smoke` | bewijs dat het spel start voordat er uren in gaan | 2 tot 13 min |
| 2 | perf: stil-check, CPU-belasting vooraf, A/B, census, PERF_DIAG, stille meting | `perf` | op de koudste, stilste machine, vóór de uren zware runs | 1,5 tot 3 uur |
| 3 | geocheck en de Electron-verhaaltest | `smoke` | tijdgevoelig, één voor één | 45 min |
| 4 | Samen spelen: node-voorcontrole, dan de testbank-suites | `samen` | de zwaarste vensterronde | 3 tot 4 uur |
| 5 | spelbot: missies en minigames | `bot` | tijdgevoelig, na de testbank | 30 tot 110 min |
| 6 | beelden: camerapunten, A/B-beelden, ui_shots, visueel, pagina | `beeld` | want de uitkomst is een pagina om te bekijken | 1,5 uur |
| 7 | doorloop: de volledige game met de spelbot op host en gasten, opname per instantie | `doorloop` | laatste en alleen op verzoek: uren per run | 3 tot 14 uur |

Een onderdeel apart draaien kan: `--onderdeel=samen`, `--onderdeel=perf,beeld`, enzovoort. Een korte versie (twee uur):
`--onderdeel=smoke,samen,beeld --samen=basis --bot=kort`.

## 4. Onderdelen

### (a) Smoke en verhaaltest (`--onderdeel=smoke`)

Wat: `--smoke-test=<png>` (wegwerpprofiel, beeld moet bestaan), `wereldpoort.js` (geen zwarte wereld, minstens 300 meshes, geen
fouten per frame), `geocheck.js` (geometrie-worker byte voor byte) en `--story-test=<map>` (het hele verhaal met stemmen, limiet
45 minuten, `GDE_STORY_TIMEOUT_MIN=42`). **NaN-waarschuwingen in geometrie laten de verhaaltest falen.** Deze stappen zijn dezelfde
als `test_all --fase=electron`; de beoordeling is gedeeld (`scripts/lib/testrapport.mjs`).

### (b) Spelbot (`--onderdeel=bot`)

`scripts/bot/run.mjs --mode=missions` (alle stappen: `--max-game=30000`, anders kapt hij af op 3600 s speeltijd) en
`--mode=minigames`, daarna `scripts/bot/analyse.mjs`. `--bot=kort` speelt alleen M01 t/m M03 (30 min).
Valkuilen uit de speeltestlus: de bot kan stunts, race, kraak, bakken en varen niet; na de cheat `win` in het vliegtuig van M15
zijn M16 t/m M23 in een doorlopende run niet echt gespeeld; een sprong slaat reisstappen over (`--from=<stap> --skip-from --reizen`
test de reisbeats). Een bot-artefact is geen spelbug: lees `events.jsonl` en kijk de beelden voor je een issue maakt.

### (c) Samen spelen (`--onderdeel=samen`)

Eerst een voorcontrole in node (kickstem, hostval, voorstroom, gastinteractie, groepen, alle missies over TCP, meerijden,
openingstart): rood daar betekent dat de Electron-uren verspild zijn. Daarna de testbank (`scripts/coop/testbank.mjs`),
host + 2 gasten (3 vensters), of 4 vensters voor `vier`, `overname` en `overdracht`. Wegwerpprofielen, 127.0.0.1, nep-tracker en
nep-MQTT: er verlaat niets de machine (`GDE_COOP_TEST=1`).

| Wat de ronde moet bewijzen | Suite (id in het script) | Opmerking |
|---|---|---|
| serverbrowser, wachtkamer, laden, opening | `opening --hoofdmenu --gemengd --gasten=2` (`opening-menu`) | gast 1 met code, gast 2 via de lijst |
| joinen tijdens het laden | `opening --hoofdmenu --tegelijk` (`joinlaad`) | benadering: alle gasten tegelijk na de host; een echte "join midden in het laden" heeft geen suite |
| missies samen (meerdere activiteiten) | `missiesamen --codes=M02,M03,M05` | `--codes=` met alle codes voor de volle matrix; M09, M10 en M28 waren op 19-12 niet te beoordelen |
| late join, wegvallen, vier vensters | `vier --gasten=3`, `net --gasten=2` | |
| gast terug na het hervatvenster | `langweg` (met `--samen=volledig`) | |
| host valt weg (failover) | `overname --gasten=3`, `overdracht --gasten=3` | |
| auto samen rijden | `rijden`, `meerijdengast` | `meerijdengast` is de nieuwe suite van #1560 en draaide nog nooit in Electron |
| minigames en activiteiten per gast | `venster` (fatbikes, penaltyserie, duivenspot, aanhanger, plaatsbord, filmpjes) | 45 min speeltijd |
| rooktest, taxi samen, boeren, treinrit, bus en trein | `alles`, `samenbaan`, `boeren`, `treinrit`, `ovgast`, `samenqa` | alleen met `--samen=volledig` |

**Ontbrekend, en dus handmatig in het rapport (status HANDMATIG).** Dit heeft geen Electron-suite en dat is bewust niet blind
bijgebouwd: een fasescript voor `coop.page.js` zonder één echte run schrijft je op gevoel.

| Ontbreekt | Dekking in node | Wat te bouwen/doen |
|---|---|---|
| groepen met verschillende missies ({A,B} en {C}, splitsen, samenvoegen), #1710 | `storygroups_test`, `storygroups_live_test`, `samenmissies_parallel_tcp_test` | een fase `groepen` die twee gasten J laten zeggen op verschillende uitnodigingen en de HUD, de scene en de beloning per groep controleert; tot die tijd met de hand: host start X, gast 2 kiest "Mijn eigen verhaal" |
| kick-stem (ook tegen de host), #1569 | `kickstem_test`, `stopstem_test` | een fase `kickstem` (Spelers, Stem om te verwijderen, vasthouden; twee minuten verblijf) |
| E bij een startpunt op fiets, boot, heli of als passagier, #1707 | `gastinteractie_test`, `coopgast_uitstappen_test` | een fase met een gast op een fiets bij een opdrachtstart: E moet uitstappen, geen scène voor de groep |
| de host als meerijder in het voertuig van een gast | geen | nog niet gebouwd (vervolgissue) |

Oordeel: "ALLES OK" van de testbank is niet genoeg (de suite `boeren` slaagde terwijl de gast nooit een trekker zag). Het script
eist daarom ook een `events.jsonl` en meldt het aantal beelden; de beoordeling blijft aan een mens: open `beelden.html`,
bekijk per suite de beelden van host en gasten, en lees `events.jsonl`. Wat niet bekeken is, staat als "nog niet bekeken" in het issue.

Een fps van 8 tot 25 met drie vensters is normaal op deze machine; kleinere vensters (`GDE_COOP_WINDOW=960x540`) besparen
geheugen. Een testbank-run die zijn eigen vensters niet ziet (bedekt door andere vensters) kan door Chromium worden afgeknepen:
`GDE_COOP_ELECTRON_ARGS=--disable-background-timer-throttling,--disable-renderer-backgrounding,--disable-backgrounding-occluded-windows`.

### (d) Perf (`--onderdeel=perf`)

Alleen op de stille machine, nooit tegelijk met iets anders; geen perf-uitslag van een drukke machine telt.

**Schema van paarsgewijze metingen.**

1. **Stil-check** (`perf_preflight`): geen Electron, geen zware node-scripts, CPU < 15%. Wacht tot `--stil-min` (20) minuten; is de
   machine daarna niet stil, dan zijn alle perf-stappen SKIP (er is geen nooduitgang).
2. **CPU-belasting vooraf** (`--opwarm=60`): 60 s alle kernen belasten en 15 s rust, zodat de klokken niet koud beginnen en
   de eerste ronde niet de snelste is. Het rapport noteert de CPU-belasting vooraf (drie vensters). `--opwarm=0` slaat dit over.
3. **A/B op de vaste routes** (`scripts/perf/abroutes.mjs`): dezelfde stage, `aan` tegen elke schakelaar met `?perfoff=` (de
   vlag `off=<stap>` per build), routes `a7` en `spoor`, stand `ultra` (en `--perf-stand=ultra,hoog`), 1920x1080, resolutie 1,
   geen hitchsonde, GPU-tijdquery. 5 rondes (`--perf-rondes`), de volgorde van de builds wisselt per ronde, elke run een verse
   Electron met wegwerpprofiel. Per route en build: wandklok p50/p95, werktijd p95, GPU-ms, hoofdthread-CPU, draw calls, en het
   **gepaarde verschil per ronde** tegenover `aan`. Een verschil telt pas bij een paar standaardfouten (3 keer de standaardfout van
   de paren, zie `abpair.mjs`); bij twijfel de ronde met meer rondes herhalen op dezelfde stage.
4. **Census** (`__scene3d.census()`, ook `holdStats()`): scene-telling per soort (knopen, meshes, wandeling, vastgehouden) met en zonder
   `?perfoff=standvast`, getoetst aan `scripts/perf/scenebudget_limits.json` met `nodecensus.mjs --check`. Zonder `census()` in de
   stage is de stap SKIP.
5. **PERF_DIAG=1** op de vaste routes (`run.mjs`): draw calls per eigenaar en hitches.
6. **Stille meting** (`stille_meting.mjs`, profiel `gpu`): fps, p5, p1, frametijden en laadtijd, gekeurd tegen
   `stille_meting_drempels.json`.

Schakelaars die de squads van v0.77 toevoegen (gevonden met `git grep perfoff` op de `v077-*`-branches): `standvast` (v077-b-scene-2,
`statichold3d.js`), `werkerbouw` en `framesnijder` (v077-b-workers-2), `simkern` (v077-b-sim-2 en v077-a-wasm-2) en `wasm`
(`?perfoff=wasm`, v077-a-wasm). Het script test alleen wat in de stage bestaat. Extra (ADR 0074, op 19-12 nog niet gemeten):
`--perf-schakelaars=atmo,wolkschaduw,boomwind` (dampkring, wolkenschaduw, boomwind). `wasm` verwacht nu geen winst: geen enkele aanroeper
gebruikt de kernen al; de meting bewijst alleen dat laden en terugval kloppen.

Is er een nieuwe schakelaar gemerged die niet in de lijst staat: `--perf-schakelaars=<naam>,<naam>`.

### (e) Beelden (`--onderdeel=beeld`)

- **Camerapunten** (`scripts/kwaliteit/beeldregressie.mjs --run`): 20 vaste punten op 1920x1080 tegen de goedgekeurde referenties
  (buiten git, hash in `scripts/kwaliteit/referenties.json`). Kijk alleen naar `beeld/camerapunten/afwijkingen.html`. Is een
  afwijking bedoeld (nieuwe seinpalen, fotokader), dan na het bekijken `--ververs` en de referentie-hash committen. Daarna
  `release/beeldregressie-bekeken.json` schrijven (RELEASEGATE.md, stap 5b).
- **A/B-beelden**: dezelfde punten met en zonder elke perf-schakelaar (`--beeld-ab=standvast,werkerbouw,framesnijder,simkern,wasm`,
  `geen` zet het uit). De schakelaars moeten er **gelijk** uitzien. In `beelden.html` staan ze naast elkaar.
- **ui_shots** (menu's en schermen) en **visual_issues** (zwarte, lege, kapotte beelden). Met `--beeld-zwaar` ook `feature_smoke`
  (250+ beelden, 100 min) en de twee provincie-rondes.
- **Eén pagina**: `beelden.html` in de uitvoermap bevat alle PNG's per stap, de A/B-paren en een link naar de afwijkingenpagina.
  Hij laadt niets van buiten. Bekijk hem zelf of laat een reviewer (vision) hem doorlopen; zeg eerlijk wat niet bekeken is.

### (g) Doorloop: de volledige game met de spelbot op host en gasten (`--onderdeel=doorloop`)

Een flinke test (hoge prioriteit van de eigenaar): een host en minstens twee gasten, of een dedicated server en twee gasten, spelen met de
spelbot het hele verhaal, de bijbanen en de minigames waar de bot bij kan, en elke instantie neemt zijn eigen beelden, tijdlijn en
video op. Draait niet mee in `--onderdeel=alles` (het duurt uren); vraag het expliciet: `--onderdeel=doorloop` of `--onderdeel=alles,doorloop`.

```
node scripts/qa/electron_ronde.mjs --onderdeel=doorloop --stage=<eindstage> --out=<worktree>\.scr\doorloop ^
  [--dl-matrix=samen@1,eigen@2,twee@3,dedicated@4] [--dl-uur=3] [--dl-interval=30] [--dl-speed=2]
```

**De matrix** (`--dl-matrix`, standaard vier runs achter elkaar, elk met een ander zaad): `samen@1` (de host speelt met de bot, de gasten lopen mee en
zeggen J op uitnodigingen), `eigen@2` (iedereen speelt zijn eigen verhaal met de bot; de gasten kiezen "Mijn eigen verhaal"), `twee@3` (host en gast 1
samen, gast 2 zijn eigen verhaal: twee groepen) en `dedicated@4` (een koploze server van `nodehost.mjs` en twee gasten die elk hun eigen verhaal spelen; de server
schrijft een serverlog). Het zaad gaat naar `--autoplay=<zaad>` van elke instantie en naar de spelbot (`--dl-seed`). Andere indelingen: `<modus>[+dedicated]@<zaad>`.
Elke run is `testbank.mjs --suite=doorloop` (fase `doorloop` in `scripts/coop/coop.page.js`, de keuring is `scripts/qa/doorloop.mjs`, niet de testbankkeuring).

**Opname per instantie, host en elke gast (en bij dedicated: alle gasten plus de serverlog).** Elke instantie loopt op dezelfde wandklok:
`<run>/<instantie>/instantie.json` krijgt `startEpochMs` bij het starten, elk event in `events.jsonl` heeft `wall` (epoch-ms); alles in de tijdlijn is relatief ten
opzichte van de vroegste start. Per instantie:
- **Periodiek**: elke `--dl-interval` s (standaard 30) een tik (`dl-tik`: speltijd, verhaalstap, missie, positie, geld, fps, wat blokkeert, de plek van de medespelers,
  het netwerk) met een beeld `shots-dl-p0001.png` (aansluitend genummerd, voor de video).
- **Bij elke gebeurtenis** (`dl-gebeurtenis` met beeld, hooguit één per 3 s behalve de belangrijkste): stapwissel, missie-start en -einde, cutscene-begin (beeld 1,5 s later, anders
  zwart) en -einde, laden, rolwissel (hostwissel), spelers erbij of weg, vastloper, pagina-fout, uitnodiging-J. Plus alle consolefouten en -waarschuwingen (het hoofdproces) en de
  eigen events van de spelbot (stap, vast, timeout, cine).
- **Video**: de bestaande `--clip`-opname (`scripts/trailer`) is bewust niet gebruikt: die virtualiseert timers en neemt lock-step op, en een coöp-opname hangt daarmee
  (memory trailer-opnametooling). In plaats daarvan een tijdraffer: de periodieke beelden worden met `ffmpeg` een `video.mp4` per instantie (2 beelden per seconde, 540p,
  CRF 30). Is ffmpeg er niet, dan blijft de PNG-reeks en dient het raster in `rapport.html` als video (schuifbalk en speelknop).

**Opname-capaciteit (schatting, niet gemeten; de droge run print de berekening voor jouw opties).**
- *Gelijktijdige capture van 3+ vensters*: de beelden komen van `webContents.capturePage()` van elk venster (geen schermopname, dus ook onder andere vensters), één
  periodiek beeld per venster per interval: drie vensters en 30 s is 6 captures per minuut. Elke capture kost ca. 50 tot 100 ms op de hoofdthread van dat venster. De vlaggen
  `--disable-background-timer-throttling`, `--disable-renderer-backgrounding` en `--disable-backgrounding-occluded-windows` staan aan, anders knijpt Chromium bedekte
  vensters af en hangt de opname (een run meldt dat als `venster-hing`).
- *CPU en RAM*: alle processen draaien op BelowNormal; reken op ca. 1 tot 1,5 GB RAM per venster; de host op `--dl-venster-host` (1280x720), de gasten op
  `--dl-venster-gasten` (960x540, minder pixels, minder GPU en geheugen). Met 4 vensters en een zwakke machine: `--dl-interval=60` of 960x540 voor allen. De fps in de
  tijdlijn is de echte fps van dat venster onder die last (rAF-teller), dus lager dan een losse meting: vergelijk instanties met elkaar, niet met de perfnormen.
- *Schijf*: PNG van 1280x720 is ca. 0,9 MB, 960x540 ca. 0,5 MB. Het plafond `--dl-max-beelden` (standaard 600 periodiek, plus 400 gebeurtenisbeelden) per instantie begrenst dat;
  drie uur is 360 beelden. Standaard comprimeert de analyse na de video alle beelden naar JPEG (q4, ca. een tiende, het origineel gaat weg;
  `--dl-geen-comprimeer` bewaart de PNG's). Een run met drie instanties: ca. 1,4 GB als PNG, ca. 160 MB na compressie. Vier runs ca. 650 MB.

**Automatische analyse** (`scripts/qa/doorloop_lib.mjs`, getest in `scripts/qa/doorloop_test.mjs`), per instantie en tussen instanties:
- *Per instantie*: vastlopers (geen voortgang langer dan 120 s: dezelfde stap, missie en plek op 8 m, zonder scène, gesprek of laadscherm; langer dan 240 s is hoog),
  timeouts van de spelbot, een venster dat hangt of stopt (geen tik gedurende drie intervallen, geen `dl-einde`), fps onder 15 in drie tikken, consolefouten (per soort
  gegroepeerd, TypeError en NaN zijn hoog), NaN-waarschuwingen, pagina-fouten, zwarte of lege beelden (twee opeenvolgende buiten laden en scènes) en bevroren beelden
  (vrijwel gelijk terwijl de speler beweegt; gebaseerd op `lib/pngcheck.mjs`).
- *Tussen instanties*: desync van positie (wat een gast van de host ziet wijkt langer dan 90 s meer dan 80 m af van wat de host zelf meldt; niet rond een hostwissel),
  desync van voortgang (dezelfde groep, een andere verhaalstap langer dan 180 s), desync van geld (de beloning van dezelfde missie komt niet voor iedereen even groot aan), en
  ontbrekende cutscenes bij gasten (een scène bij de een zonder scène binnen 60 s bij een ander in dezelfde groep). De **wie-zag-wat-matrix**: per cutscene, per verhaalstap
  en per missie op welke tijd elke instantie ze zag.

**Eindrapport per run** (`<out>/doorloop/<run>/`): `rapport.html` (zelfstandig, geen externe bestanden), `tijdlijn.jsonl`, `analyse.json`, `issues.json`, per instantie
`shots-dl-*.jpg|png` en `video.mp4`. In `rapport.html`: bovenaan een **zij-aan-zij-raster**: één kolom per instantie (host, gasten) met bij het gekozen tijdstip het
dichtstbijzijnde beeld van elke instantie (met hoe oud het beeld is), een schuifbalk, een speelknop en daaronder de gebeurtenissen rond dat tijdstip; elke tijdstempel in de
tabellen is een link (`#t=<seconden>`) die het raster daar zet. Dan de gevonden problemen met ernst, soort, instantie, tijdstempel, beeld; per instantie fps, fouten
en video; de wie-zag-wat-matrices. `tijdlijn.jsonl` heeft per regel `t0` (epoch-ms), `tijd` (s), `instantie`, `speltijd`, `stap`, `missie`, `positie`, `fps`, `gebeurtenis`,
`consoleFouten` (oplopend) en `netwerk`. Na alle runs: `<out>/doorloop/index.html` (alle runs) en `issues.json` (alles samen).
**`issues.json`**: per bevinding `titel` ("Doorloop: ..."), `ernst` (hoog, midden, laag), `soort`, `labels` (`bug`), `instantie`, `repro` (run, instantie, tijd als m:ss en in seconden),
`screenshot` en een `beschrijving` met de tijdstempel-link; de coördinator kan elke regel direct als issue openen (impact- en kostenlabel erbij). Bekijk eerst het beeld:
een bot-artefact is geen spelbug (de bot kan stunts, race, kraak, bakken en varen niet).

Los te draaien op een bestaande testbank-run: `node scripts/qa/doorloop.mjs --run=<testbank-uitvoer> [--comprimeer] [--geen-video]`.

**Eerlijk over wat niet getest is** (alleen `--droog` en pure tests; geen Electron gestart):
- De opname-fase `doorloop` in `coop.page.js` en de dedicated host in `testbank.mjs` zijn niet in een echt venster gedraaid. Een fout in het lezen van
  `__bot.status()` of in de `dl-*`-events laat een run zonder tikken eindigen; de analyse meldt dat dan als `geen-tikken`.
- "Mijn eigen verhaal" kiezen (modus `eigen` en `twee`) zoekt in het Samen-menu een knop met die tekst; die bestaat pas met de parallelle verhalen (#1710, v077-b-scene).
  Zonder knop meldt de run `dl-groep gelukt:false` en spelen de gasten in de standaardgroep; de analyse behandelt de groep dan toch als `eigen`. Controleer dat in de eerste run.
- Bij `dedicated` bestaat de wereld bij de server niet (koploos): elke gast speelt zijn eigen spel en de server meet alleen wie er is. Positie-desyncs zijn dan niet te meten (geen host-lichaam).
- Een hele game is 40 tot 80 uur speeltijd; met de bot op speed 2 tot 8 is de wandtijd per run vele uren. `--dl-uur` begrenst elke run (standaard 3 uur); het volledige verhaal vraagt
  meerdere runs achter elkaar met `--from`/`--skip-stages` van de spelbot (nog niet doorgegeven aan de fase) of een veel hogere `--dl-uur`.

### (f) Releasegate-volgorde (na een groene ronde)

Deze ronde vervangt de gate niet. Volgorde, uit RELEASEGATE.md:

1. Groene CI-run op de releasecommit (Klein en Tests, met Windows); geen rode `coop-dekking`, `text_audit` of `world_eigenaar`.
2. **Static en world niet tegelijk draaien** (de gate van 19-12 liep daarop vast: 11 wereldtests met 480 en 960 s timeout, een
   `province_test` van ca. 90 minuten). De elf timeout-tests apart en met een ruimere limiet op een stille machine; `province_test` apart.
3. `node scripts/release_gate.mjs --stage=auto --from=<vorige tag> --perf-wacht=90` (static, world als wereld/tegels geraakt zijn,
   perf, visual); daarna `--stage=review` en de reviewers (correctness, rules, design, perf, gameplay, ux, multiplayer, privacy,
   cutscenes), `--stage=review --finalize`, fixlus, `--verify` op HEAD.
4. Beeldregressie bekeken (deze ronde, onderdeel e), 20 screenshots voor de eigenaar, daarna `desktop/release.sh`.
5. Open uit de gate-review van 19-12 die vóór de release gedicht moet zijn: `perf-metingen.yml:147` meet stand `midden` (moet `middel`);
   de wachtwoordrem van `joingate.js` laat een vreemde een openbare sessie op slot zetten (`joingate.js:131/149`, `session.js:162`);
   de perf-nulmeting haalt ADR 0074 op 0 van 13 routes; dampkring, wolkenschaduw en boomwind zijn niet gemeten (onderdeel d).

## 5. Wat de bouwsquads in Electron gecontroleerd willen hebben

Bron: de stand-comments op [#1460](https://github.com/NatusPella/GDE-Groningen/issues/1460) van 19-12 (de comments van 20-12
bestonden bij het schrijven nog niet; voeg ze hier toe). Afvinken in het rapport of in het issue. "Z" is het onderdeel dat
het controleert. Alles hier was bij de squad "nog niet bekeken".

**Samen spelen, lobby en laden**
- [ ] Serverbrowser, wachtkamer vóór het laden, opening samen (#1709, #1711; v077-b-workers): Hosten en Joinen openen direct de
  wachtkamer, het laadscherm meldt voortgang, de knop Opening overslaan werkt per speler, host weg tijdens het laden brengt
  gasten terug naar de Serverbrowser met melding (of verder op het eigen spel als hun wereld al laadt); de opening begint bij een gast
  niet ca. 54 s later. Z: `opening-menu`, `joinlaad`, beelden.
- [ ] Laatste layout van de Serverbrowser (rijlayout), Kies savegame met bestaande saves, controller op de Serverbrowser, echte brokers over
  internet (v076-straatleven). Z: `opening-menu` voor de layout; de rest met de hand of door de eigenaar.
- [ ] Parallelle verhalen (#1710; v077-b-scene): J/N-kaart op `vgnodig`, "Samen met ..." en "Mijn eigen verhaal" in Spelers (Tab, pauzemenu,
  wachtkamer), filmpjes en het paneel alleen naar de eigen groep, de wereld loopt door als iemand buiten de groep zit, het groepsuur in de HUD,
  hostwissel met hernummering op naam, NPC's en voertuigen van missies met groep en run (geen dubbele spawn). Z: handmatig (geen suite).
- [ ] Open uit #1710: botsing en verkeer rond een missievoertuig van een andere groep; hostwissel midden in twee groepsketens.
- [ ] Missies samen in echte vensters (v076-perf-structuur): M09, M10 en M28 (op 19-12 niet te beoordelen), de stappen zelf (rijden, schieten),
  een gast die het filmpje van de vorige opdracht nog kijkt mist de uitnodiging, een spelbotronde M02+ met 2 gasten; de opening gaat
  na ca. 8 s naar M01 (7c93d17e2). Z: `missiesamen` met alle codes, spelbot.
- [ ] E bij een startpunt in een voertuig (#1707; v076-laden en v076-samen): fiets, boot, heli (na landen), passagier; geen scène voor de groep;
  een gast in een eigen opdracht stapt te voet in een voertuig; een herhaald scènepakket speelt niet twee keer; hostwissel tijdens een scène;
  een scène-lus met echte rendering bij twee gasten. Z: handmatig, `meerijdengast`.
- [ ] Samen rijden (v076-samen): gast bestuurt, tweede gast rijdt mee en stapt uit (suite `meerijdengast`, #1560); de host als meerijder in het
  voertuig van een gast is een vervolgissue. Z: `rijden`, `meerijdengast`.
- [ ] Host-only-pakket (#1559, #1561, #1562, #1563, #1566, #1607, #1609, #1603, #1643, #1569, #1558; v077-s-host1): een weggestemde host wacht tot de
  wedstrijd klaar is (#1607); kicken is een stemming. Z: `overname`, `net`, handmatig voor de stem.
- [ ] Activiteiten per speler (#1564 e.a.; v077-s-host2): Fjord van een gast (E bij de plek met eigen snackwagen, wagen en luik, volger bij de ander,
  kassa), duels, kermis, konvooi. Z: `venster`, handmatig voor de Fjord.
- [ ] Loopbaanhandel en oogstwedstrijd (#1380, #1476; v077-s-loopbaan). Z: `boeren`.
- [ ] Verbinding (v076-web): soak van 30 minuten in echte tijd met drie echte clients; WebRTC onder echte netwerkomstandigheden. Z: `duurtest`,
  `--samen=volledig`; WebRTC alleen op `route kamer`.

**Prestaties en wereld**
- [ ] Scène-census (v077-b-scene-2, standvast): census voor en na (`?perfoff=standvast` als A); walk, held en kinds.* binnen `scenebudget_limits.json`;
  matrixwandeling-ms en wall p95 gepaard; visueel: een geparkeerde auto die gaat rijden, een deur of wiel dat later gaat bewegen, een gast-voertuig. Z: perf, census.
- [ ] Werkers (v077-b-workers-2): A/B `?perfoff=werkerbouw` en `?perfoff=framesnijder`: streaming-aandeel op de hoofdthread en hitches bij
  inrijden van de stad en de provincie (`workers.jobs.tilePrep`, `tileDecode` in de perf-json); een gestreamde tegel geeft dezelfde gebouwen,
  wegen en water (geen dubbele meren, Hoeksmeer); het worker-bestand uit `workers/` laadt via het `app:`-schema zonder CSP-fout; een gast ziet dezelfde tegels.
- [ ] Sim-kern (v077-b-sim-2): routes (A*) voor wandelen, rijden en de reisplanner gelijk met en zonder `?perfoff=simkern`; verkeer volgt en remt als
  voorheen (rijen, kruispunten, opleggers, politie); botsing met gebouwen en terreinhoogte gelijk; voetgangers stappen weg, dieren schrikken,
  de menigte (`farcrowd`) staat goed; frametijd met en zonder. Niet gedraaid door gebrek aan wereld: `aiopts_sim_test`, `junction_sim_test`,
  `verkeer_alloc_test`, `drive_audit`, `navgraph_test` (draai ze met `GAME_WORLD=<stage>\world`).
- [ ] WASM (v077-a-wasm): het laden van de `.wasm` via het `app:`-schema en `document.baseURI`, CSP `wasm-unsafe-eval`, de stage-stap `stageWasm`,
  terugval op JS met `?perfoff=wasm`, fps.
- [ ] Laden en geheugen (v076-laden): `GDE_V8_CACHE` (#1594), de GC-logsamenvatting (#1613) en de metingen van #1008, #1317, #1548, #1588, #1589. Z: perf, stille meting.
- [ ] De glyph-observer pauzeert bij een verborgen venster (f149c6761, v077-s-voetbal): geen haperingen of verdwenen tekst na terugkeer.

**Beeld, gehoor en besturing (nog niet bekeken)**
- [ ] Seinpalen en stopmarkers (#1695, #1632) en het fotokader met K (#1678) (v076-sport); de wegwijzer-paddenstoel (#1694).
- [ ] Interieurs (v076-straatleven): liftrit en deurplaatjes en belpaneel van de woontoren (#1408, #1556, #1402), de politietip op het adres (#1677), de
  handeling en het vervolg bij straatscènes (#1681).
- [ ] UI (v076-wereld): AZERTY-knop (#1616), konvooiklok in de voortgangsregel (#1687), waarom-icoon op de statuskaart (#1675), haak `voetpadRijden` (#1679).
- [ ] Voertuigen (v077-s-voertuigen): werkcruise en gidslijn (#1633), ritkaartje en moeheidsrand (#1630, #1687), navigatiezinnen en TTS-lijst (#1574, #1577).
- [ ] Toegang (v077-s-toegang): heli-klok Meer tijd (#1655), narratie zonder dubbeling en aanraakgrootte (#1656), buurtgroet (#1642), duck, wegdek en sirenes (#1649, #1651).
- [ ] Economie en bezit: dagmeting met verhaalstappen, prestaties en km (#1683, #1623), bijbaandoelen met plaatsnaam (#1682, #1620), klanttevredenheid (#1102),
  getuigen (#1680). Snelwissel van kleding op controller en aanraking vraagt een besturingsreview.
- [ ] Verhaal (v076-sport): zijverhalen (#1621), frase per streek en bankjesboek (#1641), Loket-nasleep (#1615), honderd stiltes (#1658): tekst en gehoor, met TTS.

**Gate en borging**
- [ ] De elf wereldtests die op 19-12 een timeout kregen (akte1_doelen, akte2_doelen, akte3, barge, boat_waypoint, coop_licht, corridor, flat_goals,
  grass_water_paved, minigames en lane_direction) apart en met een ruimere limiet, en `province_test` apart (ca. 90 min).

## 6. Na de ronde

1. Open `rapport.md` en `beelden.html`. Elke FAIL en TIMEOUT: eerst `stap.log` van die stap lezen, dan beslissen of het een spelbug is of
   een artefact (bot, drukte, een bedekt venster).
2. Zet de uitslag als comment op #1460 (gedaan, open, nog niet bekeken) en per issue uit de afvinklijst een regel. Wat HANDMATIG, SKIP of niet
   bekeken is, staat als "niet getest".
3. Bugs: een issue met label `bug`, impact- en kostenlabel, met de stap en het pad naar het bewijs.
4. Perf: de gepaarde tabel van `perf/ab-*/stap.log` in het issue van de schakelaar; een schakelaar die niets doet of slechter is, gaat uit of terug naar de squad.
5. Daarna pas de releasegate (4f). Geen push, merge, tag of release in deze ronde.

## 7. Valkuilen (uit eerdere rondes)

- Een slot dat verweesd achterblijft: `node scripts/lib/electronrunner.cjs --status` en `--opruimen`. Dood een wrapper nooit met een kill terwijl hij
  een slot heeft.
- `run.mjs` van de spelbot weigert te starten zolang er ergens een Electron draait; het script gebruikt daarom `--force` binnen zijn eigen slot.
- `GDE_GAME_DIR` met backslashes. Een tweede stage naast een draaiende run in een nieuwe map; verwijder een `build-*` nooit terwijl een run hem gebruikt.
- `restage.mjs` op een oudere basis mist nieuwe exports van `version.js`; gebruik in dat geval een verse stage.
- `--stil` dempt alle geluid; voor geluidschecks (`--audio-graph`) niet gebruiken.
- Een Escape zonder open paneel opent het pauzemenu en vervuilt de volgende stap van een featuretest.
- Eén Electron-instantie tegelijk is de norm; deze ronde heeft de uitzondering van de Samen-spelen-test (zoveel instanties als spelers).
- Geen bestanden met `.env` lezen of printen; de TTS-sleutel is niet nodig in deze ronde.

## 8. Bestanden

- `scripts/qa/electron_ronde.mjs`: de orkestratie (plan, slot, limieten, opruimen, rapport, beeldpagina).
- `scripts/qa/doorloop.mjs`, `doorloop_lib.mjs`, `doorloop_test.mjs`: de analyse, het rapport en de test van onderdeel (g); de fase staat in `scripts/coop/coop.page.js` (`doorloop`) en de suite in `scripts/coop/testbank.mjs`.
- `scripts/qa/electron_ronde_census.page.js`: het perf-script voor de scene-census.
- `scripts/qa/electron_ronde_test.mjs`: de test van het plan, de beoordeling, de beeldpagina en het opruimen (zonder Electron).
- Hergebruikt: `scripts/coop/testbank.mjs`, `scripts/bot/run.mjs`, `scripts/perf/abroutes.mjs`, `run.mjs`, `stille_meting.mjs`, `nodecensus.mjs`,
  `scripts/release/perf_preflight.mjs`, `scripts/kwaliteit/beeldregressie.mjs`, `scripts/ui_shots.mjs`, `scripts/qa/visual_issues.mjs`, `desktop/build.mjs`.
