# Testrapport 20261116-065044

## Samenvatting

- 2 items mislukt: 672 geslaagd, 2 mislukt, 0 over de tijdslimiet, 283 niet gedraaid.
- Nieuw sinds de vorige run: 2 (test:vehicle_zfight_test.mjs, test:voicetiming_test.mjs).
- Fasen niet gedraaid: zwaar, electron.
- Niemand heeft dit rapport of deze beelden met eigen ogen bekeken: een geslaagde beeldcheck zegt alleen dat een beeld niet zwart, leeg of ongeldig is en niet sterk afwijkt van de vorige run, niet dat het er goed uitziet.

## Licht (modules, audits, tests)

Duur 4m56s. 672 geslaagd, 2 mislukt, 0 timeout, 283 niet gedraaid. Geen vorige run om mee te vergelijken.

**Nieuwe fouten:** `test:vehicle_zfight_test.mjs`, `test:voicetiming_test.mjs`

### Mislukt

| Item | Status | Duur | Wat |
|---|---|---|---|
| test:vehicle_zfight_test.mjs | FAIL (nieuw) | 0.2s | FAIL: zfight_audit eindigde met 1 (node:internal/modules/customization_hooks:417:10) FAIL: zfight_audit eindigde met 1 (node:internal/modules/customization_hooks:417:10)     at ModuleLoader.resolveSync (node:internal/mod |
| test:voicetiming_test.mjs | FAIL (nieuw) | 0.1s | FAIL de cinematic speelt met dezelfde duur en regels FAIL de cinematic speelt met dezelfde duur en regels FAIL de gasten krijgen dezelfde geplande tijden (#711) FAIL prewarm en naamkaarten gebruiken dezelfde tijden voice |

Oorzaak per mislukt item (register in scripts/lib/testoorzaken.mjs):

- `test:vehicle_zfight_test.mjs`: oorzaak nog niet onderzocht
- `test:voicetiming_test.mjs`: oorzaak nog niet onderzocht

### Eerder instabiel of onterecht mislukt (nu niet)

- `voice_coverage` (PASS): bug, dead_code.mjs haalde `export` weg bij JOB_LINES; voicelines_collect zocht op die tekst en crashte (marker not found). Zoekt nu ook zonder export.
- `test:activiteitenspots_test.mjs` (PASS): verouderd, op de nieuwste main groen; de eerdere fout (19 activiteiten) was al verholpen door andere commits (niet nader onderzocht).
- `test:bus_route_test.mjs` (SKIP): bug, overlayhold.js startte bij het importeren een setInterval van 150 ms die Node open hield: de test was klaar maar het proces sloot niet af (TIMEOUT). Timer is nu unref'd.
- `test:country_vehicles_test.mjs` (SKIP): verouderd, Eelde ligt in Drenthe, buiten de provincietegels (nu Haren); het procedurele platteland bestaat alleen buiten de data (#124), dus de boerderijtrekkers komen van de schuren van de tegels; de grasremtest gebruikte de stadskaart als groundMap en een te kort stuk gras/te korte rit.
- `test:edgescene_test.mjs` (SKIP): verouderd, overlayhold.js riep document.querySelector aan op de nepdocument van de tests; op de nieuwste main opgelost door andere commits (niet nader onderzocht).
- `test:facilities_test.mjs` (SKIP): verouderd, de test laadde de tegels rond de respawnplekken niet in zoals het spel doet; 39/50 auto's was ontbrekende residentie, nu 48/50.
- `test:flat_tire_test.mjs` (SKIP): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:import_cycles_test.mjs` (PASS): bug, coopscene.js importeerde cinematics.js en storytalk.js (beide in de grote cyclus) en trok zichzelf en samenpanel.js de cyclus in (125 tegen limiet 123). Die twee worden nu lui geladen via import(); de limiet bleef 123.
- `test:motorbike_test.mjs` (SKIP): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:net_brokers_test.mjs` (PASS): instabiel, de PeerJS-terugval sprong na 60 ms in als de broker onder belasting nog niet "ok" was; nu 300 ms.
- `test:ommelandplace_test.mjs` (SKIP): instabiel, steekproef van 12 echte horecaplekken viel met 7/12 net onder de 60% (een café zonder autoweg binnen 80 m krijgt terecht geen deur); steekproef is nu 40.
- `test:paint_test.mjs` (SKIP): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:placement_audit_test.mjs` (SKIP): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:steam_test.mjs` (PASS): verouderd, steam/achievements.json was niet opnieuw gegenereerd na nieuwe prestaties en STEAM-KLAAR telde 186 in plaats van 187.
- `test:sunrules_test.mjs` (SKIP): verouderd, muggingrules.isNight is in 43ffdf95 weggehaald (ongebruikt); de test riep hem nog aan. De regel is weg, nightFactor blijft getest.
- `test:vehicledoors3d_test.mjs` (SKIP): verouderd, op de nieuwste main groen (andere commits; niet nader onderzocht).
- `test:water_layers_test.mjs` (SKIP): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:water_patch_dry_test.mjs` (PASS): verouderd, markDryRoad vraagt het water sinds 4d0b0e43 met waterGrid.query op; de nepkaart van de test had die methode niet.

### Niet gedraaid

- `test:activiteitlaag_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:akte1_doelen_test.mjs`: niet gedraaid: SKIP akte1_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:akte2_doelen_test.mjs`: niet gedraaid: SKIP akte2_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:akte3_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bag_lod22_test.mjs`: niet gedraaid: SKIP geen 3D BAG-extractie (GDE_BAG_EXTRACT of data/cache/3dbag-province/extract): de tegel met echte plekken is niet getest
- `test:barge_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:beppe_site_test.mjs`: niet gedraaid: SKIP beppe_site_test: geen game/world met de provincie
- `test:bieten_truck_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bietenloonwerk_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bietenoogst_a1_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bikerider_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:boat_land_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:boat_sea_test.mjs`: niet gedraaid: SKIP no province layer (game/world/index-provincie.json)
- `test:boat_traffic_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:boat_waypoint_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:boerderijui_machines_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:boerderijui_percelen_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:boerderijui_rust_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:boerderijwereld_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bootinterieur3d_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:borden_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bot_bikerace_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bot_bord_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bot_vlieg_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bourtange_test.mjs`: niet gedraaid: SKIP bourtange_test: geen game/world met de provincie
- `test:bridge_audit_test.mjs`: niet gedraaid: SKIP bridge_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:bridge_dek_test.mjs`: niet gedraaid: SKIP bridge_dek_test: geen game/world met de provincie
- `test:bridge_posts_test.mjs`: niet gedraaid: SKIP bridge_posts_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:buildingheights_test.mjs`: niet gedraaid: SKIP buildingheights_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:bumpercar_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bus_handling_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bus_hobbel_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:bus_route_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:businterieur3d_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:busspawn_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:busui_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:cabin_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:canopy_base_test.mjs`: niet gedraaid: SKIP canopy_base_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:carillon_test.mjs`: niet gedraaid: SKIP carillon_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:casework_test.mjs`: niet gedraaid: SKIP casework_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:cemetery_route_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:chasewait_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:cheats_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:cockpit_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:collisie_gaten_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:convoy_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coop_lekken_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coop_licht_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopbestuur_crash_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopbestuur_proxy_pariteit_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopcheck434_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopcut_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopfiets_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopfiguur_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopfoci_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopgeluid_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coophengelboot_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coophostwisselwereld_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopmeerijden_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopmissie_audit_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopmissie_motor_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:cooppvp_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:cooptrein_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopwapen_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:coopzitten_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:corridor_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:country_camera_test.mjs`: niet gedraaid: SKIP country_camera_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:country_delivery_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:country_trailer_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:country_vehicles_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:countrylife_turn_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:countrymap_far_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:countrysigns_guard_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:crossing_path_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:cutscene_tree_test.mjs`: niet gedraaid: SKIP het werelddeel: game/world ontbreekt (stage eerst)
- `test:dienstregeling_test.mjs`: niet gedraaid: SKIP dienstregeling_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:dieren_water_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:dierenregister_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:difficulty_activiteiten2_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:difficulty_activiteiten_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:difficulty_integration_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:dijkrace_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:discolight_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:duo_repeat_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:edge_smoke_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:edgescene_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:evenementen_test.mjs`: niet gedraaid: SKIP randcheck: geen game/world
- `test:facilities_edge_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:facilities_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:farlod_hide_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:farlod_stream_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:farlod_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:fietswiel_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:firstperson_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:firstpersonhands_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:flat_tire_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:floatingorigin_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:forum_ingang_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:friesland_neven_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:furniture_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:garage_muur_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:garage_schade_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:garage_zone_test.mjs`: niet gedraaid: SKIP garage_zone_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:garagepics_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:garagepreview_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:gasttrein_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:geheimen_deur_test.mjs`: niet gedraaid: SKIP geheimen_deur_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:grass_water_paved_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:greenery_test.mjs`: niet gedraaid: SKIP greenery_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:greenwater_test.mjs`: niet gedraaid: SKIP greenwater_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:hamlet_traffic_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:heli_boom_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:hengelhouding_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:hooibaal_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:house_water_audit_test.mjs`: niet gedraaid: SKIP house_water_audit_test: geen game/world met de provincie
- `test:impactbalance_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:indicator_lamps_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:interieurs_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:kat_water_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:kavelgrenzen_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:kerknaam_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:kerkplafond_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:kermis_camera_test.mjs`: niet gedraaid: SKIP kermis_camera_test.mjs: https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js is not vendored yet: run `cd desktop && npm run stage` once
- `test:kermis_solid_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:keuzewerk_test.mjs`: niet gedraaid: SKIP keuzewerk_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:kitcover_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:landfile_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:landmark_everyday_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:landmark_finite_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:landmark_kits_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:landmark_tile_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:lanes_test.mjs`: niet gedraaid: SKIP lanes_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:lanetaper_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:livebus_map_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:loadworld_test.mjs`: niet gedraaid: SKIP loadworld_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:machinist_test.mjs`: niet gedraaid: SKIP machinist_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:mapstyle_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:marinas_test.mjs`: niet gedraaid: SKIP marinas_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:markervlak_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:marktfiets_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:minigames2_test.mjs`: niet gedraaid: SKIP minigames2_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:minigames3_test.mjs`: niet gedraaid: SKIP minigames3_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:minigames_test.mjs`: niet gedraaid: SKIP minigames_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:missieplek_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:missionlanes_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:missions_591_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:mode_route_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:motorbike_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:motortraffic_spawn_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:movable_paint_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:muggings_test.mjs`: niet gedraaid: SKIP muggings_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:multidraw_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:museum_placement_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:navgraph_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:nightlamps_restream_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:occupants_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:offroad_road_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:offroad_scan_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:ommelandplace_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:opruimpaden_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:overlap_test.mjs`: niet gedraaid: SKIP overlap_test: geen game/world met de provincielaag
- `test:paint_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:pannenkoekenschip_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:passage_thin_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:peerd_test.mjs`: niet gedraaid: SKIP peerd_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:perch_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:perron_trein_test.mjs`: niet gedraaid: SKIP perron_trein_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:perronmateriaal_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:perrons_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:personcache_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:pitchputt_run_test.mjs`: niet gedraaid: SKIP pitchputt_run_test.mjs: https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js is not vendored yet: run `cd desktop && npm run stage` once
- `test:placement_audit_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:plane_board_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:plekken_audit_test.mjs`: niet gedraaid: SKIP plekken_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:ploegwerk_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:poilagenlezers_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:poisections_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:police_lamps_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:policerng_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:politie_verkeer_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:politiepaard_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:procedural_land_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:proprail_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:province_profile_test.mjs`: niet gedraaid: SKIP provincie-extract (zet GDE_VIADUCT_FULL=1 en data/cache/province; die map bestaat alleen in de hoofdmap)
- `test:racedecor_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:railprofile_test.mjs`: niet gedraaid: SKIP railprofile_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:regattabaan_haven_test.mjs`: niet gedraaid: SKIP regattabaan_haven_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514c\game\world
- `test:regattaplas_wereld_test.mjs`: niet gedraaid: SKIP regattaplas_wereld_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514c\game\world
- `test:reisaudit_test.mjs`: niet gedraaid: SKIP reisaudit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:road_route_test.mjs`: niet gedraaid: SKIP no game/world with the province road net (scripts/world/build_province.mjs)
- `test:road_seams_test.mjs`: niet gedraaid: SKIP road_seams_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:roadpreload_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:roadstructure_dispose_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:roeicoach_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:route_bridge_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:route_quality_test.mjs`: niet gedraaid: SKIP geen game/world met het provincienet (scripts/world/build_province.mjs)
- `test:routeribbon_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:safehuisbotst_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:safehuisplek_test.mjs`: niet gedraaid: SKIP safehuisplek_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:schaapontvoering_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:shopplaces_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:shops_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:sidejobcontext_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:skutsje_fair_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:snackautomaat_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:specialpeds_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:spullen_eten_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:spullen_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:stad_test.mjs`: niet gedraaid: SKIP stad_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:stadsplan_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:stadsprofielen_test.mjs`: niet gedraaid: SKIP waterhart: geen game/world
- `test:stagesets_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:startkaart_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:staticbatch_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:station_machine_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:storyallies_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:storyflow_nieuw_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:storysave_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:streaming_gaps_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:streetlife_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:studentenfiets_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:summerday_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:sunrules_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:surface_blend_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:surface_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:swim_escape_test.mjs`: niet gedraaid: SKIP swim_escape_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:terrainmateriaal_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:terrainprofiel_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:tileplace_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:tilewater_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:tilewatermask_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:tileworld_sparse_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:tileworld_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:trafficlights_rain_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:trafficlights_tiles_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:trafficpath_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:train_contact_test.mjs`: niet gedraaid: SKIP train_contact_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:train_ride_test.mjs`: niet gedraaid: SKIP train_ride_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:train_smooth_test.mjs`: niet gedraaid: SKIP train_smooth_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:trein_lod_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:treinlayout_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:treinschade_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:uitjescene_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vaar_route_water_test.mjs`: niet gedraaid: SKIP vaar_route_water_test: geen game/world met de provincie
- `test:vaarnet_houseboat_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:vaarnet_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vaarwegklasse_test.mjs`: niet gedraaid: SKIP vaarwegklasse_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:vehicle_dedupe_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vehicle_finite_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vehicle_interior_plate_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vehicle_steal_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vehicle_wreck_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vehicledoors3d_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vehicleregister_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:verhaalopdrachten_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vliegschool_stand_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vliegtuigprops_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:voertuigbediening_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:voertuigmodel_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vrachtruimte3d_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:vrijgezellen_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:wachtprops_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:wandeling_activiteit_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:wapenbezit_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:water_layers_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:water_look_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:water_rule_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:water_spots_test.mjs`: niet gedraaid: SKIP water_spots_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:water_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:waterkant_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:waypoint_klopt_test.mjs`: niet gedraaid: SKIP waypoint_klopt_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:weerdag_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:wereldprops_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:werf_wereld_test.mjs`: niet gedraaid: SKIP werf_wereld_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514c\game\world
- `test:wierde_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:wijk_highlights_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:wijken_seen_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:wildlife_road_test.mjs`: niet gedraaid: SKIP wildlife_road_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:world_tiles_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:world_versie_test.mjs`: niet gedraaid: SKIP world_versie_test: geen game/world (cd desktop && npm run stage)
- `test:worldmarker_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:zeeschepen_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:zwemklim_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)

<details><summary>Alle items</summary>

| Item | Status | Duur | Opmerking |
|---|---|---|---|
| module-check | PASS | 2m07s |  |
| import_check | PASS | 2.9s |  |
| undef_check | PASS | 3.0s |  |
| voice_coverage | PASS | 0.3s |  |
| text_audit | PASS | 3.8s |  |
| player_singleton_audit | PASS | 0.9s |  |
| world_eigenaar | PASS | 0.6s |  |
| spec_check | PASS | 0.2s |  |
| dode-code | PASS | 0.7s | 0 wees-modules, 176 ongebruikte exports (eerste meting, nog geen drempel) |
| test:a11y_test.mjs | PASS | 0.1s |  |
| test:aaien_test.mjs | PASS | 2.6s |  |
| test:achievements_defs_test.mjs | PASS | 0.1s |  |
| test:activiteitencatalogus_test.mjs | PASS | 0.1s |  |
| test:activiteitensfeer_test.mjs | PASS | 0.2s |  |
| test:activiteitenspots_test.mjs | PASS | 0.1s |  |
| test:activiteitlaag_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:activityfilter_test.mjs | PASS | 0.1s |  |
| test:activityhub_test.mjs | PASS | 0.1s |  |
| test:actoranim_test.mjs | PASS | 0.1s |  |
| test:akte1_doelen_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP akte1_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:akte2_doelen_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP akte2_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:akte3_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:akte4_test.mjs | PASS | 0.1s |  |
| test:akte5_test.mjs | PASS | 0.1s |  |
| test:akte6_test.mjs | PASS | 0.1s |  |
| test:alleenspelen_test.mjs | PASS | 0.1s |  |
| test:ankerpunten_test.mjs | PASS | 0.1s |  |
| test:app_icons_test.mjs | PASS | 0.1s |  |
| test:app_text_gate_test.mjs | PASS | 0.1s |  |
| test:arcadeplane_test.mjs | PASS | 0.1s |  |
| test:assist_test.mjs | PASS | 0.1s |  |
| test:assistlive_test.mjs | PASS | 0.1s |  |
| test:attention_test.mjs | PASS | 0.1s |  |
| test:attractiedoelen_test.mjs | PASS | 0.1s |  |
| test:audio_peaks_test.mjs | PASS | 0.1s |  |
| test:audio_volume_test.mjs | PASS | 0.1s |  |
| test:audio_water_test.mjs | PASS | 0.1s |  |
| test:audiomute_test.mjs | PASS | 0.1s |  |
| test:audiosirene_test.mjs | PASS | 0.1s |  |
| test:bag3d_test.mjs | PASS | 0.4s |  |
| test:bag_lod22_test.mjs | SKIP | 1.0s | niet gedraaid: SKIP geen 3D BAG-extractie (GDE_BAG_EXTRACT of data/cache/3dbag-province/extract): de tegel met echte ple |
| test:bakeround_test.mjs | PASS | 0.1s |  |
| test:balans_test.mjs | PASS | 0.1s |  |
| test:barge_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:basketrider_test.mjs | PASS | 0.1s |  |
| test:beleidswinkel_test.mjs | PASS | 0.1s |  |
| test:benchstats_test.mjs | PASS | 0.1s |  |
| test:beppe_garden_test.mjs | PASS | 0.1s |  |
| test:beppe_site_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP beppe_site_test: geen game/world met de provincie |
| test:beppe_texts_test.mjs | PASS | 0.1s |  |
| test:besturing_overzicht_test.mjs | PASS | 0.1s |  |
| test:besturing_zoek_test.mjs | PASS | 0.1s |  |
| test:bewegingrules_test.mjs | PASS | 0.1s |  |
| test:bieten_truck_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bietenloonwerk_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bietenoogst_a1_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bietenrules_test.mjs | PASS | 0.1s |  |
| test:bijbaananker_test.mjs | PASS | 0.1s |  |
| test:bijbaanregels_test.mjs | PASS | 0.1s |  |
| test:bikerider_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bikespeaker_test.mjs | PASS | 0.1s |  |
| test:blobschaduw_test.mjs | PASS | 0.1s |  |
| test:blockregels_test.mjs | PASS | 0.1s |  |
| test:blokseinen_test.mjs | PASS | 0.1s |  |
| test:boardquad_test.mjs | PASS | 0.1s |  |
| test:boat_fits_test.mjs | PASS | 0.1s |  |
| test:boat_land_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:boat_sea_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP no province layer (game/world/index-provincie.json) |
| test:boat_traffic_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:boat_waypoint_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:boerderij_test.mjs | PASS | 0.2s |  |
| test:boerderijcontracten_test.mjs | PASS | 0.1s |  |
| test:boerderijdag_test.mjs | PASS | 0.1s |  |
| test:boerderijgast_test.mjs | PASS | 0.1s |  |
| test:boerderijui_machines_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:boerderijui_percelen_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:boerderijui_rust_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:boerderijwereld_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bootinterieur3d_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bootinterieur_test.mjs | PASS | 0.1s |  |
| test:bootplek_test.mjs | PASS | 0.1s |  |
| test:borden_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bot_actsweep_test.mjs | PASS | 0.3s |  |
| test:bot_bikerace_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bot_bord_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bot_cheatvrij_test.mjs | PASS | 0.1s |  |
| test:bot_vlieg_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:botanalysis_test.mjs | PASS | 0.1s |  |
| test:botlogic_test.mjs | PASS | 0.1s |  |
| test:botstoryhaken_test.mjs | PASS | 0.1s |  |
| test:botwire_test.mjs | PASS | 0.2s |  |
| test:bourtange_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP bourtange_test: geen game/world met de provincie |
| test:bridge_audit_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP bridge_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:bridge_auto_test.mjs | PASS | 0.1s |  |
| test:bridge_dek_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP bridge_dek_test: geen game/world met de provincie |
| test:bridge_hint_test.mjs | PASS | 0.1s |  |
| test:bridge_posts_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP bridge_posts_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:bridgehit_test.mjs | PASS | 0.1s |  |
| test:bridgehitworld_test.mjs | PASS | 0.1s |  |
| test:buildingcap_test.mjs | PASS | 0.1s |  |
| test:buildingheights_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP buildingheights_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen u |
| test:buildonly_test.mjs | PASS | 0.9s |  |
| test:bumpercar_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bus_aanhanger_test.mjs | PASS | 0.1s |  |
| test:bus_handling_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bus_hobbel_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:bus_lines_test.mjs | PASS | 0.1s |  |
| test:bus_route_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:busbestuur_test.mjs | PASS | 0.1s |  |
| test:busboard_test.mjs | PASS | 0.1s |  |
| test:busdienst_test.mjs | PASS | 0.1s |  |
| test:businterieur3d_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:businterieur_test.mjs | PASS | 0.1s |  |
| test:busride_test.mjs | PASS | 0.1s |  |
| test:busroads_test.mjs | PASS | 0.1s |  |
| test:busservice_test.mjs | PASS | 0.1s |  |
| test:busspawn_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:busui_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:busy_test.mjs | PASS | 0.1s |  |
| test:cabin_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:calendar_test.mjs | PASS | 0.1s |  |
| test:camera_mobiel_test.mjs | PASS | 0.1s |  |
| test:cammath_test.mjs | PASS | 0.1s |  |
| test:canopy_base_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP canopy_base_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:cardlog_test.mjs | PASS | 0.1s |  |
| test:cardtime_test.mjs | PASS | 0.1s |  |
| test:carillon_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP carillon_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:carinterior_test.mjs | PASS | 0.1s |  |
| test:carjackvictim_test.mjs | PASS | 0.1s |  |
| test:carrieresfeer_test.mjs | PASS | 0.1s |  |
| test:casework_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP casework_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:cemetery_route_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:changelog_section_test.mjs | PASS | 5.6s |  |
| test:chasewait_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:cheatplan_test.mjs | PASS | 0.1s |  |
| test:cheats_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:cheatsui_test.mjs | PASS | 0.1s |  |
| test:cine_camera_take_test.mjs | PASS | 0.1s |  |
| test:cine_hoogte_test.mjs | PASS | 0.1s |  |
| test:cine_pause_test.mjs | PASS | 0.1s |  |
| test:cinehide_test.mjs | PASS | 0.1s |  |
| test:cinematics_gates_test.mjs | PASS | 0.1s |  |
| test:cinematics_regie_test.mjs | PASS | 0.1s |  |
| test:citywater_test.mjs | PASS | 0.1s |  |
| test:clearance_audit_test.mjs | PASS | 0.1s |  |
| test:clearzone_test.mjs | PASS | 0.1s |  |
| test:clipvideo_test.mjs | PASS | 0.1s |  |
| test:cloudlook_test.mjs | PASS | 0.1s |  |
| test:cockpit_hud_test.mjs | PASS | 0.1s |  |
| test:cockpit_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:collider_keuring_test.mjs | PASS | 0.1s |  |
| test:collisie_gaten_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:containerplan_test.mjs | PASS | 0.1s |  |
| test:controlhint_test.mjs | PASS | 0.1s |  |
| test:controls_test.mjs | PASS | 0.1s |  |
| test:convoy_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coop388_test.mjs | PASS | 0.5s |  |
| test:coop434_test.mjs | PASS | 0.3s |  |
| test:coop_lekken_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coop_licht_test.mjs | SKIP | 61.9s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coop_scenarios_test.mjs | PASS | 1.0s |  |
| test:coop_test.mjs | PASS | 0.1s |  |
| test:coopbeloning_test.mjs | PASS | 0.1s |  |
| test:coopbestuur_crash_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopbestuur_proxy_pariteit_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopbestuur_test.mjs | PASS | 0.3s |  |
| test:coopbezig_test.mjs | PASS | 0.4s |  |
| test:coopbezit_test.mjs | PASS | 0.1s |  |
| test:coopboot_test.mjs | PASS | 0.1s |  |
| test:coopcheck434_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopchoice_test.mjs | PASS | 0.1s |  |
| test:coopcore_test.mjs | PASS | 1.7s |  |
| test:coopcut_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopdeel_test.mjs | PASS | 0.3s |  |
| test:coopextra_test.mjs | PASS | 0.2s |  |
| test:coopfiets_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopfigures_test.mjs | PASS | 0.1s |  |
| test:coopfiguur_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopfoci_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopgast_test.mjs | PASS | 0.3s |  |
| test:coopgastlokaal_test.mjs | PASS | 0.1s |  |
| test:coopgaten_test.mjs | PASS | 1.4s |  |
| test:coopgeluid_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coophengelboot_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coophostwissel_test.mjs | PASS | 0.1s |  |
| test:coophostwisselwereld_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopladen_test.mjs | PASS | 0.1s |  |
| test:coopmeedoen_test.mjs | PASS | 0.4s |  |
| test:coopmeerijden_test.mjs | SKIP | 0.3s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopmissie_audit_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopmissie_motor_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopmissie_test.mjs | PASS | 0.4s |  |
| test:coopnet_test.mjs | PASS | 0.9s |  |
| test:cooppaneel_test.mjs | PASS | 0.1s |  |
| test:coopplayers_test.mjs | PASS | 0.1s |  |
| test:cooppvp_test.mjs | SKIP | 0.3s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:cooprol_test.mjs | PASS | 0.3s |  |
| test:cooproles_test.mjs | PASS | 0.1s |  |
| test:coopsave_test.mjs | PASS | 0.1s |  |
| test:coopsolo_test.mjs | PASS | 0.3s |  |
| test:coopspeler_test.mjs | PASS | 0.2s |  |
| test:coopspelers_test.mjs | PASS | 0.1s |  |
| test:coopstate_test.mjs | PASS | 0.1s |  |
| test:coopstatus_test.mjs | PASS | 0.3s |  |
| test:coopteam_test.mjs | PASS | 0.3s |  |
| test:cooptrein_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopui_test.mjs | PASS | 0.1s |  |
| test:coopverhaal_test.mjs | PASS | 0.6s |  |
| test:coopvoertuigen_test.mjs | PASS | 0.3s |  |
| test:coopwapen_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coopwedstrijd_padel_test.mjs | PASS | 0.4s |  |
| test:coopwedstrijd_test.mjs | PASS | 0.6s |  |
| test:coopweer_test.mjs | PASS | 0.1s |  |
| test:coopworld_test.mjs | PASS | 0.1s |  |
| test:coopzitten_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:corpus_label_test.mjs | PASS | 0.1s |  |
| test:corridor_test.mjs | SKIP | 0.5s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:country_camera_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP country_camera_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen ui |
| test:country_delivery_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:country_trailer_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:country_vehicles_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:countrylife_turn_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:countrymap_far_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:countrysigns_guard_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:credits_test.mjs | PASS | 0.1s |  |
| test:crossing_path_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:cutgast_test.mjs | PASS | 0.1s |  |
| test:cutpreview_test.mjs | PASS | 1.5s |  |
| test:cutscene_audio_test.mjs | PASS | 0.1s |  |
| test:cutscene_engine_docs_test.mjs | PASS | 0.1s |  |
| test:cutscene_shots_test.mjs | PASS | 0.1s |  |
| test:cutscene_tree_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP het werelddeel: game/world ontbreekt (stage eerst) |
| test:cutscenes_akte1_test.mjs | PASS | 0.3s |  |
| test:cutscenes_akte2_test.mjs | PASS | 0.2s |  |
| test:cutscenes_akte3_test.mjs | PASS | 0.2s |  |
| test:cutscenes_akte4_test.mjs | PASS | 0.4s |  |
| test:cutscenes_akte6_test.mjs | PASS | 0.2s |  |
| test:cutscenes_audit_test.mjs | PASS | 1.2s |  |
| test:cutscenes_kort_test.mjs | PASS | 0.2s |  |
| test:cutscenes_propclip_test.mjs | PASS | 1.0s |  |
| test:cutscenes_voicedur_test.mjs | PASS | 0.1s |  |
| test:cutscript_test.mjs | PASS | 0.3s |  |
| test:decorrules_test.mjs | PASS | 0.1s |  |
| test:derive_tiles_test.mjs | PASS | 0.1s |  |
| test:desktop_args_test.mjs | PASS | 0.1s |  |
| test:desktop_guards_test.mjs | PASS | 0.1s |  |
| test:desktop_packaging_test.mjs | PASS | 0.1s |  |
| test:desktop_throttle_test.mjs | PASS | 0.1s |  |
| test:devflags_test.mjs | PASS | 0.3s |  |
| test:dialect_woorden_test.mjs | PASS | 2.9s |  |
| test:dienstregeling_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP dienstregeling_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen ui |
| test:dieren_water_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:dierenplan_test.mjs | PASS | 0.1s |  |
| test:dierenregister_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:dierschaal_test.mjs | PASS | 0.1s |  |
| test:difficulty_activiteiten2_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:difficulty_activiteiten3_test.mjs | PASS | 0.1s |  |
| test:difficulty_activiteiten_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:difficulty_diensten_test.mjs | PASS | 0.1s |  |
| test:difficulty_integration_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:difficulty_test.mjs | PASS | 0.1s |  |
| test:dijkrace_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:discolight_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:district_discovery_test.mjs | PASS | 0.2s |  |
| test:docs_index_test.mjs | PASS | 0.1s |  |
| test:docs_taal_test.mjs | PASS | 0.1s |  |
| test:drachtenrit_test.mjs | PASS | 0.1s |  |
| test:drawpool_test.mjs | PASS | 0.1s |  |
| test:drift_test.mjs | PASS | 0.1s |  |
| test:duo_repeat_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:echteplekken_test.mjs | PASS | 0.1s |  |
| test:edge_smoke_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:edgescene_snap_test.mjs | PASS | 0.1s |  |
| test:edgescene_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:eggspeed_test.mjs | PASS | 0.1s |  |
| test:elevation_rail_parity_test.mjs | PASS | 0.1s |  |
| test:elevation_stream_test.mjs | PASS | 0.1s |  |
| test:endgame_economie_test.mjs | PASS | 0.1s |  |
| test:ending_test.mjs | PASS | 0.1s |  |
| test:errorlog_test.mjs | PASS | 1.6s |  |
| test:evenementen_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP randcheck: geen game/world |
| test:evenementenlive_test.mjs | PASS | 0.1s |  |
| test:events_test.mjs | PASS | 0.1s |  |
| test:externurl_test.mjs | PASS | 0.1s |  |
| test:facilities_edge_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:facilities_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:farlod_hide_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:farlod_stream_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:farlod_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:fielderand_test.mjs | PASS | 0.1s |  |
| test:fietsleun_test.mjs | PASS | 0.1s |  |
| test:fietswiel_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:finance_test.mjs | PASS | 0.1s |  |
| test:fines_test.mjs | PASS | 0.1s |  |
| test:fire_archief_test.mjs | PASS | 0.1s |  |
| test:firstperson_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:firstpersonhands_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:flags_import_test.mjs | PASS | 0.2s |  |
| test:flat_tire_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:flatlook_test.mjs | PASS | 0.1s |  |
| test:flightrules_test.mjs | PASS | 0.1s |  |
| test:flitspaal_test.mjs | PASS | 0.1s |  |
| test:floatingorigin_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:footstep_test.mjs | PASS | 0.1s |  |
| test:forum_ingang_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:fotomodus_test.mjs | PASS | 0.1s |  |
| test:frame_loop_test.mjs | PASS | 0.1s |  |
| test:frame_pacing_test.mjs | PASS | 0.1s |  |
| test:framecap_test.mjs | PASS | 0.1s |  |
| test:framequeue_test.mjs | PASS | 0.1s |  |
| test:friesland_neven_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:furniture_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:gamefeel_test.mjs | PASS | 0.1s |  |
| test:gamepad_live_test.mjs | PASS | 0.1s |  |
| test:garage_draaien_test.mjs | PASS | 0.1s |  |
| test:garage_muur_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:garage_schade_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:garage_zone_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP garage_zone_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:garagepics_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:garageplan_test.mjs | PASS | 0.1s |  |
| test:garagepreview_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:gasttrein_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:gearbox_sweep_test.mjs | PASS | 0.1s |  |
| test:gearbox_test.mjs | PASS | 0.1s |  |
| test:gebabbel_test.mjs | PASS | 0.1s |  |
| test:gebieden_kaart_test.mjs | PASS | 0.1s |  |
| test:gebieden_test.mjs | PASS | 0.3s |  |
| test:geheimen_deur_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP geheimen_deur_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:geojobs_boot_test.mjs | PASS | 0.1s |  |
| test:geojobs_fallback_test.mjs | PASS | 0.1s |  |
| test:gewasmarkt_test.mjs | PASS | 0.1s |  |
| test:gfx_profile_test.mjs | PASS | 0.1s |  |
| test:ghost_test.mjs | PASS | 0.1s |  |
| test:gmusicpreload_test.mjs | PASS | 0.1s |  |
| test:golfbeurt_test.mjs | PASS | 0.1s |  |
| test:golfetiquette_test.mjs | PASS | 0.2s |  |
| test:golfhud_test.mjs | PASS | 0.1s |  |
| test:golfphysics_test.mjs | PASS | 0.3s |  |
| test:golven_test.mjs | PASS | 0.1s |  |
| test:graphgate_test.mjs | PASS | 0.1s |  |
| test:grass_road_depth_test.mjs | PASS | 0.1s |  |
| test:grass_water_paved_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:greenery_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP greenery_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:greenwater_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP greenwater_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:grenzen_test.mjs | PASS | 0.2s |  |
| test:groepsbonus_test.mjs | PASS | 0.1s |  |
| test:gronings_open_test.mjs | PASS | 0.1s |  |
| test:gronings_spoken_test.mjs | PASS | 0.1s |  |
| test:gta6_vindbaar_test.mjs | PASS | 0.1s |  |
| test:guestsave_test.mjs | PASS | 0.1s |  |
| test:haltefiguren_test.mjs | PASS | 0.1s |  |
| test:hamlet_traffic_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:heatcooldown_test.mjs | PASS | 0.1s |  |
| test:heist_hud_test.mjs | PASS | 0.1s |  |
| test:heistboot_test.mjs | PASS | 0.1s |  |
| test:heistrollen_test.mjs | PASS | 0.1s |  |
| test:heli_boom_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:helictl_test.mjs | PASS | 0.1s |  |
| test:heligrade_test.mjs | PASS | 0.1s |  |
| test:helispawn_test.mjs | PASS | 0.1s |  |
| test:hengelhouding_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:hengelpose_test.mjs | PASS | 0.1s |  |
| test:hengeltuig_test.mjs | PASS | 0.2s |  |
| test:herkenningspunten_test.mjs | PASS | 0.1s |  |
| test:hintkit_test.mjs | PASS | 0.1s |  |
| test:hitchmarks_test.mjs | PASS | 0.1s |  |
| test:hooibaal_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:house_water_audit_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP house_water_audit_test: geen game/world met de provincie |
| test:httpcache_test.mjs | PASS | 0.1s |  |
| test:hud_borden_622_626_test.mjs | PASS | 0.1s |  |
| test:hud_kleuren_test.mjs | PASS | 0.1s |  |
| test:hud_layout_issues_test.mjs | PASS | 0.1s |  |
| test:hud_layout_test.mjs | PASS | 0.1s |  |
| test:hud_test.mjs | PASS | 0.5s |  |
| test:hud_text_runtime_test.mjs | PASS | 0.4s |  |
| test:hudbus_surfaces_test.mjs | PASS | 0.3s |  |
| test:hudbus_test.mjs | PASS | 0.1s |  |
| test:hudgate_test.mjs | PASS | 0.1s |  |
| test:hudmeldingen_test.mjs | PASS | 0.1s |  |
| test:hudmoney_test.mjs | PASS | 0.1s |  |
| test:impactbalance_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:import_check_test.mjs | PASS | 0.1s |  |
| test:import_cycles_test.mjs | PASS | 0.3s |  |
| test:indicator_lamps_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:indicators_test.mjs | PASS | 0.1s |  |
| test:inputdevice_test.mjs | PASS | 0.1s |  |
| test:inrichting_test.mjs | PASS | 0.1s |  |
| test:install_hooks_test.mjs | PASS | 0.1s |  |
| test:instellingen_test.mjs | PASS | 0.1s |  |
| test:instrumenten_test.mjs | PASS | 0.1s |  |
| test:interieurs_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:intocht_epic_test.mjs | PASS | 0.1s |  |
| test:junction_tiles_test.mjs | PASS | 0.1s |  |
| test:junction_tiles_world_test.mjs | PASS | 0.1s |  |
| test:kaartactie_test.mjs | PASS | 0.1s |  |
| test:kaartjescontrole_test.mjs | PASS | 2.6s |  |
| test:kaartkader_test.mjs | PASS | 0.1s |  |
| test:kaartlabels_test.mjs | PASS | 0.1s |  |
| test:kaartmenu_test.mjs | PASS | 0.1s |  |
| test:kaartontdekking_test.mjs | PASS | 0.1s |  |
| test:kaartteleport_test.mjs | PASS | 0.1s |  |
| test:kanalen_test.mjs | PASS | 0.4s |  |
| test:kartbaan_test.mjs | PASS | 0.3s |  |
| test:kat_water_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:kavelgrenzen_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:kerknaam_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:kerkplafond_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:kermis_camera_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP kermis_camera_test.mjs: https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js is not vend |
| test:kermis_solid_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:ketenacceptatie_test.mjs | PASS | 2.1s |  |
| test:keuzewerk_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP keuzewerk_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:kiekdoarregels_test.mjs | PASS | 0.1s |  |
| test:kitcover_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:klusloon_test.mjs | PASS | 0.1s |  |
| test:krantenrules_test.mjs | PASS | 0.1s |  |
| test:land_mask_test.mjs | PASS | 0.1s |  |
| test:landbouw_test.mjs | PASS | 0.1s |  |
| test:landfile_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:landmark_everyday_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:landmark_finite_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:landmark_kits_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:landmark_ontdekking_test.mjs | PASS | 0.1s |  |
| test:landmark_orbit_test.mjs | PASS | 0.1s |  |
| test:landmark_tile_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:lanes_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP lanes_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:lanetaper_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:lazy_modules_test.mjs | PASS | 0.4s |  |
| test:lineendings_test.mjs | PASS | 0.1s |  |
| test:livebus_map_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:livebussen_test.mjs | PASS | 0.1s |  |
| test:loadlogic_test.mjs | PASS | 0.1s |  |
| test:loadstall_test.mjs | PASS | 0.1s |  |
| test:loadworld_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP loadworld_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:lobby_test.mjs | PASS | 0.1s |  |
| test:lobbyadopt_test.mjs | PASS | 0.5s |  |
| test:lobbyui_codeveld_test.mjs | PASS | 0.1s |  |
| test:lobbyui_consent_test.mjs | PASS | 2.3s |  |
| test:lobbyui_serverlijst_test.mjs | PASS | 6.0s |  |
| test:logo_taal_test.mjs | PASS | 0.1s |  |
| test:loopbaan_balans_test.mjs | PASS | 0.2s |  |
| test:loopbaan_coop_test.mjs | PASS | 0.7s |  |
| test:loopbaan_teken_test.mjs | PASS | 0.1s |  |
| test:loopbaan_test.mjs | PASS | 0.3s |  |
| test:loopbaankaarten_test.mjs | PASS | 0.1s |  |
| test:loopbaanstart_test.mjs | PASS | 0.1s |  |
| test:lowhealth_test.mjs | PASS | 0.1s |  |
| test:lrucache_test.mjs | PASS | 0.1s |  |
| test:luchtverkeer_test.mjs | PASS | 0.4s |  |
| test:machines_test.mjs | PASS | 2.6s |  |
| test:machinist_hud_test.mjs | PASS | 0.1s |  |
| test:machinist_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP machinist_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:machinistdienst_test.mjs | PASS | 0.1s |  |
| test:mapborders_test.mjs | PASS | 0.1s |  |
| test:mapcache_test.mjs | PASS | 0.1s |  |
| test:mapedge_test.mjs | PASS | 0.1s |  |
| test:mapfog_test.mjs | PASS | 0.1s |  |
| test:mapicons_test.mjs | PASS | 0.1s |  |
| test:mapstyle_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:marinas_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP marinas_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:markerlook_test.mjs | PASS | 0.1s |  |
| test:markervlak_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:marktfiets_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:medailles_test.mjs | PASS | 0.1s |  |
| test:meerijden_test.mjs | PASS | 0.1s |  |
| test:meleecombo_test.mjs | PASS | 0.1s |  |
| test:menu_issues_062_test.mjs | PASS | 0.1s |  |
| test:menugeluid_test.mjs | PASS | 0.1s |  |
| test:menumelding_test.mjs | PASS | 0.1s |  |
| test:menumodels_test.mjs | PASS | 0.1s |  |
| test:menuplekken_test.mjs | PASS | 0.3s |  |
| test:menuready_test.mjs | PASS | 0.1s |  |
| test:minigamefoley_test.mjs | PASS | 1.2s |  |
| test:minigamekit_test.mjs | PASS | 0.1s |  |
| test:minigames2_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP minigames2_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:minigames3_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP minigames3_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:minigames_test.mjs | SKIP | 4.0s | niet gedraaid: SKIP minigames_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:minimapheat_test.mjs | PASS | 0.1s |  |
| test:missie_snackbar_test.mjs | PASS | 0.1s |  |
| test:missieplek_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:missietempo_test.mjs | PASS | 0.1s |  |
| test:missievoertuig_test.mjs | PASS | 0.1s |  |
| test:mission_chain_test.mjs | PASS | 0.3s |  |
| test:missioncheckpoint_test.mjs | PASS | 0.1s |  |
| test:missioncurve_test.mjs | PASS | 0.1s |  |
| test:missionduo_test.mjs | PASS | 0.1s |  |
| test:missiongates_test.mjs | PASS | 0.1s |  |
| test:missionids_test.mjs | PASS | 0.1s |  |
| test:missionlanes_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:missionmap_test.mjs | PASS | 0.1s |  |
| test:missions_591_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:missionsdata_zij_test.mjs | PASS | 0.1s |  |
| test:missionstats_test.mjs | PASS | 0.1s |  |
| test:mode_route_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:moored_seam_test.mjs | PASS | 0.1s |  |
| test:motorbike_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:motorpolice_test.mjs | PASS | 0.1s |  |
| test:motortraffic_spawn_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:motortraffic_test.mjs | PASS | 0.1s |  |
| test:movable_paint_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:muggings_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP muggings_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:multidraw_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:museum_placement_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:music_pick_test.mjs | PASS | 0.3s |  |
| test:musicpick_nieuw_test.mjs | PASS | 0.2s |  |
| test:musicwatch_test.mjs | PASS | 0.1s |  |
| test:muziek_telling_test.mjs | PASS | 0.1s |  |
| test:naamtaal_test.mjs | PASS | 0.1s |  |
| test:nalezerlijst_test.mjs | PASS | 1.9s |  |
| test:narration_test.mjs | PASS | 0.1s |  |
| test:narrative_test.mjs | PASS | 0.1s |  |
| test:navgraph_test.mjs | SKIP | 0.6s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:nearest_road_test.mjs | PASS | 0.1s |  |
| test:nearestroad_test.mjs | PASS | 0.2s |  |
| test:net_bandwidth_test.mjs | PASS | 0.1s |  |
| test:net_brokers_test.mjs | PASS | 2.1s |  |
| test:net_codec_test.mjs | PASS | 0.1s |  |
| test:net_diagnose_test.mjs | PASS | 0.1s |  |
| test:net_hostmodel_test.mjs | PASS | 0.1s |  |
| test:net_hub_test.mjs | PASS | 0.2s |  |
| test:net_interp_test.mjs | PASS | 0.1s |  |
| test:net_ipctransport_test.mjs | PASS | 0.1s |  |
| test:net_joingate_test.mjs | PASS | 1.6s |  |
| test:net_lifecycle_test.mjs | PASS | 1.9s |  |
| test:net_loopback_test.mjs | PASS | 0.2s |  |
| test:net_pairing_test.mjs | PASS | 0.1s |  |
| test:net_protocol_test.mjs | PASS | 0.1s |  |
| test:net_rtcroom_test.mjs | PASS | 8.0s |  |
| test:net_serverlijst_brokers_test.mjs | PASS | 1.2s |  |
| test:net_serverlijst_test.mjs | PASS | 0.1s |  |
| test:net_sigcrypto_test.mjs | PASS | 0.1s |  |
| test:net_speelklok_test.mjs | PASS | 0.1s |  |
| test:net_upnp_test.mjs | PASS | 0.1s |  |
| test:netlatency_test.mjs | PASS | 0.1s |  |
| test:nieuwslink_test.mjs | PASS | 0.1s |  |
| test:nieuwsticker_test.mjs | PASS | 0.1s |  |
| test:nightlamps_restream_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:nightlight_alloc_test.mjs | PASS | 0.1s |  |
| test:nightrules_test.mjs | PASS | 0.1s |  |
| test:nodehost_test.mjs | PASS | 9.4s |  |
| test:occupants_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:offences_test.mjs | PASS | 0.1s |  |
| test:offroad_road_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:offroad_scan_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:ommelandpaspoort_test.mjs | PASS | 0.1s |  |
| test:ommelandplace_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:omverrules_test.mjs | PASS | 0.1s |  |
| test:onboarding_help_test.mjs | PASS | 0.1s |  |
| test:onboarding_test.mjs | PASS | 0.1s |  |
| test:onderdelen_test.mjs | PASS | 0.1s |  |
| test:onlinestart_test.mjs | PASS | 0.1s |  |
| test:openingtempo_test.mjs | PASS | 0.8s |  |
| test:opnameronde_test.mjs | PASS | 0.1s |  |
| test:opruimpaden_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:over_menu_test.mjs | PASS | 0.1s |  |
| test:overlap_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP overlap_test: geen game/world met de provincielaag |
| test:overlaymerge_test.mjs | PASS | 0.2s |  |
| test:overlayrules_test.mjs | PASS | 0.1s |  |
| test:ovopties_test.mjs | PASS | 0.1s |  |
| test:pad_extra_test.mjs | PASS | 0.1s |  |
| test:pad_reis_test.mjs | PASS | 0.1s |  |
| test:padelbeweging_test.mjs | PASS | 0.1s |  |
| test:padelrules_test.mjs | PASS | 0.1s |  |
| test:padkeys_test.mjs | PASS | 0.1s |  |
| test:padlogic_test.mjs | PASS | 0.1s |  |
| test:padscreens_test.mjs | PASS | 0.1s |  |
| test:paint_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:pannenkoekenschip_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:parkplekken_test.mjs | PASS | 0.1s |  |
| test:partnerhud_test.mjs | PASS | 0.1s |  |
| test:passage_thin_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:pathbudget_test.mjs | PASS | 0.1s |  |
| test:peerd_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP peerd_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:percelen_test.mjs | PASS | 0.1s |  |
| test:perch_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:perf_marks_test.mjs | PASS | 0.1s |  |
| test:perf_norm_test.mjs | PASS | 0.1s |  |
| test:perfafrond3_test.mjs | PASS | 0.1s |  |
| test:perfafrond_test.mjs | PASS | 0.1s |  |
| test:perfrest2_test.mjs | PASS | 0.2s |  |
| test:perfrest_test.mjs | PASS | 0.1s |  |
| test:perfscan_test.mjs | PASS | 0.1s |  |
| test:perfstage_test.mjs | PASS | 0.1s |  |
| test:perron_trein_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP perron_trein_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:perronmateriaal_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:perrons_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:personages_test.mjs | PASS | 0.1s |  |
| test:personcache_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:picnicpeople_test.mjs | PASS | 0.1s |  |
| test:pigeon_sync_test.mjs | PASS | 0.1s |  |
| test:pitchputt_run_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP pitchputt_run_test.mjs: https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js is not vend |
| test:placement_audit_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:placesigns_test.mjs | PASS | 0.1s |  |
| test:plane_board_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:planecontrol_test.mjs | PASS | 0.1s |  |
| test:planepilot_test.mjs | PASS | 0.1s |  |
| test:player_singleton_audit_test.mjs | PASS | 0.6s |  |
| test:players_test.mjs | PASS | 0.1s |  |
| test:playtest_feedback_test.mjs | PASS | 0.1s |  |
| test:plekken_audit_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP plekken_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:ploegwerk_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:poilagenlezers_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:pointerlock_test.mjs | PASS | 0.4s |  |
| test:poisections_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:polderrail_test.mjs | PASS | 0.1s |  |
| test:police_lamps_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:police_tough_test.mjs | PASS | 0.1s |  |
| test:policerng_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:politie_dichtheid_test.mjs | PASS | 0.1s |  |
| test:politie_verkeer_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:politiepaard_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:postsamples_test.mjs | PASS | 0.1s |  |
| test:practice_test.mjs | PASS | 0.1s |  |
| test:prestaties_test.mjs | PASS | 0.1s |  |
| test:prestatiesgeluid_test.mjs | PASS | 0.1s |  |
| test:procedural_land_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:profile_busway_test.mjs | PASS | 0.1s |  |
| test:progress_test.mjs | PASS | 0.1s |  |
| test:prompttick_test.mjs | PASS | 0.1s |  |
| test:proprail_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:province_profile_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP provincie-extract (zet GDE_VIADUCT_FULL=1 en data/cache/province; die map bestaat alleen in de hoofd |
| test:publish_check_test.mjs | PASS | 0.1s |  |
| test:pubstatic_test.mjs | PASS | 0.1s |  |
| test:pursuit_sim_test.mjs | PASS | 0.1s |  |
| test:pvparena_test.mjs | PASS | 0.1s |  |
| test:pvpvertraging_test.mjs | PASS | 0.1s |  |
| test:qa_start_test.mjs | PASS | 0.1s |  |
| test:qte_story_test.mjs | PASS | 0.1s |  |
| test:racedecor_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:radio_graph_test.mjs | PASS | 0.1s |  |
| test:radio_uit_test.mjs | PASS | 0.1s |  |
| test:radioads_test.mjs | PASS | 0.1s |  |
| test:rail_lod_test.mjs | PASS | 0.1s |  |
| test:railbudget_test.mjs | PASS | 0.1s |  |
| test:railprofile_test.mjs | SKIP | 0.5s | niet gedraaid: SKIP railprofile_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit O |
| test:rakelings_test.mjs | PASS | 0.1s |  |
| test:randaudit_test.mjs | PASS | 0.1s |  |
| test:raychunks_test.mjs | PASS | 0.1s |  |
| test:rdnew_test.mjs | PASS | 0.1s |  |
| test:regattabaan_haven_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP regattabaan_haven_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114c |
| test:regattabaan_test.mjs | PASS | 0.1s |  |
| test:regattabots_test.mjs | PASS | 0.1s |  |
| test:regattaplas_test.mjs | PASS | 0.1s |  |
| test:regattaplas_wereld_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP regattaplas_wereld_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114 |
| test:regioleven_test.mjs | PASS | 0.1s |  |
| test:regions_test.mjs | PASS | 0.1s |  |
| test:reisaudit_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP reisaudit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:reisbeats_test.mjs | PASS | 0.1s |  |
| test:reiskeuze_test.mjs | PASS | 0.1s |  |
| test:reistijd_test.mjs | PASS | 0.1s |  |
| test:reisview_test.mjs | PASS | 0.1s |  |
| test:reklametaxi_test.mjs | PASS | 0.1s |  |
| test:release_builds_test.mjs | PASS | 4.1s |  |
| test:release_ci_test.mjs | PASS | 0.1s |  |
| test:release_designrules_test.mjs | PASS | 0.8s |  |
| test:release_docs_test.mjs | PASS | 0.1s |  |
| test:release_findings_test.mjs | PASS | 0.7s |  |
| test:release_gate_test.mjs | PASS | 0.1s |  |
| test:release_perf_test.mjs | PASS | 1.5s |  |
| test:release_reviewpack_test.mjs | PASS | 0.3s |  |
| test:release_visual_test.mjs | PASS | 1.1s |  |
| test:reuzenrad_invoer_test.mjs | PASS | 0.1s |  |
| test:reuzenrad_test.mjs | PASS | 0.1s |  |
| test:ring_hoop_test.mjs | PASS | 0.1s |  |
| test:ringrace_test.mjs | PASS | 0.1s |  |
| test:road_route_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province road net (scripts/world/build_province.mjs) |
| test:road_seams_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP road_seams_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:roadbudget_test.mjs | PASS | 0.1s |  |
| test:roadgraph_stitch_test.mjs | PASS | 0.1s |  |
| test:roadpreload_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:roadrage_test.mjs | PASS | 0.1s |  |
| test:roadshards_test.mjs | PASS | 0.1s |  |
| test:roadstructure_dispose_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:roeicoach_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:room_clock_test.mjs | PASS | 0.1s |  |
| test:route_bridge_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:route_quality_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP geen game/world met het provincienet (scripts/world/build_province.mjs) |
| test:routeribbon_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:run_tests_test.mjs | PASS | 0.2s |  |
| test:safehuisbotst_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:safehuisplek_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP safehuisplek_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:safehuisweg_test.mjs | PASS | 0.1s |  |
| test:safety_cine_test.mjs | PASS | 0.1s |  |
| test:safetywacht_test.mjs | PASS | 0.1s |  |
| test:samenbrowser_test.mjs | PASS | 0.1s |  |
| test:samenhub_test.mjs | PASS | 0.1s |  |
| test:samenplan_test.mjs | PASS | 0.1s |  |
| test:save_migration_test.mjs | PASS | 0.1s |  |
| test:save_parsepad_test.mjs | PASS | 0.1s |  |
| test:savegame_test.mjs | PASS | 0.1s |  |
| test:savemigrate_copy_test.mjs | PASS | 0.1s |  |
| test:saveslots_fuzz_test.mjs | PASS | 0.2s |  |
| test:saveslots_test.mjs | PASS | 0.1s |  |
| test:saveslotsui_test.mjs | PASS | 0.1s |  |
| test:scenariomusic_test.mjs | PASS | 0.1s |  |
| test:schaapontvoering_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:seatiles_test.mjs | PASS | 0.1s |  |
| test:secrets_scan_test.mjs | PASS | 0.4s |  |
| test:selfref_tdz_test.mjs | PASS | 0.3s |  |
| test:semitrailer_test.mjs | PASS | 0.1s |  |
| test:server_hosting_test.mjs | PASS | 0.1s |  |
| test:serverstaat_test.mjs | PASS | 0.1s |  |
| test:sessiekeuze_test.mjs | PASS | 0.1s |  |
| test:sessionboot_test.mjs | PASS | 1.2s |  |
| test:settings_online_test.mjs | PASS | 0.2s |  |
| test:settings_versie_test.mjs | PASS | 0.1s |  |
| test:sfx_audit_test.mjs | PASS | 0.2s |  |
| test:sfx_linkups_test.mjs | PASS | 0.3s |  |
| test:sfx_test.mjs | PASS | 3.3s |  |
| test:sfxsamples_test.mjs | PASS | 0.3s |  |
| test:shadowlevel_test.mjs | PASS | 0.1s |  |
| test:shadowsnap_test.mjs | PASS | 0.1s |  |
| test:shopbind_test.mjs | PASS | 0.1s |  |
| test:shoplist_test.mjs | PASS | 0.1s |  |
| test:shopplaces_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:shops_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:shopsign_test.mjs | PASS | 0.1s |  |
| test:shopspots_test.mjs | PASS | 0.1s |  |
| test:sidejob_glyph_test.mjs | PASS | 0.1s |  |
| test:sidejobcontext_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:sidejobprofiel_test.mjs | PASS | 0.1s |  |
| test:signalement_test.mjs | PASS | 0.1s |  |
| test:signblades_test.mjs | PASS | 0.1s |  |
| test:simambient_test.mjs | PASS | 0.1s |  |
| test:simauto_test.mjs | PASS | 0.1s |  |
| test:simbridge_test.mjs | PASS | 0.1s |  |
| test:simdienst_test.mjs | PASS | 0.1s |  |
| test:simlagen_test.mjs | PASS | 0.1s |  |
| test:simworker_equiv_test.mjs | PASS | 2.7s |  |
| test:simworker_test.mjs | PASS | 0.1s |  |
| test:skatefiets_test.mjs | PASS | 0.1s |  |
| test:skutsje_fair_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:sluizen_test.mjs | PASS | 0.2s |  |
| test:snackautomaat_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:snackketen_test.mjs | PASS | 0.1s |  |
| test:snelwaypoint_test.mjs | PASS | 0.1s |  |
| test:soundcaptions_test.mjs | PASS | 0.1s |  |
| test:source_bytes_test.mjs | PASS | 0.3s |  |
| test:space_gate_test.mjs | PASS | 0.1s |  |
| test:spatialgrid_test.mjs | PASS | 0.1s |  |
| test:spec_check_test.mjs | PASS | 0.3s |  |
| test:specialpeds_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:speech_test.mjs | PASS | 0.1s |  |
| test:spelers_budget_test.mjs | PASS | 0.3s |  |
| test:spelersregister_test.mjs | PASS | 0.1s |  |
| test:spelerstekst_aantallen_test.mjs | PASS | 0.1s |  |
| test:spelmenu_test.mjs | PASS | 0.1s |  |
| test:speltekst_aantallen_test.mjs | PASS | 0.1s |  |
| test:spullen_eten_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:spullen_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:stad_namen_test.mjs | PASS | 0.1s |  |
| test:stad_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP stad_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:stadmissies_test.mjs | PASS | 0.1s |  |
| test:stadsplan_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:stadsprofielen_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP waterhart: geen game/world |
| test:stagecheck_test.mjs | PASS | 0.1s |  |
| test:stageout_test.mjs | PASS | 0.1s |  |
| test:stagesets_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:stagetiming_test.mjs | PASS | 0.1s |  |
| test:startkaart_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:startroute_test.mjs | PASS | 0.1s |  |
| test:startscreen_version_test.mjs | PASS | 0.1s |  |
| test:statecheck_test.mjs | PASS | 0.1s |  |
| test:staticbatch_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:station_machine_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:stationlife_test.mjs | PASS | 0.1s |  |
| test:steam_test.mjs | PASS | 0.7s |  |
| test:steerscale_test.mjs | PASS | 0.1s |  |
| test:stings_test.mjs | PASS | 0.1s |  |
| test:stopconventie_test.mjs | PASS | 0.2s |  |
| test:storage_migration_test.mjs | PASS | 0.3s |  |
| test:story_similarity_test.mjs | PASS | 3.3s |  |
| test:storyallies_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:storyapps_test.mjs | PASS | 0.1s |  |
| test:storychoice_test.mjs | PASS | 0.3s |  |
| test:storyclarity_test.mjs | PASS | 0.1s |  |
| test:storydata_test.mjs | PASS | 0.2s |  |
| test:storyflow_nieuw_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:storyjump_test.mjs | PASS | 0.1s |  |
| test:storyregie_test.mjs | PASS | 0.1s |  |
| test:storysave_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:storytest_verwachting_test.mjs | PASS | 0.1s |  |
| test:storytravel_test.mjs | PASS | 0.3s |  |
| test:straatpraat_test.mjs | PASS | 0.1s |  |
| test:streambudget_test.mjs | PASS | 0.1s |  |
| test:streaming_gaps_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:streekaudit_test.mjs | PASS | 0.1s |  |
| test:streekplekken_test.mjs | PASS | 0.1s |  |
| test:streekuitdaging_test.mjs | PASS | 0.1s |  |
| test:streekverkeer_test.mjs | PASS | 0.1s |  |
| test:streetfurniture_budget_test.mjs | PASS | 0.1s |  |
| test:streetlife_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:studentenfiets_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:summerday_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:sunrules_clock_test.mjs | PASS | 0.1s |  |
| test:sunrules_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:surface_blend_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:surface_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:swim_escape_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP swim_escape_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit O |
| test:syntaxcheck_test.mjs | PASS | 0.6s |  |
| test:taxi_en_waypoint_test.mjs | PASS | 0.1s |  |
| test:tegel_schoon_test.mjs | PASS | 0.1s |  |
| test:tegellezers_test.mjs | PASS | 0.7s |  |
| test:tekst_encoding_test.mjs | PASS | 1.2s |  |
| test:telefoon_berichten_test.mjs | PASS | 0.1s |  |
| test:terrain_test.mjs | PASS | 0.3s |  |
| test:terrainaudit_test.mjs | PASS | 0.1s |  |
| test:terraincache_test.mjs | PASS | 0.1s |  |
| test:terrainmateriaal_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:terrainmerge_test.mjs | PASS | 0.1s |  |
| test:terrainprofiel_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:test_all_test.mjs | PASS | 0.1s |  |
| test:testketen_test.mjs | PASS | 0.5s |  |
| test:testmenu_test.mjs | PASS | 0.1s |  |
| test:text_audit_test.mjs | PASS | 4.1s |  |
| test:textfield_test.mjs | PASS | 0.1s |  |
| test:tilebudget_test.mjs | PASS | 0.1s |  |
| test:tilechunk_test.mjs | PASS | 0.1s |  |
| test:tiledrop_test.mjs | PASS | 0.1s |  |
| test:tilefocus_test.mjs | PASS | 0.1s |  |
| test:tilegreenery_test.mjs | PASS | 0.1s |  |
| test:tileplace_segdist_test.mjs | PASS | 0.1s |  |
| test:tileplace_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:tilestore_test.mjs | PASS | 0.3s |  |
| test:tilestore_timeout_test.mjs | PASS | 0.6s |  |
| test:tilewater_synth_test.mjs | PASS | 0.1s |  |
| test:tilewater_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:tilewatermask_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:tileworld_pinned_test.mjs | PASS | 0.1s |  |
| test:tileworld_resident_test.mjs | PASS | 0.1s |  |
| test:tileworld_sparse_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:tileworld_test.mjs | SKIP | 0.6s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:todo_begin_test.mjs | PASS | 0.1s |  |
| test:todo_ui_test.mjs | PASS | 0.1s |  |
| test:touch_situaties_test.mjs | PASS | 0.1s |  |
| test:touch_test.mjs | PASS | 0.1s |  |
| test:touch_wiring_test.mjs | PASS | 0.1s |  |
| test:touchui_test.mjs | PASS | 0.1s |  |
| test:traffic_capacity_test.mjs | PASS | 0.1s |  |
| test:trafficlights_rain_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:trafficlights_tiles_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:trafficpath_test.mjs | SKIP | 0.2s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:trailerplan_test.mjs | PASS | 0.1s |  |
| test:train_contact_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP train_contact_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:train_ride_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP train_ride_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:train_smooth_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP train_smooth_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:trainride_test.mjs | PASS | 0.1s |  |
| test:treeclear_test.mjs | PASS | 0.1s |  |
| test:trein_lod_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:treincabine_test.mjs | PASS | 0.1s |  |
| test:treincontrole_test.mjs | PASS | 0.1s |  |
| test:treinlayout_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:treinschade_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:tts_gateway_test.mjs | PASS | 0.3s |  |
| test:tts_opnamelijst_test.mjs | PASS | 0.2s |  |
| test:tts_tessa_test.mjs | PASS | 0.1s |  |
| test:tuningplan_test.mjs | PASS | 0.1s |  |
| test:uitjepaneel_test.mjs | PASS | 0.1s |  |
| test:uitjescene_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:uitkijkpunt_test.mjs | PASS | 0.1s |  |
| test:undef_check_test.mjs | PASS | 3.6s |  |
| test:vaar_route_water_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP vaar_route_water_test: geen game/world met de provincie |
| test:vaardienst_test.mjs | PASS | 0.1s |  |
| test:vaarnet_houseboat_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:vaarnet_huizen_test.mjs | PASS | 0.1s |  |
| test:vaarnet_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vaarwegklasse_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP vaarwegklasse_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:validity_test.mjs | PASS | 0.1s |  |
| test:variant_test.mjs | PASS | 0.1s |  |
| test:vault_test.mjs | PASS | 0.1s |  |
| test:vehicle_dedupe_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vehicle_finite_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vehicle_interior_plate_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vehicle_steal_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vehicle_wreck_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vehicle_zfight_test.mjs | FAIL | 0.2s | FAIL: zfight_audit eindigde met 1 (node:internal/modules/customization_hooks:417:10) FAIL: zfight_audit eindigde met 1 ( |
| test:vehicledamage_test.mjs | PASS | 0.1s |  |
| test:vehicledoors3d_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vehicledoors_test.mjs | PASS | 0.1s |  |
| test:vehicleenter_test.mjs | PASS | 0.1s |  |
| test:vehicleindex_test.mjs | PASS | 0.1s |  |
| test:vehicleregister_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vendorlock_test.mjs | PASS | 0.1s |  |
| test:verhaalopdrachten_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:verken_dichtheid_test.mjs | PASS | 0.1s |  |
| test:verken_ontdekking_test.mjs | PASS | 0.1s |  |
| test:viewdist_test.mjs | PASS | 0.1s |  |
| test:vis_test.mjs | PASS | 0.2s |  |
| test:vliegschool_stand_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vliegschool_test.mjs | PASS | 0.2s |  |
| test:vliegtuigprops_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vluchtdienst_test.mjs | PASS | 0.1s |  |
| test:voertuigbediening_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:voertuigmodel_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:voice_lookup_audit_test.mjs | PASS | 0.3s |  |
| test:voicebank_retry_test.mjs | PASS | 2.1s |  |
| test:voicetiming_test.mjs | FAIL | 0.1s | FAIL de cinematic speelt met dezelfde duur en regels FAIL de cinematic speelt met dezelfde duur en regels FAIL de gasten |
| test:vrachtkosten_test.mjs | PASS | 0.1s |  |
| test:vrachtmarkt_test.mjs | PASS | 0.1s |  |
| test:vrachtruimte3d_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:vrachtruimte_test.mjs | PASS | 0.1s |  |
| test:vrijgezellen_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:wachtprops_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:wandeling_activiteit_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:wanted_balance_test.mjs | PASS | 0.1s |  |
| test:wanted_flow_test.mjs | PASS | 0.1s |  |
| test:wantedlevels_test.mjs | PASS | 0.1s |  |
| test:wantedwhy_test.mjs | PASS | 0.1s |  |
| test:wapenbezit_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:water_layers_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:water_look_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:water_patch_dry_test.mjs | PASS | 0.1s |  |
| test:water_rule_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:water_spots_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP water_spots_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:water_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:waterdupes_test.mjs | PASS | 0.1s |  |
| test:waterkant_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:waterplekken_test.mjs | PASS | 0.1s |  |
| test:waypoint_klopt_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP waypoint_klopt_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen ui |
| test:weapon_audio_test.mjs | PASS | 0.1s |  |
| test:weatherlook_test.mjs | PASS | 0.1s |  |
| test:weatherstate_test.mjs | PASS | 0.5s |  |
| test:web_shell_test.mjs | PASS | 0.1s |  |
| test:webboot_test.mjs | PASS | 0.1s |  |
| test:webprecache_test.mjs | PASS | 0.1s |  |
| test:webpreload_test.mjs | PASS | 0.1s |  |
| test:website_test.mjs | PASS | 0.4s |  |
| test:weer_polish_test.mjs | PASS | 0.1s |  |
| test:weerdag_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:weerlook_test.mjs | PASS | 0.1s |  |
| test:weernacht_test.mjs | PASS | 0.1s |  |
| test:wereldprops_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:werf_test.mjs | PASS | 0.1s |  |
| test:werf_wereld_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP werf_wereld_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514 |
| test:werflive_test.mjs | PASS | 0.2s |  |
| test:werktuigen_test.mjs | PASS | 0.1s |  |
| test:wierde_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:wijk_highlights_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:wijken_seen_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:wijkintocht_test.mjs | PASS | 0.2s |  |
| test:wijkterminologie_test.mjs | PASS | 0.1s |  |
| test:wildlife_road_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP wildlife_road_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:windmini_test.mjs | PASS | 0.1s |  |
| test:winkelkit_test.mjs | PASS | 0.1s |  |
| test:world_eigenaar_test.mjs | PASS | 0.9s |  |
| test:world_tiles_test.mjs | SKIP | 0.6s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:world_versie_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP world_versie_test: geen game/world (cd desktop && npm run stage) |
| test:worldbuilder_test.mjs | PASS | 0.1s |  |
| test:worldmarker_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:wrakduiken_test.mjs | PASS | 0.1s |  |
| test:wrakopruim_test.mjs | PASS | 0.1s |  |
| test:zeeschepen_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:zeeschipvaart_test.mjs | PASS | 0.1s |  |
| test:zeilrules_test.mjs | PASS | 0.1s |  |
| test:zeilvaren_test.mjs | PASS | 0.1s |  |
| test:zwemklim_test.mjs | SKIP | 0.1s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:coop_tcp_test.mjs | PASS | 18.7s |  |
| test:coopduur_test.mjs | PASS | 2.6s |  |

</details>

## Zwaar (wereldchecks)

**Niet gedraaid** in deze run.

## Electron (smoke, verhaal, bot, beelden)

**Niet gedraaid** in deze run.

## Wat niemand heeft gezien

Niemand heeft dit rapport of deze beelden met eigen ogen bekeken: een geslaagde beeldcheck zegt alleen dat een beeld niet zwart, leeg of ongeldig is en niet sterk afwijkt van de vorige run, niet dat het er goed uitziet.
