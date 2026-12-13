# golf3-f2-qa: STAND (13-12, overgenomen door Sonnet 5.5)

Plan: docs/PLAN-13-12-golf3-f2-qa.md. Pure tooling, geen spelergedrag. Samen spelen: alles lokaal per apparaat; elke speler keurt zijn eigen wereld, niets over het net, geen hostrecht. De samen-fuzz speelt wel host en gasten tegen elkaar.

## GEDAAN
- Fuzz solo en samen (`scripts/toestand_fuzz.mjs`, `scripts/qa/fuzz/*`), test `toestand_fuzz_test.mjs`.
- Invariantenpaneel F7 (`game/js/invariantpanel.js`), runsamenvatting (`runsummary.js`); tests `invariantpanel_test.mjs`, `runsummary_test.mjs`.
- Testdekking met ratel, testgraaf, flaky-scan (`scripts/testdekking.mjs`, `scripts/lib/testgraaf.mjs`, `scripts/flaky_scan.mjs`).
- Spelbot-regressieset (`scripts/bot/regressie*.{mjs,json}`), kleine suite en nachtsuite (`.github/workflows/klein.yml`, `nacht.yml`, `scripts/ci/*`).
- Hernoemd: `game/js/invariants.js` is nu `game/js/invariantswatch.js` (regels over tijd en getallen: NaN, dubbele modi, tellers terug, hangende overrides). Reden: golf3-p30 heeft een ANDER `game/js/invariants.js` (betekenisregels op holds en statemachines, `INVARIANTS`, `brokenNow`, `createInvariantChecker`); met dezelfde naam werd het een add/add-conflict. De twee zijn aanvullend. `kern_samen.mjs` laadt p30's `brokenNow` automatisch als `invariants.js` bestaat (na de merge); op deze branch bestaat het niet en wordt het stil overgeslagen.
- `scripts/bezitinterior_test.mjs` was verouderd (verwachtte dat een gast nooit kan beheren); sinds het besluit van 13-12 (elke speler gelijk, bezit per speler #429) beheert een gast zijn EIGEN pand. Test gelijkgetrokken; de code is niet aangepast.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Na de merge met golf3-p30: `invariantpanel.js` en `kern_solo.mjs` ook p30's `brokenNow` laten meenemen (nu alleen `kern_samen.mjs`). Test: `node scripts/toestand_fuzz_test.mjs` plus een mutant op een p30-regel (bijv. `walletInFlight` zonder jacht) die gevonden moet worden.
2. Route `halfuur` in `scripts/bot/regressieset.json`: `minStappen` invullen na een eerste goede Electron-run. Test: `node scripts/bot_regressie_test.mjs`. Vraagt Electron: niet nu.
3. Kleine suite 316 s tegen budget 300 s: kijk in `scripts/ci/kleine_suite.json` en `scripts/lib/testgraaf.mjs` of een raking van `main.js` minder tests hoeft te kiezen. Test: `node scripts/ci_suites_test.mjs`.
4. `world.time` loopt in clipmodus een keer terug (2,26 naar -33,62; negatieve dt bij de virtuele klok). Eerst reproduceren (Electron, beeldservice); mogelijke fix in `game/js/main.js` of de beeldservice.

## BESLUITEN EN VALKUILEN
- Geen `run_tests.mjs` (25+ minuten); gericht testen met `*_test.mjs`.
- Het rooster van de nachtsuite blijft UIT tot de eigenaar het aanzet.
- `node --check` op ESM: gebruik `node --input-type=module --check < bestand`.

## NIET GEMETEN OF IN BEELD GEZIEN
Routes `opening` en `halfuur` in Electron, `--run-summary` in Electron, `klein.yml` en `nacht.yml` op Actions (niet gepusht), fps. Na de hernoeming is niets in Electron opnieuw bekeken; alleen de node-tests (toestand_fuzz, runsummary, invariantpanel, testdekking, bot_regressie, ci_suites, bezitinterior, coop_coverage_audit) zijn groen.
