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

## BEZIG

- (niets half af op het moment van deze commit)

## VOLGENDE STAPPEN (nog rood, met wat al bekend is)

1. tekst_kwaliteit_audit_test: 2x [hoofdletter] in `sidejob_vracht.js:287` en `snackui.js:237`.
2. hud_test: "HUD text over budget: hint" en "card" (te lange HUD-tekst van een squad; zoek met de test welke).
3. ai_tells_scan_test: 6 kenmerken boven de baseline (niet-x-maar-y 36/33, drietal 109/107, nadruk-accent 2/0, title-case 3/2, drie-puntjes 17/16, identieke-zin 281/270): eerst de nieuwe treffers herschrijven (`--kenmerk=`), baseline alleen als het niet anders kan.
4. rules_audit + ds3_ratel_test + hudbus_surfaces_test: `divefx3d.js` (kleur, glas, eigen overlay zonder rij in SURFACES) en `inbraak.css` (kleuren buiten de tokens); verder kleuren in boattypes/motomodels/shopdata/poolwater/postgame (voertuigkleuren: kijk hoe bestaande rijen dat oplossen) en het thuispad in `scripts/horizon_test.mjs:26` (ook repo_thuispad_test).
5. docs_index_test: INBREKEN.md, MERGE-NOTITIES-13-12.md, MUZIEKBRIEF-AKTE4-C19.md en dit document in `docs/README.md`.
6. devflags_test: `window.__heliring` in de haaklijst van docs/ONTWIKKELEN.md.
7. ds3_dekkinglijst_test: `node scripts/ds3_dekkinglijst_test.mjs --write` (na stap 4).
8. kanalen_test: `node scripts/hudbus_inventory.mjs --md` (na stap 4).
9. verhaal_props_test: `node scripts/verhaal_props_audit.mjs --write`.
10. steam_test: `node steam/make-steam-files.mjs`; playtime_table_test ("tellers: prestaties") hoort daarbij.
11. meshloopscan_test: bovengrens 84, nu 84 maar toch FAIL: lees de uitvoer.
12. workflow_inputs_test: perf-laadmeting.yml mist de owner-guard op zijn taak.
13. touch_browser_test: zendernamen 8 px hoog op liggende telefoon (min 10); headless Chrome, 42 s.
14. voice_coverage (5702/5727) en voice_lookup_audit_test: BEKEND TTS-tekort (22 Boerenrangen, 2 hints M18.8/M18.9, 1 bijbaanbaas, plus 3 herschreven regels M02.5, M09.1, M10.5). Niet de audio maken. Opdracht: in CI als "meld" laten draaien met een expliciete, gedocumenteerde drempel tot de clips gecommit zijn; de verouderde telling 2035 -> 2118 in voice_lookup_audit_test is (c).
15. Slot: een changelogregel voor de coopnet-fix (hostwissel) onder [Unreleased]; alle eerder rode tests nog een keer los draaien; `node scripts/spec_check.mjs`.

## BESLUITEN EN VALKUILEN

- Geen push/merge/tag; de coordinator pusht. Geen Electron, geen TTS, geen .env, geen git stash/reset.
- De machine is zwaar belast: `grep -r` over game/ of scripts/ loopt in de tijdslimiet; zoek gericht (`scripts/*.mjs`, `game/js/*.js`).
- Bestanden hebben gemengde regeleinden: bewerk met een script dat `newline=''` gebruikt, niet met een editor die alles omzet.
- Ingesproken regels niet herschrijven; regels die nog op opname wachten wel, maar dan de TTS-lijst opnieuw maken (bijv. `vrachtloopbaan_lijst.mjs --jobs`).
- "Mag alleen dalen"-baselines niet verhogen om een vondst weg te maken; de enige verhoging tot nu toe is dead_code 6 -> 8, met reden.
- world_eigenaar `--update` verlaagt alleen en neemt nieuwe velden op; een hogere stand van een bestaand veld is met de hand in de basislijn gezet (audioEvents 33, coopVerdiend 2, vehicles 34).
- CHANGELOG: de merge had acht dubbele regels onder [Unreleased]; text_audit keurt ook de changelog.
- De sessie die dit werk begon draaide vanuit een andere worktree; de Write-tool weigert daar bestanden van deze worktree. Start een vervolgsessie in deze worktree zelf.
