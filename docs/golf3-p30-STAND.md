# Stand pakket 30 (golf3-p30): toestandsmachines en houders

Branch `golf3-p30`. Bron: audit-statemachines (13-12). Overzicht per bevinding: `docs/STATEMACHINE-FIXES-13-12.md`.

## GEDAAN

- `statemachine.js`, `lifecycle.js`, `holds.js`, `invariants.js` (export `brokenNow(world, ctx, rules)`, houd stabiel voor `invariantswatch.js` van golf3-f2-qa), `invariantslive.js`; test `scripts/statemachine_test.mjs` (21 ok).
- Fixes nr. 1 tot 11, 13, 14, 15, 18, 21, 24, 28, 34, 35, 37 (deels), 38, 39 (deels); test `statemachine_wiring_test.mjs` (28 ok), `state_reset_behavior_test`, `coop/kickstem_test`, `storybase_test`.
- `camerahouder.js` uitgerold over 26 modules (P28 gemerged).
- Nr. 40 (deels): `input.js` negeert een toetsherhaling na `reset()` als verse druk en wist de tikstanden; test `scripts/inputreset_test.mjs`. De controller laat `heldAction` bij `safety.js:137` nog niet los.
- Docs en dekking: `INVARIANTEN-FUZZ-13-12.md`, `coop_coverage.json`.

## BEZIG

Niets lopends.

## VOLGENDE STAPPEN

1. Nr. 31: `audio/scenario.js` failed-tak stopt de lopende track en probeert later opnieuw (`audio/radio.js:618`); test: nieuwe pure test met nepsporen.
2. Nr. 32: `audio/radio.js cueGmusicTrack` eerst `inBreak = false; breakId++`; test in dezelfde stijl.
3. Nr. 40 (rest): `gamepad.js:655` laat `heldAction` los bij `safety.js:137`; test `controller_ingame_test`.
4. Nr. 12: `story.js:228` een missiestap alleen afgeleid gedaan als hij ook in `completed` staat; test `storysave_test`.
5. Kleine: wegversperring (`police.js:886`), leenvoertuig bijbaan na laden (`sidejobs.js:1418`).
6. Daarna #1603 tot #1606 (zie fixes-doc, "Niet gerepareerd").

## BESLUITEN EN VALKUILEN

- Geen merge van integratie-0.73 in deze branch; de coordinator merget. Overlap met integratie-0.73 niet nagelopen (`git diff --name-only integratie-0.73...HEAD` geeft meerdere merge-bases).
- Na merge met golf3-p28 falen drie tests ook op p28 zelf: `coop/hostwissel_test`, `binnenwanden_test`, `realsets_test`.
- Scripts met `--input-type=module --check` voor syntaxis; tests met gewone `node`.

## NIET GEMETEN

Geen Electron, geen volledige suite, niets in beeld bekeken. Alleen gerichte node-tests.
