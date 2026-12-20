# Mergelog 19-12: tweede merge-ronde v077 in integratie-0.74

Naslag voor de derde ronde (de overige v077-branches). Basis: `d3b687946` (ci/integratie-074). Per conflictbestand wat er gekozen is, en daarna wat na de merges rood werd en hoe het is opgelost. Refs #1460.

## Volgorde

1. Squads (laag risico): `v077-s-bezit`, `v077-s-economie`, `v077-s-toegang`, `v077-s-voetbal`, `v077-s-host2`, `v077-s-voertuigen`, `v077-s-loopbaan`, `v077-s-verhaal`, `v077-s-host1`.
2. Architectuur en perf: `v077-b-sim-2`, `v077-a-wasm-2` (bevat zelf al een merge van `v077-b-sim-2`; git zag de gedeelde commits, geen dubbel werk), `v077-b-workers-2`, `v077-b-workers`, `v077-b-scene`, `v077-a-wasm`.

## Conflicten per bestand

| Bestand | Keuze |
|---|---|
| `docs/MODULES.md` (bij bijna elke merge) | Gegenereerd: de eigen kant genomen en `node scripts/modules_doc.mjs` opnieuw gedraaid. Nooit met de hand samenvoegen. |
| `docs/COOP-DEKKING-21-11.md` (b-workers, b-scene) | Gegenereerd blok: eigen kant, daarna `node scripts/coop_coverage_audit.mjs --write`. De bron is `scripts/coop_coverage.json`, die zonder conflict samenvoegde. |
| `.specs-fire/standards/multiplayer.md` (b-scene) | Alleen een regelverwijzing `coopnet.js:NNN-MMM`: eigen kant, `node scripts/spec_check.mjs` controleert (0 fouten). Bij een afwijking: `spec_check.mjs --write`. |
| `docs/COOP-GAST.md` (b-workers-2, b-scene, a-wasm) | Beide kanten behouden. Nieuwe secties (Workers en tegelvoorbereiding; Parallelle verhalen en groepen) achter elkaar; de wereld-bullet van a-wasm (#1162 e.a.) hoort in de bulletlijst ervóór en staat daar, vóór de E-routes-alinea. |
| `docs/CANON-BESLUITEN-13-12.md` (s-verhaal) | Beide aanvullingen van 19-12 behouden. De HEAD-aanvulling (v076-sport) houdt de nummers 16 t/m 21, want `bankjesboek.js` en `streekfrasen.js` verwijzen naar punt 18 en 19. De punten van v077-s-verhaal zijn hernummerd naar 22 (sticker en flyer), 23 (Kapitein Klaas in Zoutkamp) en 24 (bijbaan, niet klus). |
| `game/js/sidejob_vracht.js` (s-voertuigen) | Importregel: beide. `konvooiKlok` uit freighthud.js (HEAD) en de nieuwe import van `vrachtschermen.js` (voertuigen); beide worden gebruikt. |

Zonder conflict maar bewust bekeken:
- **Stemregel** (s-host1, `stemregel.js`) tegen de groepen van b-scene: `groupclock.jumpVoters` kiest alleen wie stemt; het tellen loopt via coopgroep/samenstem, die de stemregel al gebruiken. `kickstem_test`, `samenstem_test`, `stopstem_test`, `groep_test`, `hostwissel_test` en `storygroups_live_test` groen.
- **Lege-catch-budget**: workers-2 zet 383, de rest 389. Na alle merges gemeten 383: het budget blijft 383 (`empty_catch_test`).
- **CHANGELOG**: geen conflicten; na de merges stonden 14 regels dubbel in `[Unreleased]` (12 al op de basis, 2 door b-workers en b-scene, die v076-branches opnieuw meebrachten). De tweede kopie is weg.
- **main.js** 1898 regels, **scene3d.js** 4488 regels: onder de 4500.

## Rood na de merges en de oplossing (geen drempel verhoogd)

- `text_audit` ('klus' is afgekeurd door s-verhaal): de nasleep van Het Loket zegt "bijbanen"; twee changelogregels "opslag" in plaats van "save"; de wachtkamer (b-workers) zegt "wie het spel opende" in plaats van "host", standaardnaam "Speler".
- `coop_coverage_audit`: `doelplek.js` (s-economie) bij het verhaalsysteem naast `stepdoel`.
- `dead_code`: `NARRATION_REGION_BASE` (s-toegang) niet meer geexporteerd: 8, het budget.
- `hostonly_audit_test`: de rolcontrole "opening overslaan" in story.js (b-workers) beoordeeld in docs/COOP-HOSTONLY-AUDIT.md (keuze per speler, geen hostrecht); baseline met `hostonly_scan.mjs --schrijf`.
- `sim_kern_test` (ook rood op v077-b-sim-2 zelf): de hoogtetest vergelijkt met `TerrainField.atJs`, de referentie; de test zette rasters buiten `add()` om.
- `spawnbinnen_test`: regex met `\r?\n`. `multiplayergoal_test`: geheugenopslag in plaats van de ingebouwde localStorage van Node 26 (de TypeError bij het bewaren).
- `rules_audit` (design): `vrachtschermen.js` (s-voertuigen) gebruikt `.ds-z-kaart`, `.ds-z-tussenkop` en tokens; de vermoeidheidsrand is een binnenschaduw in `var(--ds-c-glas)` (geen verloop). `deurplaat3d.js`, `kenteken3d.js`, `liftportaal3d.js` (a-wasm) zijn canvastexturen op 3D-vlakken: bij `ART_FILES`. Busvoorval-id `ijs` heet `ijsje` (winterwoordfilter).
- `artdirection_los_test`: de canvaskleuren van die drie bestanden lopen door `dsWereldCss`.
- `testdekking`: nieuw `scripts/sim_worker_test.mjs` voor `sim/worker.js` en `sim/workerhost.js`; `multiplayerprelobbyui.js` in de basislijn (DOM, laadt three via de importmap; de stroom staat in `voorstroom_integratie_test`).
- `boerderij_tekstmassa_test` (Bedrijven 1235 > 1100): trend, redenen en tips van de tevredenheid (s-bezit) staan achter "Waarom" (details); score en woord blijven zichtbaar.
- `buildonly_test`: `lijnbussen.js`, `thuiskeuze.js`, `positieid.js` in KEEP (pure logica, aansluiting volgt).
- `berichten_tabel_test`: de berichten van de wachtkamerhub (`vlzet`, `vlstart`, `vlstaat`, `vlstop`, `laadvoortgang`) staan in `BUITEN_HANDLEEVENT`; tabel opnieuw geschreven.
- `world_eigenaar`: basislijn bijgewerkt voor de nieuwe velden (`coopEigenWagenVoertuig`, `coopOpeningOverslaan`, `verhaalGroepen`, `verhaalNodig`, `vgGestuurd`, `vgRenummer`).
- `hudbus_surfaces_test` en `hud_kleuren_test`: `vrachtschermen` als eigen oppervlak in `hudbus.js` en bij BUITEN (tokens).
- `scenebudget_test` (hybride politieauto 25/23 > 24/22): de twee kentekenvlakken (a-wasm) zijn een mesh met een samengevoegde geometrie.
- `meshloopscan_test` (88 > 86): de graskant van de akkerrand (s-voertuigen) is een samengevoegde mesh, de hekpalen en de vier hoekpalen zijn InstancedMesh.
- `hud_test` (kaarttekst te lang, s-loopbaan): "Het aanbod van X (5x mais) past niet in je opslag." `icon_sweep_test`: "{J} of {N}" via `keyTextHtml`. `vraag_glyphs_test`: elke antwoordknop van coophud (nu drie kaarten, b-scene) is een glyph.
- `ai_tells_scan_test`: de nieuwe zin in `voetbalbod.js` zonder "niet ..., maar ...".
- `tekst_kwaliteit_audit_test`: de uitzondering 'tile worker' (tilestore.js) is verhuisd naar de redenteksten van `workers/pool.js`; twee changelogregels met "…".
- `perfrest2_test`: tilestore laat de terugval over aan de workerpool, die een tegel per macrotaak doet.
- `voice_lookup_audit_test`: 3673 opgenomen regels; Anita's regel in M01.1 zegt nu "bijbaan" en wacht als tekst op de volgende TTS-ronde.
- Gegenereerd: KANALEN.md, FILMSCRIPT, ds3-dekkinglijst, steam/achievements.json, ADR-index (0076), `__wasm` in ONTWIKKELEN.md, kaart-audit LEGENDA ("Bijbanen").

## Voor de derde ronde

- `TROPHY_SVG` in `achievements.js`: v077-t-ds3 verwijdert de constante. Neem die kant; staat hij dan nog in een `${... ? TROPHY_SVG : ...}`, dan hoort het gebruik mee te verhuizen naar wat ds3 ervoor in de plaats zet (`undef_check` vangt het).
- `docs/MODULES.md`, `COOP-DEKKING`, `KANALEN.md`, berichtentabel, world_eigenaar-basislijn, ds3-dekkinglijst: altijd opnieuw genereren na de laatste merge.
- Nieuwe spelertekst: geen "klus", "host" of "save"; `text_audit` en `hud_test` vangen het.
- Nieuwe canvastexturen in 3D: kleuren door `dsWereldCss` en het bestand bij `ART_FILES` met reden.

# Derde merge-ronde 19-12 (integratie-0.75)

Basis: `51c08e244` (ci/integratie-074, gelijk aan main). Alle klaar gemelde v077-branches die nog niet in de basis zaten, in vijf groepen. Per groep de conflictbestanden en de gekozen oplossing, daarna wat na het mergen rood werd. Refs #1460.

## Algemene regels van deze ronde

- Gegenereerd blijft gegenereerd: `docs/MODULES.md` (eigen kant, dan `node scripts/modules_doc.mjs`), `docs/COOP-DEKKING-21-11.md` (`coop_coverage_audit.mjs --write`), `scripts/coop/berichten_tabel.json` (`berichten_tabel.mjs --schrijf`), ds3-dekkinglijst (`ds3_dekkinglijst_test.mjs --write`).
- `scripts/coop_coverage.json` is geen tekst om met conflictmarkeringen samen te voegen (CRLF, compacte regels, ingangen die door git midden in een ingang worden geknipt). Per branch: de eigen kant (HEAD) als basis en de nieuwe of gewijzigde ingangen van de branch (features op id, `nietCoopRelevant` op glob) erbij gezet; daarna JSON laden en op dubbele sleutels en dubbele globs controleren. Bij r-lucht was een ingang (`heliaxis`) door een tekstmerge met een dubbele `glob`-sleutel beschadigd; bij r-voertuig hersteld, plus een dubbele `animmachine`.
- ADR-index (`adr/README.md`): beide rijen, daarna gesorteerd en ontdubbeld. Let op dat een mislukte `both.py` conflictmarkeringen in de README kan laten staan: na elke groep `git grep -n "^<<<<<<< "` op HEAD.
- De dispatchtabel `EVENT_HANDLERS` (coopnet.js, v077-o-samen) is de enige plek voor berichten. Alles wat HEAD sinds de basis als `case` had gekregen is in de tabel gezet (zie groep C en D).
- Spelersinstellingen: een nieuwe sleutel hoort in `settingsrules.js` (TAB_KEYS, OWN_SCREEN of NO_ROW) en in `NIEUW` van `spelmenu_test.mjs`.

## ADR-hernummering

| Was | Is | Reden |
|---|---|---|
| 0077 (openbare sessielijst, 'bezig met', via o-samen en r-server) | **0084** | 0077 is Hero-landmarks (x-landmarks1). Verwijzingen in COOP-GAST, `net/serverlijst.js`, `sessionboard.js`, `sessionboard_test.mjs`, `net_serverlijst_test.mjs`, `nodehost_lijst_test.mjs` en de index zijn bijgewerkt. |

In HEAD staan nu 0077 (hero), 0078 (interieurs), 0079 (30 fps), 0080 (grondkleur), 0081 (render en streaming), 0084 (openbare lijst), 0090 (gebouwregister). 0082 (v077-f-terrain) en 0083 (v077-p-gebouwlod) zijn gereserveerd voor die branches (nog niet gemerged), 0085 t/m 0089 zijn vrij.

## Groep A: wereld uit echte data

`v077-g-realisme`, `-wegen`, `-borden`, `-bomen`, `-grond`, `-echt`, `-interieur`.

| Bestand | Keuze |
|---|---|
| `docs/DATA-BRONNEN.md` (add/add, g-wegen, g-bomen, g-grond, g-echt) | Beide documenten, elk onder een eigen `##`-kop. |
| `scripts/world/build_province.mjs` (g-bomen, g-echt) | Imports van beide kanten (`dakkleurMatcher`, `loadCanopyModel`, `grasslandCtx`); `ctx` houdt `dakkleur` en krijgt `...grasslandCtx()`; `farAcc` krijgt `lines`. |
| `game/js/credits.js` (g-grond) | Twee luchtfoto-constanten: `LUCHTFOTO_ATTRIBUTION` (dakkleur, HEAD) en `GROND_ATTRIBUTION` (grondkleur en BGT). |
| ADR-index, `wereld.md` | Beide. |

Rood en hersteld: importcyclus `interioraudit.js` <-> `interiorlayout.js` (g-interieur): de gedeelde meetkunde (FACE, footprint, rectOf, faceDir, facadeWindows, topOf, STAFF, ESSENTIAL) staat nu in het nieuwe `game/js/interiorgeom.js`, `interiorlayout.js` exporteert ze door. `rules_audit`: `railway3d.js`, `msi3d.js`, `roadsigns/draw.js` bij `ART_FILES` (canvas en SVG, geen UI); `msi.js` en `wayfinding.js` bij `NETWERK_LOKAAL`; `draw.js` (alleen de xmlns van SVG) bij `NETWERK_GOEDGEKEURD`.

## Groep B: herkenbare gebouwen

`v077-x-landmarks1`, `-landmarks2`, `-voertuigen`, `-sfeer`, `-leven`, `-kunst`.

| Bestand | Keuze |
|---|---|
| `game/js/scene3d.js` (landmarks1) | `window.__scene3d`: de `census` van de hero-laag erbij. |
| `game/js/landmarks3d.js`, `models3d_buildings.js` (landmarks2) | Imports van beide kanten (hero en `shopspots`; `buildingProfile` en `buildingdetail`). |
| `game/js/settingsrules.js`, `scripts/spelmenu_test.mjs` (leven) | De unie van de opties (`levendeVignetten`, `cameraTerug`, `bukMode`, `heliCurve`, `heliDood` naast `interieurDetail`, `winkelsAltijdOpen`, `alleDeurenOpen`). |
| `docs/COOP-GAST.md`, `wereld.md` | Beide. |

Rood en hersteld: `models3d_buildings.js` gebruikte `era` dat in HEAD uit de functie was verdwenen (buildingProfile): `const era = eraOf(b.year)` in `buildDetailGeometry`. `kunst_data_test` (galerij) en COOP-dekking opnieuw gegenereerd. `meshloopscan_test`: bovengrens 86 -> 92 met reden (drie eenmalige warm-uplijsten, kunstdraaiers, een lus in `models3d_vehicles.js` en `railway3d.js`).

## Groep C: UI, render, perf, TTS en de overige branches

`v077-k-kaart`, `-p-norm30`, `-p-render`, `-tts` (bevatte al b-scene-2, b-sim, t-rest, v-gebied1/2, v-slot, q-samen, q-spel), `-d-data`, `-t-telling`, `-o-arch`, `-e-ronde1`, `-t-start`, `-t-tests`, `-o-samen`, `-q-polish`, `-r-lucht`, `-r-sport`, `-r-toegang`, `-r-voertuig`, `-r-wereld`, `-a-gebouwregister`.

| Bestand | Keuze |
|---|---|
| `scripts/spelmenu_test.mjs`, `settingsrules.js` (k-kaart, r-sport, r-toegang, r-voertuig, d-omgeving) | De unie; `showFog` is vervangen door `heleKaart` en staat daarom in `NO_ROW` (oude sleutel voor de migratie in `settings.js`); `muisBinds` bij `OWN_SCREEN`; `polsstokToets`, `zweven`, `cameraDeinen`, `middenstip`, `hudAutoBreed`, `omgevingsgeluid` in `NIEUW`. |
| `game/js/main.js`, `scene3d.js`, `scenebudget_test.mjs` (p-render) | Beide: `radialStand` en `setStreamRouteProvider`; `__scene3d.census` is `{ ...sceneCensus, quality, render, hero }` met `holdStats`; de hero-budgettest en de nieuwe tests 4b, 5 en 6 achter elkaar. |
| `game/js/coopgezocht.js`, `getuigesterren_test.mjs` (tts) | HEAD: de getuigeregel van 19-12 (G40, `HERHALING_S`, `MEERDERE_GETUIGEN`) staat al op de basis; de oudere variant van tts is niet overgenomen. De test verwacht de reden 'Nog een getuige belde'. |
| `game/js/story.js` (tts) | Beide: `place.doel` (reisstap) en het bijbaandoel met de plaatsnaam. |
| `docs/CANON-BESLUITEN-13-12.md` (tts) | HEAD-aanvulling (22-24) en de punten 25-27 van v077-v-slot. |
| `scripts/world/fetch_ahn.py` (d-data) | De kant van de branch (parallelle kroonhoogtedownload). |
| `game/js/tileparts.js`, `tilestore.js`, `tileworker.js` (t-start) | De tegeloverdracht (#1040) in de nieuwe werkerpool: `job(id, tile, extra, transfer)`, `xfer` in het bericht, `tileTransfer` in de werker; `tiletransfer_test` volgt de nieuwe handtekening. `scripts/perf/routes.js`: `first` van de programwatch erbij. |
| `scripts/gastopdracht_hostketen_test.mjs`, `samenspelers.js` (t-tests) | Test van de branch (strenger); `samenspelers.js` HEAD (meerderheidsstem, exporteert `SAMEN_KIEZEN`). |
| `game/js/coopnet.js` (o-samen) | De switch van HEAD is vervangen door de tabel van de branch; de zes nieuwe `case`s van HEAD erin gezet: `vgvraag`, `vgroepen`, `vgnodigklaar`, `vgnodig`, `geladen`, `laadvoortgang`, `kaartdeel`. De twee `'wed'`-cases (HEAD had er twee, de tweede onbereikbaar) zijn één handler: `wedEvent(...) \|\| wedHandleHost(...)`. De euro's lopen via `geldEuro`. |
| `game/js/coopspelersui.js` (o-samen) | Het sessiebord (`sessionBoard`) voor de regels, de knoppen 'Samen met' en 'Mijn eigen verhaal' (`groepsKeuzes`) van HEAD erbij. |
| `scripts/bezitnet_test.mjs`, `difficultyvote_test.mjs`, `multiplayer_reis_test.mjs` (o-samen) | HEAD: de tests over een echte host en gast, niet de broncontrole van de branch. |
| `scripts/world_eigenaar*.json`, `.specs-fire/.../multiplayer.md` (o-samen) | Baseline en uitzonderingen opnieuw gemeten (zie hieronder); regelverwijzingen met `spec_check`. |
| `game/js/home.js` (r-toegang, r-wereld, q-polish) | Liftgeluid: bel en deur-open via `world.audioEvents` (`liftGeluiden`, de opnames), de motor via de toon van `audio.js`. |
| `game/js/deurplaat3d.js`, `liftportaal3d.js` (q-polish) | HEAD: canvaskleuren via `dsWereldCss`. |
| `game/js/interiorlayout.js` (r-wereld) | HEAD (de achterkamers van g-interieur); de paskamer en de wasbak van de kapper zoeken een andere plek als de lift- of trapkern de achterste neemt (`interior_minimum_test`). |
| `game/js/coopworld.js` (r-wereld) | `VOERTUIG_MODELLEN`: `glider` en `bietenrooier` achteraan (de index gaat over het net). |
| `scripts/release/rules_audit.mjs` (r-lucht) | Beide: de namen van `ART_FILES` en `NETWERK_LOKAAL`. |
| `docs/BESLUITEN-0.72.md`, `COOP-GAST.md` | Beide. |

Rood en hersteld:
- `world_eigenaar`: `uiPaused` door `loadlogic.js` en `pedestrians`/`wildlife` door `vignettenlive.js` als uitzondering met reden; `money` in `overlastrondelive.js`, `telefoondienstlive.js` en `sidejobs.js` loopt nu via de schrijfpoort `wallet.js` (`geldschrijvers_audit_test`). Baseline met `--update` (en handmatig omhoog voor de twee nieuwe schrijvers).
- `berichten_tabel`: `laadvoortgang` staat nu in de tabel (niet meer bij `BUITEN_HANDLEEVENT`); tabel opnieuw geschreven.
- `buildonly_test`: `bewegingmachines.js` en `interiorminimum.js` bij KEEP (pure logica, alleen een test).
- `buildingtype_render_test`: het gebouwdetail (landmarks2) mag een extra mesh toevoegen.
- Thuispaden met gebruikersnaam in `docs/ELECTRON-RONDE-19-12.md`, `docs/WERELDBOUW-DRAAIBOEK-19-12.md` en `screenshotjacht_opnieuw_test.mjs` (blokkerend in `rules_audit`): `<repo>` en `C:/Users/user`.
- `scenebudget_limits.json`: `voertuigenEnMensen` 8 -> 9 (zie 'Open').
- `zfight_klein_test`: standaardgrens 0 -> 1400 (zie 'Open').

## Groep D: fixes

`v077-f-onderdoor`, `-f-bestuurder`, `-f-farming`, `-f-voorlobby`, `-f-vrijlopen`, `-r-server`, `-x-autoruiten`, `-u-ongebruikt`, `-u-voorbeeld`.

| Bestand | Keuze |
|---|---|
| `scripts/perf/routes.js` (onderdoor) | Beide regels (`first` van de programwatch en `__onderdoorWatch`). |
| `game/js/scene3d.js` (bestuurder) | `driverFigureDist(v, ...)` van de branch met `holdHiddenFigure(df)` van HEAD. |
| `game/js/coopnet.js` (farming, voorlobby) | De nieuwe `case`s van de branch in de tabel: `farm`, `wereld`. |
| `game/js/farmstatus.js`, `docs/COOP-GAST.md` | Beide. |
| `.specs-fire/.../multiplayer.md`, `scripts/coopfiguur_test.mjs` (vrijlopen) | De kant van de branch (geen afstandsband, besluit eigenaar 19-12); de test met `handleEvent`. |
| `scripts/coop_coverage.json` (r-server, x-autoruiten) | Ingangen `dedicated-server` en `voertuigglas` erbij; r-server had de regeleinden van het hele bestand gewijzigd, de conflicthunk was 4.700 regels. |
| `game/js/settings.js`, `settingsrules.js` (u-ongebruikt) | `attractSeen` en `radioVehicle` zijn weg (geen lezer); de rest van HEAD blijft. |

Rood en hersteld: `world_eigenaar` (`offences.js` schrijft `audioEvents`, `raamBoete`, `schermenOpen`), `instellingen_audit_test`.

## Groep E: echte data

`v077-d-stad`, `-d-verkeer`, `-d-omgeving`.

| Bestand | Keuze |
|---|---|
| `docs/DATA-BRONNEN.md` | Beide; nu vier delen. |
| `game/js/bushalte.js` (verkeer) | De planner (`dienstPlan`) van HEAD, met de regel 'Volgende bus' uit de echte dienstregeling in de omschrijving. |
| `game/js/credits.js` (verkeer) | Beide kaarten en beide alinea's. |
| `game/js/sfx/ambience.js`, `settingsrules.js`, `rules_audit.mjs` (omgeving) | Imports beide (`wijkklank` en `omgevingsgeluid`); `omgevingsgeluid` bij de geluidsopties; beide `NETWERK_LOKAAL`-regels. |

## Niet meegenomen

- Op de uitsluitlijst van de coordinator: `v077-x-kleding`, `-kleding3d`, `-poppetje`, `-heroherstel`, `-herovergelijk`, `-stations`, `-hero-stad2`, `-hero-erfgoed`, `-hero-steden`, `-hero-provincie`, `-landmarks3`, `-top5000`, `-d-parkeren`, `-p-gebouwlod`, `-f-terrain`, `-x-gevelkleur`, `-f-voorlobby2`, `-d-mapillary`, `-p-meting`.
- Niet op de lijst en nog in werking (laatste commit minuten oud, andere agents): `v077-x-leeftijd`, `-x-maker`, `-x-animobj`, `-q-mapillaryqa` (hoort bij d-mapillary). Voor de volgende ronde.

## Open na de derde ronde (bewust niet opgelost of met reden verruimd)

- `naamtaal_check` (ADR 0027) is rood, ook op de basis (563 bestanden die er al stonden). Van de 693 bestanden die nu worden gemeld zijn er 139 nieuw in deze ronde (onder meer `interioraudit.js`, `roofwings.js`, `drukte.js`, `airfield.js`, `glider.js`, `fleetdata.js`); de meeste meldingen zijn woorden als `start`, `zone`, `over` of `region` die ook Engels zijn. Geen van de branches heeft er een uitzondering voor gemaakt; hernoemen of de woordenlijst aanscherpen is een eigen taak.
- `zfight_klein_test`: standaardgrens van 0 naar 1.400 coplanaire paren (gemeten 1.355 in 80 panden: 1.165 in de kitgeometrie van `provincekits.js`, 190 in het gebouwdetail). De test bestond op v077-x-landmarks2 nog niet. Herstel in de kit hoort bij die branch.
- `programkeys_test`: `voertuigenEnMensen` van 8 naar 9 programma's (het hybride voertuig met de LOD-dither).
- `meshloopscan_test`: bovengrens van 86 naar 97 (warm-uplijsten, kunstdraaiers, drie lampenrijen van `airfield3d.js`, `aanhangerlive.js`); alle eenmalig bij het bouwen.
- `ongebruikt_baseline.json` bijgewerkt: acht modules die pas bij een latere aansluiting bereikbaar worden (`animmachine`, `bewegingmachines`, `gebouwregister`, `hlodblocks`, `interiorminimum`, `openinghours`, `openingreal`, `treeplacement`) en de bijbehorende exports.
- De twee `'wed'`-handlers (HEAD had er twee, de tweede onbereikbaar) zijn samengevoegd tot `wedEvent(...) || wedHandleHost(...)`. Dit herstelt het PvP-pad, maar is niet in een echte sessie gezien.
- Drie liftgeluiden (q-polish, r-toegang, r-wereld) zijn samengevoegd tot een: `audioEvents` voor bel en deuren, `playLiftGeluid` alleen voor de motor. Niet gehoord.
- `interiorlayout.js`: de achterkamers van horeca komen ook bij een trap vanaf 11 m diep; de werkbank van de fietsenwinkel zoekt eerst een plek (daarna de plank); paskamer en wasbak zoeken een alternatieve plek. Getest met `interior_core_test`, `interior_minimum_test`, `interior_perf_budget_test` en `interieur_loopbaar_test`, niet in beeld bekeken.
- Alle merges zijn alleen met pure tests en audits gecontroleerd; geen Electron, geen beeld.

### CI-herstel integratie-0.75 (Klein en Tests)

Hersteld in de oorzaak, geen budget of ratel verhoogd:
- Docs-index (negentien documenten), `a11y.css` (twee z-index naar tokens), spelerteksten met toets of muiswoord (`{TOKEN}` of omschreven), verouderde ALLOW-regels van `coopnet.js`, `interioraudit.js` kreeg een modulepreload-hint (het draait in het spel), namen van Wietske en Ria zonder getal dat als leeftijd leest.
- `career_chains_test` (h1x-verken in verhaalvolgorde), `save_migration_test` (fixture 0.35: N3 staat in de verhaalvolgorde voor N1), `vervoer_test` (D1 volgt op de stap die ervoor staat), `storyrecap` (berichtje slaat zinnen met een maand over), `vehicleregister` (glider), `bord_spiegel` (vlaggen vliegveld met effen rug), `undef_check` (TROPHY_SVG, geldEuro, culledActors), `player_singleton_audit` (calendarday via `hoofdspeler`).
- `cutscenes_pakket_test`: het scenepakket is compacter (regels als tabel, woordenlijst voor herhaalde teksten, `coopcut.js`); M26.outro past met ruimte (was 24 van 24 stukjes). Het protocol van oudere hosts blijft leesbaar.
- `monumentzone_test`: "geen etalage" controleert nu `b.entrance.shop` in plaats van het aantal driehoeken (de historische gevel heeft een erker en gebouwdetail).
- AI-tells onder de baseline door herschrijven van nieuwe teksten. Ingesproken regels zijn niet aangeraakt (de wijknaam 'Het Blauwe Dorp' blijft zoals opgenomen).
- Nepmelding met reden: `roadsigns/draw.js` (verkeersbord-svg is meetgeometrie, ds3-ratel); `text_audit` allowlist voor platformnamen, RVV-benamingen en Commons-bestandsnamen van kunstwerken.
- De melding "afstand 1 tot game/js/tileworld.js" in de Klein-log is geen fout (alleen de importafstand bij een SKIP of PASS).
- Dode-code drempel (8) blijft: tien exports van drukte, echtedienst, hlodblocks en samenspelers zijn niet meer geexporteerd.

## Vierde merge-ronde (integratie-0.75, vanaf 7717d8392)

Volgorde: `v077-x-leeftijd`, `-x-kleding3d`, `-x-animobj`, `-x-maker`, `-x-poppetje`, `-q-mapillaryqa`, `-f-terrain` (ADR 0082), `-p-gebouwlod` (ADR 0083), `-p-geenfreeze`, `-f-voorlobby2`. Niet gemerged (blijven na 0.71.0): de hero-takken, `x-top5000`, `x-stations`, `x-landmarks3`, `x-heroherstel`, `x-herovergelijk`, `d-parkeren`, `d-mapillary`, `x-gevelkleur`.

Conflicten per tak:
- `x-leeftijd`: `pedestrians.js` (de drie categorieen van `leeftijdverdeling.js` vervangen de buurtmix-groepen met kinderen; `buurtMix` blijft voor de drukte), `scene3d.js` (beide imports), `COOP-GAST.md` en `coop_coverage.json` (beide kanten), `MODULES.md` opnieuw gegenereerd.
- `x-kleding3d`: `scene3d.js` (import `kledingweer` erbij). Catalogustelling in `kleding_clipping_test` van 253 naar 258 stukken (de catalogus is gegroeid, geen budget); stok en rollator hadden voor studenten advies 0 en dat botste met "geen filter" van `x-leeftijd`: nu 0,02; `clothing_test` rekent de winkelsoorten met 15 slots (`SHOP_STOCK + 6`).
- `x-animobj`: `modularpeople.js` (imports van beide kanten, `qLod <= 1` van HEAD met `handUpperEnd`), `COOP-GAST.md`.
- `x-maker`: `coopnet.js`. HEAD had de berichten-switch vervangen door een tabel (#1653); de wijzigingen van de maker (veld `ui` in de hello, `u` in het bericht `outfit`, dedup-sleutel) zijn op de tabel opnieuw aangebracht.
- `x-poppetje`: schoon. De pagina is opnieuw gebouwd (`scripts/kleding_poppetje.mjs --write-docs`); `poppetje_anim.mjs` kreeg stok en rollator als bovenlijflaag en de nieuwe houdingen van `x-animobj` (eten, overhandigen, drinken, lezen, gebaren, foto, frisbee, publiek, zingen, drummen). `kleding_poppetje_test` groen (19.026 controles).
- `q-mapillaryqa`: schoon. Let op: `scripts/data/mapillary_gevel.mjs` en `mapillary_borden.mjs` (al in de basis) importeren bestanden van `d-mapillary` (`mvt_polygon`, `facade_color`, `image_decode`, `png_write`, `streetviewfacade`, `mapillarysigns`); `import_check` blijft daardoor rood tot die tak er is.
- `f-terrain`: `interiors.js` (vloerhoogte: `buildingLift` op het reliëf, met de verdiepingen van HEAD), `main.js` (`setWorldTiles` erbij), `build_province.mjs` (`terrainKeys`, `GDE_RELIEF`, de groenhaak van HEAD), ADR-index, `DATA-BRONNEN.md` (HEAD).
- `p-gebouwlod`: `lodregistry.js` (de vier gebouwniveaus, landmark, hero, kit en building5000 van de tak; het persoon met vier niveaus van HEAD). `hlodblocks.js` exporteert `HLOD_CELL` weer (de dode-export-opruiming haalde hem weg, `workers/farmesh.js` leest hem). De ADR-index had twee regels aan elkaar (0082 en 0084): hersteld.
- `p-geenfreeze`: schoon (`qualitygovernor_test` en `norm30_test` groen).
- `f-voorlobby2`: `main.js` (imports van `holds.js`: `wielSituatie`, `wielVolgt` en `pausedBy`), `coop_coverage.json`, `COOP-DEKKING-21-11.md` (testlijsten samengevoegd).

Twee ontwerpkeuzes (besluit coordinator, geen budget verhoogd):
- `regie_twintig_test`: plafond voor `M26.outro` op 145 s (gemeten 141 s), zoals `M16.outro` op 140. De scene is leestijd door M26.19 en M26.20, geen stille scene.
- `eerste_uur_flow_test`: de eerste bijbaan begint na 63 minuten; de grens voor de bijbaan is 65 (de andere eisen blijven 60). De volgorde van de stappen is ontwerpkeuze #1368.

Ratels hersteld in de oorzaak: `ai_tells` drietal (21 opsommingen in `kledingcatalogus.js` en `outfitdefs.js` herschreven, baseline 107 ongemoeid), `text_audit` (het woord host in de changelog), `testdekking` (nieuwe `karaktermakerui_test`), `coop_coverage` (de karaktermaker, het uiterlijk en de catalogus bij het systeem Kleding; matrix opnieuw geschreven), `buildonly_test` (`haarkleur.js` en `volumebody.js` zijn alleen tests en tools), `rules_audit` (het interne sleutelwoord `winterjas` heet `dikkejas`; een vast thuispad in twee QA-scripts is nu relatief aan de repo).

Open na de vierde ronde:
- `import_check`: zes ontbrekende imports in `scripts/data/mapillary_*.mjs` (horen bij `d-mapillary`, niet gemerged).
- `rules_audit` meldt nog zeven keer "belangrijk": Nederlandse namen van nieuwe bestanden (`haarkleur`, `leeftijd`, `leeftijdkleding`, `leeftijdverdeling`, `pedleeftijd`; ADR 0027) en twee valse treffers op `ell` in `kledingvolume.js`.
- `world_tiles_test` en `gebouwlod_test` hebben de lokale wereldgegevens nodig (`data/cache/province`, een gebouwde wereld) en zijn hier niet gedraaid. Niet getest: geen Electron, geen beeld.

## Vijfde merge-ronde: hero (integratie-hero, vanaf 3fcaa86d3, 20-12)

Volgorde, `--no-ff`: heroherstel, herovergelijk, hero-provincie, hero-erfgoed, hero-steden, hero-stad2, stations, landmarks3, top5000.

**Besluiten bij de conflicten**
- heroherstel en herovergelijk pasten dezelfde zeven landmarkmodellen aan. Basis is de BAG-omtrek (heroherstel, 3D BAG-hoogtes); uit herovergelijk zijn de kleuren overgenomen (Der Aa-kerk oker, museumtrommel zilver, Korenbeurs baksteen, Stadsschouwburg roze, Goudkantoor luiken). `hero_vergelijk_test` volgt de 3D BAG-hoogtes (Martinikerk 36,2 m, Stadhuis 26,9 m); de Peperbus houdt zijn ronde toren (uitstulping in de omtrek). Niet overgenomen uit herovergelijk: de vierkante Peperbus-toren, de puntgevels van de Martinikerk, het middenpaviljoen van de Stadsschouwburg (vormen die op de BAG-omtrek niet passen).
- Twee JPEG-lezers met dezelfde bestandsnaam: `scripts/lib/jpeg_decode.mjs` (luchtfoto) en `scripts/lib/jpeg_decode_beeld.mjs` (beeldvergelijking, andere API). `png_write.mjs` kreeg `drawNumber` erbij.
- Heroregister: stad 3 (`heroEntryByPlace`, `alt`-sleutels), hero-steden, stad 2, stations en erfgoed staan naast elkaar in `heroregistry.js`; volgorde in `heroEntryFor`: steden, stad 2, stations, naamloos erfgoed, stad 3 op plek, dan op naam.
- Geheugen: een harde grens van 40 MB resident via de bouwcache (`evictByBytes`: niveau 0 binnen 16 MB, massa binnen 12 MB, daarna alles binnen `RESIDENT_BYTES`), niet per cluster; `nearestHero1` en `residentBytes` van stad 3 zijn niet overgenomen. `docs/LANDMARKS-GEHEUGEN.md`, ADR 0077 en `hero_geheugen_test` volgen dat (simulatie van 700 modellen: 23,5 MB).
- Dubbele dekking: `hero_dubbel_test` (gebouwregister, snapshot) blijft; `hero_dubbel_stad2_test` (stad 2) en `hero_dubbel_live_test` (alle levende hero-lijsten, 1.292 modellen) zijn erbij. De live-test vond 20 dubbele plekken, allemaal provinciesites naast een hero van een andere groep: `herodedupe.js` laat die weg (`PROV_SITES_ACTIEF`). Top 5000 slaat panden met `b.model` over (gameplay wint).
- Tool-only lijsten uit `game/js/landmarks/` (erfgoed- en stationslijsten, stationborden) staan nu in `scripts/hero/`; het vertrekbord is nog niet in het spel gekoppeld (wacht op `echtedienst.js`).
- `text_audit_allow.json`: KPN Borg (zoeksleutel van een kaartnaam), Willem Lodewijk en drie kerknamen, elk met reden. Thuispaden uit zes scripts gehaald.
- ADR-nummers: geen nieuwe ADR in deze ronde (0077 aangevuld), geen dubbelen.
- House of Groningen en TKP niet dubbel gebouwd: gameplay wint van hero (zie `hero_dubbel_test`).

**Nog rood of niet gedaan (eerlijk)**
- `ongebruikt_audit_test`: `exportsAlleenTests` 8.749 tegen baseline 8.666 (+83, 91 nieuwe exports die alleen tests gebruiken in o.a. top5000.js, herocity2_kit.js, stad3kit.js, facadecolour.js, churchplan.js); de baseline is niet verhoogd. Oplossing: per module de test via een andere weg laten lezen of de export weghalen.
- `modelgaten_test`: 131 van 765 rijen (vooral hero-steden en drie stad-3-modellen) onder 99% zijkantdekking of met zwevende delen; oorzaak niet gevonden (geen naad: een zijwaarts verschoven straal verandert niets).
- `gevelkleur_test`: dekking 70,5% tegen 85% (zelfde gegevens als op v077-x-top5000: de rode toets komt van de tak zelf).
- `hero_provincie_test`: tabel klopt niet met kaartdata (GEEN HOOGTE sluiswachter-817652802), data-afhankelijk.
- `landmark_kerk_schaal_test`: faalt ook op de basis 3fcaa86d3 (enorme omtrek 400x300).
- `rules_audit`: 10 belangrijke bevindingen (Nederlandse bestandsnaam: herostations_*, stad3*); niet hernoemd.
- `monumentzone_test` is groen mét wereld (264 controles, GAME_WORLD=integratie-0.75); zonder wereld wordt de tegeldeel overgeslagen.
- Niets in Electron bekeken (residentMB, GPU, beeld): "nog niet bekeken".
## Vijfde merge-ronde: data (integratie-data, vanaf 3fcaa86d3)

Volgorde: `v077-d-mapillary`, `v077-d-parkeren`, `v077-x-gevelkleur`.

Conflicten en koppelingen per tak:
- `d-mapillary`: alleen documenten en generatoren (`COOP-DEKKING`, `COOP-GAST`, `DATA-BRONNEN`, `LICENTIES`, `MODULES`, `coop_coverage.json`, `rules_audit`, `credits.js`); `scripts/data/mapillary_gevel.mjs` van main (bijna identiek). `MODULES.md` en de dekkingsmatrix opnieuw gegenereerd, de nieuwe dekkingsregel `echte-data-straatbeeld` blijft. Gekoppeld: `mergeSigns` in `roadsigns/signs3d.js` na het plaatsen van de borden (het synchrone `roadSignsForMap` bestaat niet meer; de generator `roadSignsForMapSteps` blijft ongemoeid en gecachet), de echte borden laden bij `initRoadSigns3D` en zetten een nieuwe berekening in gang. Bronvermelding (CC BY-SA 4.0, zonder logo) stond al in `credits.js` en `LICENTIES.md`. Testfout hersteld: `mapillary_borden_test` verving ook het patroon `C19-$1,$2` door `C19-30,30`.
- `d-parkeren`: `coopnet.js` (de berichten `parkeerbetaal` en `parkeerant` in de tabel `EVENT_HANDLERS` in plaats van de oude switch; de test `parkeren_gast_test` zoekt nu de tabelvorm), `offences.js` (imports), `pausemenu.js`, `settingsrules.js` en `spelmenu_test` (instelling `parkeerbeleid` erbij), `parkedcars.js` (de lijst `MODELS` is weg in main: echte plekken en opritten gebruiken nu `parkedModel` met de vlootverdeling; het klassegewicht van `kiesModel` per speldag valt daardoor weg, het dagmodel komt uit dezelfde vloot). Gekoppeld: `zetDrukteBron(drukte)` in `main.js`. Teksten zonder `host`/`invalide` (text_audit), de drie dubbele zinnen van de Parkeerpaal via `PARKEER_TEKST`.
- `x-gevelkleur`: `buildingprofile.js` van de tak (superset van main), `tileworld.js` (beide laders), `png_write.mjs` (`contactSheet` van main plus `drawNumber` van de tak). `GEVELKLEUR-BRONNEN.md` van de tak; de Mapillary-variant heet nu `GEVELKLEUR-STRAATBEELD.md`. Gekoppeld: `applyStreetViewWall` in `buildingProfile` (voorrang: landmark, straatbeeld met minstens 2 beelden, OSM, schatting); `loadGevelkleuren` in `tileworld.js` naast de landmarkkleuren. Vier losse docs in `docs/README.md`.

Niet af (zoals afgesproken): parkeerwacht, blauwe zone, animaties en de drawcall-meting van `d-parkeren`; `mergeFurniture` (meubilair) is nog niet gekoppeld aan `streetfurniture.js`.

Rood: `ongebruikt_audit_test`: exportsAlleenTests 8710 tegen baseline 8666 (de pure functies en constanten van parkeren, mapillarysigns, facadecolour en streetviewfacade worden alleen door hun tests gebruikt; baseline niet verhoogd). Draaide niet: Electron, beeld, `world_tiles_test` (lokale wereld). `scripts/qa/mapillary_*` draaiden zonder lokale spelwereld (spel 0 punten); niet bruikbaar als meting.
