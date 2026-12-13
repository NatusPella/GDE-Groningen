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

Delen staan AAN in het spel (`loadTileWorld` geeft `parts` door, `follow` pompt, `?perfoff=tegeldelen` is de A/B). Het harnas
`scripts/perf/streamscenario.mjs` draait (ring gemeten, zie hieronder); de andere zes scenario's zijn nog niet gedraaid.

Eerste harnascijfers (node, drukke pc, alleen scenario ring, beeld 16,7 ms): berichtkosten per beeld clone max 24,2 ms, p95 17,5 ms; delen max 8,4 ms,
p95 1,75 ms. Beelden boven 8 ms (rijen plus berichten): clone 99, delen 74; boven 16 ms: 35 tegen 25. Opvallend: `rijenMax` is in beide
standen ca. 110 ms (een enkel beeld met rijenwerk ver boven budget): dat is een apart gat, niet de clone.

## GEDAAN (aanvulling)

- `scripts/tileparts_test.mjs` 11/11 ok (stap 1 klaar), inclusief prioriteit onder 0 in een keer en de nepwerker.
- Delen aangezet in `tileworld.js` en `main.js` (commit "Tegeldelen aangezet").
- `scripts/perf/streamscenario.mjs` gecommit en gerepareerd (lezen wachtte tijdens het opstarten op een klok die nog niet tikte).

## VOLGENDE STAPPEN

1. Resterende zes scenario's draaien met `--decoder=clone` en `--decoder=delen` (`--json=` en `--md`), cijfers in `docs/STREAMING-13-12.md` (bestaat nog niet).
2. Onderzoek de beelden met `rijenMax` ca. 110 ms (ring): welke rijenstap is dat, past hij in stukken van 1,2 ms?
3. Garantie "botsers vóór beeld": `gaten.beeldenInTegelZonderBotsers` was 0 in ring; meet vlucht, trein, reis met `--frame=33` en `--frame=50`; zo nodig `planner.grant('urgent')` in `follow()`.
4. Samen spelen: test dat een gast zijn eigen tegels volgt (`tileFocus` met `hoofdspeler`), regel in `scripts/coop_coverage.json` voor `tileparts.js`.
5. `meetmachine.yml`: onderdeel `streaming` dat `streamscenario.mjs --md --json` draait en altijd met 0 eindigt.
6. ARCHITECTURE.md (regel bij "Streaming and pop-in") met `tileparts.js`, daarna `node scripts/spec_check.mjs`.
7. Electron-meting op een rustig moment (stap 9 van het oude plan hieronder in Besluiten: stage met `GDE_PREBUILT_WORLD`, A/B met `?perfoff=tegeldelen`). NOG NIET GEMETEN: fps en GPU.

## WAT NIET IS GEMETEN OF GEZIEN

Niets in Electron; geen fps of GPU; niets in beeld bekeken. Alleen node-metingen op een drukke pc (verhoudingen, geen absolute ms).
`scripts/tileworld_test.mjs` kan in deze worktree niet draaien (mist `data/cache/province/province.json.gz`, omgeving). `scripts/streamsoepel_wiring_test.mjs`
faalt op `game/js/scene3d.js:579 'player' is niet geimporteerd` (komt uit de merge van golf3-p28/B3, niet uit F7; coördinator moet dat
bij de merge zien).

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
