# 0074 - Prestatiedoel: de gemiddelde Steam-pc

- **Status:** **vervangen voor het fps-doel door [ADR 0079](0079-dertig-fps-op-de-mediane-steam-pc.md)** (eigenaarsbesluit 19-12-2026: nooit onder 30 fps op de mediane Steam-pc, lokaal gemeten en geëxtrapoleerd). Het 60-fps-doel hieronder is geen doel meer; `perfdoel.mjs` blijft als rapportgereedschap. Oorspronkelijk: besloten (eigenaarsbesluit 16-12-2026), een rapport in de releasegate, niet blokkerend
- **Datum:** 16-12-2026
- **Spec:** [testing-standards.md](../testing-standards.md); aanvulling op [0037](0037-perf-norm-30fps.md), verhoudt zich tot [0072](0072-gate-bewijs-van-eerdere-commits-en-stille-perfmeting.md) en [0073](0073-relatieve-perfnorm-met-ijkrun.md)
- **Meetgereedschap:** `scripts/perf/perfdoel.mjs`, regels in `scripts/perf/perfdoel_rules.mjs`, test `scripts/perfdoel_test.mjs`
- **Nulmeting:** [docs/PERF-NULMETING-PRESTATIEDOEL-16-12.md](../../../docs/PERF-NULMETING-PRESTATIEDOEL-16-12.md)

## Context

De norm van ADR 0037 is een ondergrens (p95 <= 37 ms, werktijd-p95 <= 35 ms, max <= 1000 ms). Hij zegt dat het spel niet kapot is, niet dat het
goed speelt op de pc van de speler. De eigenaar wil een doel dat uit de speler komt: **de meest gemiddelde pc uit de Steam Hardware Survey**.

## Besluit

### Het doel

Op 1080p, grafisch op **High én Ultra** (interne namen `vlot` en `hoog` van `qualityladder.js`), op het referentieprofiel hieronder:

| maat | doel |
|---|---|
| p50 van de frametijd | <= 16,7 ms (60 fps) |
| p99 van de frametijd | <= 20 ms (minder dan 1% van de frames mist een vsync) |
| frames boven 33,3 ms | **geen enkel** in een run (geen dip onder 30 fps; de teller telt > 33,4 ms, 0,1 ms meetmarge voor rAF-tijdstempels) |

Gerapporteerd, maar zonder eigen drempel: p95, p99,9, max, het aantal en het percentage frames boven 33,3 en boven 50 ms.
Een route "haalt het doel" als **beide** kwaliteiten alle drie de maten halen op het referentieprofiel. Een ontbrekende meting is nooit groen.
De koude-startroute `foot` staat in het rapport maar telt niet mee (zoals in `normrules.mjs`).

### Het referentieprofiel

- **GPU: direct gemeten.** De RTX 3060 (12 GB) van de eigenaar is zelf een van de meest voorkomende Steam-GPU's. 1920x1080, devicePixelRatio 1,
  resolutie 100%, **automatische resolutie uit** en de adaptieve simulatie vast op niveau 0 (`PERF_SIM=0`): een meting die zichzelf terugschroeft,
  zegt niets over het doel.
- **CPU: extrapolatie door throttling.** De i7-11700KF (8c/16t) is sterker dan de gemiddelde Steam-CPU (6 tot 8 kernen, deels laptops met
  aanhoudende kloksnelheden onder de piek). We zetten de renderer-hoofdthread trager met CDP `Emulation.setCPUThrottlingRate` (via
  `--cpu-throttle=<factor>` van de shell). **Standaard 1,5x**, met een gevoeligheidsmeting op **1,25x en 2x**.
- **Onderbouwing van 1,5x** (grove schatting, niet gemeten op die chips): de enkeldraads-prestatie van een 11700KF ligt ruwweg 1,25 tot 1,4x boven die van
  een gangbare 6-core desktop uit 2019-2021 (Ryzen 5 3600- of i5-10400-klasse) en ruwweg 1,4 tot 1,7x boven een laptop-CPU onder aanhoudende belasting.
  1,5x ligt in dat bereik en iets aan de zware kant; 1,25x is de gangbare desktop, 2x is een oude of zwakke laptop. De factor is een afspraak, geen feit:
  wie betere gegevens heeft (eigen meting op een zwakkere pc) past de factor in deze ADR aan.
- **Optioneel laag GPU-profiel** (GTX 1650/RTX 3050-klasse) is **niet** ingevoerd: GPU-throttling bestaat niet in Chromium. De enige proxy is een lagere
  resolutieschaal of een lagere kwaliteit, en dat verandert ook de CPU-last (minder pixels, andere LOD). Een eventuele proxy wordt altijd als
  "extrapolatie" gelabeld en staat los van het doel. Dit is een vervolgstap, geen onderdeel van het doel nu.

### Verhouding tot de bestaande norm en de herijking

- De norm van 0037 (37 / 35 / 1000 ms) **blijft de poort** en wordt door dit doel niet versoepeld of vervangen. De gate-set `release` en de
  tijdelijke herijking van ring en spoor (#1184, 52 ms) veranderen niet.
- Het doel is een **rapport** naast de poort. Elke run van `perfdoel.mjs` schrijft `perfdoel-rapport.json` en `.md`. Een groene poort met een rood doel is
  een bevinding, geen blokkade. Blokkerend maken is een apart besluit, pas als de nulmeting en de squads laten zien dat het haalbaar is.
- Het doel is **absoluut en machinegebonden aan de eigenaarsmachine plus de throttle**; het is geen relatieve norm. ADR 0073 (relatieve norm met ijkrun)
  blijft een voorstel en vult dit aan: de ijkrun kan later de machinedag-ruis van deze metingen corrigeren.
- De stille-machine-controle van ADR 0072 geldt ook hier: een doelrun hoort op een stille machine te draaien. Het rapport meldt een andere Electron tijdens
  de meting (de wrapper leest elke 60 s de processen) en een belaste machine.

## Waarom

- Een doel dat uit de speler komt (60 fps, geen dip onder 30) stuurt het werk beter dan een norm die uit de meetbaarheid komt.
- GPU direct meten is eerlijker dan schalen; de CPU is wel schaalbaar met één getal, mits we zeggen hoe onzeker dat is.
- p99 <= 20 ms en geen frame > 33,3 ms vangen juist de haperingen die een gemiddelde of p95 verbergen.

## Afgewezen alternatieven

- **Alleen de eigen machine als doel (60 fps op een 11700KF + 3060).** Te rooskleurig: de eigenaar speelt niet op de gemiddelde pc.
- **Een echte tweede testmachine.** Niet beschikbaar, en één machine is toch één punt; throttling is herhaalbaar en kost niets.
- **Throttle 4x of 6x zoals bij `zwak.mjs` (#56).** Dat simuleert een telefoon of handheld, niet de gemiddelde Steam-pc; het doel zou onhaalbaar of betekenisloos worden.
- **De p95-norm verlagen naar 20 ms.** Op een 60 Hz-lus is p95 gekwantiseerd op 16,7/33,3 ms (ADR 0037): p99 en het aantal frames boven 33,3 ms zijn de bruikbare maten.
- **Direct blokkerend in de gate.** Zonder nulmeting weten we niet of het doel haalbaar is; de poort zou rood blijven en dus genegeerd worden (zoals de oude 25 ms-norm).
- **Auto-resolutie en adaptieve simulatie aan laten.** Dan meet je de regelaar, niet de last.
- **Een GPU-profiel via lagere resolutie nu al als doel.** Zie boven: niet te onderbouwen als GTX 1650-benadering.

## Uitkomst van de nulmeting (16-12)

- Het doel wordt op **geen enkele route** gehaald, ook ongethrottled niet (de eigen machine): p50 staat op de meeste routes op 33,3 ms, p99 op 33 tot 167 ms, het max op 67 tot 700 ms. Zie de [nulmeting](../../../docs/PERF-NULMETING-PRESTATIEDOEL-16-12.md).
- De uitslag hangt niet van de gekozen throttlefactor af (1x, 1,25x, 1,5x en 2x geven allemaal "niet gehaald"). De factor blijft 1,5x als afspraak; de gevoeligheidsmeting bepaalt het oordeel dus niet.
- De CDP-throttle werkt niet lineair in het spel: puur rekenwerk wordt 1,3 tot 1,8x trager bij "1,5x", maar de werktijd per frame in het spel 2,0 tot 2,4x (al bij 1,25x ruim 2x). Hypothese (niet getoetst): een simulatiespiraal bij langere frames.
- De hitchsonde van de gate kost 4 tot 8 ms per frame; de doelmeting draait daarom zonder (standaard in `perfdoel.mjs`).
- Het venster is op een 1080p-scherm hooguit 1904x993 binnenmaat (91% van de pixels).

## Onzekerheid

De CPU-throttle remt alleen het JavaScript en de GL-aansturing op de renderer-hoofdthread. Hij remt **niet**: de GPU-process-threads, de geometrie- en
andere workers, geheugenbandbreedte en cache, het aantal kernen (een 6-core met een browser en overlays heeft minder vrije kernen dan 8c/16t) en
stuurprogramma-overhead. De uitkomst is dus een **ondergrens op de last van de hoofdthread** en kan voor een echte 6-core rooskleurig zijn waar werk naar
workers gaat. Zie de nulmeting voor de gemeten gevoeligheid en de gevolgen.
