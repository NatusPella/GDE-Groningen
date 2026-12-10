# Testrapport 20261116-151200

## Samenvatting

- 2 items mislukt: 864 geslaagd, 2 mislukt, 0 over de tijdslimiet, 100 niet gedraaid.
- Nieuw sinds de vorige run: 2 (test:coop_licht_test.mjs, test:docs_index_test.mjs).
- Fasen niet gedraaid: zwaar, electron.
- Niemand heeft dit rapport of deze beelden met eigen ogen bekeken: een geslaagde beeldcheck zegt alleen dat een beeld niet zwart, leeg of ongeldig is en niet sterk afwijkt van de vorige run, niet dat het er goed uitziet.

## Licht (modules, audits, tests)

Duur 6m48s. 864 geslaagd, 2 mislukt, 0 timeout, 100 niet gedraaid. Geen vorige run om mee te vergelijken.

**Nieuwe fouten:** `test:coop_licht_test.mjs`, `test:docs_index_test.mjs`

### Mislukt

| Item | Status | Duur | Wat |
|---|---|---|---|
| test:coop_licht_test.mjs | FAIL (nieuw) | 74.7s | FAIL    coop/nodehost_lijst_test.mjs PASS    coop/bestuurflow_test.mjs coop/bestuurflow_test: 4 stromen, 125 controles ok PASS    coop/bijbaan_test.mjs bijbaan_test: 19 tests ok PASS    coop/bijbaanparallel_test.mjs bijb |
| test:docs_index_test.mjs | FAIL (nieuw) | 0.1s | FAIL elk los document staat in docs/README.md (QA-AUDIT-2026-11-16.md) FAIL elk los document staat in docs/README.md (QA-AUDIT-2026-11-16.md) FAIL de index dekt alle losse docs docs_index_test: FAIL |

Oorzaak per mislukt item (register in scripts/lib/testoorzaken.mjs):

- `test:coop_licht_test.mjs`: oorzaak nog niet onderzocht
- `test:docs_index_test.mjs`: oorzaak nog niet onderzocht

### Eerder instabiel of onterecht mislukt (nu niet)

- `voice_coverage` (PASS): bug, dead_code.mjs haalde `export` weg bij JOB_LINES; voicelines_collect zocht op die tekst en crashte (marker not found). Zoekt nu ook zonder export.
- `test:activiteitenspots_test.mjs` (PASS): verouderd, op de nieuwste main groen; de eerdere fout (19 activiteiten) was al verholpen door andere commits (niet nader onderzocht).
- `test:bus_route_test.mjs` (SKIP): bug, overlayhold.js startte bij het importeren een setInterval van 150 ms die Node open hield: de test was klaar maar het proces sloot niet af (TIMEOUT). Timer is nu unref'd.
- `test:country_vehicles_test.mjs` (SKIP): verouderd, Eelde ligt in Drenthe, buiten de provincietegels (nu Haren); het procedurele platteland bestaat alleen buiten de data (#124), dus de boerderijtrekkers komen van de schuren van de tegels; de grasremtest gebruikte de stadskaart als groundMap en een te kort stuk gras/te korte rit.
- `test:edgescene_test.mjs` (PASS): verouderd, overlayhold.js riep document.querySelector aan op de nepdocument van de tests; op de nieuwste main opgelost door andere commits (niet nader onderzocht).
- `test:facilities_test.mjs` (SKIP): verouderd, de test laadde de tegels rond de respawnplekken niet in zoals het spel doet; 39/50 auto's was ontbrekende residentie, nu 48/50.
- `test:flat_tire_test.mjs` (PASS): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:import_cycles_test.mjs` (PASS): bug, coopscene.js importeerde cinematics.js en storytalk.js (beide in de grote cyclus) en trok zichzelf en samenpanel.js de cyclus in (125 tegen limiet 123). Die twee worden nu lui geladen via import(); de limiet bleef 123.
- `test:motorbike_test.mjs` (PASS): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:net_brokers_test.mjs` (PASS): instabiel, de PeerJS-terugval sprong na 60 ms in als de broker onder belasting nog niet "ok" was; nu 300 ms.
- `test:ommelandplace_test.mjs` (SKIP): instabiel, steekproef van 12 echte horecaplekken viel met 7/12 net onder de 60% (een café zonder autoweg binnen 80 m krijgt terecht geen deur); steekproef is nu 40.
- `test:paint_test.mjs` (PASS): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:placement_audit_test.mjs` (SKIP): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:steam_test.mjs` (PASS): verouderd, steam/achievements.json was niet opnieuw gegenereerd na nieuwe prestaties en STEAM-KLAAR telde 186 in plaats van 187.
- `test:sunrules_test.mjs` (PASS): verouderd, muggingrules.isNight is in 43ffdf95 weggehaald (ongebruikt); de test riep hem nog aan. De regel is weg, nightFactor blijft getest.
- `test:vehicledoors3d_test.mjs` (PASS): verouderd, op de nieuwste main groen (andere commits; niet nader onderzocht).
- `test:water_layers_test.mjs` (SKIP): bug, zelfde als bus_route_test: de overlayhold-timer hield het proces open.
- `test:water_patch_dry_test.mjs` (PASS): verouderd, markDryRoad vraagt het water sinds 4d0b0e43 met waterGrid.query op; de nepkaart van de test had die methode niet.

### Niet gedraaid

- `test:akte1_doelen_test.mjs`: niet gedraaid: SKIP akte1_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:akte2_doelen_test.mjs`: niet gedraaid: SKIP akte2_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:akte3_test.mjs`: niet gedraaid: SKIP akte3_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:bag_lod22_test.mjs`: niet gedraaid: SKIP geen 3D BAG-extractie (GDE_BAG_EXTRACT of data/cache/3dbag-province/extract): de tegel met echte plekken is niet getest
- `test:barge_test.mjs`: niet gedraaid: SKIP barge_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:beppe_site_test.mjs`: niet gedraaid: SKIP beppe_site_test: geen game/world met de provincie
- `test:boat_sea_test.mjs`: niet gedraaid: SKIP no province layer (game/world/index-provincie.json)
- `test:boat_waypoint_test.mjs`: niet gedraaid: SKIP boat_waypoint_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:bot_bikerace_test.mjs`: niet gedraaid: SKIP simulatie: geen game/world
- `test:bourtange_test.mjs`: niet gedraaid: SKIP bourtange_test: geen game/world met de provincie
- `test:bridge_audit_test.mjs`: niet gedraaid: SKIP bridge_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:bridge_dek_test.mjs`: niet gedraaid: SKIP bridge_dek_test: geen game/world met de provincie
- `test:bridge_posts_test.mjs`: niet gedraaid: SKIP bridge_posts_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:buildingheights_test.mjs`: niet gedraaid: SKIP buildingheights_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:bus_route_test.mjs`: niet gedraaid: SKIP bus_route_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:canopy_base_test.mjs`: niet gedraaid: SKIP canopy_base_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:carillon_test.mjs`: niet gedraaid: SKIP carillon_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:casework_test.mjs`: niet gedraaid: SKIP casework_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:collisie_gaten_test.mjs`: niet gedraaid: SKIP collisie_gaten_test: geen game/world met de provincie
- `test:corridor_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:country_camera_test.mjs`: niet gedraaid: SKIP country_camera_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:country_delivery_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:country_vehicles_test.mjs`: niet gedraaid: SKIP country_vehicles_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:cutscene_tree_test.mjs`: niet gedraaid: SKIP het werelddeel: game/world ontbreekt (stage eerst)
- `test:dienstregeling_test.mjs`: niet gedraaid: SKIP dienstregeling_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:evenementen_test.mjs`: niet gedraaid: SKIP randcheck: geen game/world
- `test:facilities_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:furniture_test.mjs`: niet gedraaid: SKIP furniture_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:garage_zone_test.mjs`: niet gedraaid: SKIP garage_zone_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:geheimen_deur_test.mjs`: niet gedraaid: SKIP geheimen_deur_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:grass_water_paved_test.mjs`: niet gedraaid: SKIP grass_water_paved_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:greenery_test.mjs`: niet gedraaid: SKIP greenery_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:greenwater_test.mjs`: niet gedraaid: SKIP greenwater_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:hamlet_traffic_test.mjs`: niet gedraaid: SKIP hamlet_traffic_test: geen game/world
- `test:house_water_audit_test.mjs`: niet gedraaid: SKIP house_water_audit_test: geen game/world met de provincie
- `test:interieurs_test.mjs`: niet gedraaid: SKIP interieurs_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:keuzewerk_test.mjs`: niet gedraaid: SKIP keuzewerk_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:kitcover_test.mjs`: niet gedraaid: SKIP echte kits: geen game/world
- `test:landfile_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:lanes_test.mjs`: niet gedraaid: SKIP lanes_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:lanetaper_test.mjs`: niet gedraaid: SKIP lanetaper_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:loadworld_test.mjs`: niet gedraaid: SKIP loadworld_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:machinist_test.mjs`: niet gedraaid: SKIP machinist_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:marinas_test.mjs`: niet gedraaid: SKIP marinas_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:marktfiets_test.mjs`: niet gedraaid: SKIP marktfiets_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:minigames2_test.mjs`: niet gedraaid: SKIP minigames2_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:minigames3_test.mjs`: niet gedraaid: SKIP minigames3_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:minigames_test.mjs`: niet gedraaid: SKIP minigames_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:missieplek_test.mjs`: niet gedraaid: SKIP missieplek_test werelddeel: geen game/world met de provincie
- `test:mode_route_test.mjs`: niet gedraaid: SKIP mode_route_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:movable_paint_test.mjs`: niet gedraaid: SKIP movable_paint_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:muggings_test.mjs`: niet gedraaid: SKIP muggings_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:museum_placement_test.mjs`: niet gedraaid: SKIP museum_placement_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:navgraph_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:offroad_scan_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:ommelandplace_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:overlap_test.mjs`: niet gedraaid: SKIP overlap_test: geen game/world met de provincielaag
- `test:peerd_test.mjs`: niet gedraaid: SKIP peerd_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:perron_trein_test.mjs`: niet gedraaid: SKIP perron_trein_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:placement_audit_test.mjs`: niet gedraaid: SKIP placement_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:plekken_audit_test.mjs`: niet gedraaid: SKIP plekken_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:procedural_land_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:province_profile_test.mjs`: niet gedraaid: SKIP provincie-extract (zet GDE_VIADUCT_FULL=1 en data/cache/province; die map bestaat alleen in de hoofdmap)
- `test:railprofile_test.mjs`: niet gedraaid: SKIP railprofile_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:regattabaan_haven_test.mjs`: niet gedraaid: SKIP regattabaan_haven_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514c\game\world
- `test:regattaplas_wereld_test.mjs`: niet gedraaid: SKIP regattaplas_wereld_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514c\game\world
- `test:reisaudit_test.mjs`: niet gedraaid: SKIP reisaudit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:road_route_test.mjs`: niet gedraaid: SKIP no game/world with the province road net (scripts/world/build_province.mjs)
- `test:road_seams_test.mjs`: niet gedraaid: SKIP road_seams_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:route_bridge_test.mjs`: niet gedraaid: SKIP route_bridge_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:route_quality_test.mjs`: niet gedraaid: SKIP geen game/world met het provincienet (scripts/world/build_province.mjs)
- `test:safehuisplek_test.mjs`: niet gedraaid: SKIP safehuisplek_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:shopplaces_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:stad_test.mjs`: niet gedraaid: SKIP stad_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:stadsprofielen_test.mjs`: niet gedraaid: SKIP waterhart: geen game/world
- `test:station_machine_test.mjs`: niet gedraaid: SKIP echte tegels: geen game/world
- `test:storyflow_nieuw_test.mjs`: niet gedraaid: SKIP storyflow_nieuw_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:streetlife_test.mjs`: niet gedraaid: SKIP streetlife_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:surface_blend_test.mjs`: niet gedraaid: SKIP surface_blend_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:surface_test.mjs`: niet gedraaid: SKIP surface_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:swim_escape_test.mjs`: niet gedraaid: SKIP swim_escape_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:tileplace_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:tileworld_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:trafficpath_test.mjs`: niet gedraaid: SKIP trafficpath_test: geen game/world
- `test:train_contact_test.mjs`: niet gedraaid: SKIP train_contact_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:train_ride_test.mjs`: niet gedraaid: SKIP train_ride_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:train_smooth_test.mjs`: niet gedraaid: SKIP train_smooth_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:vaar_route_water_test.mjs`: niet gedraaid: SKIP vaar_route_water_test: geen game/world met de provincie
- `test:vaarnet_houseboat_test.mjs`: niet gedraaid: SKIP no game/world with the province layer
- `test:vaarwegklasse_test.mjs`: niet gedraaid: SKIP vaarwegklasse_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:vliegschool_stand_test.mjs`: niet gedraaid: SKIP vliegschool_stand_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:water_layers_test.mjs`: niet gedraaid: SKIP the real tiles: no game/world with the province layer
- `test:water_rule_test.mjs`: niet gedraaid: SKIP water_rule_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:water_spots_test.mjs`: niet gedraaid: SKIP water_spots_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:water_test.mjs`: niet gedraaid: SKIP water_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:waypoint_klopt_test.mjs`: niet gedraaid: SKIP waypoint_klopt_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM)
- `test:werf_wereld_test.mjs`: niet gedraaid: SKIP werf_wereld_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514c\game\world
- `test:wildlife_road_test.mjs`: niet gedraaid: SKIP wildlife_road_test.mjs: geen game/world (cd desktop && npm run stage)
- `test:world_tiles_test.mjs`: niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage)
- `test:world_versie_test.mjs`: niet gedraaid: SKIP world_versie_test: geen game/world (cd desktop && npm run stage)

<details><summary>Alle items</summary>

| Item | Status | Duur | Opmerking |
|---|---|---|---|
| module-check | PASS | 2m13s |  |
| import_check | PASS | 3.2s |  |
| undef_check | PASS | 3.6s |  |
| voice_coverage | PASS | 0.7s |  |
| text_audit | PASS | 4.3s |  |
| player_singleton_audit | PASS | 1.3s |  |
| world_eigenaar | PASS | 1.0s |  |
| spec_check | PASS | 0.2s |  |
| dode-code | PASS | 1.0s | 0 wees-modules, 175 ongebruikte exports (eerste meting, nog geen drempel) |
| test:a11y_test.mjs | PASS | 0.1s |  |
| test:aaien_test.mjs | PASS | 2.6s |  |
| test:achievements_defs_test.mjs | PASS | 0.1s |  |
| test:activiteitencatalogus_test.mjs | PASS | 0.1s |  |
| test:activiteitensfeer_test.mjs | PASS | 0.5s |  |
| test:activiteitenspots_test.mjs | PASS | 0.1s |  |
| test:activiteitlaag_test.mjs | PASS | 0.4s |  |
| test:activityfilter_test.mjs | PASS | 0.1s |  |
| test:activityhub_test.mjs | PASS | 0.1s |  |
| test:actoranim_test.mjs | PASS | 0.1s |  |
| test:akte1_doelen_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP akte1_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:akte2_doelen_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP akte2_doelen_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:akte3_test.mjs | SKIP | 1.5s | niet gedraaid: SKIP akte3_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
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
| test:bag3d_test.mjs | PASS | 0.5s |  |
| test:bag_lod22_test.mjs | SKIP | 1.8s | niet gedraaid: SKIP geen 3D BAG-extractie (GDE_BAG_EXTRACT of data/cache/3dbag-province/extract): de tegel met echte ple |
| test:bakeround_test.mjs | PASS | 0.1s |  |
| test:balans_test.mjs | PASS | 0.1s |  |
| test:barge_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP barge_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:basketrider_test.mjs | PASS | 0.1s |  |
| test:beleidswinkel_test.mjs | PASS | 0.1s |  |
| test:benchstats_test.mjs | PASS | 0.1s |  |
| test:beppe_garden_test.mjs | PASS | 0.1s |  |
| test:beppe_site_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP beppe_site_test: geen game/world met de provincie |
| test:beppe_texts_test.mjs | PASS | 0.1s |  |
| test:besturing_overzicht_test.mjs | PASS | 0.1s |  |
| test:besturing_zoek_test.mjs | PASS | 0.1s |  |
| test:bewegingrules_test.mjs | PASS | 0.1s |  |
| test:bieten_truck_test.mjs | PASS | 0.5s |  |
| test:bietenloonwerk_test.mjs | PASS | 0.5s |  |
| test:bietenoogst_a1_test.mjs | PASS | 0.6s |  |
| test:bietenrules_test.mjs | PASS | 0.1s |  |
| test:bijbaananker_test.mjs | PASS | 0.1s |  |
| test:bijbaanregels_test.mjs | PASS | 0.1s |  |
| test:bikerider_test.mjs | PASS | 0.9s |  |
| test:bikespeaker_test.mjs | PASS | 0.1s |  |
| test:blobschaduw_test.mjs | PASS | 0.1s |  |
| test:blockregels_test.mjs | PASS | 0.1s |  |
| test:blokseinen_test.mjs | PASS | 0.1s |  |
| test:boardquad_test.mjs | PASS | 0.1s |  |
| test:boat_fits_test.mjs | PASS | 0.1s |  |
| test:boat_land_test.mjs | PASS | 0.3s |  |
| test:boat_sea_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP no province layer (game/world/index-provincie.json) |
| test:boat_traffic_test.mjs | PASS | 0.5s |  |
| test:boat_waypoint_test.mjs | SKIP | 1.3s | niet gedraaid: SKIP boat_waypoint_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:boerderij_test.mjs | PASS | 0.2s |  |
| test:boerderijcontracten_test.mjs | PASS | 0.1s |  |
| test:boerderijdag_test.mjs | PASS | 0.1s |  |
| test:boerderijgast_test.mjs | PASS | 0.2s |  |
| test:boerderijui_machines_test.mjs | PASS | 3.6s |  |
| test:boerderijui_percelen_test.mjs | PASS | 1.0s |  |
| test:boerderijui_rust_test.mjs | PASS | 1.0s |  |
| test:boerderijwereld_test.mjs | PASS | 3.4s |  |
| test:bootinterieur3d_test.mjs | PASS | 0.3s |  |
| test:bootinterieur_test.mjs | PASS | 0.1s |  |
| test:bootplek_test.mjs | PASS | 0.1s |  |
| test:borden_test.mjs | PASS | 0.1s |  |
| test:bot_actsweep_test.mjs | PASS | 0.3s |  |
| test:bot_bikerace_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP simulatie: geen game/world |
| test:bot_bord_test.mjs | PASS | 1.2s |  |
| test:bot_cheatvrij_test.mjs | PASS | 0.1s |  |
| test:bot_vlieg_test.mjs | PASS | 0.9s |  |
| test:botanalysis_test.mjs | PASS | 0.1s |  |
| test:botlogic_test.mjs | PASS | 0.1s |  |
| test:botstoryhaken_test.mjs | PASS | 0.1s |  |
| test:botwire_test.mjs | PASS | 0.2s |  |
| test:bourtange_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP bourtange_test: geen game/world met de provincie |
| test:bridge_audit_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP bridge_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:bridge_auto_test.mjs | PASS | 0.1s |  |
| test:bridge_dek_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP bridge_dek_test: geen game/world met de provincie |
| test:bridge_far_test.mjs | PASS | 0.3s |  |
| test:bridge_hint_test.mjs | PASS | 0.1s |  |
| test:bridge_posts_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP bridge_posts_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:bridgehit_test.mjs | PASS | 0.1s |  |
| test:bridgehitworld_test.mjs | PASS | 0.1s |  |
| test:building_nudge_test.mjs | PASS | 0.3s |  |
| test:buildingcap_test.mjs | PASS | 0.1s |  |
| test:buildingheights_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP buildingheights_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen u |
| test:buildonly_test.mjs | PASS | 1.2s |  |
| test:bumpercar_test.mjs | PASS | 0.1s |  |
| test:bus_aanhanger_test.mjs | PASS | 0.1s |  |
| test:bus_handling_test.mjs | PASS | 0.3s |  |
| test:bus_hobbel_test.mjs | PASS | 1.3s |  |
| test:bus_lines_test.mjs | PASS | 0.1s |  |
| test:bus_route_test.mjs | SKIP | 1.1s | niet gedraaid: SKIP bus_route_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:busbestuur_test.mjs | PASS | 0.1s |  |
| test:busboard_test.mjs | PASS | 0.1s |  |
| test:busdienst_test.mjs | PASS | 0.1s |  |
| test:businterieur3d_test.mjs | PASS | 0.4s |  |
| test:businterieur_test.mjs | PASS | 0.2s |  |
| test:busride_test.mjs | PASS | 0.1s |  |
| test:busroads_test.mjs | PASS | 0.1s |  |
| test:busservice_test.mjs | PASS | 0.1s |  |
| test:busspawn_test.mjs | PASS | 0.3s |  |
| test:busui_test.mjs | PASS | 0.5s |  |
| test:busy_test.mjs | PASS | 0.1s |  |
| test:cabin_test.mjs | PASS | 1.4s |  |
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
| test:casework_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP casework_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:cemetery_route_test.mjs | PASS | 1.1s |  |
| test:changelog_section_test.mjs | PASS | 5.9s |  |
| test:chasewait_test.mjs | PASS | 1.5s |  |
| test:cheatplan_test.mjs | PASS | 0.1s |  |
| test:cheats_test.mjs | PASS | 1.5s |  |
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
| test:cockpit_test.mjs | PASS | 1.4s |  |
| test:collider_keuring_test.mjs | PASS | 0.1s |  |
| test:collisie_gaten_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP collisie_gaten_test: geen game/world met de provincie |
| test:containerplan_test.mjs | PASS | 0.1s |  |
| test:controlhint_test.mjs | PASS | 0.1s |  |
| test:controls_test.mjs | PASS | 0.1s |  |
| test:convoy_test.mjs | PASS | 0.3s |  |
| test:coop388_test.mjs | PASS | 0.6s |  |
| test:coop434_test.mjs | PASS | 0.3s |  |
| test:coop_lekken_test.mjs | PASS | 0.8s |  |
| test:coop_licht_test.mjs | FAIL | 74.7s | FAIL    coop/nodehost_lijst_test.mjs PASS    coop/bestuurflow_test.mjs coop/bestuurflow_test: 4 stromen, 125 controles o |
| test:coop_scenarios_test.mjs | PASS | 1.0s |  |
| test:coop_test.mjs | PASS | 0.1s |  |
| test:coopbeloning_test.mjs | PASS | 0.1s |  |
| test:coopbestuur_crash_test.mjs | PASS | 1.3s |  |
| test:coopbestuur_proxy_pariteit_test.mjs | PASS | 1.2s |  |
| test:coopbestuur_test.mjs | PASS | 0.4s |  |
| test:coopbezig_test.mjs | PASS | 0.5s |  |
| test:coopbezit_test.mjs | PASS | 0.1s |  |
| test:coopboot_test.mjs | PASS | 0.1s |  |
| test:coopcheck434_test.mjs | PASS | 0.2s |  |
| test:coopchoice_test.mjs | PASS | 0.1s |  |
| test:coopcore_test.mjs | PASS | 1.7s |  |
| test:coopcut_test.mjs | PASS | 1.0s |  |
| test:coopdeel_test.mjs | PASS | 0.4s |  |
| test:coopextra_test.mjs | PASS | 0.2s |  |
| test:coopfiets_test.mjs | PASS | 0.8s |  |
| test:coopfigures_test.mjs | PASS | 0.1s |  |
| test:coopfiguur_test.mjs | PASS | 1.3s |  |
| test:coopfoci_test.mjs | PASS | 1.3s |  |
| test:coopgast_test.mjs | PASS | 0.4s |  |
| test:coopgastlokaal_test.mjs | PASS | 0.1s |  |
| test:coopgaten_test.mjs | PASS | 1.5s |  |
| test:coopgeluid_test.mjs | PASS | 0.1s |  |
| test:coophengelboot_test.mjs | PASS | 0.8s |  |
| test:coophostwissel_test.mjs | PASS | 0.1s |  |
| test:coophostwisselwereld_test.mjs | PASS | 1.4s |  |
| test:coopladen_test.mjs | PASS | 0.1s |  |
| test:coopmeedoen_test.mjs | PASS | 0.5s |  |
| test:coopmeerijden_test.mjs | PASS | 1.5s |  |
| test:coopmissie_audit_test.mjs | PASS | 9.1s |  |
| test:coopmissie_motor_test.mjs | PASS | 1.4s |  |
| test:coopmissie_test.mjs | PASS | 0.5s |  |
| test:coopnet_test.mjs | PASS | 0.9s |  |
| test:cooppaneel_test.mjs | PASS | 0.1s |  |
| test:coopplayers_test.mjs | PASS | 0.1s |  |
| test:cooppvp_test.mjs | PASS | 0.8s |  |
| test:cooprol_test.mjs | PASS | 0.4s |  |
| test:cooproles_test.mjs | PASS | 0.1s |  |
| test:coopsave_test.mjs | PASS | 0.1s |  |
| test:coopsolo_test.mjs | PASS | 0.3s |  |
| test:coopspeler_test.mjs | PASS | 0.3s |  |
| test:coopspelers_test.mjs | PASS | 0.1s |  |
| test:coopstate_test.mjs | PASS | 0.1s |  |
| test:coopstatus_test.mjs | PASS | 0.6s |  |
| test:coopteam_test.mjs | PASS | 0.4s |  |
| test:cooptrein_test.mjs | PASS | 0.5s |  |
| test:coopui_test.mjs | PASS | 0.2s |  |
| test:coopverhaal_test.mjs | PASS | 0.7s |  |
| test:coopvoertuigen_test.mjs | PASS | 0.4s |  |
| test:coopwapen_test.mjs | PASS | 0.9s |  |
| test:coopwedstrijd_padel_test.mjs | PASS | 0.5s |  |
| test:coopwedstrijd_test.mjs | PASS | 0.7s |  |
| test:coopweer_test.mjs | PASS | 0.1s |  |
| test:coopworld_test.mjs | PASS | 0.1s |  |
| test:coopzitten_test.mjs | PASS | 0.2s |  |
| test:corpus_label_test.mjs | PASS | 0.1s |  |
| test:corridor_test.mjs | SKIP | 0.6s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:country_camera_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP country_camera_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen ui |
| test:country_delivery_test.mjs | SKIP | 1.4s | niet gedraaid: SKIP no game/world with the province layer |
| test:country_trailer_test.mjs | PASS | 0.5s |  |
| test:country_vehicles_test.mjs | SKIP | 1.2s | niet gedraaid: SKIP country_vehicles_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen  |
| test:countrylife_turn_test.mjs | PASS | 0.5s |  |
| test:countrymap_far_test.mjs | PASS | 0.2s |  |
| test:countrysigns_guard_test.mjs | PASS | 0.1s |  |
| test:credits_test.mjs | PASS | 0.1s |  |
| test:crossing_path_test.mjs | PASS | 0.5s |  |
| test:cutgast_test.mjs | PASS | 0.1s |  |
| test:cutpreview_test.mjs | PASS | 1.5s |  |
| test:cutscene_audio_test.mjs | PASS | 0.1s |  |
| test:cutscene_engine_docs_test.mjs | PASS | 0.1s |  |
| test:cutscene_shots_test.mjs | PASS | 0.1s |  |
| test:cutscene_tree_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP het werelddeel: game/world ontbreekt (stage eerst) |
| test:cutscenes_akte1_test.mjs | PASS | 0.3s |  |
| test:cutscenes_akte2_test.mjs | PASS | 0.2s |  |
| test:cutscenes_akte3_test.mjs | PASS | 0.2s |  |
| test:cutscenes_akte4_test.mjs | PASS | 0.7s |  |
| test:cutscenes_akte6_test.mjs | PASS | 0.2s |  |
| test:cutscenes_audit_test.mjs | PASS | 1.2s |  |
| test:cutscenes_kort_test.mjs | PASS | 0.2s |  |
| test:cutscenes_propclip_test.mjs | PASS | 1.0s |  |
| test:cutscenes_voicedur_test.mjs | PASS | 0.1s |  |
| test:cutscript_test.mjs | PASS | 0.3s |  |
| test:decorrules_test.mjs | PASS | 0.1s |  |
| test:derive_tiles_test.mjs | PASS | 0.1s |  |
| test:derive_wetbuildings_test.mjs | PASS | 0.1s |  |
| test:desktop_args_test.mjs | PASS | 0.1s |  |
| test:desktop_guards_test.mjs | PASS | 0.1s |  |
| test:desktop_packaging_test.mjs | PASS | 0.1s |  |
| test:desktop_throttle_test.mjs | PASS | 0.1s |  |
| test:devflags_test.mjs | PASS | 1.0s |  |
| test:dialect_woorden_test.mjs | PASS | 3.6s |  |
| test:dienstregeling_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP dienstregeling_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen ui |
| test:dieren_water_test.mjs | PASS | 0.3s |  |
| test:dierenplan_test.mjs | PASS | 0.1s |  |
| test:dierenregister_test.mjs | PASS | 0.5s |  |
| test:dierschaal_test.mjs | PASS | 0.1s |  |
| test:difficulty_activiteiten2_test.mjs | PASS | 0.8s |  |
| test:difficulty_activiteiten3_test.mjs | PASS | 0.2s |  |
| test:difficulty_activiteiten_test.mjs | PASS | 1.2s |  |
| test:difficulty_diensten_test.mjs | PASS | 0.1s |  |
| test:difficulty_integration_test.mjs | PASS | 0.4s |  |
| test:difficulty_test.mjs | PASS | 0.1s |  |
| test:dijkrace_test.mjs | PASS | 1.4s |  |
| test:discolight_test.mjs | PASS | 1.4s |  |
| test:district_discovery_test.mjs | PASS | 0.5s |  |
| test:docs_index_test.mjs | FAIL | 0.1s | FAIL elk los document staat in docs/README.md (QA-AUDIT-2026-11-16.md) FAIL elk los document staat in docs/README.md (QA |
| test:docs_taal_test.mjs | PASS | 0.1s |  |
| test:drachtenrit_test.mjs | PASS | 0.1s |  |
| test:drawpool_test.mjs | PASS | 0.1s |  |
| test:drift_test.mjs | PASS | 0.1s |  |
| test:duo_repeat_test.mjs | PASS | 0.8s |  |
| test:echteplekken_test.mjs | PASS | 0.1s |  |
| test:edge_smoke_test.mjs | PASS | 3.7s |  |
| test:edgescene_snap_test.mjs | PASS | 0.1s |  |
| test:edgescene_test.mjs | PASS | 0.6s |  |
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
| test:facilities_edge_test.mjs | PASS | 0.2s |  |
| test:facilities_test.mjs | SKIP | 1.4s | niet gedraaid: SKIP no game/world with the province layer |
| test:farlod_hide_test.mjs | PASS | 0.3s |  |
| test:farlod_rebuild_test.mjs | PASS | 0.3s |  |
| test:farlod_stream_test.mjs | PASS | 0.3s |  |
| test:farlod_test.mjs | PASS | 0.3s |  |
| test:fielderand_test.mjs | PASS | 0.1s |  |
| test:fietsleun_test.mjs | PASS | 0.1s |  |
| test:fietswiel_test.mjs | PASS | 1.4s |  |
| test:finance_test.mjs | PASS | 0.1s |  |
| test:fines_test.mjs | PASS | 0.1s |  |
| test:fire_archief_test.mjs | PASS | 0.1s |  |
| test:firstperson_test.mjs | PASS | 1.4s |  |
| test:firstpersonhands_test.mjs | PASS | 0.1s |  |
| test:flags_import_test.mjs | PASS | 0.6s |  |
| test:flat_tire_test.mjs | PASS | 1.2s |  |
| test:flatlook_test.mjs | PASS | 0.1s |  |
| test:flightrules_test.mjs | PASS | 0.1s |  |
| test:flitspaal_test.mjs | PASS | 0.1s |  |
| test:floatingorigin_test.mjs | PASS | 0.1s |  |
| test:footstep_test.mjs | PASS | 0.1s |  |
| test:forum_ingang_test.mjs | PASS | 0.2s |  |
| test:fotomodus_test.mjs | PASS | 0.1s |  |
| test:frame_loop_test.mjs | PASS | 0.1s |  |
| test:frame_pacing_test.mjs | PASS | 0.1s |  |
| test:framecap_test.mjs | PASS | 0.1s |  |
| test:framequeue_test.mjs | PASS | 0.1s |  |
| test:friesland_neven_test.mjs | PASS | 0.5s |  |
| test:furniture_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP furniture_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:gamefeel_test.mjs | PASS | 0.1s |  |
| test:gamepad_live_test.mjs | PASS | 0.1s |  |
| test:garage_draaien_test.mjs | PASS | 0.1s |  |
| test:garage_muur_test.mjs | PASS | 0.3s |  |
| test:garage_schade_test.mjs | PASS | 0.5s |  |
| test:garage_zone_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP garage_zone_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:garagepics_test.mjs | PASS | 1.2s |  |
| test:garageplan_test.mjs | PASS | 0.1s |  |
| test:garagepreview_test.mjs | PASS | 1.1s |  |
| test:gasttrein_test.mjs | PASS | 0.3s |  |
| test:gearbox_sweep_test.mjs | PASS | 0.1s |  |
| test:gearbox_test.mjs | PASS | 0.1s |  |
| test:gebabbel_test.mjs | PASS | 0.1s |  |
| test:gebieden_kaart_test.mjs | PASS | 0.2s |  |
| test:gebieden_test.mjs | PASS | 0.7s |  |
| test:geheimen_deur_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP geheimen_deur_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:geojobs_boot_test.mjs | PASS | 0.1s |  |
| test:geojobs_fallback_test.mjs | PASS | 0.1s |  |
| test:gewasmarkt_test.mjs | PASS | 0.1s |  |
| test:gfx_profile_test.mjs | PASS | 0.2s |  |
| test:ghost_test.mjs | PASS | 0.1s |  |
| test:gmusicpreload_test.mjs | PASS | 0.1s |  |
| test:golfbeurt_test.mjs | PASS | 0.1s |  |
| test:golfetiquette_test.mjs | PASS | 0.2s |  |
| test:golfhud_test.mjs | PASS | 0.1s |  |
| test:golfphysics_test.mjs | PASS | 0.4s |  |
| test:golven_test.mjs | PASS | 0.1s |  |
| test:graphgate_test.mjs | PASS | 0.1s |  |
| test:grass_road_depth_test.mjs | PASS | 0.1s |  |
| test:grass_water_paved_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP grass_water_paved_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen |
| test:greenery_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP greenery_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:greenwater_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP greenwater_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:grenzen_test.mjs | PASS | 0.2s |  |
| test:groepsbonus_test.mjs | PASS | 0.1s |  |
| test:gronings_open_test.mjs | PASS | 0.1s |  |
| test:gronings_spoken_test.mjs | PASS | 0.2s |  |
| test:gta6_vindbaar_test.mjs | PASS | 0.1s |  |
| test:guestsave_test.mjs | PASS | 0.1s |  |
| test:haltefiguren_test.mjs | PASS | 0.1s |  |
| test:hamlet_traffic_test.mjs | SKIP | 1.4s | niet gedraaid: SKIP hamlet_traffic_test: geen game/world |
| test:heatcooldown_test.mjs | PASS | 0.1s |  |
| test:heist_hud_test.mjs | PASS | 0.1s |  |
| test:heistboot_test.mjs | PASS | 0.1s |  |
| test:heistrollen_test.mjs | PASS | 0.1s |  |
| test:heli_boom_test.mjs | PASS | 0.8s |  |
| test:helictl_test.mjs | PASS | 0.1s |  |
| test:heligrade_test.mjs | PASS | 0.1s |  |
| test:helispawn_test.mjs | PASS | 0.1s |  |
| test:hengelhouding_test.mjs | PASS | 0.1s |  |
| test:hengelpose_test.mjs | PASS | 0.1s |  |
| test:hengeltuig_test.mjs | PASS | 0.2s |  |
| test:herkenningspunten_test.mjs | PASS | 0.1s |  |
| test:hintkit_test.mjs | PASS | 0.1s |  |
| test:hitchmarks_test.mjs | PASS | 0.1s |  |
| test:hooibaal_test.mjs | PASS | 0.1s |  |
| test:house_water_audit_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP house_water_audit_test: geen game/world met de provincie |
| test:httpcache_test.mjs | PASS | 0.1s |  |
| test:hud_borden_622_626_test.mjs | PASS | 0.1s |  |
| test:hud_kleuren_test.mjs | PASS | 0.1s |  |
| test:hud_layout_issues_test.mjs | PASS | 0.1s |  |
| test:hud_layout_test.mjs | PASS | 0.1s |  |
| test:hud_test.mjs | PASS | 1.2s |  |
| test:hud_text_runtime_test.mjs | PASS | 1.1s |  |
| test:hudbus_surfaces_test.mjs | PASS | 0.7s |  |
| test:hudbus_test.mjs | PASS | 0.1s |  |
| test:hudgate_test.mjs | PASS | 0.1s |  |
| test:hudmeldingen_test.mjs | PASS | 0.1s |  |
| test:hudmoney_test.mjs | PASS | 0.1s |  |
| test:impactbalance_test.mjs | PASS | 0.3s |  |
| test:import_check_test.mjs | PASS | 0.1s |  |
| test:import_cycles_test.mjs | PASS | 0.6s |  |
| test:indicator_lamps_test.mjs | PASS | 0.1s |  |
| test:indicators_test.mjs | PASS | 0.1s |  |
| test:inputdevice_test.mjs | PASS | 0.1s |  |
| test:inrichting_test.mjs | PASS | 0.1s |  |
| test:install_hooks_test.mjs | PASS | 0.1s |  |
| test:instellingen_test.mjs | PASS | 0.1s |  |
| test:instrumenten_test.mjs | PASS | 0.2s |  |
| test:interieurs_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP interieurs_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:intocht_epic_test.mjs | PASS | 0.1s |  |
| test:junction_tiles_test.mjs | PASS | 0.1s |  |
| test:junction_tiles_world_test.mjs | PASS | 0.1s |  |
| test:kaartactie_test.mjs | PASS | 0.1s |  |
| test:kaartjescontrole_test.mjs | PASS | 2.7s |  |
| test:kaartkader_test.mjs | PASS | 0.1s |  |
| test:kaartlabels_test.mjs | PASS | 0.1s |  |
| test:kaartmenu_test.mjs | PASS | 0.1s |  |
| test:kaartontdekking_test.mjs | PASS | 0.1s |  |
| test:kaartteleport_test.mjs | PASS | 0.1s |  |
| test:kanalen_test.mjs | PASS | 0.8s |  |
| test:kartbaan_test.mjs | PASS | 0.3s |  |
| test:kat_water_test.mjs | PASS | 0.3s |  |
| test:kavelgrenzen_test.mjs | PASS | 0.2s |  |
| test:kerknaam_test.mjs | PASS | 0.3s |  |
| test:kerkplafond_test.mjs | PASS | 0.1s |  |
| test:kermis_camera_test.mjs | PASS | 1.2s |  |
| test:kermis_solid_test.mjs | PASS | 1.1s |  |
| test:ketenacceptatie_test.mjs | PASS | 2.6s |  |
| test:keuzewerk_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP keuzewerk_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:kiekdoarregels_test.mjs | PASS | 0.1s |  |
| test:kitcover_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP echte kits: geen game/world |
| test:klusloon_test.mjs | PASS | 0.1s |  |
| test:krantenrules_test.mjs | PASS | 0.1s |  |
| test:land_mask_test.mjs | PASS | 0.2s |  |
| test:landbouw_test.mjs | PASS | 0.1s |  |
| test:landfile_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:landmark_everyday_test.mjs | PASS | 0.2s |  |
| test:landmark_finite_test.mjs | PASS | 0.4s |  |
| test:landmark_kits_test.mjs | PASS | 0.8s |  |
| test:landmark_ontdekking_test.mjs | PASS | 0.1s |  |
| test:landmark_orbit_test.mjs | PASS | 0.1s |  |
| test:landmark_tile_test.mjs | PASS | 0.3s |  |
| test:lanes_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP lanes_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:lanetaper_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP lanetaper_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:lazy_modules_test.mjs | PASS | 0.8s |  |
| test:lineendings_test.mjs | PASS | 0.1s |  |
| test:livebus_map_test.mjs | PASS | 0.3s |  |
| test:livebussen_test.mjs | PASS | 0.1s |  |
| test:loadlogic_test.mjs | PASS | 0.1s |  |
| test:loadstall_test.mjs | PASS | 0.1s |  |
| test:loadworld_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP loadworld_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:lobby_test.mjs | PASS | 0.1s |  |
| test:lobbyadopt_test.mjs | PASS | 0.5s |  |
| test:lobbyui_codeveld_test.mjs | PASS | 0.1s |  |
| test:lobbyui_consent_test.mjs | PASS | 2.3s |  |
| test:lobbyui_serverlijst_test.mjs | PASS | 5.9s |  |
| test:logo_taal_test.mjs | PASS | 0.1s |  |
| test:loopbaan_balans_test.mjs | PASS | 0.5s |  |
| test:loopbaan_coop_test.mjs | PASS | 0.7s |  |
| test:loopbaan_teken_test.mjs | PASS | 0.1s |  |
| test:loopbaan_test.mjs | PASS | 0.7s |  |
| test:loopbaankaarten_test.mjs | PASS | 0.1s |  |
| test:loopbaanstart_test.mjs | PASS | 0.2s |  |
| test:lowhealth_test.mjs | PASS | 0.1s |  |
| test:lrucache_test.mjs | PASS | 0.1s |  |
| test:luchtverkeer_test.mjs | PASS | 0.5s |  |
| test:machines_test.mjs | PASS | 2.7s |  |
| test:machinist_hud_test.mjs | PASS | 0.1s |  |
| test:machinist_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP machinist_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:machinistdienst_test.mjs | PASS | 0.1s |  |
| test:mapborders_test.mjs | PASS | 0.1s |  |
| test:mapcache_test.mjs | PASS | 0.1s |  |
| test:mapdeclutter_test.mjs | PASS | 0.1s |  |
| test:mapedge_test.mjs | PASS | 0.1s |  |
| test:mapfog_test.mjs | PASS | 0.1s |  |
| test:mapicons_test.mjs | PASS | 0.1s |  |
| test:mapstyle_test.mjs | PASS | 1.1s |  |
| test:marinas_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP marinas_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:markerlook_test.mjs | PASS | 0.1s |  |
| test:markervlak_test.mjs | PASS | 0.2s |  |
| test:marktfiets_test.mjs | SKIP | 0.9s | niet gedraaid: SKIP marktfiets_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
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
| test:minigames_test.mjs | SKIP | 4.1s | niet gedraaid: SKIP minigames_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM |
| test:minimapheat_test.mjs | PASS | 0.1s |  |
| test:missie_snackbar_test.mjs | PASS | 0.1s |  |
| test:missiedecor_test.mjs | PASS | 1.0s |  |
| test:missieplek_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP missieplek_test werelddeel: geen game/world met de provincie |
| test:missietempo_test.mjs | PASS | 0.1s |  |
| test:missievoertuig_test.mjs | PASS | 0.1s |  |
| test:mission_chain_test.mjs | PASS | 0.4s |  |
| test:missioncheckpoint_test.mjs | PASS | 0.1s |  |
| test:missioncurve_test.mjs | PASS | 0.1s |  |
| test:missionduo_test.mjs | PASS | 0.1s |  |
| test:missiongates_test.mjs | PASS | 0.1s |  |
| test:missionids_test.mjs | PASS | 0.1s |  |
| test:missionlanes_test.mjs | PASS | 0.5s |  |
| test:missionmap_test.mjs | PASS | 0.1s |  |
| test:missions_591_test.mjs | PASS | 1.6s |  |
| test:missionsdata_zij_test.mjs | PASS | 0.1s |  |
| test:missionstats_test.mjs | PASS | 0.1s |  |
| test:mode_route_test.mjs | SKIP | 1.2s | niet gedraaid: SKIP mode_route_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:moored_seam_test.mjs | PASS | 0.1s |  |
| test:motorbike_test.mjs | PASS | 1.2s |  |
| test:motorpolice_test.mjs | PASS | 0.1s |  |
| test:motortraffic_spawn_test.mjs | PASS | 0.3s |  |
| test:motortraffic_test.mjs | PASS | 0.1s |  |
| test:movable_paint_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP movable_paint_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:muggings_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP muggings_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:multidraw_test.mjs | PASS | 0.1s |  |
| test:multiplayer_layout_test.mjs | PASS | 0.2s |  |
| test:multiplayerlabels_test.mjs | PASS | 0.1s |  |
| test:museum_placement_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP museum_placement_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen  |
| test:music_pick_test.mjs | PASS | 0.3s |  |
| test:musicpick_nieuw_test.mjs | PASS | 0.2s |  |
| test:musicwatch_test.mjs | PASS | 0.1s |  |
| test:muziek_telling_test.mjs | PASS | 0.1s |  |
| test:naamtaal_test.mjs | PASS | 0.1s |  |
| test:nalezerlijst_test.mjs | PASS | 2.3s |  |
| test:narration_test.mjs | PASS | 0.1s |  |
| test:narrative_test.mjs | PASS | 0.1s |  |
| test:navgraph_test.mjs | SKIP | 0.6s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:nearest_road_test.mjs | PASS | 0.1s |  |
| test:nearestroad_test.mjs | PASS | 0.6s |  |
| test:net_bandwidth_test.mjs | PASS | 0.1s |  |
| test:net_brokers_test.mjs | PASS | 2.1s |  |
| test:net_codec_test.mjs | PASS | 0.1s |  |
| test:net_diagnose_test.mjs | PASS | 0.2s |  |
| test:net_hostmodel_test.mjs | PASS | 0.1s |  |
| test:net_hub_test.mjs | PASS | 0.2s |  |
| test:net_interp_test.mjs | PASS | 0.1s |  |
| test:net_ipctransport_test.mjs | PASS | 0.1s |  |
| test:net_joingate_test.mjs | PASS | 1.6s |  |
| test:net_lifecycle_test.mjs | PASS | 1.9s |  |
| test:net_loopback_test.mjs | PASS | 0.2s |  |
| test:net_pairing_test.mjs | PASS | 0.1s |  |
| test:net_protocol_test.mjs | PASS | 0.1s |  |
| test:net_rtcroom_test.mjs | PASS | 7.8s |  |
| test:net_serverlijst_brokers_test.mjs | PASS | 1.1s |  |
| test:net_serverlijst_test.mjs | PASS | 0.1s |  |
| test:net_sigcrypto_test.mjs | PASS | 0.2s |  |
| test:net_speelklok_test.mjs | PASS | 0.1s |  |
| test:net_upnp_test.mjs | PASS | 0.1s |  |
| test:netlatency_test.mjs | PASS | 0.1s |  |
| test:nieuwslink_test.mjs | PASS | 0.1s |  |
| test:nieuwsticker_test.mjs | PASS | 0.1s |  |
| test:nightlamps_restream_test.mjs | PASS | 0.2s |  |
| test:nightlight_alloc_test.mjs | PASS | 0.1s |  |
| test:nightrules_test.mjs | PASS | 0.1s |  |
| test:nodehost_test.mjs | PASS | 9.2s |  |
| test:occupants_test.mjs | PASS | 0.2s |  |
| test:offences_test.mjs | PASS | 0.1s |  |
| test:offroad_road_test.mjs | PASS | 0.2s |  |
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
| test:opruimpaden_test.mjs | PASS | 0.9s |  |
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
| test:paint_test.mjs | PASS | 1.5s |  |
| test:pannenkoekenschip_test.mjs | PASS | 0.1s |  |
| test:parkplekken_test.mjs | PASS | 0.1s |  |
| test:partnerhud_test.mjs | PASS | 0.1s |  |
| test:passage_thin_test.mjs | PASS | 0.2s |  |
| test:pathbudget_test.mjs | PASS | 0.1s |  |
| test:peerd_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP peerd_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:percelen_test.mjs | PASS | 0.2s |  |
| test:perch_test.mjs | PASS | 1.4s |  |
| test:perf_marks_test.mjs | PASS | 0.1s |  |
| test:perf_norm_test.mjs | PASS | 0.1s |  |
| test:perfafrond3_test.mjs | PASS | 0.1s |  |
| test:perfafrond_test.mjs | PASS | 0.1s |  |
| test:perfrest2_test.mjs | PASS | 0.2s |  |
| test:perfrest_test.mjs | PASS | 0.1s |  |
| test:perfscan_test.mjs | PASS | 0.1s |  |
| test:perfstage_test.mjs | PASS | 0.1s |  |
| test:perron_trein_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP perron_trein_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:perronmateriaal_test.mjs | PASS | 0.2s |  |
| test:perrons_test.mjs | PASS | 0.2s |  |
| test:personages_test.mjs | PASS | 0.1s |  |
| test:personcache_test.mjs | PASS | 1.2s |  |
| test:picnicpeople_test.mjs | PASS | 0.1s |  |
| test:pigeon_sync_test.mjs | PASS | 0.1s |  |
| test:pitchputt_run_test.mjs | PASS | 1.0s |  |
| test:placement_audit_test.mjs | SKIP | 1.2s | niet gedraaid: SKIP placement_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen u |
| test:placesigns_test.mjs | PASS | 0.1s |  |
| test:plane_board_test.mjs | PASS | 0.8s |  |
| test:plane_fixes_test.mjs | PASS | 0.3s |  |
| test:planecontrol_test.mjs | PASS | 0.1s |  |
| test:planepilot_test.mjs | PASS | 0.1s |  |
| test:player_singleton_audit_test.mjs | PASS | 0.6s |  |
| test:players_test.mjs | PASS | 0.1s |  |
| test:playtest_feedback_test.mjs | PASS | 0.1s |  |
| test:plekken_audit_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP plekken_audit_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:ploegwerk_test.mjs | PASS | 0.5s |  |
| test:poilagenlezers_test.mjs | PASS | 1.1s |  |
| test:pointerlock_test.mjs | PASS | 0.4s |  |
| test:poisections_test.mjs | PASS | 0.3s |  |
| test:polderrail_test.mjs | PASS | 0.1s |  |
| test:police_lamps_test.mjs | PASS | 0.3s |  |
| test:police_tough_test.mjs | PASS | 0.1s |  |
| test:policerng_test.mjs | PASS | 0.5s |  |
| test:politie_dichtheid_test.mjs | PASS | 0.1s |  |
| test:politie_verkeer_test.mjs | PASS | 0.9s |  |
| test:politiepaard_test.mjs | PASS | 0.5s |  |
| test:postsamples_test.mjs | PASS | 0.1s |  |
| test:practice_test.mjs | PASS | 0.1s |  |
| test:prestaties_test.mjs | PASS | 0.1s |  |
| test:prestatiesgeluid_test.mjs | PASS | 0.1s |  |
| test:procedural_land_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:profile_busway_test.mjs | PASS | 0.1s |  |
| test:progress_test.mjs | PASS | 0.1s |  |
| test:prompttick_test.mjs | PASS | 0.1s |  |
| test:proprail_test.mjs | PASS | 1.0s |  |
| test:province_profile_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP provincie-extract (zet GDE_VIADUCT_FULL=1 en data/cache/province; die map bestaat alleen in de hoofd |
| test:publish_check_test.mjs | PASS | 0.1s |  |
| test:pubstatic_test.mjs | PASS | 0.1s |  |
| test:pursuit_sim_test.mjs | PASS | 0.1s |  |
| test:pvparena_test.mjs | PASS | 0.1s |  |
| test:pvpvertraging_test.mjs | PASS | 0.1s |  |
| test:qa_start_test.mjs | PASS | 0.1s |  |
| test:qte_story_test.mjs | PASS | 0.1s |  |
| test:racedecor_test.mjs | PASS | 0.9s |  |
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
| test:release_visual_test.mjs | PASS | 1.2s |  |
| test:reuzenrad_invoer_test.mjs | PASS | 0.1s |  |
| test:reuzenrad_test.mjs | PASS | 0.1s |  |
| test:ring_hoop_test.mjs | PASS | 0.1s |  |
| test:ringrace_test.mjs | PASS | 0.1s |  |
| test:road_route_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province road net (scripts/world/build_province.mjs) |
| test:road_seams_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP road_seams_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:roadbudget_test.mjs | PASS | 0.1s |  |
| test:roadgraph_stitch_test.mjs | PASS | 0.1s |  |
| test:roadpreload_test.mjs | PASS | 0.3s |  |
| test:roadrage_test.mjs | PASS | 0.1s |  |
| test:roadshards_test.mjs | PASS | 0.1s |  |
| test:roadstructure_dispose_test.mjs | PASS | 0.1s |  |
| test:roeicoach_test.mjs | PASS | 0.3s |  |
| test:room_clock_test.mjs | PASS | 0.1s |  |
| test:route_bridge_test.mjs | SKIP | 1.2s | niet gedraaid: SKIP route_bridge_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:route_quality_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP geen game/world met het provincienet (scripts/world/build_province.mjs) |
| test:routeribbon_test.mjs | PASS | 0.2s |  |
| test:run_tests_test.mjs | PASS | 0.2s |  |
| test:safehuisbotst_test.mjs | PASS | 0.2s |  |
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
| test:scenariomusic_test.mjs | PASS | 0.2s |  |
| test:schaapontvoering_test.mjs | PASS | 0.9s |  |
| test:seatiles_test.mjs | PASS | 0.1s |  |
| test:secrets_scan_test.mjs | PASS | 0.4s |  |
| test:selfref_tdz_test.mjs | PASS | 0.7s |  |
| test:semitrailer_test.mjs | PASS | 0.1s |  |
| test:server_hosting_test.mjs | PASS | 0.1s |  |
| test:serverstaat_test.mjs | PASS | 0.1s |  |
| test:sessiekeuze_test.mjs | PASS | 0.1s |  |
| test:sessionboot_test.mjs | PASS | 1.3s |  |
| test:settings_online_test.mjs | PASS | 0.2s |  |
| test:settings_versie_test.mjs | PASS | 0.2s |  |
| test:sfx_audit_test.mjs | PASS | 0.6s |  |
| test:sfx_linkups_test.mjs | PASS | 1.1s |  |
| test:sfx_test.mjs | PASS | 3.7s |  |
| test:sfxsamples_test.mjs | PASS | 0.8s |  |
| test:shadowlevel_test.mjs | PASS | 0.1s |  |
| test:shadowsnap_test.mjs | PASS | 0.1s |  |
| test:shopbind_test.mjs | PASS | 0.1s |  |
| test:shoplist_test.mjs | PASS | 0.1s |  |
| test:shopplaces_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:shops_test.mjs | PASS | 1.4s |  |
| test:shopsign_test.mjs | PASS | 0.1s |  |
| test:shopspots_test.mjs | PASS | 0.1s |  |
| test:sidejob_glyph_test.mjs | PASS | 0.1s |  |
| test:sidejobcontext_test.mjs | PASS | 3.9s |  |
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
| test:skutsje_fair_test.mjs | PASS | 1.0s |  |
| test:sluizen_test.mjs | PASS | 0.3s |  |
| test:snackautomaat_test.mjs | PASS | 1.2s |  |
| test:snackketen_test.mjs | PASS | 0.1s |  |
| test:snelwaypoint_test.mjs | PASS | 0.1s |  |
| test:soundcaptions_test.mjs | PASS | 0.1s |  |
| test:source_bytes_test.mjs | PASS | 0.7s |  |
| test:space_gate_test.mjs | PASS | 0.1s |  |
| test:spatialgrid_test.mjs | PASS | 0.1s |  |
| test:spec_check_test.mjs | PASS | 0.3s |  |
| test:specialpeds_test.mjs | PASS | 0.6s |  |
| test:speech_test.mjs | PASS | 0.1s |  |
| test:spelers_budget_test.mjs | PASS | 0.8s |  |
| test:spelersregister_test.mjs | PASS | 0.1s |  |
| test:spelerstekst_aantallen_test.mjs | PASS | 0.1s |  |
| test:spelmenu_test.mjs | PASS | 0.1s |  |
| test:speltekst_aantallen_test.mjs | PASS | 0.2s |  |
| test:spullen_eten_test.mjs | PASS | 1.9s |  |
| test:spullen_test.mjs | PASS | 1.9s |  |
| test:stad_namen_test.mjs | PASS | 0.1s |  |
| test:stad_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP stad_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:stadmissies_test.mjs | PASS | 0.1s |  |
| test:stadsplan_test.mjs | PASS | 0.6s |  |
| test:stadsprofielen_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP waterhart: geen game/world |
| test:stagecheck_test.mjs | PASS | 0.2s |  |
| test:stageout_test.mjs | PASS | 0.1s |  |
| test:stagesets_test.mjs | PASS | 1.3s |  |
| test:stagetiming_test.mjs | PASS | 0.1s |  |
| test:startkaart_test.mjs | PASS | 0.6s |  |
| test:startroute_test.mjs | PASS | 0.1s |  |
| test:startscreen_version_test.mjs | PASS | 0.1s |  |
| test:statecheck_test.mjs | PASS | 0.1s |  |
| test:staticbatch_test.mjs | PASS | 0.2s |  |
| test:station_machine_test.mjs | SKIP | 1.3s | niet gedraaid: SKIP echte tegels: geen game/world |
| test:stationlife_test.mjs | PASS | 0.1s |  |
| test:steam_test.mjs | PASS | 1.2s |  |
| test:steerscale_test.mjs | PASS | 0.1s |  |
| test:stings_test.mjs | PASS | 0.1s |  |
| test:stopconventie_test.mjs | PASS | 0.6s |  |
| test:storage_migration_test.mjs | PASS | 0.6s |  |
| test:story_similarity_test.mjs | PASS | 3.2s |  |
| test:storyallies_test.mjs | PASS | 1.8s |  |
| test:storyapps_test.mjs | PASS | 0.1s |  |
| test:storychoice_test.mjs | PASS | 0.6s |  |
| test:storyclarity_test.mjs | PASS | 0.1s |  |
| test:storydata_test.mjs | PASS | 0.2s |  |
| test:storyflow_nieuw_test.mjs | SKIP | 1.7s | niet gedraaid: SKIP storyflow_nieuw_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen u |
| test:storyjump_test.mjs | PASS | 0.1s |  |
| test:storyregie_test.mjs | PASS | 0.1s |  |
| test:storysave_test.mjs | PASS | 1.6s |  |
| test:storytest_verwachting_test.mjs | PASS | 0.1s |  |
| test:storytravel_test.mjs | PASS | 0.3s |  |
| test:straatpraat_test.mjs | PASS | 0.1s |  |
| test:streambudget_test.mjs | PASS | 0.1s |  |
| test:streaming_gaps_test.mjs | PASS | 1.0s |  |
| test:streekaudit_test.mjs | PASS | 0.1s |  |
| test:streekplekken_test.mjs | PASS | 0.1s |  |
| test:streekuitdaging_test.mjs | PASS | 0.1s |  |
| test:streekverkeer_test.mjs | PASS | 0.1s |  |
| test:streetfurniture_budget_test.mjs | PASS | 0.1s |  |
| test:streetlife_test.mjs | SKIP | 0.6s | niet gedraaid: SKIP streetlife_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:studentenfiets_test.mjs | PASS | 1.7s |  |
| test:summerday_test.mjs | PASS | 0.1s |  |
| test:sunrules_clock_test.mjs | PASS | 0.1s |  |
| test:sunrules_test.mjs | PASS | 2.0s |  |
| test:surface_blend_test.mjs | SKIP | 0.4s | niet gedraaid: SKIP surface_blend_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:surface_test.mjs | SKIP | 1.7s | niet gedraaid: SKIP surface_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:swim_escape_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP swim_escape_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit O |
| test:syntaxcheck_test.mjs | PASS | 0.6s |  |
| test:taxi_en_waypoint_test.mjs | PASS | 0.1s |  |
| test:tegel_schoon_test.mjs | PASS | 0.1s |  |
| test:tegellezers_test.mjs | PASS | 1.1s |  |
| test:tekst_encoding_test.mjs | PASS | 1.7s |  |
| test:telefoon_berichten_test.mjs | PASS | 0.1s |  |
| test:terrain_test.mjs | PASS | 0.3s |  |
| test:terrainaudit_test.mjs | PASS | 0.1s |  |
| test:terraincache_test.mjs | PASS | 0.1s |  |
| test:terrainmateriaal_test.mjs | PASS | 0.2s |  |
| test:terrainmerge_test.mjs | PASS | 0.1s |  |
| test:terrainprofiel_test.mjs | PASS | 0.3s |  |
| test:test_all_test.mjs | PASS | 0.1s |  |
| test:testketen_test.mjs | PASS | 0.6s |  |
| test:testmenu_test.mjs | PASS | 0.1s |  |
| test:text_audit_test.mjs | PASS | 5.0s |  |
| test:textfield_test.mjs | PASS | 0.1s |  |
| test:tilebudget_test.mjs | PASS | 0.1s |  |
| test:tilechunk_test.mjs | PASS | 0.2s |  |
| test:tiledrop_test.mjs | PASS | 0.1s |  |
| test:tilefocus_test.mjs | PASS | 0.1s |  |
| test:tilegreenery_test.mjs | PASS | 0.1s |  |
| test:tileplace_segdist_test.mjs | PASS | 0.1s |  |
| test:tileplace_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:tilestore_test.mjs | PASS | 0.3s |  |
| test:tilestore_timeout_test.mjs | PASS | 0.7s |  |
| test:tilewater_synth_test.mjs | PASS | 0.2s |  |
| test:tilewater_test.mjs | PASS | 2.0s |  |
| test:tilewatermask_test.mjs | PASS | 0.2s |  |
| test:tileworld_pinned_test.mjs | PASS | 0.2s |  |
| test:tileworld_resident_test.mjs | PASS | 0.1s |  |
| test:tileworld_sparse_test.mjs | PASS | 1.3s |  |
| test:tileworld_test.mjs | SKIP | 0.7s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:todo_begin_test.mjs | PASS | 0.1s |  |
| test:todo_ui_test.mjs | PASS | 0.1s |  |
| test:touch_situaties_test.mjs | PASS | 0.1s |  |
| test:touch_test.mjs | PASS | 0.2s |  |
| test:touch_wiring_test.mjs | PASS | 0.1s |  |
| test:touchui_test.mjs | PASS | 0.1s |  |
| test:traffic_capacity_test.mjs | PASS | 0.1s |  |
| test:trafficlights_rain_test.mjs | PASS | 0.2s |  |
| test:trafficlights_tiles_test.mjs | PASS | 0.2s |  |
| test:trafficpath_test.mjs | SKIP | 1.5s | niet gedraaid: SKIP trafficpath_test: geen game/world |
| test:trailerplan_test.mjs | PASS | 0.1s |  |
| test:train_contact_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP train_contact_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:train_ride_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP train_ride_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:train_smooth_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP train_smooth_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit  |
| test:trainride_test.mjs | PASS | 0.1s |  |
| test:treeclear_test.mjs | PASS | 0.1s |  |
| test:trein_lod_test.mjs | PASS | 0.5s |  |
| test:treincabine_test.mjs | PASS | 0.1s |  |
| test:treincontrole_test.mjs | PASS | 0.1s |  |
| test:treinlayout_test.mjs | PASS | 0.3s |  |
| test:treinschade_test.mjs | PASS | 0.3s |  |
| test:tts_gateway_test.mjs | PASS | 0.6s |  |
| test:tts_opnamelijst_test.mjs | PASS | 0.2s |  |
| test:tts_tessa_test.mjs | PASS | 0.1s |  |
| test:tuningplan_test.mjs | PASS | 0.1s |  |
| test:uitjepaneel_test.mjs | PASS | 0.1s |  |
| test:uitjescene_test.mjs | PASS | 0.5s |  |
| test:uitkijkpunt_test.mjs | PASS | 0.1s |  |
| test:undef_check_test.mjs | PASS | 4.7s |  |
| test:vaar_route_water_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP vaar_route_water_test: geen game/world met de provincie |
| test:vaardienst_test.mjs | PASS | 0.2s |  |
| test:vaarnet_houseboat_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP no game/world with the province layer |
| test:vaarnet_huizen_test.mjs | PASS | 0.1s |  |
| test:vaarnet_test.mjs | PASS | 1.8s |  |
| test:vaarwegklasse_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP vaarwegklasse_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit |
| test:validity_test.mjs | PASS | 0.1s |  |
| test:variant_test.mjs | PASS | 0.1s |  |
| test:vault_test.mjs | PASS | 0.1s |  |
| test:vehicle_dedupe_test.mjs | PASS | 0.3s |  |
| test:vehicle_finite_test.mjs | PASS | 0.3s |  |
| test:vehicle_interior_plate_test.mjs | PASS | 1.6s |  |
| test:vehicle_steal_test.mjs | PASS | 1.6s |  |
| test:vehicle_wreck_test.mjs | PASS | 0.3s |  |
| test:vehicle_zfight_test.mjs | PASS | 2.7s |  |
| test:vehicledamage_test.mjs | PASS | 0.1s |  |
| test:vehicledoors3d_test.mjs | PASS | 1.6s |  |
| test:vehicledoors_test.mjs | PASS | 0.1s |  |
| test:vehicleenter_test.mjs | PASS | 0.1s |  |
| test:vehicleindex_test.mjs | PASS | 0.1s |  |
| test:vehicleregister_test.mjs | PASS | 2.0s |  |
| test:vendorlock_test.mjs | PASS | 0.1s |  |
| test:verhaalopdrachten_test.mjs | PASS | 2.1s |  |
| test:verken_dichtheid_test.mjs | PASS | 0.2s |  |
| test:verken_ontdekking_test.mjs | PASS | 0.1s |  |
| test:viewdist_test.mjs | PASS | 0.1s |  |
| test:vis_test.mjs | PASS | 0.3s |  |
| test:vliegschool_stand_test.mjs | SKIP | 1.2s | niet gedraaid: SKIP vliegschool_stand_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen |
| test:vliegschool_test.mjs | PASS | 0.3s |  |
| test:vliegtuigprops_test.mjs | PASS | 1.0s |  |
| test:vluchtdienst_test.mjs | PASS | 0.1s |  |
| test:voertuigbediening_test.mjs | PASS | 1.5s |  |
| test:voertuigmodel_test.mjs | PASS | 1.5s |  |
| test:voice_lookup_audit_test.mjs | PASS | 0.7s |  |
| test:voicebank_retry_test.mjs | PASS | 2.1s |  |
| test:voicetiming_test.mjs | PASS | 0.1s |  |
| test:vrachtkosten_test.mjs | PASS | 0.1s |  |
| test:vrachtmarkt_test.mjs | PASS | 0.1s |  |
| test:vrachtruimte3d_test.mjs | PASS | 1.5s |  |
| test:vrachtruimte_test.mjs | PASS | 0.1s |  |
| test:vrijgezellen_test.mjs | PASS | 0.6s |  |
| test:wachtprops_test.mjs | PASS | 0.9s |  |
| test:wandeling_activiteit_test.mjs | PASS | 0.5s |  |
| test:wanted_balance_test.mjs | PASS | 0.1s |  |
| test:wanted_flow_test.mjs | PASS | 0.1s |  |
| test:wantedlevels_test.mjs | PASS | 0.1s |  |
| test:wantedwhy_test.mjs | PASS | 0.1s |  |
| test:wapenbezit_test.mjs | PASS | 1.1s |  |
| test:water_layers_test.mjs | SKIP | 0.7s | niet gedraaid: SKIP the real tiles: no game/world with the province layer |
| test:water_look_test.mjs | PASS | 3.4s |  |
| test:water_patch_dry_test.mjs | PASS | 0.2s |  |
| test:water_rule_test.mjs | SKIP | 0.5s | niet gedraaid: SKIP water_rule_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OS |
| test:water_spots_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP water_spots_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:water_test.mjs | SKIP | 0.3s | niet gedraaid: SKIP water_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen uit OSM) |
| test:waterdupes_test.mjs | PASS | 0.1s |  |
| test:waterkant_test.mjs | PASS | 0.3s |  |
| test:waterplekken_test.mjs | PASS | 0.1s |  |
| test:waypoint_klopt_test.mjs | SKIP | 0.2s | niet gedraaid: SKIP waypoint_klopt_test.mjs: geen data/cache/province (stad.json mist water, groen, bomen en gebouwen ui |
| test:weapon_audio_test.mjs | PASS | 0.1s |  |
| test:weatherlook_test.mjs | PASS | 0.1s |  |
| test:weatherstate_test.mjs | PASS | 0.6s |  |
| test:web_shell_test.mjs | PASS | 0.1s |  |
| test:webboot_test.mjs | PASS | 0.1s |  |
| test:webprecache_test.mjs | PASS | 0.1s |  |
| test:webpreload_test.mjs | PASS | 0.1s |  |
| test:website_test.mjs | PASS | 0.4s |  |
| test:weer_polish_test.mjs | PASS | 0.1s |  |
| test:weerdag_test.mjs | PASS | 0.2s |  |
| test:weerlook_test.mjs | PASS | 0.1s |  |
| test:weernacht_test.mjs | PASS | 0.1s |  |
| test:wereldprops_test.mjs | PASS | 0.2s |  |
| test:werf_test.mjs | PASS | 0.1s |  |
| test:werf_wereld_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP werf_wereld_test: geen wereld in C:\Users\abuis\GIT\GDE-Groningen\.agents\worktrees\dsh-1d114cb6-514 |
| test:werflive_test.mjs | PASS | 0.2s |  |
| test:werktuigen_test.mjs | PASS | 0.1s |  |
| test:wierde_test.mjs | PASS | 0.1s |  |
| test:wijk_highlights_test.mjs | PASS | 0.5s |  |
| test:wijken_seen_test.mjs | PASS | 0.5s |  |
| test:wijkintocht_test.mjs | PASS | 0.2s |  |
| test:wijkterminologie_test.mjs | PASS | 0.1s |  |
| test:wildlife_road_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP wildlife_road_test.mjs: geen game/world (cd desktop && npm run stage) |
| test:windmini_test.mjs | PASS | 0.1s |  |
| test:winkelkit_test.mjs | PASS | 0.1s |  |
| test:world_eigenaar_test.mjs | PASS | 0.9s |  |
| test:world_tiles_test.mjs | SKIP | 0.6s | niet gedraaid: game/world, data/cache of de gestagede three.js ontbreekt (cd desktop && npm run stage) |
| test:world_versie_test.mjs | SKIP | 0.1s | niet gedraaid: SKIP world_versie_test: geen game/world (cd desktop && npm run stage) |
| test:worldbuilder_test.mjs | PASS | 0.1s |  |
| test:worldmarker_test.mjs | PASS | 0.2s |  |
| test:wrakduiken_test.mjs | PASS | 0.1s |  |
| test:wrakopruim_test.mjs | PASS | 0.1s |  |
| test:zeeschepen_test.mjs | PASS | 0.2s |  |
| test:zeeschipvaart_test.mjs | PASS | 0.1s |  |
| test:zeilrules_test.mjs | PASS | 0.1s |  |
| test:zeilvaren_test.mjs | PASS | 0.1s |  |
| test:zwemklim_test.mjs | PASS | 1.3s |  |
| test:coop_tcp_test.mjs | PASS | 16.8s |  |
| test:coopduur_test.mjs | PASS | 3.0s |  |

</details>

## Zwaar (wereldchecks)

**Niet gedraaid** in deze run.

## Electron (smoke, verhaal, bot, beelden)

**Niet gedraaid** in deze run.

## Wat niemand heeft gezien

Niemand heeft dit rapport of deze beelden met eigen ogen bekeken: een geslaagde beeldcheck zegt alleen dat een beeld niet zwart, leeg of ongeldig is en niet sterk afwijkt van de vorige run, niet dat het er goed uitziet.
