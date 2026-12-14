# golf15-verificatie: stand

Branch golf15-verificatie = integratie-0.73 + lokale merges van golf14-voertuigen, golf14-restant en golf14-ui-wereld (geen conflicten, niets gepusht). Verificatieronde 14-12 (eigenaarsbesluit 20): Electron en beeld, pc rustig, geen andere agents. Build: `desktop/build.mjs` met de prebuilt wereld van golf3-f6-schermen (18:23 gisteren), dus NIET de wereld van deze branch: wereldgebonden uitslagen (vaarnet, zeldzame audits) zijn daardoor met voorbehoud. `data/cache` stond als junction naar de hoofdmap (alleen lezen).

## Uitslag per onderdeel

### 1. Zware wereldchecks (`test_all --fase=zwaar`, aangevuld met losse runs)
Geslaagd: seat_audit, placement_audit-provincie, prop_conflict_audit (+test), world_audit, interior_audit, bridge_support_test, world_misplaced_test, mission_prop_audit, park_road_audit, prop_water_audit, water_layers_audit, kruising_water_audit, province_water_audit, landmark_audit, overlap_check, randaudit, height_audit, terraincache, terrain_pariteit_stad, railprofile, perron_audit, drive_audit, bus_audit, junction_sim_test, network_drive_test, ring_probe (los, 475 s, 0 vaste obstakels), placement_audit-stad (los), clearance_audit (los, 482 s), hull_route_audit, hedge-, tegel_afstand-, gaten_*-, cutscene_sets-, bridge_province-, swim-, kerk- en hedge_tile-audits.
Rood:
- `pad_input_audit`: toets '-' (snelheid vasthouden, player.js) heeft geen padknop. Oorzaak: nieuwe functie zonder PAD_MAPS-regel; commentaar op #1664.
- `vaarnet_province_test` en `vaarnet_na_wereld`: vaarnet_fixes.json/vaarnet.json "loopt achter op de wereld" (3560 gaten tegen 3560). Waarschijnlijk omdat de prebuilt wereld niet van deze branch is; niet beoordeeld. Hoort bij een run met verse wereld.
Time-out in de eerste run, daarna los groen: ring_probe en placement_audit-stad (300 s was te krap bij gelijktijdige belasting).
Niet beoordeeld: `province_test` liep na 60 min nog (limiet 90 min) en is door mij gestopt, dus province_detail_test (in de eerste run zonder data/cache in 0,1 s groen, niet te vertrouwen) en de stappen erna zijn alleen los gedraaid waar hierboven vermeld; terrain_audit en terrain_hoogte_audit SKIP (geen AHN-rasters); de laatste kleine audits (markt, mesh, missiongoals, overhang, passage) en de losse vaarnet-oorzaak zijn niet afgerond (zie onderaan).
Losse Node-tests rond #1699/#1700 op de prebuilt wereld: bruggenrace_haalbaar_test 20/20 (op de lijn 348 s, goud 422 s, limiet 720 s), bruggenrace_test 9/9, vaar_glijden_test 8/8, vaarroute_woonboot_test ok (114 woonboten, 65 vaarroutes, geen lijn door een woonboot), furniture_test 50/50.

### 2. Electron-verhaaltest (`--story-test`, 45 stappen, 10 min)
Eerste run: FAIL met 2 punten.
- TypeError in `streetfurniture.js:417` (`m.pts[0][0]` bij een OSM-rij met lege pts-lijst), afgevangen door framesafe maar zichtbaar als rode melding "Er ging iets mis" over het missiebeeld (08-M15, event-mugging, meer). Gefixt in f8a3c68ec met test. In een tweede run op een verse stage is de console-check groen en de melding weg (in beeld gezien).
- Check "new arc: the radio is not ducked when no mission or conversation runs" faalt (twee keer, reproduceerbaar): er loopt dan een gesprek boer:N5.2. Geen NaN-waarschuwingen in geometrie (0). Issue #1704.
Let op: `test_all` start Electron zonder werkende profielmap als %TEMP% niet schrijfbaar is; ik zette TEMP en TMP naar `.scr/tmp`.

### 3. Beeldscenes
Zie de HTML-pagina (docs/verificatie wordt niet bijgehouden; pagina staat in het scratchpad van de sessie, 9 MB, 19 beelden met oordeel).
- Goed: woningbord Woningen (koop en huur), kaartlaag Te koop, Euroborg van boven, voetbalveld zijlijn en hoog, h3-rollenbank, lockpickbalkje, scene-h3-koos, race- en woonbootbeeld.
- Twijfel: golf9-uitzending-zijlijn (geen uitzendbalk in beeld), rollenbankpaneel overlapt cameraknoppen op 1280x720, koopwoningen allemaal 260 m2/8 kamers (#1705).
- Fout: voetbal-euroborg-binnen-oost (camera buiten), scene-veldvoetbal (plein, geen veld), samen-heli-gast (geen heli), p12-vaarlijn ("geen boot gemaakt"), p07-inbraak-bewoner en -neer (leeg grijs interieur), p07-inbraak-deurprompt ("woning werd niet live"). Issues #1702 en #1703.
Beeldservice-fout gevonden en gefixt: 35 scenes in scenes.json hingen op `await new Promise(r=>setTimeout(...))` omdat `clip.page.js` de timers op een virtuele klok zet; vervangen door `advance`. woningbord-scenes stonden op de oude tab Te koop (nu Woningen).

### 4. Elfbruggenrace en woonbootroute in Electron
- Elfbruggenrace (#1699): `scripts/bot/bruggenrace_echt.page.js` (spelbot, alleen w/a/d, 9 m/s, solo tegen Jelle): alle 12 controleposten gehaald, finish na 430 s speltijd (zilver, limiet 720 s). Tijden: 30, 67, 86, 108, 150, 201, 237, 268, 336, 361, 408, 430 s. Niet door een mens gespeeld.
- Woonboten (#1700): `scripts/bot/woonboot_echt.page.js`: 3 van 3 proeven langs een woonboot gehaald in 8 tot 11 s, langste stilstand 1,8 s. Beperking: slechts 3 van 32 woonboten hadden vrij water voor de proef (de rest viel af op mijn eis dat begin, doel en tussenpunt open water zijn); de uitkomst is dus een steekproef.

### 5. fps-meting
Eén meting op het eind, toen de zware checks gestopt waren (belasting 0,00): `PERF_ONLY=foot,ring PERF_DUR=20000 node scripts/perf/run.mjs golf15`, 1920x1080, gpu-timer aan, één run. foot: gemiddeld 52,6 ms, p95 66,7 ms, max 183 ms, GPU 37,9 ms; ring: gemiddeld 54,8 ms, p95 83,2 ms, max 167 ms, GPU 39,7 ms. Beide boven de norm (p95 37 ms, ring tijdelijk 52 ms; ADR 0037) en GPU-gebonden. Er is geen vergelijkbare baseline (perf-baseline.json is leeg) en dit is één run op één machine met de prebuilt wereld; zie het als een signaal, niet als regressiebewijs. Ruwe uitvoer: .scr/perf in de worktree (niet in git).

## Gedaan in de branch
- f8a3c68ec: streetfurniture.js (lege pts-lijst), test in furniture_test.mjs (50/50).
- 07a5daf14: scenes.json (setTimeout naar advance, woningbord-tab), `scripts/bot/bruggenrace_echt.page.js`, `scripts/bot/woonboot_echt.page.js`.
Niets gepusht; de CI-run op ci/integratie is niet aangeraakt.

## Issues
Nieuw: #1702 (inbreken: leeg interieur), #1703 (beeldscenes tonen niet wat ze beloven), #1704 (verhaaltest radio-check), #1705 (woningbord 260 m2/8 kamers).
Commentaar met "In beeld gezien op 14-12": #1409, #1115, #1401, #1686, #1098 (label wacht-beeld weggehaald, kaartlaag Te koop goed gezien), plus #1699, #1700 (echt gevaren) en #1664 (padknop '-').

## Open
- `province_test` afmaken en vaarnet-checks opnieuw op een verse wereld van deze branch.
- Padknop voor '-' (snelheid vasthouden) in PAD_MAPS, of een reden in ZONDER_KNOP van pad_input_audit (#1664).
- p07-inbraak-deurprompt, scene-veldvoetbal, samen-heli-gast en p12-vaarlijn eerst oplossen voordat ze als beeldbewijs dienen.
- Nog niet bekeken: een echte speler die huurt/koopt/verhuist in het woningbord, een wedstrijd in de Euroborg met publiek, de inbraakbewoner in beeld, de rollenbank in een echte run.
