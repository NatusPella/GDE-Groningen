# Stand golf3-f3-perf (Sonnet 5.5 heeft overgenomen van Fable, 13-12)

Doel: performance op elk kwaliteitsniveau (kwaliteitsladder). Plan: [PLAN-13-12-golf3-f3-perf.md](PLAN-13-12-golf3-f3-perf.md). Cijfers: [PERF-LADDER-13-12.md](PERF-LADDER-13-12.md).

## GEDAAN
1. `game/js/qualityladder.js` (tabel, profielen, budgetten, `checkBudget`), toets `scripts/qualityladder_test.mjs` (272 controles).
2. Drukte op straat (`worldDensity`) in `simload.js`, `gfxprofile.js`, `settings.js`; test `scripts/perf_ladder_test.mjs`.
3. Route r46 in `scripts/perf/routes.js`, `scripts/perf/ladder.mjs`, `zwak.mjs` geeft standen door, `?preset=<stand>`.
4. Instellingen > Beeld met één keuze Beeldkwaliteit en Geavanceerd (`pausemenu.js`, `settingsrules.js`); `gfx_profile_test`, `spelmenu_test` groen.
5. Budgetten op gemeten tellingen van 13-12 (commit 0a2662428); `spec_check` groen.
6. PERF-LADDER-13-12.md geschreven uit de runs in `.scr/perf/ladder/`.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Herdraai `node scripts/perf/ladder.mjs` op een rustige machine, zet de tijden (cpuMs, gpuMs, frameMs) in de budgetten; test: `qualityladder_test`.
2. Beeldscenes `f3-*` in Electron bekijken (Instellingen > Beeld); nog niet bekeken.
3. Steam Deck en iGPU op eigen hardware meten, daarna `ownHardware` weghalen.
4. f4-visuals: een nieuw niveau krijgt een regel in ATMO_LEVELS en CLOUD_SHADOW.levels (onbekend valt terug op middel); nu niet nodig, de ladder heeft geen nieuwe niveaunamen.

## BESLUITEN EN VALKUILEN
- Interne namen laag, middel, vlot, hoog blijven (opslag); getoond: Laag, Midden, Hoog, Ultra.
- Tijden zijn doelen, tellingen zijn harde grenzen; belaste machine telt tijden niet.
- Overlap met golf3-p30 (pausemenu.js, settings.js, startscreen.js, scenes.json) en p29 (CHANGELOG, coop_coverage): kleine wijzigingen houden.

## NIET GEMETEN OF IN BEELD GEZIEN
Rustige-machine-tijden, Steam Deck, iGPU, Electron-beeld van het menu en de f3-scenes.
