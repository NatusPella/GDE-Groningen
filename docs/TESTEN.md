# Testen met één commando

`node scripts/test_all.mjs` draait de tests in fasen en schrijft een rapport met een korte Nederlandse samenvatting bovenaan. Het hoort bij #186 (spelbot), #5 en #4. De werkafspraken staan in [AGENTS.md](../AGENTS.md) (sectie Testen); dit document beschrijft het commando.

Er is één andere runner: `node scripts/run_tests.mjs` is de snelle selectie die CI draait (`.github/workflows/test.yml`). Hij deelt zijn lijsten met `test_all` en draait sinds #482 ook `undef_check` en `text_audit`, sinds #500 de `player_singleton_audit`, sinds #499 `spec_check`, sinds #593 `world_eigenaar` en sinds #646 de dode-code-poort met de vaste drempel `scripts/dead_code_budget.json`; de zware en Electron-fase zitten er bewust niet in (zie `.specs-fire/standards/adr/0013-een-testrunner-met-fasen.md`). Sinds de releasegate (ADR [0034](../.specs-fire/standards/adr/0034-ai-releasegate-met-bewijs.md)) doet hij ook de regels- en designcontrole op de diff (`scripts/release/rules_audit.mjs`) en het merkenregister: CI geeft de PR-basis of de vorige main-commit mee via `GDE_RULES_BASE`, lokaal valt de runner terug op `origin/main` en anders op de laatste tag.

```
node scripts/test_all.mjs [--fase=licht|zwaar|electron|alles] [--rapport=<map>]
                          [--only=<tekst>] [--jobs=2] [--test-timeout=120]
                          [--issues [--create]] [--force] [--list]
```

`--fase` mag ook een lijst zijn (`--fase=licht,zwaar`). Standaard is `licht`. `--only=<tekst>` draait alleen de items waarvan de naam de tekst bevat (handig om één test of één audit te proberen). `--list` toont de items.

De `coop_coverage_audit` (21-11, docs/COOP-DEKKING-21-11.md) keurt dat elk systeem een Samen-regel en een test heeft, dat nieuwe modules bij een systeem horen en dat opslagsleutels per speler, per apparaat of als wereldstaat zijn ingedeeld; `--write` herschrijft de matrix. De `player_singleton_audit` (#500) telt per bestand hoe vaak code `world.player` of de vaste alias `w.player` rechtstreeks aanraakt en vergelijkt dat met `scripts/player_singleton_baseline.json`. Groei of een nieuw bestand is een fout; een daling is winst en werk je bij met `node scripts/player_singleton_audit.mjs --update`. Nieuwe code leest de eigen speler via `game/js/players.js` (zie ADR [0018](../.specs-fire/standards/adr/0018-een-ingang-voor-de-speler.md)).

## Toetshints (opdracht 21-11)

`node scripts/key_literals_test.mjs [--list]` keurt dat geen spelertekst in `game/js` een toets of muisknop als woord noemt (Spatie, Esc, Enter, Shift, WASD, pijltjes, LMB, muiswiel ...) en geen HTML-hint een toets als tekstkeycap toont; `node scripts/key_tokens_test.mjs` keurt dat elk `{TOKEN}` een Kenney-icoon of de toetsnaam wordt op beide weergavepaden. Uitzonderingen staan met reden in de test (ingesproken regels, commentaar, regels met `keywords-ok`). Beeld: `scripts/qa/keys.page.js` via `scripts/ui_shots.mjs --scenes=...`.

## De fasen

Het onderstaande over duur en belasting zijn schattingen op een gewone ontwikkelmachine, niet gemeten op een volle run. De rapportage houdt per item de echte duur bij; kijk daar na de eerste run naar.

| Fase | Wat | Duur (schatting) | Belasting |
|---|---|---|---|
| `licht` | module-check van alle JS (`node --check`, module-bewust; ook de CDP-snippets in `scripts/perf`, `scripts/ui` en `scripts/weer` via `lib/syntaxcheck.mjs`), `import_check`, `undef_check` (ongedefinieerde namen), `voice_coverage`, `text_audit`, `player_singleton_audit` (directe `world.player`-lezers mogen niet groeien, #500), `spec_check` (specs tegen de code: regelverwijzingen en tellers), `cutscene_lint` (regie-bijbel op alle cutscenes: meldt, de releasegate blokkeert; zie RELEASEGATE.md "Cutscenes"), dode-code-bewaking, alle `scripts/*_test.mjs` (dus ook `import_cycles_test` voor de cyclusbewaking) en via `coop_licht_test.mjs` de vijftien tests onder `scripts/coop/` (elk als eigen Node-proces; vijf staan daar met reden als bekend kapot, #646), met duur en tijdslimiet per test | 5 tot 18 minuten | 2 Node-processen tegelijk (`--jobs`), geen GPU |
| `zwaar` | de wereldchecks uit AGENTS.md en de audits: `ring_probe`, `seat_audit`, `province_test`, `province_detail_test`, `drive_audit`, `junction_sim_test`, `network_drive_test`, `vaarnet_province_test`, `bridge_province_test`, weiland-randen (`prop_conflict_audit`), water-lagen, `landmark_audit`, `overlap_check`, `prop_water_audit`, placement, rand-, hoogte-, terrein-, spoor- en wateraudits, de overspanning onder viaducten (`clearance_audit`), de controllerinvoer (`pad_input_audit`) en de gebakken terreingrond (`scripts/world/bake_terrain.mjs --check`: verse bak, opgeslagen cache en de lezer moeten dezelfde arrays geven) | 20 tot 60 minuten | één Node-proces tegelijk, veel geheugen en een kern vol |
| `electron` | smoke-run, Electron-verhaaltest (`--story-test`), `geocheck`, spelbot-sweeps (missies, minigames) en de beeldrondes (`scripts/qa/*`, `scripts/ui_shots.mjs`) met beeldchecks | 1,5 tot 2 uur (gemeten 27-10: 3 uur 45 na elkaar, daarna 1,5 uur met drie tegelijk) | drie Electron-stappen tegelijk, elk met een eigen slot uit `gde-locks`; de coöp-testbank komt daarna, want die heeft twee sloten nodig |

`zwaar` en `electron` hebben `game/world` nodig (`cd desktop && npm run stage`); `clearance_audit` ook `data/cache/province` (anders SKIP); `electron` ook `desktop/node_modules` (`cd desktop && npm install`, of `ELECTRON_EXE=<pad>`). Ontbreekt dat, dan staat het item in het rapport als **niet gedraaid** met de reden, en niet als geslaagd. `clearance_audit --paden` telt naast de rijbanen ook de as van een fiets- of voetpad onder de rand van een dek (#510); zonder de vlag blijft de strenge meting van de rijbanen over.

**De vier oude rode verhaaltestchecks (#426) zijn vervallen.** Ze hoorden bij de oude arc (HUD/timing, 30 stappen, M13/M22, Kropswolde); de verhaaltest is in #581 herschreven naar de nieuwe arc en speelt de stappen via de echte starthaken (`game/js/storytest.js`, `NEW = true`). De huidige verwachting staat in `scripts/storytest_verwachting_test.mjs`: de oude checknamen bestaan niet meer, de nieuwe-arc-checks (HUD-rust vóór een app-tekst, alle beschikbare stappen, de stille app-tekst als kaart) zijn er nog, en de verhaaltest staat als tijdgevoelige stap serieel in `scripts/test_all.mjs` (de timing-flake onder belasting, #515). Wie een oude check terugzet of de verhaaltest weer parallel zet, ziet die test zakken.

### Wat de keten bewaakt (#646)

- **Coop-tests.** De vijftien tests onder `scripts/coop/` zijn geen `scripts/*_test.mjs` en werden daarom nooit gedraaid. `scripts/coop_licht_test.mjs` start ze elk als eigen Node-proces (sommige openen echte TCP-poorten) en telt ze als PASS, SKIP of FAIL. Vijf staan daar met een reden als **bekend kapot** (verwachtingen die achterlopen op #452/#502/#583); die lijst hoort te krimpen. Een onverwachte fout laat de wrapper en dus de lichte fase falen.
- **Geen dubbele registraties.** `terrain_pariteit_test.mjs` en `bridge_province_test.mjs` draaiden in de lichte fase én in `zwaar`; ze staan nu in `EXCLUDED` met reden en draaien alleen nog in `zwaar` (met `--stad` en met de wereld).
- **CDP-snippets.** De 66 bestanden in `scripts/perf`, `scripts/ui` en `scripts/weer` worden in de browser als async-functielichaam uitgevoerd (top-level `await`/`return`) en zijn geen geldige Node-modules. `scripts/lib/syntaxcheck.mjs` compileert ze als functielichaam, zodat een syntaxfout daar niet pas bij een handmatige run boven komt.
- **Dode code in CI.** De lichte fase vergelijkt met de vorige run; CI heeft geen vorige run en gebruikt `scripts/dead_code_budget.json`. De drempel mag alleen dalen: staat er meer wees-code of meer ongebruikte exports in, dan faalt `run_tests.mjs`. Werk de drempel bij in dezelfde commit als het opruimen.
- **De keten zelf** wordt bewaakt door `scripts/testketen_test.mjs` (lijsten, wrapper, snippetcontrole en de drempel).
### Aanbevolen volgorde

1. `licht` na elke wijziging en vóór elke merge.
2. `zwaar` na wijzigingen aan wereld, tegels, wegen, water of props, en vóór een release.
3. `electron` vóór een release en 's nachts; nooit tijdens het spelen.
4. `alles` is `licht`, `zwaar` en `electron` achter elkaar.

### Releasegate (elke release)

Sinds ADR [0034](../.specs-fire/standards/adr/0034-ai-releasegate-met-bewijs.md)
draait de coördinator vóór een release één poort met bewijs:

```
node scripts/release_gate.mjs --stage=auto --from=<vorige tag>   # de vijf fasen
node scripts/release_gate.mjs --stage=review                    # reviewpakket klaarzetten
node scripts/release_gate.mjs --stage=review --finalize         # reviews triëren
node scripts/release_gate.mjs --verify                          # poort voor release.sh
```

De fasen zijn `static` (de lichte suite, geheimen, merken en regels/design op de
diff), `world` (`--fase=zwaar`, alleen als wereld of tegels geraakt zijn), `perf`
(de vaste routes tegen de norm en de baseline), `visual` (beeldbaseline plus een
compact AI-beeldreviewpakket) en `review` (verplichte AI-code-review op de diff).
De gate kiest de fasen uit de diff; `--all` dwingt alles af. Een fase die niet
draaide (geen wereld, geen Electron, geen beelden) heet **onvolledig** (exit 3)
en nooit geslaagd. Draaiboek, reviewlus, baselines en kosten staan in
[docs/RELEASEGATE.md](RELEASEGATE.md).

### Sneller draaien

Een volledige poort duurde op 27-10 vijf uur, vrijwel allemaal wachttijd. Wat er sindsdien anders is:

- **De Electron-stappen draaien met drie tegelijk** over de drie sloten die er al waren (`~/.gde-locks/electron-1..3`). Elke stap neemt zelf een slot, dus de machine blijft beheersbaar; de coöp-testbank heeft twee sloten en komt daarom na de rest. Dat scheelt ongeveer twee uur.
- **De missiesweep van de spelbot gaat op snelheid 2** (`scripts/bot/run.mjs --speed=2`). De bot wandelt anders een uur over de kaart. Hoger dan 2 kan, maar dan gaat hij vaker onterecht "vast" staan.
- **`qa-features` heeft honderd minuten** in plaats van vijfenveertig. Die stap maakt 250+ schermafbeeldingen en was met de oude grens midden in het werk klaar: dat verscheen als time-out zonder dat er iets stuk was.
- **`licht` draait met twee processen** (`--jobs=2`). Drie of meer lijkt sneller (11,8 in plaats van 14,4 minuten) maar gaf op 29-10 twee keer onterecht rood: `farlod_test` en `specialpeds_test` halen hun eigen aannames niet als er drie tegelijk draaien. Meet het verschil in het rapport; de telling per test staat erin.

Wat níet helpt en waarom: een stap overslaan omdat hij "toch altijd groen" is. Op 27-10 waren de twee traagste stappen (`qa-features` en de missiesweep) precies de twee die een echte fout vonden, en de coop-stap vond een rol-fout die er al maanden in zat.

## Gezonde testinfrastructuur (21-11)

Een agent in een verse worktree kreeg veel SKIP's en valse FAIL's, en een lange run gaf minuten stilte. Dat is hersteld in `scripts/lib/testloop.mjs` en `scripts/lib/vendorcache.mjs`, die `run_tests.mjs` (CI) en `test_all.mjs` delen. Er is niets aan testinhoud verzwakt: een test die faalt blijft falen.

- **Tijdslimiet per test.** `run_tests`: `--timeout=<sec>` (standaard 120, `--quick` 30, tests uit `SLOW` het viervoud); `test_all`: `--test-timeout=<sec>` (standaard 180, zware en trage tests een veelvoud). Bij de limiet wordt het hele proces gestopt (op PID, nooit op naam) en staat er `TIMEOUT` met de limiet in de melding.
- **Voortgang.** Elke test meldt zijn uitkomst zodra hij klaar is. Daarnaast staat er elke 30 s een regel `...  nog bezig: <test> (<s>s, limiet <s>s)` over wat nog draait, en de synchrone module-check meldt `node --check: n/N`. Een run is nooit minuten stil.
- **Eén tijdslimiet (#1505).** `TEST_LIMIET_SEC` (120 s) staat in `scripts/lib/testloop.mjs` en geldt voor `run_tests` en `test_all` (die laatste met `DRUKTE_FACTOR_LOKAAL` 1,5, dus 180 s). Een trage test krijgt een veelvoud (`slowFactor`), een uitzondering staat met reden in `LIMIET_PER_TEST`. Elke test meldt in het JSON-rapport `limietS` en `benut`; de samenvatting noemt tests boven 60% van hun limiet (DICHT BIJ DE LIMIET) voordat ze een TIMEOUT worden. `run_tests --fase=statisch|tests|alles` splitst de runner voor een matrixjob of de gate; met `--gate` draaien er de helft van de kernen tests tegelijk (2 tot 4, of `GDE_TEST_JOBS`).
- **Parallel waar veilig.** Beide runners draaien nu `--jobs=<n>` tests tegelijk (standaard 2; meer gaf op 29-10 valse rode tests, zie "Sneller draaien"). De tijdgevoelige tests in `SERIE` (`coop_tcp_test`, `coopduur_test`) draaien na de pool één voor één, de losse poorten en de zware fase één tegelijk.
- **Flaky-herkansing.** `KNOWN_FLAKES` in `scripts/lib/testloop.mjs` noemt de bekende flakes met issue en reden; nu alleen `country_vehicles_test` (#1094). Alleen die krijgen na een mislukte poging één herkansing. Slaagt die, dan staat de test als `FLAKY (#1094): slaagde pas bij poging 2; eerste fout: ...` in de uitvoer, in de samenvatting en in het rapport (sectie "Flaky"); faalt ook de herkansing, dan blijft het FAIL met "geen toeval meer". Een onbekende test wordt nooit herkanst. Voeg een test alleen toe met een issue; haal hem weg als de oorzaak weg is.
- **three.js vinden zonder `npm run stage`.** `scripts/node3d.mjs` (de lader van vrijwel alle three-tests) en `programwatch_test` zoeken de gevendorde three.js in deze volgorde: `GDE_VENDOR_CACHE` (de map `vendor-cache` zelf, of `desktop/` of de repohoofdmap erboven), de worktree zelf (`desktop/vendor-cache`, `desktop/build/game/vendor`), en daarna dezelfde twee in de hoofdmap van de repo (via het `.git`-bestand van de worktree). Een agent hoeft de cache dus niet te kopiëren. Alleen lezen: er wordt niets gekopieerd of geschreven. Ontbreekt hij overal, dan is een three-test een SKIP (`is not vendored yet`), geen FAIL. Uitzondering: `desktop_preload_test` bouwt echt een stage met `desktop/build.mjs` en heeft de cache in de worktree zelf nodig (SKIP anders).
- **Needs-world.** `scripts/test_behoeften.json` noemt de tests die zonder `game/world` niets kunnen controleren. De runners slaan die over met `SKIP needs-world: game/world ontbreekt (cd desktop && npm run stage)` plus de reden, zonder ze te starten. De lijst is gemeten, niet gegokt: een test staat er alleen in als hij in een run zonder wereld zelf SKIP meldde of op ontbrekende wereld- of cachedata stukliep; een test die zonder wereld een deel echt controleert, draait gewoon. Opnieuw meten (in een worktree zonder `game/world`): `GDE_TEST_BEHOEFTEN=0 node scripts/run_tests.mjs --json=<bestand>`, dan `node scripts/test_behoeften.mjs --uit=<bestand> --write`. Alle andere tests draaien zonder wereld. `run_tests_test` en `testloop_test` bewaken de regels.
- **Waar de wereld staat.** Elke wereldtest zoekt de wereld via `scripts/lib/worldlocator.mjs` (`worldDir()`/`worldDirUrl()`): `GDE_GAME_DIR/world`, `GDE_PREBUILT_WORLD`, `GAME_WORLD`, `game/world`, `desktop/build/game/world`. `run_tests` en `test_all` zetten de gevonden map als `GAME_WORLD` voor elke test. Een vaste `new URL('../game/world/', ...)` in een test vangt `worldlocator_test`. In de releasegate draait `run_tests --gate`: daar is een SKIP om een ontbrekende wereld (de needs-world-reden of een SKIP-regel van de test zelf) een FAIL; buiten de gate blijft het SKIP (F4d, #1460).
- **SKIP is geen PASS.** Ook `run_tests` telt een test die zelf `SKIP ...` meldt (exitcode 0) als SKIP, zoals `test_all` al deed; een ontbrekende three.js is een SKIP en geen FAIL.
- `node scripts/run_tests.mjs --json=<bestand>` schrijft de uitkomst per test (status, duur, flaky, uitvoer van wat niet slaagde) voor wie de run wil verwerken.

Tests die in een worktree zonder wereld overgeslagen worden (needs-world, gemeten; `node scripts/test_behoeften.mjs --doc` maakt deze tabel):

| Test | Reden zonder wereld |
|---|---|
| `akte1_doelen_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `akte2_doelen_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `akte3_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `bag_lod22_test.mjs` | geen 3D BAG-extractie (GDE_BAG_EXTRACT of data/cache/3dbag-province/extract): de tegel met echte plekken is niet getest |
| `barge_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `beppe_site_test.mjs` | geen game/world met de provincie |
| `bezit_test.mjs` | echte index: geen game/world/bezit-percelen.json |
| `boat_sea_test.mjs` | no province layer (game/world/index-provincie.json) |
| `boat_waypoint_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `boot_spawn_test.mjs` | geen game/world met de provincielaag |
| `bot_bikerace_test.mjs` | simulatie: geen game/world |
| `bourtange_test.mjs` | geen game/world met de provincie |
| `bridge_all_test.mjs` | geen game/world met de provincie |
| `bridge_audit_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `bridge_dek_test.mjs` | geen game/world met de provincie |
| `bridge_posts_test.mjs` | geen game/world (cd desktop && npm run stage) |
| `bridge_support_test.mjs` | geen game/world met de provincie |
| `buildingheights_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `bus_route_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `canopy_base_test.mjs` | geen game/world (cd desktop && npm run stage) |
| `carillon_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `casework_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `collisie_gaten_test.mjs` | geen game/world met de provincie |
| `corridor_test.mjs` | Error: ENOENT: no such file or directory, open 'data/cache/province/province.json.gz' |
| `country_camera_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `country_delivery_test.mjs` | no game/world with the province layer |
| `country_vehicles_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `cutscene_tree_test.mjs` | het werelddeel: game/world ontbreekt (stage eerst) |
| `dienstregeling_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `edge_grens_test.mjs` | echte data: geen game/world met index-provincie.json (niet gemeten) |
| `edge_smoke_test.mjs` | no game/world with the province layer |
| `evenementen_test.mjs` | randcheck: geen game/world |
| `facilities_test.mjs` | no game/world with the province layer |
| `furniture_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `garage_zone_test.mjs` | geen game/world (cd desktop && npm run stage) |
| `geheimen_deur_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `geparkeerd_wereld_test.mjs` | geen game/world |
| `grass_water_paved_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `greenery_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `greenwater_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `hamlet_traffic_test.mjs` | geen game/world |
| `house_water_audit_test.mjs` | geen game/world met de provincie |
| `interieurs_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `keuzewerk_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `kitcover_test.mjs` | echte kits: geen game/world |
| `landfile_test.mjs` | no game/world with the province layer |
| `lanes_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `lanetaper_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `loadworld_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `m20_oever_test.mjs` | geen game/world met de provincie |
| `m30_bolwerk_test.mjs` | geen game/world met de provincie |
| `machinist_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `marinas_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `marktfiets_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `minigames2_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `minigames3_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `minigames_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `missieplek_test.mjs` | werelddeel: geen game/world met de provincie |
| `mode_route_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `movable_paint_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `muggings_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `museum_placement_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `navgraph_test.mjs` | Error: ENOENT: no such file or directory, open 'data/cache/province/province.json.gz' |
| `offroad_scan_test.mjs` | no game/world with the province layer |
| `ommelandplace_test.mjs` | no game/world with the province layer |
| `overlap_test.mjs` | geen game/world met de provincielaag |
| `peerd_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `perron_trein_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `placement_audit_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `plekken_audit_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `procedural_land_test.mjs` | no game/world with the province layer |
| `province_profile_test.mjs` | provincie-extract (zet GDE_VIADUCT_FULL=1 en data/cache/province; die map bestaat alleen in de hoofdmap) |
| `railprofile_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `ramen_audit_test.mjs` | ramen_audit: geen game/world met index.json (--world=<map>) |
| `regattabaan_haven_test.mjs` | geen wereld in game/world |
| `regattaplas_wereld_test.mjs` | geen wereld in game/world |
| `reisaudit_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `road_route_test.mjs` | no game/world with the province road net (scripts/world/build_province.mjs) |
| `road_seams_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `route_bridge_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `route_quality_test.mjs` | geen game/world met het provincienet (scripts/world/build_province.mjs) |
| `safehuisplek_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `shopplaces_test.mjs` | no game/world with the province layer |
| `stad_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `stadsprofielen_test.mjs` | waterhart: geen game/world |
| `station_machine_test.mjs` | echte tegels: geen game/world |
| `storyflow_nieuw_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `streetlife_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `surface_blend_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `surface_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `swim_escape_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `tileplace_test.mjs` | no game/world with the province layer |
| `tilewater_test.mjs` | no game/world with the province layer |
| `tileworld_test.mjs` | Error: ENOENT: no such file or directory, open 'data/cache/province/province.json.gz' |
| `busstop_world_test.mjs` | geen game/world |
| `trafficpath_test.mjs` | geen game/world |
| `train_contact_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `train_ride_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `train_smooth_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `vaar_route_water_test.mjs` | geen game/world met de provincie |
| `vaarnet_houseboat_test.mjs` | no game/world with the province layer |
| `vaarwegklasse_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `verkeer_alloc_test.mjs` | geen game/world |
| `verkeer_wereld_test.mjs` | geen game/world |
| `vliegschool_stand_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `voetgangers_wereld_test.mjs` | geen game/world |
| `water_layers_test.mjs` | the real tiles: no game/world with the province layer |
| `water_rule_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `water_spots_test.mjs` | geen game/world (cd desktop && npm run stage) |
| `water_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `waypoint_klopt_test.mjs` | geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| `werf_wereld_test.mjs` | geen wereld in game/world |
| `wildlife_road_test.mjs` | geen game/world (cd desktop && npm run stage) |
| `world_misplaced_test.mjs` | geen game/world met de provincie |
| `world_tiles_test.mjs` | Error: ENOENT: no such file or directory, open 'data/cache/province/province.json.gz' |
| `world_versie_test.mjs` | geen game/world (cd desktop && npm run stage) |

## Gebakken licht per tegel (#1319)

De wereldbouw kan per tegel een occlusieraster van de grond rond de gebouwen bakken (`game/js/bakedao.js`, BLOB `ao1` in de tegel; 125 x 125 cellen van 8 m, ca. 10 kB in de drukste stadstegel, 67 ms bouwtijd). Het staat achter `GDE_BAKE_AO=1` (de workflow `world-build.yml` zet het aan; lokaal: `GDE_BAKE_AO=1 npm run stage`). Zonder de vlag of met een oude wereld verandert er niets. Het spel (`tileworld.js`) zet de rasters in een toroidaal venster van 4096 m (`aoWindow`) en `terrain3d.js` vermenigvuldigt de grondkleur van terrein, wegen en gras ermee (een texture, geen extra pass). Tegelranden: in de provinciebouw zien tegels hun buren binnen hetzelfde pak van 8 x 8 tegels; over een pakgrens mist de buurschaduw (hooguit 28 m rand).
Controle: `node scripts/bakedao_test.mjs` (bak, venster, bedrading). Meting voor en na: hitchlog en fps met `scripts/perf/` op de meetmachine, met en zonder `?perfoff=bakedao`.

## Visuele sweep

`node scripts/qa/sweep.mjs --seed=<n> [--part=wereld,verhaal,cut] [--wereld=45] [--verhaal=26] [--cut=14] [--slot] [--plan]` maakt met een vaste seed minstens 150 beelden op willekeurige momenten en beoordeelt ze. Met dezelfde seed krijg je hetzelfde plan (`plan.json`); een nieuwe seed geeft nieuwe plekken, tijden en weersoorten.

- **Wereld:** plekken in stad, wijken, dorpen, gehuchten, Ommeland, A7, kust, Eemshaven, Delfzijl en Waddenzee, met een willekeurige tijd van de dag en een willekeurig weer. Per plek een beeld op straat (met HUD) en een hoog beeld.
- **Verhaal:** een willekeurige stap van elke missie M01 t/m M26 via `__story.jump`, twee beelden (HUD, gesprekken, cutscenes die vanzelf starten) en om de andere stap een pauzemenu-paneel.
- **Cutscenes:** een steekproef van de geregisseerde scènes via `cutscene_shots.page.js` (`sample`).
  - `node scripts/qa/cutscene_shots.mjs --only=M01,M02,M03 [--out=<map>]` (#136, #147, #209) bouwt elke scène met de echte cutscene-host op de Grote Markt en maakt een PNG per shot (batches van ~10 scènes: een lange run eindigt soms op het hoofdmenu). Naast `[cs-clip]` (camera in een dak of onder de grond) meldt het nu `[cs-blok]`: bij een still gaan 5x5 kijkstralen de wereld in en komen er minstens drie binnen 1,3 m ergens tegen aan (lantaarnpaal, bord, boom, rug). Het staat per scène als `blok` in `features.json`. De acteurs, props en de camera lopen door dezelfde `cutscript.js` als in het spel, dus een lens die vlak voor een gevel in een acteur wordt getrokken, ziet u hier. Lees de beelden met `scripts/qa/montage.mjs` (contactbladen).
  - `--spot=<x>,<y>,<hoek>` zet de scènes op een plek van jouw keuze in de echte wereld (spelcoördinaten en kijkrichting in rad; standaard de Grote Markt), bijvoorbeeld naast een gebouw dat de camera in de weg zit (#355). De thuisavonden (`M06.0`, `story-eikea`, `story-avond`: `flatScene`) staan sinds #355 ook in de lijst; op straat, zonder de flat om zich heen.
- **Poort:** zwarte of lege beelden, een bijna lege wereld, een consolefout (zoals een ReferenceError per frame) of een scriptfout laten de run falen met exitcode 1 en "POORT GEFAALD" in het logboek.
- **Automatische beoordeling** (`bevindingen.json`, `logboek.md`): zwart, leeg of ongeldig beeld, NaN-geometrie, ontbrekende textures, (bijna) lege wereld, HUD buiten beeld of overlappende HUD-tekst, speler in water of gebouw of zwevend, consolefouten, mislukte sprong. Drijvende of verzonken props en z-fighting vangt dit niet; die vind je met de Read-tool op de beelden.
- Daarna kijkt een mens (of agent) alle beelden door, schrijft per probleem een korte vondst en maakt per unieke vondst een issue met `bug`, één impact- en één kostenlabel en `wacht-beeld` zolang geen mens het beeld zag. Beelden gaan niet naar GitHub; in het issue staan seed, beeldnaam en beschrijving.
- **Speeltest van #74 (`scripts/qa/speeltest74.mjs`):** de handmatige speeltests als scripted run met beelden en metingen: achteruitkijken (Q) in een auto op een Ommeland-weg (kijkrichting van de camera ten opzichte van de auto), een GPS-doel in het Ommeland (route, minimap, kaart, afslagbanner), frametijd-pieken bij het rijden met 30 m/s met zichtafstand normaal, ver en heel ver (`--only=heelver`), en een padelpotje met auto-spel (`--only=padel`). De auto rijdt kinematisch langs de langste weg, zodat de wereld streamt zoals bij een echte rit.
- Eén Electron-instantie per deel, wegwerpprofiel, `--slot` neemt een slot uit `gde-locks`. `ELECTRON_EXE` en `GAME_WORLD` wijzen een Electron en een gestagede wereld aan als de worktree er geen heeft. Het logboek zegt altijd dat niemand de beelden heeft gezien.

- **Overlapdetector (`scripts/qa/overlap.mjs`, #985, docs/OVERLAP-AUDIT-20-11.md):** zet in het echte spel ongeveer 35 HUD-toestanden klaar (te voet, voertuig, doelkaart, tips en toasts tegelijk, politie, minigamebord, taxirit, ondertitels, filmlaag, grote momenten, telefoon, lange teksten, controller-hints) en meet per toestand de zichtbare kinderen van `#hud` en de overlays: paren vlakken die elkaar meer dan 4 px snijden (met dekking en welke boven ligt), vlakken buiten het venster, tekst die door `overflow: hidden` wordt afgekapt (met en zonder `…`), tekst die uit zijn eigen vlak steekt, en HUD die zichtbaar blijft terwijl `#cine` actief is. `node <slot.mjs> run overlap -- node scripts/qa/overlap.mjs --out=<map onder je werkmap> --formaten=1280x720,1920x1080,1024x600 [--only=voet,bord-discgolf] [--prefix=voor|na] [--beeld=fout|alles|geen]`; een beeld met magenta kaders per scène met een bevinding. `--samenvatting=<overlap.json>` drukt de aantallen af. De pure kant staat in `scripts/hud_overlap_test.mjs` (de helpers) en `scripts/overlap_fixes_test.mjs` (een regel per opgeloste klasse).

## Hengelen overal (#412)

- `node scripts/vis_test.mjs`: de soorten en tabellen, het watertype uit de naam en de soort polygoon, het water bij de speler (een nep-kaart), het visboek en zijn opslag, het vak Hengelen en de balans van het geld met een bot die uren hengelt (in de gewone testreeks).
- `node scripts/qa/vissen_shots.mjs --game=<gestagede game-map> --slot [--only=plekken,boot,vissen,boeken,diag]`: in het echte spel in één headless Electron: het water herkennen op acht plekken, hengelen vanaf de kant en vanuit een sloep met de echte toetsen (I en Spatie), screenshots van prompt, HUD, Visboek en het vak Hengelen. `diag` toont de echte waterpolygonen rond de plekken.

## Diepte (z-fighting, #382)

Vlakken die op dezelfde diepte liggen flikkeren of springen door elkaar, vooral borden op bussen en gevels. Drie hulpmiddelen:

- `node scripts/depth_precision.mjs`: hoe klein een diepteverschil mag zijn in de 24-bit dieptebuffer, per afstand en voor andere near/far-waarden (met de projectiematrix van three.js). De uitkomst hangt af van z²/near en niet van far: far dynamisch maken helpt dus niet, een hogere near halveert het alleen.
- `node scripts/zfight_audit.mjs [--vehicles]`: zoekt coplanaire driehoeken met een ander uiterlijk (materiaal, vertexkleur of textuur) in de gebouwen (`--area`, `--module`, `--r`) of in alle voertuigen met de busborden (`--vehicles`). Per bron het aantal paren en de oppervlakte per afstandsklasse (flush < 2 mm, close 2 tot 12 mm, near tot 20 mm). Paren met een verschillende `polygonOffsetUnits` waarvan de voorste het grootste offset heeft, staan als `layered` (opgelost op elke afstand); een offset op het vlak erachter staat als `bleed`. `--debug=N --debugarea=m2` toont de eerste paren met hun normalen. Een volledige run over de stad: ongeveer 8 minuten en 3 GB geheugen (`GDE_PROVINCE_SRC` voor de provincie-extracten buiten de werkboom).
- `node scripts/vehicle_zfight_test.mjs`: de bewaking in de gewone testreeks; 0 paren voor alle voertuigen zonder berijder.
- `node scripts/depth_shots.mjs --voor=<map> --out=<map>`: vergelijkingsbeelden voor en na (busborden, gevelborden en platen op 5, 20 en 60 m, de platen ook op 140 en 300 m) in één Electron met een slot uit `gde-locks`, plus een frametijdmeting met en zonder polygonOffset op de borden. `--voor` is een map met `game/js` van een oudere commit (`git archive <commit> game/js | tar -x -C <map>`).

## Beelden voor de README (`scripts/qa/readme_shots.mjs`)

Maakt de beelden van de galerij in [README.md](../README.md) reproduceerbaar: een kaart van de hele provincie en van de stad, Groningen overdag en bij nacht, een boot bij de zeesluis van Lauwersoog, windturbines bij de Eemshaven, een cutscene uit de opening, een achtervolging, de garage, het scherm Opgeslagen spellen en de wachtkamer van Samen spelen.

```
node scripts/qa/readme_shots.mjs --slot [--out=<map>] [--only=<namen>] [--settle=7000]
node scripts/qa/readme_shots.mjs --optimaliseer [--out=<map>] [--naar=docs/screenshots]
node scripts/qa/readme_shots.mjs --lijst
```

- **Eén Electron, wegwerpprofiel, geen netwerk.** `--slot` neemt een Electron-slot (zie het slotenprotocol in `gde-locks`). `GDE_GAME_DIR` en `ELECTRON_EXE` wijzen een gestagede game en een Electron aan als de worktree er geen heeft; de wereld hoeft niet opnieuw gebouwd te worden (`GDE_PREBUILT_WORLD=<andere-build>/game/world GDE_STAGE_OUT=<map>/game node desktop/build.mjs` stage alleen de JS). De wachtkamer van Samen spelen is een nagebootste staat in het eigen scherm: er gaat niets over het net.
- **Vaste omstandigheden:** voorinstelling Hoog (`gfxprofile.js`), geen dynamische resolutie, een vaste tijd van de dag en helder weer per beeld, camerastanden via de cinematic-camera zonder letterbox, HUD, routelint of baken (de rest van de pagina buiten het canvas wordt tijdelijk verborgen). De pagina legt zich uit op 1920x1080 in een venster van 0,9 keer die grootte (Windows houdt een venster binnen het werkgebied), dus de PNG's zijn 1728x972.
- **Camerastanden zoeken:** `--only=scout --scout=<json>` met `[{ "name", "cam": [x, y, hoogte], "look": [x, y, hoogte], "clock", "hold", "settle", "abs", "boat": [x, y, hoek, soort] }]` maakt van elke stand een beeld (`shots-scout-<name>.png`). Coördinaten zijn die van het wereldframe (`game/world/index-provincie.json`); `abs` neemt de hoogte absoluut (voor water).
- **Optimaliseren:** `--optimaliseer` zet de PNG's (`shots-<naam>.png` in `--out`) met ffmpeg om naar webp van 1600 px breed in `docs/screenshots/`, vanaf kwaliteit 90, zakkend tot een beeld onder de 250 KB blijft (samen onder de 2 MB). Met `--only=<namen>` alleen die beelden.
- Het script kijkt zelf niets na: een mens bekijkt elk beeld (scherp, mooi licht, geen artefacten of kapotte objecten, niets van een echt merk of persoon) en kiest wat in de README komt. Beelden die een agent niet zelf bekeek, horen er niet in.

## Speelchecks per functie en de spelbot met reizen

- `node scripts/qa/feature_smoke.mjs [--only=winkelen,bijbanen,voertuigen,...]` draait korte scripted checks in één Electron (wegwerpprofiel). Naast de oudere checks (kaart, wanted, bus, interieur, ...) zijn er `winkelen` (per winkeltype naar de deur, E, paneel lezen, het eerste item kopen), `bijbanen` (elke bijbaan starten, vier seconden draaien, stoppen; meldt ook bijbanen die op één plek staan of niet starten) en `voertuigen` (elk winkelvoertuig neerzetten, instappen, drie seconden gas). Uitvoer in `features.json` en `shots-*.png`.
- `node scripts/qa/interieur_firstpersoon_shots.mjs [--out=<map>] [--settle=<ms>]` (#833) fotografeert de voertuiginterieurs op hun drie LOD-afstanden (auto 5/20/50/70 m, bus 10/30/60/90 m, met `cabinLodAt`/`busLodAt` per meting) en de eerste-persooncamera te voet en in een auto en bus, inclusief omlaag, opzij en achterom kijken om de binnenhuid te controleren. Het script meet daarnaast draw calls, driehoeken, frametijd (derde tegen eerste persoon) en de bouwtijd per LOD, en schrijft een JSON met de waarden. Uitvoer in `shots-*.png` en `result.json`; de PNG's worden met de hand bekeken.
- `node scripts/qa/interieuren_847_shots.mjs [--out=<map>] [--only=<stap,...>]` (#847) doet hetzelfde voor de rest van de voertuigen: trekker, helikopter, vliegtuig, maaidorser en laadmachine (cabine/cockpit), boten met roef/stuurhut, de gelede bus met achterwagen en bus-wrak, een niet-besuurde trein, wrakken van auto's, en de laadruimtes/kofferbakken met de deur dicht, open en los. Per categorie meet het de LOD-driehoeken, gedeelde geometrie en bouwtijd, en het schrijft `result.json` met "ontbreekt nog" als een unit nog niet in de stage zit.
- `node scripts/bot/run.mjs --reizen` laat de spelbot de reisbeats (T1 tot en met T4) spelen: hij kiest Meerijden en slaat de reisscène over. `--from=<stap> --skip-from` begint een doorlopende run bij die stap en slaat de stap zelf over, zodat de reisstap erna bij jouw plek begint (een sprong van `--mode=missions` slaat reisstappen over). `--max-game=<s>` begrenst de speltijd (standaard 3600 s: bij een sweep over alle stappen op 30000 zetten).
- De spelbot speelt zonder cheats: het vliegtuig van M15 (opstijgen, poorten, landen), de duif van M04 en M24, het stuntvoertuig, het eigen voertuig waar het doel naartoe wijst (`status.target.vehicle`), de winkel (Enter kiest en koopt), de kraakpanelen van M06 (zekeringkast, slotje, kluisslot: de bot leest naald, pinnetje en wijzer uit het paneel) en de taartpanelen. Loopt hij te voet vast, dan probeert hij eerst vier omwegen en daarna de route die het spel zelf toont, voordat de ladder naar een cheat gaat. Sinds de balansmeting (#147): elke stap logt `meter`-cijfers (echte tijd, meters, tijd in cutscenes en gesprekken, doelwissels met de afstand tot het doel, langste stilte, tijdlimiet) en een 'cine'- en 'doel'-gebeurtenis; `node scripts/bot/balans.mjs [--cutscenes] [--intro=<tekst.md>] --out=<md> kop=<runmap> romp=<runmap> staart=<runmap> zuid=<runmap> ontzet=<runmap>` maakt daar de tabellen per akte uit (`docs/verhaal/BALANS-TEMPO.md`); per akte draai je `node scripts/bot/run.mjs --force --part=<kop|romp|staart|zuid|ontzet> [--from=M07|M12|M17|M22] --speed=2 --reizen --max-game=30000`. De bot neemt na een mislukte missie het aanbod 'opnieuw beginnen' (Enter). Te voet zoekt hij zelf een omweg om kraampalen, afvalbakken en andere obstakels: `botlogic.repairPath` controleert elk stuk van de geplande route met de botsing van het spel zelf (`resolveWalker`, dezelfde opties als de speler) en legt een A*-omweg om wat blokkeert (`omweg-plan` in de gebeurtenissen); recht op het doel af loopt hij alleen als daar niets tussen staat (#218). Wat hij niet kan: een vaarroute zonder vaarnet (M17 in Veendam, #343), een colonne op afstand houden (M23) en smaak, geluid en gevoel beoordelen.
- Stand van de doorlopende run (door een bot, snelheid 2, met reizen; drie runs achter elkaar omdat een slot soms uren duurt): M01 t/m M26 en het einde van het Ontzet in 33 cheats, tegenover ongeveer 70 voor de eerste speeltestlus. Per akte: akte 1 (M01-M06) 10, akte 2 (M07-M11 met T1 en T2) 4, akte 3 (M12-M16 met T3) 8, akte 4 (M17-M21 met T4) 6, akte 5 (M22-M26) 5. Zonder cheat: M04, M08, M15 (vliegen), M21 en M25. Wat de bot sinds de eerste lus bij kreeg: een lopende route volgen als de afstand eerst groter wordt, voertuigomwegen, uitstappen uit een brandende auto, een voertuig zoeken tot 250 m voor een lange reis te voet, geen auto met bestuurder nemen (dat gaf diefstal, politie en arrestaties), zacht remmen met eieren, de winkelwijzer van het verhaal volgen, rechtstreeks naar de stuntrekwisieten, en na drie mislukte pogingen een gelogde cheat. Wat nog cheats kost: M05 (de winkel), M06 (reis naar huis en de nachtstart), M01 (de stunt zelf), M09 (eieren die breken), M13 (33 km), M16 (kroegentocht in 100 s) en M20 (beleg).
- Een achtervolging (#354, M26): de bot ontwijkt fietsers, voetgangers en verkeer in de rijstrook (`botlogic.avoidance`), remt voor bochten in de route (`curveCap`: een haakse bocht kost snelheid, de rest van de rechte weg niet) en rijdt in een chase tot 36 m/s binnen 150 m van het doel (daarvoor 26: 36 m/s door een dorp eindigde in een brandende auto). Een route die meer dan 35 m van de bot begint wordt niet gevolgd (`route-start-ver` in de gebeurtenissen): de planner zoekt de start op de dichtstbijzijnde weg waar een auto op mag, en in een straat die voor auto's gesloten is (de Gelkingestraat, waar de M26-jacht begint) is dat een andere weg ver weg; de GPS-lijn van het spel neemt het dan over. `achtervolging` in `events.jsonl` logt elke seconde plek, hoek, snelheid, afstand tot de limo, het richtpunt, hindernissen en de bochtsnelheid. Meten: `node scripts/bot/run.mjs --mode=missions --only=M26 --skip-stages=M26:4` (de eerste vier stages met de objective-cheat; per missie `--skip-stages=M26:5,M24:2`) en `--watch=45 --shots=300` om cutscenes te kijken in plaats van over te slaan.
- Ronde s7 (#354, #312; door een bot gespeeld, snelheid 3, build van deze branch met de wereld van de r53-build): **de M26-jacht wordt gehaald.** Vijf volledige M26-runs zonder `--skip-stages` (seeds 1, 2 en 3, ook na de latere wijzigingen aan het rijgedrag) en een met alleen de kraam-hold overgeslagen: alle KLAAR zonder cheat (145 tot 310 s speltijd). De jacht eindigt in het spel zelf na ~20 s, zodra de duivenzwerm de limo stopt (de bot is dan binnen 260 m); de bot rijdt de Gelkingestraat uit en blijft in de buurt. `--skip-stages=M26:4` slaat het instappen over en laat de bot te voet achter de limo aan lopen: voor een test van de chase zelf `--skip-stages=M26:1`. Gefixt onderweg: de `hold`-stage (kraam tegen vuurwerk) kostte 135 s in plaats van 30 s (hij liep door tot 3,5 m en de zijstap haalde hem uit de ring van 9 m); `status.blocking.dialog` kiest het paneel met antwoorden (een leeg timing-paneel van een eerdere stage verborg de jurykeuze bij een overgeslagen stage).
- #312, stand per vaardigheid na een sweep van acht missies los (`--only=M01,M05,M10,M11,M14,M17,M22,M23 --per-step=600`, elke missie na drie mislukte pogingen een `win`-cheat): M22 zonder cheat; M10 wisselend (de ene run 3x gezonken of verbrand, de andere zonder cheat); M01, M05, M11, M14, M17 en M23 nog niet zonder cheat. Gebouwd: `val-spoor` (de laatste ~15 s van positie, snelheid, hoek en voertuiggezondheid) bij elke mislukte missie; `waterAhead` (een waaier punten voor de auto als hindernis voor `avoidance`: de bot stuurt van een gracht weg en remt af); `convoyPace` voor de colonne van M23 (de leider rijdt 8 m/s en wacht op de laatste vriend; na 20 s rijdt hij naar hem terug: log `colonne` en `colonne-terug`; de vrienden blijven in de run toch hangen op >150 m, M23 blijft open); zijstappen ook bij het lopen naar een voertuig (`footUnstick`, M14: tussen auto's en een bus); een berth op de oever voor een doel op het water (`berthFor`, log `steiger`); Shift vast in een fietsrace; M01: de stuntscore en het stuntdoel in de status (`mission.stunt`, `mission.stuntSpec`), een A*-omweg om de vijver ten noorden van de Grote Markt (log `stunt-detour`) en driften als puntenbron (log `drift`, `drift-klem`).
- **Spelbug, niet door de bot opgelost:** `startStunt` (stuntavond.js) plaatst op de Grote Markt geen enkel rekwisiet (gemeten: 0 van ~30 parasols, kliko's en reclameborden, `scripts/bot/run.mjs --page=<meting>`): `open(x, y)` eist `!map.buildingsNear(x, y, 0.8).length`, en `buildingsNear` geeft per kaartcel 9 tot 25 gebouwen terug, ook op het open plein. De punten van M01 komen daardoor alleen uit driften, rakelings langs voetgangers en duivenzwermen. De bot haalt zo in de beste poging 1430 van 1500 punten in de 240 s (28 slides op de open zuidoostkant van het plein); de meeste pogingen komen niet boven de 100 tot 700 (voetgangers kosten 250 punten en de reeks, de auto raakt beschadigd), dus M01 blijft een cheat kosten.
- Meten in het echte spel zonder de bot: `node scripts/bot/run.mjs --page=<bestand> --out=<map>` voert een eigen paginascript uit in plaats van `bot.page.js` (het krijgt `window.__bot`, `world` via `__bot.world`); geef het resultaat terug met `return JSON.stringify({result: 'KLAAR', ...})`, het komt in `result.json`. Gebruikt voor de waterkaart rond de Grote Markt en de stuntrekwisieten.
- Zijmissie "Aan de deur: het label" (#408, `keuzewerk.js`, `energielabel`): `node scripts/bot/run.mjs --page=scripts/bot/energielabel.page.js --out=<map>` laat de bot de baan spelen: naar de Archipelflat (een test-setup, gelogd als `setup`), E, en elke vraag uit het paneel lezen (`status.blocking.dialog`), het praatje opzoeken in `keuzewerk.js` en het antwoord drukken dat de truc ontmaskert; drie rondes van drie vragen, foutloos, en het loon van een foutloze ronde (`keuzePay`) moet binnen zijn. Het resultaat staat in `result.json` (`rondes`, `goed`, `geld`, `verwacht`). Zonder de weg naar de deur: `feature_smoke.mjs --only=zijmissies --jobs=energielabel` start de baan en antwoordt 1, 2, 3 rond.
- De proefspeler (`scripts/bot/proef.mjs`, `--mens`): de bot speelt een missie als een mens (reactietijd, ruis, geen cheats, vaste pogingen), schrijft per missie een bundel met beelden en een reviewbrief voor een vision-agent, en geeft een faalratio over seeds. Zie [PROEFSPELER.md](PROEFSPELER.md). Met detectoren (DOM, beeld, console, frametijd, leestempo, wereldcontext, bereikbaarheid, eerlijkheid), een variatiematrix (`--matrix`), een blind protocol en triage tot issue-voorstellen; tests `proef_detect_test.mjs` en `proef_triage_test.mjs`.
- Zijmissies van #26 (`feature_smoke.mjs --only=zijmissies` en `--only=ritten26`): per missie de route vanaf de Grote Markt (alleen waar de stadsgraaf reikt; Hoogkerk, het Busmuseum en het Hogeland zijn buiten de geladen tegels), naar de plek, E, en spelen. De negen keuze-missies worden door een script tot het loon gespeeld (antwoord 1, 2, 3 rond: elke ronde betaalt, elke keer een beeld van paneel en uitslag); de ritten en de rave starten, de ritten krijgen het voertuig op elk doel gezet (`ritten26`: het staat daar stil en de regel telt het loon). Wat niet wordt gespeeld: het rijden zelf (besturing, verkeer) en of het leuk is.
- Een run die niet start ('Failed to fetch dynamically imported module', `[smoke] ready:false` of een beeld met alleen 'Not found'): meestal wijst `GDE_GAME_DIR` niet naar een map met `index.html` ('Not found'; schrijf scripts met zulke paden niet via een Bash-heredoc, de dubbele backslashes worden samengevouwen, maar met de Write-tool). Op een zwaar belaste machine (21 oktober 2026: 8 tot 900 MB vrij geheugen, twaalf Electron-processen) kan het spel er ook langer over doen dan de 90 s die het harnas wacht op `window.__debug`: `GDE_SMOKE_WAIT_S=420` laat het langer wachten en `run.mjs` probeert het één keer opnieuw.
- Een tweede build voor een run naast een draaiende: `GDE_STAGE_OUT=<map>/game node desktop/build.mjs` en dan `GDE_GAME_DIR=<map>\game` (met backslashes op Windows) bij de run. Zo hoeft een herbouw geen lopende Electron te slopen. De build weigert sinds #593 een `GDE_STAGE_OUT` dat niet onder `desktop/build`, in `web-dist`, in de tijdelijke map of in een map met de naam `game` ligt, en nooit de repo, de bron of een gebruikersmap; de gedownloade three.js en fonts moeten kloppen met de sha256-lock `desktop/vendor-cache.lock.json` (bewust bijwerken met `GDE_UPDATE_VENDOR_LOCK=1 node desktop/build.mjs`), en een externe load-time-URL in de stage laat de build falen.
- Het titelmenu opent pas als de poort open is en negeert toetsen daarvoor; `--perf-script` drukt daarom Enter tot het menu weg is (op een drukke machine speelde het spel anders onder een blijvend menu).
- `node scripts/bus_audit.mjs [--sim] [--lijnen=N] [--lijn=<ref>] [--verbose] [--strikt]` (#322, zware fase): elke echte buslijn (`game/world/provincie-bus.json`, 252 lijnen) tegen de stadskaart. Statisch: de weg onder de lijn is geen voet- of fietspad, niet gesloten voor bussen (acc), geen woonerf of pad en breed genoeg. Met `--sim` rijdt de bus-AI van `vehicle.js` elke lijn (de stukken op de stadskaart) en telt de beelden waarop de bus op een weg staat waar hij niet hoort (`busMagWeg`); dat is een fout (exitcode 1). Ritten die niet aankomen en omwegen over het busnet worden gemeld maar tellen niet mee. `GDE_BUS_VEHICLE=<bestand in game/js>` zet een oude `vehicle.js` ernaast om een vorige stand te meten; `WORLD_SRC=tiles` rijdt over de tegelwereld.
- `node scripts/qa/ontvoering_beeld.mjs [--game-dir=<gestagede game/>] [--slot]` (#333, #330, #322): in één Electron: de schaapontvoering in zeven beelden, het aantal koeien, schapen en ganzen op groene plekken in de stad overdag, en het aantal bussen op het Wilgenpad, de Oude Kijk in 't Jatstraat en de Oude Boteringestraat; de tellingen staan in `result.json`.

**40-uurtest in blokken (#1392).** `node scripts/bot/doorloop_plan.mjs` knipt het verhaal in 57 blokken; `node scripts/bot/doorloop_schema.mjs --basis=<map> --toon|--volgende|--rapport` maakt er een run-schema van met een uitvoermap per blok, een oordeel uit `result.json` en `run.log` (een NaN-waarschuwing blokkeert het blok), het commando van het eerstvolgende blok (een geblokkeerd blok eerst, zodat een doorloop na een stop precies verder gaat) en de tekst voor de comment op de mijlpaalissue, met wat niet gezien is. Getest met `scripts/doorloop_schema_test.mjs`; geen blok is nog echt gedraaid (Electron).

## Benchmark in Electron (#159)

`node scripts/qa/benchmark_run.mjs [--modus=kaart|annuleer|vergelijk] [--out=<map>]` (één Electron, slot, wegwerpprofiel, `GDE_MENU_TEST=1`): start de benchmark vanaf het titelscherm met hetzelfde event als de knop (`gde-benchmark`, de route van de speler: `BENCH_ROUTE`) en legt de resultaatkaart vast. `kaart`: een volledige run, screenshot en tekst; `annuleer`: na 20 s Escape, de overlay hoort weg te zijn en er hoort geen kaart te komen; `vergelijk`: een run, dan 'Nog een keer', de tweede kaart noemt de vorige. **Gebruik `--benchmark` niet voor de speler-route:** die vlag draait de lange trailerroute (`vol`) en sluit het spel daarna. `scripts/qa/benchmark_card.page.js` toont de kaart met verzonnen frametijden (geen meting). De fps in een run op een druk bezette machine zeggen niets over de computer.

## Meekijken met een testrun (GDE_TEST_VISIBLE)

De testlanceerders (spelbot, `--story-test`, `--clip`, testbank) starten het venster met `show: false` en wachten op `ready-to-show`. Met `--in-process-gpu` (verplicht op deze pc) komt die gebeurtenis soms nooit: de pagina is klaar en `capturePage` geeft een goed beeld, maar het venster zelf wordt niet getoond (vastgesteld: na 60 s nog steeds onzichtbaar). Een venster dat wel getoond wordt maar achter een ander staat, geminimaliseerd is of op een tweede scherm, wordt bovendien niet doorgetekend (achtergrond-throttling, afdekkingsdetectie). Wie meekijkt ziet dan niets of wit.

Zet `GDE_TEST_VISIBLE=1` in de omgeving vóór je een lanceerder start (alle lanceerders geven de omgeving door): het venster wordt direct getoond, linksboven (0,0), windowed 1280x720 (CSS-px), bovenop andere vensters, zonder throttling; een minimaliseeractie wordt na 0,3 s teruggezet. Een eigen `--window-size`, `--clip` of `--trailer` houdt zijn maat. Het werkt alleen met het debugharnas (ongepackaged of `GDE_DEV=1`); een spelersbuild negeert de variabele. Code: `desktop/testvisible.cjs`, test: `node scripts/testvisible_test.mjs`. Fps-metingen horen er niet mee (een venster bovenop kost niets, maar het laat de speler-GPU-route niet zien).

## Brug-QA (#235, #9, #154)

Beeld voor beeld vanaf een vaste camera; zonder de cinematic-camera van het spel, want die tilt zichzelf over gebouwen en duwt zich van muren en staat dus niet stil. Eén Electron-slot, wegwerpprofiel, `GDE_GAME_DIR` naar een gestagede map met de provinciewereld.

- `node scripts/qa/brug_beeld.mjs --game-dir=<map> --lijst=<json [{naam,x,y}]>`: per brug drie beelden per stand (a, b = 4 cm verschoven, c = a) schuin langs het water, op het dek en eronder, en bij een beweegbare brug een reeks tijdens het openen en sluiten met een toestandslog (`rep.log`). `--plekken=<json>` maakt een luchtbeeld en een straatbeeld van losse plekken (water, gebouwen, hekken). `--alleen-lijst` toont de beweegbare bruggen van de geladen kaart.
- `node scripts/qa/brug_beeld_analyse.mjs <map>`: telt per stand de pixels in vlakke delen die a-b meer verschillen dan a-c (ruis van water en verkeer) en schrijft heatmaps naar `heat/`. Het is een hulpmiddel: dichtbij geeft textuur en bewegende mensen veel ruis, dus kijk de beelden zelf door.
- `node scripts/qa/brug_beeld.mjs --modus=boot --lijst=<json { open: [{naam,x,y,boot}], bots: [{naam,x,y}] }>`: een binnenvaartschip vaart op een beweegbare brug aan (opent op tijd, onderdoor, weer dicht) of vaart tegen een vaste brug (aanvaring, terugduwen, dekschade).
- `node scripts/qa/png_crop.mjs <png> <x> <y> <b> <h> [schaal]` vergroot een stuk van een beeld; `node scripts/qa/montage.mjs <map> --filter=<tekst>` maakt een contactblad.
- `node scripts/qa/brug_probe.mjs` leest het dek zonder Electron (hoogtestappen, dekverschil per brug); `scripts/qa/brug_qa.mjs` is de oudere, enkelvoudige versie.
- `node scripts/qa/sluizen_run.mjs --game-dir=<map> --only=lauwersoog-heen` (#236, #299) laat een sloep door de Robbengatsluis varen en meet daarna de hoogte van alle watermeshes (het meer op -1,0, de rest op -2,3, het kolkwater) en de lift van de boot; `node scripts/bot/run.mjs --mode=bruggen --slot` rijdt een auto over 12 bruggen (stad en provincie) en meldt hoogtesprongen (#300).
- Zonder Electron: `scripts/elevation_stream_test.mjs` (het hoogtemodel van streamende tegels), `scripts/province_profile_test.mjs` (profielen, bruggen over vaarwegen, geen zinkende wegen), `scripts/vaarnet_province_test.mjs` (de binnenvaartroute naar de vier zeeën, met de echte wereld), `scripts/bridge_auto_test.mjs` (brug wacht op een leeg dek, #302).

## Meetronde voor meldingen van testers (#321, #326, #328, #329)

`node scripts/qa/tester_bugs.mjs --check=intro|audio|caption|lock [--out=<map>] [--max=<s>] [--opts='{"missions":"M01,M02"}']` draait één Electron (slot uit `gde-locks`, wegwerpprofiel, BelowNormal) en laat een page-script van `scripts/qa/tester_<check>.page.js` het hoofdmenu zelf bedienen: het kiest Nieuw spel, meet en geeft één JSON terug (`result.json`), met beelden `shots-*.png`. `GDE_GAME_DIR=<map>game` (met backslashes) en `ELECTRON_EXE=<pad>` als de worktree geen eigen build heeft; een eigen build zonder wereldbouw: `GDE_PREBUILT_WORLD=<map met index.json> GDE_STAGE_OUT=<map>game node desktop/build.mjs`.

**De echte openingsfilm** (#1480, #1470): `node scripts/qa/openingfilm_echt.mjs [--out=<map>] [--skip-na=<s>] [--game-dir=<stage>]` kiest Nieuw spel uit het hoofdmenu zoals een speler (geen `--autoplay` of storytest: die zetten de film uit, devflags.js) en speelt de hele film in echte tijd. Het oordeel (`scripts/lib/openingfilm_oordeel.mjs`, getest in `openingfilm_oordeel_test`) staat in `oordeel.txt`: de film begint zonder terugval, alle shots in volgorde, elke gesproken regel als ondertitel, geen zwart buiten het bedoelde zwarte shot, geen wereld of HUD voor de film, na afloop speelbaar (HUD, M00 af, W verplaatst de speler), geen NaN; exitcode 1 bij een fout. `--oordeel=<events.jsonl>` beoordeelt een eerdere run opnieuw. Ook: `cutscene_echt.mjs --openingfilm`, `bot/run.mjs --openingfilm` en `desktop --story-test --url-flags=openingfilm` (de storytest controleert dan dat de film start).

- **intro:** de camera van Nieuw spel tot het eind van de opening, elk frame: plek, kijkrichting, camera onder een dak (in een gebouw), draai per frame zonder geplande cut (een flip) en welke cinematic en ondertitel loopt. `frames.json` is `[t, x, y, h, dx, dy, dz, fov, dak, cine, override, cut, cinematic, ondertitel]` per frame.
- **audio:** per ondertitelregel van de opening en van de introductie en afloop van M01 t/m M03 (via `playStoryIntro`/`playStoryOutro`): start de opname, wordt hij afgekapt of geweigerd, en klopt dat met `textOnly` in `game/storydata/script.json`.
- **caption:** de eerste-bezoek-cinematic bij grote gebouwen (Forum, Martinitoren, Museum, Euroborg, station, kerken): cameraplek ten opzichte van het gebouw, welke tekst waar in beeld staat en de plaatskaart erna.
- **lock:** wat `Input.tryLock` doet in een echt Electron-venster (vergrendeld, terugval naar de vrije cursor, reden van een geweigerde aanvraag).
- **pad** (#151): een nep-controller (`navigator.getGamepads`) tegen het echte spel: kiest Nieuw spel met A, slaat de opening over met A ingedrukt, en meldt per stap de situatie (`data-pad-ctx`), de stickas en de toetsen die het pad vasthoudt, of de speler beweegt, en wat Start, B, Terug en Y doen. Zo bleek in 0.38.1 dat het pad in het spel stil was (een `ReferenceError` in `gamepad.js` elk beeld; de console staat in `run.log`). Zonder Electron dekt `scripts/gamepad_live_test.mjs` dezelfde paden.
- **padscreens** (#151): elk scherm met alleen D-pad, A en B: de titelschermen (Samen spelen, Opgeslagen spellen, nieuws, instellingen, over), elke sectie en elk subtabblad van het pauzemenu (ook de garage en Samen spelen) en het schermtoetsenbord. Per scherm: hoeveel zichtbare knoppen en velden er zijn, welke nooit focus kregen (`onbereikbaar`) en hoeveel keer B nodig is om weg te komen. Kost 6 tot 10 minuten (`--max=700`).
- **achtervolging** (#117): speelt M02.intro (de trekker rijdt weg, de politie komt met sirene aan en remt) in echte tijd met de audiotap (`audiotap.js`, `--audio-graph`): het niveau per seconde voor de gedempte uitgang, de geluiden die de scène in de wereldwachtrij zet (siren_pass, car_pass, tyre_screech) en elke buffer die start, met tijd sinds het begin van de scène. `--opts='{"missions":"M02,M09"}'` kiest andere scènes. Het gemeten niveau is de hele mix (muziek en ambiance horen er ook in): kijk naar het verschil met `basisRms`, niet naar de absolute waarde.
- **cutnabij** (#136, #147): speelt de intro en afloop van de gekozen missies (`--opts='{"missions":"M01,M02,M03"}'`) in echte tijd en meet elk frame hoe dicht de echte camera (na de camera-guard van `scene3d.js` en de blend) bij een figuur staat (camera lager dan 2,4 m). Een stuk waarin de camera dichter dan `min` (standaard 0,9 m) komt staat met tijd, afstand en figuur in `result.json`. `cutscene_shots` zet elke still als harde cut en ziet dit dus niet; de twee meten verschillende dingen.
- **kort** (#352): speelt in echte tijd de scènes die een korte of generieke regie krijgen (`quickScene`): de solo-rit van M21 (`--opts='{"cases":"m21"}'`), de herhaalde vraag van een missie (`short` intro) en de ene regel van een replay (`short` outro) voor `--opts='{"missions":"M05,M09"}'`, en het paar op het dek van een sloep (intro, outro en herhaalde vraag van M17). Per geval: of de scène begon, de duur en de kleinste afstand tussen de echte camera en een figuur; beelden `shots-<geval>-t<s>.png`.
- **audio** meet daarnaast per tekstregel (zonder opname) of het gemurmel speelt (`metMurmel`, `zonderMurmel`): driehoekstonen van 100 tot 300 Hz onder de ondertitel (`playTextMumble`, #326).

`node scripts/opnamelijst.mjs` schrijft `docs/verhaal/OPNAMELIJST.md` (niet in git; het bestand is gegenereerd): elke verhaalregel zonder opname (de ondertitel is dan de terugval, het spel speelt niets). `--check` faalt als de lijst achterloopt op `script.json`.

## Vaarroute-QA (#343, #184, #233)

Komt een romp door de route van het vaarnet? Twee kanten, de eerste zonder Electron:

- `node scripts/hull_route_audit.mjs [x0 y0 x1 y1] [--kind=sloep] [--half=40] [--kaart] [--max=0]`: de route van `game/vaarnet.json` (standaard van de binnenstad naar het zeewater bij Lauwersoog) gemeten met wat het spel zelf weet: een rooster van 2,5 m in een strook van `--half` m aan weerszijden van de lijn, open waar `waterClearance` (de oeverafstand die de romp tegenhoudt) minstens 1,5 m is. Van het begin af wordt het open water uitgebreid; stokt het, dan staat de plek in de uitvoer (`--kaart` tekent haar: . open, o bereikt, # dicht, * de route) en wordt ze overbrugd om verder te zoeken. Voor de wijziging van #343 gaf dit in een strook van 40 m 14 plekken en in een van 120 m 17 (een stuk van 160 m in de havenmond van Lauwersoog); erna 5 en 4, alle in de dijken bij Lauwersoog (#349): het raster zette daar twee dijken tot vaarwater, zodat de route dwars door de havendijk van het Lauwersmeer naar het havenwater liep. Nu zijn die dijken `dammen` in de fixes, de route naar het zeewater (het knooppunt 'Waddenzee bij Lauwersoog' van het vaarnet, de tong voorbij de Robbengatsluis) loopt door de sluis en geeft bij `--half=120` 0 plekken (bij `--half=40` 1: de punt van een landtong in het Lauwersmeer bij -25967,-19300, 30 m). Heeft `game/world` met de provinciewereld nodig; zonder dat SKIP.
- `node scripts/hull_route_audit.mjs --half=120 --profiel=<van>-<tot>` (#349): drukt de vrije ruimte langs de lijn zelf af, per 4 m tussen twee afstanden van het begin, met de plek; zo zie je in één keer waar een stuk land of een engte zit. Land waar het raster van het vaarnet (`closeGaps`) ten onrechte water van maakt, een dijk met een weg en geen sluis of brug, staat als `dammen` in `game/vaarnet_fixes.json` ([x, y, straal, naam]); de generator laat daar niets dichtgaan (de dijken bij Lauwersoog tussen havenwater, kolk en meer). Na een wijziging: `node scripts/world/vaarnet.mjs --fixes` en `node scripts/world/vaarnet_graph.mjs --write` op dezelfde, nieuwste `game/world` (met `data/cache`).
- `node scripts/qa/vaar_run.mjs --game-dir=<gestagede game-map> [--wait=40] [--leg=30]`: de sloep wordt per ~2,5 km op de route gezet en vaart 8 routepunten verder, nu langs de route zelf (het verste punt tot 45 m vooruit waar de koers vrij water houdt, gestuurd met de stuurinvoer, anderhalve seconde achteruit als hij twee seconden blijft hangen) in plaats van in een rechte lijn over de wal. `--wait` is de tijd die een ver punt krijgt om zijn tegels te laden (de speler stapt uit de boot en `registerShots` zet de tegels rond het punt vast: de boot hield de tegels bij het vorige punt vast en zo bleven ver weg liggende punten 'niet nat'). Een koers over zee met land binnen 600 m (de dijk bij Lauwersoog) telt niet. Het spel draait op deze machine op ongeveer 25% van de tijd; zet `--leg` op 30 of meer. Een Electron-slot, wegwerpprofiel; `GDE_DESKTOP` en `ELECTRON_EXE` als de map geen `node_modules` heeft.
- Het vaarnet maak je met `node scripts/world/vaarnet.mjs --fixes` (de gaten, de zee en de verbindingen) en dan `node scripts/world/vaarnet_graph.mjs --write` (`--spelwater`: alleen water waar het spel water heeft, voor een audit); allebei op dezelfde, nieuwste `game/world`, anders wijkt `vaarnet_province_test` af.

## Stadsplekken en straatregels (#323 t/m #335)

- `node scripts/qa/sprongpoort.mjs [--places=Delfzijl,Uithuizen,...] [--after=0,5,15,30] [--shots] [--out=<map>]` (#1354, S9): één Electron (slot, wegwerpprofiel in `<out>/prof`) springt naar acht plaatsen met het gewone sprong-laadscherm en leest `readyCounts` op het moment dat het scherm weggaat en daarna: `near` (grond, wegen en gebouwen binnen 150 m), data, geometrie, gpu, lod, bevolking, plus de piek tijdens het scherm. Exit 1 als de buurt na het scherm ergens nog open is. `ELECTRON_EXE` als de worktree geen Electron heeft.
- `node scripts/qa/stadbugs.mjs --spots=<json> [--out=<map>] [--game-dir=<gestaged game-map>]`: één Electron (slot, wegwerpprofiel, BelowNormal) maakt per plek beelden op vaste camerastanden (`views`: `{ n, p: [x, y, hoogte boven de grond], l: [x, y, hoogte] }`, spelcoördinaten) en voert een `eval` uit in de pagina (een async functie `(w, map, imp, sleep, go, shot) => json`: bijvoorbeeld alle heginstanties van de scene tegen de wegen, of een lijst van alles wat bij een brug in de scene staat). De pagina-helft is `scripts/qa/stadbugs.page.js`.
- `node scripts/world/tegelprobe.mjs <x> <y> [--r=60] [--kind=roads,furniture,trees,water,buildings,rails,green,canopies,passages] [--naam=tekst]` leest de tegels rond een plek zonder Electron: wat de tegelbouw daar heeft.
- `node scripts/world/hedge_audit.mjs [--r=90] [--spots=Prinsentuin,Martinikerkhof,...]` (#324): de echte `generateCell` van `grass.js` rond een plek, elke heginstantie tegen de wegen binnen 30 m (rijbaan, fiets- en voetpad, ook bruggen); een heg binnen de halve breedte van een weg is een fout. `hedge_tile_audit.mjs` doet hetzelfde voor gemapte OSM-heggen (de stad heeft er geen). Zonder `game/world` SKIP.
- `node scripts/world/tegel_afstand_audit.mjs [--world=<map>] [--max-bomen=0] [--verbose]` (#324): leest alle tegels van een gebouwde wereld (`index.json` en `index-provincie.json`, `scripts/lib/tegelrijen.mjs`) en meet elke boom en elk punt van een gemapte heg tegen de rijbanen op maaiveld. Een boom op een rijbaan is een fout (0 na `scripts/world/tegel_schoon.mjs`, de pack-bouw die bomen naast de weg zet: 979 van 982.797 stonden erop); heggen over een weg zijn informatie (het spel zet er geen heginstanties op, `streetfurniture.js pieceOnWayOrWater`). `hedge_audit.mjs --stad` loopt alle groenvlakken van de stad af (217.639 cellen, 31.701 heginstanties: 0 op een rijbaan, 43 onder het dek van een brug tellen niet). `scripts/tegel_schoon_test.mjs` (kleine kaart en, met een wereld, alle tegels) en `scripts/tileworld_pinned_test.mjs` (#314: de gepinde set bouwt het perceel- en heggenraster zoals `addTile`) horen erbij.
- `node scripts/world/gaten_gebouwen_audit.mjs [--max=0]` (#362, #5): elk stuk water dat het vaarnet toevoegt (`links`, `gaten`, `verbindingen`, `sluisgaten`, `zee` van `game/vaarnet_fixes.json`) tegen het grondvlak van alle gebouwen van alle tegels (`scripts/lib/huizenindex.mjs`, woonboten tellen niet): 0 overlappen, anders exit 1. Sinds #362 vult `closeGaps` geen cel onder een gebouw in, delen `clusterGaps` en `autoLinks` een rechthoek die er toch een raakt in stukken, en loopt de zeeverbinding (`zeeVerbinding`) om een dorp heen (voorheen 416 van 1.435 stukken, de regattabaan lag in een woonblok). Na elke wereldbouw met andere gebouwen: `node scripts/world/vaarnet.mjs --fixes` (duurt 10 tot 15 minuten) en daarna `node scripts/world/vaarnet_graph.mjs --write`. `scripts/vaarnet_huizen_test.mjs` toetst dezelfde logica op een klein raster, zonder wereld. `province_shots.mjs --ronde=3` (#5, `GAME_WORLD=<map>` voor de wereld van een andere build) maakt de kust-, knooppunt- en havenbeelden.
- `node scripts/regattaplas_test.mjs`, `scripts/regattaplas_wereld_test.mjs` (#399): de zeilwedstrijd op de Hoornse Plas (`regattaplas.js`). Puur: vijfhoek, afstand tussen de tonnen, richttijd (5 tot 10 minuten), beloning (oplopend, niet meer dan evenredig met de lengte tegenover de stad), `kiesPlek`, een hele wedstrijd met de regels van het spel en de bots. Op de tegels: het meer is groter dan 50 ha, 250 m open water rond het midden, 100 m rond elke ton en 60 m langs elke zijde, geen gebouw binnen 40 m van de baan (SKIP zonder wereld). Beelden: `node scripts/ui_shots.mjs --scenes=scripts/ui/regattaplas_scenes.js --sizes=1920x1080` (de scene zet de boot langs de tonnen).
- `node scripts/werf_test.mjs`, `scripts/werflive_test.mjs`, `scripts/werf_wereld_test.mjs`, `scripts/zeeschepen_test.mjs` (#398): Scheepswerf De Kielhaal bij Zoutkamp en de zeeschepen. `werf_test` de tijdlijn van het schip (wachten, glijden, tippen, plons, uitwiegen), de golf over de kade en wat die met iemand doet (alleen landinwaarts, nooit het water in) en de drie lanceringen in de agenda; `werflive_test` de hele lancering met een nepwereld (aankondiging, sirene, speler te voet en in een auto, auto, voetganger, boten in de basin, het schip dat daarna een echt schip wordt met een vaarnet-route, te laat, speler weg, pauze, gebouw in de weg); `werf_wereld_test` op de echte tegels (water voor de kade, geen gebouw op de helling of onder het schip, route naar de Waddenzee over het vaarnet; SKIP zonder wereld); `zeeschepen_test` de modellen (NaN-vrij, laag-poly, gedeelde geometrie) en het beheer op de zee. `node scripts/ui_shots.mjs --scenes=scripts/ui/werf_scenes.js --only=helling,lancering,golf,vertrek,modellen,zee --sizes=1920x1080` maakt de beelden (één Electron met slot en wegwerpprofiel; de scene zet de dag vast met een setter op `world.calendar.day`, en bevriest de tijdlijn op een tijdstip door `world.werf.u` steeds terug te zetten).
- `node scripts/ui_shots.mjs --scenes=scripts/ui/tegels_scenes.js --sizes=1280x720,1920x1080` (#351): meet in het pauzemenu-overzicht of een tegelwaarde ('net begonnen', een groot bedrag) over de rand of de buurtegel loopt.
- `node scripts/qa/cutaudio_live.mjs [--only=M01] [--max=12]` (#117): elke gestuurde scène met rijdende voertuigen draait in echte tijd door de cutscene-host in één Electron met de audiotap; per scène staat in `cutaudio.json` wat er in de geluidsrij kwam, hoeveel bronnen er in de geluidsgraaf startten en RMS en piek tegenover de stilte ervoor. Het meet dat er geluid komt, niet hoe het klinkt.
- `scripts/lib/stadtegels.mjs` (`laadStadTegels`) geeft de stad als TileWorld uit een gebouwde wereld (`game/world` of `GAME_WORLD`), in seconden in plaats van de OSM-bouw van 7 minuten van `loadworld.mjs`. Tests die erop draaien sluiten met SKIP af zonder wereld: `garage_zone_test` (garage-ingangen vrij van bomen, geparkeerde auto's en props), `wildlife_road_test` (geen grondbeest op een rijbaan of kruispunt, de echte `wildlife.js` bij de 12 drukste kruispunten), `canopy_base_test` (perronkappen op de hoogte van het spoor), `kermis_solid_test` (kraampjes en reuzenrad zijn alleen vast als de kermis er staat).

## Veiligheid

- De Electron-stappen gebruiken een wegwerpprofiel (`GDE_TEST_PROFILE=gde-testall-<pid>-<stap>` in de tijdelijke map) en schrijven nooit naar `gde-save-v1`, `gde-settings` of `gde-prestaties-v1`. De profielen worden na afloop verwijderd.
- Het commando raakt poort 9000 en de geïnstalleerde app niet aan.
- Er draait één Electron tegelijk. Draait er al een (bijvoorbeeld omdat de eigenaar speelt), dan start de fase niet en staan alle Electron-items als niet gedraaid in het rapport. Sinds #593 herkent de controle ook de geïnstalleerde app (`GDE Groningen`/`GDE Groningen.exe`, niet alleen `electron`), ongeacht of de lockmap `gde-locks` al bestaat. `--force` slaat die controle over; gebruik dat alleen op een machine waar niemand speelt.
- Bij een tijdslimiet wordt de hele processtructuur afgesloten.
- `--issues` is een droge run: de concepten komen in `issues-concept.md`. Pas met `--create` worden issues aangemaakt, via `gh` (labels die niet bestaan worden weggelaten).

## Het rapport

Standaard in `%TEMP%/gde-testall` (buiten de repo); met `--rapport=<map>` elders. Per run een map `<tijdstempel>/` met:

- `fase-<naam>.json` en `fase-<naam>.md` per gedraaide fase;
- `rapport.json` en `rapport.md` voor de hele run, samenvatting bovenaan; `laatste-rapport.md` in de hoofdmap is een kopie;
- `issues-concept.md` met `--issues`;
- per Electron-stap de map met `run.log` en de beelden.

`state.json` in de hoofdmap onthoudt per fase de laatste run (resultaten en kleine beeldhandtekeningen). Daarmee toont het rapport per item pass, fail, timeout en niet gedraaid, **nieuwe fouten** (een andere of nieuwe foutregel dan de vorige run), wat opgelost is, wat trager is geworden (minstens 1,5 keer en 5 seconden) en welke fasen niet gedraaid zijn. Met `--only` worden alleen de gedraaide items vervangen.

Faalt een item, dan staan de foutregels (`FAIL`, `Error`, `AssertionError`, ...) bovenaan en daaronder de eerste en laatste regels van de testuitvoer, zowel in de console als in het rapport (#570). `run_tests.mjs` (CI) print hetzelfde uittreksel. Zo blijft een `FAIL`-regel die boven de oude staart van 25 regels stond zichtbaar; voorheen leek zo'n test in de log geslaagd.

Het exitcode is 0 als minstens één item geslaagd is en niets faalde, 1 bij een mislukt item of timeout, 2 bij een crash van het script zelf en **3 als er niets gemeten is** (#593): nul geslaagde items, of een gevraagde fase zonder geslaagd item (bijvoorbeeld `--fase=electron` terwijl elke stap SKIP is, of een `--only` dat niets raakt). Een SKIP heet niet geslaagd. Voor een bewuste deelrun maakt `--allow-skip` (of `--partial`) van die 3 een 0; het rapport zegt dan nog steeds "Er is niets gedraaid.". Een fase die crasht wordt als mislukt item vermeld; er faalt niets stil.

### Beeldchecks (fase electron)

Elk beeld uit de smoke-run, de verhaaltest, de spelbot en de beeldrondes wordt gecontroleerd op:

- **zwart** (meer dan 98% bijna zwart), **leeg** (vrijwel één kleur), **ongeldig** (meer dan de helft doorzichtig, of meer dan 20% foutkleur-magenta; een NaN in de GPU-uitvoer laat zich zo zien);
- afwijking van de vorige run: een 32x18 helderheidsraster per beeld, gemiddeld verschil boven 8% geeft een waarschuwing "let op". Dat is geen fout: beelden met verkeer en weer verschillen altijd een beetje.

Daarnaast: consolefouten uit de renderer, TDZ-fouten (`Cannot access ... before initialization`), importfouten, NaN-waarschuwingen in geometrie (`computeBoundingSphere`), de uitslag van de verhaaltest en de frametijd van de smoke-run (fout alleen bij een bijna stilstaand beeld, waarschuwing bij veel trager dan de vorige run).

**Het rapport zegt altijd dat niemand de beelden heeft gezien.** Een geslaagde beeldcheck betekent alleen: niet zwart, niet leeg, niet sterk anders dan de vorige run. Of het er goed uitziet, beoordeelt een mens. Wat een agent niet in beeld heeft gezien, staat als "nog niet bekeken" in het issue.

## QA-infrastructuur (13-12): fuzz, invarianten, dekking, flaky, kleine suite, regressieset

Plan en stand: [PLAN-13-12-golf3-f2-qa.md](PLAN-13-12-golf3-f2-qa.md). Wat er is en hoe je het draait:

| Wat | Commando | Zegt |
|---|---|---|
| Toestands-fuzz | `node scripts/toestand_fuzz.mjs --kern=solo\|samen\|alles --seed=<n> --runs=<n> --acties=<n>` | speelt willekeurige invoerreeksen (toetsen, controller, menu, in- en uitstappen, zwemmen, filmpjes, bewaren en laden, hostwissel, berichten) tegen de echte modules zonder beeld en keurt elke stap met `game/js/invariantswatch.js`. Een schending wordt verkleind en komt als reproductie in `.scr/fuzz/`; terugspelen met `--replay=<bestand>`. `scripts/qa/fuzz/bekend.json` is de lijst bekende schendingen (nu leeg) |
| Invarianten in het spel | F7 met `?dev`; `--run-summary=<bestand>` in Electron | het paneel toont wat nu en eerder in de run geschonden is; de run-samenvatting (`game/js/runsummary.js`) bundelt fouten, vangnet en invarianten per run |
| Testdekking per systeem | `node scripts/testdekking.mjs` (`--check` is de ratel, `--raakt=<bestanden>` of `--diff=<basis>` geeft de tests bij een wijziging) | welke modules van `game/js` door geen test geladen worden. Een nieuwe module zonder test is rood; de basislijn (`scripts/testdekking_basis.json`) mag alleen korter |
| Flaky-scan | `node scripts/flaky_scan.mjs [--bekend] [--bron] [--diff=<basis>] [--rapport=<json>] [--n=5]` | draait verdachte tests een aantal keer: STABIEL, FLAKY of KAPOT, en of de duur sterk wisselt. Exit 0 tenzij `--streng` |
| Kleine suite | `node scripts/ci/kleine_suite.mjs --from=<basis>` | wat bij elke push draait (zie docs/ACTIONS.md) |
| Regressieset spelbot | `node scripts/bot/regressie.mjs [--route=opening,bijbanen,halfuur]` | vaste routes bovenop de borging, met de invariantenwacht als extra oordeel; één Electron per route |

De vaste zaden van de fuzz (`scripts/toestand_fuzz_test.mjs`) zijn de poort; nieuwe zaden zoeken is een meting (nachtsuite) en maakt niets rood. "Geladen door een test" is niet "elk pad getoetst": de dekking zegt waar zeker niets is.

## Voorstel: nachtelijke run

Dit is een voorstel; er is niets ingericht. De eigenaar beslist of en wanneer.

Een taak om 03:00 die `licht`, `zwaar` en `electron` achter elkaar draait en in de ochtend `laatste-rapport.md` oplevert, bijvoorbeeld op Windows:

```
schtasks /Create /SC DAILY /ST 03:00 /TN "GDE Testrun" /TR "node <repo>\scripts\test_all.mjs --fase=alles --issues"
```

Aandachtspunten:

- Alleen op een moment dat niemand speelt; de Electron-fase start dan niet en meldt dat, dus er gaat niets stuk.
- Geen `--create` in de taak: kijk eerst een paar nachten naar de concepten en maak de issues pas aan als de dubbelen en de ruis kloppen.
- Draai niet tegelijk met een releasebouw (AGENTS.md: geen nieuwe agents tijdens een releasebouw) en houd de schijf vrij: de beelden van de Electron-stappen staan in de runmappen onder `%TEMP%/gde-testall` en kunnen oude runs vervangen worden.
- De spelbot heeft eigen dagelijkse tooling (`scripts/bot/daily.mjs`, rapport via `node scripts/bot/akte_rapport.mjs --out=<rapport>.md`). `test_all.mjs` draait alleen de sweeps voor missies en minigames; wie `daily.mjs` al plant, kan de bot-stappen met `--only` overslaan of de twee op verschillende tijden zetten.

## Beperkingen

- De Electron-fase is niet op deze machine uitgeprobeerd tijdens het schrijven (de eigenaar speelde, en de worktree had geen `desktop/node_modules` of `game/world`). De stappen zijn gebouwd op de bestaande scripts en de pure delen (rapportage, diff, logscans, PNG-checks) hebben tests in `scripts/test_all_test.mjs`. Eerste echte run: kijk of de vlaggen voor `--perf-test` (frametijd) en de uitvoermappen kloppen.
- De frametijd is alleen te lezen als de run een `[perf]`-regel met `fps` schrijft; anders staat het item als niet gedraaid.
- Een fingerprint van een fout is de itemnaam plus de eerste foutregel zonder getallen en paden. Wisselt een test zijn foutmelding, dan telt dat als een nieuwe fout.

## Perrons en trappen (#436)

- `node scripts/perrons_test.mjs`: de bouw op nepstations (laag en hoog, spoor vrij, helling 1:12, trap 1:3,6, niets in de weg), het hoogtemodel (loopvlak, trap te belopen, rand dicht voor voetganger en auto) en wie op het perron staat.
- `node scripts/perron_trein_test.mjs`: de echte stad (stadsbouw, ruim twee minuten): een trein raakt niemand op het perron van Europapark en Noord, wel wie op het spoor staat.
- `node scripts/world/perron_audit.mjs [--strict]`: elk station een perron, vlak op de spoorvloer + 1,02 m, buiten de baan van de trein, een belopen trap of helling per strook.
- `node scripts/qa/perron_shots.mjs --game=<gestagede game-map> [--slot] [--only=noord,europapark]`: in Electron de trap op lopen met W (hoogte gemeten), een trein langs het perron en langs de rand, op het spoor, met screenshots.

## Compat: opslaan en laden (#983)

- `node scripts/compat_saves_test.mjs`: oude en beschadigde saves, veldfuzz, opslag per speler bij Samen spelen en geen halve rit in een save, met de echte `savegame.js` en een nepwereld (zonder gevendorde three.js slaat hij zichzelf over).
- `node scripts/compat_settings_test.mjs`: oude, halve en onmogelijke instellingenbestanden. Bevindingen: [QA-SAVES-20-11.md](QA-SAVES-20-11.md).

## Controller in een echte DOM (#1011, 29-11)

`node scripts/controller_dom_test.mjs [--tabel] [--rapport=<json>]` draait `scripts/qa/controller_dom_audit.mjs`: headless Chrome met de echte menucode en de echte gamepad-laag (een nagebootste `navigator.getGamepads`), zonder Electron en zonder nieuwe stage (`GDE_STAGE_DIR=<stage>/game` leent wereld, audio en modellen; poort 9150 of hoger). Per scherm (hoofdmenu, de kaart die vanzelf opent, het pauzemenu met alle tabs en subtabs, de Samen-naamkaart) loopt een graaf: vanaf elk element de vier richtingen als echte pad-toets (`sendKey`-vorm met `__gde = 'pad'`, plus de terugval `menuFallback` van `gamepad.js`, op de kaart ook L3 als Tab), een BFS vanaf de beginfocus, en alles wat zo niet te bereiken is staat in het rapport met naam. Elementen zijn handtekeningen (blad tekent zich opnieuw), subtabs worden na elke stap teruggezet en een tijdsbudget van 40 s per scherm voorkomt dat een zwaar scherm blijft hangen. De test faalt op elke onbereikbare optie die niet in `UITZONDERINGEN` staat (alleen met reden, nu: de voettekst-hints voor aanraking, het zoekveld van de kaart (de knop Toetsenbord is de padroute) en één uitklapper die de graaf niet vindt maar die met echte padtoetsen wel bereikbaar is). `--tabel` drukt per scherm interactief, bereikbaar en onbereikbaar af. Zonder Chrome of stage: overgeslagen (exit 0). Doorlooptijd 12 tot 20 minuten op een drukke machine; `scripts/qa/controller_dom_repl.mjs` houdt één sessie open voor snelle proeven met `<map>/cmd.js` en `out.txt`.

## Beeldregressie (#994)

`node scripts/ui/beeldregressie.mjs --lijst|--run|--vergelijk|--ververs` vergelijkt per scherm een beeld met een referentie in `docs/beeldreferentie/` in 1024x600, 1280x720 en 1920x1080; puur getest met `node scripts/beeldregressie_test.mjs`. Draaiboek: docs/RELEASEGATE.md.

## Kwaliteitsmachine (beeldregressie op camerapunten, video-QA, eindrapport)

Eén runnerbibliotheek voor alle beeldscripts (`scripts/lib/electronrunner.cjs`: slot met stale-detectie, hartslag, profiel in de uitvoermap, standaard `--no-sandbox`, nooit een dialoogvenster, stille-machinepoort vóór fps-metingen), de beeldregressie op vaste camerapunten met perceptuele diff en referenties buiten git (`node scripts/kwaliteit/beeldregressie.mjs --run --out=<map>`), de video-QA als één hervatbaar commando (`node scripts/videoqa/run.mjs --minuten=30`) en een eindrapport in één pagina (`node scripts/kwaliteit/eindrapport.mjs`). Pure tests: `electronrunner_test`, `kwaliteit_beeldregressie_test`, `kwaliteit_rapport_test`. Alles in [KWALITEITSMACHINE.md](KWALITEITSMACHINE.md).

- **Testbank en exitcode 3:** `scripts/coop/testbank.mjs` start Electron sinds 24-11 standaard met `--no-sandbox`; zonder die vlag stopt Electron in de agentomgeving direct met exitcode 3 en lege logs. Zet voor de run ook `GDE_COOP_PROFILE_DIR` en `TEMP` onder `.claude/worktrees` (buiten die map geeft Electron EPERM) en `ELECTRON_EXE` als de worktree geen `node_modules` heeft.

## Stille meetmachine, beeldservice en PR-regel (#1300, #1304, #1505)

- **`node scripts/perf/stille_meting.mjs --game-dir=<gestagede game> --out=<map> [--profiel=software|gpu] [--basislijn=<json>]`** meet fps, p5, p1, frametijden, draw calls en laadtijd per fase (het meten zelf is `scripts/perf/fpslaad.mjs`: stad dag en nacht, platteland, water, binnenset) en schrijft `stille-meting.json` en `.md`. Exit 0 binnen de drempels van `scripts/perf/stille_meting_drempels.json`, 1 eronder of meer dan 20% langzamer dan de basislijn, 3 als niets gemeten is (nooit een stille groene run). Onder Xvfb is er geen venster; lokaal opent Electron er wel een, dus alleen op een stille machine (`--exclusief`). Test: `scripts/stille_meting_test.mjs` (puur).
- **Beeldservice:** `node scripts/beeld/run.mjs --ref=ci/<naam> --scenes=...` laat Actions de scenes uit `scripts/beeld/scenes.json` fotograferen en downloadt ze naar je `.scr`; geen eigen Electron nodig. Zie [ACTIONS.md](ACTIONS.md) (Beeldservice). Test: `scripts/beeld_test.mjs`.
- **PR-regel "geen branch zonder bekeken beelden":** het PR-sjabloon heeft de vakjes "Beelden gecontroleerd" en "Geen visuele wijzigingen"; de workflow `pr-beelden.yml` (`scripts/ci/pr_beelden_check.mjs`) keurt een PR die iets zichtbaars raakt zonder bewijs af. Test: `scripts/pr_beelden_test.mjs`.
- **Vrije slots in Actions:** `node scripts/ci/actions_slots.mjs [--max=14] [--repo=owner/naam]` telt de lopende en wachtende jobs van alle actieve runs (Free-plan: 20 gelijktijdig, 5 macOS) en meldt `RUIMTE` (exit 0) of `VOL` (exit 1). De coördinator draait het voor een batch pushes van squadbranches; `GH=<pad>` wijst een andere `gh` aan. Beleid en limieten: [ACTIONS.md](ACTIONS.md) (Limieten en beleid). Squadbranches draaien geen volledige suite in Actions; die draait op `ci/integratie`.
- **Meetmachine in Actions** (fps, beeldregressie, video-QA, screenshotjacht onder Xvfb): [ACTIONS.md](ACTIONS.md) (Meetmachine).

## Audits die in geen suite draaiden (G2, #1460)

- **Nu in `test_all --fase=zwaar`** (en zo in de wereldfase van de releasegate): `world/gaten_paden_audit.mjs --max=0` (geen watergat over een fiets- of voetpad, F3y), `cutscene_sets_audit.mjs --world --strict` (de binnensets op de echte tegels; vindt de wereld nu ook via `GAME_WORLD` en de gestagede wereld) en `world/vaarnet_na_wereld.mjs --check` (`vaarnet_fixes.json` en `vaarnet.json` horen bij de wereld; zonder `data/cache/province` SKIP). De akte-4-plekken op de kaart (`akte4_plekken_test.mjs`) draaien al in `licht` en slaan alleen zonder provinciewereld over.
- **`province_profile_test` met `GDE_VIADUCT_FULL=1`:** `test_all` zet die vlag zelf als `data/cache/province` er is; zonder die extract slaat de test zichzelf over. Er is dus geen aparte stap nodig, alleen de bouwmachine draait hem echt.
- **`gezondheid.mjs --fase=zwaar` en `--fase=beeld`** zijn geen eigen suites: `zwaar` draait `test_all --fase=zwaar` en `beeld` de beeldregressie (in de gate de set `camerapunten` van de stage visual). Ze vergelijken alleen met de baseline buiten git; daarom staan ze niet nog eens in een fase.
- **Radiogeluid (F4i):** `node scripts/qa/tester_bugs.mjs --check=radiogeluid` (Electron, één slot) keurt het radiogeluid op de echte uitgang met vaste drempels (exit 1 fout, 3 te traag); `scripts/radiogeluid_analyse_test.mjs` is puur en draait in `licht`.
- **Electron-starters:** elke start in `scripts/` gaat via `electronArgs()` (`--no-sandbox`, `--in-process-gpu`); `electron_start_test.mjs` (licht) faalt bij een nieuwe start zonder.

## Borging: is alles nog goed? (#1460)

Eén vraag, weinig tokens: wat is er veranderd sinds de laatste goede stand? Alles bouwt op de bestaande suites; er is geen nieuwe meetmethode.

```
node scripts/gezondheid.mjs [--fase=licht|zwaar|beeld|bot] [--only=<tekst>] [--van=<map>] [--accepteer] [--geen-baseline]
```

- **Wat het doet.** `licht` en `zwaar` draaien `test_all.mjs` (de testuitvoer gaat naar een logboek), `beeld` de beeldregressie op vaste camerapunten, `bot` de spelbot-borging. Daarna vergelijkt het per item met de baseline en print alleen de verschillen: nieuw rood, een andere fout dan in de baseline, getallen buiten hun marge (duur, dode code, SSIM, fps, missies, NaN), nieuw overgeslagen en nieuw groen. Een run zonder verschillen is drie regels; de console krijgt nooit meer dan ~20 (`--max`). Alles staat in `~/gde-gezondheid/runs/<stempel>/gezondheid-<fase>.md|json` met de logboeken. `--van=<map>` keurt een eerdere uitvoer zonder opnieuw te draaien.
- **Baseline buiten git.** `~/gde-gezondheid/baseline-<fase>.json` (of `GDE_GEZONDHEID_DIR`): welke tests draaien hangt van de machine af (wereld, Electron, `data/cache`). Een run zonder regressie en zonder nieuw overgeslagen item wordt vanzelf de nieuwe baseline; `--accepteer` maakt een bewuste verandering de baseline, `--geen-baseline` laat hem staan. Exit 0 geen regressie, 1 regressie, 3 niets gemeten. De marges staan in `scripts/lib/gezondheid.mjs` (`MARGES`); test: `scripts/gezondheid_test.mjs`.
- **Beeld.** `scripts/kwaliteit/camerapunten.json` heeft 20 vaste scènes (seed, klok, weer en kalenderdag vast, wereld met vaste tijdstap): de oude elf plus het pauzemenu (een speler ziet sinds #581 geen hoofdmenu), het keukenshot van de openingsfilm, Tammo met pet en Tessa van dichtbij, de Grote Markt met verkeer (de camera zoekt het midden van het plein: het open punt het verst van een dak, en kijkt vanaf de Martinitoren-kant), de Jacobikerk en het Kerkplein van Uithuizen, het Loket en de keuken van Oma (de losse kit: het echte pand tekent zijn gevel over de kamercamera), en de akker met arbeiders (hoeve Zeldenrust geschonken, drie arbeiders, alle percelen op personeel, speldag 1: de trekker ploegt op de akker; het veld op een vaste plek uit `camerapunten.json`, want het spel zoekt die plek de eerste keer zelf en met een vers profiel lag hij per run tot 260 m anders). Wat de scènes stabiel maakt (borging2): Electron draait met `--in-process-gpu`; de openingsfilm volgt de virtuele klok van de opname (`cinematics.js` `cineNow`, ook de spring- en wachtpoorten), de willekeur wordt per filmbeeld opnieuw gezaaid en de tegels rond het filmshot laden met de filmtijd vastgehouden; de close-ups bevriezen de pose van de figuur (staat, blik, knipperen, idle-gebaar) en zetten de camera op de kaartplek, niet op de speler die geduwd kan worden; elke settle wacht ook op wat `scene3d.readyCounts` telt en `pending()` niet (de verre laag `farlod.js`, platteland, water, shaders): zonder dat was de stad achter ~400 m in sommige runs een lege vlakte; de willekeur wordt per scène opnieuw gezaaid; een verhaalscène die onderweg begint en het zwarte vlak worden weggehaald, uitleg-tips staan uit (alleen in het geheugen) en tijdelijke HUD-kaartjes (meldingen, het voertuignaamkaartje) zijn uit beeld; de speler staat bij de akker op de camerapositie (de werkers komen alleen binnen 230 m). Een run duurt ~19 min. Na een run staat er naast `rapport.html` een `afwijkingen.html` met alleen de scènes boven de drempel; de console noemt alleen die. De beelden zelf staan buiten git (zie [KWALITEITSMACHINE.md](KWALITEITSMACHINE.md)); welke referentie goedgekeurd is staat wel in git: `scripts/kwaliteit/referenties.json` (sha256 per scène, bijgewerkt door `--ververs`). Een referentie met een andere hash is een fout, zodat niemand tegen een verouderde map vergelijkt. De releasegate draait de set als `camerapunten` in `scripts/release/visual-sets.json`, streng. Drempels staan per scène op de gemeten ruis tussen drie paren runs van dezelfde code (de laagste SSIM min de helft van de ruis, minstens 0,02; slechte blokken x1,5 + 0,01); de 19 oude scènes zijn niet meer onstabiel. Alleen de akker staat nog als "onstabiel" (zichtbaar, telt niet mee): het veld is in de ene run groen en in de andere geploegd, omdat de dagtik van het personeel niet vast valt ten opzichte van de foto.
- **Spelbot.** `node scripts/bot/borging.mjs [--out=<map>] [--keur=<map>]`: een korte vaste set die op deze machine ruim binnen de tijd past: een nieuw spel met seed 7 tot de eerste stap na M01 (N1), daarna één ronde van de bijbaan verhuizing (starten, uitbetalen, opnieuw starten) en 120 s vrij rijden over de echte wegen (instappen, route naar het verste vaste doel), met een frametijdhistogram per 10 s. M02 en M03 zitten er niet meer in: tussen M01 en M02 liggen negen verhaalstappen (N1, N3 een rit van 5 km, W1, N2, ...), dus die begonnen nooit binnen 2700 s; de bot liep niet vast. Uitslag `JA` of `NEE` plus getallen (missies, speltijd, wandtijd, fps p5 en p50, haperingen, NaN-waarschuwingen, consolefouten, vastlopers, meters vrij rijden) in `borging.json`; de grenzen staan in `scripts/bot/borging_keur.mjs` (`GRENZEN`). Een missie die de regie na een mislukte poging doorzet (`laatste`) telt als niet gehaald. fps telt alleen als er geen tweede Electron draaide (de run telt de slots elke 5 s in `slots.json`); anders staat er "fps niet gemeten", geen NEE. Electron start met `--in-process-gpu` (`GDE_ELECTRON_FLAGS`). Test: `scripts/bot_borging_test.mjs`.
- **Samen spelen zonder Electron.** De keuring van de coöp-testbank is één pure functie (`scripts/coop/testbank_keuring.mjs`). Elke testbank-run schrijft `ctx.json`; `--bewaar-fixture` bewaart een groene run als `scripts/coop/fixtures/<suite>.json.gz`, en `node scripts/coop/fixture_maak.mjs --van=<runmap> [--ook-rood]` doet dat achteraf. `scripts/testbank_fixtures_test.mjs` keurt elke fixture in milliseconden opnieuw: een groene run moet groen blijven (en wordt rood zonder de gast of halverwege afgekapt), een rode moet rood blijven. Draait mee in `licht` en in CI.
