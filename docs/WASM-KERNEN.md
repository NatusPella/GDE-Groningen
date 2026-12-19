# WASM-rekenkernen (Rust)

Naslag bij [ADR 0076](../.specs-fire/standards/adr/0076-rust-wasm-voor-zware-rekenkernen.md). Besluit eigenaar 19-12: pure rekenkernen in Rust naar WASM,
JavaScript en Three.js blijven voor spelcode, render en UI, één codebase voor web en Electron. Epic: #1460.

## Indeling

| Onderdeel | Plek |
| --- | --- |
| Rust-crate `gde-kernels` (geen extra crates, `extern "C"`) | `wasm/` (`src/lib.rs`, `mem.rs`, `geom.rs`, `grid.rs`, `path.rs`, `gdt.rs`) |
| Bouwen: cargo naar `game/wasm/gde-kernels.wasm` + manifest met bronhash | `node scripts/wasm_build.mjs` (`--check`, `--require`) |
| Loader: feature-detectie, belofte, terugval, `?perfoff=wasm` | `game/js/wasm/loader.js` |
| Interface voor het spel (WASM of JS, zelfde uitkomst) | `game/js/wasm/kernels.js` |
| JS-terugval en referentie per kern | `game/js/wasm/ref/{geom,grid,path,gdt}.js` |
| Tests, benchmark | `scripts/wasm_kernels_test.mjs`, `scripts/wasm_build_test.mjs`, `scripts/wasm_bench.mjs` |

De .wasm (ca. 16 kB) staat **niet in git** (`game/wasm/` en `wasm/target/` in `.gitignore`). `desktop/build.mjs` bouwt hem tijdens het stagen als cargo er is
en kopieert hem naar `game/wasm/` van de stage (Electron `app:`-schema en web). `GDE_WASM=0` slaat over, `GDE_WASM=1` eist hem (releasestage). Zonder .wasm
draait het spel op de JS-terugval; dat is geen fout. De CI-tests draaien zonder cargo alleen de JS-controles (de wasm32-target downloaden mag niet in CI);
lokaal en in de releasestage loopt de volledige WASM-tegen-JS-vergelijking.

## De kernen

| Kern | Rust-exports | Invoer | Doel |
| --- | --- | --- | --- |
| a) Meetkunde | `gde_pip`, `gde_pip_many`, `gde_closest_on_segment`, `gde_nearest_on_polyline`, `gde_circle_aabb`, `gde_segments_intersect`, `gde_circle_vs_polygons` | Float64Array xy-paren | punt-in-polygoon, dichtstbijzijnde punt, cirkel tegen gebouwen (de kern van `resolveBuildingCollisions`) |
| a) Raster | `gde_grid_build`, `gde_grid_query`, `gde_grid_cells` | dozen `[minx, miny, maxx, maxy]` | statisch CSR-raster: bereik- en cirkelqueries (`exact` filtert op de eigen doos) |
| b) Paden | `gde_dijkstra`, `gde_astar` | CSR (`start` Int32, `to` Int32, `len` Float32) zoals `roadgraph.js` | meerzaden-Dijkstra met `need`-stop en A* met rechte-lijn-heuristiek |
| c) Tegels | `gde_xxh32`, `gde_uv_decode`, `gde_sv_decode_div`, `gde_sv_cumsum_div` | bytes van een `.gdt`-blob | hash en de varint-stromen van `readNums` en `readPts` in `gdt.js` |
| d) Sim-kern | `gde_sim_follow`, `gde_sim_walkers`, `gde_sim_animals`, `gde_resolve_circles`, `gde_height_new` en `gde_height_at_many`, `gde_write_matrices` | de SoA-arrays van `docs/SIM-KERN-API.md`, via pointer-structs | volgafstand van alle auto's, voetgangers (sturen, afstand, opzij voor voertuigen, uit gebouwen), dieren, hoogteveld, instantiematrices; `game/js/wasm/simwasm.js` |
| e) A* voor routes | `gde_astar_csr`, `gde_astar_near` | CSR van `routing.js` en `roadgraph.js` | meerzadig A* en de begrensde A* van `roadPathNear` |

Geheugenmodel: een bump-arena in het lineaire geheugen (`gde_alloc`, `gde_mark`, `gde_release`); de globale allocator van de crate weigert elke allocatie.
Tijdelijke invoer en uitvoer gaat via `scratch()` (mark, werk, release); een raster of graaf blijft staan via `persist()` en geeft zijn ruimte terug met `free()`
zolang hij als laatste is geplaatst. Een uitzondering in een kern zet de rest van de sessie op JS (`wasmAbort`).

## Samen spelen en determinisme

- De kernen gebruiken alleen IEEE-754-f64 met `+ - * / sqrt`, vergelijkingen en vaste tiebreaks (strikt kleiner wint, lage index eerst, dezelfde heap als `roadgraph.js`).
  Geen `sin`, `cos`, `pow`, `exp` en geen FMA. Daardoor is de uitkomst **bitgelijk** aan de JS-terugval (de test eist `sameBits`, geen tolerantie), ook tussen een speler met WASM
  en een gast zonder (of met `?perfoff=wasm`). Het ene wat anders is: NaN-payloads, die in geen enkel pad voorkomen.
- **Waar WASM het netwerk raakt:** nu nergens. Geen kern wordt door `multiplayer*`, het protocol of de snapshots aangeroepen. Wordt een kern voor een gesynchroniseerde uitkomst gebruikt
  (bijvoorbeeld het pad van een gedeelde voertuig-AI), dan geldt: alleen met de bitgelijkheidstest, en zet de regel in de Samen-regel van dat systeem.
- Alles is lokaal per speler; de host heeft geen aparte rol (zie `scripts/coop_coverage.json`, `wasm/*` onder `nietCoopRelevant`).

## Meting (node, informatief, zonder overdracht-trucs; `node scripts/wasm_bench.mjs`)

Gemeten op de ontwikkelmachine (19-12, node 24; kern a tot c): hash 3,5x, A* over 200.000 knopen 2,2x, rasterbouw 2,9x, punt-in-polygoon in bulk 1,8x, cirkel tegen 400 gebouwen 1,65x,
Dijkstra over het hele net 1,26x, rasterquery 1,2x, varint-uitpakken 1,07x. Tweede meting (zelfde machine, andere belasting, dus ruis van ca. 30%): de sim-stap (auto's, lopers en dieren, inclusief het kopieren) 1,1x bij 300 auto's en 400 lopers en 2,3x bij 600 en 800; A* met 200.000 knopen 1,5x, circle_vs_polygons 1,9x, rasterquery en varint-uitpakken 0,5x tot 1x (de overdracht weegt zwaarder dan het rekenwerk: daarom zijn die niet aangesloten).
Kleine aanroepen winnen weinig of niets: de overdracht naar het geheugen weegt dan zwaar,
dus de aanroepers batchen (een query per frame voor veel actoren, niet een per actor). Geen drempel; de keuze om een aanroeper om te zetten volgt uit een meting in Electron (ADR 0074).

## Aansluiting op het spel (v077)

Standaard aan, uit met `?perfoff=wasm`; een laad- of runtimefout zet de rest van de sessie op de JS-terugval (`wasmAbort`), en `window.__wasm.status()` en `window.__wasm.calls` tonen de stand en de tellers.
`main.js` laadt de .wasm asynchroon bij het opstarten (`initWasm`); tot hij er is draait alles op JS.

| Aanroeper | Kern | Opmerking |
| --- | --- | --- |
| `routing.js` `astar` (stadsgraaf, alle modi) | `gde_astar_csr` | niet als de afsluitingsfunctie per knoop meetelt (een JS-terugroep): dan de JS-lus. Test: `wasm_routing_test.mjs` (gelijke routes) |
| `roadgraph.js` `roadPathNear` (politie, achtervolging) | `gde_astar_near` | |
| sim-kern via `simkernelbridge.js` (`stepKernel`, `sampleHeightsAuto`, `writeInstanceMatricesAuto`, `resolveCirclesAuto`) | `gde_sim_*`, `gde_height_at_many`, `gde_write_matrices`, `gde_resolve_circles` | bitgelijk aan `sim/*.js` (`wasm_sim_test.mjs`). De sim-kern zelf is nog niet in de spellus geschakeld (alleen de A*-heap van routing); `stepKernel` is de vervanger van `stepSim` zodra de B3-brug dat doet |

Bewust **niet** aangesloten, met reden uit de meting:
- **Tegelstream (`.gdt`)**: de varint-decoder wint in node maar 1,07x (de JIT is daar al goed) en de .wasm moet de stroom eerst kopieren; het echte werk van de tegeldecoder is het bouwen van rijobjecten, en dat blijft JavaScript. `hash64` (3,5x) wordt alleen door de packer gebruikt, niet door het spel. De kernen (`gde_xxh32`, `gde_sv_*`) staan klaar in `kernels.js` en zijn getest.
- **`resolveBuildingCollisions` (`collision.js`)**: per aanroep een handvol gebouwen met veel bijzondere gevallen (passages, museumkamers, levende interieurs); de overdracht naar het geheugen kost dan meer dan de rekenwerk. De bulkweg (honderden lopers en dieren tegen het gebouwenraster) zit wel in de sim-kern (`resolveCirclesAuto`, `gde_sim_walkers`).
- **`roadgraph.js` `roadCostsFor` (hervatbare Dijkstra) en `vaarnet.js`**: de eerste bewaart een heap en een kostenstand tussen aanroepen, de tweede werkt op kleine objectgrafen (honderden knopen) waar de overdracht de winst opeet. Voor `roadCostsFor` is een hervatbare kern met een staat in het geheugen nodig; dat is een vervolgstap als een meting in Electron het loont.

### Bitgelijkheid

`Math.hypot`, `Math.sin` en `Math.cos` van V8 rekenen anders dan de Rust-libm (sin en cos wijken in ca. 1% van de gevallen in de laatste bit af). Daarom heeft de kern `hypot2` (de geschaalde Kahan-som van V8) en `fdlibm.rs` (sin en cos zoals fdlibm); `wasm_sim_test.mjs` meet beide tegen `Math.*` op 200.000 invoeren. `atan2` en `sqrt` zijn zonder meer gelijk.

## Wat nog niet is gedaan

- De sim-kern (`stepKernel`) en de bulkvragen zijn klaar maar nog niet in de spellus van het spel geschakeld: dat is de brug van de B3-squad (`docs/SIM-KERN-API.md`, "Stand en open punten"); de WASM-stap is een vervanger van `stepSim` met dezelfde invoer en uitvoer.
- Alles hierboven is in node getest; in Electron en de webversie nog niet (laden van de .wasm, fps).
