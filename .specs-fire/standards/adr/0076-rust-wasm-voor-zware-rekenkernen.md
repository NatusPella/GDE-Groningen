# 0076 - Rust naar WASM voor zware rekenkernen; JavaScript blijft de taal van de spelcode

- **Status:** besloten (eigenaar, 19-12-2026, optie A)
- **Godot-port:** de afwijzing van Godot is voor `godot/` vervangen door [0100](0100-godot-en-csharp-voor-de-port.md); voor `main` blijft dit gelden
- **Datum:** 2026-12-19
- **Spec:** `.specs-fire/standards/tech-stack.md` (§ Taal en § Rekenkernen)
- **Code:** `wasm/` (crate `gde-kernels`), `scripts/wasm_build.mjs`, `game/js/wasm/` (loader, terugvallen, facade), tests `scripts/wasm_*_test.mjs`
- **Gerelateerd:** [0023](0023-javascript-blijft-de-taal.md) (blijft staan, nu met deze ene uitzondering), [0074](0074-prestatiedoel-gemiddelde-steam-pc.md), [0075](0075-framebudget-per-deelsysteem.md), #1460

## Context

De hoofdthread is het knelpunt: zware, pure rekenwerk (ruimtelijke queries en botsing, kortste-pad over het wegennet, het uitpakken van tegels,
straks de verkeers- en voetgangersstap) kost milliseconden per frame die ADR 0075 in budgetten wil persen. Het werk bestaat uit tight loops over getallen
in typed arrays, precies waar WebAssembly voorspelbaar sneller is dan JIT-JavaScript (geen deopts, geen GC, geen polymorfe objecten).
De rest van de codebase (900+ modules glue rond Three.js en de UI) wint daar niets bij.

## Besluit

1. **JavaScript blijft de taal voor alle spelcode** (ADR 0023 geldt verder onverkort). **Rust is toegestaan voor pure rekenkernen:** functies zonder DOM, three.js,
   opslag, netwerk en tijd, die getallen in getallen uit leveren via typed arrays.
2. **Elke kern heeft een JS-terugval als referentie** (`game/js/wasm/ref/*.js`). De loader valt bij elke fout (geen WebAssembly, mislukte fetch of compilatie,
   versieverschil, ongeldige afmetingen, `?perfoff=wasm`) terug op de JS-implementatie; het spel werkt dus zonder .wasm. Een node-test vergelijkt beide
   op dezelfde seed-gebaseerde invoer (1000+ gevallen); een kern zonder zo'n test komt er niet in.
3. **Eén crate `wasm/` (`gde-kernels`), geen extra crates, geen wasm-bindgen of wasm-pack, geen wasm-opt.** `extern "C"`-exports, een handgeschreven loader,
   een eigen bump-arena in het lineaire geheugen (de globale allocator van de crate weigert elke allocatie), vaste in-/uitvoerbuffers met typed-array views.
   Release-profiel: `opt-level=3`, `lto`, `codegen-units=1`, `panic=abort`.
4. **De .wasm staat niet in git** (`game/wasm/` in `.gitignore`). `node scripts/wasm_build.mjs` bouwt hem met `cargo` en schrijft naast de .wasm een manifest
   met de hash van de broncode. Een stage zonder cargo (of zonder gebouwde .wasm) levert gewoon het spel met de JS-terugval. Stale-detectie: de ABI-versie
   (`GDE_WASM_ABI`) staat in Rust én JS en de loader vergelijkt ze; `wasm_build_test.mjs` vergelijkt de bronhash met het manifest als er een build ligt.
5. **Samen spelen:** een kern mag het netwerk alleen raken als zijn uitkomst bit-identiek is aan de JS-terugval, want de ene speler kan WASM hebben en de andere niet
   (of `?perfoff=wasm`). Daarom gebruiken de kernen alleen IEEE-754 f64 met `+ - * / sqrt` en vergelijkingen (geen `sin`, `cos`, `pow`, `exp`, geen FMA; WASM heeft
   die niet zonder relaxed-simd), met vaste tiebreaks (strikt kleiner wint, lage index eerst). De tests eisen **bitgelijke** uitkomsten, geen tolerantie. Waar een kern in
   de netcode wordt gebruikt, moet dat in de Samen-regel van het systeem staan; nu raakt geen enkele kern het netwerk (zie `docs/WASM-KERNEN.md`).
6. **Alleen als de kern aantoonbaar loont en de overdracht (kopieer naar het geheugen) niet opweegt tegen het rekenwerk.** Micro-benchmarks zijn informatief (het oude `wasm_bench.mjs` is met de niet-aangesloten kernen verwijderd, `docs/ONGEBRUIKT-19-12.md` nr. 5); de
   inschakeling per aanroeper gebeurt pas na een meting in Electron (ADR 0074).

## Afgewezen

- **Alles naar Rust herschrijven:** 900+ modules glue en UI winnen er niets bij, het spel is Three.js-gebonden en elke herschrijving riskeert de saves, het protocol en het verhaal.
- **Bevy of wgpu (of een andere engine zoals Godot of Unity):** een herbouw van wereld, tegels, verhaal en multiplayer voor winst die de hoofdthread-rekenkernen ook halen; verlies van de web- en Electron-route met een codebase.
- **Alleen JS-workers:** al in gebruik (tegelworker, simworker); verplaatst het werk maar maakt het niet goedkoper, en delen van de staat over threads kost kopieën. Workers en WASM sluiten elkaar niet uit: een kern kan later in een worker draaien.
- **wasm-bindgen, wasm-pack, crates (rapier, glam, pathfinding):** netwerkdownloads en een build-keten die we niet nodig hebben voor `extern "C"` over typed arrays; ook vermijden we zo niet-bepaalde floatfuncties in afhankelijkheden.
- **AssemblyScript of een TypeScript-naar-WASM-route:** een tweede toolchain die ADR 0023 aanraakt; Rust is al aanwezig en levert de strakste uitvoer zonder runtime.
- **De .wasm in git zetten:** een binair artefact dat bij elke compilerupdate verandert; bouwen in stage en CI is deterministisch genoeg met de bronhash.

## Gevolgen

- ADR 0023 en `tech-stack.md` noemen de uitzondering (kernen in Rust, de rest JavaScript).
- Een nieuwe kern: Rust in `wasm/src/`, JS-terugval in `game/js/wasm/ref/`, vergelijkingstest en benchmark, en een regel in `docs/WASM-KERNEN.md` (ook of hij het netwerk raakt).
- De build van de .wasm hoeft niet voor een gewone stage: `cargo` ontbreekt op gewone machines en dan is er geen fout, alleen geen versnelling. De release-stage bouwt hem (`GDE_WASM=1` maakt het verplicht).
