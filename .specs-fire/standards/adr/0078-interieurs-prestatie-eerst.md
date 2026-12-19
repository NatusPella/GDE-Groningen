# 0078 - Interieurs: prestatie eerst, bouwen in plakken, gedeelde voorgecompileerde materialen

- **Status:** besloten (eis van de eigenaar, 19-12-2026, bij "interieurs overal waar die passen")
- **Datum:** 19-12-2026
- **Spec:** `.specs-fire/standards/wereld.md`, `docs/INTERIEUR-PERFORMANCE.md`
- **Verwant:** ADR 0044 (interieurs in het pand zelf), ADR 0049 (soort uit het pand), ADR 0075 (framebudget per deelsysteem), epic #1150, #1555

## Context

De eigenaar wil veel meer panden betreedbaar, maar eerst harde prestatie-eisen: nul kosten buiten het gebouw, geen hapering bij binnenkomen
(geen plak boven 8 ms), een vast budget per interieur, opruimen met een grens op het geheugen, en tellers die het meten. De meting van
19-12 in node liet zien dat het oude bouwpad een interieur in een frame maakte: tot 45 ms voor de geometrie en tot 18 ms voor het plan.

## Besluit

1. **Bij strijd wint de prestatie.** Past een soort niet in het budget, dan is het niet betreedbaar.
2. **Plannen en bouwen in plakken** van de framesnijder (`workers/mainslices.js`): de planner, de reparatie en de geometrie zijn
   generatoren met dezelfde uitkomst als de functie in een keer (tests vergelijken). Niets komt in de scene, de botsing of de portalen tot
   de laatste plak. Een plak van 8 ms of meer komt in `hitchlog`.
3. **Een interieur is een samengevoegde mesh** met drie gedeelde materialen (kamer, lamp, glas), het deurblad met het kamermateriaal, en
   een deur-cue van hooguit drie meshes met drie gedeelde materialen. Licht is gebakken in de vertexkleuren; geen lichtbronnen. Alle
   materialen compileren bij het laden (warm-up).
4. **Hooguit twee interieurs en zes mensen per interieur**; mensen buiten beeld slapen.
5. **Tellers** in `__scene3d.interiors()` en een budgettest op minstens 200 interieurs van alle soorten (`interior_perf_budget_test.mjs`).

## Afgewezen

- **Plannen in een Web Worker.** Het plan heeft de pandrij, de plekken (`FAC`) en de doorgangen nodig, en het resultaat is een grote
  boom die over moet; de plakken halen dezelfde grens zonder tweede pad en zonder kopie.
- **Interieurs voorbouwen en in de tegels opslaan.** Tegels worden groter (370.144 panden) en de wereldbouw duurder; de eigenaar eist
  nul opslag per gebouw. Het plan duurt in plakken hooguit enkele frames.
- **Bouwen pas bij het binnenstappen.** Dan staat de speler voor een lege hal; het kijkvenster (24 m met zicht, #1550) is de voorbouw.
- **Kamers als portalen met culling per kamer.** Meer draw calls dan de hele kamer in drie; pas zinvol bij interieurs met veel meer
  geometrie dan nu (hooguit 12.000 driehoeken).
- **InstancedMesh per meubeltype.** Meer draw calls (een per type) dan de samengevoegde mesh, en elk meubel is een paar dozen.
- **Twee programmavarianten als grens.** Zou het glas, de lichtvlek of het bordje kosten; zes varianten die bij het laden compileren
  geven bij binnenkomen evenveel compilatie: nul.
- **Een LRU van meer dan twee interieurs.** Elk interieur kost 0,2 tot 1,5 MB; het opnieuw bouwen kost nu alleen plakken.

## Gevolgen

- `interiorrules.js` `planInteriorSteps`, `interiorlayout.js` `generateLayoutSteps`/`repairLayoutSteps`, `interiorupper.js`
  `generateUpperSteps`, `interiorbuild3d.js` `buildInteriorGeometrySteps`; de oude functies blijven en lopen de generator in een keer af.
- Tests die het interieur via `updateInteriors` laten bouwen, moeten `sliceFrame()` draaien zoals het spel (`interior_npcspreiding_test`).
- `leafMaterial` is weg; de deur-cue tekent het kader en de mat als een mesh met vertexkleuren, de puls is gedeeld.
- Nog in Electron te meten: frametijd bij binnenkomen, heappiek na tien interieurs, GPU-geheugen (zie de doc).
