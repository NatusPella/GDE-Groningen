# Ontwikkelen

> **Leeswijzer (Nederlands).** Dit document is technische naslag (bouwen en draaien; de release- en testregels staan in publicatie.md en docs/TESTEN.md); de tekst is daarom Engels (uitzondering in ADR 0017, #692). De regels staan in [publicatie.md](../.specs-fire/standards/publicatie.md) en `AGENTS.md` wint bij twijfel. Nederlands is de taal van proza en van alles wat de speler ziet of hoort.

Developer notes (in English, like ARCHITECTURE.md): test switches,
performance runs, the trailer mode, desktop and web builds, and how the map
is built. How the code fits together: [ARCHITECTURE.md](../ARCHITECTURE.md).
Getting started and contributing: [README.md](../README.md) and
[CONTRIBUTING.md](../CONTRIBUTING.md).

## Running from source

```bash
python3 scripts/devserver.py 8765 game
```

Then open http://localhost:8765. `devserver.py` is a static file server that
disables caching, so edited modules are always reloaded. The browser version
loads three.js from jsDelivr and the fonts from Google Fonts; the desktop
and web builds vendor both (`desktop/build.mjs`).

**Windows without a terminal:** double-click `start.bat` (player zip: `START DE GAME.bat`). It serves `web-dist/`
with `scripts/windows/serve.ps1` (PowerShell only, no Python or Node), picks a free port, listens on
127.0.0.1 and opens the game in the browser.

**Serve paths (#143):** there are three, each with one job.

| Path | Serves | For |
| --- | --- | --- |
| `python3 scripts/devserver.py 8765 game` | `game/` without caching | working on the source |
| `node web/serve.mjs` | `web-dist/` under `/gde/` | testing the web build like a static host |
| `scripts/windows/serve.ps1` (via `start.bat`) | `web-dist/` | players on Windows; the same behaviour as `web/serve.mjs` |

The player zip is built from `web-dist/` by `scripts/make_player_zip.mjs`, never from `git archive`.


## Scripts per platform

What works where. "Git Bash" means a POSIX shell on Windows (Git Bash or WSL), not PowerShell or cmd.

| Script | macOS | Windows | Linux |
| --- | --- | --- | --- |
| `node scripts/*_test.mjs`, `voice_coverage.mjs` | yes | yes | yes |
| `desktop/` `npm start`, `npm run stage` | yes | yes | yes |
| `desktop/release.sh` (`npm run release`) | yes | Git Bash | yes (add `--linux` for the Linux build) |
| `node scripts/make_player_zip.mjs` | yes | yes | yes |
| `scripts/play_local.sh` | yes | Git Bash | yes |
| `scripts/perf/*.sh`, `scripts/bughunt/run.sh` | yes | Git Bash | yes |
| `scripts/steam_images.mjs` | yes | only with `CHROME=<path to chrome.exe>` | only with `CHROME=<path>` (the default path is macOS) |
| `start.bat` | no | yes | no |

Shell scripts and `.mjs`/`.js` stay LF (see `.gitattributes`); only `.bat` is CRLF.

## Tests

Plain Node.js scripts, no test framework (a current Node.js release):

```bash
node scripts/save_migration_test.mjs     # old saves and settings keep loading
node scripts/storage_migration_test.mjs  # the gte-* -> gde-* key and userData rename
node scripts/voice_coverage.mjs --quiet  # every subtitle has a recording
cd desktop && npm run stage && cd ..     # once: vendors three.js for the 3D tests
for t in scripts/*_test.mjs; do node "$t" || echo "FAIL $t"; done   # includes rdnew, world_tiles, tileworld, floatingorigin
```

### Test runner and audits

`scripts/run_tests.mjs` runs the standard set in one go: the module-aware syntax check on all JS (`.js`, `.mjs` and `.cjs`), `voice_coverage`, `import_check`, `undef_check`, `text_audit`, `player_singleton_audit`, `world_eigenaar`, `spec_check` and every `scripts/*_test.mjs`, with plain `node` (no `timeout` needed, it has its own). The three Python tests in `scripts/world/` are **not** in the runner: CI runs them as a separate step (`.github/workflows/test.yml`). CI runs the same set on Linux and Windows for every pull request, and since #576 also on every push to `main` (Linux job; the Windows matrix only on PRs, to stay within the Free minutes).

```bash
node scripts/run_tests.mjs --quick        # fast subset: no full syntax sweep, no slow tests (30 s per test)
node scripts/run_tests.mjs                # everything standard (120 s per test)
node scripts/run_tests.mjs --only=busy    # tests whose name contains "busy"
node scripts/run_tests.mjs --list         # show what would run
node scripts/run_tests.mjs --timeout=300  # per-test limit in seconds
node scripts/text_audit.mjs               # player-facing text against the constitution (Dutch only, no real brands, "Grunn", summer); --all, --json
```

Tests that need `game/world` or `data/cache` and do not find it are skipped with a SKIP line. The heavy world checks are deliberately not in the runner and are run by the coordinator before a release: `province_test`, `province_detail_test`, `network_drive_test`, `junction_sim_test` (17/17), `scripts/world/ring_probe`, `scripts/world/drive_audit` (about 2 collisions), the rail and water audits and the Electron story test.

Newer helpers and tests worth knowing:

| Script | What it is |
| --- | --- |
| `scripts/lib/loadworld.mjs` | The city for tests and audits: `loadCityData()` (the map data: stad.json + the OSM layers + mapextras), `loadCityWorld()` (a GameMap, or with `WORLD_SRC=tiles` the tiles built in memory, #90). Without `data/cache/province` the test ends with SKIP. `loadworld_test.mjs` |
| `scripts/devflags_test.mjs` | Guards the `FLAGS` register: every switch has a description and is listed here |
| `scripts/storage_migration_test.mjs`, `save_migration_test.mjs` | Old keys and old saves keep loading; run these after adding any `gde-*` key (register it in `storagekeys.js`) |
| `scripts/busy_test.mjs`, `activityhub_test.mjs`, `hudbus_test.mjs`, `hudbus_surfaces_test.mjs`, `hud_test.mjs` | The player-busy gate, the activity registry, the attention planner and the HUD rules |
| `scripts/cutscript_test.mjs`, `actoranim_test.mjs` | The cutscene language (validator, sampler) and the actor animation layer |
| `scripts/cutscenes_akte1_test.mjs` … `cutscenes_akte4_test.mjs`, `cutscenes_kort_test.mjs`, `cutpreview_test.mjs` | The staged mission scenes per act on the real script lines, the generic scenes (`quickScene`: repeated question, replay line, boat deck), the slice keys (`M26.4#7-14`) and the preview catalogue (opening, missions, evenings at home) |
| `scripts/sidejob_glyph_test.mjs` | Every side mission of #26 has its own map pictogram (`drawJobGlyph` in `sidejobs.js`) |
| `scripts/spatialgrid_test.mjs`, `nearest_road_test.mjs` | The shared grid and the nearest-road query |
| `scripts/mapstyle_test.mjs`, `regions_test.mjs`, `loadlogic_test.mjs` | Map style table (palettes, `INK`, icon colours, the zoom/layer rule; no loose colour literals in the map renderers), regions and load-screen logic |
| `scripts/qa/kaartstijl_shots.mjs` | Minimap and full map, day and night, at fixed spots and zooms, for a before/after run on two staged games (`--game-dir=voor=<map>,na=<map> --slot`) |
| `scripts/shopspots_test.mjs`, `shopsign_test.mjs`, `winkelkit_test.mjs` | Winkelgevels per echt winkeltype (`shopspots.js`), het uithangbord (`shopsign.js`) en de winkelkit |
| `scripts/straatpraat_test.mjs`, `gebabbel_test.mjs` | Voorbijgangers die in tekstbellen praten (`straatpraat.js`) en de gesprekken per streek, dagdeel en weer |
| `scripts/ui/shots_scenes_r39.js` | Beeldscenes voor `scripts/ui_shots.mjs --scenes=... --only=winkels,bewegen,missiekaart,bezit,bus2 [--types=supermarkt,...] [--timeout=<s>]`: winkelgevels per type, zwemmen, klimmen, springen, wheelie, de missiekaart (gezocht, duif, kart, boot), de flat met pc en Spullen, en de lijnbus met bord en HUD |
| `scripts/ui/shots_scenes_s6.js` | Beeldscenes voor de animaties (#207): `--only=fietstrucs` (wheelie, zonder handen, stoppie), `stoppie`, `zwemklim` (zwemmen en uit het water klimmen; de camera in een gracht wordt door de kade omhoog gedrukt), `zwempose` (de zwemstand op droog land), `hek` (over een eigen hek springen), `autodak` (op een autodak klimmen), `vliegschool` (de vliegschool #397: het menu met toetsen, daarna elke les met de piloot uit `vliegschoolrules.js` met echte toetsen: `--types=vt-ringen,hk-landen`; `--only=vliegdebug` logt een vlucht per halve seconde) |
| `scripts/world/vliegplekken.mjs` | De plekken van de vliegschool (#397) gemeten op de provincietegels: `--world=<map> --write` schrijft `game/vliegplekken.json` (water, velden, molens, openingen tussen hoge gebouwen); zie docs/VLIEGSCHOOL.md |
| `scripts/ui/shots_scenes_r43.js` | Beeldscenes van de wereld- en beeldronde (#359 #356 #360 #61 #207): `--only=flat` (bank en bedden op andere plekken, zitten), `kraam` (de kermiskraam), `winkels2` (winkelgevels per type, de stad eerst; `--types=souvenir@1` slaat het eerste kandidaatpand over), `kaartlagen` (buslijn-, trein- en bootlaag op minimap en kaart), `bus3` (het bord op de voorkant van een lijnbus), `streken2` (Spiegelstad, Disco-zwaailicht, trekker-limo), `sprongetje` en `bewegen2` (zwemmen, klimmen uit het water, over een hek) |
| `scripts/discolight_test.mjs`, `scripts/tileworld_pinned_test.mjs`, `scripts/tegel_schoon_test.mjs` | De kleurkeuze van het Disco-zwaailicht en de schakelaars van de streken, de rasters van de gepinde set van `TileWorld.fromTiles` en het naast de weg zetten van bomen in de pack-bouw |
| `scripts/ui/alleenspelen_shots.mjs` + `alleenspelen_scenes.js` | Hoofdmenu en *Alleen spelen* (Opgeslagen spellen met Doorgaan en Nieuw spel) op 1280x720 en 1920x1080 met 0, 1 en 8 opgeslagen spellen: vult per run een wegwerpprofiel, controleert focus (Enter = Doorgaan), raster en teksten en maakt de beelden. `--out=<map> [--sizes=..] [--counts=0,1,8] [--slot]`; `window.__menuStart('nieuw' \| 'doorgaan')` start vanuit een QA-script zonder door het menu te klikken |
| `scripts/simlagen_test.mjs`, `simworker_test.mjs` | Simulation layers and the simulation worker kernel |
| `scripts/padlogic_test.mjs`, `touch_test.mjs` | Controller and touch logic without hardware |
| `scripts/gamepad_live_test.mjs` | The real `gamepad.js` against a mock `navigator.getGamepads` (no browser): every situation of `PAD_MAPS`, every button's key or mouse stand-in, sticks, triggers, remapping, hotplug, coop pad stickiness, rumble. Catches what the static audits cannot (in 0.36-0.38 a missing import made every in-game frame throw) |
| `scripts/pad_input_audit.mjs`, `padscreens_test.mjs` | Every key the game reads has a pad button or a stated reason; every screen is reachable and leavable with only a pad (hand-made graph in `padscreens.js`) |
| `scripts/qa/tester_bugs.mjs --check=pad|padscreens` | In Electron with a mock pad: `pad` plays the opening, walks, looks, drives and opens the pause menu (what the stick and buttons do to the player); `padscreens` walks every title screen, pause section/subtab, the save slots, Samen spelen, the garage and the on-screen keyboard with only D-pad, A and B and lists what never got focus |
| `scripts/audio_herkomst.mjs` | Counts music and voice clips and checks every clip is logged in a `tts.json` with a Gemini model (#62) |
| `scripts/akte1_doelen_test.mjs`, `reisbeats_test.mjs`, `reisaudit_test.mjs` (elke sprong >6,5 km tussen opeenvolgende stappen heeft een reisbeat), `reiskeuze_test.mjs`, `reistijd_test.mjs` | Every act-1 mission goal exists on the map; travel beats |
| `scripts/placement_audit_test.mjs`, `road_seams_test.mjs`, `clearance_audit.mjs` | Placement of footprints, road seams and viaduct clearance |
| `scripts/desktop_args_test.mjs` | The desktop argument parser (`desktop/args.cjs`) |

## Controls

| Key | On foot | In a vehicle |
|---|---|---|
| W/S or ↑/↓ | walk away from / towards the camera (hold Shift to run; on a bike Shift is a short sprint) | throttle / reverse |
| A/D or ←/→ | strafe left/right relative to the camera | steer |
| Space | jump | brake |
| Ctrl | crouch | – |
| E or F | enter nearest vehicle, use a shop/job/station, or become a pigeon at a pigeon sign | exit |
| H | – | horn |
| L | – | lights and siren on/off (police car, ambulance): traffic moves aside |
| R | – | at Spuit & Klaar: new paint; inside a garage or at a gas station: repair / upgrade menu |
| K | kiss your companion (Tammo/Tessa) when next to them | – |
| Left mouse | attack with what you hold (fists, a melee weapon, a gun, a throw); you turn to where the camera looks | shoot from the window (guns and the water pistol) |
| Right mouse | aim: face the camera direction while moving; with the jachtgeweer, hold to look through the scope | – |
| 1 | melee: fists, honkbalknuppel, hockeystick, bezem, fietspomp, klomp, polsstok (press again to cycle) | – |
| 2 | pistol / uzi / waterpistool | – |
| 3 | shotgun / jachtgeweer (scoped rifle) | – |
| 4 | carbidbus (throw; crouch + click to set it down) / vuurwerkpijlen | – |
| Mouse wheel | next / previous weapon | – |
| Mouse | orbit the camera around your character; push it low to look up at the rooftops | orbit around the car; eases back behind it after ~1.7 s (up to ~4.5 s at speed) |
| Q or middle mouse (hold) | – | look back |
| M | city map: click to set a waypoint (GPS route on map and minimap), right-click or Del to clear it, Shift+click to teleport; one legend checkbox per category shows or hides it on both the map and the minimap (destination, route and police are always shown) | |
| U | sound on/off | |
| F11 / Alt+Enter | desktop app: fullscreen on/off (Mac also Ctrl+Cmd+F) | |
| X | as a pigeon: turn back into Tammo/Tessa where you are | |

Every key above except Esc, Enter, the arrows and the mouse can be rebound
under Instellingen › Besturing › Toetsenbord (a key already in use swaps
with the old one; "Standaard herstellen" puts them all back).

## Controller (Xbox, PlayStation, Steam Deck)

Any controller the browser sees in the standard layout works, also in the
menus. The on-screen hints switch to its buttons (Xbox letters, PlayStation
shapes or the Steam Deck's L1/R1) as soon as you use it, and back to keys on
the next key press or click.

| Button | On foot | In a vehicle | In menus |
|---|---|---|---|
| Left stick | walk (L3: run) | steer (L3: bike sprint) | choose |
| Right stick | camera | camera (R3: look back) | scroll |
| RT / LT | attack / aim | gas / brake and reverse | zoom the map (in Te doen and Instellingen: next / previous tab) |
| A | jump | handbrake | ok |
| B | crouch (in a minigame: stop) | lights and siren | back |
| X | F (second use key) | horn | clear the map goal |
| Y | enter, use, talk | exit | to yourself on the map |
| LB / RB | previous / next weapon | radio on/off / shoot from the window | previous / next section |
| D-pad | ↑ phone, ↓ kiss, ← skip story step, → paint/garage menu | ↑ phone, ↓ film camera | choose |
| View / Menu | map / pause menu | map / pause menu | map / close |

The helicopter climbs and descends on RT/LT and turns with LB/RB; a pigeon
flaps on A, pecks on B, dives on LT and poops on RT or X; the snackwagen
puts its menu on the D-pad and bumpers. Buttons can be swapped under
Besturing › Controller; rumble, the button style and the stick speed are under
Instellingen › Controller.

Touch uses the same tables: `touchPlan` in `touchlogic.js` builds its buttons
from `PAD_MAPS`, so a situation that exists for the pad exists on a touchscreen
too. The bus (Deuren/Knielen), the plane (Kleppen/Gestel/roer) and the flying
school (its own menu: Kies, Terug, and the arrows behind Meer) each have their
own situation, chosen by `touchContext` exactly as `gamepad.js` chooses it. One
deliberate exception stays: in the helicopter **B descends** (Ctrl), so B is not
a stop button there; the stop is on the D-pad right (Backspace) and therefore
behind Meer on touch. That choice was made with a real controller (22-10) and
is pinned by `pad_reis_test` and `touch_situaties_test`; move B only together
with another descent button.

## Accessibility

Instellingen › Toegankelijk: subtitle size (klein to extra groot, for
cutscenes, banter, the intro montage, phone calls, the radio and the name
cards) with an optional dark box behind them; colour-blind palettes
(deuteranopia, protanopia, tritanopia) for markers, routes, the map and HUD
states; the interface size; "Beweging beperken" (also on when the OS asks for
reduced motion). Routes never differ by colour alone: the story route is
solid, your own goal dashed, a klus dotted and repairs dash-dotted, and the
minimap's edge arrows carry a ring, a dot or a square.

## What's in it

- **World**: ~35k real building footprints, roads with sidewalks and
  centerlines, canals and the Diepenring, parks, trees, bridges, traffic
  lights, flitspalen, horeca, landmarks (a real 3D Martinitoren model, the
  rest procedural for now).
- **Life**: traffic (cars, buses, bikes, scooters, boats), pedestrians,
  seagulls/cows/sheep, weather with storms, helicopters and balloons.
- **Gameplay**: driving and on-foot movement, combat (fists; melee weapons
  with their own swings and reach: honkbalknuppel, hockeystick, bezem,
  fietspomp, a Frisian klomp and a long, slow polsstok; pistol, uzi,
  shotgun, a scoped jachtgeweer; a waterpistool that makes people run and
  puts out burning cars; a thrown or placed carbidbus with a big boom and
  firework rockets, all sold at Pang & Zo), wanted level with
  police cars, foot cops, boats and a helicopter, 13 missions in a guided
  story ("Een zomer in Grunn": the Kop and the Romp are playable, the
  Staart follows; the story decides whether you play Tammo or Tessa, the
  route always points to the next step, and every step can be skipped from
  the pause menu, after a failed mission also with O; Jelle Terpstra and the
  twins Durk & Douwe appear in the cutscenes and reach you by voiced calls,
  livestreams, Kiekdoar posts and cards; "Eerder in GDE" recaps open each
  part and "Wat weten we?" in the pause menu lists the clues so far), shops (weapons,
  armour and food are bought, not found on the street; you start with €500),
  Kiekdoar news feed and phone notifications. Duif-modus as an in-game
  activity: at six pigeon signs (Vismarkt, Grote Markt, Martinitoren,
  Noorderplantsoen, Stationsplein and a duiventil at the volkstuinen) press E
  to become a pigeon, fly and poop over the wijk you are in, and press X (or
  "Duif-modus stoppen" in the menu) to land as Tammo/Tessa on the nearest
  safe street spot. Not while wanted or during a mission. The poop score and
  pigeon achievements are kept in the save.
- **Audio**: G-Music plays in the city all the time (a shuffled playlist with
  jingles in between; a toast shows the title of each new track), plus
  voicelines, police barks and synthesised effects. Every speech bubble and
  subtitle is voiced; `node scripts/voice_coverage.mjs` checks that (exit
  code 1 lists the lines still without a recording, see ARCHITECTURE.md).
  The voices speak Gronings (the spoken spelling lives in
  `scripts/gronings_spoken.json`); the subtitles stay Dutch until the
  streek *Gronings ondertiteld* is on.

See [ARCHITECTURE.md](../ARCHITECTURE.md) for how the modules fit together,
[DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) for the UI and world style, and
[3d-model-prompts.md](3d-model-prompts.md) for the prompts used to
generate 3D models.

## Hidden test switches

All URL switches live in one register, `FLAGS` in `game/js/devflags.js` (parsed once, with a description in `FLAG_DOCS`). A module imports `FLAGS.x` and never reads `location.search` itself.

Debug hooks on `window` (`window.__x`, read by scripts/perf, the story test and the dev panel; not for players): `__invarianten` (invariantpanel.js: het paneel met schendingen, F7), `__invariants` (invariantslive.js), `__runSummary` en `__runSummaryMarkdown` (runsummary.js), `__storybridge`, `__boerstory` (boerstoryrun.js: de akte bij de notaris spelen zonder te wachten, voor de testbank en de verhaaltest), `__gdeBoot` en `__gdeBootFout` (main.js: de opstartwachter in index.html ziet dat de modules geladen zijn, en de foutkaart van een mislukte start voor de beeldservice), `__heliring` (heliringwedstrijd.js: `samenDemo(n)` zet n helis op de startlijn voor beeldscenes van de ringtocht bij Samen spelen, zonder net), `__cineReady` (cinematics.js: logboek van de poort die de cutscene laat wachten tot de wereld rond de camera klaar is), `__noStreetDetail` (streetfurniture3d.js: zet de detaillaag van het straatmeubilair uit, voor vergelijkingsbeelden en metingen), `__carbidIntroT` (carbidintro.js: de scènetijd van de intro, voor de render van de kwaliteitsmachine), `__benchWarmup`, `__careerdebut`, `__carriereOn` (de begincutscenes van de carrières, careerdebutrun.js), `__realSets` (de echte binnenplekken, realsetrun.js), `__bridgesOn`, `__cineJumps`, `__gfxPerfAan`, `__gfxPerf`, `__ringrace`, `__penalty`, `__activities`, `__frameGuard`, `__frameBudget` (main.js: de meter van het framebudget per deelsysteem, framebudget.js, voor scripts/perf), `__wasm` (main.js: de status van de Rust/WASM-kernen en hun aanroeptellers, wasm/loader.js, ADR 0076), `__streamPlanner`, `__ovHint`, `__programWatch`, `__voetbal`, `__voetbaltraining`, `__garages`, `__reklametaxi`, `__safehuis`, `__menuBeeld`, `__menuPlekken`, `__pitchputt` (`etiquette()`: honour and score of Sir Cedric, #394), `__bot`, `__audio`, `__banter`, `__beppe`, `__blackCheck`, `__blackFrames`, `__calendar`, `__carbid`, `__cards`, `__cutHost`, `__introFilm` (intromontage.js: welk shot van de opening speelt, voor scripts/qa/opening_film_beelden.mjs), `__openingFilmGestart` (intromontage.js: hoe vaak de openingsfilm is gestart), `__huisdieren` (pets.js: aantal en lijst van de huisdieren die met je meelopen, #1463), `__carillon`, `__contextHints`, `__countrylife`, `__countryside`, `__debug`, `__discgolf`, `__drift`, `__dsGalerij`, `__farprops`, `__evenementen`, `__fierljep`, `__flavour`, `__furniture`, `__gdeRespawn`, `__gdeSky`, `__geheimen`, `__gfxAdvice`, `__gfxDyn`, `__gpuInfo`, `__goal`, `__heist`, `__heli`, `__heliRun`, `__hengelen`, `__hitch`, `__hitchlog` (hitchlog.js: de lokale haperingenlog, #1534), `__hitchOn`, `__home`, `__hoogvlieger`, `__kartbaan`, `__kermis`, `__klimtoren`, `__landmarkKits`, `__loadMarks`, `__menuGate`, `__menuHang`, `__menuStart`, `__muggings`, `__narrative`, `__noLandmarkKits`, `__noPrepare`, `__ommeland`, `__onboarding`, `__ontvoering`, `__padel`, `__perfVerify`, `__pannenkoek`, `__phonefeed`, `__pitchputt`, `__postgame`, `__practice`, `__profileOverlay`, `__radio`, `__regatta`, `__roadrage`, `__scene3d`, `__simLoad`, `__skatepark`, `__snackketen`, `__speech`, `__story`, `__storyContact`, `__storyEikea`, `__storyFun`, `__storyTestReport`, `__storytalk`, `__storytext`, `__tileWindows`, `__trailer`, `__wandeling`, `__waterski`, `__worldevents`, `__zwembad`. Find the module with `grep -rn "window.__x" game/js`. `scripts/devflags_test.mjs` fails on a hook that is not in this list. They stay separate globals: the perf scripts, the story test and the dev panel read them by name.

| Switch | What it does |
| --- | --- |
| `?dev` | Verhaalpaneel op F9; eigen opslag (gde-dev:), raakt de echte save niet |
| `?storytest` | Geautomatiseerde verhaaltest; opslag alleen in het geheugen |
| `?autoplay` | Spelbot (#186; `window.__bot.speed(1..8)` of `run.mjs --speed=N` versnelt de speltijd; `run.mjs --reizen` zet de reisbeats aan, de bot kiest dan Meerijden): window.__bot (playerapi.js) levert de spelstatus en neemt acties aan; vaste seed (autoplay=seed), opslag alleen in het geheugen |
| `?stil` | Geen audio en geen pauze bij verborgen tabblad (testsessies) |
| `?gpuinfo` | Opent na 7 seconden het scherm Technische info (videokaart, backend, frametijden, geluid); ook Ctrl+Shift+G en Instellingen > Beeld > Diagnose |
| `?laadstappen` | Zet na het laden een tabel in de console met de duur per laadstap en telt de stappen (alleen voor metingen) |
| `?geenlimiter` | Geen limiter op het geluid (A/B-test bij knallen of ruis, zie docs/AUDIO-GLITCHES-21-11.md) |
| `?audiograf` | Met stil: de audiograaf draait wel, maar eindigt in een gedempte uitgang |
| `?noattract` | Sla het aantrekkingsfilmpje en de eerste-start-meting over; een testrun start meteen in de wereld |
| `?startkeuze` | Startkaart Alleen of Samen spelen (`launchchoice.js`): `startkeuze=alleen` slaat de kaart over en speelt alleen, zonder netwerk (devtools zet dit in elke testrun behalve `--coop`); `startkeuze=vraag` (`GDE_STARTKEUZE=vraag`) toont de kaart ook in een testrun, voor beeld en tests |
| `?moeilijkheid` | Kaart "Hoe pittig moet het zijn?" bij een nieuw spel (`difficultycard.js`, #1169): `moeilijkheid=vraag` (`GDE_MOEILIJKHEID=vraag`) toont hem ook in een testrun; `moeilijkheid=ontspannen`, `standaard` of `uitdagend` zet dat niveau zonder kaart (devtools zet `moeilijkheid=standaard` in elke testrun) |
| `?menutest` | Houd het oude startscherm voor de QA-harnassen (`GDE_MENU_TEST=1`, devtools zet deze vlag); elke gewone start en elke testrun begint meteen in de wereld |
| `?attract` | Speel het aantrekkingsfilmpje (trailer.js) |
| `?perf` | Prestatierun: start meteen in de wereld (geen titelscherm) |
| `?spotsonly` | Verhaaltest: alleen de plekkenronde |
| `?geenwereldcontroles` | Verhaaltest: sla de zware wereldcontroles (plekken, passages, ring, water) over; devtools zet dit bij `GDE_STORY_WERELDCONTROLES=0` |
| `?ketentest` | Verhaaltest: speel de hele verhaalketen (elke stap, ook de reis- en tussenstappen) en log per stap wat er gebeurt; devtools zet dit bij `GDE_STORY_KETEN=1` |
| `?trailer` | Trailer-opnamemodus |
| `?benchmark` | Benchmarkrun; de waarde is het aantal rondes |
| `?dynvast` | De adaptieve kwaliteit staat vast (renderschaal 1, cpuLevel 0): voor beeldtools onder last (beeldregressie, hertest, wereldbugs), zodat een beeld geen terugvalmist toont |
| `?livebus` | Live bussen in een testrun (`buslive.js` `testBron`): `livebus=echt` vraagt de echte bron op, `livebus=opname` speelt het opgenomen antwoord af (`livebus/opname-N.pb` naast het spel; `scripts/qa/livebussen_beeld.mjs` zet ze neer), `livebus=blok` en `livebus=traag` doen een geblokkeerde of trage bron na; zonder deze vlag vraagt een testrun nooit iets op |
| `?voertuigvoorspel` | Samen spelen (#1697): een gast die zelf stuurt tekent zijn eigen voertuig vooruit (`multiplayervoorspel.js` `eigenVoertuigStand`) en trekt het zacht naar de host; staat uit tot het in beeld en over een echte verbinding is gemeten |
| `?benchwacht` | `benchwacht=0`: de benchmark wacht tussen twee shots niet tot de volgende plek geladen is (de oude meting, om te vergelijken) |
| `?shot` | Trailer: neem alleen die shot |
| `?cut` | Trailer: montagevariant (vol, kort, ...) |
| `?frames` | Trailer: sla beeld voor beeld op |
| `?video` | Trailer: neem video op (alleen desktop) |
| `?near` | Zet het near-vlak van de camera vast op zoveel meter (0,1 tot 10); zonder de vlag is het 0,5 op de grond en groter in de lucht (#917) |
| `?far` | Zet het far-vlak van de camera vast op zoveel meter (100 tot 20000) (#917) |
| `?terrain` | Standaard (zonder vlag) staat het reliëf aan in een wereld die het gemaskeerde reliëf draagt (`reliefMask` in META, ADR 0082, docs/TERREIN-STANDAARD.md): dijken, wierden, terpen en heuvels rijzen uit de grond, vlak onder en rond de kunstwerken en langs het water. `?terrain` dwingt de oude stand af (met de terreinprofielen `zt` in een oudere wereld), `?terrain=0`, `?perfoff=terrain` of Instellingen > Beeld > Terreinreliëf zetten het uit (#269) |
| `?vlakbruggen` | Provinciebruggen en viaducten vlak op straatniveau, zonder de hoogteprofielen uit de tegels (om te vergelijken; standaard hebben ze een profiel, #300) |
| `?mensen` (`oud`, `q`, `q2`) | Standaard zijn alle mensen modulaire mensen van Quaternius (ADR 0050, `modularpeople.js`): voorbijgangers, cutscenes, decorsets, speler en medespelers. `oud` is de noodschakelaar naar de procedurele mensen; `q` alleen voorbijgangers, `q2` ook cutscenes en decorsets (vaste looks via `modularlooks.js`). Agenten en verhaalfiguren met een eigen look blijven procedureel |
| `?nobatch` | Zet het samenvoegen van meshes uit (scene3d) |
| `?shaderdebug` | Laat three.js shaderfouten controleren |
| `?noworker` | Geometrie op de hoofdthread in plaats van in de worker |
| `?simauto` | Ook gewone auto's ver van de speler door de simulatie-worker laten rijden (simbridge.js, #58); nog niet standaard, wacht op meting |
| `?simworker` | Standaard aan; `?zonderworker` zet de simulatie-worker uit (simhost.js, #58), zie "Simulatielagen en worker" |
| `?gfxadvies` | Toon het grafische advies ook als de speler al koos |
| `?gpu` | Doe alsof de GPU deze renderer-tekst heeft (test van het advies) |
| `?preset` | Instellingen alleen voor deze run, bv. quality:laag,drawDistance:kort |
| `?pixeldebug` | Nabewerking verft NaN/Inf-pixels magenta en negatieve HDR-waarden cyaan (issue #35) |
| `?coop` | Oude lokale twee-speler-test (coop.js): speler 2 stuurt de metgezel. De gewone Samen spelen-modus staat in het pauzemenu en is er zonder vlag (#554) |
| `?marker` | `?marker=vorm`: de vaste 3D-vormen van de wereldmarker in plaats van het zachte glyph |
| `?touch` | Raakbediening aan (touch=1) of uit (touch=0), ook zonder touchscherm |
| `?hitch` | Meet haperingen (hitchprobe) |
| `?vooruitbouw` | Bouw gebouwen verder vooruit voor het vervoermiddel en de snelheid (#1354); standaard uit (meer pop-in binnen 60 m in twee gepaarde a7-runs) |
| `?openingfilm` | De geënsceneerde opening (`openingfilm.js`, filmscript in `docs/verhaal/OPENING-FILMSCRIPT-21-11.md`) is sinds 28-11 de standaard; valt bij een fout terug op de oude opening. Met `?storytest` en `?autoplay` blijft de oude opening, tenzij je `?openingfilm` meegeeft |
| `?oudeopening` | Speel de oude opening (montage plus de twee scènes uit `cutscenes.js`) in plaats van de film, om te vergelijken |
| `?warmfilm` | Rijd de openingsfilm in het laadscherm voor (tour, palette, samples); standaard uit (kostte 20 tot 90 s laadtijd), alleen voor A/B-metingen |
| `?dswereld` (0 tot 1) | Menging van de wereldkleuren met het designsysteem (`worldpalette.js`): standaard 0,3; `0` is het oude palet, `1` volledig; alleen voor vergelijken |
| `?warm` | Laat een testrun (die `noattract` krijgt) het startgebied en de openingsfilm toch voorwarmen in het laadscherm, om de laadtijd te meten; via `--url-flags=warm` |
| `?simlagen` | Standaard aan; `?zonderlagen` zet de simulatielagen uit (simlagen.js, #18) en valt terug op de vaste doelaantallen |
| `?zwartcheck` | Controleer op zwarte beelden (blackframe) |
| `?reizen` | Reisbeats in het nieuwe verhaal: keuze Meerijden, Zelf rijden of Overslaan bij een sprong (#97); staat standaard aan, uit met zonderreizen en in de testmodi |
| `?zonderreizen` | Zet de reisbeats uit (zie reizen) |
| `?preview` | Trailer-voorbeeld in echte tijd met geluid (cut=teaser of hoofd); houd Spatie ingedrukt om over te slaan |
| `?testmenu` | Testmenu op F10 met alle schakelaars en snelkoppelingen; eigen opslag (gde-dev:), raakt de echte save niet |
| `?brugbotsing` | Stuurt na een paar seconden een binnenvaartschip tegen de dichtstbijzijnde brug (#9) |
| `?sfxtest` | Geluidstest: paneel met alle effecten, een afstandsschuif en een afspeelknop per effect; F8 verbergt het (#173) |
| `?perfoff` | A/B-meting: zet prestatiestappen uit, namen gescheiden door +, bv. perfoff=schaduw+actoren (devflags.js, scripts/perf/ab.mjs) |

Every switch above is **off by default**: nothing changes for a player unless the name is in the URL. Value switches (`?shot=3`, `?marker=vorm`, `?touch=1`, `?preset=quality:laag`, `?gpu=<renderer>`, `?benchmark=<rounds>`) are null when absent. The ones to reach for most often:

- Testing without touching your save: `?dev` (F9 panel) or `?storytest`; both use `gde-dev:` storage or memory.
- Historical/dev path only: `?coop` (the old local two-player test, `coop.js`); Samen spelen itself is a normal mode in the pause menu and needs no flag (#554).
- Diagnosis: `?pixeldebug` (NaN/Inf pixels magenta), `?hitch`, `?zwartcheck`, `?shaderdebug`, `?noworker`, `?nobatch`.
- `?marker=vorm` brings back the old fixed 3D marker shapes. A new switch is added to `FLAGS` and `FLAG_DOCS` only, and to the table above; `devflags_test.mjs` fails otherwise.

- `?dev` (desktop `--dev`): story dev panel on F9. Chapter select (jumps to
  any story step with the money, belongings and progress a player would have
  there), complete objective, win/lose mission, teleport to the next
  objective, time ×2/×4, invulnerable, money timeline. Dev runs use their own
  `gde-dev:` storage keys and never touch the real save.
- `?storytest` (desktop `--story-test[=<dir>]`): plays every available story
  step through the debug hooks and checks that the flow reaches "Wordt
  vervolgd". Storage stays in memory. The desktop run writes a screenshot per
  step plus `report.json` to `<dir>` (default: the temp dir) and exits with
  0 on PASS. Use a throwaway profile:
  `cd desktop && npm run stage && GDE_TEST_PROFILE=gde-test-story npx electron . --windowed --story-test=/tmp/st`

## Performance runs

`scripts/perf/run.sh <name> [flags]` plays fixed routes in the desktop build
(city on foot, the ring by car, the heli over the Ommeland, the pause menu
and a settings sheet) at 1920x1080 and devicePixelRatio 1, and prints frame
times, main-thread time, GPU time, long tasks and draw calls per route.
Flags: `--preset=quality:laag,shadows:false,...` (settings for that run
only, as key:value pairs), `--cpu-throttle=4` (a slower CPU), `--nobatch`,
`--hitch`; env `PERF_ONLY=foot,ring,heli,village,pause,sheet`,
`PERF_PROFILE=<routes>` (CPU profile), `PERF_DIAG=1` (draw calls per owner),
`PERF_SIM=0-2` (load-adaptive simulation level); with `--hitch`, `scripts/perf/sections.py`
prints main-thread ms per category (`docs/PERF-METING-2026-10-19.md`). `scripts/perf/ab.sh`
alternates two staged builds (A/B) and prints medians. Map loading:
`window.__loadMarks` has the boot timeline up to the title screen and the
desktop flag `--profile-load[=ms]` logs a CPU profile of the page load. `--gfx-advice[=<GPU
string>]` shows the first-run graphics advice in a test run.
`node scripts/gfx_profile_test.mjs` checks the GPU classification.
`scripts/perf/geocheck.sh` checks that the geometry worker builds the same
buffers as the main thread, byte for byte (`?noworker` keeps it all on the
main thread).

On a machine other work runs on, frame times say little (the same route gives 21 to 60 ms depending on the
minute). `scripts/perf/run.mjs` (Windows, macOS, Linux; replaces `run.sh`) therefore also reports `mcpu`: the CPU
time of the renderer's main thread per frame, from `scripts/perf/threadcpu.ps1`, which leaves out the time the thread
was pre-empted. `PERF_ONLY=ab` runs variants in turns inside one process (`PERF_AB='aan=;uit=actoren+schaduw'`,
`PERF_AB_MOVE=0|1|2` standing, walking or both, `PERF_AB_ROUNDS`, `PERF_AB_WIN` ms per window) and
`node scripts/perf/abin.mjs <naam>.json` prints per variant the median `mcpu`, the work counts per frame (matrix
walks, frustum tests) and the paired difference per round: the variants switch with `?perfoff=` (`window.__perfOffDyn`
in a run) and feel the same load. `PERF_ONLY=verify` checks that nothing that shows is cut (actors and groups kept out of the main pass, groups kept out of the shadow pass).
`PERF_ONLY=wandel` walks at the game's own pace (3 m/s). `PERF_SETTLE=<ms>` lets a route settle longer first.

Instruments of the draw-call study (r42, #246; docs/PERF-METING-2026-10-19.md "Vervolg 9"), all routes of `scripts/perf/routes.js`:
`renderab` (CPU of the main thread per direct scene render, variants as `PERF_AB_RENDERAB='naam=stappen;...'`, table `scripts/perf/renderab.mjs`),
`renderprof` (a CPU profile of nothing but the scene render; `scripts/perf/selftime.mjs` lists the self time per function, `scripts/perf/callers.mjs` who calls one),
`glcalls` (GL calls per frame by function, by owner with `PERF_DIAG=1`, program switches; variants as `PERF_AB_GLCALLS`), `glbench` (ns per GL call),
`shadowtris` and `shadowmap` (what the shadow pass draws, the shadow map as a 16 x 16 grid; `PERF_AB_SHADOWTRIS`, `PERF_AB_SHADOWMAP`), `poolvis` (pictures of one spot with steps off, in one process;
`PERF_VIS_SPOTS`), `progready` and `startup` (linking of the shader programs after the load), `det`/`census`/`cost` as before. `scripts/perf/abpair.mjs <json>` gives the paired differences of an `ab` run with their standard error;
`scripts/perf/simbench.mjs` (Node, `GDE_PROVINCE_SRC=<repo>/data/cache/province`) measures the CPU of the traffic simulation without a browser. A step name `settle` in an `ab` variant gives that variant the long run-in
(`PERF_AB_PRE`), for steps that rebuild things. `run.mjs` takes `ELECTRON_EXE` and notes the machine's CPU use and free memory around the run (`machine` in the JSON).
`?perfoff=` steps added: `pool` (the static cells and the far LOD as separate meshes again), `poolklein` and `poolrand` (cells of one item and the small margin only with the pool), `progsort` (three's own order of the opaque draws),
`pedtier` (walkers far away keep their pose every frame), `linkpoll` (the old per-draw question whether a program is linked).
`h2draws` (H2, #1460, `idledraw3d.js`): off = draws that paint nothing (instanced count 0, drawRange 0) go to three again and the idle effect pools (smoke, sparks, debris, gore, decals, stars) are drawn every frame as before; test `scripts/idledraw_test.mjs`.
The pool (`multidraw3d.js`, `drawpool.js`, tests `scripts/drawpool_test.mjs` and `scripts/multidraw_test.mjs`): `window.__scene3d.batches().pool` has its numbers (pools, cells, vertices, MB).

Where the frame goes (r46, #246; docs/PERF-METING-2026-10-19.md "Vervolg 10"): route `r46` of `scripts/perf/routes.js` (`PERF_ONLY=r46`) walks the city at 3 m/s and plays windows of
`PERF_AB_WIN` ms in turns inside one process, each with one part of the frame off: `PERF_R46='base;nopostfx;noshadow;pauzesim;pauzesim+nopostfx;hudoff;stand;gltime;disposewho;progcalls;off:<step>;set:<setting>:<value>'`
(`nopostfx` the whole render, `noshadow` the shadow pass, `pauzesim` the simulation, `stand` no walking, `off:` a `?perfoff=` step, `set:` a setting for the window, `gltime` the time of every GL function, `disposewho`
who frees geometries and textures, `progcalls` how often three asks for a program). Per window: frame intervals (with a histogram), the time in the rAF callback, `mcpu`, the GPU process thread, GPU timer, the hitch sections
(`3d:render:*` now splits the render), batcher time, heap growth per frame; `node scripts/perf/r46pair.mjs <naam>.json <old> <new> [section ...]` prints the paired differences with their standard error.
`PERF_PROFILE=r46` (CPU profile of the first `base` window), `r46:<variant>`, `heap:<variant>` (sampled allocations, `[heapprof] ms` from the page) and `r46trace` (a Chromium trace of all processes, `[trace] ms`;
`GDE_TRACE_OUT=<dir>`, read with `scripts/perf/trace.mjs`; `GDE_TRACE_CATEGORIES` overrides the categories) are written to `GDE_PROFILE_OUT` / `GDE_TRACE_OUT`; run with `--enable-precise-memory-info` for the heap numbers.
`scripts/perf/personbench.mjs` times `buildPersonMesh` in Node and hashes the geometry. `?perfoff=schaduwhaak` is the old shadow hook that ran for every `render()` call.

F4l (#1460): `?perfoff=binnensnede` haalt de vloersnede van een binnenset uit de shaders, `straatsnede` de straatsnede, `snedever` de snede in de verre grond en het verre water (farlod.js). Meten met `scripts/perf/fpslaad.mjs` (rapport: docs/kwaliteit-0.70/fase4/F4l/README.md). G20: `snedewissel` zet de snede in de verre grond weer vast in het programma (vóór G20: niet alleen bij een open kamer met eigen vloer; rapport: docs/kwaliteit-0.70/fase4/G20/README.md). G21: `opwarmrij` is de oude opwarmrij van prewarm3d.js (een stand-in per materiaal, zonder ontdubbelen per programma en zonder terugkeer van een gegroeide pool; rapport: docs/kwaliteit-0.70/fase4/G21/README.md).

A profile taken on a busy machine starts with a huge first time delta (the wait since the profiler started): `selftime.mjs` and `categories.mjs` cap deltas at 5 ms (`--cap=`).

## Trailer mode

> **Welke set:** de `~91 s` hieronder is de oude montage in `game/js/trailer.js`
> (ook de benchmark). De actuele uploadpakketten (gameplay 78,0 s, verhaal
> 87,4 s, showcase 162,9 s) staan in [TRAILER-CONTROLE.md](TRAILER-CONTROLE.md).

"GDE Groningen — Een zomer in Grunn": one scripted sequence of 24 shots through
Grunn (`js/trailer.js`, shot list in `docs/verhaal/E-trailer.md`), ~91 s,
with name cards over freeze frames (Tessa, Tammo, Jelle Terpstra, Durk &
Douwe), two voice lines (Rikus on the radio, Berend after the logo;
`scripts/tts_trailer.py` into `audio/voicelines/trailer/`) and the theme song
from the end of the radio intro. Used three ways:

- **Benchmark**: *Instellingen → Beeld → Prestatietest* plays the full
  cut in real time with an fps counter, then measures the other presets on
  the two heaviest shots; the result and the recommended preset wait in
  *Beeld*. Name-card freeze frames, title cards and the black intro are not
  measured. From a running game it saves first and continues that save
  afterwards. Esc stops. Desktop `--benchmark[=N]` runs it N times straight
  from the title screen on a throwaway profile, logs fps, draw calls and GPU
  memory (`renderer.info`) per shot and quits; add `--profile` for a CPU
  profile.
- **Steam cuts**: `gameplay` (~63 s, Steam's first trailer: the logo in
  the first seconds, then the systems with the real HUD: driving, stars,
  the heli rings, the stunt evening score, a side job, Ubbo on the phone)
  and `verhaal` (~80 s, the story up to the planned museum heist with voiced
  lines from the game). Shot lists and spoiler rules in
  `docs/steam/trailer.md`; their order is `CUT_ORDER` in `js/trailer.js`.
  `?trailer&cut=gameplay` / `--trailer-cut=verhaal` etc.
- **Short cut** (`kort`, ~38 s, with the Tessa and Tammo name cards): the
  basis for the *Nieuw spel* opening. `?attract` (desktop `--attract`)
  plays it before the menu; hold Space (~0.9 s) to skip.
- **Recording**: `?trailer` (desktop `--trailer`) plays the full cut on a
  fixed 1/60 s step without HUD; the desktop app quits after the last frame.
  Options: `&cut=kort` / `--trailer-cut=kort` (the short cut; also
  `verhaal`, `gameplay`), `&shot=N` /
  `--trailer-shot=N` (only shot N, 1-based; `window.__trailer.list()` prints
  the list, `window.__trailer.freeze(N, t)` holds shot N at t seconds),
  `--trailer=3840x2160` (page size in device pixels),
  `--trailer-frames=<dir>` (every frame as a png), `&stil` / `--stil` (no
  sound). `--trailer` uses a throwaway profile, e.g.
  `cd desktop && npm run stage && GDE_TEST_PROFILE=gde-trailer npx electron . --trailer=1920x1080`
- **Video export**: desktop `--trailer-video[=<file.mp4>]` (default
  `~/Downloads/GDE-Groningen-Een-zomer-in-Grunn.mp4`) runs the recording and pipes
  every captured frame straight into ffmpeg (no frame files on disk), with
  the theme song and the voice lines mixed in at their times. H.264 yuv420p,
  CRF 18, 60 fps, AAC 192k, `+faststart`; 1920×1080 unless `--trailer=WxH`
  (e.g. `--trailer=3840x2160` for 4K). A PNG thumbnail of the aerial shot
  lands next to it. Needs ffmpeg (`/opt/homebrew/bin/ffmpeg`, else `PATH`).
  It refuses any output path inside the repository (`*.mp4`, `*.mov` and
  `trailer-frames/` are in `.gitignore`). Slower than real time; progress is
  printed per second of video, e.g.
  `cd desktop && npm run stage && npx electron . --trailer-video`
  (with `--trailer-cut=kort` for the short cut).
- **Trailers opnemen voor YouTube** (#63): `node scripts/record_trailer.mjs` toont de
  commando's, `--run` neemt `teaser` en `hoofd` op in 1080p en 4K in een scratchmap
  buiten de repo (`--cut=` ook `gameplay`, `verhaal`, `kort`, `vol`; `--res=`, `--out=`,
  `--slot` voor het Electron-slot, `--game-dir=` voor een bestaande staged build).
  `scripts/video_check.mjs` maakt contactbladen en meet zwart, stilte en luidheid,
  `scripts/youtube_thumbnails.mjs` maakt de thumbnails. Zie `docs/youtube/pakket.md` en
  `docs/youtube/trailers.md`.

## Desktop builds and releases

Zie [RELEASEN.md](RELEASEN.md) en [.specs-fire/standards/publicatie.md](../.specs-fire/standards/publicatie.md)
voor het volledige proces; dit is de korte versie.

- **Lokaal (Windows):** `cd desktop && npm run release -- minor|patch --world`. `--world` is
  verplicht: de provinciekaart komt uit `data/cache` (niet in git) en gaat als
  `gde-world.tgz` mee. `current` houdt de versie; `--linux`/`--web`/`--steam` zijn extra's.
- **Actions:** daarna `node scripts/release_builds.mjs` (tag = versie, of `vX.Y.Z` mee).
  Dat start de vier handmatige workflows `windows-release.yml`, `mac-release.yml`,
  `linux-release.yml` en `android-release.yml` (alle `workflow_dispatch`, elk met
  `environment: release` en de owner-guard, zie [RELEASEN.md](RELEASEN.md) §"Wie mag publiceren").
- De apps zijn niet ondertekend; testers bevestigen ze één keer in macOS Privacy & Security
  of Windows SmartScreen. De wereld voor de runners komt uit `gde-world.tgz`.
- `npm start` draait de app uit de bron, `npm run stage` bouwt alleen de stage,
  `npm run dist:win`/`dist:mac`/`dist:linux` bouwen één platform lokaal.
- Disk: ~250-300 MB per platformbuild en ~450 MB uitgepakt in `dist/`; alles gitignored.

## Webversie

The browser version is a static folder, `web-dist/` (gitignored), built
locally from the same staging as the desktop app. Nothing is published:

```bash
cd desktop
npm run web          # build web-dist/
npm run web:zip      # the same, plus GDE-Groningen-<version>-web.zip for itch.io
npm run web:serve    # serve it at http://localhost:8790/gde/ (add -- --log for a request log)
```

What the web build (`web/build.mjs`) adds on top of `desktop/build.mjs`:

- **Relative paths everywhere** (`GDE_STAGE_RELATIVE=1`), so it runs from any
  sub path (itch.io, GitHub Pages). three.js and the fonts are vendored, so no
  external URL is loaded.
- **Opus audio**: every clip is also encoded as Opus in WebM (voices 32 kbps
  mono, music 96 kbps stereo; cached in `web/.cache/`, so only the first
  build takes ~8 minutes). The game code and manifests keep asking for the
  `.mp3`/`.wav` names; `web.js` picks Opus when
  `canPlayType('audio/webm; codecs="opus"')` says `probably` and the original
  otherwise (Safari before 18.4). `?mp3` forces the originals.
- **Audio packs**: itch.io takes at most 1000 files, so the ~3,650 short
  clips are packed per folder (`audio/packs/*.pack`, max 4 MB, named by
  content hash) with an index in `audio/index.json`. `web.js` reads one clip
  with a Range request when it plays; a host without Range support gets the
  whole pack once. Music (G-Music, race/chase, theme) stays one file per
  track. Nothing is fetched before `play()`, so the 14 G-Music elements the
  game makes at boot stay empty.
- **Loading screen**: the map data (the world tiles, stad.json, mapextras) shows
  "Grunn downloaden… x / 15,1 MB"; the game starts when the code and the map
  are in, audio follows when it plays.
- **Service worker** (`sw.js`, only in the web build; `?nosw` skips it): each
  file is cached the first time the game uses it, in a cache named
  `gde-<version>-<content hash>`; a new build installs before the game
  loads and deletes the old cache. The page itself is network first. A second
  visit downloads nothing, and offline the game starts with everything heard
  before (a clip never heard stays silent offline).
- Desktop-only parts stay off without `window.gdeDesktop`: no *Afsluiten* in
  the title menu or pause menu, no video export or `--` switches; the `?`
  test switches work as in the browser.
- Weak devices: the first-run graphics advice (`gfxprofile.js`) already
  covers this. A weak GPU string plus slow frames suggests Laag.

Sizes (0.22.0): the staging is 172 MB in 3,935 files, 149 MB of it audio.
Opus brings the audio down to 85 MB (music -50%, voices -28%: they were
already 48 kbps mono mp3). `web-dist/` holds both formats: 521 files,
258 MB; the zip is ~242 MB. A browser with Opus downloads ~23 MB before the
title screen (code 7 MB, map 15 MB) and at most ~108 MB if every clip
plays. itch.io HTML5 limits (1000 files, 200 MB per file, 500 MB unpacked):
it fits, with the largest file at 17.3 MB (an audio pack).


## Map data

The city is built like the rest of the province (#90). There is no city map file any more: `game/citymap.json`,
`data/groningen_raw.json`, the `data/*_raw.json` hand sources and the Python chain (`build_map.py`, `process_osm.py`,
`add_*.py`, ...) are gone. What the city needs comes from two places:

- **OpenStreetMap, through the province build.** The extract in `data/cache/province` (made by
  `scripts/world/extract_province.py`, not in git) feeds `buildProvince` (`scripts/world/build_province.mjs`). For the city's 58
  tiles `scripts/world/stad_laag.mjs` takes the buildings, water, green and trees from that build, and
  `scripts/world/stad_wegen.mjs` + `stad_spoor.mjs` make the roads and rails with their height profiles: the same solvers as
  before (`profile.mjs`, `railprofile.mjs`), the ring heights in `ring_elevation.mjs` (a JS port of `add_elevation.py`), lanes,
  junctions and traffic lights from the OSM tags. `stad_na.mjs` applies the city's own rules to those rows (no trees on minigame
  courses, lanes and paths; courtyards cut out of buildings from `scripts/world/binnenplaatsen.json`); `stad_bomen.json` keeps the old
  species of the city's trees. `scripts/world/stad_cache.mjs` caches the result in the temp directory (a cold build takes 4-5
  minutes, then about 10 seconds; `GDE_STAD_CACHE=0` turns it off).
- **`game/stad.json` (0.2 MB, committed).** The hand layer: `meta` (landmarks, districts, neighbourhood points, garages, horeca, POIs,
  shops, hospital, police, bounds, locks), the 30 hand-made buildings (landmarks such as the Martinitoren, the Academiegebouw and
  Paddepoel, the helipad), the mapped street furniture, the city's tiles (`tiles`) and its coverage (`cover`, a run-length mask).
  `game/mapextras.json` (bus roads and lanes, road patches, building patches, passages, fuel stations, padel courts) and
  `game/landmarkkits.json` stay as they were.
  See docs/ARCHITECTUUR-STAD-NAAR-TEGELS.md section 4.5 for the key table and how landmarks, POIs and names hang on tiles.
  The places of `meta` (shops, horeca, garages, landmarks, traffic lights, care sites, police stations, hospital, helipad, pois per kind) are
  rows of the POIS section of the tile their point lies in (`game/js/poisections.js`, #314): `pack_tiles.mjs` splits them off the global layer,
  `TileWorld.fromTiles` joins them back for the readers that still want the whole list; `scripts/poisections_test.mjs` proves it lossless on the
  real meta. Wide roads that lie side by side get their ribbons narrowed in the build (`stad_wegen.mjs separateRibbons`, #268; `node
  scripts/world/road_seams.mjs` lists what is left, `road_seams_test.mjs` keeps the ceilings).

The map covers the whole ringweg plus its surroundings; beyond the city's coverage the province tiles take over. Every script
projects lat/lon to the world frame, RD New shifted to the old origin (`scripts/world/rdnew.py`, see ARCHITECTURE.md "Units and
coordinates").

Then the tiles (`node scripts/world/pack_tiles.mjs [--out game/world]`; `cd desktop && npm run stage` does the whole province and
caches it by the hash of its inputs, about 15 minutes). `data/world/building_attrs.json.gz` (building tags from the former OSM city caches) is committed data now: its generator went with the old city path. Without `data/cache/province` a stage needs
`GDE_PREBUILT_WORLD=<a built world>`; tests that need the city skip with a SKIP line. The game reads `world/`; `scripts/devserver.py`
answers HTTP Range requests, like the desktop app and the web build.

Pictures say more than numbers when the city changes: `node scripts/qa/stadvergelijk.mjs --game-dir=A=<stage>,B=<stage> --out=<dir> --slot`
photographs 67 fixed places (day, and night for a part) in two staged games, `scripts/qa/stadverschil.mjs` measures the difference
per picture (a coarse signature `sg`, pixels, edges, blocks) with the noise level of a second run of the same game, and
`scripts/qa/stadblad.mjs` makes contact sheets with the pairs side by side.

Building heights and roofs of the whole province come from 3D BAG (TU Delft and 3DGI, CC BY 4.0, credited in the game's credits):

```
python3 scripts/world/fetch_3dbag.py --province --list   # tiles and sizes, no download
python3 scripts/world/fetch_3dbag.py --province          # resumable; ~436 tiles, ~0.9 GB in total
rm -rf data/cache/3dbag-province                         # the scratch directory, when done
```

One tile at a time: the GeoPackage is downloaded to a temporary file (at most
one tile of raw data exists), only the buildings' centre, footprint area, roof
heights (`b3_h_dak_max`, `b3_h_dak_50p`), ground level and roof type are kept
in a small extract per tile, and the download is deleted at once. A stopped
run skips the tiles that have an extract (`--scratch <dir>` moves the
directory); errors are retried with 2-16 s backoff, requests are one by one
with a pause. The merge, `data/world/3dbag_province.json.gz` (rows under
`cols`, committed, a few MB), is rewritten at the end of every run.
`scripts/world/build_province.mjs` joins it to the OSM buildings
(`scripts/world/bag3d.mjs`: the `ref:bag` tag, else the BAG centre inside the
footprint with an area within 25 %) and uses the height chain 3D BAG > OSM
height > OSM levels > default; every building keeps its `hsrc`.

Overpass responses that are still cached in `data/` together with the box they cover (`osmfetch.py`) are used by the corridor tools.

## Known limits

- The detailed map is the tiles: the city inside the ringweg plus ~300 m
  around it and, streaming in round the player, every village, road and
  field of the province, with the same generators, detail radius and street
  furniture (the old Ommeland box included: `build_province.mjs` fills the
  corner its OSM extract does not reach from `data/ommeland_raw.json.gz`, as
  boxes and wings instead of the real footprints). The churches, mills,
  towers and borgen are landmark kits from OSM (`landmarkkit.js`). What is
  still lower than in the city: the ground is flat where there is no AHN
  raster. The water is the tiles' water everywhere (the old Ommeland water
  layer `countrywater.js` is gone, #1/#298); `countryedge.js` `countryWater`
  only answers for the procedural polder ditches out past the tiles.
- Squares mapped as OSM multipolygon relations (such as the Grote Markt
  paving) are only in the data as far as the province extract carries them.

## AHN-hoogtes (issue #78)

Hoogtes voor dijken, wierden, de Hondsrug en opritten komen uit het AHN (PDOK WCS, CC0):

```bash
python scripts/world/fetch_ahn.py --province                 # plan, geen netwerk
python scripts/world/fetch_ahn.py --province --fetch --detail  # 25 m overal, 10 m bij dijken/wierden
python scripts/world/fetch_ahn.py --province --fetch --limit 20  # een steekproef
```

Hervatbaar (gedownloade tegels staan in `data/cache/ahn`, mislukte worden 3x herhaald en genoemd),
resultaat in `data/world/ahn` (ongecommit; `pack_tiles.mjs` zet het in de RASTER-sectie). De provincie
is in m NAP (één nulpunt voor alle tegels), gaten (water, onder viaducten) worden uit de omgeving gevuld.
AHN heeft onder viaducten geen data: daar gelden de viaducthoogteregels van #8. Met `?terrain` volgen `groundHeightAt`/`surfaceAt` het reliëf en tekent het spel het (zie "Stand 22 oktober" hieronder). Zonder de vlag verandert er niets. Tests: `terrain_test.mjs`, `scripts/world/fetch_ahn_test.py`.

Stand 20 oktober (#269, waarom `?terrain` nog niet standaard is). Een weg die geen dek is meet het terrein op zijn eigen hoekpunten, recht
ertussen (`deckterrain.js roadTerrainAt`, `GameMap.terrainBase`); de 54 stadstegels hebben nu ook een AHN-raster (10 m, m NAP:
`fetch_ahn.py --province --fetch --cell 10 --tiles <stad.json tiles>`; de 16 centrale stadstegels misten er een en gaven 0 m). De
stadsoplosser kan over het terrein rekenen met `GDE_STAD_TERRAIN=1` (`stad_wegen.mjs`; `GDE_STAD_RING=0` slaat `ringHeights` over, want dat
plateau is vlak gerekend en telt dubbel boven een terrein dat al een dijk is). Gemeten met `network_drive_test --terrain` (2584 ritten, 418
watersteken van de ring): vlak opgelost 437 mislukt en 118 steken; terrein-opgelost met ringplateaus 471 en 168; terrein-opgelost zonder
`ringHeights` 342 en 6. 258 verschillende faalplekken, 234 daarvan binnen 40 m van een brug of tunnel: het zijn de kunstwerken van de ring.
Oorzaak: AHN heeft onder een viaduct geen data en vult het gat uit de omgeving, dus de weg die onder het viaduct doorgaat (Groningerweg onder de
Noordzeeweg) klimt in het terrein op de dijk van 5 m en het dek zelf meet vanaf die dijk. Wat ontbreekt voor standaard: een terrein dat onder
een kunstwerk de aanloop van de onderliggende weg volgt (en niet de dijk), en een ringoplosser die in absolute hoogtes rekent. Zolang dat er niet
is, blijft `?terrain` een vlag; zonder de vlag verandert er niets.
Geprobeerd en weggehaald (21 oktober): het terrein onder een dek vervangen door wat naast het dek ligt (de lagere van beide kanten over de richting van het dek). Dat
maakte het erger (477 mislukte ritten vlak opgelost, 534 terrein-opgelost): de straat onder een viaduct loopt door de hele aanloopdijk, niet alleen onder het dek,
dus die straat heeft een eigen profiel nodig (zoals een dek: de lijn tussen zijn uiteinden buiten de dijk), in de oplosser en in het spel. Dat is de volgende stap.

Stand 22 oktober (#269, tweede pas, branch `claude/s11-ahn-ff51c9`): `?terrain` rekent, tekent en meet. Wat er nu is:
- **Reliëf, geen m NAP** (`scripts/world/relief.mjs`). Het spel is vlak gebouwd (gebouwen, bomen, water, props op y = 0), dus de rasters in de tegels zijn het
  reliëf: de grond boven een zacht lokaal datum (het openen van het terrein over 250 m, daarna 100 m gemiddeld; een dijk of wierde smaller dan 500 m verdwijnt in
  het datum, een lange helling niet), min 15 cm ruis, nooit onder 0. De stad ligt zo op 0 waar ze vlak is en op 2 tot 5 m in de oude binnenstad
  (die staat echt op een terp). `terrain.mjs loadReliefRasters` rekent het uit de rasters van de hele provincie (het datum heeft de buren nodig, ~25 s);
  `pack_tiles.mjs` en `build_province.mjs --terrain` zetten het in de RASTER-sectie, de stage geeft `--terrain` mee zodra `data/world/ahn` er is.
- **Tweede profiel `zt`** (`terrain_solve.mjs`, `profile.mjs solve({ onTerrain })`). De oplosser rekent in absolute hoogtes met de basis die het spel terugleest
  (een dek: de lijn tussen het terrein aan zijn uiteinden; een andere weg: het terrein op zijn hoekpunten), met absolute vrije hoogtes, en houdt een straat
  onder een viaduct op een dijk op zijn eigen niveau en een weg over een tunnel waarvan AHN de bak toont erboven (`terrain_profile.mjs underWindows`: geen data onder
  het kunstwerk, de omgeving vult het gat). Alleen wat het nodig heeft is actief: de dekken (ook vlakke), wat een kruising beweegt, de autowegen over een knik in het terrein
  die scherper is dan hun klasse toestaat en de wegen die daaraan vastzitten; de rest volgt het terrein, steil of niet. `zt` staat naast de vlakke `z` in de
  HEIGHTS-rij (`zt`, `stt`, `zf` = vlak over het terrein; `roadprofile.js heightRows`); de tegelwereld hecht ze alleen met `?terrain` aan (`tileworld.js`). Stad
  (`stad_wegen.mjs`) en provincie (`province_profile.mjs`, `build_province.mjs`, `build_corridor.mjs`: een stuk weg houdt de hoogtes van de hele weg, `cutZt`) schrijven ze.
  `GDE_ZT=0` laat de terreinpas weg.
- **Eén raam voor de hoogtevraag** (`elevation.js groundHeightAt/surfaceAt/ribbonAt/ceilingAt/wanden` met `frame`; `mapdata.js terrainFrame`). Profielen die in het plan
  over elkaar liggen (een dek over een straat) hebben een andere basis; ze worden nu in absolute meters vergeleken, het antwoord is absoluut. Zonder raam is elke berekening
  gelijk aan die van voor. Wanden (`GameMap.resolveWalls/wallContact`) lezen hun hoogte over de basis van hun weg. De wanden zelf worden nog in relatieve hoogtes gebouwd.
- **Tekenen** (`scene3d.js`): `terrainrelief3d.js` legt waar het reliëf boven 4 cm komt een stuk grond (per tegel, het water uitgespaard, de randen lezen de buren)
  boven de vlakke grond; `terrainlift.js` tilt wegen (hoekpunt voor hoekpunt, met hun basis), gebouwen (de laagste grond onder de voet) en bomen op; `farlod.js` ook.
  Straatmeubilair, voertuigen en mensen gebruiken al `groundHeightAt`. **Blijft vlak:** water en oevers (het water ligt op zijn vaste peil, de kade is dus
  een rand), gras en akkers van het platteland, heggen en hekken, spoor en treinen, daken om op te lopen, de verre weergave van groen.
- **Gemeten** (stad uit de OSM-bouw, `network_drive_test --terrain`-ritten, 3224): vlak opgelost 419 van 2584 ritten en 118 van 418 watersteken mislukt; nu
  72 van 3224 en 2 van 418. (Het getal ritten is hoger omdat er nu meer wegen een profiel hebben.) Wat nog mislukt: ritten over knopen van meerdere dekken met verschillende basis (N46 bij 3130,-823 en 1971,-1935, Emmaviaduct, N7 bij -54,1827) en over dienstwegen langs een dijk; twee derde is `springt` (een kuif waar een auto net loskomt).
- **Gekeken** (Electron, headless, `brug_beeld.mjs --plekken --url-flags=terrain`, stage van 22-10 op deze branch): een heuvel van 31 m (1845,-2330) rijst uit de grond met het kronkelpad en de bomen erop,
  de N7 in zijn bak, de N46-knoop, het Emmaviaduct en de binnenstad (gebouwen staan rechtop op de terp, geen gezonken of zwevende voet). Zonder de vlag is dezelfde plek vlak. **Nog niet bekeken:** een dorp op een wierde
  van dichtbij, auto's die in beeld over het reliëf rijden (alleen in `network_drive_test` gemeten), de verre weergave van de provincie, de oever langs water naast een dijk.
- **Audits en tests:** `terrainprofiel_test.mjs` (reliëf, basis van een dek, oplosser over een dijk, rijen, raam, audits, grond, optillen), `terrain_pariteit_test.mjs`
  (zonder vlag gelijk; `--stad` meet de hele stad), `scripts/world/terrain_hoogte_audit.mjs` (op de gebouwde tegels: sprongen, voegen, hellingen, vaste bruggen over vaarwater),
  `network_drive_test.mjs --terrain` (`--zflat` voor de vlakke profielen). Beelden: `scripts/qa/brug_beeld.mjs --plekken=<json> --url-flags=terrain`.
- **Wat ontbreekt voor standaard:** de wanden (barrières, bakwanden) in absolute hoogtes bouwen (nu klopt het raam bij het lezen, niet bij het bouwen: bij een knoop van dekken met
  verschillende basis kan een vangrail op de verkeerde rand staan, de laatste mislukte ritten); water, kade, gras, hekken, spoor en daken op het reliëf; de AHN-rasters in de
  hoofdmap (`data/world/ahn`, nu alleen in de werkboom van deze pas).

## Samen spelen (issue #95)

Samen spelen is een gewone modus in het pauzemenu (Spel > Samen spelen), niet achter een
dev-vlag. De canonieke regels staan in
[.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md) en
[../docs/MULTIPLAYER-VISIE.md](MULTIPLAYER-VISIE.md); de spelerskant in
[SAMEN-SPELEN-HANDLEIDING.md](SAMEN-SPELEN-HANDLEIDING.md) en de gastregels in
[COOP-GAST.md](COOP-GAST.md). In het kort:

- 4-16 spelers (standaard 8, door de host instelbaar); de host draait de wereld en is de
  enige die spelers kan verwijderen (#439). Iedereen is verder gelijkwaardig.
- Iedereen speelt lokaal zijn eigen hoofdrol en houdt eigen geld, verhaal en bezit
  (#429, #455); er is geen coöp-save.
- Een sessie is standaard besloten; alleen de host maakt hem zelf openbaar, na de
  #438-melding (#556). De kamercode gaat eenmalig versleuteld mee (ECDH + AES-GCM, #583).
- Alleen spelen is een sessie van één (#554, ADR 0024); de oude lokale twee-speler-test
  (`?coop`, `coop.js`) bestaat nog als dev-pad en is geen spelersroute.
- Netwerk: WebRTC met openbare STUN/signalering via openbare brokers; alle servers in
  `game/js/net/netconfig.js`. Testbank: [COOP-TESTBANK.md](COOP-TESTBANK.md).

## Simulatielagen en worker (#18, #58)

Standaard aan. Uitzetten: `?zonderlagen` (doelaantallen en afstanden terug naar de oude vaste waarden) en `?zonderworker` (geen simulatie-worker).

- **Lagen** (`simlagen.js`): vol (< 150 m auto, < 70 m voetganger) = echte entiteiten; vereenvoudigd = denkt om de 3 frames (alleen wandelaars); abstract en weg = niets. Het doel per streek en uur komt uit het model; de spawnring van auto's loopt tot 1,15x de vollaag, zodat het aantal ontmoetingen dicht bij het oude pad ligt.
- **Worker-contract voor voetgangers** (`simambient.js`): wie als ambient agent naar `simkernel.js` mag (`isAmbientPed`) en waar op een voetpad hij staat. Zonder `Worker`, onder `?storytest` of met `?noworker` draait `simhost.js` dezelfde kern op de hoofdthread.
- **Beperkingen:** de echte AI (`vehicle.js`, `pedestrians.js`: politie, misdaad, botsingen, missies) blijft op de hoofdthread; de worker is nog niet door `main.js` aangeroepen, dus het scheelt nog geen frametijd. `AbstractPool` is niet aangesloten. Spiegelmeshes en de overdracht Vehicle/Pedestrian <-> agent in het spel zijn niet gebouwd. Dichtheden zijn geschat en niet visueel beoordeeld.
- **Controle:** `node scripts/simlagen_test.mjs`, `simworker_test.mjs`, `simambient_test.mjs` (deterministische headless populatiesimulatie, oud versus lagen). **Meten:** `node scripts/sim_meet.mjs [auto's] [voetgangers] [ticks]` (tijd per tick van de kern en heap; met `node --expose-gc` een zuiver geheugenverschil). De echte frametijd meet je met `?hitch` in het spel.


## Hooks

`window.__gfxPerf` (gfxprofile.js): de draw- en CPU-teller van de renderer, alleen in dev en de benchmark (naast `__cards`, `__audio`, `__heli`, `__home`, `__radio`, `__padel`, `__kermis`, `__carbid`, `__activities`, `__postgame`, `__flavour`, `__ommeland`, `__speech`, `__phonefeed`, `__cheats`, `__furniture`, `__discgolf`, `__pitchputt`, `__skatepark`, `__vliegschool`, `__heist`, `__flavour`, `__kermis`, `__carbid`, `__activities`, `__postgame`, `__ommeland`, `__flavour`, `__heist`, `__padel`, `__home`, `__furniture`, `__heli`).
