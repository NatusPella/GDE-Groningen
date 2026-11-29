# Perf 0.67: de voetroute tegen v0.66.0 (28-11, Refs #1428)

De releasegate vond op route `foot` (te voet door de binnenstad) +4,9 ms gemiddeld en een p95 van 54 tegen 36 ms ten opzichte van v0.66.0. Dit document legt vast wat daarvan reproduceerbaar was, waar het vandaan kwam en wat er is gerepareerd.

## Methode

- Zelfde machine, stil (geen andere Electron), zelfde wereld (`GDE_PREBUILT_WORLD`), alleen de JS verschilt: `v0.66.0` (stage `v066`), `origin/main` f38b933b5 (stage `main`) en main met de fix (stage `fix1`).
- Afwisselend en gepaard per ronde (volgorde omgedraaid per ronde), 20 s per route, 1920x1080, `scripts/perf/run.mjs`; foot 5 rondes per variant, de overige routes 2 rondes. Cijfers zijn gemiddelden over de rondes.
- Een CPU-profiel van de voetroute (15 s, `PERF_PROFILE=foot`) per variant, verschil per functie en per aanroeper.
- Niet gedaan: een bisect over de 60 first-parent-merges. Het profiel wees de oorzaken direct aan, en de ruis tussen twee runs (zie onder) is te groot voor een bisect met een paar ronden per punt in 90 minuten.

## Wat de metingen zeggen

- De regressie op foot is echt maar kleiner en ruiziger dan in de gate: +2,2 ms gemiddeld (25,9 tegen 28,1), meer haperingen boven 50 ms (21 tegen 37 per run). De p95 springt tussen 36 ms (twee beeldtikken) en 54 ms (drie): hij zit rond de 5%-grens, dus één slechte run zet hem op 54. Gemiddelde en aantal frames boven 50 ms zijn stabielere maten dan p95.
- Spoor was in de gate "gelijk"; in deze gepaarde reeks was main +3,5 ms gemiddeld trager (28,9 tegen 25,4) met meer haperingen.
- a7: p95 52 tegen 43 uit de gate is niet te reproduceren (in alle drie de varianten 36,5 ms, gemiddelde gelijk).

## Oorzaken (uit het profiel van main tegen v0.66.0)

1. `updateCalendar` (calendarday.js) vroeg elke frame `getStoryView()` aan voor de dagbegrenzing. Die telt alle stappen van het verhaal met `stepDone`, en dat is sinds de nieuwe stappen en `mootAfter`-regels (hoofdstuklijn) duurder: ca. 0,5 ms per frame op de hoofdthread (stepDone 53 naar 176 ms in 15 s, plus story.js en storyarc.js).
2. `streetdetail.js` (de tegel met straatdetail, een per streambeurt): `onRail` liep voor elke kandidaatplek over alle spoorsegmenten van de tegel met `Math.hypot`, en `streetfurniture.js` `segNear` (spoor en voetpaden) idem. Dat is de synchrone hap van tientallen ms in een frame bij een nieuwe tegel (profiel: clear, segDist en onRail samen ca. 220 ms in 15 s).

Niet de oorzaak (gemeten): `shopbind`/`interiorframe` (staat in beide versies in het profiel, een laadmoment), de geparkeerde-autostraal, het opwarmen van het voertuig-LOD (`totMax`, eenmalig per model, in beide versies).

## Reparatie (de kleinste ingreep)

- `game/js/calendarday.js`: de begrenzing wordt 0,5 s hergebruikt in het frame; nieuw spel, laden en slapen vragen altijd opnieuw (calendar_test 255/255 en safehuis_slaapdag_test 6/6 groen).
- `game/js/streetdetail.js` `onRail` en `game/js/streetfurniture.js` `segNear`: een segment waarvan de box (plus de afstand) het punt mist, wordt overgeslagen. Zelfde uitkomst, minder rekenwerk (streetdetail_test 38 ok, streetfurniture_budget_test ok).
- Geen feature weggehaald; de straatdetaillaag en de tegelvolgorde zijn ongewijzigd.

## Uitkomst (gemiddelde, ms; p95 en haperingen > 50 ms erbij)

| route | v0.66.0 gem / p95 / >50 | main voor fix gem / p95 / >50 | main na fix gem / p95 / >50 | rondes |
|---|---|---|---|---|
| foot | 25,9 / 36,4 / 21 | 28,1 / 46,3 / 37 | 26,1 / 39,4 / 25 | 5 |
| spoor | 25,4 / 52,5 / 128 | 28,9 / 53,8 / 151 | 25,4 / 53,0 / 131 | 2 |
| a7 | 23,4 / 36,6 / 116 | 23,4 / 36,5 / 110 | 23,2 / 36,5 / 116 | 2 |
| ring | 27,5 / 45,2 / 44 | 26,5 / 44,7 / 40 | 26,6 / 45,0 / 42 | 2 |
| wandel | 24,1 / 36,3 / 14 | 24,4 / 36,3 / 14 | 22,9 / 36,3 / 12 | 2 |
| heli | 21,7 / 36,3 / 33 | 23,3 / 36,3 / 34 | 22,7 / 36,5 / 36 | 2 |

Conclusie: foot en spoor zijn terug op v0.66.0 plus 0,2 ms gemiddeld (norm van de opdracht: plus 3 ms). De p95 van foot is in 4 van 5 gerepareerde rondes 36 ms; één ronde viel op 51,5 ms (dezelfde schommeling als bij v0.66.0, dat op ring in ronde 2 ook 54 haalde). Heli is +1 ms trager dan v0.66.0 met een groter p99 in beide main-varianten; niet geïsoleerd (twee rondes, binnen de ruis).

## Wat niet is bewezen

- Een bisect per merge is niet gedaan; ik weet dus niet welke merge de extra stappen (calendar) of de detailtegel veroorzaakte, alleen welke code.
- De resterende tail (frames boven 50 ms: 25 tegen 21) komt uit tegelbouw per streambeurt; die verder spreiden (tijdsbudget per tegel in `ensureDetail`) is niet gedaan.
- Alleen de Windows-Electron-build op deze machine; geen beeldcontrole nodig (geen visuele wijziging, tests tonen dezelfde uitkomst).
- De profielvergelijking gebruikt 2 profielen per variant van 15 s; verschillen onder ca. 50 ms per functie zijn ruis.
