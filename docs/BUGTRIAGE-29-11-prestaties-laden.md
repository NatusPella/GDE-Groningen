# Bugtriage 29-11: cluster prestaties en laden

Branch `triage-prestaties-laden-29-11` vanaf origin/main (`4a5981300`). Niets gepusht. Bron: `gde-triage-brief-29-11.md` (map van de eigenaar, buiten de repo).

**Methode en grens.** Per issue: code en tests op origin/main nagelopen en de dekkende tests gedraaid (alle groen, zie onder). Er is in deze ronde **niets in Electron of in beeld gemeten**: de machine is gedeeld en zeer belast, dus een fps- of pop-inmeting zou ruis zijn (de eerdere gepaarde runs op #1354 lieten dat zien). Daarom is geen enkel meetissue gesloten. Alles wat een meting of beluistering vraagt staat als "open" met de ontbrekende meting en het commando.

## Tabel

| Issue | Uitkomst | Bewijs en wat open staat |
|---|---|---|
| #1354 tegel klaar, pop-in | open (code klaar, meting ontbreekt) | `tileready_test` 63, `cutsceneready_test` 36, `texturewarm_test` 15, `tegelklaar_echt_test` 12 groen. Open uit de eigen stand: LOD-dekking a7 ca. 37 %, nul pop-in in cutscenes, geen betrouwbare vermindering op routes (ruis). Vervolg: verre laag vooruit bouwen. |
| #1410 geparkeerde auto's en auto-LOD | open | `voertuigen_audit_test` groen (zetstraal ring + 12 m, vooruitbouw). Open: `scripts/qa/popin.mjs`-meting, snelheidsafhankelijke LOD-wissel, zachte overgang voor geparkeerde auto's (#1423). |
| #1052 regressie opwarmfase | open (hertest) | `placementurgency_test` 29, `streamplanner_test` 149, `tilestream_test` 41, `streamsoepel_wiring_test` 17 groen. Open: frametijdrit in Electron (Vismarkt en Noorderplantsoen op Hoog) en het besluit over `prepareOmmeland`. |
| #1046 stilstand bij Spel starten | open (hertest) | `compileplanner_test` 9, `programwatch_test` 26, `laagbudget_test` 13 groen. Open: Electron-meting (`filmwarm.mjs`, `tester_bugs --check=shaders`, #1428); de oorzaak (linken van ca. 47 programma's bij de eerste draw) is nog niet weg. |
| #1040 heappiek | open (hertest) | `lrucache_test`, `memwatch_test` 13, `heapmap_test` 13, `tilebudget_test` groen. Open: heap op een echte rit en 10-minuten-soak; grote bron is wegen en routes (57 %). |
| #1039 drawcalls en GPU-tijd | open (hertest) | `gfx_budget_test`, `perf_code2_test` 21 groen. Open: GPU-tijd p50 en p95 niet gemeten; 30 losse wegen, kapplaten, vereenvoudigde verre laag. |
| #1016 pop-in tijdens bewegen | open (hertest) | `popinrules_test` 52, `popin_wiring_test` 13, `lodstable_test` 1107, `streambudget_test` 52, `cutscenewarm_test` 86, `tree_lod_crossfade_test` 104 groen. Open: `popin.mjs` bij optrekken en in de heli, beeld voor en na. Label `klaar-op-branch` kan weg: de tak is gemerged. |
| #1015 benchmark sterke pc | open (hertest) | `benchstats_test` en `benchstats_presetfps_test` groen (diagnose stand-ongevoelig/ongelijk). Open: meting op een AMD-pc met een sterke GPU. |
| #1008 lag bij laden in de stad | open (hertest) | Zelfde dekking als #1052 plus `cine_pause_test` 14. Open: `cineJumps`, `popin.mjs`, `tiles.cancels` in Electron. |
| #1292 laadsysteem | open (deels) | `loadlogic_test` 1360, `loadgate_test` 45, `loadhold_test`, `laadterugval_test` 14 groen. Open uit de kaart: punt 4 (hoogte bekend onder de speler), 5 (korte prewarm bij korte hop), 6 (respawn zonder laadscherm), fotomodus-pauze. |
| #1287 verspild werk per beeld | gerepareerd, restant bewust open | `verspild_werk_test` 5, `inefficientie_1287_test` 2, `sluizen_test` 74 groen. Restant: main.js punt 1 (opts-object) en 7 (`classList.contains` tot zes keer per beeld): elk nanoseconden per beeld, geen reden voor een eigen risico in main.js. Kan gesloten worden zodra de eigenaar dat zo wil. |
| #1065 geheugenlekken | open | `leakwatch_test` 32, `stabiliteit_test` 29, `ruisbronnen_test` 32 groen. `levensduurscan_test` was rood (testbron-regex kende de nieuwe `r.zone` van de heli niet): **gerepareerd**, de opruiming verwijderde het al. Open: Electron-soak en geometrieteller voor en na (duivenmodus, heli-run). |
| #1073 mislukte lading | open (hertest), bijna klaar | `laadterugval_test` 14 groen: de terugvalkern (momentopname, terugzetten, bewaren uit) is bewezen met een nepwereld; de bedrading in `savegame.js` is alleen op de bron getoetst (three niet in Node). Sluiten na één echte lading met een kapot veld in Electron. |
| #1084 witte ruis | niet te beoordelen | `audio_ruis_test` 4342, `ruisbronnen_test` 32, `audio_ketenaudit_test` 46 groen. Niets beluisterd: de bron bij Nikky is niet bewezen. Label `hertest` blijft. |
| #1021 audio-glitches | niet te beoordelen | `audio_mix_test` 513 en ketenaudit groen. Niet beluisterd; limiter-pompen en lusklikken ongemeten. Label `hertest` blijft. |
| #1429 simulatiewerker web | zie hieronder: kan live, niet door mij aangezet | `scripts/qa/simworker_web_check.mjs` (headless Chrome, nieuw). |

## Gerepareerd in deze ronde

1. `scripts/perf/frame_budget.json` was ongeldige JSON op origin/main (een komma ontbrak, een komma te veel, vermoedelijk de merge `9d6607d3e`): `frame_budget_test` en de waakhond (`scripts/perf/frame_budget.mjs`) konden niet starten. Gerepareerd, test 91/91 (Refs #1321).
2. `scripts/levensduurscan_test.mjs`: de bronregex voor de heli-opruiming kende de zone-ring niet (Refs #1065).

## #1429: kan de simulatiewerker nu live?

Gedaan: `node scripts/qa/simworker_web_check.mjs` start een echte module-werker in headless Chrome (eigen profiel, poort 9161, geen wereldkopie) met wegen waarvan het wegobject een functie bevat, zoals `buildSimRoads` ze meegeeft.

| Variant | Modus | Uitkomst |
|---|---|---|
| nu (origin/main, teruggedraaid) | werker start nooit | `DataCloneError` op `postMessage`, terugval op de hoofdthread (300 stappen, 0 verloren) |
| met de init-fix (`8bf7fb2e9`, in het geheugen toegepast) | werker | 296 stappen, 4 laten vallen door back-pressure, geen waarschuwing, afwijking tot de kern ten hoogste 0,32 m (een snapshot achter), hoofdthread 0,06 ms per stap gemiddeld |

Oordeel: **technisch kan het live**: de fix is vier regels, de werker draait in Chrome, `simworker_equiv_test` (echte werker in Node, 10 snapshots gelijk) en `simworker_test` zijn groen. Wat ontbreekt voor "zonder zorgen": (a) een echte spelrun in de webbouw (zonder `?zonderworker`), met frametijd, voetgangers en auto's (de bridge geeft ook auto's mee, `carAttach`) en een snapshot die een frame achterloopt; (b) Electron: de terugval vangt een mislukte werkerstart af, maar of de module-werker daar start (andere laadwijze dan de webbouw) is niet getest; (c) een rustige machine. Dit is bewust niet in deze branch gezet. Zet het live met `git cherry-pick 8bf7fb2e9` (de revert is `6b04c59f4`) en draai daarna de check en één kort spel in beide bouwen. Samen spelen: de werker bedient alleen lokale ambient-voetgangers en auto's (geen netwerkstaat), dus geen gevolg voor gasten.

## Raakvlakken

`scripts/perf/frame_budget.json` (framebudget-waakhond), `scripts/levensduurscan_test.mjs`. Geen bestanden van de lopende agents (loopbaan, hints, wegmeubilair, vliegtuigstart, Roelfien, storyarc_u40) aangeraakt.

## Niet getest

Alles wat een GPU, Electron, beeld of geluid vraagt: fps, pop-in per seconde, heap, laadtijd, luisteren. De bovenstaande tests zijn pure Node-tests plus één headless-Chrome-run.
