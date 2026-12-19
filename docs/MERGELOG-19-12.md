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
