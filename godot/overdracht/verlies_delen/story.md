# Verliesanalyse DEEL=story

Alleen gelezen (grep/sed/python); niets gebouwd of gedraaid. Godot-paden staan relatief aan godot/ of godot/src/. `?` = oordeel op naam/kop of niet volledig nagegaan.

## 1. Modules

module | oordeel | godot-tegenhanger | wat ontbreekt
---|---|---|---
airstory.js | AFWEZIG | - | Lucht-terugblik en ballonpraat: 0 van 31 teksten in godot/text; vlag BALLON niet gezet
akte1_aaa.js | AFWEZIG | - | Regelkaarten, aankleding, tussenbeats, openingsbeelden, wachtfiguren, nasleeprij, finishcamera en sting van M01-M06: geen haak in de port
akte1_plan.js | AFWEZIG | - | M06 korte vasthoudhandelingen, M05 finishcamera/podium/"bijna"-regel
akte1sets.js | AFWEZIG? | - | Meubelaankleding van de akte 1-ruimtes (kamersets in de port zijn kale dozen)
akte2_plan.js | AFWEZIG | - | Plannen voor M07-M11 en A1: kaarten, aankleding, wachtfiguur, publiek (0 van 7 teksten)
akte34_beats.js | AFWEZIG | - | Openingscamera per stap, tussenbeats en nasleep M12-M26 (5 van 24 teksten, via defs)
barkbag.js | VOL | Gde.Game/Audio/Pure/Barks.cs (BarkBag) | Niets gevonden
chaptermilestones.js | NVT | - | Geen importeur in JS (alleen data/test); 16 mijlpalen
cinedrive.js | NVT | - | Gescripte autobanen voor trailer en introfilm (three.js); zie intromontage
cinehide.js | AFWEZIG | - | Verkeer en boten die door een opname rijden worden niet verborgen (FilmingChanged raakt alleen HUD/camera)
cinelens.js | AFWEZIG | - | Lens vrijhouden van straatmeubilair/bomen; port test alleen gebouwen (CutsceneView clear)
cinelimit.js | NVT | - | Vangnet voor vastlopende film; port stopt op Duration
cinematics.js | VEREENVOUDIGD | Gde.Game/Cutscenes/CutsceneDirector.cs, CutsceneView.cs | Momenten buiten het verhaalscript: missie-intro/-faalfilm, landmark-orbit, reisfilms, Opnieuw-haak, camera-takes; uitslagkaart
cineshots.js | VOL | data-src/cutscenes/export.mjs (calmShots) + Choreography.cs | Ingebakken bij export; shottypen ots/dolly/cut/close/orbit/insert/push/follow/crane worden afgespeeld
cinesub.js | VOL | Gde.Game/Cutscenes/CutsceneDirector.Speak | Niets (0,25 s uitloop)
cinetemplates.js | AFWEZIG | - | Startsein-, finish- en voertuigsjablonen voor races/checkpoints (M01, M05, M15, M19, M26)
cutaudio.js | AFWEZIG | CutsceneDirector.SoundRequested (alleen fx sfx) | Automatisch geluidsplan: motor/sirene/bel/duif bij bewegende props; alleen de eigen sfx-fx komen mee
cutdirector.js | VOL | data-src/cutscenes/export.mjs | Regiemotor draait bij export; shots zitten in cutscenes.act*.json
cutface.js | AFWEZIG | - | Stemming per regel (4 regels: verdrietig/boos/verbaasd/blij); Figure heeft geen gezicht
cutgates.js | AFWEZIG? | - | Poorten voor losse regiemomenten; de momenten zelf bestaan niet
cutmask3d.js | NVT | - | three.js-shader voor open bakwegen, geen verhaaldata
cutpreview.js | NVT | - | Ontwikkelpreview; alleen sceneIdsFor gebruikt door export
cutpreviewui.js | NVT | - | Web-ontwikkelpagina
cutrecepten.js | VOL | data-src/cutscenes/export.mjs | Ingebakken in geexporteerde shots (4 scenes met recepten)
cutregister.js | NVT | - | Gegenereerde witte lijst voor gast-cutscenes; in port speelt elke speler zelf
cutscenegrip.js | VEREENVOUDIGD? | Gde.Game/Cutscenes/Choreography.cs (carry/drop) | Grepen en houdingen per voorwerp (hand, twee handen, hoogte per soort)
cutscenehost.js | VEREENVOUDIGD | Gde.Game/Cutscenes/CutsceneView/Director/Figure/Shapes | Poseclips, licht per scene (130x light:), gezichten, fx buzz/door/cups/pulse/tablecups (12x), ambience, gebouwde kamersets (nu dozen)
cutscenemodels.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs (propFoot) + Shapes.cs | 68 van 90 propsoorten (319 van 657 instanties) als generiek blok of simpele auto; geen wereldmodellen
cutsceneready.js | VEREENVOUDIGD | Main.Modules SetupCutscenes (Paused tot Settled) | Meting van alle niveaus langs shotpad, zwartduik, timeout-terugval; alleen voor films zonder scenes
cutscenes.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs (openingActs, flatScene, quickScene) | Regie overgezet; 12 niet-naam/sfx-fx en licht vallen weg
cutscenes_akte1.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience; M01.3 en M01.5 alleen als dialoog (stage-cue)
cutscenes_akte2.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_akte3.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_akte4.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience; M26.10/M26.12 niet gefilmd
cutscenes_akte5.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_akte6.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_depth_city_air.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_depth_h5h6h12.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_depth_service_ships.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_first_days.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience; h1x-flat alleen dialoog
cutscenes_h11h16.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_h1h3.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_h4h6.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_h5h14.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_h7h10.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_sidearcs.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_stad_gebied.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_u40_h4h11h12.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_u40_kennismaking.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_u40_loopbanen.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_wadden.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenes_westerkwartier.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs -> cutscenes.act1-6.json | Regie (posities, shots, cues) omgezet; light/mood/offscreen/mirror en poseclips gestript, props als blokken, geen ambience
cutscenesfx.js | AFWEZIG | - | 0 van 157 ambiencebedden en 0 van ca. 115 geluidsmomenten per scene-id
cutscenewarm.js | VEREENVOUDIGD? | Main.Modules (Settled) | Vooruit-warmen en wachtpoort bij plekwissels
cutscript.js | VEREENVOUDIGD | Gde.Game/Cutscenes/Choreography.cs, CutsceneData.cs, CutsceneFit.cs | Cuevelden light/mood/mirror/delay; poseclip-anims (kat-* 14x, sprong, klim, stop) niet in Figure
dialogueform.js | AFWEZIG | - | Overlap/onderbreking/stilte: 157 regels met form worden na elkaar met vaste 0,1 s (film) of 0,25 s (dialoog) gespeeld
heist.css | NVT | HeistSystem/HeistView | Web-DOM-opmaak (de panelen zelf ontbreken, zie heistui)
heist.js | VEREENVOUDIGD | Gde.Simulation/Story/HeistSystem.cs, HeistPlan.cs; Gde.Game/Story/HeistView.cs; defs.mjs museum() | Zekeringkast (3), slot (4 pinnen), cijferslot 19-5-3 en zakkenrol-meter zijn "sta stil"-holds; bouwtekening, vluchtboot, alarm, slotshot en ca. 10 bewakersregels weg; hulp na missers weg
heistboot.js | AFWEZIG | - | Aanlegplaats en vaarrichting vluchtboot; M06 is nu lopen naar een punt, geen boot
heistrollen.js | VEREENVOUDIGD | Gde.Simulation/Story/HeistSystem.JobOf | 2 van 4 rollen (uitkijk en schipper niets), geen buitverdeling of tegen-elkaar, geen Kluisklus
heistui.js | AFWEZIG | - | Minigamepanelen, blauwdruk met bewakers, kaart op het kussen, alarmvignet, houd-O-om-over-te-slaan
heistzicht.js | VOL | HeistSystem (FillSeconds 0,7 / DrainSeconds 1,6) + HeistView-meter | Waarschuwing vanaf 60 procent niet nagegaan
helirun.js | VEREENVOUDIGD | StoryWorld TaskKind.Land (M12) | Medische vlucht als minigame (rooster-variant, mand stilhouden, stadia, spraak, score) is opstijgen en landen op een punt; 1 van 17 teksten
introkitchen3d.js | VEREENVOUDIGD | Shapes.Room("keuken") | Ingerichte keuken van de opening vervangen door kale kamer met tafel en stoelen
intromontage.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs film "montage" | 1953 regels montage (stad, verkeer, grachten, mensen) wordt 3 camerashots en 2 titelkaarten, 19 s; 0 van 15 teksten
introwater.js | NVT | - | Hulp voor boot in de montage; boot komt niet voor
jellebaas.js | AFWEZIG | - | Jelle als eindbaas: offerte per akte, handlanger, opkopen van plekken (0 van 30 teksten)
karakterbonus.js | AFWEZIG | - | Tessa/Tammo-bonussen (boerderij, voetbal, garage), uitlegregels en overnamehaak (1 van 25 teksten)
karakterkast.js | VEREENVOUDIGD? | Gde.Game/Wardrobe/ClosetPages.cs | Haarsectie van de kast (personage-agent)
karaktermaker.js | VEREENVOUDIGD? | Gde.Simulation/Wardrobe (Appearance, Creator-commando) | Makerstappen lichaam/huid/haar/gezicht in 3 standen (personage-agent)
karaktermakerui.js | AFWEZIG? | - | Geen makerscherm gevonden; alleen commando en keuze Tammo/Tessa (personage-agent)
loopbaan.js | VEREENVOUDIGD | data-src/economy/career.json + Economy/CareerSystem.cs + Menu/WorkPages.cs | 19 vakken, niveaus, loonfactoren, titels en 2000-bonus aanwezig; eigen startplek met "start"-knop, "wat"-teksten en eenmalige rangmeldingen beperkt (15 van 52 teksten)
loopbaanbarks.js | AFWEZIG | - | Barklogica (kans 0,4, 75 s tussenruimte, geheugen 12)
loopbaanbarks_data.js | AFWEZIG | - | 0 van 3648 barks (19 vakken x 6 niveaus x 32), inclusief de opnames
loopbaanhandel.js | VEREENVOUDIGD | Economy/TradeSystem.cs | Alleen oogst-kg en snacks; zaaigoed/mest/overige goederen ontbreken (reservering vervalt terecht)
loopbaanhandelboer.js | VEREENVOUDIGD? | TradeSystem (farm.ShedKg) | Partijen van 10 kg, eerlijke prijs uit vrachtketen, ruimtecontrole niet gezien
loopbaanhandelboerui.js | VEREENVOUDIGD? | Gde.Game/Economy/TradePages.cs | Blok in tabblad Erf en opslag (op naam)
loopbaanhandelnet.js | NVT | commando's TradeSystem + replicatie | Vervangen door authoritative simulatie
loopbaankaarten.js | AFWEZIG | - | Eenmalige loopbaankaart bij de verhaalstap (loopbanen-veld niet geconverteerd)
loopbaanlive.js | VEREENVOUDIGD? | Economy/CareerSystem.Earn/Add | Barks, kaartmeldingen, terugblikpraat; rest op hoofdlijn
loopbaansamen.js | AFWEZIG | - | Crew in club/erf: uitnodigen, teambonus 15 procent per extra speler (max 3), 40 procent clubkas
loopbaansamennet.js | AFWEZIG | - | Berichten en schermen voor het crewspel
loopbaanui.js | VEREENVOUDIGD | Menu/WorkPages.cs | Detailpaneel per vak (bereikt, volgende doel, loon, bezigheden met stand), iconen en balken; alleen een regel per vak
missie_snackbar.js | AFWEZIG | - | Regels bijbaan/zijmissie Overlast bij de snackbar (3 acties)
missiedecor.js | AFWEZIG | - | Aankleding van missieplekken (Bourtange re-enactment, Tinus' erf, publiek)
missiefeedback.js | VEREENVOUDIGD | Main.Hud (titel, label, vraag, meters) | Voortgangsteller (bv. 3/7), wachtreden, resterende tijd en maat ontbreken
missiegroepen.js | VOL | StorySystem (_missions, run per speler) | Meerdere gelijktijdige missies native
missielus.js | VOL | StorySystem.Tick | Alle runs tikken; native
missiesfeer.js | VOL | data-src/audio/score.json (23 moods, 9 jobs) + Score.cs | Niets gevonden
missiestart.js | NVT | - | Web-HUD-volgorde bij missiestart
missievoertuig.js | VEREENVOUDIGD? | StoryWorld.Place | Uitzondering "missievoertuig is nooit autodiefstal" niet gevonden
missionbeats.js | AFWEZIG | - | Tussen-beats en nasleeprij op de uitslagkaart (7 van 28 teksten via defs)
missioncheckpoint.js | VEREENVOUDIGD | StorySystem Snapshot/Checkpoint + StoryWorld.Guard | Checkpoint per stap aanwezig; grace bij verlaten voertuig 45 s; momentopname van wereld/voertuig en Opnieuw-aanbod eenvoudiger
missioncurve.js | NVT | - | Audit van moeilijkheidscurve
missionduo.js | NVT | - | Alleen voor missies buiten volgorde; kan niet in de port
missiongates.js | VEREENVOUDIGD | Gde.Simulation/Story/StoryFacts.cs | Poortteksten en "waar haal je het"-route; alleen night/wanted/owns:bike
missionicons.js | AFWEZIG | - | 0 van 30 missie-iconen (kaart, telefoon, HUD)
missionlanes.js | AFWEZIG | - | Fatbike-lanes (M08 is nu alleen lopen) en dronken kroegencrowd (M16 kale route)
missionmap.js | AFWEZIG | - | Kaartlagen van de lopende missie (items, lijnen, gebieden); alleen beacon + HUD-doel
missionmapdraw.js | AFWEZIG | - | mm-iconen, lijnen en gebieden op kaart/minimap
missionmaplive.js | AFWEZIG | - | Live snapshot voor kaartlagen
missionmarker3d.js | VEREENVOUDIGD | Main.Hud.Beacon, StoryGuideView | Markervormen en waypoint-stippen vervangen door gele cilinder/ringen
missionplace.js | NVT | world.json vaste coordinaten | Runtime plekzoeker voor rekwisieten
missionposts.js | AFWEZIG | - | Samen: de 3 bolwerken van M30 als posten verdelen; nu holds achter elkaar
missionquery.js | NVT | StorySystem/StoryFacts | Doorgeefluik voor modules
missionrequirements.js | VEREENVOUDIGD | StoryFacts | Eisen boat/weapon/racecar/car/heist en "verkeerd voertuig"-melding weg (port kent night, bike)
missionrules.js | VEREENVOUDIGD | StoryWorld.Follow/Lose, SkipPayShare | Jachtwachttijd, vastloop-detectie 12 s, opnieuw spawnen, dijketappes
missions.js | VEREENVOUDIGD | Gde.Simulation/Story/StorySystem.cs, StoryWorld.cs | Achtervolgers (caught:), zoeklicht (light:), eiersnelheid (eggs:) worden nooit gemeld; races met tegenstanders tot 2 decorfietsen; dronkenschap, aanhanger met pinautomaat, stunt-HUD, medailles/records, uitslagkaart, tijdklok in HUD
missions_akte12.js | AFWEZIG | - | Aankledingsplannen start/doelplekken akte 1-2
missions_akte2.js | VEREENVOUDIGD | tools/story/defs.mjs -> act*.json, world.json | Stappen van M08-M11 omgezet; regelkaarten, aankleding, wachtfiguren, mid-beats vallen weg
missions_akte3.js | AFWEZIG | - | AAA-laag M12-M16 (1 van 19 teksten)
missions_akte4.js | VEREENVOUDIGD | tools/story/defs.mjs -> act*.json, world.json | Stappen van M17-M21 omgezet; regelkaarten, aankleding, wachtfiguren, mid-beats vallen weg
missions_akte45.js | AFWEZIG | - | AAA-laag M17-M26 (7 van 43 teksten)
missions_akte5.js | VEREENVOUDIGD | tools/story/defs.mjs -> act*.json, world.json | Stappen van M22-M26 omgezet; regelkaarten, aankleding, wachtfiguren, mid-beats vallen weg
missions_akte6.js | VEREENVOUDIGD | tools/story/defs.mjs -> act*.json, world.json | Stappen van M27-M30 omgezet; regelkaarten, aankleding, wachtfiguren, mid-beats vallen weg
missions_defs.js | VEREENVOUDIGD | tools/story/defs.mjs, missions.mjs, world.mjs | Stappen omgezet; wegsnap (walk/drive) is stub, achtervolger/zoeklicht/ei-regels niet uitgevoerd
missions_nieuw.js | VEREENVOUDIGD | tools/story/defs.mjs, missions.mjs, world.mjs | Idem; regelkaarten (kaart:), dressing, posten niet omgezet
missionsdata_zij.js | AFWEZIG | - | 0 van 3 zijmissies (snackbar, picknickgans, trouwfoto)
missionsdata_zij2.js | AFWEZIG | - | 0 van 12 zijmissies (1 van 307 teksten)
missionsdata_zij_gebied2.js | AFWEZIG | - | 0 van 12 zijmissies (0 van 306 teksten)
missionstats.js | AFWEZIG | - | Cijferregels uitslag (tijd, schade, rondvaart/stunt)
missionstory.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs (NPC-namen/shirt), Cutscenes | Van 107 NPC's alleen naam en shirtkleur; faalregels/-scenes, poses, duelsprong, oogcontact, duivenzwerm, toast
missionstory_akte2.js | AFWEZIG | - | Faalregels, NPC en pose per missie; regieteksten komen uit script.json
missionstory_akte4.js | AFWEZIG | - | Faalregels, NPC en pose per missie; regieteksten komen uit script.json
missionstory_akte5.js | AFWEZIG | - | Faalregels, NPC en pose per missie; regieteksten komen uit script.json
missionstory_akte6.js | AFWEZIG | - | Faalregels, NPC en pose per missie; regieteksten komen uit script.json
missiontarget.js | VEREENVOUDIGD | tools/story/defs.mjs place() | Doelen als vaste coordinaat; geen shop/weg/boothuur-resolutie tijdens spelen
missionvehicleguard.js | VEREENVOUDIGD | StoryWorld.Guard/Place | Instapbaar houden na herhaald doodgaan; nu vehicle:gone/wrecked faalt de missie
missionwindow.js | VOL? | WindowDef + StorySystem.Advance | 1 venster in data (M06); meervoudige vensters niet nodig gebleken
rondvaartchase.js | NVT? | StoryWorld.Follow (M11) | Missie "rondvaart" is niet meer in de actieve verhaallijn; route-achtervolging vervangen
rondvaartlines.js | AFWEZIG | Transit/TourBoat.cs (alleen 29 coordinaten) | Welkom, halteverhalen, toeristenreacties en scenes: 1 van 88 teksten
rondvaartstatus.js | AFWEZIG? | - | Statusregel rondvaart (stemming toeristen)
story.js | VEREENVOUDIGD | Gde.Simulation/Story/StorySystem/StoryWorld; Main.Story | done-berichten (62, wel geconverteerd maar nergens getoond), after (13), automatische wissel Tammo/Tessa (14x player), lead-vertraging, herinneringen, akte-eindkaarten en recap, voorschot, finale/aftiteling/opdracht/post, unlocks (6)
story_pace.js | AFWEZIG | - | 28 mijlpaalmomenten met kaart (0 van 42 teksten)
story_pay.js | VOL | tools/story/convert.mjs (STEP_PAY) | Niets (reward in act*.json)
storyarc.js | VEREENVOUDIGD | StorySystem (volgorde, optional, pick) | Stapaliassen, geldtijdlijn, moot-regels, passedBetween; unlocks/vlaggen niet
storyarc_basis.js | VEREENVOUDIGD | speaker.* teksten, story ids | Cast (bio's, uiterlijk) en oude save-ids niet toegepast
storyarc_depth_city_air.js | VEREENVOUDIGD | tools/story/convert.mjs -> act1-6.json | Stappen en lead aanwezig (298 totaal); done-bericht niet getoond, player/unlocks/loopbanen/say niet.
storyarc_depth_h5h6h12.js | VEREENVOUDIGD | tools/story/convert.mjs -> act1-6.json | Stappen en lead aanwezig (298 totaal); done-bericht niet getoond, player/unlocks/loopbanen/say niet.
storyarc_depth_service_ships.js | VEREENVOUDIGD | tools/story/convert.mjs -> act1-6.json | Stappen en lead aanwezig (298 totaal); done-bericht niet getoond, player/unlocks/loopbanen/say niet.
storyarc_loopbanen.js | VEREENVOUDIGD | tools/story/convert.mjs -> act1-6.json | Stappen en lead aanwezig (298 totaal); done-bericht niet getoond, player/unlocks/loopbanen/say niet.
storyarc_nieuw.js | VEREENVOUDIGD | tools/story/convert.mjs -> act1-6.json | Stappen en lead aanwezig (298 totaal); done-bericht niet getoond, player/unlocks/loopbanen/say niet. WHY (6), CLUES (91 teksten), PARTS-recaps (24 van 69), 44 personages niet.
storyarc_u40_h4h11h12.js | VEREENVOUDIGD | tools/story/convert.mjs -> act1-6.json | Stappen en lead aanwezig (298 totaal); done-bericht niet getoond, player/unlocks/loopbanen/say niet.
storyarc_u40_h5h9h15.js | VEREENVOUDIGD | tools/story/convert.mjs -> act1-6.json | Stappen en lead aanwezig (298 totaal); done-bericht niet getoond, player/unlocks/loopbanen/say niet.
storyareas.js | NVT | - | Geen importeur in JS
storybase.js | VOL | PlayerStory.Save (activity count/held/seen) | Niets
storybridge.js | VOL | convert.mjs BRIDGES -> cues (12) | Niet-tijdens-missie-poort impliciet
storybridgerun.js | VEREENVOUDIGD | Dialogue/Director | Kopregel "waar en wanneer", wachten op rustig moment, muziekplaat
storycast.js | VEREENVOUDIGD | StoryStage.Seed (man/vrouw) | Looks van de Friese cast (Jelle, Durk, Douwe) voor figuren en portretten (personage-agent)
storycontact.js | AFWEZIG? | - | Bellen/opnemen, voicemail, livestream, post, kaart, portretten en beller-id (0 van 7 teksten; contact in actieve stappen beperkt)
storydev.js | NVT | - | ?dev-paneel
storyeikea.js | NVT | - | Geen stap met goal eikea in de actieve boog (alleen oude)
storyfacades.js | AFWEZIG? | - | Eigen Wiebelwerk-gevel (gebouwen-agent)
storyfun.js | VEREENVOUDIGD | scene-stappen, kermis:ride | Afsluitscene/kermis als gewone stap; meet-scenes en Rotor Roelfs demoheli weg
storygroups.js | VEREENVOUDIGD? | PlayerStory per speler | Groepen vormen/verlaten, gedeelde verhaalstand per groep
storygroupslive.js | VEREENVOUDIGD? | MissionInvited/JoinMission | Missie-entiteiten en klok per groep
storygroupsnet.js | VEREENVOUDIGD? | StorySection/VotePanel | Groepsregister over het net
storyjump.js | NVT | - | Dev-sprong
storyketentest.js | NVT | godot/tests + bot | Testscript
storylegacy.js | AFWEZIG | JsImporter (leest story.done) | Oude stapvolgorde; bovendien wordt geimporteerde verhaalvoortgang nergens op StorySystem toegepast
storyline.js | VEREENVOUDIGD | Story/JournalPages.cs | Lijn met gedaan/nu/op slot, akte-stippen, beeld per stap, startknop
storymilestones.js | AFWEZIG | - | 9 wagen:*-vlaggen voor de snackwagen worden niet gezet
storymultiplayer.js | NVT | - | Alleen regeltabel zonder importeur
storyprops.js | VEREENVOUDIGD | Gde.Game/Cutscenes/Shapes.cs | Ca. 110 decorbouwers; port bouwt ca. 22 soorten, rest doos
storyprops3d.js | AFWEZIG | Game/Story/StoryProps.cs is iets anders | Jelle's reuzenvlag op de Martinitoren met pikbare touwen en skutsje-mast/zeil
storyquery.js | NVT | StorySystem | Doorgeefluik
storyradio.js | AFWEZIG | - | Rikus' nachtplaat en stille plaat (M28.2) op verhaalmomenten
storyrecap.js | AFWEZIG | - | Terugblik per mijlpaal en ankerzin
storyreis.js | VOL | convert.mjs case reis -> goto + scene | Niets (straal r)
storyremind.js | AFWEZIG | - | Herinnering na 5, 15 en 30 minuten
storyshop.js | VEREENVOUDIGD | arrive:shop:* (3 stappen) | Winkelmarkering "nodig voor je missie" en koopeis (in actieve data niet gebruikt), aankooptelling
storyskip.js | VEREENVOUDIGD | StorySystem.CanSkip/Skip | Na 90 s op een eis, 60 s in Ontspannen, na redding; bevestigingstekst; unlocks/vlaggen
storysteps.js | AFWEZIG | - | Dagboekregel en "wat je nu weet" per stap (0 van 442 teksten)
storysteps_depth_city_air.js | AFWEZIG | - | Idem voor die blokken
storysteps_loopbanen.js | AFWEZIG | - | Idem voor 20 loopbaandiensten
storytalk.js | VEREENVOUDIGD | Dialogue.cs + stage cues | Sprekerkleur, telefoonkanaal-effect, form (overlap/onderbreking)
storytext.js | VEREENVOUDIGD | tools/story/convert.mjs | 89 van 3802 gesproken regels ontbreken (76 banter B2-B5, 13 zij S71-S75)
storytravel.js | NVT | - | Reisfilmpjes achter de vlag ?reizen
subtitle.css | VEREENVOUDIGD | Ui/Hud.Aids.cs (grootte, achtergrond) | Sprekerkleuren en .nl-sub-stijl
subtitlegate.js | VEREENVOUDIGD? | CutsceneDirector wachtrij + een Label | Voorrangsregels (menu/laden/radio/autopraat) niet als poort nagegaan
subtitles.js | VOL | data-src/subtitles/dialect.json + DialectHelp.cs | 362 sleutels geladen; alleen de inline-gloss voor films ontbreekt
subtitleui.js | VEREENVOUDIGD | Hud.Subtitle | Sprekernaam apart/gestyled; nu "Naam: tekst"
tessarules.js | AFWEZIG | - | Boerenregels van Tessa (0 van 14)
verhaaldagboek.js | VEREENVOUDIGD | Story/JournalPages.cs | Alleen titel + lead, max 40; geen beeld, hoofdstuk, eigen woorden, "Tot nu toe"
verhaalui.js | AFWEZIG | - | Personagescherm met 3D-model en bio (0 van 28 teksten uit characters.js)

## Tellingen

Modules: 185. VOL 15, VEREENVOUDIGD 86, AFWEZIG 60, NVT 24; waarvan 20 met ?.

| categorie | port | JS |
|---|---|---|
| verhaalmissies | 30 | 30 |
| verhaalstappen (268 activiteiten + 30 missies) | 298 | 298 (afgeleid uit dezelfde STEPS; JS niet uitgevoerd) |
| stages in de port (scene 269, goto 244, signal 150, hold 24, choice 11, route 2, pay 1) | 701 | n.v.t. |
| zijmissies (zij 3, zij2 12, gebied2 12, sidearcs 12) | 0 | 39 |
| scripted gesproken regels (zonder app-stil) | 3713 | 3802 |
| app-berichten (app-stil-teksten in godot/text) | 64 | 64 |
| regels met opname in act1-6 (port) | 3789 van 3804 | n.v.t. |
| carriere-debuutregels (tekst, zonder opname) | 59 | n.v.t. |
| radio-spots + bruggen als cue | 31 | 19 + 12 |
| keuzevragen / opties | 11 / 31 | niet apart geteld |
| films (act1-6: 300, act7: 3 incl. montage) | 303 | 285 van 286 story-<stap>-ids uit cutregister gedekt (h1x-flat niet; 8 overige ids niet te koppelen) |
| shots / cues / acteurs / props in films | 3236 / 22743 / 1113 / 657 | niet vergelijkbaar |
| propsoorten met eigen vorm | 22 van 90 | |
| dialoog zonder film (cue 53, unplayed 47, radio 31, talk 12, ambient 1) | 144 | |
| scene-ambience / geluidsmomenten | 0 / 0 | 157 / ca. 115 |
| form-regels (overlap/cut/pause) | 0 toegepast | 157 |
| done-berichten getoond | 0 | 62 |
| loopbaanbarks | 0 | 3648 |
| loopbaanvakken | 19 | 19 |
| personagebio's | 0 | 28 |
| CLUES-teksten / dagboekregels storysteps | 0 / 0 | 91 / 442 |
| rondvaartregels | 1 | 88 |
| missie-eisen (soorten) | 2 (+wanted) | 7 |
| heistrollen / heist-minigames | 2 / 0 | 4 / 4 (zekering, slot, zakkenrol, cijferslot) |

## Grootste verliezen

1. Zijmissies: 0 van 39.
2. Geimporteerde JS-save: verhaalvoortgang (done/skipped/flags/pick) wordt gelezen door JsImporter maar nergens op StorySystem toegepast (GameImported wordt alleen door ProgressSystem en kleding afgehandeld; MarkDone heeft geen aanroeper). Het verhaal begint opnieuw.
3. Loopbaanbarks: 0 van 3648.
4. Missiemechanieken: achtervolger (M10, M22), zoeklicht (M11) en eiersnelheid (M09) hebben een fail-signaal in de data dat nooit wordt gemeld; fatbike-lanes (M08), dronkenschap (M16), heli-minigame (M12) zijn weg of een punt-naar-punt.
5. Heist M06: 4 minigames worden holds; bouwtekening, vluchtboot, alarm, bewakersregels weg; 2 van 4 rollen.
6. Missie-presentatie (AAA-laag): regelkaarten, aankleding, tussenbeats, nasleep, openingscamera's, uitslagkaart, kaartlagen, iconen; HUD toont geen tijdklok (6 missielimieten + 9 staplimieten) en geen voortgangsteller.
7. Filmgeluid en -sfeer: 157 ambiencebedden, ca. 115 geluidsmomenten, licht, gezichten/stemming, 157 dialoogvormen; 68 van 90 props een blok.
8. Verhaalflow van story.js: 62 done-berichten, automatische Tammo/Tessa-wissel, akte-eindkaarten en recaps, finale/aftiteling, herinneringen, 28 mijlpalen, unlocks, wagen-vlaggen.
9. Naslag voor de speler: dagboek (0 van 442 regels), personages (0 van 28), recap, clues (in JS al uit het menu).
10. Teksten rondom: rondvaartgids 1 van 88, Jelle-eindbaas 0 van 30, Tessa-regels 0 van 14, 89 gesproken regels (B2-B5, S71-S75), loopbaan-crew (teambonus/clubkas) afwezig.

## Herstelpakketten

| pakket | JS-bronnen | doel in godot | omvang |
|---|---|---|---|
| P1 save-import verhaal | story.js (opslag), storylegacy.js | src/Gde.Simulation/Story (handler GameImported), tests | S |
| P2 zijmissies | missionsdata_zij*.js, sidearc*.js, missie_snackbar.js | tools/story (nieuwe converter), data-src/story (eigen bestand), kleine SideMission-module | L |
| P3 missiemechanieken | missions.js, missionlanes, missionrules, missionrequirements, helirun | Simulation/Story/StoryWorld (nieuwe TaskKinds), tools/story/world.mjs | L |
| P4 heist compleet | heist.js, heistui, heistboot, heistrollen | Simulation/Story/Heist*, Game/Story/HeistView + panelen | M |
| P5 missie-HUD, kaart en uitslag | missiefeedback, missionmap*, missionicons, missionstats, missionbeats | Game/Ui, Game/Map, Game/Story | M |
| P6 aankleding en regelkaarten | missiedecor, akte*_*, missions_akte*, cinetemplates | tools/story export + Game/Story (decor) | L |
| P7 filmgeluid, vorm en sfeer | cutaudio, cutscenesfx, dialogueform, cutface, licht | data-src/cutscenes/export.mjs, Game/Cutscenes/CutsceneDirector | M |
| P8 filmbeeld | storyprops, cutscenemodels, cutscenegrip, intromontage, cinehide/lens | Game/Cutscenes/Shapes, CutsceneView | L |
| P9 verhaalflow | story.js, storyremind, storyrecap, story_pace, storymilestones, storycontact, storyradio | Simulation/Story (nieuw partial), Game/Story, Phone | M |
| P10 dagboek en personages | storysteps*, verhaaldagboek, verhaalui, characters.js, storyline | Game/Story/JournalPages + data-export | M |
| P11 loopbaan | loopbaanbarks*, loopbaankaarten, loopbaansamen*, loopbaanui, karakterbonus, jellebaas, tessarules | Game/Economy, Game/Menu, data-src/economy | M |
| P12 ontbrekende regels en rondvaart | script.json B2-B5/S71-S75, rondvaartlines | tools/story/convert.mjs, Transit/TourBoat | S |

Overlap: P1, P3 en P9 raken Simulation/Story; gebruik aparte partial-bestanden. P6/P7/P8 delen de export en Game/Cutscenes.
