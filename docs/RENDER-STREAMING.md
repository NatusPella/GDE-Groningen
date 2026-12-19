# Render- en streamingbudget (#1460, ADR 0081)

Eén samenhangend systeem dat per frame beslist wat getekend en wat geladen wordt, met elke laag apart uit te zetten met
`?perfoff=<naam>` (standaard aan). Correctheid wordt in node bewezen tegen brute force op de echte tegels; de winst in fps meet de
coördinator in Electron op een stille machine (zie "Wat de coördinator in Electron meet" onderaan).
Spec: [mechanica.md](../.specs-fire/standards/mechanica.md), sectie "Prestaties en kwaliteitsstanden". Besluit en afgewezen
alternatieven: [ADR 0081](../.specs-fire/standards/adr/0081-render-en-streamingbudget.md).

## Lagen en schakelaars

| Laag | Code | Schakelaar | Stand |
|---|---|---|---|
| 1. Hiërarchische culling (tegel -> blok -> object) | `game/js/cullbvh.js` | (puur; in het spel via de bestaande groep- en poolculling) | getest, het profiel gebruikt hem |
| 1. Kleine objecten (< 1,5 px op het scherm) | `scene3d/cull3d.js` (`cullActor`, losse groepen) | `kleinobject` | in het spel |
| 2. Occlusie zonder GPU-terugleesactie | `occlusionraster.js` (puur), `scene3d/occlusion3d.js` | `occlusie`, `occlusiepool` | in het spel |
| 2. Portaalculling interieurs | `game/js/portalcull.js` | (puur) | getest, nog niet aangesloten |
| 3. LOD op schermgrootte + bias | `lodlevels.js` (`lodEdgeFactor`, `setLodScreen`, `setLodBias`) | `lodscherm` | in het spel |
| 3. HLOD per tegel, impostors | `farlod.js` (bestaand), `treelod.js` (bestaand) | (bestaand) | ongewijzigd |
| 3. Updatefrequentie op afstand | `simload.js` (`skipFar`, bestaand) | (bestaand) | ongewijzigd, volgt `cpuLevel` van de regelaar |
| 4. Voorspellend laden, route als hint | `streambudget.js` (`streamLeadSeconds`, `setStreamRouteProvider`) | (altijd) | in het spel |
| 4. Lagen, hysterese, LRU, opwarmen | `game/js/streamlayers.js` | (puur) | getest, nog niet aangesloten |
| 5. Schaduwafstand als knop | `scene3d.js` `applyShadowLevel` x `shadowDistFactor()` | (via `regelaar`) | in het spel |
| 6. Draw calls en toestand | `multidraw3d.js`/`drawpool.js` (bestaand), poolcellen nu ook occlusie | `occlusiepool` | in het spel |
| 7. Adaptieve kwaliteitsregelaar | `qualitygovernor.js` (puur), `gfxprofile.js` | `regelaar` | in het spel, standaard aan |
| 7. GPU-tijd | `game/js/gputimer.js` (`EXT_disjoint_timer_query_webgl2`) | `gputijd` | in het spel (alleen waar de extensie er is) |
| 8. Meten | `scripts/perf/renderstream_profile.mjs`, `renderstream_lib.mjs` | - | node |

`?perfoff=regelaar` zet de oude regelaar per seconde terug (alleen renderschaal en cpuniveau); de instelling Adaptieve kwaliteit uit
(`autoResolution: false`) zet beide uit.

## 1. Hiërarchische culling

`cullbvh.js`: items (dozen) in blokken van 64 m, blokken in tegels van 512 m, wereldboxen gecachet en incrementeel bijgewerkt
(`treeAdd/treeUpdate/treeRemove`, vuile blokken worden pas bij de volgende vraag strakgetrokken). `treeQuery` toetst eerst de tegel,
dan het blok (helemaal binnen = geen vlaktoetsen meer voor de kinderen), dan per item frustum, afstand (eigen `far` per item mag),
schermgrootte (`projectedPx` over de afstand tot het dichtstbijzijnde punt: een bovengrens, dus nooit te klein geschat) en occlusie
(eerst per blok). `bruteQuery` is de referentie.
Bewijs: `scripts/cullbvh_test.mjs` (60 camera's, 6000 bewegende en verdwijnende items: identiek aan brute force, ook met occlusie;
13% van de vlaktoetsen). Op de echte tegels (profiel hieronder) doet de boom 8 tot 10% van de vlaktoetsen van brute force.

In het spel zijn de statische gebouwen al samengevoegd in multi-draw-pools (per slot een bol, `drawpool.cullRanges`) en de losse
groepen hebben gecachte bollen (`cull3d.js`). Daar komen nu bij: de kleine-objectentoets (losse groepen en acteurs onder 1,5 px,
`ud.cullWhy = 'klein'`) en de occlusietoets (`ud.cullWhy = 'occlusie'`); `verifyCull` telt die als bewust (`V.bewust`).

## 2. Occlusie

`occlusionraster.js` rastert in software een diepte-buffer van 192 x 96 (1/w per pixel, dichtst = grootst) met de gebouwen als
occluders: per gebouw een **ingeschreven** rechthoek van de voetafdruk (nooit groter dan het echte huis), muurhoogte x 0,95, en
geërodeerd met `erode` meter. Getekend worden alleen de vlakken naar het oog plus het silhouet op de diepte van de verste hoek (geen
naden tussen vlakken, en nooit dichterbij dan het echte vlak). Een object is verborgen als **alle** pixels van zijn vergrote doos
(groei + erosie) achter de verste occluderdiepte liggen; een doos door het nabije vlak of buiten de buffer is altijd zichtbaar.
Conservatief: erosie en vergroting samen houden het resultaat geldig zolang het oog minder dan `erode` meter beweegt (de buffer mag
1 tot 2 frames oud zijn) en de FOV is 1,25x ruimer dan de camera (draaien). Geen occluder: landmarks, gebouwen met kamers of lift,
woonboten, eigen modellen (`ownBuildingModel`), en een gebouw waar een weg doorheen gaat (passage). Uit boven 45 m/s of boven 60 m
hoogte (vliegen); de erosie groeit met de snelheid (`erodeFor`: 1 tot 3 m).
In het spel (`scene3d/occlusion3d.js`): gebouwen binnen 150 m, hoogstens 72 occluders (grootste schijnbare oppervlakte eerst), budget
1,2 ms met een deadline, opnieuw na 30 frames of zodra het oog de geldige marge verlaat; de basisoccluder per gebouw is gecachet.
Getest worden acteurs (bol met de schaduwreikwijdte als groei), losse groepen en de poolcellen (`multidraw3d` `setPoolOcclusion`,
alleen de hoofdpas: de schaduwpas tekent alles). **Samen spelen:** voertuigen met een speler erin (bestuurder of passagier, ook
`coopBestuurder`) worden nooit weggelaten, de speler zelf ook niet.
Bewijs: `scripts/occlusionraster_test.mjs` (40 willekeurige straten, 2400 dozen, brute-force zichtlijnen tegen de echte (niet
geërodeerde) dozen, ook met het oog verschoven binnen de erosie: 0 ten onrechte; huizenrij, gat tussen huizen, toren erboven,
nabije vlak) en `scripts/renderstream_test.mjs` (de echte tegels: elke weglating nagerekend met zichtlijnen tegen de echte
gebouwprisma's, voetafdruk x muurhoogte zonder dak: 0 ten onrechte).

**Portaalculling** (`portalcull.js`, puur): een interieur ziet de buitenwereld alleen door zijn ramen en deuren. `portalRects`
projecteert de portalen naar schermrechthoeken (een portaal door het nabije vlak opent het hele beeld), `intersectRect` vernauwt ze per
cel, `boxThroughPortals` zegt of een doos door een van de rechthoeken te zien is. Test: `scripts/portalcull_test.mjs` (kamer met één
raam, 3600 dozen buiten, brute-force zichtlijnen door het raam binnen het beeld: 0 ten onrechte, 76% valt weg). Aansluiten zodra de
interieurs van `v077-g-interieur` (docs/INTERIEUR-PERFORMANCE.md, ADR 0078) hun portalen als data hebben.

## 3. LOD en HLOD

Eén LOD-kiezer op schermgrootte: `lodEdgeFactor(speed)` = snelheidsfactor x `lodScreen` (brandpuntsafstand in px ten opzichte van
1080p bij 60°, 0,75 tot 2) x `lodBias` (0,5 tot 1, van de regelaar), afgerond op stappen zodat de randen niet bij elke pixel
verspringen (hysterese zit al in `DitherLOD`/`lodSpecAtSpeed`). `?perfoff=lodscherm` zet de schermfactor op 1.
HLOD per tegel is de bestaande verre laag (`farlod.js`, samengevoegde gebouwen per tegel; de geometrie in de worker, `farmesh.js`),
impostors de bestaande boom-LOD (`treelod.js`). De updatefrequentie op afstand is `simload.js` (`skipFar`: verre auto's en voetgangers
elke 2e/3e/4e frame met de opgespaarde dt, volgt `cpuLevel`). Niet veranderd in deze ronde.

## 4. Streaming

`streambudget.js`: het vooruitzicht is 3 s stilstaand tot 5 s vanaf 30 m/s (`streamLeadSeconds`), en de route (de navigatie,
`routing.js getRouteAhead`, via `setStreamRouteProvider` in main.js, elke 0,5 s ververst, 600 m vooruit) is een hint: tegels binnen
60 m van de route krijgen 90 m voorrang in `streamRank`. Zonder route: alleen de bewegingsrichting.
`streamlayers.js` (puur, getest met `scripts/streamlayers_test.mjs`, nog niet aangesloten op `tilestore`): laad- en ontlaadafstand per
laag (terrein, gebouwen, wegen, props, interieurs) met hysterese en ondergrenzen gelijk aan ADR 0079 (zicht 350 m, detail 140 m, bomen
130 m), must-have eerst (alles binnen 120 m onder de speler), verouderd werk annuleren (`jobStale`), een LRU met zacht budget en harde
grens (`evictable`, `overHardCap`, nooit iets binnen de ondergrens), en een opwarmplan na een sprong (`warmupPlan`: ring 160 m eerst,
`warmupReady` pas als die er staat). Aansluiten is werk voor de streamingsquad (één plek: `tilestore.js` + `tileworld.js`).

## 5. Schaduwen

Eén zonnekaart (geen cascades), halve breedte 32 tot 40 m per stand (`SHADOW_LEVELS`), dus de schaduwcamera vangt al alleen de
omgeving; de bestaande schaduwpasritme (`shadowPassSkipped(cpuLevel)`) slaat onder last schaduwpassen over. Nieuw: de regelaar kan de
schaduwafstand naar 75% zetten (`shadowDistFactor()`) en de schaduw een stand lager. Acteurs buiten beeld maar met schaduw in beeld
blijven staan (groei = schaduwreikwijdte), weggelaten groepen komen in de schaduwpas terug (`hookShadowPass`), en de poolocclusie geldt
niet in de schaduwpas: een verborgen huis werpt nog schaduw.

## 6. Draw calls en toestand

Bestaand: multi-draw-pools per materiaal (`multidraw3d.js`), `matrixAutoUpdate` uit voor statische groepen, `programkeys_test`.
Nieuw: de poolcellen gaan ook door de occlusie (minder bereiken per pool). Geen allocaties per frame in de hete paden:
de occluders en hun rangorde zijn gepoold (`rankOccluders` schrijft in een vaste array zonder sorteercallback), de buffers zijn
typed arrays, en de dozen en bollen gaan als (array, offset) naar de toets (`boxOccludedAt`, `sphereOccludedAt`, `cullRanges`,
`treeQuery`) zodat V8 geen doubles inpakt voor een aanroep. `scripts/renderstream_alloc_test.mjs` telt met
`total_allocated_bytes`: occlusie, boom, regelaar en streamrang samen ~1,8 kB tijdelijk per frame (was 38 tot 235 kB door
ingepakte doubles) en geen groei van de heap. Nog open: `cull3d.js` geeft per acteur nog losse coördinaten door (`occludedSphere`).

## 7. Adaptieve kwaliteitsregelaar

`qualitygovernor.js` (puur): EMA (alpha 0,12) en een staart (op een na traagste van 90 frames, over het minimum van twee opeenvolgende
frames, zodat losse haperingen niet tellen). Omlaag als EMA > 26 ms of staart > 30 ms (twee stappen tegelijk boven 41,6 ms), hoogstens
elke 120 ms; omhoog pas na 2,5 s rustig (EMA < 21, staart < 27) en 4 s na de laatste wijziging, met verdubbelende wachttijd bij
heen-en-weer (tot 64 s). Ladder van goedkoop naar zichtbaar: renderschaal 95 -> 70% (alleen als de GPU de grens is), LOD-bias 0,85 en
0,7, schaduwafstand 75%, schaduw een stand lager, drukte 0,8 en 0,6 (alleen bij CPU-grens), heldendetail 0,8 en 0,65. Nooit onder
`FLOORS` (schaal 0,7, bias 0,5) en nooit een kortere kijkafstand: de ondergrenzen van ADR 0079 blijven staan. GPU- of CPU-grens:
gemeten met de GPU-timer, anders geschat (frametijd min CPU-tijd). Zonder timer bewijst een schaalstap zich binnen 1,5 s (8% winst)
of gaat terug en zet de schaal 60 s op slot (verdubbelend). Pauze onder het laadscherm en tijdens filmpjes (`setQualityPaused`).
Zichtbaar in `__scene3d.census().quality` en in de perf-json onder `watch.quality` (plus `watch.render` met de tellers van de lagen).
Bewijs: `scripts/qualitygovernor_test.mjs` (synthetische frametijdreeksen: geen stap bij licht werk of losse haperingen, eerste stap
binnen 1 s, minder dan 1% trage frames na 20 s, hoogstens 2 late wijzigingen, herstel, CPU-grens slaat de schaal over, geen timer,
onmogelijke last raakt de ondergrenzen, rand en sinus zonder geflipper).

## 8. Meten in node: render- en streamingprofiel

```
node scripts/perf/renderstream_profile.mjs --poses=60 --check=4 [--json=uit.json]
```
Met de echte tegels (`game/world`, `GAME_WORLD` of `GDE_PREBUILT_WORLD`), op vier camerapaden: **ring** (ringroute.js, auto, 22 m/s),
**a7** (Groningen -> Bad Nieuweschans, 33 m/s), **spoor** (Groningen -> Eemshaven, 18 m hoog, 39 m/s: occlusie uit), **stad** (straten
binnen 700 m van het centrum, te voet). Per plek: A = frustum + zichtafstand 350 m (wat er was), C = + kleine objecten, D = + occlusie.
Driehoeken en draw calls zijn schattingen (zie de kop van het script); de verhouding telt. Gemeten 19-12 (60 plekken per pad, wereld van
`v074-gate`):

| pad | zichtbaar voor | na | driehoeken voor | na | draw calls voor | na | vlakken boom/brute | occluders | nagerekend / ten onrechte |
|---|---|---|---|---|---|---|---|---|---|
| ring | 208,3 | 206,8 (-1%) | 9943 | 9934 (0%) | 7,5 | 7,5 | 1427 / 17585 | 6,5 | 13 / 0 |
| a7 | 126,3 | 120,6 (-5%) | 5548 | 5381 (-3%) | 11,7 | 11,4 (-3%) | 888 / 10498 | 4,5 | 102 / 0 |
| spoor | 130,2 | 130,2 (0%) | 6445 | 6445 (0%) | 10,7 | 10,7 | 736 / 7587 | 2,2 | 0 / 0 |
| stad | 379,8 | 267,5 (-30%) | 20341 | 17233 (-15%) | 44,3 | 42,2 (-5%) | 2212 / 28623 | 61,8 | 722 / 0 |

Per soort in de stad: gebouwen 315 -> 222, bomen 64 -> 45 per plek. De kleine-objectentoets haalt in deze telling niets weg (de props
uit de tegels zijn groter dan 1,5 px binnen 350 m); in het spel geldt hij voor acteurs en losse groepen (verre fietsen, voetgangers,
kleine props). De occlusie kost in node ~0,2 ms voor 60 occluders (192 x 96, alleen de raster; `OCC_RES=256x128` om te vergelijken:
-2% extra verborgen voor 2 tot 3x de tijd). `scripts/renderstream_test.mjs` is de snelle versie als test (10 plekken per pad, SKIP
zonder wereld).

## Wat de coördinator in Electron meet

Op een stille machine, één Electron, preset `hoog` (heelver), dezelfde build, steeds gepaard (A dan B dan A), drie herhalingen:

1. **Rauw (de gate):** `autoResolution:false` (norm30 doet dat al). Routes `ring`, `a7`, `spoor`, `stad`/`foot`:
   - basis: `?perfoff=occlusie,occlusiepool,kleinobject,lodscherm` (de lagen uit) tegen zonder `?perfoff` (alles aan).
   - per laag apart uit: `?perfoff=occlusie` (acteurs en groepen), `?perfoff=occlusiepool` (poolcellen), `?perfoff=kleinobject`,
     `?perfoff=lodscherm`. Lees `frameAvg`, p95, `rtPerFrame.scene`, `watch.render` (`occluded`, `small`, `poolOccluded`, `groupsOccluded`,
     `occlusion.buildMs`/`maxBuildMs`) en `budget.render`.
   - controle: de occlusie mag in `verifyCull` geen ten-onrechte-verborgen object geven (`V.bewust` telt de bewuste weglatingen).
2. **Met de regelaar:** `autoResolution:true` tegen `autoResolution:true` + `?perfoff=regelaar` (de oude regelaar per seconde).
   Lees `watch.quality` (`level`, `knobs`, `bound`, `downs`/`ups`, `ema`, `tail`), `dynLog`, het laagste 1% en of de schaal onder 70% komt (mag niet).
   Plus `?perfoff=gputijd` om de geschatte grens tegen de gemeten grens te zetten.
3. **Streaming:** route `a7` en `spoor` met een navigatieroute aan; tel de pop-in (bestaande pop-in-meting, ADR 0079) en
   `tiles.queue` tegen de vorige build.
4. **Samen spelen:** een gast en een host op de ring achter een huizenrij: de medespeler en zijn auto blijven zichtbaar (op de
   minikaart en binnen 50 m), ook met de occlusie aan.

Nog niet in beeld bekeken: alles hierboven; de node-tellingen zeggen niets over de GPU-tijd.
