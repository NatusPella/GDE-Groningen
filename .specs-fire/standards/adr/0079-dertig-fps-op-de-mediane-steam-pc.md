# 0079 - Prestatienorm: nooit onder 30 fps op de mediane Steam-pc, lokaal gemeten en geëxtrapoleerd

- **Status:** besloten (eigenaarsbesluit 19-12-2026); **het doel is sinds 21-12 stabiel 60 fps, zie [ADR 0095](0095-stabiel-60-fps-doel.md); de harde grens hieronder blijft de poort**; **vervangt [ADR 0074](0074-prestatiedoel-gemiddelde-steam-pc.md) voor het fps-doel**; blokkerend in de perf-fase van de releasegate
- **Datum:** 19-12-2026
- **Spec:** [testing-standards.md](../testing-standards.md), [mechanica.md](../mechanica.md) ("Prestaties en kwaliteitsstanden"); verhoudt zich tot [0037](0037-perf-norm-30fps.md), [0072](0072-gate-bewijs-van-eerdere-commits-en-stille-perfmeting.md), [0075](0075-framebudget-per-deelsysteem.md)
- **Code:** `scripts/perf/referentie.json` (profielen, factoren, norm, kijkafstanden, pop-in), `scripts/perf/norm30_rules.mjs` (puur), `scripts/perf/norm30.mjs` (meting), `scripts/release_gate.mjs` (perf-fase); test `scripts/norm30_test.mjs`
- **Referentie:** [docs/REFERENTIEHARDWARE.md](../../../docs/REFERENTIEHARDWARE.md); draaiboek [docs/PERF-GATE-NORM30.md](../../../docs/PERF-GATE-NORM30.md)
- **Nummer:** gekozen na een botsingscheck over alle branches en worktrees (0077, 0078 en 0080 zijn elders bezet).

## Context

ADR 0074 legde een 60-fps-doel vast (p50 <= 16,7 ms, p99 <= 20 ms) als rapport naast de oude poort van ADR 0037 (p95 <= 37 ms). De nulmeting
(16-12) haalde dat doel op geen enkele route, ook niet op de eigen machine; de oude poort zegt alleen dat het spel niet kapot is, en ring en spoor
hadden een tijdelijke uitzondering van 52 ms (#1184). De eigenaar besliste op 19-12:

> Een stabiele 30 FPS op gemiddelde Steam Hardware Survey hardware, maar lokaal testen op deze PC en extrapoleren. Dus: dip NOOIT onder de 30 FPS.
> Het mag wel hoger zijn natuurlijk.

En dezelfde dag: de standaardstand mag lager en het benchmarkadvies mag daarop afgesteld worden, **maar met normale kijkafstanden**: geen grote pop-in
en geen kale wereld. Is de norm met die ondergrenzen niet haalbaar, dan wordt dat met cijfers gemeld, niet de ondergrens verlaagd.

## Besluit

### De norm (blokkerend)

"Nooit onder 30 fps" betekent: geen frame boven 33,3 ms in het stabiele spel. In meetbare regels, voor de **gemeten** én de **geëxtrapoleerde** frames
van het referentieprofiel, op de routes `ring`, `spoor` en `a7` (45 s per route, samen ruim 2 minuten stabiel spel):

| regel | grens | waarom |
|---|---|---|
| p99 van het frame-interval | <= 33,3 ms (+0,5 ms meetmarge) | 99% van de frames haalt 30 fps |
| vastloper | geen frame > 100 ms | een frame van 0,1 s is een haper die iedereen ziet: altijd rood |
| onverklaarde hapering | geen frame > 41,6 ms (33,3 x 1,25) zonder bekende bron | de ruisruimte boven 33,3 ms is voor rAF-ruis, niet voor echt werk |
| haperingen | <= 0,5 frame > 33,8 ms per minuut, opgeteld over de routes | één verklaarde hapering (streaming, gc, shader) per 2 minuten mag |

Buiten het oordeel: de eerste 15 s na de boot (laadvenster), de eerste 2 s van elke route (opwarming), frames onder een laadscherm (`#load-screen`)
en de koude-startroute `foot` (wel in het rapport). Minder dan 300 stabiele frames, een ontbrekende route, een ontbrekende GPU-tijd of een
ontbrekende pop-in-meting is **onvolledig**, nooit groen. De norm ligt vast: `validateConfig` weigert een andere fps-grens, meer dan 0,5 haperingen
per minuut of een vastlopergrens boven 100 ms. **Geen herijking zonder besluit van de eigenaar.**

### Referentiehardware en extrapolatie

De mediane Steam-pc (Steam Hardware & Software Survey, november 2026; zie de referentiedoc): 6 tot 8 kernen, 16 GB, 1920x1080 en een RTX 3060-
klasse videokaart (8 tot 12 GB). Gemeten wordt op de bouwmachine (i7-11700KF, RTX 3060 12 GB) en geëxtrapoleerd met openbare PassMark-scores:

- **CPU:** CDP `Emulation.setCPUThrottlingRate` (`--cpu-throttle`) met factor = enkeldraadsscore meetpc / referentie, **naar boven afgerond op 0,25**:
  3357 / 2549 = 1,32 -> **1,32x** (21-12: stap 0,25 naar 0,01; de mediane Steam-pc is 1,32 keer trager dan de bouwmachine, zie docs/PERF-ANALYSE-21-12.md). Geen extra veiligheidsfactor: de afronding en de bekende overreactie van de throttle in het spel (ADR 0074:
  1,5x gaf 2,0 tot 2,4x werktijd) zijn de marge.
- **GPU:** Chromium kan een GPU niet vertragen. Per frame meet `EXT_disjoint_timer_query_webgl2` de GPU-tijd; het geëxtrapoleerde frame is
  `max(interval, werk x 1,0, GPU-ms x GPU-verhouding x 1,2)`. De GPU-verhouding is G3D meetpc / referentie, naar boven afgerond, nooit onder 1:
  voor de referentie 16871 / 16871 = **1,0**, met de veiligheidsfactor dus **1,2**. Resolutie-opschaling is niet gekozen (zie afgewezen).
- **Zwak profiel (alleen rapport):** Ryzen 5 2600 / i5-8400-klasse plus 25% voor een laptop onder aanhoudende last -> throttle **2x**;
  GTX 1650 -> GPU-verhouding 2,15, factor **2,58**.
- **Onzekerheid:** CPU +-15%, GPU +-20% (G3D is DirectX, het spel WebGL via ANGLE). De throttle remt de workers, het GPU-proces, het geheugen en het
  aantal kernen niet: het resultaat is een ondergrens voor de last van de hoofdthread (zie ADR 0074, "Onzekerheid").

### Kijkafstanden en de standaardstand

- **Ondergrens (de stand "normaal" van `viewdist.js`):** zicht >= 350 m, detailring van gebouwen, straatmeubilair, voetgangers en auto's >= 140 m,
  bomen >= 130 m. Gras heeft geen vaste straal en valt onder de pop-in-meting. `Laag` (zicht 150 m) haalt de ondergrens niet en kan daarom nooit
  de standaardstand worden; de speler mag hem zelf kiezen.
- **Keuze van de standaardstand:** de kandidaten in `referentie.json` staan van mooi naar goedkoop: Ultra, Hoog, Hoog zonder schaduwen, Hoog op 85%
  renderschaal, Midden, Midden met rustige straat, Midden op 85% en rustig. Eerst gaan schaduwen, renderschaal, nabewerking (Midden), deeltjes
  (`fxShare`) en drukte omlaag; de kijkafstand nooit onder de ondergrens. `chooseDefaultStand` neemt de eerste kandidaat die de kijkafstanden én de
  norm op het referentieprofiel haalt; `node scripts/perf/norm30.mjs --kandidaten` meet ze in die volgorde. Haalt geen enkele kandidaat het, dan
  zegt het rapport dat met de cijfers per kandidaat; de ondergrens blijft.
- **Voorlopig** blijft de standaard Hoog (`vlot`) tot de eerste stille gate-run het bevestigt of een lagere kandidaat aanwijst.
- **Pop-in (blokkerend):** `scripts/qa/popin.mjs` op dezelfde stand (routes foot en a7): zichtbare pop-ins <= 1800 per minuut, binnen 60 m
  <= 240 per minuut, geen LOD-gaten en per klasse hoogstens 10% die dichterbij verschijnt dan de verschijngrens (gebouwen en bomen 90 m, props 45 m,
  figuren 30 m, gras 20 m). Startwaarden uit de meting van 21-11 (docs/POPIN-21-11.md): strenger mag, ruimer alleen met besluit.
- **Benchmark:** het advies van de prestatietest (`recommendStand` in `benchstats.js`) noemt een stand te zwaar zodra het laagste 1% onder 30 fps zakt
  (`NORM30_LOW1_FPS`, was 22 fps). Het advies blijft per speler en lokaal.

### De gate

De perf-fase draait `scripts/perf/norm30.mjs` (referentie en zwak, met de framereeks `PERF_FRAMES=1`, zonder hitchsonde, GPU-timer aan, autoresolutie
en adaptieve simulatie uit) en de pop-in-meting, en beslist mee: rood wint, onvolledig is nooit groen. De oude poort van ADR 0037 (37 / 35 / 1000 ms)
en de baseline blijven als regressiewacht. De tijdelijke norm van 52 ms voor ring en spoor (#1184) is opgeheven: `TIJDELIJKE_NORMEN` is leeg.

### Samen spelen

Alles is lokaal per speler: de meting draait één spel zonder netwerk; het benchmarkadvies en de stand zijn instellingen van dit apparaat. Een gast
tekent wat de snapshot bevat; de drukte op straat volgt de simulerende speler (zie `qualityladder.js`). Er gaat niets over het net.

## Waarom

- De eigenaar wil een ondergrens die de speler voelt (geen dip onder 30 fps), niet een gemiddelde die haperingen verbergt.
- Lokaal meten is herhaalbaar en gratis; extrapoleren met openbare scores is controleerbaar en de getallen staan in de config.
- Gemeten én geëxtrapoleerd beoordelen vangt beide kanten: de CPU-last via de throttle, de GPU-last via de timer.

## Afgewezen alternatieven

- **Het 60-fps-doel van ADR 0074 houden.** Niet gehaald op geen enkele route, ook niet op de eigen machine; de eigenaar koos 30 fps als ondergrens.
  Hoger mag, maar is geen poort.
- **Alleen de eigen pc meten.** Te rooskleurig: een 11700KF is ruim 30% sneller per kern dan de mediane Steam-CPU.
- **Vaste ms-normen zonder extrapolatie (zoals 37 ms p95).** p95 verbergt de haperingen die de speler ziet, en zegt niets over een zwakkere pc.
- **GPU-last via een hogere resolutie of renderschaal.** Verandert ook de CPU-last (LOD, culling) en de pixelverhouding is niet lineair in de
  frametijd; de GPU-timer per frame maal de verhouding is directer. Bij een verhouding van 1,0 (referentie) is er niets op te schalen.
- **Een tweede testmachine.** Niet beschikbaar; één andere machine is ook maar één punt.
- **De kijkafstand als eerste verlagen.** De eigenaar wil normale kijkafstanden; zicht en detailring zijn een ondergrens, geen knop.
- **Haperingen per route tellen.** Met 45 s per route laat 0,5 per minuut nul haperingen toe; over de routes samen (ruim 2 minuten) past de
  "één per 2 minuten" van het besluit.

## Gevolgen

- De gate kan op de huidige stand rood zijn (de nulmeting van 16-12 had p99 33 tot 167 ms). Dat is de bedoeling: het rapport zegt welke route en
  welke frames, met hun bron.
- Een nieuwe meting heeft een stille machine nodig (ADR 0072); de perf-fase duurt langer (twee profielen van ca. 3 minuten plus de pop-in).
- `scripts/perf/perfdoel.mjs` (ADR 0074) blijft als rapportgereedschap voor 60 fps, zonder poortfunctie.

## Aanvulling 19-12 (eigenaar): geen freezes en geen dips onder 20 fps

Is 30 fps niet haalbaar, dan in elk geval **geen freezes en geen dips onder 20 fps**. Een aparte uitkomst (pass/fail) naast de 30-fps-norm,
op `ring`, `spoor`, `a7` en `foot`, voor gemeten én geëxtrapoleerde frames:

| regel | grens |
|---|---|
| vastloper | geen enkel frame > 100 ms |
| p99.9 van het frame-interval | < 50 ms |
| dip onder 20 fps | geen reeks van 3 of meer frames achter elkaar > 50 ms |

Code: `norm.geenFreeze` in `scripts/perf/referentie.json`, `freezeLimits` en `judgeFreeze` in `norm30_rules.mjs`; `norm30.mjs` zet de uitkomst
als `freeze` in het rapport (en per profiel in de markdown). De exitcode van de 30-fps-norm blijft ongewijzigd; de gate leest `freeze` apart.
De adaptieve regeling (`qualitygovernor.js`) heeft daarvoor noodtreden gekregen die alleen bij aanhoudend > 50 ms ingrijpen; kijkafstanden
en detailring blijven buiten de regeling.
