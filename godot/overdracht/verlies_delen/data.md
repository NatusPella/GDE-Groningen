# Verliesanalyse DEEL=data

## Per bestand of bouwstap
module | oordeel | godot-tegenhanger | wat ontbreekt
---|---|---|---
game/borderplaces.json | VOL | data-src/places/export.mjs -> areas.json neighbours; PlaceCatalog | 809 rijen; 612 buiten de provincie als label (rest valt erbinnen, bewust gefilterd)
game/bridge_fixes.json | AFWEZIG | - | 12 van 12 brugprofielcorrecties niet toegepast: JS past ze bij het laden toe (bridgefixes.js, tileworld.js), baker en TerrainTile lezen alleen de ruwe HEIGHTS
game/duikplekken.json | VEREENVOUDIGD | points.json divespot | 64 van 64 als kaartpunt (naam, diepte); velden soort en vrij vallen weg
game/echteplekken.json | VEREENVOUDIGD | places/export.mjs (padelDefs, golfVenues) | 38 padelrijen -> 19 punten, 598 golfrijen -> 7 locaties (zelfde groepering als JS); alleen kaartpunten, geen banen of holes uit dit bestand
game/facilities.json | VEREENVOUDIGD | FuelStations.cs, scenery_export (winkelpanden), places/export.mjs | 9.653 rijen, 41 soorten; kaartpunten en winkels wel; ongebruikt: 94 lanes, poly en capacity, vlaggen spoedpost / verzorgingsplaats / P+R (alleen UMCG)
game/grenzen.json | VOL | areas.json; Areas.cs, PlaceCatalog | 980 van 980 gebieden (1 provincie, 10 gemeenten, 202 woonplaatsen, 123 wijken, 644 buurten) met polygonen
game/horecazaken.json | VEREENVOUDIGD | points.json eatery | 1.414 van 1.414 als kaartpunt met verzonnen naam; pand, voordeur en gevelrichting (horecagevels, terrassen) niet gebruikt
game/landmarkkits.json | AFWEZIG | alleen points.json | 707 herkenningspunten: in JS 3D-kits (landmarklayer3d.js), in de port alleen kaartpunten; hero_export neemt ze niet mee
game/mapextras.json | NVT | via gebouwde wereld | bouwinvoer (206 busstraten, 116 busbanen, 20 panden, 145 correcties, 210 doorgangen, 8 padel); zit in de tegels. kolommen busLane/busOnly worden niet als weergave gebruikt
game/marinas.json | VOL | scenery_export -> SceneryMeshes; places/export | 8 van 8 jachthavens met steigers en ligplaatsen (poly en kind ongebruikt)
game/shopplaces.json | VOL | scenery_export (winkelnamen), places/export | 446 tegelcellen; winkels en gevelnamen met dezelfde JS-regels
game/sluizen.json | VOL | LockSystem.LoadDefinitions | 62 van 62 sluizen; velden id,n,x,y,a,l,w,lv gelezen, zee niet
game/stad.json | NVT | via gebouwde wereld; places/export | bouwinvoer (30 panden, 12 meubels, 54 winkelbalies, meta); 66 buurtpunten en 18 herkenningspunten in de kaart
game/streekplekken.json | AFWEZIG | alleen points.json | 945 plekken (386 masten, 283 parken, 186 monumenten, 64 perrons, 26 schoorstenen): in JS 3D (streekplekken3d.js), in de port alleen kaartpunten, deels zonder markercategorie
game/trainschedule.json | VOL | TrainTimetable.cs | 26 stations, 16 bestemmingen, 7 lijnen, ritten werk/za/zo gelezen (basisdagen en bron niet)
game/vaarnet.json | VEREENVOUDIGD | TourBoat.cs (TransitData) | 27.168 knopen en 27.214 kanten geladen, alleen voor de rondvaart; 18 hubs en JS-vaarroutering niet
game/vaarnet_fixes.json | AFWEZIG | - | 3 verbindingen, 3.560 watergaten, 197 doorvaarten, 3 sluisgaten, 16 dammen, 89 zeevlakken niet toegepast (vaarload.js patchRows). Water ontbreekt onder bruggen en in sluizen; de tegels hebben geen kind zee
game/vliegplekken.json | VOL | data-src/craft/craft.json (kopie) + CraftData.cs | 3 waterbanen, 4 velden, 4 molens, 3 openingen; Eelde als constante in AirTraffic.cs
game/voetbalvelden.json | AFWEZIG | alleen points.json footballpitch | 493 velden: in JS maaistrepen, lijnen, doelen, netten, vlaggen, dug-outs en hek (soccerfield3d.js); port alleen kaartpunt en groen vlak
game/waterplekken.json | AFWEZIG | alleen points.json | 2.941 plekken (1.433 strekdammen, 752 pieren, 355 bruggen, 103 stuwen, 78 golfbrekers, 62 sluizen, 51 deuren, 51 dijken, 2 vuurtorens e.a.): geen 3D (waterplekken3d.js), alleen kaartpunten
game/data/buurtprofielen.json | AFWEZIG | - | 1.161 CBS-buurten x 24 kolommen: rolmix voorbijgangers, leeftijd per uur, fiets/auto-verhouding, dichtheidsplafond, geluidsbed (buurtmix.js, leeftijdverdeling.js)
game/data/dienstregeling_groningen.json | AFWEZIG | port gebruikt provincie-bus.json | 2.965 haltes, 208 lijnen, 2.109 patronen, ritten 6.508 werk / 5.316 za / 4.560 zo: echte vertrektijden en vertrekborden niet
game/data/drukte_profielen.json | AFWEZIG | - | uurprofielen auto (5 wegklassen, werk/weekend), fiets (werk/za/zo), zomerfactoren: verkeersdrukte per uur en wegklasse niet uit data
game/data/fauna_grid.json | AFWEZIG | - | GBIF 1 km-raster per soortgroep (zeehond, gans, meeuw, eend e.a.): dieren op echte plekken niet
game/data/geluid_lden.bin | AFWEZIG | - | echte Lden-geluidskaart (250 m-cellen) voor omgevingsgeluid niet
game/data/gevelkleuren_buurten.json | AFWEZIG | - | 49 buurtregels (materiaal per buurt, facadecolour.js) niet
game/data/gevelkleuren_landmarks.json | VOL | tools/Gde.Baker/Style.cs | 1.000 gemeten gevels toegepast in de baker (12 materialen)
game/data/gevelkleuren_overrides.json | NVT | - | bouwinvoer voor gevelkleuren_landmarks (niet door JS-runtime gelezen)
game/data/gevelkleuren_straatbeeld.json.gz | AFWEZIG | - | 646 panden met gemeten straatbeeldkleur (streetviewfacade.js) niet
game/data/mapillary_borden.json.gz | AFWEZIG | - | 14.338 verkeersborden op echte plek (110 soorten) niet; credits noemen Mapillary toch
game/data/mapillary_meubilair.json.gz | AFWEZIG | - | 123.184 stuks straatmeubilair (22 soorten) niet
game/data/msi_groningen.json | AFWEZIG | - | 77 matrixportalen en 33 DRIPs, inclusief dynamische snelheidslimiet (roadsigns/msi.js)
game/data/openingstijden.json | AFWEZIG | - | 1.443 plekken, 1.178 openingstijdreeksen; geen openingstijden voor winkels, horeca of deuren
game/data/parkeren_bgt.json.gz | AFWEZIG | - | 4.925 cellen parkeervlakken uit BGT niet
game/data/parkeren_groningen.json.gz | VOL | ParkingRules.cs | 40 zones, 357 automaten, vakkencellen (34.957 vakken) gelezen
game/data/parkeren_osm.json.gz | AFWEZIG | - | 1.921 cellen, 4.971 parkeerterreinen, fietsstallingen, laadpunten, verboden niet
game/data/sportplekken.json | AFWEZIG | - | 24 padel, 9 golfbanen met holes/bunkers, 18 circuits, 1 karthal, 39 soorten sportplekken niet (ook gebruikt voor drukte, geluid, gevels)
game/data/stadsmeubilair_groningen.json.gz | VEREENVOUDIGD | via FURNITURE in de tegels; Furniture.cs | 206 tegels gemeentemeubilair zit in de wereld (42.687 rijen met gem); speedbump niet getekend, vlaggen bike/auto en de meeste varianten (v) genegeerd
game/data/top5000.json.gz | AFWEZIG | - | 5.000 herkenbare panden (19 typen, 14 vlaggen, 13 kolommen) niet toegepast (top5000.js)
game/data/top5000_straatbeeld.json | AFWEZIG | - | gevelkenmerken per 18 typen (kozijnen, speklagen, dakkapel) niet
game/storydata/humor.json | NVT | - | 7 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.akte2.json | NVT | - | 7 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.akte3.json | NVT | - | 9 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.akte4.json | NVT | - | 12 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.akte5.json | NVT | - | 9 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.akte6.json | NVT | - | 3 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.eind.json | NVT | - | 5 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.inspiratie.json | NVT | - | 18 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.jelle.json | NVT | - | 9 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.k.json | NVT | - | 4 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.ronde4.json | NVT | - | 15 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.ronde5.json | NVT | - | 4 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/humor.sprint2211.json | NVT | - | 25 grapvarianten: redactiebron; de gekozen regel staat in script.json
game/storydata/script.json | VEREENVOUDIGD | tools/story/convert.mjs -> data-src/story, cutscenes | 465 scenes / 3.866 regels / 102 sprekers: 27 scene-id's en 84 regels (11 app, 11 banter, 5 side) niet teruggevonden in data-src of text (grep op id/tekst; story-agent verifieert)
game/index.html | NVT | Godot-UI | DOM-schil
game/cutpreview.html | NVT | - | ontwikkelhulp
game/ds-galerij.html | NVT | - | ontwikkelhulp (designgalerij)
game/manifest.webmanifest | NVT | - | alleen web/PWA
game/fonts/ (7 ttf + css/licentie) | VEREENVOUDIGD | UiTheme.cs, project fonts | 3 van 8 ttf gebruikt (Atkinson Regular/Bold, BarlowCondensed ExtraBold); Barlow SemiBold, BebasNeue, BigShoulders x3 niet
game/fonts/input/ (13 bestanden) | VEREENVOUDIGD | Input/Glyphs.cs | 6 Kenney-glyphfonts + kaarten niet geladen; knoppen worden zelf getekend (Xbox/PS/toetsen/Deck/touch)
game/img/icons/ (5) | AFWEZIG | - | geen app/venstericoon in export_presets of project.godot
game/img/laad/ (8) | AFWEZIG | Ui/LoadingScreen.cs | 7 laadfoto's + silhouet niet getoond
game/img/voetbal-stadion.jpg | AFWEZIG | - | stadionfoto voetbalcarriere niet
game/models/dieren/ (15: 14 modellen + licentie) | VEREENVOUDIGD | AnimalModel.cs, AnimalMeshes.cs | 9 van 14 json-modellen gebruikt; paard_wit en 4 vissen (baars, brasem, karper, voorn) niet
game/models/mensen/ (4) | VOL? | CharacterRig.cs | man en vrouw geladen (details: personage-agent)
game/models/martinitoren.glb | VEREENVOUDIGD? | hero_export (procedurele toren) | glb niet geladen (JS: landmarkmodels.js)
game/audio/gmusic/ (71) | VOL? | RadioModel.cs, AudioDirector.Radio.cs | 64 van 64 tracks met lufs/peak/start/end; jingles 3 van 4 (hoge_wanted niet)
game/audio/voicelines/lines+radio+atc+jobs+sms+hints/ | VOL | ClipLibrary.cs | manifesten 13.392 + 360 + 155 + 52 + 31 + 457 regels, 0 ontbrekende bestanden
game/audio/voicelines/banter/ (423) | AFWEZIG | - | bank niet geladen: 408 van 419 regels staan in geen andere bank
game/audio/voicelines/dayroutine/ (117) | AFWEZIG | - | 113 van 115 regels niet
game/audio/voicelines/story/ (11, manifest 104) | AFWEZIG | - | 104 van 104 regels niet (cutscene-stemmen rec=story)
game/audio/voicelines/loopbaan/ (26) | AFWEZIG | - | 24 van 24 regels niet
game/audio/voicelines/tammo/ (25) + anita/ (22) | AFWEZIG | - | reactiekreten (8 resp. 7 triggers x 3 varianten; wapen, geld, missie, opgepakt, water, kus) niet
game/audio/voicelines/test/ + trailer/ (9) | NVT | - | test- en trailerclips
game/audio/npc/ (103) | VOL | Audio/Pure/Barks.cs | 34 zinnen x 3 varianten
game/audio/police/ (31) | VOL? | AudioDirector.Events.cs | 6 kreten x 5 stemmen
game/audio/nieuws/ (21) | VEREENVOUDIGD | RadioTalk.cs | 6 van 10 koppen (12 van 20 clips); copkill_up, pedkill_up, storm begin/einde niet
game/audio/scenario/ (24) | VEREENVOUDIGD | Score.cs, score.json | 23 van 24; thuis_loop niet
game/audio/sfx/ (376) | VEREENVOUDIGD | AudioDirector, sfx.json | 375 van 375 sleutels geexporteerd; circa 200 worden in C# nergens bij naam of patroon aangeroepen (grep-heuristiek), o.a. car_blinker, car_horn, koeien/kippen/schapen, lift, keuken/bar, voetbal, ui_map
game/audio/theme/ (1) | VOL | Score.cs | thema
game/audio/trailer/ (1) | NVT | - | trailer
game/audio/voetbal/ (7) | VEREENVOUDIGD | radio.json (Stadion FM) | loops als radiotracks; stings doelpunt/winst, troost (one-shots) niet
data/facilities_raw.json.gz | NVT | JS-bouw | ruwe bouwbron
data/ommeland_raw.json.gz | NVT | JS-bouw | ruwe bouwbron
data/parkeren_osm_raw.json.gz | NVT | JS-bouw | ruwe bouwbron
data/sportplekken_raw.json.gz | NVT | JS-bouw | ruwe bouwbron
data/world/ (bag_pand, 3dbag x3, building_attrs, dakkleur, rijksmonumenten, ahn_chm 3) | NVT | JS-bouw | bouwbronnen; resultaat zit in de tegels (year, ug, vo, dk, rk, eave)
wereld: index.json + index-provincie.json (.gdp) | VEREENVOUDIGD | Baker Source.cs, NavStreaming, TerrainTile | 203 + 3.002 tegels; kolommen ongebruikt o.a. wegen: speed/vmax (baker), lit 10.981, sw 8.777, cyc 1.190, movable deels, maxheight 188, turnFwd/Bwd, busLane/busOnly, placement, lanesFwd/Bwd; panden: name, roof, passages, parts, zones; water: nav, lock 730
wereld: global pack meta | VEREENVOUDIGD | TransitData.cs | railRoutes, stations, perrons, railLifts, levelCrossings gebruikt; dryCrossings 52 niet
wereld: POIS-sectie (2.399) | VEREENVOUDIGD | MapData.cs, CombatSurroundings, TerrainTile | neighbourhoodPoints, landmarks, garages, fuel, hospital/careSites; horeca 470, helipad, policeStations niet (pickup-lijsten ook in JS niet gebruikt)
wereld: provincie-land.json | VEREENVOUDIGD | TransitData, RailSource | routes, stations, rails 911, overwegen 201 gebruikt; 459 windturbines, 1.089 hoogspanningsmasten en 1.064 kabelspannen niet getekend
wereld: provincie-bus.json | VOL? | Route.cs | 252 buslijnen
wereld: provincie-roads.json.gz | NVT | ProvinceRouter op NAV | 38.224 wegen; vervangen door NAV-secties
wereld: bezit-panden/percelen/vormen.json | AFWEZIG | - | 19.168 panden en 13.778 percelen (+13.764 vormen) te koop (parcelindex.js); port biedt alleen 14 percelen, 5 erven, safehouses en gebouw bij de hand
wereld: wegwijzers.json.gz | VOL | Signposts.cs, scenery_export | 9.639 borden, 205 namen
wereld: provmap/ | VOL? | Map/ProvinceData.cs | kaartpiramide
wereld: index-corridor.json + corridor-land.json | NVT | - | 125 tegels vallen alle onder provincie/stad (provincie wint)
wereld: terrain.bin | NVT | baker maakt eigen grond | JS-prestatiecache
desktop/main.js | VEREENVOUDIGD | Godot + Settings, ReleaseNode | standaard schermvullend (port: venster), single-instance en gde://-afhandeling, F12, vraag bij hangend venster ontbreken
desktop/preload.js | NVT | - | Electron-brug
desktop/appcount.cjs | VOL | ReleaseNotice.CountUrl, ReleaseNode | zelfde pixel per platform
desktop/updatecheck.cjs | VOL? | Gde.Net/Release/ReleaseNotice.cs | leest update/latest.json
desktop/windistro.cjs | VEREENVOUDIGD | ReleaseNotice | onderscheid setup/zip/portable niet: platform is alleen windows/mac/linux
desktop/deeplink.cjs | AFWEZIG | - | gde://join?kamer= uitnodigingslink
desktop/fotomap.cjs | VEREENVOUDIGD | Photo/PhotoMode.cs | foto in user://fotos in plaats van Afbeeldingen; map openen niet
desktop/livebussen.cjs | VOL? | Transit/HttpLiveSource.cs | alleen GET; grenzen niet nagerekend
desktop/livetrains.cjs | VOL? | Transit/HttpLiveSource.cs | idem
desktop/coopcore.cjs | VEREENVOUDIGD? | Gde.Net + LanGame (ENet, STUN, brokers) | ander transport; UPnP/NAT-PMP niet gevonden (netwerk-agent)
desktop/userdata.js | VEREENVOUDIGD | SaveScreen import (JsImporter) | geen automatische overname van Electron-saves; alleen handmatig importeren
desktop/envcompat.js | NVT | - | GTE_-omgevingsnamen
desktop/args.cjs | NVT | - | argumentparser
desktop/devtools.js | NVT | godot/tests, --shots/--bench | testharnas
desktop/clipvideo.js | AFWEZIG | - | trailerclipopname (ontwikkeltool)
desktop/trailervideo.js | AFWEZIG | - | trailervideo-export (ontwikkeltool)
desktop/gpuinfo.cjs | AFWEZIG? | FrameStats.cs | Technische info-scherm voor de speler niet gevonden
desktop/csp.cjs | NVT | - | Chromium-beleid
desktop/externurl.cjs | NVT | - | alleen http(s) openen; port opent alleen de releaselink
desktop/gpuevents.cjs | NVT | - | WebGL-herstel
desktop/gpuflags.cjs | NVT | - | Chromium-vlaggen
desktop/guards.cjs | NVT | - | sneltoets/pad
desktop/httpcache.cjs | NVT | - | ETag
desktop/ipcguard.cjs | NVT | - | IPC
desktop/servefout.cjs | NVT | - | app-server
desktop/testvisible.cjs | NVT | - | test
desktop/steamflags.cjs | NVT | - | Chromium voor Steam-overlay
desktop/build.mjs | VEREENVOUDIGD | godot/scripts/bake.sh, package.sh | JS blijft de enige wereldbouwer en stempelt versie/vendor; port heeft geen eigen --world-stap en hangt af van desktop/build + desktop/vendor-cache (hero/scenery_export)
desktop/release.sh | AFWEZIG | package.sh | geen release: installer/zip/portable/dmg, adhoc-ondertekening, changelog, releasegate
desktop/package.json + lock | NVT | - | versie wordt door package.sh gelezen
desktop/vendor-cache.lock.json + vendor-fonts.css + shims/ | NVT | - | JS-vendor
desktop/resources/ (icon.icns/ico/png/svg, window-icon) | AFWEZIG | - | geen icoon in de export
desktop/scripts/adhoc-sign.cjs | AFWEZIG | - | macOS adhoc-ondertekening (preset heeft codesign=1, niet getest)
desktop/scripts/changelog_section.cjs | NVT | - | releasehulp
desktop/scripts/iconpack.cjs + make-icon-svg + render-icon + make-brand-assets | NVT | - | eenmalige merkassets
server/gde-server.mjs | AFWEZIG | - | dedicated server zonder speler (status, spelers, blokkeer, herstart, stop): geen tegenhanger in src
server/config.mjs | AFWEZIG | - | configvalidatie: sessienaam met naamfilter, maxSpelers, wachtwoord, openbaar, poort, versieEis, log, upnp, adres
server/log.mjs | AFWEZIG | - | log zonder adressen
server/server.config.json + pakket-manifest.json | AFWEZIG | - | voorbeeldconfig en pakketlijst
server/pakket/ (7) | AFWEZIG | - | Docker, systemd, launchd, Windows-dienst, startscripts, LEESMIJ
android/android/ (Capacitor-project, 56) | AFWEZIG | - | geen Android-preset; Touch/ bestaat wel
android/scripts/android-bridge.js | AFWEZIG | - | terugknop = pauzemenu e.d. op Android
android/scripts/build, stage, version, icons, common (.mjs) | AFWEZIG | - | APK-bouw
android/scripts/cdp, cdpprofile, driver, ride, smoke (.mjs) | NVT | - | testgereedschap WebView
android/package*.json + capacitor.config.json | NVT | - | Capacitor
web/ (build, audiopack, precache, preload, strip, sw, web.js, retire-sw) | AFWEZIG | - | webversie bestaat niet (Godot .NET heeft voor zover mij bekend geen web-export)
web/start/index.html + seo.mjs + og-image.jpg | AFWEZIG | - | download/keuzepagina en SEO van Pages (blijft alleen bestaan als de JS-webversie blijft)
web/serve.mjs + servepath.mjs | NVT | - | testserver
update/latest.json | VOL | ReleaseNotice.ManifestUrl | zelfde bestand; wijst nu naar JS-builds
steam/achievements.json | VOL | data-src/progress/achievements.json | 269 van 269 id's; Steam-API-namen staan niet in de portdata
steam/steam_input/game_actions_APP_ID.vdf | VEREENVOUDIGD? | data-src/input/actions.json | gegenereerd uit controls.js; geen generator voor de portacties
steam/ (make-*.mjs, copy-builds, scripts/*.vdf 4) | AFWEZIG? | - | depot-bouw wijst naar Electron-builds
steam/art/ (7) + README | NVT | - | winkelmateriaal
wasm/src/lib.rs | NVT | C# native | ingang (prestatiekern met JS-terugval)
wasm/src/fdlibm.rs | NVT | C# native | bitexacte wiskunde (prestatiekern met JS-terugval)
wasm/src/geom.rs | NVT | C# native | geometrie (prestatiekern met JS-terugval)
wasm/src/grid.rs | NVT | C# native | ruimtelijk raster (prestatiekern met JS-terugval)
wasm/src/mem.rs | NVT | C# native | arena (prestatiekern met JS-terugval)
wasm/src/path.rs | NVT | C# native | padzoeken (prestatiekern met JS-terugval)
wasm/src/sim.rs | NVT | C# native | simulatiekern (prestatiekern met JS-terugval)
wasm/Cargo.toml + lock | NVT | - | bouw
scripts/world/aerialphoto.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De open luchtfoto (PDOK Luchtfoto RGB, Beeldmateriaal Nederland, CC BY 4.0) als ONTWIKKELI
scripts/world/audit_profile.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Profile audit (docs/PROVINCIE-PLAN.md 2.11) on the current map: the height solver's checks
scripts/world/bag3d.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - 3D BAG for the province (docs/PROVINCIE-PLAN.md 0.1, issue #2): reads data/world/3dbag_pro
scripts/world/bag_lod22.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - 3D BAG LoD 2.2 omzetten naar een compact, vereenvoudigd formaat per kilometertegel (#410),
scripts/world/bag_lod22_voorbeeld.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Een kleine voorbeeldtegel in CityJSON-vorm voor de conversietest en de ramingen (#410), zo
scripts/world/bake_terrain.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Bakes the stage's terrain ground (game/world/terrain.bin): the arrays that terrainArrays()
scripts/world/beeld_tells_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - AI-tells in beeld (23-11, docs/AI-TELLS-BEELD-23-11.md): wat een speler of publisher binne
scripts/world/bewegwijzering_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit van de bewegwijzering (docs/BEWEGWIJZERING.md, roadsigns/wayfinding.js) op een gebou
scripts/world/bezit_index.mjs | AFWEZIG | - | uitvoer bezit-*.json leest de port niet - Bezit-index (epic Bezit, #1096): bouwt bij het bouwen van de wereld twee kleine bestanden 
scripts/world/bgt_bulk.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - BGT in bulk voor de hele provincie (#1168): de downloaddienst van PDOK (BGT Extract, 'cust
scripts/world/bgt_fetch.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - BGT (Basisregistratie Grootschalige Topografie, PDOK, CC0) als ONTWIKKELINGSDATA voor de w
scripts/world/binnenplaatsen.json | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - binnenplaatsen.json
scripts/world/boomrealisme_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Bomen op hun echte plek, deterministisch bewezen in plaats van met beeld (#1460, docs/BOME
scripts/world/boot_spawn_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Waar plaatst het spel boten, en is dat logisch? (boot-spawn 21-11, docs/BOOT-SPAWN-21-11.m
scripts/world/bridge_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Brugaudit (#235, #9): per brug de dekhoogte tegen de weg aan beide kanten, helling, einden
scripts/world/bridge_fixes_migrate.mjs | AFWEZIG | - | bridge_fixes niet toegepast - bridge_fixes.json van gid naar een id uit de plek (#1184, #1712): de gid's van een wereldb
scripts/world/bridge_gaps_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit op wegen zonder brug: een weg of pad waarvan de hartlijn door een waterpolygoon loop
scripts/world/bridge_grade_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit of the vertical profile of every bridge deck of a built world (Wiebelwerk bridge, 29
scripts/world/bridge_osm_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Brugaudit op de ruwe provincie-extract (#235): de bruggen die build_province uit data/cach
scripts/world/bridge_world_lib.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Reads the road rows with their baked z profile (HEIGHTS section) straight from the tile pa
scripts/world/bridgededupe.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Dubbele bruggen (#235): OSM tekent een brug soms twee keer op dezelfde plek (drie `Waardbr
scripts/world/brp_gewas.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Van BRP-gewas naar het gewas dat het spel kan tekenen (docs/ECHTE-WERELD-DEKKING.md, klass
scripts/world/build_buurtprofielen.mjs | AFWEZIG | - | uitvoer buurtprofielen niet gebruikt - Derives game/data/buurtprofielen.json from the CBS Wijk- en Buurtkaart pages (scripts/worl
scripts/world/build_corridor.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The proefstrook through the world builder (docs/PROVINCIE-PLAN.md F1): every corridor tile
scripts/world/build_horecazaken.mjs | VEREENVOUDIGD | points.json | alleen plek en naam gebruikt - Bouwt game/horecazaken.json: elke echte plek met horeca in de provincie als een zaak met e
scripts/world/build_openingstijden.mjs | AFWEZIG | - | openingstijden niet gebruikt - Bouwt game/data/openingstijden.json: de echte OSM-openingstijden (opening_hours) van winke
scripts/world/build_parkeren.mjs | VEREENVOUDIGD | ParkingRules.cs | alleen parkeren_groningen; osm en bgt niet - Bouwt de parkeerdata van het spel uit de ruwe bronnen (ontwikkeltijd; het spel leest allee
scripts/world/build_province.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The whole province through the world builder (docs/PROVINCIE-PLAN.md F2): every 1 km tile 
scripts/world/build_shopplaces.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Restaurants en winkels in de hele provincie op echte plekken (issue #175). Leest de OSM-vo
scripts/world/build_soccerfields.mjs | VEREENVOUDIGD | points.json | velden alleen als kaartpunt - Bouwt game/voetbalvelden.json: elk voetbalveld van de provincie (OSM leisure=pitch met spo
scripts/world/build_sportplekken.mjs | AFWEZIG | - | uitvoer sportplekken niet gebruikt - Bouwt game/data/sportplekken.json uit de ruwe bron (data/sportplekken_raw.json.gz, van scr
scripts/world/build_stadsmeubilair.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Bouwt game/data/stadsmeubilair_groningen.json.gz uit de WFS-lagen van de gemeente Groninge
scripts/world/build_voetbalparken.mjs | VEREENVOUDIGD? | - | genereert voetbalparkendata.js; in Football/ geen park gevonden - Bouwt game/js/voetbalparkendata.js (een gegevensmodule, lui geladen met import(): geen net
scripts/world/build_wegwijzers.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Bouwstap van de bewegwijzering (docs/BEWEGWIJZERING.md): leest het provinciale wegennet (p
scripts/world/building_clearance.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Footprint clearance along the car roads (issue #77). node scripts/world/building_clearance
scripts/world/building_heights.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Real building heights and roof shapes into the map (docs/PROVINCIE-PLAN.md 0.1). node scri
scripts/world/building_on_road_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Alle gebouwen die een rijbaan zwaar overlappen, op de gebouwde stadstegels (bug 29-11, Die
scripts/world/building_road_overlap_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Gebouwen op de rijbaan, van elke grootte en soort (melding eigenaar 29-11: "een vierkant h
scripts/world/building_road_overlap_map.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Bovenaanzicht van de ergste gebouw-op-weg-plekken (voor de audit building_road_overlap_aud
scripts/world/canopy_trees.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Trees from the AHN canopy model (#1460, docs/BOMEN-REALISME.md): the crown height model (C
scripts/world/citycover.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Where the city map actually has data: its roads, buildings, water and trees on a 40 m grid
scripts/world/cityroutes.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The train routes out of the city and the rails of the countryside as the tile builders wri
scripts/world/cityroutes_src.json | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - cityroutes_src.json
scripts/world/corridor.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The F1 proefstrook (docs/PROVINCIE-PLAN.md 5, F1): Stad -> Delfzijl -> Eemshaven. Which ti
scripts/world/dakkleur_lib.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De dakkleur van een pand uit de luchtfoto (#1504, docs/GEBOUWEN-REALISME.md): de dakpixels
scripts/world/derive_tiles.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - What the city's map derives from raw OSM rows, for the province's packs (docs/ARCHITECTUUR
scripts/world/ditch_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit van de sloten (kleine watergangen: waterway=ditch/drain/stream, kind 'sloot' in de W
scripts/world/drive_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Network audit (docs/PROVINCIE-PLAN.md 2.11, punt 8): every car road driven both ways in a 
scripts/world/duikplekken.mjs | VEREENVOUDIGD | points.json | kaartpunt - De duikplekken van de provincie (#1578, #1637), gemeten op de waterkaart van de tegels: ge
scripts/world/echte_wereld_realisme_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - De dekkingsaudit van de echte wereld (docs/ECHTE-WERELD-DEKKING.md): per kenmerkklasse hoe
scripts/world/echteplekken.py | VEREENVOUDIGD | points.json | kaartpunt - Echte plekken voor de minigames (#174): padelbanen en golfbanen / Pitch & Putt
scripts/world/echteplekken_check.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Rapport bij game/echteplekken.json (#174): de padellocaties en Pitch & Putt-banen met hun 
scripts/world/extract_msi.mjs | AFWEZIG | - | MSI niet gebruikt - Zet de open data van de matrixsignaalgevers (MSI) van NDW/Rijkswaterstaat om in een klein 
scripts/world/extract_province.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The whole province out of a Geofabrik OSM extract (docs/PROVINCIE-PLAN.md
scripts/world/extract_province_test.py | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - extract_province.py on a tiny hand-made extract: a building, a road, a
scripts/world/farprops.mjs | AFWEZIG | - | turbines en masten niet getekend - The tall things of the countryside that the far view draws (game/js/farprops.js): wind tur
scripts/world/fetch_3dbag.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - 3D BAG building heights and roof types for the game area
scripts/world/fetch_3dbag_dak.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The real roof of every building in the province from the 3D BAG LoD 2.2 roof planes (#1504
scripts/world/fetch_3dbag_lod22.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - 3D BAG LoD 2.2 (CityJSON) offline binnenhalen, alleen voor later (#410).
scripts/world/fetch_ahn.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - AHN terrain heights per tile (docs/PROVINCIE-PLAN.md 2.7, 2.11): the hook
scripts/world/fetch_ahn_test.py | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - fetch_ahn.py without the network: the tile keys, the hole filling and the dyke finder's in
scripts/world/fetch_bag_pand.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - BAG per pand (#1504): bouwjaar, gebruiksdoel en aantal verblijfsobjecten uit de openbare B
scripts/world/fetch_binnenplaatsen.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De binnenplaatsen van de gebouwen van de stad (#90): scripts/world/binnenplaatsen.json.
scripts/world/fetch_border_places.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Places just outside the province (#237): names, kinds and positions of the
scripts/world/fetch_brp.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - BRP Gewaspercelen (Basisregistratie Gewaspercelen, RVO via PDOK, publiek domein): welk gew
scripts/world/fetch_cbs_buurten.mjs | NVT | JS-bouw | ophaalstap - Dev-time fetch (never by the game): CBS Wijk- en Buurtkaart 2024 via PDOK (open, CC-BY 4.0
scripts/world/fetch_corridor.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Fetch the OSM data of the F1 proefstrook (scripts/world/corridor.mjs:
scripts/world/fetch_dakkleur.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De dakkleur per pand uit de open luchtfoto (#1504, docs/GEBOUWEN-REALISME.md, docs/DATA-BR
scripts/world/fetch_grenzen.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De echte grenzen van de provincie Groningen ophalen, op verzoek, naar data/cache/grenzen/ 
scripts/world/fetch_parkeren.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Ontwikkeltijd-ophaal (nooit door het spel): de parkeerlagen van de gemeente Groningen (map
scripts/world/fetch_rijksmonumenten.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Rijksmonumenten (#1504): de puntlocaties uit het openbare register van de Rijksdienst voor
scripts/world/fetch_stadsmeubilair.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Dev-time fetch (never by the game): the municipal Groningen WFS layers (maps.groningen.nl,
scripts/world/field_site_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Akkerplek-audit (percelen-29-11): ligt het werkveld van elk verhaal- en kooppercelen op de
scripts/world/forum_vorm_doc.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Schrijft docs/FORUM-VORM.html: het Forum-heromodel tegen de BAG-omtrek van pand 0014100022
scripts/world/furniture.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Street furniture: the mapped objects into the map, and the audit of every tile's furniture
scripts/world/gaten_gebouwen_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Liggen de watergaten van vaarnet_fixes.json over huizen? (#362, gevonden met de regatta: d
scripts/world/gaten_paden_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Liggen de watergaten van vaarnet_fixes.json over een pad op maaiveld? (F3y, #1460, gevonde
scripts/world/gebied_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Gebiedsaudit (#gebiedsnaam): de gebiedsdata en de wijknaam-keuze met de echte gegevens. no
scripts/world/gebouw_beeldvergelijk.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Goedkope beeldvergelijking van elk custom gebouw (heroes, kerken, provinciekits) met een r
scripts/world/gebouw_beeldvergelijk_provincie.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Beeldvergelijking van de hero-modellen van de provincie (docs/LANDMARKS-HERO-PROVINCIE.md,
scripts/world/gebouwrealisme_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit gebouwrealisme (#1504, docs/GEBOUWEN-REALISME.md): klopt het gebouwprofiel (building
scripts/world/gebouwrealisme_kleurplaat.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Kleurplaat van het gebouwprofiel per tijdperk (#1504, docs/GEBOUWEN-REALISME.md): voor de 
scripts/world/gebouwregister_rapport.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Rapport van het gebouwregister op de echte wereld (ADR 0090, docs/GEBOUWREGISTER-INVENTARI
scripts/world/gebouwtype_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit gebouwsoort per wijk (#1504): het aandeel panden waar het soort in het spel afwijkt 
scripts/world/gebouwtype_plekken.json | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - gebouwtype_plekken.json
scripts/world/gebouwtype_vergelijk.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - De vergelijkpagina gebouwsoort (#1504): per testplek de PDOK-luchtfoto naast het spel (de 
scripts/world/gemeente_meubilair.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Straatmeubilair en bomen van de gemeente Groningen (open data, CC BY 4.0) als compact tege
scripts/world/gevel_bouw.mjs | VEREENVOUDIGD | Style.cs | landmarkkleuren wel, buurttabel niet - Voegt de bronnen samen tot game/data/gevelkleuren_landmarks.json (+ buurttabel en fotolog)
scripts/world/gevel_fotos.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Haalt per gebouw van de top 1000 (top_gebouwen.mjs) een miniatuur van Wikimedia Commons (o
scripts/world/gevel_kleur.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Gevelkleur uit een foto (ontwikkeling): maskers voor lucht, groen, grond en ramen, daarna 
scripts/world/gevel_mapillary.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Gevelkleur uit Mapillary-straatbeeld voor de gebouwen van de top 1000 zonder zekere kleur 
scripts/world/gevel_tekst.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Terugval zonder foto: het materiaal uit de Nederlandse Wikipedia-tekst van het Wikidata-it
scripts/world/gewas_realisme_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Gewassen tegen de bron (docs/ECHTE-WERELD-DEKKING.md, klasse landgebruik en gewassen): de 
scripts/world/greenery.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Trees and green at their real place (docs/PROVINCIE-PLAN.md 2.15). node scripts/world/gree
scripts/world/grenzen.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De ruwe grenzen uit data/cache/grenzen (scripts/world/fetch_grenzen.mjs) omzetten naar het
scripts/world/grond_realisme_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit: grond en kaartdetail uit echte data (#1168), deterministisch op een gebouwde wereld
scripts/world/groundcolor_bake.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De grondkleur uit de luchtfoto in de tegels (#1168): per tegel van 1 km een raster van 125
scripts/world/hedge_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Heggen op de weg? (#324) De heggen van grass.js (heginstanties per cel van 10 m) tegen de 
scripts/world/hedge_tile_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Gemapte heggen (OSM barrier=hedge, tegelrij `furniture` met k = 'hedge') over een weg? (#3
scripts/world/height_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Height audit (issue #179): the outliers among the built tiles' buildings, before and after
scripts/world/hero_bag_footprints.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Hero-landmarks: de echte BAG-omtrekken van de 17 heromodellen vastleggen (voor modelgaten_
scripts/world/hero_complex.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Hero-landmarks: het complex achter elk heromodel vastleggen (docs/MODELGATEN-19-12.md, vor
scripts/world/hero_outlines.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Hero-landmarks op hun echte omtrek (docs/MODELGATEN-19-12.md): de BAG-omtrekken uit script
scripts/world/horecazaken_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit van de horecazaken in de echte wereld (29-11): heeft elke echte plek met horeca (fac
scripts/world/junction_tiles.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The province's traffic lights and junction model (docs/ARCHITECTUUR-STAD-NAAR-TEGELS.md A4
scripts/world/kamer_raster_meting.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Kamers op het raster (F3t, G5 #1460): wat doet de rastertoets van roomspec.js roomBaseHeig
scripts/world/kerk_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Kerken zonder kerkvorm (#406): welke kerkgebouwen van de tegels krijgen GEEN kerkkit (land
scripts/world/kruising_water_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Kruisingen in het water (G5, #1460): een kruising van autowegen op maaiveld (drie of meer 
scripts/world/kunst_fotos.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Haalt per kunstwerk uit game/artworks.json één miniatuur (<= 640 px) van Wikimedia Commons
scripts/world/kunst_galerij.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Bouwt docs/kunst-galerij.html: per kunstwerk van de top 100 de gegevens (plaats, soort, ma
scripts/world/kunst_overrides.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Correcties op de automatische indeling van top_kunstwerken.mjs, na het bekijken van de Com
scripts/world/landmark_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Landmark audit (issue #164): how many buildings of the built tiles one of the everyday kit
scripts/world/lanemodel.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The lane model (docs/PROVINCIE-PLAN.md 2.12), shared by process_osm.py
scripts/world/mapillary_borden_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit van de regelgebaseerde borden (roadsigns/placement.js, branch v077-g-borden) tegen d
scripts/world/marinas.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Jachthavens in the world (#7): runs the marina planner (game/js/marinas.js) over the city'
scripts/world/merge_overlays.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De overlaytegels van de stad in hun stadstegel (#314, C2). build_province.mjs maakt voor e
scripts/world/merge_overlays_relief_test.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - merge_overlays.maskOverlayRelief (#1846): de provincierijen die na het reliëfmasker in een
scripts/world/mission_prop_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - De plekken van de missierekwisieten tegen de echte wereldtegels (#1035): de kraan van M13 
scripts/world/mission_prop_lib.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - De wereldtegels als map voor de missieplekken (#1035): leest de provinciepacks rond een pu
scripts/world/modelgaten_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Modelgaten-audit (melding van de eigenaar 19-12: "sommige gebouwen die jij gemaakt hebt he
scripts/world/movable_bridge_boat_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit (29-11): do the movable bridges of the province open for the boats that come at them
scripts/world/open_parts_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit (28-11, museum bug "delen zijn binnen die buiten zijn"): which buildings with `parts
scripts/world/overlap_check.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Dubbele stad en land (#90, testerfeedback Corpus den Hoorn): ligt wat de provinciebouw (ov
scripts/world/overlay_parity.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Bewijs voor het samenvoegen van de overlaytegels in hun stadstegel (#314, C2): dezelfde we
scripts/world/pack_tiles.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Packs the current map into .gdt tiles (F0, docs/PROVINCIE-PLAN.md 2.1). node scripts/world
scripts/world/parcel_ambience_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Landelijkheid op percelen (weiland-leven, #1438): meet over de echte wereld 1. hoe de perc
scripts/world/parcel_field_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Veld- en dierendecor op het platteland (#1438, golf 2): meet over de echte wereld 1. de ve
scripts/world/park_road_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Parkkit van streekplekken (bomen en heggen in een rechthoek om een OSM-park) tegen de wege
scripts/world/parkeren_osm.py | AFWEZIG | - | bron voor parkeren_osm, niet gebruikt - OSM-parkeerdata van de provincie Groningen uit het Geofabrik-extract (ontwikkeltijd; het s
scripts/world/parkeren_parse.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Parkeerregels van de gemeente Groningen uit de vrije tekstvelden van de WFS-lagen (ontwikk
scripts/world/parkeren_plaat.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Maakt docs/parkeren-paddepoel.html: een zelfstandige plaat (geen verzoeken, geen afbeeldin
scripts/world/parkeren_tabel.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Tabel per gemeente (docs/ECHTE-DATA-PARKEREN.md): hoeveel plekken, parkeerterreinen, betaa
scripts/world/percelen_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Percelen-audit (boerderij-provincie, plan 21-11): wat de provincietegels aan landgebruikvl
scripts/world/perron_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit van de perrons en trappen (#436):  node scripts/world/perron_audit.mjs [--strict] Vo
scripts/world/perron_vloer_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit van de perronvloer van ALLE stations (#1348): kun je overal op een perron lopen zond
scripts/world/perrons.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Perrons met trappen uit de OSM-perrons (#436): de bouw van `map.perrons` (game/js/perrons.
scripts/world/placement_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Placement audit (issue #124): buildings that stand in water, and fences and hedges that ru
scripts/world/plane_start_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit: heeft elke vliegtuigstart genoeg vrije aanloop? (29-11, melding eigenaar over de vl
scripts/world/plane_waypoints_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit van de waypoints van de vliegtuigmissies op de ECHTE kaart (#1377, eigenaar 29-11: "
scripts/world/poilagen.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De POI-lagen van de stad in de tegelindex (#314, stap B6; docs/ARCHITECTUUR-STAD-NAAR-TEGE
scripts/world/procedural_land_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - De procedurele platteland-objecten (palen, draad, heggen, bermen, riet, bomen, hekken, boe
scripts/world/profile.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Road height solver and profile audit (docs/PROVINCIE-PLAN.md 2.11). node scripts/world/pro
scripts/world/prop_conflict_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Randen van weilanden (palen, draad, heggen) en vee tegen wat de tegels echt hebben (#124, 
scripts/world/prop_water_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Countryside props in open water (issue #185): the polder's fences, hedges, reeds and field
scripts/world/province_map.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The province's base map (docs/PROVINCIE-PLAN.md 2.23, F2: "een grove piramide z0-z3"): the
scripts/world/province_profile.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Hoogteprofielen voor de wegen van een provinciepack (#235, docs/PROVINCIE-PLAN.md 2.11). D
scripts/world/province_src.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Waar de provincie-extracten staan (scripts/world/extract_province.py), los van de bouw zel
scripts/world/railprofile.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Track height solver and line audit (docs/PROVINCIE-PLAN.md 2.11, "Spoor"). node scripts/wo
scripts/world/ramen_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Ramen-audit (#1016): hebben alle gevelvlakken met raamdata ook echt ramen in de gebouwde g
scripts/world/randaudit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Randaudit (#6): hoe eindigt de wereld, per rand. Telt de lijnen van de randlaag van het pr
scripts/world/randlagen_telling.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Telt per kaartlaag wat de provincietegels aan randlijnen hebben (#1092): gemapte hekken en
scripts/world/rdnew.py | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - RD New (EPSG:28992) and the game frame: the Python twin of game/js/rdnew.js.
scripts/world/rdnew_test.py | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - The Python twin of game/js/rdnew.js gives the same doubles.
scripts/world/rebase_coords.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Bakes the hand-placed coordinates: every P(x, y), PO, P3, PA, PL, PB and L call with liter
scripts/world/rebuild_packs.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Some packs of the province built again into a copy of a built world (#1460 G10): a fix in 
scripts/world/relief.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The relief of the AHN terrain (#269): the height of the ground above a smooth local datum,
scripts/world/relief_build_check.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Relief mask in the world build, on a small cutout of the province (#269): build some tiles
scripts/world/reliefmask.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Het reliëf zoals het standaard in de tegels komt (#269, docs/TERREIN-STANDAARD.md): het AH
scripts/world/ring_elevation.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De eerste hoogtes voor de ringweg en zijn ongelijkvloerse kruisingen, uit de OSM-laagtags 
scripts/world/ring_widths.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Brings the half widths of the ring race lap (game/js/ringroute.js, made by scripts/gen_rin
scripts/world/road_blocks_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Blokken op de rijbaan (melding eigenaar 29-11: "random blokken op de weg" in Delfzijl): wa
scripts/world/road_closure_scan.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Zoekt wegen waar een auto niet langs kan (door een gebouw zonder doorgang, door open water
scripts/world/road_facades.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Carriageways narrowed where a facade stands on them (#1460, F4a: 172 facades over the edge
scripts/world/road_seams.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Seams where roads meet and where lane counts change (issue #130). node scripts/world/road_
scripts/world/road_streetspace.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Stegen, woonerven en voetgangersstraten vullen de ruimte tussen de gevels (#1460, docs/WEG
scripts/world/roadsurface_bgt.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De verharding per weg uit de BGT (#1168): het wegdeel onder de as van een weg zegt of hij 
scripts/world/route_gebouw_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Route door een gebouw (eigenaar 21-11): telt hoeveel stukken van de routelijn een gebouwvo
scripts/world/sluizen.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Sluizen (#236): de gegevens voor het sluismechaniek en de audit dat het water aan beide zi
scripts/world/snelwegbebording_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit van de snelwegbebording (docs/SNELWEGBEBORDING.md) op een gebouwde wereld (alleen-le
scripts/world/soccerfields_world_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit van de voetbalvelden in de echte wereld (29-11): heeft elk voetbalveld van de provin
scripts/world/sportplekken.py | AFWEZIG | - | idem - Ruwe bron voor alle sport- en vrijetijdsplekken (padel, tennis, golf, karten, voetbal, hoc
scripts/world/stad_bomen.json | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - stad_bomen.json
scripts/world/stad_cache.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De OSM-lagen van de stad (osmCityLayers, stad_laag.mjs) zijn het dure deel van elke stadsb
scripts/world/stad_file.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - game/stad.json schrijven (#90): de vaste, leesbare vorm, en het terugschrijven van wat een
scripts/world/stad_laag.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De stad per laag uit de gedeelde OSM-tegelbouw (#90 fase B, `STAD_LAAG=water,green,trees,b
scripts/world/stad_na.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De stad na de OSM-tegelbouw (#90): wat de oude stadsbouw (citymap.json, scripts/world/gree
scripts/world/stad_spoor.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Het spoor van de stad uit de OSM-elementen van de tegelbouw (#90, STAD_LAAG=rails): script
scripts/world/stad_wegen.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Wegen en spoor van de stad uit de gedeelde OSM-tegelbouw (#90 fase B3/B4, STAD_LAAG=roads,
scripts/world/stadsmeubilair_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit van het stadsmeubilair van de gemeente (game/data/stadsmeubilair_groningen.json.gz) 
scripts/world/streekaudit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Streekaudit (#61, #66, #67, #68): wat komt er per streek en per stad, en wat ontbreekt. Te
scripts/world/streekplekken.mjs | AFWEZIG | - | geen 3D, alleen kaartpunten - Landplekken in de wereld (#21, #23, #164, #198): leest de OSM-elementen van de provincie-e
scripts/world/surface_blend_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Harde wegdekovergangen (issue #189), naast road_seams.mjs. node scripts/world/surface_blen
scripts/world/tegel_afstand_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Bomen en gemapte heggen tegen de wegen, per tegel van een gebouwde wereld (#324, #508): el
scripts/world/tegel_schoon.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Bomen van een pack naast de weg (#324): de OSM-bomen van de provincietegels lagen op en te
scripts/world/tegelprobe.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Leest de tegels rond een plek (spelcoordinaten) zonder Electron: handig om te zien wat de 
scripts/world/terrain.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - The AHN terrain field for the height solvers in Node (docs/PROVINCIE-PLAN.md 2.7): the ras
scripts/world/terrain_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit of the AHN terrain of the province (issue #78; fetch_ahn.py --province): node script
scripts/world/terrain_hoogte_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Hoogte-audit van de wegen over het reliëf (#269, docs/TERREIN-STANDAARD.md): hoe liggen de
scripts/world/terrain_streek_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Hoogte-audit per streek (#78): hoe lopen de wegen van het provincie-wegennet over het AHN-
scripts/world/top5000_galerij.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Maakt docs/top5000-galerij.html: per type tot 60 lijstpanden (hoogste score eerst) met de 
scripts/world/top5000_galerij.template.html | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - top5000_galerij.template.html
scripts/world/top5000_heroes.json | AFWEZIG | - | idem - top5000_heroes.json
scripts/world/top5000_heroes.mjs | AFWEZIG | - | uitsluitlijst voor top5000 - De hero-lijsten van de andere v077-takken als uitsluitlijst voor de top 5000 (docs/TOP5000
scripts/world/top5000_selectie.mjs | AFWEZIG | - | top5000 niet gebruikt - De top 5000 meest herkenbare gebouwen van de provincie (docs/TOP5000-GEBOUWEN.md): een her
scripts/world/top_gebouwen.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - De top 1000 herkenbare gebouwen van de provincie (gevelkleur, docs/GEVELKLEUR-BRONNEN.md).
scripts/world/top_kunstwerken.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Selectie van de 100 bekendste openbare kunstwerken in de provincie Groningen (#kunst, v077
scripts/world/underpass_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Onderdoorgangen en viaducten (bug "Europaweg: je kunt niet onder de weg door, dan kom je b
scripts/world/vaarnet.mjs | VEREENVOUDIGD | TourBoat.cs | graaf alleen voor rondvaart; vaarnet_fixes niet - De vaarnetwerkgraaf en de route-audit (#184): bestaat er een doorgaande vaarroute van de b
scripts/world/vaarnet_data.mjs | VEREENVOUDIGD | TourBoat.cs | idem - De ruwe vaargegevens voor de vaarnetwerkgraaf (#184): de waterpolygonen, de bruggen over w
scripts/world/vaarnet_graph.mjs | VEREENVOUDIGD | TourBoat.cs | idem - Het vaarnetwerk als graaf (#184) over ALLE bevaarbare water van de provincie: voor klasse 
scripts/world/vaarnet_na_wereld.mjs | VEREENVOUDIGD | - | fixes uit deze stap past de port niet toe - Na een nieuwe wereld (--world, een nieuwe provincie-extract of een andere tegelbouw) horen
scripts/world/verkeersborden_audit.mjs | AFWEZIG? | - | keurt JS-tekencode of JS-physics; geen Godot-equivalent gevonden - Audit van de verkeersborden (docs/VERKEERSBORDEN.md) op een gebouwde wereld (alleen-lezen,
scripts/world/viaduct_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Viaductaudit (#235): hoeveel bruggen van de provincie liggen over een weg of spoorlijn zon
scripts/world/viaduct_doorloop_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Doorlopend viaduct (#1339): over de hele gebouwde wereld (stad en provincie) geen onderbre
scripts/world/vliegplekken.mjs | VOL | craft.json | uitvoer in craft.json (kopie, niet automatisch ververst) - De plekken van de vliegschool (#397), gemeten op de tegels van de provincie: geen gok. nod
scripts/world/voetbalvelden_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Audit van de voetbalvelden in de kaartdata (epic Voetbalcarrière, docs/VOETBAL-CARRIERE-21
scripts/world/water.mjs | NVT | gebouwde wereld | bouw-/ophaalstap, ongewijzigd hergebruikt; uitvoer via wereld of tegels - Water bodies, movable bridges and the waterway audit (docs/PROVINCIE-PLAN.md 2.11, "Water"
scripts/world/water_layers_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Dubbel water (#231): waar liggen twee waterlagen over elkaar buiten de stad? Telt per stre
scripts/world/waterplekken.mjs | AFWEZIG | - | geen 3D, alleen kaartpunten - Waterplekken in de wereld (#23, #7): leest de OSM-elementen van de provincie-extract (data
scripts/world/wegen_realisme_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Wegen volgens de echte wereld (#1460, docs/WEGEN-REALISME.md): een audit zonder beeld op e
scripts/world/wendakker_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Wendakker-audit (S13, kwaliteitsronde 0.70): hoeveel ruimte heeft een trekker om aan het e
scripts/world/wereldkleur_feedback.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Eén offline vergelijkpagina voor de wereldkleur (21-11, eigenaar-feedback: "Drukwerk kan i
scripts/world/wereldkleur_grading.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - BENADERDE voor-en-na-beelden van de wereldkleur (docs/WERELDKLEUR-21-11.md), zonder Electr
scripts/world/wereldkleur_plaat.cjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Zet een HTML-bladzijde om in een PNG met Electron (offscreen, geen spelvenster): electron 
scripts/world/wereldkleur_plaat.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Kleurplaat en overzichtsplaat van de wereldkleuren (wereldkleur 21-11, game/js/worldpalett
scripts/world/world_audit.mjs | NVT | wereld | controle/rapport op de gedeelde wereld of ontwikkelbeeld - Wereldaudit (21-11): props en gebouwen over de HELE provincie, uit de gebouwde tegels (gam

## Tellingen
- Alle regels (375): VOL 25, VEREENVOUDIGD 37, AFWEZIG 100, NVT 213 (waarvan 51 met ?).
- Data, schil en platform (159): VOL 24, VEREENVOUDIGD 26, AFWEZIG 49, NVT 60.
- scripts/world (216 bestanden): VOL 1, VEREENVOUDIGD 11, AFWEZIG 51, NVT 153.

De AFWEZIG-regels van scripts/world zijn vooral audits van JS-tekencode (op naam/kop beoordeeld, ?). Niets is gebouwd of gestart; effecten in beeld zijn nog niet bekeken.

Data (x van y):
- game/*.json (20): VOL 7, VEREENVOUDIGD 5, AFWEZIG 6, NVT 2.
- game/data (20 bestanden): 2 volledig toegepast (gevelkleuren_landmarks, parkeren_groningen), 1 deels via de tegels (stadsmeubilair), 1 bouwinvoer, 16 niet.
- Wereldkaartpunten: points.json 11.811 punten; gebieden 980/980; safehouses 325; percelen 14 + erven 5.
- Sluizen 62/62; jachthavens 8/8; wegwijzers 9.639/9.639; prestaties 269/269; radiotracks 64/64.
- Stemmen: banken lines/radio/atc/jobs/sms/hints geladen (14.447 manifestregels); banter 408, dayroutine 113, story 104, loopbaan 24 = 649 regels niet, plus 47 bestanden tammo/anita.
- Water: 0 van 3.868 vaarnet-reparaties; bruggen: 0 van 12 profielfixes.
- Echte-datalagen niet: 14.338 borden, 123.184 meubels, 1.161 buurtprofielen, 2.965 haltes / 16.384 ritten, 1.443 openingstijden, 5.000 top-panden, 646 straatbeeldkleuren, 77 MSI + 33 DRIP.

## Grootste verliezen
1. Water: vaarnet_fixes niet toegepast (3.560 gaten, 197 doorvaarten, 89 zeevlakken, 16 dammen, 3 sluisgaten, 3 verbindingen): varen, zee en bruggen kloppen niet.
2. Mapillary: 14.338 verkeersborden en 123.184 stuks straatmeubilair weg (terwijl de credits Mapillary noemen).
3. Landschap-3D: 2.941 waterplekken, 945 streekplekken, 707 landmarkkits, 493 voetbalvelden zijn alleen kaartpunt; 459 turbines, 1.089 masten en 1.064 kabels ontbreken.
4. Echte dienstregeling: 2.965 haltes, 208 lijnen, 16.384 ritten.
5. Bezit: 19.168 panden en 13.778 percelen te koop ontbreken (port: 14 percelen, 5 erven).
6. Stemmen: 649 regels in 4 banken plus Tammo/Anita-reacties; circa 200 van 375 geluidssleutels nooit aangeroepen (heuristiek).
7. Levende stad uit data: buurtprofielen 1.161, drukte per uur, openingstijden 1.443, fauna-raster, Lden-geluidskaart.
8. Gebouwherkenning: top5000 (5.000 panden), 646 straatbeeldkleuren, 49 buurtmaterialen.
9. Platforms en beheer: dedicated server, Android, web, release/installers, iconen, gde://-uitnodiging.
10. Verkeer/parkeren/sport: parkeren_osm en bgt, 77 MSI + 33 DRIP, sportplekken (18 circuits, 9 golfbanen met holes), 12 brugfixes.

Let op (geen verlies nu, wel afhankelijkheid): de port heeft geen eigen wereldbouwer. bake.sh leunt op desktop/build.mjs, scripts/world, game/js (hero_export, scenery_export, places/export) en desktop/vendor-cache. Verdwijnt de JS, dan verdwijnen al die regels.

## Herstelpakketten
| # | pakket | JS-bronnen / data | doelmap godot | omvang |
|---|---|---|---|---|
| P1 | Waterreparaties, zee, brugfixes | vaarnet.js patchRows, seatiles.js, bridgefixes.js | tools/Gde.Baker + src/Gde.Simulation/Terrain | M |
| P2 | Landschap-3D (water-, streek-, landmarkplekken, velden, turbines/masten) | waterplekken*.js, streekplekken*.js, landmarkkit.js, soccerfield*.js, farprops.js | tools/Gde.Baker (export.mjs naast scenery_export) | L |
| P3 | Borden, meubilair, MSI | mapillarysigns.js, roadsigns/msi.js | tools/Gde.Baker + Gde.Game/Street | L |
| P4 | Stemmen en sfx aansluiten | linevoice.js, storytext.js, audio.js, sfx/ | src/Gde.Game/Audio | M |
| P5 | Dienstregeling en vertrekborden | echtedienst.js, stationborden.js | Gde.Simulation/Transit | M |
| P6 | Bezit uit de wereld | parcelindex.js, bezitkoop.js | Gde.Simulation/Economy + GameSession.Registry | M |
| P7 | Levende stad (buurtmix, drukte, openingstijden, fauna, Lden) | buurtmix.js, leeftijdverdeling.js, drukte.js, openinghours.js, faunagrid.js, sfx/omgevingsgeluid.js | Gde.Simulation (Traffic, Places, Countryside) | L |
| P8 | Gevelherkenning | top5000.js, streetviewfacade.js, facadecolour.js | tools/Gde.Baker/Style.cs | M |
| P9 | Parkeren en sport | parkeerdata.js, sportplekken.js | Economy/Parking, Activities | M |
| P10 | Uiterlijk schil (laadbeelden, iconen, fonts, fotomap) | game/img, desktop/resources | Gde.Game/Ui, export_presets | S |
| P11 | Release en platforms (installers, Android, gde://, dedicated server, eigen wereldstap) | desktop/release.sh, build.mjs, deeplink.cjs, server/, android/ | godot/scripts, Gde.Net | L |
| P12 | Ontbrekende scenes en render-audits | script.json, scripts/world/*audit | tools/story, godot/tests | M |
