# 0095 - Prestatiedoel: stabiel 60 fps op het referentieprofiel, met de harde grens van 0079 als ondergrens

- **Status:** besloten (eigenaarsbesluit 21-12-2026); **werkt [ADR 0079](0079-dertig-fps-op-de-mediane-steam-pc.md) bij**: het doel gaat van 30 naar 60 fps, de harde grens blijft
- **Datum:** 21-12-2026
- **Spec:** [testing-standards.md](../testing-standards.md), [mechanica.md](../mechanica.md) ("Prestaties en kwaliteitsstanden"); verhoudt zich tot [0075](0075-framebudget-per-deelsysteem.md), [0081](0081-render-en-streamingbudget.md), [0074](0074-prestatiedoel-gemiddelde-steam-pc.md)
- **Code:** `game/js/qualitygovernor.js` (`TARGET_MS`, hysterese, vroege stappen), `game/js/gfxprofile.js` (`AUTO_GFX`, eerste-start-keuze op de 1%-low), `scripts/perf/referentie.json` (`norm.doel60`), `scripts/perf/norm30_rules.mjs` (`judgeDoel60`), `scripts/perf/norm30.mjs`; tests `qualitygovernor_test.mjs`, `autogfx_test.mjs`, `norm30_test.mjs`
- **Issues:** #1758 (snelle winsten), #1760 (doelbesluit), #1460
- **Nummer:** gekozen na een botsingscheck over alle branches; 0095 was vrij (het hoogste bestaande nummer is 0090).

## Context

ADR 0079 (19-12) legde "nooit onder 30 fps" vast op de mediane pc: gemeten op de bouwmachine met een CPU-throttle en een geëxtrapoleerde GPU-tijd. Op
21-12 is de throttle herijkt naar 1,32x (docs/PERF-ANALYSE-21-12.md) en zijn de eerste snelle winsten van #1758 binnen. De eigenaar besliste op 21-12 over
#1760:

> Het prestatiedoel is STABIEL 60 FPS (niet 30).

De analyse van Muse (#1758, #1760) maakt twee dingen duidelijk. Een regelaar die op 33,3 ms mikt grijpt pas in als het spel al onder 30 fps zakt; alles
wat daarboven wint, blijft onder een 30-fps-plafond hangen. En alleen de regelaar op 60 zetten haalt 60 fps nog niet: renderschaal 0,65 tot 0,7 en
bloom uit brengen de GPU-kant van 18 tot 30 ms naar 13 tot 18 ms, maar de CPU-kant (p95 30 tot 47 ms) daalt met de bestaande knoppen hooguit 15 tot 30%.
De regelaar is dus noodzakelijk, niet voldoende.

## Besluit

### Het doel en de harde grens

- **Doel:** stabiel 60 fps op het referentieprofiel (de mediane pc, CPU-throttle **1,32x** uit `scripts/perf/referentie.json`, GPU geëxtrapoleerd x 1,2). In regels
  (`norm.doel60`, `judgeDoel60`): p50 van het frame-interval <= 16,8 ms en de 1%-low (p99) <= 20 ms, op de gemeten én de geëxtrapoleerde frames, per route
  (`ring`, `spoor`, `a7`, `foot`). Het is een pass/fail-uitkomst in het rapport van `norm30.mjs`, naast de blokkerende norm en de uitkomst "geen freeze".
- **Harde grens (ongewijzigd uit 0079):** geen beeld > 100 ms, p99.9 < 50 ms, geen reeks van 3 frames > 50 ms (geen dip onder 20 fps), en de blokkerende
  30-fps-regels van 0079 (p99 <= 33,3 ms, haperingen <= 0,5 per minuut) blijven de poort. `validateConfig` weigert een doel dat ruimer is dan 20 ms of 16,8 ms.
  Het doel verlaagt dus niets; het zegt waar de ontwikkeling naartoe moet en wanneer de poort strenger mag worden.
- **Wanneer het doel een poort wordt:** pas als het op het referentieprofiel in drie opeenvolgende stille gate-runs groen is. Dat is een besluit van de eigenaar
  (een wijziging van `norm`), niet van een agent.

### De regelaar mikt op 60 fps

`qualitygovernor.js` heeft `TARGET_MS = 1000/60` met hysterese: onder 16,7 ms (EMA tot 19 ms, staart tot 25 ms) blijft hij stil; rond 20 ms stapt hij omlaag;
een stap gaat pas terug als de EMA onder 17,4 ms en de staart onder 21 ms ligt, 2,5 s lang (de ruimte tussen 17,4 en 19 voorkomt pendelen, en de bestaande
`FLAP_MS`-regel verdubbelt de wachttijd bij een stap die snel terug moet). De noodtreden blijven absoluut: ze reageren op de EMA die op 2x 33,3 ms is afgekapt
(`hema`), dus alleen bij echte vastlopers, niet bij een regime van 60 fps. Bloom uit en renderschaal zijn vroege stappen (bloom stap 7, was de eerste
noodstap), niet meer wat pas bij een noodgeval komt. De `settleScale`-regel van #1758 blijft: de renderschaal wisselt alleen op rustige momenten, want een
schaalwissel kost een frame van 70 tot 128 ms. Een CPU-gebonden frame slaat de renderschaal over, zoals eerder.

De eerste-start-keuze (`autoPresetFromSample` in `gfxprofile.js`) kiest op de 1%-low naast de mediaan: Ultra vraagt een mediaan <= 17,5 ms en een p99
<= 25 ms (1%-low >= 40 fps), Hoog een p99 <= 35 ms. Een pc die gemiddeld snel is maar hapert, krijgt zo geen stand waarop hij onder de grens van 0079 duikt.

### Volgorde van het werk (Muse, #1758)

1. **Governor-regime** (dit besluit): doel 60, vroege stappen, eerste start op de 1%-low.
2. **Vaste-stap-sim met systeemfrequenties:** verkeer, voetgangers, AI en netwerk draaien op eigen vaste frequenties, los van de beeldfrequentie.
3. **Meshbouw van de hoofdthread af** (workers, plakken binnen het streamingbudget, ADR 0081).
4. **Goedkoop materiaal voor verre lagen** (discard-vrije varianten buiten de far-LOD, #1759).
5. **Allocatiefixes** (`queryInto`/`buildingsNearInto`, stamp-dedup in `SpatialGrid`, verkeer en collision).
6. **Postketen versoberen** (HDR-targets, sanitize-pass, bloom op halve resolutie), met screenshotvergelijking op banding.
7. **Bundelen** (ADR 0066).

Het **contentbudget is de poort** voor alles hierboven: nieuwe content (gebouwen, props, voertuigen, interieurs) komt alleen binnen als `content_budget_test` en
de baseline (`scripts/content_budget_baseline.json`) groen blijven. Winst die stap 2 tot 7 oplevert mag niet door nieuwe content worden opgegeten.

### Samen spelen

De regelaar, de eerste-start-keuze en de meting zijn lokaal per speler; er gaat niets over het net. Een gast tekent wat de snapshot bevat; de drukte volgt
de simulerende speler (zie `qualityladder.js`). Er verandert niets aan gedrag buiten de regelaar en de norm.

## Waarom

- Een regelaar die op 33,3 ms mikt, laat een pc die 45 fps haalt ongemoeid terwijl 60 binnen bereik ligt met bloom uit of een iets lagere schaal.
- De harde grens blijft de belofte aan de speler; 60 fps is het doel waarop de ontwikkeling stuurt, en dat is eerlijk zolang het als rapport meeloopt en de
  CPU-kant nog werk heeft.

## Afgewezen alternatieven

- **Stabiel 30 fps als belofte houden (0079 ongewijzigd).** Dat was de uitkomst van 19-12, maar de eigenaar wil 60; met 30 als doel blijft elke andere winst
  onder een 30-fps-plafond hangen en de regelaar grijpt te laat in.
- **60 fps als niet-blokkerend rapport en daar blijven.** Zonder uitkomst met een eigen drempel verwatert het doel; daarom een pass/fail met vaste getallen in
  de config, en een vast pad naar een poort (drie groene runs).
- **Eerst een grote herbouw (nieuwe engine of renderpad), dan pas 60.** Duur, riskant en niet nodig: de analyse laat zien dat de GPU-kant met knoppen die er al
  zijn te halen is en de CPU-kant met de zeven stappen hierboven, elk afzonderlijk meetbaar en terug te draaien.
- **De harde grens verlagen of de kijkafstand-ondergrens aanraken om 60 te halen.** De eigenaar wil normale kijkafstanden (0079); de ondergrenzen blijven staan.
- **De regelaar alleen op 60 zetten en daarmee klaar zijn.** Het rekenmodel van Muse geeft 40 tot 52 fps met alleen de bestaande knoppen; zonder de CPU-stappen
  lijkt het dan alsof de regelaar faalt terwijl de CPU het plafond is. Daarom meet het rapport de CPU-kant apart (`cpuMs` per route).

## Gevolgen

- Het rapport van `norm30.mjs` toont per profiel "Stabiel 60 fps: GROEN/ROOD" naast "Geen freeze"; de exitcode verandert niet.
- De regelaar grijpt vaker in (rond 20 ms) en zet bloom en daarna de renderschaal eerder uit; de herstelsnelheid blijft traag (2,5 s tot 4 s per stap). Beeld en
  laatste-stap-volgorde zijn nog niet in beeld bekeken.
- `NORM30_LOW1_FPS` in `benchstats.js` (advies te zwaar bij een 1%-low onder 30 fps) blijft de harde lijn; het benchmarkadvies op 60 fps volgt na de metingen.
- De bestandsnamen `norm30*` blijven (hernoemen kost meer dan het oplevert); de uitleg in de bestanden noemt het doel van 60 fps.
