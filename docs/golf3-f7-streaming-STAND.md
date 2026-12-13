# Stand squad F7 wereldstreaming (golf 3)

Branch `golf3-f7-streaming` (vanaf `integratie-0.73`, met `golf3-p27` en `golf3-p28` erin gemerged). Worktree
`.claude/worktrees/golf3-f7-streaming`. Geen push, merge of tag. Eindrapport komt onderaan dit bestand; plan en cijfers komen in
`docs/STREAMING-13-12.md` (bestaat nog niet).

## GEDAAN

| Wat | Bestand | Test | Commit |
|---|---|---|---|
| p27 en p28 gemerged (conflict in `scripts/beeld/scenes.json` opgelost: onze kant, alle 7 `p28-`-scenes aanwezig) | - | - | merges `6c8d8d696`, `f2a444de7` |
| Meting: een tegel uit de decoder-werker kost op de hoofdthread 7,7 ms (mediaan stadstegel), p95 21 ms, max 37 ms aan deserialiseren, buiten elk budget | `scripts/perf/tileparts_meet.mjs` | draait los: `node scripts/perf/tileparts_meet.mjs C:/Users/abuis/GIT/GDE-Groningen/game/world` | zie git log |
| Tegel in begrensde delen (pure module: wegen, splitsen, samenvoegen, werker-kant, hoofdthread-kant met pomp) | `game/js/tileparts.js` | nog geen test (stap 1) | zie git log |
| Bedrading decoder: `makeWorkerDecoder(..., { parts: true })`, `decode.pump`, de werker bedient `pull` en `drop` | `game/js/tilestore.js`, `game/js/tileworker.js` | `tilestore_test` 4/4, `tilestore_timeout_test` 11/11 (bestaand gedrag zonder `parts`) | zie git log |

## BEZIG

De delen staan nog UIT in het spel: `loadTileWorld` geeft `parts` nog niet door en `TileWorld.follow` roept `decode.pump` nog niet aan.

## VOLGENDE STAPPEN

1. `scripts/tileparts_test.mjs` schrijven (pure test, stijl van `scripts/tilestream_test.mjs`): (a) `createAssembler(splitTile(t).head)` plus alle
   delen geeft een tegel die `assert.deepStrictEqual` gelijk is aan `t`, met `gids`; (b) een lichte tegel komt als `{ tile }` terug; (c) geen deel
   zwaarder dan `PART_WEIGHT` behalve een deel van één rij; (d) `createPartFlow`: vóór de eerste `pump` wordt alles meteen getrokken; na een
   `pump(1)` hoogstens 1 deel per pomp; na `IDLE_MS` zonder pomp alles (neptimer); een taak met `prio() < 0` wordt in één keer getrokken
   (NOG TE BOUWEN in `pump` en bij `head`, zie Besluiten); dichtste tegel eerst; `forget` stuurt `drop`. (e) server en flow rug aan rug.
2. `game/js/tileworld.js`: in `loadTileWorld` een benoemde optie `parts = true` (NIET in `...opts`, die gaan naar de TileStore) en doorgeven
   aan `makeWorkerDecoder(url, n, ID_ASIDE, { skip, parts })`. In `follow()` vóór `tileQueue.run`:
   `const dec = this.store && this.store.decode; this.partMs = dec && dec.pump ? dec.pump(budgetMs, this.tileQueue.items.length > 0) : 0;`
   en de rijen krijgen `Math.max(budgetMs - this.partMs, budgetMs * 0.25)`. Test: `tileworld_test`, `tilestore_hold_test`, `tile_reload_race_test`.
3. `game/js/main.js` (regel met `planner.spend('tile', performance.now() - tegelT0)`): tel `world.map.partMs || 0` erbij. `loadTileWorld`-aanroep
   (regel ca. 943): `parts: !perfOff('tegeldelen')` voor een A/B in Electron. Test: `node --input-type=module --check < game/js/main.js`,
   `streamsoepel_wiring_test`, `streamplanner_test`.
4. Het meetharnas `scripts/perf/streamscenario.mjs` schrijven (ontwerp staat in Besluiten) en de zeven scenario's draaien met
   `--decoder=clone` (voor) en `--decoder=delen` (na); cijfers in `docs/STREAMING-13-12.md`.
5. Garantie "botsers vóór beeld": meet in het harnas met `--frame=33` en `--frame=50` of de speler in een tegel zonder rijen komt. Zo ja:
   in `follow()` de rijen van een tegel waar de speler binnen 2 s is via `planner.grant('urgent')` (main.js) afwerken. Test erbij.
6. Samen spelen: test dat een gast zijn eigen tegels volgt (`main.js` gebruikt `hoofdspeler(world)` in `tileFocus`; `players.js`): bronscan
   plus een pure test met `tileFocus`. Regel in CHANGELOG onder [Unreleased] en in `scripts/coop_coverage.json` voor `tileparts.js`.
7. `meetmachine.yml`: onderdeel `streaming` dat `streamscenario.mjs --md --json` draait en altijd met 0 eindigt (meldt, kleurt niet rood).
8. `docs/STREAMING-13-12.md` afmaken, ARCHITECTURE.md (regel bij "Streaming and pop-in") aanvullen met `tileparts.js`, `node scripts/spec_check.mjs`.
9. Electron-meting (alleen op een rustig moment, één instantie, `--no-sandbox --in-process-gpu`, profiel en uitvoer onder `.scr/`):
   `scripts/qa/popin.mjs` of `scripts/perf/run.mjs --hitch` route ring, met en zonder `?perfoff=tegeldelen`, gepaard. Stage met
   `GDE_PREBUILT_WORLD=C:/Users/abuis/GIT/GDE-Groningen/game/world GDE_STAGE_OUT=<worktree>/.scr/stage/game node desktop/build.mjs`.

## BESLUITEN EN VALKUILEN

- **Write en Edit werken alleen in de worktree van de sessie**: een agent die elders start moet eerst `EnterWorktree` met `path` naar deze worktree doen.
- **Er is al veel**: één planner (`streamplanner.js`), prefetch op snelheid en richting (`tilestore.js prefetch`, 1500 m plus 10 s), rijen in
  stukken van 1,2 ms (`tileworld.js addTileSteps`), tegel-klaar-niveaus (`tileready.js`), plaatsingsvensters (`placementurgency.js`),
  `placeNear` (p28), Electron-pop-inmeting (`scripts/qa/popin.mjs`), node-ritten (`scripts/perf/streamdrive.mjs`, `streamsoepel.mjs`). Doe dat niet over.
- **Het gat dat ik vond**: de structured clone van een gedecodeerde tegel (bericht van de werker) valt buiten elk budget;
  `docs/PROVINCIE-PLAN.md:542` noemde het al ("structured clone ~22 ms (open: typed arrays)"). De stad is sinds de sparse wereld niet meer gepind en
  stroomt dus ook: 58 stadstegels van mediaan 7,7 ms.
- **Verworpen**: (a) decoderen op de hoofdthread in plakjes (2 tot 3 keer zoveel hoofdthreadtijd als de clone); (b) lui `event.data` lezen
  (werkt alleen in Chromium, niet te testen in node); (c) typed arrays overdragen (dan bouwt de hoofdthread alsnog alle rij-objecten).
  Gekozen: de werker houdt de tegel vast en de hoofdthread trekt delen van ca. 1 ms binnen het tegelbudget; de tegel die eruit komt is dezelfde objectboom.
- **Afstelling**: `WEIGHT_PER_MS = 4700`, `PART_WEIGHT = 4000` (gemeten 4700 tot 5300 gewicht per ms op deze, drukke, machine). Grootste deel p95 ca. 1,4 ms.
- **Nog te bouwen in `createPartFlow`**: een taak met `prio() < 0` (cutsceneshots -1000, teleportvenster -500, warmPoint -500) moet in één keer
  getrokken worden, bij `head` en in `pump`; anders wacht een sprong zonder laadscherm op 1 tot 2 delen per beeld.
- **Ontwerp harnas** (`streamscenario.mjs`): echte tegels van schijf, echte `TileStore`/`TileWorld`/planner, virtuele klok per beeld, latentiemodel
  (lezen 6 ms, decoderen 90 ms per MB ruw), het rijenwerk is echte tijd. Scenario's ring 55 m/s, stad in 33 m/s, vlucht 110 m/s
  (`flightPrefetchRadius(700, 900)`, `ahead: 14`), trein over `G.routes` `spoor-delfzijl` met `warmRoute`, snel reizen naar Delfzijl achter het
  laadbudget (`loading: true`, `grant('tile', 12 * planner.coverScale)`), save laden in Winschoten, omkeren 4 km x 3. Plaatsen uit
  `index-provincie.json` `global.places`. Andere plannerklassen maken hun toekenning op (`--druk=1`). Meet: tijd gewenst tot rijen compleet,
  afstand speler tot tegel op dat moment, beelden in een tegel zonder botsers, tegelwerk tegen budget, berichtkosten per beeld
  (`v8.deserialize` van elk bericht), piek tegels en ruwe bytes, herladingen, aankomsttijd ring 300/1000/1500 m.
- **De pc is gedeeld en druk**: alle tijden hierboven zijn in node op een belaste machine gemeten; verhoudingen kloppen, absolute ms niet precies.
- **Niets in Electron gezien of gemeten** tot nu toe.
