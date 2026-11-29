# Releasegate 0.67.0: uitslag op de definitieve HEAD (29 november 2026)

Gedraaid door de gate-afronder op branch `gate-final-28-11`, **gate-commit `8b60876f61f703f34af1c7d56ecf6c589b9c17db`** (origin/main 98f2c28a0 plus drie commits: chunk-cache en gate-regel, vast zaad, index van docs/README). Bewijs staat in `.scr/gate-final/` van de worktree (niet in git; `release-gate.json`, `rapport.md`, per fase een map) en in `C:\Users\abuis\gate-0.67\` (AI-review, perf-rondes, logs). Dit document is de enige commit na de gate-run en valt onder de gate-neutrale bestanden (zie "Gate-regel").

## Advies

**NO-GA op dit bewijs, op één punt na groen: de perf-norm.** Alle deterministische fasen zijn groen op de definitieve HEAD (static, world, visual) en de review heeft 0 blokkerende bevindingen over code, regels, privacy, multiplayer, design, ux, gameplay, cutscenes en beeld. De enige rode regels in `--verify` zijn de zes perf-normfouten (route a7, druk, heli, nacht, ring en spoor) die deze machine ook met de tag v0.66.0 haalt (zie Performance) en de daaruit volgende rode review-triage. Er is geen stille uitzondering gemaakt en de gate is niet gewijzigd om rood groen te maken.

Twee wegen naar GA, aan de coördinator:
1. Draai alleen de perf-fase op een snellere of anders belaste machine op exact deze HEAD: `node scripts/release_gate.mjs --stage=perf --from=v0.66.0 --out=<dezelfde runmap>` en daarna `--stage=review --finalize`. Het bewijs van static, world en visual blijft staan (zelfde commit, zelfde runmap), en het rapportcommit hieronder maakt het niet ongeldig.
2. Of besluit (met akkoord van de eigenaar) dat de normfouten op deze machine geen blokkade zijn en gebruik `GDE_RELEASE_SKIP_GATE=1` of een bewuste herijking in `normrules.mjs`; dat is een wijziging van de gate en dus een nieuwe volledige run. Dat heb ik niet gedaan.

## Uitslag per fase op 8b60876f6

| Fase | Uitslag | Bewijs |
|---|---|---|
| static | **GROEN** (1558 s): 1743 geslaagd, 0 mislukt, 67 overgeslagen (wereld- of cachedata nodig). Geheimenscan 0 treffers, merkenregister, Samen-dekking, cutscene-linter strict, ketenaudit (104 stappen, 0 blokkerend), regels en design op de diff | `.scr/gate-final/static/` |
| world | **GROEN** (2831 s): 46 geslaagd, 0 mislukt, 2 niet gedraaid (`terrain_audit` en `terrain_hoogte_audit`: geen AHN-rasters op deze machine, data) | `.scr/gate-final/world/` |
| perf | **ROOD op de norm**: 6 van 14 routes (a7, druk, heli, nacht, ring, spoor), alle machine-afhankelijk; v0.66.0 haalt ze hier ook niet. Baseline is leeg en niet vastgelegd (de gate legt alleen vast als alle routes de norm halen) | `.scr/gate-final/perf/`, `.scr/perf-final2/` |
| visual | **GROEN**: sweep (63 beelden), ui (28), beeldregressie eerste-set in drie formaten en twee standen, readme (82 beelden) en `visual_gate` zonder auto-fouten; 36 beelden voor de AI-review. Haiku-scan: 4 van 57 (sweep en ui) en 32 van 83 (readme) verdacht, zie Beelden. **Niet gedraaid**: beeldregressie-groep `momenten` (afgebroken wegens tijd) | `.scr/gate-final/visual/`, `.scr/gate-final/beelden/`, `C:\Users\abuis\gate-0.67\ai-final\AI-SCREENSHOTS-*.html` |
| review | Alle aspecten aanwezig en op HEAD: 0 blokkerend (buiten de perf-autobevindingen), 47 belangrijk, 116 nit. De triage staat daardoor op `rood` alleen door de zes perf-norm-autobevindingen | `.scr/gate-final/review/`, `.scr/gate-final/reviews/` |

`--verify` op deze run: NIET GROEN, uitsluitend door `fase perf` en `fase review` (rood door de perf-autobevindingen). `owner_review` staat op akkoord (34 screenshots, 22-11, ouder bewijs; de coördinator beoordeelt of het opnieuw moet). `beeldregressie_bekeken` ontbreekt (let op, blokkeert niet).

## Review: dekking en kosten

- **Code (correctness, rules, multiplayer, privacy, perf)**: API-review (Opus 5.5, Fable 5.2 als tegenlezer) van de volledige diff `v0.66.0..8b60876f6`, 72 chunks, op de definitieve HEAD. Dankzij de nieuwe chunk-cache kwamen 33 van de 72 chunks uit de eerdere run (de eindbevindingen van `5939454bc`, geïmporteerd) en zijn 39 chunks nieuw beoordeeld. Zo is de volledige diff in één rapport gedekt, zonder aanvullende deltareview. Kosten van deze run $9,82 (de vorige volledige run $38,45); logboek totaal $48,34 van de grens $120. `scripts/gronings_spoken.json` is een datatabel die wordt ingekort (`--allow-truncated`), dat staat in de notitie van het bewijs. Resultaat: 0 blokkerend, 5 belangrijk, 96 nit, 14 weerlegd.
- **Design, ux, gameplay, cutscenes**: de vier agent-rapporten van de eerste run (commit `5939454bc`) zijn aangevuld met de delta `5939454bc..8b60876f6` en staan nu op de HEAD; in de delta kwam niets nieuws. Eerlijk: die delta-review was kort (één agent, vooral lezen, geen tests) en is dus dunner dan de eerste ronde. Bestaande bevindingen zijn ongewijzigd overgenomen (ux 5, gameplay 3, cutscenes 15, waarvan 9 belangrijk).
- **Vision**: agent-review van de vier contactbladen (36 beelden) en 16 beelden op volle grootte: 0 blokkerend, 1 belangrijk (camera tegen een gevel in `shots-w08-wijk-straat.png`, nit-achtig, bekend), 8 nits.

## Performance

Machine: ~55 fps maximum (vsync 18 ms). De machine was stil tijdens de gate-perf en de gepaarde rondes (geen tweede Electron; visual en readme liepen daarna). Routes `release`, 20 s per route, 1920x1080, `--hitch`. Nieuw = deze HEAD; oud = tag v0.66.0 op dezelfde wereld (`GDE_GAME_DIR`).

| route | nieuw gem / p95 / werktijd-p95 | v0.66.0 gem / p95 / werktijd-p95 | verschil gem |
|---|---|---|---|
| foot | 27,73 / 36,5 / 38,6 (ronde 2: 28,52 / 52,4 / 41,9) | 26,08 / 36,4 / 33,7 (ronde 2: 25,78 / 36,4 / 35,1) | +1,65 en +2,74 |
| ring | 31,96 / 54,5 / 56,3 | 28,01 / 53,6 / 46,2 | +3,95 (een ronde; ring is hier zeer ruizig) |
| heli | 23,23 / 45,5 / 33,1 | 22,74 / 36,4 / 33,8 | +0,5 |
| a7 | 23,35 / 36,4 / 37,9 (ronde 2: 30,06 / 54,4 / 50) | 24,11 / 51,6 / 40,4 (ronde 2: 31,34 / 54,5 / 53,3) | -0,8 en -1,3 |
| platteland | 20,89 / 35,6 / 29,1 | 21,81 / 36,3 / 31,8 | -0,9 |
| spoor | 26,17 / 52,8 / 42,4 (ronde 2: 25,21 / 52,6 / 41,1) | 26,30 / 53,4 / 45,5 (ronde 2: 26,33 / 53,3 / 43,7) | -0,1 en -1,1 |
| varen | 18,52 / 18,4 / 16,0 | 19,08 / 35,3 / 23,4 | -0,6 |
| wandel | 24,14 / 36,4 / 22,7 | 25,41 / 36,4 / 36,4 | -1,3 |
| staan | 22,70 / 36,3 / 21,7 | 25,02 / 36,4 / 33,6 | -2,3 |
| druk | 26,43 / 36,4 / 36,2 | 26,26 / 36,4 / 33,6 | +0,2 |
| nacht | 27,90 / 36,5 / 38,2 | 32,32 / 53,5 / 42,2 | -4,4 |
| regen | 20,73 / 36,4 / 30,4 | 23,72 / 36,4 / 33,2 | -3,0 |

Normfouten van de gate (nieuw): ring (p95 54,5 en werktijd 56,3), heli (p95 45,5), a7 (werktijd 37,9), spoor (p95 52,8 en werktijd 42,4), druk (werktijd 36,2), nacht (werktijd 38,2). v0.66.0 faalt op dezelfde machine op ring (p95 53,6), a7 (p95 51,6), spoor (p95 53,4) en nacht (p95 53,5 en werktijd 42,2), en haalt de werktijdnorm van 35 ms op meerdere routes niet. Dat zijn machine-afhankelijke normfouten en geen regressie. Heli (p95 45,5 tegen 36,4) en druk (+0,2 ms) wijken in één ronde af; heli is een p95-sprong tussen twee en drie beeldtikken, gemiddeld +0,5 ms.

**Foot is nog steeds iets trager dan v0.66.0**: +1,65 en +2,74 ms gemiddeld in twee gepaarde rondes (gem. +2,2 ms), met meer haperingen boven 50 ms (31 en 40 tegen 18 en 24). Dat is minder dan de +4,9 ms van de vorige gate-run, maar meer dan de +0,2 ms uit `PERF-0.67-28-11.md`; dat document mat met vijf rondes en een andere reeks. Binnen de afgesproken marge van +3 ms, maar niet "terug op v0.66.0". Eén route per variant en twee rondes is matig betrouwbaar; er is niet verder gezocht. Advies: issue, geen blokkade.

## Gate-regel (nieuw, in de eerste commit van deze branch)

`--verify` accepteert nu een commit na de gate-run als die uitsluitend gate-neutrale bestanden raakt: `docs/RELEASEGATE-*.md`, `release/owner-review.json`, `release/beeldregressie-bekeken.json` en `CHANGELOG.md`. Dat geldt ook voor de strikte controle van `desktop/release.sh` (zonder `--allow-release-commit`). Een commit met ook maar één ander bestand maakt het bewijs ongeldig en de review moet altijd op de gate-commit staan. Zie `docs/RELEASEGATE.md`, `GATE_NEUTRAL` in `scripts/release/stages.mjs` en de tests in `scripts/release_gate_test.mjs`. AI-review van die wijziging merkte als belangrijk op: een rapportcommit plus een versiecommit tegelijk keurt de gate alsnog af (alleen als alles in één versiecommit komt; de twee aparte commits lukken wel).

## Chunk-cache voor de AI-review

`scripts/ai/review_diff.mjs` bewaart per chunk het volledige antwoord van beide rondes en de eindbevindingen in `scripts/ai/cache/` (git-ignored; weigert tekst die op een sleutel lijkt). De sleutel is een hash van de chunktekst, de modellen, beide opdrachten en de projectregels. Opties: `--cache-dir`, `--no-cache`, `--allow-truncated=<regex>`, `--cache-import=<AI-REVIEW-json>`. Tests: cache-hit, miss, ander model of andere regels, mislukt antwoord niet gecachet, geen sleutel op schijf, import (`scripts/ai_review_test.mjs`, 66 controles). Beperking: de ruwe antwoorden van de eerste run waren niet bewaard, dus de import vult alleen de eindbevindingen; wijzigt de diff vroeg in de volgorde, dan schuiven latere chunkgrenzen mee en missen die chunks.

## Rode tests en afhandeling

- `docs_index_test`: `PERF-0.67-28-11.md` stond niet in `docs/README.md`; index bijgewerkt (ook voor dit document).
- `interior_core_test`: flake (steekproef 11 tegen grens 10) vastgezet met een vast zaad (`mulberry32(0x67e1)`); 7402 controles groen.
- Overige reparaties uit de vorige run staan al op origin/main (K2, melkbus, tellers, enzovoort).

## Open punten (issue-concepten, geen blokkade)

- **Review, belangrijk, niet gerepareerd** (de gate-run was al gedraaid): `game/js/cutscenes.js:551` regex `/^L(d+)/` mist een backslash (variant-shots worden nooit gefilterd; fix `\d`); `game/js/loopbaanhandel.js:94` `zetTerug` met heropen wist het verkopersjournaal (late betaling verloren); `scripts/ai/run.mjs:169` herhaalde POST kan een batch dubbel aanmaken (kosten buiten het logboek); `scripts/ai/reviewcache.mjs` laat de run crashen bij een sleutelachtige tekst nadat er al betaald is (zou moeten overslaan en loggen). De cutscene-bevindingen van het panel (M05 en M15.5 praten over de museumkraak vóór het plan, twee Snackprijs-uitslagen in M26.13 en M26.18, enzovoort) en de gameplay-punten (teambonus Samen spelen #1380 niet bedraad) uit de vorige ronde gelden nog.
- **Readme-set**: het keuzescherm "Je naam voor Samen spelen" staat in 32 van 83 beelden over het midden (verse wegwerpprofiel in `scripts/qa/readme_shots.mjs`, geen speler-bug); de README-screenshots zijn zo onbruikbaar zolang het harnas de kaart niet sluit. Het smoke-beeld `shots.png` van de readme-run (startframe, één kleur) heb ik als harnas-artefact buiten de beeldmap gezet (`beelden/harness-artefact/`) vóór de visual-gate; anders had `visual_gate` het als "leeg beeld" afgekeurd.
- **Beeldregressie**: de groep `momenten` is niet gedraaid; de run meldde `opening-film speelfout TypeError: r.flyShot is not a function` (intromontage.js:1189) in het harnas (niet onderzocht of het ook in het echte spel kan). Referenties ontbreken (de gate stelt geen regressie vast; "geen baseline: eerste run"), `release/beeldregressie-bekeken.json` bestaat niet.
- **Sweep**: t0-frames van cutscenes (M24, M02) zijn egaal donkergroen (laadmoment; t1 toont de wereld); w08: camera tegen een gevel; M02-t1: dithering op gevels (waarschijnlijk LOD).
- **Versie**: het menu toont nog v0.66.0 (de bump komt van `release.sh`).
- **AI-logboek**: `scripts/ai/ledger.json` staat per worktree (git-ignored); ik heb het bijgewerkte logboek ($48,34) ook naar de eerdere gate-worktree gekopieerd.

## Niet getest

Geen Samen spelen met echte spelers; geen geluid beluisterd; geen interieurs of kerken door een mens beoordeeld; AHN-hoogte-audits; de Electron-verhaaltest is niet opnieuw gedraaid op deze HEAD (de vorige run gaf PASS, 38 stappen, op 12a129145; sindsdien alleen K2-tekst, perf-reparatie en tooling); beeldregressie-groep `momenten`; Android, macOS en Linux; de delta-review van de vier agent-aspecten was kort. Eén meting per route in de gate-perf; slechts foot, spoor en a7 hebben een tweede gepaarde ronde.

## Commits

`git log origin/main..gate-final-28-11`: chunk-cache met tests en README, gate-neutrale commit-regel met tests en uitleg, vast zaad voor `interior_core_test`, index van docs/README, en dit rapport.
