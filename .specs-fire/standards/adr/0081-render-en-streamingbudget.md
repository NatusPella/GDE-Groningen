# 0081 - Render- en streamingbudget: software-occlusie, culling op schermgrootte en een regelaar die de kijkafstand laat staan

- **Status:** voorgesteld (opdracht coördinator v0.77, #1460); de fps-winst is nog niet in Electron gemeten
- **Datum:** 19-12-2026
- **Spec:** [mechanica.md](../mechanica.md), sectie "Prestaties en kwaliteitsstanden"; volgt [0079](0079-dertig-fps-op-de-mediane-steam-pc.md) (norm en kijkafstand-ondergrenzen) en [0075](0075-framebudget-per-deelsysteem.md) (framebudget)
- **Code:** `game/js/occlusionraster.js`, `game/js/scene3d/occlusion3d.js`, `game/js/cullbvh.js`, `game/js/qualitygovernor.js`, `game/js/gputimer.js`, `game/js/streamlayers.js`, `game/js/portalcull.js`, `game/js/interiorportals.js`, `game/js/hlodblocks.js`, aanpassingen in `scene3d/cull3d.js`, `multidraw3d.js`, `drawpool.js`, `lodlevels.js`, `gfxprofile.js`, `streambudget.js`, `tilestore.js`, `tileworld.js`
- **Naslag:** [docs/RENDER-STREAMING.md](../../../docs/RENDER-STREAMING.md) (lagen, schakelaars, meting, wat de coördinator in Electron meet)
- **Nummer:** gekozen na een botsingscheck over alle branches (0076 tot 0080 bezet); de coördinator reserveert zo nodig opnieuw.

## Context

Het spel tekende alles in de frustum binnen de kijkafstand, ook wat achter een huizenrij staat, en de regelaar per seconde kende
alleen de renderschaal (tot 50%) en het cpuniveau. ADR 0079 legt kijkafstand-ondergrenzen vast (zicht 350 m, detail 140 m, bomen
130 m): winst moet dus uit wat je niet ziet komen, niet uit een kortere kijkafstand.

## Besluit

1. **Occlusie in software op de CPU**, zonder GPU-terugleesactie: een diepte-buffer van 192 x 96 met de gebouwen als ingeschreven,
   geërodeerde dozen; een object is verborgen als al zijn pixels achter de verste occluderdiepte liggen. Conservatief per constructie
   (ingeschreven + erosie + vergrote dozen + ruimere FOV), uit bij snel rijden (> 45 m/s) en vliegen (> 60 m), en spelers en hun
   voertuigen worden nooit weggelaten (Samen spelen). Bewijs met brute-force zichtlijnen, synthetisch en op de echte tegels.
2. **Kleine objecten en LOD op schermgrootte**: een objectstraal over de afstand naar het dichtstbijzijnde punt, maal de echte
   brandpuntsafstand van het scherm; één factor (`lodEdgeFactor`) voor alle LOD-randen.
3. **Een regelaar per frame** (EMA en staart) met een vaste ladder van goedkoop naar zichtbaar: renderschaal tot 70%, LOD-bias,
   schaduwafstand en -stand, drukte, heldendetail. De kijkafstand is geen knop. Langzaam herstel met verdubbelende wachttijd bij
   heen-en-weer, pauze onder laadscherm en filmpje. Standaard aan (instelling Adaptieve kwaliteit); de gate meet rauw met de
   instelling uit en apart met de regelaar aan.
4. **Elke laag apart uit te zetten** met `?perfoff=` (`occlusie`, `occlusiepool`, `kleinobject`, `lodscherm`, `regelaar`, `gputijd`,
   `cullbvh`, `portaal`, `streamlagen`; meer namen met `+`), zodat de coördinator A/B meet op dezelfde build.
5. **Streaming kijkt 3 tot 5 s vooruit** naar snelheid en gebruikt de navigatieroute als hint; de TileStore heeft een harde
   geheugengrens (de wensenlijst wordt eerst ingekort, dan LRU buiten de must-keep-ring), de grond onder de speler eerst en een
   opwarmvolgorde na een sprong (`streamlayers.js`).
6. **Portaalculling alleen in interieurs**: met de camera in de hal van een levend interieur zijn de deur en de ramen van de voorgevel
   de portalen; wat helemaal buiten de hal ligt en door geen portaal te zien is, slaat het beeld over.
7. **HLOD per blok als exacte stap eerst**: in de verre laag vallen muren weg die binnen een samengevoegd blok liggen (0 fout); een
   doos per gebouw pas waar de fout onder 1 px blijft. Draw calls waren al laag (één cel per tegel); dit is hoekpuntwerk.
8. **Samen spelen:** alles is lokaal per speler (elke speler tekent en laadt voor zijn eigen camera); er gaat niets over het net.

## Afgewezen alternatieven

- **GPU-occlusiequeries (`EXT_occlusion_query` / `ANY_SAMPLES_PASSED`)**: het resultaat komt 1 tot 3 frames later via een
  terugleesactie, geeft pop-in bij draaien en kost een draw call per object of per cel; WebGL2 in Chromium vlakt die aanroepen niet af.
- **Hi-Z op de GPU met een terugleesactie (`readPixels`)**: een synchrone readback zet de GPU-pijplijn stil (in Chromium meerdere ms);
  asynchroon via een PBO kan in WebGL2 niet zonder fence en kopie, en dan is het resultaat even oud als de CPU-buffer.
- **Een volledige BVH van alle meshes in three** (`three-mesh-bvh`-achtig): de statische gebouwen zitten al in multi-draw-pools met
  bollen per slot; een tweede boom ernaast dubbelt het geheugen. De hiërarchie (`cullbvh.js`) is een tegel/blok-raster, geen
  driehoeksboom.
- **Occlusie in een worker**: de buffer is klein (~0,2 ms voor 60 occluders); het overzetten van de camera en de occluders en het
  terugsturen van de buffer kost meer dan het rasteren, en het resultaat is dan een frame ouder. Kan later als de stad drukker wordt.
- **De kijkafstand als knop van de regelaar** (zoals de oude `cpuLevel`-zichtinkorting): botst met ADR 0079 en geeft pop-in juist
  op het moment dat het spel al hapert.
- **Een PI-regelaar op de renderschaal alleen**: verandert alleen de GPU-tijd; bij een CPU-grens (verkeer, streaming) doet hij niets
  en zakt de schaal voor niets. De ladder kiest per grens (gemeten met de GPU-timer, anders geschat en met een schaalbewijs).
- **Portalen voor de buitenwereld** (straten als cellen): de stad is open, de meeste zichtlijnen gaan over daken en pleinen; portalen
  alleen voor interieurs (ADR 0078).
- **Portalen per kamer in een interieur**: de hal is één mesh met drie draw calls; per kamer cullen kost meer toetsen dan het oplevert.
- **Convex omhulsel per blok als HLOD**: vult straten en binnenplaatsen; in de stad meer dan 9 px fout op 1,5 km, dus pas bruikbaar
  op een afstand waar de verre laag al ophoudt. De doos per gebouw (fout meestal onder 1 m) en de gedeelde muren wel.
- **Terreinruggen (AHN) als occluder**: standaard is de grond vlak (het reliëf alleen met `?terrain`), dus een rug zou zichtbare
  dingen verbergen; met reliëf zit er in 0,1 tot 15% van de kijkrichtingen een rug boven het oog. Pas als het reliëf standaard wordt.

## Gevolgen

- Nieuwe tests: `occlusionraster_test`, `cullbvh_test`, `cull3d_bvh_test`, `qualitygovernor_test`, `streamlayers_test`,
  `streamlayers_store_test`, `portalcull_test`, `interiorportals_test`, `hlodblocks_test` (SKIP-deel zonder wereld),
  `renderstream_test` (SKIP zonder gebouwde wereld), `renderstream_alloc_test` (allocaties per frame); `gfx_profile_test` en `qualityladder_test` zetten de nieuwe regelaar uit en
  testen de oude (`?perfoff=regelaar`).
- Het profiel `scripts/perf/renderstream_profile.mjs` telt de winst per laag in node; de fps-winst meet de coördinator (zie de naslag).
- Nog open: `hlodblocks.js` aansluiten op `workers/farmesh.js` (alleen binnen een tegel en buiten de detailring plus ditherband), en de
  regelaar tegen de echte frametijden van de referentie-pc ijken.
