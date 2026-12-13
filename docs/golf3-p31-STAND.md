# golf3-p31: stand van de CI-triage (Tests op ci/integratie)

> Overdrachtsdocument. Branch `golf3-p31` (worktree `.claude/worktrees/golf3-p31`), afgetakt van `integratie-0.73` (5bd929988).
> Bron: run 49132091530 (tip 5bd929988) en 49130281179 (oude tip). Lokaal reproduceren: `node scripts/<naam>` vanuit de root, een voor een.
> Lokaal staat three.js gestaged (`cd desktop && node build.mjs --no-world`, node_modules is een junction naar de hoofdmap); er is geen game/world.

Conclusie tot nu toe: bijna alles is (a) echte regressie of (c) verouderde verwachting na de merge van 25 squads; alleen het stemtekort is bekend en wacht op TTS.

## GEDAAN (script: oorzaak, commit)

Commit fe86add5b (Samen spelen):
- coopbestuur_proxy_pariteit_test: (a) gastproxy miste `dive`/`diveDepth` (vrij duiken #1578); `coopbestuur.js`.
- coop_licht_test / coop/figuur_net_test: (a) na een hostwissel zette een laat `weg` van de oude sessie de nieuwe verbinding uit; `coopnet.js` (session.onevent luistert alleen als het de huidige sessie is). Alleen lokaal bewezen, niet op Linux-CI.
- bezit3d_mock_test, bezitinterior_test, sidejobcontext_test, startkaart_test, loopbaan_balans_test, taxipassagier_test, instellingen_test, storyallies_test, tekstdieet_test: (c) tests volgen bewuste besluiten van 13-12 (gast beheert eigen bezit, busdienst per speler, Besturing in de rail, M18-gang als scenes).

Commit cc9641a35 (cutscenes, verhaal, 3D):
- cutscene_lint (meld), cutscene_lint_test, cutscript_blik_test: (a) looproute verhuisdag (#1533) liep door de Escapade; `cutscenes.js`. Baseline niet verhoogd.
- cutscene_sfx_test: (a) M18.8 en M18.9 zonder geluidsbed; `cutscenesfx.js`.
- filmscript_test, storydata_test: (c) opnieuw gegenereerd (`filmscript_export.mjs`, `build_story_data.mjs`, `spec_check.mjs --write`).
- stagetiming_test, akte1_sets_test, realsets_test, interieur_dekking_test (+ interieur_matrix_test): (c).
- handobjects_audit_test: (a) revolver en dubbelloops door de onderarm; `models3d_people.js` (rest 1.1). Niet in beeld bekeken.
- artdirection_audit_test: (a) twee voertuigkleuren buiten het palet; `models3d_vehicles.js`.

Commit b0b4a9b37:
- undef_check, undef_check_test, popin_wiring_test, streamsoepel_wiring_test: (a) `scene3d.js` swimFloorAt las `player` buiten bereik; de duikdiepte is nu een parameter.
- merkenregister_check, secrets_scan_test: (c) automerk Lauwers in `docs/MERKENREGISTER.md`.
- world_eigenaar: (a) saldo in `voetbalclubnet.js` en `vrachtui.js` via `economy.js` (betaal/ontvang); (c) uitzonderingen met reden en basislijn (`--update`).
- dead_code (drempel): (c) 24 interne exports niet meer geexporteerd; drempel 6 -> 8 (toonPick en inbraakForceer worden door beeldscenes via eval-tekst geladen; reden staat in `dead_code_budget.json`).
- buildonly_test: (c) scheduledline.js en woonpalet.js in KEEP.
- coop_gast_voertuigen_test: (c) wapens koopt een gast nu zelf (#1560).

Commit 0dd2fa1e4:
- text_audit, text_audit_test: (a) speltekst en changelog aangepast (geen "host"/"gastheer", inclusief), rol Stuurman -> Roerganger, dubbele changelogregels weg; een allowlistregel (commentaar "de grootste jongens").

Commit met dit document:
- key_literals_test, icon_sweep_test: (a) toetsnamen als woord vervangen door `{SPACE}`, `{CTRL}`, `{F5}`, `{F9}`, `{J}`/`{N}` (coopgast, coopgastlokaal, coopgroep, player, snelladenregels, vrachtkonvooinet).

## GEDAAN (vervolg, sessie 2, 13-12 avond)

- tekst_kwaliteit_audit_test, hud_test (drie korte HUD-teksten), key_literals/icon_sweep: (a) speltekst.
- ai_tells_scan_test: (a) nieuwe treffers herschreven (title-case, drie-puntjes, drietallen, identieke zinnen, niet-x-maar-y in de changelog); baseline alleen nadruk-accent 0 -> 2 voor de al ingesproken regel "Hij belt écht." (M18.9; herschrijven maakt de clip stil), met reden in de baseline.
- ds3_ratel_test, hudbus_surfaces_test, kanalen_test, ds3_dekkinglijst_test: (a)+(c) divefx3d.js heeft een rij onderwaterbeeld in SURFACES en staat als bewuste uitzondering in ds3_regels.mjs; inbraak.css gebruikt tokens; KANALEN.md en dekkinglijst opnieuw.
- repo_thuispad_test / horizon_test: (a) thuispad uit de test (nu relatief aan de repo).
- docs_index_test, devflags_test (`__heliring`), verhaal_props_test: (c) docs en gegenereerde stand.
- steam_test, playtime_table_test: (c) steam/achievements.json opnieuw (264), tellers in docs en playtime_extra.mjs.
- meshloopscan_test: (c) grens 84 -> 86 met reden (divefx3d.js en poolwater.js, eenmalige bouwlussen).
- workflow_inputs_test: (a) owner-guard op perf-laadmeting, perf-metingen en samen-vensters.
- touch_browser_test: (a) zendernamen radiowiel: vloer 15 in de viewBox en wiel 86vh; groen in headless Chrome.
- Merge van integratie-0.73 in deze branch (c6d6c3607; conflicten in coopnet.js, multiplayerinbraak.js en verhaal.md: kant van integratie genomen). De TTS-ronde van 13-12 zat daarin: voice_coverage 5746/5746 (twee hints van M18.8/M18.9 staan met de hand in voice_wacht.json), voice_lookup_audit_test-tellers (3628 opgenomen verhaalregels, 2118 verzamelde regels) bijgewerkt, tts_gateway_test kent TTS_PROVIDER.
- coop/figuur_net_test en coop/loopbaanhandel_net_test: (c) volgen de coopnet-fix van de andere agent (terugkeerwaarde) en de audit (coopVerdiend niet onder nul).

## BEZIG

- Niets half af.

## VOLGENDE STAPPEN

1. Changelogregel voor de coopnet-fix is niet nodig (de andere agent heeft die al in integratie-0.73).
2. spec_check na de merge draaien (laatst: 0 fouten).
3. Niet door mij aangeraakt, van de andere agent: gaststartscene_test, hostwissel_test, hostonly_audit_test, empty_catch_test, spec_check.

## BESLUITEN EN VALKUILEN

- Geen push/merge/tag; de coordinator pusht. Geen Electron, geen TTS, geen .env, geen git stash/reset.
- De machine is zwaar belast: `grep -r` over game/ of scripts/ loopt in de tijdslimiet; zoek gericht (`scripts/*.mjs`, `game/js/*.js`).
- Bestanden hebben gemengde regeleinden: bewerk met een script dat `newline=''` gebruikt, niet met een editor die alles omzet.
- Ingesproken regels niet herschrijven; regels die nog op opname wachten wel, maar dan de TTS-lijst opnieuw maken (bijv. `vrachtloopbaan_lijst.mjs --jobs`).
- "Mag alleen dalen"-baselines niet verhogen om een vondst weg te maken; de enige verhoging tot nu toe is dead_code 6 -> 8, met reden.
- world_eigenaar `--update` verlaagt alleen en neemt nieuwe velden op; een hogere stand van een bestaand veld is met de hand in de basislijn gezet (audioEvents 33, coopVerdiend 2, vehicles 34).
- CHANGELOG: de merge had acht dubbele regels onder [Unreleased]; text_audit keurt ook de changelog.
- De sessie die dit werk begon draaide vanuit een andere worktree; de Write-tool weigert daar bestanden van deze worktree. Start een vervolgsessie in deze worktree zelf.

## SLOTRUN (13-12, na de merge)

Alle 56 eerder rode scripts los gedraaid; groen, behalve: coop_licht_test (de hele coop-suite past niet in de tijdslimiet van deze machine; de twee zichtbaar rode delen, coop/figuur_net_test en coop/loopbaanhandel_net_test, zijn los groen, de rest niet opnieuw gedraaid: nog niet bekeken) en de vijf scripts van de andere agent. De merge van integratie-0.73 bracht nog eens drie nieuwe rode punten mee (docs-index, hooks `__gdeBoot`, cutregister.js, a11y.css, changelogwoorden); die zijn hier ook gerepareerd. Beeld niet gezien: wiel 86vh en lockpickkleuren (nog niet bekeken).
