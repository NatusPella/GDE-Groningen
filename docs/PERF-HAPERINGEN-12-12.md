# Haperingen bij het rijden en lopen (12-12, #1534, #1548, #1543)

Meting met de haperingenlog (`window.__hitchlog`, `scripts/perf/routes.js` zet hem per route in de uitvoer als `hitchlog`) op de vaste
routes foot en ring, Electron (`--hitch`), eigen worktree-stage. De machine was bij elke run al belast (CPU 95 tot 100 % vóór de start,
andere agents draaien mee): absolute tijden en fps zijn ruis, de uitschieters van seconden niet. Gepaarde runs: g1 tot g3 voor, g4 tot g12 na.

## Gevonden oorzaken (de vorige squad had de grashang niet toegewezen)

| Hang | Oorzaak | Maatregel |
|---|---|---|
| `3d:grass` 3 tot 16 s in één beeld (ring) | één groenvlak van 830 x 860 m met een meer en wegen: `dryPavedSplit` splitste 3,9 miljoen driehoekjes tot op 1,5 m (water en verharding wegen per knoop) | snoeien: een driehoek die aantoonbaar helemaal onder water (geen rand van de index in zijn doos) of onder één wegcapsule ligt, valt in zijn geheel weg (zelfde uitvoer, 5 tot 10 x minder knopen); de chunkbouw is een generator die `syncChunks` binnen het 3 ms-budget over beelden spreidt |
| `3d:roads:meubilair` 300 tot 590 ms | `furnitureForTile` (alle regels van een tegel) en `detailForTile` in één beeld | beide generators (gelijke uitvoer, bewezen tegen de oude functies); `streetfurniture3d.js` bouwt een tegel als taak met 3 ms per beeld uit de klasse 'road' van de planner, de dichtstbijzijnde eerst |
| `t-voetgangers:sites` 365 tot 382 ms | `patchSites` na een wegentegel | generator binnen het bestaande `SITES_BUDGET_MS` |
| `wildlife` 1,1 tot 1,8 s (het blok in main.js, niet de dieren) | `activiteit interieur`: `gameShopOf` liep bij de eerste deurmarkering langs ALLE winkels van de provincie en maakte voor elke het plan van zijn gebouw | alleen de winkels binnen de omhullende doos van het gebouw plus 10 m (dezelfde uitkomst, want een markering hoort binnen 9 m van de contour) |
| geparkeerde auto's (#1548) | de gebakken laag bakte ook de meshes `lod1` en `lod2` mee: 1700 tot 2600 driehoeken per auto bovenop het volle model (ca. 30 %) | alleen niveau 0 bakken |

## Meting (hitchlog: beelden met werk van 250 ms of meer; max = langste beeld in de route)

| Run | Route | Langste beeld | Beelden >= 250 ms | Beelden >= 1 s | Opmerking |
|---|---|---|---|---|---|
| g1 voor | ring | 16 683 ms (gras) | 8 | 2 | instrumentatie alleen |
| g2 voor | ring | 16 301 ms (gras, vlak 832x857 m: vullen 16 174 ms) | 19 | 2 | |
| g3 voor | ring | 15 469 ms (gras, splitsing 3,86 miljoen knopen) | 17 | 2 | |
| g5 na | ring | 1 483 ms (gl:bufferData bij de start van de route, een eenmalige GPU-upload) | 3 | 2 | gras geen uitschieter meer |
| g8 na | ring | 1 139 ms (interieur, `gameShopOf`) | 3 | 1 | |
| g12 na | ring | 1 163 ms (interieur: plan maken van een groot pand, 1,1 s) | 5 | 1 | `gameShopOf` weg |
| g5 na | foot | 1 900 ms (interieur) | 5 | 1 | |
| g10 na | foot | 400 ms | 1 | 0 | interieur weg, alleen nog sublagen van groen (355 ms) |
| g12 na | foot | 652 ms (groen: sublagen voor 13 338 vlakken, 585 ms) | 2 | 0 | |

Ruis: de aantallen per run schommelen met de belasting (andere agents en de testsuite draaiden mee); de verdwenen 16 s-hang en de
verdwenen 1,3 tot 1,6 s interieurhang zijn herhaald gezien (g1 tot g3 en g5 tot g12) en zijn geen ruis.

## Nog open (vervolg in #1534)

- `gras: sublagen voor 13 000+ nieuwe vlakken` (`assignSubLayers`, 355 tot 585 ms) bij een nieuwe wijk met veel groen: over beelden spreiden
  vraagt een tijdelijke staat per chunk (een vlak zonder sublaag mag nog niet gebouwd worden).
- `interieur: plan maken` (`planOf`, 190 ms tot 1,1 s voor één groot pand): de planner van een interieur is nog niet in stappen te splitsen.
- #1548: de gebakken laag tekent nu alleen niveau 0 (ca. 4300 driehoeken per auto), op elke afstand binnen de detailring. Een tweede,
  lichter gebakken niveau per blok (voorbij ca. 70 m) kan driehoeken schelen maar verandert het beeld; niet gedaan. Het wekken van een
  auto (op 7 m te voet) bouwt het live model in één beeld: voorbouwen in idle-tijd is de volgende stap.
- #1039 drawcalls, #1040 heap, #1052 opwarmen: niet aangeraakt in deze ronde.

## Niet in beeld bekeken

Het uiterlijk van gras na de chunkbouw in stappen (zelfde geometrie, wel later zichtbaar als de bouwtaak langer duurt: een chunk
verschijnt dan een paar beelden later, binnen de voorbouwmarge van 30 m) en geparkeerde auto's zonder lod-kopieen zijn niet vóór en na
vergeleken met een beeldvergelijking: de lab-route `parkedlab` (PERF_ONLY=parkedlab) levert beelden, maar de camera keek niet gericht
naar een auto. De driehoekentelling (`parkedProtoTris`) en de pure tests (greensplit, tilesteps, parkedlod) bewijzen de gelijke vorm.

## Vervolg golf 1 (13-12, squad golf1-p16)

Gedaan: de drie restpunten hierboven, plus een bundelstap (#1072, ADR 0066).

- **Gras-sublagen** (`assignSubLayers`): de nieuwe vlakken van een tegelwissel komen in een wachtrij (`subQueue`) en worden in `syncChunks` met het
  grondbudget (minimaal 1 ms) afgewerkt, in dezelfde volgorde en met dezelfde toets (`subLayerOf`), dus dezelfde uitkomst. Een chunk met een vlak
  dat nog in de rij staat wordt niet gebouwd en verschijnt een paar beelden later (binnen de voorbouwmarge van 30 m). Bij een kleine wissel
  is de rij in hetzelfde beeld leeg.
- **Interieurplan** (`findHall`, `interiorframe.js`): het profiel (`.scr`-script over de 400 grootste panden van 160 tegels) liet zien dat 70 % van het
  plan in `findHall` zat: `free()` mat de afstand tot ELKE rand met `Math.hypot` en deed een punt-in-polygoontoets met destructuring. Nu
  stopt de afstandstoets bij de eerste rand die te dichtbij is (met een omhullende-doos-afwijzing per rand) en loopt de polygoontoets over
  platte `Float64Array`s. Bewezen gelijk: `scripts/findhall_test.mjs` (180 gevallen tegen de oude functie). Meting in node, 400 grootste
  panden: som 10.946 ms naar 4.085 ms, langste plan 596 ms naar 84 ms.
- **Geparkeerde auto wekken** (`scene3d.js` `prebuildParkedActors`): in de ruimte van het actorbudget wordt per 6 beelden hoogstens één slapende auto
  binnen 16 m voorgebouwd (buiten de scene); `syncVehicleMeshes` pakt dat model bij het wekken. Hoogstens 4 tegelijk, vrijgegeven buiten 30 m.
  Het beeld verandert niet (zelfde `buildVehicleActor`).

Meting in Electron (hitchlog, routes foot en ring, 30 s, Hoog, `run.mjs --hitch`; main = origin/main 2bc3167c8 tegen deze tak; twee gepaarde
runs per kant; de machine draaide op 100 % CPU door andere squads, dus fps en gemiddelde frametijd zijn ruis):

| Run | Route | Beelden >= 250 ms | Langste beeld | Zwaarste `wildlife`-blok |
|---|---|---|---|---|
| main 1 | foot | 9 | 1 800 ms | 440 ms |
| main 1 | ring | 8 | 1 404 ms | 1 355 ms |
| main 2 | foot | 13 | 1 900 ms | 186 ms |
| main 2 | ring | 22 | 1 323 ms | 1 265 ms |
| tak 1 | foot | 15 | 383 ms | 23 ms |
| tak 1 | ring | 17 | 1 583 ms (tegelwerk 206 ms + hud 167 ms, niet de bewerkte code) | geen |
| tak 2 | foot | 6 | 350 ms | geen |
| tak 2 | ring | 5 | 636 ms | geen |

Wat dit zegt: het `wildlife`-blok (waar `activiteit interieur` en dus `planOf` in zit) van 0,2 tot 1,4 s is op de tak in vier van vier routes weg;
de seconde-hangs van main (1 800, 1 900 ms) zijn op de tak niet teruggekomen. Wat het niet zegt: de aantallen beelden >= 250 ms schommelen
met de belasting en zijn niet eerlijk te vergelijken; er is geen stille run gedraaid (coördinator).
