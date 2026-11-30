# Bugtriage 29-11, tweede ronde: prestaties en laden

Branch `triage-prestatie-29-11` vanaf origin/main (`8e7410701`). Niets gepusht. Aanvulling op [BUGTRIAGE-29-11-prestaties-laden.md](BUGTRIAGE-29-11-prestaties-laden.md): die ronde liet alles open omdat er niets gemeten kon worden; deze ronde zoekt naar wat wel zonder meting te bewijzen of te repareren is.

**Grens.** De machine was zeer belast (een node-test duurde minuten, `git worktree list` liep in de time-out). Daarom: geen fps, geen Electron, geen headless Chrome, niets in beeld gezien of beluisterd. Alles hieronder is Node-bewijs. Meetissues blijven met label `hertest` open; ze zijn niet "niet te reproduceren", ze wachten op een meting op een rustige machine (commando's per issue).

## Gedraaid op de nieuwe main (allemaal groen, behalve de gerepareerde)

tileready 63, cutsceneready 36, texturewarm 15, tegelklaar_echt 12, loadlogic 1360 (nu 1363), loadgate 45, loadhold, laadterugval 14, verspild_werk 5 (nu 6), inefficientie_1287, leakwatch 32, stabiliteit 29, levensduurscan, placementurgency 29, streamplanner 149, tilestream 41, streamsoepel_wiring 17, programwatch 26, laagbudget 13, lrucache, memwatch 13, heapmap 13, tilebudget, gfx_budget, perf_code2 21, gpuherstel, popinrules 52, popin_wiring 13, lodstable 1107, streambudget 52, cutscenewarm 86, tree_lod_crossfade 104, benchstats, benchstats_presetfps 12, cine_pause 14, lodpace 99, frame_budget 95, compat_saves 74.

**Rood gevonden en gerepareerd:** `compileplanner_test` mat 3800 `add`-aanroepen in milliseconden (grens 60 ms): 5 ms op een rustige machine, 240 tot 320 ms op een drukke. Een tijdgrens is een flaky test; hij telt nu sorteeraanroepen (0 tijdens `add`, hooguit 1 per stap), wat de kwadratische sortering ook bewijst.

## Tabel

| Issue | Uitkomst | Bewijs en wat open staat |
|---|---|---|
| #1073 mislukte lading | **opgelost-bewezen (kan dicht)** | Nieuw: `savegame_rollback_behavior_test` (9/9) draait de echte `applySave` van `savegame.js` met een save waarvan een late stap (`applyShopSave` via `shops.kleding`) gooit: het geld staat weer op de oude stand, `bewarenGeblokkeerd()` blijft onwaar; zonder bruikbare momentopname gaat bewaren uit, de speler krijgt de melding en `saveGame` schrijft niets; een volgende goede lading zet bewaren weer aan. Dat is de "echte lading met een kapot veld" die het issue nog vroeg, zonder Electron. De melding is niet in beeld gezien (alleen de tekst in `world.messages`). |
| #1292 laadsysteem | gerepareerd (punt 5), rest open | Punt 5 (korte hop warmt niets voor): nieuw `warmPlan(kind)` in `loadlogic.js`; `snel` warmt 12 s een ring van 70 m, `travel` en `save` houden de volle ring; `loadscreen.js` gebruikt het ook bij een tweede sprong. `loadlogic_test` 1363/1363. Winst niet gemeten. Open: punt 4 (hoogte onder de speler): de hoogte komt uit de kaartdata, niet uit tegelmeshes, en `tileQueue` telt al mee in `loadPending`, dus een aparte toets lijkt overbodig; dat is een vermoeden uit de code, niet bewezen. Punt 6 (respawn zonder laadscherm) is een ontwerpkeuze (respawn heeft een eigen filmpje), fotomodus-pauze vraagt beeld. Label `hertest` blijft. |
| #1287 verspild werk | gerepareerd, kan dicht na akkoord | Punt 7 (`cineNu` en `cine` dezelfde uitdrukking per beeld) opgelost in `main.js` (`const cine = cineNu`), bronregeltest in `verspild_werk_test` (6/6). Punt 1 (opts-object `updateStationLife`) blijft: nanoseconden per beeld in een gedeeld bestand, geen reden voor risico. Punten 2 tot 9 staan op main met tests (sluizen, activityhub, stationlife, verspild_werk). Geen fps-winst beweerd. |
| #1065 geheugenlekken | open | Alle Node-tests groen (`leakwatch`, `stabiliteit`, `levensduurscan`). Open: 10-minuten-soak met geometrieteller in Electron (`scripts/perf/heapmap.mjs`, lekbewaking Ctrl+Shift+G). |
| #1354 tegel klaar | open | Tests groen (zie boven). Open: LOD-dekking a7, nul pop-in in cutscenes, `popin.mjs`-meting. Nieuw sinds de vorige ronde: `lodpace` (99) en de simulatie in `LOD-TEMPO-29-11.md` (grof in beeld Ultra 15,4 % naar 0,01 % in de simulatie, niet in het echte spel). |
| #1052 regressie opwarmfase | open | Tests groen. Open: frametijdrit Vismarkt en Noorderplantsoen op Hoog in Electron, besluit `prepareOmmeland`. |
| #1046 stilstand Spel starten | open | Tests groen (nu ook `compileplanner_test`). Open: `filmwarm.mjs` en `tester_bugs --check=shaders` op een rustige machine. |
| #1040 heappiek | open | Tests groen. Open: heap op een echte rit, 10-minuten-soak. |
| #1039 drawcalls en GPU-tijd | open | Tests groen. Open: GPU-tijd p50 en p95 per preset. |
| #1032 flits bij verloren context | open | `gpuherstel_test` groen (de herstelcode: sluier, wereldherbouw, PMREM). Nooit in beeld gezien. Voorgestelde aanpak om het toch te reproduceren: in headless Chrome `WEBGL_lose_context.loseContext()` op het spelcanvas, na 2 s `restoreContext()`, en de console op de Ctrl+Shift+G-regels van `watchContext` lezen (poort >= 9150, wegwerpprofiel). Niet gedaan door de belasting van de machine. Blijft open tot een speler met die regels terugmeldt. |
| #1016 pop-in | open | Tests groen. Open: `popin.mjs` bij optrekken en in de heli; label `klaar-op-branch` kan weg (de tak staat op main). |
| #1015 benchmark sterke pc | open | `benchstats` en `benchstats_presetfps` groen. Open: meting op een sterke AMD-pc. |
| #1008 lag bij laden | open | Tests groen plus `cine_pause` 14. Open: `cineJumps`, `popin.mjs`, `tiles.cancels` in Electron. |

## Raakvlakken

`game/js/main.js` (een regel, de beeldlus; raakt de perf-agent en controller-menu), `game/js/loadlogic.js` en `loadscreen.js`, `scripts/compileplanner_test.mjs`, `scripts/loadlogic_test.mjs`, `scripts/verspild_werk_test.mjs`, nieuw `scripts/savegame_rollback_behavior_test.mjs`. Geen bestanden van de genoemde lopende agents.

## Samen spelen

Het laadscherm en de voorwarming zijn lokaal per speler: een gast warmt zijn eigen bestemming. Geen netwerkstaat, geen beloning, niets bij wegvallen of later aansluiten. De rollbacktest dekt de lokale opslag; een gast bewaart alleen zijn eigen verdiensten (bestaand gedrag, `coopSessieLoopt`).

## Niet getest

fps, heap, GPU, pop-in per seconde, laadtijd, beeld, geluid; de melding van #1073 in beeld; `warmPlan` in het echte spel (alleen de pure keuze en de bedrading op de bron).
