# Kwaliteitsronde 0.70: wereld, laden en prestaties (09-12)

Scorekaart voor #1460, fase 1 (meten en bewijzen). Branch `kw-wereld-prestaties-09-12`, gemaakt vanaf origin/main 5caaeda3f.

## Hoe er gemeten is

- **Echte Windows-portable-exe 0.69.0** (`Downloads/GDE-Groningen-0.69.0-windows-portable.exe`, 575 MB) met een wegwerpprofiel in de worktree (`GDE_DEV=1`, `GDE_TEST_PROFILE`), twee keer gestart met hetzelfde profiel. De geïnstalleerde app en poort 9000 zijn niet aangeraakt.
- **Eigen stage van main** (JS van 5caaeda3f, wereld van `ux-d-01-12`, gebouwd 01-12) in Electron 45 met `--in-process-gpu`, 1280x720, kwaliteit Hoog, zichtafstand Normaal:
  - `.scr/kw.page.js` (eigen meting): 8 sprongen door de provincie met stills op 0,3 s, 2 s en "klaar", contextverlies met herstel (`WEBGL_lose_context`), close-ups van gevels, heap en `renderer.info`;
  - `scripts/qa/popin.mjs --view=normaal` (routes foot, a7, cdrive, dorp, heli);
  - een opstartmeting met `--url-flags=warm` (de opwarmfase van een echte speler).
- **Machine: niet stil.** CPU 67 tot 100 %, 0,3 tot 2,2 GB vrij geheugen, 4 tot 8 andere Electron-processen van andere sessies tijdens elke meting (per run genoteerd hieronder). RTX 3060, i7-11700KF. **Alle frametijden hieronder zijn daarom alleen relatief bruikbaar**; ze zeggen niets over de fps op een gewone pc. Tellingen (wat er openstaat, LOD-gaten, uploads, heap, start-tijd van het uitpakken) zijn wel bruikbaar.
- Node-tests (46 stuks rond streaming, tegels, LOD, laden, lekken, z-fighting): 45 groen; `tileworld_test` faalt alleen omdat de worktree geen `data/cache/province` had (omgeving, geen fout). `scripts/zfight_audit.mjs` haalde de 9 minuten niet op de drukke machine en is afgebroken.

## Cijfers (1 = slecht, 5 = op het niveau van de referentie)

| punt | cijfer | kern |
|---|---:|---|
| (a) beeld | 2,5 | Pop-in bij aankomst en bij hard rijden is goed zichtbaar; wegen in Ommeland-dorpen ontbreken nog na 30 s; een grijs-zwart blok in Uithuizen; harde naad in het gras vanuit de heli. Goed: geen z-fighting gezien op de gevel-close-ups, de stad zelf staat er dicht en vol. |
| (b) geluid | – | Niet bekeken: alle runs met `--stil` (geluidsdecodering telt daardoor ook niet mee in de laadtijden). |
| (c) flow / softlock-vrij | 3 | Geen vastloper, geen val door de wereld gezien. Contextverlies herstelt in ca. 5 s met een nette donkere sluier (geen crèmekleurige flits meer). Maar het laadscherm en de opwarmfase laten de speler binnen terwijl de wereld nog niet klaar is (vaste grenzen van 10 en 12 s). |
| (d) Samen spelen | – | Niet bekeken (geen tweede speler gestart). |
| (e) prestaties / laden | 2 | Portable-exe: 186 tot 356 s tot het spel draait, tegen 19 tot 38 s voor dezelfde code uitgepakt. Eerste 10 s na het laden: 8,7 fps gemiddeld met haperingen tot 1,3 s. Heap 2,7 tot 3,1 GB. |
| (f) diepte en plezier vs. referentie | 2 | De referentie heeft geen zichtbare opbouw en geen haperingen bij laden of hard rijden; hier zie je de wereld opbouwen (wegen, gevels, verre blokken) en voel je de haperingen bij elke nieuwe tegel. |

## Metingen

### Opstarten (Windows, #1459)

| run | andere Electron | spawn tot spel klaar (`__debug`, +14 s vaste wacht van de testhaak) | spawn tot "speelbaar" volgens de pagina |
|---|---:|---:|---:|
| exe 0.69.0, eerste start, leeg profiel | 8 | 356 s | 363 s (zonder opwarmfase, zie onder) |
| exe 0.69.0, tweede start, zelfde profiel | 4 | 187 s | 219 s (laadscherm "Naar Concordiabuurt" stond toen nog) |
| eigen stage, uitgepakt (`electron.exe`), met opwarmfase | 7 | 19 s | 38 s |

- Twee minuten na de start van de exe draaide er nog geen enkel Electron-kindproces en groeide `%TEMP%\GDE-Groningen` (759 MB): de portable-exe pakt zich bij **elke** start opnieuw uit (ook bij de tweede start, met `unpackDirName` vast). Dat is het overgrote deel van de wachttijd; de exe is niet ondertekend, dus de virusscanner bekijkt alles opnieuw. 0.64.0 was 492 MB, 0.69.0 is 575 MB.
- Het verschil "per beeldscherm" uit #1459 is hiermee niet verklaard en niet gereproduceerd (één scherm).
- In de uitgepakte run liep de opwarmfase (`startWarm`) tegen zijn grens van 10 s aan (10.093 ms): wat niet af was, bouwt verder achter het spel. De stappen: kaart 2,1 s, wereld 10,0 s, systemen 11,3 s, buurt 14,2 s, shaders 24,2 s, beeld 35,7 s (ms sinds navigatie). `filmLicht` 6,0 s, `roadsReady` 16,8 s.
- De eerste 10 s na het laden (uitgepakt): 87 frames, p50 50 ms, p95 333 ms, max 1.283 ms, 46 frames boven 50 ms. Drukke machine, maar de staart (seconden) is de opening van #1046.

### Aankomst na een sprong (8 plekken, `kw.page.js`, 5 andere Electron)

Het laadscherm is in deze meting verborgen, zodat je ziet wat erachter gebeurt. "klaar" = gebouwen, wegen en tegelrij leeg (oude definitie); "nieuw" = `readyCounts().total === 0` (#1354).

| plek | klaar (ms) | nieuw (ms) | open na 30 s | slechtste frame | heap na |
|---|---:|---:|---|---:|---:|
| Groningen | – | 24.125 | – | 152 | 1.622 MB |
| Delfzijl | niet in 30 s | niet in 30 s | 106 wegen | 425 | 2.629 MB |
| Pieterburen | 6.393 | 6.393 | – | 64 | 2.736 MB |
| Winschoten | niet in 30 s | niet in 30 s | 24 wegen | 239 | 1.889 MB |
| Stadskanaal | 19.317 | 20.189 | – | 160 | 2.292 MB |
| Uithuizen | niet in 30 s | niet in 30 s | 192 wegen | 1.287 | 2.726 MB |
| Haren | niet in 30 s | niet in 30 s | – (eind wel leeg) | 124 | 1.411 MB |
| Leek | 12.147 | 12.147 | – | 62 | 1.547 MB |

Het laadscherm van een sprong sluit na hoogstens `MAX_S` = 12 s (loadlogic.js). In 5 van de 8 sprongen was de buurt na 30 s nog niet klaar, dus een speler op een trage of drukke pc loopt de wereld in terwijl die nog bouwt. Wegen komen het laatst (wegtegels per beeld begrensd).

### Pop-in onderweg (`popin.mjs`, view Normaal, 1 andere run tegelijk plus 4 tot 6 Electron van anderen)

| route | km | zichtbare pop-in | binnen 60 m | per km binnen 60 m | LOD-gaten | wissel naar niets | detail te laat | frametijd p50 / p95 / max (ms) | heap |
|---|---:|---:|---:|---:|---:|---:|---:|---|---:|
| foot (binnenstad te voet) | 0,15 | 1.138 | 236 | 1.595 | 0 | 2 | 0 | 66 / 124 / 1.782 | 1.566 MB |
| a7 (auto, 107 km/u door de stad) | 1,54 | 1.864 | 609 | 395 | 3.428 | 380 | 677 | 90 / 174 / 605 | 1.491 MB |
| cdrive (centrum per auto) | 0,42 | 1.630 | 323 | 766 | 0 | 0 | 295 | 68 / 123 / 377 | 2.187 MB |
| dorp (Zuidbroek) | 0,42 | 1.359 | 534 | 1.270 | 0 | 0 | 0 | 56 / 98 / 207 | 3.137 MB |
| heli (60 m) | 1,00 | 479 | 61 | 61 | 0 | 0 | 0 | 44 / 83 / 738 | 1.533 MB |

Op de a7-route heeft in de band 60 tot 140 m maar 31 % van de gebouwen de juiste versie (te voet 99,8 %). Geen zwarte frames, geen tweede-orde uploadhaperingen (`upHitch2` 0 of 1), 5 tot 66 nieuwe shaderprogramma's per route tijdens het spelen.

### Contextverlies (#1032)

- Verlies: binnen 250 ms een donker scherm met "Het beeld is even weg. Een moment, Grunn komt terug." Geen crèmekleurige flits.
- Herstel na 1 s gevraagd, context terug na 4,1 s. 0,5 s daarna staat er onder de half doorzichtige sluier een **lege wereld** (alleen lucht, mist en de HUD); na 5 s staat alles er weer. `renderer.info`: geometrieën 3.394 naar 490, texturen 338 naar 80, programma's 436 naar 144: alles wordt opnieuw naar de GPU gestuurd, met frames tot 667 ms (p99) in de 5 s erna.

### Vallen en z-fighting

- 20 s lopen in de stad: speler nooit onder de grond (min. verschil 0,0 m). Maar de speler kwam maar 26 m ver (de toetsinjectie werkte half): **zwakke test**.
- Vier gevel-close-ups in de binnenstad (stilstaand): geen flikkerende vlakken gezien. Flikkering in beweging is niet bekeken.

## Top-10 problemen (gerangschikt op spelerimpact)

| # | wat | waar | bewijs | grootte | issue |
|---|---|---|---|---|---|
| 1 | De Windows-portable-exe doet 3 tot 6 minuten over het starten, ook bij de tweede start; bijna alles is het uitpakken van 575 MB naar %TEMP% (uitgepakt: 19 tot 38 s). Spelers denken dat het spel hangt. | `desktop/package.json` (`win.target: portable`) | tabel Opstarten; `.scr/start/exe069-*` (niet in git) | M (keuze: NSIS-installer of zip naast de portable; ondertekenen) | #1459 |
| 2 | In Ommeland-dorpen staan de wegen 30 s na aankomst nog niet (Delfzijl 106, Uithuizen 192, Winschoten 24 open): de gele route loopt over gras, klinkers ploppen later in. | streaming wegen (`scene3d.js`, `roadsurface.js`) | beeld 01, 02, 03, 04; tabel Aankomst | L | #1354, #1016 |
| 3 | Hard rijden door de stad: LOD-gaten (3.428 gat-monsters, 380 wissels naar niets, 677 keer detail te laat), band 60 tot 140 m 31 % goed. | farlod en detailstraal bij snelheid | `popin-kw.json` route a7 | L | #1016, #1354 |
| 4 | Haperende opening: de eerste 10 s na het laadscherm 8,7 fps met frames tot 1,3 s; de opwarmfase loopt tegen zijn grens van 10 s. | `main.js` warm(), `START_WARM_MS` | tabel Opstarten (uitgepakt) | M | #1046, #1052 |
| 5 | Het laadscherm en de opwarmfase laten de speler binnen na een vaste tijd (12 en 10 s), ook als de buurt nog niet klaar is. De opwarmfase telt bovendien ontbrekende tegels niet mee: `open` in `main.js` (r. 541) gebruikt `rc.gpu + rc.lod + rc.population`, niet `rc.data`/`rc.colliders`, en de voorwarm-lijst (`stepPrewarm`) wordt gemaakt uit wat er op dat moment al geladen is. Zijn de tegels nog niet binnen, dan is de buurt "rustig" en gaat het scherm weg. | `main.js` warm(), `loadlogic.js` `MAX_S`, `scene3d.js` `stepPrewarm` | code gelezen; tabel Aankomst (5 van 8 niet klaar in 30 s) | S (tegels meetellen) tot M (grens laten afhangen van de grond onder de speler) | #1354, #1292 |
| 6 | Heap 1,0 GB bij de start, 2,6 tot 2,7 GB na een paar sprongen, 3,1 GB in de dorpsroute: boven het doel van 2,2 GB. | geheugen tegels, gebouwen | tabellen Aankomst en Pop-in | L | #1040, #1065 |
| 7 | Na contextverlies staat er een paar seconden een lege wereld onder de half doorzichtige sluier, daarna komt alles in 5 s terug met haperingen. | `gpuherstel.js` (sluier), three.js herupload | beeld 06; sectie Contextverlies | M (sluier dekkend tot de wereld weer getekend is) | #1032 |
| 8 | Uithuizen, Kerkplein: een groot grijs blok met zwarte vlakken zonder gevel of textuur, ook na 30 s. | gebouw of landmark op [6853, -21038] | beeld 05 | S tot M (oorzaak onbekend) | nieuw |
| 9 | Vanuit de heli (60 m) is het platteland kaal en mistig, met een harde rechte kleurnaad in het gras. | terrein en verre LOD platteland | beeld 09 | M | nieuw (raakt #1016) |
| 10 | De camera schuift bij stilstand in een metgezel (Delfzijl: in Tessa's hoofd) of in een struik (stad); verre gebouwen zijn grijze blokken in de mist. | camera-botsing, farlod | beeld 08; `.scr/start/kw/kw-Delfzijl-0s3.jpg` | S | nieuw (ander systeem: camera) |

Beeld 07 (een lege vlakte direct na de start van de exe) komt uit een testrun **zonder** opwarmfase (`--stil` zet die uit) en is dus geen bewijs voor spelers; het laat wel zien wat een speler krijgt als de opwarmfase niets te wachten heeft (punt 5).

## Wat ik niet heb kunnen bekijken

- Fps op een stille machine (er draaiden de hele tijd 4 tot 8 andere Electron-processen); dus ook geen uitspraak over #1039, #1015 (AMD), #1052 (bisect) of de frametijd-norm.
- De webversie (vergelijking uit #1459) en het verschil per beeldscherm.
- Geluid (alle runs `--stil`) en de geluidsdecodering in de laadtijd (#1008).
- Samen spelen (host en gast, aansluiten tijdens het laden).
- Een duurtest van 10 minuten op lekken (`scripts/perf/leak_soak.mjs`): niet gedraaid wegens slottijd.
- Z-fighting in beweging en de statische audit (te traag op de drukke machine); #917 en #1076 niet hertest.
- Vallen door de wereld onderweg (auto, fiets, heli landen); de looptest kwam maar 26 m ver.
- #1444 (kale vlakte na arrestatie): niet gereproduceerd of geprobeerd.
- De eerste start van de exe met opwarmfase (de eerste meting had hem uit; de tweede had hem aan).

## Voorgestelde polish-volgorde

1. **Startduur Windows (#1459):** besluit van de eigenaar nodig: naast de portable een NSIS-installer of zip (pakt één keer uit), en ondertekenen. Grootste winst voor elke speler, weinig code.
2. **Laad-poort eerlijk maken (#1354, punt 5):** de opwarmfase en het sprong-laadscherm tellen ontbrekende tegels en wegen rond de speler mee en gaan pas weg als de grond, de wegen en de gebouwen binnen ca. 150 m staan; de vaste grens alleen voor het verre werk. Klein begin: `rc.data + rc.colliders` meetellen in `main.js`.
3. **Wegen sneller in dorpen (#1354, punt 2):** wegtegels rond de speler voorrang geven op verre gebouwen; meten met dezelfde 8 sprongen.
4. **LOD bij snelheid (#1016, punt 3):** detailstraal en verre LOD vooruit laden in de rijrichting; meten met popin a7.
5. **Opening zonder haperingen (#1046):** shaders en texturen van de startbuurt binnen het laadscherm af; meten met de eerste 10 s.
6. **Contextherstel (#1032):** sluier dekkend houden tot de wereld weer staat.
7. **Geheugen (#1040):** pas na 2 tot 5, want die veranderen het profiel.
8. Losse beeldfouten: Uithuizen (punt 8), naad in het gras (punt 9), camera in metgezel (punt 10).

Herhaal alle metingen op een stille machine voordat er fps-conclusies worden getrokken.

## Beelden

`docs/kwaliteit-0.70/beeld/wereld-prestaties/`:

1. `01-winschoten-0s3-alleen-gevelreclame.jpg`: 0,3 s na de sprong: alleen reclameborden en terrasmeubels, geen gebouwen (laadscherm verborgen).
2. `02-winschoten-30s-geen-weg.jpg`: 30 s later: gebouwen staan, de weg onder de route ontbreekt nog.
3. `03-delfzijl-0s3-gras-waar-klinkers-komen.jpg` en `04-delfzijl-2s-klinkers-ploppen-in.jpg`: het wegdek verschijnt tussen 0,3 en 2 s.
4. `05-uithuizen-kerkplein-grijs-zwart-blok.jpg`: grijs blok met zwarte vlakken.
5. `06-contextherstel-0s5-lege-wereld.jpg`: lege wereld onder de sluier, 0,5 s na herstel.
6. `07-exe069-start-zonder-opwarmen-leegte.jpg`: exe 0.69.0 zonder opwarmfase (testrun).
7. `08-stad-verre-lod-blokken-camera-in-struik.jpg`: grijze verre blokken links, camera in een struik.
8. `09-heli-60m-kaal-platteland-naad-in-gras.jpg`: heli op 60 m: kaal, mistig, naad in het gras.

De ruwe uitvoer (JSON, alle stills, logboeken) staat in `.scr/` van deze worktree en is niet gecommit.
