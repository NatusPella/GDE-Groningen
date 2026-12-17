# Framebudget per deelsysteem (16-12, ADR 0075)

Tak `v072-budget` vanaf `ci/integratie-074`. Niets gepusht of gemerged. Het raamwerk staat in `game/js/framebudget.js`; het besluit en de afgewezen alternatieven in [ADR 0075](../.specs-fire/standards/adr/0075-framebudget-per-deelsysteem.md); de oudere waakhond op de huidige stand (#1321) blijft in [PERF-BUDGETS.md](<PERF-BUDGETS.md>).

## De budgettabel (ontwerpdoel, gemiddelde ms werk per frame)

Totaal 14 ms (60 Hz = 16,7 ms; 2,7 ms blijft voor GPU-wacht en compositor). Gemeten: gemiddelde ms per frame uit `hitch.sections` van de routes a7 en spoor, op de stille machine (pf-C3, 15-12, CPU 1% bezet, zonder fixes van de twee perf-squads) en op een drukkere machine (bud1, 16-12, andere squads draaiden mee, met de runtime-meter erbij).

| Systeem | Budget | a7 stil | spoor stil | a7 druk | spoor druk | Secties (probe.mark) |
|---|---:|---:|---:|---:|---:|---|
| Render en scène | 5,5 | 7,86 | 9,21 | 10,92 | 10,81 | `3d:render*`, camera, tod+weather, env, lights, drawhub, batch, horeca, markers, players, `r-*` |
| Streaming en populate | 2,5 | 4,79 | 5,54 | 6,83 | 6,42 | `3d:buildings`, farlod, grass, velden, `3d:roads:*`, water, rail+country, trees, props, prewarm, `mapfollow`, `populate*`, `cp-*`, `road-*`, `t-spoor+bruggen` |
| Verkeer | 1,2 | 1,36 | 0,84 | 2,09 | 1,03 | `traffic`, `pop-traffic`, `t-verkeer*`, `roads-*`, `roadnet-entry` |
| Voertuigen | 1,0 | 1,41 | 1,11 | 2,00 | 1,39 | `3d:vehicles`, `3d:vehfx`, `pop-bikes/bus/scooters/motors/boats` |
| HUD en minikaart | 1,0 | 1,45 | 1,59 | 2,63 | 2,47 | `hud*` |
| AI en NPC | 0,9 | 0,94 | 1,20 | 1,90 | 1,50 | `peds`, `pop-peds`, `3d:peds`, `wildlife`, `t-voetgangers*`, `t-dieren*`, `cityprops`, `ambientaircraft`, `parcelambience`, `arenacrowd` |
| Fysica en botsingen | 0,8 | 1,03 | 0,84 | 1,53 | 1,02 | `player`, `police+collide`, `combat`, `br-*` |
| UI en spelregels | 0,6 | 1,11 | 1,22 | 1,65 | 1,49 | `story`, `systems`, `phone+save`, `fx+gore`, `t-voor` |
| Audio | 0,3 | 0,00 | 0,00 | 0,00 | 0,00 | `audio`, `t-audio*` (de perf-run draait `--stil`: onderschat) |
| Multiplayer-netwerk | 0,2 | 0,00 | 0,00 | 0,00 | 0,00 | geen sectie; `tickCoopNet` is met `frameBudget.timed` gemeten (solo: bijna 0) |
| **Totaal** | **14,0** | **19,95** | **21,55** | **29,55** | **26,13** | |

Hoe de getallen zijn gekozen: de stille stand is ~20 tot 21,5 ms, dus 6 tot 7,5 ms te veel. Render (het grootste blok, 7,9 tot 9,2 ms) krijgt 5,5 ms, streaming 2,5 ms (past bij het plafond van `streamplanner.js`, 4 ms piek, ca. 2,5 gemiddeld); de kleine systemen zitten dicht bij hun stille stand of krijgen 0,2 tot 0,5 ms erbij boven wat ze nu halen. Het zijn doelen, geen metingen: elke overschrijding hierboven is een kandidaat. De volgorde van winst, op de stille meting: render (+2,4 tot 3,7), streaming (+2,3 tot 3,0), HUD (+0,5), UI (+0,5 tot 0,6), voertuigen (+0,1 tot 0,4).

Piekkolom (langste enkele frame per sectie, druk): `3d:roads:meubilair` 239 ms (streaming), `t-voetgangers:planrij` 104 ms (AI), `systems` 79 ms (UI), `hud` 59 ms, `traffic` 59 ms. Daar hoort uitstelbaar werk (`runDeferred`) voor te komen; het gemiddelde budget alleen vangt ze niet.

## Betrouwbaarheid

- De stille kolommen komen uit de bestaande run `pf-C3` van de perf-squads (15-12, gemeten door hen; ik heb hem alleen gelezen). De drukke kolommen zijn een eigen run (a7 en spoor, 20 s per route, `--hitch`, `PERF_SIM` standaard) op een machine die door andere squads werd gedeeld: de absolute getallen zijn daar ca. 40% te hoog en dienen alleen om te bevestigen dat de runtime-meter in het echte spel meetelt (`budget` per route in de json, frames boven budget per systeem).
- Beide routes zijn gemeten voordat de fixes van squad A (voertuigen, verkeer, wegen) en B (spoor, minikaart) erin zaten. Hun resultaat verandert de tabel; de budgetten zelf hoeven niet mee.
- Er is niet gemeten met een CPU-profiel; de verdeling komt uit de hitchprobe-secties. De nulmeting op het Steam-doel staat apart in `docs/PERF-NULMETING-PRESTATIEDOEL-16-12.md` (andere tak).

## Wat er is gekoppeld

1. `hitchprobe.js`: `probe.setMeter()`; elke `probe.mark` gaat ook naar het framebudget, ook zonder `?hitch` of haperlog (het meetpad is alleen aan zolang er een meter is).
2. `main.js`: koppelt `frameBudget` aan de probe, zet `window.__frameBudget` en meet `tickCoopNet` als systeem netwerk (de tijd gaat van de eerstvolgende sectie af, dus niet dubbel).
3. `story.js` (`storyTick`, 200 ms, systeem UI) en `police.js` (`policeSlowTick`, 160 ms, systeem AI): budgetgestuurde tikken. Binnen budget of zonder levend meetpunt gelijk aan `makeTick`; bij een vol budget hoogstens 3 (verhaal) of 2 (politie) keer het interval later. `policeSlowDt` telt de verstreken tijd door, dus er gaat niets verloren.
4. `scripts/perf/routes.js`: `window.__frameBudget.reset()` bij de start van een route en `snapshot()` als `budget` in de route-json. `scripts/perf/budget_report.mjs` en de perf-fase van `release_gate.mjs`: rapport per route en systeem, niet blokkerend.

## Volgende stappen (niet gedaan)

- `ensureDetail`/`detailForTile` (de meubilair-piek, `streetfurniture3d.js`) en `populate-pre` via `submit/runDeferred` laten lopen; hoort bij squad A, dus na hun merge.
- Minikaart en rails (`hud_panel.js drawMinimap`, `mapview.js`) idem: squad B.
- `streamplanner.js` het streamingbudget laten lezen (`frameBudget.remaining(SYS.streaming)`) in plaats van zijn vaste `capMs`.
- Meer tikken omzetten (`parcelambience`, `ambientaircraft`, overlayhold, autosave in `phone+save`).
- Een eigen sectie voor `wildlife` (verzamelsectie van meer dan tien systemen) en voor het echte netwerk (ontvangen en toepassen van berichten buiten `tickCoopNet`).
- Blokkeren in de gate: pas na een stille meetreeks, en alleen voor systemen die dan binnen budget halen.

## F2: updateGameplay omlaag (17-12, Refs #1460)

CPU-profiel van a7 (stage `v072-perfe`, hoog, 20 s): `updateGameplay` is 16,8% van de hoofdthread (ca. 3,5 ms per frame), vlak verdeeld: voetgangers 0,48 ms, verkeers-AI 0,46, activiteitentikken 0,35, boten 0,31, verkeerslichten 0,17 (bijna alles netwerkopbouw), kalender 0,13, rest per stuk onder 0,1. Gedaan, allemaal zonder zichtbare gedragswijziging:

- `calendarday.js` vraagt de plek in het verhaal met `getStoryBoundsView` (story.js, storyquery.js) en niet meer met `getStoryView`, dat bij elke aanroep alle stappen telt (2 ms per vernieuwing van de grenzen).
- `storyGateProgress` (kaartpictogrammen, bezitstakken, nieuw-in-je-menu) blijft in het lopende spel 250 ms staan en vervalt direct bij elke wijziging van de eigen voortgang; zonder levend meetpunt (tests) rekent hij altijd opnieuw. Het verhaal zelf (`currentStep`) gebruikt dit niet.
- `activityfilter.js`: de afstandstoets per activiteit (alle spots langs, meerdere keren per frame) blijft 400 ms of 20 m staan, alleen met een levend meetpunt.
- Boten (`main.js`): een gewone boot op meer dan 150 m van de dichtstbijzijnde speler (ook een speler die los loopt, `afstandTotDichtstbij`) denkt om de drie frames met opgespaarde dt, dezelfde band en regel als de auto's (`stapSlaOver`, `takeDt`, `keepVehicle`). `boatwater.js`: hoogstens één routezoektocht (`pickTrip`) per spelframe.
- `trafficlights.js`: de stapsgewijze netwerkopbouw gebruikt het streamingbudget van het frame (`frameBudget.remaining`, 0,5 tot 2 ms) in plaats van vaste 2 ms.
- Test: `scripts/framebudget_f2_test.mjs`.

Niet gedaan, met reden: de rest staat plat verdeeld over tientallen systemen van elk 0,03 tot 0,1 ms; wat per auto of voetganger loopt (AI, botsing, routes) zit al achter afstandsbanden of een wachtrij. De auto's tussen 60 en 150 m om het andere frame laten denken is zichtbaar (de run draait op ~30 fps) en valt dus af.
