# Verliesanalyse world_2

Statisch onderzocht (lezen/grep, teksttellingen met script); niets gebouwd of gestart. `?` = vooral op naam/kop of niet volledig nagegaan. x/y teksten = letterlijke Nederlandse strings uit de JS teruggevonden in godot (herformuleringen tellen niet mee).

## 1. Modules

module | oordeel | godot-tegenhanger | wat ontbreekt
---|---|---|---
herkenningspunten.js | VOL | data-src/activities/collections.json | 574/574 herkenningspunten (445/446 teksten)
highbeam.js | VOL | Vehicles ToggleHighBeam, Main.Moves, CockpitView | grootlicht op toets en wiel
hitchlog.js | AFWEZIG? | FrameStats/ErrorLog | lokale haperingenlog (>=250 ms met plek/geheugen) niet teruggevonden; dev-nut
hitchprobe.js | NVT | FrameProbe.cs | dev-meetgereedschap, eigen Godot-probe
hlodblocks.js | NVT | TileStreamer far/horizon | render-techniek, vervangen door gebakken ringen
hogeplekken.js | AFWEZIG | - | detector voor terpen/dijken/duinen als uitkijkplek ontbreekt (alleen 6 vaste uitkijkpunten)
holdingreport.js | AFWEZIG | - | dagrapport-melding Bezit ontbreekt (geld verandert stil)
holdingsmodel.js | AFWEZIG | BusinessPages/ForSalePages | beheerscherm: sorteren, filteren streek/soort/niveau, 6 aandachtspunten, bulkacties
holdlatch.js | VOL | Input/InputOptions LatchRun/Aim/Sneak | 
holds.js | NVT | - | JS-interne vlaggenhouders
hoofdmenu.js | VOL? | Ui/TitleScreen.cs | Doorgaan/Nieuw/Opgeslagen/Samen/Instellingen/Afsluiten; ondertekst van held niet vergeleken
horizon3d.js | VEREENVOUDIGD? | TileStreamer horizon | vervangen door horizonring tot 30 km
horizonplan.js | VEREENVOUDIGD? | Gde.Baker/Horizon.cs | idem, gebakken blokken
hornreact.js | VEREENVOUDIGD | PedestrianSystem.Reactions | voetgangers wel; verkeer dat ruimte maakt/terugtoetert en vuistschudden niet gevonden
housing.js | VEREENVOUDIGD | PremisesSystem (type woning), ForSale | woningtelling/verhuur uit pandindex niet overgenomen
htmlescape.js | NVT | - | HTML-hulp
hunger.js | VOL? | CombatMath/CombatSystem, rules.json hunger (6) | 
hungerlive.js | VEREENVOUDIGD? | CombatSystem, CombatView walkFactor | tip per hongerperiode en Ontspannen-uitzondering niet nagegaan
idleclips.js | VEREENVOUDIGD? | CharacterRenderer/Extras | losse wachtclips (animatie-agent)
idledraw3d.js | NVT | - | three.js-poolrender
impactbalance.js | VEREENVOUDIGD | Vehicles/Collision.cs | voertuig- en muurschade ok; schade door props/boom/breekbaar en landing niet in deze tabel
impactclasses.js | AFWEZIG | - | botsklassen per propsoort (breekbare rekwisieten bestaan niet in de port)
indicators.js | VEREENVOUDIGD | ToggleHazards | alarmlichten wel; richtingaanwijzers links/rechts met auto-uit ontbreken (0 van 2 acties)
instapketen.js | AFWEZIG | VehicleSystem (direct instappen) | keten naderen-deur open-instappen-zitten-deur dicht (voertuig/animatie-agent)
instrumenten.js | VOL? | Craft/Instruments.cs, CraftHud.cs | 
invariants.js | NVT | tests SoakRig (deels) | dev-QA-regels, geen spelersgedrag
invariantslive.js | NVT | - | dev-checker
invariantswatch.js | NVT | - | dev/QA
jnvraag.js | VOL? | Multiplayer/VotePanel | één vraag per druk niet uitputtend nagegaan
jsoncache.js | NVT | - | webfetch-cache
kadebootplan.js | AFWEZIG | - | vrije dienstboot per jachthaven
kadedienst.js | AFWEZIG | - | kadedienst langs 3 kades (starten in rondvaartboot, loon); 0 treffers
kapotrichting.js | AFWEZIG | - | richting van kapotte props bij gasten (geen breekbare props)
keiroute.js | VOL? | tools/story/convert.mjs | route+checkpoints geladen door converter
kennissen.js | AFWEZIG | - | kennissen met standen: 0/20 teksten, vaste bewoners onthouden je niet
kenteken.js | AFWEZIG | - | 16 verzonnen kentekens
kenteken3d.js | AFWEZIG | - | kentekenplaten op auto's
keuzewerk.js | VEREENVOUDIGD | data-src/sidejobs/questions.json, DeskRun | alle 238 casusteksten; ontbreken blurb 0/10, tagline 0/10, intro 0/20, say 0/30, verdicts 0/30
kiekdoarregels.js | VEREENVOUDIGD | Phone/PhoneSystem CrimeCommitted | 11 gebeurtenissoorten x 3 koppen (33, 0 letterlijk) -> 5 vaste regels; geen volgorde/cooldowns
kielzogveld.js | AFWEZIG | - | wateroppervlak tilt niet op achter boten (drijfkracht op kielzog)
knal.js | AFWEZIG | - | dieren vluchten niet voor een schot
knockfx3d.js | AFWEZIG? | CombatEffects | stofwolk en komische sterren bij omgooien niet gevonden
koppelen.js | VOL? | VehicleSystem Couple, wheel.trailer, StreetSystem | 
krantenrules.js | VEREENVOUDIGD | SideJobs/PaperRun.cs | worp/brievenbus ok; kranten- en foldertitels, opdrachtgevers, bus/mat/mis-regels 0/37
krantenstatus.js | VEREENVOUDIGD? | SideJobsView | eigen HUD-strook met stappen vervangen
kunst/artbooklet.js | VEREENVOUDIGD? | Progress/CollectionPages | set kunstwerken; boekje-blok niet vergeleken
kunst/artwalk.js | VOL | Activities/Discovery (kunstwerken radius 22) | 
kunst/artworks.js | VOL | collections.json 100 items, hero_export | 100/100
kunst/kunst3d.js | VOL? | Baker Heroes (art) | 3 LOD-niveaus -> near/far
kunst/kunstdata.js | VOL? | hero_export/collections | 
kunst/kunstmodels.js | VOL | hero_export.mjs kunstGeometrie | gebakken
kunst/kunstplan.js | VOL? | hero_export.mjs | plaatsing bij bakken; draairichting niet nagekeken
lading.js | VOL | Vehicles/Cargo.cs | 
lading3d.js | VOL? | VehicleModels/TrailerShapes.cs | voertuig-agent
landfeel.js | AFWEZIG? | CombatEffects/StreetView | stof en veren bij landen/wegrijden niet gevonden
landingchallenges.js | AFWEZIG | - | 0/6 landingsuitdagingen
landinggrade.js | AFWEZIG | FlightSchool (alleen lessen) | cijfer 1-10, landingskaart, 0/9 teksten
lanes.js | VOL? | Baker Roads.cs, TrafficMap | strookindeling; markering niet in beeld bekeken
lanetaper.js | AFWEZIG | - | schuine strooklijnen bij strookwissel
latehooks.js | NVT | - | importcycli
launchchoice.js | VEREENVOUDIGD | TitleScreen (knop Samen spelen) | aparte startkeuze Alleen/Samen en teksten weg
launchcompile.js | NVT | Prejit.cs | shader-voorcompileren three.js
leakwatch.js | NVT | FrameStats | dev-tellers
leeftijd.js | VEREENVOUDIGD | PedestrianView AgeGroup | 4 groepen; leeftijdsmaten niet nagegaan (personage-agent)
leeftijdkleding.js | AFWEZIG? | - | kledingadvies per leeftijd (personage-agent)
leeftijdverdeling.js | VEREENVOUDIGD | PedestrianSystem.PickAge | alleen uur; buurtprofiel (CBS), weekdag en soort plek ontbreken
legacysave.js | AFWEZIG | JsImporter | kaart 'Nieuw verhaal' bij oude save ontbreekt
lichtreactie.js | AFWEZIG | - | verkeer/voetgangers reageren op richtingaanwijzer (blinker bestaat niet)
lifecycle.js | NVT | - | architectuur 'alles terug in rust'
liftpaneel.js | AFWEZIG? | InteriorController | verdiepingskeuzelijst in flatlift niet gevonden
liftportaal3d.js | AFWEZIG? | InteriorView | bewegende liftdeuren/verdiepingsdisplay niet gevonden
lijstbezig.js | AFWEZIG | PublicList ListedSession | 'Bezig met'-woord in openbare lijst en instelling ontbreken
linevoice.js | VOL? | Audio/ClipLibrary bank 'lines' | 
linkpoll.js | NVT | - | WebGL
litpanes.js | VEREENVOUDIGD? | building.gdshader | nachtramen-patroon niet vergeleken
livingworld.js | AFWEZIG | - | herkenning na missies, radionieuws en buurtkrantje over je daden
loaderror.js | VOL? | LoadingScreen (ui.load.failed/no_world/stalled) | 
loadgate.js | VOL? | LoadingScreen | doorlopende balk, automatisch door
loadlogic.js | VEREENVOUDIGD | LoadingScreen.cs (76 r.) | laadvarianten per sprong, tips, BOOT_STEPS 8 / LOAD_STEPS 4 ontbreken
loadrollback.js | VEREENVOUDIGD? | SaveStore (.bak) | terugdraaien bij half toegepaste lading niet gevonden
loadscene.js | AFWEZIG | - | goedgekeurde renders per plek/missie achter laadscherm
loadscreen.css | NVT | UiTheme | DOM-CSS
loadscreen.js | VEREENVOUDIGD | Ui/LoadingScreen.cs | Ken-Burns-beeld, 'Je gaat verder in'-kaart, logo, tips
loadwait.js | AFWEZIG? | Progress/Notices | uitstel van ontdekkingsmeldingen tot na laadscherm niet gevonden
localmap.js | AFWEZIG | Map/Minimap | lokale minimap bij voetbal/padel/kart
localmapdraw.js | AFWEZIG | - | idem
localmapvelden.js | AFWEZIG | - | 3 veldkaarten
locks.js | VOL | Transit/LockSystem, GameSession.Boats | aangesloten
lod3d.js | NVT | Godot LOD/TileStreamer | three.js-LOD
lodkit3d.js | NVT | - | three.js
lodlevels.js | NVT | - | render
lodpace.js | NVT | QualityLevel | render
lodregistry.js | NVT | - | eis '2-3 LOD per model' niet als register overgenomen
lodsimplify.js | NVT | - | render
lodstable.js | NVT | TileStreamer | render
loket3d.js | VEREENVOUDIGD | CutsceneView Shapes.Room, set 'loket' | wachtkamer is kale doos; balie, nummers, inrichting weg
lokgeluid.js | AFWEZIG | - | vondsten tinkelen niet en eigen pakklank
lookseed.js | NVT | - | three-geometriecache
loonstapel.js | VOL | JobSystem StackMax | 
losbudget.js | NVT | - | perf
lowhealth.js | VEREENVOUDIGD | CombatView/HudModel | rode rand, ontkleuren, hartslagbeeld/-geluid ontbreken; trager lopen wel
lowhealthrules.js | VEREENVOUDIGD | combat rules lowHealth/Slowest | alleen loopfactor; randregels niet
lrucache.js | NVT | - | hulp
luchtverkeer.js | AFWEZIG | AtcSystem (andere teksten) | torenbord-parodie 0/12
machines.js | VEREENVOUDIGD | FarmSystem/FarmDriveSystem, farm.json | 3 machines (ploeg, zaaimachine, rooier) t.o.v. 11 in catalogus (10 koopbaar); diesel, slijtage, onderhoud, loonwerker weg
machineshare.js | AFWEZIG | - | uitlenen/weggeven machines, meerijden aanvragen
machinist.js | AFWEZIG | - | hele minigame 'zelf trein rijden' ontbreekt; economy.nl.json verwijst er nog naar (druk G)
machinistrules.js | AFWEZIG | - | dienstregeling, snelheidsborden, stopscore, medailles, 9 conducteurkeuzes; 0/40 teksten
main.js | NVT | Main*.cs/GameSession | bootstrap/lus, per systeem beoordeeld
marinas.js | VOL | Gde.Baker scenery_export | 
marinas3d.js | VOL? | Baker SceneryMeshes.Jetties/Boat | 
marktgebouwen.js | VOL? | hero_export.mjs | gebouwen-agent
medalrules.js | VEREENVOUDIGD | activities.json Medals/Payout | drempels wel; uniforme uitleg wat een medaille oplevert 0/13
meerijden.js | VEREENVOUDIGD | Transit/RideCard | 4 s lijnplaatje i.p.v. reisscène met shots en gesprek
meerijhost.js | VOL? | VehicleSystem seats (vehicle_seat) | 
meeuwzwerm.js | AFWEZIG | BirdView (alleen watermeeuwen) | zwerm boven ploeg
meeuwzwerm3d.js | AFWEZIG | - | idem
memwatch.js | NVT | FrameStats | dev
menigtopkijken.js | AFWEZIG | - | publiek kijkt niet op bij knal
meshlod.js | NVT | - | three.js
metgezelregels.js | VEREENVOUDIGD? | Pedestrians companion/StoryCast | aanrijregel voor metgezel niet nagegaan
microinteractions.js | NVT | UiTheme | DOM-animatie
modelquality.js | NVT | - | audit-getallen
models/qcars.js | VEREENVOUDIGD? | VehicleModels | voertuig-agent: Quaternius-carrosserieën niet gebruikt
monoaudio.js | AFWEZIG | - | mono-geluid (toegankelijkheid)
monumentdecor.js | VOL | scenery_export + SceneryMeshes.Decorate | linde/lantaarn/bank/kanon/kogels/ton/vaandel
monumentdecor3d.js | VEREENVOUDIGD? | SceneryMeshes | historische figuranten en brandende lantaarns niet gevonden
monumentkits3d.js | VOL? | SceneryMeshes | 
motion.js | NVT | Ui | CSS-motiontokens
motomodels.js | VOL? | vehicles.json (5 motoren) | voertuig-agent
movablebridges.js | VOL | Transit/BridgeSystem | constanten gelijk
movablebridges3d.js | VOL? | Transit/BridgeMeshes | brugtypes niet in beeld bekeken
muggingrules.js | VOL? | Police/MuggingRules | getallen gelijk; 11/21 teksten letterlijk
muggings.js | VOL? | Police/MuggingSystem | 
muisbinds.js | VEREENVOUDIGD | Input/Bindings, RebindScreen | muis herbindbaar; preset 'Alleen toetsenbord' weg
multidraw3d.js | NVT | - | render
narration.js | VEREENVOUDIGD | Ui/Narrator (TTS) | wachtrij met minimale tussenpoos niet nagegaan
narrative.js | VEREENVOUDIGD | StreetSceneSystem mayStart, Cutscene/Notices | centrale planner deels
navgraph.js | VOL | Gde.World/NavGraph | 
navpijl.js | VEREENVOUDIGD | Minimap InFrame(objective/waypoint) | doelpijl-vormen/iconen en meerdere doelen weg
navtarget.js | VEREENVOUDIGD | Minimap/MapState Objective+Waypoint | typen, prioriteiten, kleurrollen grotendeels weg
nieuwslink.js | AFWEZIG | - | nieuws na beroving, achtervolging, brug, kermis
nieuwsticker.js | AFWEZIG | RadioTalk.Headline (vast nieuws) | reactieve ticker: 5 lezers, 6 soorten, toon per regio
noticetiming.js | VOL | Ui/Logic/Notices | 
nutab.js | AFWEZIG | PauseMenu | 'Nu'-tab: beeld van huidige activiteit, gele knop, laatst gedaan, 4 tegels
occlusionraster.js | NVT | Godot occlusie | render
occupants.js | AFWEZIG? | VehicleFleet/TrafficLooks | passagiers/wachtenden in auto's (kans per type, budget) niet gevonden
ochtendkaart.js | AFWEZIG | - | ochtendkaart met 4 regels
offences.js | VEREENVOUDIGD | Police Speeding/SpeedCamera | alleen te hard; door rood en tegen verkeer in ontbreken (1 van 3)
office3d.js | VEREENVOUDIGD | CutsceneView set kantoor/serverkamer | kale doos i.p.v. kantoor en serverkamer
offstagerun.js | AFWEZIG? | StoryCast (scriptvoertuig) | tegenstander rijdt door buiten geladen tegels niet gevonden
omakeuken3d.js | VEREENVOUDIGD | CutsceneView set omakeuken | alleen 'keuken' krijgt tafel; omakeuken is kale kamer
ommelandfun.js | AFWEZIG | - | interactie dorpsuitjes/wereldeindes
ommelandlandmarks.js | AFWEZIG? | Baker | landmarkkits buiten de stad (kerken, molens, wierdes) niet gevonden (gebouwen-agent)
ommelandlines.js | AFWEZIG | - | dorpen 20/90, wereldeindes 6/51, quiz 0/13 (treffers komen uit andere teksten)
ommelandmap.js | AFWEZIG | - | kaartlaag uitjes
ommelandpaspoort.js | AFWEZIG | - | paspoort per dorp (uitje, eierbal, vondst, evenement, 80%-hint)
ommelandplace.js | AFWEZIG | - | plaatsing van de extra's
ommelandprops3d.js | AFWEZIG | - | decor van de extra's
ommelandtalk.js | AFWEZIG | - | ingesproken ballonnen van de extra's
omverrijden.js | AFWEZIG | - | geld voor omver rijden (limiet per 10 min)
omverrules.js | AFWEZIG | - | puntenregels omver rijden
onboarding.js | VEREENVOUDIGD | Ui/Logic/Lessons | 8 lessen; 'tedoen' en 'eerstedag' ontbreken (4 van 6 ids)
onboardinglogic.js | VEREENVOUDIGD | Lessons.cs | afhankelijkheden deels
onderdelen.js | AFWEZIG | - | 5 onderdelen en unieke Knutselwagen
onderdelenlive.js | AFWEZIG | - | idem, live
onehandpresets.js | AFWEZIG | - | 2 eenhandsindelingen
onlineconsent.css | NVT | UiTheme | DOM-CSS
onlineconsent.js | VEREENVOUDIGD | Multiplayer/Pages consent | geven/intrekken wel; naamvraag-teksten en controle 4/34
onscreenkeyboard.js | VEREENVOUDIGD | Touch/ScreenKeyboard (76 r.) | veldtypes, suggesties, controle per veld
openair.js | AFWEZIG | - | binnen/buiten per plek en niveau (binnenhoven Groninger Museum)
openingfilm.js | VEREENVOUDIGD? | data-src/cutscenes export | film geëxporteerd; 31/118 teksten (meest regie-aanwijzingen); cutscene-agent
openinghours.js | AFWEZIG | - | OSM-openingstijden en dichte-deurmelding
openingraam.js | AFWEZIG? | cutscene generiek | regie zolderraam/kiosk/telefoon niet gevonden
openingreal.js | AFWEZIG | - | echte openingstijden per pand
openingstart.js | VEREENVOUDIGD? | CutsceneDirector/Main.Story | startvoorwaarden niet vergeleken
opleggerplekken.js | VOL | Vehicles/TrailerYards | 
opslaglezen.js | NVT | SaveStore | localStorage-lezers
oskmodel.js | VEREENVOUDIGD | ScreenKeyboard | indelingen per veldtype en navigatie beperkt
oskview.js | VEREENVOUDIGD | ScreenKeyboard | kop, voorbeeld, suggesties, toetsregel
oudmigratie.js | VEREENVOUDIGD? | Saving/JsImporter | import van JS-saves; v1-migratie niet nagegaan
oudwoude.js | AFWEZIG | - | begraafplaats-set; h16-oudwoude.2 speelt bij de flat in Paddepoel
oudwoudescene.js | AFWEZIG | cutscenes h16-oudwoude (zonder decor) | plattegrond, plaatsen en camera's op de begraafplaats
padcombo.js | AFWEZIG | - | LT+A herhaal, LT+Y voertuigwissel
paddepoel3d.js | AFWEZIG? | Heroes? | winkelcentrum Paddepoel (gebouwen-agent); niet in baker-imports
padlogic.js | VOL? | Input/GameInput | deadzone/menunavigatie via Godot
padmapnav.js | VOL? | MapScreen (focusbalk) | 
padscreens.js | NVT | - | testgraaf
padtest.js | AFWEZIG | - | 'Controller testen'-scherm
pandopdracht.js | AFWEZIG? | StoryData (kinds zonder 'pand') | missiestap in een pand (ca. 4 klussen in thuiskeuze/woonthuis)
pandwacht.js | AFWEZIG | - | waakhond 'te voet vast in pand'
paneuv.js | NVT | - | shadercodering
pannenkoek.js | VEREENVOUDIGD | PancakeRun, ActivitySpots | regels ok; bediening/scène/teksten 1/19, geen boot
pannenkoekenschip.js | AFWEZIG | - | model van het restaurantschip
pannenkoekrules.js | VOL | Activities/Rules/PancakeRun | getallen gelijk
papi.js | AFWEZIG | - | PAPI-lampen
parcelambience.js | VEREENVOUDIGD | Countryside/Fields, CountrysideView | gewas en boer op percelen; kavelstroken, rollen, fauna 10 weg
parcelambience3d.js | VEREENVOUDIGD | CountrysideView crops | bermstroken, instanced gewasvormen deels
parcelambiencelive.js | VEREENVOUDIGD? | CountrysideView | eigen percelen/randen-regels niet nagegaan
parcelcare.js | AFWEZIG | - | stortbuiverzekering, mieren/wespen bestrijden
parcelfarm.js | VOL? | Countryside/Fields (rowPose) | 
parcelfield.js | VEREENVOUDIGD | CountrysideSystem.Herds restFraction | sloten, hekken, drinkbakken, schuilhutten, palen, silo's, schuren, windpompen, geiten weg
parcelfield3d.js | AFWEZIG | - | tekenlaag veld- en dierendecor
parcelindex.js | VOL? | PropertySystem/GameSession.Registry | 
parceloutline.js | AFWEZIG | - | randen van eigen percelen op minikaart/kaart
parked3d.js | VEREENVOUDIGD? | VehicleFleet/ParkingBays | render vervangen
parkedcars.js | VOL? | Vehicles/ParkingBays, StreetSystem | vaste plekken; voertuig-agent
parkedfade.js | NVT | - | render
parkedprebuild.js | NVT | - | perf
parkedsyncguard.js | NVT | - | perf
parkplekken.js | AFWEZIG? | Baker Furniture (alleen OSM-bankjes) | ringen banken/bakken in bekende parken
partnership.js | AFWEZIG | - | maatschap: gedeeld boerenbedrijf (rollen, verdeling)
passagecheck.js | NVT | - | audit
passages.js | VOL? | Terrain/TerrainTile passages | doorgangen in botsing
passanthulp.js | VEREENVOUDIGD | PedestrianSystem.Greeting (overeind helpen) | omverduwen, dagplafond, bedanktekst beperkt
passanthulplive.js | VEREENVOUDIGD | idem | idem
pathbudget.js | NVT | - | perf
pathgraphbuild.js | NVT | NavStreaming | perf
pathlane.js | VEREENVOUDIGD? | RoutePath | rechts houden van 3D-route niet nagegaan
pathribbonwatch.js | NVT | - | waakhond three-mesh
penalty.js | VEREENVOUDIGD | PenaltyRun, ActivitiesView | regels ok; teksten 1/12
penaltyrules.js | VOL | Activities/Rules/PenaltyRun | 5 schoten, kracht 0.78, medailles 2/3/5
penaltystatus.js | VEREENVOUDIGD? | ActivityPanel | stappenstrook vervangen
perceelmap.js | VEREENVOUDIGD | Markers MarkerCategory.Land | geen koop/huur/eigen-kleuren en aanklikken als doel niet gevonden
percelen.js | VEREENVOUDIGD | data-src/places/land.json, PropertySystem, FarmSystem | 14 percelen en 5 erven ok; machinecatalogus 3/11, bodemnamen/opslagregels deels
perrons.js | VEREENVOUDIGD | TransitScene.Platforms | alleen beeld; geen loopbare vloer op perronhoogte
perrons3d.js | VEREENVOUDIGD | TransitScene.Platforms | trappen, leuningen, gemetselde zijkant weg
petfollow.js | VOL? | CountrysideSystem.Pets | 
pets.js | VOL? | CountrysideSystem.Pets, PetPages | 
pg_bruggenrace.js | AFWEZIG | - | Elf Bruggenrace (alleen prestatienaam)
pg_fierljep.js | VEREENVOUDIGD | SideLineRuns FierljepRun | 3 sprongen ok; 6 kanalen/teksten 2/22
pg_fierljep_stappen.js | AFWEZIG? | - | stappenstrook
pg_foodtruck.js | AFWEZIG | - | Fjord-foodtruck (2/36, alleen generiek)
pg_koe.js | VEREENVOUDIGD | HerdRun | alleen koe terugdrijven; verhaalfases (Durk en Douwe) en 25 teksten weg
pg_lines.js | VEREENVOUDIGD | story/progress teksten | Jelle 36/37, intro's 5/12, Fjord-bubbels weg
pg_skutsje.js | VEREENVOUDIGD | activiteit 'skutsje' (regatta-regels) | sprint Oosterhaven-Hoge der A met brug wordt 4-boeienregatta; 1/14
pg_skutsje_brug.js | AFWEZIG | - | brugstrook in de sprint
pghost.js | NVT | - | modulekoppeling
phosphordata.js | VEREENVOUDIGD | Map/MapIcons, Input/Glyphs | Phosphor-set niet overgenomen (eigen tekeningen)
picnicpeople.js | VEREENVOUDIGD | Vignettes picnic | vaste plekken in Noorderplantsoen niet
pinmap.js | AFWEZIG | - | provinciekaartje met pins als keuze
pionnen3d.js | AFWEZIG? | - | aantikbare pionnen A7-afzetting
pixelart3d.js | NVT | MeshBuilder | three-materialen
placelines.js | VEREENVOUDIGD | PlaceLabels/Hud | 5/19 regels
placementurgency.js | NVT | TileStreamer | perf
placenear.js | VEREENVOUDIGD? | TerrainWorld | plaatsing vóór tegels niet nagegaan
placesigns.js | VOL | scenery_export + Map/Signposts | 
plakjes.js | VEREENVOUDIGD? | story.nl.json | bord zelf niet getoond (ook in JS niet meer); data 2/18
platformnaam.js | AFWEZIG? | ErrorLog | platformregel in foutrapport
play.css | NVT | UiTheme | DOM-CSS
player.js | VEREENVOUDIGD | Main.Player, Player/Stance | lopen/rennen/springen/bukken; zwemmen, klimmen/vaulten, op daken/randen, valschade ontbreken
playerapi.js | NVT | - | spelbot
playergate.js | VEREENVOUDIGD | ActivitySystem 'busy', SideJobHost | één centraal slot niet; deels per systeem
playerreach.js | NVT | - | props per speler lokaal
players.js | NVT | Core players | leeshulp
playerstatus.js | VEREENVOUDIGD | Multiplayer/Lobby | statuswoorden/foutmeldingen 11/64
plekkleding.js | VOL | wardrobe extract (7/7) | 
poisections.js | VEREENVOUDIGD? | PlaceCatalog/Markers | plaatsen als tegelrijen niet als menu
polsstok.js | AFWEZIG | - | vrije oversteek met polsstok
polygon.js | VOL | Gde.World/Polygons | 
popinrules.js | NVT | TileStreamer | render
popstagger.js | NVT | - | perf
portalcull.js | NVT | - | render
portalcut3d.js | AFWEZIG | - | zichtbare poorten/tunnels in gevels bij doorgangen
positieid.js | NVT | Sites | eigen ids
praatterug.js | VEREENVOUDIGD | GreetCommand | groeten wel; 'Sorry, hier' tegen bellende getuige weg; 3/17
praatteruglive.js | VEREENVOUDIGD | PedestrianSystem.Greeting | idem
practice.js | VOL? | Ui/Logic/Hints Practice | 
practicekit.js | VOL | Hints.cs Practice | 7 stappen
prestige.js | AFWEZIG | - | eindbord 'Grunn is van jou'
profileoverlay.js | NVT | - | dev-overlay
programwarm.js | NVT | - | WebGL
programwatch.js | NVT | - | WebGL
promptclear.js | AFWEZIG | - | labels wijken voor HUD (geen wereldlabels)
promptplace.js | AFWEZIG | - | plaatsing wereldlabels
prompts.css | NVT | - | DOM-CSS
prompts.js | VEREENVOUDIGD | Main.Hud Prompts(), Main.Actions | 1-2 HUD-regels; wereldlabels bij ~20 bronnen en geleerde-hint-uitdoven ontbreken
prompttick.js | NVT | - | perf
provinceanimals.js | VOL? | CountrysideSystem.Wild | 
provincekits.js | AFWEZIG? | hero_export (alleen sites) | 764 r. detailkits kerken/molens/bastions niet in baker (gebouwen-agent)
provincemap.js | VOL? | Map/ProvinceData, ProvinceImages | 
provinceworld.js | VOL? | Terrain/TileStreamer | gebakken provincie
pubstatic.js | NVT | - | perf
purchaseundo.js | AFWEZIG | - | aankoop terugdraaien in werkplaats/spuitcabine (ClothesShop-undo is iets anders, niet nagegaan)
pursuerpace.js | AFWEZIG? | StoryCast | rubber-band van achtervolger (M10, M22) niet gevonden
puttinglogic.js | VOL? | GolfRuns/GolfPhysics, courses.json | 6 holes
pvparena.js | AFWEZIG | alleen muziek 'pvp' en PvP-schade | zone-shooter: 2 teams, 3 zones, beloning; 0/27 teksten
qte.js | AFWEZIG | - | instelling Normaal/Makkelijk/Overslaan
quaywalls.js | VEREENVOUDIGD | Baker Ground.Banks (quay) | kademuur wel; meerpalen/trappen/zitplekken/sloten-aankleding niet
quickconsume.js | VEREENVOUDIGD | BagPages EatCommand | snel eten/EHBO via radiaal tijdens spel ontbreekt (alleen via tas)
rakelings.js | VEREENVOUDIGD? | RoadRageSystem NearMiss | sprongbonus niet gevonden
rampartsynth.js | AFWEZIG | - | wal op volle hoogte rond Bourtange
randaudit.js | NVT | - | audit
rankmoments.js | VOL? | CareerMomentSystem, moments.json | 32 debuutmomenten + ranks
rankmomentsrun.js | VOL? | Game/Story en Economy CareerFilms | 
rdnew.js | VOL | Saving/LegacyFrame, tools | 
readysensors.js | NVT | TileStreamer | perf
realsetrun.js | AFWEZIG | - | scènes in echte panden
realsets.js | AFWEZIG | CutsceneView losse kamer | echte-wereld-sets (27 teksten/anker-regels)
rebuildgate.js | NVT | - | perf
recapstate.js | AFWEZIG | - | 'Waar waren we?'-kaart
recentplay.js | AFWEZIG | - | 'Laatst gespeeld'
recordsbord.js | AFWEZIG | - | records van medespelers en sprongrecords
regatta.js | VEREENVOUDIGD | RegattaRun/RegattaArena, RegattaStage | teksten 1/19 (zeilboot-eis, meldingen)
regattabaan.js | VOL? | RegattaArena.Course | 4 tonnen
regattabots.js | VOL? | RegattaArena | 3 bots
regattaplas.js | VEREENVOUDIGD | ActivitySpots 'regatta' op Hoornse Plas | 5 tonnen/vijfhoek en 4 tegenstanders -> 4 boeien, 3 bots; één i.p.v. twee regatta's
regelkaart.js | AFWEZIG | - | regelkaart per missiestap
regelwidget.css | NVT | - | DOM-CSS
regelwidget.js | AFWEZIG | HUD-tekst | icoon+meter+animatie-widgets per regel
regioleven.js | VEREENVOUDIGD | SpecialDays (10 rv-events), StreetScene | events 10/10; ontmoetingen 0/25, vondsten 0/32
regiolevenrt.js | AFWEZIG | - | toevalsontmoetingen en vinden
regiondata.js | NVT | ProvinceData | terugval-omtrek
regions.js | VEREENVOUDIGD? | CountrysideData regions, ProvinceData | streeknaam Friesland/Drenthe/Duitsland/zeeën op HUD/kaart niet gevonden
reisbeats.js | VEREENVOUDIGD | TravelOptions | 21 beats met eigen afstanden/gesprekscène niet als tabel
reishandeling.js | AFWEZIG | - | 21 aankomsthandelingen, 0/40 teksten
reiskaart.js | AFWEZIG? | TransportHub | reisopties met ETA op kaartbestemming deels in telefoon; kaartlaag niet gevonden
reiskeuze.js | VEREENVOUDIGD | TravelOptions, GameSession.Transport | meerijden/zelf/overslaan vereenvoudigd
reisrit.js | AFWEZIG | RideCard | overslaanbare rit met gesprek
reisrit3d.js | AFWEZIG | RideCard (lijnplaatje) | echte rit in taxi/trein door de wereld
reistijd.js | VOL? | Transit/TravelOptions | 
reisview.js | VEREENVOUDIGD | TransportHub/RideCard | briefing- en HUD-regels 4/9
reklametaxi.js | AFWEZIG | - | reclametaxi: 17 reclames, deuntje, megafoon
reklametaxi3d.js | AFWEZIG | - | dakbord en lichtkrant
remlicht.js | AFWEZIG | - | remlichten gaan niet aan
reparatieprijs.js | VOL? | GarageSystem RepairCost | 
reportlink.js | AFWEZIG | - | melden via GitHub-link
reputation.js | VEREENVOUDIGD | Business/ReputationSystem | korting/loon/politie wel; 20 van 24 reacties (staren, winkeliers, publiek, Jelle) weg
reputationlive.js | VEREENVOUDIGD | ReputationSystem | voorbijgangersgevolgen deels
respawn.js | VEREENVOUDIGD | CombatSurroundings.Hospital, CombatView, ArrestScreen | ziekenhuisrekening; ritten met traumaheli/ambulance/politieauto, bureau, partner en auto klaar weg
reuzenrad.js | VEREENVOUDIGD | WheelRun, ActivitySpots | rit van 2 rondes; avondopening en 19 teksten weg, geen rad-model gevonden
reuzenradrules.js | VEREENVOUDIGD | WheelRun | omega 0.12 gelijk; gondels/instappen niet
reuzenradstatus.js | VEREENVOUDIGD? | ActivityPanel | meter vervangen
ridepath.js | AFWEZIG | - | taxipad zonder door gebouwen
rideprops.js | AFWEZIG | - | geparkeerde straatfietsen/scooters meenemen
ridespots.js | VOL? | sidejobs/jobs.json ride-stages | 
ringbaan.js | VOL? | courses.json ringrace, RouteRuns | 
ringcheck.js | NVT | - | audit
ringrace.js | VEREENVOUDIGD? | RouteRuns, RaceStage | solo/wedstrijd; 4 tegenstanders niet geteld, teksten 0/16 letterlijk
ringroute.js | VOL | courses.json routes.ringrace | 
ritcabine.js | AFWEZIG | - | taxicabine Gele Gans en treinraam
ritcabine3d.js | AFWEZIG | - | idem
ritpad.js | AFWEZIG | - | echte rit met tijdsprong
ritwarm.js | NVT | - | perf
rival.js | AFWEZIG | - | concurrent Us Mem Snacks: standplaatsen, overnames, 50 teksten (2 namen)
rng.js | VOL | DeterministicRandom | 
roeicoach.js | AFWEZIG | - | coach op fiets langs roeiacht
romancepace.js | AFWEZIG | - | 18 romantiekmomenten met vroegste stap (1/18 id)
roodgevolg.js | AFWEZIG | - | door rood: remmen, toeteren, naroepen
roomclock.js | AFWEZIG? | - | sluittijd kamertje Martinitoren niet gevonden
rooms3d.js | VEREENVOUDIGD | Cutscenes/Shapes.Room | 3 ingerichte kamers -> kale doos
roomspec.js | VEREENVOUDIGD | Shapes.Room | meubels/figuurplekken/fit (10/25 ids toevallig)
runsummary.js | NVT | - | dev
ruralarea.js | VEREENVOUDIGD | CountrysideData mix/regions | gewasrotatie ja; Hondsrug/Waddenkust en veldobjectkansen deels
safehuisplek.js | VOL? | Places/SafehousePlacement | 
safehuizen.js | VEREENVOUDIGD | HomePages, PropertySystem, safehouses.json (325) | koop/korting/slapen/kast; 60 wek- en sfeerteksten weg, garage-bezorging niet aan de deur
safety.js | VEREENVOUDIGD | actie 'Missie stoppen' | 'Vastgelopen? Zet me vrij' en watchdogs (softlock-vangnetten) ontbreken
samenbeloning.js | AFWEZIG | - | beloningskaart na samen-activiteit
samenoverzicht.js | AFWEZIG | SocialPanel | 'wie speelt wat'
samenplan.js | AFWEZIG | - | wat samen wel kan / eigen-plankaart
samenposten.js | AFWEZIG | - | posten tegelijk verdelen (bolwerken Bourtange)
samensignaal.js | AFWEZIG | - | verbinding Goed/Matig/Slecht/Weg
samenspelen.css | NVT | UiTheme | DOM-CSS
samenspelers.js | VEREENVOUDIGD | Multiplayer/SocialPanel, Sections, Pages | tabs en acties deels; 4/31 teksten
scenariolevels.js | VEREENVOUDIGD? | Audio/Mix | gemeten LUFS-niveaus per track niet gevonden
scenariomusic.js | VOL? | Audio/Pure/Score | vaste tracks aanwezig; keuzeregels niet regel voor regel
scene/blobschaduw.js | VEREENVOUDIGD? | CharacterRig | blobschaduw (personage-agent)
scene/camraycast.js | AFWEZIG | Main.Player camera | camera botst alleen met terrein, niet met gebouwen
scene/raychunks.js | AFWEZIG | - | idem, camera-occlusie
scene/shoreitems.js | NVT | Baker Ground | render
scene/waterbatch.js | NVT | Baker water | render
scene3d.js | VEREENVOUDIGD | GameWorld/TileStreamer/Actors | renderer vervangen; spelgebonden onderdelen per eigen module
scene3d/airline3d.js | AFWEZIG | - | luchtlijn met chevrons bij vliegen
scene3d/boatbuoy3d.js | AFWEZIG? | VehicleFleet | dobberen op watergolf niet gevonden

## 2. Tellingen

Modules: 374. VOL 69, VEREENVOUDIGD 103, AFWEZIG 130, NVT 72 (waarvan 94 met `?`).

Data (port / JS):
- Herkenningspunten 574/574; kunstwerken 100/100; eierballen 30, uitkijkpunten 6, geheimen 8, wrakvondsten 3 in collections.json; safehouses 325; percelen 14/14, erven 5/5.
- Boerderijmachines 3/11. Regio-evenementen 10/10; ontmoetingen 0/25; streekvondsten 0/32.
- Keuzewerk: casusteksten 238/238; blurb 0/10, tagline 0/10, intro 0/20, say 0/30, verdicts 0/30.
- Ommeland-extra's: dorpsteksten 20/90, wereldeindes 6/51, quiz 0/13.
- Reishandelingen 0/40 teksten; machinist 0/40; krantenregels 0/37; kennissen 0/20; rival 2/50; PvP-arena 0/27; reputatiereacties 4/24.
- Kiekdoar 33 koppen (11 soorten) -> 5 regels; landingsuitdagingen 0/6; romantiekmomenten 1/18; postgame-intro's 5/12, Jelle-regels 36/37.
- Verkeersovertredingen 1/3; richtingaanwijzers 0/2; onboarding-ids 4/6.

## 3. Grootste verliezen

1. Ommeland-laag (dorpsuitjes, wereldeindes, paspoort, props, ballonnen, kaartlaag; 8 modules, ca. 1.650 regels) volledig weg.
2. Machinist-minigame (855 regels) weg, terwijl economy.nl.json de speler nog zegt een dienst te rijden met G.
3. Echte reisrit (taxi/trein, cabine, gesprek; reisrit*, ritpad, ritcabine*, ridepath, ca. 1.900 regels) is een lijnplaatje van 4 s; 21 aankomsthandelingen weg.
4. Bezit/boerderij: beheerscherm, rival Us Mem, maatschap, machinedelen, verzekering/ongedierte, percelenranden weg; machines 3/11 zonder diesel/slijtage.
5. Speler en wereldfysiek: geen zwemmen, klimmen/vaulten, valschade, geen "Vastgelopen"-vangnet, camera gaat door gebouwen (player.js, safety.js, camraycast.js).
6. PvP-arena en Samen-spelen-hulp (beloningskaart, wie-speelt-wat, posten, verbindingssignaal) weg.
7. Levende wereld: kennissen, herkenning na missies, reactieve nieuwsticker, streekontmoetingen (25) en -vondsten (32), reputatiereacties, romantiektempo.
8. Verkeer en straat: richtingaanwijzers, remlichten, door rood/tegen de richting, kentekens, reclametaxi, breekbare rekwisieten en omverrij-geld, visuele poorten in gevels.
9. Postgame en activiteiten: Elf Bruggenrace, Fjord-foodtruck, kadedienst weg; skûtsje, koe en tweede regatta sterk versimpeld.
10. Spelersinfo: regelwidgets/regelkaart, landingscijfer en PAPI, lokale minimaps, Nu-tab/ochtendkaart/recap, laadscherm met renders en tips, openingstijden.

## 4. Herstelpakketten

| pakket | JS-bronnen (game/js) | doelmap godot | omvang |
|---|---|---|---|
| P1 Ommeland | ommeland*.js, ommelandfun.js | nieuw src/Gde.Simulation/Ommeland, src/Gde.Game/Ommeland, data-src/ommeland | L |
| P2 Machinist | machinist*.js | Simulation/Transit (nieuw Driver*), Game/Transit | M |
| P3 Reisrit | reisrit*, rit*, ridepath, meerijden, reishandeling, reisbeats, reisview | Game/Transit, Simulation/Transit/Travel | L |
| P4 Bezit en boerderij | holdings*, rival, partnership, machines, machineshare, parcelcare, parceloutline, perceelmap, parcelfield* | Simulation/Business, Economy/Farm*, Game/Business, Countryside | L |
| P5 Spelerbeweging en vangnet | player.js, polsstok, safety, pandwacht, camraycast/raychunks | Simulation/Player, Game/Main.Player | L |
| P6 Verkeersdetails | indicators, lichtreactie, remlicht, offences, roodgevolg, hornreact, kenteken*, reklametaxi* | Simulation/Traffic+Police, Game/VehicleModels | M |
| P7 Levende wereld | kennissen, livingworld, nieuws*, regioleven*, reputation, romancepace, kiekdoarregels | Simulation/Pedestrians+Services, Audio, Phone | M |
| P8 Samen spelen | pvparena, samen*.js, playerstatus, lijstbezig | Simulation/Combat (arena), Game/Multiplayer, Net/Online | M |
| P9 Postgame en minigames | pg_*, kadedienst, kadebootplan, regattaplas, reuzenrad, keuzewerk- en krantteksten | Simulation/Activities, SideJobs, data-src, text | M |
| P10 HUD, menu en toegankelijkheid | regelwidget/kaart, localmap*, navtarget, landing*, papi, qte, monoaudio, onehandpresets, padcombo, padtest, nutab, load* | Game/Ui, Map, Input, Craft | M |
| P11 Breekbaar en decor | impactclasses, omver*, pionnen3d, kapotrichting, portalcut3d, rampartsynth, ommeland-/provinciekits | tools/Gde.Baker, Game/Props (afstemmen met gebouwen-agent) | M |
