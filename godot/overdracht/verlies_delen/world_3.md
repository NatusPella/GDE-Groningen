# world_3: modules

scene3d/census3d.js | NVT | - | dev-telling van scenenodes
scene3d/cull3d.js | NVT | TileStreamer VisibilityRange | engine-culling; eigen schaduw-/portaalregels vervallen
scene3d/kissheart3d.js | VEREENVOUDIGD? | Progress/ExploreView (Label3D ♥/★) | 3D-hart/ster-sprite is een teken in Label3D; canvas-mesh niet
scene3d/occlusion3d.js | NVT? | - | Godot-occlusie niet aangezet in project.godot (prestatiepunt)
scene3d/pedfade3d.js | AFWEZIG | - | schermdeur-dither bij verschijnen/verdwijnen van voetgangers (16 stappen)
scene3d/prewarm3d.js | NVT | Prejit.cs | shader-warmup is three.js-specifiek; shadervarianten niet voorverwarmd
scene3d/routeribbon3d.js | VEREENVOUDIGD | Main.Hud Beacon, Map/MapPainter.Route | routelint met chevrons en waypointpaaltje IN DE WERELD ontbreekt; alleen 1 gele zuil bij missiedoel + lijn op kaart
scene3d/sailline3d.js | AFWEZIG | - | vaarroutelijn op het water
scene3d/shapegeo3d.js | VEREENVOUDIGD | Gde.Baker Ground/Verges | vlakgeometrie zit in de baker; earcut-terugval niet nagegaan
scene3d/speechbubbles3d.js | VEREENVOUDIGD | City/CityView (12 Label3D-bellen) | bellen boven voorbijgangers; vaste sprekers/sprekerkleur ontbreken
scene3d/statichold3d.js | NVT | - | matrixwandeling is three.js
scene3d/turnarrows3d.js | AFWEZIG | - | 3D-pijlbord bij de volgende afslag (G41, besluit eigenaar)
scene3d/variantcatalog3d.js | NVT | - | shader-varianten three.js
scenerest.js | NVT | - | DOM/filmpje-waakhond; CutsceneDirector ruimt zelf op (niet getest)
scenevehicle.js | AFWEZIG | - | regels per verhaalstap in welk voertuig je na een scène staat (NA_SCENE)
schaapontvoering.js | AFWEZIG | - | schaapontvoering door schotel (13+ constanten, 4 teksten); alleen UFO-collectible
schaapontvoeringrt.js | AFWEZIG | - | wereldkant schaapontvoering
schadevrij.js | AFWEZIG | - | schadevrije kilometers per voertuig, verzekeringsmelding
scheduledline.js | VEREENVOUDIGD? | Transit/Route.cs | lijndienst voor wagenpark (stoptarief, per passagier, rooster, ploeg) niet als dienstregeling
schuiflogica.js | NVT | Settings | DOM-slider; gedrag bij loslaten niet nagegaan
scopeaim.js | VOL | Combat/CombatView, CombatHud | -
scrollbehoud.js | VEREENVOUDIGD? | Ui/Pages (ScrollContainer) | behoud scrollstand na hertekenen niet nagegaan
searchlight.js | VEREENVOUDIGD | Police/PoliceView (alleen politieheli) | kustwachtboot met zwaaiende bundel voor M11; alleen signaal light:M11 in data
searchlightlogic.js | AFWEZIG? | Story signaal light:M11 | bundelhoek/betrapsnelheid (LIGHT_DEFAULTS, stepExposure)
seatiles.js | AFWEZIG? | tegelwater | open zee (Wad, Eems, Dollard) als waterrijen; baker gebruikt seatiles niet
seating3d.js | VEREENVOUDIGD | Vehicles-view/CharacterRenderer Sit | zit-/zadelposities per voertuig, instappunten, trapsync (656 r.) niet teruggevonden (personages-agent)
seawater.js | AFWEZIG? | TerrainWorld.IsWater | open-zee-marge voor boten
seededrandom.js | VEREENVOUDIGD | eigen hashes per systeem | mulberry32-equivalent niet gedeeld; uitkomsten wijken af van JS-seeds
seinpalen3d.js | AFWEZIG | - | seinpalen en stopmarkers langs spoor
semitrailer.js | VOL? | Vehicles/VehicleSystem (koppelen, swing, knock), TrailerTests | oplegger aanwezig (kingpin/jackknife); getallen niet 1-op-1 vergeleken
serverbrowser.js | VEREENVOUDIGD | Multiplayer/LobbyPanel (84 r.) | browser-scherm veel kleiner (48 teksten in JS); onbereikbaar-status/filters niet nagegaan
serverbrowserbron.js | VOL? | Gde.Net/Online/PublicList | alleen op naam
sessiekeuze.js | AFWEZIG | - | automatische keuze meedoen/hosten/besloten bij boot
sessionboard.js | AFWEZIG | - | sessiebord per activiteit (16 labels, publicBusy)
sessionboot.js | AFWEZIG | - | bootpad: drukste passende openbare sessie joinen of hosten
setlights.js | NVT | LampField | three.js lichtbudget
shaderview.js | NVT | - | three.js shaderpatch
shadowlevel.js | NVT | Godot-schaduwen | -
shadowsnap.js | NVT | Godot-schaduwen | -
shiftlength.js | VEREENVOUDIGD | SideJobSystem.ShiftLength | vast 240/300 s i.p.v. 180-360 per klus + uitlooptijd en 'laatste bijbaan'-tekst
shotlight.js | AFWEZIG | - | licht per shot: 3+ presets, kelvin/key/rim; circa 131 light-verwijzingen in scènes zitten niet in data-src export (DATAVERLIES)
showroomplan.js | AFWEZIG | Ui/Shops/VehiclePreviewView (alleen draaien) | showroom: camerastanden, sferen per werkplaats, draaitafelregels, effecten
sidearc_coast.js | AFWEZIG | - | zijboog Juttersboek: 6 zijverhalen (wadfles, wadklomp, wadeenden, wadlamp, wadsok, wadbel), circa 231 teksten
sidearc_plains.js | AFWEZIG | - | zijboog Rollende Toonbank: 6 zijverhalen (hog*), circa 280 teksten
sidearckit.js | AFWEZIG | - | helpers zijbogen
sidearcs.js | AFWEZIG | - | volgorde/poort/items/barks van de zijbogen (0 van 12 stappen in story-data)
sightingnotice.js | VEREENVOUDIGD? | Progress/Notices, PlaceLabels | ene ontdekmelding (soorten buurt/streek/stad/dorp/zicht, duur, herhaalrem) niet als zodanig
sightline.js | VEREENVOUDIGD? | Cutscenes/CutsceneDirector (clear) | zichtlijncontrole camera-voertuigen/props deels (alleen lage camera)
sikkomfeed.js | AFWEZIG | - | Sikkom-nieuwsfeed over door speler gemaakte wrakken/gebeurtenissen (PhoneSystem news is eenvoudiger)
sim.css | NVT | Ui/ | DOM-css
sim/animals.js | NVT | Countryside/AnimalModel | sim-kern (prestatie); vluchtgedrag zit in CountrysideSystem
sim/collide.js | NVT | Vehicles/Collision | sim-kern
sim/follow.js | NVT | Traffic/TrafficSystem.Driving | sim-kern; volgafstand in C#
sim/graph.js | NVT | Gde.World/NavGraph, Routing | sim-kern
sim/grid.js | NVT | - | sim-kern ruimtelijk raster
sim/heap.js | NVT | - | sim-kern heap
sim/height.js | NVT | Gde.World/Terrain | sim-kern
sim/kernel.js | NVT | Gde.Core/Simulation | sim-kern
sim/meshwrite.js | NVT | Actors MultiMesh | three.js
sim/transfer.js | NVT | - | worker-berichten
sim/walkers.js | NVT | Pedestrians/PedestrianSystem.Movement | sim-kern
sim/worker.js | NVT | - | webworker
sim/workerhost.js | NVT | - | webworker
simambient.js | NVT | - | webworker-overdracht
simbridge.js | NVT | - | webworker-brug
simcadence.js | NVT | Gde.Core vaste tick | -
simcontract.js | NVT | - | workercontract
simdienst.js | VEREENVOUDIGD | SideJobs/TimetableRun, JobRun | gedeelde dienstlaag trein/bus/vlieg/schip: medaillegrenzen, haltes, snelheidsregels niet als een laag
simhandover.js | NVT | - | workeroverdracht
simhost.js | NVT | - | worker
simicons.js | AFWEZIG? | - | iconen van de light-sim-strook (simhud zelf niet in lijst)
simicoon.js | AFWEZIG? | - | idem
simkern.js | NVT | Net/SnapshotView | vaste stap/interpolatie
simkernel.js | NVT | - | worker-kern
simkernelbridge.js | NVT | - | brug sim-kern
simkolom3d.js | VEREENVOUDIGD | Main.Hud Beacon | lichtkolom alleen bij missiedoel, niet per light sim-doel
simlagen.js | VEREENVOUDIGD | Pedestrians/Rhythm, TrafficSystem.Population | lagen per streek/afstand deels; studenten/chic-profielen niet nagegaan
simload.js | AFWEZIG? | QualityLevel | adaptief uitdunnen bij CPU-krapte
simworker.js | NVT | - | worker
simworld.js | NVT | - | workerdata
sitactions.js | AFWEZIG | - | zitten: E/tik/opstaan, T versnelt klok, gastkeuze
sitplay.js | AFWEZIG | - | zitten koppeling
sitspots.js | AFWEZIG | - | zitplekken (313 r.: bank, terrasstoel, bankje), genezing, vignet-momenten; 26 teksten
skeletonhold.js | NVT | CharacterRenderer | three.js skelet
skiphold.js | AFWEZIG | CutsceneDirector.Skip | overslaan door vasthouden; nu één druk
skirules.js | VOL? | Activities/Rules/SkiRun | getallen niet vergeleken
slotstore.js | VEREENVOUDIGD | Saving/SaveStore, Ui/SaveScreen | IndexedDB n.v.t.; multi-venster-conflictbeveiliging en thumbnails niet nagegaan
sluizen.js | VOL? | Transit/LockSystem, GameSession.Boats, sluizen.js data | schutcyclus aanwezig
sluizen3d.js | AFWEZIG | - | 3D-sluisdeuren en seinen (rood/groen/geel)
smsvoice.js | VEREENVOUDIGD | Audio/AudioDirector.Voice.SpeakLine, Transit/TransportHub | sms-stem alleen op exacte tekstmatch; SMS_SAY/kaartsoort/hint-stemregels weg
snackautomaat.js | AFWEZIG | - | Muurkroket-automaten (prijs, heling, 13 teksten)
snackbakronde.js | AFWEZIG | - | bakronde op maat in wagenscherm (5 slagen, bonus)
snackcatering.js | AFWEZIG | - | catering: 3 feestsoorten, max actief, levering uit voorraad
snackchain_owner.js | AFWEZIG | - | eigen-vestigingregel voor snackbar-bijbaan
snackfryrules.js | VEREENVOUDIGD | SideJobs/FryerRun | 4 snacks+saus en 3 mandjes gelijk; vaste 3 klanten i.p.v. wachtrij, drukte-niveaus, geduld 40 s, feestdrukte
snackhandel.js | VEREENVOUDIGD | Economy/TradeSystem (oogst/snacks, max 4) | kermiswedstrijd tussen snackwagens en kg-prijsgrenzen ontbreken
snackketen.js | VEREENVOUDIGD | Business/SnackChainSystem | te-doen/spaardoel/koopteksten weg
snacklive.js | VEREENVOUDIGD | Business/SnackWagonSystem, Game/Business/BusinessPages | kern aanwezig; claims/kaartstatus/prognose (44+ exports, 61 teksten) grotendeels weg (2 van 43 teksten letterlijk)
snackrang.js | AFWEZIG | - | 6 rangen (Beginnend bakker t/m Snackimperium)
snackrankscenes.js | VEREENVOUDIGD? | Economy/CareerMomentSystem | horeca-rangmomenten: debut/rank.horeca in moments.json (2+2); 5 gesprekken rang 2-6 niet
snackrules.js | VOL? | Business/SnackChainSystem, business/chain.json | getallen (1200, 1.4, 24, €4/min, knee 10, cap 20) komen overeen
snackstory.js | AFWEZIG | - | verhaalvlaggen wagen:* sturen stadia/hints (alleen onbekende Unlocked-check)
snackvan.js | VEREENVOUDIGD | Business/SnackWagonSystem, wagon.json (menu 4, recepten 2, tiers 3, upgrades 3, items 10, plekken 16) | rangen, catering, rush, verhaalpoorten en wereldweergave ontbreken
snackvanplan.js | AFWEZIG | - | planning zichtbare wagens (max 5, verkoper, kleur, bord)
snackvans3d.js | AFWEZIG | - | snackwagens in de wereld (eigen, medewerkers, Us Mem)
snelheidhouden.js | VOL | Vehicles/SpeedHold, Main.Moves | -
snelladen.js | AFWEZIG | - | F9 snel laden (en groepsstemming)
snelladenregels.js | AFWEZIG | - | F5/F9 snel opslaan/laden met dubbele bevestiging, 8 teksten
snelwaypoint.js | AFWEZIG | - | toets 5: routepunt naar eigen doel
soccerfield3d.js | AFWEZIG | places/export.mjs (alleen puntdata) | voetbalvelden niet getekend (lijnen, doelen, hekken)
soccerfieldgeo.js | AFWEZIG | - | veldindeling en LOD
soccerfieldmesh.js | AFWEZIG | - | veldmeshes
soepstatus.js | VEREENVOUDIGD | SideJobs/RideRun kwaliteit | soepmeter met eigen oordeelteksten
softlock.js | VEREENVOUDIGD | Story/StorySystem SkipStuckSeconds=300 | softlock-net (hints, assist, forceren, 34 teksten) weg; alleen handmatig overslaan
souvenirs.js | AFWEZIG | - | 21 aandenkens bij verhaalstappen (soort, naam, regel)
spaardoel.js | AFWEZIG | - | spaardoel in Te doen
spaardoelakten.js | AFWEZIG | - | spaardoel-voertuig per akte (6)
spacegate.js | NVT | Main.Input | DOM-focus
spatialgrid.js | NVT | tools/Gde.Baker/scenery_export | ruimtelijk raster
spawnbinnen.js | AFWEZIG | - | binnenspawn bij thuisplekken (situaties, interieurtype, opslag, 35 teksten)
speakers.js | AFWEZIG | Dialogue.cs (alleen 'naam: tekst') | sprekerkleuren en weergavenamen per personage
speech.js | VOL? | Audio/SpeechChannel | prioriteiten/gaten overgezet
speedlimit.js | AFWEZIG | Police/SpeedCamera | maximumsnelheid per weg + bordje naast teller en één marge (flitspaal vast 60 als onbekend)
speellijsten.js | AFWEZIG | - | 4 speellijsten met omroeper en eindbeloning (16 teksten)
speellijstenlive.js | AFWEZIG | - | koppeling speellijsten
speeltijd.js | VEREENVOUDIGD? | ClockSystem | speeluren los van tijdsprongen (akker/passief inkomen) niet nagegaan
spelbevestig.js | VEREENVOUDIGD | Ui/SaveScreen Confirm | verlies-/vergelijkkaart en vasthouden bij onomkeerbaar weg
spelereten.js | AFWEZIG | - | zichtbaar eten/drinken met voorwerp
spelerneer.js | NVT | Combat Downed | hulpfunctie
spelersregister.js | VOL? | Gde.Net/Players, Core PlayerId | redesign: register in Gde.Core
spelstatus.js | AFWEZIG | - | Spel-menu-status: kopband, Aandacht, wat je verliest, arrestatiebon (28 teksten)
spikestrips3d.js | VEREENVOUDIGD? | Vehicles/Controls, Police/PoliceView (spike) | mat met tandjes niet nagegaan
sponsorpanden.js | AFWEZIG | - | sponsorpanden in de wereld (zoekstralen, inkomstenfactor)
spontaantellers.js | AFWEZIG | - | spontane tellers met mijlpaalmeldingen
spookrit.js | VEREENVOUDIGD | Activities/Ghost, Game/Activities/GhostCar | spook voor ringrace/Hogelandrit: aansluiting niet nagegaan
spotcheck.js | NVT | - | validatie van vaste plekken (dev/diagnose)
spullen.js | VEREENVOUDIGD | Menu/BagPages (60 r.) | zoeken, categorieën, 'x van y', herkomst/uitleg, weggooien, kaarten & verzamelingen (1 van 45 teksten)
spullen3d.js | AFWEZIG | - | 3D-model per item in Spullen
spullenmodel.js | AFWEZIG | - | categorieën, sorteren, badges, weggooien (35 teksten)
spullenraster.js | NVT | - | rastermaten voor DOM-galerij
spullenthumbs.js | AFWEZIG | - | 3D-thumbnails
stadmissies.js | VEREENVOUDIGD | SideJobs/RideRun, sidejobs/jobs.json | 8 van 8 ids aanwezig maar generiek ritschema; eigen mechanieken (glans, rave sussen, ladingverlies) en teksten (5 van 117) grotendeels weg
stadsleven.js | AFWEZIG | - | stadsleven: props en winkels van 7 plaatsen in de wereld
stadsplan.js | AFWEZIG | - | plaatsing props/winkels (PROP_BUILD, vee)
stadsprofielen.js | AFWEZIG | - | 7 stadsprofielen: sfeerregels per dagdeel en straten (0 van 189 teksten)
stagechoice.js | VEREENVOUDIGD | StoryWorld Choice, Main.Hud tekstlijst | gesprekspuzzelpaneel: antwoordtijd, rondes, stemmen
stagegroep.js | VOL? | Story/StorySystem | groepsregels niet regel voor regel vergeleken
stagerit.js | VEREENVOUDIGD | StoryWorld rit:* | gas/rem-rit met stoomtrein en perron: eigen regels niet nagegaan
stagesets.js | AFWEZIG | CutsceneView set (alleen films) | speelbare binnendecors kantoor/serverkamer/loket/omakeuken/kroeg e.d. bij verhaalstappen
stagetiming.js | VEREENVOUDIGD | StoryWorld timing, Story/StoryGuideView | balk aanwezig; gebaar-auto, extra pogingen niet nagegaan
standactivity.js | VEREENVOUDIGD | Activities/ActivitySpots | staplek-activiteiten
stappenklok.js | NVT | - | lokale pacingmeting
startkaart.js | VEREENVOUDIGD | Menu/ActivityPages (titel+doel) | startkaart met medaille-eisen, beloning, samen-status, record voor 39 activiteiten ontbreekt
startlock.js | AFWEZIG? | - | aftelslot alleen op deelnemerswagens
startschermen.js | NVT | - | in JS zelf alleen door test gebruikt
startwoning.js | VOL? | Ui/Logic/NewGame, Menu/ProfileSystem | -
statemachine.js | NVT | - | testbare toestandsmachine-hulp
staticbatch3d.js | NVT | TileStreamer | three.js batching
steerscale.js | AFWEZIG | SettingsPage (alleen muisgevoeligheid) | instelling stuurgevoeligheid 0,5-1,5
stemregel.js | VEREENVOUDIGD? | Environment/ClockSystem, Net/Voting | ene telregel: gelijkspel/geen antwoord niet nagegaan
stepdoel.js | AFWEZIG | StoryGuideView | doelzin per stap (37 van 170 letterlijk, via gelijke labels); HUD toont titel
steptips.js | AFWEZIG | - | 30 staptips na tweede mislukking (0 van 30)
sterren.js | AFWEZIG | - | sterren op je auto (opvallendheid, beloning)
stings.js | AFWEZIG | - | 8 gesynthetiseerde stings (aftellen, finish, winnaar, verliezer, meedoen, aansluiten, trein, halte); 0 in C#
stopconventie.js | VEREENVOUDIGD | input actions | één stopconventie niet als bron; Backspace/houden niet nagegaan
stoplichtsprint.js | NVT | - | dood in JS (nergens geïmporteerd)
storagekeys.js | NVT | Saving/*, Settings | opslagsleutels; import via JsImporter
streambudget.js | NVT | TileStreamer | streaming-budget
streamlayers.js | NVT | TileStreamer | -
streamplanner.js | NVT | TileStreamer | -
streekat.js | VEREENVOUDIGD | Environment/WeatherSystem streken | streek op positie
streekaudit.js | NVT | - | dev-audit, dood in JS
streekfrasen.js | VEREENVOUDIGD? | Ui/Logic/DialectHelp, subtitles/dialect.json | streekfrasen (8) niet letterlijk gevonden
streekplekken.js | AFWEZIG | places/export.mjs (punt) | herkenbare streekplekken met kits (perron, schoorsteen, mast, monument, park)
streekplekken3d.js | AFWEZIG | - | idem 3D
streekuitdaging.js | VOL? | Activities Hogelandrit (race, 330/240/180) | beloning 200/300/400 i.p.v. 200
streekuitdaginglive.js | VEREENVOUDIGD | Activities/Rules/RouteRuns | live-laag (startkaart, spook, samen) niet nagegaan
streekverkeer.js | AFWEZIG? | Traffic | streekafhankelijk verkeer (trekkers e.d.)
studentenfiets.js | AFWEZIG? | Traffic | studentenfietsen in de stad
stuntavond.js | VEREENVOUDIGD | StoryWorld stunt-points | stuntarena met props, jury, niveaus (311 r.) teruggebracht tot puntenteller (snelheid x stuur)
stuntscore.js | VEREENVOUDIGD | StoryWorld.Stunt, Rules/SkateRuns | salto/wheelie/drift-scoring weg bij verhaalstunt
summerday.js | VOL? | Environment/SummerDay | -
summerflies3d.js | AFWEZIG | - | vlinders/insecten
systemregistry.js | NVT | Gde.Core modules | systeemregister
systemsheets.css | NVT | Ui/ | DOM-css
talkhold.js | AFWEZIG? | - | gesprek houdt verhaalpraat vast
tegelsplit.js | NVT | Gde.Baker | -
terraceseats.js | AFWEZIG? | - | terrasstoelen als zitplek
terrain3d.js | NVT | Gde.Baker/Ground | terrein gebakken
terrainaudit.js | NVT | - | dev-audit
terraincache.js | NVT | Gde.Baker | buildartefact
terrainlift.js | VEREENVOUDIGD | Gde.Baker/Ground, Verges | ophogen in baker; voertuigen van anderen volgen via TerrainWorld
terrainmerge.js | NVT | - | drawcall-samenvoeging
terrainraster.js | VOL? | Gde.World/Terrain | -
terrainrelief3d.js | VEREENVOUDIGD? | Gde.Baker/Ground | reliëfpatches in bake
terugkeer.js | AFWEZIG | - | terugkeervignet bij Doorgaan (fases, rem, instelling)
terugkeerrun.js | AFWEZIG | - | afspelen terugkeervignet
terugkeerscenes.js | AFWEZIG | - | vignetteksten (3 van 115, toevalstreffers)
textfield.js | NVT | Godot LineEdit | -
texturewarm.js | NVT | - | three.js texture-upload
theme.js | VEREENVOUDIGD | Audio/AudioDirector.Score (thema) | ducking en overdracht aan radio niet nagegaan
thermiek.js | VEREENVOUDIGD | Craft/GliderSystem.Thermal | vaste kolommen; geen dagverloop (opkomst 10u, piek 15u), geen wijzer
thermiek3d.js | AFWEZIG | - | cumuluswolkjes boven thermiek
thuis3d.js | AFWEZIG | hero_export (zonder home-tags) | eigen modellen Pleiadenlaan en Korenbloemstraat (gebouwen-agent)
thuiskeuze.js | VEREENVOUDIGD | Economy/HomeSystem (flat/hoeve/museum) | voorwaarden uit verhaal en verhaal-laat-kiezen niet nagegaan
thuisscherm.js | VEREENVOUDIGD | Street/HomePages | 4 standen met voorwaardeteksten (5 van 9)
thuisstand.js | VOL? | Economy/HomeSystem | -
tickbudget.js | NVT | - | tijdpoort
ticketmachines3d.js | AFWEZIG | - | kaartautomaten in de wereld (5 kasten+badge)
tidewater.js | AFWEZIG | - | getij op Wad/Eems/Dollard
tilecache.js | NVT | - | cache per tegel
tilefocus.js | NVT | TileStreamer | vooruitkijken bij snelheid niet nagegaan
tilegreenery.js | VEREENVOUDIGD? | Gde.Baker | bomen/heggen van de rijbaan weren niet nagegaan
tilepack.js | NVT | BakedTile | -
tileparts.js | NVT | - | worker-delen
tileplace.js | VOL? | TerrainWorld, NavStreaming | plaatsingsvragen herontworpen
tileready.js | NVT | TileStreamer | -
tilestore.js | NVT | BakedTile/Gdt | -
tilestream.js | NVT | TileStreamer | -
tilewatermask.js | NVT | Gde.Baker/shader | watermasker
tileworker.js | NVT | - | worker
tileworld.js | VEREENVOUDIGD | Terrain/TerrainWorld, NavStreaming, TileStreamer | query-API herontworpen; overlay-regels in baker
timewarn.js | AFWEZIG | - | waarschuwing en piep bij 30 en 10 s
timingassist.js | AFWEZIG | - | ruimere timingzone per moeilijkheid/aanpassing
todo.js | VEREENVOUDIGD | Progress/TodoPages (78 r.) | 19 vakken/groepen, statuslabels, doel kiezen, zijverhaal-aandenkens, paspoort (10 van 171 teksten)
todoakker.js | AFWEZIG | - | akker in Te doen (oogstklaar, volle schuur, contract)
todobegin.js | AFWEZIG | - | 'Begin hier'-selectie
todofilter.js | AFWEZIG | - | onbekende streken verbergen in Te doen
todokan.js | AFWEZIG | - | 'Als je wilt:' voor kan-stappen
todotijd.js | AFWEZIG | - | tijdstreep lopende evenementen
top5000.js | AFWEZIG | - | top-5000 gebouwentier: lijst en bouwlaag niet in baker (gebouwen-agent)
top5000near.js | AFWEZIG | - | idem nabij detail
top5000types.js | AFWEZIG | - | typologiebibliotheek (tientallen varianten)
torsoshape.js | NVT? | CharacterRig | rompvorm (personages-agent)
towkinematics.js | VEREENVOUDIGD | Vehicles/VehicleSystem trailer | aanhanger met dissel achter willekeurig voertuig via Trailer-toggle
towtrailer.js | AFWEZIG | - | pinautomaat-aanhanger achter missiebus 'Even pinnen'
travelroute.js | VEREENVOUDIGD | Transit/TravelOptions | reisopties; boot- en luchtroutes met no-fly-zones ontbreken
ttlcache.js | NVT | - | cache
tuningbind.js | AFWEZIG | Ui/Shops/ShopBook (performance) | pimp-koppeling: builds opslaan/verwijderen
tuningdraft.js | AFWEZIG | - | concept-build, offerte, tabbladen (41 teksten)
tuningmeet.js | AFWEZIG | - | autotreffen op vaste plekken
tuningoffer.js | AFWEZIG | - | aanbod per garage en dagkorting
tuningplan.js | AFWEZIG | economy/upgrades.json (18 performance) | 21 cosmetische/onderdeel-opties in 6 groepen met verzonnen merken
tuningpurpose.js | AFWEZIG | - | tuning-eisen bij races, showroomfooi (let op: eco-teksten deels wel aanwezig)
tuningsfx.js | AFWEZIG | - | pimp/kapper-geluiden
tuningshowroom.js | AFWEZIG | - | showroomscherm
tuningtiles.js | AFWEZIG | - | voorbeeldtegels
tuningtraffic.js | AFWEZIG | - | getunede auto's in verkeer/geparkeerd
tuningui.css | NVT | Ui/ | DOM-css
tuningworld.js | AFWEZIG | - | aandeel/stijl per wijk, uur, weekdag
turbinebeacon.js | AFWEZIG | - | rood toplicht op windturbines
turnarrows.js | AFWEZIG | - | afslagberekening voor routepijlen
tweedruk.js | AFWEZIG | Ui/Shops/ShopCounter (eigen bevestiging) | tweede druk bij ≥ €1000 overal (alleen deels in winkelbalie)
u40_kennismaking_data.js | VEREENVOUDIGD | story/act*.json (u40-stappen aanwezig) | kennismakingsstappen grotendeels over (118 van 184 teksten); regels/rondes niet nagegaan
ufo3d.js | AFWEZIG | CollectiblesView (ufo-collectible) | schotel met 12 lampjes en straal
underpasswatch.js | NVT | - | prestatiemeting
unlockbase.js | AFWEZIG | - | vrijspelen voertuig per save na prestatie
unlockgate.js | AFWEZIG | ActivitySystem AfterStory | gedeelde ontgrendelpoort op verhaalvoortgang (hints, 44 teksten); alleen AfterStory-vlag
unlockrule.js | AFWEZIG | - | lijst wat vrij speelbaar is
util.js | NVT | verspreid | hulpfuncties
vaarload.js | VEREENVOUDIGD | Transit/TransitData (vaarnet.json) | vaarnet_fixes (ontbrekend water) niet nagegaan
vaarnet.js | VEREENVOUDIGD | Transit/TourBoat (rondvaartroute), GameSession.Boats | boottypes, vaste bruggen/doorvaarthoogte, vrachtschepen over routegraaf ontbreken
vaarnetworker.js | NVT | - | webworker
vaarvracht.js | AFWEZIG | - | watervracht De Drie Zusters (contracten, brandstof, kadegeld, helpen)
validity.js | AFWEZIG | - | houdbaarheid van wachtende berichten (ttl, stap)
vastlopen.js | AFWEZIG | - | vastzit-hint en Backspace 1,5 s om jezelf vrij te zetten
vaultkit.js | AFWEZIG | Player/Stance (alleen springen) | vault/klimmen/richels (25 constanten)
vaultpose.js | AFWEZIG | - | pose over hek
venuelife.js | AFWEZIG | - | open kroegen/snackbars/kerken met muziek en groepjes, rijen na sluitingstijd
verkenpunten.js | VEREENVOUDIGD | activities/collections (uitkijkpunten 6), PlaceCatalog | album per streek, reisbonus, ontdekprofiel niet nagegaan/ontbreekt
version.js | AFWEZIG? | project.godot | versienummer en ontwikkelbouw-label niet gevonden
vervoer.js | VEREENVOUDIGD | Economy/CareerSystem, story D2 | loopbaan bus/taxi/trein bij Noorderspoor: kernlus, 3 vakken, gidsteksten (1 van 56)
viewanchor.js | VEREENVOUDIGD? | Map/NavigationUi | voorrang duif>trein>voertuig>voet voor kaart/kompas niet als één anker
viewdist.js | VEREENVOUDIGD | Settings/GameSettings, SettingsPage | zichtafstand aanwezig; mist/afgeleide waarden per context niet nagegaan
vignetprops3d.js | AFWEZIG | - | vignetprops (kleed, barbecue, koffer, podium, kraam, vlag)
vignetten.js | VEREENVOUDIGD | Pedestrians/Vignettes, PedestrianSystem.Vignettes | 14 van 25 vignetten; concert, wedstrijddag-supporters, drukte-ringen, spraakregels (1 van 153) weg
vignetten3d.js | AFWEZIG | - | props in beeld
vignettenlive.js | VEREENVOUDIGD | PedestrianSystem.Vignettes | figuren wel, props/geluid niet
vliegbasis.js | VOL? | Activities/Rules/LessonRun | basislessen
vliegschool.js | VEREENVOUDIGD | Craft/FlightSchoolSystem, Lesson.cs, CraftView | 20 lessen; gastmeekijken/baliegedrag deels, teksten herschreven
vliegschoolrules.js | VEREENVOUDIGD | LessonRun.cs, lessons.json (20 van 20) | medailles/xp/brevetkorting en meldingen (41 van 135 teksten letterlijk; brevet niet gevonden in C#)
vluchtroute.js | VEREENVOUDIGD | PedestrianSystem.Reactions Flee | vluchten aanwezig; stoeprichting en rentempo niet nagegaan
voertuigbediening.js | VEREENVOUDIGD | Driving/CockpitView, VehicleSystem | zichtbare bediening (stuur, ploeg/aftakas met T en G, roer) weg
voertuigbekleding.js | AFWEZIG | - | bekleding en rommel per voertuig (voertuigen-agent)
voertuigglas.js | VEREENVOUDIGD? | VehicleModels Surface.Glass | doorzichtigheid, schade-stappen, daglicht (voertuigen-agent)
voertuigwissel.js | AFWEZIG | - | LT+Y snel wisselen van voertuig
volumebody.js | AFWEZIG | - | kledingvolume op eigen model (personages-agent)
volumedefs.js | AFWEZIG? | Wardrobe | volumedefinities per kledingstuk (personages-agent)
vrachtbedrijf.js | AFWEZIG | - | eigen vrachtbedrijf: trucks kopen, upgrades, chauffeurs, onderhoud
vrachtbeurs.js | VEREENVOUDIGD | Economy/FreightSystem.Board (3 aanbiedingen) | beurs: klassen, deadlines, boete te laat, 15 goederensoorten (C#: 4 typen/10 ladingen)
vrachtgedrag.js | AFWEZIG | - | gewicht/remweg/achteruit met lading
vrachtkonvooi.js | VEREENVOUDIGD | FreightSystem convoybonus 12% | uitnodigen, gesloten konvooi, opleggeroverdracht weg
vrachtkonvooinet.js | AFWEZIG | - | konvooiberichten
vrachtkosten.js | VEREENVOUDIGD | FreightSystem (diesel 1,99; tol 3; service 2) | APK/slijtage eigen vs leentruck
vrachtmarkt.js | VOL? | FreightSystem Types (4) | -
vrachtmodel.js | AFWEZIG | - | 3 schermen Beurs/Wagenpark/Konvooi (alleen FreightPages)
vrachtnav.js | AFWEZIG | - | afslaginstructies en van-route-detectie
vrachtplaces.js | VEREENVOUDIGD | PlaceCatalog-plaatsen | 42 plaatsen (incl. Drenthe/Friesland) en truckstops
vrachtrijden.js | AFWEZIG | - | rij-/rusttijden, tachograaf, tank, boetes
vrachtrit.js | VEREENVOUDIGD | FreightSystem fasen laden/rijden/lossen | ritplanning met weg-stap (tacho, rustplek) weg
vrachtruimte.js | AFWEZIG | Vehicles/Cargo.cs is alleen open laadbak | laadruimte-indeling busjes/trucks/foodtrucks/kofferbak (voertuigen-agent)
vrachtruimte3d.js | AFWEZIG | - | idem 3D
vrachtschermen.js | AFWEZIG | - | ritkaartje en moeheidsrand
vrachtstaat.js | AFWEZIG | FreightSystem Save (board, runs) | wagenpark, tacho, assistenties niet in opslag
vrijgezellen.js | AFWEZIG | - | vrijgezellenfeestjes (groepen, 3 thema's, regels; 0 van 19 teksten)
wachtkring.js | AFWEZIG | - | wachtkring-houding
wachtprops.js | AFWEZIG | - | wachtkring met ring, spullen en idle-clips bij hold-stappen
wadplaten.js | AFWEZIG | - | wadplaten
wadplaten3d.js | AFWEZIG | - | idem 3D
waitstep.js | VEREENVOUDIGD | Main.Modules 'ui.wait_night' | uitleg per wachtstap (uren tot donker, waarheen)
wallet.js | VOL? | Economy/WalletSystem | redencodes herontworpen
wallpath.js | VOL? | Combat/CombatSystem.Attacks | -
wasm/graphwasm.js | NVT | - | WASM
wasm/loader.js | NVT | - | WASM
wasm/ref/path.js | NVT | - | WASM-testreferentie
wasm/simwasm.js | NVT | - | WASM
waymarkers3d.js | AFWEZIG | - | stationsbord en luchtringen/landingsplek van actieve route
webcount.js | NVT | - | alleen GitHub Pages
webfullscreen.js | NVT | Settings SettingsApplier | browser
werf.js | AFWEZIG | services/agenda.json (3 tewaterlatingen) | scheepswerf: tijdlijn, golf, natte kade
werf3d.js | AFWEZIG | - | schip in beeld
werflive.js | AFWEZIG | ServicesView.Events (alleen zwaaiende mensen) | aankondiging, sirene, vertrek
werkcruise.js | AFWEZIG | - | werksnelheid vasthouden bij veldwerk (SpeedHold wel aanwezig)
werkgang.js | VEREENVOUDIGD | Economy/FarmSystem, FarmDriveSystem | rijen/96% aanwezig; hard remmen/bocht-straf, ruimte, afleverrit, teksten
werkgids.js | AFWEZIG | - | gidslijn langs de rij
werkgids3d.js | AFWEZIG | - | gidslijn 3D
werkkleding.js | AFWEZIG | - | werkkleding automatisch per dienst
werkstof.js | AFWEZIG | - | stof, kluiten, meeuwen
werktuigen.js | VEREENVOUDIGD | FarmDriveSystem (trekker/maaidorser) | 7 werktuigen, koppelen, aftakas, hef, vulling (22 teksten)
werktuigen3d.js | AFWEZIG | - | werktuigen 3D
whatsnew.js | AFWEZIG | - | 'Wat is er nieuw' na update
wijkintocht.js | AFWEZIG | - | intocht na verovering (wachtrij, stops, film)
wijkklussen.js | AFWEZIG | - | klussenbord per wijk
wijkstem.js | AFWEZIG | - | wijken met eigen stem (0 van 66 regels)
woonpalet.js | AFWEZIG? | interiors/plans.json | 4 woonpaletten (warm, hout, koel, licht)
woonthuis.js | VEREENVOUDIGD? | Economy/HomeSystem, PropertySystem | woning als thuis 'Hier wonen' niet gevonden
woonwarenhuis.js | VOL? | shops text 'eikea' | alleen naam
workers/farmesh.js | NVT | Gde.Baker | far-LOD gebakken
workers/mainslices.js | NVT | - | frame-slicer
workers/pool.js | NVT | - | workerpool
workers/slicer.js | NVT | - | slicer
workers/tileprep.js | NVT | Gde.Baker | -
workers/workerstats.js | NVT | - | perf-tellers
world.js | VEREENVOUDIGD | Gde.Core Simulation/systemen | gedeelde toestand herontworpen; stats/respawn verdeeld
worldbuilder.js | NVT | Gde.Baker leest gebouwde wereld (generator blijft JS) | let op: wereldbouw blijft afhankelijk van JS
worldcolormode.js | AFWEZIG | SettingsPage | instelling Wereldkleur uit/subtiel/drukwerk
worldecho.js | AFWEZIG | - | herkenning na missies: roepen, radio, buurtkrant (32 echo-regels; 0 van 38 teksten)
worldedge.js | AFWEZIG | - | rand van de wereld: kustwacht, stroming, grensgags (0 van 22)
worldends.js | AFWEZIG | progress 'wereldeinde_1/alle' | 12 wereldeinden; prestaties onhaalbaar
worldevents.js | AFWEZIG | - | zomerevents: lichte beving, blauwalg, Ontzet-vuurwerk, Duitse toeristen
worldframe.js | NVT | Saving/LegacyFrame | -
worldgrade.js | VEREENVOUDIGD | Atmosphere/AtmosphereDirector (saturatie/contrast), LightMood | profielen per dagdeel/weer, halftoon, tint
worldgrade3d.js | VEREENVOUDIGD | AtmosphereDirector | -
worldlife.js | AFWEZIG | - | 12 dagevenementen/dieren (markt, artiest, studentenfeest, kermis, wandelgroep, hardloper, toerist, eenden, schapen, duiven 2x, zwaluwen)
worldlife3d.js | AFWEZIG | - | idem in beeld
worldlifeachievement.js | AFWEZIG | - | prestatie wereldleven (set wordt nooit gevuld)
worldlifelines.js | AFWEZIG | - | tekstbellen dieren/evenementen (0 van 40)
worldmarker3d.js | VEREENVOUDIGD | Main.Hud Beacon | doelmarker met ring en vormicoon per soort
worldpalette.js | AFWEZIG? | - | wereldpalet-menging naar 5 inkten
worldplaces.js | VOL? | Gde.Baker/scenery_export, PlaceCatalog | plaatsnaamborden via export
worldscale.js | VOL? | Gde.Baker (verdiepingshoogte) | -
wrakduiken.js | VOL? | Activities/ActivityWorld (3 wrakken), collections.wrakvondsten 3 | -
wrakduikenlive.js | VEREENVOUDIGD | Activities DiveStage/Arena | duikscène en album; vondstkoppeling niet nagegaan
wrakopruim.js | AFWEZIG? | Vehicles/VehicleSystem | opruimen van verste wrakken bij te veel
zeeschepen.js | AFWEZIG | sidejobs zeeschipwad/eems (alleen klus) | zeeschepen als verkeer (regels/schema)
zeeschip3d.js | AFWEZIG | - | zeeschip 3D
zeeschipvaart.js | AFWEZIG | - | vaart van zeeschepen
zijdingen.js | AFWEZIG | - | omkering/hart/ding/bericht per zijmissie (0 van 77)
zijdingen_gebied2.js | AFWEZIG | - | idem 2 bogen (0 van 60)
zitcam.js | AFWEZIG | - | zitcamera
zoektekst.js | VEREENVOUDIGD? | Ui/Logic/MenuSearch | alle-woorden-zoeken in Besturing en Spullen niet nagegaan
zomeravondreeks.js | NVT | - | dood in JS
zomerstoringen.js | AFWEZIG? | - | zomerstoringen (68 r.)
zweefstand.js | VOL? | Craft (zweefstand/hover) | -

## Tellingen

Modules: 374
- VOL: 25 (waarvan 23 met ?)
- VEREENVOUDIGD: 84 (waarvan 16 met ?)
- AFWEZIG: 172 (waarvan 17 met ?)
- NVT: 93 (waarvan 2 met ?)

Het oordeel `?` rust op naam, kopcommentaar of zoektreffers. Niets is gebouwd, gestart of in beeld gezien.

Data en teksten (Godot van JS):

| categorie | x van y |
|---|---|
| zijbogen per gebied (zijverhalen) | 0 van 12 |
| vignetten | 14 van 25 |
| stadsmissies (ids) | 8 van 8 (mechaniek generiek; 5 van 117 teksten) |
| stadsprofielen | 0 van 7 (0 van 189 teksten) |
| wereldleven-evenementen | 0 van 12 |
| herkenningsregels na missies (ECHOES) | 0 van 32 |
| wereldeinden | 0 van 12 |
| aandenkens verhaalstappen | 0 van 21 |
| speellijsten | 0 van 4 |
| stings | 0 van 8 |
| staptips | 0 van 30 |
| doelzinnen per stap | 37 van 170 (letterlijk) |
| startkaarten | 0 van 39 als kaart (titel en doel wel) |
| vlieglessen | 20 van 20 |
| frituursnacks | 5 van 5 |
| snackwagen: menu / recepten / tiers / upgrades / items / plekken | 4 / 2 / 3 / 3 / 10 / 16 aanwezig |
| snackwagen-rangen / cateringfeesten | 0 van 6 / 0 van 3 |
| pimp-onderdelen (cosmetisch) | 0 van 21 (wel 18 prestatie-upgrades) |
| vrachtgoederen / vrachtplaatsen | 10 ladingen in 4 typen van 15 goederen / eigen plaatsenlijst i.p.v. 42 |
| oplegger-soorten | 3 van 3 |
| werktuigen | 0 van 7 als werktuig (trekker en maaidorser wel) |
| teksten zijdingen | 0 van 137 |
| teksten terugkeervignetten | 3 van 115 |
| teksten kennismaking u40 | 118 van 184 |
| teksten Te doen / Spullen / softlock | 10 van 171 / 1 van 45 / 0 van 26 |

Tekstaantallen zijn een letterlijke match van JS-strings in `godot/text` en `godot/data-src/story`. Herschreven teksten tellen dan als ontbrekend.

Bijvangst voor de agent van voortgang: `ProgressSystem` krijgt alleen de sets uit `collections.json` plus vehicleTypes, wijken, gebieden, vissoorten en sjJobs. Prestaties op onder meer wereldeinden, wereldleven, straatscenes, dierenboek, dorpsuitjes, streekgeheimen en visplekken lijken daardoor onhaalbaar (alleen gezocht, niet getest).

## Grootste verliezen

1. Zijverhalen: 0 van 12 zijbogen (circa 500 teksten) en 0 van 137 teksten van omkering/hart/ding bij de zijmissies.
2. Autotuning/pimpwerkplaats: ruim 10 modules; 0 van 21 onderdelen, geen lak/stickers-editor, showroom, autotreffen of getunede auto's in het verkeer.
3. Vrachtcarrière: eigen bedrijf met chauffeurs, tachograaf/rusttijden, gewicht, navigatie, konvooi en schermen weg; beurs teruggebracht tot 3 aanbiedingen.
4. Levende wereld: 0 van 12 dagevenementen, 0 van 7 stadsprofielen, uitgaansleven, echo's na missies (32), wijkstemmen, wereldeinden (12), wereldrand, zomerevents, 11 van 25 vignetten met alle props.
5. Zitten (hele systeem) en binnenspawn bij thuisplekken.
6. Wegwijs en comfort: routelint en afslagpijlen in de wereld, maximumsnelheid met bordje, F5/F9, vastzit-herstel, softlock-net, doelzinnen en staptips.
7. Menu's: Te doen, Spullen, startkaarten en Spel-status sterk vereenvoudigd (10 van 171 en 1 van 45 teksten).
8. Sfeer: licht per shot (preset-data niet geëxporteerd), 8 stings, sprekerkleuren, terugkeervignetten, overslaan door vasthouden.
9. Water en kust: getij, wadplaten, open zee, zeeschepen, werf met tewaterlating, watervracht, vaarnetregels, sluisdeuren.
10. Snackimperium en boerderij: rangen, catering, kermiswedstrijd, wagens in de wereld; werktuigen, werkcruise, gidslijn, stof en werkkleding.

Verder: sessie-autostart en sessiebord voor Samen spelen, voetbalvelden en de top-5000-gebouwen ontbreken.

## Herstelpakketten

| # | pakket | JS-bronnen | doelmap in godot | omvang |
|---|---|---|---|---|
| P1 | Zijverhalen | sidearc_*, sidearcs, zijdingen*, souvenirs | tools/story, data-src/story, Simulation/Story | L |
| P2 | Tuning | tuning*, showroomplan, sterren | Simulation/Economy (nieuwe map Tuning), Game/Ui/Shops, VehicleModels | L |
| P3 | Vracht | vracht*, vaarvracht | Simulation/Economy/Freight*, Game/Economy/FreightPages | L |
| P4 | Levende wereld | worldlife*, worldecho, venuelife, vrijgezellen, wijkstem, stads*, vignet*, schaapontvoering*, worldevents, worldends, worldedge | Simulation/Pedestrians, nieuwe map Simulation/World, Game/City | L |
| P5 | Zitten en thuis | sit*, zitcam, terraceseats, spawnbinnen, thuis*, woonthuis | Simulation/Player en Interiors, Game/Street en Interiors | M |
| P6 | Navigatie en comfort | routeribbon3d, turnarrows*, waymarkers3d, worldmarker3d, speedlimit, snel*, vastlopen, softlock, stepdoel, steptips, waitstep | Game (nieuwe map Guidance), Ui/Hud, Simulation/Story (alleen tips en softlock: na P1) | M |
| P7 | Menu's | todo*, spullen*, startkaart, spelstatus, spelbevestig, whatsnew, speellijsten, unlock* | Game/Progress, Game/Menu, Simulation/Progress | M |
| P8 | Beeld, geluid, films | shotlight, speakers, stings, terugkeer*, skiphold, setlights, stagesets | data-src/cutscenes-export, Game/Cutscenes, Game/Audio | M |
| P9 | Water en kust | seatiles, seawater, tidewater, wadplaten*, werf*, zeeschip*, vaarnet, sluizen3d, searchlight* | tools/Gde.Baker, Simulation/Transit, Game/Transit | L |
| P10 | Snack en boerderij | snack*, werktuigen*, werk*, werkkleding | Simulation/Business en Economy/Farm*, Game/Business en Economy | L |
| P11 | Samen spelen start | sessiekeuze, sessionboot, sessionboard, serverbrowser | Game/Multiplayer, Gde.Net/Online | S |
| P12 | Gebouwen en velden (gebouwen-agent) | top5000*, thuis3d, soccerfield* | tools/Gde.Baker | M |

Overlap: P3 en P10 raken allebei `Simulation/Economy`, maar andere bestanden.
