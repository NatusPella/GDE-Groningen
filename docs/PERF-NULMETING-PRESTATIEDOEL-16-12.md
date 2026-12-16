# Nulmeting prestatiedoel gemiddelde Steam-pc (16-12)

Hoort bij ADR [0074](../.specs-fire/standards/adr/0074-prestatiedoel-gemiddelde-steam-pc.md). Gemeten met `scripts/perf/perfdoel.mjs` op een gestagede game
(wereld van een andere recente build, `GDE_PREBUILT_WORLD`), commit `db8e09020`; de ijkscripts (`throttle_ijk.mjs`) en de profielen kwamen daarna op dezelfde branch.

## Wat er gemeten is

- **Doel:** p50 <= 16,7 ms, p99 <= 20 ms, geen frame > 33,3 ms (teller bij > 33,4 ms), High en Ultra, 1080p. Zie de ADR.
- **Machine:** i7-11700KF (16 threads), RTX 3060, 17 GB, 60 Hz-scherm van 1920x1080, Windows. Ruwe rapporten staan in `docs/perf-nulmeting-16-12/` (`perfdoel-rapport.json` en `.md`, `perfdoel-meta.json`, `throttle-ijk.json`, `gevoeligheid-rapport.json`).
- **Alle routes van `run.mjs`:** foot (koude start, informatief), ring, heli, a7, platteland, spoor, varen, wandel, staan, druk, nacht, regen, pause en sheet
  (menu's open over de stad). 20 s per route, a7 60 s, platteland 40 s, staan 25 s.
- **Vier runs:** Ultra en High, elk ongethrottled (1x) en met CPU-throttle 1,5x. Elke run met `--stil`: de machine was stil (CPU 1 tot 9%, **geen andere Electron**, zie
  `andereElectron` in `perfdoel-meta.json`).
- **Autoresolutie uit, adaptieve simulatie vast op niveau 0**, geen hitchsonde (zie "Meetoverhead").
- **Venster:** het canvas is **1904x993** (91% van de pixels van 1920x1080): een venster op een 1080p-scherm kan niet groter (kader en titelbalk); een groter
  `--window-size` helpt niet. De GPU-last is daardoor ruwweg 9% te laag. Het rapport meldt dit bij elke run.

## De tabel: p50 / p99 / max in ms (percentage frames > 33,3 ms)

| route | High 1.5x | High 1x | Ultra 1.5x | Ultra 1x |
|---|---|---|---|---|
| foot (inf.) | 66.7 / 116.7 / 250 (99.3%) | 33.3 / 66.7 / 83 (29.3%) | 66.7 / 133.3 / 233 (100.0%) | 33.3 / 66.7 / 100 (30.4%) |
| ring | 50.0 / 116.7 / 150 (90.3%) | 16.7 / 66.6 / 67 (10.3%) | 66.6 / 116.7 / 167 (98.1%) | 33.3 / 166.7 / 700 (17.8%) |
| heli | 50.0 / 116.6 / 433 (70.8%) | 16.7 / 66.7 / 233 (15.3%) | 50.0 / 133.3 / 317 (80.7%) | 16.8 / 50.1 / 150 (12.6%) |
| a7 | 50.1 / 350.0 / 550 (87.4%) | 33.3 / 66.8 / 550 (20.6%) | 66.6 / 316.6 / 900 (86.6%) | 33.3 / 83.4 / 367 (20.3%) |
| platteland | 50.0 / 333.3 / 483 (83.2%) | 16.7 / 50.1 / 317 (6.4%) | 50.0 / 250.0 / 433 (79.4%) | 16.7 / 66.7 / 367 (11.4%) |
| spoor | 66.6 / 183.3 / 450 (93.9%) | 33.3 / 83.4 / 183 (27.8%) | 66.7 / 416.6 / 483 (93.3%) | 33.3 / 100.0 / 400 (27.4%) |
| varen | 50.0 / 116.7 / 350 (78.6%) | 16.7 / 33.4 / 283 (4.3%) | 50.0 / 116.7 / 417 (77.5%) | 16.7 / 33.4 / 267 (3.4%) |
| wandel | 50.0 / 300.0 / 650 (80.7%) | 33.3 / 66.6 / 150 (18.8%) | 83.3 / 533.4 / 550 (97.2%) | 33.3 / 116.6 / 200 (24.1%) |
| staan | 50.0 / 100.0 / 283 (96.1%) | 33.2 / 50.0 / 400 (12.2%) | 66.6 / 100.0 / 317 (98.3%) | 33.3 / 49.9 / 83 (23.3%) |
| druk | 66.7 / 116.8 / 167 (99.0%) | 33.3 / 50.0 / 67 (28.5%) | 66.7 / 166.6 / 350 (99.7%) | 33.3 / 50.1 / 67 (32.9%) |
| nacht | 66.7 / 133.4 / 200 (99.3%) | 33.3 / 50.1 / 67 (29.5%) | 66.7 / 100.0 / 183 (100.0%) | 33.3 / 50.0 / 67 (24.5%) |
| regen | 66.6 / 133.3 / 150 (99.7%) | 33.3 / 50.1 / 83 (23.2%) | 66.7 / 116.7 / 167 (99.3%) | 33.3 / 50.1 / 183 (25.1%) |
| pause | 33.3 / 49.9 / 50 (10.6%) | 16.7 / 16.8 / 33 (0.2%) | 33.3 / 66.7 / 117 (29.1%) | 16.7 / 33.4 / 33 (0.8%) |
| sheet | 16.7 / 33.4 / 34 (2.4%) | 16.7 / 16.8 / 33 (0.2%) | 16.7 / 50.0 / 100 (9.3%) | 16.7 / 33.3 / 34 (0.3%) |

Lees: "33,3 / 66,7 / 83 (29,3%)" is p50 33,3 ms, p99 66,7 ms, max 83 ms, en 29,3% van de frames boven 33,3 ms.

## Hoever zitten we van het doel

- **Het doel wordt op geen enkele route gehaald**, ook ongethrottled niet, op beide kwaliteiten. Op het referentieprofiel (1,5x) haalt 0 van 13 routes het doel.
- **Ongethrottled** (de eigen machine, een RTX 3060 met een i7-11700KF): p50 ligt op de meeste routes op 33,3 ms (30 fps); alleen `heli`, `platteland`, `varen` (en `ring` op High) halen
  p50 = 16,7 ms. Ook die halen p99 en het max niet. Over de elf speelroutes (zonder foot en de menu's) ligt p99 op 33 tot 167 ms, het max op 67 tot 700 ms en is 3 tot 33% van de
  frames langzamer dan 33,3 ms. De menu's (`pause`, `sheet`, geen wereld in beweging) halen p50 en p99, maar hebben ook 2 tot 9 frames > 33,3 ms in 20 s. Het doel is dus niet alleen een kwestie van de zwakkere CPU: het spel haalt 60 fps op 1080p nergens stabiel op de eigen machine.
- **Op 1,5x** loopt p50 op naar 50 tot 67 ms (15 tot 20 fps) en is 70 tot 100% van de frames te traag (zie de kanttekening bij de ijking hieronder: de CDP-throttle
  maakt het werk van de hoofdthread meer dan 1,5x trager, dus dit is een pessimistische bovengrens van wat een 1,5x zwakkere CPU geeft).
- High en Ultra liggen dicht bij elkaar: het verschil zit in de tekenafstand en in de GPU-kant, niet in een andere ondergrens. `Ultra` is op de zwaarste routes
  (a7, spoor, wandel) merkbaar slechter in het max en p99.
- De werktijd van de hoofdthread per frame (`werktijd gemiddeld`) is ongethrottled **20 tot 28 ms** op de stadsroutes; het budget voor 60 fps is 16,7 ms. Dat is
  de directe oorzaak van p50 = 33,3 ms: **de hoofdthread is de bottleneck, niet de GPU** (GPU gemiddeld 19 tot 30 ms is een bovengrens, inclusief wachten; de
  `pause`-route met alleen de GPU-last van de scène haalt 16,7 ms).

## Grootste posten per route (CPU-profiel, input voor de andere perf-squads)

Profiel van 15 s per route op Ultra, ongethrottled, 1080p, `GDE_PROFILE_INTERVAL=500` µs, `scripts/perf/categories.mjs` en `selftime.mjs` op de
`.cpuprofile`-bestanden van `perfdoel.mjs --profile=...`. De profielen zijn genomen **met** de hitchsonde aan (de sonde zelf is 11% van de a7-profielen,
zie "Meetoverhead"); de verdeling is dus ruwweg goed, de absolute tijden zijn te hoog. Percentages van de bezette hoofdthread.

| route | render (scene3d, postfx, GL) | simulatie/AI | streaming en geometrie | rest van de spelcode | GC |
|---|---|---|---|---|---|
| ring | 31% | 11% | 9% | 37% | 2% |
| heli | 29% | 8% | 13% | 38% | 1,5% |
| a7 | 35% | 8% | 12% | 32% | 4% |
| platteland | 38% | 9% | 11% | 29% | 2% |
| spoor | 39% | 8% | 11% | 29% | 2% |
| varen | 42% | 10% | 9% | 26% | 1% |
| wandel | 51% | 9% | 9% | 23% | 1% |
| staan | 48% | 12% | 5% | 26% | 1% |
| druk | 45% | 11% | 5% | 27% | 3% |

Wat per route opvalt (zelftijd, bovenste functies):

- **Alle stadsroutes:** `updateMatrixWorld` en `projectObject` van three.js (2 tot 6,5% elk) en `(program)`; de scène wordt elke frame volledig doorlopen. Op `staan`
  (de stilstaande camera in de stad) is dat het grootste los blok: 6,5% + 4,9%.
- **a7 en spoor:** `bufferData` en `bufferSubData` (a7 5,4% + 4,6%, spoor 6,9% + 1,4%) en GC (a7 3,9%): geometrie-uploads tijdens het rijden; hier raakt het de
  squads A (voertuigen/traffic) en B (spoor/minimap) direct.
- **wandel:** `bufferSubData` 6,1% en `bufferData` 5,0%: dezelfde uploads, bij het lopen door de stad.
- **heli:** `onRoadAmong` (`propfilter.js`, 4,5%), `spatialgrid.query` (3,0%) en `createWaterIndex` (1,7%): de gridopzoeken van de plaatsing bij het vliegen over
  nieuw terrein.
- **platteland/varen:** `updateShore` (`quaywalls.js`, 1,3 tot 2,3%) en `walkIsClear` (`companionboard.js`, 1,7%).
- **ring:** `markDryRoad` (`mapdata.js`), `pointInPolygon` en `fillPolygon` (`tilewatermask.js`): tegelverwerking tijdens het rijden.

De werktijd per frame uit de hitchsonde (secties, ms) bevestigt het beeld: `3d:render:hoofdpas+post` 4 tot 8 ms en `3d:render:voorpas` 2 tot 4,5 ms zijn op elke stadsroute de
twee grootste posten; daarna `traffic` 1 tot 2,5 ms, `hud` 1 tot 3 ms, `systems` ~1 ms, `3d:vehicles`, `3d:peds` en `police+collide` ~1 ms.

## Meetoverhead: de hitchsonde

De releasegate draait `run.mjs --hitch`. De sonde (`hitchprobe.js`) wikkelt de GL-aanroepen en kost op de eigen machine **4 tot 8 ms hoofdthreadtijd per frame**:
dezelfde routes met en zonder sonde op Ultra, stille machine:

| route | met sonde: p50 / p99 / max (% > 33,3) | zonder: p50 / p99 / max (% > 33,3) | werktijd gem. met → zonder |
|---|---|---|---|
| ring | 33,3 / 83,3 / 200 (25,5%) | 16,7 / 50,0 / 67 (9,1%) | 27,3 → 20,2 ms |
| staan | 33,3 / 50,1 / 317 (12,4%) | 16,7 / 33,4 / 50 (4,2%) | 24,8 → 20,9 ms |
| a7 | 33,3 / 83,4 / 533 (33,0%) | 33,3 / 66,8 / 383 (19,0%) | 29,5 → 24,3 ms |
| wandel | 33,3 / 133,4 / 750 (13,9%) | 33,3 / 66,7 / 717 (9,5%) | 28,7 → 22,2 ms |

De norm van ADR 0037 en de baselines zijn met de sonde gemeten; **de prestatiedoel-meting draait daarom standaard zonder sonde** (`perfdoel.mjs --hitch` zet hem
aan). Dit raakt ook de vraag of de gate te streng is voor wat spelers zien: zonder sonde komt `ring` en `staan` op p50 = 16,7 ms uit. De GPU-tijdquery rond elke
rAF (`hook.js`) kost daarentegen niets merkbaars (zelfde runs met `--zonder-gpu`: binnen de ruis).

## Ijking van de CPU-throttle

`scripts/perf/throttle_ijk.mjs` meet hoeveel trager vast JS-werk (een rekenlus met vast aantal iteraties) echt wordt bij `--cpu-throttle=<n>`, in dezelfde Electron en
hetzelfde venster, terwijl het spel op de achtergrond draait (één run per factor, eenmalig; verhouding t.o.v. factor 1):

| throttle | aaneengesloten lus (200 ms) | vast werk per rAF-frame | korte brokken van 1 ms |
|---|---|---|---|
| 1,25x | 1,56x | 1,34x | 1,29x |
| 1,5x | 1,81x | 1,59x | 1,64x |
| 2x | 2,34x | 2,06x | 2,29x |

- De echte vertraging van puur rekenwerk is dus **ongeveer de ingestelde factor, met 0 tot 20% extra** (1,3 tot 1,8x bij "1,5x"). Eén run per factor, dus de ruis is zeker
  ±10%.
- **In het spel is het effect groter:** de werktijd per frame (`cpuAvg`) loopt van ongethrottled 16 tot 28 ms naar 42 tot 70 ms bij 1,5x (2,0 tot 2,4x; `wandel`
  Ultra zelfs 128 ms). Meer dan de ijking verklaart. **Hypothese (niet getoetst):** het spel haalt achterstand in met extra simulatiestappen per frame zodra frames
  langer duren, waardoor de werktijd per frame meer dan evenredig stijgt; dat zou ook op een echt zwakkere CPU gebeuren en is dan geen meetfout maar een echte
  spiraal. Of de simulatie dat inderdaad doet, is hier niet uitgezocht; dat is werk voor de squad die het framebudget bewaakt.
- **Gevolg voor de lezer van de tabel:** de kolom 1,5x is geen "pc die 1,5x trager is" in de zin van een lineaire schaling van de frametijd, maar het gedrag van het
  hele spel (inclusief die spiraal) bij 1,5x minder rekenkracht van de hoofdthread. Voor het doel is dat juist de eerlijke vraag. Maar het betekent ook dat de 1,5x-uitkomst
  zeer gevoelig is voor de factor; zie de gevoeligheidsmeting.
- De throttle remt alleen de renderer-hoofdthread. De GPU-process-threads, geometrie-workers (tegels, wegen) en de driver draaien op volle snelheid: de uitkomst is voor werk dat naar workers
  gaat te optimistisch en voor hoofdthreadwerk te pessimistisch als het scenario een CPU met dezelfde kloksnelheid maar minder kernen is.

### Gevoeligheid voor de factor (Ultra, zes routes, p50 / p99 / max in ms en % frames > 33,3 ms)

| route | Ultra 1.25x | Ultra 1.5x | Ultra 1x | Ultra 2x |
|---|---|---|---|---|
| ring | 66.6 / 150.0 / 283 (93.9%) | 66.6 / 116.7 / 167 (98.1%) | 33.3 / 166.7 / 700 (17.8%) | 133.2 / 300.0 / 350 (100.0%) |
| a7 | 66.6 / 133.4 / 450 (92.9%) | 66.6 / 316.6 / 900 (86.6%) | 33.3 / 83.4 / 367 (20.3%) | 116.6 / 250.0 / 567 (100.0%) |
| platteland | 50.0 / 100.0 / 400 (64.0%) | 50.0 / 250.0 / 433 (79.4%) | 16.7 / 66.7 / 367 (11.4%) | 83.4 / 316.6 / 350 (95.8%) |
| spoor | 66.6 / 383.3 / 533 (95.8%) | 66.7 / 416.6 / 483 (93.3%) | 33.3 / 100.0 / 400 (27.4%) | 116.7 / 483.3 / 533 (100.0%) |
| wandel | 66.6 / 850.0 / 950 (100.0%) | 83.3 / 533.4 / 550 (97.2%) | 33.3 / 116.6 / 200 (24.1%) | 133.2 / 250.0 / 317 (100.0%) |
| staan | 50.1 / 100.0 / 117 (96.7%) | 66.6 / 100.0 / 317 (98.3%) | 33.3 / 49.9 / 83 (23.3%) | 116.7 / 183.3 / 233 (100.0%) |

(1x en 1,5x komen uit de hoofdmeting, 1,25x en 2x uit een eigen run; ook die stil, CPU 9 en 14%, geen andere Electron.)

- **De uitslag hangt niet van de factor af:** het doel wordt al bij 1x niet gehaald, dus ook niet bij 1,25x, 1,5x of 2x. Voor het oordeel "gehaald ja/nee" is de keuze van 1,5x dus niet bepalend.
- **Wel een klif tussen 1x en 1,25x:** de werktijd per frame (`cpuAvg`) springt op `ring` van 27 naar 56 ms en op `staan` van 24 naar 54 ms bij 1,25x, terwijl 1,5x (57 en 56 ms) daar bijna
  hetzelfde geeft; 2x geeft 122 en 110 ms. Zodra frames niet meer binnen 33,3 ms passen valt p50 van 33 naar 50 tot 67 ms. Dat past bij de hypothese van de simulatiespiraal hierboven.
  Dit is het belangrijkste aandachtspunt voor de squads: een CPU die maar iets trager is dan de eigen machine, geeft in dit spel een sterk slechtere ervaring dan lineair.

## Eerlijke kanttekeningen

- **Eén machine.** Alles is gemeten op de eigen machine. De extrapolatie naar de gemiddelde Steam-pc is een afspraak (ADR), geen meting op een tweede pc.
- **Ruis.** Per route 15 tot 60 s en een enkele run per cel: p99,9 en max zijn op 600 tot 2400 frames in feite de 1 tot 3 slechtste frames. Een zeldzame hapering (tegelstreaming,
  GC) kan een route van "geen frame > 33,3 ms" naar "wel" halen. Er is niet herhaald. Een eerste reeks (met hitchsonde, terwijl andere squads Electron draaiden) is weggegooid: de machine was dan niet stil en de sonde
  vertekende de frametijden (zie boven); alleen de tweede reeks staat in dit document.
- **Sonde.** Zonder hitchsonde, met GPU-tijdquery, met 500 µs-profiel alleen in de profielrun.
- **Wereld:** de wereld van een andere recente build (`v072-s08b`), niet van deze commit.
- **Venster:** 91% van de pixels (zie boven).
- **60 Hz:** rAF-intervallen zijn gekwantiseerd op 16,7 / 33,3 / 50 ms; p50 van 33,3 betekent dat de helft van de frames een vsync mist.
