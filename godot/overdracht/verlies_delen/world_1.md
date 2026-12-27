# Verliesanalyse world_1 (373 modules)

Methode: per module kopcommentaar, exports en strings gematcht op godot/src, text, data-src en tools, plus gerichte greps. `?` = alleen op naam/kop of niet tot op regelniveau nagegaan. Niets gebouwd of gestart.

## 1. Per module

module | oordeel | godot-tegenhanger | wat ontbreekt
---|---|---|---
akkerrand.js | AFWEZIG | - | graskant + hekpalen rond eigen akker; FarmFieldView tekent alleen voren/gewas
altmarker.js | AFWEZIG | - | hoogtemarkering voor lucht-ringen en waypoints (geen treffer)
ankerpunten.js | VEREENVOUDIGD? | data-src/places (export) | ankerpunt-correctie van plaatsknopen niet aantoonbaar meegenomen
arcadeplane.js | VEREENVOUDIGD | Sim/Vehicles/Flight.cs | vleugelmodel overgezet; 1 van 4 meldteksten, 4 van 22 exports op naam; volledige ASSIST/grondeffect-waarden niet nagerekend (voertuigagent)
areamarket.js | AFWEZIG | (PremisesSystem.Price is iets anders) | dagprijs per streek per product uit vraag/aanbod (basis x (1+0,2x...))
areamood.js | AFWEZIG | - | eigen licht/waas voor 3 gebieden
assist.js | VEREENVOUDIGD | Sim/Story/StorySystem (HelpTime 1,5) | alleen meer tijd; minder schade, ruimere vliegpoorten, aanbod na 2 mislukkingen ontbreken
assistlive.js | AFWEZIG | - | per-stap-bijhouden, hulpaanbod, instellingen
atmosphere.js | VEREENVOUDIGD | AtmosphereDirector (Godot-mist + FogSunScatter) | hoogtewaas en kleurregels per uur/weer vereenvoudigd
atmosphere3d.js | NVT | Godot-fog | three.js shader-chunks
attackbuffer.js | VEREENVOUDIGD? | Sim/Combat | klikbuffer vlak voor einde afkoeling niet gevonden
attention.js | AFWEZIG | - | HUD-aandachtsbudget/prioriteiten voor onderbrekingen
audio.js | VEREENVOUDIGD | Game/Audio/* (AudioDirector, EngineSynth, Radio, sfx.json, barks.json) | ontbreekt o.a.: galm, doppler, hartslag/ademhaling, straatmuzikant, barmuziek, hik/giechel, reactiekreten van Tammo/Tessa (wapen_opgepakt, auto_gejat, opgepakt, water_panic); ca. 104 van 193 sfx-basisnamen staan niet letterlijk in de C# (deel dynamisch zoals stap_*)
audiodiag.js | NVT | - | diagnoseblok WebAudio
audiomute.js | VEREENVOUDIGD | SettingsPage/AudioDirector (volume) | aparte mute-toets met melding en opslag niet nagegaan als volledig
audiosirene.js | VEREENVOUDIGD | Audio/Pure/Synth, sfx | aparte sirene-/hoornstemmen per voertuig gesynthetiseerd vereenvoudigd
avatarlabel3d.js | VOL? | Multiplayer/RemotePlayers | naamlabel aanwezig
avondoverzicht.js | AFWEZIG | - | avondoverzicht Samen spelen (5 teksten, 0 van 5)
bakedao.js | AFWEZIG | - | gebakken grond-occlusie per tegel (ao1) niet in Gde.Baker
bakeround.js | VEREENVOUDIGD | Story act-taak met timing (M25/M26) | recept-volgorde (ingrediënten in juiste volgorde) vervangen door een timingmeter; 0 van 7 teksten
bales.js | AFWEZIG? | - | hooibaal als obstakel niet gevonden
balgevoel.js | AFWEZIG | - | balgeluid/trilregels bij treffer
balles.js | AFWEZIG | - | padelles met ballenmachine (6 ballen, elk eigen slag); 1 van 9 teksten
banter.js | AFWEZIG | (SpeechClass.Banter bestaat, geen speler) | autopraat Tammo/Tessa, reacties, regels wanneer wel/niet
banterlines.js | AFWEZIG | - | ca. 300 regels; 2 van 303 teksten aanwezig (toevallig)
banterpacing.js | AFWEZIG | - | tempo van praatjes onderweg
beacon_base.js | VEREENVOUDIGD? | Game/Story, SideJobsView | waterwaypoint-regels niet gevonden
beginschermwenk.js | NVT | - | webbrowser-wenk
bekenden.js | AFWEZIG | - | tellers vaste bewoners/winkels + herkenningszinnen (0 van 12)
bekendenlive.js | AFWEZIG | - | haken/opslag
beleidswinkel.js | AFWEZIG | - | eenmalig gemeentelijk beleid kopen (0 van 6 teksten)
bellenreactie.js | AFWEZIG | (PhoneDesk heeft alleen diensten) | contactreacties op naam/wanted/uur (0 van 20 zinnen)
benchsettle.js | NVT | FrameProbe | benchmark-wachtregel
benchstats.js | VEREENVOUDIGD? | FrameProbe/FrameStats/--bench | profieladvies en vergelijking met vorige run niet nagegaan
beppe_binnen.js | AFWEZIG | - | Beppes huis van binnen (pan, briefje, deur)
beppe_boog.js | AFWEZIG | - | fasen van het huis, uitnodiging, duwtjes, herinnering
beppe_boog_rules.js | AFWEZIG | - | fase-regels en welke scène/bezoek
beppe_boog_texts.js | AFWEZIG | - | 1 van 63 teksten
beppe_garden.js | AFWEZIG | - | bankje, richtingbordje, huis met tuin bij provinciegrens
beppe_gesprek.js | AFWEZIG | - | gesprekspaneel
beppe_rules.js | AFWEZIG | - | plek en bezoekregels
beppe_texts.js | AFWEZIG | text/progress (alleen 2 van 26) | eerbetoon-teksten
beppe_visit_rules.js | AFWEZIG | - | openingsregels, beats en tips per akte
beppe_visit_texts.js | AFWEZIG | - | 1 van 55 teksten
berend_bakkie.js | VOL? | data-src cutscenes/story (voertuig) | definitie zelf niet apart; voertuigagent
bermgroei.js | VEREENVOUDIGD | tools/Gde.Baker/Verges.cs | gras/riet langs sloten uit bermregels; dichtheid/hoogte vereenvoudigd
bermgroei3d.js | VEREENVOUDIGD? | TileStreamer (instances) | eigen ruige graslaag niet nagegaan
bewegenlive.js | AFWEZIG | - | polsstok over sloten en zweven aan speler
bewegingmachines.js | NVT | CharacterRenderer | JS-architectuur statemachines (voertuig/dier)
bewegingrules.js | AFWEZIG | (SkateRuns is iets anders) | fietstrucs (wheelie) en klimmen op daken
bewegingsbonus.js | AFWEZIG | - | bewegingsbonus uit verzamelbeloningen niet toegepast
bezorgstatus.js | VEREENVOUDIGD | SideJobs/DeliveryRun + SideJobController | HUD-statusbalk met stappen/uitleg (0 van 9 teksten)
bietenhal.js | AFWEZIG | - | weegbrug, kiepende oplegger bij Suikerhal
bietenrules.js | VEREENVOUDIGD | SideJobs/FieldRun (bietenoogst) | snelheidsband/rijregels vereenvoudigd (0 van 6 teksten)
bigmoment.css | NVT | UiTheme | CSS
bigmoment.js | VEREENVOUDIGD | City/ArrestScreen, Economy/CareerFilms | van 4 grote momenten alleen 'opgepakt' als stempel; missie geslaagd/mislukt-banden ontbreken (2 van 24 teksten)
binnenset.js | AFWEZIG | - | binnensets voor missiestappen
binnenvaartketen.js | AFWEZIG | - | lading van medespeler zelf varen
binnenvaartrules.js | VEREENVOUDIGD | data-src/sidejobs (binnenvaart, 2-staps rit met kajuitboot) | schip De Drie Zusters, rollen, sluis/kaderegels (4 van 16 teksten)
blackframe.js | NVT | - | testhulp
blockregels.js | VOL? | Sim/Combat (BlockCommand, CombatMath) | blokstand aanwezig
blokseinen.js | AFWEZIG | - | baanvakbezetting/rood sein
boardfocus.js | VEREENVOUDIGD | Main.Input (E-prioriteit) | expliciete voorrangsregel voertuig vs praten/winkel niet overgenomen
boardfocusrun.js | VEREENVOUDIGD? | Main.Input | idem
boarding.js | AFWEZIG | (TimetableRun/TaxiRun tellen alleen) | wachtenden en in-/uitstappers bij halte en perron
boarding3d.js | AFWEZIG | - | tekening daarvan
boardquad.js | NVT | Signposts/SceneryMeshes | three-quads
bobbadge3d.js | VEREENVOUDIGD? | Label3D-markers | zwevende badges vervangen
boerrang.js | AFWEZIG? | CareerMomentSystem (films) | wat elk Landbouw-niveau opent niet gevonden (0 van 7)
boerstory.js | VEREENVOUDIGD | data-src/story (N5), text | verhaalstap N5 aanwezig; akte bij notaris en schenking hoeve Zeldenrust niet nagegaan/niet gevonden
boerstoryrun.js | AFWEZIG? | - | wachten op rustig moment en scène spelen
borderplaces.js | VEREENVOUDIGD? | data-src/places, Places/PlaceLabels | buurdorpen op kaart via export; volledigheid niet geteld
builderhooks.js | VEREENVOUDIGD | tools/Gde.Baker (Furniture, Verges) | bouwhaken vervangen door Baker; dekking per prop door gebouwen-/wereldagent
buildsyncband.js | NVT | TileStreamer | prestatiehulp
bukken.js | VOL? | Main.Moves (hurken) | vastzet-instelling: tik-modus zit in Input/Feel (tap-to-hold)
bumpercar3d.js | VOL? | Activities/Stage/BumperStage | model vereenvoudigd maar aanwezig
buurtgroet.js | VEREENVOUDIGD | text/pedestrians (4 van 7) | burgemeestergroet in veroverde buurt: aansluiting niet gevonden
buurtmix.js | AFWEZIG | - | buurtkarakter uit CBS-cijfers (buurtprofielen.json)
cabin3d.js | VEREENVOUDIGD | Driving/CockpitView | interieur alleen voor eigen cabine; van buiten zichtbare cabines ontbreken (voertuigagent)
calendar.js | VOL | Sim/Environment/Calendar, SpecialDays | 37 van 38 teksten
calendarday.js | VOL? | ClockSystem/Calendar | dagovergang aanwezig
camerahouder.js | NVT | - | JS-eigenaarschap cameraOverride
cameranear.js | NVT | Godot-camera | dieptebuffer-regel
camerapath.js | VEREENVOUDIGD | Cutscenes/Choreography (export) | poses via export; dolly/kraan niet volledig nagegaan
cameraplan.js | VEREENVOUDIGD | Main.Player.PlaceCamera | vaste volgcamregels (formaat/snelheid) vereenvoudigd
camerarecenter.js | AFWEZIG | - | instelbaar terugdraaien
cameraroof.js | VEREENVOUDIGD? | Cutscenes/CutsceneFit | dakhoogte-regel
camerastand.js | VEREENVOUDIGD | Main.Moves (alleen volg/cabine) | afstanden normaal/ver/dichtbij ontbreken
camguard.js | VEREENVOUDIGD | Cutscenes/CutsceneFit | alleen smalle straat; niet tegen boom/voertuig
camjumplog.js | NVT | - | logger
camlean.js | AFWEZIG | - | lean in bochten en FOV bij drift
cammath.js | VEREENVOUDIGD | Main.Player | boom/ellipsoïde-toetsen ontbreken
cammotion.js | VEREENVOUDIGD | Main.Player (Lerp 8/s) | drie dempers vervangen door 1 lerp
camprops.js | AFWEZIG | - | camera wijkt niet voor boomstammen/props
camsafe.js | VEREENVOUDIGD? | Main.Player | vangnet in gebouw: 'camera komt dichterbij' aanwezig
canopies3d.js | VEREENVOUDIGD | tools/Gde.Baker | overkappingen door gebouwenagent
canvastex.js | NVT | - | three.js
casework.js | VEREENVOUDIGD | SideJobs/DeskRun (boa, rechtbank, cabaret) | teksten deels: ca. 50 van 109 lange strings missen (BOA-dialoog, reacties)
cashvan.js | AFWEZIG | - | geldwagen opblazen, €150 + €100/...; kaartmarkering
castoutfits.js | AFWEZIG | (CharacterLook op seed) | cast draagt geen kleding uit personageblad
castskin.js | VEREENVOUDIGD? | CharacterLook | vaste huidtint hoofdpersonen niet nagegaan
chaintrucks.js | AFWEZIG | - | AI-vrachtwagens van productieketen
chaintrucks3d.js | AFWEZIG | - | tekening
channelemblems.js | AFWEZIG | - | emblemen per radiozender
characterdossiers.js | NVT | - | JS-register; alleen ontwerpbron
characterdossiers_base.js | NVT | - | schema
characterdossiers_bible.js | NVT? | - | castingkaarten, ontwerpbron; niet voor speler behalve kleding (zie castoutfits)
characterdossiers_gebied2.js | NVT? | - | idem
characterdossiers_leads.js | NVT? | - | idem
characterdossiers_minor.js | NVT? | - | idem (ca. 930 strings niet in port)
characterdossiers_relations.js | NVT? | - | idem
characterdossiers_story.js | NVT? | - | idem
characters.js | AFWEZIG | - | pauzemenu Verhaal > Personages (93 van 121 strings ontbreken)
chaserlook.js | AFWEZIG | TaskDef.Look = alleen voertuigmodel | uiterlijk/gedrag/kaartmarkering per achtervolgerrol
cityday.js | AFWEZIG | - | lijm gewone dagen + stadsreacties
citydressing.js | AFWEZIG | - | poster/bord/kraam/bankje/buurtfeest verschijnen
citydressing3d.js | AFWEZIG | - | tekening
cityfinds.js | VEREENVOUDIGD | collections.json (30 eierballen), activities.nl.json | locaties en namen wel, verhaaltje/grap per eierbal ontbreekt (32 van 52 strings mist)
cityprops.js | VEREENVOUDIGD | Game/Props, Gde.Baker/Furniture | marktkramen met roep, omafiets/gezonken fiets, studentengroepen, straatvolk niet gevonden
citystate.js | AFWEZIG | - | stadsstand per speler + thuisstanden (aankondigen/doorvoeren); 60 van 62 strings
clearzone.js | AFWEZIG | - | vrije corridors (bv. kartbaan) zonder voetgangers/verkeer/props
clearzonesweep.js | AFWEZIG | - | opruimen
climbrules.js | VOL? | Activities/Rules/ClimbRun | aanwezig
clipwrite.js | NVT | DisplayServer-klembord | 
clockpace.js | VOL | Environment/DayClock | 
clocktext.js | VOL | Ui/Logic/UiFormat | 
clothing.js | VOL? | Sim/Wardrobe (golden-test) | 262 items, 73 sets via export
clothingdata.js | VOL? | data-src/wardrobe/wardrobe.json | slots 15, palet 51, items 262, sets 73
clothinghair.js | VOL | wardrobe.json/BarberPages | 18 van 18 teksten
clothingkit.js | VEREENVOUDIGD? | wardrobe.json | voetbaltenue-niveautabel/opbouw niet nagegaan (1 van 11 teksten)
clothingpreview.js | VEREENVOUDIGD | Wardrobe/FigurePreview | hele figuur i.p.v. preview van het losse stuk
clothingsfx.js | AFWEZIG | sfx.json heeft clothes_rustle/zipper/curtain | niet afgespeeld in C#
cockpit.js | VEREENVOUDIGD | CockpitView | DOM-rand; bus/heli/vliegtuig-sfeerrand niet
cockpitlayout.js | VEREENVOUDIGD? | Driving/CockpitView | indelingen trekker/heli/vliegtuig/machines (voertuigagent)
collectrewards.js | VOL | Activities/CollectionRewards + rewards.json | 52 van 53 teksten
collectrewardslive.js | VEREENVOUDIGD? | GameSession.Modules | kaartje bij beloning niet nagegaan
collision.js | VEREENVOUDIGD | GameWorld/TerrainWorld | doorgangen onder gebouwen (paden door voetafdruk) niet nagegaan
companion.js | VEREENVOUDIGD | Story/StoryStage.Companion | alleen volgen te voet; geen instappen, zwemmen, obstakelontwijking, uitwijken, zitten; verdwijnt in voertuig
companionboard.js | AFWEZIG | - | route om de auto naar passagiersdeur
compileplanner.js | NVT | Prejit | shadercompilatie
compiletarget.js | NVT | - | three.js
containerplan.js | AFWEZIG | - | plaatsing containerlabyrint M13
containerterminal.js | AFWEZIG | - | containerterminal als rekwisieten (container 4471)
contexthints.js | VOL? | Ui/Logic/Hints | kaartjes bij eerste keer aanwezig
controlhint.js | AFWEZIG | - | vaste bedieningsregel tijdens missie/bijbaan/achtervolging
controls.js | VEREENVOUDIGD | Input/ActionCatalog + actions.json (112 acties) | koppeling-bediening ontbreekt; 10 van 59 labelteksten letterlijk
controlsituation.js | VEREENVOUDIGD? | HudModel | treinbesturing-situatie niet gevonden
controlstiles.js | VEREENVOUDIGD | Ui/SettingsPage/RebindScreen | 8 tegels vervangen door herbindscherm
convoy.js | VEREENVOUDIGD | StoryStage.Column + FreightSystem | presentatie-kolom, geen AI-voertuigen die spoor volgen
convoyrules.js | AFWEZIG? | - | afstandsregels per schakel niet gevonden
corridorrail.js | VOL? | Transit/TransitData + network.json | lijnen in network.json; lijnnamen (4 van 5) niet als tekst
countrybuilding.js | NVT | Gde.Baker | kerkgevel-shader (gebouwenagent)
countrycam.js | NVT | - | camera-hulp
countryedge.js | AFWEZIG | - | rand van de data met procedureel land
countryfield.js | AFWEZIG | - | eindeloos Gronings land buiten kaartdata (percelen, sloten, maren, dorpen)
countryglow.js | AFWEZIG | LampField alleen lantaarns | lichtvlekken op erven/dorpen, koplampbundels Ommeland
countrylife.js | VEREENVOUDIGD | TrafficSystem, BirdView | Ommeland-verkeer/fietsers/boten/ganzenvluchten grotendeels niet; alleen vogels en gewoon verkeer
countrymap.js | AFWEZIG? | Map/MapData | procedureel land op kaart n.v.t. zonder countryfield; kaart toont alleen echte data
countrymodels.js | VEREENVOUDIGD | Gde.Baker + AnimalMeshes | boerderijtypes, silo's, molens, turbines, pylonen, gaslocaties, kassen: alleen voor zover uit kaartdata; geen procedurele modellen (ca. 58 bouwers, 0 overgezet op naam)
countryplan.js | AFWEZIG | - | procedurele erven/wierden/dorpen per polderblok
countryrails.js | NVT | - | leuningen van verzonnen bruggen (vervallen)
countryside.js | VEREENVOUDIGD | Countryside/CountrysideSystem.Herds, CountrysideView | vee en wild aanwezig; paardenbouwer, onweerschrik, dorpsgeneratie, verzameling vogels/fowl niet volledig
countrysigns.js | VEREENVOUDIGD | Map/Signposts, Baker scenery (signs/boards) | plaatsnaamborden via export; tekenwerk gebouwenagent
countrywalls.js | AFWEZIG | - | heggen/hekken als lage muren (blokkeren)
crewroles.js | AFWEZIG | - | rollen per stoel, Dienstkaart, stuurman valt weg (0 van 16)
cropcalendar.js | VOL? | CountrysideData + countryside.json (11 crops, 8 tasks) | aantal gewassen in JS niet exact nagegaan
crossingblock.js | AFWEZIG | RailSource kent alleen overweg | wie de trein blokkeert (missiestap)
ctxidentiteit.js | AFWEZIG | - | context-identiteit golf/farming
cuegestures.js | AFWEZIG | - | automatische gebaar-clip per gezegde regel
cullbvh.js | NVT | Godot culling | 
dailyrhythm.js | VOL | Pedestrians/Rhythm | 
daynight.js | VOL? | Atmosphere/LightMood | 9 sleutels van zonnehoogte
dayroutine.js | AFWEZIG | - | gewone dagen en flashbacks (ochtendritueel, buurtpraat...): 129 van 138 strings
deck.js | AFWEZIG? | TouchControls/Input | Steam Deck-profiel niet
deckterrain.js | VEREENVOUDIGD? | Gde.Baker/Roads | brug/tunnelhoogte-meetregels (wereldagent)
decodequeue.js | NVT | TileStreamer | 
decorrules.js | NVT? | - | figuren op zinkende boot
dedupeguard.js | NVT | - | JS-lijstopschoning
departuretimeline.js | VEREENVOUDIGD | Transit/BoardPanel, Boards | tijdlijn-weergave vervangen door bord
derive.js | VEREENVOUDIGD | Gde.Baker | dubbele voetafdrukken/dakstappen/perrondaken/bruggen (gebouwenagent)
deurplaat3d.js | AFWEZIG | - | deurplaten en bellentableau
devflags.js | NVT | Main.Test | dev
devwarn.js | NVT | ErrorLog | 
difficulty.js | VEREENVOUDIGD | Menu/ProfileSystem (3 niveaus, 4 factoren) | 17 opties (policeEscape/Units/Roadblocks, damageTaken, driveAssist, raceAi, qte, timeFactor, targetFactor, football, fines, hints, storyMode) terug naar 4; geen 'aangepast'
difficulty_medals.js | AFWEZIG | - | medaille-eisen schalen per stand
difficultyvote.js | VOL? | ProfileSystem (stemming) | 
disguise.js | VEREENVOUDIGD? | PoliceSystem (verklede ster) | regel 'alleen bij echt zichtbare wijziging' niet nagegaan
districtat.js | VEREENVOUDIGD? | PlacesSystem | 
doelplek.js | AFWEZIG | - | plaatsnaam in bijbaandoel
domupdate.js | NVT | - | DOM
dorpsuitjes.js | AFWEZIG | data-src/progress (alleen prestatie) | dorpsactiviteiten (terras, fietsverhuur, quiz, tennis, boottocht, uitzichttoren, wierde, klok), eieren per dorp; 1 van 58 teksten
downloadlink.js | NVT | Release | webversie
dprwatch.js | NVT | - | 
drachtenrit.js | VEREENVOUDIGD | sidejobs tjalke (ride) | slok-/dronkenschapsregels en dialoog (0 van 14 teksten)
drawpool.js | NVT | multimesh | 
drift.js | VEREENVOUDIGD | Activities/Rules/DriftRun | combo-regels vereenvoudigd (niet volledig nagerekend)
driftrotondes.js | AFWEZIG | - | driftzones bij rotondes buiten de stad
driftzone.js | VOL? | activities.json (3 drift) | 3 zones aanwezig, medailles; spookauto via Ghost
drukte.js | VEREENVOUDIGD | Pedestrians/Rhythm, TrafficSystem | uurverloop per wegklasse/weekdag uit telgegevens niet gevonden
drunk.js | AFWEZIG | - | dronken camera/besturing/geluid na kroegentocht
eatery3d.js | VEREENVOUDIGD | export eatery-punten + SceneryMeshes | terras, menubord, avondramen niet nagegaan (gebouwenagent)
eaterymesh.js | VEREENVOUDIGD? | SceneryMeshes | idem
echtedienst.js | VEREENVOUDIGD | Transit/TransitData, TrainTimetable | echte bus-/treindienstregeling offline: trein wel, bus-dienstregeling niet nagegaan
echtedienstlijm.js | VEREENVOUDIGD? | TransportHub | 
echteplekken.js | VOL? | data-src/places/export | padel/golfplekken geëxporteerd
edgeclasses.js | AFWEZIG | - | tabel randklassen percelen (hoogte, collision, kleur)
edgefade3d.js | AFWEZIG? | - | zachte LOD-rand
edgeguard.js | AFWEZIG | - | wereldrand-waarschuwing en keer-om-scène
edgescene.js | AFWEZIG | - | 2 scènesoorten, 10 teksten
eerstekeer.js | AFWEZIG | - | eerste-keer-grapjes (0 van 10)
eggcrates3d.js | AFWEZIG | - | 60 eieren in kratten
eggspeed.js | AFWEZIG | story M09 (signal eggs) | eiermeter/snelheidsgrens ontbreekt
eierbal_rules.js | AFWEZIG | - | eierbal uit koelkast thuis
eigenslaap.js | AFWEZIG | - | eigen voertuigen laten inslapen
elevation.js | VOL? | Terrain/TerrainWorld + Baker (HEIGHTS) | wereldagent
emergency.js | VOL? | Services/EmergencySystem | ToggleSiren aanwezig
ending.js | VEREENVOUDIGD? | Story/Calendar | 'spel echt uit' (finale + alle missies + uitdagingen) niet gevonden
enginesputter.js | AFWEZIG | - | sputteren onder 40% gezondheid
entrancecheck.js | NVT | - | audit-tool
erfgebouwen3d.js | AFWEZIG | - | erfgebouwen en wagens (gebouwenagent)
etalage.js | AFWEZIG | - | brekende winkelruit (kogel/voertuig >=5 m/s)
etalage3d.js | AFWEZIG | - | beeld
eten.js | VEREENVOUDIGD | economy items.json (10 food), ShopSystem | 10 van 14 toonbankartikelen; koek, kauwgom, Kötbullen e.a. missen; vis-voorraad niet nagegaan
evenementen.js | VOL? | data-src/services/agenda.json | 13 events, 7 soorten, 23 van 24 teksten
evenementen3d.js | VEREENVOUDIGD | Services/ServiceMeshes | props vereenvoudigd
evenementenact.js | AFWEZIG? | ServicesView | marker per evenement van vandaag niet gevonden
evenementenlive.js | VEREENVOUDIGD | AgendaSystem/ServicesView | menigte-/geluidsregels vereenvoudigd
evenementtaken.js | VOL | Activities/EventTasks, Agenda | 17 van 17
eventrules.js | VOL | Services/IncidentRules/System | 24 van 24
examenvlucht.js | AFWEZIG | - | elke 3e vlucht examen (0 van 7)
explorationlive.js | VEREENVOUDIGD | Progress/ExplorationSystem | haken aanwezig; 0 van 5 meldteksten
facilities.js | VEREENVOUDIGD | FuelStations, places/export, scenery | ziekenhuis/huisarts/apotheek/garage als game-objecten alleen kaartpunten
fansjaal.js | AFWEZIG | - | sjaal bij voetgangers op wedstrijddag
farcrowd3d.js | VEREENVOUDIGD | CharacterRenderer (LOD) | verre menigte vereenvoudigd
farlod.js | VEREENVOUDIGD | Gde.Baker/Horizon, TileStreamer | wereldagent
farprops.js | VEREENVOUDIGD | Horizon/instances | verre props vereenvoudigd
fasttravel.js | VEREENVOUDIGD | Transit/TravelOptions, MapSystem | halte/station/taxistandplaats instappen; 1 van 4 weigerredenen
fasttravellive.js | VEREENVOUDIGD? | GameSession.Transport/RideCard | 
fatbikedodge.js | AFWEZIG | story M08 = alleen 'ga naar' | golfpatronen fatbikes ontwijken volledig weg
fatbikeplanner.js | AFWEZIG | - | idem
fatbikerider.js | AFWEZIG | - | idem
fattrail3d.js | AFWEZIG | - | vetspoor tankwagen
faunagrid.js | AFWEZIG | - | waarnemingsdichtheid per km (fauna_grid.json)
faunainstances3d.js | AFWEZIG | - | kievit, grutto, ooievaar, lepelaar, vlinders, libellen, vleermuizen
featurereveal.js | AFWEZIG | - | geleidelijke onthulling van menu/kaart
featurerevealrun.js | AFWEZIG | - | idem
fieldmaplayer.js | AFWEZIG | - | kaartlaag gedeeld veld
fieldsite.js | AFWEZIG | - | keuring akkerplek
fieldwork.js | AFWEZIG | (WorkSection is netwerk) | samen aan één veld (vakken, maatschap)
fierljep.js | VEREENVOUDIGD | Activities/Rules/SideLineRuns | NPC-sprong/kantelfysica als duel van 3 sprongen; vrij fierljeppen niet
finance.js | AFWEZIG | - | kasboek inkomsten/uitgaven
finitesweep.js | NVT | - | JS NaN-vangnet
first_days_data.js | VEREENVOUDIGD | data-src/story (h1x 5/5, h2x 7/7, h4x 6/6) | stappen 18 van 18 in data; ca. 98 van 156 lange strings (o.a. reisscène/leadteksten) niet letterlijk
firstperson.js | VEREENVOUDIGD | Main.Moves EyeCamera | basis aanwezig; bob/fov-regels niet volledig
firstpersoncam.js | VEREENVOUDIGD | Main.Moves | idem
firstpersonhands.js | AFWEZIG | - | eerste-persoonshanden en wapen
firststeps.js | VEREENVOUDIGD | Ui/Logic/Hints | oefenronde-regels deels
fjordcijfers.js | VEREENVOUDIGD? | Business/SnackWagonSystem | omzetgroei per upgrade niet nagerekend
fjordgast.js | VEREENVOUDIGD | SnackWagonSystem | snackwagen per speler; teksten 2 van 5
fjordtrain.js | AFWEZIG | - | goederentrein waarop Fjord geladen wordt (H16)
flat_location.js | VOL | cutscenes export / convert.mjs | 
flatbuilding.js | AFWEZIG | - | torenmodel (gebouwen/interieuragent)
flatgeluid.js | AFWEZIG | - | kamertoon boven in toren
flathal.js | AFWEZIG | - | lifthal
flatlook.js | AFWEZIG | - | lekke band zichtbaar + scheeftrekken (voertuigagent)
flatnav.js | AFWEZIG | - | trap/lift, aanbellen, kloppen, eigen woning kiezen (1 van 9)
flatplan.js | VEREENVOUDIGD | Street/HomeRoomView (homeplans flat) | plattegrond als los kamerbeeld, niet in toren
flavour.js | VEREENVOUDIGD | Services/Geometry, audio | vaste plekken; Krolbrug-grapjes/ring-GPS grotendeels niet
flavour3d.js | AFWEZIG | - | billboards, Krolbrug-omleiding, picknick, Peerd, vlaggen, bloemenmarkt
flavourlines.js | VEREENVOUDIGD | audio/places text | 26 van 117 teksten
fleetdata.js | VEREENVOUDIGD | Vehicles/TrafficLooks | vlootverdeling vereenvoudigd (voertuigagent)
flightrules.js | VEREENVOUDIGD? | Craft/PigeonSystem | prop-raakhoogte
flightview.js | AFWEZIG? | TileStreamer | zichtregels hoog vliegen
flitspaal.js | VOL | Police/SpeedCamera + PoliceSystem | 12 palen, waarschuwing en daarna boete; paal kapot
flitspaalrules.js | VOL? | PoliceRules | marge/cooldown; vaste limiet zonder bord aanwezig
flitsrecord.js | AFWEZIG | - | snelheidsrecord per paal
flitsrecordlive.js | AFWEZIG | - | idem
floatingorigin.js | VOL | Main.Player _originX | 
focusbehoud.js | NVT | Godot focus | 
fogmask.js | VOL? | Map/FogMask | 100 m-raster
fogmasklive.js | VOL? | Map/MapSystem | 
fogshare.js | AFWEZIG | - | kaart delen (0 van 6)
footfeel.js | VEREENVOUDIGD | Audio/Pure/Footsteps | insluip/uitloopversnelling van lopen niet gevonden
forsaledraw.js | VEREENVOUDIGD | Economy/ForSalePages + Pictures | canvaslaag vervangen door eigen kaart
forsalemap.js | VEREENVOUDIGD | ForSalePages | op aparte pagina, niet als kaartlaag; standen/legenda 1 van 5 teksten
fouttoast.js | NVT | ErrorLog | 
foutvertaling.js | VEREENVOUDIGD? | ErrorLog | vertaaltabel voor bekende fouten ontbreekt (0 van 14)
framebudget.js | NVT | FrameProbe | 
framecap.js | AFWEZIG | - | zuinige modus fps-limiet
framesafe.js | VEREENVOUDIGD | ErrorLog | per-systeem vangnet niet nagegaan
framesafetekst.js | AFWEZIG? | - | kaart bij blijvend falen
framesystems.js | NVT | Simulation | 
freeplayphone.js | AFWEZIG | PhoneSystem | wachtrij voor toevallige telefoontjes/appjes in vrij spel
freeswap.js | VEREENVOUDIGD | StorySystem SwitchCharacter | wisselen zonder blokkaderegels (sterren, missie, voertuig)
freightchain.js | AFWEZIG | FreightSystem is andere vrachtcarrière | lading boer/snackwagen -> schip/vrachtwagen -> ontvanger
freightdock.js | AFWEZIG | - | laadplekken/deur-achteruitrijden
freightlive.js | AFWEZIG | - | lijm (1 van 10)
funlines.js | VOL? | audio export (radio/barks) | 52 van 60
furniture.js | VEREENVOUDIGD | HomeSystem (7 meubels), HomeDesignPages | 9 -> 7 (prikbord, frituur weg); productnamen/omschrijvingen (132 van 133), perks, bouwpakket 238 schroefjes, tv-missies, slaapmenu wekker, kasboek, koelkast ontbreken
gait.js | VEREENVOUDIGD | CharacterRenderer/Rig | bocht-lean, blik, glimp niet gevonden
gastcabine.js | AFWEZIG | - | cabine-HUD gast op trein
gastinteractie.js | VEREENVOUDIGD? | LanGame/HostRules | E-route per staat niet nagegaan (0 van 18)
gastnaam.js | AFWEZIG? | - | ster-melding met gastnaam
gastreset.js | VEREENVOUDIGD? | Net/HostSession | opruimen bij sessie-einde niet nagegaan
gdt.js | VOL | World/Gdt.cs, BakedTile | 
gebabbel.js | AFWEZIG | - | opgevangen gebabbel per streek/tijd/weer: 1 van 277 regels
gebieden.js | VEREENVOUDIGD | Progress/ExplorationSystem, places | veroveren aanwezig; huis/titels/beloningszinnen 7 van 27
gebiedenbronnen.js | VEREENVOUDIGD | ExplorationSystem | bronnenlijst niet volledig nagegaan
gebiedenkaart.js | AFWEZIG | Map/MapPainter | kaartlaag 'Veroverd' met echte grenzen
gebiedenlive.js | VEREENVOUDIGD? | GameSession.Exploration | 
gebiedtoestand.js | AFWEZIG | - | 4 toestanden van een gebied op kaart
geheimen.js | VEREENVOUDIGD | City/CollectiblesView (8 spots) | interacties (geheime kamer achter deur, UFO 's nachts, Peerd, automaat, bankje, eendjes, fiets in boom) ontbreken: alleen rondzweven/oprapen; 33 van 41 teksten
geoframe.js | VOL? | places/export (RD) | 
geojobs.js | NVT | - | workers
geokernels.js | NVT | - | 
geomerge.js | NVT | - | 
geoplain.js | NVT | - | 
geoworker.js | NVT | - | 
gepaktinzet.js | AFWEZIG? | PoliceSystem BustFine | buit/inzet verlies naast boete niet gevonden
gerechten.js | AFWEZIG | - | elk gerecht eigen effect + verkoperadvies (0 van 22)
gesprekspoort.js | AFWEZIG | - | leestijd 'geen timer'
gestureonce.js | AFWEZIG? | Choreography | 
getij.js | AFWEZIG | - | getij Waddenkust
getij_constanten.js | AFWEZIG | - | harmonische constanten
getij_harmonisch.js | AFWEZIG | - | hoeksnelheden
gevaarlijst.js | VEREENVOUDIGD? | HostRules/Police | straat reageert per speler: per-speler verstoring aanwezig (PedestrianDisturbance), richten/groeten niet nagegaan
gewasmarkt.js | AFWEZIG | FarmSystem vaste PricePerKg | dagprijs ±20% per gewas
ghostmesh.js | VOL? | Activities/GhostCar | 
ghostreplay.js | VOL? | Activities/Ghost | 
glider.js | VOL? | Craft/GliderSystem | vliegagent
glider3d.js | VEREENVOUDIGD? | VehicleModels | voertuigagent
glyphs.js | VOL? | Input/Glyphs | 
goal.js | AFWEZIG | (kaartwaypoint via MapSystem) | eigen 'Doel' (missie/minigame/baan/uitdaging) met baken
goal_compass.js | VOL | Ui/Logic/Bearing, CompassView | 
goalreach.js | VEREENVOUDIGD? | MapSystem | speld in gebouw regel
goaltext.js | AFWEZIG? | HudModel | werkwoord per vervoer
gokdata.js | AFWEZIG | - | kioskkansen en prijzen (kraslot)
golven.js | AFWEZIG | - | golven en kielzog
goodwill.js | AFWEZIG | - | positieve hefbomen snackwagen tegen Jelle (0 van 11)
gpudiag.js | NVT | - | WebGL
gpuherstel.js | NVT | - | 
gpuherstelinfo.js | NVT | - | 
gputimer.js | NVT | - | 
graphgate.js | NVT | - | 
greenery.js | VEREENVOUDIGD | tools/Gde.Baker/Furniture | boomsoorten/kroonvormen vereenvoudigd (wereldagent)
greenwater.js | VEREENVOUDIGD? | Baker/Ground | water boven groen
grenzen.js | VOL? | places/export + Places/Areas | 
groepinvoer.js | VEREENVOUDIGD? | Net | 
groepsbonus.js | VEREENVOUDIGD | StorySystem/JobSystem | +50% per extra lid aangetroffen in deel van de systemen; niet overal
groepwarp.js | AFWEZIG? | StoryCarried | gast meenemen bij warp/reisscène niet gevonden
grotegarage.js | AFWEZIG | - | dichtstbijzijnde niveau-3-garage met afstand en waypoint
groundcolor.js | AFWEZIG | - | grondkleur uit luchtfoto
groupclock.js | VEREENVOUDIGD | VotePanel/ClockSystem | groepsstemming aanwezig; regels bij verschillende groepen niet
groupscene.js | AFWEZIG | - | scènes/pauzes per groep
gtfsfetch.js | VOL | Transit/Live/GtfsReader, HttpLiveSource | 
guestpaint.js | VEREENVOUDIGD? | EconomyMessages respray | kleurkeuze door gast niet nagegaan
guestsave.js | NVT | - | JS-opslaghulp
gunfirerules.js | VEREENVOUDIGD | PoliceSystem/CombatSystem | sterren direct bij schot zonder getuige niet gevonden
gunfx3d.js | VEREENVOUDIGD | Combat/CombatEffects | inslag per materiaal en kogelgaten vereenvoudigd
haarkleur.js | VOL? | CharacterLook | 
haltefiguren.js | AFWEZIG | - | reizigers bij bushalte
haltefiguren3d.js | AFWEZIG | - | 
haltepos.js | VEREENVOUDIGD? | Transit/TransitScene | plaatsing naast rijbaan niet nagegaan
handprops.js | AFWEZIG | - | voorwerpen in de hand (eten, drinken, bellen, tas)
haptics.js | VEREENVOUDIGD | Input/Vibration + haptics.json | profielen via data; regels per situatie deels
headphones.js | AFWEZIG | - | koptelefoon
heatcooldown.js | AFWEZIG | - | cooldown na spuiterij/platen
herdchores.js | AFWEZIG | - | kudde Zeldenrust en dagelijkse verzorging
herdview.js | AFWEZIG | HerdSystem niet in Gde.Game | eigen vee zichtbaar op weide (max 12)
herdview3d.js | AFWEZIG | - | idem
heritagearea.js | VEREENVOUDIGD | Baker scenery (monumentdecor Bourtange) | monumentregels (geen verkeer/moderne meubels, historische gevels, lantaarns, geluid) ontbreken
herkansing.js | AFWEZIG | - | herkansen met één toets op uitslagkaart
herkenningsalbum.js | VEREENVOUDIGD | Progress/CollectionPages | album aanwezig; dichtstbijzijnde-niet-gevonden niet nagegaan

## 2. Tellingen

| oordeel | aantal | waarvan met ? |
|---|---|---|
| VOL | 44 | 30 |
| VEREENVOUDIGD | 118 | 35 |
| AFWEZIG | 157 | 15 |
| NVT | 54 | 7 |

Data-tellingen (godot van JS; strings = lange JS-teksten die letterlijk in godot/text of data-src staan, dus een ondergrens-indicatie):

| categorie | port van bron |
|---|---|
| autopraat (banterlines) | 2 van 303 (feitelijk 0) |
| gebabbel per streek | 1 van 277 |
| dagroutines/flashbacks (dayroutine) | 9 van 138 |
| Personages-teksten (characters) | 28 van 121 |
| Beppe: boog / bezoek / eerbetoon | 1 van 63 / 1 van 55 / 2 van 26 |
| stadsstand (citystate) | 2 van 62 |
| eierbalverhaaltjes (cityfinds) | 30 van 30 plekken; ca. 20 van 52 strings |
| BOA/rechtbank/cabaret (casework) | ca. 59 van 109 |
| meubels | 7 van 9; meubelteksten 1 van 133 |
| dorpsuitjes | 1 van 58 |
| gerechten | 0 van 22 |
| flavourlines / funlines | 26 van 117 / 52 van 60 |
| geheimen | 8 spots; teksten 8 van 41; interacties 0 |
| toonbank-eten | 10 van 14 |
| moeilijkheidsopties | 4 factoren van 17 opties |
| collecties | eierballen 30, kunstwerken 100, herkenningspunten 574, uitkijkpunten 6, wrakvondsten 3, geheimen 8 (geladen en getoond) |
| verzamelbeloningen | 52 van 53 teksten |
| kalender / events / evenementtaken / evenementen | 37 van 38 / 24 van 24 / 17 van 17 / 23 van 24 (13 events) |
| kleding | 262 items, 73 sets, 15 slots (export + golden-test) |
| H1/H2/H4-diepte | 18 van 18 stappen |
| sfx | 193 basisnamen, ca. 104 niet letterlijk in C# (deel dynamisch) |
| medailles/drift | drift 3 van 3 zones; rotondes buiten de stad 0 |

## 3. Grootste verliezen

1. Pratende wereld: banter Tammo/Tessa (ca. 300 regels), gebabbel (277), contactreacties (20), herkenning door bewoners (12), toevallige telefoontjes: alles weg.
2. Beppe: 11 modules (huis, tuin, bankje, bezoeken, boog, gesprek), ca. 140 teksten, 0 gameplay.
3. Levende stad: gewone dagen (ca. 130 strings), stadsstand en zichtbare veranderingen (ca. 60), dorpsuitjes (ca. 57 teksten, 10+ activiteiten), Personages-pagina, buurtkarakter.
4. Missiemechanieken vervangen door "ga naar"/timing: fatbikes ontwijken (M08, 3 modules), eiermeter en kratten (M09), receptvolgorde (M25/26), containerterminal (M13), goederentrein (H16), aan-/uitstappen en hulpaanbod.
5. Economie/banen: vrachtketen tussen loopbanen (3 modules), streekmarkt en gewasprijs, beleidswinkel, goodwill, geldwagen, kasboek, samen op een veld, vee zichtbaar, crewrollen.
6. Ommeland buiten de kaartdata: eindeloos platteland, erven/dorpen, heggen, ganzen/boten/verkeer, fauna uit waarnemingen (kievit, grutto, vlinders, vleermuizen), getij en golven, wereldrand-scènes.
7. Instellingen en comfort: moeilijkheid 17 opties naar 4, hulp alleen extra tijd, zuinige modus, camerastanden ver/dichtbij, lean/terugdraaien, bedieningsregel, onthulmenu.
8. Geheimen en verzamelen: 8 geheimen zonder interactie (kamer, UFO-nacht, automaat...), eierbalverhaaltjes, herkansen, flitsrecords, kaartlaag Veroverd, kaart delen.
9. Thuis en flat: toren/lift/aanbellen/deurplaten, meubelperks, tv-missies, koelkast, wekker.
10. Game feel/geluid: galm, doppler, hartslag, straatmuzikant, barmuziek, reactiekreten van de hoofdpersonen, eerste-persoonshanden, voorwerpen in de hand, koptelefoon, dronkenschap, brekende etalages, sputterende motor, grote moment-stempels (1 van 4).

## 4. Herstelpakketten

| pakket | JS-bronnen | doelmap | omvang |
|---|---|---|---|
| P1 Praten in de wereld | banter*, gebabbel, bellenreactie, bekenden*, freeplayphone, gevaarlijst | Simulation/Pedestrians + Game/Dialogue, text/pedestrians, data-src/audio | M |
| P2 Beppe | beppe_* (11) | Simulation/Story (eigen Beppe-map), Game/Story | L |
| P3 Levende stad | dayroutine, cityday, citystate, citydressing*, characters, buurtmix, doelplek | Simulation/Progress (nieuw City), Game/City, Game/Menu | L |
| P4 Missiemechanieken | fatbike*, eggspeed, eggcrates3d, bakeround, container*, fjordtrain, crossingblock, assist*, balles, chaserlook | Simulation/Story, Game/Story | L |
| P5 Economie en banen | areamarket, gewasmarkt, freight*, binnenvaart*, beleidswinkel, goodwill, cashvan, finance, fieldwork, fieldsite, fieldmaplayer, herd*, chaintrucks*, crewroles, boer* | Simulation/Economy en Business, Game/Economy, Game/Countryside | L |
| P6 Dorpen en thuis | dorpsuitjes, furniture, eten, gerechten, gokdata, eierbal_rules, flatnav/flathal/deurplaat3d | Simulation/Economy/Home*, Game/Interiors, Game/Street | L |
| P7 Ommeland en natuur | country* (field, plan, edge, walls, glow, life), edge*, faunagrid, faunainstances3d, getij*, golven, groundcolor | tools/Gde.Baker, Game/Countryside | L |
| P8 Instellingen, camera, HUD | difficulty*, camera*/cam*, framecap, controlhint, featurereveal*, attention, herkansing, bigmoment, eerstekeer | Game/Ui, Game/Settings, Main.Player/Moves, Menu/ProfileSystem | M |
| P9 Verzamelen en kaart | geheimen, cityfinds, gebiedenkaart, gebiedtoestand, fogshare, flitsrecord*, goal, driftrotondes, altmarker | Game/City, Game/Map, data-src/activities | M |
| P10 Vervoer en straat | boarding*, haltefiguren*, etalage*, blokseinen, clearzone*, eigenslaap, heatcooldown, examenvlucht, bewegen*, bewegingsbonus | Game/Transit, Simulation/Transit, Vehicles | M |
| P11 Audio en figuurgevoel | audio (rest), clothingsfx, castoutfits, handprops, headphones, firstpersonhands, drunk, enginesputter, cuegestures, fansjaal | Game/Audio, Game/Characters | M |

Overlap: P4 en P2 raken beide Simulation/Story (aparte bestanden per missie); P6 en P9 delen data-src. Gebouwen, voertuigen en personages/animaties zijn hier alleen kort genoemd (andere agents).

