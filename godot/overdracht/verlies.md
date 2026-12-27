# Verliesanalyse Godot-port (godot/main, 27-12)

Statisch onderzocht (lezen, grep, teksttellingen) door 11 deelagents. Niets gebouwd, gestart, getest of in beeld gezien.
Een `?` = oordeel (deels) op naam of kopcommentaar. Teksttellingen zijn meest letterlijke matches (indicatie). "VOL" is vaak niet regel voor regel nagegaan.
Zelf nagecontroleerd in de code: vijf economie-events worden nergens gepubliceerd; `WaterType` heeft alleen de standaard "plas"; de port kent `AgeGroup.Child`.

## Tellingen

| deel | modules | VOL | VEREENV. | AFWEZIG | NVT |
|---|---|---|---|---|---|
| verhaal | 185 | 15 | 86 | 60 | 24 |
| activiteiten | 259 | 13 | 123 | 108 | 15 |
| economie en UI | 257 | 6 | 139 | 70 | 42 |
| audio en natuur | 147 | 10 | 73 | 48 | 16 |
| net, save, voortgang | 196 | 23 | 98 | 47 | 28 |
| verkeer, politie, straat | 147 | 27 | 55 | 55 | 10 |
| overig 1 | 373 | 44 | 118 | 157 | 54 |
| overig 2 | 374 | 69 | 103 | 130 | 72 |
| overig 3 | 374 | 25 | 84 | 172 | 93 |
| loopbaan, bedrijf, carbid | 36 | 4 | 15 | 15 | 2 |
| **JS beoordeeld** | **2348** | **236** | **894** | **862** | **356** |
| voertuigen/gebouwen/personages (niet beoordeeld, andere agents) | 366 | | | | |
| databestanden en bouwstappen (apart) | 375 | 25 | 37 | 100 | 213 |

Van de 1.992 JS-modules die niet NVT zijn: 12% VOL, 45% vereenvoudigd, 43% afwezig.

## 20 grootste verliezen

1. JS-save importeren zet geld, gezondheid, wapens, voertuigen, bezit, verhaalstand en statistieken niet over (gelezen, niet toegepast; 1 van 19 persoonlijke sleutels). Kledingimport leest het verkeerde pad.
2. Zijmissies 0 van 39, zijverhaalbogen 0 van 12, afrondingsteksten 0 van 137.
3. Pratende wereld vrijwel stil: loopbaanbarks 0/3.648, autopraat 2/303, gebabbel 1/277, vaste bewoners 0/72, dagroutines 9/138, Personages 28/121.
4. Code bestaat maar is niet aangesloten: vijf economie-events (geen vrijspeelvoertuigen 0/8, heling, voertuigschade, km-XP), geluidshaken (ondergrond, water, stations, sluizen, 14 cutsceneklanken), politie 2/10 haken, vissen kan op droog land, discgolf windstil.
5. Landschap en straatbeeld: 14.338 verkeersborden, 123.184 stuks meubilair, 2.941 waterplekken, 945 streekplekken, 493 voetbalvelden, 459 turbines, 1.089 masten niet in 3D.
6. Water: 0 van 3.868 vaarnetreparaties; geen getij, wadplaten, zeeschepen, sluisdeuren; niet zwemmen.
7. Prestaties: hoogstens ca. 132 van 254 actieve haalbaar; records en medailles niet geschreven; kledingbeloningen 0/26.
8. Missiemechanieken: achtervolger, zoeklicht, eiersnelheid kunnen niet mislukken; fatbikes, dronkenschap en helivlucht weg; museumkraak-minigames zijn "sta stil".
9. Voetbal: commentaar, tv-regie, coachen, trainingen (0/5), sponsors, scouting, beker, dorpsclubs.
10. Bijbanen: intro's, bazen, klantpraat, 26 regelkaarten en eigen mechanieken weg (57 banen zijn generieke ritten); machinist weg terwijl de tekst hem nog belooft.
11. Ommeland/levende wereld: dorpsuitjes, wereldeinden 0/12, streekontmoetingen 0/25, streekvondsten 0/32, dagevenementen 0/12, Beppe (11 modules).
12. Winkels: botendealer, helidealer, spuiterij, jachtwinkel, garagebox, woonwarenhuis zonder locatie (14 voertuigen, 5 wapens onbereikbaar); upgrades 0/18 rij-effect; lak 0/11; tuning-uiterlijk 0/±94.
13. Verkeer en aanrijden: voetgangers worden alleen opzij geduwd (geen letsel/ragdoll/vergrijp); geen boetes, 0/74 afsluitingen, uurdrukte, richtingaanwijzers; vergrijpen 5/11; geen politieschoten of -boten.
14. Bezit en boerderij: 19.168 panden en 13.778 percelen (port: 14 en 5); contracten, personeel, machines (3/11), productieketens 0/6; ziekenhuis, politie, kerk zijn te koop (uitsluitlijst ontbreekt).
15. Geluid: synth 15/145, radio alleen in voertuig, ±830 stemclips nooit afgespeeld plus 649 regels niet geladen, stadion, omgevingsklank, carillon.
16. Films en verhaalflow: 0/157 ambiences, ±115 geluidsmomenten, filmlicht, 68/90 props als blok; 62 "klaar"-berichten ongetoond; dagboek 0/442; finale en aftiteling.
17. Instellingen, cheats, comfort: instellingen 29/108 rijen, cheats 4/35, geen bewaren bij afsluiten, snelsave, F5/F9, vastloopvangnet, camera tegen gebouwen.
18. Samen spelen: gast bewaart niets en neemt niets mee (botst met #429); PvP-arena, figuurkeuze, zinnenwiel, huisbezoek, cutscenes samen, dedicated server.
19. Reizen en kaart: echte dienstregeling (2.965 haltes, 208 lijnen, 16.384 ritten) niet geladen; taxi/trein is een lijnplaatje van 4 s; kaart 13 van 35 lagen, geen zoeken/legenda/GPS-afslag; HUD mist 12+ onderdelen.
20. Platforms en bouw: geen dedicated server, Android, web, installers, `gde://`; de port heeft geen eigen wereldbouwer en hangt aan `scripts/world` en `game/js` (verdwijnt JS, dan verdwijnen die regels).

Ook: de port heeft kinderen (12% overdag) tegen het besluit van 19-12 (volgens de verkeersagent; het besluit zelf niet nagezocht).

## Herstelpakketten (parallel, verdeeld op doelmap)

Golf 0 (eerst, één agent, raakt `GameSession.*`/`Main.*`; daarna zijn die bestanden per pakket alleen via kleine haakregels):

| # | inhoud | maat |
|---|---|---|
| R0 | save-import toepassen + kledingpad; events publiceren; geluids- en politiehaken; `WaterType` en wind; winkellocaties; upgrade-effect | M |

Golf 1 (parallel):

| # | eigen doelmap | inhoud | bronpakketten in bijlage | maat |
|---|---|---|---|---|
| R1 | Simulation/Story | zijmissies, zijbogen, missiemechanieken, museumkraak, verhaalflow, Beppe | story P2-P4,P9; world1 P2,P4; world3 P1 | XL, evt. splitsen zij-/hoofdverhaal |
| R2 | Game/Cutscenes, Game/Story, data-src/cutscenes | filmgeluid, -beeld, licht, dagboek, personages, regelkaarten | story P6-P8,P10-P12; career P6 | L |
| R3 | Simulation+Game/Pedestrians, Services, Dialogue | praten, bewoners, straatleven, publiek, kinderen eruit, levende stad | world1 P1,P3; traffic P8; world2 P7; world3 P4 | L |
| R4 | SideJobs | bijbaanregels en teksten, vracht, machinist, snackwagen | activities P2-P4; world2 P2; world3 P3,P10; economy P12 | L |
| R5 | Activities, Football | sport, golf, hengel, duiken, carbid, sfeer, postgame-minigames | activities P5,P6,P8-P10; career P2; world2 P9 | XL, voetbal apart |
| R6 | Economy, Business | bezit, boerderij, ketens, loopbaankeuzes en -momenten | economy P5; activities P7; world1 P5; world2 P4; career P1,P3,P4,P8 | L |
| R7 | Ui/Shops, Interiors, Wardrobe, Home | winkelinhoud, lak, tuning, woningmarkt, thuis, flat, zitten | economy P3,P4,P6; world1 P6; world3 P2,P5 | L |
| R8 | Audio | effectentabel, radio, omgeving, stadion, stemmen | audio P2-P7,P11; data P4 | L |
| R9 | Simulation/Traffic, Police, Game/Police | boetes, afsluitingen, vloot, lichten, politie-eenheden | traffic P3-P5; world2 P6 | L |
| R10 | Combat, Characters | aanrijden, ragdoll, gore (grenzen 6b/6c), aim-assist | traffic P1,P10 | M (afstemmen met personage-agent en R3) |
| R11 | Map, Ui (HUD), Phone | kaart, minimap, navigatie, HUD, meldingen, missie-HUD, telefoon | economy P7,P8,P10; story P5; world3 P6; world2 P10 | L |
| R12 | Settings, Menu, Photo, Release | instellingen, cheats, menu's, onboarding, foto, snelsave | economy P9,P11; net P4-P7,P11; world1 P8; world3 P7 | L |
| R13 | Progress | prestatiebronnen, records, beloningen, verzamelingen, % klaar | net P3; world1 P9 | M (na R1, R3-R6) |
| R14 | Multiplayer | gastvoortgang, identiteit, bezit mee, PvP, wedstrijden, dedicated server | net P2,P8-P10; world2 P8; world3 P11 | L |
| R15 | tools/Gde.Baker, TileStreamer, Props | water, zee, bruggen, borden, meubilair, landschap, Ommeland, gevelkleuren | data P1-P3,P7-P9; traffic P6,P7; world1 P7; world2 P1,P11 | XL, splitsen water / straat / Ommeland |
| R16 | Transit, Game/Transit | dienstregeling, reisrit, aankomsthandelingen, boarding | data P5; world2 P3; traffic P9; world1 P10 | M |
| R17 | Driving, speler en camera | zwemmen, klimmen, valschade, vangnet, camera | world2 P5 | M (afstemmen met voertuigagent) |
| R18 | packaging, scripts | platforms, installers, iconen, fonts, laadbeelden | data P10-P12 | L, met eigenaarbesluit over platforms |

Gedeelde bestanden (`text/*.nl.json` per systeem, `data-src`, `GameSession.*`): elk pakket houdt zijn eigen tekstbestand; `Gde.Core` niet wijzigen zonder coördinator.

# Bijlagen: per module en per databestand

## Bijlage: Verhaal

### Verliesanalyse DEEL=story

Alleen gelezen (grep/sed/python); niets gebouwd of gedraaid. Godot-paden staan relatief aan godot/ of godot/src/. `?` = oordeel op naam/kop of niet volledig nagegaan.

#### 1. Modules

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

#### Tellingen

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

#### Grootste verliezen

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

#### Herstelpakketten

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


## Bijlage: Activiteiten

### Verliesanalyse: activities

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

#### Tellingen
- Modules: 259. VOL 13, VEREENVOUDIGD 123, AFWEZIG 108, NVT 15; 47 oordelen met ? (op kop/naam of niet tot op regelniveau nagegaan).
- Activiteiten: JS-register 28 (+ padel); port 32 definities (incl. varianten/drift/zijlijnen). Ontbrekend: vluchtdienst, vaardienst, voetbaltraining (vliegschool zonder plek; pvp/safehuis/snackketen/evenementen elders).
- Bijbanen: 57/57 gedefinieerd (12 rondetypes); eigen regels veelal samengevoegd tot RideRun (23 banen), DeskRun (15).
- Moeilijkheden: 3/3 (medaillefactor 1,25/1/0,8). Recordsleutels per variant aanwezig.
- Vragen: keuzebanen 62/62, rechtbank 15/15, boa 10/10, snackacties 9/9, taxiritten 11/11, lading 15/15.
- Data: clubs 32/32; vissoorten 29/29 (watertype niet bereikbaar: 1 van 7 tabellen in gebruik); verzamelitems kunstwerken 100, herkenningspunten 574, uitkijk 6, eierballen 30, geheimen 8, wrak 3; beloningen 28; vlieglessen 20; discgolf 9/9; pitch&putt 6/6; gewassen 6/6; boerderijtaken 4/7; duikplekken 3/64; bodemvondsten 0/10; voetbaltrainingen 0/5; commentaar 29 regels (eigen) vs 486; padelparen 0/6; hengels 0/4, aas 0/6; midgetbanen 0/3; bezienswaardigheden rondvaart 3/7; ketens 0/6; boerderijcontracten 0.
- Teksten (automatische, ruwe telling van unieke letterlijke strings >= 14 tekens in mijn JS-modules, exact teruggezocht in godot/text en data-src): 252 van 3525 (7%). Ruis mogelijk (herschreven teksten tellen als ontbrekend).

#### Grootste verliezen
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

#### Herstelpakketten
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


## Bijlage: Economie en UI

### Verliesanalyse Godot-port, deel economy_ui

Alleen gelezen (branch godot/main); niets gebouwd, gestart of getest. `?` = oordeel op naam/kopcommentaar, niet in de code nagegaan.

#### 1. Modules

module | oordeel | godot-tegenhanger | wat ontbreekt
--- | --- | --- | ---
a11y.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
a11y.js | VEREENVOUDIGD | UiTheme.UseColors, SubtitleBack/Size | kleurenstand alleen HUD-kleuren (niet kaart/markers); geen markerVormen, textSize, rustigDrukwerk, flitsen beperken, middenstip, cameraDeinen
a11ylogic.js | VEREENVOUDIGD | UiTheme.cs | WCAG-contrast, marker/route-kleurtransformaties en hulpfactoren (helpTime/helpDamage/helpGates/tikStand) ontbreken
actionradial.js | VEREENVOUDIGD | Driving/ActionWheel.cs | 1 ring; geen pagina's per situatie, geen zenderwiel-actie
actionradialui.js | VEREENVOUDIGD | ActionWheel._Draw | geen pagina-aanduiding, iconen en actuele stand
areasoverview.js | VEREENVOUDIGD | Progress/CollectionPages.cs | geen minikaart met 8 pins en detail met 5 vinkjes
choicepanel.js | VEREENVOUDIGD? | Craft/CraftHud.cs, SideJobsView.cs | tekstklus-paneel niet teruggevonden als component
clothingpanel.js | VEREENVOUDIGD | Wardrobe/ClothesShopPages.cs, ClosetPages.cs, FigurePreview.cs | geen heren/dames/uni-tabs, sport-groep, vermommingsuitleg per outfit, geluiden
clubui.js | VEREENVOUDIGD? | Progress/CareerPages.cs | club-kaartenopmaak; inhoud door voetbal-agent
credits.js | VEREENVOUDIGD? | Ui/CreditsPage.cs, Logic/Credits.cs | aantallen licentieregels niet vergeleken
creditsstats.js | AFWEZIG | - | spelercijfers in aftiteling
departuretimelineui.js | VEREENVOUDIGD | Transit/BoardPanel.cs | platte lijst van 8 regels; geen tijdlijn
difficultycard.js | VEREENVOUDIGD | Ui/NewGameScreen.cs | 3 niveaus kiesbaar; geen uitleg per niveau, geen 3 meters (tijd/politie/verkeer), geen Aanpassen
difficultypanel.js | VEREENVOUDIGD | Combat/CombatHud.Settings() | alleen niveau-keuzelijst; losse moeilijkheidsopties ontbreken
difficultyui.js | VEREENVOUDIGD | Ui/NewGameScreen.cs | geen kaart met sneltoetsen 1-4 en optiescherm
ds-album.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-beweging.css | VEREENVOUDIGD | GameSettings.ReduceMotion | alleen schudden/flitsen; geen animaties om te beperken
ds-bezit.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-components.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-galerij.js | NVT | - | ontwikkelgalerij
ds-keycap.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-laad.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-melding.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-menu-zeef.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-micro.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-motion.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-osk.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-schermen.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-scroll.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-spel.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-tokens.css | VEREENVOUDIGD | Ui/UiTheme.cs, Map/MapStyle.cs | handvol kleuren; geen tokens voor beweging, maatvoering, standen
ds-voetbal.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
dsbutton.js | VEREENVOUDIGD | UiTheme.Button/KeyCap | toets niet in de knop
dsmicro.js | AFWEZIG | - | microanimaties
dsscroll.js | AFWEZIG | - | scrollaanwijzing
dsvisual.js | AFWEZIG | - | tegels, stippen, tekens (ADR 0096); alles is tekstregels en knoppen
endcardimpact.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
endcardimpact.js | AFWEZIG | - | eindkaart missie geslaagd met gestaffelde onderdelen en optellende beloning
forsalecard.js | VEREENVOUDIGD | Economy/ForSalePages.cs | lijst met pins; geen perceelkaart op de grote kaart met verkoper, verwachte opbrengst, schaalprijs-regel, verkoop met bevestiging
freighthud.js | AFWEZIG | - | urgentie (ruim/krap/te laat) en etappes van 25-35 min met truckstop
freightui.js | VEREENVOUDIGD | Economy/TradePages.cs | alleen aanbod tussen spelers; ketens en afnemers (freightchain) ontbreken
gebiedenui.js | VEREENVOUDIGD | Progress/CollectionPages.cs | geen voortgangsbalken links/detail per soort rechts, geen reis-naar-huis
helpoverview.js | AFWEZIG | - | Hulp-tabblad onder Besturing met vraag-antwoordonderwerpen
hintkit.js | VEREENVOUDIGD | Ui/Logic/Hints.cs | alleen voertuigkaarten; wapenhints en overige hintsoorten niet
hintregistry.js | AFWEZIG? | - | hintregistratie en Uitleg opnieuw per soort (alleen SeenLessons-reset)
holdingcards.js | VEREENVOUDIGD | Business/BusinessPages.cs | sectiekaarten worden tekstregels; redenen-bij-mislukken niet nagegaan
hud_panel.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
hud_panel.js | VEREENVOUDIGD | Ui/Hud.cs, HudView.cs, CombatHud.cs, Map/Minimap.cs, Main.Moves.cs | weg: snelheidsmeter met versnelling/toeren/limietbord, voertuigschade, stamina, portretten/maat, radiokaart (NowPlaying heeft geen abonnee), locatiekaart straat+plaats, GPS-afslag, prestatiekaart, treinband, doelbalk met stappen/richting, limo/race/job-meters, politie-eenheden en zoekgebied op minimap, minimap-hover, buurtgrenzen, dorpsnamen, veroverd-kleur
hudbus.js | VEREENVOUDIGD | Audio/SpeechChannel.cs, Logic/Notices.cs | spraakprio en wachtrij wel; geen zones A-H, P0-P3, max 6 elementen, drukte-regel
hudcache.js | NVT | - | DOM-prestatie-/zichtbaarheidshulpjes
hudcalendar.js | AFWEZIG? | - | datumchip en badge bijzondere dag (HUD toont alleen klok)
hudcards.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
hudcards.js | VEREENVOUDIGD | Logic/Notices.cs, HudView | geen 7 categorieën met kleur/icoon, geen 'maximaal zichtbaar', aftelgetal midden in beeld, uitgesproken kaarten, ontdubbelregels
hudgate.js | NVT | - | DOM-prestatie-/zichtbaarheidshulpjes
hudgoal.js | VEREENVOUDIGD | Main.Hud.cs ShowHud | doel als tekst + meters; geen stappen als stippen, geen richtingshoek
hudgps.js | AFWEZIG | - | volgende afslag
hudlinks.js | AFWEZIG | - | locatiekaart naast minimap (alleen gebiedsnaam onder minimap)
hudlook.js | VEREENVOUDIGD | UiTheme.cs | eigen eenvoudige stijl
hudmoney.js | NVT | - | DOM-prestatie-/zichtbaarheidshulpjes
hudrules.js | VEREENVOUDIGD | Ui/Logic/HudModel.cs | timers geld/klok/health/help aanwezig; geen rust-stand na 8 s, P-niveaus, plafond, ROUTE_HINTS; modi slim/alles/minimaal wel (3/3)
hudstack.js | AFWEZIG | - | stapelregel kaarten bovenin
hudtext.js | AFWEZIG | - | tekstbudget HUD
iconmap.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
icons.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
inbraakmeterui.js | AFWEZIG? | - | meter van de bewoner (niet in Ui gezocht door inbraak-agent)
input.js | VEREENVOUDIGD | Input/GameInput.cs, actions.json (112 acties) | herbinden aanwezig; volledigheid per toets niet 1-op-1 vergeleken
inputdevice.js | VOL | Input/GameInput.cs | -
inputglyphs.js | VEREENVOUDIGD | Input/Glyphs.cs, KeyCap.cs | woorden in plaats van Kenney-glyphplaatjes
inputglyphs_data.js | VEREENVOUDIGD | Input/Glyphs.cs, KeyCap.cs | woorden in plaats van Kenney-glyphplaatjes
inputglyphs_ink.js | VEREENVOUDIGD | Input/Glyphs.cs, KeyCap.cs | woorden in plaats van Kenney-glyphplaatjes
invariantpanel.js | NVT | - | dev-paneel (F7)
kaartactie.js | VEREENVOUDIGD | Map/MapScreen.cs | routepunt + reisopties; geen Info-actie
kaartactieui.js | VEREENVOUDIGD | Map/MapScreen.cs | geen reiskaart/uitleg-opmaak, geen plekkaart
kaartjescontrole.js | AFWEZIG | - | kaartjesknipper (treinloopbaan niveau 3)
kaartkader.js | AFWEZIG | - | kaartrand en namen van buurstreken (areas.json heeft neighbours, kaart tekent ze niet)
kaartkleuren.js | VEREENVOUDIGD | Map/MapStyle.cs | 16 kleuren; geen markerpalet, nacht-overlay, kleurenblindvariant
kaartontdekking.js | VEREENVOUDIGD | Map/FogMask.cs | cellen 100 m i.p.v. onbezochte buurten, geen opgloeien
kaartonthulling.js | VEREENVOUDIGD | FogMask.cs | geen onthullingsanimatie, uitkijkpunten als volgende stap, auto-zoom
kaartpad.js | VEREENVOUDIGD | MapScreen._Process | geen pan/focus-standen; kruisdraad met stick wel
kaartteleport.js | AFWEZIG | - | Shift+klik teleport (instelling)
kaartverkoop.js | AFWEZIG | - | kaartverkoop solo in de trein
keycap.js | VEREENVOUDIGD | Input/KeyCap.cs, UiTheme.KeyCap | tekst-keycaps, niet inline in lopende zinnen
launchchoiceui.js | VEREENVOUDIGD | Ui/TitleScreen.cs | geen 'Hoe wil je spelen?'; Samen-knop en toestemming in LanGame
legacysavecardui.js | AFWEZIG? | - | kaart 'Nieuw verhaal' voor oude saves (JsImporter meldt alleen)
listnav.js | NVT | - | DOM-focusnavigatie; Godot regelt focus
mapborders.js | AFWEZIG | - | buurtgrenzen op minimap
mapcache.js | NVT | - | canvas-prestatie
mapdata.js | VEREENVOUDIGD | Map/MapData.cs, Gde.World | wereldlogica bij wereld-agents; hier alleen POI's: neighbourhoodPoints, landmarks, garages
mapdeclutter.js | VEREENVOUDIGD | MapScreen.PaintSites | 22 px-raster; geen horeca-clusters, max per viewport per zoom
mapedge.js | AFWEZIG | - | kaartrand en namen van buurstreken (areas.json heeft neighbours, kaart tekent ze niet)
mapfilters.js | VEREENVOUDIGD | Map/MapIcons.cs MapLayers | 13 categorie-schakelaars + 3 knoppen i.p.v. 35 laagsleutels in legenda (43 regels)
mapglyphs.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
mapgoal.js | VEREENVOUDIGD | MapScreen.Pick | snapt op plek/station; geen afzetpunt op dichtstbijzijnde weg
mapiconhit.js | VEREENVOUDIGD | MapScreen.Pick | 22 px snap; geen prioriteit/magneet, niet op minimap
mapicons.js | VEREENVOUDIGD | MapIcons.cs | vaste maat, geen uitwijken
mapillarysigns.js | NVT? | Gde.Baker | hoort bij wereld/baker-agent
mapmarkers.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
mapopenview.js | VEREENVOUDIGD | MapScreen.ToSelf | alleen speler in beeld, niet ook het doel
mapsignals.js | AFWEZIG | - | signalenregister (randpuls, pling) + legenda
mapstyle.js | VEREENVOUDIGD | MapStyle.cs, MapPainter.cs | geen wegnadruk, wijk-/straatnaamregels per zoom, horeca-lagen
maptiers.js | VEREENVOUDIGD | MapIcons.Tier, Markers | 5 niveaus wel; geen elementbudget, lettergroottes, namenkeuze per niveau
mapview.js | VEREENVOUDIGD | Map/MapScreen.cs (437 regels vs 4418) | weg: zoeken, legenda 43 regels met uitleg, Dichtbij-tegels, laagtegels, percelen/te-koop/woningen/standplaats-lagen met omtrek, live bussen, politie-zoekgebied, activiteiten-iconen, klik-popups; wel: pannen/zoom, routepunt, reizen, mist, wegwijzers
markerlook.js | VEREENVOUDIGD | Main.Hud.Beacon | één vaste gele cilinder; geen icoon, afstandsschaal, dag/nacht
melding.js | VOL | HudView noticeBar | -
meldingsdoel.js | VEREENVOUDIGD? | Simulation/Services/EmergencyRules.cs | kop verwijst; keuzelogica niet vergeleken
menu.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
menuachtergrond.js | AFWEZIG | TitleScreen (effen kleur) | levende achtergrond, lijst standpunten
menugate.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
menumelding.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
menumodels.js | VEREENVOUDIGD | Menu/TransportPages.cs, Progress/AchievementPages.cs | garage/prestatie-lijstmodellen vereenvoudigd
menuniveau.js | AFWEZIG | - | twee focusniveaus
menuplekken.js | AFWEZIG | TitleScreen (effen kleur) | levende achtergrond, lijst standpunten
menuready.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
menusession.js | AFWEZIG | - | klein pauzeblad tijdens dienst/rit/match met Stoppen (vasthouden)
menushell.js | VOL | Ui/PauseMenu.cs | -
menusound.js | VEREENVOUDIGD? | Audio/AudioDirector.Ui.cs | -
menutabs.js | VEREENVOUDIGD | Ui/Logic/MenuModel.cs | 7/7 tabs, 27/27 JS-delen in model (+ meldingen); veel delen zijn alleen een knop die een ander blad opent; horeca/winkels/woningen/overzicht/tekoop openen hetzelfde BusinessPages
minimapcadence.js | NVT | - | canvas-prestatie
minimapfog.js | VOL | Minimap.cs (Images.Fog) | -
minimapstyle.js | VEREENVOUDIGD | Map/Minimap.cs | zoom met snelheid en draaien wel; geen lagen/minimapZoom/noord-instelling/routelijn-schakelaar
minimaptap.js | AFWEZIG | - | tik op minimap opent kaart
namecard.js | AFWEZIG | - | naamkaarten bij eerste ontmoeting
newgamesetupui.js | VEREENVOUDIGD | Ui/NewGameScreen.cs, Logic/NewGame.cs | 4 van 13 uiterlijkvelden, geen kledingkeuze, geen 3D-preview, geen losse moeilijkheidsopties
notifydirector.js | AFWEZIG | - | ritme: categorieën, min. tussenruimtes (10/20/60 s), 4 niveaus, gemiste-meldingenlijst
notifyqueue.js | VEREENVOUDIGD | Logic/Notices.cs | 1 tegelijk, prio 4 waarden, verval 20 s; geen samenvouwen 'en N meer', holds (dialoog/kaart), wegdrukken, MIN_GAP
onlineconsentui.js | VEREENVOUDIGD | Multiplayer/LanGame.Online.cs | toestemming wel; naam/wie-ziet-wat/schakelaar niet nagegaan
partnerhud.js | VEREENVOUDIGD? | Map (Others), Main.Lan.cs | pijl+naam; geen status, pings, roepen
partnershipui.js | AFWEZIG | - | Samen boeren (maatschap)
pausemenu.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
pausemenu.js | VEREENVOUDIGD | Ui/PauseMenu.cs, Pages.cs, SettingsPage.cs | circa 30 instellingen + 14 invoeropties vs circa 110; weg o.a. drukte, resolutie, helderheid, presets/benchmark, QTE/leestijd/hulp, camera-afstand, gemiste meldingen, tekstlog, kaartsignalen, diagnose/haperlog, foutlog
pausesearch.js | VOL | Ui/Logic/MenuSearch.cs | -
pausesheet.js | AFWEZIG | - | klein pauzeblad tijdens dienst/rit/match met Stoppen (vasthouden)
pausestate.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
playui.js | VEREENVOUDIGD | Menu/ActivityPages.cs, WorkPages.cs | tekstlijst; geen tegels, verhaal bovenaan, nog-te-ontdekken
quitconfirmui.js | AFWEZIG | - | 'Weet je het zeker?' bij Afsluiten (QuitChosen direct)
recapcard.js | AFWEZIG | - | 'Waar waren we?' na laden
recapcardrun.js | AFWEZIG | - | 'Waar waren we?' na laden
reispanel.js | VEREENVOUDIGD | MapScreen.ShowRides, Transit/RideCard.cs? | reiskeuze bij verhaalmoment (meerijden/zelf/overslaan) niet teruggevonden
routeribbon.js | AFWEZIG | - | chevronstrook in de wereld
routing.js | VEREENVOUDIGD | Gde.World/Routing.cs (352 vs 1295) | voet/fiets/auto/bus, eenrichting, afsluitingen; geen boot/ov/vlieg-routes, niveau(brug)-straf, snelweg vermijden, fietskosten per wegsoort nagaan, routes naar garage/heling
samenkamerui.js | VEREENVOUDIGD? | Multiplayer/MultiplayerPages | net-agent
samenpanel.js | VEREENVOUDIGD? | Multiplayer/MultiplayerPages | net-agent
serverbrowserui.js | VEREENVOUDIGD? | Multiplayer/MultiplayerPages | net-agent
simhud.js | VEREENVOUDIGD? | Activities-views | gedeelde HUD-strook
snackui.js | VEREENVOUDIGD | Business/BusinessPages.cs (tab Wagon) | wagen, prijs, uren, voorraad, upgrades, vloot wel; Us Mem Snacks-duel, gebeurtenis met antwoord, doelen/eindscore niet teruggevonden
startscreen.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
startscreen.js | VEREENVOUDIGD | Ui/TitleScreen.cs | doorgaan/nieuw/laden/samen/instellingen/stop wel; geen saveslot-samenvatting, achtergrond, versie
stunthud.js | VEREENVOUDIGD? | Activities/Stage | -
todoui.js | VEREENVOUDIGD | Progress/TodoPages.cs (63 regels vs 905) | volgende stap, dichtbij, gebied, activiteiten; geen Overzicht-kaarten, filters
touch.js | VEREENVOUDIGD | Touch/TouchControls.cs | 5 knoppen te voet, 6 in voertuig; vaste indeling
touchlogic.js | VEREENVOUDIGD | TouchControls.cs | geen contexten (boot, vliegen, minigames), Meer-knop, grootte/doorzicht, pinch, safe area, rem/achteruit-label
touchui.js | AFWEZIG? | - | toetsnamen verbergen op touch
tuningworkshopui.js | AFWEZIG | ShopBook.Workshop (alleen 18 upgrades) | pimp-werkplaats: 20+ velden/94 opties (lak, strepen, velgen, spoiler, verlichting, nummerbord ...), 3 presets per voertuig, showroom, voor/na, rollenbank, 3 garageniveaus
uiscale.js | VEREENVOUDIGD | GameSettings.UiScale | 0,8-1,4 wel; geen schermrand en ultrabreed
uiterlijk.js | VEREENVOUDIGD | Wardrobe/Appearance.cs, Codes.cs | 13 velden in data en code; kiesbaar 4 van 13 (lengte, ogen, sproeten, lippen, oogmake-up, nagels, ondertop, onderbroek, gezicht ontbreken in UI)
uitjepaneel.js | AFWEZIG? | - | gedeeld uitjespaneel en onthullingsscène (mogelijk deels bij activiteiten)
uitjescene.js | AFWEZIG? | - | gedeeld uitjespaneel en onthullingsscène (mogelijk deels bij activiteiten)
uitleg.js | AFWEZIG | Ui/Logic/Lessons.cs (8 tekstkaarten) | uitleg met iconen en animatie
uitlegdata.js | AFWEZIG | Ui/Logic/Lessons.cs (8 tekstkaarten) | uitleg met iconen en animatie
uitlegkaarten.js | AFWEZIG | Ui/Logic/Lessons.cs (8 tekstkaarten) | uitleg met iconen en animatie
veroverdpanel.js | VEREENVOUDIGD | Progress/CollectionPages.cs | geen hero-stand, taakkaarten, Beleidswinkel
vrachtui.js | VEREENVOUDIGD | Economy/FreightPages.cs | alleen beurs (3 aanbiedingen); Wagenpark (kopen, 0 upgrades, chauffeurs, dispatch) en Konvooi-tab ontbreken
wheelinstances3d.js | NVT | - | three.js-rendering (postfx: nabewerking bij render-agent)
approot.js | NVT | - | web-padhulp
bankjesboek.js | AFWEZIG | - | gastenboekregels op bankjes per streek
bezit.js | VEREENVOUDIGD | Economy/PropertySystem.cs, Business/PremisesSystem.cs | percelen/panden/huizen wel; geen totalen, schuld per bezit, markt, nieuws, Tessa-regels
bezitbedrijven.js | VEREENVOUDIGD | BusinessPages (Buildings) | geen klanttevredenheid, klantenpot/verzadiging, beste volgende stap
bezitbeheer.js | AFWEZIG | - | beheer in het pand, klanten binnen, huisstijl eigen pand
bezitchain.js | AFWEZIG | - | productieketens (grondstof-verwerker-verkoop) en ketenbonus
bezitcoop.js | VEREENVOUDIGD | ParcelBought/ClaimedByOther, Net-replicatie | claimregel wel; namen/kleuren van medespelers niet getoond
bezitdifficulty.js | AFWEZIG? | - | moeilijkheid op prijzen
bezitevents.js | AFWEZIG | - | droogte, stortbui, plagen, machine kapot, inspectie, koelstoring, staking, veiling, beurs, burenruzie met keuze, kermis, trekkertrek; nieuws van het land (5 regels)
bezitexclusionctx.js | NVT? | - | interne adapters
bezitframe.js | VEREENVOUDIGD | BusinessPages/FarmPages | kopband met waarden ontbreekt
bezitgate.js | VEREENVOUDIGD | MenuModel 'own' | geen ontgrendeling per akte (2, 3, 5)
bezithash.js | NVT? | - | interne adapters
bezithooks.js | NVT? | - | interne adapters
bezitinterior.js | AFWEZIG | - | beheer in het pand, klanten binnen, huisstijl eigen pand
bezitkaart.js | VEREENVOUDIGD | Economy/Pictures.cs (PinMap) | pins i.p.v. veldomtrek
bezitklussen.js | AFWEZIG | BusinessPages (Overview, dagrapport) | strook 'Nu te doen' met dringendheid, beheerscherm-overzicht
bezitkoop.js | VEREENVOUDIGD | Economy/ForSale.cs, ForSalePages.cs | sorteren en 3 soorten wel; geen huur, filters streek
bezitlive.js | VEREENVOUDIGD | BusinessModule, DailyIncomeSystem | dagtik wel; ketens, events, tevredenheid, personeel op het land niet
bezitmarker.js | AFWEZIG | - | palen met bord op eigen percelen/panden (max 200)
bezitmarker3d.js | AFWEZIG | - | palen met bord op eigen percelen/panden (max 200)
bezitnet.js | VEREENVOUDIGD | ParcelBought/ClaimedByOther, Net-replicatie | claimregel wel; namen/kleuren van medespelers niet getoond
bezitnews.js | AFWEZIG | - | droogte, stortbui, plagen, machine kapot, inspectie, koelstoring, staking, veiling, beurs, burenruzie met keuze, kermis, trekkertrek; nieuws van het land (5 regels)
bezitoverzicht.js | AFWEZIG | BusinessPages (Overview, dagrapport) | strook 'Nu te doen' met dringendheid, beheerscherm-overzicht
bezitplaat.js | VEREENVOUDIGD | BusinessPages/FarmPages | kopband met waarden ontbreekt
bezitprijs.js | VEREENVOUDIGD | PropertySystem.ParcelPrice, rules.json | prijsformule aanwezig; pand-verkoop/verpacht via rules; namen van percelen en verzonnen eigenaar buiten land.json niet
bezitrendement.js | VEREENVOUDIGD | ForSalePages (PerDay, Payback) | alleen land; panden zonder terugverdientijd niet nagegaan
bezitui.js | VEREENVOUDIGD | Business/BusinessPages.cs, FarmPages.cs | tekstbladen; geen velden-bulkacties, filters, bonnen
bezitvelden.js | VEREENVOUDIGD | Business/FarmPages.cs, FarmSystem.cs | per veld taken; geen bulk, Wie werkt hier (landarbeiders), verzekering
bezitwaarden.js | VEREENVOUDIGD | BusinessPages/FarmPages | kopband met waarden ontbreekt
bezitwoningen.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats
bezitworldhooks.js | NVT? | - | interne adapters
dienstrang.js | VEREENVOUDIGD? | Economy/CareerMomentSystem.cs | -
dienstregeling.js | VEREENVOUDIGD | Simulation/Transit/TrainTimetable.cs, Boards.cs | transit-agent; vergelijking niet gedaan
economy.js | VEREENVOUDIGD | Economy/EconomyMath.cs, rules.json | boete/ziekenhuis/lak/pand/reparatie gelijk; weg: platesCost, flitsboete €45, aanrijding €10, klusloon/medaillebonus, racebeloningen, carbid/Fjord/geldwagen, gratis arrest in missievoertuig (ArrestFine krijgt altijd false), Beppe 1x/dag
geldtekst.js | VEREENVOUDIGD? | Money.Euro | geldnorm is testregel
home.js | VEREENVOUDIGD | Street/HomePages.cs, HomeRoomView.cs | slapen (4 tijden), kast, rondlopen wel; weg: garage met 18 vakken/fietsrek/kade/helidek, eierbal uit koelkast, lift/dak, Naar huis
homebase.js | AFWEZIG | HomeSystem (3 thuizen) | thuis per verhaalstap: 6 thuizen (paddepoel, oma logeerkamer, havenkantoor, schuur, oma keuken, stel) -> 0 van 6 wisselt mee; flat/hoeve/museum wel kiesbaar
homefootprint.js | VEREENVOUDIGD? | Gde.Baker | gebouw-agent
homegrowth.js | AFWEZIG | - | 4 standen, 7 voorwerpen met zin
homegrowthlive.js | AFWEZIG | - | 4 standen, 7 voorwerpen met zin
homeplanfolk.js | AFWEZIG | - | rondlopende mensen in thuisplan
homeplanlive.js | VEREENVOUDIGD | homeplans.json (3 plattegronden: flat/hoeve/museum, alleen muren) | meubels, kamers, vloeren; alleen flat is beloopbaar
homeplans.js | VEREENVOUDIGD | homeplans.json (3 plattegronden: flat/hoeve/museum, alleen muren) | meubels, kamers, vloeren; alleen flat is beloopbaar
homeplans_verhaal.js | AFWEZIG | - | 3 verhaalthuis-plattegronden
homevoordeel.js | AFWEZIG | - | 6 woningvoordelen (pantser 40-80)
horeca.js | AFWEZIG | 1414 eatery-punten zonder actie | bestellen bij café/restaurant (€12-35, +15 gezondheid, 60 s pauze, toasts)
horecanamen.js | VEREENVOUDIGD | data-src/places (eatery-namen) | alleen naam op kaart
horecazaken.js | VEREENVOUDIGD | data-src/places (eatery-namen) | alleen naam op kaart
inrichting.js | VEREENVOUDIGD | Economy/HomeSystem.cs | plekken h/k/b/t/s/d aanwezig; wandplekken-draaiing en schonen niet nagegaan
itemthumbblank.js | NVT | - | canvascontrole
kapperkeuze.js | VEREENVOUDIGD? | Wardrobe/BarberPages.cs | groepen kapsels (4) niet nagegaan
kledingcatalogus.js | VOL | wardrobe.json (262 stuks, 73 sets) | -
kledingdikte.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
kledingkeuze.js | VEREENVOUDIGD | WardrobeSystem (Disguises 2) | uitleg in outfitlijst
kledingvolume.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
marketprops.js | AFWEZIG? | - | plein-props (wereld-agent)
moneynorm.js | VEREENVOUDIGD? | Money.Euro | geldnorm is testregel
outfitatlas.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
outfitdefs.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
outfitdetail.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
outfitgenerator.js | VEREENVOUDIGD? | Characters | NPC-kledingrecepten; personage-agent
outfitreact.js | VEREENVOUDIGD | ClothingRules.Compliment | compliment wel; setreacties en nakijken van incognito niet
outfitrol.js | VEREENVOUDIGD? | Characters | NPC-kledingrecepten; personage-agent
phone.js | VEREENVOUDIGD | Phone/PhoneScreen.cs, PhoneServices.cs, Transit/PhoneDesk.cs | 6 van 7 contacten (Jelle weg); Berend: geen klus aannemen/wijkklus; garage: geen Escapade-bezorging/delen; maat: geen Zoek op kaart
phoneapp.js | VEREENVOUDIGD | Phone/PhoneSystem.cs | 3 van 8 apps
phonediensten.js | VEREENVOUDIGD | PhoneServices.cs | taxi en wachtronde wel; bezorgprijs boot x1,5 / heli x2,5 en steiger/platformcontrole weg
phonefeed.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
phonefeed.js | VEREENVOUDIGD | Phone/PhoneCard.cs | kaartje linksboven; inkomende gesprekken met stem, opnemen/ophangen, voicemail, live-video ontbreken
postfx3d.js | NVT | - | three.js-rendering (postfx: nabewerking bij render-agent)
postsamples.js | NVT | - | three.js-rendering (postfx: nabewerking bij render-agent)
shopbind.js | VEREENVOUDIGD | data-src/places/export.mjs | bakker/slager/bloemist/elektronica e.d. worden storefront zonder actie (zoals JS nagaan)
shopbon.js | VEREENVOUDIGD | Ui/Shops/ShopScreen.cs | bon (saldo erna) niet; 'te weinig' wel
shopdata.js | VEREENVOUDIGD | data-src/economy/{shops,vehicles}.json | 17/17 winkeltypen, 62/62 voertuigen in data; kleuren/keten/groep per winkel weg
shopentry.js | VEREENVOUDIGD | PlaceCatalog.ShopAt (3 m) | geen marker buiten/toonbank binnen
shopicon.js | AFWEZIG | - | getekende winkelpictogrammen
shopicons.js | AFWEZIG | - | getekende winkelpictogrammen
shopids.js | NVT | - | stabiele ids in bake
shoplist.js | VEREENVOUDIGD | Shops/ShopCounter.cs, ShopModel.cs | bevestigregels gelijk; iconen en chips beperkter
shopmodels3d.js | AFWEZIG | VehiclePreviewView (alleen voertuigen) | productmodellen in winkelpreview
shops.js | VEREENVOUDIGD | Ui/Shops/ShopBook.cs, Economy/ShopSystem.cs, GarageSystem.cs | 6 van 17 winkeltypen zonder locatie (boot, spuit, jacht, garagebox, heli, eikea); tabak leeg (3 kraskaarten/loten, krant met 8 koppen, streekkaart, strip, kaart, 4 snacks, spaarkaart); Eikea leeg; botenverhuur 8; trekkerhuur; hengelwinkel; pand: geen gejatte auto's/vest verkopen, geen vest+pistool kopen; lak 0 van 11 kleuren; 8 voertuig-ontgrendelingen worden nooit uitgegeven; upgrades alleen zichtbaar, geen rij-effect; brevetkorting
shopsign.js | VEREENVOUDIGD | Gde.Baker/scenery_export.mjs, SceneryMeshes.cs | gebouw-agent
shopsigncanvas.js | VEREENVOUDIGD? | Gde.Baker SceneryMeshes (BakedSign) | namen op gevels: tekenen niet nagegaan
shopsigns3d.js | VEREENVOUDIGD? | Gde.Baker SceneryMeshes (BakedSign) | namen op gevels: tekenen niet nagegaan
shopspots.js | VEREENVOUDIGD | Gde.Baker/scenery_export.mjs, SceneryMeshes.cs | gebouw-agent
shopui.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
shopui.js | VEREENVOUDIGD | Ui/Shops/ShopScreen.cs, ShopTheme.cs | secties/entries/statbalken wel; tabs-iconen, onthullingsanimatie kraslot, terugdraaien van aankoop
telefoondienstlive.js | VEREENVOUDIGD | PhoneServices.cs | taxi en wachtronde wel; bezorgprijs boot x1,5 / heli x2,5 en steiger/platformcontrole weg
winkelkit.js | VEREENVOUDIGD | Gde.Baker/scenery_export.mjs, SceneryMeshes.cs | gebouw-agent
woningaanbod.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats
woningbord.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats
woningkaart.js | AFWEZIG | - | kaartlaag Woningen te koop/huur
woningkaartdraw.js | AFWEZIG | - | kaartlaag Woningen te koop/huur
woningmarkt.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats

#### 2. Tellingen

Modules: 257

- VOL: 6 (waarvan 0 met `?`)
- VEREENVOUDIGD: 139 (waarvan 25 met `?`)
- AFWEZIG: 70 (waarvan 9 met `?`)
- NVT: 42 (waarvan 5 met `?`)

##### Data (port / JS)
- Winkeltypen: 17/17 gedefinieerd, 11/17 met een locatie in points.json (601 balies). Zonder locatie: boot, spuit, jacht, garagebox, heli, eikea.
- Items: 30/30 in data (18 wapens, 10 etenswaren, 2 vesten). Wapens te koop te krijgen: 13/18 (jachtgeweer, dubbelloops, revolver, karabijn, mitrailleur niet).
- Voertuigen: 62/62 in data. Via winkels niet te krijgen: 21/62 (13 boten + 1 heli zonder dealer, 7 op slot bij de autodealer; politieboot valt onder de boten).
- Upgrades: 18/18 in data; rij-effect toegepast 0/18.
- Lakkleuren: 0/11. Tuning-uiterlijk: 0 van circa 94 opties. Huurboten 0/8, trekkerhuur 0/1.
- Kledingstukken 262 (export uit JS), sets 73, kapsels 17, haarkleuren 15. Uiterlijkvelden kiesbaar 4/13.
- Meubels 7/9 (prikbord, frituurpan weg); meubelperks 0/9.
- Thuizen: 3 kiesbaar (flat/hoeve/museum); verhaalthuizen 0/6 meewisselend; woningvoordelen 0/6; startflats 4/4 (naam en tekst; huur per dag niet toegepast).
- Bedrijven: premises, snackketen, frietwagen (3 tiers, 3 upgrades, 10 gerechten, 16 plekken), vee 3 soorten, lening, reputatie: aanwezig. Boerderij: gewassen 6/6, machines 3/3, taken 4/7 (afleveren apart; cultiveren en spuiten weg), contracten 0, productieketens 0.
- Vakken 19/19, bijbanen 57 in jobs.json.
- Menu: tabs 7/7, delen 27/27 uit JS in het model (+ meldingen). Instellingen: circa 30 + 14 invoeropties van circa 110 (pausemenu).
- Invoeracties: 112 in actions.json.
- HUD-onderdelen: port heeft 13 (geld, sterren+politie, health, klok, melding, uitnodiging, prompt, doel, snelheid, hulpregel, kompas, lestkaart, minimap) plus ondertitels, geluidstekst en gevechtsbalken; minstens 12 JS-onderdelen ontbreken (zie hud_panel.js).
- Kaartlagen: 13 categorie-schakelaars + namen/plekken/mist van 35 laagsleutels (43 legendaregels).
- Telefoon: apps 3/8, contacten 6/7.

#### 3. Grootste verliezen
1. 6 van 17 winkeltypen hebben geen plek: geen botendealer, helidealer, spuiterij, jachtwinkel, garagebox, woonwarenhuis. Gevolg: 21/62 voertuigen en 5/18 wapens onbereikbaar, politie afschudden door overspuiten kan niet.
2. Niet aangesloten events: UnlockEarned, StolenVehiclePawned, VehicleDamaged, VehicleParked en DistanceTravelled worden nergens gepubliceerd. Dus 0/8 vrijspeelvoertuigen, geen heling, voertuigschade komt niet in de garage (reparatie/waarde), geen km-XP.
3. 18 upgrades kosten geld maar veranderen het rijgedrag niet (alleen onderdelen op het model).
4. Winkelinhoud: tabak/loterij (3 kansspelen, spaarkaart 10 stempels, krant, streekkaart), Eikea, botenverhuur (8), trekkerhuur, hengelzaak, pandjeshuis-inkoop, 1414 horecazaken zonder bestellen.
5. Pimp-werkplaats en lak: 0 van circa 94 opties + 11 kleuren, geen presets of showroom.
6. Land en bedrijf: geen gebeurtenissen (circa 14 soorten), nieuws, ketens, contracten, landarbeiders, tevredenheid, woningmarkt, wereldpalen, beheer in het pand; vracht-wagenpark en konvooi.
7. Grote kaart en HUD: geen zoeken, legenda, percelen-/woningenlagen, route-strook, GPS-afslag, locatiekaart, radiokaart, limietbord/meters, iconen (letters).
8. Instellingen en toegankelijkheid: circa 44 van circa 110; o.a. drukte, resolutie, hulp-opties (tijd, schade, QTE, leestijd), meldingsritme (4 niveaus naar 2).
9. Thuis: geen garage, eierbal, meubelperks, 6 verhaalthuizen en voordelen, groeistanden.
10. Telefoon en onboarding/presentatie: 3/8 apps, geen inkomende gesprekken, naamkaarten, recap, eindkaart, uitleg-met-iconen, menu-achtergrond, karaktermaker (4/13).

#### 4. Herstelpakketten
| # | pakket | JS-bronnen | doel in godot | omvang |
|---|---|---|---|---|
| P1 | Winkellocaties (6 typen) + heli-pad en steigers | shops.js (RARE_GUN_SHOPS, HELI_DEALER, BOAT_JETTIES, eikea), shopdata.js | data-src/places/export.mjs, places/points.json | S |
| P2 | Economie-events aansluiten + upgrade-effect + gratis arrest missievoertuig | shops.js, economy.js, vehicledamage.js | Gde.Simulation/Economy, Vehicles; GameSession.* | M |
| P3 | Winkelinhoud: tabak, eikea, verhuur, pand, hengelzaak, horeca, lakkeuze | shops.js, hengeltuig.js, horeca.js, furniture.js | data-src/economy, ShopSystem, Ui/Shops/ShopBook.cs, Main.Input.cs | L |
| P4 | Pimp-werkplaats | tuningworkshopui.js, vehiclelook.js, tuningdraft.js | nieuw Ui/Tuning + Simulation/Vehicles (afstemmen met voertuig-agent) | L |
| P5 | Bezit: events, nieuws, ketens, personeel, contracten, tevredenheid, klussen, palen | bezit*.js, boerderij*.js, supplychain.js, farmstaff.js | Gde.Simulation/Business, Gde.Game/Business | L |
| P6 | Woningmarkt en thuis (perks, voordelen, verhaalthuizen, garage, groei) | woning*.js, home*.js, furniture.js | Simulation/Economy/HomeSystem, Gde.Game/Street, Economy/HomeDesignPages | L |
| P7 | Grote kaart en minimap (zoeken, legenda, lagen, iconen, signalen) | mapview.js, mapstyle.js, maptiers.js, mapdeclutter.js | Gde.Game/Map | L |
| P8 | HUD en meldingen (meters, locatie, GPS, radio, categorieën, director) | hud_panel.js, hudrules.js, hudcards.js, notify*.js | Gde.Game/Ui/Hud*, Logic/Notices.cs | L |
| P9 | Instellingen en toegankelijkheid | pausemenu.js, difficulty*.js, a11y*.js, helpoverview.js | Settings/, Ui/SettingsPage.cs | M |
| P10 | Telefoon (apps, gesprekken, Jelle) | phone.js, phonefeed.js, phoneapp.js | Gde.Game/Phone, Transit/PhoneDesk.cs | M |
| P11 | Presentatie en onboarding (naamkaart, recap, eindkaart, uitleg, stopblad, karaktervelden) | namecard, recapcard*, endcardimpact, uitleg*, pausesheet, newgamesetupui | nieuwe bestanden in Gde.Game/Ui | M |
| P12 | Vrachtloopbaan: wagenpark, konvooi, urgentie | vrachtui.js, freighthud.js | Economy/FreightSystem, FreightPages | M |


## Bijlage: Audio en natuur

### DEEL audio_nature

#### Modules

aaien.js | VEREENVOUDIGD | Countryside (PetAnimal, Discovery.cs) | actie bestaat; knielen/strijk-animatie, spingeluid (purr), kat stapt uit water; alleen ui-tik als geluid
ambience3d.js | AFWEZIG | - | hele sfeerlaag: lichtsnoeren, neon, terrassen, verlichte torens, Witte Paard+fietsenstalling, schepen, loopbrug, muziektent, concertlichten, duiven, rondvaartboot (13 onderdelen, 0 van 13 in deze vorm; duiven alleen via BirdView)
ambiencedata.js | AFWEZIG | - | 5 zones, 15 festoenstraten, 4 torens, 8 neonteksten, 4 duifplekken, budgetten en maten niet geëxporteerd
ambiencemodels.js | AFWEZIG | - | alle sfeermodellen (bolletjes, neon, uplight, schepen, loopbrug, muziektent, mast, fiets)
ambienceplan.js | AFWEZIG | - | 11 deterministische plan-functies (festoen, neon, terras, beeld, fietsen, masten, duiven, schepen, rondvaart, loopbrug, muziektent)
ambientaircraft.js | VEREENVOUDIGD | Transit/AirTraffic.cs | compact: circuit Eelde, jets, zwevers; weg: dagplan, kleurstellingen, baan geblokkeerd/geparkeerd, zones, dichtheid per kwaliteit
ambientaircraft3d.js | VEREENVOUDIGD? | Transit/AirView.cs | kleurstellingen, gestel, lichten (naam/kop)
ambientaircraftrun.js | VEREENVOUDIGD | AirTraffic/AirView | onderdrukking en zones ontbreken; geen omgevingsgeluid voor deze toestellen
ambienttrains.js | AFWEZIG | - | ambient treinen op wereldtijd (#1339/#1348), 2 per sectie, haltes 30-60 s: niets
animalmodels.js | VEREENVOUDIGD? | Countryside/AnimalMeshes.cs | AnimalModel aanwezig; per soort niet vergeleken
audio/gmusicpreload.js | NVT | - | preload-grens voor web-audio; Godot laadt per nummer
audio/paramwrite.js | NVT | - | WebAudio AudioParam-optimalisatie
audio/radio.js | VEREENVOUDIGD | AudioDirector.Radio.cs | weg: radio te voet (RadioOn=_driving), zendergeheugen per zender, minutenregel, jingle hoge_wanted, zoekruis-geluid, watchdog-noodgrepen, scenario-trim
audio/ruisbronnen.js | NVT | - | WebAudio-ruisregister
audio/scenario.js | VEREENVOUDIGD | AudioDirector.Score.cs | loops thuis_loop en missie_spanning nooit; race en pvp wel in tabel maar ScoreTracker kiest ze nooit; 20 van 24 bestanden bereikbaar; geen trim per loop
audio/spatial.js | VEREENVOUDIGD | AudioDirector.cs | afstandscurve ja; luchtdemping (lowpass), aankomstvertraging geluidssnelheid ontbreken (alleen donder)
audio/vehiclevoices.js | AFWEZIG | EngineSynth/Vehicle.cs (alleen eigen motor) | verkeer is 1 stationair-loop met pitch (alles Petrol), geen heli-synth, gevelweerkaatsing, schraapgeluid, wielrammel
audio/water.js | AFWEZIG | - | zeilboot-kraken, boeggolf, zeil, peddelslagen
birds.js | VEREENVOUDIGD? | City/BirdView.cs | zwerm van 64 met opschrikken in intro/missie; BirdView heeft 24 per plein
cloud3d.js | VEREENVOUDIGD | Atmosphere/sky.gdshader | losse lowpoly wolken vervangen door shaderruis
cloudlook.js | VEREENVOUDIGD | sky.gdshader | alleen cover/edge; aantal/tint-regels weg
cloudnoise.js | VEREENVOUDIGD | sky.gdshader | ruis in shader, water spiegelt geen wolken via textuur
cloudshadow.js | AFWEZIG | - | wolkenschaduwen over het land
cloudsky.js | VEREENVOUDIGD | sky.gdshader | wolkenvlak aanwezig; niet gedeeld met water
dagmetingbron.js | AFWEZIG | - | bronnen dagmeting (stappen, prestaties, km)
dagstaatbed.js | AFWEZIG | - | dagstaat bij bed + safehouse als spaardoel
dagwissel.js | NVT | ClockSystem.Day | één dagteller in de port
dierenbezit.js | VEREENVOUDIGD | CountrysideSystem.Pets.cs | alleen kat/hond + verzorgen; weg: upgrades (belletje, training, halsband), namen, plek-maxima, stemming-teksten, migratie
dierenhoek.js | VEREENVOUDIGD | Menu/PetPages.cs | adopteren en verzorgen; koe/schaap-koop en migratie/teruggave niet in dit menu
dierenplan.js | VEREENVOUDIGD | CountrysideSystem.Wild.cs, countryside.json | 12 streekmixen over; weg: budget per tegel (14) en kwaliteit (24/48/80), habitat-regels, reactie op voertuigen per soort
dierenregister.js | VEREENVOUDIGD | CountrysideData.cs | 14 AnimalKind (13 registersoorten + roodbonte koe) + duif/meeuw als decor = 15 van 20; eend, zwaan, reiger, vis, zeehond ontbreken; boekteksten/upgrades/uren beperkt
dierschaal.js | NVT | AnimalSpec.Shoulder | schaalbegrenzer host/gast, in port vaste schofthoogte
fishmodels.js | AFWEZIG | - | 3D-vismodellen (29 soorten op ware lengte)
fx3d.js | VEREENVOUDIGD | Combat/CombatEffects.cs, StreetView smoke | deeltjes/bloed/explosie; weg: slipsporen, bandenrook, stofringen, voetstof, losse onderdelen/puin, deuken-effecten, paardenmest, camera-dip
grass.js | VEREENVOUDIGD | Gde.Baker/Verges.cs, Props (GrassTuft, Flowers) | gebakken pollen; geen wind, snijmaskers, kwaliteitsdichtheid
musicpick.js | VEREENVOUDIGD | Audio/RadioModel.cs | kies-algoritme en 4 programma's over; artiestboete, lenen uit andere pool, NOT_MUSIC/MIN_TRACK_S-filter weg
musicwatch.js | NVT | AudioDirector.Radio (deck.Playing) | web-media-watchdog
nightjobs.js | VOL | SideJobSystem.cs | nachtvenster 22-05 en toeslag 1,25 nagekeken
nightlights3d.js | VEREENVOUDIGD | Atmosphere/LampField.cs, prop.gdshader | straatlampen+halo's; weg: zoeklichten, koplampkegels van verkeer, muzzle-licht, breekbare lantaarns
nightrules.js | VEREENVOUDIGD | atmosphere.gdshaderinc | ramen: 1 vaste kans 0,38 i.p.v. 4 uurcurves (wonen/winkel/kantoor/horeca); geen maanfase, sterrenaandeel per kwaliteit
pigeonguide.js | AFWEZIG | - | spotmissie-markeringen in de wereld
pigeonguidelogic.js | AFWEZIG | - | wat te zien/lezen tijdens de vlucht
pigeonhints.js | AFWEZIG | Craft/PigeonSystem (1 keys-melding) | toetsregels per stand
pigeonmode.js | VEREENVOUDIGD | Craft/PigeonSystem.cs (110 regels tegen 1941) | alleen vliegen+droppen+score; weg: zwerm, duiventil, duikende meeuw, nagloei, missiedoelen, Tammo-gating, save
pigeonmodel.js | VEREENVOUDIGD | City/BirdView driehoekmodel | één duivenmodel met 3 LODs
pigeonspots.js | VEREENVOUDIGD | PigeonSystem.Spots | 2 van 6 plekken; geen voederman/volière, kaarticoon-teksten
radio.js | VEREENVOUDIGD | AudioDirector.Radio.cs | zenders spelen; weg: N-toets/wiel/aan-uit, radio te voet, onthouden zender (Save/Load niet aangeroepen), NowPlaying niet getoond, stormbericht, dynamisch nieuws over speler
radioads.js | NVT | - | 20 reclames dood in JS (planAdBlock niet geïmporteerd); vervangen door spots
radiocard.js | AFWEZIG | - | zenderkaart-regels (NowPlaying heeft geen abonnee)
radiocardui.js | AFWEZIG | - | zenderkaart met embleem en frequentieschaal
radiochannels.js | VEREENVOUDIGD | data-src/audio/radio.json | 9 van 9 zenders, 63 stijlregels; minMinutes-regel, stemmen bestuurder/passagier, status hidden/closed deels
radiocontrol.js | VEREENVOUDIGD | Main.Input vehicle_radio_prev/next | alleen vorige/volgende in voertuig; geen aan/uit, vasthouden=wiel, passagiersregel
radioflow.js | VEREENVOUDIGD | RadioModel.cs RadioFlow | intervallen/spots gelijk; 13 STORY_NEWS en dynamisch nieuws weg
radiogroup.js | AFWEZIG | - | samen spelen: zender in gedeeld voertuig + stemmen
radiokeuze.js | AFWEZIG | - | zenderkeuze in Instellingen > Geluid
radiolevel.js | VEREENVOUDIGD | RadioRules.TrimGain | trim gelijk; scenario- en jingle-meettabellen weg (jingles vaste waarde)
radiomanifest.js | NVT | ClipLibrary/RadioData.ParseTracks | web-laadvolgorde
radionewsdata.js | VEREENVOUDIGD | radio.json news | 300 van 300 regels; 13 STORY_NEWS niet
radiopraat.js | VEREENVOUDIGD | Pure/RadioTalk.cs | niet-recent en rotatie; aankondigingskeuze weg, staat niet bewaard (Save ongebruikt)
radiospotsdata.js | VOL | radio.json spots | 48 van 48 spots geladen
radiostudio.js | VEREENVOUDIGD? | Cutscenes (CutsceneView) | 3D-studio van Rikus; niet gevonden (naam)
radiosub.js | VEREENVOUDIGD | Hud.Subtitle | firmanaam voorop niet; wel ondertitel
radioswitch.js | VEREENVOUDIGD | SelectChannel | geen eigen geschiedenis per zender
radiovehicle.js | AFWEZIG | - | zender per voertuigsoort, terug naar wereldradio bij uitstappen
radiowiel.js | AFWEZIG | - | radiowiel
radiowielhint.js | AFWEZIG | - | hint-chip wiel
radiowielview.js | AFWEZIG | - | wiel-weergave
sfx/aircraft.js | VEREENVOUDIGD | AudioDirector.People UpdateCraft | heli/vliegtuig/boot-lussen; geen start, gestel, overtrek, rol op gras
sfx/aircraftmap.js | VEREENVOUDIGD | UpdateCraft | vereenvoudigde koppeling (gas 1 of 0,5)
sfx/ambience.js | VEREENVOUDIGD | AudioDirector.Ambience.cs | 15 bedden; geen geplande vogels/meeuwen/glazen, carillon en uurslag, dierroepen, galm; Green/Rural/Open/Water/Density worden nooit gevuld
sfx/arenabank.js | AFWEZIG | - | 31 stadionklanken (fluit, trap, paal, publiek, gong)
sfx/arenasound.js | AFWEZIG | - | wedstrijdgebeurtenis->klank, spanning, buitenmix; AudioCues kent geen voetbalevents
sfx/audiocredits.js | VOL | Ui/Logic/Credits.cs | leest dezelfde sfx/manifest.json (auteur, url, licentie) direct
sfx/binnenklank.js | AFWEZIG | bed ruimte_binnen (1) | 25 pandsoorten met eigen kamertoon, muziek door de muur, vloersoort
sfx/cutmix.js | VEREENVOUDIGD | MusicDuck spraak | geen cutscene-muziekregels (-16 dB, attack/release)
sfx/cutmusic.js | AFWEZIG | - | muziekstand per scène
sfx/cutmuziek.js | AFWEZIG | - | tabel muziek vol/laag/uit
sfx/cutstil.js | AFWEZIG | - | voertuiggeluid stil in cutscene
sfx/dsp.js | VEREENVOUDIGD | Pure/Synth.cs | 15 eigen synthgeluiden tegen volledige bank; geen procedurele bedden/stappen
sfx/dspworker.js | NVT | - | web worker
sfx/engineworklet.js | VEREENVOUDIGD | Audio/EngineSynth.cs | port mono, alleen speler; Slip/Surface/MaxSpeed niet doorgegeven (vast 40), geen verkeersstemmen
sfx/foley.js | VEREENVOUDIGD | FootstepClock, AudioCues | voetstappen alleen klinkers/ren (SetFeet zonder ondergrond/sluipen); wapen/nabijgevecht-foley, voertuigdetails, politieradio grotendeels weg
sfx/fxbank.js | VEREENVOUDIGD | Synth/AudioCues | FX_INFO 145 effecten tegen 15 synth (deels opnames); carbid-lont, brug, treinpassage, kermis, vuurwerkbom ontbreken
sfx/haken.js | VEREENVOUDIGD | AudioCues | 100 SFX_MAP-gebeurtenissen; port bedient een fractie
sfx/lagenplan.js | AFWEZIG | - | laagplan per omgeving, haven/spoor/verkeerslagen, occlusie, levende variatie
sfx/linkups.js | VEREENVOUDIGD | AudioCues (brug, trein, overweg) | station=null dus trein-aankomst/vertrek stil; sluis stil; treinpassage weg
sfx/menunav.js | VEREENVOUDIGD | AudioDirector.Ui.cs | knoppen/schuif/toggle; geen toets/focus-navigatie-regels
sfx/minigamefoley.js | AFWEZIG | ActivityCue-geluiden (deels) | discgolf, skatepark, klimtoren-foley
sfx/missiebank.js | AFWEZIG | sport_stinger_0/1 | 21 missie-sting-klanken (14 namen): start, mislukt, medaille brons/zilver/goud, intro/outro
sfx/mixplan.js | VEREENVOUDIGD | Audio/Mix.cs | niveaus/duck ja; luchtdemping, vertraging, spraakduck per categorie, seed-variatie deels
sfx/omgevingsgeluid.js | AFWEZIG | - | Lden-geluidskaart (game/data/geluid_lden.bin)
sfx/radiotune.js | AFWEZIG | - | zoekgeluid bij zenderwissel
sfx/remgeluid.js | AFWEZIG | - | remgeluid dat de rem volgt
sfx/samples.js | VEREENVOUDIGD | sfx.json (375/375 geladen) | slechts 161 sleutels aangeroepen, ±105 echt bereikbaar; vervang-tabellen FX_VERVANG/OPNAME_ALLEEN weg
sfx/sampletrim.js | VOL | export.mjs gain | gain komt uit SAMPLE_INFO (incl. trim) in sfx.json
sfx/sfxfeel.js | VEREENVOUDIGD? | Ambience | zeewind/dageraad-regels, spraakduckstap; alleen ducking gezien
sfx/sfxlist.js | NVT | - | dev ?sfxtest
sfx/sfxmap.js | VEREENVOUDIGD | AudioCues | 100 gebeurtenissleutels (ui 19, winkel 12, interieur 11, tuning 9, boerderij 9, ...) met variant/prio/Samen-spelen-beleid; grootste deel niet aangesloten
sfx/sfxtest.js | NVT | - | dev-paneel
sfx/sky.js | VEREENVOUDIGD | heli-lussen, synth_bell | traumahelikopter en ballonbrander ontbreken
sfx/stemlimiet.js | VEREENVOUDIGD | 24+8 vaste spelers | geen limiet per categorie, geen declick
sfx/steps.js | VEREENVOUDIGD | Pure/Footsteps.cs | ritme en 10 sets x 6 geladen, maar Game geeft geen ondergrond door (12 van 60 bestanden hoorbaar); NPC-stappen en links/rechts weg
sfx/stingen.js | AFWEZIG | - | sting-regie (cooldown, voorrang, duck)
sfx/streekklank.js | AFWEZIG | - | kust/polder/riet/industrie-lagen
sfx/ui.js | VEREENVOUDIGD | AudioDirector.Ui.cs, AudioCues | pickup/mission/wanted-stingers vereenvoudigd
sfx/uibank.js | AFWEZIG | sfx-opnames ui_* | 29 UI-klanken (14 namen): tabwissel, weigeren, toast, kaart, ontdekking, loopbaantrap
sfx/uitaal.js | AFWEZIG | - | melding->geluid-regels met cooldown
sfx/volume.js | VOL | Audio/Mix.cs | 0,55 master, 0,85 muziek, 4 schuiven nagekeken
sfx/weermap.js | VOL | Mix.Rain, Ambience | regen-crossfade; donder-keuze in Thunder()
sfx/wijkklank.js | AFWEZIG | - | 6 wijkkarakters met dagritme
sfx/worldbank.js | AFWEZIG | - | 17 wereld-foley (hengelen, uit water, hapje) + 4 streekbedden
sky3d.js | VEREENVOUDIGD | sky.gdshader, AtmosphereDirector | zon/maan/sterren/regenboog aanwezig
skyprops.js | AFWEZIG | BalloonSystem (speelbaar), ServicesView.Scenes | traumaheli, helipads, ballonstartplekken en overvliegende decorballonnen
skyprops3d.js | AFWEZIG | - | 3D van heli/ballonnen als decor
soundcaptions.js | VEREENVOUDIGD | Ui/Logic/Captions.cs | 51 labels tegen ±40 prefixregels; verder gelijk
sunrules.js | VOL | Environment/Sun.cs | 1,55 rek, nachtfactor, zonshoogte nagekeken
treeclear.js | VEREENVOUDIGD? | Gde.Baker/Furniture.cs | bomen van de rijbaan schuiven (TREE_KERB 0,7) niet in Trees() gezien
treelod.js | NVT | TileStreamer visibility range | eigen LOD van Godot
treelodplan.js | NVT | idem | idem
treeplacement.js | VEREENVOUDIGD | Gde.Baker/Furniture.cs Trees | soortkeuze/hoogte vereenvoudigd
treeprops.js | VEREENVOUDIGD? | Props.cs | 7 boomsoorten + FarTree
treesync.js | NVT | - | three.js-synchronisatie
treewind.js | AFWEZIG | - | boomwind-regels
treewind3d.js | AFWEZIG | - | boomwind-shader
visboek.js | VEREENVOUDIGD | Activities/Discovery.cs | soorten per speler bijgehouden; records/aantallen per soort niet
visboeklive.js | VEREENVOUDIGD | Discovery/Progress | beloningen via ProgressCatalog; live-meldingen beperkt
visboekui.js | AFWEZIG | - | visboek-scherm (FishBook() heeft geen aanroeper)
visdata.js | VOL | data-src/activities/fish.json | 29 van 29 soorten, 7 watertypes
visibletimer.js | NVT | - | browser-zichtbaarheidstimer
water3d.js | VEREENVOUDIGD | water.gdshader, TileBaker | golfjes/regenringen; geen deining, oever/kade-rand, zee/nacht-variatie, wolkenreflectie
waterdupes.js | NVT? | baker-bron | dubbele waterrijen uit bron halen (naam/kop)
wateredge.js | VEREENVOUDIGD | VehicleSystem.Tick | boot stuit op oever; voertuigen te water/terugzet-regels niet vergeleken
waterindex.js | VEREENVOUDIGD? | Gde.World Terrain.SurfaceAt | ruimtelijke index
waterlevels.js | VEREENVOUDIGD | TerrainTile.cs, TerrainWorld | peilen uit gebakken data; regels niet nagerekend
waterplekken.js | AFWEZIG | - | 12 pleksoorten (strekdam, pier, dijk, golfbreker...) met kits
waterplekken3d.js | AFWEZIG | - | idem 3D (alleen steigers in SceneryMeshes)
waterski.js | VEREENVOUDIGD | Rules/SkiRun.cs, ActivitySpots | kabelbaan-spel aanwezig (102 regels tegen 374), niet in detail
watertones.js | VEREENVOUDIGD? | Baker Style.cs | waterkleuren per type
weather.js | VEREENVOUDIGD | WeatherSystem, AtmosphereDirector | regen/flits/grip ja; tekenlaag vereenvoudigd
weatherlook.js | VEREENVOUDIGD | Storm.cs, LightMood, AtmosphereDirector | streekwaas en storm ja; mist-op-hoogte, skyline-mist, kwaliteitstabel deels
weatherreaction.js | VEREENVOUDIGD | PedestrianSystem.Reactions.cs | 17 van 25 regels
weatherstate.js | VOL | Environment/WeatherSystem.cs | duur, gewichten, streken, fade-tijden gelijk
weerdag.js | VOL | Sun.cs/WeatherSystem | streekzon 4 min/65 km, mist/onweer-regels
weerlook.js | VEREENVOUDIGD | AtmosphereDirector, gdshaderinc | geen maanfase, ramenfractie-profiel, koplampfactor in mist
weersmooth.js | VEREENVOUDIGD | WeatherSystem Approach | zachte overgang bij streekwissel niet
wildlife.js | VEREENVOUDIGD | CountrysideSystem, CountrysideView, BirdView | weg: eenden, zwanen, reigers, zeehonden, grachtvissen, stadshonden met baas, aanrijden/dode dieren, variant-looks (schaap/kip), kudde-poses
windmini.js | AFWEZIG | - | windpijl bij zeilen op minikaart

#### Tellingen

Modules (147): VOL 10, VEREENVOUDIGD 73, AFWEZIG 48, NVT 16 (oordelen met ? tellen mee in hun klasse).

Data (port van JS):

| Categorie | x van y |
|---|---|
| Radiozenders | 9 van 9 (alleen in voertuig) |
| Radionieuws | 300 van 300; verhaalnieuws 0 van 13; dynamisch nieuws 0 |
| Reclamespots | 48 van 48 (20 radioads zijn dood in JS) |
| Praatregels radio | 63 in talk.json, 4 programma's van 4 |
| Muziek gmusic | 64 van 64 nummers; jingles 3 van 4 |
| Scenario-loops | 20 van 24 bereikbaar (thuis, spanning, race, pvp niet) |
| SFX-opnames | 375 van 375 in sfx.json; 161 aangeroepen; ±105 bereikbaar |
| Voetstapbestanden | 12 van 60 hoorbaar |
| Procedurele effecten | 15 eigen synth tegen 145 in FX_INFO |
| SFX_MAP-gebeurtenissen | 100 in JS, niet als tabel overgenomen |
| Nieuwsclips | 12 van 20 |
| Politieroepen | 15 van 30 bestanden (3 van 6 roepen) |
| NPC-straatzinnen | 34 van 34 x 3 stemmen (102) |
| Stemclips voicelines | 15.143 bestanden; 3.628 door portdata genoemd (lines 3.592, banter 25, story 11) plus radio (347 van 360 teksten aanwezig) en transport-omroep. jobs 52, sms 31, hints 457, atc 155, loopbaan 24, dayroutine 115: nooit afgespeeld (geen aanroeper) |
| Geluidsondertitels | ±40 prefixen tegen 51 labels |
| Diersoorten | 15 van 20 |
| Vissoorten | 29 van 29 (0 van 29 3D-modellen) |
| Duivenplekken | 2 van 6 |
| Sfeeronderdelen | 0 van 13 (duiven alleen als decor) |
| Waterplek-soorten | 0 van 12 |
| Weerreacties | 17 van 25 |

Cutscene-sfx: 14 aanroepen in de portdata (10 soorten: bell, caw, door_open, horn, splash, fx, flap, splat, shout, bonk); geen enkele bestaat als sleutel, dus alle 14 stil.

#### Grootste verliezen

1. Geluidsaansluiting in Gde.Game (code bestaat, speler hoort niets): SetFeet zonder ondergrond (48 van 60 stapbestanden stil); SetEnvironment zonder Density/Green/Rural/Open/WaterDistance (water en kikkers nooit, rest vaste stadsstraat); SetVehicle zonder Slip/Surface (geen banden/drift/kasseien, MaxSpeed vast 40); AudioPlaces.Station=null en Lock niet ingevuld (5 trein-stationsklanken en sluis stil); 14 van 14 cutscene-sfx stil.
2. Radio: alleen in voertuig (JS ook te voet), geen aan/uit, wiel, zenderkaart, NowPlaying, zender per voertuig, samen-spelen-stemmen; zender/geschiedenis niet bewaard (Save/Load zonder aanroeper). 8 radiomodules AFWEZIG.
3. Sfeerlaag op de kaart (4 modules, 1.380 regels, 13 onderdelen) ontbreekt volledig.
4. Omgevingsklank: streek, wijk (6), interieur (25 pandsoorten), Lden-kaart, lagenplan, carillon/uurslag, galm: allemaal weg.
5. Stadion/voetbalgeluid (31 klanken + regels) afwezig; wedstrijdmuziek alleen als radiozender.
6. Stings en UI-taal: 21 missie-klanken, 29 UI-klanken, 17 wereld-foley, minigame-foley vrijwel weg.
7. Stemmen: ±830 clips (hints, jobs, sms, atc, dayroutine, loopbaan) zonder aanroeper.
8. Duif-modus 110 regels tegen 1.941 + gids/hints: geen missie, zwerm, meeuw, save; 2 van 6 plekken.
9. Natuur: eenden, zwanen, reigers, zeehonden, grachtvissen; ambient treinen; decorheli/ballonnen; wolkenschaduw; boomwind; waterplekken (12 soorten).
10. Voertuig- en watergeluid van anderen (verkeersstemmen, zeil/peddels, rem, schraap), fx3d (slipsporen, rook, puin), visboek-scherm, dagstaat bij bed.

#### Herstelpakketten

| # | Pakket | JS-bronnen | Godot-doel | Omvang |
|---|---|---|---|---|
| 1 | Geluidsaansluitingen repareren | sfx/foley, ambience, linkups, cutscenesfx | Gde.Game/Main.Hud.cs, Main.Modules.cs (AudioPlaces), Cutscenes | S |
| 2 | Radio compleet (te voet, aan/uit, wiel, kaart, save, voertuigzender, samen, verhaalnieuws) | radio*.js, audio/radio.js | Gde.Game/Audio (Radio), Ui, data-src/audio | L |
| 3 | SFX-tabel en stings | sfx/sfxmap, haken, stingen, missiebank, uibank, uitaal, worldbank, minigamefoley, fxbank | Audio/Pure (AudioCues, Synth of gerenderde ogg's) | L |
| 4 | Omgevingsklank | sfx/lagenplan, streekklank, wijkklank, binnenklank, omgevingsgeluid, sfxfeel | Audio/AudioDirector.Ambience + Pure | M |
| 5 | Stadiongeluid | sfx/arenabank, arenasound, footballmusic | Audio (nieuw partial), Football-events | M |
| 6 | Sfeerlaag | ambience*.js | nieuwe map Gde.Game/Ambience (of Baker) | L |
| 7 | Stemmen aansluiten (hints, jobs, sms, atc, dayroutine) | speech.js, betrokken spelmodules | Phone, SideJobs, Craft/AtcSystem (overlap met andere delen) | M |
| 8 | Duif-modus | pigeon*.js, birds.js | Craft/PigeonSystem, City/BirdView | L |
| 9 | Wild en water-dieren, visboek-scherm, vismodellen, dierenhoek-upgrades | wildlife, dierenregister/bezit, visboekui, fishmodels | Simulation/Countryside, Game/Countryside, Menu | M |
| 10 | Lucht, weer, nacht, water | skyprops*, cloudshadow, nightrules, treewind*, waterplekken*, ambienttrains, fx3d | Atmosphere, shaders, Transit, Baker | L |
| 11 | Voertuig- en watergeluid | audio/vehiclevoices, water, remgeluid, cutstil, cutmix | Audio/AudioDirector.Vehicle | M |
| 12 | Dagstaat bij bed | dagstaatbed, dagmetingbron | Simulation/Economy, Ui | S |

Niet nagegaan: niets gedraaid of beluisterd; oordelen met ? alleen op naam/kop. "±105 bereikbaar" is een schatting uit de ontbrekende parameters.


## Bijlage: Net, save, voortgang

### net_progress: verliesanalyse

#### Modules
module | oordeel | godot-tegenhanger | wat ontbreekt
achievementgeluid.js | VEREENVOUDIGD | Audio/Pure/AudioCues.cs (ui_achievement_0) | geen aparte gouden variant (2 varianten, 4 resp. 6 noten + ruis) voor medaille/alles goud
achievementicons.js | AFWEZIG | - | alle categorie- en losse pictogrammen
achievements.js | VEREENVOUDIGD | ProgressSystem*.cs, ProgressCatalog.cs, progress/achievements.json | definities 269/269 (254 actief), 11/11 categorieën; hoogstens ca. 132 van 254 behaalbaar (122 zonder gebeurtenisbron); ResultRecorded, UniqueFound, AchievementEarned worden nergens gepubliceerd (geen records, geen goud-medailles m*_goud, alle_zilver/goud/uitdagend); Landmark niet geïmplementeerd; mijlpaalkleding 0/22 en prestatiekleding 0/4 uitgereikt; cheats blokkeren prestaties niet
achievementsmilestones.js | VEREENVOUDIGD | achievements.json (halfPiece/fullPiece/piece), ProgressSystem.Milestones | data 22+4 stukken geëxporteerd, MilestoneReached alleen als melding: niemand publiceert PieceGranted, dus 0/26 in de kast
achievementsoverview.js | VEREENVOUDIGD | Progress/AchievementPages.cs | geen ringen per soort, geen stickertegels, geen "Nog niet" gerasterd
achievementsui.js | VEREENVOUDIGD | AchievementPages.cs | geen tabs Alles/Bijna binnen/Behaald, zoeken, cijfers, medailles, records, herstelknop; alleen categorielijst
achievementtracker.js | VEREENVOUDIGD | ProgressSystem.Tick/Move/Look, GameSession.Surroundings.cs | herkenningspunten (landmarks) nooit; winkels/horeca/duif-zitplekken en veel toestandsdetectoren weg (122 onbehaalbaar)
achievementunlock.js | VEREENVOUDIGD | Progress/Notices.cs | geen stempel/icoonplof/gestaffelde titel+beschrijving/balk x/y; alleen één tekstregel
appcount.js | VOL | Net/Release/ReleaseNotice.cs, Release/ReleaseNode.cs | zelfde pad en titel, één per start, uitzetter; Android-pad n.v.t.
benchmarkmodel.js | AFWEZIG | alleen --bench/--report (Main.cs, FrameStats) | keuzescherm (2 routes, lengtes, commentaar), rapportkaart, commentaar Tammo/Tessa, tekstexport
benchmarkreturn.js | NVT | - | alleen nodig door paginaherlaad van de web-benchmark
benchmarkui.js | AFWEZIG | - | keuzescherm en rapportkaart
boot.js | NVT | Main.cs/GameSession | web-bootvolgorde (IndexedDB)
bootinterieur.js | AFWEZIG? | Craft/* | stuurhut/roef-indeling boten (andere agent: voertuigen)
bootinterieur3d.js | AFWEZIG? | - | interieurmodellen boten (andere agent)
bootplek.js | VEREENVOUDIGD | Craft/BerthSystem.FindWater | alleen ligplaatsen; reizen met de boot via de kaart (maxR 240, stap 12, 5 koersen, "logische" plek eerst) ontbreekt, teleport haalt je uit de boot
bootstoot.js | AFWEZIG? | - | stootdetectie (drempel 1,2 m/s, pauze 1,5 s) voor veerboot/zee-/binnenvaart niet gevonden
botaudio.js | NVT | - | audio-aftap voor de spelbot (?autoplay, dev)
botlogic.js | NVT | godot/tests | spelbot (dev-hulpmiddel #186); geen tegenhanger van de bot zelf
botsautowedstrijd.js | VEREENVOUDIGD | Activities/Rules/BumperArena.cs, ActivitySystem | 6 auto's, AI, maten/tijden (75 s, 2,2 s) en medailles 60/110/160 gelijk, max 4 mensen; het groepsritje is niet gratis (inschrijfgeld 3) en groepsprijzen wijken mogelijk af
cheatlist.js | VEREENVOUDIGD | GameSession.Cheats.cs, Menu/CheatPages.cs | 4 van 35 (teleport, voertuig, geenpolitie, eeuwig) + 2 tijdsprongen; 31 weg; geen vrijspelen per verhaalstap/prestatie (alleen M04-hoofdslot)
cheatmods.js | AFWEZIG | - | alle live-effecten (zwaartekracht, grip, slowmo, verkeersmix, spiegel, disco, koppen, groen)
cheats.js | VEREENVOUDIGD | CheatSystem | geen prestatieslot, geen pauze tijdens missie/filmpje, geen blokkaderedenen bij teleport (wanted, water, heli, flat), geen groepsstem bij meer spelers, geen Showroom, voertuig niet mee bij teleport
cheatsui.js | VEREENVOUDIGD | CheatPages.cs | geen ???-rijen, ingeklapt deel, uitleg naast de rij
cheatsuilogic.js | AFWEZIG | - | bevestigingsdruk bij prestatie-blokkerende cheat, samenvattingsregel
coop.js | AFWEZIG | - | lokale coöp op één scherm (speler 2 = metgezel)
coopbeloning.js | VEREENVOUDIGD | StorySystem/JobSystem per speler, WalletSystem | idempotent beloningsboek (ID_MAX 200) niet nodig in sim, maar beloning komt niet in de eigen save van de gast
coopbestuur.js | VOL? | VehicleSystem (stoelen), DriveCommand, DrivePrediction | op naam: gast bestuurt, voorspelling aanwezig
coopbezig.js | VEREENVOUDIGD? | Multiplayer/PlaySections.cs, ActivitySection | wie hengelt/boert/bakt: melding aan anderen niet apart gevonden
coopbezig3d.js | AFWEZIG? | - | hengel/pan/klepels in de hand van andere spelers
coopbezit.js | AFWEZIG | - | eigen voertuig/pand meenemen naar andermans wereld (rechten ik/iedereen, max 2 voertuigen, 3 panden)
coopbijbaan.js | VEREENVOUDIGD | SideJobSystem, WorkSection | meedoen/rollen per baan (BIJBAAN_REGELS) maar deels; Meedoen?-vraag voor bijbanen niet aangetroffen
coopboot.js | VOL? | Net/SnapshotView interpolatie | 
coopbronnen.js | NVT | Sections.cs | alleen registratie
coopbus.js | VEREENVOUDIGD? | Transit, LiveBusSection | samen bus rijden met deuren (O) door medespeler niet gevonden
coopcheckpoint.js | AFWEZIG | alleen host-handover-checkpoint (5 s) | gast schrijft zijn eigen save niet (autosave uit voor gast, Hud.cs)
coopclient.js | VOL? | ClientSession, GuestView | 
coopcut.js | AFWEZIG | LobbySystem (opening samen) | cutscenes samen kijken/overslaan per speler niet gevonden
coopdeel.js | AFWEZIG | - | verdiend geld/voortgang direct naar eigen save van de gast
coopduel.js | AFWEZIG | - | Jelle-duels per speler
coopduelvoertuig.js | AFWEZIG | - | duelboot/brommer zichtbaar voor anderen
coopentities3d.js | VOL? | GuestView/GuestMirror, VehiclesSection | 
coopextra.js | VEREENVOUDIGD | Sections.cs/LivingSections.cs (18 secties) | voetgangers, verkeer, politie, dieren, boeren, hulpdiensten, taferelen aanwezig; kapotte objecten, deuren, bruggen/sluizen-misc, stadsdressing niet als sectie
coopextra3d.js | VEREENVOUDIGD? | GuestMirror | uiterlijk/spraak van voetgangers niet nagegaan
coopfigures.js | VOL? | RemotePlayers.cs | 
coopfigures3d.js | VOL? | RemotePlayers.cs (PersonStyle uit kast) | 
coopfoci.js | VEREENVOUDIGD? | LivingSections Interest | meerdere interessegebieden voor de simulatie alleen deels nagegaan (StreamWorld)
coopgast.js | VEREENVOUDIGD | sim-commando's voor iedereen | gast-regels per actie vervangen door gelijke commando's; 18 GAST_ACTIVITEITEN en winkelregels niet per stuk nagegaan
coopgastlokaal.js | VEREENVOUDIGD? | GuestMirror/Main.Lan.cs | 
coopgastneer.js | VEREENVOUDIGD? | CombatSystem (downed per speler) | gast-neer-en-opstaan-regels niet los nagegaan
coopgate.js | VOL | Lobby.cs, LobbyPanel.cs | wachtkamer, iedere speler start, min 2
coopgeluid.js | NVT | per proces eigen audio | 
coopgezocht.js | VEREENVOUDIGD | PoliceSystem per speler | per speler aanwezig; getuigenafstand/herhalingsregels niet vergeleken
coopglue.js | NVT | - | koppeling voor lokale coöp
coopgroep.js | VEREENVOUDIGD | Net/Voting.cs, VotePanel.cs, TimeSkip | stemmen: kick, moeilijkheid, slapen/wachten, reizen, missie; 10 s i.p.v. 20 s; ontbreekt: laden (ProposeLoad nergens toegewezen), cheats, stoppen, overslaan, verhaalstap, keuze in gesprek, zachte pauzes
coophold.js | AFWEZIG | alleen "even wachten" melding, 120 s hervatvenster | pauze- en wachtscherm met keuze niet wachten
coophostwissel.js | VOL? | HandoverPackage, HostSession.BeginHandover | 
coophostwisselnet.js | VEREENVOUDIGD | LanGame.TakeOver | overdracht en overname aanwezig; handmatig overdragen aan gekozen speler niet in UI
coophostwisselwereld.js | VOL? | Simulation.Load (hele staat) | 
coophud.js | VEREENVOUDIGD | Pages.cs, SessionPage | geen fade, geen Tab-spelerslijst met ping
coophuizen.js | AFWEZIG | - | op bezoek bij veilig huis van medespeler (max 40 huizen, toestemming)
coopidentiteit.js | AFWEZIG | - | gekozen spelerskleur (naamlabel is wit)
cooploadrules.js | AFWEZIG | SaveMenu "Laden is van de groep" | vaste volgorde sessie-eind/bewaren/laden; laden met groep onmogelijk
coopmeedoen.js | VEREENVOUDIGD | MissionInvited + VotePanel, ActivityInvited | Meedoen? voor missie en activiteit aanwezig; herkansing per ronde en bijbanen niet
coopmissie.js | VEREENVOUDIGD | StorySystem (run met leden) | groepsregister vervangen; late instap niet nagegaan
coopnet.js | VEREENVOUDIGD | LanGame*.cs, Net/* | kern aanwezig; ca. 109 JSON-berichtsoorten vervangen door sim-commando's/gebeurtenissen; zie ontbrekende functies in deze lijst
coopoverlay.js | VEREENVOUDIGD | LobbyPanel/Pages | geen gedeelde overlay voor wachten/wegvallen/overdracht
coopping.js | VEREENVOUDIGD | SocialPanel.cs | 3 pings (7/8/9) aanwezig; kleur per soort i.p.v. per speler, geen vormen/kleurenblindpalet
cooppings3d.js | VEREENVOUDIGD | SocialPanel.Beacon | lichtzuil zonder label boven de grond
coopplafond.js | NVT | host-autoritaire wallet | plafond per tijdvak overbodig zolang er geen eigen gast-save is
coopplayers.js | VEREENVOUDIGD | Net/Players.cs, HostSession | tot 16; geen vaste figurenlijst, vorm en kleur per plek
cooppvp.js | VEREENVOUDIGD | CombatSystem PassiveCommand, combat/rules.json | 10/6/60/5 gelijk, standaard passief; meldingsteksten/uitslag aan anderen niet vergeleken
cooproles.js | VEREENVOUDIGD | StorySystem | rollen per verhaalstap (wie praat/beslist) niet als zodanig
coopruim.js | NVT | Godot QueueFree | three.js-opruimen
coopsave.js | VEREENVOUDIGD | sessietoken in geheugen | laatste sessie (code, naam) wordt niet bewaard; geen gast-velden uit eigen save (geld, wapen, kleding meenemen)
coopscene.js | VEREENVOUDIGD | StorySection/StoryPicture, VotePanel | meekijken filmpje en gezamenlijke keuze in gesprek niet
coopsolo.js | NVT | offline = eigen simulatie | 
coopspeler.js | VEREENVOUDIGD? | PlayerSection | springen/bukken van anderen niet gevonden
coopspelers.js | VEREENVOUDIGD | Pages.cs spelerslijst | geen ping/verbindingskwaliteit, geen vorm/kleur
coopspelersui.js | VEREENVOUDIGD | Pages.cs (Dempen, Blokkeren, Geef, verwijderen) | geen sneltoetsen M/B/X, geen kaarten
coopstate.js | NVT | - | oude fase-1-toestand (teamkas), in JS vervangen
coopstatus.js | AFWEZIG | - | register werkt/deels/nee met uitgrijzen en waarschuwing voor start
cooptrein.js | VEREENVOUDIGD? | Transit sim + PlayerSection | samen met de trein als conducteur/passagier niet los nagegaan
coopverhaal.js | VEREENVOUDIGD | verhaal per speler in host-save | spoilerwaarschuwing wel; niet naar eigen verhaal van de gast geschreven
coopwachtplek.js | NVT | hoort bij coophold (afwezig) | 
coopwapen.js | VEREENVOUDIGD | CombatSystem per speler | gast krijgt niet het wapen/patronen uit eigen save
coopwedstrijd3d.js | VEREENVOUDIGD | ActivitiesView (uitnodiging, plaats) | geen rematch-scherm
coopwedstrijdbaan.js | VEREENVOUDIGD | CheckpointRun + Together Compete | bruggenrace en dijkrace-varianten niet
coopwedstrijdpunt.js | VEREENVOUDIGD | ActivitySystem contest | beurten/scorebord eenvoudiger
coopwedstrijdscore.js | VEREENVOUDIGD | ActivitySystem.Conclude (plaats, PlacePrizes) | geen gedeeld scorebord tijdens spel nagegaan
coopwedstrijdtijd.js | VEREENVOUDIGD | idem | idem
coopweer.js | VOL | WeatherSystem in de sim, gedeeld via staat | 
coopworld.js | VOL? | Snapshots.cs, Sections.cs | 
coopzitten3d.js | AFWEZIG | RemotePlayers slaat spelers in voertuig over | zitters niet zichtbaar (gezocht op Occupant in Gde.Game: geen tekencode)
coopzwem.js | VEREENVOUDIGD? | lokale loopbesturing gast | zwemmen/duiken van gast niet los nagegaan
errorlog.js | VEREENVOUDIGD | ErrorLog.cs (fouten.log, 500 regels, 1 vorige run) | geen scherm Foutrapport/kopiëren, geen paden wissen (scrub), geen versie/verhaalstap/instellingen/GPU, geen telling van herhalingen, waarschuwingen overgeslagen
fotodoel.js | AFWEZIG | - | kaderregel "Groeten uit Grunn", gekiekte herkenningspunten (6-140 m, 60 gr), omstanders filmen
fotodoellive.js | AFWEZIG | - | foto telt als herkenningspunt
fotomodus.js | VEREENVOUDIGD | Photo/PhotoMode.cs | 7/7 filters, vrije camera (60 m), PNG; geen tijd van de dag, weer, scherptediepte, galerij (max 24, wissen/terugzetten), startvoorwaarden
fotomodusui.js | VEREENVOUDIGD | PhotoMode.cs | geen galerijscherm, geen schuiven, geen kader
gfxprofile.js | VEREENVOUDIGD | SettingsPage + QualityLevel | geen GPU-herkenning, eerste-start-meting, adviesbanner, apparaatprofielen, dynamische resolutie
lobby.js | VEREENVOUDIGD | LanGame(.Online).cs, Pages.cs, multiplayer.nl.json | hosten/code/openbare lijst/toestemming aanwezig; geen wachtwoord naast de code, geen uitnodigingsstappen/foutstappen als toestandsmachine
lobby_door.js | AFWEZIG? | - | voorrang deur boven voertuig (1,8/3 m) niet gevonden
lobbyui.js | VEREENVOUDIGD | Pages.cs, LobbyPanel.cs | eenvoudiger scherm; geen kleur/figuurkeuze, geen verbindingstest
logo.js | VEREENVOUDIGD | TitleScreen.cs (2 tekstlabels) | geen GDE-sticker-logo, plaatsnaambord, "Grootste Diefstal Ever", "Een zomer in Grunn" op titelscherm niet
multiplayerballon.js | VEREENVOUDIGD? | PlaySections/BalloonSystem | gast in de mand niet los nagegaan
multiplayerbussen.js | VOL | LiveBusSection | 
multiplayerdressing.js | AFWEZIG? | - | stadsdressing van de opener bij gast
multiplayerdrivebuttons.js | VEREENVOUDIGD? | DriveCommand/SirenCommand | claxon/richtingaanwijzers van gast niet nagegaan
multiplayerfeel.js | VEREENVOUDIGD? | - | game feel per speler niet nagegaan
multiplayerfigure.js | AFWEZIG | - | figuurkeuze Tammo/Tessa/eigen avatar (naam, kleur, kleding), niemand dubbel
multiplayergelijken.js | AFWEZIG | - | Moi-toets Z, reizen naar gekozen speler, contextping
multiplayergoal.js | AFWEZIG | - | doel delen (20 s, J/N, bestuurder/navigator)
multiplayerhostwisselui.js | VEREENVOUDIGD | meldingen took_over/waiting | geen overdrachtsscherm
multiplayerinbraak.js | VEREENVOUDIGD? | InteriorSystem in sim | opengebroken woning voor iedereen niet los nagegaan
multiplayerkick.js | VOL | Net/Voting.cs | 10 s, 180 s, 600 s, 60 s bij twee spelers
multiplayerlabels.js | VEREENVOUDIGD | RemotePlayers Label3D | geen verkleinen/afkorten van tekst
multiplayerlaunchtiming.js | NVT | - | meetmodule
multiplayerloadsync.js | AFWEZIG | - | wie is klaar met laden / voortgang per speler
multiplayermeerijcam.js | VEREENVOUDIGD? | ChaseCamera/Guest.TryGetMyVehicle | 
multiplayerparkeren.js | VEREENVOUDIGD? | ParkingSystem per speler | 
multiplayerphrases.js | VEREENVOUDIGD | Social.cs, Pages.cs | 15/15 zinnen en emotes, zelfde limieten; doel delen/pingen (2 items) en emote-gebaren op de figuur ontbreken; opt-in niet bewaard
multiplayerphrasesradial.js | AFWEZIG | knoppenraster in menu | wiel (T / X, toets 1-8, pagina's)
multiplayerprelobby.js | VEREENVOUDIGD | LobbySystem | wachtkamer pas ná het laden van de wereld
multiplayerprelobbyflow.js | AFWEZIG | - | wereldloze stroom hosten/joinen vóór laden
multiplayerprelobbyui.js | VEREENVOUDIGD | LobbyPanel.cs | geen voorlaadscherm
multiplayerpvpwereld.js | VEREENVOUDIGD | CombatSystem.PvpHit | slag en kogel aanwezig; aanrijden/kogel-uit-voertuig niet nagegaan
multiplayerreis.js | VEREENVOUDIGD | MapSystem reisvoorstel | reizen is een groepsstem i.p.v. eigen keuze van elke speler
multiplayerroom.js | VEREENVOUDIGD? | PlayerSection | kamer/verdieping in flats niet gevonden
multiplayersorry.js | AFWEZIG? | - | "Sorry, hier" van gast tegen getuige
multiplayersuccession.js | VEREENVOUDIGD | Protocol (LostAfter 5, Takeover 12, Handover 15) | teksten en aftelling beperkt
multiplayervoorspel.js | NVT | gast loopt lokaal met eigen positie | 
multiplayerwanted.js | VEREENVOUDIGD | PoliceSystem per speler | overspuiten/vermommen door gast niet los nagegaan
multiplayerwedstrijd.js | VEREENVOUDIGD | ActivitySystem (15 Compete, 2 Team) | geen Meedoen 10 s-protocol; uitnodiging alleen binnen straal; geen rematch, AI-vulling alleen bij race; 18 geregistreerde wedstrijden: heli, bruggenrace, dijkrace, voetbal niet
multiplayerwizard.js | AFWEZIG | - | stap-voor-stap hosten/joinen
multiplayerwizardui.js | AFWEZIG | - | wizard in beeld
net/brokers.js | VEREENVOUDIGD | Net/Online/BrokerPool.cs, Mqtt.cs | 3/3 MQTT; 3 BitTorrent-trackers en PeerJS-terugval weg
net/codec.js | VOL | Net/Wire.cs, Snapshots.cs, Protocol.cs | eigen binair formaat, versiecontrole
net/desync.js | AFWEZIG | - | desync-hash
net/diagnose.js | AFWEZIG | - | "Verbinding testen"
net/diagnoseenv.js | AFWEZIG | - | metingen daarvoor
net/hub.js | VOL | Net/HostSession.cs | max 16
net/interp.js | VOL | SnapshotView.InterpolationDelay | 
net/ipctransport.js | NVT | EnetLink.cs | Electron-IPC
net/joingate.js | VEREENVOUDIGD | PublicList.cs ListingHost/Knock | code blijft verzegeld; limieten per aanvrager eenvoudiger
net/koploos.js | AFWEZIG | - | dedicated server / host zonder lokale speler (geen ingang in Gde.Game)
net/memtransport.js | VOL | Net/Transport.cs (latency/jitter/loss) | 
net/netconfig.js | VEREENVOUDIGD | Net/Online/OnlineConfig.cs | STUN 4/4, MQTT 3/3; trackers 0/3, PeerJS weg
net/pairing.js | VEREENVOUDIGD | JoinAddress + kamercode | GDE2-koppelcode met sleutel en controlesom weg
net/protocol.js | VOL | Reliable.cs, Protocol.cs | 
net/rtcroom.js | VEREENVOUDIGD | EnetLink + Stun.cs + Signalling.cs | WebRTC vervangen door ENet met hole punching (geen relay, als JS)
net/serverlijst.js | VEREENVOUDIGD | PublicList.cs, NameFilter.cs | verboden woorden 95/95; geen favorieten/verbergen, 4 sorteringen, activiteitswoord (5 keuzes), wereldniveau
net/serverstaat.js | AFWEZIG | - | wereldstaat van dedicated server na herstart
net/session.js | VOL | HostSession.cs/ClientSession.cs | snapshots 20 Hz, invoer 30 Hz
net/sigcrypto.js | VOL? | Net/Crypto.cs | 
net/snaprem.js | VEREENVOUDIGD | HostSession (overslaan bij volle wachtrij, Lag na 0,6 s) | halvering voor trage gast niet 1-op-1
net/speelklok.js | VOL | ClockSystem gedeeld via staat | 
net/upnp.js | AFWEZIG | - | UPnP en NAT-PMP poort openen
net/voorspelling.js | VEREENVOUDIGD | DrivePrediction | voertuig voorspeld; lopen is lokaal
net/wachtwoordrem.js | VEREENVOUDIGD | Protocol.GuessBrake | alleen plafond 10/600 s tempo 10 s; per aanvrager 5 fout/60 s/30 s blok ontbreekt
postgame.js | VEREENVOUDIGD | Activities (fierljep-duel, koe, skutsje regels) | bruggenrace (396 regels) en fjord-snackwagendienst niet als postgame; Jelle-figuur, intro's, commentaar (pg_lines 78 regels), uitnodiging, revancheprijzen, kaarticonen, dagloon, rematch weg
progress.js | AFWEZIG | - | "% klaar" (5 onderdelen 40/20/15/15/10) in HUD, overzicht, savekaart
progressionwire.js | VEREENVOUDIGD | ReputationSystem, DailyIncomeSystem.Drift, CollectionRewards | missie +1,5 en showroomrit +0,5 op reputatie ontbreken
progresslive.js | AFWEZIG | - | live telling voor de voortgang
qualitygovernor.js | AFWEZIG | - | adaptieve regelaar (60 fps-doel, stappen scale/lod/schaduw/dichtheid/bloom, geheugen per GPU)
qualityladder.js | VEREENVOUDIGD | Atmosphere/QualityLevel.cs | 4 standen aanwezig; drukte rustig/normaal/druk (0,6/0,8/1), plafonds voertuigen/voetgangers per stand, 2 apparaatprofielen, budgetten en effectaandeel weg
savebewaard.js | VEREENVOUDIGD | SaveMenu.Load/SaveStore | terugzetten via slots; geen bewaarde standen per spel
savecheck.js | NVT | Autosave op gebeurtenissen | 
savediag.js | AFWEZIG | - | opslagregels in foutrapport
saveexport.js | NVT | SaveScreen FileDialog | WebView-omweg; export zelf aanwezig
savegame.js | VEREENVOUDIGD | SaveStore.cs, SaveFormat.cs, Autosave.cs | backup/.broken/checksum aanwezig; niet bewaard bij afsluiten (Quit zonder save), autosave alleen op 7 gebeurtenissen + 300 s, niet in boot/wanted-regels
savehook.js | VEREENVOUDIGD | Autosave.cs | direct bewaren bij thuis, garage, respawn, station, duif ontbreekt
savemigrate.js | VEREENVOUDIGD | Saving/JsImporter.cs | leest v11, migraties 1/4/7/9; parse-model wordt niet toegepast (zie verliezen); instellingenmigraties n.v.t.
saveplek.js | AFWEZIG | - | plaatsnaam op savekaart
savescope.js | VEREENVOUDIGD | alles zit in de slot-staat | import: van 19 persoonlijke sleutels wordt alleen 'achievements' toegepast
savescopeactivate.js | NVT | - | web-boot
saveslots.css | NVT | SaveScreen.cs/UiTheme | CSS
saveslots.js | VEREENVOUDIGD | SaveStore.cs, SaveMenu.cs, SaveScreen.cs | hernoemen/kopie/wissen/export/import aanwezig; import van JS-export zet alleen positie, prestaties (en een lege kledingkast) over
saveslotsui.js | VEREENVOUDIGD | Ui/SaveScreen.cs | geen plaatje, speeltijd, geld, personage, akte, plek, niveau; alleen naam en datum
savestore.js | VEREENVOUDIGD | SaveMenu.Auto (3 auto-slots) | per sessie 1 rollende auto-slot i.p.v. laatste 3 standen; geen F5 snelsave/laden, geen plaatjes
savestoreidb.js | NVT | bestanden | IndexedDB
saveveilig.js | VEREENVOUDIGD | SaveStore.TryApply | alles-of-niets: één kapotte sectie houdt de hele save tegen
settings.js | VEREENVOUDIGD | Settings/GameSettings.cs, SettingsStore.cs, combat.cfg, release.json | 29 van 108 instellingsrijen (o.a. geen besturingsopties, camera-afstand/eerste persoon, assists, helderheid, mono, hud-marge, tekstgrootte, schakeltoetsen/versnelling, dronken-effect, parkeerbeleid, hulp-opties)
settingsrules.js | AFWEZIG | - | per tab herstellen en tellers, afhankelijkheden (9), stilte-waarschuwing, synoniemen (28 zoekregels i.p.v. 46 synoniemenlijsten)
settingsui.js | VEREENVOUDIGD | Ui/SettingsPage.cs | geen groepen met teken, blokjes-schuif
storytest.js | NVT | godot/tests | geautomatiseerde verhaaltest (dev)
testmenu.js | NVT | Main.Test.cs | dev-menu F10
testmenulogic.js | NVT | - | dev
trailer.js | NVT | - | promotrailer en benchmarkroute (?trailer, niet in spelmenu); trailer zelf niet nagebouwd
trailerplan.js | NVT | - | montageplan teaser 40 s / hoofd 90 s (promo); data gaat niet mee
trailerprops.js | NVT? | - | rekwisieten van de oude openingsmontage, alleen door trailer gebruikt
trailerstate.js | NVT | - | 
updatecheck.js | VOL | ReleaseNotice.cs, ReleaseNode.cs | zelfde URL, controle, 16 kB, 8 s, uitzetter; aparte sleutels windows-zip/portable en Android niet; kaart na 120 s als melding
voicebank.js | VEREENVOUDIGD | Audio/ClipLibrary.cs | 6 banken; geen sprekeralias (Tessa->Anita, Berend->Berend Bos, Jelle->Jelle Terpstra) en geen "…"-alias (58 sleutels in lines)
voiceprewarm.js | NVT | bestanden van schijf | 
voicetiming.js | VEREENVOUDIGD? | Dialogue.cs (vaste line.Seconds) | regelduur niet opgerekt naar opnamelengte nagegaan

#### Tellingen
Modules: 196. VOL 23, VEREENVOUDIGD 98, AFWEZIG 47, NVT 28; daarvan 35 met "?" (op naam/kop of niet los nagegaan).

| categorie | port van JS |
|---|---|
| prestatiedefinities / categorieën | 269/269, 11/11 |
| behaalbare actieve prestaties | hoogstens ca. 132/254 (afgeleid uit feeds.json en publishers, niet gespeeld) |
| mijlpaal- en prestatiekleding uitgereikt | 0/26 |
| cheats | 4/35 |
| instellingsrijen | 29/108 |
| zinnen en emotes | 15/15 (wiel en 2 doelacties niet) |
| verboden namen | 95/95 |
| STUN / MQTT / trackers | 4/4, 3/3, 0/3 |
| fotofilters | 7/7 |
| persoonlijke sleutels toegepast bij import | 1/19 |
| opslagsleutels | JS 80 (storagekeys.js); port: saves/, settings.json, combat.cfg, input.json, map-layers.json, online-akkoord, release.json, fouten.log, fotos/ |
| netwerk | JS 11 pakkettypen + ca. 109 JSON-soorten; port 9 pakkettypen, 18 snapshotsecties, sim-commando's/gebeurtenissen (niet 1-op-1 te tellen) |

##### Constitution / privacy
- Aanwezig: toestemming vóór STUN/brokers (4a), openbare lijst alleen door host zelf zonder IP/wachtwoord (4b), apptelling en updatemelding met uitzetters (4c, 4e), één vrager voor live data (4f, één schakelaar i.p.v. twee), PvP standaard passief (6a), gore-uitzetter (6b), kickstemming en naamfilter (10).
- Niet aanwezig of afwijkend: regel "iedere speler eigen voortgang in eigen save" (#429) niet; cheats in Samen spelen zonder groepsakkoord; laden met groep kan niet; dedicated server ontbreekt; foutlog zonder het wissen van gebruikerspaden (lokaal bestand dat spelers meesturen).
- Niet nagegaan: of 4d/4g-4j in de port relevant zijn buiten dit deel (webpixel n.v.t.: geen webversie).

#### Grootste verliezen
1. JS-save importeren zet alleen positie, prestaties en kleding-aanroep over. Geld, gezondheid, wapens/munitie, eten, meubels, voertuigen, percelen/panden/schuld, verhaal- en missiestand, statistieken en 18 van 19 persoonlijke sleutels staan wel in het model maar niemand past ze toe (ImportedGames, GameSession.Glue.cs).
2. Kleding-import is kapot: Glue.cs leest Unmodelled["kleding"]/["uiterlijk"], in een JS-save staan die onder shops.*; de kast wordt dus met lege waarden opnieuw aangemaakt.
3. Een gast houdt niets: geld, verhaal en prestaties staan in de host-staat; bij verlaten wordt de eigen oude staat teruggezet en neemt de gast zijn eigen geld/wapens ook niet mee.
4. Ca. 122 van 254 prestaties onbehaalbaar; records en missiemedailles worden nooit geschreven; 26 kledingbeloningen worden niet uitgereikt.
5. 31 van 35 cheats weg, zonder prestatieslot en zonder teleportblokkades.
6. Ca. 79 van 108 instellingsrijen weg, geen herstel per tab.
7. Niet bewaard bij afsluiten; geen snelsave; savekaart zonder plaatje, speeltijd, geld, plek; laden in een groep onmogelijk (ProposeLoad niet aangesloten).
8. Samen spelen mist: figuur/kleurkeuze, zitters in voertuigen zichtbaar, eigen voertuig/pand meenemen, huisbezoek, doel delen, Moi-toets, zinnenwiel, cutscenes samen, wachtscherm, voorlaad-wachtkamer, verbindingstest, UPnP, dedicated server.
9. Beeld/prestaties: geen adaptieve regelaar, GPU-herkenning, eerste-start-meting, drukte-instelling of apparaatprofielen; geen benchmarkschermen.
10. Na-het-verhaal en meta: Jelle (figuur, teksten, bruggenrace), "% klaar", fotomodus zonder galerij/weer/tijd/fotodoelen.

#### Herstelpakketten
| pakket | JS-bronnen | doelmap godot | omvang |
|---|---|---|---|
| P1 import toepassen + kledingpad | savegame.js, savemigrate.js, shops.js | Gde.Simulation/Saving, GameSession.Glue.cs, per systeem een Import-methode | L |
| P2 gast-eigen voortgang | coopsave/checkpoint/deel/beloning.js | Gde.Net, Gde.Game/Multiplayer (LanGame) | L |
| P3 prestatiebronnen, records, kledingbeloning, % klaar | achievementtracker.js, achievements*.js, progress*.js | Gde.Simulation/Progress, GameSession.Surroundings.cs, Gde.Game/Progress | L |
| P4 opslaggedrag (afsluiten, snelsave, savekaart, groepsladen) | savegame.js, savestore.js, saveslotsui.js, saveplek.js | Gde.Game/Ui (SaveScreen, Hud, Logic) | M |
| P5 cheats | cheatlist/cheats/cheatmods/cheatsui*.js | GameSession.Cheats.cs, Menu/CheatPages.cs | M |
| P6 instellingen | settings.js, settingsrules.js, settingsui.js | Gde.Game/Settings, Ui/SettingsPage.cs | M |
| P7 kwaliteit en benchmark | gfxprofile, qualitygovernor, qualityladder, benchmark*.js | Gde.Game/Atmosphere | M |
| P8 samen: identiteit en sociaal | coopfigures, multiplayerfigure/goal/gelijken/phrasesradial, coopzitten3d.js | Gde.Game/Multiplayer (Social*, RemotePlayers) | M |
| P9 samen: bezit, huizen, cutscenes, wachtscherm, wedstrijden | coopbezit, coophuizen, coopcut, coophold, multiplayerwedstrijd.js | Gde.Game/Multiplayer, Gde.Simulation/Activities | L |
| P10 netwerk: dedicated, diagnose, UPnP, serverlijst | net/koploos, serverstaat, diagnose, upnp, serverlijst.js | Gde.Net | M |
| P11 foto, postgame, foutrapport, stemalias | fotomodus*, fotodoel*, postgame, pg_*, errorlog, voicebank.js | Gde.Game/Photo, Activities, ErrorLog.cs, Audio/ClipLibrary.cs | M |

Niets is gebouwd, gestart of getest; alles komt uit lezen van de code.


## Bijlage: Verkeer, politie, straat

### Verliesanalyse deel traffic_street

Statisch nagegaan (niets gebouwd of gestart). `?` = oordeel (deels) op naam/kop.

#### 1. Per module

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

#### 2. Tellingen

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

#### 3. Grootste verliezen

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

#### 4. Herstelpakketten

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


## Bijlage: Overig 1

### Verliesanalyse world_1 (373 modules)

Methode: per module kopcommentaar, exports en strings gematcht op godot/src, text, data-src en tools, plus gerichte greps. `?` = alleen op naam/kop of niet tot op regelniveau nagegaan. Niets gebouwd of gestart.

#### 1. Per module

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

#### 2. Tellingen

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

#### 3. Grootste verliezen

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

#### 4. Herstelpakketten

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



## Bijlage: Overig 2

### Verliesanalyse world_2

Statisch onderzocht (lezen/grep, teksttellingen met script); niets gebouwd of gestart. `?` = vooral op naam/kop of niet volledig nagegaan. x/y teksten = letterlijke Nederlandse strings uit de JS teruggevonden in godot (herformuleringen tellen niet mee).

#### 1. Modules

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

#### 2. Tellingen

Modules: 374. VOL 69, VEREENVOUDIGD 103, AFWEZIG 130, NVT 72 (waarvan 94 met `?`).

Data (port / JS):
- Herkenningspunten 574/574; kunstwerken 100/100; eierballen 30, uitkijkpunten 6, geheimen 8, wrakvondsten 3 in collections.json; safehouses 325; percelen 14/14, erven 5/5.
- Boerderijmachines 3/11. Regio-evenementen 10/10; ontmoetingen 0/25; streekvondsten 0/32.
- Keuzewerk: casusteksten 238/238; blurb 0/10, tagline 0/10, intro 0/20, say 0/30, verdicts 0/30.
- Ommeland-extra's: dorpsteksten 20/90, wereldeindes 6/51, quiz 0/13.
- Reishandelingen 0/40 teksten; machinist 0/40; krantenregels 0/37; kennissen 0/20; rival 2/50; PvP-arena 0/27; reputatiereacties 4/24.
- Kiekdoar 33 koppen (11 soorten) -> 5 regels; landingsuitdagingen 0/6; romantiekmomenten 1/18; postgame-intro's 5/12, Jelle-regels 36/37.
- Verkeersovertredingen 1/3; richtingaanwijzers 0/2; onboarding-ids 4/6.

#### 3. Grootste verliezen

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

#### 4. Herstelpakketten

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


## Bijlage: Overig 3

### world_3: modules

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

#### Tellingen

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

#### Grootste verliezen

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

#### Herstelpakketten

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


## Bijlage: Loopbaan, bedrijf, carbid

### Verliesanalyse deel career_business (36 modules)

Statisch nagegaan in de code; niets gebouwd of gestart. Paden onder godot/src tenzij anders vermeld.

#### 1. Per module

module | oordeel | godot-tegenhanger | wat ontbreekt
---|---|---|---
business.css | NVT | Gde.Game/Business/SheetScreen.cs | alleen web-opmaak (let op: de tegels met plaatjes zijn tekstregels geworden)
business.js | VEREENVOUDIGD | Gde.Simulation/Business/PremisesSystem.cs, DailyIncomeSystem.cs, data-src/business/premises.json, BusinessPages.cs (aangesloten) | 17/17 winkeltypen, prijzen, tarieven en 7 omzetfactoren aanwezig. Ontbreekt: tevredenheidsfactor, dag-events (dicht, omzetfactor, kosten, notitie), terugval op startwaarde bij dicht, voorspelling (forecast), uitverkocht-uur en plaatsnaam in de dagreden, moeilijkheidsfactor op de prijs. Frietwagen en plekken lopen via SnackWagonSystem (ander deel)
businessexclusion.js | AFWEZIG | geen | hele uitsluitlijst: 9 pandsoorten, 8 voorzieningsoorten, 3 verhaalnamen, missiedoelen (28 m), verhaalplekken (20 m), eigen huis (12 m), monumenten, 8 "Niet te koop"-redenen. PremisesSystem.Buy verkoopt ziekenhuis, politie, brandweer, station, kerk en museum als type "beheer"
businesssatisfaction.js | AFWEZIG | geen | score 0-100 (start 80, stap 0,12, +6%/-15% omzet, dicht -4, feestbonus 0,5-1), 5 redenen met gewichten en 5 tips, trend over 7 dagen, 3 oordeelwoorden, scherm
businesssheet.js | NVT | Gde.Game/Business/Sheet.cs | HTML-bouwstenen (tegel, kaart, terugknop); afstandstekst niet relevant
businessstaff.js | VEREENVOUDIGD | PremisesSystem.cs, data-src/business/staff.json | 20/20 namen, loon, factor, aannemen/ontslaan, max 12, 3 sollicitanten aanwezig. Ontbreekt: rol kassier/medewerker en "bestaande" kracht, zichtbare klanten (max 6 per winkel, 60 totaal)
busy.js | VEREENVOUDIGD | losse checks (ActivitySystem.IsBusy, JobSystem.ShiftOf) | centrale poort met 14 bezet-redenen; activiteit starten kijkt niet naar dienst, missie, film, heli, trein, respawn; geen "beëindig lopende activiteit" bij overnemende modus
carbid.js | VEREENVOUDIGD | Gde.Simulation/Activities/Rules/CarbidRun.cs, Gde.Game/Activities/Pictures.cs, ActivityProps.cs | kern aanwezig (5 schoten, 11/11 doelen, ballistiek, wind, medailles, dagpremie). Ontbreekt: landingsring (voorspelling), windaanduiding voor de speler (nergens getoond), "te laat"-uitslag, "Te veel water!", wachten tot schemer (19.2 u), omvallende doelen, stroman-model, camera achter het deksel, boer Roelf en Hilje met 19 regels (alleen nog in dialect.json), knal als verhaalmoment
carbidintro.js | AFWEZIG | geen | intro van 11 s: 4 shots, 3 castleden, 3 regels, deksel-vlucht, gouden uur
carbidprops3d.js | AFWEZIG | ActivityProps.cs tekent gekleurde blokken | 9 props: melkbus, deksel, bok, carbidspul, lontstok, gehoorkap, koffietafel, hooibaal, weidehek
carbidrules.js | VOL | CarbidRun.cs, data-src/activities/activities.json | peakFor, gasAt en medailles 45/80/120 gelijk (schaling via ActivityDefinition.MedalFor)
carbidset.js | AFWEZIG | geen | het erf: rij bussen, emmers, 4 hekken, koffietafel, trekker, balen, loods, boerderij, 10 bomen, 4 toeschouwers, botsvormen
cardlines.js | AFWEZIG | geen | 0/16 gesproken reacties op HUD-kaarten; 6/46 partnerzinnen komen elders in tekst/data voor (40 ontbreken)
cardlog.js | VOL | Gde.Game/Ui/Logic/Notices.cs, Ui/Pages.cs | log van 50 (was 40)
cardtime.js | VEREENVOUDIGD | Notices.cs SecondsFor | leesstanden "ruim" (x1,7) en "geen" (kaart blijft tot klik) ontbreken
career_chains.js | VEREENVOUDIGD | StorySystem.cs (Optional), Gde.Game/Story/ErrandPages.cs | ketenstappen zijn los kiesbare "optionele stappen"; geen keuze "Dieper" per loopbaan, geen voortgang per keten, keten komt niet in volgorde in de hoofdlijn terug
career_chains_data.js | VEREENVOUDIGD | tools/story/convert.mjs -> "optional" in data-src/story/act*.json | van 112 rijen alleen de vlag; 10 loopbaan/rubriekgroepen, redenen, streefrangen weg
career_choice.js | AFWEZIG | geen | keuzemomenten, rustige intro-melding, partnerhint met plek en eerste klus, "later", uitgestelde keuzes
career_choice_data.js | AFWEZIG | geen | 0/11 keuzemomenten, 5 ketenduren (min/typ/max)
career_choice_save.js | AFWEZIG | geen | per speler: keuzes, laterBeslissen, ketens, vroeg; geen import van oude waarden gevonden
career_choice_ui.js | AFWEZIG | geen | keuzekaart met 2 opties, titels per intro/rang/hoofdstuk, toetsen 1/2
career_early.js | AFWEZIG | geen | 2 aanbiedingen (boer, voetbal) vanaf M03, 8 partnerberichten, loon 75% tot de akte opent
career_hub.js | VEREENVOUDIGD | Gde.Game/Menu/WorkPages.cs (tab werk) | wel 19 vakken en bijbanen; geen 6 loopbaanrijen met volgende stap, Verdiep/Later, bedrijven met omzet per dag, "Bezig" (max 4), "Nu al beginnen"
careerbeats.js | VEREENVOUDIGD | Gde.Simulation/Economy/CareerMomentSystem.cs, Gde.Game/Economy/CareerFilms.cs, data-src/economy/moments.json | 46/76 regels; 12/19 vakken. Ontbreekt: padel, buiten, hengelen, handhaving, kermis, podium, golf, plus de landbouwvraag. Koppelmoment speelt bij elk niveau opnieuw (was alleen het eerste)
careercrewround.js | AFWEZIG | geen | teambonus per wedstrijddag/oogst, oogstwedstrijd (prijzen 60/35/20/10), competitieronde (50/30/15/10), eenmalig boeken
careerdebut.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs, Gde.Game/Story/CareerFilms.cs (aangesloten) | 59/59 regels (27 voetbal + 32 boerderij) en regie geëxporteerd. Film heeft geen plaats: speelt waar de speler staat, niet bij het clubpark of perceel; clubtenue per club niet. Boerderijtekst staat ook in eco.career.debut.landbouw (kan dubbel spelen)
careerdebut_football.js | VEREENVOUDIGD | verhaalstap V1 (data-src/story/act2.json, scènes V1.1-V1.3) | 27/27 regels aanwezig; de eigen trigger (carrière start bij De Hoekers, vóór de eerste training) en de terugblik voor een gast zijn er niet
careerdebutrun.js | VEREENVOUDIGD | Gde.Game/Story/CareerFilms.cs | geen wachten op rust (2,5 s, blokkadelijst), geen vlag in de save: "al gezien" is alleen een HashSet in het geheugen, geen 3 pogingen
careermodel.js | VEREENVOUDIGD | WorkPages.cs | niveau, titel en xp/drempel aanwezig; geen voortgangsbalk, volgende beloning (+% loon), knop Doorgaan/Nu starten, telling begonnen vakken
careertimeline.js | AFWEZIG | geen | tijdlijn van 19 stops met 4 staten, tourvolgorde uit het verhaal
careertour.js | AFWEZIG | geen | 19 vakken met wie goed is/samen/waarom (19 zinnen), 3 prestaties tour-5/10/alles (0/3 in achievements.json)
carillon.js | VEREENVOUDIGD | ActivitiesView*.cs, Pictures.Carillon, Audio/Pure/AudioCues.cs | alle klokken klinken als "church_bell_0" (geen 8 toonhoogtes); foute of gemiste klok stil; oplichtende volgende klok en notennamen C-C' weg; beiaardierpraat niet gezien
carillonrules.js | VOL | Rules/CarillonRun.cs | 3/3 deuntjes, vensters, punten, combo, medailles en telt-grens gelijk (toonhoogte zie carillon.js)
carjackvictim.js | VEREENVOUDIGD | Gde.Game/Street/StreetView.cs, text/street.nl.json | alleen zwaaien en weglopen, 3/14 zinnen. Ontbreekt: achtervolgen, op het raam kloppen, politie bellen (melding!), agent aanwijzen, auto terughalen, instap-/uittrekplan (personages/voertuigen: ander deel)
churchplan.js | VOL ? | tools/Gde.Baker/hero_export.mjs (via landmarkkit.js bij het bakken) | alleen voor modellen die de export meeneemt; door gebouwenagent na te gaan
personagedossier.js | AFWEZIG | Story/JournalPages.cs heeft alleen "nu" en "eerder" | dossier per personage: kop, portret, bio, citaat, feiten, "Samen in" per akte, Meer, onbekend-kaart, Nieuws & meldingen

#### 2. Tellingen
Modules: VOL 4 (waarvan 1 met ?), VEREENVOUDIGD 15, AFWEZIG 15, NVT 2 = 36.

Data (port / JS): winkeltypen 17/17; personeelsnamen 20/20; uitsluitregels 0 van 9 pandsoorten + 8 voorzieningen + 3 namen; tevredenheidsredenen 0/5; bezet-redenen geen centrale lijst (14 in JS); carbiddoelen 11/11; carbidregels van de boeren 0/19 gesproken (18/19 staan in dialect.json); carbid-intro 0/4 shots, 0/3 regels; erfprops 0/9; deuntjes 3/3; klokgeluiden 1/8; keuzemomenten 0/11; vroeg-aanbiedingen 0/2; ketenrijen 112 -> alleen vlag "optional"; loopbaanmoment-regels 46/76 (12/19 vakken); debutfilmregels 59/59; invalbeurt 27/27; tour-fit 0/19; tourprestaties 0/3; HUD-reacties 0/16; partnerzinnen 6/46; slachtofferzinnen 3/14.

#### 3. Grootste verliezen
1. Uitsluitlijst Bezit weg: ziekenhuis, politie, brandweer, stations, monumenten, missie- en verhaalpanden en eigen huis zijn koopbaar (spelbreker).
2. Loopbaankeuzes weg: 11 momenten, keuzekaart, partnerhint, later-lijst, opslag per speler (4 modules).
3. Carbidschieten kaal: geen erf, boeren, 19 regels, intro (4 shots), 9 props; blokken op een 2D-bord.
4. Carbid-spelbaarheid: geen landingsring, geen windaanduiding, geen "te laat"/"te veel water", geen schemer.
5. Klanttevredenheid (score, 5 redenen, omzet -15%/+6%) en zichtbare klanten weg.
6. Loopbaanoverzicht: hub, tijdlijn, tour (19 fit-teksten, 3 prestaties) en "Nu al beginnen" met 75% loon weg of teruggebracht tot een tekstlijst.
7. Gesproken partnerreacties: 16/16 HUD-reacties en 40/46 partnerzinnen weg.
8. Personagedossiers afwezig.
9. Autodiefstal: 11/14 zinnen en 5+ gedragsfasen weg, inclusief aangifte bij de politie.
10. Loopbaanmomenten 30/76 regels weg (7 vakken); carillon heeft 1 van 8 klokklanken.

Ook: samen-loopbaanbonus en oogst/competitieprijzen (careercrewround) afwezig.

#### 4. Herstelpakketten
1. Bezit-regels (M): businessexclusion.js, businesssatisfaction.js, businessstaff.js (klanten) -> Gde.Simulation/Business (nieuw NotForSale.cs, Satisfaction.cs; PremisesSystem.cs), Gde.Game/Business, text/business*.nl.json.
2. Carbid compleet (L): carbid.js, carbidintro.js, carbidset.js, carbidprops3d.js, funlines.js -> Gde.Game/Activities (nieuw CarbidField.cs; Pictures.cs), CarbidRun.cs, data-src/cutscenes. Props afstemmen met gebouwen/propagent.
3. Loopbaankeuzes en overzicht (L): career_choice*.js, career_early.js, career_chains*.js, career_hub.js, careermodel.js, careertimeline.js, careertour.js -> Gde.Simulation/Economy (nieuw CareerChoiceSystem.cs), Gde.Game/Menu/WorkPages.cs, data-src/economy.
4. Loopbaanmomenten en debuut (S): careerbeats.js, careerdebut*.js -> CareerMomentSystem.cs, moments.json, text/eco.nl.json, Story/CareerFilms.cs, cutscenes/export.mjs (plaats, gezien-vlag in save).
5. Stem en straat (M): cardlines.js, carjackvictim.js -> Gde.Game/Street/StreetView.cs, nieuwe CardVoice.cs, Pedestrians/politie, text/street.nl.json.
6. Personagedossiers (M): personagedossier.js (+ characterdossiers.js) -> Gde.Game/Story (nieuw CharacterPages.cs), data-src/story.
7. Klein (S): carillon-toonhoogtes (AudioCues.cs), leesstanden (Notices.cs, SettingsPage.cs), bezet-poort (ActivitySystem.cs).
8. Gezelschapsbonus en wedstrijdprijzen (M): careercrewround.js -> samen met het multiplayerdeel oppakken.


## Bijlage: Databestanden en bouwstappen

### Verliesanalyse DEEL=data

#### Per bestand of bouwstap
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

#### Tellingen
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

#### Grootste verliezen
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

#### Herstelpakketten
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


## Bijlage: voertuigen, gebouwen, personages (niet beoordeeld; diep onderzocht door andere agents)

aanhanger.js | niet beoordeeld | andere agent | Karren achter auto's en busjes en ladders op klusbusjes (#1887). Puur: welke voertuigen in het verkeer iets me
aanhanger3d.js | niet beoordeeld | andere agent | Het beeld van de karren en de ladders (aanhanger.js). De kar hangt in userData.busRear, zoals de oplegger en d
aanhangerkoppel.js | niet beoordeeld | andere agent | Een aanhanger achter een trekker of quad in de vrije wereld (#1628, B15): de minimale, veilige invulling. Pure
aanhangerlive.js | niet beoordeeld | andere agent | De aanhanger in het spel (#1628, B15; regels in aanhangerkoppel.js): X op een trekker of quad buiten het boere
actoranim.js | niet beoordeeld | andere agent | Animatielaag voor cutscene-acteurs (#136): iedereen in een scène staat niet meer stil. Pure logica, zonder thr
actorlife.js | niet beoordeeld | andere agent | Levendigheid voor mensen (epic 'Personages die leven', 23-11): procedurele IK, kijkrichting, lipsync en overga
aircraftdamage.js | niet beoordeeld | andere agent | Schademodel voor luchtvaartuigen (29-11): zones met een eigen gezondheid, de gevolgen voor het vliegen, wat er
aircraftfx3d.js | niet beoordeeld | andere agent | Zichtbare schade aan een vliegtuig (29-11), de THREE-kant van aircraftdamage.js: doorgebogen vleugeltippen, af
aircrafthud.js | niet beoordeeld | andere agent | Schade-indicator voor helikopter en vliegtuig (29-11): een klein silhouet met per zone groen, geel of rood, en
aircraftlightctl.js | niet beoordeeld | andere agent | Aircraft lights (29-11): the L key and the small lamp on the HUD. In a plane or helicopter L flips the landing
aircraftlights.js | niet beoordeeld | andere agent | Aircraft lights (29-11): the pure logic. A plane or helicopter has its own light set and nothing like a car's 
aircraftlights3d.js | niet beoordeeld | andere agent | Aircraft lights (29-11), the THREE side of aircraftlights.js: glow sprites (additive, no PointLights or SpotLi
airfield.js | niet beoordeeld | andere agent | Een vliegveld dat eruitziet als een vliegveld (#1635, #1693): baanlampen, drempel- en eindlichten, de PAPI naa
airfield3d.js | niet beoordeeld | andere agent | Het vliegveld in beeld (#1635, #1693): baanlampen, drempel- en eindlichten, de middellijn, de PAPI, de windzak
airguide.js | niet beoordeeld | andere agent | Navigatie in de lucht: in een vliegtuig, helikopter of als duif loopt de route niet langs de wegen maar als ee
airguidecard.js | niet beoordeeld | andere agent | De routekaart in de lucht (vliegtuig, helikopter, duif, luchtballon; #1038, eigenaar 22-11): één kaart met reg
airprofile.js | niet beoordeeld | andere agent | Het hoogteprofiel van de luchtroute (#1038, eigenaar 21-11: "Het path voor de heli moet wel boven de gebouwen 
airring.js | niet beoordeeld | andere agent | De ringen langs de luchtroute (waymarkers3d.js) staan VAST in de wereld (eigenaar 29-11: "rare ringen die ook 
animmachine.js | niet beoordeeld | andere agent | De animatietabel van animstate.js als gewone toestandsmachine (#1605 punt 33, audit toestandsmachines 13-12, A
animovergangen.js | niet beoordeeld | andere agent | Overgangsbogen en tijdsduurtabel van de animatiebibliotheek (#1310, bouwt voort op animstate.js en animmachine
animstate.js | niet beoordeeld | andere agent | Eén animatie-state-machine voor elke mens (ADR 0051): speler, voorbijgangers, cutscene-acteurs en medespelers 
atc.js | niet beoordeeld | andere agent | Air traffic control while flying (29-11): the glue between the world and the planner (atcflow.js, lines in atc
atccontext.js | niet beoordeeld | andere agent | The context of one tick for atcflow.observe() (29-11): what the player's craft does, read from the world. Pure
atcdata.js | niet beoordeeld | andere agent | Air traffic control lines (29-11): what the towers say while the player flies. Pure data, no DOM, no audio. Th
atcflow.js | niet beoordeeld | andere agent | The planner of the air traffic control (29-11): from what the flight does to the next tower line. Pure, no DOM
autointerieur.js | niet beoordeeld | andere agent | Het stuur van een auto dat meedraait met de stuurinvoer (#442), van buiten gezien door de ruiten. De cabine (c
autoslot.js | niet beoordeeld | andere agent | A parked car is locked, and may have an alarm (golf4-g1, audit voertuigen B9). Before, every car along the ker
balloonflight.js | niet beoordeeld | andere agent | Het vliegmodel van een heteluchtballon (#1377, L3a). Puur: geen THREE, geen wereld, geen DOM. Een ballon stuur
balloonride.js | niet beoordeeld | andere agent | De ballon in het spel (#1377, L3b): de wereldkant van vehicle_balloon.js. Zonder THREE en zonder DOM, zodat sc
balloonride3d.js | niet beoordeeld | andere agent | De THREE- en DOM-kant van de ballonrit (#1377, L3b): de twee inzittenden in de mand en de HUD-regel. De regels
bikefeel.js | niet beoordeeld | andere agent | Het fietsgevoel van de speler (G49, besluit eigenaar 11-12): licht en wendbaar. Je trapt snel op snelheid, stu
bikerider.js | niet beoordeeld | andere agent | Een fietser van de fiets slaan (#944): de regel tussen combat.js (de melee-treffer) en pedestrians.js (de echt
bikespeaker.js | niet beoordeeld | andere agent | Fietsers met een Bluetooth-speakertje (#401): af en toe draait een NPC-fietser een nummer uit de eigen bibliot
boatahead.js | niet beoordeeld | andere agent | The bridges a boat meets on its heading (#180): the live source of the boat layer in missionmap.js. Pure: the 
boatcareer.js | niet beoordeeld | andere agent | Water (#1376, bijbel 28-11 deel 2 hoofdstuk 4): de loopbaan van de rondvaart en de binnenvaart bij Noorderspoo
boatdeck.js | niet beoordeeld | andere agent | Waar Tammo en Tessa op een boot staan of zitten in een scène (missionstory.js boatStage, cutscenes_akte1.js qu
boattypes.js | niet beoordeeld | andere agent | Boat types on Grunn's canals: driving specs (v.model, name stays 'boat' so every isBoat code path keeps workin
boatwake3d.js | niet beoordeeld | andere agent | Boat wakes: foam laid down in the world behind the stern (so it stays where the boat was, not glued to the hul
boatwakemask.js | niet beoordeeld | andere agent | Wake foam stays out of the hull (#boot-water 29-11): the foam sheets lie a hand above the water, which is high
buildingcap.js | niet beoordeeld | andere agent | Height limits per building type (issue #179). Some sources give a building a height its footprint and kind do 
buildingdetail.js | niet beoordeeld | andere agent | Building detail package (v077-x, "meer polygonen" for houses and shops): what sits on top of the facade detail
buildingfade.js | niet beoordeeld | andere agent | De dither-overgang tussen een detailgebouw en zijn kopie in de verre laag (23-11, centraal LOD-systeem). Puur:
buildingheights.js | niet beoordeeld | andere agent | Building heights and roof shapes (docs/PROVINCIE-PLAN.md 0.1): the fallback chain from measured to guessed, an
buildinghit.js | niet beoordeeld | andere agent | Ligt een punt in een gebouwvoetafdruk? Zuiver (alleen util.js): de router (routing.js) en de 3D-routelijn (pat
buildingprofile.js | niet beoordeeld | andere agent | Het gebouwprofiel (#1504, docs/GEBOUWEN-REALISME.md): per pand wat de generator moet tekenen, afgeleid uit de 
buildingtype.js | niet beoordeeld | andere agent | Het soort en de stijl van een pand uit de BAG (#1504, ADR 0070). Puur: geen DOM, geen three.js. De wereldbouw 
busbestuur.js | niet beoordeeld | andere agent | Bediening van een lijnbus (#444, #396): deuren open en dicht (toets O), kneel (toets K), de halteknop van een 
busbestuurhud.js | niet beoordeeld | andere agent | De bediening van de bus in het spel (#444): O deuren, K knielt, de halteknop-lamp en de prognose voor de volge
busboard.js | niet beoordeeld | andere agent | Lijnnummer en volgende bestemming op de bus (#160): de pure kant. Het bestemmingsbord (tekst en kleur per lijn
busboard3d.js | niet beoordeeld | andere agent | Lijnnummer en volgende bestemming op de bus (#160), de wereldkant: een LED-bestemmingsbord op de voorkant en z
busbron.js | niet beoordeeld | andere agent | De bron van de bussen, in woorden (#922, live bussen als USP): zijn de bussen op de kaart echt (Live), of rijd
buscoop.js | niet beoordeeld | andere agent | Samen een bus rijden (#444, coöp): rollen, wie er deelneemt aan de dienst, kaartjes valideren en de beloning p
busdienstplan.js | niet beoordeeld | andere agent | De dienstplanner van de buschauffeur (#1631, G14): bij de halte staat per dienst wat je kunt verwachten, zodat
bushalte.js | niet beoordeeld | andere agent | Bushaltes in de wereld en een busdienst starten bij elke halte (#985, eigenaarsfeedback 20-11). De regels staa
businterieur.js | niet beoordeeld | andere agent | De passagiersruimte van een stadsbus (#444, #442, #847): rijen dubbele stoelen met een gangpad, haltestangen, 
businterieur3d.js | niet beoordeeld | andere agent | De passagiersruimte van de bus in beeld (#444, #442, #833, #847): stoelen, haltestangen, handrail en reizigers
buslive.js | niet beoordeeld | andere agent | Live bussen (#395, #922), de bedrading: de stand van de echte bussen bijhouden, de uitzetter uit Instellingen 
busmap.js | niet beoordeeld | andere agent | De live bussen op de kaart (#922): de echte busposities zijn de USP, dus ze staan met hun dienst en lijn op de
busmelding.js | niet beoordeeld | andere agent | De rustige HUD-melding bij de eerste live bus (#922): "Live bus: lijn 3 rijdt hier nu echt, richting ...". Eén
busride.js | niet beoordeeld | andere agent | Een lijnrit als toestandsmachine (#15): de bus volgt een busroutes.js-lijn langs de haltes volgens de dienstre
busroutes.js | niet beoordeeld | andere agent | Buslijnen als routemodel (#80): een lijn is een gekettinkte polylijn met haltes op boogafstand, en een rit (ru
busservice.js | niet beoordeeld | andere agent | Bus-sim bovenop busroutes.js (#15): dienstregeling, punctualiteit, in- en uitstappen en de score van een rit. 
busstatus.js | niet beoordeeld | andere agent | De HUD-stand van de bus-bijbaan, stadsbus lijn 3 (#985): puur, geen DOM en geen THREE (scripts/bushud_test.mjs
busstop.js | niet beoordeeld | andere agent | Halteren van een lijnbus in het verkeer (wens eigenaar 23-11): afremmen, aan de stoeprand bij de halte stoppen
busvoorval.js | niet beoordeeld | andere agent | Voorvallen in de bus (#1631, mensen in het OV): af en toe gebeurt er bij een halte iets kleins in de bus, zoda
carinterior.js | niet beoordeeld | andere agent | Low-poly car interior for the first-person camera (#833) and the "Binnenin" film camera (V): dashboard, steeri
carinteriorlayout.js | niet beoordeeld | andere agent | Layout of the car interior (dashboard, wheel, seats) in vehicle-local metres: +x forward, +z right, y up from 
carrieresfeer.js | niet beoordeeld | andere agent | Sfeer per loopbaan (#492): elk vak krijgt een eigen kleurvlak, motief en icoon in de loopbaan-UI, zodat een bo
driverrule.js | niet beoordeeld | andere agent | Wie zit er achter het stuur van een rijdend NPC-voertuig, en tot welke afstand tekent de scene hem (bug "quad 
facadecolour.js | niet beoordeeld | andere agent | Echte gevelkleur van herkenbare gebouwen (game/data/gevelkleuren_landmarks.json, gebouwd door scripts/world/ge
facadefront.js | niet beoordeeld | andere agent | Which facade of a building faces the street (AI-tells 23-11, docs/AI-TELLS-BEELD-23-11.md): the front door and
facadesnap.js | niet beoordeeld | andere agent | Decor tegen een gevel (29-11, "Pand & Poen staat midden in de straat"): een gestaged decorstuk met een rug (ee
garageguide.js | niet beoordeeld | andere agent | Waar de pijl en de route heen wijzen bij 'rij een garage in' (#1342): naar de deur, aan de straatkant, en pas 
garageknown.js | niet beoordeeld | andere agent | Ontdekte voertuigen (eigenaarsbesluit 22-11): de garage toont een voertuig pas als je het kent. Ontdekt is een
garagepics.js | niet beoordeeld | andere agent | The pure side of the garage's vehicle pictures (#196, #170): which preview spec a garage entry (ownedvehicles.
garageplan.js | niet beoordeeld | andere agent | Parkeergarages (#418): de pure plattegrond. Geen THREE, geen DOM, geen wereld: alleen getallen, zodat de indel
garages.js | niet beoordeeld | andere agent | 
garagetoestand.js | niet beoordeeld | andere agent | De toestand van een eigen voertuig als statuschips (designsysteem, #980): schade en banden, elk met een pictog
garageui.js | niet beoordeeld | andere agent | Garage section of the pause menu (and the styles of the phone's "Voertuigen" app): every vehicle as a card wit
gearbox.js | niet beoordeeld | andere agent | Gearbox for player-driven vehicles: cars, vans, trucks, the bus, the tractor, motorbikes and the geared classi
gebouwregister.js | niet beoordeeld | andere agent | Het gebouwregister (ADR 0090, issue "Eén gebouwregister"): één plek die voor elk gebouw beslist welk model, we
gevelextras.js | niet beoordeeld | andere agent | Gevel- en dakdetails per bouwjaar en soort (#1353, de BAG-velden van #1504): de dakgoot met regenpijp en de er
hairshells.js | niet beoordeeld | andere agent | Kapsels die het pack niet als hoofd heeft (#1611 B2): krullen, volle krullen, bob, pony, opgekamd, kort en pit
heli3d.js | niet beoordeeld | andere agent | 3D side of the own helicopter (heliflight.js): the Wieken Wubbo body, its spinning rotors, the helipads (home 
heliauto.js | niet beoordeeld | andere agent | Autorotatie-licht voor de heli (golf 4, g4): bij een motorstoring valt de Wieken Wubbo niet meer als een steen
heliaxis.js | niet beoordeeld | andere agent | De analoge heli-stick (#1616, vergelijk-vliegen 15). De heli kende alleen toetsen: de linkerstick van de contr
helicam.js | niet beoordeeld | andere agent | Vliegcamera van de heli-missie (#166), pure: achter de heli, iets boven, en een beetje vooruitkijkend in de ri
helictl.js | niet beoordeeld | andere agent | Heli-besturing (#166), pure: toetsen zijn aan/uit, dus een tik gaf meteen vol gas. Hier loopt elke as op en af
heliflight.js | niet beoordeeld | andere agent | The own helicopter (the Wieken Wubbo from Rotor Roelf on Eelde, shops.js): a Vehicle with v.isHeli, flown with
heligrade.js | niet beoordeeld | andere agent | Heli-missie (#166), pure HUD-logica: de ringteller en de landingshulp. Zonder THREE en DOM; helirun.js zet de 
heliplan.js | niet beoordeeld | andere agent | The flight plan of a heli run (helirun.js) as plain data and math, so a Node test (scripts/heli_sim.mjs) can f
heliringrules.js | niet beoordeeld | andere agent | Samen spelen (#1586, #443): de heli-ringtocht tegen elkaar. Pure logica, zonder three.js en zonder DOM (script
heliringwedstrijd.js | niet beoordeeld | andere agent | De heli-ringtocht tegen elkaar (#1586, #443): een baanwedstrijd (soort 'baan', coopwedstrijdbaan.js) boven Sta
helispawn.js | niet beoordeeld | andere agent | Vrije-ruimte-check voor de heli van de heli-missie (#166). Puur. De missie zet zijn heli op een helidek of -pl
heliwerk.js | niet beoordeeld | andere agent | Werk in de lucht (golf 4, g4): de vijf opdrachten van de loopbaan Lucht (ambulancevlucht, rondvlucht, luchtfot
home3d.js | niet beoordeeld | andere agent | 
homeplanfolk3d.js | niet beoordeeld | andere agent | De bewoners van een thuisplan in beeld (#1162, #1185; de regels zijn homeplanfolk.js): een figuur per bewoner 
interieur3d.js | niet beoordeeld | andere agent | Draws the ground floors of interieurplan.js (Forum, Martinikerk, Der Aa-kerk, Korenbeurs) as one vertex-colour
interieurplan.js | niet beoordeeld | andere agent | Walkable ground floors of the Forum, the Martinikerk, the Der Aa-kerk, the Korenbeurs, the station hall, the S
interior_counter_goal.js | niet beoordeeld | andere agent | Waypoint naar de balie (wens eigenaar 29-11: "Misschien moet het waypoint van al die dingen bij de balie zijn 
interior_door_cue.js | niet beoordeeld | andere agent | De deur laat zien dat je naar binnen kunt (wens eigenaar 29-11: "de deur mag wel iets meer laten zien dat je n
interior_door_cue3d.js | niet beoordeeld | andere agent | De tekening van de deur-cue (interior_door_cue.js): een zacht pulserend deurkader, een mat voor de deur, een b
interioraccess.js | niet beoordeeld | andere agent | Wie mag er altijd in, wat de klok ook zegt (#1150, openingstijden van interioropening.js). Een dichte deur is 
interioractivity.js | niet beoordeeld | andere agent | What the people in an interior DO (epic Interieurs, #1150, round 3): a small, cheap state machine per person w
interioraudit.js | niet beoordeeld | andere agent | The walkability audit of an interior layout (#1150, owner 19-12: "geen blokkades voor deuren of ramen en wel d
interiorbuild3d.js | niet beoordeeld | andere agent | Draws one interior (epic Interieurs, #1150): the shell of the hall (floor, ceiling, walls with the doorway and
interiorbuy.js | niet beoordeeld | andere agent | What you can buy at the counter of an interior that has no menu of its own (epic Interieurs, #1150): one small
interiorcam.js | niet beoordeeld | andere agent | De volgcamera in een binnenruimte (#1517): een kortere arm en meubels in de camerastraal. Puur en node-veilig 
interiorcensus.js | niet beoordeeld | andere agent | Tellers van de interieurs (docs/INTERIEUR-PERFORMANCE.md, eis 9): per levend interieur de knopen, meshes, draw
interiorcrowd.js | niet beoordeeld | andere agent | How busy an interior is and what the people there do at what time of day (epic Interieurs, #1150, round 4). Pu
interiorcustomers.js | niet beoordeeld | andere agent | Customers of an own business (epic Bezit #1102 x epic Interieurs #1150): the hook `customers(b)` says how many
interiorcut3d.js | niet beoordeeld | andere agent | De snede van de binnenruimte-isolatie in three (de pure kern: interiorcutshader.js). applyInteriorCut(mat) laa
interiorcutshader.js | niet beoordeeld | andere agent | De snede van de binnenruimte-isolatie, puur (geen THREE): welke vertex- en fragmentcode een wereldmateriaal er
interiordoor.js | niet beoordeeld | andere agent | De deur van een betreedbaar pand op scharnieren (epic Gebouwen en interieurs, #1554): geen lineaire teleport v
interiordressing.js | niet beoordeeld | andere agent | The set dressing of an interior (#1150, owner 19-12: "levendig en low-poly maar wel gedetailleerd"): the small
interiorfill.js | niet beoordeeld | andere agent | Big halls get furniture and figurants that fit their function (epic Interieurs, #1150, r8 22-11). A recipe (in
interiorflat.js | niet beoordeeld | andere agent | Flats in de wereld (#1556, opdracht 19-12): de verdiepingen van een appartementencomplex. Een complex van drie
interiorfloors.js | niet beoordeeld | andere agent | Floors of an interior (epic Interieurs, #1150, wish 28-11 "meerdere verdiepingen beter uitwerken"): the pure b
interiorframe.js | niet beoordeeld | andere agent | The frame of an enterable interior (epic Interieurs, #1150): where the hall of a building lies behind its fron
interiorgeom.js | niet beoordeeld | andere agent | Shared geometry of the interior layout: faces, footprints, facade windows and the two role sets. Split off int
interiorglass.js | niet beoordeeld | andere agent | Window glass with interior mapping: every pane shows a fake room (ray/box intersection in pane-local metres) b
interiorisolation.js | niet beoordeeld | andere agent | Binnenruimte-isolatie in het spel (eigenaar 22-11: "ik zie nog dingen uit de wereld door de interieurs heenkom
interiorkinds.js | niet beoordeeld | andere agent | The interior kinds (epic Interieurs, #1150) as data: what a building type becomes inside, how big the hall mus
interiorlayout.js | niet beoordeeld | andere agent | The layout generator of the interiors (epic Interieurs, #1150): hall rectangle + kind + seed in, a layout out:
interiorload.js | niet beoordeeld | andere agent | Wanneer een interieur gebouwd wordt (#1550): niet meer alleen binnen 24 m, maar binnen 24 m EN met zicht op ee
interiorlook.js | niet beoordeeld | andere agent | The look of the rooms behind the windows, as plain numbers (epic Interieurs, #1150). A player who looks throug
interiormap.js | niet beoordeeld | andere agent | The map layer "Betreedbaar" (epic Interieurs, #1150, round 2): the places you can walk into, as a small door b
interiorminimum.js | niet beoordeeld | andere agent | Het interieurminimum per zaak (#1694, #1554): wat er in elke soort en variant minstens moet staan voor het die
interiornpc.js | niet beoordeeld | andere agent | The people in an interior (epic Interieurs, #1150): the look of each role as plain data (what buildPersonMesh 
interioropening.js | niet beoordeeld | andere agent | Openingstijden van de panden die je kunt betreden (opdracht eigenaar 19-12, "winkels, horeca, publiek: opening
interiorplaces.js | niet beoordeeld | andere agent | Named places that can be entered (epic Interieurs, #1150; wish of the owner 28-11: "Ook alle kerken en belangr
interiorplanner.js | niet beoordeeld | andere agent | Which interiors live right now (epic Interieurs, #1150): the rule of the stream planner for interiors, as a pu
interiorportals.js | niet beoordeeld | andere agent | The portals of a live interior (#1460, ADR 0081; docs/RENDER-STREAMING.md laag 2, docs/INTERIEUR-PERFORMANCE.m
interiorprofile.js | niet beoordeeld | andere agent | Het gebouwprofiel zoals de interieurs het nodig hebben (opdracht eigenaar 19-12, "interieurs overal waar die p
interiorprops3d.js | niet beoordeeld | andere agent | Meubels en huisraad uit het interieurregister (propregister.js INTERIEUR_REGISTER; de data maakt scripts/akte1
interiorprops_data.js | niet beoordeeld | andere agent | GEGENEREERD door scripts/akte1/meubels_converteer.mjs uit de CC0-packs van Quaternius (zie docs/MEUBEL-LICENTI
interiorroomfill.js | niet beoordeeld | andere agent | De kamers van interiorrooms.js in een plan zetten: de tussenmuren met hun deuropeningen, en per kamer de meube
interiorrooms.js | niet beoordeeld | andere agent | De kamerindeling van een interieur (opdracht eigenaar 19-12, "interieurs overal waar die passen"; epic #1150, 
interiorrules.js | niet beoordeeld | andere agent | From a building to its interior plan (epic Interieurs, #1150): is it enterable, what kind, how big is the hall
interiors.js | niet beoordeeld | andere agent | Enterable interiors in the world itself (epic Interieurs, #1150, docs/INTERIEURS-21-11.md, ADR 0044). A buildi
interiorseats.js | niet beoordeeld | andere agent | De zitplekken in de interieurs (#1400): dezelfde ankers als waar de mensen van het pand op zitten (interioract
interiorsight.js | niet beoordeeld | andere agent | Looking into an interior from outside (epic Interieurs, #1150, round 4). The windows of the facade are cut ope
interiorspots.js | niet beoordeeld | andere agent | Which place lies in which building (epic Interieurs, #1150): the facilities of the world (FAC.all rows: cafés,
interiortexts.js | niet beoordeeld | andere agent | All player-facing text of the interiors (epic Interieurs, #1150): prompts at the spots of use, what the people
interiorupper.js | niet beoordeeld | andere agent | The second floor of an interior (epic Interieurs, #1150, round 2): a straight stair along a side wall of the h
interiorvolume.js | niet beoordeeld | andere agent | Binnenruimte-isolatie, de pure kern (eigenaar 22-11: "ik zie nog dingen uit de wereld door de interieurs heenk
interiorwalk.js | niet beoordeeld | andere agent | Walking in an interior (epic Interieurs, #1150): the collision of the hall, its walls, its furniture and the d
interiorwander.js | niet beoordeeld | andere agent | People who walk around in an interior (epic Interieurs, #1150, round 2): customers browse the shop floor, gues
kartbaan.js | niet beoordeeld | andere agent | 
kartbaandata.js | niet beoordeeld | andere agent | The real kart track of Ulrum (issue #176): OpenStreetMap way 474012393 ("Kartbaan Ulrum", highway=raceway, spo
kartbaanspoor.js | niet beoordeeld | andere agent | The track of Karten in Ulrum in the game's own frame (pure, no THREE): kartbaan.js draws and drives on it, and
kartline.js | niet beoordeeld | andere agent | The ideal line of a kart track for the map (#180). Pure: a closed loop of points in, the same number of points
kartrace.js | niet beoordeeld | andere agent | Karten in Ulrum: the track, the light kart and the drivers. Pure maths, no DOM and no THREE: kartbaan.js draws
kartstatus.js | niet beoordeeld | andere agent | De HUD-stand van de kartbaan (#985): puur, geen DOM en geen THREE (scripts/karthud_test.mjs). Maakt uit de sta
laadarm.js | niet beoordeeld | andere agent | De laadarm van de laadmachine: hoe hoog de arm staat en hoe de bak gekanteld is. Puur, zonder three.js. Z heft
laadarm3d.js | niet beoordeeld | andere agent | De beweegbare delen van de laadmachine: de arm draait om zijn scharnier op het achterframe, de bak om het eind
landmarkkit.js | niet beoordeeld | andere agent | Landmark kits (docs/PROVINCIE-PLAN.md 3b, LK1): a recognisable building for a place from its OSM data. Data in
landmarklayer3d.js | niet beoordeeld | andere agent | Draws landmark-kit buildings (landmarkkit.js) for a list of placed parameter sets: full detail within R0 of th
landmarkmaterials.js | niet beoordeeld | andere agent | The six shared materials of the landmark models (plain, brick, glass, metal, tile, lit glass): a leaf, so padd
landmarkmodels.js | niet beoordeeld | andere agent | Real (non-procedural) 3D models for specific named landmark buildings, generated externally (Claude Design) fr
landmarks/academiegebouw.js | niet beoordeeld | andere agent | Academiegebouw (University of Groningen, 1909), on the BAG outline of pand 0014100010960215 (docs/MODELGATEN-1
landmarks/deraachurch.js | niet beoordeeld | andere agent | Der Aa-kerk: a Gothic hall church with a big west tower: a square brick tower in stages with a belfry, a clock
landmarks/euroborg.js | niet beoordeeld | andere agent | Euroborg (stadium of the football club): one of its four stands per building footprint (the map has four Eurob
landmarks/forum.js | niet beoordeeld | andere agent | Forum Groningen (Nieuwe Markt, 2019), on its real shape (docs/FORUM-VORM.html, docs/MODELGATEN-19-12.md): the 
landmarks/goudkantoor.js | niet beoordeeld | andere agent | Goudkantoor (Grote Markt, 1635): a Dutch Renaissance house in red brick with sandstone bands, two floors of wi
landmarks/herobuild.js | niet beoordeeld | andere agent | Hero-landmarks: the slice scheduler (docs/LANDMARKS-HERO.md). A model is a generator (herokit.js: it yields be
landmarks/herocity2_care.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, groep zorg: het UMCG-terrein en andere zorggebouwen (zie herocity2_education.js voor de
landmarks/herocity2_commerce.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, vervolg: bedrijfs-, winkel- en kantoorgebouwen en flats uit de lijst "nog niet gebouwd"
landmarks/herocity2_culture.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, groep cultuur en winkels: podia, buurt- en winkelgebouwen, hotels (zie herocity2_educat
landmarks/herocity2_data.js | niet beoordeeld | andere agent | Gegenereerd door scripts/data/hero_stad2_sites.mjs uit de OSM-gebouwlaag en de BAG-hoogte (hmax, h50): niet me
landmarks/herocity2_education.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, groep onderwijs: de universiteit, hogescholen, colleges en scholen van de stad (centrum
landmarks/herocity2_geom.js | niet beoordeeld | andere agent | Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): pure plan geometry for polygons in the local frame of a 
landmarks/herocity2_highrise.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, groep hoogbouw: woontorens, flats en torens van de stad (zie herocity2_education.js voo
landmarks/herocity2_housing.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, groep hoogbouw (vervolg): de overige flats, woontorens en hotels vanaf 28 m (zie heroci
landmarks/herocity2_kit.js | niet beoordeeld | andere agent | Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): one generic builder for the large recognisable buildings
landmarks/herocity2_more.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, vervolg: gebouwen uit de lijst "nog niet gebouwd" van docs/LANDMARKS-HERO-STAD2.md, elk
landmarks/herocity2_points.js | niet beoordeeld | andere agent | Hero-landmarks stad 2: the best-known of the buildings get a discovery point like the other landmarks (cinemat
landmarks/herocity2_presets.js | niet beoordeeld | andere agent | Hero-landmarks stad 2: stijlvoorbeelden per bouwtype en tijdperk (herocity2_kit.js, STYLE_DEFAULTS). Een gebou
landmarks/herocity2_registry.js | niet beoordeeld | andere agent | Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): the registry of the buildings of the city outside the fi
landmarks/herocity2_specs.js | niet beoordeeld | andere agent | Hero-landmarks stad 2: alle gebouwspecs per groep (de voetafdrukken komen uit herocity2_data.js, gegenereerd d
landmarks/herocity2_sport.js | niet beoordeeld | andere agent | Hero-landmarks stad 2, groep sport: zwembaden, ijsbaan, sporthallen (zie herocity2_education.js voor de velden
landmarks/herodedupe.js | niet beoordeeld | andere agent | Nooit twee heromodellen op een plek: de provinciesites (haven, industrie, energie, masten) geven plaats aan ee
landmarks/heroerfgoed_churches.js | niet beoordeeld | andere agent | Erfgoed-hero's, kerken en synagogen (docs/LANDMARKS-HERO-ERFGOED.md). Eén bouwer, per kerk een spec met wat da
landmarks/heroerfgoed_data.js | niet beoordeeld | andere agent | Gegenereerd door scripts/hero_erfgoed_data.mjs (niet met de hand wijzigen): omtrek (lokaal vlak: x langs de la
landmarks/heroerfgoed_farms.js | niet beoordeeld | andere agent | Erfgoed-hero's, monumentale boerderijen (docs/LANDMARKS-HERO-ERFGOED.md): kop-hals-romp op de rechthoeken van 
landmarks/heroerfgoed_index.js | niet beoordeeld | andere agent | Erfgoed-hero's: het register (docs/LANDMARKS-HERO-ERFGOED.md). Per groep een eigen bestand met de bouwers en d
landmarks/heroerfgoed_lib.js | niet beoordeeld | andere agent | Erfgoed-hero's: gedeelde bouwstenen (docs/LANDMARKS-HERO-ERFGOED.md). Elk gebouw is een rij uit heroerfgoed_da
landmarks/heroerfgoed_manors.js | niet beoordeeld | andere agent | Erfgoed-hero's, borgen, kastelen en landhuizen (docs/LANDMARKS-HERO-ERFGOED.md). Volumes op de rechthoeken van
landmarks/heroerfgoed_mills.js | niet beoordeeld | andere agent | Erfgoed-hero's, molens (docs/LANDMARKS-HERO-ERFGOED.md): een achtkant lichaam op de rechthoek van de omtrek, e
landmarks/heroerfgoed_misc.js | niet beoordeeld | andere agent | Erfgoed-hero's, poorten, torens en bijzondere bouwwerken (docs/LANDMARKS-HERO-ERFGOED.md): de poorten van de v
landmarks/heroerfgoed_towers.js | niet beoordeeld | andere agent | Gegenereerd door scripts/hero_erfgoed_towers.mjs: torens (OSM man_made=tower of building:part) binnen de omtre
landmarks/herofootprints.js | niet beoordeeld | andere agent | Hero-landmarks: the footprints the models are placed on, as the map data gives them (the minimum-area rectangl
landmarks/herokit.js | niet beoordeeld | andere agent | Hero-landmarks (docs/LANDMARKS-HERO.md, ADR 0077): the shared building library. One class, HeroBuilder, builds
landmarks/herolayer3d.js | niet beoordeeld | andere agent | Hero-landmarks, the three.js side (docs/LANDMARKS-HERO.md, ADR 0077). One HeroLOD per landmark building: a THR
landmarks/herolod.js | niet beoordeeld | andere agent | Hero-landmarks: the LOD rules (docs/LANDMARKS-HERO.md, ADR 0077). Pure: no three.js, no DOM, so scripts/landma
landmarks/herooutline.js | niet beoordeeld | andere agent | Hero-landmarks on their real outline (docs/MODELGATEN-19-12.md): the tools for a model that follows the BAG ou
landmarks/herooutlines.js | niet beoordeeld | andere agent | Hero-landmarks on their real outline: the BAG outline (OSM ref:bag) of each pand in the local frame of its foo
landmarks/heroprovincie_hal.js | niet beoordeeld | andere agent | Hero-landmarks provincie: the building families on a true outline (docs/LANDMARKS-HERO-PROVINCIE.md): power an
landmarks/heroprovincie_kit.js | niet beoordeeld | andere agent | Hero-landmarks provincie: helpers for the industrial families (docs/LANDMARKS-HERO-PROVINCIE.md). Everything i
landmarks/heroprovincie_layer3d.js | niet beoordeeld | andere agent | Hero-landmarks provincie, the scene side (docs/LANDMARKS-HERO-PROVINCIE.md). The hero models of the province (
landmarks/heroprovincie_looks.js | niet beoordeeld | andere agent | Hero-landmarks provincie: wat het echte gebouw eruit ziet, als gegevens (docs/LANDMARKS-HERO-PROVINCIE.md, "Ma
landmarks/heroprovincie_mast.js | niet beoordeeld | andere agent | Hero-landmarks provincie: transmitter masts and harbour lights (docs/LANDMARKS-HERO-PROVINCIE.md). A mast is a
landmarks/heroprovincie_points.js | niet beoordeeld | andere agent | Hero-landmarks provincie: de ontdekpunten (docs/LANDMARKS-HERO-PROVINCIE.md). Wie in de buurt van een van deze
landmarks/heroprovincie_registry.js | niet beoordeeld | andere agent | Hero-landmarks provincie: the registry (docs/LANDMARKS-HERO-PROVINCIE.md). One entry per model (family + size 
landmarks/heroprovincie_rond.js | niet beoordeeld | andere agent | Hero-landmarks provincie: the round families (docs/LANDMARKS-HERO-PROVINCIE.md): storage tank, silo, chimney s
landmarks/heroprovincie_sites.js | niet beoordeeld | andere agent | Hero-landmarks provincie: de plaatsen en maten van de modellen (gegenereerd door scripts/hero_provincie_sites.
landmarks/heroregistry.js | niet beoordeeld | andere agent | 
landmarks/herostationfootprints.js | niet beoordeeld | andere agent | Stations-hero: de voetafdrukken van de stationsmodellen (docs/STATIONS-HERO.md), gemaakt met scripts/stations_
landmarks/herostations_buildings.js | niet beoordeeld | andere agent | Stations-hero: the station BUILDINGS (docs/STATIONS-HERO.md): the small regional station (streekstation) and t
landmarks/herostations_canopies.js | niet beoordeeld | andere agent | Stations-hero: the station CANOPIES and shelters (docs/STATIONS-HERO.md): the platform roof (perrondak), the p
landmarks/herostations_layer3d.js | niet beoordeeld | andere agent | Stations-hero: the free-standing station objects (docs/STATIONS-HERO.md), the ones that have no building to be
landmarks/herostations_links.js | niet beoordeeld | andere agent | Stations-hero: the ends of the station footbridges and tunnels (docs/STATIONS-HERO.md): the stair-and-lift tow
landmarks/herostations_platform.js | niet beoordeeld | andere agent | Stations-hero: where the platform sets stand on the platform rows of the map (docs/STATIONS-HERO.md). Pure: no
landmarks/herostations_registry.js | niet beoordeeld | andere agent | Stations-hero: the registry of the station models (docs/STATIONS-HERO.md). One model per type, style, size cla
landmarks/herostations_sites.js | niet beoordeeld | andere agent | Stations-hero: de vrijstaande stationsplekken (abri's bij busknooppunten en P+R, kiosken, fietsenstallingen), 
landmarks/herosteden_core.js | niet beoordeeld | andere agent | Hero-steden: the generic ring building (docs/LANDMARKS-HERO-STEDEN.md). One generator for every building of th
landmarks/herosteden_data.js | niet beoordeeld | andere agent | Hero-steden (docs/LANDMARKS-HERO-STEDEN.md): de gekozen gebouwen buiten de stad Groningen met hun echte omtrek
landmarks/herosteden_flats.js | niet beoordeeld | andere agent | Hero-steden, group "flats en torens" (docs/LANDMARKS-HERO-STEDEN.md): a residential tower (toren) and a long s
landmarks/herosteden_footprints.js | niet beoordeeld | andere agent | Hero-steden: the footprint rows in the shape of herofootprints.js (entry id, key, rectangle of the outline), f
landmarks/herosteden_hallen.js | niet beoordeeld | andere agent | Hero-steden, group "hallen en bedrijven" (docs/LANDMARKS-HERO-STEDEN.md): shopping centres, factories and ware
landmarks/herosteden_historisch.js | niet beoordeeld | andere agent | Hero-steden, group "historisch" (docs/LANDMARKS-HERO-STEDEN.md): the canal houses of Appingedam with their han
landmarks/herosteden_kit.js | niet beoordeeld | andere agent | Hero-steden (docs/LANDMARKS-HERO-STEDEN.md): the shared parts for the large buildings outside the city of Gron
landmarks/herosteden_look.js | niet beoordeeld | andere agent | Hero-steden: what the buildings LOOK like, as data (docs/LANDMARKS-HERO-STEDEN.md). Per slug an override of BA
landmarks/herosteden_markers.js | niet beoordeeld | andere agent | Hero-steden: the buildings as map points and discoveries (map.meta.landmarks, like the city's landmarks: map m
landmarks/herosteden_ortho.js | niet beoordeeld | andere agent | Rechthoekige omtrek uit een gewone omtrek, in het vlak van de omhullende rechthoek (x en z langs de assen). Pu
landmarks/herosteden_palet.js | niet beoordeeld | andere agent | Hero-steden: gevelkleuren uit de paletten van Mapillary-beelden (alleen kleurcodes), voor gebouwen zonder hand
landmarks/herosteden_publiek.js | niet beoordeeld | andere agent | Hero-steden, group "publiek" (docs/LANDMARKS-HERO-STEDEN.md): theatres and arts centres, town halls and office
landmarks/herosteden_registry.js | niet beoordeeld | andere agent | Hero-steden: registry (docs/LANDMARKS-HERO-STEDEN.md). One entry per building: id 'steden-<slug>', its real he
landmarks/herosteden_roof.js | niet beoordeeld | andere agent | Hero-steden: the real roof shape (docs/LANDMARKS-HERO-STEDEN.md). Source: the 3D BAG LoD 2.2 roof planes summa
landmarks/martinichurch.js | niet beoordeeld | andere agent | Martinikerk: a Gothic hall church: a nave of three aisles' width under one roof, a transept, a taller choir wi
landmarks/martinitoren.js | niet beoordeeld | andere agent | Martinitoren (de Olle Grieze): 97 m, brick shaft in three stages with corner buttresses and blind pointed wind
landmarks/museum.js | niet beoordeeld | andere agent | Groninger Museum on its outline (game/stad.json, docs/MODELGATEN-19-12.md): the islands in the canal as the ma
landmarks/peperbus.js | niet beoordeeld | andere agent | Sint-Jozefkathedraal, "de Peperbus": a neo-Gothic brick cathedral: a high nave with a clerestory of round-arch
landmarks/prinsenhof.js | niet beoordeeld | andere agent | Prinsenhof: the brick ensemble of the former convent and stadholder's court, on the BAG outline of pand 001410
landmarks/provincehouse.js | niet beoordeeld | andere agent | Provinciehuis (Martinikerkhof): two buildings with one name, each on its own BAG outline (docs/MODELGATEN-19-1
landmarks/railterminal.js | niet beoordeeld | andere agent | Groningen Hoofdstation (1896) on the BAG outline of pand 0014100010938997 (docs/MODELGATEN-19-12.md): the long
landmarks/stad3data.js | niet beoordeeld | andere agent | Hero-landmarks stad 3: de echte omtrekken (OSM/BAG) van de nieuwe modellen, in het lokale kader van het model.
landmarks/stad3generic.js | niet beoordeeld | andere agent | Hero-landmarks stad 3: the data-driven office/institution model. One config per building (stepped slices along
landmarks/stad3kit.js | niet beoordeeld | andere agent | Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): the kit for the large modern office buildings. Unlike the ol
landmarks/stad3offices.js | niet beoordeeld | andere agent | realH of a model with measured volumes: the roof of its highest volume (AHN) plus the mast
landmarks/stad3places.js | niet beoordeeld | andere agent | Hero-landmarks stad 3: the places of the new models on the map (meta.landmarks: the minimap, the big map, fast
landmarks/stad3registry.js | niet beoordeeld | andere agent | Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): the registry rows and footprints of the new models, appended
landmarks/stad3volumes.js | niet beoordeeld | andere agent | Hero-landmarks stad 3: de volumes per gebouw uit gemeten hoogtes (AHN, CC0): maaiveld, dakniveaus en de rechth
landmarks/stationkit.js | niet beoordeeld | andere agent | Stations-hero: the shared parts of the station models (docs/STATIONS-HERO.md). Pure functions on a HeroBuilder
landmarks/theatre.js | niet beoordeeld | andere agent | Korenbeurs and Stadsschouwburg: two neoclassical public halls from one builder, each on the BAG outline of its
landmarks/townhall.js | niet beoordeeld | andere agent | Stadhuis (Grote Markt, 1810): a neoclassical town hall in pale stucco: a rusticated ground floor, two floors o
landmarks/warehouse.js | niet beoordeeld | andere agent | Pakhuis (Pakhuis Overijssel, Pakhuis Friesland): a quay warehouse in brown brick: tall narrow bays with shutte
landmarks3d.js | niet beoordeeld | andere agent | 
models3d_buildings.js | niet beoordeeld | andere agent | 
models3d_clothing.js | niet beoordeeld | andere agent | Kleine kledingstukken die niet in de rompgeometrie van models3d_people.js zitten: sieraden (ketting, parels, k
models3d_hair.js | niet beoordeeld | andere agent | Kapsels (epic Kleding, ronde 3): 17 stijlen, procedureel en low-poly, in de rompgeometrie van een persoon (één
models3d_outfitdetail.js | niet beoordeeld | andere agent | Kleding met meer detail (#1151), de three-kant: de pure lijst uit outfitdetail.js (look.detail) wordt omgezet 
models3d_people.js | niet beoordeeld | andere agent | 
models3d_spullen.js | niet beoordeeld | andere agent | Kleine procedurele modellen voor de Spullen-viewer (#1086), voor alles wat shopmodels3d.js (eten, meubels, ond
models3d_vehicles.js | niet beoordeeld | andere agent | 
models3d_weapons.js | niet beoordeeld | andere agent | De wapenmodellen van het spel (21-11, Spullen-wensen): één bron voor de hand van het figuur (setHeldWeapon), d
modularlooks.js | niet beoordeeld | andere agent | Van een bestaande look (buildPersonMesh-opties: shirt, skin, hair, variant, pants, shoes, hairStyle, look.top/
modularpeople.js | niet beoordeeld | andere agent | Modulaire mensen op basis van Quaternius (ADR 0050, CC0; fase 1 = voorbijgangers achter ?mensen=q). Leest het 
modularwear.js | niet beoordeeld | andere agent | Kledingdelen bovenop de modulaire mensen (ADR 0052, eis coördinator 23-11): wat het Quaternius-pack niet heeft
motorpolice.js | niet beoordeeld | andere agent | A tuned ("opgevoerde") AI brommer that rides past a police unit gets noticed: a short remark in the message fe
motortraffic.js | niet beoordeeld | andere agent | Motorbikes and brommers in the everyday traffic: which ones appear where, how fast they may go and where they 
ownedvehicles.js | niet beoordeeld | andere agent | Owned vehicles ("Mijn voertuigen"): the red Fjord Escapade plus everything bought at Ome Harm Occasions / Trap
parkeerbeleid.js | niet beoordeeld | andere agent | Parkeerbeleid van de gemeente Groningen in het spel (docs/ECHTE-DATA-PARKEREN.md). Puur: geen kaart, geen thre
parkeerbezetting.js | niet beoordeeld | andere agent | Hoe vol de parkeerplekken staan (docs/ECHTE-DATA-PARKEREN.md). Puur en deterministisch: of een plek bezet is h
parkeerbon.js | niet beoordeeld | andere agent | The yellow note under the wiper (golf4-g1, audit voertuigen B10). Park your own vehicle on a cycle path or a f
parkeerdata.js | niet beoordeeld | andere agent | De parkeerdata van het spel (docs/ECHTE-DATA-PARKEREN.md): twee databestanden die scripts/world/build_parkeren
parkeergarage.js | niet beoordeeld | andere agent | Parkeergarages (#418): ondergrondse garages op de plekken waar ze in de kaart staan (het Forum, de Ossenmarkt)
parkeerpaal.js | niet beoordeeld | andere agent | De Parkeerpaal (verzonnen merk; docs/ECHTE-DATA-PARKEREN.md): bij elke parkeerautomaat van de gemeente Groning
parkeerwacht.js | niet beoordeeld | andere agent | De parkeerwacht (verzonnen: Handhaver Dijkstra van Parkeerdienst Noord; geen echte persoon of dienst). Een sti
parkeerwacht3d.js | niet beoordeeld | andere agent | Tekent de parkeerwacht (parkeerwacht.js, puur en getest): een gewone mensfiguur in een donkerblauw uniform met
parkinglots.js | niet beoordeeld | andere agent | Parking at the real places (facilities.js): the bays of every mapped parking lot (amenity=parking surface area
parkinglots3d.js | niet beoordeeld | andere agent | The real parking lots near the player (parkinglots.js): out in the Ommelanden the asphalt on the lot's real ou
personlod.js | niet beoordeeld | andere agent | Lichtere niveaus van een geklede figuur (docs/KLEDING-BASISMODEL.md sectie 9, besluit eigenaar 19-12: vier LOD
plane3d.js | niet beoordeeld | andere agent | 3D-kant van het arcade-vliegtuig (planeflight.js): een low-poly tweezitter "Kist Kees", +x is voorwaarts, wiel
planeassist.js | niet beoordeeld | andere agent | De ontspannen vliegmodus, de pure kant (29-11, melding eigenaar: "het vliegtuig is te verwarrend, de besturing
planebounds.js | niet beoordeeld | andere agent | Het vliegtuig en de wereld eromheen (kwaliteitsronde 0.70, S11, #1478): puur, zonder THREE en zonder DOM (scri
planeclear.js | niet beoordeeld | andere agent | De vrije aanloop van een vliegtuigstart (29-11, melding eigenaar: "de vliegtuigmissie richting op een sloot, j
planecockpit.js | niet beoordeeld | andere agent | De minimale cockpit van de ontspannen vliegmodus (29-11): een grote kunstmatige horizon, de snelheid met een g
planecontrol.js | niet beoordeeld | andere agent | Arcade-vliegtuig aan de wereld (#15), de pure kant: toetsen en gamepad (die al als toetsen binnenkomen, zelfde
planeflight.js | niet beoordeeld | andere agent | Arcade-vliegtuig aan de wereld (#15): de eigen "Kist Kees" op een grasbaan bij het kleine vliegveld van Eelde,
planegear.js | niet beoordeeld | andere agent | Landingsgestel van het arcade-vliegtuig (plane3d.js): de poten en wielen klappen zichtbaar in en uit. Pure sta
planestage.js | niet beoordeeld | andere agent | The stages of a mission with the small plane (M15 Laag over het graan, docs/verhaal/nieuw): board Roelfien's p
poseclips.js | niet beoordeeld | andere agent | Pose-clips voor cutscenes (#955 #956): een bibliotheek van gebaren en handelingen als keyframe-tabellen, zonde
railbudget.js | niet beoordeeld | andere agent | #651: de spoorchunks bouwden drie per frame, ongeacht hoe duur één chunk was (3-8 ms, dus 10-25 ms per frame).
railprofile.js | niet beoordeeld | andere agent | The vertical design rules for track (docs/PROVINCIE-PLAN.md 2.11, "Spoor") and the one height query the game, 
railvalley.js | niet beoordeeld | andere agent | Doorlopend viaduct (#1339, besluit eigenaar 28-11): het hoogteprofiel van het spoor (railprofile.mjs) laat het
railway.js | niet beoordeeld | andere agent | Railway simulation: shuttle trains on the routes baked into stad.json (scripts/add_railways.py), level crossin
railway3d.js | niet beoordeeld | andere agent | 3D railway: track bed (ballast, sleepers, rails) streamed per chunk, level crossings with half barriers and fl
roofwings.js | niet beoordeeld | andere agent | Pitched roofs on footprints that are not one rectangle (#1504, docs/GEBOUWEN-REALISME.md): an L, a T, a U or a
traindrive.js | niet beoordeeld | andere agent | Stealing a train: board a stopped train at the cab end (E), drive it along its own line with throttle and brak
trainlive.js | niet beoordeeld | andere agent | Live treinen (#1085), de bedrading (model: buslive.js): de stand van de live vertragingen bijhouden, de uitzet
trainpassengers.js | niet beoordeeld | andere agent | Echte reizigers in de trein (29-11): de zittende en staande mensen van treininterieur.js zijn de modulaire Qua
trainride.js | niet beoordeeld | andere agent | De treinreis in de reisscène (#926): de kaart bracht je met de trein naar een station, maar de scène toonde al
trainrideboard.js | niet beoordeeld | andere agent | Het bord tijdens het meerijden als passagier (stationtravel.js, "Als passagier meegaan"): welke halte komt, ho
trainschedule.js | niet beoordeeld | andere agent | Het echte treinrooster in het spel (#1085): de vertrektijden van de stations in en rond Groningen uit game/tra
trainservice.js | niet beoordeeld | andere agent | De treinen van de wereld volgen het echte rooster (#1085): uit game/trainschedule.json (trainschedule.js) en d
trainsource.js | niet beoordeeld | andere agent | De bron van de vertrekborden, in woorden (#1085, model: busbron.js): zijn de vertragingen op het bord echt (Li
treincabine.js | niet beoordeeld | andere agent | De cabine van de machinist (#444, #442): een tractiehendel in plaats van gas, de waakzaamheidsknop (dodemanskn
treincontrole.js | niet beoordeeld | andere agent | De conducteursronde in de trein (#492): een gast met de rol conducteur loopt door de wagen en controleert bij 
treincoop.js | niet beoordeeld | andere agent | Samen met de trein (#444, #442): de rollen en regels, puur (geen THREE, geen DOM, geen netwerk), zodat de coöp
treindienststart.js | niet beoordeeld | andere agent | Een treindienst starten op een station (#985, eigenaarsfeedback 20-11): bij de kaartautomaat kiest de speler e
treininterieur.js | niet beoordeeld | andere agent | Het binnenste van de trein in beeld (#442): vloer, wanden met kozijnen en raamstijlen, bagagerekken boven de r
treinlayout.js | niet beoordeeld | andere agent | De indeling van het binnenste van een trein (#442): per wagen de vloer, de deuren, de rijen stoelen, de haltes
treinrijders.js | niet beoordeeld | andere agent | De treindienst voor elke speler (#1584, besluit eigenaar 13-12: niets is alleen van de host). De trein is were
truckcareer.js | niet beoordeeld | andere agent | Truck driver (#1570, epic Vrachtwagenchauffeur): the career of the vak Vrachtwagen at Hunze Vrachtvervoer, as 
truckpathing.js | niet beoordeeld | andere agent | The drive route of a truck run (#1574): from where the truck is to the destination over the roads of the provi
vehicle.js | niet beoordeeld | andere agent | 
vehicle/boatspots.js | niet beoordeeld | andere agent | Waar mag een boot staan of varen? (#boot-spawn 21-11) Eén centrale regel voor ALLE bootspawns: een boot hoort 
vehicle/boatwater.js | niet beoordeeld | andere agent | De boten: spawnen op het water, varen (wandel, vaarnet, voorrang) en aanleggen (#497). Letterlijk uit vehicle.
vehicle/buspop.js | niet beoordeeld | andere agent | Buspopulatie (#497), uit vehicle.js gehaald: de streeklijnen op de grotere doorgaande wegen, de live-bussen (#
vehicle/busstopai.js | niet beoordeeld | andere agent | Lijm tussen de verkeers-AI (traffic.js) en het halteren van een lijnbus (busstop.js, wens eigenaar 23-11). Per
vehicle/ditchsweep.js | niet beoordeeld | andere agent | A ditch is a trap for a car, not a line it can skip (owner: "sommige sloten kan de auto soms overheen rijden")
vehicle/enter.js | niet beoordeeld | andere agent | #497: de instap- en vindregels van vehicle.js, als eigen pure module. Geen THREE, geen wereld: afstand tot de 
vehicle/entermarker.js | niet beoordeeld | andere agent | Kwaliteitsronde 0.70 (S11b, #1478): de markering van het voertuig dat E (of Y op de controller) pakt. Vier hoe
vehicle/heavyload.js | niet beoordeeld | andere agent | Zware lading (vettruck 23-11): de tankwagen van Us Mem Vet rijdt als een volle tankwagen en niet als een beste
vehicle/indicatoranchors.js | niet beoordeeld | andere agent | Waar de knipperlichten (richtingaanwijzers) van een voertuig zitten. Eén gedeelde tabel per carrosserieklasse 
vehicle/nitro.js | niet beoordeeld | andere agent | Nitro "Bruis" (#1155, pakket 2 van de racevergelijking): een balk die je vult met lef (rakelings langs verkeer
vehicle/pursuit.js | niet beoordeeld | andere agent | De achtervolger van een missie (M10, M22: de limo van missions.js spawnPursuer) op korte afstand: niet meer ov
vehicle/roadfit.js | niet beoordeeld | andere agent | Past een auto tussen de gebouwen en door het water? (#1047, docs/VERKEER-AUDIT-21-11.md) De verkeers-AI mocht 
vehicle/rollenbank.js | niet beoordeeld | andere agent | De rollenbank van Henk (golf5-h3-racen): drie gemeten cijfers uit de echte afstelling van de speler, zonder te
vehicle/shotreact.js | niet beoordeeld | andere agent | Het verkeer merkt een schot of een knal (golf5-h5, audit npc-verkeer 4). reactSeated (occupants.js) kende 'sho
vehicle/traffic.js | niet beoordeeld | andere agent | De verkeers-AI: pure pursuit over de kruispuntgraaf (#497). Letterlijk uit vehicle.js gehaald. Dit blok kent a
vehicle/trafficstuck.js | niet beoordeeld | andere agent | Wanneer mag een vastzittend AI-voertuig uit de wereld (#1047, docs/VERKEER-AUDIT-21-11.md)? Een auto die lang 
vehicle/trailer.js | niet beoordeeld | andere agent | De aanhangerhoek van de gelede bus (#497), uit vehicle.js gehaald: de afstandssampled trail, de oplegger-relat
vehicle/tuning.js | niet beoordeeld | andere agent | De prestatie-afstelling van de speler (#497), uit vehicle.js gehaald: de snelheden, acceleratie, remkracht, ro
vehicle/turnarcs.js | niet beoordeeld | andere agent | Voorafberekende bochtbogen voor AI-auto's op kruispunten (#1049, #1047). Pure meetkunde, geen DOM, geen three.
vehicle/twowheeler.js | niet beoordeeld | andere agent | De twee-wielerfysica van vehicle.js (#497): de motor leunt en doet wheelies/stoppies, de gewone fiets doet dat
vehicle_balloon.js | niet beoordeeld | andere agent | De ballon als voertuig (#1377, L3b): de wereldkant van balloonflight.js, zonder THREE. Een ballonmand is een l
vehicle_bike.js | niet beoordeeld | andere agent | De fiets in de stijl van de andere hoofdvoertuigen (24-11): achtkantige buizen, een echt frame met kettingkast
vehicle_boat.js | niet beoordeeld | andere agent | De kleine boten in de stijl van de andere hoofdvoertuigen (24-11): een romp met echte lijnen (dichtere station
vehicle_bus.js | niet beoordeeld | andere agent | Stadsbus en midibus in de stijl van de Quaternius-voertuigen (24-11): afgeronde neus met een gebogen voorruit,
vehicle_catalog.js | niet beoordeeld | andere agent | De voertuigcatalogus (#1460, 19-12): per echte voertuigklasse een eigen verzonnen model met een eigen merk- en
vehicle_farm.js | niet beoordeeld | andere agent | De Korenwolf M3 (maaidorser) en de Laadkabouter L45 (wiellader) opnieuw gebouwd (24-11) in de stijl van de Qua
vehicle_fleet.js | niet beoordeeld | andere agent | De vloot (#1460, 19-12): welke auto rijdt of staat waar, volgens de verdeling in fleetdata.js (docs/VLOOT-VERD
vehicle_foodtruck.js | niet beoordeeld | andere agent | De opbouw van de foodtruck (24-11, voertuigen-weg), op de cabine en romp van de bestelbus (vehicle_van.js): ee
vehicle_heli.js | niet beoordeeld | andere agent | De helikopter in de stijl van de andere hoofdvoertuigen (24-11): een gebogen staartboom, een gebogen kielvin m
vehicle_identity.js | niet beoordeeld | andere agent | Voertuigidentiteit: één bron per verhaalvoertuig (eigenaar 29-11: "voertuigen tussen de cutscene en de echte w
vehicle_kit.js | niet beoordeeld | andere agent | Gedeelde bouwstenen voor de opgewaardeerde bestelbus, ambulance, foodtruck en vrachtwagen (24-11, voertuigen-w
vehicle_lettering.js | niet beoordeeld | andere agent | Belettering op voertuigen (#1723): een blokletter van 5 pixels hoog als platte dozen op de flank, in de geomet
vehicle_oplegger.js | niet beoordeeld | andere agent | De trekker-oplegger (#1723): een trekkende cabine met koppelschotel op het bakwagenchassis en een gesloten opl
vehicle_scooter.js | niet beoordeeld | andere agent | De step en de snorscooter in de stijl van de andere hoofdvoertuigen (24-11): afgeronde panelen (extrusies met 
vehicle_shapes.js | niet beoordeeld | andere agent | Gedeelde bouwstenen voor de grote voertuigen (24-11, Quaternius-stijl: afgeronde grote vlakken met vaste facet
vehicle_train.js | niet beoordeeld | andere agent | Het rijtuig van de passagierstreinen (stoptrein, intercity en de tussenmodule) in de stijl van de Quaternius-v
vehicle_traits.js | niet beoordeeld | andere agent | De herkenbare onderdelen per catalogusmodel (vehicle_catalog.js `trek`): dakreling, uitlaten, koplamprand, led
vehicle_truck.js | niet beoordeeld | andere agent | De bakwagen (24-11, voertuigen-weg), opnieuw gebouwd in de vormtaal van het Quaternius-autopakket: een afgeron
vehicle_truck_variants.js | niet beoordeeld | andere agent | De vrachtwagenvormen op het bakwagen-chassis (#1460, 19-12): een vuilniswagen (achterlader met perskast, kiepb
vehicle_van.js | niet beoordeeld | andere agent | De bestelbus, de ambulance en (onder de opbouw) de foodtruck, opnieuw gebouwd in de vormtaal van het Quaterniu
vehicle_wagon.js | niet beoordeeld | andere agent | De stationwagen (24-11, voertuigen-weg): de Quaternius-romp van de SUV (CC0, qcars.js), op wagenhoogte geschaa
vehicledamage.js | niet beoordeeld | andere agent | Zichtbare voertuigschade (#205): zones, losse onderdelen en de fase van een voertuig. Pure regels, geen DOM en
vehicledoorcuts.js | niet beoordeeld | andere agent | Deurnaden in de carrosserie (#225, uitbreiding 23-11): één gedeelde regel voor alle voertuigen met openende de
vehicledoors.js | niet beoordeeld | andere agent | Voertuigdeuren (#225): deurdefinities per voertuigtype, deurstanden, timing van in- en uitstappen, schade en l
vehicledoors3d.js | niet beoordeeld | andere agent | Voertuigdeuren tekenen (#225): scharnierende of schuivende panelen op de carrosserie. Regels en data staan in 
vehiclehit.js | niet beoordeeld | andere agent | A vehicle hits a pedestrian: how hard the body is thrown, how long it lies there and what is shown. Pure: no T
vehiclehooks.js | niet beoordeeld | andere agent | Haken die vehicle.js aanroept maar die in modules wonen die zelf vehicle.js nodig hebben (railway.js, parkedca
vehicleimpact.js | niet beoordeeld | andere agent | Botsmeldingen en het contactlogboek van voertuigen: leaf-module, zodat breakables.js geen cyclus met vehicle.j
vehicleindex.js | niet beoordeeld | andere agent | #653: één ruimtelijke index voor de acteurs (voertuigen), zodat de verkeers-AI, de voetgangers en de dieren ni
vehiclelod3d.js | niet beoordeeld | andere agent | LOD's voor voertuigmodellen (eis eigenaar 23-11), aangesloten op het centrale LOD-systeem (docs/LOD-SYSTEEM-23
vehiclelook.js | niet beoordeeld | andere agent | De uiterlijk-tuning van een voertuig (epic Autotuning, #1155): lak-afwerking, strepen, stickers, velgen, spoil
vehiclelook3d.js | niet beoordeeld | andere agent | Het beeld van de uiterlijk-tuning (epic Autotuning, #1155): vehiclelook.js zegt wat er op zit, dit bouwt het o
vehiclelookstore.js | niet beoordeeld | andere agent | Opslag van de uiterlijk-tuning per voertuig en de opgeslagen builds (epic Autotuning, #1155). Eén JSON-object 
vehiclenames.js | niet beoordeeld | andere agent | Made-up makes and models (no real brands), with a Grunn wink. A vehicle keeps the same name for its lifetime: 
vehiclepreview.js | niet beoordeeld | andere agent | 
vehicleregister.js | niet beoordeeld | andere agent | Het voertuigregister: één plek waar elk voertuigmodel (de `model.name` van vehicle.js) staat met wat het als s
vehicleverb.js | niet beoordeeld | andere agent | Het werkwoord van de E-hint bij een voertuig (prompts.js), puur en zonder DOM zodat scripts/verfijn_wereld_tes
vehiclewear.js | niet beoordeeld | andere agent | Slijtage en variatie per voertuig (#1421): vuil, roestplekken en een plakker, deterministisch uit het voertuig
vehiclewreck.js | niet beoordeeld | andere agent | Voertuig uitschakelen en de telling van door de speler gesloopte voertuigen: leaf-module, zodat railway.js en 
