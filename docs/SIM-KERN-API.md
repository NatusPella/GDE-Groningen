# Sim-kern: API en geheugenindeling (#1460, v077-b)

De sim-kern is de data-georiënteerde simulatielaag in `game/js/sim/*.js`: structure-of-arrays (SoA) met typed arrays, een pure kern zonder THREE, window of
wereldobjecten, en een dunne brug (`game/js/simkernelbridge.js`) die objecten in- en uitpakt. Doel: de Rust/WASM-kern van branch `v077-a-wasm` kan elke
module later 1-op-1 vervangen. Daarom is de API **functioneel**: invoer is typed arrays plus een tijdstap, uitvoer zijn typed arrays; geen callbacks (op een
optionele `openGround` bij dieren na), geen objecten die tussen aanroepen leven, geen `Math.random` (eigen xorshift).

Schakelaar: `?perfoff=simkern` zet de kern uit (A/B). Standaard AAN. Elke aansluiting vraagt `simKernelOn()` en heeft een terugval op het oude JS-pad:
een fout in een kernpad roept `simKernelFail(plek, fout)` aan (eenmalige `console.warn`), zet de hele kern uit voor de rest van de sessie en de beller rekent het oude pad. Voor tests: `setSimKernelEnabled(bool)`.

Samen spelen: elke speler rekent zijn eigen wereldkopie; er gaat niets over het net en het protocol is niet gewijzigd. Remote spelers en -voertuigen zijn
gewone entiteiten in de lijsten die de brug inpakt (`F_PLAYER` markeert een mens achter het stuur). Een gast zonder lokale simulatie pakt zijn snapshotentiteiten
op dezelfde manier in. Wie wegvalt verdwijnt uit de lijst bij de volgende `pack*`; een late aansluiter komt er bij de volgende.

Conventies: alle posities `Float64Array` (m, wereldframe x/y, z = hoogte); hoeken in rad (wereld: `atan2(dy, dx)`); tijd in s. Een kern is een `createSimKernel(cap)`-arena
met vaste capaciteit; na de opwarming wordt niets gealloceerd. `SIM_API_VERSION = 1`; `transfer.js` weigert een andere versie.

## Ordening per frame (`kernel.js` `stepSim(K, dt)`)

1. `fillPathS` (cumulatieve padafstand), `carGrid.build`, `stepFollow` (volgafstand van alle auto's)
2. `stepAnimals` (schrikken, vluchten, dwalen)
3. `walkerGrid.build`, `stepWalkers` (sturen, afstand houden, opzij voor voertuigen, uit gebouwen duwen)

`K.focus {x, y}` zet het midden van de rasters (de speler); NaN = het eerste voertuig of de eerste loper.

## Modules

| Module | Wat | Vervangt |
| --- | --- | --- |
| `sim/heap.js` | `TypedHeap`: binaire min-heap (f Float64, n Int32), zelfde sift-volgorde als de oude `Heap` | `Heap` in `routing.js` |
| `sim/graph.js` | `astarCsr(G, W, seeds, goals, gx, gy, slack, pathOut, initBest)` A* op een CSR-graaf; `buildCsr` | kern van `astar()` in `routing.js` |
| `sim/grid.js` | `PointGrid`: dicht raster met counting sort; `build`, `queryRadius` | `SpatialGrid` voor bewegende punten |
| `sim/collide.js` | `PolyStore` (gebouwen als platte ringen + bbox-raster), `pushOutOfPolys`, `resolveCircles`, `segmentHitsPolys` | kern van `resolveBuildingCollisions` en `throughBuilding` |
| `sim/follow.js` | `stepFollow`: volgafstand en leider voor alle auto's | `followSpeedLimit` in `vehicle/traffic.js` |
| `sim/walkers.js` | `stepWalkers`: voetgangersbeweging | beweging in `pedestrians.js` |
| `sim/animals.js` | `stepAnimals`: dieren | `fleeFrom` + `wander` in `dierenplan.js` en `provinceanimals.js` |
| `sim/height.js` | `HeightField.at`, `sampleHeights`: terreinraster | `TerrainField.at` (`terrainraster.js`) |
| `sim/meshwrite.js` | `writeInstanceMatrices`: SoA naar instantiematrices (x, z, y; rotation.y = -hoek) | per-mesh `position.set` |
| `sim/kernel.js` | `createSimKernel`, `stepSim`: de arena en de vaste volgorde | de losse updatelussen |
| `sim/transfer.js`, `sim/worker.js`, `sim/workerhost.js` | berichtenlaag en module-worker met transferable buffers | geen (optioneel) |

## Geheugenindeling per veld

### `PointGrid(cell, nx, ny, maxItems)`
`cellStart Int32[nx*ny+1]` (bereik per cel, cel = `cy*nx + cx`), `items Int32[maxItems]` (entiteitsindex per cel, oplopend), `cellOf Int32[maxItems]` (cel van entiteit, -1 = overgeslagen).
`ox, oy` = wereldhoek van cel (0,0) (`centerOn`). Punten buiten het venster worden naar de randcel geklemd: de query is een superset, de beller test de afstand.
`queryRadius(out Int32Array, x, y, r)` geeft het aantal indexen (stopt bij `out.length`).

### Auto's (`makeFollowState(cap, pathCap)`)
| Veld | Type | Betekenis |
| --- | --- | --- |
| `x y z angle speed` | Float64[cap] | positie, hoogte, hoek, snelheid (m/s) |
| `halfLen halfWid` | Float64[cap] | halve lengte en breedte (m) |
| `driftX driftY` | Float64[cap] | drift (m/s) |
| `room` | Float64[cap] | `hazardRoom`: >= 1, meer afstand bij alarmlichten |
| `decel` | Float64[cap] | remvertraging (m/s^2) |
| `id ignoreId passId` | Int32[cap] | voertuig-id, tijdelijk genegeerd id (-1 geen), in te halen id (-1 geen) |
| `flags` | Uint16[cap] | bits `F_OBSTACLE_SKIP 1, F_SLOW_VEHICLE 2, F_CHASE 4, F_CHASE_DODGE 8, F_CREEPING 16, F_PLAYER 32, F_BESIDE 64, F_TRAILER 128, F_WRECKED 256, F_PASSING 512` |
| `pathOff` | Int32[cap+1] | bereik van het pad van auto i in de pool: `pathOff[i] .. pathOff[i+1]` (minder dan 2 punten = geen pad) |
| `pathX pathY pathS` | Float64[pathCap] | padpunten en cumulatieve afstand (m); `pathS` vult `fillPathS` |
Uitvoer (`makeFollowOut(cap)`): `vmax Float64` (Infinity = geen leider), `leader Int32` (index, -1 = geen), `leaderS Float64` (afstand langs het pad), `gap Float64`.

### Lopers (`makeWalkerState(cap)`)
`x y angle speed radius tx ty arrive turn` Float64[cap] (positie, hoek, gewenste snelheid, straal, doel, aankomststraal, draaisnelheid rad/s); `state Uint8` (0 staat, 1 loopt, 2 vlucht, 255 overslaan).
Uitvoer: `dist Float64`, `arrived hit dodged Uint8` (aangekomen, door gebouw verschoven, voor een voertuig opzij gestapt). Voertuigen aan `stepWalkers` als `{ n, x, y, angle, speed, halfLen, halfWid }` (de auto-arrays zelf, geen kopie).

### Dieren (`makeAnimalState(cap)`)
`x y angle speed homeX homeY homeR tx ty waypointT fleeT pace` Float64[cap]; `species Uint8` (index in de soortentabel); `rng Uint32` (xorshift32, nooit 0); `state Uint8` (0 dwalen, 1 vluchten, 255 overslaan); uitvoer `startled Uint8`.
Soortentabel `{ flee, fspeed, fleeDur }` Float64[nSoorten]; bedreigers `{ n, mx, my, mspeed Float64; mkind Uint8 (0 speler, 1 voertuig) }`.

### Gebouwen (`PolyStore`)
`polyStart Int32[np+1]`, `px py Float64[npunten]` (gesloten ringen: laatste punt = eerste, zoals `b.pts`), `bbox Float64[4*np]` (minx, miny, maxx, maxy), `cellStart Int32`, `cellItems Int32` (raster over de bbox's), `stamp Int32[np]` (ontdubbelen).
`near(out Int32Array, x, y, r)` geeft het aantal polygonen. De bijzondere gevallen van `collision.js` (passages, museumkamers, open binnenplaatsen, levende interieurs, platteland-vaste dingen) blijven daar.

### Hoogte (`HeightField(tw, th)`)
`z Float32[som(w*h)]` (alle rasters achter elkaar, NaN = geen data), `rw rh Int32`, `rcell rx0 ry0 Float64`, `roff Int32` per raster; `tileGrid Int32[tw*th]` (raster per 1-km-tegel, -1 = geen); `others` (rasters die geen hele tegel zijn, in zoekvolgorde).
Alleen terrein; ribbons (bruggen, viaducten, perrons) van `elevation.js` `surfaceAt` blijven bij de wereld en vragen hier de grond.

### A*-graaf (CSR)
`n`; `x y` Float64[n]; `start Int32[n+1]`; `to Int32[m]`; `len Float32[m]`; optioneel `nodeExtra Float32[n]` (kosten bij het betreden, afsluitingen). Werkgeheugen `AStarWork`: `seen done Int32[n]` (stempels), `g Float64[n]`, `prev Int32[n]`, `goalExtra Float64[n]`, `goalStamp Int32[n]`, heap. Zaden en doelen: `{ nodes Int32, cost|extra Float64, count }`.

### Worker-protocol (`transfer.js`)
Verzoek `{ v, dt, n: { cars, walkers, animals, movers }, cars, walkers, animals, movers }` met de invoervelden per set (`CAR_IN`, `WALKER_IN`, `ANIMAL_IN`, `MOVER_IN`; auto's ook `pathOff`).
Antwoord `{ v, cars: { vmax, leader, leaderS, gap }, walkers: { x, y, angle, arrived, hit, dodged, dist }, animals: { x, y, angle, speed, state, startled, ... } }`: kopieen (`slice`), per buffer transfereerbaar. Hoogstens een stap tegelijk onderweg (`SimWorkerHost.step` geeft `null` zolang er een loopt).

## Gedragsbehoud en tests

`node scripts/sim_kern_test.mjs` (snel, zonder wereld): heap = sortering; A*-kosten = Dijkstra; raster = superset van de echte buren; botsing = `resolveBuildingCollisions` uit `collision.js` op 400 punten;
volgafstand = letterlijke objectversie van `followSpeedLimit` op een drukke weg; hoogte = `TerrainField.at`; lopers, dieren (deterministisch), mesh en transfer.
Bekende afwijkingen bij `follow.js`: de oplegger-obstakels (`trailerObstacles`) en `hazardRoom` komen als `F_TRAILER` en `room` mee, maar de verzamellogica van de losse opleggerlijst blijft in `traffic.js`. `stepWalkers` is de kern (sturen, afstand, opzij, botsing); keuzes, gesprekken, schrikken en de dood blijven in `pedestrians.js`.
De zware specs (`aiopts_sim_test`, `verkeer_*test`, `junction_sim_test`, `drive_audit`) zijn door deze stap niet gedraaid: de kern is nog niet in het gameplaypad geschakeld behalve de A*-heap.

## Voor de Rust/WASM-kern (v077-a)
- Dezelfde veldnamen en typen als hierboven; elke `step*` is een pure functie van (arrays in, arrays uit, dt). `kernel.js` is de enige ingang die vervangen moet worden.
- De PRNG is xorshift32 per dier (`xorshift` in `animals.js`): bit-exact in Rust met `u32`-wrapping.
- Float64 overal, behalve `HeightField.z` (Float32) en `len` in de graaf (Float32): reken in Rust in f64 na de lezing, dan zijn de uitkomsten gelijk.
- Een WASM-geheugen kan de arena zijn: de typed arrays zijn views op een `WebAssembly.Memory`; `transfer.js` blijft hetzelfde.

## Aansluitingen in het gameplaypad (standaard aan, terugval op het oude pad)

| Waar | Kern | Oude pad blijft als terugval | Test (kern aan = kern uit, exact gelijk) |
| --- | --- | --- | --- |
| `routing.js` `astar()` | `routingHeap()` (TypedHeap) | `Heap` | `sim_kern_test` (heap, A* = Dijkstra) |
| `vehicle/traffic.js` `followSpeedLimit` | `kernelFollow` -> `followOne`: de buren, de oplegger-lichamen (`F_TRAILER`) en `hazardRoom` (`room`) worden per aanroep ingepakt | de lus in `followSpeedLimit` | `sim_kern_aansluiting_test` (400 scenes met opleggers, alarmlichten, kruipen, inhalen, negeren, achtervolging) |
| `collision.js` `resolveBuildingCollisions` | `kernelRingQuery`: dichtstbijzijnde rand en binnen-test op een gecachte platte ring (WeakMap op `b.pts`) | de lus met `closestPointOnSegment` en `pointInPolygon` | idem (1500 punten, concaaf, op de rand) |
| `terrainraster.js` `TerrainField.at` | `HeightField` als spiegel (`add`/`replace`/`drop` volgen de Map) | `atJs` (het oude pad, ook de referentie) | idem (toevoegen, vervangen, weghalen, hergebruikt slot) |
| `pedestrians.js` `dodgePlayerVehicle` | `kernelDodge` -> `dodgeHeading` | de formule ter plekke | idem |
| `dierenplan.js` `fleeFrom` | `kernelFlee` -> `fleeCalc` | de formule ter plekke | idem (alle soorten) |
| `farcrowd3d.js` `add` | `kernelMatrix` -> `writeInstanceMatrix` direct in `instanceMatrix.array` | Quaternion en `Matrix4.compose` | idem (tegen THREE tot op float-afronding) |

Bewust nog niet aangesloten, met reden:
- `stepWalkers`, `stepAnimals` en de worker (`transfer.js`, `worker.js`): deze rekenen een eigen bewegings- en afstandsmodel en zijn dus geen 1-op-1 vervanging van de toestandsmachines in `pedestrians.js` en `provinceanimals.js` (die hun keuzes met `Math.random`, routes en spraak verweven). Aansluiten zou het gedrag veranderen; daar is geen parity-test voor mogelijk. De exacte rekenregels daaruit (opzij stappen, schrikken) zijn wel aangesloten.
- `separatePeds` (`pedroutes.js`): afhankelijk van de volgorde in de SpatialGrid-cellen en een `walkable(map)`-callback; een parity-vervanger vraagt dezelfde celvolgorde. Volgende stap.
- De worker-variant is bedoeld voor werk dat een frame later mag aankomen (verre voetgangers, dieren); daar is nog geen gebruiker voor zonder Electron-meting.
- Het uit een stap lopende `stepFollow` (alle auto's in een keer) vervangt `followSpeedLimit` per auto niet: de padbouw per auto gebeurt in `updateTrafficAI` vlak voor de aanroep. De per-auto-aansluiting gebruikt dezelfde kern (`followOne`).

## Stand
- Test: `node scripts/sim_kern_test.mjs` (kern) en `node scripts/sim_kern_aansluiting_test.mjs` (parity per aansluiting, terugval, schakelaar).
- Niet gedraaid (geen wereld in de worktree): `aiopts_sim_test` (pure deel groen), `junction_sim_test`, `verkeer_alloc_test`, `drive_audit`, `navgraph_test`.
- Nog niet bekeken in beeld: alles in Electron (zie het commentaar op #1460).
