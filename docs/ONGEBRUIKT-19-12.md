# Gebouwd maar niet gebruikt (19-12, v077-u)

Antwoord op de vraag van de eigenaar: welke systemen hebben we wel gebouwd, maar worden (nog) niet gebruikt?
Bron: `node scripts/ongebruikt_audit.mjs --list` (pure node, geen netwerk, ca. 20 s) naast `scripts/dead_code.mjs`.
De audit is een poort: `scripts/ongebruikt_audit_test.mjs` (draait mee in `run_tests.mjs`) keurt de echte repo tegen
`scripts/ongebruikt_baseline.json`; die mag alleen kleiner worden.

Basis: `ci/integratie-074` (51c08e244). De nieuwe branches `v077-*` zijn nog niet gemerged; voor die systemen staat een uitvoeringsplan voor de eindmerge,
geen kopie van hun code.

## Cijfers (na de opruiming in deze branch)

| Meting | Aantal |
| --- | --- |
| Modules in `game/js` (met submappen) | 2319 |
| Bereikbaar vanaf de spelingangen (`index.html`, desktop, web, workers, `import()`, `new URL`) | 2292 bestanden (modules, html en workers) |
| Onbereikbaar | 48: 35 alleen door tests, 10 alleen via andere onbereikbare modules (de wereldbouwer, het wasm-referentiepad, de oude samenhub), 3 ontwikkelpagina's (`cutpreview`, `ds-galerij`) |
| Exports in bereikbare modules | 22.589; 8.005 zonder spelgebruik; 7.959 daarvan alleen door tests (pure regels met hun eigen constanten), 46 door niemand (vooral constanten; `dead_code.mjs` meet er 8 omdat hij tests die een module via een pad-tekst laden meetelt) |
| Vlaggen in `FLAGS` zonder lezer | 1 (`benchmarkRuns`: valse melding, `trailer.js` leest hem via `Q`); was 3 (`oudeopening`, `zonderreizen` worden binnen `devflags.js` zelf gelezen) |
| `?perfoff=`-namen genoemd maar nergens gelezen | 0 van 83 gelezen namen (de vier verdachte, `eenworker`, `simkern`, `wasm`, `vooruitbouw`, bleken wel gelezen) |
| Databestanden (game/data, game/storydata, game/*.json) zonder gebruik | 0 van 34 (`humor.*.json` wordt via een mapscan door `build_story_data` en `humor_test` gelezen) |
| Instellingen zonder lezer | 2 (`attractSeen`, `radioVehicle`), nu verwijderd; 102 over |
| CSS-klassen zonder verwijzing in js/html | 268 in 40 bestanden (alleen rapport: veel namen worden uit delen opgebouwd, dus niet blind weggooien) |
| Niet gedekt door de audit | scenes, missiestappen en cutscenes zonder aanroeper; TTS-clips (daarvoor `scripts/audio_unused.mjs`); DS3-componenten; `import()` met een variabel pad (3 bestanden: `tilestore.js`, `desktop/coopcore.cjs`, `desktop/devtools.js`) |

## Besluiten, gesorteerd op spelwaarde

Besluit: **A** aansluiten, **B** weggooien, **C** uitgesteld met een concrete stap. "Gedaan" betekent: in deze branch uitgevoerd.

| # | Systeem | Wat het doet | Waarom niet gebruikt | Nodig om aan te zetten | Maat | Besluit |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `lijnbussen.js` + `scheduledline.js` (#1375) | Vaste lijndienst op de echte bussen: halte-aankomst ("Volgende bus over 2 minuten") en de rit van het rooster per bus | Niet aangesloten: alleen `scripts/lijnbussen_test.mjs` | `bushalte.js` `bushaltePrompt` (regel ca. 169) zet in `pr.sub` de `haltetekst` van `haltes(line, bussen)`. Bussen komen uit `vehicles` met `isBus` en `busRun {line, dir}` (`vehicle/buspop.js`). **Let op:** `lijnbussen.haltes` kent geen rijrichting; eerst een `dir`-parameter (bus tegen de lijn in telt niet voor een halte vooruit) met test, anders toont de halte een bus die van je wegrijdt | M | **A** (volgende ronde, eerst de richtingsfix; niet in deze branch gedaan om geen foute aankomsttijd te tonen). Op `v077-s-loopbaan` bestaat een nieuwere `lijnbussen.js`: die wint bij de merge |
| 2 | `thuiskeuze.js` (+ `homebase.js`, `homeplans.js`) (#1372, #1373) | De hoeve en het museum als thuis kiezen | Het keuzescherm ontbreekt | Scherm in het huismenu, `startwoning.js` leest de keuze; beeldronde | M | **A** na de beeldronde (Electron-beeld nodig, hier niet gedraaid). `v077-s-loopbaan` heeft een nieuwere `thuiskeuze.js` |
| 3 | `positieid.js` (#1184) | Stabiel id uit de positie, met migratie van oude ids | Aansluiting op plaatsing en save volgt; wereldbouw nodig | Plaatsers (`cityprops`, `placement`) en save-migratie laten het id gebruiken; wereld opnieuw bouwen | L | **C**: pas na de wereldbouw van de eindmerge (bouw `--world`, dan de save-migratietest); `v077-a-wasm` heeft een nieuwere versie |
| 4 | Pure regels zonder scherm: `wijkklussen`, `recordsbord`, `phonediensten`, `fotodoel`, `loopbaanhandel`, `zomeravondreeks`, `stoplichtsprint`, `papi`, `thermiek`, `woonpalet`, `startschermen`, `chaptermilestones`, `storyareas`, `hintregistry`, `inputglyphs`, `bezitbeheer`, `homebase`, `voetbalclub_bezit`, `voetbalsamen` | Klussenbord per wijk, records van medespelers, auto/boot/heli laten komen, foto als doel, handel, race-ladder, dragrace, PAPI-lampen, thermiekbellen, kleurpaletten, hoofdstukmijlpalen, enz. | Elk heeft een eigen scherm, voertuig of lus nodig die nog niet bestaat (`thermiek.js` wacht op een zweefvliegtuig; `wijkklussen.js` op een klussenbord) | Per systeem het scherm of voertuig; zie de regels in `scripts/buildonly_test.mjs` (KEEP, met reden) | S tot L per stuk | **C**: blijven op de KEEP-lijst; elk krijgt zijn aansluiting in de epic die het scherm bouwt. Geen enkele is klein genoeg om zonder beeld aan te sluiten |
| 5 | Sim-kern en WASM-extra's: `sim/worker.js`, `sim/workerhost.js`, `sim/graph.js`, `sim/heap.js`, `sim/transfer.js`, `wasm/kernels.js` met `wasm/ref/*` | Sim-stap in een worker, grafen en rasterkernen, `.gdt`-varint/xxh32 en botsing per aanroep als Rust-kernen | Niet aangesloten; de meting gaf 1,07x (tegeldecoder) en de overdracht weegt zwaarder dan de winst (`docs/WASM-KERNEN.md`, "Bewust niet aangesloten"). Wel in gebruik: `gde_astar_csr` (`routing.js`, `roadgraph.js`) en `simkernelbridge.js` | Voor weggooien: `cargo` opnieuw bouwen en `wasm_build_test` draaien; dat kan hier niet geverifieerd worden | M | **B** voor `wasm/kernels.js` + `ref/gdt.js`, `geom.js`, `grid.js` en de bijbehorende Rust-functies (`gdt.rs`, `gde_xxh32`, `gde_uv_decode`, `gde_sv_*`, botsing); **C** voor `sim/worker*`: eerst de meting in Electron (ADR 0074). Niet gedaan in deze branch: een Rust-wijziging zonder herbouw is niet te keuren. Uitvoeringsplan voor de eindmerge: verwijder de bestanden, `wasm_kernels_test`, `wasm_bench`, de gdt-sectie van `wasm_build_test`, de rij "c) Tegels" in `docs/WASM-KERNEN.md`, bouw en draai `wasm_routing_test`, `wasm_sim_test` |
| 6 | Oude Samen-hub: `samenhub.js`, `samenhubui.js` | Het stappenscherm van Samen spelen (#527) | Vervangen door de wizard in de lobby (#1011) | Verwijderen raakt `samenhub_test`, `ds_laag_test` (regel 83), `controller_menu_test` (132), `scripts/coop/vensterstappen_test` (112), `menu_tabs_audit`, `controller_audit_menu`, de baselines en vijf docs | M | **B**, nog niet gedaan: te verweven om in dit uur veilig te doen; staat als eerste opruimstap voor de volgende ronde. Elk van die zes raakpunten is hierboven benoemd |
| 7 | `net/serverstaat.js`, `net/upnp.js`, `net/memtransport.js` | Dedicated server, UPnP, in-memory transport voor tests | Alleen scripts en de dedicated server (`scripts/coop/nodehost.mjs`) laden ze | Niets: bewust | – | Blijft (hoort niet bij de spelbundel) |
| 8 | Wereldaudits: `randaudit`, `streekaudit`, `terrainaudit`, `entrancecheck`, `modelquality`, `missioncurve`, `builderhooks`, `buildingheights`, `worldbuilder`, `marinas`, `sportplekken`, `padscreens` | Bouw- en controlecode | Bewust build-only (`scripts/lib/buildonly.mjs`) | – | – | Blijft |
| 9 | `floatingorigin.js` | Zwevende oorsprong tegen jitter ver van de oorsprong | Alleen de Samen-testpagina gebruikt hem | Meting in Electron op de verste hoek van de provincie | M | **C**: bij de eerstvolgende fps-meting (exclusief Electron) kijken of ver-van-oorsprong-jitter bestaat; zo niet **B** |
| 10 | `mapfog.js` | Oude stadsmist op de kaart | Vervangen door `kaartontdekking.js` (#899) | – | – | **B, gedaan**: module, test, KEEP-regel, baselines en MODULES.md |
| 11 | `agendaregels.js` | Agenda-regels voor Overzicht | Het Spel-Overzicht toont geen agenda meer (24-11) | – | – | **B, gedaan**: module, eigen test, `geendatum_test` sectie 3, build-only-lijst |
| 12 | Instelling `radioVehicle` | Onthouden zender per voertuigsoort | Vervangen in #1518 (de zender blijft bij in- en uitstappen); niemand las hem | – | – | **B, gedaan**: instelling, schoonmaakstap, `NO_ROW`-regel, docs; de pure `radiovehicle.js`-functies `rememberChoice` en `cleanRemembered` blijven voor hun tests (audit: alleen tests) |
| 13 | Instelling `attractSeen` | Eenmalige aantrekkingsintro | De intro speelt bij elke start (27-9) | – | – | **B, gedaan** (ook uit `KEEP_ON_RESET` en `NO_ROW`) |
| 14 | `homeplanlive.js` (4 exports), `entermarker`, `cutmusic`, `sailline3d`, `qcars` (`QROLLEN`) | Losse exports zonder gebruiker | Interne hulpfuncties die geëxporteerd bleven | – | S | **B** bij de eerstvolgende aanraking (`dead_code_budget` blijft 8; `homeplanlive` wordt door de beeldscenes aangeroepen via `import('/js/...')` en blijft) |

### Op de nog niet gemerged branches (uitvoeringsplan voor de eindmerge, geen code gekopieerd)

Gecontroleerd met `git ls-tree` dat de bestanden bestaan: `outfitrol.js` (`v077-x-kleding`), `bewegingmachines.js` (`v077-t-rest`), `lijnbussen.js` (`v077-s-loopbaan`), `positieid.js` en WASM (`v077-a-wasm`), `hlodblocks.js` (`v077-p-render`), `sfx/wijkklank.js` (`v077-q-spel`). `modulepack` staat als `scripts/lib/modulepack.mjs` en `modulepack_test.mjs` op de modulepak-commit (9bcd7973f); `streamlayers.js` en `portalcull.js` op 89c10fde1; `flitspaal_plek_test.mjs` op 9f0f3ad54. Niet gecontroleerd: de branches `-landmarks1/2`, `-r-sport`, `-r-lucht`, `-x-voertuigen`, `-x-leven`, `-x-sfeer`, `-o-samen`, `-k-kaart` (geen bestandsnamen opgegeven).

| Systeem | Besluit | Uitvoering bij de eindmerge |
| --- | --- | --- |
| `outfitrol.js` | **A** | Aanroep in de NPC-rolkeuze en de wedstrijddag-supporters; test op rol en kleding per speler (Samen: lokaal per speler, geen net) |
| `bewegingmachines.js` | **A** | Deur-, vogel- en zeehonddieranimaties in hun tekenlus; test op gelijke uitkomst bij stilstaan |
| missiestap `pand` | **A** | In minstens één missie in `missions.js` opnemen; eerst zien dat de stapafhandeling bestaat (op de basis komt `'pand'` alleen voor als bezitsoort in `coopbezit.js`, niet als missiestap) |
| `modulepack` (web `--pack`) | **A** | Standaard aan met `?nopack` en `?nosw` als uitzetter; terugval kapot pak naar losse modules; de test op gelijk gedrag bestaat al op 9bcd7973f. Reden: de webstart is nu 1.800 verzoeken |
| echte snelheidscamera's voor flitspalen | **A** | Uit de tegeldata; `kiesFlitspunten` en de plaatstest staan al; wereldbouw nodig, dus **C** tot de wereldbouw van de eindmerge |
| `hlodblocks.js` | **A of B** | Koppelen aan `farmesh.js` binnen één tegel en alleen buiten de detailring en fadezone, als de test dat veilig toont (`HLOD`-test); toont hij het niet, dan weggooien. Eerst meting in Electron: **C** |
| `streamlayers.js`, `portalcull.js` | **A** | Al aangesloten op de TileStore (3b07bce69), uit met `?perfoff=streamlagen`; geen werk meer |
| `positieid.js` en `liftportaal3d.js`, `deurplaat3d.js` | zie 3 | `liftportaal3d.js` en `deurplaat3d.js` staan ook op de basis; of ze vanuit het spel bereikbaar zijn blijkt uit de audit (ze staan niet op de onbereikbare lijst) |

## Wat in deze branch is gedaan

- **Audit** `scripts/ongebruikt_audit.mjs` met test en baseline (alleen kleiner). 20 s lokaal, dus als gewone test in `run_tests.mjs` (die pakt `*_test.mjs` zelf op).
- **Weggegooid:** `mapfog.js`, `agendaregels.js` (samen 48 regels code) met hun twee tests, de instellingen `attractSeen` en `radioVehicle` (plus de import van `cleanRemembered` in `settings.js`), de regels in `buildonly`, `coop_coverage_baseline.json` en `naamtaal_baseline.json`. `docs/MODULES.md` is opnieuw gegenereerd.
- **Aangesloten: niets.** Op de basis heeft elk kandidaat-systeem een scherm, voertuig, wereldbouw of beeldronde nodig. De dichtstbijzijnde, de bushalte-aankomst, mist een richtingsregel in `lijnbussen.haltes`; zonder die regel zou de halte soms een bus tonen die van je wegrijdt. Dat is geen aansluiting die je blind doet.
- **Niet getest:** geen Electron, geen volledige suite, geen beeld. Geraakt en groen: `radiovehicle_test`, `radio_uit_test`, `buildonly_test`, `geendatum_test`, `coop_coverage_audit_test`, `settingsrules_test`, de `settings_*_test`-reeks, `devflags_test`, `modules_doc_test`, `spec_check`, `ongebruikt_audit_test`. `naamtaal_check.mjs` faalt al op de basis (nieuwe `coop`-namen in tests, niets van deze wijziging).
