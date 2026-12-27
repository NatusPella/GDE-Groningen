# Verliesanalyse: activities

module | oordeel | godot-tegenhanger | wat ontbreekt
activiteitensfeer.js | AFWEZIG | - | 31 sfeerprofielen (naam, tint, motief, accent, 2 toonregels) en 12 bordvormen; teksten 2/80
activiteitlaag.js | AFWEZIG | - | tweede laag voor 8 activiteiten (variant/verzameling op de startkaart); teksten 0/8
activiteitvariant.js | VEREENVOUDIGD | data-src/activities/activities.json | records discgolf-achttien en kart-tijdattack aanwezig; variantkaart, ontgrendeltekst en 3e variant/uitleg ontbreken (controleer eis: kart-tijdattack zonder goud-eis); teksten 1/8
activities.js | VEREENVOUDIGD | Activities/ActivitySystem.cs, ActivitySpots.cs | 32 definities; vluchtdienst en vaardienst/kadedienst (incl. examenvlucht, gast-diensten) ontbreken; vliegschool-activiteit heeft geen plek; samen-startkaarten en Te doen-regels weg; teksten 0/32
activityfilter.js | NVT | - | three.js-framebudgetfilter
activityhub.js | NVT | - | JS-registratiehaak; port heeft eigen systeemlijst
activitykit.js | VEREENVOUDIGD | Activities/ActivitySystem.cs | start-blokkades (bezig/voertuig/gezocht) slechts als refused-reden (6); dienstvoertuig-API weg
activityshapes.js | AFWEZIG? | Map/MapPainter.cs | vormen per activiteitsoort (14 vormen) niet getekend
activitytodo.js | VEREENVOUDIGD? | Progress/TodoPages.cs, Menu/ActivityPages.cs | lijst met doel+record; detailrijen Waar/Hoe/Doel weg
activitytypes.js | AFWEZIG? | Map/MapPainter.cs | 14 activiteitsoorten met vorm/kleur/glyph/zoomniveau, familiefilter, Alleen belangrijk; teksten 0/11
afleverprijs.js | AFWEZIG? | - | afstandsafhankelijke afleverprijs 10-60; economy rules hebben deliverMin/Max (controleer bij voertuigen)
afleverstaat.js | AFWEZIG | SideJobs/FreightRun.cs | aflevercertificaat met regels prijs/te laat/schade/bonus/colonne/boetes; teksten 1/11
arenacrowd.js | VEREENVOUDIGD | Stage/FootballStage.cs | statisch publiek (MultiMesh); bezetting per gelegenheid, stewards, golf, juichen, vuurwerk weg
arenacrowd3d.js | VEREENVOUDIGD | Stage/FootballStage.cs | geen reacties, scorebord met tijd, stewards, vuurwerk
arenalive.js | AFWEZIG | - | publieksreactie en stadiongeluid per wedstrijdgebeurtenis (alleen net/paal/kreun-cues)
basketrider.js | VEREENVOUDIGD? | Craft/ (ballon) | door voertuig-agent; mandplaatsen/zwaai niet nagegaan
bijbaan_aaa.js | AFWEZIG | - | 26 regelkaarten (doel, stappen, afloop), eerste 2 diensten; teksten 1/72
bijbaananker.js | NVT | jobs.json spot | plekken vooraf vastgelegd in data
bijbaanhulp.js | VEREENVOUDIGD | SideJobs/JobRun.cs help | generieke hulp (tip,max,range) aanwezig; eigen hulpteksten/-regels per baan (boer loonwerk, lijnhulp, medegrapje) weg; teksten 0/9
bijbaanklok.js | AFWEZIG | - | hulpoptie Meer tijd op bijbaanklokken
bijbaanregels.js | VEREENVOUDIGD | SideJobs/RideRun.cs, WatchRun.cs, RhythmRun.cs + jobs.json | 10 banen aanwezig; eigen regels vervangen door generieke slijtagemeter: morsen, geduld taxi, balen verliezen (10, fail <5), spanbanden, aanhaken, tanktemperatuur, pompen x2, instappen, kermisfasen laden/draaien/uitladen; meeste faalredenen en uitslagteksten weg; teksten 4/96
bijbaanstem.js | VEREENVOUDIGD | DeskRun.Act | iedereen mag antwoorden; stemregel (25 s, meerderheid) weg
boerderij.js | VEREENVOUDIGD | Economy/FarmSystem.cs, farm.json | gewassen 6/6, machines 3/3, taken 4 van 7 (cultiveren en spuiten weg, plus hun bonussen 8%), boekjaar/kasboek weg; teksten 4/16
boerderijcontracten.js | AFWEZIG | - | leveringscontracten (max 3, 48-120 u) en campagne (6-9 t, marge 35-50%); teksten 0/5
boerderijdag.js | AFWEZIG | - | dagkeuze: verwachte winst, beste contract, machine
boerderijgast.js | VEREENVOUDIGD? | FarmDriveSystem (per speler) | gast boert via eigen FarmSystem; aparte klusminigame met treffers/rondes weg; teksten 1/14
boerderijlive.js | VEREENVOUDIGD | GameSession.Economy.cs | opslag/klok aanwezig; contracten, hofwinkel, kies/verkoopstappen deels weg; teksten 0/15
boerderijui.js | VEREENVOUDIGD | Business/FarmPages.cs | 4 tabbladen tekstregels; teeltplan, kasboek, veldkaarten, uitleg weg; teksten 4/59
boerderijwereld.js | VEREENVOUDIGD | Economy/FarmFieldView.cs, FarmDriveSystem.cs | rijden over rijen aanwezig; erf (huis/schuur/silo/dieselvat), koppelen van werktuigen, diesel, slijtage, lading, afnemers/aflevering weg; teksten 1/54
concertlight3d.js | AFWEZIG? | - | lichtkegels/spots/rook op podium
deliveries.js | AFWEZIG | - | 7 goederen, 5 plaatssoorten, journaal met hervatten
deliveryteam.js | VEREENVOUDIGD | SideJobs/DeliveryRun.cs | extra adres per helper (max 4) aanwezig; +9 basis/+14 s per adres vervangen door factor 0,35
discgolf.js | VEREENVOUDIGD | Activities/ActivitySystem.cs, GolfRuns.cs, activitiesui | ronde 9/18 aanwezig; windstil (ActivityWorld levert geen WindX/Y), caddie-lijnen, scorekaart/HUD, baanpop weg; teksten 1/34
discgolfext.js | VEREENVOUDIGD | GolfRuns.cs | achttien banen (achterkant) aanwezig; closest-to-pin (3 worpen, 90/150/210) weg
discgolfrules.js | VOL | Rules/GolfPhysics.cs, GolfRuns.cs | vlucht/discs/mand-constanten gelijk (3 discs); wind komt als 0 binnen
discgolfstatus.js | VEREENVOUDIGD | ActivitiesView.Views.cs | alleen hole/par/slag/afstand; stappen, laadmeter, uitleg weg; teksten 0/17
discolight.js | AFWEZIG | - | disco-zwaailicht op voertuigen
dive.js | VOL | Rules/ExternalRuns.cs DiveRun, ActivityWorld.cs | regelconstanten gelijk; waterdiepte grof (3 wrakken + 3 klassen i.p.v. waterdata)
divefx3d.js | VEREENVOUDIGD? | Stage/DiveStage.cs | vis/bellen aanwezig; waas/demping/bodemplanten niet nagegaan
divespots.js | AFWEZIG | ActivitySpots.cs | 64 gemeten duikplekken -> 3; 10 bodemvondsten (3 per plek) en zoeken weg; alleen 3 wrakvondsten; teksten 0/18
duikstatus.js | VEREENVOUDIGD | activitiesui.dive | diepte en lucht als tekst; drempelwaarschuwingen/geluiden beperkt (cue breathless); teksten 0/4
duikvondsten.js | AFWEZIG | collections.json wrakvondsten | bodemvondsten onder water (10) weg
farm.css | NVT | - | web-DOM-stylesheet
farmaterial.js | NVT | - | three.js far-LOD materiaal
farmcards.js | VEREENVOUDIGD | Business/FarmPages.cs | veldkaarten als tekstregel; lus, legenda, uitleg weg
farmcrops3d.js | VEREENVOUDIGD? | Economy/FarmFieldView.cs | gewasvormen per gewas en stadium vereenvoudigd
farmdelivery.js | VEREENVOUDIGD? | Business/SnackWagonSystem (farmStockMax) | voorraad uit boerderij bestaat in wagon.json; journaalstappen weg; teksten 0/7
farmhud.js | AFWEZIG | - | werkstrook: snelheidsband, diesel, lading; teksten 1/12
farmmarker3d.js | AFWEZIG? | - | veldpaal met statusvlag, vorm en lichtkolom
farmmodel.js | VEREENVOUDIGD | FarmPages.cs | status/stap; verwachting kg, slijtage, brandstof, dieren weg; teksten 0/5
farmmodels3d.js | NVT | - | previewplaatjes voor HTML-schermen (modellen: gebouwen/voertuig-agent)
farmmultiplayer.js | AFWEZIG | - | maatschap: stemmen, inleg/opname, gedeeld veld per vak, machines delen; teksten 1/31
farmmultiplayerlive.js | AFWEZIG | - | koppeling maatschap-opslag
farmpics.js | NVT | - | DOM/three-preview van kaarten
farmpicshtml.js | NVT | - | HTML-markup
farmrankscenes.js | VOL | data-src/economy/moments.json | 21/21 teksten in export (vertoning via CareerMomentSystem); teksten 21/21
farmshop.js | AFWEZIG | - | hofwinkel Zeldenrust (factor 1,3, 500 kg/dag, niveau 3); teksten 0/7
farmstaff.js | AFWEZIG | PropertySystem (alleen verpachten) | landarbeiders (max 60, 20 ha/dag, loon 70/95/200), voorman, diesel; alleen LeaseParcel
farmstatus.js | VEREENVOUDIGD | FarmSystem.Phase | 4 fasen; 6 statussen, groeistadia, codering en watNu weg
farmworkers.js | AFWEZIG | - | zichtbare AI-werkers op percelen
farmworkers3d.js | AFWEZIG | - | werkers op trekkers in beeld
farmyardwork.js | VEREENVOUDIGD? | SideJobs/FieldRun.cs | loon bij samenwerken (36xf) aanwezig; erf-eigenaarschap/tekst weg; teksten 0/4
football_count.js | VEREENVOUDIGD? | story signals | telling wedstrijd/training voor verhaal; training zonder minigame (controleer story-agent)
footballball.js | VEREENVOUDIGD? | Stage/FootballStage.cs | geen rol-rotatie, dribbeloffset, spoor, netbol
footballball3d.js | VEREENVOUDIGD? | Stage/FootballStage.cs | eenvoudige bol
footballcam.js | VEREENVOUDIGD | FootballStage View | 1 camera; 6+ standen, cuts, smoothing weg; teksten 0/4
footballfx.js | AFWEZIG | - | stof, gras, confetti
footballfx3d.js | AFWEZIG | - | deeltjesweergave
footballhud.js | AFWEZIG | activitiesui.match | doelpuntenmakers met minuut, DOELPUNT-banner (alleen stand+tijd)
footballkickoff.css | NVT | - | web-DOM-stylesheet
footballkickoffflow.js | AFWEZIG | ActivitiesView optie 0-2 | aftrapflow (wedstrijdkaart, aanpassen: formaat/duur/indeling/niveau, uitleg); port heeft 3 opties; teksten 0/33
footballkickoffui.js | AFWEZIG | - | startschermen en aftellen; teksten 0/6
footballkit.js | AFWEZIG | - | clubtenue per club/rang/sponsor/aanvoerder op Tammo en Tessa
footballkitlive.js | AFWEZIG | - | tenue aan/uit rond wedstrijd
footballmarks3d.js | AFWEZIG | - | iconen overtreding/kaart, muur bij vrije trap
footballmusic.js | AFWEZIG? | data-src/audio/export.mjs | fase-afhankelijke muziek, ducking bij doelpunt/fluit, Stadion FM (?: audio-agent)
footballpitch.js | VEREENVOUDIGD? | Ball.cs Pitch, FootballStage | maten aanwezig (2 formaten); maaipatroon, bogen, dug-outs deels
footballpitch3d.js | VEREENVOUDIGD? | FootballStage.cs | vereenvoudigd veld
footballpose.js | AFWEZIG? | Characters | voetbalhoudingen (schot, tackle, juichen, omhelzen) (?: animatie-agent)
footballpose3d.js | AFWEZIG | - | bottenposes (animatie-agent)
footballquality.js | NVT | - | three.js-caps per kwaliteitsstand
footballradio.js | AFWEZIG? | - | auto-zender Stadion FM
footballrank.js | VOL? | data-src/economy/moments.json / story | 16/16 teksten aanwezig; trigger uit FootballCareer niet nagegaan; teksten 16/16
footballroster.js | VEREENVOUDIGD? | FootballStage | shirts per team; Tammo+Tessa altijd in opstelling, scheidsrechter/assistenten, haar/huid weg
footballscene.js | VEREENVOUDIGD | FootballStage.cs (200 r) | spelers+bal+publiek; scheidsrechter, poses, deeltjes weg
footballstory.js | VEREENVOUDIGD | data-src (20/48 teksten) | verhaalclubs, 6 cast, 6 rangen, 6 beats deels; teksten 20/48
gamefeel.js | AFWEZIG | - | snelheids-FOV, timescale-dip, coyote/sprongbuffer, Rakelings-beloning
gamepad.js | VEREENVOUDIGD | Input/GameInput.cs | acties+trillen aangesloten; glyphs in teksten nog niet (input-agent)
golfbeurt.js | AFWEZIG | - | beurten voor 2-4 spelers (verst slaat eerst); port: ieder eigen ronde
golfetiquette.js | AFWEZIG | - | Wolfie en Sir, 2 spelregelgrappen, ~49 teksten; teksten 0/49
golfhud.js | VEREENVOUDIGD | ActivitiesView.Views.cs | geen scorebord per speler/klassen
golficons.js | NVT | - | SVG-iconen voor DOM-HUD
golfphysics.js | VOL | Rules/GolfPhysics.cs | constanten en ondergronden gelijk
golfplekken.js | AFWEZIG | - | 3 midgetbanen, 4 range-vlaggen, driving ranges; teksten 0/6
golfplekkenlive.js | AFWEZIG | - | spelbare ranges en midgetgolf; teksten 0/14
golfslag.js | AFWEZIG | GolfRuns.PitchPuttRun | raakmoment, 3+ lofts/clubkeuze, windwaaier, putlijn; port: alleen kracht+ruis
harvestnotice.js | AFWEZIG? | - | oogstklaar-melding/samenvatting; teksten 0/4
hengelanim.js | AFWEZIG | - | hengel, lijn, dobber, plons, springende vis
hengelen.js | VEREENVOUDIGD | Rules/FishingRun.cs | vangstlus+vangstboek aanwezig; ActivityWorld levert geen WaterType: overal altijd plas, ook op droog land; vissen alleen vanaf 1 vaste plek; visboek-scherm, voorraad/verkoop aan derden weg; teksten 2/15
hengelplek.js | AFWEZIG | - | overal hengelen met watertype-bepaling (7 watertypes niet bereikbaar)
hengelpose.js | AFWEZIG | - | hengelhouding per fase
hengelrules.js | VEREENVOUDIGD | Rules/FishingRun.cs | wachten 2,5-7 s gelijk; botspeler niet nodig
hengelstatus.js | VEREENVOUDIGD | activitiesui.fishing | alleen regel tekst; teksten 0/12
hengeltuig.js | AFWEZIG | - | 4 hengels, 6 aassoorten, lijnsterkte, 2 upgrades met prijzen; teksten 1/15
hengeltuiglive.js | AFWEZIG | - | tuigopslag per speler
intochten.js | AFWEZIG? | - | intochtfilm/thuiskomst-wachtrij (cutscene-agent)
jobregels.js | AFWEZIG | - | regelwidgets bieten en vracht
kermis.js | VEREENVOUDIGD | Rules/BumperArena.cs, Stage/BumperStage.cs | botsautos (6, 75 s, medailles 60/110/160) aanwezig; kermisterrein/attracties, kermisperiode, colliders: niet hier (wereld); uitslagpubliek weg; teksten 1/19
kermis_uitslag.js | AFWEZIG | - | publieksreactie op medaille
kermisstatus.js | VEREENVOUDIGD | activitiesui.bumper | score en tijd; stappen/reeksmeter weg; teksten 0/7
klimstatus.js | VEREENVOUDIGD | activitiesui | armmeter/uitleg beperkt; teksten 0/11
klimtoren.js | VEREENVOUDIGD | Rules/ClimbRun.cs | klimregels aanwezig (handen, krijt, 3 pogingen); toren/figuur en instructeurlijnen weg; teksten 3/18
marktfiets.js | AFWEZIG? | - | marktborden in de wereld
minigamekit.js | VEREENVOUDIGD | ActivityPanel.cs, ActivitiesView.cs | prompt/bord/toast; tekstballonnen van NPCs, windtekst, standtabel, stopvraag beperkt; teksten 3/5
minigamelines.js | AFWEZIG | - | DISC 14, KART 10+3 rivalen, PENALTY 7, PUTT 10, SKATE 8 regels: 0 overgezet; teksten 0/68
minigamelines2.js | AFWEZIG | - | CLIMB 8, POOL 8, SKI 8 regels; teksten 0/33
minigamelines3.js | AFWEZIG | - | CARILLON 5, DISCEXT 4, HENGEL 7, PANNENKOEK 6, WANDEL 5 regels; teksten 0/27
museum3d.js | AFWEZIG? | Interiors | museuminterieur (gebouwen-agent); teksten 1/4
museumplan.js | VEREENVOUDIGD? | Story/HeistPlan.cs | alleen roofplan gebruikt; kamers/deuren/vitrine: gebouwen-agent; teksten 0/16
padel.js | VEREENVOUDIGD | Rules/PadelArena.cs, Stage/PadelStage.cs | wedstrijd aanwezig op 1 baan; meerdere banen/vaste paren, spraakballonnen, clubavond, kaart weg; teksten 2/26
padelclubavond.js | AFWEZIG | - | halve competitie met 3 paren, prijs, borrel; teksten 0/5
padellines.js | AFWEZIG | - | PADEL_PAIR/TWINS regels (22 teksten); teksten 0/22
padelmatch.js | VEREENVOUDIGD | Rules/PadelArena.cs | 2v2/co-op zetels; lob/slagsoort/kwaliteit en prijzen 80/40 weg (port padel Payout None); teksten 0/7
padelprofielen.js | AFWEZIG | - | maatje, 6 paren, 6 stijlen, 3 niveaus -> alleen moeilijkheid (miss/error); teksten 1/65
padelrules.js | VOL | Rules/PadelArena.cs | maten, telling, 4 games, golden point gelijk (serveer/wandregels niet regel voor regel vergeleken)
padelstatus.js | VEREENVOUDIGD | activitiesui.padel | stand/punten; stappen, serveertimer weg; teksten 0/15
pitch.js | VEREENVOUDIGD? | Business/SnackWagonSystem, wagon.json | 16 spots aanwezig; uur/week/seizoens/evenementfactoren niet nagegaan (economy-agent); teksten 17/17
pitchcard.js | VEREENVOUDIGD? | Business pagina | kaartje op kaartlaag weg; teksten 2/5
pitchdraw.js | AFWEZIG? | - | kaartlaag standplaatsen tekenen
pitchmap.js | AFWEZIG? | - | kaartlaag Standplaatsen met legenda; teksten 2/8
pitchputt.js | VEREENVOUDIGD | GolfRuns.cs PitchPuttRun | 6 banen met bunkers/water/helling; clubs, raakmoment, wind, beurten, caddie, ranges/midget weg; teksten 0/28
pitchstatus.js | VEREENVOUDIGD | ActivitiesView.Views.cs | geen krachtmeterstappen/uitleg; teksten 0/16
poolwater.js | AFWEZIG | - | zwembadwater (caustics, golfjes); zwembad heeft geen Stage
racedecor.js | VEREENVOUDIGD? | Stage/RaceStage.cs | poorten; boog, pylonen, toeschouwers, startlichten weg (verhaalraces)
racers.js | VEREENVOUDIGD | Rules/RouteRuns.cs | 3 rivalen op constante snelheid; echte voertuigen, rubberband, botsingen, fiets-rivalen weg; teksten 0/4
sailline.js | AFWEZIG | - | vaarroutelijn met boeien op het water
sidejob_bezorger.js | VEREENVOUDIGD | SideJobs/DeliveryRun.cs | kern met warmte/streak/regen; kok-/klantregels en tegenwind weg; teksten 4/48
sidejob_bieten.js | VEREENVOUDIGD | SideJobs/FieldRun.cs | 4 rijen+afvoer; akker zoeken, bietenhoop, rijen in beeld, meldingen weg; teksten 0/23
sidejob_bijbaan.js | VEREENVOUDIGD | SideJobs/RideRun.cs | 6 ritten als generieke etappes; meldingen en hulpregels weg; teksten 1/11
sidejob_binnenvaart.js | VEREENVOUDIGD | SideJobs/RideRun.cs | laden/lossen; anker (300), dekhulp-voorwaarden, meldingen weg; teksten 0/18
sidejob_boa.js | VEREENVOUDIGD | SideJobs/DeskRun.cs | 10 zaken, 3 bedragen; overtreder als lopend figuur, meelees-tip-regel, bazenteksten weg; teksten 1/22
sidejob_boerderij.js | VEREENVOUDIGD | FieldRun.cs | taken via eigen akker; uitleg/meldingen weg; teksten 1/37
sidejob_bus.js | VEREENVOUDIGD | SideJobs/TimetableRun.cs | 6 haltes, vroeg/laat/comfort gelijk; instapfiguren, BUMP/EARLY-regels weg; teksten 12/47
sidejob_cabaret.js | VEREENVOUDIGD | SideJobs/RhythmRun.cs | alleen timingbalk; 6 Friese acts, 5 roepteksten, 7 reacties, podium weg; teksten 3/17
sidejob_farmchores.js | VEREENVOUDIGD | FieldRun.cs, RhythmRun.cs | hooien/melken/fruit aanwezig; 8 koeiennamen, melktank, boom/trekker-props, meldingen weg; teksten 0/45
sidejob_fietsdepot.js | VEREENVOUDIGD | SideJobs/RideRun.cs | oppakken+busje; protesterende eigenaren, kalmeren (tip 6), oranje labels, regels weg; teksten 1/35
sidejob_fryer.js | VEREENVOUDIGD | SideJobs/FryerRun.cs | mandjes/bestelling; drukte bij festival, rij klanten, baasregels weg; teksten 1/22
sidejob_keuze.js | VEREENVOUDIGD | DeskRun.cs, questions.json | 10 banen, 62 vragen aanwezig; per baan intro, 3 oordeelteksten, begroetingen weg; teksten 1/12
sidejob_krantenwijk.js | VEREENVOUDIGD | SideJobs/PaperRun.cs | werpen/bak; huizen op rechte lijn i.p.v. echte straat/brievenbussen; teksten 2/22
sidejob_lijn.js | VEREENVOUDIGD | TimetableRun.cs | geen echte buslijn: zelfde 6 stadshaltes als bus; max 8 haltes van echte lijn, verzonnen lijnnamen, ritwaardering weg; teksten 0/23
sidejob_nightdelivery.js | VOL | jobs.json nachtbezorger (night), SideJobSystem | nachtvenster en x1,25 aanwezig (teksten weg); teksten 1/8
sidejob_pack.js | VEREENVOUDIGD | jobs.json + RideRun/DeskRun/WeighRun | 4 banen; introverhalen, klantfiguren, keuzepaneel met gastwens weg; teksten 0/50
sidejob_paneel.js | VEREENVOUDIGD | WatchRun.cs, RhythmRun.cs | 3 banen; kermisfasen vervangen door ritme; teksten 2/23
sidejob_rechtbank.js | VEREENVOUDIGD | DeskRun.cs | 5 dossiers x3 vragen; dossier dragen heen/weer naar rechtbank/bureau en klerk-/hamerteksten weg; teksten 2/18
sidejob_rideworld.js | AFWEZIG | SideJobs/RideRun.cs | rekwisieten per rit (wrak om te slepen, balenwagen en vallende balen, melkbussen, soeppan, studenten, taxiklant); alleen generieke last; teksten 1/6
sidejob_rondvaart.js | VEREENVOUDIGD | SideJobs/RideRun.cs | 7 bezienswaardigheden -> 3 etappes zonder namen/verhalen; 4 steigers -> vaste lijn; bonkregels weg; teksten 0/46
sidejob_rondvaarttour.js | VEREENVOUDIGD | SideJobs/RideRun.cs | 3 punten + terug; Tammo/Tessa-gesprek weg; teksten 0/15
sidejob_snackbar.js | VEREENVOUDIGD | DeskRun.cs | 9 acties met kracht; bonus +1 voor andere soort, groep in beeld, eigen-vestigingtekst weg; teksten 2/26
sidejob_stad.js | VEREENVOUDIGD | SideJobs/RideRun.cs | 8 stadsmissies als etappes; oplegger (bieten), baasteksten, doelnamen weg; teksten 1/25
sidejob_taxi.js | VEREENVOUDIGD | SideJobs/TaxiRun.cs | 11 ritten; centrale met 3 keuzes, stamgast, binnendoorbonus, taxibord, zichtbare klant deels weg; teksten 28/69
sidejob_tjalke.js | VEREENVOUDIGD | SideJobs/RideRun.cs | 2 doelen; dronkenschap-zwaai, pionnenslalom, bemanning, verhaal weg; teksten 4/13
sidejob_veer.js | VEREENVOUDIGD | SideJobs/RideRun.cs | 1 richting (niet heen en weer), geen havenzone 30 m; teksten 1/8
sidejob_verhuizing.js | VEREENVOUDIGD | SideJobs/RideRun.cs | sjouwen+rijden; 12 spullen met breekbaarheid, 4 studenten, 7 wijken, bedank/breukteksten weg; teksten 1/59
sidejob_vracht.js | VEREENVOUDIGD | SideJobs/FreightRun.cs | prijsformule gelijk; fysieke oplegger/achteruit koppelen, inklappen, colonne, boetes, ritkosten weg; teksten 2/56
sidejob_zeeschip.js | VEREENVOUDIGD | SideJobs/RideRun.cs | boei+kade; kustvaarderschip (42x8,4) niet: kajuitboot, meldingen weg; teksten 0/10
sidejobbeats.js | AFWEZIG | - | 10 lijnen: openingsritueel, 6 klantpraatjes, 3 slotregels, reeksmijlpalen 3/5/8/10 (~100 teksten); teksten 0/102
sidejobfarm_rules.js | VEREENVOUDIGD | FieldRun.cs, RhythmRun.cs | getallen deels overgenomen; eigen hooi/melk/fruit-regels samengevoegd; teksten 1/47
sidejobfeel.js | VEREENVOUDIGD | SideJobSystem.cs | tempobonus 15/8% gelijk; rapportcijfer, halve reeks na aanrijding weg
sidejobgate.js | VEREENVOUDIGD? | Economy JobSystem / story | verhaalpoort per vak niet in SideJobSystem.Closed; controleer story-agent
sidejobkit.js | VEREENVOUDIGD | SideJobHost.cs, ProvinceSideJobWorld.cs | straatpunt en voertuig; deurplekken, stoeprand, wachtende/lopende klanten, draagprops weg
sidejobpack_rules.js | VEREENVOUDIGD | jobs.json, questions.json, WeighRun.cs | 4 producten, 8 feestvragen, 6 gidsvragen; 8 dranken/8 gasten, 3x verhalen, 6 toeristen, koelmeter vereenvoudigd; teksten 31/133
sidejobprofiel.js | VEREENVOUDIGD | jobs.json family, economy rules jobLevelRounds | families en niveaus; balkuitleg, accent per vak weg; teksten 0/4
sidejobprops3d.js | AFWEZIG | - | balenwagen, melkbussen, soeppan, studenten
sidejobs.js | VEREENVOUDIGD | SideJobSystem.cs, SideJobController.cs, economy JobSystem | 57/57 banen, rondes, help, reeks; aanrijding met voetganger+boete, herstartcooldown 3 s, afstandsgrens 70 m, intro/baas-teksten, rapport weg; teksten 5/36
sidejobvoice.js | AFWEZIG? | - | ingesproken bijbaanregels (audio-agent); teksten 0/39
sidejobwereld.js | NVT | Multiplayer GuestMirror | JS schaduwwereld voor gast; architectuur vervangen
skatebikehud.js | VEREENVOUDIGD | activitiesui.time | alleen tijd; volgende medaille, hints, trickpop weg; teksten 0/12
skatefiets.js | VEREENVOUDIGD | SkateRuns.SkateBikeRun, SkateStage | eigen abstracte fiets i.p.v. eigen voertuig; Meer tijd weg
skatefietsrules.js | VOL | SkateRuns.SkateBikeRun, activities.json | 60 s, 10/40/20 punten, 150/350/650
skatepark.js | VEREENVOUDIGD | SkateRuns.cs, Stage/SkateStage.cs | park+tricks; omstander-regels, prompts weg; teksten 1/19
skatestatus.js | VEREENVOUDIGD? | activitiesui.skate | balansmeter/keten beperkt; teksten 0/13
skatetricks.js | VOL | Rules/SkateRuns.cs | 7 features, 9 tricks, 90 s, medailles 1200/3200/6500
sportplekken.js | NVT | - | in JS door niemand geimporteerd (dood)
supplychain.js | AFWEZIG | - | 6 ketens (kaas, friet, brood, eieren, hooi, bieten), vrachtwagens, chauffeurs, voorraadbuffers (economy-agent); teksten 0/14
surfaceblend.js | AFWEZIG? | - | wegdekovergangen (wereld-agent)
swimcam.js | VEREENVOUDIGD? | Characters/camera | zwemcamera niet nagegaan
swimmers3d.js | AFWEZIG? | - | zwemmers in beeld; zwembad heeft geen Stage; teksten 0/4
swimrules.js | VOL | Rules/SwimRun.cs | constanten en medailles gelijk
taxibord.js | AFWEZIG? | - | taxibord op dak
taxiklanten.js | AFWEZIG | TaxiRun.cs | klant dichtbij, fooitreden, stamgast/terugkeerder
taximijlpalen.js | VEREENVOUDIGD | SideJobSystem MilestoneRounds | 6 mijlpalen aanwezig; binnendoorbonus weg; teksten 0/7
taxipassagier3d.js | VEREENVOUDIGD? | SideJobLoad.Person | generieke persoon; herkenbare klant op achterbank weg
taxiplanner.js | AFWEZIG | - | aanbod van 3 klanten met keuze
taxirank.js | AFWEZIG? | - | taxistandplaatsen met snelreismenu (?: transit-agent); teksten 0/5
taxistatus.js | VEREENVOUDIGD | SideJobsView | comfort/tijd; herkiezen, stappen weg; teksten 0/15
voetbal.js | VEREENVOUDIGD | Football/FootballArena.cs, Match.cs, Stage/FootballStage.cs | wedstrijd 5v5/11v11 speelbaar; training, coach, kijken, TV-uitzending, eindscherm met statistieken, reis naar uit weg; teksten 2/24
voetbalagenda.js | AFWEZIG | - | speeldagenkalender, rustdagen, inhalen
voetbalai.js | VEREENVOUDIGD | Football/Match.cs Think | AI aanwezig; niveaus (reactie/afwijking/keeper) alleen via sterkte
voetbalbal.js | VOL? | Football/Ball.cs | rollen/stuiten/paal/lat/net (niet getal voor getal vergeleken)
voetbalbeats.js | AFWEZIG | - | 10 verhaalbeats B1-B10 (~23 teksten); teksten 0/23
voetbalbezit.js | AFWEZIG | - | sponsorbonus uit eigen pand
voetbalbod.js | AFWEZIG | CareerPages (kaal aanbod) | bod als scene met 2 keuzes en trouwheid; teksten 1/17
voetbalcarriere.js | VEREENVOUDIGD | Football/CareerSystem.cs | seizoen/stand/loon/transfers kern; rangen talent..trainer, rollen speler/trainer/manager, beker weg; teksten 1/29
voetbalcarrierelive.js | VEREENVOUDIGD | Football/CareerSystem.cs | opslag per speler; prestaties, kit, crew-wedstrijd, simuleer seizoen weg; teksten 0/10
voetbalcarriereui.js | VEREENVOUDIGD | Progress/CareerPages.cs | menuregels; Vrij spelen/Elftal/Stand/Club-tabbladen met beelden beperkt; teksten 4/53
voetbalclub_bezit.js | VEREENVOUDIGD | Football/CareerSystem.cs | koop hele club + kas; aandelen, dividend, tribunes, ticketprijs weg; teksten 0/8
voetbalclubnet.js | AFWEZIG | - | clubberichten tussen spelers
voetbalclubs.js | VOL | data-src/football/clubs.json | 32/32 clubs (16+16 Europa) en namen; Europa zonder wedstrijden; teksten 10/10
voetbalclubsamen.js | AFWEZIG | - | handel, gift, vriendschappelijk tussen spelersclubs; teksten 0/21
voetbalclubsessie.js | AFWEZIG | - | voorstel/antwoordsessie; teksten 0/12
voetbalcoach.js | AFWEZIG | - | coachwedstrijd met tactiek en wissels; teksten 0/7
voetbalcommentaar.js | VEREENVOUDIGD | ActivitiesView.Commentary | simpele keuze per call; 2 commentatoren, MVP, derby, opbouw weg
voetbalcommentaardata.js | AFWEZIG | activitiesui.commentary | 43 soorten / 486 regels -> 29 andere regels, 0 overgenomen; teksten 0/303
voetbalcommentaaromroep.js | AFWEZIG | - | omroep Terpzender + ~75 regels; teksten 0/75
voetbalcommentarycareer.js | AFWEZIG | - | ~108 seizoens-/carriereregels; teksten 0/108
voetbalcompetitie.js | VEREENVOUDIGD | Football/CareerSystem.cs | vervangen door carrierecompetitie; losse 6-clubcompetitie met kampioensbonus weg
voetbaldata.js | AFWEZIG | - | verslaggever + Oma Trijntje (14 regels); teksten 0/30
voetbalextrarules.js | VEREENVOUDIGD | Football/Match.cs | kaarten en strafschop; blessures, wissels, buitenspel weg
voetbalfiguren.js | NVT | - | three.js gebakken figuren
voetbalkarakter.js | VEREENVOUDIGD | CareerSystem.Hero | Tessa/Tammo-factoren; karakterbonus-haken en teksten weg
voetbalkijken.js | AFWEZIG | - | wedstrijd kijken als tv-uitzending; teksten 0/7
voetbalmatch.js | VEREENVOUDIGD | Football/Match.cs | formaten aanwezig; voordeel, snapshots, meedoen halverwege, eigen medaille/beloning deels weg
voetbalontwikkeling.js | VEREENVOUDIGD | Football/CareerSystem Grow | groei/vermoeidheid/blessure; vorm, faseplafonds, trainingsfocus weg; teksten 0/7
voetbalparken.js | AFWEZIG | - | 8 sjablonen dorpsclubs op echte voetbalparken, reisafstand
voetbalparkendata.js | AFWEZIG | - | parkendata uit kaart niet geexporteerd
voetbalplayers.js | VEREENVOUDIGD | Football/CareerSystem.cs, FootballData.cs | spelers/namen/rating; talenten en potentieel per speler weg; teksten 0/8
voetbalpoort.js | AFWEZIG? | - | ontgrendelen per akte (controleer story-agent)
voetbalpresentatie.js | AFWEZIG | - | scorebord, opstelling, rust/eindscherm, radar, ondertitels; teksten 1/8
voetbalpubliek.js | AFWEZIG | - | publiek en reclameborden op dorpsparken
voetbalregie.js | AFWEZIG | - | tv-regie met camerakeuze en herhalingen
voetbalreis.js | AFWEZIG | - | uitwedstrijd als reis
voetbalrules.js | VEREENVOUDIGD | Football/Ball.cs Pitch, Match.cs | formaten 2; duur kort/normaal (45/90), 2 indelingen, toetsprofielen weg; teksten 0/5
voetbalsamen.js | VEREENVOUDIGD | Football/FootballArena.cs | teamzetels; niveauplafond gast, gastbeloning/XP weg
voetbalscout.js | AFWEZIG | - | scouten van talent/plafond (kosten, max); teksten 1/10
voetbalseason.js | VEREENVOUDIGD | Football/CareerSystem.cs | halve... dubbele competitie, promotie terp/kroon; talentdivisie, beker, Waddenbeker weg
voetbalseizoensim.js | AFWEZIG | CareerPages SimulateFixture (1 wedstrijd) | heel seizoen uitrekenen
voetbalsponsors.js | AFWEZIG | - | 9 sponsorsoorten, 3 doelen, bedragen, borden; teksten 0/4
voetbalsportdag.js | AFWEZIG | - | sportdag met 4 onderdelen; teksten 0/8
voetbalstatus.js | VEREENVOUDIGD | activitiesui.match | alleen stand/tijd; adem, stappen, uitleg weg; teksten 3/35
voetbaltraining.js | AFWEZIG | CareerPages TrainFootball | 5 drills met score/medaille; port: knop met vaste score 0,8; teksten 0/10
voetbaltraining3d.js | AFWEZIG | - | trainingsprops
voetbaltrainingrun.js | AFWEZIG | - | speelbare training op veld; teksten 0/4
voetbaltransfers.js | VEREENVOUDIGD | Football/CareerSystem.cs | kopen/verkopen (72%), aanbiedingen; AI-transfers, contracten, salarissen, omzet weg; teksten 0/6
voetbaltv.css | NVT | - | web-DOM-stylesheet
voetbaltvlayer.js | AFWEZIG | - | tv-overlay DOM/radar/HERHALING
voetbalvingers.js | AFWEZIG | - | doorsteekpass, voorzet, schotprofiel, voordeel, trilling
voetbalwapen.js | AFWEZIG | - | clubwapens (SVG-generator); teksten 0/7
voetbalworld.js | VEREENVOUDIGD? | FootballStage | shirtpatronen/publiek vereenvoudigd; teksten 0/5
wandeling.js | VEREENVOUDIGD? | RouteRuns.WalkRun | route Winsum; stempelpalen in beeld en regels weg; teksten 0/6
wandelrules.js | VOL | RouteRuns.WalkRun, courses.json | 5 stempels, drempels 1,6/2,6/3,6, sprongfilter
wandelstatus.js | VEREENVOUDIGD | activitiesui.checkpoint | alleen teller; teksten 0/10
wedstrijdnet.js | AFWEZIG | - | oogstwedstrijd van 5 minuten tegen elkaar; teksten 0/9
zeilbeeld.js | AFWEZIG | - | helling/fladder/wimpel van de zeilboot
zeilrules.js | VEREENVOUDIGD | Rules/RegattaArena.cs | regatta met wind; vrij zeilen, roeien, open-water zwemmen, weer-wind buiten activiteit weg
zeilvaren.js | AFWEZIG | Vehicles (boten) | zeilen met wind/schoot (Q/Z) in de open wereld, gastboten, vaardienst; teksten 0/4
zeilwedstrijd.js | VEREENVOUDIGD? | RegattaArena.cs | vlagen, startlijn met aftel 12 s en 5 s straf niet nagegaan
zeilwimpel3d.js | AFWEZIG | Stage/RegattaStage.cs | mast, grootzeil, fok, wimpel in de wereld
zwembad.js | VEREENVOUDIGD | Rules/SwimRun.cs | race zonder eigen Stage; 5 banen met tegenstanders, badmeesterregels weg; teksten 3/16
zwemstatus.js | VEREENVOUDIGD? | activitiesui | stappen/duik- en keermeter beperkt; teksten 0/9

## Tellingen
- Modules: 259. VOL 13, VEREENVOUDIGD 123, AFWEZIG 108, NVT 15; 47 oordelen met ? (op kop/naam of niet tot op regelniveau nagegaan).
- Activiteiten: JS-register 28 (+ padel); port 32 definities (incl. varianten/drift/zijlijnen). Ontbrekend: vluchtdienst, vaardienst, voetbaltraining (vliegschool zonder plek; pvp/safehuis/snackketen/evenementen elders).
- Bijbanen: 57/57 gedefinieerd (12 rondetypes); eigen regels veelal samengevoegd tot RideRun (23 banen), DeskRun (15).
- Moeilijkheden: 3/3 (medaillefactor 1,25/1/0,8). Recordsleutels per variant aanwezig.
- Vragen: keuzebanen 62/62, rechtbank 15/15, boa 10/10, snackacties 9/9, taxiritten 11/11, lading 15/15.
- Data: clubs 32/32; vissoorten 29/29 (watertype niet bereikbaar: 1 van 7 tabellen in gebruik); verzamelitems kunstwerken 100, herkenningspunten 574, uitkijk 6, eierballen 30, geheimen 8, wrak 3; beloningen 28; vlieglessen 20; discgolf 9/9; pitch&putt 6/6; gewassen 6/6; boerderijtaken 4/7; duikplekken 3/64; bodemvondsten 0/10; voetbaltrainingen 0/5; commentaar 29 regels (eigen) vs 486; padelparen 0/6; hengels 0/4, aas 0/6; midgetbanen 0/3; bezienswaardigheden rondvaart 3/7; ketens 0/6; boerderijcontracten 0.
- Teksten (automatische, ruwe telling van unieke letterlijke strings >= 14 tekens in mijn JS-modules, exact teruggezocht in godot/text en data-src): 252 van 3525 (7%). Ruis mogelijk (herschreven teksten tellen als ontbrekend).

## Grootste verliezen
1. Voetbalbeleving: commentaar 486 regels + omroep/carriere (~180), tv-regie/presentatie, kickoffflow, kijken, coach: 0.
2. Voetbalcarriere: 5 trainingsdrills, sponsors (9), scouting, sportdag, beker/Waddenbeker, talentdivisie, rangen/trainer, verhaalbeats 10, dorpsparken, clubs tussen spelers.
3. Bijbanen: alle verteltekst (intro's, bazen, klanten, 26 regelkaarten, 10x beats) weg; alleen vragen en stapnamen over.
4. Bijbaanregels generiek gemaakt (10 banen met eigen mechaniek -> slijtagemeter); lijn rijdt geen echte lijn; krantenwijk op rechte lijn; vracht zonder oplegger; rit-rekwisieten en klanten weg.
5. Boerderij: contracten, hofwinkel, personeel (max 60), maatschap, erf/werktuigen/diesel, cultiveren+spuiten, oogstwedstrijd; supplychain 6 ketens.
6. Hengelen: tuig (4+6+2) weg en BUG: ActivityWorld mist WaterType, dus overal 'plas' en vissen op droog land mogelijk (vanaf 1 vaste plek).
7. Golf: raakmoment/clubs/wind/beurten, closest-to-pin, 3 midgetbanen, driving ranges, etiquette; discgolf altijd windstil (WindX/Y niet geimplementeerd in ActivityWorld).
8. Minigame-sfeer: ~150 NPC-regels (minigamelines 1-3, padel, golf), 31 sfeerprofielen, HUD-stappen/meters van 16 *status-modules.
9. Duiken: 64 plekken -> 3, 10 bodemvondsten weg.
10. Vlucht- en vaardienst (examenvlucht), zeilen in de open wereld met zeilbeeld, taxicentrale/standplaatsen, gamefeel (FOV, coyote, rakelings).

## Herstelpakketten
| pakket | JS-bronnen | doel | omvang |
|---|---|---|---|
| P1 wereldhaken (bugfix) | hengelplek, visdata, discgolfrules(wind) | Gde.Game/Activities/ActivityWorld.cs | S |
| P2 bijbaanteksten en kaarten | sidejobbeats, bijbaan_aaa, intro/say/cases uit sidejob_*, keuzewerk, casework | data-src/sidejobs + text/sidejobs, SideJobsView/Controller | M |
| P3 bijbaanregels | bijbaanregels, sidejobfarm_rules, sidejobpack_rules, taxiplanner/klanten, lijn, krantenwijk, vracht, sidejobs(aanrijding) | Gde.Simulation/SideJobs | L |
| P4 bijbaanwereld | sidejob_rideworld, sidejobprops3d, sidejobkit, taxipassagier3d, fietsdepot, verhuizing | Gde.Game/SideJobs | M |
| P5 voetbalsim en carriere | voetbalcarriere, training*, sponsors, scout, season, sportdag, beats, bod, transfers, clubsamen, extrarules | Gde.Simulation/Football, data-src/football, Progress/CareerPages | L |
| P6 voetbalpresentatie | commentaar*, presentatie, regie, footballcam/fx/hud/kickoff, arena* | Gde.Game/Activities/Stage (nieuwe Football*-bestanden), text/football | L |
| P7 boerderij | boerderij(cultiveren/spuiten), contracten, farmshop, farmstaff, supplychain, farmmultiplayer, wedstrijdnet, boerderijwereld | Gde.Simulation/Economy (nieuwe Farm*-bestanden), Gde.Game/Economy | L |
| P8 golf en hengeltuig | golfslag, golfbeurt, golfetiquette, golfplekken*, discgolfext, hengeltuig* | Activities/Rules (GolfRuns, FishingRun), Stage | M |
| P9 NPC-regels, HUD-stappen, sfeer | minigamelines*, padellines, padelprofielen, padelclubavond, *status, activiteitensfeer, activitytypes/shapes | ActivitiesView*, ActivityPanel, text/activities*, Map | M |
| P10 water, lucht en duiken | zeilvaren, zeilbeeld, zeilwimpel3d, sailline, arcadeplane-diensten, divespots, duikvondsten, swimmers3d, poolwater, taxirank, gamefeel | nieuwe Activities-bestanden + Vehicles | M |
