# Verliesanalyse deel traffic_street

Statisch nagegaan (niets gebouwd of gestart). `?` = oordeel (deels) op naam/kop.

## 1. Per module

module | oordeel | godot-tegenhanger | wat ontbreekt
--- | --- | --- | ---
aimassist.js | AFWEZIG | - | soft-lock met RMB (kegel 0,45/0,8 rad, 34 m), doelwissel met veeg, heupschot-bijbuiging 4°, camera-trek: niets. Alleen vizier en scope
ammorules.js | VEREENVOUDIGD | ShopSystem, EconomyMath, CombatSystem.Cycle | bijvulwinst, deelprijs en wapenresale aanwezig; vestResale, voorkeur-terugval en slotmeldingen ontbreken
breakables.js | AFWEZIG | - | omver te rijden/breken straatmeubilair (massa, breakSpeed, heggen remmen, respawn 180 s, kogels op props, lopen tegen props): geheel weg
bridgefixes.js | AFWEZIG | - | game/bridge_fixes.json (12 correcties) wordt door de baker en het spel niet gelezen
bridgehit.js | AFWEZIG | - | schip tegen dichte/lage brug: dekschade, rompschade, terugduwen
bridgehitworld.js | AFWEZIG | - | idem, de wereldkant (boegcontrole, schadebeeld)
bridgerails.js | VEREENVOUDIGD | tools/Gde.Baker/Roads.cs Deck | alleen getekende rail bij brugdek; geen 2 m-secties, niet breekbaar (botsing voor lopers nog niet nagegaan)
combat.js | VEREENVOUDIGD | Gde.Simulation/Combat/CombatSystem* | kern (slag, combo, schot, werpen, blok, pvp) aanwezig; geen schoten als vergrijp (gunfire 70, max. sterren), geen meleeLock, geen camera-kick per wapen, geen inslaggeluid per materiaal/prop, geen voertuigschade door slaan (voor zover gezien)
combateffect.js | NVT | - | lokale doorgeefstate voor three-render; events in de port
combatfeel.js | VEREENVOUDIGD | CombatMath.Steadiness, CombatHud.HitMark | spreiding en hitmarker aanwezig; kickFactor, markering op de inslagplek (wereld) en net-begrenzing ontbreken
crime.js | VEREENVOUDIGD | Police/PoliceRules, PoliceSystem.Offence | heat 130/220/7 en witness ok; 5 soorten i.p.v. 11 (ontbreken pedHit 45, pedKill 130, copHit 100, drunk 40, tunedMoped 30, cashVan 120/60, gunfire 70); speeding wordt nergens gepubliceerd; 2e-getuige-schotster en bekendheid na arrestatie ontbreken; elke botsing (ook muur) telt als politiewagen geraakt
crowd.js | AFWEZIG | - | publiek met 8 looks bij races, minigames, cutscenes en missies (voetbalstadion heeft eigen publiek)
crowdplan.js | AFWEZIG | - | plaatsing, reactie, lod en budget van publiek
gore3d.js | VEREENVOUDIGD | Combat/CombatEffects, CyclistView | alleen bloeddeeltjes en een plas; geen uiteenspatten >45 km/h, brokken, spatten op auto's (48), sporen, bloedende lijven, dieren/veren
goresync.js | VEREENVOUDIGD | Multiplayer/Replication | val van fietser is wereldevent; gore-queue voor aanrijding/klap niet (bestaat niet); netkant nog niet nagegaan
inbraak.css | VEREENVOUDIGD? | Interiors/InteriorController | lockbalk bestaat als eigen Godot-UI
inbraak.js | VEREENVOUDIGD | Interiors/InteriorSystem*, InteriorController | forceren, pick, schop, buit, bewoner aanwezig; meter-UI, neerleggen/appartement-gang nog niet gezien
inbraakburen.js | VOL | InteriorSystem.Tick (Neighbours) | geheugen, max, buurtcel en meldingen aanwezig via data
inbraakgesprek.js | VOL | BurglaryRules.TalkFee/ResidentType, TalkOut | boete, typen en reputatie aanwezig
inbraakmeter.js | AFWEZIG? | - | meter "wat de bewoner denkt" en deursignaal met leugenkans 1/6 niet gevonden in Gde.Game
inbraakregels.js | VOL | Interiors/BurglaryRules.cs | lawaai, pick (3 pennen), schopkans, bewonerfasen, buit, naklank in code/data nagegaan op hoofdlijnen
inbraaktas.js | VOL | InteriorSystem (Bag, GetAway) | tas, veilig/verloren, afstand; TAS_CAP niet los nagegaan
inbraakuitkijk.js | VOL | LookoutSignal + LookoutRules | afleiden en waarschuwen aanwezig
inbraakuitkijklive.js | VOL? | InteriorController, LookoutSignal | toetsen/haken aanwezig
junctions.js | VOL? | Traffic/TrafficMap (gebakken junction-rijen) | regels uit de JS-wereldbouw geladen; autoSignals komt mee in de tegels
lightcurve.js | VOL | Atmosphere/LightMood.cs | monotone kubische kromme, 9 sleutels
lightpatch.js | NVT | - | three.js-shaderoptimalisatie
lightphase.js | VOL | TrafficSignals.PlaceHash | zelfde FNV-hash en offset
lijnbussen.js | AFWEZIG | - | speler rijdt de echte lijndiensten met het AI-verkeer: niet; BusSystem en bijbaan staan los
lijnloon.js | VEREENVOUDIGD | SideJobs/TimetableRun | loon is vast n*11+opTijd*5 met comfortfooi i.p.v. 0,2/s geplande duur × netheid + 20% kaartjes
livebussen.js | VOL | Transit/Live/LiveBuses, GtfsReader | 35 m koppelafstand en lezer aanwezig; max. 3 nabij niet nagegaan
livestock.js | VEREENVOUDIGD | Business/HerdSystem + data-src/business/herds.json | 3/3 soorten en prijzen; zichtbare dieren (max 12) en klus-voerbonus niet gevonden
livetrains.js | VOL? | Transit/Live/LiveTrains | vertraging en uitval
meleecombo.js | VOL | CombatSystem.Swing + rules.json combo | 0,8 s, 1/1,15/1,4, +0,2 knock
meleecrime.js | VEREENVOUDIGD | CombatSystem.Attacks | vergrijp alleen bij treffer; sparen van eigen auto niet van toepassing (slaan beschadigt geen voertuig)
npcinstap.js | AFWEZIG | - | taxiklant/passagier stapt zichtbaar in en uit
over.js | AFWEZIG | - | "Wat is er nieuw"/changelog in menu niet gevonden
overlastronde.js | VEREENVOUDIGD | Phone/PhoneServices (WatchRound) | 5 punten, 900 s, €12 ok; geen bonus €25, geen 12 meldingen en 5 boekje-artikelen, willekeurige ring i.p.v. 5 benoemde wijken, min/max-afstand
overlastrondelive.js | VEREENVOUDIGD | Transit/PhoneDesk, TransportHub | bellen en stoppen ok; alleen "plek n" melding
overlayhold.js | NVT | - | DOM-specifiek
overlayrules.js | VEREENVOUDIGD? | Ui/Logic/Notices (?) | wachtrangorde resultaatkaart/keuzepaneel niet 1-op-1 gezien
ovhint.js | AFWEZIG | - | OV-/taxihint van het andere personage bij ver doel
ovhintlines.js | AFWEZIG | - | 5 regels
ovhintlive.js | AFWEZIG | - | kaart met naam + stand per apparaat
ovkaart.js | AFWEZIG? | MapScreen (alleen knoppen) | lijnweergave op de kaart bij bestemmingskeuze
ovmissie.js | AFWEZIG | - | bus-/treindienst starten bij elke halte/elk station (menu, kaarten); alleen cabine overnemen en 1 busbijbaan (6 haltes)
ovopties.js | VOL? | Transit/TravelOptions | prijzen trein 4-8, bus 3, taxi; vier vervoerswijzen
pedalfeel.js | VEREENVOUDIGD? | Vehicles/Physics, Input (?) | analoge pedaal-/stickcurves niet op naam gevonden; voertuigagent
pedcat.js | VEREENVOUDIGD | PedestrianSystem AgeGroup | FOUT: port heeft Child (12% overdag) terwijl JS geen minderjarigen kent (besluit 19-12); loophulpmiddelen (stok/rollator) ontbreken
pedconst.js | NVT | - | constanten
pedestrians.js | VEREENVOUDIGD | Gde.Simulation/Pedestrians/* | wandelen, vluchten, filmen, bellen, groeten aanwezig. Ontbreekt: aanrijden van voetgangers door voertuigen (worden alleen opzij geduwd), meerijders/bestuurder uitwerpen, fietser-eraf door voetganger-logica, eigenaar claimt auto terug, natspuiten-reacties (6+3 regels), boot groeten, fietsbel, uitgaans-/kerk-/eventgroepen (VENUE 14, EVENT), schreeuw-/diefstal-/agentregels deels
pedfade.js | AFWEZIG? | - | in-/uitfaden van voetgangers
pedgeom.js | NVT | - | hulpfuncties; equivalenten in WalkNetwork/World.Clear
pedgreet.js | VOL | PedestrianSystem.Reactions | 2,2-7 m, 4,5 m/s, 7 s, 90 s; kans 0,45 per check i.p.v. 0,16 (getal wijkt af)
pedhorn.js | VEREENVOUDIGD | Reactions (Horn) | opzij en mopperen; kegel 20°/3-16 m en 6 eigen regels vs 3
pedleeftijd.js | VEREENVOUDIGD | PedestrianSystem.Population.PickAge | alleen uur; geen plek/weekdag/buurtverdeling; bevat kinderen
pedlook.js | VEREENVOUDIGD | Actors/Characters (personagesagent) | uiterlijk per leeftijd deels
pedlooks.js | VEREENVOUDIGD? | Characters/PersonStyle | 12 shirt-/5 huidkleuren niet 1-op-1 nagegaan
pedroutes.js | VEREENVOUDIGD | WalkNetwork, Rhythm, Separation | bestemmingen, ritme, metgezellen, spreiding ok; vaste bewoners en daggroepen op locaties ontbreken
police.js | VEREENVOUDIGD | Police/PoliceSystem, PoliceUnits, Game/Police/PoliceView | zoeken, arrest, boetes, heli, motor, interceptor, versperring ok. Ontbreekt: schieten vanaf 3 sterren, rammen, boten (2+), pantser op 5 sterren (0,85/0,6), ommeland-rijden op wegen eigen logica, versperring 2-4 auto's + 2 agenten (nu 2 auto's), OV-/zoekhints. Van IPoliceSurroundings zijn 2 van 10 methoden ingevuld (geen WitnessNear, Appearance, CannotBeArrested, ExemptFromSpeeding, ArrestIsFree, Pressure, IsNight, IsCountry)
police/copfoot.js | VEREENVOUDIGD | PoliceUnits (Foot) | agent loopt/zoekt; geen grijpen (1,2 m, struikelen), geen adem/sprintuitputting, geen verspreiding (11 constanten)
police/ommeland.js | VEREENVOUDIGD | PoliceUnits + CountryTargets | dode tak: IsCountry nooit ingevuld; geen veldsprint/wachten in het Ommeland
police/pursuitrules.js | VEREENVOUDIGD | PoliceRules/PoliceUnits | afsnijden, zoekpunt, moeilijkheid ok; nachtdichtheid dood (IsNight niet ingevuld); getuigenkegel 75° en luid/stil ontbreken
police/raamboete.js | AFWEZIG | - | boete aan het raam (12 s, weigeren >40 km/u)
police/zichtkegel.js | VEREENVOUDIGD | PoliceRules SeeRange 55/32 | zicht ok; kegels op kaart en 6 boetes (voetpad 40/25, fietspad 30, rood 45, dronken 120, snelheid 60) ontbreken
police/zoekcirkel.js | VOL | Game/Police/PoliceView | 24/11/260 m
police/zoekcirkel3d.js | VOL | PoliceView | ring
policecones.js | AFWEZIG | - | zichtkegels van agenten op de minimap
policedrop.js | VOL | CombatSystem.Drops (police) | pistool valt, oppakken = vergrijp (Theft i.p.v. eigen reden)
policemounts.js | AFWEZIG | PoliceUnits (alleen uitstappen) | politie op de fiets en te paard, holdUnit/bolt
policetips.js | AFWEZIG | - | eenmalige uitleg kwijtraken
propclear.js | AFWEZIG | - | losse-props-vrijhoudregel; props zelf grotendeels niet gebakken
propfilter.js | AFWEZIG? | - | weg-/water-/spoorfilter voor kit-props; niet in export gebruikt
propgrips.js | AFWEZIG | - | greeptabel voorwerpen in de hand (personagesagent)
propmodels3d.js | VEREENVOUDIGD | ServicesView Prop, Props.cs | alleen de props van straatscènes en ca. 30 instanties; gedeelde bouwers (84 props) niet
propregister.js | AFWEZIG | - | register van 84 props (LOD, maten, gebruik in wereld én cutscene)
ragdoll.js | AFWEZIG | CyclistView (dozen-ragdoll), clip Down | Verlet-ragdoll 14 deeltjes voor alle personen, opstaan voor/achter, botsen met gebouwen/auto's/water
ragdollmodular.js | AFWEZIG | - | ragdoll op 22-bots skelet
ragdollrest.js | AFWEZIG | - | liggend lijf rust op oppervlak
residents.js | AFWEZIG | - | 72 vaste bewoners, 7 archetypen, naam/huis/werk/rooster, kennissen
roadaccess.js | VEREENVOUDIGD | Map/MapSystem, NavGraph Access | toegang per voertuig; geen kaartmodus-zoom/"niet voor jou", marktfietsregels, offenceOf
roadbudget.js | NVT | - | JS-framebudget
roadclosures.js | AFWEZIG | - | 74 dichtgezette wegstukken (verkeer, GPS)
roadclosures3d.js | AFWEZIG | - | 74 slagbomen met botslichaam
roadclosuresdata.js | AFWEZIG | - | 0 van 74 items
roadgraph.js | VOL? | Gde.World/NavGraph, Police/RoadRouter | eigen graaf uit tegels
roadindex.js | NVT | - | JS-prestatie-index
roadprofile.js | VOL | JS-wereldbouw + Gde.Baker | hoogtes komen uit de gebouwde wereld (zonder bridge_fixes)
roadrage.js | VEREENVOUDIGD | Traffic/RoadRageSystem | uitstappen, slaan, wijken, schadevergoeding 3/dag; geen politie-ingrijpen (zicht 50 m, aanhouding), natspuiten stoppen
roadragerules.js | VEREENVOUDIGD | RoadRageSystem + street-rage.nl.json | kansen ok; ontbreekt vehicleCooldown 240, stopWait 3, outDelay, yieldHealth, copSight/Delay/Speed/arrest, ±19 van 29 teksten
roadrules.js | VEREENVOUDIGD | NavEdge.SpeedMps, borden gebakken | geen tijd-/regenafhankelijke limieten (vmaxC), geen kom-standaardlimieten in rijgedrag, woonerf/zone
roadshards.js | VEREENVOUDIGD | VehicleSystem.SpikeStrip | spijkermat ok; glasscherven van total loss met lekke band ontbreken
roadsigns/catalog.js | VEREENVOUDIGD | SceneryMeshes.Traffic | 267 catalogustekens; eigen pictogram voor snelheid + 11 id's (B1,B7,C2,C3,D1,L2,L8,G11,J10,J32, zone); overige als kleurvorm
roadsigns/draw.js | VEREENVOUDIGD | SceneryMeshes | geen pictogramtekenaar/plaatsnaam/wegnummer-atlas
roadsigns/msi.js | AFWEZIG | - | matrixborden: game/data/msi_groningen.json niet gelezen
roadsigns/msi3d.js | AFWEZIG | - | portalen en LED-beelden (13 MSI-standen + DRIP)
roadsigns/placement.js | VOL | scenery_export.mjs draait de JS-regels | 9 plaatsingsregels gebakken
roadsigns/signfont.js | NVT | - | fontmetrieken voor canvas
roadsigns/signs3d.js | VEREENVOUDIGD | Gde.Baker SceneryMeshes | statische mesh per tegel; vereenvoudigde vormen
roadsigns/wayfinding.js | VOL | export + Map/Signposts.cs | gerouteerde wegwijzers geladen
roadstructures3d.js | VEREENVOUDIGD? | Gde.Baker Roads (Deck/Embankment/Trench) | dek, pijlers, taluds, bakken; details niet 1-op-1
roadsurface.js | VEREENVOUDIGD? | Gde.Baker Roads/Style | vlakken per wegklasse; niet alle wegdektexturen en markeringen
roadview.js | NVT | - | JS-renderselectie
signalcheck.js | AFWEZIG | - | richtingaanwijzer/alarmlicht-effect (bochtregel 0,9 rad, volgafstand +60%); knop alarmlicht bestaat zonder gevolg
signalement.js | VEREENVOUDIGD | PoliceSystem Describe/Mismatch 2,5, swap 60 | logica staat er maar is dood: Appearance altijd 0; te voet-/outfit-hints (3) ontbreken
stationbord3d.js | AFWEZIG | - | fysieke vertrekborden bij abri's
stationborden.js | VEREENVOUDIGD | Transit/BoardPanel | paneel voor treinstations; halte-/abriborden en echte bustijden niet (dienstregeling_groningen 208 lijnen/2965 haltes niet geladen)
stationlife.js | VEREENVOUDIGD | BoardPanel, TransitScene.Board | bord ok; omroep en perrondrukte ontbreken
stationlife3d.js | AFWEZIG | - | reizigers op het perron
stationperronmateriaal.js | VEREENVOUDIGD? | TrackMesh perrons | tegelpatroon en randstrook niet
stationticketrit.js | AFWEZIG | - | kaartautomaat-kaartje als 3D-rit
stationtravel.js | VEREENVOUDIGD | Transit/TrainSystem, TransitScene | instappen, prijs 4-8, rijden en overslaan, perrons; geen kaartautomaat-menu/overstapplanner, toilet-omkleden, BOARD_LINES, aankomstbeeld
straatpraat.js | VEREENVOUDIGD | LineGroup.Chat | 8 losse regels i.p.v. tweegesprekken per gebied/dagdeel/weer (gebabbel), 4-20 m, 14-34 s
streetaction.js | AFWEZIG | - | 6 handelingen (antwoorden, vervolg na 1/3 dagen, zij-tips)
streetactionlive.js | AFWEZIG | - | E bij rolfiguur, reputatietik
streetactionnet.js | AFWEZIG | - | netkant handeling
streetbarks.js | VEREENVOUDIGD | data-src/audio barks.json, Barks.cs | 34/34 ingesproken zinnen; 55 ambient-tekstregels alleen voor "when", 21 bubbelregels en 6 agentregels niet
streetclutter.js | AFWEZIG | - | fietsen tegen gevels/brugleuningen, kliko's, ondergrondse containers, palen, bakken, reclame
streetdetail.js | AFWEZIG | - | 33 detailsoorten (heg, schutting, kliko, fiets, carport, huisnummer ...)
streetdetailprops3d.js | AFWEZIG | - | bouwers van die 33 soorten
streeteventlive.js | VOL | Services/StreetSceneSystem, ServicesView.Scenes | kans 6%, gaten, afstanden, getuige; scène 1 per speler
streetevents.js | VOL | data-src/services/streetscenes.json | 49/49 scènes, 130/130 rollen, 14/14 props, teksten aanwezig
streetevents3d.js | VOL | ServicesView.Scenes Prop | props en hond getekend (vormen vereenvoudigd niet nagekeken)
streetfurniture.js | VEREENVOUDIGD | Baker Furniture.cs + Verges.cs | OSM-soorten en lantaarnregels; gegenereerde regels (vangrail, hectometer, drempel, bermpaal, abri, portaal, elektrakast, kliko) niet
streetfurniture3d.js | VEREENVOUDIGD | Game/Props.cs instanties | ca. 20 meubelsoorten; geen botsing/breekbaar
streetlife.js | AFWEZIG | - | 4 rollen (krantverkoper €2, bedelaar €1, Bernhard, magneetvisser), dragers, skaters, vrijgezellen, koeriers
streetlife3d.js | AFWEZIG | - | modellen daarvan
streetlifedata.js | AFWEZIG | - | 0 van 17 tabellen (4 bezorgketens, 10 magneetvondsten, ±45 regels)
streetpopulation.js | VEREENVOUDIGD | PedestrianSystem.Population, TrafficSystem.Refill | op peil houden ok; verkeer uitdunnen op trage machine en foutkaart niet
streetsigns.js | AFWEZIG | - | straatnaambordjes aan beide einden van elke straat
streetviewfacade.js | AFWEZIG | - | gevelkleur uit straatbeeld (gevelkleuren_straatbeeld.json.gz en _buurten niet gelezen; alleen landmarks) (gebouwenagent)
throwables.js | VEREENVOUDIGD | CombatSystem.Attacks Throw/Shoot | carbid 2,4 s en vuurpijl ok; blussen van voertuig (28 treffers), druppels/vonken-fysica niet
trafficfleet.js | VEREENVOUDIGD | Vehicles/TrafficLooks + TrafficRigs | 12 automodellen, 6 fietsen, 10 kleuren, willekeurig; 6 wijkprofielen (±55 buurten), uurfactor per soort, kleurenpaletten, taxi/ambulance/geld-/nieuwsauto, vuilnis/brandweer/container, bezorgfietsen ontbreken
trafficlaw.js | AFWEZIG | - | boetes: snelweg lopen/fietsen, auto op fietspad/voetpad, telefoon 45/100, fietslicht 25, waarschuwtijd 12 s
trafficlights.js | VEREENVOUDIGD | Traffic/TrafficSignals, Street/SignalLamps | assen + fietsfase ok; geen linksaf-pijl en splitfase (4/4,5 s), voetgangerslicht, oversteeklichten (10/5/8 s), regenversnelling 0,4, cluster 30/45 i.p.v. 45
trafficreact.js | AFWEZIG | Reactions (alleen voetgangers opzij) | bestuurders toeteren/schelden bij snijden, spookrijden, stoep (temperament, 3+ regelsets)
trafficrhythm.js | VEREENVOUDIGD | TrafficSystem.Refill (rang-gewicht) | geen uur/drukte/streek/binnenstad-factoren (auto 0,6, extra 14 fietsers, nacht 0,35); TrafficDensityChanged wordt nooit gepubliceerd
trafficyield.js | AFWEZIG | - | uitwijken voor sirenes en remmen voor zebragebruikers (niet in TrafficSystem)
veerstatus.js | AFWEZIG | - | HUD-stappen van de pont (overvaren, aanleggen ...)
wantedlevels.js | VEREENVOUDIGD | PoliceRules Levels | 5 niveaus, doelen, stagger ok; pantser, boten-/mount-lagen, omstanderreacties (npcBudget) ontbreken
wantedstate.js | VOL | PolicePhase | 
wantedwhy.js | VEREENVOUDIGD | police.nl.json police.why.* | 6 redenen + getuigewaarschuwing van ±22; soortspecifieke diefstalregels (fiets/scooter/boot), schot, dronken, fietspad e.d. ontbreken
wantedwhyicon.js | AFWEZIG | - | oorzaak als icoon
weapondrops.js | VOL | CombatSystem.Drops + rules.json drops | 120 s, 1,7 m, max 6, munitie; ring-weergave niet nagekeken
weapons.js | VOL | data-src/combat/weapons.json | 19/19 wapens met schade/bereik/cooldown/pellets; velden swing, sound, prop, heat en winkelindeling niet in weapons.json (winkel via economy)
wegdekklank.js | AFWEZIG | AudioDirector (nooit gevoed) | SetFeet krijgt geen ondergrond (altijd klinkers) en voertuig-Surface wordt nooit gezet
wegvlak.js | NVT? | - | hulp voor missiescripts

## 2. Tellingen

Modules: 147. VOL 27, VEREENVOUDIGD 55, AFWEZIG 55, NVT 10

Data (port van JS):

- verkeersregels: borden-plaatsingsregels 9/9 gebakken; catalogus 267 tekens, 26 snelheidsborden als cijfertekst + 11 ids met eigen pictogram
- matrixborden: 0 van msi_groningen
- dichtgezette wegen: 0/74
- brugcorrecties: 0/12
- wapens: 19/19 (RAGE_WEAPONS en drops aanwezig)
- politieniveaus: 5/5; boetes aanhouding/flits/verkeer aanwezig, zichtkegel-boetes 0/6
- politie-eenheden: 6 van 9 soorten (patrouille, interceptor, motor, te voet, versperring, heli; boot, fiets, paard niet)
- vergrijpsoorten: 5 (waarvan 1 nooit gepubliceerd) van 11
- redenen "waarom politie": 6 van ca. 22
- omgeving-haken politie: 2/10 ingevuld
- voetgangersregels: 79 sleutels (19 groepen); barks 34/34; vaste bewoners 0/72; archetypen 0/7; straatleven-rollen 0/4
- straatgebeurtenissen: 49/49 scènes, 130/130 rollen, 14/14 props; handelingen 0/6
- straatdetail: 0/33 soorten; props-register 0/84 (als register)
- OV-lijnen: trein 7 lijnen/26 stations geladen (trainschedule.json); bus: provincie-bus.json geladen (aantal niet geteld); echte dienstregeling (208 lijnen, 2965 haltes) niet geladen; busbijbaan 6 haltes
- verkeersvloot: 6 wijkprofielen 0/6

## 3. Grootste verliezen

1. Voertuigen raken voetgangers niet: ze worden opzij geduwd. Geen aanrijding, letsel, ragdoll of vergrijp (pedHit/pedKill/copHit via auto); geen ragdoll.js (14 deeltjes).
2. Politie half aangesloten: 2 van 10 IPoliceSurroundings-methoden. Dood: nachtdichtheid, Ommeland, signalement/voertuigwissel/verkleden-mismatch, reputatiedruk, vrijstelling hulpdiensten van flitsen, niet-arresteren bij neer/zwemmen. Speeding wordt nooit gepubliceerd; elke botsing (ook muur) telt als "Politiewagen geraakt".
3. Politiegedrag: geen schieten (3+), rammen, boten, fiets/paard, pantser, grijpen/adem; schoten lokken geen politie; 6 van ca. 22 redenen.
4. Verkeersboetes en regels: trafficlaw, raamboete, roadrules-tijdlimieten en 6 boetes afwezig; 74 wegafsluitingen 0/74.
5. Verkeer gedraagt zich vlak: geen wijkvloot (6 profielen), uur-/streekdrukte, uitwijken voor sirenes, zebra, bestuurderreacties, alarmlicht; geen linksaf-/voetgangersfasen.
6. Straatinrichting: streetclutter en streetdetail (33 soorten), breakables, 84-props-register, straatnaamborden, matrixborden volledig weg.
7. Levende stad: 72 vaste bewoners, 4 straatlevenrollen + bezorgers/skaters/vrijgezellen, 6 straathandelingen, tweegesprekken, publiek (crowd), perronreizigers/omroep, instappende NPC's.
8. Kinderen in de port (12% overdag) tegen besluit 19-12 (geen minderjarigen): te herstellen.
9. Verkeersborden: 267 tekens, maar de meeste als kale kleurvorm.
10. Spelgevoel wapens/OV: geen aim-assist; OV-missies per halte/station, lijndienstloon en OV-hint weg; wegdekklank niet aangesloten.

## 4. Herstelpakketten

pakket | JS-bronnen (game/js) | doel in godot/ | omvang
--- | --- | --- | ---
P1 Aanrijden en ragdoll | pedestrians.js (checkVehicleImpact, throwRider), ragdoll*.js, gore3d.js | Simulation/Pedestrians, Game/Characters, Game/Combat | L
P2 Politie aansluiten en vergrijpen | crime.js, wantedwhy*.js, signalement.js, policetips.js | Game/GameSession (nieuw partial), Simulation/Police/PoliceSystem, Main.Events | M
P3 Politie-eenheden en -gedrag | police.js, police/*.js, policemounts.js, policecones.js | Simulation/Police/PoliceUnits, Game/Police | L
P4 Verkeersregels en boetes | trafficlaw.js, roadrules.js, roadclosures*.js, raamboete.js, roadshards.js | nieuw Simulation/Traffic/Law*, tools/Gde.Baker | M
P5 Verkeersgedrag | trafficfleet.js, trafficrhythm.js, trafficyield.js, trafficreact.js, signalcheck.js, trafficlights.js, roadrage(rules).js | Simulation/Traffic, Vehicles/TrafficLooks, Street/SignalLamps | L
P6 Straatdetail en breekbare props | streetclutter.js, streetdetail*.js, streetfurniture*.js, breakables.js, propregister.js, propmodels3d.js, streetsigns.js | tools/Gde.Baker (export via JS zoals scenery_export), Game/Props | L
P7 Borden en civiel | roadsigns/{catalog,draw,msi*}.js, bridgefixes.js, stationbord*.js | tools/Gde.Baker/SceneryMeshes | M
P8 Levende stad | residents.js, streetlife*.js, streetaction*.js, straatpraat.js, pedleeftijd.js, pedcat.js, crowd*.js (kinderen eruit) | Simulation/Pedestrians, Services, data-src | L
P9 OV-extra | stationlife*.js, stationtravel.js, ovmissie.js, ovhint*.js, ovkaart.js, lijn*.js, veerstatus.js, npcinstap.js, bridgehit*.js | Simulation/Transit, SideJobs, Game/Transit, Map | M
P10 Gevoel en kleinigheden | aimassist.js, combatfeel.js, wegdekklank.js, throwables.js (blussen), overlastronde.js, over.js | Game/Combat, Game/Audio-aanroepen, Game/Phone | S
