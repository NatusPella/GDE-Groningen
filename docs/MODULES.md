# Modules van game/js

Gegenereerd door `node scripts/modules_doc.mjs` (niet met de hand bewerken; `--check` toetst of het klopt). 2672 modules. Zoek hier voor je een nieuwe module maakt.

| Module | Regels | Doel (kop van het bestand) |
|---|---|---|
| a11y.js | 76 | Accessibility settings that only change how things look: the subtitle size and its background box, and the colour-blind palettes. |
| a11ylogic.js | 176 | Accessibility, the pure part (#200): colour contrast (WCAG), how a colour looks to someone with colour blindness, and which marker colours stay apart; the su... |
| aaien.js | 119 | Katten en honden aaien (#437): dichtbij een tamme kat of een hond aan de lijn krijg je een toetstip (E, Aaien). |
| aanhanger.js | 61 | Karren achter auto's en busjes en ladders op klusbusjes (#1887). |
| aanhanger3d.js | 155 | Het beeld van de karren en de ladders (aanhanger.js). |
| aanhangerkoppel.js | 42 | Een aanhanger achter een trekker of quad in de vrije wereld (#1628, B15): de minimale, veilige invulling. |
| aanhangerlive.js | 46 | De aanhanger in het spel (#1628, B15; regels in aanhangerkoppel.js): X op een trekker of quad buiten het boerenwerk koppelt of ontkoppelt hem, en elk beeld v... |
| achievementgeluid.js | 40 | #840: het eigen geluid van een prestatie, als pure gegevens (geen audio-context, geen assets). |
| achievementicons.js | 42 | Pictogrammen voor de prestaties (#191): per categorie een eenvoudig lijn- icoon, met een paar eigen voor losse prestaties. |
| achievements.js | 1049 | Prestaties: declarative list, lifetime stats and the unlock toast. |
| achievementsmilestones.js | 50 | Mijlpalen per categorie van de prestaties (S12, #1482): de helft en alles van een categorie geven een kledingstuk, voor Tammo en Anita allebei. |
| achievementsoverview.js | 66 | Album > Prestaties (ADR 0096): a ring per kind and the sticker tiles of the chosen kind; "Nog niet" is rasterised. |
| achievementsui.js | 456 | Pause-menu view for achievements.js: the Prestaties section. |
| achievementtracker.js | 554 | Polling detectors for achievements.js: reads world state every frame, so the other systems only need hooks for things that leave no trace (shops, horeca, pig... |
| achievementunlock.js | 146 | De prestatie als moment (wens van de eigenaar 21-11): een stempel die inslaat, een icoon dat ploft, titel en beschrijving die gestaffeld komen, een balkje "x... |
| actionradial.js | 140 | Het acties-wiel van de controller (22-11): de stand en de keuzelogica, puur en zonder DOM (scripts/controller_ingame_test.mjs). |
| actionradialui.js | 221 | Het acties-wiel op het scherm (22-11): tekent de stand van actionradial.js. |
| activiteitensfeer.js | 131 | Eén sfeer per activiteit (#595): dezelfde vorm als de loopbaansferen uit carrieresfeer.js (#492), maar dan voor de activiteiten-HUD's. |
| activiteitlaag.js | 18 | #800 (punt 14): de intrinsieke tweede laag per activiteit, in één tabel. |
| activiteitvariant.js | 69 | #673: een variant met een eigen record na de hoogste medaille. |
| activities.js | 805 | Free-roam activities outside the story: carbid schieten on a field in the Ommelanden (carbid.js), the botsautootjes on the kermis at the Grote Markt (kermis.... |
| activityfilter.js | 45 | #654: alle 26 activiteiten draaiden elke frame tick/prompt/secondary, ook op kilometers afstand, terwijl dat werk niets kan opleveren. |
| activityhub.js | 64 | The one registry for everything the player can do on the map: the activities (activities.js and its minigames), bijbanen (sidejobs.js), the post-game challen... |
| activitykit.js | 33 | Shared helpers for the activities (activities.js): no imports of the activities themselves, so carbid.js, kermis.js and geheimen.js can use them without an i... |
| activityshapes.js | 77 | De vormen van de activiteitsoorten (activitytypes.js) als veelhoeken, en het tekenen ervan achter een kaarticoon. |
| activitytodo.js | 36 | Catalogusregel voor "Te doen" (#677): elke activiteit uit activities.js hoort in de lijst te staan, ook als de activiteit zelf geen `todo`-regel meelevert. |
| activitytypes.js | 97 | De soorten activiteit op de kaart (playtest 19-12, docs/KAART-ONTWERP.md): één vaste beeldtaal van VORM + KLEUR + GLYPH per soort, zodat je een verhaalmissie... |
| actoranim.js | 765 | Animatielaag voor cutscene-acteurs (#136): iedereen in een scène staat niet meer stil. |
| actorlife.js | 205 | Levendigheid voor mensen (epic 'Personages die leven', 23-11): procedurele IK, kijkrichting, lipsync en overgangen. |
| afleverprijs.js | 15 | The price of having a vehicle of yours delivered grows with the distance (golf4-g1, audit voertuigen B11). |
| afleverstaat.js | 30 | The delivery statement (golf4-g1, audit vracht #8 and #2): after unloading, one card with the lines of settle() instead of a stream of separate messages: the... |
| aimassist.js | 291 | Genre-style auto-aim. |
| aircraftdamage.js | 372 | Schademodel voor luchtvaartuigen (29-11): zones met een eigen gezondheid, de gevolgen voor het vliegen, wat er aan de buitenkant te zien is en wat de HUD laa... |
| aircraftfx3d.js | 152 | Zichtbare schade aan een vliegtuig (29-11), de THREE-kant van aircraftdamage.js: doorgebogen vleugeltippen, afgebroken onderdelen die als brokstuk vallen, zw... |
| aircrafthud.js | 78 | Schade-indicator voor helikopter en vliegtuig (29-11): een klein silhouet met per zone groen, geel of rood, en de bijhouder van het schademodel voor elk toes... |
| aircraftlightctl.js | 59 | Aircraft lights (29-11): the L key and the small lamp on the HUD. |
| aircraftlights.js | 144 | Aircraft lights (29-11): the pure logic. |
| aircraftlights3d.js | 126 | Aircraft lights (29-11), the THREE side of aircraftlights.js: glow sprites (additive, no PointLights or SpotLights, so no shader relinks when the number of l... |
| airfield.js | 125 | Een vliegveld dat eruitziet als een vliegveld (#1635, #1693): baanlampen, drempel- en eindlichten, de PAPI naast de baan, een windzak en de naamvlaggetjes va... |
| airfield3d.js | 120 | Het vliegveld in beeld (#1635, #1693): baanlampen, drempel- en eindlichten, de middellijn, de PAPI, de windzak en de naamvlaggetjes van de club. |
| airguide.js | 116 | Navigatie in de lucht: in een vliegtuig, helikopter of als duif loopt de route niet langs de wegen maar als een RECHTE lijn van de neus naar het doel (op de ... |
| airguidecard.js | 72 | De routekaart in de lucht (vliegtuig, helikopter, duif, luchtballon; #1038, eigenaar 22-11): één kaart met regel 1 = de PLAATS waar je heen vliegt (nooit de ... |
| airprofile.js | 241 | Het hoogteprofiel van de luchtroute (#1038, eigenaar 21-11: "Het path voor de heli moet wel boven de gebouwen uitkomen"): de rechte luchtlijn van de neus naa... |
| airring.js | 61 | De ringen langs de luchtroute (waymarkers3d.js) staan VAST in de wereld (eigenaar 29-11: "rare ringen die ook van je weggaan"). |
| airstory.js | 110 | Lucht (#1377, bijbel 28-11 deel 2 hoofdstuk 5 en deel 1 H9): heli, vliegtuig en nu ook de ballon als eigen verhaalstuk. |
| akkerrand.js | 27 | De rand van je eigen akker (#1633): een graskant rondom en lage hekpalen langs de lange kanten, zodat het land geen kale strook op het gras is. |
| akte1_aaa.js | 118 | AAA-upgrade van akte 1 (AAA-upgradeplan, M01 tot M06): de laag tussen de bouwstenen en de runner. |
| akte1_plan.js | 144 | AAA-upgrade van akte 1 (AAA-upgradeplan, M01 tot M06): de pure delen. |
| akte1sets.js | 132 | De aankleding van de ruimtes van akte 1 (vertical slice, 23-11) als pure data: welk meubel uit het interieurregister (propregister.js INTERIEUR_REGISTER) waa... |
| akte2_plan.js | 160 | AAA-upgrade van akte 2 (AAA-upgradeplan, M07 tot M11 en de bietencampagne A1): de pure plannen. |
| akte34_beats.js | 355 | AAA-upgrade van akte 3 en 4, tweede laag (docs/MISSIE-AAA-AKTE3-4.md): wat missions_akte3.js en missions_akte45.js nog niet hadden. |
| altmarker.js | 74 | Hoogtemarkering voor ringen en waypoints in de lucht (vliegtuig, heli, ballonjacht; eigenaar 29-11: "de hoogte is niet duidelijk"). |
| ambience3d.js | 412 | De sfeerlaag in de wereld (v077, docs/SFEER-ONTWERP.md): per zone (binnenstad, station, museum, Noorderhaven, Noorderplantsoen) de lichtsnoeren, neonborden, ... |
| ambiencedata.js | 208 | Wereldsfeer en detail (v077, docs/SFEER-ONTWERP.md): de tabellen en de pure rekenregels van de sfeerlaag. |
| ambiencemodels.js | 406 | De modellen van de sfeerlaag (v077, docs/SFEER-ONTWERP.md): low-poly, vertexkleuren, één geometrie per soort; oorsprong op de grond (schepen en bruggen op de... |
| ambienceplan.js | 354 | De plaatsing van de sfeerlaag op de echte kaart (v077, docs/SFEER-ONTWERP.md): per plek een deterministische lijst zonder three. |
| ambientaircraft.js | 473 | Ambient luchtverkeer (29-11): kleine propellerkisten en een enkel regionaal toestel bij Groningen Airport Eelde (taxi, start, rondje, nadering, landing, uitr... |
| ambientaircraft3d.js | 107 | Ambient luchtverkeer, de THREE-kant (29-11): de modellen van de bestaande vliegtuigen (plane3d.js) in andere kleurstellingen en maten, het gestel (planegear.... |
| ambientaircraftrun.js | 81 | Ambient luchtverkeer aan de wereld (29-11): de lijm tussen de pure planner (ambientaircraft.js) en het spel. |
| ambienttrains.js | 126 | Ambient treinen (#1339, #1348): echte treinen die op elke spoorlijn rondrijden op WERELDTIJD (echte seconden), niet op de spelklok. |
| ammorules.js | 69 | Pure regels rond munitie en wapenwissel (verfijnronde 22-11, spullen en wapens): hoeveel een pak echt bijvult, wat een bijna vol magazijn kost, en welke wape... |
| animalmodels.js | 183 | The province animals from the Quaternius packs (CC0, see game/models/dieren/LICENTIE.txt): roe deer, fox, wolf, donkey, alpaca and pig. |
| animmachine.js | 47 | De animatietabel van animstate.js als gewone toestandsmachine (#1605 punt 33, audit toestandsmachines 13-12, ADR 0051). |
| animovergangen.js | 80 | Overgangsbogen en tijdsduurtabel van de animatiebibliotheek (#1310, bouwt voort op animstate.js en animmachine.js). |
| animstate.js | 330 | Eén animatie-state-machine voor elke mens (ADR 0051): speler, voorbijgangers, cutscene-acteurs en medespelers in Samen spelen. |
| ankerpunten.js | 9 | Ankerpunten (#422): plaatsen waarvan de knoop uit de kaartgegevens niet in het winkelmidden ligt. |
| appcount.js | 66 | Anonymous start count for the downloadable app (ADR 0059, owner decision 03-12; the web version has webcount.js, ADR 0055). |
| approot.js | 6 | The app root (the folder with index.html), seen from this module: the same on the main thread and in a worker, where location.href points at the worker's own... |
| arcadeplane.js | 378 | Arcade-vliegtuig (#15): pure vliegmodel, zonder THREE of wereld. |
| areamarket.js | 118 | De streekmarkt van Bezit (epic #1095, #1103; ontwerp docs/BEZIT-21-11.md 5.7): een dynamische prijs per streek per dag, prijs = basis x (1 + 0,2 x (vraag - a... |
| areamood.js | 91 | Region mood (22-11): three special areas get their own light, also in clear weather, so a player can tell where he is from the air alone. |
| areasoverview.js | 80 | Album > Buurten (ADR 0096): the neighbourhoods close to you as pins on a small map and on the right the chosen one with at most five ticks and one button. |
| arenacrowd.js | 270 | Het publiek van de Euroborg (wens eigenaar 29-11: "het stadion is nog heel leeg"): wie waar zit, hoeveel het er zijn per gelegenheid en kwaliteit, hoe ze rea... |
| arenacrowd3d.js | 288 | Het publiek van de Euroborg in beeld (wens eigenaar 29-11): instanced, goedkope low-poly toeschouwers op de tribunes (vijf InstancedMeshes: romp, hoofd, bene... |
| arenalive.js | 98 | De levende toestand van het stadion (zonder THREE): de gelegenheid van nu, de reactie van het publiek op de wedstrijdgebeurtenissen en het geluid dat erbij h... |
| assist.js | 101 | Hulp (#215): een zachte opening voor wie vastloopt. |
| assistlive.js | 148 | De levende kant van de hulpopties (#215): leest de instellingen voor de runner (missions.js, vehicle.js, planestage.js), houdt per stap bij wat met hulp is g... |
| atc.js | 115 | Air traffic control while flying (29-11): the glue between the world and the planner (atcflow.js, lines in atcdata.js). |
| atccontext.js | 55 | The context of one tick for atcflow.observe() (29-11): what the player's craft does, read from the world. |
| atcdata.js | 296 | Air traffic control lines (29-11): what the towers say while the player flies. |
| atcflow.js | 220 | The planner of the air traffic control (29-11): from what the flight does to the next tower line. |
| atmosphere.js | 107 | Atmosphere (13-12, golf3-f4): a height haze on top of the linear distance fog, with a warm in-scatter towards the sun. |
| atmosphere3d.js | 193 | The THREE side of the atmosphere (atmosphere.js, 13-12): the height haze and the in-scatter towards the sun live in the fog chunks, so every material that ha... |
| attackbuffer.js | 21 | Aanvalsbuffer (A023): een klik die net vóór het einde van de afkoeltijd valt, gaat niet verloren maar wordt uitgevoerd zodra het wapen weer kan. |
| attention.js | 74 | The HUD's attention budget, in one place: how important each kind of interruption is and how often the game may interrupt the player with something that isn'... |
| audio.js | 3720 | De radio en de G-Music-machine wonen in audio/radio.js (#519); de namen die de rest van het spel hier importeert blijven dezelfde. |
| audio/gmusicpreload.js | 41 | #660: G-Music zette alle 34 nummers (~128 MB) op preload='auto' en hing ze aan de audiograaf, terwijl er één speelt. |
| audio/paramwrite.js | 46 | AudioParam-events only when something changes (prestatie): setTargetAtTime every frame for a value that did not move floods the audio thread with automation ... |
| audio/radio.js | 737 | De radio en de G-Music-machine, uit audio.js gehaald (#519): de zenderstand met zijn programma en onderbrekingen, de wachtrij met jingles en nummers, de twee... |
| audio/ruisbronnen.js | 84 | Het register van de ruisbronnen (21-11, melding eigenaar: "soms hoor ik een white noise in game"). |
| audio/scenario.js | 219 | Scenario-muziek (#497), uit audio.js gehaald: de instrumentale loops die de G-Music vervangen bij een race, achtervolging, dienst of scène. |
| audio/spatial.js | 152 | 3D-positie en de luisteraar (#497), uit audio.js gehaald. |
| audio/vehiclevoices.js | 152 | De lange synthetische voertuigstemmen van audio.js: de motor van het verkeer, de helikopter, de vroege weerkaatsing langs de gevels, het schrapen langs een m... |
| audio/water.js | 121 | Watergeluid (#497), uit audio.js gehaald: de zeilboot (het skûtsje) en de roei- en peddelboten (kano, kajak, sup, skiff, acht, waterfiets) hebben geen motor,... |
| audiodiag.js | 203 | Audiodiagnose (0.64.1, Nikky: "audio glitches, soms een ruisgeluid"). |
| audiomute.js | 37 | #497: mute-stand en opslag van de audio-uitgang, los van de mixer. |
| audiosirene.js | 65 | #497: de sirene- en hoornstemmen uit audio.js, als eigen module met de WebAudio-context als host-naad. |
| autointerieur.js | 118 | Het stuur van een auto dat meedraait met de stuurinvoer (#442), van buiten gezien door de ruiten. |
| autoslot.js | 52 | A parked car is locked, and may have an alarm (golf4-g1, audit voertuigen B9). |
| avatarlabel3d.js | 56 | Het naamlabel boven de figuur van een speler bij Samen spelen: een kaartje met de online-naam in zijn kleur. |
| avondoverzicht.js | 99 | Samen spelen: het avondoverzicht (#1638). |
| bakedao.js | 140 | Gebakken licht per tegel (#1319): een occlusieraster van de grond rond de gebouwen, in de wereldbouw uitgerekend en als BLOB 'ao1' in de tegel gezet. |
| bakeround.js | 166 | De bakronde van akte 5 (M25 de oefenronde in Oma's keuken, M26 de drie rondes op de Grote Markt): Oma's recept is een volgorde. |
| bales.js | 22 | #939: hooibalen zijn geen decor maar obstakels. |
| balgevoel.js | 41 | Ball sports feel (golf 4): what a hit sounds and feels like, as pure rules (no three.js, no DOM; scripts/balgevoel_test.mjs). |
| balles.js | 49 | De padelles bij Trainer Bouke (golf 4): de ballenmachine van TC De Gladde Bal is geen losse timingtest meer maar de les die padel miste. |
| balloonflight.js | 130 | Het vliegmodel van een heteluchtballon (#1377, L3a). |
| balloonride.js | 328 | De ballon in het spel (#1377, L3b): de wereldkant van vehicle_balloon.js. |
| balloonride3d.js | 93 | De THREE- en DOM-kant van de ballonrit (#1377, L3b): de twee inzittenden in de mand en de HUD-regel. |
| bankjesboek.js | 67 | Het bankjesboek (#1641, vergelijk-dagritme-thuis 12): rust leidt ergens heen. |
| banter.js | 479 | Tammo and Tessa talk in the car (docs/verhaal/nieuw/00-OVERZICHT.md §4). |
| banterlines.js | 563 | Tammo and Tessa's car banter as data (banter.js plays it). |
| banterpacing.js | 20 | Wanneer Tammo en Tessa onderweg vrij praten (G41, besluit eigenaar 11-12): af en toe tijdens vrij rijden over plekken waar je langs rijdt (de plek- en wijkpr... |
| barkbag.js | 59 | Variety for short repeated lines (police barks, street chatter): a shuffle bag instead of a fresh random pick each time. |
| basketrider.js | 48 | Where somebody who rides in a hot-air balloon's basket stands (#167). |
| beacon_base.js | 36 | Waypoints on the water (29-11, "soms gaan waypoints op het water niet goed"): the pure rules a ring, beacon or goal over water follows, shared by the scenes ... |
| beginschermwenk.js | 57 | Web op de telefoon (#1610, audit2-platforms 8): zonder wenk speelt de webversie in een gewone browserbalk, zonder volledig scherm, en een browser op iOS mag ... |
| bekenden.js | 94 | Ze kennen je (golf4-g2-npc, audit3 pakket A): tellers van hoe vaak deze speler een vaste bewoner of een winkel- en baliepand ontmoette, op verschillende spel... |
| bekendenlive.js | 29 | De haken van bekenden.js naar het spel: lezen en schrijven op de eigen opslag van deze speler (een gast schrijft in zijn eigen spel). |
| beleidswinkel.js | 176 | #492: de Beleidswinkel. |
| bellenreactie.js | 43 | Contacten reageren (golf4-g2-npc, audit3 pakket A): wie je belt noemt eerst wat er speelt, voor je zaak ter sprake komt: je naam in de stad, je wanted en het... |
| benchmarkmodel.js | 229 | Pure model of the benchmark screens (no DOM, no three.js): the choice screen (course, length, commentary), the course lists, the commentary of Tammo and Tess... |
| benchmarkreturn.js | 33 | De benchmark en je save (eigenaar 22-11: "Na de benchmark vraagt de game mij om een nieuw verhaal te beginnen"). |
| benchmarkui.js | 159 | The benchmark screens in Design System v3 (DESIGN_SYSTEM.md): the CHOICE screen (course, length, commentary) and the REPORT CARD (rapportkaart). |
| benchsettle.js | 48 | De benchmark begint pas als de wereld rond de eerste plek "settled" is (eigenaar 22-11: "zieke popin bij de eerste benchmark run"). |
| benchstats.js | 339 | Pure logic of the built-in benchmark (no DOM, no three.js): the fixed route, frame-time statistics, the advised quality profile and the comparison with the p... |
| beppe_binnen.js | 471 | Beppe's house from the inside (issue #1063): the door, the one room (the house itself: 5.6 x 7 m), the three things to use (the pan on the stove, the note on... |
| beppe_boog_rules.js | 136 | Pure rules of the Beppe arc (issue #1063): the phase of the house (closed, alive, memory), derived from the story state and a few per-save marks; which scene... |
| beppe_boog_texts.js | 135 | The Beppe arc as text (issue #1063): the first visit (where Tessa meets her), the visits while she lives, the quiet news, the farewell in the empty house and... |
| beppe_boog.js | 110 | The Beppe arc at run time (issue #1063): the phase of the house derived from the story state and the per-save marks (beppe_boog_rules.js), the invitation, th... |
| beppe_garden.js | 899 | The Beppe tribute (issue #832): the last bench of Grunn on the western verge, a small direction sign to Kollum, and Beppe's house with its garden just inside... |
| beppe_gesprek.js | 99 | The conversation panel of the Beppe arc (issue #1063): a text scene in the same panel as the text jobs (choicepanel.js), in a warm accent. |
| beppe_rules.js | 390 | Pure rules of the Beppe tribute (issue #832): where the place stands and what counts as one visit. |
| beppe_texts.js | 79 | Player-facing text for the Beppe tribute: a fictional Frisian grandmother ("beppe" is the Frisian word for grandmother, a role name, not a real person). |
| beppe_visit_rules.js | 229 | Pure rules of a visit to Beppe's house (issue #1063): when the house opens, which act the player has reached (so no beat runs ahead of the story), which beat... |
| beppe_visit_texts.js | 105 | Player-facing text for a visit to Beppe's house (issue #1063). |
| berend_bakkie.js | 6 | Berends bakkie: één voertuigdefinitie voor de scène (cutscenemodels.js, prop 'bakkie') en de missie (M01, missions_nieuw.js), zodat de speler in de scène het... |
| bermgroei.js | 97 | Ruig gras en riet langs de sloten van de kaart (#1884): op het Groninger land staan de slootkanten tot kniehoogte en hoger vol, en zonder die randen is een v... |
| bermgroei3d.js | 106 | De tekenlaag van het ruige gras langs de sloten (bermgroei.js): één instanced mesh, opnieuw gevuld als je een eind verder bent. |
| bewegenlive.js | 72 | Bewegen is plezier, deel 2 (#1667): de polsstok en het zweven aan de speler gehangen. |
| bewegingmachines.js | 69 | Epic #1540: één statemachine-vorm voor mens, voertuig en dier. |
| bewegingrules.js | 149 | Fietstrucs en klimmen (#207): pure regels, geen DOM en geen THREE (scripts/bewegingrules_test.mjs). |
| bewegingsbonus.js | 8 | De huidige bewegingsbonus van deze speler (collectrewards.js bewegingsBonus), zodat player.js hem leest zonder de hele verzamelketen te importeren. |
| bezit.js | 226 | Het bezit van de speler (epic #1095, #1097; ontwerp docs/BEZIT-21-11.md 4.1): percelen en panden als compacte ID-verzameling met een kleine toestand, nooit p... |
| bezitbedrijven.js | 139 | Bedrijven (ontwerp docs/ontwerp/BEZIT-UI-24-11.md, onderdeel d): links je panden (naam, soort, per dag), rechts het detail met de beste volgende stap (renove... |
| bezitbeheer.js | 52 | De 'beheer in het pand'-interface van Bezit (epic #1095, #1102) voor de interieurs-epic (betreedbare panden): wie een pand betreedt dat van de speler is, vra... |
| bezitchain.js | 217 | De koppeling van de productieketens aan het bezit (epic #1095, #1103; ontwerp docs/BEZIT-21-11.md 5.6): wat jouw percelen en je vee als grondstof leveren, we... |
| bezitcoop.js | 125 | Samen spelen voor Bezit (epic #1095, #1104; ontwerp docs/BEZIT-21-11.md 10, optie A met een zachte claim). |
| bezitdifficulty.js | 24 | Dunne adapter tussen Bezit en de moeilijkheid (#800, branch moeilijkheid-21-11, difficulty.js): zolang die module er niet is blijft alles neutraal (factor 1). |
| bezitevents.js | 273 | Gebeurtenissen van Bezit (epic #1095, #1103; ontwerp docs/BEZIT-21-11.md 5.8): droogte, stortbui, mierenplaag, wespen, machine kapot, ziek vee, de Inspectied... |
| bezitexclusionctx.js | 56 | De context voor de uitsluitlijst van Bezit (businessexclusion.excluded): voorzieningen, missiedoelen en je eigen huis uit de lopende wereld. |
| bezitframe.js | 70 | Het kader van Land en bedrijf (ontwerp docs/ontwerp/BEZIT-UI-24-11.md, stap 3): de kopband met vier waardeplaatjes (geld, totale waarde, per dag, aandacht) e... |
| bezitgate.js | 69 | De poort van Bezit (epic #1095, #1099): wanneer welke tak openstaat. |
| bezithash.js | 27 | Vaste ruis voor de Bezit-modules (epic #1095, #1102 en #1103): een kleine FNV-hash met Math.imul uit tekst en getallen, 0 tot 1. |
| bezithooks.js | 34 | Twee kleine haken tussen de boerderij en Bezit (epic #1095, #1103), zodat boerderij.js, farmstaff.js en boerderijlive.js niets van Bezit hoeven te importeren... |
| bezitinterior.js | 117 | Bezit in de interieurs (epic Bezit #1095, #1102; epic Interieurs): vult de haken van interiors.js `assignInteriorHooks({ owned, manage, homeStyle })` met het... |
| bezitkaart.js | 40 | De kaartminiatuur van Land en bedrijf: een kleine SVG met de omtrek van je percelen, de kleur van de stand en een letter erbij (kleur is nooit het enige). |
| bezitklussen.js | 44 | De strook "Nu te doen" van Land en bedrijf: klussen met een dringendheid (nu, vandaag, later), uit de aandachtspunten van holdingsmodel.js plus de vergunning... |
| bezitkoop.js | 97 | Te koop (ontwerp docs/ontwerp/BEZIT-UI-24-11.md, onderdeel e; sinds UI versie 2 een kaart met spelden): percelen, panden en woningen met de soort als keuze, ... |
| bezitlive.js | 1022 | De haken van het spel naar Bezit (epic #1095, #1098/#1099/#1100): houdt het bezit van deze speler bij in de eigen opslag (gde-bezit-v1, per speler, nooit in ... |
| bezitmarker.js | 136 | De markeringen van Bezit in de wereld (epic #1095, #1100): welke percelen en panden een paal met een bord krijgen, en wat er verandert tussen twee keer. |
| bezitmarker3d.js | 106 | De palen van Bezit in de wereld (epic #1095, #1100): een paal met een bord (naam en stand, zeefdrukstijl) op het binnenpunt van je percelen en een bord met "... |
| bezitnet.js | 264 | Het netwerktransport van de Bezit-claims (epic #1095, #1104) over het bestaande JSON-gebeurtenissenkanaal van Samen spelen (coopnet.js handleEvent, body.k ==... |
| bezitnews.js | 113 | "Nieuws van het land" (epic #1095, #1103; ontwerp docs/BEZIT-21-11.md 5.8): zet de gebeurtenissen van bezitevents.js om in wat er met jouw bezit gebeurt: opb... |
| bezitoverzicht.js | 68 | Het Overzicht van Land en bedrijf (ontwerp docs/ontwerp/BEZIT-UI-24-11.md, onderdeel a en b): een portfolio van kaarten (land, bedrijven, snackwagen) met een... |
| bezitplaat.js | 13 | De waardeplaatjes van de kop van Bezit (Land en bedrijf, Spullen en Garage hebben dezelfde kop, ontwerp docs/ontwerp/BEZIT-UI-24-11.md). |
| bezitprijs.js | 87 | Prijsmodel, bodem en namen van percelen voor Bezit (epic #1095, #1097; ontwerp docs/BEZIT-21-11.md 4.3 en 4.5). |
| bezitrendement.js | 77 | Rendement van een koop: wat een perceel of pand per dag oplevert en na hoeveel dagen het terugverdiend is. |
| bezitui.js | 512 | Het menu Bezit (epic #1095, #1099): de onderdelen Overzicht (beheerscherm met aandachtspunten, percelen, bulkacties en personeel), Bedrijven (je panden en de... |
| bezitvelden.js | 170 | Boerderij > Velden en Team (ontwerp docs/ontwerp/BEZIT-UI-24-11.md, onderdeel c): links de kaart met de kleurtaal van de velden en de lijst met vinkvakken, r... |
| bezitwaarden.js | 31 | De waarden in de kop van Land en bedrijf (ontwerp docs/ontwerp/BEZIT-UI-24-11.md): geld, totale waarde, per dag en aandacht. |
| bezitwoningen.js | 75 | Het woningbord in het Bezit-scherm (#1409, golf 10): de laag tussen het Te koop-tabblad (bezitui.js) en de pure woningmarkt (woningaanbod.js, woningmarkt.js,... |
| bezitworldhooks.js | 57 | De haken van Bezit naar de wereld (epic #1095, #1101): de boerenregels van Tessa bij een gebeurtenis (tessarules.js) en de dagrapportage voor de zichtbare we... |
| bezorgstatus.js | 65 | De HUD-stand van de maaltijdbezorger (#985): puur, geen DOM en geen THREE (scripts/bezorghud_test.mjs). |
| bietenhal.js | 153 | A1 Bietenoogst (AAA-upgradeplan): de aankomst bij de Suikerhal. |
| bietenrules.js | 103 | Bietenoogst (#393): de bietentijd als bijbaan. |
| bigmoment.js | 527 | Big moments (#996, ADR 0040, DESIGN_SYSTEM.md "Big moments"): the four moments that get the full screen print treatment. |
| bijbaan_aaa.js | 74 | AAA-upgrade van de bijbanen (AAA-upgradeplan, BB-rij en BB-weg): één regelkaart per bijbaan, uit de eigen tagline van de baan, zodat de speler het doel, de r... |
| bijbaananker.js | 34 | Startplek van een bijbaan aan de weg (#192), puur en Node-safe: eerst bij het streekhart, dan ruimer, en als daar nog geen weg geladen is (de streek ligt bui... |
| bijbaanhulp.js | 65 | Samen spelen (#683): de hulpjes van een meespeler bij de vijf herhaalbare banen die nu een helper-rol hebben: cabaret (mede-optreder), loket (tweede balie), ... |
| bijbaanklok.js | 24 | Meer tijd (hulpoptie, assist.js) voor de klok van een bijbaan: de taxiklok, de warme maaltijd van de bezorger, de krantenwijk. |
| bijbaanregels.js | 390 | Tien nieuwe bijbanen als pure regels (#192): elk met eigen mechaniek, regio, verzonnen bedrijf en uitbetaling. |
| bijbaanstem.js | 50 | Samen spelen (G17, #1460): een bijbaan met meerkeuze laat wie J zei meestemmen, met dezelfde stemregel als een verhaalkeuze (#686, coopgroep.js stemKeuze): d... |
| bikefeel.js | 103 | Het fietsgevoel van de speler (G49, besluit eigenaar 11-12): licht en wendbaar. |
| bikerider.js | 76 | Een fietser van de fiets slaan (#944): de regel tussen combat.js (de melee-treffer) en pedestrians.js (de echte worp, throwRider). |
| bikespeaker.js | 89 | Fietsers met een Bluetooth-speakertje (#401): af en toe draait een NPC-fietser een nummer uit de eigen bibliotheek (de G-Music-records van de radio). |
| binnenset.js | 160 | "Echt binnen" voor de binnensets van missiestappen (#956, ontwerp: docs/BINNENSETS-21-11.md). |
| binnenvaartketen.js | 30 | De vrachtketen op het water (#1376, #1379): een lading die een medespeler je liet brengen (freightchain.js, kind 'water') vaar je zelf met het binnenvaartsch... |
| binnenvaartrules.js | 233 | Binnenvaartschip als baan (#1376, W3): de regels van De Drie Zusters op het Van Starkenborghkanaal. |
| birds.js | 126 | The pigeon flock (instanced bodies and wings), shared by the intro montage, the trailer and the pigeon story mission. |
| blackframe.js | 112 | Black-frame check for testers and perf runs (?zwartcheck, or window.__blackCheck = true from a script). |
| blockregels.js | 67 | Leaf: blokkeren bij melee (#492). |
| blokseinen.js | 158 | Blokseinen (#492): een baanvak tussen twee seinen is bezet zolang er een trein in staat, dus krijgt de volgende trein rood. |
| boardfocus.js | 22 | 29-11 (instappen): welke E-actie wint als een voertuig en iets anders (praten, oppakken, winkel, straatleven) tegelijk binnen bereik zijn? Puur, zonder DOM e... |
| boardfocusrun.js | 29 | 29-11 (instappen): de uitvoerkant van boardfocus.js. |
| boarding.js | 218 | In- en uitstappen bij halte en perron, één systeem voor bus en trein (wens eigenaar 23-11). |
| boarding3d.js | 353 | Wachtenden en in- en uitstappers bij bushaltes en perrons, getekend (wens eigenaar 23-11). |
| boardquad.js | 46 | The two quads of a place name board or signpost (streetfurniture3d.js rebuildBoards), pure. |
| boatahead.js | 38 | The bridges a boat meets on its heading (#180): the live source of the boat layer in missionmap.js. |
| boatcareer.js | 146 | Water (#1376, bijbel 28-11 deel 2 hoofdstuk 4): de loopbaan van de rondvaart en de binnenvaart bij Noorderspoor Water. |
| boatdeck.js | 70 | Waar Tammo en Tessa op een boot staan of zitten in een scène (missionstory.js boatStage, cutscenes_akte1.js quickScene): puur, zonder THREE, zodat een test d... |
| boattypes.js | 210 | Boat types on Grunn's canals: driving specs (v.model, name stays 'boat' so every isBoat code path keeps working; `kind` picks the hull, the seats and the lig... |
| boatwake3d.js | 338 | Boat wakes: foam laid down in the world behind the stern (so it stays where the boat was, not glued to the hull), spreading into a Kelvin V with two arms tha... |
| boatwakemask.js | 27 | Wake foam stays out of the hull (#boot-water 29-11): the foam sheets lie a hand above the water, which is higher than the deck of a scull, a board or a kayak... |
| bobbadge3d.js | 26 | Zwevende plekbadges als één InstancedMesh (v077, #1460): een vierkant dat als een sprite naar de camera kijkt en in de vertexshader op en neer deint (aPhase ... |
| boerderij.js | 528 | Eigen boerderij (#415): percelen met gewassen die groeien in speltijd, werk in vaste stappen (ploegen, cultiveren, zaaien, bemesten, spuiten, oogsten, afleve... |
| boerderijcontracten.js | 233 | Leveringscontracten op de boerderij (#492): per speldag een vast aanbod per gewas, bovenop de dagmarkt van gewasmarkt.js. |
| boerderijdag.js | 52 | #669: de dagelijkse keuze van de boerderij in één beeld. |
| boerderijgast.js | 189 | Samen spelen (#434): een gast werkt op zijn eigen akker, in de wereld van wie het spel opende. |
| boerderijlive.js | 537 | Eigen boerderij (#415): de haken van het spel naar boerderij.js. |
| boerderijui.js | 667 | Eigen boerderij (#415): het onderdeel Boerderij van het pauzemenu. |
| boerderijwereld.js | 1822 | Het werk met je eigen machines in de wereld (#415, stap 2): je erf (huis, schuur, silo, dieselvat) met je trekkers, maaidorser en laadmachine op de machinepl... |
| boerrang.js | 64 | De rangen van de boer (#1373, audit B3): wat elk niveau van het vak Landbouw opent. |
| boerstory.js | 60 | Het verhaal rond de boer (#1373, audit B2 en B4): het bezoek aan hoeve Zeldenrust (N5, Oom Hindrik en Tante Aaltje) en daarna de akte bij de notaris (N5.2), ... |
| boerstoryrun.js | 62 | De akte bij de notaris (N5.2) en de schenking van hoeve Zeldenrust spelen (#1373, audit B2/B4): wacht op een rustig moment na het bezoek aan de hoeve (N5), s... |
| boot.js | 10 | Eerste instap: eerst opslag (storagekeys, oudmigratie, IndexedDB-slotopslag) en per-save voortgang gereed maken, daarna pas main.js dynamisch importeren. |
| bootinterieur.js | 351 | De indeling van de stuurhut of roef van een boot (#847), in scheepscoördinaten: +x is vooruit (naar de boeg), +z is stuurboord (rechts), y is de hoogte boven... |
| bootinterieur3d.js | 327 | Het interieur van de boten met een roef of stuurhut in beeld (#847, uitbreiding op de LOD-interieurs van #833): de betimmering van de rondvaartboot, een sloe... |
| bootplek.js | 56 | Reizen met de boot (#438): waar komt een boot neer als je met de kaart springt of met de boot ergens aankomt? Puur: geen three.js en geen wereld. |
| bootstoot.js | 20 | A bump of a boat against a quay, a pier or another boat (kwaliteitsronde 0.70, #1460): the same rule as the Rondvaartgids (sidejob_rondvaart.js): the speed f... |
| borderplaces.js | 70 | Neighbour villages on the maps (#237): the towns and villages just outside the province from game/borderplaces.json (scripts/world/fetch_border_places.py, Op... |
| botaudio.js | 72 | Spelbot (#186) audio tap, only with ?autoplay: an analyser on whatever reaches an AudioContext's destination (rms and peak, for silence and clipping) and a l... |
| botlogic.js | 1315 | Pure logic of the Spelbot (issue #186): the status schema, the goal follower's steering, stuck detection, the replay format and the run report. |
| botsautowedstrijd.js | 245 | Samen spelen (#1581, #443): de botsauto's van kermisbaas Jan met meer spelers tegelijk. |
| breakables.js | 1137 | Breakable street props. |
| bridgefixes.js | 86 | Corrections of the vertical profile of single bridges (game/bridge_fixes.json, one entry per OSM way id with the reason and the source), the way game/vaarnet... |
| bridgehit.js | 117 | Ships against bridges (#9): pure rules, no scene and no world. |
| bridgehitworld.js | 145 | Ships against bridges in the world (#9): the rules are in bridgehit.js. |
| bridgerails.js | 189 | Bridge railings: one list of 2 m railing sections per bridge way, shared by streetclutter.js (which draws each section as a breakable 'bridgerail' prop) and ... |
| builderhooks.js | 244 | The F1c hooks of the world builder (worldbuilder.js registerHook; run per tile by scripts/world/build_corridor.mjs): trees and green (docs 2.15) and street f... |
| buildingcap.js | 65 | Height limits per building type (issue #179). |
| buildingdetail.js | 401 | Building detail package (v077-x, "meer polygonen" for houses and shops): what sits on top of the facade detail of models3d_buildings.js buildDetailGeometry. |
| buildingfade.js | 106 | De dither-overgang tussen een detailgebouw en zijn kopie in de verre laag (23-11, centraal LOD-systeem). |
| buildingheights.js | 129 | Building heights and roof shapes (docs/PROVINCIE-PLAN.md 0.1): the fallback chain from measured to guessed, and what the renderer makes of it. |
| buildinghit.js | 46 | Ligt een punt in een gebouwvoetafdruk? Zuiver (alleen util.js): de router (routing.js) en de 3D-routelijn (pathlane.js) delen dezelfde toets, zonder dat de s... |
| buildingprofile.js | 363 | Het gebouwprofiel (#1504, docs/GEBOUWEN-REALISME.md): per pand wat de generator moet tekenen, afgeleid uit de rijvelden die de wereldbouw uit openbare bronne... |
| buildingtype.js | 179 | Het soort en de stijl van een pand uit de BAG (#1504, ADR 0070). |
| buildsyncband.js | 27 | Incrementele gebouwsync (#1759, #1758): rijdend liep syncBuildingsPass elke frame opnieuw over ~2000 gebouwen (afstand, Set, gevellus, een query die een lijs... |
| bukken.js | 33 | Bukken met een tik (#1616, A066). |
| bumpercar3d.js | 57 | De botsauto van de kermis (#389), het model: een ovaal chassis met een rubberen rand rondom, een lage motorkap met koplampen, een stoel, een stuur op een kol... |
| busbestuur.js | 154 | Bediening van een lijnbus (#444, #396): deuren open en dicht (toets O), kneel (toets K), de halteknop van een reiziger (een verzoek om uit te stappen) en de ... |
| busbestuurhud.js | 133 | De bediening van de bus in het spel (#444): O deuren, K knielt, de halteknop-lamp en de prognose voor de volgende halte in het HUD-kaartje van busboard3d.js. |
| busboard.js | 133 | Lijnnummer en volgende bestemming op de bus (#160): de pure kant. |
| busboard3d.js | 184 | Lijnnummer en volgende bestemming op de bus (#160), de wereldkant: een LED-bestemmingsbord op de voorkant en zijkanten van elke bus met een lijn en de tekstk... |
| busbron.js | 81 | De bron van de bussen, in woorden (#922, live bussen als USP): zijn de bussen op de kaart echt (Live), of rijden ze het rooster van het spel (Rooster, de eig... |
| buscoop.js | 118 | Samen een bus rijden (#444, coöp): rollen, wie er deelneemt aan de dienst, kaartjes valideren en de beloning per halte. |
| busdienstplan.js | 49 | De dienstplanner van de buschauffeur (#1631, G14): bij de halte staat per dienst wat je kunt verwachten, zodat je kiest in plaats van gokt. |
| bushalte.js | 251 | Bushaltes in de wereld en een busdienst starten bij elke halte (#985, eigenaarsfeedback 20-11). |
| business.js | 372 | Bedrijven in Bezit (epic #1095, #1102; ontwerp docs/BEZIT-21-11.md hoofdstuk 3, 6 en 8): het pand-model (bedrijfstype uit pandsoort en winkelplek), de prijs,... |
| businessexclusion.js | 126 | Wat in Bezit niet te koop is (epic #1095, #1102; ontwerp docs/BEZIT-21-11.md 6.1): de uitsluitlijst met een reden in het Nederlands ("Niet te koop: ..."), no... |
| businesssatisfaction.js | 101 | Klanttevredenheid van een winkel in Bezit (#1102, besluit eigenaar 19-12). |
| businesssheet.js | 41 | Shared pieces of the sheets in the tab Bedrijven (ADR 0096): a tile with a picture, a card with one button, the header with choices and the step back. |
| businessstaff.js | 93 | Personeel van een bedrijf in Bezit (epic #1095, #1102; ontwerp docs/BEZIT-21-11.md 6.4): de kassier die er al stond blijft en wordt jouw medewerker, je kunt ... |
| businterieur.js | 166 | De passagiersruimte van een stadsbus (#444, #442, #847): rijen dubbele stoelen met een gangpad, haltestangen, een handrail boven het gangpad en plekken waar ... |
| businterieur3d.js | 440 | De passagiersruimte van de bus in beeld (#444, #442, #833, #847): stoelen, haltestangen, handrail en reizigers die zitten of staan, door de ramen en de open ... |
| buslive.js | 271 | Live bussen (#395, #922), de bedrading: de stand van de echte bussen bijhouden, de uitzetter uit Instellingen respecteren en de opvraag doen (in Electron via... |
| busmap.js | 140 | De live bussen op de kaart (#922): de echte busposities zijn de USP, dus ze staan met hun dienst en lijn op de minikaart en de grote kaart, met een eigen ico... |
| busmelding.js | 30 | De rustige HUD-melding bij de eerste live bus (#922): "Live bus: lijn 3 rijdt hier nu echt, richting ...". |
| busride.js | 285 | Een lijnrit als toestandsmachine (#15): de bus volgt een busroutes.js-lijn langs de haltes volgens de dienstregeling van busservice.js. |
| busroutes.js | 311 | Buslijnen als routemodel (#80): een lijn is een gekettinkte polylijn met haltes op boogafstand, en een rit (runner) die er heen en weer of rond overheen gaat. |
| busservice.js | 104 | Bus-sim bovenop busroutes.js (#15): dienstregeling, punctualiteit, in- en uitstappen en de score van een rit. |
| busstatus.js | 69 | De HUD-stand van de bus-bijbaan, stadsbus lijn 3 (#985): puur, geen DOM en geen THREE (scripts/bushud_test.mjs). |
| busstop.js | 105 | Halteren van een lijnbus in het verkeer (wens eigenaar 23-11): afremmen, aan de stoeprand bij de halte stoppen, deuren open, wachten, knipperen en weer invoe... |
| busvoorval.js | 31 | Voorvallen in de bus (#1631, mensen in het OV): af en toe gebeurt er bij een halte iets kleins in de bus, zodat de lijn leeft. |
| busy.js | 64 | The one "is the player busy" gate. |
| buurtgroet.js | 43 | #1679 (vervolg van #1642): de straat kent je naam. |
| buurtmix.js | 131 | Het karakter van een buurt uit echte cijfers (CBS Wijk- en Buurtkaart 2024, PDOK, CC BY 4.0; game/data/buurtprofielen.json, scripts/world/build_buurtprofiele... |
| cabin3d.js | 445 | De cabine van een auto, bestelbus, vrachtwagen, trekker, helikopter, vliegtuig of machine van buiten gezien (#389, #442, #833, #847): vloer, binnenwanden, st... |
| calendar.js | 283 | The game's calendar: one Groningen summer, 2026 (docs/verhaal/KALENDER.md). |
| calendarday.js | 172 | Today in the game (calendar.js has the calendar itself): world.calendar = { day, seen }. |
| camerahouder.js | 28 | Eén houder per camerastand (P28, robuustheidsaudit B3): wie world.cameraOverride zet, noemt zich (bron) en laat alleen los wat hij zelf zette. |
| cameranear.js | 65 | Het near-vlak van de spelcamera (#917). |
| camerapath.js | 144 | Camera paths for cutscenes, free of DOM and three.js: poses use map coordinates (x/y on the map, z = height in metres). |
| cameraplan.js | 94 | De vaste regels van de volgcam, los van three.js en van de DOM (#463). |
| camerarecenter.js | 20 | Terugdraaien van de camera achter een voertuig, instelbaar (#1616, A075). |
| cameraroof.js | 24 | How high must a cinematic camera at (x, y) be to stay clear of the roof it hangs over? Used by the cutscene camera guard in scene3d.js (guardCinematicCamera)... |
| camerastand.js | 29 | C in a vehicle walks through the camera distances (golf4-g1, audit voertuigen B7): normal, far (for the ring road), close (for an alley), first person, and b... |
| camguard.js | 125 | Camerabescherming voor cutscenes (aaa30, eis 2): de cutscene-camera gaat nooit door een gebouw, boom, voertuig of ander object, ook niet tijdens een beweging... |
| camjumplog.js | 35 | De camera-logger (#1553): een kijkhoek die in één beeld meer dan 30 graden verspringt, wordt met een momentopname bewaard (alleen lokaal, in een ringbuffer; ... |
| camlean.js | 56 | Camera-lean in bochten en een kleine FOV-opening bij driften (game feel, #985). |
| cammath.js | 123 | Hier en daar een blok uit de grote bestanden (#497): de pure camera-meetkunde van scene3d.js. |
| cammotion.js | 55 | De beweging van de volgcamera als pure functies (#1553: de camera verspringt soms bij tegelijk kijken en lopen). |
| camprops.js | 37 | Where does the follow camera's ray hit a tree trunk or a solid street prop? Split off scene3d.js so that file stays under its line budget (#1460, after #1459). |
| camsafe.js | 19 | Vangnet voor de volgcamera (#1449): staat de camera laag in de voetafdruk van een gebouw terwijl de speler buiten staat, dan zit hij in de gevel (het scherm ... |
| canopies3d.js | 249 | OSM building=roof footprints are open canopies (market roofs, station and square shelters). |
| canvastex.js | 78 | The one canvas-to-texture helper: a w x h canvas, drawn once by draw(ctx, w, h), as an sRGB texture. |
| carbid.js | 791 | Carbid schieten, the Groningen New Year's bang, on a meadow off the Beijumerweg between Beijum and Zuidwolde. |
| carbidintro.js | 210 | De intro van carbidschieten (24-11, feedback eigenaar: "in de cutscene van het carbidschieten is totaal niet te zien dat het carbidschieten is"). |
| carbidprops3d.js | 173 | Carbidschieten (24-11, feedback eigenaar: "totaal niet te zien dat het carbidschieten is"): de bouwers van de props op het carbidveld van boer Roelf. |
| carbidrules.js | 25 | De pure regels van het carbidschieten (carbid.js): hoeveel gas een melkbus geeft bij een scheut water, hoe het gas oploopt en wegzakt, en welke medaille een ... |
| carbidset.js | 193 | Het erf van boer Roelf bij het carbidveld (24-11, feedback eigenaar: "totaal niet te zien dat het carbidschieten is, en die staat ook in een totaal kaal weil... |
| cardlines.js | 79 | What Tammo or Tessa (whoever you play) says out loud when a HUD card shows (hudcards.js). |
| cardlog.js | 20 | #801: het tekstlog van HUD-kaarten. |
| cardtime.js | 23 | Hoe lang een HUD-kaart blijft staan (#801): puur, zodat scripts/cardtime_test.mjs het kan controleren. |
| career_chains_data.js | 209 | Loopbaanketens (#1393, 29-11): bij elke stap van de 40-uurinhoud (de voorvoegsels h3x, h4y, h5y, h6x, h7x, h8x, h9y, h10x, h11y, h12y, h13y, h14y, h15y, h16y... |
| career_chains.js | 55 | Loopbaanketens (#1393, 29-11): de vlag 'dieper' per speler en de poort die de verhaallijn daarmee ongehinderd houdt. |
| career_choice_data.js | 106 | Loopbaan-keuzemomenten: de koppeltabel die stap-IDs naar loopbanen en keuzemomenten wijst (#1393, 29-11). |
| career_choice_save.js | 145 | Loopbaan-keuzemomenten: opslag per speler (#1393, 29-11). |
| career_choice_ui.js | 332 | Loopbaan-keuzemomenten: UI - keuzekaart en Overzicht-sectie (#1393, 29-11). |
| career_choice.js | 195 | Loopbaan-keuzemomenten: wanneer ze verschijnen en hoe keuzes worden afgehandeld (#1393, 29-11). |
| career_early.js | 122 | Vroege loopbaanstart (#1393, 29-11): boeren of voetballen kan de speler zelf al kiezen vanaf het Loket (M03), in plaats van pas bij akte 2 (T1). |
| career_hub.js | 206 | Overzicht > Loopbanen (#1393, 29-11): per loopbaan de rang en de volgende stap, de bedrijven van de speler en wat er nu bezig is. |
| careerbeats.js | 55 | Loopbaanmomenten (inspiratie A6 en A19): bij het begin van een loopbaan een "vraag van de dag" (Tessa of Tammo stelt een vraag over het vak, de ander antwoor... |
| careercrewround.js | 91 | Samen bij loopbanen (#1380): de wedstrijd- en oogstkant van het gezelschap (loopbaansamen.js, loopbaansamennet.js). |
| careerdebut_football.js | 161 | De invalbeurt (#1374, taak V2, bijbel 28-11 deel 02 bij 2a): de aanleiding van de voetbalcarrière als scène. |
| careerdebut.js | 338 | De begincutscenes van twee carrières (22-11, docs/CARRIERESCENES-22-11.md): het begin van de voetbalcarrière (de eerste training bij de club van de Talentenk... |
| careerdebutrun.js | 174 | De begincutscenes van de voetbalcarrière en van Bezit, het afspelen (22-11, docs/CARRIERESCENES-22-11.md). |
| careermodel.js | 76 | Het model achter het Loopbanen-overzicht (menu-ronde 21-11, #1010): elke loopbaan als kaart met niveau, voortgang, de volgende beloning en een duidelijke hoo... |
| careertimeline.js | 67 | De loopbaan-tour als tijdlijn (DS3, 21-11): de carrière-tour van Tammo en Tessa als route door de negentien loopbanen, in de volgorde waarin het verhaal ze n... |
| careertour.js | 62 | De carrière-tour (verhaalkern 21-11): Tammo en Tessa proberen allerlei loopbanen om een plekje in de wereld te vinden. |
| carillon.js | 167 | Carillon in de Martinitoren: at the foot of the tower on the Grote Markt the carillonneur lets you play the bells. |
| carillonrules.js | 113 | Carillon in de Martinitoren: the rules of the bell-playing minigame (pure, no DOM, no THREE, no audio; node-tested in scripts/carillon_test.mjs). |
| carinterior.js | 302 | Low-poly car interior for the first-person camera (#833) and the "Binnenin" film camera (V): dashboard, steering wheel, instrument pod, two front seats, a re... |
| carinteriorlayout.js | 318 | Layout of the car interior (dashboard, wheel, seats) in vehicle-local metres: +x forward, +z right, y up from the ground. |
| carjackvictim.js | 139 | Autodiefstal (#49): wat de bestuurder doet nadat hij uit zijn auto is gehaald. |
| carrieresfeer.js | 243 | Sfeer per loopbaan (#492): elk vak krijgt een eigen kleurvlak, motief en icoon in de loopbaan-UI, zodat een boerderij anders voelt dan een perron of een piste. |
| casework.js | 211 | Three small text jobs for the Stad (batch 2): "BOA voor een dag" (write the fine the invented rulebook asks for), "Dossier naar de rechtbank" (carry a file t... |
| cashvan.js | 81 | Geldwagen overvallen: a Poen Express van from traffic that is blown open (wrecked) drops a money bag. |
| castoutfits.js | 113 | De kleding van de verhaalcast, afgeleid uit het personageblad (#1366): het veld `look` van elk dossier (characterdossiers*.js) zegt wat iemand draagt ("bakke... |
| castskin.js | 7 | De huidtint van de twee hoofdpersonen, op één plek (#1516): de wereld en de scènes (models3d_people.js) en de Samen-spelen-figuren (coopplayers.js) gebruikte... |
| chaintrucks.js | 114 | De zichtbare vrachtwagens van een productieketen (Bezit, epic #1095, #1103; docs/BEZIT-21-11.md 14.2): een AI-chauffeur brengt grondstof van je percelen naar... |
| chaintrucks3d.js | 77 | De zichtbare vrachtwagens van een productieketen in de wereld (Bezit, epic #1095, #1103): een chauffeur rijdt grondstof van je percelen naar je verwerker en ... |
| channelemblems.js | 99 | The emblem of every radio channel (kwaliteitsronde 0.70, F3q): one flat badge per channel in the screen-print style of the design system (DESIGN_SYSTEM.md: a... |
| chaptermilestones.js | 47 | De mijlpaal van elk hoofdstuk als data (bijbel 28-11, deel 1 par. |
| characterdossiers_base.js | 147 | Character dossiers (casting cards), the base: schema, helpers and the pure rules. |
| characterdossiers_bible.js | 406 | Dossiers: the figures of the story bible of 28-11 (docs/verhaal/bijbel-28-11/01-verhaal-en-personages.md, 2.2) that had no casting card yet: neighbours and r... |
| characterdossiers_gebied2.js | 93 | Dossiers: de bijfiguren van gebied 2 (19-12): de stad Groningen (#1383) en het Westerkwartier en Gorecht (#1384). |
| characterdossiers_leads.js | 252 | Dossiers: the two leads and the core cast around them (Rikus, Jelle, Oma Trijntje, Mem, Beppe). |
| characterdossiers_minor.js | 434 | Dossiers: minor and cameo figures (side jobs, roles with a fixed job, the Ommeland, radio and media), the family around the duo (mostly offscreen), the candi... |
| characterdossiers_relations.js | 207 | Dossier relations: every relation is declared ONCE as an edge (A to B and B to A are derived, so they can never disagree; see characterdossiers_base.js edge/... |
| characterdossiers_story.js | 369 | Dossiers: the supporting cast of the story (allies, helpers and Jelle's people). |
| characterdossiers.js | 34 | Character dossiers: one casting card per character, the single source for who they are. |
| characters.js | 309 | The cast for the pause menu's Verhaal › Personages: who they are, their best-known line, what they are to Tammo and Tessa, the missions you play with them an... |
| chaserlook.js | 75 | Achtervolgers (eigenaar, 22-11: "de achtervolger is gewoon een auto"): welk uiterlijk, welk gedrag en welke kaartmarkering een achtervolgende wagen krijgt, p... |
| cheatlist.js | 100 | Streken (cheats): the list, as pure data, and which ones a story position unlocks. |
| cheatmods.js | 46 | The live effect of the streken (cheats.js sets it each frame), read by the few systems they touch. |
| cheats.js | 360 | Streken (cheats): what is unlocked and switched on, per save and for good, and what each one does to the game each frame. |
| cheatsui.js | 161 | Pauzemenu › Cheats: the cheats as rows in the menu's own style (switches, quiet buttons, ??? for the locked ones, folded away). |
| cheatsuilogic.js | 33 | Pauzemenu › Cheats, the pure part (#161): browsing a row never changes a cheat. |
| choicepanel.js | 121 | A small text panel at the top centre for the text jobs (casework.js): a kicker, the case, up to three numbered answers and one line of key hints. |
| churchplan.js | 181 | Church plan from the building outline (BAG): the church kits (landmarkkit.js church()) used to be a box of the outline's minimum rectangle with a tower and a... |
| cinedrive.js | 93 | Scripted cars in the trailer and the intro montage: smooth paths and road height for cars that are placed by position every frame instead of driven. |
| cinehide.js | 69 | #964: auto's en boten die door een cutscene heen rijden. |
| cinelens.js | 120 | #1426/#1324 (S8b, kwaliteitsronde 0.70): de lens vrij van de wereld in een film. |
| cinelimit.js | 42 | How long the safety watch gives a running cinematic before it calls it stuck: the scene's own declared duration plus a margin, under a fixed cap. |
| cinematics.js | 1766 | What cinematics.js asks of respawn.js and scene3d.js comes in through setCinematicLinks (respawn.js and main.js call it), so it imports neither (#108). |
| cineshots.js | 145 | Regie-sjablonen voor cutscenes (#955 #956): benoemde cameravoorstellen op de shotgrammatica van cutscript.js (ots, push, insert, cut), zodat een scène schake... |
| cinesub.js | 20 | Welke ondertitelregel staat er op tijd t? Puur, zonder DOM (cinematics.js en de test gebruiken hem). |
| cinetemplates.js | 278 | Sjablonen (bouwsteen G0b): startsein, finish-cinematic en camera- en voertuigsjablonen voor races en checkpointmissies (M05, M01, M15, M19, M26). |
| cityday.js | 112 | De lijm tussen de gewone dagen (dayroutine.js), de stadsreacties (citystate.js) en het spel (#1370, #1371): - bij een dagwissel voert de stad door wat de spe... |
| citydressing.js | 82 | De stad verandert zichtbaar (G44, #1499, besluit eigenaar 11-12): wat citystate.js als doorgevoerd rekent (een poster, een bord, een kraam, een bankje, een b... |
| citydressing3d.js | 150 | De stadsdressing in de wereld (G44, #1499): een poster, bord, kraam, bankje of buurtfeest dat citystate.js als doorgevoerd rekent (world.stadDressing, gezet ... |
| cityfinds.js | 102 | De verstopte eierballen van de stad als verzamelobjecten met een verhaal (G49, besluit eigenaar 11-12): per wijk 3 tot 5, elk met een kort verhaaltje of grap... |
| cityprops.js | 1060 | Ambient city life: benches, bins, bike racks, café terraces, market stalls, canal anglers. |
| citystate.js | 201 | De stadsstand per speler (#1371, bijbel 03 2.1) en de thuisstanden die daarop meegroeien (#1372, bijbel 03 2.2): het zuivere datamodel (geen DOM, geen wereld... |
| clearzone.js | 66 | Clear zones (issue #176): corridors where no pedestrians, traffic or loose props belong, such as the kart track at Kardinge. |
| clearzonesweep.js | 56 | Keeps the clear zones (clearzone.js) empty of people, traffic and props: a pedestrian is led out of the corridor, an AI vehicle is taken out of the world, a ... |
| climbrules.js | 196 | Klimtoren Zernike: the rules of the climbing tower (pure, no DOM, no THREE; node-tested in scripts/minigames2_test.mjs). |
| clipwrite.js | 31 | Tekst naar het klembord, met een vaste keten (benchmarkrapport 22-11: "Kopiëren werkte niet, Opslaan wel"): 1. |
| clockpace.js | 63 | Lange dagen, korte nachten (G44, #1499, besluit eigenaar 11-12): de klok loopt 's nachts sneller en overdag iets trager, zodat een speldag precies even lang ... |
| clocktext.js | 11 | The in-game clock as hh:mm (world.dayNight.hour); a leaf so the phone, the contacts and the pause menu need not import hud_panel.js for it (import cycle, #108). |
| clothing.js | 821 | Kleding (epic Kleding, 21-11): de logica. |
| clothingdata.js | 522 | Kleding (epic Kleding, 21-11): de gegevens. |
| clothinghair.js | 108 | Haar (de kapper) in het kledingsysteem: de gegevens. |
| clothingkit.js | 170 | Voetbalkleding (22-11, docs/VOETBALKLEDING-22-11.md): de niveau-tabel en het bouwen van een tenue uit gewone kledingstukken. |
| clothingpanel.js | 401 | Kleding (epic Kleding, 21-11): de menu's van de kledingwinkel en de kast, in de vorm van shopui.js (secties met items). |
| clothingpreview.js | 341 | The preview of ONE piece of clothing (owner 22-11: "I expect a preview of the piece itself per item, not of Tammo"). |
| clothingsfx.js | 31 | De geluiden van kleding (epic Kleding, ronde 4): kleding ritselt bij aan- en uittrekken, een rits bij een jas, het gordijn van het pashokje. |
| cloud3d.js | 87 | Wolken aan de hemel (#194, #195): een laag lage-poly wolkjes die met de camera meeloopt en langzaam rondtrekt. |
| cloudlook.js | 52 | Wolkenlaag (#194, #195): pure keuzes voor hoeveel wolken er hangen en hoe licht ze zijn. |
| cloudnoise.js | 54 | Wolkenruis (AAA-wereld 23-11): een kleine, naadloos herhalende ruistextuur die de hemelshader (sky3d.js) en het water (water3d.js) bemonsteren om echte, zach... |
| cloudshadow.js | 70 | Cloud shadows over the land (13-12, golf3-f4): the clouds of the sky shader (cloudsky.js) drift over a flat province, but the sun lit every field alike. |
| cloudsky.js | 73 | Wolkenlucht (AAA-wereld 23-11): echte, zachte wolken in de hemelshader, gedeeld met het water (die ze weerspiegelt). |
| clubui.js | 238 | De Club-kaarten (Bezit, epic #1095; voetbalcarrière #1113; Club-UI, ontwerp docs/ontwerp/CLUB-UI-24-11.md): het tenue als eigen kaart, het wapen en de kleure... |
| cockpit.js | 26 | #632: één cockpit-rand voor de bus, de heli en het vliegtuig: donkere plaat, sfeerrand en een maatlijn/patroon uit de bestaande sfeertabellen. |
| cockpitlayout.js | 256 | Cabine- en cockpitindelingen voor de trekker, helikopter, het vliegtuig en de landbouwmachines (#847), in voertuiglokale meters (+x vooruit, +z rechts, y omh... |
| collectrewards.js | 136 | Verzamelen geeft iets tastbaars (G38, besluit eigenaar 11-12): geheimpjes en verzamelplekken leveren naast geld ook een ding op. |
| collectrewardslive.js | 68 | De beloningen van verzamelen (collectrewards.js, G38) in het spel: tellen wat deze speler vond, de kleding in de kast leggen en een kaartje tonen bij een nie... |
| collision.js | 231 | Shared on-foot collision for everything that walks (player, companion, pedestrians, animals): building footprints - minus the passages that footways and stre... |
| combat.js | 659 | - |
| combateffect.js | 6 | Leaf: the weapon effect (muzzle flash, swing, squirt) of the moment, set by combat.js and read by scene3d.js and pedestrians.js; local state, not on world (#... |
| combatfeel.js | 80 | Shooting feel: how steady a shot is for the stance of the shooter, and the short hit confirmation over what a bullet of the player behind this screen touched. |
| companion.js | 941 | - |
| companionboard.js | 78 | Route and rules for the companion boarding a vehicle: walk to the passenger door AROUND the body (never through it), brake, open the door, then sit. |
| compileplanner.js | 61 | Planner voor shadercompilaties (#1046): verdeelt het voorcompileren van de scène in porties met een tijdbudget, zodat het laadscherm tussen twee porties kan ... |
| compiletarget.js | 9 | Which scene renderer.compile(obj, camera, target) takes its lights from. |
| concertlight3d.js | 113 | Concertlicht (v077, docs/SFEER-ONTWERP.md): een rig van volumetrische lichtkegels, kleurwisselende spots en rookwaas voor een podium (het podium van het Open... |
| containerplan.js | 231 | De plek van het containerlabyrint (M13) in de Eemshaven (#928, #1035). |
| containerterminal.js | 174 | De containerterminal van M13 in de Eemshaven (#928, #1328), als echte rekwisieten in de wereld: de missie stuurde je naar container 4471, maar op die plek st... |
| contexthints.js | 120 | Contextual hints (#201): the first time in a vehicle kind or a minigame, one short text card, each once per device (gde-hints-gezien). |
| controlhint.js | 86 | #824: één compacte, altijd zichtbare bedieningsregel voor de HUD tijdens een missie, bijbaan of achtervolging. |
| controls.js | 792 | The control scheme as data: which keyboard keys the player may rebind, the controller buttons per situation, and the labels for both. |
| controlsituation.js | 85 | De situatie van de besturing tijdens een treinrit (29-11, melding eigenaar: "de trein-UI blijft switchen qua controls"). |
| controlstiles.js | 110 | The first page of Systeem > Besturing (ADR 0096): eight tiles with a sign, a word and the key you use now. |
| convoy.js | 243 | De colonne van akte 5 (M23): de vrienden van Oma rijden achter de speler aan naar de Grote Markt. |
| convoyrules.js | 192 | De afstandsregels van de colonne (puur, geen imports: scripts/convoy_test.mjs). |
| coop.js | 109 | Mini-coöp (#95): lokaal, één scherm, één machine. |
| coopbeloning.js | 93 | Samen spelen (#448): beloningen per gebeurtenis. |
| coopbestuur.js | 469 | Samen spelen (#434): een gast bestuurt zelf een voertuig. |
| coopbezig.js | 50 | Samen spelen (#429): wie bezig is met een eigen activiteit (hengelen, boeren, pannenkoeken bakken, de beiaard) is zichtbaar voor de anderen. |
| coopbezig3d.js | 82 | Samen spelen (#429): wie van de andere spelers hengelt, pannenkoeken bakt of de beiaard speelt, staat in beeld met zijn hengel, pan of klepels in de hand. |
| coopbezit.js | 323 | Samen spelen (#449): je eigen voertuig of pand meenemen naar de wereld van een ander ("bezorgen en delen"). |
| coopbijbaan.js | 738 | Samen spelen (#452): bijbanen samen doen. |
| coopboot.js | 104 | Samen spelen (#434): een boot bij de gast beweegt glad. |
| coopbronnen.js | 24 | Samen spelen (#452): wat de host een gast laat zien aan tijdelijke rekwisieten en doelen. |
| coopbus.js | 172 | Samen een bus rijden, de lijm met het spel (#444, coöp): bij de gastheer (die de wereld draait) bepaalt dit wie er aan boord zit, laat een medespeler de deur... |
| coopcheckpoint.js | 27 | Samen spelen (#448): checkpoints. |
| coopclient.js | 182 | Samen spelen (#95): de spelerskant in het spel en de vaste personages, voor N spelers. |
| coopcut.js | 464 | Samen spelen (#95): cutscenes samen bekijken, ook de openingsscène van een nieuw spel. |
| coopdeel.js | 26 | Samen spelen (#448): verrekening. |
| coopduel.js | 73 | Samen spelen (golf2 p22b, #1583, #1585): de duels van Jelle na het verhaal (fierljeppen, de koe van Ome Jan, het skûtsje) doet elke speler zelf. |
| coopduelvoertuig.js | 88 | De boot of brommer van een gast in een duel van Jelle (golf2 p22b), voor de ANDERE spelers. |
| coopentities3d.js | 379 | Samen spelen (#95): de wereld van de host bij een gast, getekend. |
| coopextra.js | 1032 | Samen spelen (#428): de rest van de wereld van de host bij een gast. |
| coopextra3d.js | 574 | Samen spelen (#428): de rest van de wereld van de host bij een gast, getekend. |
| coopfigures.js | 70 | Samen spelen (#95): welke figuren van andere spelers staan in de wereld? Pure planning (geen three.js), zodat het testbaar is: coopfigures3d.js maakt, verpla... |
| coopfigures3d.js | 116 | Samen spelen (#95): de figuren van de andere spelers in de wereld. |
| coopfoci.js | 100 | Samen spelen (#429): spelers mogen uit elkaar. |
| coopgast.js | 318 | Samen spelen (#291): wat een gast mag doen, met een duidelijke regel per actie. |
| coopgastlokaal.js | 216 | Samen spelen (#291): wat een gast zelf op zijn eigen scherm doet terwijl de wereld van de host via het net binnenkomt. |
| coopgastneer.js | 178 | Samen spelen: een gast kan neergaan en staat fatsoenlijk weer op (kwaliteitsronde 0.70, S13; was S3 taak 4). |
| coopgate.js | 21 | Samen spelen (#95): de wachtkamer voor het begin van een spel. |
| coopgeluid.js | 35 | Samen spelen (#434): de geluidsregels die voor een gast net zo gelden als voor de host. |
| coopgezocht.js | 182 | Samen spelen (#434): een gezocht-niveau per speler. |
| coopglue.js | 135 | Dunne koppeling tussen coop.js (pure logica) en het spel (#95). |
| coopgroep.js | 253 | Samen spelen (#452): wat de spelers samen beslissen. |
| coophold.js | 95 | Samen spelen (#95): het scherm als een andere speler wegvalt. |
| coophostwissel.js | 360 | Samen spelen (#439): het spel overdragen aan een andere speler. |
| coophostwisselnet.js | 712 | Samen spelen (#439): het spel overdragen, de koppeling met de wereld en het netwerk. |
| coophostwisselwereld.js | 157 | Samen spelen (#439): de haken tussen het overdragen en de wereld van het spel (deps van coophostwisselnet.js). |
| coophud.js | 234 | Samen spelen (#95): de kleine stukjes beeld rond een sessie. |
| coophuizen.js | 73 | Samen spelen (#1561): op bezoek bij het veilige huis van een medespeler. |
| coopidentiteit.js | 34 | Samen spelen: één identiteitstabel voor de online-avatar en de partnerlabels (#636). |
| cooploadrules.js | 62 | Laden tijdens Samen spelen (#492): één vaste volgorde, en die is de hele afspraak. |
| coopmeedoen.js | 275 | Samen spelen (#429): iedereen kiest zelf of hij meedoet met de opdracht van de gastheer. |
| coopmissie.js | 303 | Samen spelen (#452): de opdrachtstand per groep. |
| coopnet.js | 2988 | Samen spelen (#95): koppelt de netwerksessie (net/hub.js, net/session.js) aan de wereld, in de stijl van Watch Dogs 2, voor N spelers (minimaal 4, tot 8). |
| coopoverlay.js | 67 | Samen spelen: één overlaycomponent voor de schermen die de wereld stilzetten (#636): wachten op een speler, wegvallen en het spel overdragen. |
| coopping.js | 53 | Samen spelen (#95, #367): snelle roepjes. |
| cooppings3d.js | 68 | Samen spelen (#95, #367): de roepjes van de spelers in de wereld. |
| coopplafond.js | 36 | Gastplafond (#1602 punt 11): een gast neemt per tijdvak maar een begrensd bedrag aan beloningen en een begrensd aantal boetes van de gastheer aan. |
| coopplayers.js | 277 | Samen spelen (#95): N spelers. |
| cooppvp.js | 117 | Samen spelen (#447): de passieve stand en spelers tegen elkaar (PvP), naar het voorbeeld van een passive mode. |
| cooproles.js | 239 | Coöp fase 2 (#95): verhaal en cutscenes met twee spelers. |
| coopruim.js | 16 | Samen spelen (#95): opruimen van wat een gast in de scene zette. |
| coopsave.js | 128 | Samen spelen (#95): wat een sessie onthoudt. |
| coopscene.js | 182 | Samen spelen (#95): wat de host op het scherm heeft (een filmpje, de regel die iemand zegt, een keuze in een gesprek) en hoe een gast dat meekijkt. |
| coopsolo.js | 39 | Alleen spelen is sinds #554 een sessie van één: dezelfde gastheer-sessie als Samen spelen, maar met ruimte voor alleen de speler zelf (#553, besluit van de e... |
| coopspeler.js | 135 | Samen spelen (#434): wat een speler laat zien behalve zijn plek. |
| coopspelers.js | 112 | Samen spelen (#95, #377): de lijst met spelers. |
| coopspelersui.js | 473 | de sneltoetsen op een gekozen speler (was playercards.js): M dempt, B blokkeert, X zet eruit (met bevestiging) |
| coopstate.js | 144 | Coöp fase 1 (#95): spelerstoestand voor twee spelers. |
| coopstatus.js | 288 | Samen spelen: wat werkt al samen? Eén register `samenStatus` per onderdeel (missie of verhaalstap, bijbaan, activiteit, minigame, voertuig), met de status 'w... |
| cooptrein.js | 636 | Samen met de trein (#492): een gast stapt bij de gastheer in en rijdt als conducteur of passagier mee. |
| coopverhaal.js | 133 | Samen spelen (#429): wat een verhaalopdracht van de gastheer betekent voor het eigen verhaal van een gast. |
| coopwachtplek.js | 4 | Het wachtscherm van Samen spelen (coophold.js) wacht op een speler; bestaat zijn plek niet meer in het speleroverzicht van de host (verwijderd of vervallen),... |
| coopwapen.js | 190 | Samen spelen (#434): een gast met een wapen. |
| coopwedstrijd3d.js | 138 | Samen spelen (#443): wat een speler van een wedstrijd tegen elkaar op het scherm ziet: de uitnodiging "Meedoen?" en de uitslag met een rematch. |
| coopwedstrijdbaan.js | 119 | Samen spelen (#443): een baanwedstrijd in de wereld van wie het spel opende. |
| coopwedstrijdpunt.js | 125 | Samen spelen (#443): minigames met punten en beurten tegen elkaar (skatepark, hengelen), en wie het spel opende houdt het scorebord. |
| coopwedstrijdscore.js | 93 | Samen spelen (#443): minigames waarin ieder op zijn eigen scherm zijn eigen ronde speelt (golf: pitch & putt, dezelfde baan voor iedereen, tegelijk) en wie h... |
| coopwedstrijdtijd.js | 86 | Samen spelen (#443): minigames waarin ieder op zijn eigen scherm dezelfde poging doet, op tijd (klimtoren), en wie het spel opende het scorebord houdt. |
| coopweer.js | 45 | Samen spelen (#95, #364): het weer is van de gastheer. |
| coopworld.js | 507 | Samen spelen (#95): de wereld van de host delen met de gasten. |
| coopzitten3d.js | 180 | Samen spelen (#434): wie in een voertuig zit is voor iedereen te zien, op zijn stoel (host, Tessa en gasten), niet "door de auto heen" of onzichtbaar. |
| coopzwem.js | 34 | Samen spelen: een gast zwemt en duikt (#1579, ADR 0069: niets alleen de host). |
| corridorrail.js | 200 | The rail lines of the tile world (docs/PROVINCIE-PLAN.md 3.2: "alle lijnen echt"): the city's train routes run on over the layers' track (index-provincie.jso... |
| countrybuilding.js | 246 | The facade material of the countryside's churches (countrymodels.js): a per-vertex part id says what a face is, so the facade is drawn in metres in the fragm... |
| countrycam.js | 23 | The Ommeland's solids (farm and real buildings, silos, village furniture, tree trunks: the same queries vehicles and walkers collide with) have no meshes in ... |
| countryedge.js | 224 | - |
| countryfield.js | 562 | Endless Groningen countryside past the edge of the real map data: one deterministic field layout (parcels, ditches, polder roads, feathered blend into the ma... |
| countryglow.js | 70 | Night light in the Ommelanden without lights: additive decals of a soft radial glow (pools on the ground under village lamps and on farmyards, headlight beam... |
| countrylife.js | 783 | Life in the Ommelanden: a few slow road users on the polder roads (a tractor, a cyclist, the odd car), boats puttering along the maaren, and birds: lapwing a... |
| countrymap.js | 383 | - |
| countrymodels.js | 776 | Flat-shaded, vertex-coloured geometry for the Ommelanden: vegetation, farmsteads and their yard machinery, village houses and church, turbines, mills, pylons... |
| countryplan.js | 607 | - |
| countryrails.js | 64 | #1092: de leuningen van de polderbruggen over een maar zijn weg: de maaren waren een verzonnen slotenrooster, geen kaartdata, en er staat dus geen brug meer. |
| countryside.js | 1408 | - |
| countrysigns.js | 136 | Blue Dutch road signs for the Ommelanden: place-name boards at the village ends and direction blades (name, km, arrow) at junctions. |
| countrywalls.js | 146 | Hedges and fences of the Ommeland fields as low walls: line segments with a height, registered per prop tile by countryside.js while the tile is loaded. |
| credits.js | 137 | Third-party credits and the parody disclaimer, shown in the pause menu's Over section, the old start screen (QA/trailer) and after the ending. |
| creditsstats.js | 76 | De cijfers van de speler in de aftiteling (bijbel 28-11, deel 01 §4.8). |
| crewroles.js | 70 | Roles tied to the screen and the vehicle (#1375, #1376, #1377): what a crew member may do, which seat he takes, what the Dienstkaart says to him, and what th... |
| crime.js | 108 | Small offences build up "heat" before they cost a wanted star: one bump into a patrol car or one pedestrian knocked over out of sight of the police is forgiv... |
| cropcalendar.js | 87 | De zomerkalender van de gewassen (Farming): welke klus hoort bij welk gewas in welk deel van de zomer, met welke machine, en hoe de BRP-gewassen van de echte... |
| crossingblock.js | 31 | Who blocks the level crossing in front of the train (mission stage 'train', fjordtrain.js). |
| crowd.js | 94 | Publiek (bouwsteen G0b): het tekenen van een crowd uit crowdplan.js. |
| crowdplan.js | 179 | Publiek (bouwsteen G0b): de pure kant van een herbruikbaar publiek langs een parcours of rond een plein. |
| ctxidentiteit.js | 27 | Eigen identiteit per context (#1004, ADR 0040 "eigen identiteit per context"): een proefset van twee, golf en farming. |
| cuegestures.js | 41 | Automatische gebaren bij een regel (#955 #956): welke pose-clip (poseclips.js) past bij wat er gezegd wordt? Puur en deterministisch: dezelfde tekst, hetzelf... |
| cullbvh.js | 213 | Hierarchical culling (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 1). |
| cutaudio.js | 119 | Sound for staged cutscenes (#117, #173): a pure plan from a scene def. |
| cutdirector.js | 137 | Directing engine for dialogue scenes (cutscene quality system, docs/CUTSCENE-REGIE-21-11.md): from semantic data (who speaks, to whom, emotion, kind of line)... |
| cutface.js | 33 | Gezichten in cutscenes (#1659): een scène zonder eigen mood-cue krijgt per regel een stemming uit de tekst zelf. |
| cutgates.js | 23 | Poorten voor de losse regiemomenten (landmark-orbit, Ommelanden-scène, …): zo'n scène zet de camera over en pauzeert de wereld, dus hij mag nooit beginnen mi... |
| cutmask3d.js | 79 | The open-cut mask (elevation.js openCutMask) as a texture shared by every ground material that must not cover a sunken road: terrain, canal bed, green, grass. |
| cutpreview.js | 373 | Cutscene preview (#209), the pure part: a catalogue of every staged scene, its validation status, and the sampling the preview page (game/cutpreview.html, cu... |
| cutpreviewui.js | 156 | The cutscene preview page (game/cutpreview.html, #209): a list of every staged scene with its validation status, and a top-down view you can play and scrub. |
| cutrecepten.js | 59 | Camerarecepten (#1659): kleine, met naam te noemen ingrepen boven op de automatische dekking van een scène (cutscenes_akte1.js missionScene, spec.recepten). |
| cutregister.js | 8 | GEGENEREERD door scripts/cutregister_gen.mjs --write; niet met de hand bewerken (audit 13-12, #1598). |
| cutscenegrip.js | 167 | Vasthouden in cutscenes (29-11): één plek voor hoe een personage een voorwerp vasthoudt. |
| cutscenehost.js | 821 | lipsync (actorlife.js): de kaak van wie spreekt volgt het niveau van de stemclip die nu klinkt |
| cutscenemodels.js | 128 | Welk spelobject een cutscene-prop is (#136): voertuigen en dieren in een cutscene komen uit dezelfde registers en dezelfde bouwers als de wereld, nooit uit b... |
| cutsceneready.js | 122 | De poort van een cutscene: de wereld rond het hele shotpad is klaar voordat het eerste beeld verschijnt (#1354). |
| cutscenes_akte1.js | 1090 | Akte 1 of the new story, staged (#147): the intros and outros of the missions as cutscript scenes (cutscript.js, played by cutscenehost.js) instead of two pe... |
| cutscenes_akte2.js | 440 | Akte 2 of the new story, staged (#147, #163): the intros and outros of M08-M11 as cutscript scenes. |
| cutscenes_akte3.js | 355 | Akte 3 of the new story, staged: the intros and outros of M12-M16 as cutscript scenes (see cutscenes_akte1.js for the format of a spec). |
| cutscenes_akte4.js | 1278 | Akte 4 and 5 of the new story, staged (#136, #147): the intros and outros of M17-M20 and M22-M26 as cutscript scenes (see cutscenes_akte1.js for the format o... |
| cutscenes_akte5.js | 342 | Het slot van akte 5 (verhaal-eind, #1121): de reisstappen F1 tot en met F6 als cutscript-scènes (zie cutscenes_akte1.js voor het formaat van een spec). |
| cutscenes_akte6.js | 328 | Deel 4 "Nazomer" of the new story, staged (#361, #136): the intros and outros of M27-M30 and the scenes inside the missions as cutscript scenes (see cutscene... |
| cutscenes_depth_city_air.js | 325 | De regie van de scènes van de verdieping van H10, H11, H16 en de loopbaan Lucht (29-11, 40-uurbrief): tien reisscènes bij d10x-tjeerd, d10x-wijkronde, d10x-k... |
| cutscenes_depth_h5h6h12.js | 114 | De regie van de vijftien scènes van de verhaaldiepte voor H5, H6 en H12 (29-11; docs/verhaal/nieuw/09-script-diepte-erf-veld.md). |
| cutscenes_depth_service_ships.js | 138 | De regie van de acht scènes van de verhaaldiepte voor H7 (De dienst), H8 (Het water) en H15 (De wagen), 29-11 (docs/verhaal/nieuw/09-script-diepte-dienst-wat... |
| cutscenes_first_days.js | 265 | De regie van de scènes van de verhaaldiepte H1, H2 en H4 (29-11): h1x-flat, h1x-bakkie, h2x-stempel, h2x-duif, h2x-loket, h4x-melken, h4x-dijk en h4x-bel (do... |
| cutscenes_h11h16.js | 434 | De reisscènes van H11 tot en met H16 (28-11, #1404, #1406): de stappen van het slot die als kale ondertitels speelden, nu als geregisseerde scènes (cutscenes... |
| cutscenes_h1h3.js | 700 | De reisscènes van H1 tot en met H3 van de nieuwe hoofdstuklijn (regie 28-11, #1404, #1406): h1-vismarkt, N1, N3, h2-scooters, h2-bon, h3-omroeper, h3-bert, N... |
| cutscenes_h4h6.js | 451 | H4 tot en met H6 van de hoofdstuklijn (28-11): het eerste Noorden (Warffum, de dijk, Zoutkamp), het erf en het veld. |
| cutscenes_h5h14.js | 345 | Hogeland en Veenkoloniën (29-11, #1382): negen nieuwe reisstappen (h5-ypie, h5-weer, h5-loonwerker, h5-oogstfeest, h6-scheids, h6-cafe, h7-toren, h14-kanaal,... |
| cutscenes_h7h10.js | 674 | De regie van de nieuwe reisstappen van H7 tot en met H10 (28-11, regieronde #1404, #1406): de dienst, het water, de lucht en de stad. |
| cutscenes_sidearcs.js | 145 | Staging of the four introductions of the side-story arcs per area (19-12, #1381 #1382; docs/verhaal/nieuw/09-script-zijbogen.md): optional travel steps h9g-j... |
| cutscenes_stad_gebied.js | 81 | De regie van de stadsstappen van gebied 2 (19-12, #1383): "het grootste dorp van het noorden", twee kan-stappen na de Euroborg-avond (h10s-straatkrant, h10s-... |
| cutscenes_u40_h4h11h12.js | 248 | De regie van de scènes van de 40-uurbrief (29-11): H4 (markt en eieren in Warffum), H11 (ingrediëntenplan, proefbak, jurylijst, Jelle's brief) en H12 (de bew... |
| cutscenes_u40_kennismaking.js | 37 | De regie van de kennismakingsscènes van de 40-uurbrief (29-11): acht gewone dagen waarop een bekend figuur de volgende bijbaan voorstelt. |
| cutscenes_u40_loopbanen.js | 256 | De regie van de veertig scènes van de loopbaandiensten (H6, H7, H8 en H10; docs/verhaal/nieuw/09-script-u40-loopbanen.md, 29-11). |
| cutscenes_wadden.js | 312 | De regie van de Waddenkust-stappen (29-11, #1381): "de rand van het land", tien reisstappen van h9-pont tot h9-vogelhut. |
| cutscenes_westerkwartier.js | 176 | De regie van de Westerkwartier-stappen (14-12, #1384): "groen, rustig, vol gekheid", kan-stappen na h7-toren (h7-rotonde, h7-pannenkoekenschip, h7-houtwal; v... |
| cutscenes.js | 619 | Cutscenes as data (#136), played by cutscenehost.js through cutscript.js. |
| cutscenesfx.js | 614 | Cutscene sound as data (feedback eigenaar 24-11): per scene id the ambience bed and the moments you SEE that have a sound in the game itself, with the sfx id... |
| cutscenewarm.js | 241 | Vooruit-warm en wachtpoort voor cutscenes die van plek wisselen (#1016, #1008). |
| cutscript.js | 1181 | Cutscene direction language (#136): a scene is data, this module turns it into a pure, deterministic sampler. |
| dagmetingbron.js | 15 | #1683: de bronnen van de dagmeting bij het bed (dagstaatbed.js): afgeronde verhaalstappen, behaalde prestaties en gereden kilometers. |
| dagstaatbed.js | 47 | #1683 (vervolg van #1623): de dagstaat bij het bed en het safehouse als spaardoel. |
| dagwissel.js | 11 | Eén definitie van "er gaat een nacht voorbij" (#1647): kalender (calendarday.js), voetbalagenda, kasboek (finance.js) en meubels (furniture.js) telden een ni... |
| dailyrhythm.js | 235 | Dagritmes van de stad (#1314, epic Levende stad): waar een voetganger naartoe loopt hangt af van het uur en de dag. |
| daynight.js | 133 | the sun and the night live in sunrules.js (one definition of night, #107); the summer daylight cycle (#946) lives in the same solar hours |
| dayroutine.js | 263 | Gewone dagen en flashbacks (#1370, bijbel 03 fase 2): het zuivere datamodel (geen DOM, geen wereld, geen THREE): scripts/dayroutine_test.mjs loopt het in node. |
| deck.js | 25 | The Steam Deck profile (#64): a 1280x800 handheld played with the controller or the touchscreen, no keyboard. |
| deckterrain.js | 93 | The terrain a bridge or tunnel is measured from (#78, #269). |
| decodequeue.js | 15 | #651: als de tile-worker wegvalt, decoderen de tegels op de hoofdthread. |
| decorrules.js | 9 | Figures that ride on a boat's mesh (rondvaartchase.js: the tourists on the benches, Wiebe at his helm) stand at deck height relative to the hull. |
| dedupeguard.js | 9 | Wanneer dedupeVehicles echt moet draaien (#1591): een kopie ontstaat alleen door een toevoeging, dus alleen als de lijst groter is dan na de vorige doorloop;... |
| deliveries.js | 139 | A shared notion of "goods" and "deliveries" (#1379, task X1 of docs/verhaal/bijbel-28-11/audits/vervoer-water-lucht.md): one fixed list of goods and one way ... |
| deliveryteam.js | 71 | Samen spelen (#983, #429, #452): de bezorgronde met verdeelde adressen. |
| departuretimeline.js | 131 | De tijdlijn van het vertrekbord (#1085, 21-11): de eerstvolgende treinen van een station als punten op een tijdas van "nu" (de spelklok) naar later. |
| departuretimelineui.js | 182 | De tijdlijn op het vertrekbord tekenen (#1085, 21-11). |
| derive.js | 269 | What the map works out from raw footprints, roads, water and rails before it draws or collides with them: doubled footprints, roof steps, platform roofs (can... |
| deurplaat3d.js | 66 | Door plates and the bell panel, drawn (#1306, #1402): the plates of the neighbours' doors in the hall of the home flat and the bell panel of the portiek (eve... |
| devflags.js | 208 | Hidden developer switches: ?dev (desktop --dev) opens the story dev panel, ?storytest (desktop --story-test) runs the automated story test. |
| devwarn.js | 30 | Dev-only diagnostic warnings for recovered errors (coding-standards.md). |
| dialogueform.js | 87 | Dialoogvorm (#1134, WP11): overlap, onderbreking en stilte in een gesprek, als drie optionele tags per regel in het 09-script (`{ov=0.3}`, `{cut=1.4}`, `{pau... |
| dienstrang.js | 14 | Het rangmoment aan het eind van een dienst (story.js, GOALS.dienst; H6, H7, H8, H10): de scene speelt precies één keer, en alleen als het kalm is. |
| dienstregeling.js | 316 | Treinen en stations (#198): de dienstregeling, het vertrekbord, de spoorbomen en de omroep als tekst. |
| dierenbezit.js | 136 | De dieren die je houdt (#193): kopen, verzorgen, trainen en uitrusten, als pure regels op het dierenregister. |
| dierenhoek.js | 85 | De dierenhoek van de Avondwinkel (#193, besluit V10 van de kwaliteitsronde 0.70, #1463): alleen wat echt in de wereld bestaat. |
| dierenplan.js | 158 | Dieren per streek (#193): welke soorten waar leven, hoeveel per tegel, waar ze staan en hoe ze reageren op de speler en voertuigen. |
| dierenregister.js | 290 | Het dierenregister (#193): één definitie per dier. |
| dierschaal.js | 25 | De grootste schaal die een diermodel mag hebben: de schaal van zijn eigen bouw (wildlife.js). |
| difficulty_medals.js | 78 | #800: de medaille-eisen op de startkaart komen uit dezelfde geschaalde bron als het spel. |
| difficulty.js | 306 | #800/#1169: één bron voor de drie moeilijkheidsstanden, per save bewaard (savegame.js), te kiezen bij een nieuw spel (startscreen.js) en in Instellingen > Mo... |
| difficultycard.js | 123 | De kaart "Hoe pittig moet het zijn?" (#1169): de pure regels en de Nederlandse tekst. |
| difficultypanel.js | 126 | Instellingen > Moeilijkheid (#1169): het niveau van deze save en de opties eronder, in het pauzemenu. |
| difficultyui.js | 177 | De kaart "Hoe pittig moet het zijn?" op het scherm (#1169; difficultycard.js is de regel en de tekst). |
| difficultyvote.js | 86 | Moeilijkheid bij Samen spelen is een gezamenlijke keuze, geen hostrecht (besluit eigenaar 22-11; #1169, #452). |
| discgolf.js | 839 | - |
| discgolfext.js | 53 | Disc golf extensions (minigames batch 3): pure rules on top of discgolfrules.js, no DOM, no THREE; node-tested in scripts/minigames3_test.mjs. |
| discgolfrules.js | 241 | Disc golf, the rules and the flight of the disc. |
| discgolfstatus.js | 73 | De HUD-stand van discgolf (#985): puur, geen DOM en geen THREE (scripts/discgolfhud_test.mjs). |
| discolight.js | 62 | Disco-zwaailicht (streek, #61): elk voertuig in de buurt krijgt een draaiend lichtje op het dak, in alle kleuren van de regenboog (een kleur per voertuig, st... |
| disguise.js | 36 | Vermomming telt (golf4-g2-npc, audit3 pakket A en kleding B6): een ster eraf omdat je je omkleedt gebeurt alleen als er echt iets verandert dat de politie ziet. |
| districtat.js | 73 | De wijk (buurt) van een plek, één keuze voor de hele game: de locatiekaart linksonder, de kaart "Nieuwe buurt", de praatjes van Tammo en Rikus en de prestaties. |
| dive.js | 102 | Vrij duiken (#1578, #1579): pure regels, geen DOM en geen THREE (scripts/dive_test.mjs). |
| divefx3d.js | 193 | Het onderwaterbeeld van een duiker (#1578): waas en dempers, een bodem met planten, vissen en luchtbellen. |
| divespots.js | 95 | Duiken op meer plekken (#1578, #1637): de gemeten duikplekken (game/duikplekken.json, scripts/world/duikplekken.mjs) met per plek vaste bodemvondsten en soms... |
| doelplek.js | 17 | #1682 (vervolg van #1620): het doel van een bijbaanstap als handeling mét plaatsnaam. |
| domupdate.js | 36 | Update a panel to new HTML while keeping the nodes that did not change (ADR 0096 rule 8): focus, scroll, open <details> and running animations stay. |
| dorpsuitjes.js | 877 | Dorpsuitjes: a reason to take the train out to each countryside station (map.countryStations, stationtravel.js halts). |
| downloadlink.js | 57 | Download link of the web version (owner feedback 29-11: "een pagina waar je hem ook kan downloaden"): the browser build shows a "Downloaden" row in the main ... |
| dprwatch.js | 34 | Het venster naar een ander beeldscherm slepen verandert devicePixelRatio (#1459: "op beeldscherm 1 speelt het prima, op beeldscherm 2 moet het spel meer lade... |
| drachtenrit.js | 123 | De rit naar Tjalke (#411): een zijmissie van één keer. |
| drawpool.js | 110 | The pure parts of the multi-draw pool (multidraw3d.js): the allocator for ranges inside one big buffer and the culling of the pooled pieces against a frustum. |
| drift.js | 96 | Drift scoring with combos. |
| driftrotondes.js | 39 | Driftzones buiten de stad (#1629): kies uit de rotondes van de gebouwde wereld (wegen met `roundabout`) de ruime rotondes buiten de ring van de stad, zodat e... |
| driftzone.js | 337 | Drift zones: three big roundabouts where drifting counts. |
| driverrule.js | 39 | Wie zit er achter het stuur van een rijdend NPC-voertuig, en tot welke afstand tekent de scene hem (bug "quad rijdt zonder bestuurder"). |
| drukte.js | 172 | Echte drukte (docs/ECHTE-DATA-VERKEER.md): het uurverloop van auto's, fietsers en voetgangers uit open telgegevens, per wegklasse en per weekdag, en een druk... |
| drunk.js | 170 | Tipsy after the kroegentocht: world.drunk (0..1) rises at each pub and wears off a couple of minutes later (a respawn sobers you up at once). |
| ds-galerij.js | 75 | Ontwikkelpad voor het designsysteem (#980, #992): game/ds-galerij.html. |
| dsbutton.js | 47 | Toets in de knop (DS3, 21-11): een knop met een toets of controllerknop toont die als keycap-glyph BINNEN de knop, nooit als losse hint ernaast. |
| dsmicro.js | 151 | Microanimaties (DS3): de pure helpers achter game/js/ds-micro.css (DESIGN_SYSTEM.md, "Microanimaties (DS3)"). |
| dsscroll.js | 113 | DS3 scrollaanwijzing: zet .ds-scroll en data-boven/data-onder op elk scrollgebied, zodat ds-scroll.css de rand laat vervagen waar nog inhoud is. |
| dsvisual.js | 81 | The visual half of the design system (version 2, ADR 0096): a sign with one word instead of a sentence, dots and blocks instead of a percentage. |
| duikstatus.js | 65 | Duiken leesbaar (#1637): de adem en de diepte als gegevens voor een meter en als waarschuwing op vaste drempels, zodat de klok van de duik niet onzichtbaar is. |
| duikvondsten.js | 49 | Duikvondsten (#1578, #1637): onder water een bodemvondst of een opgeduikt wrak oppakken door erover heen te zwemmen. |
| eatery3d.js | 88 | De horecazaken van de wereld (game/horecazaken.json): uithangbord met de verzonnen naam, luifel, deur, ramen die 's avonds gloeien, menubord en een terras me... |
| eaterymesh.js | 80 | De geometrie van de horecazaken als platte arrays (geen THREE, geen DOM): uithangbord met de verzonnen naam, luifel, deur, ramen, menubord en terras voor elk... |
| echtedienst.js | 303 | De echte dienstregeling van bussen en treinen in en rond Groningen, offline (docs/ECHTE-DATA-VERKEER.md). |
| echtedienstlijm.js | 83 | De lijm tussen de echte dienstregeling (echtedienst.js, puur) en de wereld: de speltijd, de lijnen van de wereld en de plekken waar het spel de dienstregelin... |
| echteplekken.js | 182 | De echte plekken van padelbanen en golfbanen / Pitch & Putt (#174): game/echteplekken.json, geschreven door scripts/world/echteplekken.py uit de OSM-provinci... |
| economy.js | 205 | Shared economy numbers and formulas (docs/verhaal/nieuw/00-OVERZICHT.md: money must never be the thing that stops the story). |
| edgeclasses.js | 96 | De ene tabel van de randen rond percelen en weilanden (#1092, docs/PERCEELRANDEN-21-11.md): randklasse -> bron in de kaartdata, geometrie, hoogte, collision ... |
| edgefade3d.js | 44 | Zachte rand voor bomen en andere gedeelde, geïnstantieerde materialen (#1016): in een korte band vóór de tekenstraal doven de pixels uit met een schermdeur-d... |
| edgeguard.js | 128 | The edge of the world in the game (docs/PROVINCIE-PLAN.md 2.24, issue #6): feeds the player's spot to worldedge.js, runs the turn-back scene (edgescene.js) a... |
| edgescene.js | 166 | The turn-back scenes at the edge of the world (docs/PROVINCIE-PLAN.md 2.24, issue #6). |
| eerstekeer.js | 56 | "Eerste keer"-momenten (UX-ronde 01-12): een kort grapje de allereerste keer dat de speler iets nieuws doet (een winkel binnen, een eerste aankoop). |
| eggcrates3d.js | 46 | M09 "Heel aankomen" (#955): de zestig eieren staan zichtbaar in kratten achter het voertuig. |
| eggspeed.js | 50 | #824: de eierrit van M09. |
| eierbal_rules.js | 17 | The eierbal from the flat's fridge (#1344): pure rules, so a test can prove what E does. |
| eigenslaap.js | 78 | Eigen voertuigen laten inslapen (#1043, punt 47 van #985): een afgeleverd of achtergelaten eigen voertuig dat ver van alle spelers staat en een tijd niet is ... |
| elevation.js | 1216 | Road heights: the ring and its grade-separated junctions carry a per-vertex height profile (road.z, from scripts/add_elevation.py); everything else is at str... |
| emergency.js | 149 | Lights and sirens. |
| endcardimpact.js | 108 | Eindkaart met impact (wens van de eigenaar 21-11): het gele vlak van "Missie geslaagd" slaat in beeld, de losse onderdelen komen gestaffeld binnen, de beloni... |
| ending.js | 51 | When the game is really over: the story's finale has played, every story mission is passed (a skipped one still counts as open) and every post-game challenge... |
| enginesputter.js | 27 | Een beschadigde motor sputtert (22-11, beleving): onder de 40% gezondheid hoest de motor af en toe terwijl je gas geeft, vaker naarmate het erger wordt. |
| entrancecheck.js | 74 | Entrance audit rules (epic Gebouwen en interieurs, #1554): is the way into a building with an interior sound? Pure, no scene and no files: one entrance (door... |
| erfgebouwen3d.js | 132 | Gebouwen en wagens van een Gronings erf (24-11, na de carbidbeelden: "de grote rode schuur is een Amerikaanse gambrel-schuur"). |
| errorlog.js | 172 | The local error log ("Foutrapport" under Instellingen): runtime errors and warnings in a ring buffer, in memory and in localStorage on this device. |
| etalage.js | 60 | De etalageruit die breekt (golf10, pakket 4): elke grote ruit van een winkelpui is een prop `ruit` (klasse M, glas). |
| etalage3d.js | 85 | De etalageruit die breekt, het beeld en de props (golf10, pakket 4; regels en vormen: etalage.js). |
| eten.js | 118 | Eten (#502): de voorraad die je bij je hebt. |
| evenementen.js | 274 | Zomerevenementen (#203): een agenda per plaats met kermis, markt, optocht, vuurwerk, concert en wielerronde. |
| evenementen3d.js | 102 | Props en menigte van de lopende evenementen (#203): lage-poly kramen, parasols, hekken, podium, draaimolen en vlaggetjes rond het midden, en een menigte van ... |
| evenementenact.js | 64 | Evenementen (#203) als activiteit voor de kaarten en de spotcheck: een marker op de plek van elk evenement van vandaag. |
| evenementenlive.js | 147 | Evenementen in de wereld (#203): de agenda van evenementen.js aan de spelwereld gehangen. |
| evenementtaken.js | 42 | Gezamenlijke evenementen (#1379, bijbel 28-11 deel 2 §6): Oogstfeest, Waddenbeker, Dag van de Vaart, Zomerkermis en de Bietencampagne geven elke loopbaan die... |
| eventrules.js | 246 | Open-wereld events, batch 2 (summer only): a light earthquake, blue-green algae in the lakes, the Gronings Ontzet fireworks and the German tourists on the bl... |
| examenvlucht.js | 68 | De examenvlucht (#1635, #1693): elke derde vlucht van de vluchtdienst vanaf Eelde is het examen van Vliegclub De Windwijzer: een tocht langs de velden (Eelde... |
| explorationlive.js | 298 | #825: wat deze speler van de provincie ontdekt heeft, en de haken daarvan in het spel. |
| exportalles.js | 129 | Alles exporteren: één JSON-bestand met alles wat het spel op dit apparaat bewaart, zodat bij een overstap niets verloren gaat. |
| facadecolour.js | 100 | Echte gevelkleur van herkenbare gebouwen (game/data/gevelkleuren_landmarks.json, gebouwd door scripts/world/gevel_bouw.mjs uit foto's van Wikimedia Commons, ... |
| facadefront.js | 122 | Which facade of a building faces the street (AI-tells 23-11, docs/AI-TELLS-BEELD-23-11.md): the front door and the shopfront go on the open edge that looks o... |
| facadesnap.js | 89 | Decor tegen een gevel (29-11, "Pand & Poen staat midden in de straat"): een gestaged decorstuk met een rug (een winkelpui, een bord tegen een muur) hoort teg... |
| facilities.js | 407 | Real facilities (scripts/add_facilities.py -> game/facilities.json): hospitals, GP posts, doctors, ambulance posts, police, fire stations, pharmacies, fuel, ... |
| fansjaal.js | 79 | Fans met een groen-witte sjaal (wens eigenaar 29-11): op een wedstrijddag van de stadsclub draagt een groot deel van de voetgangers de stadssjaal, rond de Eu... |
| farcrowd3d.js | 74 | Verre menigte (eis coördinator 23-11, ADR 0050): voorbijgangers voorbij FAR_CROWD_FROM meter krijgen geen eigen gehuide mens meer, maar een plek in een Insta... |
| farlod.js | 857 | Far LOD layer: plain extruded buildings and flat ground (green, paths, roads) merged per TILE x TILE metre tile, one draw call per tile and layer. |
| farmaterial.js | 14 | Far-LOD material choice per quality (21-12, #1759, docs/PERF-RENDER-21-12.md). |
| farmcards.js | 120 | De veldkaarten van het boerderijpaneel (#985): wat nu, de lus (ploegen, zaaien, groeien, oogsten, afleveren), elk veld als kaart met status, voortgang en vol... |
| farmcrops3d.js | 154 | De gewassen, voren en stoppels van je velden in de wereld (#985). |
| farmdelivery.js | 74 | From the barn of your farm to your snack van (#1379 X1): the one path for farm goods between the two stores (the farm in gde-boerderij-v1, the van in bezit.x... |
| farmhud.js | 134 | De HUD-strook tijdens het werken met je machine (#985): welke klus, hoe ver, hoe hard je rijdt (met de band waarin het werk netjes wordt), diesel, lading en ... |
| farmmarker3d.js | 54 | De markering van een veld in de wereld (#985): een paal met een vlag in de kleur van de status op de hoek van het veld, een vorm bovenop (kleur is nooit de e... |
| farmmodel.js | 132 | Het model achter het overzicht van de eigen boerderij (menu-ronde 21-11, #1013): per veld één kaart met de stand in het woord van de speler (kaal, bewerkt, g... |
| farmmodels3d.js | 185 | De boerderijplaatjes in 3D (22-11, docs/BOERDERIJ-VISUEEL-22-11.md): laag-poly previewmodellen voor de boerderijschermen: koe, schaap, kip, silo, schuur, kas... |
| farmmultiplayer.js | 535 | Samen boeren over het net (Farming: maatschap en samen werken aan één veld): de maatschap, het veld per vak en het delen van machines. |
| farmmultiplayerlive.js | 10 | De koppeling van samen boeren (farmsamennet.js) met de eigen boerderij van deze speler (boerderijlive.js): de maatschap staat in b.maatschap, dus in de eigen... |
| farmpics.js | 81 | De plaatjes van de boerderijschermen (22-11, docs/BOERDERIJ-VISUEEL-22-11.md): elke kaart krijgt een stilstaand 3D-plaatje van de dingen op het scherm (trekk... |
| farmpicshtml.js | 52 | De markup van de boerderijplaatjes (22-11, docs/BOERDERIJ-VISUEEL-22-11.md): de plaatsvakken (data-fp) met een groot icoon, de lege staat en de sleutels. |
| farmrankscenes.js | 50 | De verhaalmomenten van de rangen van de boer (#1373, audit B3): bij elk niveau omhoog van Landbouw een korte praat met een buur van de hoeve, die zegt wat de... |
| farmshop.js | 54 | De hofwinkel van Hoeve Zeldenrust (#1373, audit B9): wat op het erf van de hoeve ligt verkoop je in de eigen winkel, met een eigen merk, aan klanten van het ... |
| farmstaff.js | 236 | Personeel, verpachten en de zichtbare weergave voor Bezit (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.2 en 5.3): een landarbeider (verzonnen naam, loon... |
| farmstatus.js | 157 | De stand van elk veld als één klein, puur model (#985): wat staat er, hoe ver is het, wat is de volgende klus. |
| farmworkers.js | 101 | De zichtbare AI-werkers van Bezit, het pure deel (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.2): welke werkers er nu in beeld komen, waar ze staan lang... |
| farmworkers3d.js | 106 | De zichtbare AI-werkers van Bezit in de wereld (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.2): een figuur in boerenkleding op een trekker met het werkt... |
| farmyardwork.js | 37 | Samen boeren: van wie is het erf? (#1476, B13) Puur: geen net, geen DOM, geen opslag. |
| farprops.js | 283 | - |
| fasttravel.js | 81 | Snelreizen in de wereld (G49, besluit eigenaar 11-12): je stapt in bij een bushalte, een station of een taxistandplaats, kiest een bestemming, ziet een korte... |
| fasttravellive.js | 66 | Snelreizen in de wereld (G49): de lijm tussen de halte en de taxistandplaats (bushalte.js, taxirank.js) en de rit van Reis erheen (reiskaart.js reisOptieVoor... |
| fatbikedodge.js | 198 | AAA M08 (Fatbikes ontwijken, #955): de uitdaging zelf, puur en deterministisch (geen DOM, geen wereld, geen Math.random). |
| fatbikeplanner.js | 198 | M08 Fatbikes ontwijken: de fatbikes komen aan op de weg waar de speler loopt, niet op een vaste baan. |
| fatbikerider.js | 51 | M08 Fatbikes ontwijken: de rijder staat nooit in een T-houding. |
| fattrail3d.js | 43 | Het vetspoor van de tankwagen (vettruck 23-11): wat er uit de aftapkraan van Us Mem Vet lekt, als platte plassen op het asfalt. |
| faunagrid.js | 219 | Echte fauna per plek (#1460, onderdeel 'dieren uit GBIF'): een 1 km-raster met waarnemingsdichtheid per soortgroep (game/data/fauna_grid.json, gebouwd door s... |
| faunainstances3d.js | 202 | De echte fauna in beeld (#1460): weidevogels (kievit, grutto, tureluur, scholekster), ooievaars, lepelaars, vlinders, libellen en vleermuizen als lichte, ge-... |
| featurereveal.js | 97 | De centrale onthulregel van het menu (22-11, docs/MENU-ONTHULLING-22-11.md): wat de speler in het pauzemenu, op de kaart en in de activiteiten ziet, volgt ui... |
| featurerevealrun.js | 42 | De dunne laag met de wereld voor de onthulregel van het menu (featurereveal.js, docs/MENU-ONTHULLING-22-11.md): de bron van de poort en van wat de speler al ... |
| fieldmaplayer.js | 70 | Zichtbaar werk bij samen boeren (Farming: maatschap en samen werken aan één veld): de kaartlaag Land (kleur per fase van een gedeeld veld), de voortgangsstro... |
| fieldsite.js | 75 | Exacte keuring van een akkerplek (percelen-29-11): ligt het rechthoekige werkveld (vier rijen van 100 m) vrij van water, weg en gebouw? De oude keuring (side... |
| fieldwork.js | 244 | Samen werken aan één veld (Farming: maatschap en samen werken aan één veld). |
| fierljep.js | 675 | Fierljeppen: an NPC sprints to a canal, jumps onto a pole standing in the water, climbs it while it tips over and drops onto the far bank - or the pole stall... |
| finance.js | 162 | Inkomsten en uitgaven (#206): een kasboek dat naast world.money meekijkt. |
| finitesweep.js | 30 | Niet-eindige posities opruimen (#1065): een NaN of Infinity in x of y van een auto of voetganger (een rare waarde uit een berekening, een botsing, een netwer... |
| first_days_data.js | 114 | Verhaaldiepte H1 (Verhuisdag), H2 (De straat) en H4 (Het eerste Noorden), 29-11 (docs/VERHAAL-DIEPTE-PLAN-29-11.md): 24 extra SPEELBARE stappen met de voorvo... |
| firstperson.js | 155 | Eerste persoon (#833): de stand en de meetkunde van de speelcamera. |
| firstpersoncam.js | 167 | Eerste-persoon-glue (#833) tussen firstperson.js (de pure stand en meetkunde) en scene3d.js (de 3D-wereld): de stand per frame, het verbergen van het eigen f... |
| firstpersonhands.js | 510 | Eerste-persoon-handen en -wapen (#943): wat je zelf ziet als je slaat, blokkeert of schiet. |
| firststeps.js | 89 | The first ten minutes, pure rules (no DOM, no storage, no world reads): scripts/firststeps_test.mjs runs them in node. |
| fishmodels.js | 171 | The fish of the fish book (visdata.js) as 3D models, at their real length (visdata.js lengte): perch, carp, bream and roach on a recoloured pack fish (Quater... |
| fjordcijfers.js | 17 | #675: de cijfers van de snackwagen, puur en zonder THREE: de dagomzet groeit met de gekochte upgrades en de passieve opbrengst is daar een deel van — alleen ... |
| fjordgast.js | 61 | Samen spelen (#1564, v077-s-host2): de snackwagen van de Fjord voor elke speler. |
| fjordtrain.js | 266 | H16 "Iedereen heeft een rode auto gezien": the goods train to Leeuwarden that Durk and Douwe load Tessa's Fjord onto. |
| flat_location.js | 6 | De ene plek van "de flat in Paddepoel" voor het verhaal (#1430): de verharding voor het portiek aan de Pleiadenlaan, 9 m van de toren (home.js TOWER, OSM-way... |
| flatbuilding.js | 162 | The model of a multi-storey residential tower (#1556, epic #1555), pure data: no THREE, no map. |
| flatgeluid.js | 62 | Het geluid van de flat (23-11, akte 1 op eindniveau, #1306): boven in de toren in Paddepoel was het stil als buiten. |
| flathal.js | 34 | The lift hall behind the front door of Tammo and Tessa's flat (#1408, #1402), as pure data in the flat's frame (flatplan.js): the corridor of the 11th floor ... |
| flatlook.js | 25 | Hoe een lekke band eruitziet (#41), puur: welk wiel de lekke is en hoe ver de band is ingezakt. |
| flatnav.js | 133 | Moving through and visiting a tower (#1556), pure: the stairs and the lift between floors, what a door does when you ring or knock, and the home of a player ... |
| flatplan.js | 80 | The floor plan of Tammo and Tessa's flat in Paddepoel (home.js), as pure data in the flat's own frame: x along the glass facade (z = 0, looking out on the sh... |
| flavour.js | 603 | - |
| flavour3d.js | 629 | The 3D side of flavour.js: billboards, the Gerrit Krolbrug detour, the Noorderplantsoen picnic, the wandering Peerd, the Oosterpark plaque, the Bommen Berend... |
| flavourlines.js | 229 | Text for the world-flavour layer (flavour.js, flavour3d.js), after docs/groningen-memes.md: own wording only, no real people, fragments or lyrics. |
| fleetdata.js | 65 | De vlootverdeling als data (#1460, 19-12): welke voertuigklasse, kleur en leeftijd het verkeer en de geparkeerde auto's volgen. |
| flightrules.js | 6 | Flying and the things on the ground (issue #139): a pigeon (or anything else that flies) only touches a prop that reaches up to its height. |
| flightview.js | 99 | Hoog vliegen (heli, vliegtuig, ballon, vrije vlucht op 100 tot 600 m): wat de wereld dan nog laat zien. |
| flitspaal.js | 179 | - |
| flitspaalrules.js | 68 | Speed cameras, pure: how far over the limit counts, and whether a pass is a warning, a fine or nothing. |
| flitsrecord.js | 42 | Het flitsrecord per flitspaal (golf5-h3-racen): elke paal onthoudt de hoogste snelheid waarmee JIJ erdoor werd geflitst. |
| flitsrecordlive.js | 17 | Het flitsrecord van een paal bijwerken en melden (#1629): voor de gastheer (flitspaal.js) en voor een gast (coopnet.js, 'flits'), elk in zijn eigen uitdaging... |
| floatingorigin.js | 55 | Floating origin (docs/PROVINCIE-PLAN.md 2.3). |
| focusbehoud.js | 58 | De focus blijft staan als een lijst opnieuw wordt getekend (controller-review 22-11, #1011): een paneel dat zijn innerHTML vervangt na een klik (Koop, Dempen... |
| fogmask.js | 239 | De ontdekte kaart (fog of war, playtest 19-12; docs/KAART-ONTWERP.md): een laagresolutie raster over de hele provincie waarin elke cel van 100 m bij 100 m "g... |
| fogmasklive.js | 118 | De ontdekte kaart van deze speler in het spel (playtest 19-12, docs/KAART-ONTWERP.md): het masker van fogmask.js, de tik langs de eigen plek, de opslag in de... |
| fogshare.js | 57 | Kaart delen bij Samen spelen (playtest 19-12, docs/KAART-ONTWERP.md): de ontdekte kaart is per speler (#429) en de groep deelt hem niet vanzelf. |
| football_count.js | 11 | Telt wat de speler in de voetbalcarrière doet (een gespeelde wedstrijd, een training), alleen voor de verhaalstappen van de loopbaanhoofdstukken (story.js GO... |
| footballball.js | 71 | De beweging van de bal in beeld (29-11): puur, geen DOM en geen THREE (scripts/footballball_test.mjs). |
| footballball3d.js | 83 | De bal in 3D (29-11): een bal met het klassieke patroon van twaalf donkere vijfhoeken op wit (een gefacetteerde bol met kleur per vlak: 320 driehoeken, één d... |
| footballcam.js | 254 | De uitzendcamera van de voetbalwedstrijd (29-11, wens eigenaar: "de camera mag ook meer zoals de tv"): puur, geen THREE en geen DOM (scripts/footballcam_test... |
| footballfx.js | 77 | De deeltjes van het voetbal (29-11): puur, geen DOM en geen THREE (scripts/footballfx_test.mjs). |
| footballfx3d.js | 40 | De deeltjes van footballfx.js in beeld (29-11): één InstancedMesh met vierkante vlakjes die naar de camera kijken (confetti draait in zichzelf), kleur per de... |
| footballhud.js | 57 | De score-overlay van het voetbal (29-11): een rij doelpuntenmakers met minuten onder het bord en een korte banner "Doelpunt!" bij een doelpunt. |
| footballkickoffflow.js | 263 | De start van een voetbalwedstrijd als korte stappenflow (29-11, melding eigenaar: "De UI voor de start is niet te volgen"). |
| footballkickoffui.js | 149 | De schermen van de voetbalstart (29-11): de wedstrijdkaart, de lijst Aanpassen, de keuzeschermen en de uitleg van de besturing, plus het grote aftellen. |
| footballkit.js | 137 | Het clubtenue van Tammo en Tessa (22-11, docs/VOETBALKLEDING-22-11.md): koppelt de voetbalcarrière (club, klasse, sponsors, kapitein) aan de kledingstukken v... |
| footballkitlive.js | 37 | Het clubtenue aan en uit rond een wedstrijd, training of penaltyserie (22-11, docs/VOETBALKLEDING-22-11.md). |
| footballmarks3d.js | 81 | Aanwijzingen op het veld (29-11): pictogrammen boven een speler bij buitenspel, overtreding en kaarten (een kleine vaste pool sprites, hooguit `q.sprites` te... |
| footballmusic.js | 133 | Voetbalmuziek (voetbalmuziek 22-11, docs/MUZIEK-VOETBAL-22-11.md): welke track hoort bij welke fase van de wedstrijd. |
| footballpitch.js | 80 | De geometrie van het voetbalveld (29-11): puur, geen DOM en geen THREE (scripts/footballpitch_test.mjs). |
| footballpitch3d.js | 244 | Het veld in 3D (29-11): footballpitch.js bepaalt de maten, dit bestand bouwt ze. |
| footballpose.js | 149 | De animatiekeuze voor voetballers (29-11): puur, geen DOM en geen THREE (scripts/footballpose_test.mjs). |
| footballpose3d.js | 76 | De houding van een voetballer op de rig zetten (29-11): footballpose.js kiest toestand en hoeken, dit bestand schrijft ze op de botten van de modulaire mens,... |
| footballquality.js | 24 | Vaste caps per kwaliteitsstand voor het voetbalbeeld (29-11): puur, geen DOM en geen THREE (scripts/footballquality_test.mjs). |
| footballradio.js | 39 | De automatische zenderkeuze bij het voetbal (#1496): bij een wedstrijd, training, penalty's of het clubscherm schakelt de radio vanzelf naar Stadion FM. |
| footballrank.js | 81 | De rangenboog van de voetbalcarrière (#1374, taak V3, bijbel 28-11 deel 02 bij 2b): per rang 2 tot 6 een verhaalmoment via de rangmomentenhaak (rankmoments.j... |
| footballroster.js | 170 | Wie is wie op het veld (29-11, "Voetbal mag wel visueel veel beter"): puur, geen DOM en geen THREE (scripts/footballroster_test.mjs). |
| footballscene.js | 186 | Het voetbalbeeld rond de sim (29-11): de spelers (Tammo en Tessa altijd in de opstelling, elk met het eigen uiterlijk en nummer), de scheidsrechter en assist... |
| footballstory.js | 142 | De verhaaldata van de voetbalcarrière (#1374, V0 en V1, bijbel 28-11 deel 01 en 02): puur, geen DOM en geen THREE (scripts/football_story_test.mjs). |
| footfeel.js | 29 | On-foot weight: the walker eases into and out of its pace instead of switching between standing still and full speed in one frame. |
| forsalecard.js | 89 | De perceelkaart bij het aanklikken op de kaartlaag Te koop (epic #1095, #1098): naam, soort, oppervlakte, bodem, ligging, verkoper, verwachte opbrengst, prij... |
| forsaledraw.js | 98 | Het tekenen van de kaartlaag Te koop (epic #1095, #1098): canvas-kant van forsalemap.js. |
| forsalemap.js | 94 | De kaartlaag "Te koop" (epic #1095, #1098; ontwerp docs/BEZIT-21-11.md 7): welke percelen er in beeld staan, met stand, prijsstap en vorm. |
| fotodoel.js | 64 | #1678 en #1685 (vervolg van #1640 en #1626): wat een foto vertelt. |
| fotodoellive.js | 33 | Foto als speldoel (#1626, regels in fotodoel.js): een herkenningspunt dat in je foto staat telt als gekiekt, ook als je er niet dichtbij stond. |
| fotomodus.js | 255 | Fotomodus (#199): de regels achter pauzeren, vrije camera, scherptediepte, tijd van de dag, weer, filters en de lokale galerij. |
| fotomodusui.js | 477 | Fotomodus (#199), de laag boven fotomodus.js: pauze, HUD weg, vrije camera (world.cameraOverride), filter, tijd en weer, de foto als bestand op de eigen schi... |
| fouttoast.js | 72 | De foutmelding van het beeld (showFrameError), als zeefdrukkaart. |
| foutvertaling.js | 31 | Vertaaltabel voor bekende fouten (#1617, B061/B070): een foutmelding zegt wat er misging en wat de speler kan doen, in het Nederlands, zonder technisch Engels. |
| framebudget.js | 263 | Framebudget per deelsysteem (ADR 0075): een ms-budget per systeem, een goedkoop meetpunt, een telling van overschrijdingen en werk dat zichzelf over frames s... |
| framecap.js | 62 | Zuinige modus (#96): begrenst het aantal beelden per seconde, zodat een telefoon of laptop op batterij minder warm wordt. |
| framesafe.js | 51 | Veilige updatelus (#1065): een uitzondering in een systeem (een auto met een rare waarde, een missie met een ontbrekend veld) mag niet de rest van het beeld ... |
| framesafetekst.js | 11 | P28 (B5): de tekst van de tweede, eerlijke kaart als een systeem elk beeld blijft falen (framesafe.js escalate). |
| framesystems.js | 40 | The declarations of the registered per-frame systems (#1652). |
| freeplayphone.js | 66 | De ene wachtrij voor telefoontjes en appjes in vrij spel (G41, besluit eigenaar 11-12): af en toe, hooguit eens per paar minuten, en nooit tijdens actie. |
| freeswap.js | 34 | Free swap (V5f, kwaliteitsronde 0.70): outside missions the player may switch between Tammo and Tessa with {B}, like the duo games the reference knows. |
| freightchain.js | 147 | Goods that travel between careers (#1379): a farmer (or the snack van) sends goods, a ship or a truck carries them, another player receives them. |
| freightdock.js | 142 | Laadplekken voor de oplegger (kwaliteitsronde 0.70, S11b, #1478): waar de oplegger klaarstaat, waar je hem achteruit tegen een laaddeur lost, en of hij een g... |
| freighthud.js | 111 | Vracht: wat de rit al uitrekent, zichtbaar maken (#1630). |
| freightlive.js | 109 | Goods between careers in the running game (#1379): the glue between freightchain.js (pure) and the stores of this player. |
| freightui.js | 54 | The screen of goods between careers (#1379): what a carrier sees (offers to take along, the chains, the hold), what a consignee answers and what a shipper of... |
| funlines.js | 92 | What is said at the free-roam activities and on the car radio: carbid schieten (carbid.js), the botsautootjes on the kermis (kermis.js) and the Radio Proat t... |
| furniture.js | 824 | EIKEA furniture for Tammo and Tessa's flat (home.js). |
| fx3d.js | 1008 | Vehicle feel effects: skid marks, tyre smoke/dust/spray/exhaust, sparks, debris and progressive body damage. |
| gait.js | 120 | Loopcyclus-logica voor mensen (pure functies, geen three.js, #985): voetcontacten uit de loopfase, bocht-lean, blik naar iets interessants en een korte glimp... |
| gamefeel.js | 167 | Kleine feel-laag (#216): snelheids-FOV, korte timescale-dip bij zware klappen, sprongbuffer met coyote time en de "Rakelings"-beloning. |
| gamepad.js | 737 | Controller support through the Gamepad API (Xbox, PlayStation, Steam Deck; anything in the browser's "standard" mapping). |
| garageguide.js | 21 | Waar de pijl en de route heen wijzen bij 'rij een garage in' (#1342): naar de deur, aan de straatkant, en pas als je er bent naar het midden van de box. |
| garageknown.js | 121 | Ontdekte voertuigen (eigenaarsbesluit 22-11): de garage toont een voertuig pas als je het kent. |
| garagepics.js | 96 | The pure side of the garage's vehicle pictures (#196, #170): which preview spec a garage entry (ownedvehicles.js getGarageCatalog) gets, how its card is styl... |
| garageplan.js | 211 | Parkeergarages (#418): de pure plattegrond. |
| garages.js | 777 | Garages: every Garage Knalpot branch (from the OSM car repair shops) and every Pomp & Poets gas station has a workshop with a roller door by the street; in t... |
| garagetoestand.js | 59 | De toestand van een eigen voertuig als statuschips (designsysteem, #980): schade en banden, elk met een pictogram en een woord, nooit alleen kleur. |
| garageui.js | 466 | Garage section of the pause menu (and the styles of the phone's "Voertuigen" app): every vehicle as a card with a picture of the real model (three-quarter vi... |
| gastcabine.js | 29 | Het cabine-HUD van een gast die zelf een trein bestuurt (#1584): de host rekent de trein en de dienst en stuurt de afbeelding (treinrijders.js stuurHud, beri... |
| gastinteractie.js | 101 | Samen spelen (#1460, #429): welke E-route een gast in welke staat mag nemen, en in welke volgorde. |
| gastnaam.js | 15 | De naam van een gast (golf4-g2, audit3 pakket A): wat bij wie het spel opende de ster zelf raakt (getuige, inbraak, agent aangevallen: reputationlive.js reco... |
| gastreset.js | 19 | De gaststand van een activiteit opruimen zodra de sessie voor de gast eindigt (golf 4, g4; audit samenspelen B1): valt de host weg, wordt hij weggestemd of s... |
| gdt.js | 440 | The .gdt tile format, version 1 (docs/PROVINCIE-PLAN.md 2.1, 2.4b; the byte layout is in ARCHITECTURE.md "World tiles"). |
| gearbox.js | 265 | Gearbox for player-driven vehicles: cars, vans, trucks, the bus, the tractor, motorbikes and the geared classic moped. |
| gebabbel.js | 267 | Opgevangen gebabbel per streek, tijd van de dag en weer (#190). |
| gebieden.js | 511 | Gebieden veroveren (#414): de provincie, haar gemeenten, woonplaatsen, wijken en buurten "doe je" door alles te doen wat er te doen is: de missies, bijbanen,... |
| gebiedenbronnen.js | 86 | Gebieden veroveren (#414): wat er te doen is. |
| gebiedenkaart.js | 415 | Gebieden veroveren (#414, #423): de kaartlaag "Veroverd" van de grote kaart (mapview.js) en de minikaart (hud_panel.js). |
| gebiedenlive.js | 266 | Gebieden veroveren (#414): de haken van het spel naar gebieden.js. |
| gebiedenui.js | 197 | Gebieden veroveren (#414): het overzicht "Veroverd" in het Loopbaan-scherm (loopbaanui.js). |
| gebiedtoestand.js | 71 | De vier toestanden van een gebied op de kaart en de minikaart (20-11), puur en zonder DOM: onzichtbaar nooit bezocht: een vlak met een fijn raster, geen naam... |
| gebouwregister.js | 317 | Het gebouwregister (ADR 0090, issue "Eén gebouwregister"): één plek die voor elk gebouw beslist welk model, welke LOD-soort, welk uiterlijk en welke gameplay... |
| geheimen.js | 579 | Geheimpjes: eight hidden little things in town, each found once per playthrough for a small reward, counted by the hidden achievement 'geheimen_alle' (achiev... |
| geldtekst.js | 6 | QoL (#985): één plek voor bedragen in tekst, zodat "€25.000" overal met duizendscheiding staat (nl-NL). |
| geoframe.js | 9 | WGS84 -> game frame: RD New shifted to the old origin (rdnew.js). |
| geojobs.js | 164 | Geometry jobs (geokernels.js) in a module worker, so streaming the city props and the Ommeland water never blocks a frame on building buffers. |
| geokernels.js | 158 | Geometry jobs that run in the geometry worker (geoworker.js) or, as a fallback, on the main thread (geojobs.js): data in, typed arrays out. |
| geomerge.js | 42 | Merges simple three.js geometries (position + normal; uv and color when every part has them) into one non-indexed BufferGeometry: one draw call for a prop ma... |
| geoplain.js | 15 | Leaf module: wraps the plain arrays a geometry job returns (geokernels.js) in a BufferGeometry; roadsurface.js and quaywalls.js use it without importing the ... |
| geoworker.js | 16 | The geometry worker (geojobs.js): runs a kernel per message and sends the typed arrays back as transferables. |
| gepaktinzet.js | 44 | Gepakt worden kost meer dan geld (golf 3, pakket 29, audit "fun" bevinding 8): de boete blijft mild (economy.js bustFine, hoogstens een vijfde van je geld), ... |
| gerechten.js | 50 | Gerechten en verkopers (#1671, bevinding 3): elk gerecht doet iets anders en de verkoper verkoopt het ook. |
| gesprekspoort.js | 33 | Geen timer bij gesprekken (#1655): met de instelling Leestijd op 'Geen timer' wacht een regel zonder opname in een scène op een toets (Enter, spatie of een k... |
| gestureonce.js | 16 | Een gebaar speelt één keer (epic #1539, #1514: Tessa zwaait in de Berend-scène zolang de regel duurt). |
| getij_constanten.js | 4 | Gegenereerd door scripts/data/getij_fit.mjs: harmonische getijconstanten (amplitude m, fase graden) per station. |
| getij_harmonisch.js | 8 | Hoeksnelheden (graden per uur) van de getijcomponenten die getij.js en het fitscript gebruiken. |
| getij.js | 120 | Getij op de Waddenkust (#1460, docs/ECHTE-DATA-OMGEVING.md): een deterministische waterstandscurve per station, uit harmonische constanten die tijdens de ONT... |
| gevaarlijst.js | 95 | Gevaar telt voor iedereen (golf5-h5, audit npc-verkeer 3 tot 6). |
| gevelextras.js | 74 | Gevel- en dakdetails per bouwjaar en soort (#1353, de BAG-velden van #1504): de dakgoot met regenpijp en de erker. |
| gewasmarkt.js | 74 | De markt van de boerderij (#492): per gewas een dagprijs die met de speldag meebeweegt, binnen twintig procent van de basisprijs. |
| gfxprofile.js | 949 | Graphics presets, GPU detection, the first-run advice card and dynamic resolution. |
| ghostmesh.js | 31 | The see-through ghost car of a drift run (ghostreplay.js has the maths). |
| ghostreplay.js | 89 | Ghost replay: record the path of your best run, play it back as a see-through ghost on the next one. |
| glider.js | 94 | Het zweefvliegtuig (#1693, #1635): een toestel zonder motor dat op de bestaande vliegtuigcode (arcadeplane.js stepPlane) draait, met een eigen toestelspec, e... |
| glider3d.js | 42 | Het zweefvliegtuig als model (#1693): een slank laagpoly toestel met lange vleugels, een glaskap en één wiel, in de stijl van de Kist (plane3d.js). |
| glyphs.js | 309 | Keycaps follow the player's controls. |
| goal_compass.js | 26 | Overzicht: the compass for the hero card. |
| goal.js | 211 | The player's own goal ("Doel"): exactly one thing they picked themselves, a mission or klus, a minigame, a bijbaantje, a post-game challenge or just a place ... |
| goalreach.js | 40 | When is a place goal reached (S7, #1479, reizen-audit K2)? Within REACH_M of the pin, as before. |
| goaltext.js | 53 | De tekst van de doelbalk (#1175, eigenaar 21-11): een doel dat je nog moet BEREIKEN krijgt een werkwoord ("Ga naar: Haven Delfzijl", "Rij naar: ...", "Vaar n... |
| gokdata.js | 10 | De kans- en prijstabellen van de kiosk (shops.js, sectie Geluk): [kans, prijs] per rij, gekozen in volgorde van de rijen. |
| golfbeurt.js | 67 | Beurtmodel voor Pitch & putt met meer spelers (#436): puur, geen THREE, geen netwerk (scripts/golfbeurt_test.mjs). |
| golfetiquette.js | 179 | Golfetiquette op de pitch & putt-baan (#394): twee verzonnen figuren met een eigen stem in de tekst en twee spelregels als grapje. |
| golfhud.js | 99 | De HUD van het golf (#453): de rij met baan, par, slag, afstand en stok (met iconen), de krachtbalk-tekst en het scorebord per speler. |
| golficons.js | 34 | On-theme iconen voor het golf (#453): kleine vlakke SVG's in de low-poly stijl van DESIGN_SYSTEM.md (hoekige vlakken in twee tinten, crème op donkergroen, ge... |
| golfphysics.js | 129 | De rollende golfbal (#453): zwaartekracht, lucht, stuiteren, rollen met wrijving per ondergrond, hellingen, zand, water en de hole met rand. |
| golfplekken.js | 107 | Golf, nieuwe plekken (#1673, #1666): de driving ranges (dichtst bij de vlag) en de midgetgolfbanen, als data en pure regels zonder DOM en zonder THREE (scrip... |
| golfplekkenlive.js | 288 | Golf, de nieuwe plekken in het spel (#1673, #1666): de driving ranges (dichtst bij de vlag) en de midgetgolfbanen, als onderdeel van Pitch & putt (activiteit... |
| golfslag.js | 116 | Golf met een hand erin (golf 4): wat een slag een kleine vaardigheid maakt, als pure regels (geen DOM, geen THREE; scripts/golfslag_test.mjs). |
| golven.js | 150 | Golven op zee en het kielzog dat kleine vaartuigen laat wiebelen (#417). |
| goodwill.js | 91 | De positieve hefbomen van de snackwagen (epic #1095, #1102): waarmee je het opneemt tegen Jelle's trucs met bureaucratie, omkoping, prijsdrukken en sabotage ... |
| gore3d.js | 854 | Carmageddon-style gore behind the "Bloed en ledematen" setting: people hit hard enough burst into chunky body parts, blood sprays and splats on the road and ... |
| goresync.js | 63 | Bloed en gore voor iedereen (Samen spelen, #944): de val van een fietser, een klap of een aanrijding is wereldtoestand, dus elke speler ziet hem, ook een gast. |
| gpudiag.js | 414 | Diagnose van de videokaart en de snelheid (0.64.1, Nikky: benchmark 24 fps op een RX 9070 XT). |
| gpuherstel.js | 216 | Zacht herstel na een verloren WebGL-context (GPU-driver-reset, geheugendruk, GPU-proces dat herstart). |
| gpuherstelinfo.js | 20 | Beeldherstel naast de technische info (gpudiag.js, Ctrl+Shift+G): hoe vaak de beeldcontext verloren ging, wanneer de wereld voor het laatst opnieuw is opgebo... |
| gputimer.js | 48 | GPU time of the main pass per frame (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 7) via EXT_disjoint_timer_query_webgl2, for the quality governor (q... |
| graphgate.js | 19 | #804: wanneer mag de routegraaf opnieuw gebouwd worden? Puur, zodat de wachtregel (lagen eerst een seconde stil, cadans, bovengrens) testbaar is. |
| grass.js | 1342 | #269: the ground the lawns, tufts, flowers, shrubs and hedges lie on (the relief; null in the flat world). |
| greenery.js | 275 | Trees and green at their real place (docs/PROVINCIE-PLAN.md 2.15): species, heights and crown shapes, the rules that pick a species where OSM names none, and... |
| greenwater.js | 277 | Water altijd boven groen (#918) en verharding boven groen (#883): de driehoeken van een groenvlak die in water of op de verharding liggen gaan eruit, zodat g... |
| grenzen.js | 91 | De echte grenzen van de provincie Groningen (#414): het compacte game/grenzen.json lezen en punt-in-polygoon doen. |
| groepinvoer.js | 17 | Samen spelen (#492, #1560): de invoer van een gastgroep in zijn eigen opdracht (missions.js). |
| groepsbonus.js | 42 | 1+1=3 (#492): met meer spelers levert een groep meer op, en elk lid krijgt daar zelf ook meer van. |
| groepwarp.js | 91 | Samen spelen: als het spel de speler verplaatst (een warp in een missie, een reisscène van het verhaal, de terugkeer na een mislukte missie, de finale op de ... |
| grotegarage.js | 40 | Het slotje wijst de weg (golf5-h3-racen): "Alleen bij een grote garage" noemt voortaan de dichtstbijzijnde garage van niveau 3 en hoe ver die is, en zet er (... |
| groundcolor.js | 87 | Grondkleur per tegel uit de echte luchtfoto (#1168): per cel van 8 m de gemiddelde kleur van de grond (zonder gebouwen, wegen, water, schaduw en wolken) en e... |
| groupclock.js | 56 | Samen spelen (#1710): de klok als groepen verschillende dingen willen. |
| groupscene.js | 132 | Samen spelen (#1710): scenes, dialogen, pauzes en missie-entiteiten per groep. |
| gtfsfetch.js | 60 | Shared pure helpers for GTFS-Realtime fetches: Electron IPC bridge adapter and bounded body reader. |
| guestpaint.js | 39 | Samen spelen (#1560): a guest picks the colour for his own paint job in the bay of a garage. |
| guestsave.js | 10 | #655: een gast met openstaande verdiensten waarvoor het schrijven mislukt (opslag vol/geblokkeerd) probeerde het elke frame opnieuw: elke 16 ms een readSlot ... |
| gunfirerules.js | 34 | G47 (quality round 0.70, owner's decision 11-12): guns bring stars faster. |
| gunfx3d.js | 479 | Gunfire effects: muzzle flashes (with a light pop), tracers, impacts that depend on what was hit (brick dust, glass, sparks, dirt, splashes) and bullet holes... |
| haarkleur.js | 15 | Haarkleuren voor de figuurmakers en de galerij (puur). |
| hairshells.js | 88 | Kapsels die het pack niet als hoofd heeft (#1611 B2): krullen, volle krullen, bob, pony, opgekamd, kort en pittig en undercut deelden op de vrouw allemaal he... |
| haltefiguren.js | 46 | Reizigers bij de bushalte (#225): wie instapt loopt naar de deur, wie uitstapt komt uit de deur en loopt weg. |
| haltefiguren3d.js | 4 | Tekent de reizigers bij halte en perron (#225, uitgebreid 23-11): het gedeelde systeem van bus en trein staat in boarding3d.js (wachtenden, in- en uitstapper... |
| haltepos.js | 144 | Waar een haltepaal, abri en wachtgroep staan: naast de rijbaan, op de stoep of de berm, rechts van de rijrichting (melding eigenaar 29-11: "sommige bushaltes... |
| handprops.js | 384 | Voorwerpen in de hand van de modulaire mens (#1460, docs/ANIMATIE-OBJECTEN.md): eten, drinken, bellen en een tas. |
| haptics.js | 263 | Haptiek van de controller (game feel, #985): pure profielen en regels, Node-safe, zonder DOM. |
| harvestnotice.js | 13 | De melding "oogstklaar" (verfijnronde bezit, 22-11): één veld krijgt zijn eigen melding, meer velden tegelijk (na slapen, reizen of een grote boerderij) één ... |
| headphones.js | 130 | Headphones on a person's head, for every kind of person (procedural and modular rig, any hair or hat). |
| heatcooldown.js | 15 | #838: na een spuiterij of nieuwe platen is de garage even geen plek om de politie van je af te schudden. |
| heist.js | 1665 | H6 "Het museum stond er al zo", the showpiece heist. |
| heistboot.js | 124 | #822: de vaarrichting en aanlegplaats van de vluchtboot. |
| heistrollen.js | 325 | Een heist samen (#438): iedereen een eigen rol, of tegen elkaar om de buit. |
| heistui.js | 432 | The screen side of H6 Het museum stond er al zo (heist.js holds the game state): the minigame panels (fuse box, lock, the case's dial), the blueprint of the ... |
| heistzicht.js | 21 | De gezien-meter van de heist (#989): een bewaker of camera ziet je niet meer in één beeld, maar de meter loopt vol zolang je in zijn zicht staat en loopt lee... |
| heli3d.js | 280 | 3D side of the own helicopter (heliflight.js): the Wieken Wubbo body, its spinning rotors, the helipads (home roof, Rotor Roelf on Eelde) and the downwash dust. |
| heliauto.js | 39 | Autorotatie-licht voor de heli (golf 4, g4): bij een motorstoring valt de Wieken Wubbo niet meer als een steen (10 m/s, geen sturen) maar zweeft hij zoals ee... |
| heliaxis.js | 40 | De analoge heli-stick (#1616, vergelijk-vliegen 15). |
| helicam.js | 141 | Vliegcamera van de heli-missie (#166), pure: achter de heli, iets boven, en een beetje vooruitkijkend in de richting waarin hij echt beweegt. |
| helictl.js | 30 | Heli-besturing (#166), pure: toetsen zijn aan/uit, dus een tik gaf meteen vol gas. |
| heliflight.js | 698 | The own helicopter (the Wieken Wubbo from Rotor Roelf on Eelde, shops.js): a Vehicle with v.isHeli, flown with easy arcade controls. |
| heligrade.js | 42 | Heli-missie (#166), pure HUD-logica: de ringteller en de landingshulp. |
| heliplan.js | 390 | The flight plan of a heli run (helirun.js) as plain data and math, so a Node test (scripts/heli_sim.mjs) can fly it with the real flight model (heliflight.js... |
| heliringrules.js | 78 | Samen spelen (#1586, #443): de heli-ringtocht tegen elkaar. |
| heliringwedstrijd.js | 287 | De heli-ringtocht tegen elkaar (#1586, #443): een baanwedstrijd (soort 'baan', coopwedstrijdbaan.js) boven Stad. |
| helirun.js | 1231 | - |
| helispawn.js | 28 | Vrije-ruimte-check voor de heli van de heli-missie (#166). |
| heliwerk.js | 103 | Werk in de lucht (golf 4, g4): de vijf opdrachten van de loopbaan Lucht (ambulancevlucht, rondvlucht, luchtfoto, spandoek, proefvlucht) telden alle zes dezel... |
| helpoverview.js | 96 | Hulpoverzicht (#201): the "Hulp" tab under Besturing in the pause menu. |
| hengelanim.js | 132 | De hengel in beeld (#437): een laag-poly hengel in de hand, een lijn met doorhang, een rood-wit dobbertje dat dobbert, zakt en trilt bij een beet, een plons ... |
| hengelen.js | 422 | Hengelen overal in de provincie (#412), met het wedstrijdje aan het Meerstad-meer als begin. |
| hengelplek.js | 123 | Waar je kunt hengelen (#412): het water onder of naast de speler en wat voor water het is. |
| hengelpose.js | 63 | De houding van de hengel per fase van het hengelen (#437): pure getallen, geen THREE, geen DOM (scripts/hengelpose_test.mjs). |
| hengelrules.js | 86 | Hengelen aan het Meerstad-meer (minigames batch 3, Meerstad-activiteiten): the rules of a quiet fishing minigame (pure, no DOM, no THREE; node-tested in scri... |
| hengelstatus.js | 78 | De HUD-stand van het hengelen (#985): puur, geen DOM en geen THREE (scripts/hengelhud_test.mjs). |
| hengeltuig.js | 207 | Het hengeltuig van deze speler (#492): vier hengels, zes soorten aas, de lijnsterkte (0-1) en twee verbeteringen aan de lijn (0-2). |
| hengeltuiglive.js | 96 | Het hengeltuig van deze speler in de eigen opslag (gde-hengeltuig-v1, #492): bij de eerste vraag geladen, vertraagd geschreven en nooit onderdeel van een sav... |
| herdchores.js | 84 | De kudde van hoeve Zeldenrust en de dagelijkse verzorging (#1373, audit boer B8). |
| herdview.js | 133 | Het vee van Bezit in de wereld, het pure deel (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.4): welke kuddes er in beeld komen, hoeveel dieren (hoogstens... |
| herdview3d.js | 95 | Het vee van Bezit in de wereld (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.4): hoogstens twaalf dieren per weide met een kudde, rond het binnenpunt van... |
| heritagearea.js | 230 | Monumentgebieden (#953, docs/BOURTANGE-MONUMENT-22-11.md): een plek die als monument moet voelen en niet als modern dorp. |
| herkansing.js | 50 | Herkansing met één toets na een activiteit (Enter op de uitslagkaart, cinematics.js showBanner onOpnieuw). |
| herkenningsalbum.js | 99 | #820: het herkenningspunten-album, puur: de dichtstbijzijnde punten binnen een straal, de stand per soort (kerken, molens, borgen, ...) en het dichtstbijzijn... |
| herkenningspunten.js | 583 | #820: de herkenningspunten van de provincie, gegenereerd uit game/landmarkkits.json. |
| highbeam.js | 22 | The high beam (golf4-g1, audit voertuigen B6 + B14). |
| hintkit.js | 178 | Contextual hints (#201), the pure part: a short text card the first time you get into a vehicle kind or start a minigame, each once per device, and never in ... |
| hintregistry.js | 114 | De hintregistratie (29-11, melding eigenaar: "sommige controllerhints worden niet getoond"): per scherm welke acties er zijn, met een prioriteit, en wat de s... |
| hitchlog.js | 110 | Lokale haperingenlog (#1534, epic #1543): elk beeld dat 250 ms of langer duurt komt met tijdstempel, plek, geheugen, de zwaarste onderdelen van dat beeld en ... |
| hitchprobe.js | 243 | Opt-in frame-time probe for hunting hitches: load with ?hitch (or set window.__hitchOn = true before boot). |
| hlodblocks.js | 164 | HLOD for the far building layer (#1460, ADR 0081; docs/RENDER-STREAMING.md laag 3). |
| hogeplekken.js | 61 | Hoge plekken in het vlakke land (#1641): een terp, een dijk, een heuvel, een duin, waar je op staat en vanaf kijkt. |
| holdingcards.js | 41 | Land en bedrijf in Designsysteem 3 (#1272, UI-kritiek 22-11): elke sectie van Overzicht, Bedrijven en Snackwagen is een DS3-kaart met een kop (icoon, naam, e... |
| holdingreport.js | 40 | Het dagrapport van Bezit als één korte melding (verfijnronde bezit, 22-11): wat bezitlive.dayTick teruggeeft ({ from, to, days, parcels, business, mobile, sn... |
| holdingsmodel.js | 322 | Het model achter het beheerscherm van Bezit (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.3): één lijst van al je percelen met stand, opbrengst per dag e... |
| holdlatch.js | 68 | Tik in plaats van ingedrukt houden (21-11, toegankelijkheid): rennen en richten blijven aan na één tik en gaan uit met een tweede tik. |
| holds.js | 101 | Named holders for flags that several modules share (audit state machines 13-12, finding 37). |
| home.js | 1680 | Thuis: Tammo and Tessa's flat in the House of Groningen tower at the Pleiadenlaan (Paddepoel), with a private garage in its plinth. |
| home3d.js | 642 | Meshes for Tammo and Tessa's home (home.js): the private garage in the plinth of their flat, the lobby door with the bike rack, the flat's floor as a cutaway... |
| homebase.js | 142 | Thuis per verhaalstap (#1121, pakket "verhuizen"): Tammo en Tessa blijven niet in één flat. |
| homefootprint.js | 41 | De voetafdruk van de House of Groningen, op één plek (#1554, aanvulling eigenaar 12-12: op bepaalde LOD's clipt de flat door de garage). |
| homegrowth.js | 84 | Thuis groeit mee (#1372, bijbel 28-11 deel 3 par. |
| homegrowthlive.js | 15 | Thuis groeit mee (#1372), de levende kant: de stand uit homegrowth.js voor de verhaalmomentopname van deze speler. |
| homeplanfolk.js | 102 | Mensen die rondlopen in de binnenkant van een thuisplan (#1162, #1185): Oma Trijntje in haar huis, Lammert in zijn havenkantoor, Tinus in zijn schuur. |
| homeplanfolk3d.js | 33 | De bewoners van een thuisplan in beeld (#1162, #1185; de regels zijn homeplanfolk.js): een figuur per bewoner uit het persoonssysteem (models3d_people.js), l... |
| homeplanlive.js | 169 | De binnenkant van de hoeve en het museum, de levende kant (#1372; de plattegronden en het lopen zijn puur in homeplans.js). |
| homeplans_verhaal.js | 125 | De plattegronden van de drie verhaalthuizen die nog geen binnenkant hadden (#1185, #1162, homebase.js): Oma Trijntjes huis aan de Noorderhaven (logeerkamer e... |
| homeplans.js | 231 | De plattegronden van de twee thuisstanden die een eigen binnenkant krijgen (#1372, bijbel 28-11 deel 3 par. |
| homevoordeel.js | 24 | Eén voordeel per woning (#1671, deel "Thuis geeft per woning één voordeel"): wie in een ander huis wakker wordt, krijgt daar een eigen ontbijt of dutje mee. |
| hoofdmenu.js | 118 | Het hoofdmenu bij de start (ontwerp Spel-UI 24-11): Doorgaan als held met het laatst gespeelde spel, daarna Nieuw spel, Opgeslagen spellen, Samen spelen, Ins... |
| horeca.js | 256 | - |
| horecanamen.js | 50 | Het naamregister van de horecazaken (29-11, wens van de eigenaar: elke echte plek met horeca heeft een zaak met een verzonnen naam). |
| horecazaken.js | 51 | De horecazaken van de wereld als gegevens (game/horecazaken.json, scripts/world/build_horecazaken.mjs): laden, zoeken en de verzonnen naam bij een plek. |
| horizon3d.js | 96 | Impostors voor verre bebouwing (#1320): één InstancedBufferGeometry met de blokken van horizonplan.js, tussen 2 en 10 km, in ÉÉN tekenaanroep. |
| horizonplan.js | 94 | Horizon-impostors (#1320): de verre bebouwing als een paar blokken per plaats, in één lading. |
| hornreact.js | 118 | How the street answers a human driver: traffic ahead of a honking car makes way (or honks back), walkers in its path hurry aside, and a car that skims past a... |
| housing.js | 60 | Woningen om te kopen en te verhuren (epic #1095, #1103; ontwerp docs/BEZIT-21-11.md hoofdstuk 14). |
| htmlescape.js | 13 | Shared HTML escaping for UI templates (pure leaf module, no dependencies). |
| hud_panel.js | 4142 | - |
| hudbus.js | 391 | The one planner for everything that asks for the player's eyes (#104). |
| hudcache.js | 15 | Een cache met één plek voor een dure opzoeking die elke 0,2 s met dezelfde sleutel terugkomt (de straatnaam achter de volgende afslag in de GPS-kaart, hud_pa... |
| hudcalendar.js | 20 | The HUD's date chip and special-day badge, read from the game calendar (calendarday.js: todayInfo, todaySpecial). |
| hudcards.js | 549 | HUD cards: the one place short game messages show up, in the style of the "Nu op G-Music" card (left, under the health bars). |
| hudgate.js | 17 | #659: het pauzemenu verbergt de HUD (visibility: hidden), maar de minimap, de prestatiekaart en de snelheidsmeter-prefetch bleven 60x/s doorrekenen. |
| hudgoal.js | 55 | The words and numbers of the goal bar (UI version 2): as few words as possible, a step count as dots and the direction as an angle. |
| hudgps.js | 77 | The GPS card's next turn (zone B): where the route ahead bends by more than a lane change, and which way. |
| hudlinks.js | 58 | De locatiekaart naast de minimap (straat + plaats/buurt, "Bisschopskwartier / Grunn", #1079): één bron van waarheid voor hoe hoog hij staat. |
| hudlook.js | 176 | The HUD's one visual language (#92, round 2). |
| hudmoney.js | 20 | #661: de geldregel werd elke frame opnieuw geformatteerd (toLocaleString) en de wapen-kind-elementen twee keer per frame opgezocht. |
| hudrules.js | 371 | The HUD's layout rules (the approved "HUD-regels" design): eight fixed zones, at most one thing per zone, four priorities, and what may show when. |
| hudstack.js | 169 | Eén compacte verticale stapel voor de kaarten bovenin beeld (AAA, duivenspot en museum): uitleg, spotopdracht, hoogtekaart, ondertitel en naamplaten lagen ov... |
| hudtext.js | 148 | How much text the HUD may show (#92). |
| hunger.js | 59 | Licht honger (G38, besluit eigenaar 11-12): na een lange dag zonder eten loop je wat trager, tot je iets eet. |
| hungerlive.js | 37 | Licht honger (hunger.js, G38) in het spel: de teller op de wereld (w.honger), de loopfactor voor player.js (w.hungerWalk), één tip per hongerige periode en d... |
| iconmap.js | 77 | De betekenisnamen van het spel naar Phosphor-namen (ADR 0041). |
| icons.js | 35 | De ene iconenmodule van het spel (ADR 0041): Phosphor, gevraagd op betekenis. |
| idleclips.js | 50 | De losse wachtclips van een mens (rondkijken, horloge, wippen, koffie, lezen), puur: geen three.js, geen scène (#985). |
| idledraw3d.js | 25 | H2 (#1460): een effectpool die niets toont, hoeft ook niet getekend te worden. |
| impactbalance.js | 80 | Impacten en schade aan voertuigen (#934): alle drempels en factoren op één plek. |
| impactclasses.js | 131 | De ene tabel van botsklassen (#1460, docs: audit wereldstijl en fysiek, 6.2): elke propsoort heeft één klasse, en de klasse zegt hoe hij zich gedraagt als je... |
| inbraak.js | 374 | Inbreken in een woning (#1401, ADR 0068): de koppeling van de pure regels (inbraakregels.js) met het spel. |
| inbraakburen.js | 59 | Inbreken (#1401, golf13): de buren herkennen je. |
| inbraakgesprek.js | 79 | Inbreken (#1401): de geweldloze uitweg. |
| inbraakmeter.js | 51 | #1677 (vervolg van #1625): inbreken laat zien wat het spel denkt. |
| inbraakmeterui.js | 20 | De meter van de bewoner (DOM, tekening in inbraak.css): een strook boven het lockpickbalkje met gezien, belklok of slaapbalk en een tekst. |
| inbraakregels.js | 252 | Inbreken in een woning (#1401, ADR 0068): de pure regels. |
| inbraaktas.js | 63 | De tas, de terugweg en de naklank van een inbraak (#1677), bedraad op de pure regels in inbraakregels.js. |
| inbraakuitkijk.js | 89 | Inbreken (#1401): een tweede speler als uitkijk. |
| inbraakuitkijklive.js | 33 | De haken van inbraakuitkijk.js naar het spel (#1401): H bij een woning waar een medespeler inbreekt = de bewoner afleiden (Shift+H: de inbreker waarschuwen). |
| indicators.js | 107 | Turn signals and hazard lights. |
| input.js | 410 | With Shift held e.key is '!' etc., so digits are also tracked via e.code. |
| inputdevice.js | 87 | Het actieve invoerapparaat (#151, #200): toetsenbord+muis ('kb'), controller ('pad') of aanraking ('touch'). |
| inputglyphs_data.js | 689 | Generated by scripts/input_glyph_map.mjs from the Kenney Input Prompts font maps (CC0). |
| inputglyphs_ink.js | 4 | Gegenereerd door scripts/input_glyph_ink.mjs (niet met de hand wijzigen): inkthoogte in fonteenheden (van 2048) per glyph waarvan de inkt niet 983 is (de sta... |
| inputglyphs.js | 115 | Input glyphs (keyboard, mouse, controller, touch) from the Kenney Input Prompts fonts (CC0, game/fonts/input). |
| inrichting.js | 213 | De flat inrichten (#206, #359): sommige meubels van furniture.js (lamp, plant, kast, tv, bureau, bank en bedden) kunnen op een andere plek staan. |
| instapketen.js | 214 | De instapketen (#1533): niemand stapt "magisch" in. |
| instrumenten.js | 184 | Instrumentenpaneel voor het vliegtuig (#444, #397): hoogte, snelheid, kompas, kunstmatige horizon, gas, kleppen en landingsgestel, wind en de toetsen. |
| interieur3d.js | 137 | Draws the ground floors of interieurplan.js (Forum, Martinikerk, Der Aa-kerk, Korenbeurs) as one vertex-coloured mesh per building, shelled like the Groninge... |
| interieurplan.js | 380 | Walkable ground floors of the Forum, the Martinikerk, the Der Aa-kerk, the Korenbeurs, the station hall, the Sint-Jozefkathedraal, the Stadsschouwburg, the R... |
| interior_counter_goal.js | 59 | Waypoint naar de balie (wens eigenaar 29-11: "Misschien moet het waypoint van al die dingen bij de balie zijn (binnen) ipv aan de gevel?"). |
| interior_door_cue.js | 44 | De deur laat zien dat je naar binnen kunt (wens eigenaar 29-11: "de deur mag wel iets meer laten zien dat je naar binnen kunt"). |
| interior_door_cue3d.js | 122 | De tekening van de deur-cue (interior_door_cue.js): een zacht pulserend deurkader, een mat voor de deur, een bordje OPEN of GESLOTEN en bij een glazen pui ee... |
| interioraccess.js | 75 | Wie mag er altijd in, wat de klok ook zegt (#1150, openingstijden van interioropening.js). |
| interioractivity.js | 234 | What the people in an interior DO (epic Interieurs, #1150, round 3): a small, cheap state machine per person with 3 to 6 activities per role, as data. |
| interioraudit.js | 301 | The walkability audit of an interior layout (#1150, owner 19-12: "geen blokkades voor deuren of ramen en wel doorloopbaar"). |
| interiorbuild3d.js | 616 | Draws one interior (epic Interieurs, #1150): the shell of the hall (floor, ceiling, walls with the doorway and the windows of the facade, lamps) and every it... |
| interiorbuy.js | 45 | What you can buy at the counter of an interior that has no menu of its own (epic Interieurs, #1150): one small product per shop or café type, with price and ... |
| interiorcam.js | 136 | De volgcamera in een binnenruimte (#1517): een kortere arm en meubels in de camerastraal. |
| interiorcensus.js | 53 | Tellers van de interieurs (docs/INTERIEUR-PERFORMANCE.md, eis 9): per levend interieur de knopen, meshes, draw calls, materialen, programmavarianten en de bo... |
| interiorcrowd.js | 89 | How busy an interior is and what the people there do at what time of day (epic Interieurs, #1150, round 4). |
| interiorcustomers.js | 50 | Customers of an own business (epic Bezit #1102 x epic Interieurs #1150): the hook `customers(b)` says how many customers the turnover of today is worth (at m... |
| interiorcut3d.js | 91 | De snede van de binnenruimte-isolatie in three (de pure kern: interiorcutshader.js). |
| interiorcutshader.js | 81 | De snede van de binnenruimte-isolatie, puur (geen THREE): welke vertex- en fragmentcode een wereldmateriaal erbij krijgt om alles binnen een binnenvolume weg... |
| interiordoor.js | 110 | De deur van een betreedbaar pand op scharnieren (epic Gebouwen en interieurs, #1554): geen lineaire teleport van dicht naar open maar een hoekversnelling met... |
| interiordressing.js | 180 | The set dressing of an interior (#1150, owner 19-12: "levendig en low-poly maar wel gedetailleerd"): the small things that make a room lived in, on and aroun... |
| interiorfill.js | 120 | Big halls get furniture and figurants that fit their function (epic Interieurs, #1150, r8 22-11). |
| interiorflat.js | 295 | Flats in de wereld (#1556, opdracht 19-12): de verdiepingen van een appartementencomplex. |
| interiorfloors.js | 85 | Floors of an interior (epic Interieurs, #1150, wish 28-11 "meerdere verdiepingen beter uitwerken"): the pure bits that tell you which floor you are on, how i... |
| interiorframe.js | 201 | The frame of an enterable interior (epic Interieurs, #1150): where the hall of a building lies behind its front door. |
| interiorgeom.js | 26 | Shared geometry of the interior layout: faces, footprints, facade windows and the two role sets. |
| interiorglass.js | 771 | Window glass with interior mapping: every pane shows a fake room (ray/box intersection in pane-local metres) behind fresnel-weighted reflections. |
| interiorisolation.js | 87 | Binnenruimte-isolatie in het spel (eigenaar 22-11: "ik zie nog dingen uit de wereld door de interieurs heenkomen, los dat structureel op"). |
| interiorkinds.js | 224 | The interior kinds (epic Interieurs, #1150) as data: what a building type becomes inside, how big the hall must be, when the door is open, what is heard insi... |
| interiorlayout.js | 1519 | The layout generator of the interiors (epic Interieurs, #1150): hall rectangle + kind + seed in, a layout out: rooms, partition walls, furniture, spots for p... |
| interiorload.js | 48 | Wanneer een interieur gebouwd wordt (#1550): niet meer alleen binnen 24 m, maar binnen 24 m EN met zicht op een raam of de deur, of vlakbij, of omdat een scè... |
| interiorlook.js | 96 | The look of the rooms behind the windows, as plain numbers (epic Interieurs, #1150). |
| interiormap.js | 66 | The map layer "Betreedbaar" (epic Interieurs, #1150, round 2): the places you can walk into, as a small door badge on the full map. |
| interiorminimum.js | 48 | Het interieurminimum per zaak (#1694, #1554): wat er in elke soort en variant minstens moet staan voor het die zaak is. |
| interiornpc.js | 101 | The people in an interior (epic Interieurs, #1150): the look of each role as plain data (what buildPersonMesh wants), deterministic from the building seed an... |
| interioropening.js | 39 | Openingstijden van de panden die je kunt betreden (opdracht eigenaar 19-12, "winkels, horeca, publiek: openingstijden"; epic #1150). |
| interiorplaces.js | 119 | Named places that can be entered (epic Interieurs, #1150; wish of the owner 28-11: "Ook alle kerken en belangrijke gebouwen"). |
| interiorplanner.js | 30 | Which interiors live right now (epic Interieurs, #1150): the rule of the stream planner for interiors, as a pure function so a walk along a street can be sim... |
| interiorportals.js | 61 | The portals of a live interior (#1460, ADR 0081; docs/RENDER-STREAMING.md laag 2, docs/INTERIEUR-PERFORMANCE.md eis 4). |
| interiorprofile.js | 39 | Het gebouwprofiel zoals de interieurs het nodig hebben (opdracht eigenaar 19-12, "interieurs overal waar die passen"; epic #1150): gebouwprofiel(b) -> { type... |
| interiorprops_data.js | 31 | GEGENEREERD door scripts/akte1/meubels_converteer.mjs uit de CC0-packs van Quaternius (zie docs/MEUBEL-LICENTIES.md). |
| interiorprops3d.js | 145 | Meubels en huisraad uit het interieurregister (propregister.js INTERIEUR_REGISTER; de data maakt scripts/akte1/meubels_converteer.mjs in interiorprops_data.js). |
| interiorroomfill.js | 126 | De kamers van interiorrooms.js in een plan zetten: de tussenmuren met hun deuropeningen, en per kamer de meubels die bij de functie en het tijdperk van het p... |
| interiorrooms.js | 206 | De kamerindeling van een interieur (opdracht eigenaar 19-12, "interieurs overal waar die passen"; epic #1150, #1162). |
| interiorrules.js | 172 | From a building to its interior plan (epic Interieurs, #1150): is it enterable, what kind, how big is the hall behind the front door, and what is in it. |
| interiors.js | 1057 | Enterable interiors in the world itself (epic Interieurs, #1150, docs/INTERIEURS-21-11.md, ADR 0044). |
| interiorseats.js | 69 | De zitplekken in de interieurs (#1400): dezelfde ankers als waar de mensen van het pand op zitten (interioractivity.js anchorsOf: stoel, kruk, bank, kerkbank... |
| interiorsight.js | 30 | Looking into an interior from outside (epic Interieurs, #1150, round 4). |
| interiorspots.js | 56 | Which place lies in which building (epic Interieurs, #1150): the facilities of the world (FAC.all rows: cafés, the police, pharmacies, garages, fuel stations... |
| interiortexts.js | 92 | All player-facing text of the interiors (epic Interieurs, #1150): prompts at the spots of use, what the people behind the counter say, the closed-door lines. |
| interiorupper.js | 134 | The second floor of an interior (epic Interieurs, #1150, round 2): a straight stair along a side wall of the hall, a landing at the back, and a layout upstai... |
| interiorvolume.js | 94 | Binnenruimte-isolatie, de pure kern (eigenaar 22-11: "ik zie nog dingen uit de wereld door de interieurs heenkomen, los dat structureel op"). |
| interiorwalk.js | 95 | Walking in an interior (epic Interieurs, #1150): the collision of the hall, its walls, its furniture and the doorway in the facade. |
| interiorwander.js | 81 | People who walk around in an interior (epic Interieurs, #1150, round 2): customers browse the shop floor, guests move to another table, visitors cross the hall. |
| intochten.js | 115 | De intocht spelen (#704 epic): de wachtrij van gebiedenlive.js leegmaken wanneer de speler rustig is, en de korte "thuiskomst" voor een geliefde buurt (#736)... |
| introkitchen3d.js | 414 | Tessa's kitchen in the Oosterparkwijk at dawn, for the opening of a new game: a closed room staged high above the street (only its inside is ever in view). |
| intromontage.js | 1953 | Recorded montage dialogue: the story manifest ("<speaker>/<text>"), then the lines manifest (linevoice.js) for the newer lines. |
| introwater.js | 29 | Water for the intro montage (#1338): the canal route is a rough centre line that on the Diepenring lies a few metres on the quay, so a boat put on it sat on ... |
| invariantpanel.js | 71 | Invariant panel (?dev, desktop --dev; F7): checks the rules of invariantswatch.js twice a second on the running game and shows what is broken, so a NaN, two ... |
| invariants.js | 194 | Invariants of the game state (audit state machines 13-12, docs/STATEMACHINE-FIXES-13-12.md and docs/INVARIANTEN-FUZZ-13-12.md). |
| invariantslive.js | 40 | The dev checker for the invariants of invariants.js (audit state machines 13-12): once per frame in dev mode, a broken rule gives one console line per second... |
| invariantswatch.js | 105 | Invariants of the game state (QA, 13-12): the rules that must hold at every frame, whatever the player did. |
| itemthumbblank.js | 18 | Is the thumbnail blank (fully transparent)? Only in a browser with canvas; elsewhere the picture stays. |
| jellebaas.js | 62 | Jelle als eindbaas (#1139, WP16 van de verhaal-epic): per akte een offerte aan het begin, een zichtbare handlanger bij zijn streken en (Bezit, rival.js) het ... |
| jnvraag.js | 47 | Eén J/N-druk beantwoordt hoogstens één vraag (audit 13-12, bevinding 5). |
| jobregels.js | 22 | Regelwidgets voor bijbanen (#989): een klus geeft in `view(c)` een lijst `regels` ({ id, type, opt, inv }) en de HUD tekent ze met de regelwidget (hud_panel.... |
| jsoncache.js | 31 | Shared static JSON promise cache: deduplicates in-flight and resolved fetches for local game data files (waterplekken.json, marinas.json, sluizen.json, vlieg... |
| junctions.js | 448 | Junction analysis shared by the traffic lights, road markings, traffic signs and the traffic AI, so what the player sees painted on the road is what the AI a... |
| kaartactie.js | 154 | De actiebalk bij een klik op de kaart (#445). |
| kaartactieui.js | 215 | De opmaak van de actiebalk, de reiskeuze en de uitleg op de kaart (#445, #602). |
| kaartjescontrole.js | 162 | Kaartjesknipper (#437): treinloopbaan niveau 3. |
| kaartkader.js | 29 | Het kader van de grote kaart (#901). |
| kaartkleuren.js | 226 | Eén kleurmodule voor de kaart en de minikaart (20-11, ds-tokens): de kleuren van alles wat de kaart bovenop het land tekent komen uit het designsysteem (ds-t... |
| kaartontdekking.js | 64 | Kaartontdekking (#899): de onbezochte gebieden echt uitgrijzen. |
| kaartonthulling.js | 253 | Kaartonthulling (#990): de pure regels achter het visuele ontdekken van de kaart. |
| kaartpad.js | 38 | De kaart met een controller (#1545): twee standen, zuiver en zonder DOM. |
| kaartteleport.js | 17 | Shift+klik op de kaart (#180): verplaatst de speler naar die plek. |
| kaartverkoop.js | 38 | Kaartverkoop solo (#1631, G10/G11): rijd je de stoptrein alleen, dan verkoop je zelf kaartjes aan de reizigers die zonder kaartje instapten. |
| kadebootplan.js | 30 | De dienstboot van de Kadedienst (#1563, golf12): bij elke jachthaven ligt een vrije rondvaartboot klaar voor wie de dienst wil varen. |
| kadedienst.js | 30 | De kadedienst (kwaliteitsronde 0.70, S11, #1478): de dienst langs drie kades uit activities.js (VAARDIENST), los en puur, zodat scripts/kadedienst_test.mjs d... |
| kapotrichting.js | 46 | Samen spelen: hoe een prop kapotging, niet alleen dát (golf5-h1). |
| kapperkeuze.js | 43 | De kapper aan de stoel (epic Autotuning ronde 4, #1155): een dunne adapter tussen het kapsel-menu (shops.js hairSections) en de kapsels van het kledingsystee... |
| karakterbonus.js | 249 | Karakterbonus (#1005, #981): wat een speelbaar personage extra kan. |
| karakterkast.js | 38 | Karaktermaker (19-12): het haar in de kast, in de vorm van de menu's van clothingpanel.js (secties met items). |
| karaktermaker.js | 316 | Karaktermaker (19-12): de stappen van de maker, in drie standen met dezelfde gegevens: 'begin' (het begin van het spel: lichaam, huid, haar, gezicht en start... |
| karaktermakerui.js | 189 | Karaktermaker (19-12, opnieuw opgemaakt 21-12): het beginscherm van een nieuw spel. |
| kartbaan.js | 940 | - |
| kartbaandata.js | 84 | The real kart track of Ulrum (issue #176): OpenStreetMap way 474012393 ("Kartbaan Ulrum", highway=raceway, sport=karting), the ring of its vertices as [lat, ... |
| kartbaanspoor.js | 14 | The track of Karten in Ulrum in the game's own frame (pure, no THREE): kartbaan.js draws and drives on it, and multiplayerwedstrijd.js (an online race, #443)... |
| kartline.js | 41 | The ideal line of a kart track for the map (#180). |
| kartrace.js | 291 | Karten in Ulrum: the track, the light kart and the drivers. |
| kartstatus.js | 66 | De HUD-stand van de kartbaan (#985): puur, geen DOM en geen THREE (scripts/karthud_test.mjs). |
| keiroute.js | 10 | KEI-week bike race: one clockwise lap through the binnenstad, taken from the walk/cycle network. |
| kennissen.js | 168 | Kennissen met standen (#1618, vervolg op bekenden.js en residents.js). |
| kenteken.js | 35 | Verzonnen kentekens met tekens (#1694): een geel bord met een blauwe band en een zescijferig-letterpatroon dat NOOIT een echt kenteken is. |
| kenteken3d.js | 65 | Kentekenplaten met tekens op auto's (#1694, kenteken.js): een gedeelde atlas van 16 verzonnen platen en twee vlakken per auto (voor en achter, in een mesh) d... |
| kermis_uitslag.js | 43 | De uitslag van de kermisrit (A2, de botsauto's, kermis.js): het publiek van de kermisavond reageert op de medaille. |
| kermis.js | 1016 | Kermis op de Grote Markt. |
| kermisstatus.js | 60 | De HUD-stand van de botsauto's op de kermis (#985): puur, geen DOM en geen THREE (scripts/kermishud_test.mjs). |
| keuzewerk.js | 359 | Small text jobs for the Stad (refs #26): "Het Loket" (forms, a queue and a stamp), "StudieStaat" (an invented student-loan office) and "Vigilantia" (a made-u... |
| keycap.js | 212 | One key hint as a keycap: the glyph of a control token (prompts.js, hudcards.js, the Besturing table), and the text form {E} / "druk op E" in running text. |
| kiekdoarregels.js | 148 | Kiekdoar: de koppen en de pure selectie (#812/#818). |
| kielzogveld.js | 108 | Kielzog als golfveld (#417): het wateroppervlak zelf tilt op achter een hard varende boot, in een V die met de vaart meegroeit en met de afstand uitdooft. |
| kledingcatalogus.js | 273 | Kleding als data (#1151, blok B): badkleding, schoenen met en zonder hak, de studenten-, bejaarden- en sportsets, parodiemerken en het advies per leeftijd. |
| kledingdikte.js | 20 | Dikte en pasvorm per kledingstuk (besluit eigenaar 19-12: "veel kleding lijkt heel erg dik, zelfs de dunne trui"). |
| kledingkeuze.js | 28 | Vermomming als keuze (#1639): in de outfitlijst van de kast staat per bewaarde outfit wat hij aan de politie verandert, zodat de speler zelf kiest welke outf... |
| kledingvolume.js | 1103 | Kleding met volume (#1151): echte low-poly kledingstukken met silhouet (kragen, revers, panden, mouwen, capuchons, zolen, randen) in plaats van platte vlakken. |
| klimstatus.js | 66 | De HUD-stand van de klimtoren (#985): puur, geen DOM en geen THREE (scripts/klimhud_test.mjs). |
| klimtoren.js | 440 | contexthints.js haalt prompts.js binnen en die weer activities.js (en dus deze module): een statische import sloot een cyclus van twaalf modules. |
| knal.js | 40 | Dieren horen een knal (#1627, bevinding 13): een schot van een speler jaagt de dieren in de buurt weg, ook als de schutter een gast is. |
| knockfx3d.js | 288 | Slapstick feedback for the knockdowns that stay non-lethal (H3's stunt evening, pedestrians.js stuntKnock): a puff of dust where someone goes down, comic sta... |
| koppelen.js | 107 | Aanhangers en opleggers los- en aankoppelen door de speler (#1887): X in een stilstaande auto of trekker. |
| krantenrules.js | 129 | De krant- en folderronde ("Krantenwijk", sidejob_krantenwijk.js, #405): de regels zonder DOM en zonder THREE, zodat scripts/krantenrules_test.mjs ze in node ... |
| krantenstatus.js | 66 | De HUD-stand van de krantenwijk (#985): puur, geen DOM en geen THREE (scripts/krantenhud_test.mjs). |
| kunst/artbooklet.js | 24 | Het boekje van de Kunstroute (#1733): wat de speler al ontdekte, als blok onder Prestaties. |
| kunst/artwalk.js | 28 | De Kunstroute (v077-x-kunst): het verzamelboekje van de speler met de kunstwerken die hij ontdekte. |
| kunst/artworks.js | 107 | GEGENEREERD door scripts/world/top_kunstwerken.mjs (niet met de hand bewerken; correcties staan in scripts/world/kunst_overrides.mjs). |
| kunst/kunst3d.js | 219 | De top 100 kunstwerken van de provincie in de wereld (v077-x-kunst, docs/KUNST-ONTWERP.md). |
| kunst/kunstdata.js | 185 | Kunstwerken in de openbare ruimte (v077-x-kunst, docs/KUNST-ONTWERP.md): de tabellen en pure regels. |
| kunst/kunstmodels.js | 429 | De bouwbibliotheek voor kunstwerken in de openbare ruimte (v077-x-kunst, docs/KUNST-ONTWERP.md): één parametrische bouwer per soort (staand, zittend, ruiter,... |
| kunst/kunstplan.js | 78 | De plaatsing van de kunstwerken op de echte kaart (v077-x-kunst): pure regels, geen three. |
| laadarm.js | 24 | De laadarm van de laadmachine: hoe hoog de arm staat en hoe de bak gekanteld is. |
| laadarm3d.js | 66 | De beweegbare delen van de laadmachine: de arm draait om zijn scharnier op het achterframe, de bak om het eind van de arm (hij blijft vlak als de arm omhoog ... |
| lading.js | 30 | De lading op open wagens (#1887): dieplader-opleggers en bagagekarren, ook met de oogst van de boerderij. |
| lading3d.js | 151 | Het beeld van de lading (lading.js): los op een laadvloer van x0 tot x1, op hoogte y, `breed` meter breed. |
| landfeel.js | 97 | Landing and dust feel (juice, 23-11): what the feet and the wheels throw up when they touch down or pull away. |
| landingchallenges.js | 30 | Landingsuitdagingen (#1635): een vaste lijst van zes kleine uitdagingen die een landing op een baan kan halen, naast het cijfer van landinggrade.js. |
| landinggrade.js | 85 | De landing als moment (golf 4, g4): na elke landing op een baan een cijfer van 1 tot 10 uit de getallen die het vliegmodel al heeft (daalsnelheid, snelheid) ... |
| landmarkkit.js | 1094 | Landmark kits (docs/PROVINCIE-PLAN.md 3b, LK1): a recognisable building for a place from its OSM data. |
| landmarklayer3d.js | 236 | Draws landmark-kit buildings (landmarkkit.js) for a list of placed parameter sets: full detail within R0 of the focus, one at a time as they come near (own m... |
| landmarkmaterials.js | 21 | The six shared materials of the landmark models (plain, brick, glass, metal, tile, lit glass): a leaf, so paddepoel3d.js and landmarks3d.js do not import eac... |
| landmarkmodels.js | 146 | Real (non-procedural) 3D models for specific named landmark buildings, generated externally (Claude Design) from the prompts in docs/3d-model-prompts.md and ... |
| landmarks/academiegebouw.js | 103 | Academiegebouw (University of Groningen, 1909), on the BAG outline of pand 0014100010960215 (docs/MODELGATEN-19-12.md): the Dutch neo-Renaissance main buildi... |
| landmarks/deraachurch.js | 54 | Der Aa-kerk: a Gothic hall church with a big west tower: a square brick tower in stages with a belfry, a clock, corner turrets and a slender spire; the nave ... |
| landmarks/euroborg.js | 88 | Euroborg (stadium of the football club): one of its four stands per building footprint (the map has four Euroborg buildings). |
| landmarks/forum.js | 194 | Forum Groningen (Nieuwe Markt, 2019), on its real shape (docs/FORUM-VORM.html, docs/MODELGATEN-19-12.md): the outline is the BAG outline of pand 001410002218... |
| landmarks/goudkantoor.js | 58 | Goudkantoor (Grote Markt, 1635): a Dutch Renaissance house in red brick with sandstone bands, two floors of wide mullioned windows with red shutters and a po... |
| landmarks/herobuild.js | 41 | Hero-landmarks: the slice scheduler (docs/LANDMARKS-HERO.md). |
| landmarks/herocity2_care.js | 20 | Hero-landmarks stad 2, groep zorg: het UMCG-terrein en andere zorggebouwen (zie herocity2_education.js voor de velden). |
| landmarks/herocity2_commerce.js | 31 | Hero-landmarks stad 2, vervolg: bedrijfs-, winkel- en kantoorgebouwen en flats uit de lijst "nog niet gebouwd" van docs/LANDMARKS-HERO-STAD2.md (zie herocity... |
| landmarks/herocity2_culture.js | 17 | Hero-landmarks stad 2, groep cultuur en winkels: podia, buurt- en winkelgebouwen, hotels (zie herocity2_education.js voor de velden). |
| landmarks/herocity2_data.js | 5 | Gegenereerd door scripts/data/hero_stad2_sites.mjs uit de OSM-gebouwlaag en de BAG-hoogte (hmax, h50): niet met de hand bewerken. |
| landmarks/herocity2_education.js | 60 | Hero-landmarks stad 2, groep onderwijs: de universiteit, hogescholen, colleges en scholen van de stad (centrum en Zernike). |
| landmarks/herocity2_geom.js | 155 | Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): pure plan geometry for polygons in the local frame of a model (metres, x along the long axis of the foo... |
| landmarks/herocity2_highrise.js | 35 | Hero-landmarks stad 2, groep hoogbouw: woontorens, flats en torens van de stad (zie herocity2_education.js voor de velden). |
| landmarks/herocity2_housing.js | 70 | Hero-landmarks stad 2, groep hoogbouw (vervolg): de overige flats, woontorens en hotels vanaf 28 m (zie herocity2_education.js voor de velden). |
| landmarks/herocity2_kit.js | 448 | - |
| landmarks/herocity2_more.js | 38 | Hero-landmarks stad 2, vervolg: gebouwen uit de lijst "nog niet gebouwd" van docs/LANDMARKS-HERO-STAD2.md, elk met zijn eigen groep (zie herocity2_education.... |
| landmarks/herocity2_points.js | 40 | Hero-landmarks stad 2: the best-known of the buildings get a discovery point like the other landmarks (cinematics.js checkLandmarks: close enough and the sig... |
| landmarks/herocity2_presets.js | 29 | Hero-landmarks stad 2: stijlvoorbeelden per bouwtype en tijdperk (herocity2_kit.js, STYLE_DEFAULTS). |
| landmarks/herocity2_registry.js | 64 | Hero-landmarks stad 2 (docs/LANDMARKS-HERO-STAD2.md): the registry of the buildings of the city outside the first seventeen (education, care, culture, sport,... |
| landmarks/herocity2_specs.js | 14 | Hero-landmarks stad 2: alle gebouwspecs per groep (de voetafdrukken komen uit herocity2_data.js, gegenereerd door scripts/data/hero_stad2_sites.mjs). |
| landmarks/herocity2_sport.js | 17 | Hero-landmarks stad 2, groep sport: zwembaden, ijsbaan, sporthallen (zie herocity2_education.js voor de velden). |
| landmarks/herodedupe.js | 21 | Nooit twee heromodellen op een plek: de provinciesites (haven, industrie, energie, masten) geven plaats aan een heromodel van een andere groep binnen 15 m (d... |
| landmarks/heroerfgoed_churches.js | 209 | Erfgoed-hero's, kerken en synagogen (docs/LANDMARKS-HERO-ERFGOED.md). |
| landmarks/heroerfgoed_data.js | 407 | Gegenereerd door scripts/hero_erfgoed_data.mjs (niet met de hand wijzigen): omtrek (lokaal vlak: x langs de lange as, z dwars), rechthoekopdeling, hoogte (3D... |
| landmarks/heroerfgoed_farms.js | 106 | Erfgoed-hero's, monumentale boerderijen (docs/LANDMARKS-HERO-ERFGOED.md): kop-hals-romp op de rechthoeken van de echte omtrek: de grootste rechthoek is de ro... |
| landmarks/heroerfgoed_index.js | 32 | Erfgoed-hero's: het register (docs/LANDMARKS-HERO-ERFGOED.md). |
| landmarks/heroerfgoed_lib.js | 244 | Erfgoed-hero's: gedeelde bouwstenen (docs/LANDMARKS-HERO-ERFGOED.md). |
| landmarks/heroerfgoed_manors.js | 171 | Erfgoed-hero's, borgen, kastelen en landhuizen (docs/LANDMARKS-HERO-ERFGOED.md). |
| landmarks/heroerfgoed_mills.js | 134 | Erfgoed-hero's, molens (docs/LANDMARKS-HERO-ERFGOED.md): een achtkant lichaam op de rechthoek van de omtrek, een stelling (galerij met hekwerk) bij een stell... |
| landmarks/heroerfgoed_misc.js | 111 | Erfgoed-hero's, poorten, torens en bijzondere bouwwerken (docs/LANDMARKS-HERO-ERFGOED.md): de poorten van de vesting Bourtange (een doorgang met rondboog doo... |
| landmarks/heroerfgoed_towers.js | 3 | Gegenereerd door scripts/hero_erfgoed_towers.mjs: torens (OSM man_made=tower of building:part) binnen de omtrek, in het lokale vlak van het gebouw. |
| landmarks/herofootprints.js | 34 | Hero-landmarks: the footprints the models are placed on, as the map data gives them (the minimum-area rectangle of the building outline: landmarkkit.js outli... |
| landmarks/herokit.js | 527 | Hero-landmarks (docs/LANDMARKS-HERO.md, ADR 0077): the shared building library. |
| landmarks/herolayer3d.js | 229 | Hero-landmarks, the three.js side (docs/LANDMARKS-HERO.md, ADR 0077). |
| landmarks/herolod.js | 94 | Hero-landmarks: the LOD rules (docs/LANDMARKS-HERO.md, ADR 0077). |
| landmarks/herooutline.js | 324 | Hero-landmarks on their real outline (docs/MODELGATEN-19-12.md): the tools for a model that follows the BAG outline of its pand (herooutlines.js) instead of ... |
| landmarks/herooutlines.js | 18 | Hero-landmarks on their real outline: the BAG outline (OSM ref:bag) of each pand in the local frame of its footprint (x along the long axis, z across; herola... |
| landmarks/heroprovincie_hal.js | 410 | Hero-landmarks provincie: the building families on a true outline (docs/LANDMARKS-HERO-PROVINCIE.md): power and boiler halls, gas units, data centres, factor... |
| landmarks/heroprovincie_kit.js | 181 | Hero-landmarks provincie: helpers for the industrial families (docs/LANDMARKS-HERO-PROVINCIE.md). |
| landmarks/heroprovincie_layer3d.js | 81 | Hero-landmarks provincie, the scene side (docs/LANDMARKS-HERO-PROVINCIE.md). |
| landmarks/heroprovincie_looks.js | 30 | Hero-landmarks provincie: wat het echte gebouw eruit ziet, als gegevens (docs/LANDMARKS-HERO-PROVINCIE.md, "Mapillary"). |
| landmarks/heroprovincie_mast.js | 84 | Hero-landmarks provincie: transmitter masts and harbour lights (docs/LANDMARKS-HERO-PROVINCIE.md). |
| landmarks/heroprovincie_points.js | 13 | Hero-landmarks provincie: de ontdekpunten (docs/LANDMARKS-HERO-PROVINCIE.md). |
| landmarks/heroprovincie_registry.js | 53 | Hero-landmarks provincie: the registry (docs/LANDMARKS-HERO-PROVINCIE.md). |
| landmarks/heroprovincie_rond.js | 231 | Hero-landmarks provincie: the round families (docs/LANDMARKS-HERO-PROVINCIE.md): storage tank, silo, chimney stack, water tower. |
| landmarks/heroprovincie_sites.js | 570 | Hero-landmarks provincie: de plaatsen en maten van de modellen (gegenereerd door scripts/hero_provincie_sites.mjs uit OSM (ODbL) en 3D BAG (CC BY, hoogtes); ... |
| landmarks/heroregistry.js | 143 | Hero-landmarks: the registry (docs/LANDMARKS-HERO.md). |
| landmarks/herostationfootprints.js | 46 | Stations-hero: de voetafdrukken van de stationsmodellen (docs/STATIONS-HERO.md), gemaakt met scripts/stations_hero_footprints.mjs uit de OSM-omtrekken (x, y ... |
| landmarks/herostations_buildings.js | 139 | Stations-hero: the station BUILDINGS (docs/STATIONS-HERO.md): the small regional station (streekstation) and the large station building (stationsgebouw, a ma... |
| landmarks/herostations_canopies.js | 190 | Stations-hero: the station CANOPIES and shelters (docs/STATIONS-HERO.md): the platform roof (perrondak), the platform shelter (halte), the bus shelter row (b... |
| landmarks/herostations_layer3d.js | 43 | Stations-hero: the free-standing station objects (docs/STATIONS-HERO.md), the ones that have no building to be carried by: - platform sets on the platform st... |
| landmarks/herostations_links.js | 71 | Stations-hero: the ends of the station footbridges and tunnels (docs/STATIONS-HERO.md): the stair-and-lift tower of a footbridge and the lift head with canop... |
| landmarks/herostations_platform.js | 65 | Stations-hero: where the platform sets stand on the platform rows of the map (docs/STATIONS-HERO.md). |
| landmarks/herostations_registry.js | 71 | Stations-hero: the registry of the station models (docs/STATIONS-HERO.md). |
| landmarks/herostations_sites.js | 101 | Stations-hero: de vrijstaande stationsplekken (abri's bij busknooppunten en P+R, kiosken, fietsenstallingen), gemaakt met scripts/stations_sites.mjs uit de O... |
| landmarks/herosteden_core.js | 65 | Hero-steden: the generic ring building (docs/LANDMARKS-HERO-STEDEN.md). |
| landmarks/herosteden_data.js | 237 | Hero-steden (docs/LANDMARKS-HERO-STEDEN.md): de gekozen gebouwen buiten de stad Groningen met hun echte omtrek. |
| landmarks/herosteden_flats.js | 40 | Hero-steden, group "flats en torens" (docs/LANDMARKS-HERO-STEDEN.md): a residential tower (toren) and a long slab (strook) on the real outline: window bays, ... |
| landmarks/herosteden_footprints.js | 4 | Hero-steden: the footprint rows in the shape of herofootprints.js (entry id, key, rectangle of the outline), for the tests and the gallery. |
| landmarks/herosteden_hallen.js | 90 | Hero-steden, group "hallen en bedrijven" (docs/LANDMARKS-HERO-STEDEN.md): shopping centres, factories and warehouses, a hotel and sports centres on the real ... |
| landmarks/herosteden_historisch.js | 39 | Hero-steden, group "historisch" (docs/LANDMARKS-HERO-STEDEN.md): the canal houses of Appingedam with their hanging kitchens (hangende keukens): a brick house... |
| landmarks/herosteden_kit.js | 248 | Hero-steden (docs/LANDMARKS-HERO-STEDEN.md): the shared parts for the large buildings outside the city of Groningen. |
| landmarks/herosteden_look.js | 88 | Hero-steden: what the buildings LOOK like, as data (docs/LANDMARKS-HERO-STEDEN.md). |
| landmarks/herosteden_markers.js | 15 | Hero-steden: the buildings as map points and discoveries (map.meta.landmarks, like the city's landmarks: map marker, fast travel, the discovery message when ... |
| landmarks/herosteden_ortho.js | 131 | Rechthoekige omtrek uit een gewone omtrek, in het vlak van de omhullende rechthoek (x en z langs de assen). |
| landmarks/herosteden_palet.js | 22 | Hero-steden: gevelkleuren uit de paletten van Mapillary-beelden (alleen kleurcodes), voor gebouwen zonder handgeschreven uiterlijk waarvan de beeldvergelijki... |
| landmarks/herosteden_publiek.js | 92 | Hero-steden, group "publiek" (docs/LANDMARKS-HERO-STEDEN.md): theatres and arts centres, town halls and offices, schools, hospitals and care centres on the r... |
| landmarks/herosteden_registry.js | 67 | Hero-steden: registry (docs/LANDMARKS-HERO-STEDEN.md). |
| landmarks/herosteden_roof.js | 139 | Hero-steden: the real roof shape (docs/LANDMARKS-HERO-STEDEN.md). |
| landmarks/martinichurch.js | 81 | Martinikerk: a Gothic hall church: a nave of three aisles' width under one roof, a transept, a taller choir with a polygonal apse, tall pointed windows with ... |
| landmarks/martinitoren.js | 99 | Martinitoren (de Olle Grieze): 97 m, brick shaft in three stages with corner buttresses and blind pointed windows, clock faces, an octagonal sandstone stage ... |
| landmarks/museum.js | 85 | Groninger Museum on its outline (game/stad.json, docs/MODELGATEN-19-12.md): the islands in the canal as the map draws them, from west to east: the west pavil... |
| landmarks/peperbus.js | 56 | Sint-Jozefkathedraal, "de Peperbus": a neo-Gothic brick cathedral: a high nave with a clerestory of round-arched windows, lower aisles, a transept, a round a... |
| landmarks/prinsenhof.js | 80 | Prinsenhof: the brick ensemble of the former convent and stadholder's court, on the BAG outline of pand 0014100010938866 (docs/MODELGATEN-19-12.md): the wing... |
| landmarks/provincehouse.js | 132 | Provinciehuis (Martinikerkhof): two buildings with one name, each on its own BAG outline (docs/MODELGATEN-19-12.md). |
| landmarks/railterminal.js | 92 | Groningen Hoofdstation (1896) on the BAG outline of pand 0014100010938997 (docs/MODELGATEN-19-12.md): the long red brick front to the station square (-z) wit... |
| landmarks/stad3data.js | 19 | Hero-landmarks stad 3: de echte omtrekken (OSM/BAG) van de nieuwe modellen, in het lokale kader van het model. |
| landmarks/stad3generic.js | 144 | Hero-landmarks stad 3: the data-driven office/institution model. |
| landmarks/stad3kit.js | 397 | Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): the kit for the large modern office buildings. |
| landmarks/stad3offices.js | 38 | realH of a model with measured volumes: the roof of its highest volume (AHN) plus the mast |
| landmarks/stad3places.js | 23 | Hero-landmarks stad 3: the places of the new models on the map (meta.landmarks: the minimap, the big map, fast travel, the discovery of sights, the line unde... |
| landmarks/stad3registry.js | 24 | Hero-landmarks stad 3 (docs/LANDMARKS-STAD-3.md): the registry rows and footprints of the new models, appended by heroregistry.js and herofootprints.js (same... |
| landmarks/stad3volumes.js | 44 | Hero-landmarks stad 3: de volumes per gebouw uit gemeten hoogtes (AHN, CC0): maaiveld, dakniveaus en de rechthoeken van de cellen van 2 m in het lokale kader... |
| landmarks/stationkit.js | 122 | Stations-hero: the shared parts of the station models (docs/STATIONS-HERO.md). |
| landmarks/theatre.js | 86 | Korenbeurs and Stadsschouwburg: two neoclassical public halls from one builder, each on the BAG outline of its pand (docs/MODELGATEN-19-12.md): a pale stucco... |
| landmarks/townhall.js | 47 | Stadhuis (Grote Markt, 1810): a neoclassical town hall in pale stucco: a rusticated ground floor, two floors of tall windows with pediments, a central portic... |
| landmarks/warehouse.js | 38 | Pakhuis (Pakhuis Overijssel, Pakhuis Friesland): a quay warehouse in brown brick: tall narrow bays with shuttered loading doors on every floor, a stepped gab... |
| landmarks3d.js | 1864 | Procedural models for the named Groningen landmarks, one merged vertex-coloured geometry per building (five shared materials). |
| lanes.js | 35 | Lanes across a road's carriageway (docs/PROVINCIE-PLAN.md 2.12), shared by the markings (roadsurface.js) and the traffic AI (vehicle.js). |
| lanetaper.js | 80 | Lane lines at a through joint where the number of lanes changes (#130). |
| latehooks.js | 21 | Leaf: late-bound links between modules that must not import each other (import cycles, #108). |
| launchchoice.js | 202 | De startkeuze: bij elke start vraagt het spel of je Alleen of Samen speelt (eigenaarsbesluit 21-11, hij komt terug op "direct spelen"). |
| launchchoiceui.js | 490 | De startkeuze op het scherm (launchchoice.js is de regel en de tekst): de kaart "Hoe wil je spelen?" met twee grote knoppen, en de toestemmingskaart voor Sam... |
| launchcompile.js | 91 | Voorcompileren van de scène in porties (#1046). |
| leakwatch.js | 147 | Lekbewaking (#1065) voor de technische info (Ctrl+Shift+G): goedkope tellers voor wat bij een lek blijft stijgen, met een alarm als een teller na het opwarme... |
| leeftijd.js | 172 | De drie leeftijdscategorieën van de figuren (besluit eigenaar 19-12, #1460), pure module zonder three of DOM: student 18 tot 27 jaar (ook Tammo en Tessa, 24:... |
| leeftijdkleding.js | 55 | Kleding per leeftijdscategorie (besluit eigenaar 19-12, #1460): technisch past ALLE kleding op ELKE categorie (hetzelfde basismodel, schaling naar de leeftij... |
| leeftijdverdeling.js | 163 | Wie loopt waar en wanneer (#1460): de verdeling over de drie leeftijdscategorieën (leeftijd.js: student, volwassen, bejaard) per buurt, uur, weekdag en soort... |
| legacysave.js | 58 | De kaart "Nieuw verhaal" bij een oude save (22-11, besluit eigenaar). |
| legacysavecardui.js | 68 | De kaart "Nieuw verhaal" op het scherm (22-11; legacysave.js is de regel en de tekst). |
| lichtreactie.js | 45 | Richtingaanwijzers in de wereld (#1627, audit voertuigen B8; vervolg op signalcheck.js dat alleen de alarmlichten las). |
| lifecycle.js | 47 | One register for "everything back to rest" (audit state machines 13-12, docs/STATEMACHINE-FIXES-13-12.md). |
| liftpaneel.js | 50 | Het liftpaneel van een flat (#1556): E bij de lift opent de lijst met verdiepingen, R of een klik kiest een andere, E rijdt erheen. |
| liftportaal3d.js | 86 | The lift hall of the home flat comes alive (#1306, #1408): the steel leaves of both lifts slide with the doors of the lift state machine (flatnav.js liftTik)... |
| lightcurve.js | 68 | Smooth day-night keyframes (22-11, audit 20-11 point 6): the nine sun-height keys of daynight.js were blended linearly, which leaves a kink in every colour a... |
| lightpatch.js | 13 | De nachtlichtenpool houdt in elke belichte shader een vast aantal punt- en spotlichten. |
| lightphase.js | 18 | De beginfase van een verkeerslicht (#1605 bevinding 23): afgeleid van de speeltijd en een hash van de plek, niet van Math.random. |
| lijnbussen.js | 56 | De vaste lijndienst en de echte bussen van de wereld (#1375): scheduledline.js heeft een rooster per lijn; de bussen die op die lijn rijden (het AI-verkeer, ... |
| lijnloon.js | 30 | Het loon van één rit van de lijndienst (sidejob_lijn.js, kwaliteitsronde 0.70 S4b, #1481). |
| lijstbezig.js | 20 | "Bezig met" in de openbare sessielijst (#1565, #1638; constitution 4, besluit eigenaar 21-12): één woord uit een vaste lijst (net/serverlijst.js BEZIG_PUBLIE... |
| linevoice.js | 103 | Recordings for the spoken lines outside the story/job pipelines: speech bubbles, cutscene subtitles without their own voice, the rondvaart guide. |
| linkpoll.js | 23 | When scene3d.js may ask the GPU whether a program has linked (KHR_parallel_shader_compile, COMPLETION_STATUS). |
| listnav.js | 42 | Het navigatiepatroon van een popup of menulijst (DS3, 21-11): welke knop krijgt de focus na een toets. |
| litpanes.js | 34 | Night window light shared by the far LOD (farlod.js) and the detail glass (interiorglass.js): one set of numbers and one pattern rule, so a far window and a ... |
| livebussen.js | 310 | Live bussen (#395, #922): bussen rijden waar ze in het echt rijden, als OPTIE. |
| livestock.js | 181 | Vee op een perceel (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.4): melkvee (2,5 per ha), schapen (10 per ha) en kippen (een hok van 200). |
| livetrains.js | 247 | Live treinen (#1085): vertragingen van de echte treinen, als OPTIE. |
| livingworld.js | 170 | De levende wereld (G44, #1499, besluit eigenaar 11-12), de lijm naar het spel: voorbijgangers herkennen je na bekende missies (worldecho.js), wat je deed kom... |
| loaderror.js | 28 | The loading-screen text for a failed boot, in Dutch without technical English (webcheck 28-11): a visitor without WebGL (graphics card off, old drivers, an e... |
| loadgate.js | 55 | De laadpoort (eigenaar 21-11: "Een doorlopende balk, zonder enter! Automatisch doorgaan! En tekst eronder wat de game aan het doen is."): de statusregel en h... |
| loadlogic.js | 268 | Pure logic of the load screens (loadscreen.js): which variant a jump gets, timing, progress from the streaming status and the choice of short tips. |
| loadrollback.js | 32 | Laden met terugval (#1073). |
| loadscene.js | 75 | The picture behind the load screens and the boot screen: one of the game's own renders (img/laad/), never a separate illustration style. |
| loadscreen.js | 201 | The load screen (the approved "Laadscherm"): a slow Ken Burns picture of the place you are going to, the logo, a "Je gaat verder in" card and a real progress... |
| loadwait.js | 38 | Ontdekkingsmeldingen (nieuw gebied, nieuwe streek, streekstempel) wachten tot het laadscherm weg is (eigenaar 22-11: "een nieuw gebied ontdekken mag pas na h... |
| lobby_door.js | 14 | E bij de lobbydeur van het flatgebouw (#1431): deur of voertuig? Puur, zonder wereld; scripts/lobby_door_test.mjs. |
| lobby.js | 750 | Samen spelen (#95): het uitnodigscherm als toestandsmachine, in de stijl van Watch Dogs 2: je kunt op elk moment iemand uitnodigen (intern de host) of aanslu... |
| lobbyui.js | 1040 | Samen spelen (#95): het uitnodigscherm voor N spelers, getekend in de menustijl. |
| localmap.js | 98 | De lokale kaart van de minimap (24-11, wens van de eigenaar: "binnen een voetbalwedstrijd toont de minimap het veld, bij padel de baan, bij karten alleen het... |
| localmapdraw.js | 62 | Het tekenen van de lokale kaart op de minimap-canvas (24-11, localmap.js): de vaste laag één keer op een eigen canvas, per beeld alleen die laag neerleggen e... |
| localmapvelden.js | 171 | De lokale kaarten van het veld (voetbal), de baan (padel) en het circuit (kartbaan) voor de minimap (24-11, localmap.js). |
| locks.js | 80 | Locks (sluizen) where two water bodies of a different peil meet (docs/PROVINCIE-PLAN.md 2.11, "Water"): a chamber with a gate at each end and a level that go... |
| lod3d.js | 87 | LOD met een dither-overgang op meshes (vettruck 23-11). |
| lodkit3d.js | 275 | Het centrale LOD-systeem, three.js-kant (besluit eigenaar 23-11: alle modellen krijgen LOD's). |
| lodlevels.js | 116 | LOD-niveaus met een dither-overgang (vettruck 23-11; eis van de eigenaar: elk model krijgt 2 tot 3 LOD-niveaus). |
| lodpace.js | 53 | Het bouwtempo per grafische stand: hoe snel het goede detailniveau binnenkomt (29-11, "de LODing voelt nog niet passend, zeker niet op Ultra"). |
| lodregistry.js | 251 | Het centrale LOD-register (besluit eigenaar 23-11: alle modellen krijgen LOD's). |
| lodsimplify.js | 203 | Automatische vereenvoudiging voor het centrale LOD-systeem (lodkit3d.js, besluit eigenaar 23-11: alle modellen krijgen LOD's). |
| lodstable.js | 176 | Stabiele, zachte LOD-overgangen en bewegingsgericht vooruitladen (#1016, #1052, #1008). |
| logo.js | 27 | The game's name and the GDE wordmark (CSS: .gde-logo in index.html, a zeefdruk sticker, ADR 0040). |
| loket3d.js | 209 | #956: the Loket of the Stadhuis on the Grote Markt as a real waiting room, for M03. |
| lokgeluid.js | 33 | Het ding lokt je (#1641): een onbewaakte vondst in de buurt tinkelt zacht, vaker en hoger naarmate je dichterbij komt, en het pakken heeft een eigen klank. |
| lookseed.js | 11 | Het uiterlijk-zaad van de mens in een voertuig (de bestuurder, de rijder van een fiets, scooter of motor), perf 21-12. |
| loonstapel.js | 25 | De loonstapel (#1648, audit2-economie-onboarding 2): zes bonussen op één bijbaanronde vermenigvuldigen (niveau, reeks, beleid en nachttoeslag, reputatie, loo... |
| loopbaan.js | 557 | Loopbaan (#381): per vak (trein, bus, padel, een bijbaan, een racegame, ...) een teller, niveaus met ervaringspunten, een verzonnen functietitel per niveau e... |
| loopbaanbarks_data.js | 3920 | Barks per loopbaan en rang (#1389): korte zinnen die de speler mompelt na een klus, per vak (loopbaan.js VAKKEN) en niveau 1 tot en met 6, 32 per set (30 tot... |
| loopbaanbarks.js | 65 | Barks per loopbaan en rang (#1389): na een klus mompelt de speler soms een korte zin die bij zijn vak en zijn niveau past, zodat de eindeloze loop niet herha... |
| loopbaanhandel.js | 130 | Handel tussen spelers (#1380, deel 3; ontwerp en pure logica, nog niet aan het spel of het net gekoppeld): zaaigoed, mest, oogst en andere goederen via een e... |
| loopbaanhandelboer.js | 88 | Handel tussen spelers aan de boerderijvoorraad (#1380): de opslag van het erf is de voorraad waaruit je verkoopt en waarin je koopwaar komt. |
| loopbaanhandelboerui.js | 43 | Het blok "Handel met medespelers" in het tabblad Erf en opslag van de boerderij (#1380): je opslag aanbieden aan een medespeler voor de eerlijke prijs, en zi... |
| loopbaanhandelnet.js | 196 | Handel tussen spelers over het net (#1380, deel 3): zaaigoed, mest, oogst en andere goederen van de ene speler naar de andere, met geld in twee kassen. |
| loopbaankaarten.js | 51 | One-time in-story career cards (#846): when a story step that names a loopbaan becomes current, show a silent card with the first assignment and where to sta... |
| loopbaanlive.js | 361 | Loopbaan (#381): de haken van het spel naar loopbaan.js. |
| loopbaansamen.js | 164 | Samen in dezelfde club of op hetzelfde erf (#1380, docs/verhaal/bijbel-28-11/02-loopbanen.md hoofdstuk 7): de regels van een gezelschap (crew), puur: geen DO... |
| loopbaansamennet.js | 225 | Het transport van Samen in een club of op een erf (#1380): regels staan in loopbaansamen.js (puur). |
| loopbaanui.js | 576 | Loopbaan (#381): het onderdeel Loopbanen van het pauzemenu. |
| losbudget.js | 13 | #653: elke politie-eenheid deed elke 0,25 s een lijncontrole: bij 6-10 eenheden honderden grid-queries per seconde, precies tijdens een achtervolging. |
| lowhealth.js | 77 | Badly hurt (under a quarter of the health): the edges go red, the colours drain, the screen pulses with a heartbeat you can hear, and walking slows. |
| lowhealthrules.js | 22 | Zwaar gewond en doodgaan (#436): de pure regels van lowhealth.js (rode rand, wandelsnelheid, flits na een klap). |
| lrucache.js | 31 | #658: de geoCache van de voertuigmodellen was een onbegrensde Map (kleur zat in de sleutel), dus per sessie groeiden er honderden bodygeometrieën. |
| luchtverkeer.js | 79 | Luchtverkeer (#492): de toren van het veld als parodie bij de rondvlucht. |
| machines.js | 175 | Machines van de boerderij (#415, stap 2): de trekkers, de maaidorser en de laadmachine uit de catalogus (percelen.js, verzonnen namen) die je kunt kopen of p... |
| machineshare.js | 98 | Machines delen en overdragen (Farming: maatschap en samen werken aan één veld). |
| machinist.js | 314 | Machinist (#14): drive a stolen or parked train as a stoptrein service. |
| machinistrules.js | 541 | Machinist-minigame (issue #14): the pure rules of driving a stoptrein yourself. |
| main.js | 2072 | first: copies the pre-0.29 'gte-*' storage keys before any module reads them |
| mapborders.js | 62 | De grenslijnen tussen de buurten op de minikaart (#885). |
| mapcache.js | 23 | #661: de kaartoverlay bouwde elke frame de complete dynamische laag opnieuw op terwijl de wereld stilstond (menu open, speler stil). |
| mapdata.js | 1028 | - |
| mapdeclutter.js | 126 | Declutter of the map's places per zoom (21-11, docs/KAART-DECLUTTER-21-11.md). |
| mapedge.js | 92 | What lies beyond the edge of the province on the maps (#237): where the region names (Friesland, Drenthe, Duitsland, the seas) go along the border lines that... |
| mapfilters.js | 42 | Map layer visibility: one switch per legend category, shared by the full map and the minimap (the minimap only draws the nearest few of each). |
| mapglyphs.js | 254 | Bold map glyphs (node-safe, no DOM) for the places whose own little drawing did not read on the map. |
| mapgoal.js | 46 | Waar een kaartklik echt heen gaat (taxi, snelreizen, routepunt): één plek voor de vertaling van "wat de speler aanklikte" naar een bestemming en een afzetpunt. |
| mapiconhit.js | 101 | Hit-test en magneet voor kaarticonen (kaart en minikaart): welk icoon is "onder" de muis, de vinger of het kruis van de controller, en waar ligt het icoonmid... |
| mapicons.js | 280 | How map icons are sized and thinned: shared by the full map and the minimap (node-safe, no DOM). |
| mapillarysigns.js | 174 | Echte posities van verkeersborden en straatmeubilair uit straatbeeld (Mapillary-bijdragers, CC BY-SA 4.0), docs/ECHTE-DATA-STRAATBEELD.md. |
| mapmarkers.js | 65 | Welk Phosphor-icoon bij welke marker hoort (22-11, #1009; ADR 0041, DS3): één tabel voor de kaart, de minikaart en de legenda. |
| mapopenview.js | 45 | Where the map opens (UI-scorekaart 0.70 punt 4, S7 #1479): with the player AND the goal in view, outside the bands the map UI covers (the header with the sea... |
| mapsignals.js | 138 | Kaartsignalen (29-11, melding eigenaar: "Wat betekent de pling en de gele rand rond de map? Dat snapt niemand."): één register van alles wat rond de minimap ... |
| mapstyle.js | 262 | One style table for the 2D maps (docs: issue #112): the minimap, the full map, the province's pre-rendered pyramid (scripts/world/province_map.mjs imports th... |
| maptiers.js | 110 | De vijf vaste zoomniveaus van de kaart (playtest 19-12, docs/KAART-ONTWERP.md): provincie, regio, stad, wijk, straat. |
| mapview.js | 4634 | - |
| marinas.js | 100 | Jachthavens (#7): where finger piers and berths fit on a water polygon. |
| marinas3d.js | 96 | Jachthavens (#7, scripts/world/marinas.mjs -> game/marinas.json): the finger piers of the marinas near the player, with the moored pleasure craft lying betwe... |
| markerlook.js | 53 | The in-world marker's numbers, pure (no THREE, no DOM): how big the icon and the column are at a distance, how bright they glow by day, at night and in rain,... |
| marketprops.js | 158 | De props van de Grote Markt en andere pleinen (29-11, eigenaarsmelding: "random dingen die veel te low poly zijn"): het terrasstel (bistrostoel, ronde tafel,... |
| marktfiets.js | 116 | "Fietsroute, stapvoets" signs at the entrances of the bike route over the Grote Markt (rules and the painted lanes: roadaccess.js, roadsurface.js). |
| marktgebouwen.js | 970 | The buildings round the Grote Markt and the Vismarkt (docs/markt-gebouwen.md). |
| medalrules.js | 135 | Medailles (#672): één uitleg en één rekenregel voor wat een medaille oplevert, zodat missies, vliegschool, postgame en de losse activiteiten hetzelfde verhaa... |
| meerijden.js | 189 | Meerijden (#97): een korte reisscène in plaats van een wachtscherm. |
| meerijhost.js | 125 | Samen spelen (#1565): wie het spel opende rijdt als passagier mee in het voertuig dat een gast bestuurt (world.coopRijders, coopbestuur.js). |
| meeuwzwerm.js | 56 | De meeuwenzwerm boven het veldwerk (#1633): een paar meeuwen cirkelen om de ploeg of cultivator en duiken naar de verse voor. |
| meeuwzwerm3d.js | 48 | De meeuwenzwerm in beeld (#1633, vliegpatroon in meeuwzwerm.js): drie InstancedMeshes (romp, linker- en rechtervleugel) voor hoogstens MAX_MEEUWEN vogels, du... |
| melding.js | 96 | Meldingen: de DOM-kant van het gedeelde aflopende balkje (DESIGN_SYSTEM.md, "Meldingen: duur en aflopend balkje"; puur deel: noticetiming.js; opmaak: ds-meld... |
| meldingsdoel.js | 36 | Een ambulance rijdt naar een echte plek (#1684): een melding bij een busstation, een parkeerplaats, een pomp, een apotheek of een huisartsenpraktijk in de bu... |
| meleecombo.js | 33 | Leaf: de melee-reeks (#492). |
| meleecrime.js | 25 | Pure rules for "does this count as a crime" after a melee swing (#1356). |
| memwatch.js | 76 | Geheugenbewaking (#1004): goedkope tellers voor de technische info (Ctrl+Shift+G, gpudiag.js), zodat Nikky of de eigenaar een hoge heap kan melden met cijfer... |
| menigtopkijken.js | 51 | Menigten kijken op (#1627 bevinding 8): het publiek van crowdplan.js reageerde alleen op wie er voorbij kwam (crowdReact), niet op een knal. |
| menuachtergrond.js | 142 | De levende achtergrond van het hoofdmenu (28-11, besluit eigenaar): een langzame vlucht rond de Martinitoren en de Grote Markt in het gouden ochtendlicht, ac... |
| menugate.js | 52 | Eén bron van waarheid voor Escape, de muisvangst en het pauzemenu (#1526, #1519, #1530): puur en node-veilig (geen DOM). |
| menumelding.js | 56 | Een melding terwijl het pauzemenu of de kaart open staat (#435): de kaartjes van de HUD wachten dan tot je het menu sluit, dus "waarom mag dit niet" kwam pas... |
| menumodels.js | 145 | Pure list models behind the garage and Prestaties sections of the pause menu (no DOM, no world): which category a vehicle falls in, how the list is grouped, ... |
| menuniveau.js | 37 | Twee focusniveaus in het hoofdmenu en het escape-menu (#1547, voorstel eigenaar 11-12). |
| menuplekken.js | 194 | De achtergrond van het hoofdmenu (#380): bij elke start een andere, willekeurige keuze oriëntatiepunten uit de hele provincie. |
| menuready.js | 32 | The 'menu ready' gate (#226, #92): the main menu only shows when the world behind it is drawn and the main thread is quiet, so the first click never lands on... |
| menusession.js | 119 | What the player is doing now (shift, ride, match or game), for the small pause sheet and the Nu tab (ADR 0096). |
| menushell.js | 96 | The frame of the pause menu (ADR 0096): seven tabs at the top, the parts of a tab on the left, health, money and time at the top right. |
| menusound.js | 15 | Menu sounds for a menu that moves without DOM focus or clicks (#413): one line from that menu, the sound is the one of every other menu (sfx/menunav.js rules... |
| menutabs.js | 126 | The seven tabs of the pause menu and their parts (ADR 0096, ui-taal.md "Menu's"). |
| meshlod.js | 191 | Mesh LODs for animals (and anything skinned or flat-coloured): fewer triangles further away, with a short dithered crossfade instead of a pop. |
| metgezelregels.js | 58 | Regels voor de metgezel (Tammo of Tessa naast de speler; companion.js), puur en zonder DOM of three: scripts/metgezel_test.mjs. |
| microinteractions.js | 52 | Microinteracties (DESIGN_SYSTEM.md, "Microinteractions"): de twee dingen die CSS niet alleen kan. |
| minigamekit.js | 587 | Shared bits of the Minigames batch 1 (discgolf.js, pitchputt.js, skatepark.js, kartbaan.js). |
| minigamelines.js | 73 | What is said at Minigames batch 1: the caddie at the disc golf course, the greenkeeper at pitch & putt, the skaters in the Stadspark and the baanwacht at the... |
| minigamelines2.js | 37 | What is said at Minigames batch 2: the lifeguard at Zwembad Het Natte Papier, the climbing instructor at the Klimtoren and the boat driver at the waterskibaa... |
| minigamelines3.js | 45 | Minigames batch 3: the invented lines of the carillonneur (Martinitoren), the snack-bar manager and the pancake-boat cook, all as text bubbles (no recorded v... |
| minimapcadence.js | 44 | De minimap tekent niet elk frame (de kaart kost 2 tot 14 ms). |
| minimapfog.js | 61 | De mist op de minikaart (playtest 19-12): hetzelfde ontdekkingsmasker als de grote kaart (fogmasklive.js), als één klein doek rond de speler (een cel per 100... |
| minimapstyle.js | 139 | De stijl- en laagregels van de minimap (23-11, wens van de eigenaar: "de minimap mag strakker en mooier"). |
| minimaptap.js | 31 | De minikaart is aanklikbaar (#985): een tik of klik opent de kaart. |
| missie_snackbar.js | 99 | Overlast bij de snackbar (#400): de regels van een korte bijbaan in de Herenstraat. |
| missiedecor.js | 470 | #955: a mission can dress its own place. |
| missiefeedback.js | 77 | Het ene missiefeedback-component (#1544, #1546): wat de speler moet weten bij een missie, bijbaan of minigame, in vaste volgorde: 1. |
| missiegroepen.js | 68 | #492: de keten van een groep. |
| missielus.js | 40 | #492 missielus per groep. |
| missiesfeer.js | 92 | Missiesferen (#988): eigen sfeermuziek voor een kleine lijst verhaalmomenten, als de eigenaar (Gemini) de loop heeft geleverd. |
| missiestart.js | 31 | De visuele hiërarchie bij het begin van een missie (23-11, akte 1 op eindniveau; beeldcontrole coördinator: bij de start van M01 stonden de doelbalk, de klok... |
| missievoertuig.js | 23 | Een voertuig dat bij een missie of bijbaan hoort is nooit autodiefstal (pedestrians.js, player.js). |
| missionbeats.js | 90 | AAA akte 1 en 2 (docs/MISSIE-AAA-AKTE1-2.md, #955): de tussen-beat en de nasleep van een missie, puur data. |
| missioncheckpoint.js | 157 | Checkpoints binnen een missie, grace bij het verlaten van het missievoertuig en het Opnieuw-aanbod na falen (#213, #214). |
| missioncurve.js | 39 | #829: de moeilijkheidscurve van het verhaal, zonder de missiedefinities zelf te laden. |
| missionduo.js | 42 | Which Tammo/Tessa pair a mission gets when it starts out of order (#935). |
| missiongates.js | 82 | #497: de poortwachters van een missie (wat je nog moet hebben of waar je het haalt) en de bijbehorende telefoon-/kaarttekst. |
| missionicons.js | 145 | One small icon per story mission, in the HUD's icon style (24×24, solid shapes in currentColor, a few with round strokes). |
| missionlanes.js | 473 | #497: de fatbike-lanes en de dronken kroegencrowd, uit missions.js gelicht. |
| missionmap.js | 315 | Mission map layers (issue #180): what the full map and the minimap show while a mission runs. |
| missionmapdraw.js | 126 | Canvas drawing of a mission layer (missionmap.js) for the full map and the minimap: the 'mm-' icon glyphs (drawn inside the disc that drawMapIconHalo puts un... |
| missionmaplive.js | 118 | The live side of the mission map layers (issue #180): reads the running mission from the modules that own it, hands the snapshot to missionmap.js and keeps t... |
| missionmarker3d.js | 49 | The 3D mission markers, split off missions.js so scene3d.js does not import the whole mission module for them (import cycle, #108). |
| missionplace.js | 106 | Geldige plekken voor missierekwisieten (#1035): de kraan en de container van M13 stonden de ene keer in een weiland en de andere op de weg, omdat de plekken ... |
| missionposts.js | 83 | Samen spelen (#983, #429): de koppeling tussen een verhaalstap met posten en de regels van samenposten.js. |
| missionquery.js | 35 | Leaf: read-only questions about the mission chain (is a mission running, what is the next one, which requirement is unmet ...) for the many modules that only... |
| missionrequirements.js | 86 | Wat een opdracht vooraf vraagt: de uitrusting (REQUIREMENTS) en het voertuig waarmee je aan de start moet komen (rideOk, WRONG_RIDE). |
| missionrules.js | 72 | Pure rekenregels uit missions.js (ADR 0005): de jachtwachttijd, het vastlopen en het opnieuw spawnen van een achtervolgd voertuig, de beloning bij het oversl... |
| missions_akte12.js | 128 | AAA akte 1 en 2 (docs/MISSIE-AAA-AKTE1-2.md, #955): de aankleding van de start- en doelplekken die nog kaal waren, als plannen voor missiedecor.js (registree... |
| missions_akte2.js | 176 | Akte 2 "Het Noorden is groot" of the new story (docs/verhaal/nieuw 02-akte2.md, 09-script-akte2.md): the defs of M09 and M10, the coast mission M11 that repl... |
| missions_akte3.js | 186 | AAA-upgrade van akte 3 (M12 tot M16, AAA-upgradeplan): wat de missies van de Eemsdelta, het Oldambt en de Dollard erbij krijgen op de bouwstenen die er al zi... |
| missions_akte4.js | 351 | Akte 4 "Zuidwaarts" of the new story (docs/verhaal/nieuw 04-akte4.md, 09-script-akte4.md): the missions M17 bruggen, M18 wiebelwerk, M19 stoom, M20 beleg and... |
| missions_akte45.js | 239 | AAA-upgrade van akte 4 en 5 (M17 tot M26, AAA-upgradeplan): wat de missies van de Veenkoloniën, Westerwolde en het Ontzet erbij krijgen op de bouwstenen die ... |
| missions_akte5.js | 333 | Act 5 "Ontzet" of the new story arc (docs/verhaal/nieuw/05-akte5.md, 09-script-akte5.md; #163): the new defs 'luik' (M22) and 'colonne' (M23), and how the ar... |
| missions_akte6.js | 395 | Deel 4 "Nazomer" of the new story (docs/verhaal/nieuw/DEEL4.md, 09-script-akte6.md): the missions M27 inpakken, M28 wisselwoning, M29 terug (the Scheuren ser... |
| missions_defs.js | 440 | De missiedefinities van de verhaalmissies, uit missions.js gehaald (#502): dit bestand is data, missions.js blijft de runner. |
| missions_nieuw.js | 426 | The new story arc's missions (storyarc_nieuw.js, docs/verhaal/nieuw): its own defs, appended after the old ones in the order of MISSION_IDS (append-only: ind... |
| missions.js | 4300 | - |
| missionsdata_zij_gebied2.js | 211 | Twee bogen van zes zijverhalen (#1383 stad Groningen, #1384 Westerkwartier en Gorecht; sjabloon docs/ZIJVERHAAL-SJABLOON.md, #1621). |
| missionsdata_zij.js | 219 | Losse zijmissies naast het verhaal (#400): Overlast bij de snackbar in de Herenstraat. |
| missionsdata_zij2.js | 212 | Twaalf korte zijmissies in de open wereld (golf 3, pakket 29, audit "fun" bevinding 11): vreemden en eigenaardigheden van 2 tot 4 minuten, verspreid over sta... |
| missionstats.js | 45 | #497: de cijferregels van een missie zijn pure opmaak. |
| missionstory_akte2.js | 21 | The STORY entries of act 2's own missions (M09, M10), by mission id (missionstory.js storyOf); the lines are the script's (see entryFor). |
| missionstory_akte4.js | 39 | The story entries of akte 4's new missions (missionstory.js STORY, keyed by mission id here so the four acts that are built side by side never fight over one... |
| missionstory_akte5.js | 21 | The STORY entries (missionstory.js) of the act 5 defs that exist only in the new arc: M22 'luik' and M23 'colonne'. |
| missionstory_akte6.js | 37 | The STORY entries of Deel 4's missions (M27-M30, docs/verhaal/nieuw/DEEL4.md), by mission id (missionstory.js storyOf); the lines are the script's (09-script... |
| missionstory.js | 2692 | Story cutscenes around the mission chain: who asks and why (start), the payoff (success) and a short sting (fail). |
| missiontarget.js | 117 | Het doel van een opdrachtstap: een plek uit een spec ({ x, y }, { landmark }, { shop }, ...) naar een punt in de wereld, plus de wegpunthulpjes die daarbij h... |
| missionvehicleguard.js | 84 | Het missievoertuig is altijd instapbaar zolang de missie loopt (29-11, melding Jonathan: het vliegtuig van Roelfien was na een paar keer doodgaan niet meer i... |
| missionwindow.js | 28 | Het tijdvenster van een missie (G3 B2, kwaliteitsronde 0.70): een klok over een deel van de stappen. |
| modelquality.js | 22 | Minimumnorm voor modellen dichtbij (29-11, eigenaarsmelding: "dieren veel te low poly", "props op de Grote Markt veel te low poly"). |
| models/qcars.js | 7 | GEGENEREERD door scripts/convert_quaternius_car.mjs uit de Cars Bundle van Quaternius (CC0 1.0; handle: Quaternius). |
| models3d_buildings.js | 2123 | Procedural Groningen buildings. |
| models3d_clothing.js | 152 | Kleine kledingstukken die niet in de rompgeometrie van models3d_people.js zitten: sieraden (ketting, parels, kralen, hanger), horloge en polsbandjes en hands... |
| models3d_hair.js | 228 | Kapsels (epic Kleding, ronde 3): 17 stijlen, procedureel en low-poly, in de rompgeometrie van een persoon (één mesh, geen extra drawcall). |
| models3d_outfitdetail.js | 53 | Kleding met meer detail (#1151), de three-kant: de pure lijst uit outfitdetail.js (look.detail) wordt omgezet in hoogstens vier meshes per figuur (borst, hoo... |
| models3d_people.js | 3007 | - |
| models3d_spullen.js | 395 | Kleine procedurele modellen voor de Spullen-viewer (#1086), voor alles wat shopmodels3d.js (eten, meubels, onderdelen) en models3d_people.js (wapens, persone... |
| models3d_vehicles.js | 4860 | Low-poly vehicles. |
| models3d_weapons.js | 535 | De wapenmodellen van het spel (21-11, Spullen-wensen): één bron voor de hand van het figuur (setHeldWeapon), de eerste-persoonhanden (firstpersonhands.js), d... |
| modularlooks.js | 158 | Van een bestaande look (buildPersonMesh-opties: shirt, skin, hair, variant, pants, shoes, hairStyle, look.top/bottom/shoeType/hat, character) naar een modula... |
| modularpeople.js | 2165 | Modulaire mensen op basis van Quaternius (ADR 0050, CC0; fase 1 = voorbijgangers achter ?mensen=q). |
| modularwear.js | 540 | Kledingdelen bovenop de modulaire mensen (ADR 0052, eis coördinator 23-11): wat het Quaternius-pack niet heeft (een politiepet, de details van een uniform) b... |
| moneynorm.js | 25 | De geldnorm van het spel (kwaliteitsronde 0.70: S1 #1475, G12 #1460): één bron voor wat een uur spelen oplevert. |
| monoaudio.js | 14 | Mono-geluid (toegankelijkheid, audit2 bevinding 11): voor wie aan één oor hoort of één luidspreker heeft. |
| monumentdecor.js | 162 | De aankleding van een monumentgebied (heritagearea.js, #953): kanonnen, kogelstapels en tonnen op de bolwerken, lindebomen rond het Marktplein, banken, vlagg... |
| monumentdecor3d.js | 141 | De tekenlaag van de monumentaankleding (monumentdecor.js, #953): bouwt het plan één keer als de speler het gebied nadert (kanonnen, lindebomen, lantaarns, fi... |
| monumentkits3d.js | 69 | Kits voor de aankleding van een monumentgebied (monumentdecor.js): een lindeboom, een historische lantaarn en een stapel kanonskogels, laag-poly uit doosjes,... |
| motion.js | 87 | Small UI motion helpers, one place for the motion spec: the timing tokens are CSS custom properties on :root (index.html: --ease-out, --ease-pop, --dur-fast/... |
| motomodels.js | 17 | Motorbike and geared-moped models as plain data (no imports, so vehicle.js, shops.js and the tests can all take them without an import cycle). |
| motorpolice.js | 98 | A tuned ("opgevoerde") AI brommer that rides past a police unit gets noticed: a short remark in the message feed, once per rider, no star and no fine for the... |
| motortraffic.js | 77 | Motorbikes and brommers in the everyday traffic: which ones appear where, how fast they may go and where they may not ride. |
| movablebridges.js | 626 | Movable bridges (docs/PROVINCIE-PLAN.md 2.11, "Water"): every road that OSM tags bridge:movable (scripts/world/water.mjs sets road.movable) opens for boats t... |
| movablebridges3d.js | 361 | Movable bridges in 3D (state in movablebridges.js): the leaf over the water (one leaf hinged at one end, two for a long bascule, a swing span turning on its ... |
| muggingrules.js | 111 | Berovingen in een paar wijken, 's avonds en 's nachts (owner's decision of 15 oktober): the wallet is snatched, you lose a share of your money, nobody is hit... |
| muggings.js | 295 | #888: een veroverde wijk is niet gevaarlijk meer. |
| muisbinds.js | 91 | Muisknoppen in de herbindlijst (#1656): schieten, achterom kijken en richten staan op een muisknop of een toets naar keuze, en 'Alleen toetsenbord' zet ze al... |
| multidraw3d.js | 315 | The multi-draw pool for static world geometry (#246). |
| multiplayerballon.js | 198 | Samen spelen (G19, #1460): een gast in de ballonmand van wie het spel opende. |
| multiplayerbussen.js | 86 | Samen spelen (#922, live bussen): wat een gast van de bussen van de host weet. |
| multiplayerdressing.js | 49 | Samen spelen (G46, #1499): de stadsdressing van wie het spel opende bij een gast. |
| multiplayerdrivebuttons.js | 75 | Samen spelen: the buttons of a guest who drives (golf4-g1, audit 3 B1). |
| multiplayerfeel.js | 169 | Game feel per player in Samen spelen (13-12). |
| multiplayerfigure.js | 122 | Samen spelen (G48, besluit eigenaar 11-12): every player picks his own figure: Tammo, Tessa or his own figure (the online avatar of #455: name, colour and cl... |
| multiplayergelijken.js | 114 | Samen spelen als gelijken (#1690, vervolg op #1638): de Moi-toets, reizen naar een gekozen speler en de contextping. |
| multiplayergoal.js | 104 | Samen spelen (#1159): een navigatiedoel (waypoint) delen. |
| multiplayerhostwisselui.js | 151 | Samen spelen (#439): het spel overdragen, het deel dat je ziet en de echte route. |
| multiplayerinbraak.js | 135 | Samen spelen: inbreken (#1401, ADR 0068). |
| multiplayerkick.js | 151 | Samen spelen (#1569, ADR 0069): een speler uit de sessie verwijderen is een stemming van de ANDERE spelers, geen hostrecht. |
| multiplayerlabels.js | 42 | Samen spelen (#872): labels boven een speler en bij een ping hebben een vaste kaart. |
| multiplayerlaunchtiming.js | 91 | Samen spelen (#1011): wat zet de gastheer stil na "Spel starten"? De start laat de gastheer 10 tot 57 s hakkelen (docs/BEKENDE-BEPERKINGEN-0.64.0.md). |
| multiplayerloadsync.js | 111 | Samen spelen (#1709, #1711): wie is klaar met laden? Zuiver (geen DOM, geen netwerk, geen klok van buiten): elke speler laadt zijn eigen wereld in zijn eigen... |
| multiplayermeerijcam.js | 71 | Samen spelen (F3b, #1474): de camera van een gast die meerijdt. |
| multiplayerparkeren.js | 104 | Samen spelen: parkeertijd kopen bij een Parkeerpaal als gast (#1460, docs/COOP-GAST.md sectie Parkeren). |
| multiplayerphrases.js | 163 | Samen spelen (#1159, #451): snelle zinnen en emotes. |
| multiplayerphrasesradial.js | 144 | Samen spelen (#1159): het wiel met snelle zinnen, emotes en doel delen. |
| multiplayerprelobby.js | 180 | Samen spelen (#1709): de wachtkamer VÓÓR het laden van de wereld. |
| multiplayerprelobbyflow.js | 149 | Samen spelen (#1709, #1711): de hele stroom van Hosten of Joinen tot in de wereld, zuiver (geen DOM, geen echte sockets): de lijm tussen lobbyui.js (de wacht... |
| multiplayerprelobbyui.js | 133 | Samen spelen (#1709, #1711): het scherm van de wachtkamer vóór het laden en de overdracht naar de wereld. |
| multiplayerpvpwereld.js | 581 | Samen spelen (#447): spelers tegen elkaar in de wereld van wie het spel opende. |
| multiplayerreis.js | 95 | Samen spelen: reizen via de kaart door een gast (G4, kwaliteitsronde 0.70, #1460). |
| multiplayerroom.js | 16 | Samen spelen: de kamer-/verdiepingscode van een speler binnen (#1150, #1556, opdracht 19-12). |
| multiplayersorry.js | 53 | Samen spelen: "Sorry, hier" tegen een bellende getuige door een gast (#1692, ADR 0069). |
| multiplayersuccession.js | 88 | Hostwissel en wegvallen: de tijden en de teksten die de spelers zien (#1474, S3). |
| multiplayervoorspel.js | 260 | Samen spelen (#1697, vervolg op #1669): het eigen lopen van een gast voelt direct, ook met 80 ms vertraging. |
| multiplayerwanted.js | 156 | Samen spelen (G45, #1498, #1500): the wanted rules a guest has in his own game, like the opener has in his. |
| multiplayerwedstrijd.js | 959 | Samen spelen (#443): races en minigames TEGEN elkaar. |
| multiplayerwizard.js | 226 | Samen spelen (#1011): de stap-voor-stap-flow als regels. |
| multiplayerwizardui.js | 161 | Samen spelen (#1011): de wizard in beeld, als HTML-tekst. |
| museum3d.js | 274 | The Groninger Museum's ground floor (museumplan.js) as one merged, vertex-coloured mesh: floors, walls with their doorways, ceilings with light panels, the a... |
| museumplan.js | 128 | The walkable ground floor of the Groninger Museum (world coordinates, no three.js: mapdata.js attaches it to the museum footprint at load). |
| musicpick.js | 158 | Which record the radio plays next (audio.js). |
| musicwatch.js | 53 | Watchdog for the radio (audio.js watchdog(), every ~2 s): music that should be playing but is not gets a nudge, then the next record. |
| namecard.js | 86 | Trailer-style name cards: the first time someone turns up, their name in big Bebas letters with one dry line under it (storyarc.js CHARACTERS), bottom centre... |
| narration.js | 38 | Schermnarratie (#802): een klein, begrensd spraakkanaal voor statuswijzigingen in de HUD. |
| narrative.js | 147 | One scheduler for everything that tells the story or asks for the player's eyes, so they come one after the other instead of on top of each other or of a cut... |
| navgraph.js | 71 | The route graph (docs/PROVINCIE-PLAN.md 2.16, 2.23). |
| navpijl.js | 313 | De doelmarkering aan de rand van de minimap (#1078; docs/MINIMAP-PIJLEN-21-11.md), compact (ronde 4): de minimale set. |
| navtarget.js | 197 | Eén bron voor "welk doel volg ik" (#1078, 21-11): de lijst van de doelen die de minikaart, de grote kaart, de routelijn (2D en 3D) en de HUD laten zien, met ... |
| net/brokers.js | 419 | Samen spelen (#95): serverloze signalering via openbare brokers (in de stijl van Trystero): BitTorrent-trackers (WebSocket, JSON), MQTT-brokers (WebSocket, b... |
| net/codec.js | 328 | Coöp fase 4 (#95): compacte binaire codec voor invoer en toestand-snapshots. |
| net/desync.js | 54 | Coöp (#95): desync-hash. |
| net/diagnose.js | 109 | Samen spelen (#95): "Verbinding testen". |
| net/diagnoseenv.js | 56 | Samen spelen (#95): de echte metingen voor "Verbinding testen" in de browser/Electron (net/diagnose.js beoordeelt ze). |
| net/hub.js | 258 | Samen spelen (#95): de host als middelpunt van een ster met N spelers (minimaal 4, instelbaar tot 8). |
| net/interp.js | 57 | Coöp (#434): vloeiend bewegen bij een gast. |
| net/ipctransport.js | 35 | Samen spelen (#95): transport met de vorm van memtransport (send, onmessage, isOpen, close) bovenop de IPC-brug van Electron (window.gdeDesktop.coop, preload... |
| net/joingate.js | 273 | Samen spelen (#583): deelnemen via de openbare lijst zonder de kamercode te publiceren. |
| net/koploos.js | 47 | Samen spelen (#450): de gastheer zonder lokale speler. |
| net/memtransport.js | 44 | Coöp fase 4 (#95): transport in het geheugen voor tests (en voor lokale coöp zonder netwerk). |
| net/netconfig.js | 40 | Samen spelen (#95): alle openbare servers die de kamercode-route kan gebruiken, in één bestand. |
| net/pairing.js | 84 | Coöp online (#95): de koppelcode voor TCP/UPnP en het framen van berichten. |
| net/protocol.js | 107 | Coöp fase 4 (#95): protocol bovenop de codec. |
| net/rtcroom.js | 163 | Samen spelen (#95): WebRTC-datakanaal via een kamercode. |
| net/serverlijst.js | 280 | Samen spelen (#438): de lijst met openbare sessies. |
| net/serverstaat.js | 55 | De wereldstaat van een koploze gastheer (#450, slice C): wat een dedicated host na een herstart moet terugvinden, zonder savegame.js (dat leunt op DOM, canva... |
| net/session.js | 474 | Coöp fase 4 (#95): hostmodel. |
| net/sigcrypto.js | 115 | Samen spelen (#95): signaleringsberichten (SDP/ICE) end-to-end versleutelen met de kamercode als sleutelmateriaal (WebCrypto: PBKDF2 → AES-GCM), zodat een op... |
| net/snaprem.js | 16 | De rem bij een trage gast (#1669, aspecten-I I093): een gast waarvan de betrouwbare wachtrij vol zit of die al langer dan LAG_AFTER niets bevestigt, krijgt d... |
| net/speelklok.js | 74 | Coöp (#95): de gedeelde speelklok. |
| net/upnp.js | 237 | Coöp online (#95): poort openen op de eigen router met UPnP (SSDP + SOAP) en NAT-PMP als terugval, en het externe adres uit de router zelf lezen. |
| net/voorspelling.js | 45 | Samen spelen (#1669): de eigen beweging van een gast voorspellen en een rem bij een trage gast. |
| net/wachtwoordrem.js | 81 | Rem op het raden van het wachtwoord van een sessie (#1602, veiligheid 13): na MAX_FOUT foute pogingen binnen VENSTER seconden weigert de host BLOKKADE second... |
| newgamesetupui.js | 539 | Unified pre-boot new-game setup dialog: combines difficulty presets/options (difficultycard.js), starting apartment selection (startwoning.js), and character... |
| nieuwslink.js | 44 | Koppelt de nieuwsticker (nieuwsticker.js, #202) aan wat de speler doet: een beroving (w.muggerChase), een achtervolging (sterren, wantedstate.js), een brug d... |
| nieuwsticker.js | 159 | Radionieuws als tekst-ticker (#202): kopregels die reageren op wat de speler doet (overval, achtervolging, brug open, kermis, evenement), met verzonnen nieuw... |
| nightjobs.js | 48 | Night jobs (owner decision 11-12, G42, #1460): some side jobs only run at night, after closing time: the night taxi (taxinacht, Nachttaxi Noord) and the nigh... |
| nightlights3d.js | 769 | Night lighting: instanced street lamps along road edges with additive light-pool decals, a small pool of real PointLights handed to the lamps nearest the pla... |
| nightrules.js | 120 | Regels voor de nacht (#195), puur en zonder imports: hoeveel ramen per gebouwsoort branden op welk uur, de schemering, de maanfase en hoeveel sterren een kwa... |
| noticetiming.js | 131 | Meldingen: duur en aflopend balkje (opdracht van de eigenaar 21-11). |
| notifydirector.js | 137 | The notification director (eigenaarsmelding 29-11: "soms heel veel meldingen na elkaar en dan een hele tijd niks"). |
| notifyqueue.js | 411 | De ene meldingenwachtrij (eigenaarsbesluit 22-11, voortgebouwd op de meldingenpoort van #990/#1069): alle meldingen van het spel (kaarten, prestaties, telefo... |
| npcinstap.js | 117 | NPC's stappen zichtbaar in en uit (#1533, vervolg op instapketen.js). |
| nutab.js | 213 | The Nu tab (ADR 0096): a large picture of what you are doing, one yellow button, what you did last and four small tiles. |
| occlusionraster.js | 377 | Occlusion culling without a GPU read-back (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 2). |
| occupants.js | 173 | Wie zit er in welke auto (#49). |
| ochtendkaart.js | 37 | De ochtendkaart (#1623): elke ochtend een kaartje met hooguit vier regels uit gegevens die er al zijn: de dag, wat er vandaag is, wat er komt en eventueel re... |
| offences.js | 204 | Traffic offences an agent can see (#43, step 2): running a red light, driving against the one-way, speeding. |
| office3d.js | 299 | #950: het kantoor van Wiebelwerk, voor het gesprek met de accountmanager (M18). |
| offstagerun.js | 165 | F3v (#1460): a mission opponent that has to reach a goal (the racer of M14, a fleeing car) keeps going when nobody can see it. |
| omakeuken3d.js | 238 | #956: Oma Trijntje's kitchen at the Noorderhaven as a room for M25, where the practice round of eierballen is baked and Jelle makes his offer. |
| ommelandfun.js | 108 | The Ommeland extras in one place for main.js, prompts.js and spotcheck.js: the wereldeinden (worldends.js), the dorpsuitjes (dorpsuitjes.js), the street life... |
| ommelandlandmarks.js | 173 | The landmark kits in today's Ommeland (LK1): the candidates from game/landmarkkits.json (scripts/add_landmark_kits.py) outside the city map, a church's node ... |
| ommelandlines.js | 151 | Text of the Ommeland extras (worldends.js, dorpsuitjes.js, pg_koe.js) as pure data, so scripts/voicelines_collect.mjs can read it in Node. |
| ommelandmap.js | 72 | The Ommeland's own places on the full map and the minimap (layer 'ommeland'): the dorpsuitjes of every village the player has been near (its station's things... |
| ommelandpaspoort.js | 168 | Ommeland-paspoort (#681): one overview per village with its uitje, eierbal, vondst and summer event, the same progress language as Veroverd and a "nearly com... |
| ommelandplace.js | 124 | Placement queries for the countryside extras (worldends.js, dorpsuitjes.js, pg_koe.js): open ground out in the province (the tiles' buildings and roads), wat... |
| ommelandprops3d.js | 766 | Small procedural props for the Ommeland extras (worldends.js, dorpsuitjes.js, pg_koe.js). |
| ommelandtalk.js | 50 | Voiced speech bubbles for the Ommeland extras: a bubble with the speaker's name over a figure (world.extraSpeakers, scene3d.js) and the recording from the li... |
| omverrijden.js | 30 | Omverrijden in de stad (#392): wie buiten een missie losse dingen omver rijdt (een bak, een fiets, een tafeltje, een parasol) krijgt een paar euro, begrensd ... |
| omverrules.js | 55 | Omverrijden (#392): wat losse dingen opleveren als je ze met een voertuig omver rijdt. |
| onboarding.js | 172 | Uitleg for new players (.specs-fire/standards/mechanica.md): a handful of short tip cards, each once, at the moment it is useful: the first goal, money and s... |
| onboardinglogic.js | 21 | De pure regels van de uitlegkaarten (onboarding.js): welke ids er zijn, wanneer alles gezien is en wanneer een kaart die aan een eerdere kaart hangt mag komen. |
| onderdelen.js | 43 | #837: vijf onderdelen voor één unieke auto, op bestaande plekken in de provincie. |
| onderdelenlive.js | 109 | #837: onderdelen vinden en één unieke auto laten bouwen. |
| onehandpresets.js | 48 | Voorinstellingen voor spelen met één hand (#1656): twee indelingen voor de herbindlijst (controls.js). |
| onlineconsent.js | 131 | Samen spelen (#530, ADR 0022): the first-start question and the switch in the players panel, as pure rules and Dutch texts. |
| onlineconsentui.js | 210 | Samen spelen (#530, ADR 0022): the one screen at the first start (only a name, 21-11: the online agreement comes with Samen spelen, launchchoiceui.js) and th... |
| onscreenkeyboard.js | 254 | Het schermtoetsenbord voor een controllerspeler (#1011, #495): één bedrading voor ALLE tekstvelden. |
| openair.js | 135 | Inside or outside, per place and per level (bug 28-11 "delen van het Groninger Museum zijn binnen die eigenlijk buiten zijn"). |
| openingfilm.js | 263 | The opening of a fresh game as FILM DATA (docs/verhaal/OPENING-FILMSCRIPT-21-11.md is the script, this is its machine form). |
| openinghours.js | 216 | De openingstijden van OSM (de tag opening_hours) als pure module: parser, controle "open op dag en uur" en de melding bij een dichte deur. |
| openingraam.js | 94 | De shots c2-raam ("door het zolderraam": de man in het blauwe colbert plakt VERKOCHT op de kiosk) en c2-kom (Tessa's telefoon trilt) van de openingsfilm: de ... |
| openingreal.js | 97 | De echte openingstijden voor de panden die je kunt betreden: de OSM-tag van de zaak zelf waar die bestaat (game/data/openingstijden.json, scripts/world/build... |
| openingstart.js | 142 | Wanneer begint de openingsscène van een nieuw spel (stap M00 'opening' in story.js, #986)? Zuiver, zodat scripts/openingstart_test.mjs de voorwaarden kan lop... |
| opleggerplekken.js | 106 | Losse opleggers op bedrijventerreinen (#1887): met de achterkant tegen een hal, zoals bij een laaddeur. |
| opslaglezen.js | 23 | Kleine, pure lezers voor bewaarde teksten uit localStorage (22-11). |
| oskmodel.js | 307 | Het model van het schermtoetsenbord (#1011, #495): puur, geen DOM, zodat een test het zonder scherm nakijkt. |
| oskview.js | 68 | De tekening van het schermtoetsenbord (#1011): één kaart met kop, live voorbeeld, melding, suggesties, toetsen en een toetsregel. |
| oudmigratie.js | 140 | The first version of the story is gone (#187): a player of it carries on in the story that is left. |
| oudwoude.js | 200 | De begraafplaats van Oudwoude voor het afscheid van Beppe (#1397): een kleine, gesloten set hoog boven de stad (zoals radiostudio.js), zodat een scène erheen... |
| oudwoudescene.js | 92 | Het afscheid van Beppe in Oudwoude (#1397, bijbel 28-11 deel 01 §5.3): een afgesloten set zonder wereld, alleen als cutscene. |
| outfitatlas.js | 196 | Kleding met meer detail (#1151): de patroonatlas. |
| outfitdefs.js | 167 | Kleding met meer detail (#1151): de nieuwe stukken, looks en rolpools als pure data, zonder imports (clothingdata.js leest dit bestand). |
| outfitdetail.js | 491 | Kleding met meer detail (#1151): wat een stuk extra heeft (patronen uit de atlas, reflecterende banden, kragen, zakken, riemen, helmranden), als pure data, e... |
| outfitgenerator.js | 181 | Kleding-generator (#1151, blok C): een outfit uit een recept per rol, met een kleurstrategie, hooguit een patroonstuk, contrast tussen boven en onder en een ... |
| outfitreact.js | 95 | Wat je draagt, hoort de straat (golf4-g2-npc, audit3 pakket A en C): voorbijgangers reageren in hun groet op de set of de look die de speler aan heeft, en wi... |
| outfitrol.js | 46 | Kleding met meer detail (#1151): welke outfit hoort bij welke rol? De kledingkeuze voor NPC's en scènes: `outfitVoorRol(rol, seed)` geeft de kleding (slot ->... |
| over.js | 177 | "Wat is er nieuw" and "Over": the changelog loader and the version-seen bookkeeping, shared by the pause menu's Over section and the old start screen (QA/tra... |
| overlastronde.js | 83 | De Overlastronde (#1671): één activiteit waar de regel de grap is. |
| overlastrondelive.js | 53 | De Overlastronde in het spel (#1671, regels in overlastronde.js): bellen met de buurtwacht, de route langs vijf wijken, de pijl naar de volgende wijk op je k... |
| overlayhold.js | 93 | De DOM-kant van overlayrules.js (#239): kijkt welke overlays in beeld zijn en houdt de rest tegen (class ov-hold, onzichtbaar maar niet weg). |
| overlayrules.js | 22 | Welke overlay wacht op welke (#239): pure regels, geen DOM. |
| ovhint.js | 112 | De lichte OV-/taxihint (#1091, eigenaarsmelding 21-11): bij een ver doel zegt het ANDERE personage (wie je niet speelt) een korte zin dat het ook met de taxi... |
| ovhintlines.js | 16 | De regels van de lichte OV-/taxihint (ovhint.js, #1091): het andere personage zegt een korte zin als het doel ver weg is. |
| ovhintlive.js | 108 | De levende kant van de OV-/taxihint (#1091): leest de wereld, houdt de stand per apparaat bij (gde-ovhint-v1) en toont de hint als kaart met de naam van het ... |
| ovkaart.js | 59 | Lijnweergave voor de kaart bij het kiezen van een bestemming (#97). |
| ovmissie.js | 154 | OV-missies per halte en per station (#985, eigenaarsfeedback 20-11): bij elke bushalte kan de speler een busdienst starten en bij elk station met perron een ... |
| ovopties.js | 222 | Reisopties bij een bestemming (#97): per vervoerswijze de route, de reistijd, de prijs en de lijnen. |
| ownedvehicles.js | 1020 | Owned vehicles ("Mijn voertuigen"): the red Fjord Escapade plus everything bought at Ome Harm Occasions / Trap & Toeter (the bought collection itself lives i... |
| padcombo.js | 67 | Controller-combinaties (besluit 14, 13-12): LT + A herhaalt je laatste actie en LT + Y wisselt snel van voertuig. |
| paddepoel3d.js | 516 | Winkelcentrum Paddepoel, the covered shopping centre across the Pleiadenlaan from the House of Groningen (home.js, home3d.js). |
| padel.js | 1109 | Padel courts where OSM has them (game/mapextras.json "padel", built by scripts/add_map_extras.py): a glass cage with blue turf, a net and lights that come on... |
| padelclubavond.js | 72 | Padel: de clubavond (#1665): drie paren spelen in een halve competitie, jij met je maatje tegen elk paar van de club, daarna borrel in de kantine. |
| padellines.js | 46 | What the padel opponents say during a match (padel.js), as speech bubbles. |
| padelmatch.js | 601 | Samen spelen (#443): padel tegen elkaar, 2 tegen 2 (met twee spelers: 1 tegen 1 met een AI-maatje; met drie: 2 tegen 1 + AI-maatje). |
| padelprofielen.js | 94 | Padel: the pair that waits on a court, and how well it plays (pure data and rules, no three.js, no DOM; scripts/padelprofielen_test.mjs). |
| padelrules.js | 72 | Padel, the rules (#177). |
| padelstatus.js | 103 | De HUD-stand van padel (#985): puur, geen DOM en geen THREE (scripts/padelhud_test.mjs). |
| padlogic.js | 90 | Pure controller logic (no DOM, node-safe): dode zone, welke pad speler 1 bedient en de richtingsnavigatie voor menu's. |
| padmapnav.js | 42 | Controller op de kaart (#985): op het kaartdoek panen de pijlen, dus de knoppen op de kaart zelf (zoeken, lagen, zoom, Naar jezelf, de kaartkaart met Zet rou... |
| padscreens.js | 125 | De schermen en situaties van het spel als graaf: welke toets gaat van het ene naar het andere, in welke controllersituatie (PAD_MAPS in controls.js). |
| padtest.js | 134 | "Controller testen" (Instellingen › Camera & controller, #151): laat live zien welk pad herkend is, welke knoppen en assen een beweging geven en hoe de game ... |
| pandopdracht.js | 67 | Een opdracht die in een pand speelt (#1163): een missiestap van de soort 'pand' ('binnen'). |
| pandwacht.js | 32 | P28 (robuustheidsaudit B2): de waakhond voor "de speler staat te voet in een voetafdruk zonder interieur". |
| paneuv.js | 23 | Ruitattribuut van de nepinterieurs (THREE-vrij, zodat de tests en de CPU-referentie het echte coderen gebruiken). |
| pannenkoek.js | 247 | Pannenkoekenschip De Gouden Pan (the moored boat of the city props, #23): you are the cook for two minutes. |
| pannenkoekenschip.js | 49 | Het Pannenkoekenschip (issue #23): a moored restaurant boat, the kind that lies along a Groninger canal. |
| pannenkoekrules.js | 102 | Het Pannenkoekenschip (minigames batch 3): the rules of the pancake-boat minigame (pure, no DOM, no THREE; node-tested in scripts/minigames3_test.mjs). |
| papi.js | 24 | PAPI (#1635): vier lampen naast de baan laten zien of je te hoog of te laag aanvliegt. |
| parcelambience.js | 401 | Landelijkheid op percelen die je niet bezit (29-11, weiland-leven): grote lege percelen worden opgeknipt in kavels (stroken met een smalle grasberm ertussen)... |
| parcelambience3d.js | 434 | De tekenlaag van de landelijkheid (parcelambience.js, weiland-leven #1438): kavels als gekleurde stroken (een InstancedMesh, hoogstens 1 tekencall), de plant... |
| parcelambiencelive.js | 54 | De koppeling van de landelijkheid (parcelambience3d.js) met het spel (#1438): de Bezit-index (lui geladen), jouw percelen (die krijgen nooit decor), de werel... |
| parcelcare.js | 60 | Verzekering en bestrijding per perceel (epic #1095, #1103; gat uit docs/BEZIT-VERIFICATIE-21-11.md): de stortbuiverzekering en het bestrijden van mieren en w... |
| parcelfarm.js | 162 | De brug tussen Bezit en de boerderij (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.1 en 5.3): een gekocht perceel uit de index werkt als veld zoals de va... |
| parcelfield.js | 230 | Veldobjecten en extra dieren op het platteland (#1438, golf 2): sloten in de grasstroken tussen kavels, hekken om weides met vee, drinkbakken, schuilhutten, ... |
| parcelfield3d.js | 373 | De tekenlaag van het veld- en dierendecor (parcelfield.js, #1438 golf 2): sloten, hekken, palen met draad, schuilhutten, silo's, kapschuren, hooibergen, wind... |
| parcelindex.js | 153 | Perceel- en pandindex voor Bezit (epic #1095, #1096): leest bezit-percelen.json en bezit-panden.json (gebouwd door scripts/world/bezit_index.mjs bij het bouw... |
| parceloutline.js | 116 | De randen van je percelen op de minikaart en de grote kaart (percelen-29-11, melding eigenaar: "Op de mini-map zie je de randen van je percelen niet"). |
| parked3d.js | 326 | Sleeping parked cars (parkedcars.js) drawn as a handful of merged, static meshes: every 64 m chunk bakes its cars into one geometry per material (a few draw ... |
| parkedcars.js | 756 | Kerbside parking along residential streets: half a car length up on the stoep, clear of the traffic lane. |
| parkedfade.js | 47 | Zachte intrede van geparkeerde auto's (#1423). |
| parkedprebuild.js | 39 | Geparkeerde auto's voorbouwen in idle-tijd (#1534). |
| parkedsyncguard.js | 16 | Idle-guard voor syncParkedLayer (#1590): staat de speler stil, is de lijst slapende auto's even groot en staat er niets te bakken, dan hoeft de lus over alle... |
| parkeerbeleid.js | 117 | Parkeerbeleid van de gemeente Groningen in het spel (docs/ECHTE-DATA-PARKEREN.md). |
| parkeerbezetting.js | 196 | Hoe vol de parkeerplekken staan (docs/ECHTE-DATA-PARKEREN.md). |
| parkeerbon.js | 115 | The yellow note under the wiper (golf4-g1, audit voertuigen B10). |
| parkeerdata.js | 193 | De parkeerdata van het spel (docs/ECHTE-DATA-PARKEREN.md): twee databestanden die scripts/world/build_parkeren.mjs maakt, data/parkeren_groningen.json.gz par... |
| parkeergarage.js | 600 | Parkeergarages (#418): ondergrondse garages op de plekken waar ze in de kaart staan (het Forum, de Ossenmarkt), met een poort op straat. |
| parkeerpaal.js | 87 | De Parkeerpaal (verzonnen merk; docs/ECHTE-DATA-PARKEREN.md): bij elke parkeerautomaat van de gemeente Groningen koop je met E tijd voor je eigen auto in de ... |
| parkeerwacht.js | 83 | De parkeerwacht (verzonnen: Handhaver Dijkstra van Parkeerdienst Noord; geen echte persoon of dienst). |
| parkeerwacht3d.js | 45 | Tekent de parkeerwacht (parkeerwacht.js, puur en getest): een gewone mensfiguur in een donkerblauw uniform met een pet, een klein klembord in de hand tijdens... |
| parkinglots.js | 192 | Parking at the real places (facilities.js): the bays of every mapped parking lot (amenity=parking surface areas, street-side bays) laid out in rows on its re... |
| parkinglots3d.js | 102 | The real parking lots near the player (parkinglots.js): out in the Ommelanden the asphalt on the lot's real outline, everywhere the white lines of its bays. |
| parkplekken.js | 21 | Parkaankleding (#23): de bekende stadsparken krijgen banken en prullenbakken in een ring rond het hart, met de gezichten naar het midden. |
| partnerhud.js | 115 | Samen spelen (#95): de partner in beeld. |
| partnership.js | 322 | De maatschap: een gedeeld boerenbedrijf van meerdere spelers (Farming: maatschap en samen werken aan één veld). |
| partnershipui.js | 48 | Het blok "Samen boeren" in het tabblad Erf en opslag van de boerderij (Farming: maatschap en samen werken aan één veld): een maatschap oprichten, medespelers... |
| passagecheck.js | 43 | Roads through buildings: every stretch of a street, cycleway or footway that runs inside a building footprint, and what the game makes of it (passages.js). |
| passages.js | 489 | Building passages: the corridors that footways and streets cut through a footprint (collision.js keeps walkers inside them, vehicle.js and the spot checks tr... |
| passanthulp.js | 65 | De twee haken van #1679 die nog los hingen: helpPassant (iemand overeind helpen die ligt) en passantDuwen (iemand omver lopen). |
| passanthulplive.js | 35 | E bij een voetganger die ligt = overeind helpen, en te voet tegen een voetganger opbotsen = duwen (#1679, regels in passanthulp.js). |
| pathbudget.js | 14 | #804: na een spawngolf bouwden tientallen nieuwe voertuigen in hetzelfde frame hun pad op (traffic-piek 274 ms). |
| pathgraphbuild.js | 199 | De opbouw van de routegraaf (routing.js buildGraph) als hervatbare stappen (#1008). |
| pathlane.js | 106 | De baan van de 3D-routelijn voor een auto: rechts houden. |
| pathribbonwatch.js | 67 | Waakhond voor de route-ribbon (de gele chevronstrook op de weg, scene3d/routeribbon3d.js). |
| pausemenu.js | 3856 | The pause menu: one overlay over the game (the city keeps rendering behind it). |
| pausesearch.js | 64 | Zoeken in het pauzemenu (21-11, docs/ESCAPEMENU-UX-21-11.md): typ een woord en spring naar een scherm, een onderdeel, een instelling of een actie, zoals een ... |
| pausesheet.js | 61 | The small pause sheet (ADR 0096): during a shift, ride or match Esc first shows Verder, one button that fits this game, Besturing, Stoppen (held) and the who... |
| pausestate.js | 43 | Leaf: is the pause menu open. |
| pedalfeel.js | 81 | Analog pedals and stick steering for the driver (driving feel, 22-11). |
| pedcat.js | 22 | De leeftijdscategorie van een voetganger (#1460, leeftijd.js): student, volwassen of bejaard. |
| pedconst.js | 4 | Leaf: constants about pedestrians that other systems (combat, railway, scene3d) read, kept out of pedestrians.js so they do not import it (#108). |
| pedestrians.js | 1923 | - |
| pedfade.js | 22 | Fade steps of the pedestrian meshes (#1331). |
| pedgeom.js | 56 | Leaf: small geometry/pose helpers about pedestrians that many systems use (isInsideBuilding, isOnRoad, lineOfSight, setPedPose, pushAudioEvent). |
| pedgreet.js | 65 | Passanten groeten de speler te voet (22-11, beleving): wie rustig langs loopt krijgt af en toe een zwaai of een "Moi!". |
| pedhorn.js | 35 | Passanten en de claxon (22-11, beleving): wie voor je auto loopt als je toetert, kijkt om en moppert terug. |
| pedleeftijd.js | 63 | De leeftijd van een voetganger bij zijn geboorte in de wereld (#1460): leest de plek, het uur, de weekdag en de buurt en kiest zijn categorie uit leeftijdVer... |
| pedlook.js | 36 | Het uiterlijk van een voorbijganger naar zijn leeftijdscategorie (#1460, leeftijd.js): de look die scene3d.js pedModularAppearance aan de modulaire mens geeft. |
| pedlooks.js | 8 | De kleuren waaruit een gewone voorbijganger zijn shirt en huid krijgt (eerst in pedestrians.js). |
| pedroutes.js | 1216 | - |
| penalty.js | 529 | - |
| penaltyrules.js | 98 | De regels van de penaltyserie in de Euroborg (#981, Voetbal Sim Light): puur, geen DOM en geen THREE (scripts/penalty_test.mjs). |
| penaltystatus.js | 65 | De HUD-stand van de penaltyserie (#981): puur, geen DOM en geen THREE (scripts/penalty_test.mjs). |
| perceelmap.js | 218 | De kaartlaag 'Percelen' (#415): akkers en weilanden te koop, te huur en van jou, elk met een doel (waypoint) bij het aanklikken. |
| percelen.js | 476 | Percelen en erven (#415, stap 1): akkers en weilanden die je kunt kopen of leasen, een erf (huis, schuur, silo, machineplek) als thuis, opslag van gewassen e... |
| perrons.js | 174 | Perrons (#436): een perron is een vlakke, loopbare vloer op de hoogte van de spoorvloer plus 1,02 m (bovenkant rail 0,26 m boven het ballastbed, perron 0,76 ... |
| perrons3d.js | 193 | De perrons en trappen van map.perrons (perrons.js, #436) als beeld: een vloer met een stoeprand en een gemetselde zijkant tot op de grond, een trap (treden, ... |
| personagedossier.js | 114 | Het dossier van Verhaal > Personages als markup (personages-ui 22-11): een vaste kop (portret, naam, rol, status), korte feiten met een icoon, "Samen in" als... |
| personlod.js | 148 | Lichtere niveaus van een geklede figuur (docs/KLEDING-BASISMODEL.md sectie 9, besluit eigenaar 19-12: vier LOD-niveaus). |
| petfollow.js | 58 | Hoe een huisdier je volgt (besluit V10, #1463): puur, zonder THREE of DOM (scripts/pets_test.mjs). |
| pets.js | 134 | Je huisdieren in de wereld (besluit V10 van de kwaliteitsronde 0.70, #1463): een kat of hond uit de dierenhoek van de Avondwinkel loopt met je mee. |
| pg_bruggenrace.js | 413 | AAA bijbanen (PG-bruggen): publiek langs de kade bij de start en de laatste brug, een startsein, een sting bij elke brug en een waarschuwing in de laatste mi... |
| pg_fierljep_stappen.js | 9 | De stappenstrook van de fierljepsprong (puur, zonder three; #989). |
| pg_fierljep.js | 305 | Fierljep-duel: Jelle sets a mark over a canal (fierljep.js poleVault), the player gets three jumps with a timing minigame (run-up, the grab, the climb); the ... |
| pg_foodtruck.js | 465 | - |
| pg_koe.js | 641 | De Koe van Ome Jan (post-game, postgame.js challenge def): Durk and Douwe have taken Ome Jan's prize cow Geertje to a barn a few fields away, to show her at ... |
| pg_lines.js | 79 | Spoken lines of the post-game (postgame.js and the pg_*.js challenges) as pure data, so scripts/voicelines_collect.mjs can read them in Node. |
| pg_skutsje_brug.js | 13 | De brug in de skûtsje-sprint als strook (#989): wie de brug niet ziet openen weet niet waarom hij moet wachten. |
| pg_skutsje.js | 510 | Skûtsje-sprint: two skûtsjes, no motors, from the Oosterhaven along the southern Diepenring to the Hoge der A. |
| pghost.js | 14 | Leaf module: the postgame host API for the pg_*.js challenges. |
| phone.js | 422 | The phone: Tammo and Tessa's foldable, the Pixie Vouw 11. |
| phoneapp.js | 62 | Welke app en welke afzender horen bij een telefoonmelding (#603). |
| phonediensten.js | 37 | #1685 (vervolg van #1626): de telefoon als dienst. |
| phonefeed.js | 492 | The folded phone (the Pixie Vouw 11's cover screen) on the HUD, bottom left above the street name: notification cards and incoming calls. |
| phosphordata.js | 213 | GEGENEREERD door scripts/ui/phosphor_kies.mjs uit @phosphor-icons/core 2.1.1 (MIT, docs/ICONEN-LICENTIE.md). |
| picnicpeople.js | 46 | De picknickers in het Noorderplantsoen (flavour3d.js, #342): wie waar zit en welke figuren van een kleine pool bij de speler in de buurt staan. |
| pigeonguide.js | 325 | De spotmissie van de duif in de wereld (de bug van de playtest van 0.64.0: "je ziet alleen dingen op de map"). |
| pigeonguidelogic.js | 79 | De spotmissie van de duif ("Kieken van boven"): wat de speler in de wereld moet zien en lezen, als pure functies zonder three.js of DOM (pigeonguide.js teken... |
| pigeonhints.js | 15 | De toetsregels van de duif-modus (#989): niet zeven per stand, maar de drie of vier die nu tellen; de rest (`meer`) staat er de eerste seconden na een standw... |
| pigeonmode.js | 1941 | - |
| pigeonmodel.js | 433 | Het ene duivenmodel (22-11): een gladde, afgeronde duif met drie detailniveaus. |
| pigeonspots.js | 328 | de maat van een duif op de voerplek t.o.v. |
| pinmap.js | 128 | A small province map with pins as choices (ADR 0096): your neighbourhoods, your fields, what is for sale. |
| pionnen3d.js | 69 | De pionnen van de afzetting op de A7 (#411, sidejob_tjalke.js): echte rekwisieten (breakables.js), dus een auto tikt ze om met een tik en ze buitelen weg. |
| pitch.js | 203 | Standplaatsen voor de snackwagen (epic #1095, #1102; ontwerp docs/BEZIT-21-11.md, sectie "Snackwagen en Us Mem Snacks"): de plekken in de provincie waar een ... |
| pitchcard.js | 40 | Het kaartje van een standplaats op de kaartlaag Standplaatsen (Snackimperium, epic #1095, #1102): naam, plaats, stand, druk, vergunning, wat het kost en de k... |
| pitchdraw.js | 42 | Het tekenen van de kaartlaag Standplaatsen (Snackimperium, epic #1095, #1102): canvas-kant van pitchmap.js. |
| pitchmap.js | 49 | De kaartlaag "Standplaatsen" (Snackimperium, epic #1095, #1102): welke standplaatsen er in beeld zijn, met stand (van jou, van Us Mem Snacks, van een medespe... |
| pitchputt.js | 948 | - |
| pitchstatus.js | 65 | De HUD-stand van pitch & putt (#985): puur, geen DOM en geen THREE (scripts/pitchhud_test.mjs). |
| pixelart3d.js | 463 | Shared materials/palette/geometry helpers for every procedural model, styled to match the real Martinitoren GLB (game/models/): architectural low-poly, facet... |
| placelines.js | 24 | One-liners under the HUD's big place name (zone B) when you arrive somewhere new: the city's landmarks here, the wijken from cinematics.js (Rikus's lines), t... |
| placementurgency.js | 72 | Hoe urgent is een plaatsingsvenster (tileplace.js withTiles)? (#1052, #1016) Puur: geen three.js, geen DOM, zodat scripts/placementurgency_test.mjs elke rege... |
| placenear.js | 55 | P28 (robuustheidsaudit B1): één plaatsing die weet dat de tegels er misschien nog niet zijn. |
| placesigns.js | 107 | Place name boards and junction signposts on province scale (docs/PROVINCIE-PLAN.md 2.14, issue #73). |
| plakjes.js | 31 | The plakjesbord of the new story (docs/verhaal/nieuw 00-OVERZICHT "Het plakjesbord"): Jelle buys Grunn up slice by slice. |
| plane3d.js | 227 | 3D-kant van het arcade-vliegtuig (planeflight.js): een low-poly tweezitter "Kist Kees", +x is voorwaarts, wielen op y = 0. |
| planeassist.js | 179 | De ontspannen vliegmodus, de pure kant (29-11, melding eigenaar: "het vliegtuig is te verwarrend, de besturing is moeilijk"): welke moeilijkheidsstand welke ... |
| planebounds.js | 41 | Het vliegtuig en de wereld eromheen (kwaliteitsronde 0.70, S11, #1478): puur, zonder THREE en zonder DOM (scripts/plane_bounds_test.mjs). |
| planeclear.js | 92 | De vrije aanloop van een vliegtuigstart (29-11, melding eigenaar: "de vliegtuigmissie richting op een sloot, je moet meer ruimte hebben om op te stijgen"). |
| planecockpit.js | 127 | De minimale cockpit van de ontspannen vliegmodus (29-11): een grote kunstmatige horizon, de snelheid met een gekleurde veilige band, de hoogte, het gas als b... |
| planecontrol.js | 164 | Arcade-vliegtuig aan de wereld (#15), de pure kant: toetsen en gamepad (die al als toetsen binnenkomen, zelfde set als de heli) worden stuurinvoer voor arcad... |
| planeflight.js | 370 | Arcade-vliegtuig aan de wereld (#15): de eigen "Kist Kees" op een grasbaan bij het kleine vliegveld van Eelde, naast de helikopter (heliflight.js) maar met h... |
| planegear.js | 71 | Landingsgestel van het arcade-vliegtuig (plane3d.js): de poten en wielen klappen zichtbaar in en uit. |
| planestage.js | 325 | The stages of a mission with the small plane (M15 Laag over het graan, docs/verhaal/nieuw): board Roelfien's plane on its own strip, fly low through gates (t... |
| platformnaam.js | 19 | De platformregel van het foutrapport (#1610, audit2-platforms 15): "browser" zei niet of het Safari op een iPhone of de Android-app was. |
| player.js | 1505 | - |
| playerapi.js | 204 | Spelbot (issue #186), the page side: ?autoplay (devflags.js) opens window.__bot. |
| playergate.js | 94 | Het ene slot voor alles wat de speler overneemt (29-11, bug van een tester: een busdienst startte terwijl hij in een andere missie zat). |
| playerreach.js | 43 | Props en toetsing rond elke speler (golf5-h1, Samen spelen): een prop bestaat zolang íémand van de sessie erbij in de buurt is, niet alleen de speler van dit... |
| players.js | 50 | The readable entry point for "the player" (#500). |
| playerstatus.js | 137 | Samen spelen: de regels achter het spelersmenu (docs/SPELERSMENU-UX-21-11.md). |
| playui.js | 213 | The Spelen sheet (ADR 0096): everything you can play as tiles with a sign, one word and dots. |
| plekkleding.js | 65 | Kleding per plek (#1671): elke wijk heeft een stijl, en wat een winkel er verkoopt en wat een passant van je kleren zegt volgt die stijl. |
| poisections.js | 120 | The city's places as tile rows (#314, B6-B8): the lists of map.meta that are points (shops, horeca, garages, neighbourhood points, landmarks, traffic lights,... |
| police.js | 1116 | search area, cooldown and roadblock timing per star: wantedlevels.js de bereiken staan in police/zichtkegel.js: de minimap tekent dezelfde kegels (#1684) |
| police/copfoot.js | 82 | De politie te voet en de speler te voet (golf5-h5, audit npc-verkeer 1, 2 en 17). |
| police/ommeland.js | 176 | De Ommeland-kant van police.js: eenheden die buiten de stad op de echte wegen (het weggennet van routing.js) naar de speler toe komen, daar de weg volgen en ... |
| police/pursuitrules.js | 106 | G40 (kwaliteitsronde 0.70, besluiten eigenaar 11-12): wanneer de politie komt en hoe lastig het is om haar kwijt te raken. |
| police/raamboete.js | 42 | De boete aan het raam (#1624, #1684: boeteTerPlekke in zichtkegel.js): een kleine overtreding (door rood, te hard) die een agent van dichtbij ziet, wordt gee... |
| police/zichtkegel.js | 78 | #1684 (vervolg van #1624): eerlijk zicht en een boete ter plekke. |
| police/zoekcirkel.js | 21 | De zoekcirkel van de politiehelikopter overdag (#1624, F057): 's nachts laat de zoeklichtbundel zien waar de heli kijkt (police.js spotOn); overdag was er ni... |
| police/zoekcirkel3d.js | 24 | De zoekcirkel van de politiehelikopter overdag in beeld (#1624, maten in zoekcirkel.js): één plat ring-mesh op de grond, hergebruikt, geen nieuwe objecten pe... |
| policecones.js | 32 | The sight cones of the police on the minimap (golf4-g1, audit open wereld C3): in the search phase every police icon gets a fan in the direction it looks, so... |
| policedrop.js | 86 | Een neergeslagen agent laat zijn dienstpistool vallen (besluit eigenaar 11-12, #1460). |
| policemounts.js | 505 | - |
| policetips.js | 68 | De uitleg over het kwijtraken van de politie komt één keer (29-11, wens eigenaar: "De uitleg over het kwijtraken van wanted level mag wel weg na 1x"). |
| polsstok.js | 51 | Polsstok als vrije oversteek (#1667, bewegen is plezier deel 2): een sprong over een sloot of een kade met de polsstok uit de fierljep-set, buiten de minigame. |
| polygon.js | 15 | Leaf module: point-in-polygon, shared by util.js and waterlevels.js (kept apart so those two do not import each other). |
| poolwater.js | 69 | Mooi zwembadwater (#1580): helder blauw, lichtkringen (caustics) op de bodem, baanlijnen en tegels die je door het water ziet, glinsterende reflecties van de... |
| popinrules.js | 55 | Pop-in regels (#1016). |
| popstagger.js | 29 | Spreads the periodic population work over several frames (efficiency audit): cars, bikes, scooters, motors and pedestrians used to land on one frame (a 1-4 m... |
| portalcull.js | 72 | Portal culling for interiors (#1460, v077-p-render; docs/RENDER-STREAMING.md laag 2, docs/INTERIEUR-PERFORMANCE.md eis 4). |
| portalcut3d.js | 207 | Openings where a street, cycleway or footway runs through a building (passages.js): the building materials discard their fragments inside the passage boxes n... |
| poseclips.js | 561 | Pose-clips voor cutscenes (#955 #956): een bibliotheek van gebaren en handelingen als keyframe-tabellen, zonder mocap en zonder assets. |
| positieid.js | 67 | Een stabiel id uit de positie (#1184): winkels, garages, horeca, kits en koe-plekken krijgen een id dat alleen van de plek afhangt (soort + de plek op 0,5 m ... |
| postfx3d.js | 418 | Post chain per quality preset: 'laag' renders straight to the screen (through an MSAA target + output pass when the canvas has no native AA), 'middel' adds g... |
| postgame.js | 1062 | The post-game: once the story's ending card has played (story.js, read only), Jelle Terpstra challenges Tammo and Tessa to three replayable duels and the sna... |
| postsamples.js | 12 | #658: de MSAA-samplekeuze hing aan de pixelratio, waardoor een adaptieve stap omlaag (pr onder 1,75) juist van 2 naar 4 samples sprong en de post-keten opnie... |
| praatterug.js | 91 | Praat terug (golf4-g2-npc, audit3 pakket B): één toets (0) om de dichtstbijzijnde voorbijganger te groeten of aan te spreken, en "Sorry, hier" om een getuige... |
| praatteruglive.js | 182 | De haken van praatterug.js naar het spel (golf4-g2-npc, audit3 pakket B): toets 0 groet of spreekt de dichtstbijzijnde voorbijganger aan, of zegt sorry tegen... |
| practice.js | 99 | Oefenronde (#201): wires practicekit.js to the world. |
| practicekit.js | 51 | Oefenronde (#201), the pure part: seven small steps for a new player, one hint card each, ticked off by what the player does (walk, run, map, get in, drive, ... |
| prestige.js | 33 | #675: het laatste bord na het verhaal: "Grunn is van jou". |
| profileoverlay.js | 120 | Profile overlay (?dev, desktop --dev; F8): the lengthwise profile of the road or rail deck under the player (docs/PROVINCIE-PLAN.md 2.11), so a height fault ... |
| programwarm.js | 38 | Laadscherm-hulp voor de shaderprogramma's (#985): hoeveel programma's van de renderer nog linken. |
| programwatch.js | 131 | Programma-sleutelinspectie (#1008, #1046): welke shaderprogramma's ontstaan er NA de start, en waarom miste renderer.compile ze? three r160 maakt een program... |
| progress.js | 119 | Voortgang van de game (#898): het rekenwerk. |
| progressionwire.js | 43 | De haken van G38 (voortgang: reputatie, beloningen van verzamelen) die met de wereld meelopen: één keer aanhaken per wereld, daarna elke twee seconden kijken... |
| progresslive.js | 60 | Voortgang van de game (#898), de live kant: hier worden de tellingen bij de bronnen opgehaald. |
| promptclear.js | 35 | #985 (overlap-audit 20-11): a world label (prompts.js) never lies over a HUD card, the minimap or the objective. |
| promptplace.js | 32 | Plaatsing van de wereldprompts (prompts.js), puur zodat een test hem zonder DOM kan narekenen. |
| prompts.js | 941 | - |
| prompttick.js | 25 | #659: de primaire E-hintzoeker (findPrimary, ~20 promptbronnen) draaide 60x/s voor een hint die hooguit een paar keer per seconde zinvol verandert. |
| propclear.js | 32 | Eén regel voor alle props die los op de grond staan (#502, playtest 27-10). |
| propfilter.js | 368 | Wegcheck voor kit-props (wereldaudit 21-11): de kits van streekplekken, waterplekken en de vaste plannen (containerplan) staan op de plek van hun OSM-punt of... |
| propgrips.js | 167 | Greeptabel en gebruiksbogen voor voorwerpen in de hand (#1460, docs/ANIMATIE-OBJECTEN.md): per voorwerp waar de hand het vastpakt, welk punt naar de mond of ... |
| propmodels3d.js | 826 | De gedeelde bouwers van het straatmeubilair (register: propregister.js): één geometrie per soort, gebruikt door de wereld (cityprops.js voor de stad, streetf... |
| propregister.js | 479 | Het ene register van de gedeelde props (23-11): wat in de wereld op straat staat en wat een cutscene als decor neerzet komt uit dezelfde bouwer, geregistreer... |
| provinceanimals.js | 207 | The province animals (23-11): where they appear and how they behave. |
| provincekits.js | 764 | Province landmarks with more polygons (v077-x, "meer polygonen voor de wereld, zeker voor de landmarks"): the detail layer of the landmark kits of landmarkki... |
| provincemap.js | 160 | The province's base map on the full map (mapview.js): the pre-rendered pyramid of scripts/world/province_map.mjs (z0 160 m a pixel ... |
| provinceworld.js | 211 | The whole province as real tiles (docs/PROVINCIE-PLAN.md F2, scripts/world/build_province.mjs -> index-provincie.json): which tiles the game streams, where t... |
| pubstatic.js | 8 | #654: syncPub bouwde elke frame alle missie-HUD-data opnieuw, terwijl het statische deel (samen-status, waypoint-tellers, straal) alleen verandert bij een fa... |
| purchaseundo.js | 74 | Aankoop terugdraaien (golf 3, QoL): een misklik in de werkplaats of de spuitcabine kostte honderden euro's zonder weg terug. |
| pursuerpace.js | 69 | Het tempo van de achtervolger van een missie (M10, M22: de limo; missions.js updatePursuer), puur voor de test. |
| puttinglogic.js | 193 | Pitch & putt, the rules and the roll of the ball. |
| pvparena.js | 331 | Samen spelen (#454): de PvP-minigame, een turf shooter. |
| qte.js | 64 | De quicktime-stand (#962): Instellingen › Quicktime-events › Normaal / Makkelijk / Overslaan, standaard Makkelijk, per speler (het is een instelling van dit ... |
| qualitygovernor.js | 302 | The adaptive quality governor: the goal "stable 60 fps" with the hard limit "no frame over 100 ms, no dip under 20 fps" (#1460, #1758, ADR 0095 which updates... |
| qualityladder.js | 131 | The quality ladder: one table for what every graphics level sets, what it may cost and which machine it is meant for. |
| quaywalls.js | 905 | Canal edges built per water polygon: brick quay walls with a stone coping, wet band and algae line, a paving apron hiding the terrain hole edge, and sloped g... |
| quickconsume.js | 160 | In-world quick-use consumables and action radial menu: lets players eat carried snacks, caught fish, or use EHBO first-aid kits during active gameplay withou... |
| quitconfirmui.js | 77 | De vraag "Weet je het zeker?" bij Afsluiten op het startscherm (#915). |
| racedecor.js | 192 | #955: aankleding bij een race. |
| racers.js | 567 | AI rivals for a lap race along a fixed centreline (see ringroute.js). |
| radio.js | 617 | The radio: eight channels (radiochannels.js; G-Music first, Ruisradio is the secret one) for the whole game, the same on foot (Tammo's earbuds) and in any ve... |
| radioads.js | 100 | De radioreclames van G-Music (#409): korte, satirische reclames voor VERZONNEN bedrijven, af en toe tussen de nummers. |
| radiocard.js | 110 | The zenderkaart (kwaliteitsronde 0.70, F3q; owner: "de radiozender in beeld en switchen met N voelt nog niet zo premium"): the pure rules, node-safe (no DOM,... |
| radiocardui.js | 173 | The zenderkaart on screen (kwaliteitsronde 0.70, F3q): DOM only, the rules are in radiocard.js (tested) and the badges in channelemblems.js. |
| radiochannels.js | 352 | De radiozenders (21-11, ADR 0046), in de code "channels": wie draait wat, wanneer een zender er is en wat hij nooit twee keer kort na elkaar draait. |
| radiocontrol.js | 78 | De radio bedienen zonder menu (22-11, #988, #495): de pure regels, node-veilig (geen DOM, geen opslag, geen audio). |
| radioflow.js | 178 | Nieuws en reclame op de radiozenders (29-11): wanneer komt er een nieuwsbulletin of een reclamespot, en welke. |
| radiogroup.js | 114 | Samen spelen (22-11, ADR 0046): de radiozender in een gedeeld voertuig. |
| radiokeuze.js | 35 | The channel picker in Instellingen > Geluid (21-11, ADR 0046): one row per channel in the design system (ds-z-rij), the choice inside it. |
| radiolevel.js | 49 | Radio levels (UX audit 01-12): every G-Music record and jingle plays at the same loudness. |
| radiomanifest.js | 31 | The station list needs the track manifest, not the audio elements (#1432). |
| radionewsdata.js | 358 | De nieuwsregels van de radiozenders (29-11): per zenderprofiel een eigen stroom van minstens 60 regels, plus de regels die volgen wat de speler deed (stadsre... |
| radiopraat.js | 56 | De praatblokken van de radio (radio.js) onthouden wat er al gezegd is (#985). |
| radiospotsdata.js | 105 | De reclamespots van de radiozenders (29-11): korte jingle-achtige spots (8 tot 15 seconden) voor bedrijven die in de wereld van het spel bestaan. |
| radiostudio.js | 172 | The Radio Nachtstreek studio where Rikus (the narrator) tells the story: a small closed room built high above the city (like the intro's vitrine room), so a ... |
| radiosub.js | 19 | De ondertitel van de radioreclames (#409): een regel onderin beeld in het gedeelde ondertitelcomponent (subtitleui.js, subtitle.css), met de firma vooraan. |
| radioswitch.js | 138 | Een zenderwissel op de radio (29-11): de pure regels, node-veilig (geen DOM, geen audio, geen opslag). |
| radiovehicle.js | 149 | De radio in een voertuig (22-11, #988, ADR 0046): bij het instappen hoor je de zender die bij het voertuig past, en bij het uitstappen komt de wereldradio te... |
| radiowiel.js | 168 | Het radiowiel (30-11, de eigenaar: "een radiowiel zoals in GTA, met een duidelijke hint in de HUD hoe je die opent"): de pure regels, node-veilig (geen DOM, ... |
| radiowielhint.js | 121 | De hint voor het radiowiel (30-11): een chip in de HUD die zegt hoe je het wiel opent, met de toets of knop van het apparaat dat de speler nu gebruikt (toets... |
| radiowielview.js | 55 | Het radiowiel op het scherm (30-11): de markup van het wiel als tekst, node-veilig (geen DOM), zodat scripts/radiowiel_test.mjs hem kan keuren. |
| ragdoll.js | 836 | Verlet ragdoll for every mesh built by buildPersonMesh (player, companion, all pedestrians incl. |
| ragdollmodular.js | 179 | Ragdoll op het skelet van de modulaire mensen (22 botten, ADR 0050; #1350). |
| ragdollrest.js | 61 | Een liggend lichaam rust op het oppervlak. |
| railbudget.js | 19 | #651: de spoorchunks bouwden drie per frame, ongeacht hoe duur één chunk was (3-8 ms, dus 10-25 ms per frame). |
| railprofile.js | 166 | The vertical design rules for track (docs/PROVINCIE-PLAN.md 2.11, "Spoor") and the one height query the game, the solver and the audits share. |
| railvalley.js | 194 | Doorlopend viaduct (#1339, besluit eigenaar 28-11): het hoogteprofiel van het spoor (railprofile.mjs) laat het spoor tussen twee kruisingen zo laag zakken al... |
| railway.js | 1313 | Railway simulation: shuttle trains on the routes baked into stad.json (scripts/add_railways.py), level crossings that warn/close ahead of them, and what happ... |
| railway3d.js | 1171 | 3D railway: track bed (ballast, sleepers, rails) streamed per chunk, level crossings with half barriers and flashing lights, and the trains from railway.js. |
| rakelings.js | 97 | Rakelings and the jump bonus as one pure rule set per driver (Node-safe, no THREE, no world). |
| rampartsynth.js | 46 | De wal van een monumentgebied op volle hoogte (#1221): de kaart heeft hoogtedata voor negen voetpaden (monumentRampartProfile), de rest van de ring heeft gee... |
| randaudit.js | 121 | randaudit.js (#6): the checks behind scripts/world/randaudit.mjs, pure. |
| rankmoments.js | 146 | Rangmomenten (bouwbrief 28-11, taak R1/B1): de gedeelde haak voor een verhaalmoment bij een rangstijging van een loopbaan. |
| rankmomentsrun.js | 36 | Rangmomenten (R1/B1), het afspelen: elk frame kijkt dit of een aangemeld moment (rankmoments.js) aan de beurt is en of het rustig is. |
| rdnew.js | 112 | RD New (EPSG:28992) and the game frame (docs/PROVINCIE-PLAN.md 1.5). |
| readysensors.js | 58 | De sensoren achter de definitie van tegel-klaar (tileready.js, #1354): wat staat er per niveau nog open rond het streamfocus (de speler, of bij een cutscene ... |
| realsetrun.js | 43 | Echte-wereld-sets, de kant die aan het spel hangt (realsets.js is puur): kies het pand bij het anker van een scène, laat het interieursysteem de hal bouwen (... |
| realsets.js | 394 | Echte-wereld-sets (wens van de eigenaar, 22-11): een scène of binnenmissie die binnen speelt, speelt in een ECHT pand van de wereld (met zijn gevel, zijn deu... |
| rebuildgate.js | 37 | Herbouw-bij-beweging binnen het framebudget (#1759, Muse ronde 4 A2): nachtlampen en straatmeubilair bouwden elke 12 m hun hele instance-lijst opnieuw (query... |
| recapcard.js | 162 | Recap card "Waar waren we?" (story analysis 21-11): when the player comes back to a saved game (Doorgaan), a short card says what the story is about, what wa... |
| recapcardrun.js | 226 | Recap card "Waar waren we?", showing it: after loading a saved game (Doorgaan) this waits for a calm moment and then puts one short card on screen: what the ... |
| recapstate.js | 6 | The state of the recap card ("Waar waren we?", recapcardrun.js) as a light leaf, so phone.js (the world pause) and the pause menu can ask whether the card is... |
| recentplay.js | 41 | What this player really played last (Nu tab, "Laatst gespeeld"). |
| recordsbord.js | 49 | Records van medespelers en sprongrecords (#1672): naast je eigen record staan de records van de anderen in de sessie, alleen met de spelnaam. |
| regatta.js | 421 | Zeilregatta (#197): een activiteit die de speler NIET overneemt. |
| regattabaan.js | 83 | De baan van de zeilregatta (#197): vier tonnen op een cirkel in open water bij een jachthaven. |
| regattabots.js | 58 | Bot-zeilers in de zeilregatta (#197): puur, Node-safe. |
| regattaplas.js | 55 | Zeilwedstrijd op de Hoornse Plas (#399): naast de regatta van de stad (regatta.js, regattabaan.js) een lange baan op het grote open water van het Hoornsemeer... |
| regelkaart.js | 140 | De REGELKAART per missiestap (AAA-upgradeplan, bouwsteen 1): een kaartje met het doel van de stap en daarna de regels als regelwidget-vormen (limiet, teller,... |
| regelwidget.js | 402 | De REGELWIDGET (#987-vervolg, "Uitleg met iconen en animaties"): een klein HUD-element dat een regel van een missie, minigame of mechaniek live toont met een... |
| regioleven.js | 208 | Leven per streek (#68): zomerevenementen op echte plekken in de verzonnen zomerkalender, toevalsontmoetingen onderweg, en verzamelen en geheimen per regio. |
| regiolevenrt.js | 108 | Runs regioleven.js in the game: now and then a chance encounter as a text card (no voice), and the finds of a streek when you stand on them. |
| regiondata.js | 6 | Coarse fallback of the province's outline, mainland coast, islands and land borders (world frame, metres), simplified from index-provincie.json global.outlin... |
| regions.js | 352 | The province and what lies round it, for the full map, the minimap and the HUD: which region a point is in (Groningen, Friesland, Drenthe, Duitsland, Waddenz... |
| reisbeats.js | 48 | The travel beats of the new story arc (#97, 08-IMPLEMENTATION): per step that follows a jump (> 6.5 km), where it goes, how far, how you can ride along and w... |
| reishandeling.js | 56 | Een reisstap eindigt met een kleine handeling (fun-audit #1597): na de aankomst en het gesprek doet de speler zelf iets kleins op de plek (de dozen naar binn... |
| reiskaart.js | 128 | Reisopties op de kaart (#97): de dunne laag tussen de wereld en de pure modules ovopties.js / ovkaart.js. |
| reiskeuze.js | 90 | The choice at a travel beat (#97): ride along, drive yourself or skip. |
| reispanel.js | 113 | The travel prompt (#97): the choice at a travel beat with the ways of getting to the next step. |
| reisrit.js | 442 | De reisscène bij meerijden (#97): een korte, overslaanbare rit in plaats van een leeg wachtscherm. |
| reisrit3d.js | 457 | De echte rit in de echte wereld (#882 taxi, #926 trein): de speler zit als passagier in een taxi of trein die door de wereld rijdt naar het doel dat op de ka... |
| reistijd.js | 69 | Travel time per story beat (#97). |
| reisview.js | 118 | Travel beat views (#97): pure text and state for the briefing line, the choice panel, the HUD line while travelling and the messages. |
| reklametaxi.js | 160 | De reclametaxi (#404): af en toe rijdt een van de bestaande taxi's met een dakbord, een lopende tekstband, een goedkoop chiptune-deuntje en een megafoon die ... |
| reklametaxi3d.js | 124 | De reclametaxi (#404), de wereldkant: de pure regels staan in reklametaxi.js. |
| remlicht.js | 30 | Remlichten die ook echt aangaan (#1315, reacties van het verkeer op de speler). |
| reparatieprijs.js | 21 | De prijs van een reparatie (S1, #1475): één regel voor de garage (garages.js) en de werkplaats van een tuner of fietsenmaker (shops.js workshopSections). |
| reportlink.js | 29 | Melden via GitHub (besluit eigenaar 29-11, ADR 0056): een fout of een idee meld je als issue in de GitHub-repo van het project. |
| reputation.js | 215 | Reputatie (#1135, besluit eigenaar 11-12, G38): één meter van 0 tot 100 met echte gevolgen. |
| reputationlive.js | 128 | De haken van de ene reputatie (reputation.js, #1135, G38) naar het spel: lezen en schrijven op de eigen opslag van deze speler, en de gevolgen in de wereld (... |
| residents.js | 311 | Vaste bewoners met een eigen dag (#1314, epic Levende stad): 72 mensen met een naam, een huis, een werkplek en een eigen ritme per dag van de week. |
| respawn.js | 915 | Genre-style respawn trips, played after the FLAUWGEVALLEN / OPGEPAKT shot, to the nearest real facility (facilities.js), in town and out in the Ommelanden: -... |
| reuzenrad.js | 227 | Hoogvlieger, het reuzenrad van kermisbaas Jan: loop naar de instap, druk E als er een gondel onderaan hangt (€2), en je zit twee rondes mee. |
| reuzenradrules.js | 104 | Hoogvlieger, het reuzenrad op de kermis: de regels (puur bestand, geen browser). |
| reuzenradstatus.js | 62 | De HUD-stand van het reuzenrad Hoogvlieger (#985): puur, geen DOM en geen THREE (scripts/reuzenradhud_test.mjs). |
| ridepath.js | 140 | Het pad van de taxirit (#882, playtest 0.64.0: "de taxi rijdt dwars door een gebouw heen"): de pure kant. |
| rideprops.js | 71 | The parked bikes and scooters of the street clutter are static props in a merged cell mesh; taking one swaps that prop for a real, rideable vehicle with the ... |
| ridespots.js | 103 | Where the six generic rides of sidejob_bijbaan.js happen in the real world (kwaliteitsronde 0.70, #1481): farmsteads as milk stops and bale yards, a school a... |
| ringbaan.js | 58 | De ringrace (#443): de poorten en de startgrid van de solo-race en de wedstrijd tegen elkaar, als pure regels (scripts/ringrace_test.mjs). |
| ringcheck.js | 603 | The ring race lap (ringroute.js) and the other grade-separated ring roads must be free of anything solid across the lanes. |
| ringrace.js | 407 | De ringrace (#443): één rondje over de ringweg van 17,5 km (ringroute.js), tegen vier tegenstanders. |
| ringroute.js | 147 | Generated by scripts/gen_ringroute.py from the ring of the old citymap.json (now stad.json) - do not edit. |
| ritcabine.js | 328 | De binnenkant van de rit (#882 taxi, #926 trein): de pure kant. |
| ritcabine3d.js | 145 | De binnenkant van de rit in beeld (#882, #926): de taxicabine van "Gele Gans" en het raamkader van de trein. |
| ritpad.js | 454 | De echte rit (#882 taxi, #926 trein): de pure kant. |
| ritwarm.js | 65 | De rit naar het verhaaldoel voorverwarmen (#1052, #1046, kwaliteitsronde 0.70 S9b). |
| rival.js | 197 | De concurrent van de snackwagen (epic #1095, #1102): Jelle Terpstra's snackimperium "Us Mem Snacks" (verzonnen; Jelle is een verhaalpersonage, vriendelijk-ve... |
| rng.js | 24 | Gedeelde hash- en ruishulpen. |
| roadaccess.js | 189 | How you travel and which roads are for you. |
| roadbudget.js | 64 | #804: de roadlus respecteerde de budgetdeadline alleen voor de eerste weg en bouwde daarna alle "goedkope" wegen in één frame door (hitchpieken van 0,9-1,7 s... |
| roadclosures.js | 77 | Dichtgezette wegen (#1049): wegstukken waar een auto niet langs kan (door een gebouw of door het water, een straat waar de gevel tegen de auto staat, een sto... |
| roadclosures3d.js | 75 | De afzettingen van dichtgezette wegen (roadclosures.js, #1049): een rood-witte slagboom op twee palen dwars over de rijbaan, met een vast botslichaam (geen o... |
| roadclosuresdata.js | 80 | De lijst van dichtgezette wegen (roadclosures.js). |
| roadgraph.js | 519 | The road graph of the whole province, for routing.js (the GPS) and police.js (units that follow the roads out of town). |
| roadindex.js | 155 | De gedeelde, incrementele hoekpunt-naar-wegen-index (CPU-profiel 21-11, docs/PERF-WEGINDEX-21-11.md). |
| roadprofile.js | 255 | The vertical design rules for roads (docs/PROVINCIE-PLAN.md 2.11) and the network they apply to, shared by the height solver (scripts/world/profile.mjs), the... |
| roadrage.js | 312 | Verkeersruzie (rules in roadragerules.js, issue #44): after a hard bump or long honking an ordinary driver may get out, shout, and swing at you with his fist... |
| roadragerules.js | 154 | Verkeersruzie (issue #44) en wapens oppakken (issue #52). |
| roadrules.js | 342 | The rules of a road (docs/WEGEN-REALISME.md): the one source of truth for the legal speed limit, the access in time (inrijverbod, voetgangersgebied with a lo... |
| roadshards.js | 62 | Glas en spijkers op de weg (#41): een auto die total loss gaat laat een strooiveld glasscherven achter; rijd je erdoorheen, dan kan een band lek gaan (v.flat... |
| roadsigns/catalog.js | 444 | De catalogus van de Nederlandse verkeerstekens (RVV 1990, bijlage 1) plus de bewegwijzering, de onderborden, de spoorwegtekens en de snelwegtekens die het sp... |
| roadsigns/draw.js | 217 | Tekent een bord uit de catalogus (catalog.js): het kader van de vorm, het pictogram en de eigen tekst van het bord (plaatsnaam, wegnummer, wegwijzerregels). |
| roadsigns/msi.js | 131 | De matrixsignaalgevers (MSI) boven de snelweg en de Ring (docs/SNELWEGBEBORDING.md): de portalen op de echte plekken (game/data/msi_groningen.json, uit de op... |
| roadsigns/msi3d.js | 180 | De matrixportalen in 3D (docs/SNELWEGBEBORDING.md): de portalen van roadsigns/msi.js op de echte plekken boven de rijbaan, met per strook een LED-beeld uit d... |
| roadsigns/placement.js | 321 | Waar welk verkeersbord staat, uit het wegennet en de kaartdata (docs/VERKEERSBORDEN.md). |
| roadsigns/signfont.js | 13 | Gegenereerd door node scripts/roadsigns_font.mjs uit game/fonts/BarlowCondensed-SemiBold.ttf (SIL OFL 1.1, game/fonts/LICENSE.md). |
| roadsigns/signs3d.js | 174 | De verkeersborden in 3D (docs/VERKEERSBORDEN.md): de borden van roadsigns/placement.js als instanced meshes. |
| roadsigns/wayfinding.js | 386 | De bewegwijzering (docs/BEWEGWIJZERING.md): welke plaatsen een wegwijzer noemt, met welke pijl en hoeveel km, gerouteerd over het echte wegennet van de provi... |
| roadstructures3d.js | 792 | Civil works under and beside the roads that are not at street level (see elevation.js): viaduct decks with piers and abutments, embankment slopes, retaining ... |
| roadsurface.js | 1864 | Street surfaces: procedural asphalt / klinkers / stoeptegels / gravel in the shared wet-ground shader, mitred ribbons carrying road-space coordinates, kerbs ... |
| roadview.js | 27 | Welke wegen tekenen: alleen die binnen de detailring (DRAW_DIST). |
| roeicoach.js | 67 | De coach op de fiets naast de roeiacht (#28): zodra een acht in de buurt vaart, fietst een coach over de weg langs de kant mee en kijkt waar de boot heen gaat. |
| romancepace.js | 80 | Het tempo van de romantiek tussen Tammo en Tessa (29-11): elk moment dat meer is dan vriendschap staat hier als data met de vroegste stap waarop het mag (`va... |
| rondvaartchase.js | 1258 | Missie 8, "Alles klopt, behalve de papieren": een heel rondje Diepenring met toeristen aan boord. |
| rondvaartlines.js | 193 | The guided tour, in sailing order, shared by the H13 mission and the relaxed tour (sidejob_rondvaarttour.js). |
| rondvaartstatus.js | 74 | De HUD-stand van de rondvaartgids (#985): puur, geen DOM en geen THREE (scripts/rondvaarthud_test.mjs). |
| roodgevolg.js | 34 | Door rood rijden heeft gevolgen, ook als er geen agent kijkt (#1624, F049): het kruisende verkeer remt, toetert en iemand roept je na. |
| roofwings.js | 263 | Pitched roofs on footprints that are not one rectangle (#1504, docs/GEBOUWEN-REALISME.md): an L, a T, a U or a house with a wing. |
| roomclock.js | 18 | The little room under the Martinitoren closes after ROOM_MAX_S seconds of real time, whatever the game's time scale (slow motion, a hitching frame rate) does. |
| rooms3d.js | 187 | Binnensets (bouwsteen G0b): het tekenen van de kroeg, de woonkamer en de garage uit roomspec.js. |
| roomspec.js | 175 | Binnensets (bouwsteen G0b): de pure kant van de drie nieuwe kamers waar een dialoog binnen speelt, naast kantoor, serverkamer, Loket en Oma's keuken (stagese... |
| routeribbon.js | 50 | De route-ribbon (scene3d.js): de gele chevronstrook die de volgende 80 m van de route op de weg legt. |
| routing.js | 1295 | - |
| runsummary.js | 85 | Run summary (QA, 13-12; dev runs only): one object per run with what went wrong, so a test run, a bot run or an evening of playing with ?dev ends with a shor... |
| ruralarea.js | 62 | De streek van het platteland voor het veld- en dierendecor (#1438): de acht streken van regioleven.js plus twee voor het landschap erbij (de Hondsrug in het ... |
| safehuisplek.js | 297 | Safehouses (#414): waar een huisje mag staan. |
| safehuizen.js | 722 | Safehouses (#414, fase 2): in elke veroverbare wijk en plaats staat een verzonnen woning (adres en makelaar in gebieden.js). |
| safety.js | 350 | Soft-lock safety nets: "Vastgelopen? Zet me vrij" (pause menu), "Missie stoppen", and watchdogs that clear overlays, flags and positions that would otherwise... |
| sailline.js | 119 | De vaarroutelijn: een doorlopende lijn op het wateroppervlak die de berekende vaarroute (vaarnet.js, via routing.js) volgt, zoals het routelint op land. |
| samenbeloning.js | 38 | Samen spelen: de beloningskaart na een gezamenlijke activiteit (ontwerp 24-11, hoofdstuk 5o). |
| samenkamerui.js | 89 | Samen spelen: de tabbladen Uitnodigen en Sessie van de kamer (ontwerp 24-11, hoofdstuk 5i). |
| samenoverzicht.js | 89 | Samen spelen: "wie speelt wat" (docs/COOP-LOBBY-FLOW.md, basis voor de sessiebord-issues #1638 en #1690). |
| samenpanel.js | 215 | Samen spelen (#95): het onderdeel "Samen" in het pauzemenu (alleen met ?coop). |
| samenplan.js | 30 | Samen spelen (#684): de positieve kant. |
| samenposten.js | 116 | Samen spelen (#983, #429, #439): posten die tegelijk bezet moeten worden. |
| samensignaal.js | 35 | Samen spelen: de verbinding van een speler in gewone woorden (Goed, Matig, Slecht, Weg), zonder milliseconden in de hoofdweergave. |
| samenspelers.js | 154 | Samen spelen: the tabs Spelers, Uitnodigen and Sessie, picture first (ADR 0096). |
| savebewaard.js | 74 | Een bewaarde stand (savestore.js: automatisch, eigen of snel) terugzetten in de plek van zijn spel (saveslots.js), zodat het gewone laadpad (loadSlot, de boo... |
| savecheck.js | 33 | De wijzigingsdetector van de autosave (#1587): in plaats van elke 2 s alle bewaarsecties in één keer te serialiseren, krijgt elke controletik één sectie (rou... |
| savediag.js | 42 | Opslagregels voor het foutrapport (22-11): hoeveel plekken er bezet zijn en in welke staat, hoeveel ruimte de spelopslag inneemt en waarom opslaan eventueel ... |
| saveexport.js | 41 | Spel exporteren buiten de desktop-app (#1610, audit2-platforms 10): een Android-WebView negeert <a download> en kent geen deelblad (navigator.share), dus het... |
| savegame.js | 1238 | - |
| savehook.js | 24 | Leaf: "save the game now" for modules that only trigger a save (home, shopui, pigeonmode, stationtravel, garages, respawn). |
| savemigrate.js | 243 | Save versions and their migrations, in one place. |
| saveplek.js | 30 | #985: waar je was op het moment van opslaan, voor de savekaart ("Ebbingekwartier", "Warffum"). |
| savescope.js | 167 | Voortgang per save (22-11): wat bij een speler hoort maar tot nu toe één gedeelde apparaat-sleutel had (prestaties, verkende kaart, gebieden, garage, loopban... |
| savescopeactivate.js | 46 | Boot: eerst de slot-opslag (IndexedDB) gereed maken, daarna gaan de werksleutels van de voortgang naar de save die opent (savescope.js). |
| saveslots.js | 819 | Save slots (#208): several savegames, each with a name, a date and a play time. |
| saveslotsui.js | 875 | The Opgeslagen spellen screen (#208, #34, #92): a calm grid of equal cards, each with a small screenshot, the name, the act, play time and when it was played. |
| savestore.js | 200 | Bewaarde standen per spel (besluit eigenaar 11-12): naast de lopende save van een spel (saveslots.js, localStorage) houdt het spel - de laatste drie automati... |
| savestoreidb.js | 398 | IndexedDB storage: - Per-game saves (savestore.js): database KEYS.saveStore, version 1 ('meta', 'tekst'). |
| saveveilig.js | 50 | Een veld van de save lezen zonder dat één struikelende module de hele save blokkeert (22-11). |
| scenariolevels.js | 37 | Gemeten door scripts/audio_scenario_levels.mjs --write (EBU R128 integrated LUFS en true peak in dBTP). |
| scenariomusic.js | 210 | Which scenario track should play instead of G-Music: 'race' during a car race, 'chase' during a police chase, 'kart' / 'padel' / 'golf' / 'klimtoren' while T... |
| scene/blobschaduw.js | 94 | #497: de blobschaduw-pool uit scene3d.js, met de scène als host-naad. |
| scene/camraycast.js | 59 | De camera-raycast op de chunks van scene3d.js (#497), eruit gehaald om scene3d.js onder de regelgrens te houden. |
| scene/raychunks.js | 58 | #497: de raycast-chunks van de camera-occlusie uit scene3d.js. |
| scene/shoreitems.js | 25 | De oeveritems van een waterpolygoon voor de shoreBatcher (staticbatch3d.js): per polygoon de meshes van zijn oever, als batchbare items. |
| scene/waterbatch.js | 144 | Waterbatch: the surface meshes of the water polygons merged per cell (v072-perf-f1, #1460). |
| scene3d.js | 4499 | - |
| scene3d/airline3d.js | 255 | De luchtlijn: in een vliegtuig, helikopter of als duif loopt de route als een RECHTE lijn door de lucht van de neus naar het doel (airguide.js heeft de reken... |
| scene3d/boatbuoy3d.js | 80 | Dobbering van de boten: de romp volgt dezelfde golf als de watershader tekent. |
| scene3d/census3d.js | 48 | Scene-telling per soort (v077, #1460): hoeveel knopen, meshes en matrixwandeling kost wat bovenin de scène? Geen GPU, geen tijdmeting, alleen tellen. |
| scene3d/cull3d.js | 462 | Buiten beeld, buiten het werk: voertuigen, mensen, dieren en vaste groepen die buiten het zicht (plus het bereik van hun schaduw) vallen, slaan het beeld over. |
| scene3d/kissheart3d.js | 97 | Het kushartje: een camerawijzende sprite uit een canvas. |
| scene3d/occlusion3d.js | 127 | The game side of occlusion culling (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 2). |
| scene3d/pedfade3d.js | 48 | Voetgangers verdwijnen en verschijnen met een schermdeur-dither: per materiaal een kloon met een uFade-uniform in 16 stappen, die hetzelfde programma delen. |
| scene3d/prewarm3d.js | 483 | Licht-variant-warmup: elk lit materiaal heeft twee programmavarianten (met en zonder het nachtlichtrig); hier staan de stand-ins en de scan die ze vooraf com... |
| scene3d/routeribbon3d.js | 324 | Route-ribbon en wegwijzer-beacon: het chevronlint op de weg voor de actieve route en het paaltje van het eigen waypoint. |
| scene3d/sailline3d.js | 129 | De vaarroutelijn in de wereld: één mesh op het wateroppervlak (zeefdruk: donkere rand, routekleur, crème chevrons in vaarrichting). |
| scene3d/shapegeo3d.js | 84 | Vlakgeometrie uit een polygoon (water, groen): earcut met een rasterterugval voor zelfdoorsnijdende contouren. |
| scene3d/speechbubbles3d.js | 98 | De spraakbellen boven voorbijgangers en vaste sprekers (DOM-billboards), uit scene3d.js gehaald (#497: scene3d.js blijft onder 4500 regels; kwaliteitsronde 0... |
| scene3d/statichold3d.js | 180 | Vaste groepen buiten de matrixwandeling (v077, #1460, opdracht B1 punt 2): three.js loopt elk frame door elke knoop van de scène (updateMatrixWorld: ~9500 kn... |
| scene3d/turnarrows3d.js | 98 | Routepijlen bij afslagen in de wereld (G41, besluit eigenaar 11-12): een klein low-poly pijlbord dat bij de volgende afslag van je route zweeft, in de routek... |
| scene3d/variantcatalog3d.js | 74 | Vaste lijst met programmavarianten die de eerste minuut van een spel nodig heeft maar die de scan van prewarm3d.js niet vindt omdat er bij het laden nog geen... |
| scenerest.js | 60 | De waakhond van safety.js (#435): welk teken van een filmpje of scène hangt er nog, terwijl er geen scène meer loopt? Puur (geen DOM, geen world), zodat scri... |
| scenevehicle.js | 64 | Het voertuig na een scène (eigenaar 29-11: "bij Bommen Berend komen we in de auto aan, maar staan daarna in de auto van Bommen Berend, niet in de auto waar w... |
| schaapontvoering.js | 110 | Schaapontvoering (#333): af en toe, diep in de nacht op het platteland, daalt een schotel neer boven een grazend schaap, richt een straal op het dier en trek... |
| schaapontvoeringrt.js | 110 | Schaapontvoering (#333), de kant van de wereld: kiest in de nacht een grazend wildlife-schaap op het land, laat schaapontvoering.js de schotel, de straal en ... |
| schadevrij.js | 44 | Schadevrije kilometers (#1628, B11): wie een voertuig lang zonder deuk bestuurt, krijgt een knipoog van de verzekering. |
| scheduledline.js | 64 | A fixed line service for a wagenpark (#1375): a line with stops and a timetable that repeats, run by the crew in turns. |
| schuiflogica.js | 11 | P28: schuiven die het menu zelf verschalen (Grootte interface) passen pas toe bij het loslaten. |
| scopeaim.js | 16 | The jachtgeweer's scope: scene3d.js puts the camera here and combat.js fires from here, along the same heading and level, so the shot lands exactly under the... |
| scrollbehoud.js | 33 | De scrollstand blijft staan als een paneel opnieuw wordt getekend (29-11, melding eigenaar: boerderijoverzicht scrolt niet normaal). |
| searchlight.js | 65 | The coast guard boat with its searchlight (M11, kwelder bij Noordpolderzijl): a small boat on the fairway and a pale beam that sweeps over the marsh. |
| searchlightlogic.js | 41 | The searchlight of the coast guard boat in M11 (docs/verhaal/nieuw 02-akte2, "sluipen langs de kustwacht"): where the beam points, who stands in it and how f... |
| seatiles.js | 75 | The open sea as water rows (#233). |
| seating3d.js | 656 | het zadel ligt zo ver onder het heupgewricht van het eigen model (fietsstoel: seat.y + HIP_Y is de heup, het zadel 0,84 bij 1,02) |
| seawater.js | 44 | The open sea as water for boats (#233). |
| seededrandom.js | 14 | Seeded random (mulberry32): één klein bestand, zodat devflags.js het kan laden zonder de hele spelbot-logica (botlogic.js, 82 kB) voor elke speler binnen te ... |
| seinpalen3d.js | 95 | Seinpalen en stopmarkers langs het spoor (#1695). |
| semitrailer.js | 101 | Vrachtwagen met oplegger: pure logica (geen THREE, geen DOM). |
| serverbrowser.js | 202 | Samen spelen: de Serverbrowser (docs/COOP-LOBBY-FLOW.md). |
| serverbrowserbron.js | 107 | De bron van de Serverbrowser: luistert op de openbare lijst-onderwerpen (dezelfde brokers als de lobby, alleen LEZEN, constitution 4) en geeft elke REFRESH_M... |
| serverbrowserui.js | 184 | Samen spelen: het scherm Serverbrowser (docs/COOP-LOBBY-FLOW.md, regels in serverbrowser.js). |
| sessiekeuze.js | 73 | Samen spelen (#528, ADR 0022): de keuze die het bootpad maakt voordat de wereld begint — meedoen met een bestaande sessie, zelf hosten, of besloten blijven. |
| sessionboard.js | 89 | Samen spelen (#1565, #1638, #1690): the session board per activity. |
| sessionboot.js | 357 | Samen spelen (#528, ADR 0022): the boot path that closes the gap between the world starting and a session existing. |
| setlights.js | 77 | Lights of a built set (Tessa's kitchen, the loket, the office, a room) borrow a lamp of the night rig instead of being extra lights in the scene. |
| settings.js | 604 | Player settings, persisted per browser. |
| settingsrules.js | 170 | Settings rules, the pure part (verfijnronde 22-11, toegankelijkheid en instellingen): which setting belongs to which tab of Instellingen (for "Dit tabblad he... |
| settingsui.js | 183 | The look of Systeem > Instellingen (ADR 0096): at most seven groups with a sign, one sign per row, a slider shown as blocks and a short list as a segment. |
| sfx/aircraft.js | 205 | Helikopter en vliegtuig met echte opnames (CC0, game/audio/sfx; zie docs/AUDIO-VOERTUIGEN.md): naadloze lussen waarvan niveau en afspeelsnelheid de toestand ... |
| sfx/aircraftmap.js | 106 | Hoe een helikopter, een vliegtuig en een boot hun opnames sturen (sfx/aircraft.js): zuivere getallen, geen Web Audio, zodat scripts/aircraft_sfx_test.mjs de ... |
| sfx/ambience.js | 820 | Place-aware ambience: looping beds crossfaded by where/when the listener is, scheduled ambient events (birds, gulls, clinks, thunder), the Martinitoren caril... |
| sfx/arenabank.js | 153 | De geluiden van het stadion (wens eigenaar 29-11: "ik mis de SFX in het stadion"): fluitjes van de scheidsrechter (kort, lang, drie keer, overtreding), de ba... |
| sfx/arenasound.js | 123 | De regels van het stadiongeluid (wens eigenaar 29-11): welke wedstrijdgebeurtenis welke klanken krijgt, hoeveel stemmen er tegelijk mogen klinken, hoe luid h... |
| sfx/audiocredits.js | 2393 | Gegenereerd door scripts/audio/licenties_bouw.mjs uit game/audio/sfx/manifest.json: niet met de hand aanpassen. |
| sfx/binnenklank.js | 88 | De kamertoon van een pand (epic Interieurs, #1164): wat je binnen hoort per soort pand, als data. |
| sfx/cutmix.js | 167 | De muziekmix van cutscenes (aaa30, eigenaar 28-11: "als er spraak is leidt muziek soms enorm af"): één pure plek met de regels, zonder Web Audio en zonder DO... |
| sfx/cutmusic.js | 53 | De muziek onder een cutscene, runtime (aaa30): de regels staan in sfx/cutmix.js (puur). |
| sfx/cutmuziek.js | 12 | Per scène de stand van de muziek (muziek: 'vol' / 'laag' / 'uit'), voor de regie (aaa30). |
| sfx/cutstil.js | 28 | Voertuiggeluid tijdens een cutscene (eigenaar 29-11: "soms blijft het motorgeluid tijdens een cutscene spelen"). |
| sfx/dsp.js | 885 | Procedural sample bank: every buffer is synthesized in plain JS (noise, oscillators, RBJ biquads, envelopes) the first time it is needed, then cached per Aud... |
| sfx/dspworker.js | 13 | The sound renderer's worker (sfx/dsp.js createBank, on workers/pool.js): { id, kind: 'render', data: { name, rate } } in, { id, result: { name, sr, chs }, ms... |
| sfx/engineworklet.js | 415 | Engine + road-noise synthesis for audio.js. |
| sfx/foley.js | 753 | Footsteps, close-combat/weapon handling, vehicle detail sounds and police radio. |
| sfx/fxbank.js | 506 | Extra synthesized one-shots (issue #173), registered in the sample bank of dsp.js: a real carbid boom, a bigger explosion, shop bell, bridge, rail and ship s... |
| sfx/haken.js | 56 | SFX ronde 4 (#988): de kleine haken van de missie-polish. |
| sfx/lagenplan.js | 94 | Het laagplan van de omgeving (#988, audit 21-11): per omgeving welke lagen er horen te klinken, de nieuwe lagen (haven, spoor, verkeer overdag), de occlusie ... |
| sfx/linkups.js | 262 | Linkups (issue #173): which game events trigger which effect of fxbank.js, for the events that carry no audio event of their own. |
| sfx/menunav.js | 147 | Menu navigation sounds as rules (#413): which key, click or focus in which menu makes which sound, and when it stays silent (no double sound from one gesture). |
| sfx/minigamefoley.js | 92 | Minigame-foley (#460): de drie minigames die wel een stem hadden maar geen eigen geluid — discgolf (discgolf.js), het skatepark (skatepark.js) en de klimtore... |
| sfx/missiebank.js | 177 | De missie-stings (docs/missies/BOUWSTENEN.md, "Missie-stings"): start, stap, bijna mislukt, mislukt, geslaagd (klein en groot), medaille (brons, zilver, goud... |
| sfx/mixplan.js | 115 | The mixer plan (issue #173): one place for the level per sound category, how far a sound carries, what distance does to it and how speech ducks it. |
| sfx/omgevingsgeluid.js | 99 | Ambient sound that follows the real world (Echte data, omgevingsgeluid): the real Lden noise maps (road, rail, industry, air) are baked into game/data/geluid... |
| sfx/radiotune.js | 88 | The short tuning sound between two channels (kwaliteitsronde 0.70, F3q): instead of a hard cut, a 0,2 s sweep of band-filtered noise with a faint whistle, li... |
| sfx/remgeluid.js | 48 | Remgeluid dat de rem volgt (#1528): een remtik van 0,2 s geeft een geluid van kort daarna uit, geen clip die helemaal uitspeelt. |
| sfx/samples.js | 299 | De sample-laag (#460): de CC0-opnames van Freesound in game/audio/sfx (manifest.json beschrijft ze) naast de synth. |
| sfx/sampletrim.js | 121 | GEGENEREERD door scripts/sfx_samples_trim.mjs --write: de trim (dB) per opname om de alledaagse geluiden gelijk te trekken. |
| sfx/sfxfeel.js | 83 | Sound feel (22-11): small rules that make the mix follow the place, the hour and a conversation. |
| sfx/sfxlist.js | 94 | Every effect ?sfxtest (sfxtest.js) can play, grouped. |
| sfx/sfxmap.js | 216 | The central sound map (SFX round 5, 21-11): one table from a game EVENT KEY to its clips, level, bus, variant policy and Samen spelen policy. |
| sfx/sfxtest.js | 45 | ?sfxtest (loaded by main.js only then): a panel of every sound effect with a play button and a distance slider. |
| sfx/sky.js | 195 | Sky props audio (see skyprops.js): the trauma helicopter's rotor, the player's own helicopters (heliflight.js) and the hot-air balloon burners. |
| sfx/stemlimiet.js | 74 | Stemlimiet per categorie en declick van losse klanken (#1021, glitchonderzoek 21-11). |
| sfx/steps.js | 122 | The player's footstep rhythm and the step-sample names, kept free of Web Audio so node scripts/footstep_test.mjs can check them. |
| sfx/stingen.js | 138 | De missie-stings als API (docs/missies/BOUWSTENEN.md, "Missie-stings"): `stingen.speel('start')` en de andere namen hieronder. |
| sfx/streekklank.js | 43 | Welke omgevingslaag hoort bij welke streek (SFX-GAPS, groep d). |
| sfx/ui.js | 318 | Menu/phone/map interface sounds, pickup chimes, mission/wanted stingers. |
| sfx/uibank.js | 156 | De UI-geluidstaal (SFX-GAPS, groep a en b): tabwissel, weigeren, toast, kaart open en dicht, ontdekking, uitkijkpunt, verzameld, loopbaantrap, uitgave en waa... |
| sfx/uitaal.js | 95 | De regels van de UI-geluidstaal (SFX-GAPS, groep a en b): welk geluid hoort bij welke melding, hoe vaak een geluid mag klinken en welke variant het wordt. |
| sfx/volume.js | 73 | The output levels of the mix, in one place: the saved volume settings turned into the gains that audio.js (world, music, voices) and theme.js (the theme song... |
| sfx/weermap.js | 70 | Weer en zomerambiance met opnames (#988, ADR 0039): de sturing van de lussen regen_*, wind_gras, zomer_* en de donderslagen donder_*. |
| sfx/wijkklank.js | 77 | Het geluid van een stadswijk (S10, #1483): elke wijk van de stad heeft een karakter en elk karakter een eigen dagritme van lagen. |
| sfx/worldbank.js | 182 | Wereld-foley die ontbrak (SFX-GAPS, groep c): hengelen (uitwerpen, beet, vangst, ontsnapt), uit het water klimmen en een hapje bij de horeca, plus de omgevin... |
| shaderview.js | 22 | Zorgt dat een gepatcht materiaal in zijn fragmentshader de afstand tot de camera (vViewPosition) kan lezen. |
| shadowlevel.js | 29 | A blob shadow that is a child of a tilting mesh (the heli: pitch and roll on the whole mesh, order YZX) lies flat and straight under it (#391). |
| shadowsnap.js | 45 | Pure maths for the sun's shadow frustum (scene3d.js updateSunAndSky). |
| shiftlength.js | 43 | How long a side-job shift lasts (owner decision 11-12, G42, #1460): a shift is 3 to 6 minutes, stopping is always allowed and you keep what you earned (the p... |
| shopbind.js | 174 | Echte winkels en horeca in de hele provincie (issue #175): de pure koppelingslogica. |
| shopbon.js | 53 | De bon van de winkel (designsysteem, #980): wat een keuze kost vóór je kiest. |
| shopdata.js | 110 | The shop types (chains, colours, map layer) and every ownable vehicle with its price and model: data only, split off shops.js so storyshop.js and the others ... |
| shopentry.js | 65 | Waar en wanneer een winkel te gebruiken is: de marker buiten, de deur van een inloopwinkel en de toonbank binnen (#1150), en de terugval voor de winkel van h... |
| shopicon.js | 6 | Leaf: the shop icon (a data URL). |
| shopicons.js | 61 | Low-poly shop icons (issue #170), drawn in code: flat polygons on a 24x24 grid, one colour (currentColor) with lighter and darker facets. |
| shopids.js | 49 | Stabiele winkel-ids (#1184): tot nu telt shops.js nameBranches de winkels per type op in de volgorde van plaatsing (`type-0`, `type-1`, ...). |
| shoplist.js | 235 | Pure list model of the shop screen (issue #170), no DOM and no world: which icon an item gets, its status chip ("kan ik kopen" / "heb ik al" / "te duur" ...)... |
| shopmodels3d.js | 266 | Small procedural shop products for the shop preview (shopui.js via vehiclepreview.js): snacks, drinks, papers, lottery tickets, the stamp card, EIKEA vests a... |
| shops.js | 2927 | - |
| shopsign.js | 62 | Het uithangbord van een winkel (issue #156), de pure kant: waar het bord op de gevel komt, welke tekst en welke kleuren. |
| shopsigncanvas.js | 30 | The canvas of a shop sign (shopsigns3d.js hangs it on the facade; the QA pages draw it alone). |
| shopsigns3d.js | 84 | De naam van de winkel op de gevel (issue #156, 3D-kant): voor panden binnen bereik met een echte winkel erin (b.shopFront.name, gezet door models3d_buildings... |
| shopspots.js | 129 | Welke winkel waar staat (issue #156): de gevel en het ruit-interieur van een pand volgen het echte winkeltype van de plek erin, niet een willekeurige rang. |
| shopui.js | 872 | - |
| shotlight.js | 174 | Licht per shot (#1323): het licht van een cutscene is data in de scènedefinitie, net als de camera. |
| showroomplan.js | 117 | De regels achter de showroom van de pimp-werkplaats (epic Autotuning, #1155, ronde 3): camerastanden, de sfeer per werkplaats, het gedrag van de draaitafel e... |
| sidearc_coast.js | 172 | Side-story arc of the Waddenkust and the Lauwersmeer (#1381): "Het Juttersboek", six small stories of two to four minutes around Aukje Dijkema, an invented b... |
| sidearc_plains.js | 172 | Side-story arc of the Hogeland and the Veenkoloniën (#1382): "De Rollende Toonbank", six small stories of two to four minutes along the weekly round of Reind... |
| sidearckit.js | 28 | Shared helpers for the side-story arcs per area (#1381, #1382; sidearc_coast.js and sidearc_plains.js, collected in sidearcs.js). |
| sidearcs.js | 63 | The side-story arcs per area (#1381 Waddenkust and Lauwersmeer, #1382 Hogeland and Veenkoloniën; #1357): each arc is a row of five to eight small side storie... |
| sidejob_bezorger.js | 349 | Bijbaantje: maaltijdbezorger voor "Hap & Rap" op een e-fatbike. |
| sidejob_bieten.js | 275 | Bijbaantje: Bietenoogst (#393) voor "Akkerbouw Zonnehoek". |
| sidejob_bijbaan.js | 186 | Bijbaantjes uit bijbaanregels.js (#192) op het sidejob-contract van sidejobs.js. |
| sidejob_binnenvaart.js | 170 | Binnenvaartschip De Drie Zusters (#1376, W3): de wereldkant van binnenvaartrules.js. |
| sidejob_boa.js | 225 | Zijmissie: BOA voor een dag. |
| sidejob_boerderij.js | 402 | Eigen boerderij (#415) op het sidejob-contract van sidejobs.js: je werkt op je eigen perceel bij Hoogkerk, taak na taak (ploegen, zaaien, bemesten, oogsten, ... |
| sidejob_bus.js | 417 | Bijbaantje: stadsbus lijn 3. |
| sidejob_cabaret.js | 205 | Zijmissie: cabaret in de Stadsschouwburg. |
| sidejob_farmchores.js | 519 | Bijbanen op het land (besluit eigenaar 11-12, punt 5): hooien, melken en fruit plukken op het sidejob-contract van sidejobs.js. |
| sidejob_fietsdepot.js | 282 | Bijbaantje: fietsenhandhaving bij het Hoofdstation. |
| sidejob_fryer.js | 231 | Bijbaan: achter het luik van de snackwagen (owner decision 11-12, G42, #1460). |
| sidejob_keuze.js | 202 | Zijmissies "Het Loket", "StudieStaat-balie" en "Borrel bij Vigilantia" (refs #26): walk to the named building, answer three multiple-choice questions at the ... |
| sidejob_krantenwijk.js | 491 | Bijbaantje: Krantenwijk (#405). |
| sidejob_lijn.js | 205 | Bijbaantje: lijndienst op een echte buslijn uit de data (busroutes.js), met verzonnen lijnnaam en haltenamen. |
| sidejob_nightdelivery.js | 30 | Nachtbezorging (owner decision 11-12, G42, #1460): the night shift of Hap & Rap. |
| sidejob_pack.js | 482 | Het bijbanenpakket van 22-11 op het sidejob-contract van sidejobs.js: vismarktkoerier (fiets), studentenfeest, boerenmarktkraam en toeristengids (te voet, me... |
| sidejob_paneel.js | 218 | Bijbaantjes uit bijbaanregels.js (#192) die geen gewone rit zijn: de strandpost (quad, Spatie = fluit), de kermisdraai en de brugdienst (staan op een plek en... |
| sidejob_rechtbank.js | 224 | Zijmissie: dossier naar de rechtbank. |
| sidejob_rideworld.js | 367 | The six generic rides of sidejob_bijbaan.js in the world (kwaliteitsronde 0.70, #1481). |
| sidejob_rondvaart.js | 253 | Bijbaantje: rondvaartgids op het Diepenring-water. |
| sidejob_rondvaarttour.js | 126 | Uitje: ontspannen rondvaart. |
| sidejob_snackbar.js | 222 | Bijbaan: Overlast bij de snackbar (#400). |
| sidejob_stad.js | 339 | Zijmissies uit stadmissies.js (#26) op het sidejob-contract van sidejobs.js. |
| sidejob_taxi.js | 404 | Bijbaantje: Grunn Taxi. |
| sidejob_tjalke.js | 165 | Zijmissie "De rit naar Tjalke" (#411): één keer, van een café in de stad over de A7 naar het westen, met een paar biertjes op (world.drunk, drunk.js: een lic... |
| sidejob_veer.js | 111 | Bijbaantje veerdienst (#192): de overtocht uit bijbaanregels.js op het Diepenring-water. |
| sidejob_verhuizing.js | 438 | Bijbaantje: studentenverhuizing tijdens de KEI-week. |
| sidejob_vracht.js | 517 | Bijbaantje: vrachtwagenchauffeur voor "Hunze Vrachtvervoer". |
| sidejob_zeeschip.js | 139 | Zeeschip bij Lauwersoog en de Eemshaven (#438): de wereldkant van zeeschipvaart.js. |
| sidejobbeats.js | 225 | AAA bijbanen, tweede ronde: een herkenbaar begin en eind (ritueel), een klant met een eigen praatje, en een reeks die je ziet groeien. |
| sidejobfarm_rules.js | 338 | Bijbanen op het land (besluit eigenaar 11-12, punt 5): hooien, melken en fruit plukken als korte klussen op het platteland. |
| sidejobfeel.js | 73 | Game feel of the side jobs (22-11): the short feedback loop around a paid round. |
| sidejobgate.js | 26 | The unlock gate for side jobs in the world (#1131, WP8 of the story epic). |
| sidejobkit.js | 417 | Shared helpers for the bijbaantjes (sidejobs.js and the sidejob_*.js jobs): placing things on streets and at doors, handing the player a job vehicle, custome... |
| sidejobpack_rules.js | 428 | Het bijbanenpakket van 22-11: vier korte, zoete bijbaantjes in Grunn die bij Tammo en Tessa passen. |
| sidejobprofiel.js | 86 | Eén profiel per bijbaan (#631/#667/#668): bij welk vak hij hoort, welke sfeer daarbij hoort, of het een **dienst** of een **kantoorklus** is, en hoe het nive... |
| sidejobprops3d.js | 136 | The props of the six generic rides (sidejob_bijbaan.js, kwaliteitsronde 0.70 #1481), from the shared prop register (propregister.js, propmodels3d.js): the ba... |
| sidejobs.js | 1491 | Bijbaantjes: repeatable side jobs next to the story missions. |
| sidejobvoice.js | 105 | Voiced bijbaantje lines. |
| sidejobwereld.js | 79 | De wereld waarin een bijbaan draait, voor de host én voor een gast (Samen spelen, #492). |
| sightingnotice.js | 185 | The one discovery notice (#1415, 28-11). |
| sightline.js | 104 | Zichtlijn van een filmcamera (epic #1539, #1514): één bron voor "staat er iets tussen camera en gezicht?" en "staat dit punt in beeld?". |
| signalcheck.js | 29 | Signals count in the street (golf4-g1, audit voertuigen B8). |
| signalement.js | 70 | Signalement (#43, steps 4 and 5): what the police are told about you. |
| sikkomfeed.js | 81 | - |
| sim/animals.js | 105 | Sim-kern (#1460, v077-b): dieren op typed arrays: schrikken (fleeFrom uit dierenplan.js), vluchten en dwalen rond een thuispunt. |
| sim/collide.js | 179 | Sim-kern (#1460, v077-b): botsingsqueries op platte typed arrays. |
| sim/follow.js | 151 | Sim-kern (#1460, v077-b): volgafstand van het verkeer (de kern van followSpeedLimit in vehicle/traffic.js) als stap over alle auto's op typed arrays. |
| sim/graph.js | 81 | Sim-kern (#1460, v077-b): A* op een CSR-graaf met typed arrays. |
| sim/grid.js | 68 | Sim-kern (#1460, v077-b): ruimtelijke hash als dicht raster op typed arrays (counting sort), per stap of per frame opnieuw gebouwd. |
| sim/heap.js | 48 | Sim-kern (#1460, v077-b): binaire min-heap op typed arrays (prioriteit f, waarde n). |
| sim/height.js | 117 | Sim-kern (#1460, v077-b): de terreinhoogte (terrainraster.js sampleRaster/TerrainField.at) als dichte typed arrays, voor bulkvragen (honderden auto's, voetga... |
| sim/kernel.js | 57 | Sim-kern (#1460, v077-b, voorbereiding op de Rust/WASM-kern van v077-a): de enige ingang. |
| sim/meshwrite.js | 35 | Sim-kern (#1460, v077-b): de dunne laag van sim naar mesh. |
| sim/transfer.js | 36 | Sim-kern (#1460, v077-b): berichtenlaag voor een worker (of later WASM-module): invoer in, uitvoer uit, als losse typed arrays die als transferables kunnen r... |
| sim/walkers.js | 105 | Sim-kern (#1460, v077-b): voetgangersbeweging op typed arrays. |
| sim/worker.js | 15 | Sim-kern (#1460, v077-b): module-worker rond de sim-kern. |
| sim/workerhost.js | 23 | Sim-kern (#1460, v077-b): de hoofdthreadkant van sim/worker.js. |
| simambient.js | 87 | Voetgangers (en later auto's) op het worker-contract (issue #58, #18): zuivere keuzes voor wie als ambient agent naar de simworker mag. |
| simbridge.js | 168 | Koppeling tussen de echte voetgangers en de simulatieworker (issue #58). |
| simcadence.js | 89 | Fixed-step clock and per-system cadence for the slow game systems (#1760, ADR 0095, docs/SIM-CADANS-21-12.md). |
| simcontract.js | 62 | Message contract between the main thread and the simulation worker (simhost.js <-> simworker.js, issue #58). |
| simdienst.js | 252 | Simulatordienst (#444): één laag voor de dienst van trein, bus, vliegtuig en schip. |
| simhandover.js | 32 | Who simulates an ambient agent: the worker (far from the player, cheap) or the main thread (near the player, full AI with police, crime, collisions). |
| simhost.js | 90 | Main-thread side of the simulation worker (issue #58), driven by simbridge.js (on by default, ?zonderworker turns it off). |
| simhud.js | 122 | De gedeelde HUD-strook van de light sims (#985, #980): hengelen, krantenwijk en wat er na komt. |
| simicons.js | 16 | De pictogrammen van de light sims (#985): 24x24 lijnpaden, één bron voor de strook (simhud.js) en de modellen per sim. |
| simicoon.js | 17 | De pictogrammen voor de cijfers van de light-sim-strook (#985, #980): één bron voor de icoonpaden (24x24, lijn, currentColor) die de modellen per sim (kartst... |
| simkern.js | 106 | Fixed-step core for NPC movement (pedestrians, animals) with render interpolation (#1760, ADR 0095, docs/SIM-CADANS-21-12.md). |
| simkernel.js | 132 | The pure simulation core behind the worker (issue #58). |
| simkernelbridge.js | 203 | Sim-kern (#1460, v077-b): de brug tussen de wereld (objecten per entiteit) en de sim-kern (game/js/sim/*, typed arrays). |
| simkolom3d.js | 23 | De lichtkolom van de light sims in de wereld (#985): een zachte gele kolom boven het volgende doel (een brievenbus, een zaak, een deur), zodat je het van een... |
| simlagen.js | 209 | Simulatielagen voor verkeer en voetgangers (issue #18): per streek en afstand tot de speler hoeveel er echt gesimuleerd wordt. |
| simload.js | 54 | Load-adaptive simulation: while adaptive quality reports CPU-bound frames (gfxprofile.js cpuLevel 1-2) the city thins out: fewer spawned cars, cyclists and w... |
| simworker.js | 14 | The simulation worker (simhost.js): one kernel, one message in, at most one message out. |
| simworld.js | 45 | Static world data for the simulation worker (#58, step 2): drivable roads as flat Float32Arrays, sent once with the init message. |
| sitactions.js | 88 | Zitten (#1400): wat E, de toetstip en de tik doen. |
| sitplay.js | 52 | Zitten op stoelen, banken en bankjes (#1400): de koppeling met het spel. |
| sitspots.js | 313 | Zitten op stoelen, banken en bankjes (#1400). |
| skatebikehud.js | 82 | De HUD-stand van de fietsronde in het skatepark (#537, kwaliteitsronde 0.70 G42): puur, geen DOM en geen THREE (scripts/skatefiets_test.mjs). |
| skatefiets.js | 90 | Fiets- en step-ronde in het skatepark (#537): de speler blijft op zijn eigen fiets of step en rijdt een minuut door het park; wheelies, sprongetjes en stoppi... |
| skatefietsrules.js | 47 | Fiets- en step-ronde in het skatepark (#537): pure regels, geen DOM of THREE. |
| skatepark.js | 616 | - |
| skatestatus.js | 63 | De HUD-stand van het skatepark (#985): puur, geen DOM en geen THREE (scripts/skatehud_test.mjs). |
| skatetricks.js | 356 | Skatepark: a skateboard, a few ramps and rails, and trick scoring with combos. |
| skeletonhold.js | 34 | Vastgehouden pose van een modulaire mens (verre voetgangers lopen op een lagere kloksnelheid, scene3d.js pedTier): geen huidupdate en geen botten in de matri... |
| skiphold.js | 16 | Een scène overslaan door vast te houden (#1551): een korte druk doet niets, na SKIP_HOLD_MS vasthouden telt het. |
| skirules.js | 177 | Waterskibaan Grunopark: the rules of the water-skiing minigame (pure, no DOM, no THREE; node-tested in scripts/minigames2_test.mjs). |
| sky3d.js | 254 | Gradient sky dome + a matching PMREM environment for PBR materials. |
| skyprops.js | 445 | Decorative sky traffic, no gameplay effect and no collision: - world.skyHeli: a trauma helicopter that now and then flies in from outside the city, lands on ... |
| skyprops3d.js | 537 | 3D side of skyprops.js: the UMCG rooftop helipad, the trauma helicopter and hot-air balloons. |
| slotstore.js | 709 | Dynamic IndexedDB slot storage, non-destructive one-time localStorage migration, multi-window conflict protection, unavailable-DB guard, and beforeunload saf... |
| sluizen.js | 305 | Sluizen als mechaniek (#236, #184): elke schutsluis van de provincie (game/sluizen.json, scripts/world/sluizen.mjs) heeft twee deuren, seinlichten en een sch... |
| sluizen3d.js | 109 | Sluizen in 3D (state in sluizen.js, #236): de deuren van elke kolk als twee bladen per kant die open en dicht draaien, en een sein (rood boven, groen onder, ... |
| smsvoice.js | 100 | Who reads a phone message aloud, and what they say. |
| snackautomaat.js | 149 | The Muurkroket: a snack vending machine in the wall at the snack bars and the stations (an invented brand). |
| snackbakronde.js | 29 | De bakronde in het wagenscherm (#1378): vijf keer op de maat een portie uit de pan halen. |
| snackcatering.js | 106 | Catering voor de snackwagen (#1378): per speldag een paar opdrachten voor een feest (buurtfeest, bruiloft, bedrijfsfeest). |
| snackchain_owner.js | 13 | Is there an own snack outlet within r metres of (x, y)? snackketen.js registers the real query (setOwnedOutletQuery); sidejob_snackbar.js asks it here, so th... |
| snackfryrules.js | 174 | The frying game of the snack-wagon side job (owner decision 11-12, G42, #1460): behind the hatch of a snack wagon you fry what the customer orders. |
| snackhandel.js | 125 | Handel in ingrediënten en de kermiswedstrijd tussen snackwagens (#1378, S8; #1379). |
| snackketen.js | 226 | - |
| snacklive.js | 382 | De haken van het spel naar de snackwagen (Snackimperium, epic #1095, #1102): wat het menu en de kaart tonen (snackView) en elke actie met geld, tekst en clai... |
| snackrang.js | 50 | De rangen van de snackwagen (#1378, taak S1): een zuivere afleiding van de stand van het bedrijf (snackvan.js, bezit.x.snack) naar zes rangen, van een eerste... |
| snackrankscenes.js | 44 | De rangmomenten van de snackwagen (#1378, taak S1): één kort gesprek per rang (2 tot 6) via de gedeelde haak (rankmoments.js, docs/RANKMOMENTS.md). |
| snackrules.js | 157 | Kroketkoning: the rules of the snack-bar chain you can build across the province (pure, no DOM, no THREE, no storage; node-tested in scripts/snackketen_test.... |
| snackstory.js | 65 | De dunne adapter tussen het verhaal en de snackwagen (Snackimperium, epic #1095, #1102; verhaalvlaggen uit storymilestones.js, #1136). |
| snackui.js | 258 | Het tabblad Snackwagen in Land en bedrijf (Snackimperium, epic #1095, #1102): je wagen (menu, plek, uren, prijs, voorraad, upgrades), de standplaatsen met hu... |
| snackvan.js | 621 | De snackwagen als eindgame van Bezit (epic #1095, #1102; ontwerp docs/BEZIT-21-11.md, sectie "Snackwagen en Us Mem Snacks"): een bedrijf-light-sim met standp... |
| snackvanplan.js | 39 | De planning van de snackwagens in de wereld (Snackimperium, epic #1095, #1102): welke wagens (de jouwe, die van je medewerkers en die van Us Mem Snacks) er n... |
| snackvans3d.js | 93 | De snackwagens in de wereld (Snackimperium, epic #1095, #1102): je eigen snackwagen, die van je medewerkers en die van Us Mem Snacks staan geparkeerd op hun ... |
| snelheidhouden.js | 33 | Hold the speed (golf4-g1, audit vracht #7 and boerderij #1): one key (0) holds the speed you are doing, a gentle gas keeps it, gas above it or the brake (or ... |
| snelladen.js | 36 | Snel laden (F9, #1043): de bedrading van snelladenregels.js met het spel. |
| snelladenregels.js | 64 | Snel laden (F9, #1043): de tegenhanger van snel opslaan (F5). |
| snelwaypoint.js | 36 | #836: één toets voor het routepunt. |
| soccerfield3d.js | 78 | Alle voetbalvelden van de provincie (game/voetbalvelden.json, scripts/world/build_soccerfields.mjs) als herkenbare velden: maaistrepen en witte lijnen vanaf ... |
| soccerfieldgeo.js | 86 | De indeling van een voetbalveld als pure gegevens (geen DOM, geen THREE): lijnen, doelen, hoekvlaggen, wisselbanken en afrastering voor elk veld van game/voe... |
| soccerfieldmesh.js | 91 | De geometrie van de voetbalvelden als platte arrays (geen THREE, geen DOM): maaistrepen, witte lijnen, doelen, hoekvlaggen, wisselbanken en afrastering, same... |
| soepstatus.js | 48 | De HUD-stand van de soepkoerier (#1544): puur, geen DOM en geen THREE (scripts/missiefeedback_test.mjs). |
| softlock.js | 252 | Het softlock-vangnet (01-12, docs/SOFTLOCK-VRIJ-01-12.md): geen enkele verhaalstap kan de speler voorgoed vasthouden. |
| soundcaptions.js | 99 | Geluidsondertitels (#200): voor wie niet kan horen wat er gebeurt, staat er kort bij een belangrijk geluid wat het is, bijvoorbeeld "[sirene]" of "[knal, in ... |
| souvenirs.js | 45 | Een tastbaar aandenken bij een scènestap (golf 3, pakket 29, audit "fun" bevinding 6): de verhaalstappen "ga naar een plek en kijk een scène" gaven niets mee. |
| spaardoel.js | 43 | Een spaardoel in Te doen (audit speelbaarheid 23-11): vanaf akte 2 betaalt het verhaal ruim (tot ruim €20.000) en kent het maar één kost (Het Loket, €150), d... |
| spaardoelakten.js | 44 | Geld met een doel (golf 3, pakket 29, audit "fun" bevinding 7): na de eerste uren heeft geld geen bestemming. |
| spacegate.js | 23 | Who gets a Space (or Enter) press while playing: kept small and DOM-free so node scripts/space_gate_test.mjs can check it. |
| spatialgrid.js | 127 | Uniform grid over bounding boxes: insert, remove and query by box. |
| spawnbinnen.js | 218 | Binnenspawn (wens van de eigenaar, 22-11): verschijnt de speler bij een thuisplek, dan staat hij BINNEN in de woning en niet beneden voor de deur. |
| speakers.js | 112 | Speaker colours for every subtitle surface (cutscenes, bubbles, calls, banter, the phone). |
| speech.js | 249 | The one talking channel. |
| speedlimit.js | 88 | The speed limit of the road under the wheels, for the little round sign beside the speedometer (golf4-g1, audit 3 B3), and the ONE margin both the agent (off... |
| speellijsten.js | 54 | Zomerprogramma, speellijsten (#1672): vier lijsten van bestaande uitdagingen (prestaties) met een omroeper en een eindbeloning. |
| speellijstenlive.js | 17 | Zomerprogramma (#1672): koppelt de speellijsten (speellijsten.js) aan de prestaties. |
| speeltijd.js | 18 | Speeltijd (#1647): hoeveel speluren zijn er echt gespeeld tussen twee metingen van de klok? Slapen, de trein en een cheat zetten de klok in een keer vooruit;... |
| spelbevestig.js | 122 | De bevestigingskaart van het Spel-menu (ontwerp Spel-UI 24-11): zegt wat er verandert, wat verloren gaat en wat blijft. |
| spelereten.js | 36 | De speler eet of drinkt zichtbaar na een hapje of drankje (horeca.js, snackautomaat): een bovenlijflaag met een voorwerp uit propgrips.js. |
| spelerneer.js | 9 | Is de speler neer (dood, of wachtend op de terugkeer na een dood)? #1605 bevinding 36: p.dead werd op tien plekken gelezen en nergens op de speler gezet; de ... |
| spelersregister.js | 167 | Multiplayer-architectuur (#446): het register world.players. |
| spelstatus.js | 117 | Pure rekenregels voor het Spel-menu (ontwerp docs/ontwerp/SPEL-UI-24-11.md): de status in de kopband, de strook Aandacht, wat je verliest bij terugzetten, la... |
| spikestrips3d.js | 53 | The police spike strips (roadshards.js dropSpikes, #204): a flat dark mat across the road with a row of small silver teeth. |
| sponsorpanden.js | 112 | Sponsorpanden (epic Bezit #1095, #1102; voetbalcarrière #1118): het pand bij een sponsorovereenkomst, uit de Bezit-pandindex. |
| spontaantellers.js | 37 | Spontane tellers buiten een activiteit (#1671, bevinding 6): kleine dingen die je gewoon doet tellen mee, en bij een ronde stand zegt het spel er iets over. |
| spookrit.js | 33 | Spookrijder voor een rit of race met een eindtijd (#1686, #1629): dezelfde spookauto als bij de driftzones en de kartbaan, nu ook voor de ringrace en de Hoge... |
| sportplekken.js | 41 | Echte sport- en vrijetijdsplekken (game/data/sportplekken.json, gebouwd door scripts/world/build_sportplekken.mjs uit de OSM-extracten). |
| spotcheck.js | 190 | Every fixed place the player has to reach (mission starts and targets, activities, side jobs, shops, garages, post-game challenges, pigeon, heli, station and... |
| spullen.js | 603 | Spullen (the pause menu's inventory): everything you have, read from the systems that own it. |
| spullen3d.js | 126 | Spullen in 3D (#1086): welk model hoort bij welk ding in het Spullen-paneel. |
| spullenmodel.js | 102 | Het model achter het Spullen-raster van het pauzemenu (menu-ronde 21-11, #1013): in welke categorie een ding valt, hoe de tegels gesorteerd worden, welk aant... |
| spullenraster.js | 114 | De galerij van Spullen (spullen-ui 21-11): de maten, de focus en de wachtrij van de 3D-tegels. |
| spullenthumbs.js | 97 | De 3D-plaatjes van de Spullen-galerij (spullen-ui 21-11). |
| stadmissies.js | 335 | Acht speelbare zijmissies uit #26 als pure regels, in dezelfde vorm als bijbaanregels.js (init, step, result) zodat het sidejob-contract ze met een dunne ada... |
| stadsleven.js | 141 | stadsleven.js (#67): the profile towns come to life in the game. |
| stadsplan.js | 195 | stadsplan.js (#67): where the props and shops of a town profile (stadsprofielen.js) go. |
| stadsprofielen.js | 264 | Steden in de provincie (#67): Delfzijl, Appingedam, Veendam, Winschoten, Hoogezand-Sappemeer, Leek en Uithuizen as data. |
| stagechoice.js | 168 | The `choice` stage of a stages mission (missions.js): a conversation puzzle at the top of the screen, built on the same panel as the text jobs (choicepanel.js). |
| stagegroep.js | 55 | Samen spelen (#452): de beslissingen van een verhaalstap (missions.js) over de meespelers van de opdracht, zonder DOM of wereldbouw. |
| stagerit.js | 177 | The `rit` stage of a stages mission (missions.js): Tammo drives the stopped museum steam train a short stretch to the next platform with gas and brake only (... |
| stagesets.js | 443 | #956: a mission stage that plays indoors gets a real room around the player instead of a conversation in the open air. |
| stagetiming.js | 158 | The `timing` stage of a stages mission (missions.js): a short run of timing presses on the same panel as the `choice` stage (choicepanel.js), so a story peak... |
| standactivity.js | 76 | The activity object (activities.js) for a minigame that starts where you stand on one spot: the E prompt at the spot, the place label nearby, the map icon an... |
| stappenklok.js | 37 | Lokale stappenklok (#1613): hoeveel speelseconden een verhaalstap of missie duurt, zodat pacingbesluiten op een meting rusten en geen gok zijn (aspecten-D D0... |
| startkaart.js | 326 | Eén standaard startkaart voor alle activiteiten (#678): doel, medaille-eisen, beloning, samen-status en je record. |
| startlock.js | 15 | Het gezamenlijke aftellen van een wedstrijd houdt alleen de wagens van de deelnemers stil (audit-samenspelen K4). |
| startschermen.js | 46 | De keuzeschermen bij de start, als data (#1595 punt 12, #1615): hoogstens twee in plaats van vier. |
| startscreen.js | 1071 | trailer.js (2500 lines) is only loaded when a trailer or benchmark really runs |
| startwoning.js | 93 | De startwoning (#1409): in het begin kiest de speler welk appartement Tammo en Tessa huren. |
| statemachine.js | 140 | A small table-driven state machine (audit state machines 13-12, docs/STATEMACHINE-FIXES-13-12.md). |
| staticbatch3d.js | 578 | Static batching for city buildings and roads: the meshes of every building (road) in a 48 m cell are merged into one mesh per material, which turns a few hun... |
| stationbord3d.js | 80 | De vertrekborden bij de stationsplekken (#1740): bij een abri met een haltenaam (herostations_sites.js, veld board) staat een bord met de echte vertrektijden... |
| stationborden.js | 40 | Stations-hero: de vertrekborden bij abri's, zuilen en perrons (docs/STATIONS-HERO.md). |
| stationlife.js | 218 | Stationsleven (#198, #14): het vertrekbord, de omroep en de perrondrukte van het station bij de speler, uit dienstregeling.js. |
| stationlife3d.js | 74 | Reizigers op het perron (#198): zoveel als stationlife.js drukte meldt, alleen bij het station bij de speler. |
| stationperronmateriaal.js | 67 | Het materiaal van een perronvloer (#502). |
| stationticketrit.js | 41 | Kwaliteitsronde 0.70 (S11b, #926, #1478): het kaartje uit de kaartautomaat is een echte 3D-rit (reisrit3d.js), net als "Reis erheen" op de kaart, in plaats v... |
| stationtravel.js | 1139 | Fast travel by train between the on-map stations (map.stations): a ticket machine at each, a small menu, a short skippable ride cinematic. |
| steerscale.js | 11 | Stuurinvoer van de speler geschaald door de instelling 'steerSensitivity' (#801): puur, zodat scripts/steerscale_test.mjs het kan controleren. |
| stemregel.js | 22 | Samen spelen (#1701, besluit eigenaar 19-12): de ene telregel voor elke ja/nee-stemming van de groep (kick, laden, slapen en tijdsprong, stoppen, cheats, moe... |
| stepdoel.js | 229 | Het korte doel van een verhaalstap (audit speelbaarheid 23-11, docs/AUDIT-SPEELBAARHEID-23-11.md). |
| steptips.js | 41 | #1620/#1682: stap-eigen tip na de tweede mislukking van een verhaalmissie (pure data, geen wereld). |
| sterren.js | 36 | Sterren op je auto (golf5-h3-racen): de opvallendheid van je uiterlijk (vehiclelook.flashiness, 0..1) als nul tot vijf sterren in halve stappen, met een klei... |
| stings.js | 171 | Korte geluidjes (stings) bij de afteller, de finish, de uitslag, Meedoen?, het vertrek van de trein en een halte. |
| stopconventie.js | 23 | #688: één invoer- en stopconventie voor alle activiteiten (minigames, diensten, verhalen). |
| stoplichtsprint.js | 65 | Stoplichtsprint (#1155, pakket 2): drag over 400 m recht, tegen één rivaal, op de handbak van gearbox.js. |
| storagekeys.js | 300 | Every localStorage / sessionStorage key the game uses, in one place. |
| story_pace.js | 60 | Mijlpaalritme van het verhaal (#1391, 40-uurbrief 29-11): elke 2 tot 3 uur speeltijd een herkenbaar moment waar de speler iets bijzonders voor terugkrijgt. |
| story_pay.js | 26 | Betaling van verhaalactiviteiten (#1391, 40-uurbrief 29-11), verspreid over H3 tot en met H12: H6 (voetbal), H7 (vervoer), H8 (water) en H10 (de stad reageer... |
| story.js | 2472 | Story director: walks the arc in storyarc.js. |
| storyarc_basis.js | 59 | What the story arc keeps from the first version of the story (removed in #187): the cast it shares with the current one, the mission ids and the step ids old... |
| storyarc_depth_city_air.js | 116 | De verdieping van H10 (De stad reageert), H11 (Het recept) en H16 (Het Ontzet) plus de loopbaan Lucht (29-11, de 40-uurbrief, branch diepte-stad-lucht): acht... |
| storyarc_depth_h5h6h12.js | 150 | Verhaaldiepte voor H5 (het erf), H6 (het veld) en H12 (de bal) (29-11, docs/VERHAAL-DIEPTE-PLAN-29-11.md): vijftien nieuwe hoofdlijnstappen met de id-voorvoe... |
| storyarc_depth_service_ships.js | 108 | Verhaaldiepte voor H7 (De dienst), H8 (Het water) en H15 (De wagen), 29-11 (docs/VERHAAL-DIEPTE-PLAN-29-11.md): 15 extra hoofdlijnstappen met de id-voorvoegs... |
| storyarc_loopbanen.js | 112 | De loopbaanhoofdstukken H6 (voetbal, de dorpsclub), H7 (vervoer), H8 (water) en H10 (boer en horeca) als SPEELBARE stappen (29-11, 40-uurbrief): per hoofdstu... |
| storyarc_nieuw.js | 862 | The story "Een zomer in Grunn" (#1399) in five acts plus Deel 4 "Nazomer" (docs/verhaal/nieuw, 00-OVERZICHT, 08-IMPLEMENTATIE and DEEL4): 30 missions (M01-M3... |
| storyarc_u40_h4h11h12.js | 96 | Extra playable steps for H4 (Het eerste Noorden), H11 (Het recept) and H12 (De bal) (40-hour brief, 29-11): 22 steps with the id prefixes h4y-, h11y- and h12y-. |
| storyarc_u40_h5h9h15.js | 68 | H5 (het erf), H9 (de lucht en de kust) and H15 (de wagen) made playable (u40, 29-11, docs/SPEELDUUR-29-11.md gap 3). |
| storyarc.js | 302 | The story arc as data: the five-act story of docs/verhaal/nieuw (storyarc_nieuw.js, field reference in its header), plus what older saves still need from the... |
| storyareas.js | 161 | De vier verhaalgebieden (#1361, docs/verhaal/bijbel-28-11/03-wereld-en-bouwplan.md 1.2): Waddenkust en Lauwersmeer, Hogeland en Veenkoloniën, stad Groningen,... |
| storybase.js | 84 | The progress of a story step with repeats, in the story save (audit state machines 13-12, nr. |
| storybridge.js | 80 | Overgangsscènes (#1125, WP2): een korte scène van Tammo en Tessa (soms Rikus, Mem of Jelle erbij) tussen twee missies, die zegt wat er net gebeurde en wat nu... |
| storybridgerun.js | 125 | Overgangsscènes spelen (#1125): wacht op een rustig moment en speelt dan de scène die aan de beurt is als ondertitelpraat (storytalk.js playTalk), met een re... |
| storycast.js | 70 | Looks of the story's Frisian cast, shared by the cutscene actors (missionstory.js), Jelle's fierljep (fierljep.js) and the phone portraits (storycontact.js). |
| storycontact.js | 433 | How Jelle Terpstra (and Durk & Douwe) reach Tammo and Tessa: every story contact is diegetic and voiced. |
| storydev.js | 114 | Story dev panel (?dev, desktop --dev; loaded by main.js only then). |
| storyeikea.js | 179 | k-eikea (storyarc.js): furnishing the new flat. |
| storyfacades.js | 21 | Story buildings with a facade of their own: the invented web agency Wiebelwerk sits in a real building (interiorkinds.js STORY_BUILDINGS, gid 20095387, Laan ... |
| storyfun.js | 547 | Story steps around the free-roam extras (storyarc.js): any activity step's closing `scene` (where the player is, once the shop or minigame is done), the bump... |
| storygroups.js | 390 | Samen spelen (#1708, #1710): parallelle verhalen. |
| storygroupslive.js | 45 | Samen spelen (#1708, #1710): de verhaalgroepen (storygroups.js) voor de live game. |
| storygroupsnet.js | 178 | Samen spelen (#1708): de verhaalgroepen (storygroups.js) op het netwerk. |
| storyjump.js | 49 | De sprong naar een verhaalstap (story.js devJumpTo, #249): wat er eerst moet stoppen en waar de speler komt te staan. |
| storyketentest.js | 254 | Playthrough test of the whole story chain (22-11, #1121): plays every step from the opening (M00) up to F6, also the travel, home and between steps that the ... |
| storylegacy.js | 82 | The step order of the release before the chapter line (28-11), for old saves. |
| storyline.js | 73 | Spelen > Verhaal (ADR 0096): the story as a line of stops inside the current chapter (what you did, now, what is still locked), dots for the act, a picture o... |
| storymilestones.js | 43 | Snackwagen-mijlpalen (#1136, WP13): de snackwagen (de snackwagen) is een verhaaltwist die pas rond M22 een wagen wordt (kern 21-11: eerst zoeken Tammo en Tes... |
| storymultiplayer.js | 27 | Samen spelen (#452, #429): de Samen-regel van elke verhaalstap die geen missie is (de tussenstappen N, T, A, J, F, V en E). |
| storyprops.js | 536 | De losse voorwerpen van de verhaalscènes (cutscenes): één bouwer per soort, laag-poly, met een eigen polygoonbudget (DECOR_BUDGET). |
| storyprops3d.js | 260 | Props that story missions put into the world for a while: Jelle's giant flag on d'Olle Grieze (H10), held up by ropes a pigeon can peck loose, and the mast a... |
| storyquery.js | 30 | Leaf: read-only questions about the story (the current step, a flag, the save) for the modules that only need to ask. |
| storyradio.js | 29 | Story moments that ask the radio for one particular record (muzieklijst C06 and C28, docs/verhaal/MUZIEKLIJST-21-11.md): Rikus plays his night record for Tam... |
| storyrecap.js | 189 | Story recap per milestone (#1363) and the anchor sentence for a scene that is reached too early (#1393). |
| storyreis.js | 79 | The goal of a travel step of the new story (T1 train to Winsum, T2 bus to Zoutkamp, ...): be at the place the trip goes to, however you got there (the train ... |
| storyremind.js | 23 | Herinnering aan het huidige verhaaldoel (verfijning 22-11): wie een doel laat liggen, krijgt na 5 minuten één appje. |
| storyshop.js | 140 | Story purchases: what the story wants the player to buy right now and in which shops (storyNeed), how the shop menu shows it (markStoryItems: a banner, the q... |
| storyskip.js | 104 | Missie of stap overslaan bij een soft lock (29-11): de zuivere regels. |
| storysteps_depth_city_air.js | 26 | Het plan (storysteps.js) van de achttien stappen van de verdieping van H10, H11, H16 en de loopbaan Lucht (storyarc_depth_city_air.js, 29-11): per stap het d... |
| storysteps_loopbanen.js | 36 | Het plan (storysteps.js) van de twintig loopbaandiensten van H6, H7, H8 en H10 (storyarc_loopbanen.js): per stap het doel, de dagboekregel en wat de speler d... |
| storysteps.js | 374 | The story as one continuous list of steps, without acts (#1359), with what happens to every existing mission and activity (#1360). |
| storytalk.js | 139 | Talk that runs during a mission or a quiet moment of the new story (the telephone briefings and the remarks between the pair while they work): a subtitle lin... |
| storytest.js | 1220 | Automated story test (?storytest, desktop --story-test; loaded by main.js only then, with in-memory storage from devflags.js). |
| storytext.js | 497 | The new story's text (game/storydata/script.json, built from docs/verhaal/nieuw/09-script-akte*.md by scripts/build_story_data.mjs; sharded into index.json +... |
| storytravel.js | 141 | Hooks the travel beats (reisbeats.js, reiskeuze.js) into the story director (#97). |
| straatpraat.js | 108 | Gesprekken van voorbijgangers in beeld (#190): twee wandelaars die dicht bij elkaar lopen praten tegen elkaar in een tekstbel boven hun hoofd, een enkele wan... |
| streambudget.js | 215 | Where the streamer should look ahead, and how much geometry work a worker may get per frame (#247). |
| streamlayers.js | 136 | Streaming per layer (#1460, v077-p-render; docs/RENDER-STREAMING.md, laag 4). |
| streamplanner.js | 235 | Eén framebudget voor al het streamingwerk op de hoofdthread (#1016, #1052, #1008). |
| streekat.js | 33 | De streek van een plek voor verkeer en voetgangers (G46, #1499): centrum, stad, industrie, dorp of platteland (simlagen.js). |
| streekaudit.js | 117 | Streekaudit (#61, #66, #67, #68): telt per streek en per stad wat er is (winkels, padel- en golfbanen, vondsten, evenementen, ontmoetingen, straten) en wat o... |
| streekfrasen.js | 21 | Een frase per streek (#1641, G6): bij de eerste keer dat een streek op je kaart komt zegt het spel één korte regel over de streek, zodat de streek naast een ... |
| streekplekken.js | 307 | Herkenbare plekken op het land (#21, #23, #164, #198): perrons bij stations, schoorstenen, zendmasten, monumenten en kruisen, en parken. |
| streekplekken3d.js | 134 | - |
| streekuitdaging.js | 85 | #835: één streekuitdaging op het Hogeland: met een voertuig van Warffum via Usquert naar Uithuizen, over de wierdenpaden. |
| streekuitdaginglive.js | 210 | #835: de Hogelandrit. |
| streekverkeer.js | 70 | Verkeerstreken (cheats): what each one does to the traffic, as pure data, and how the traffic dies out instead of vanishing. |
| streetaction.js | 103 | Straatscènes aanraakbaar (#1681, vervolg op #1619): vijf tot acht straatscènes (streetevents.js) hebben een handeling met gevolg in je naam (reputationlive.j... |
| streetactionlive.js | 57 | Straatscènes aanraakbaar (#1681): E bij de rolfiguur van een straatscène doet de handeling (streetaction.js), geeft een tikje op je naam (reputationlive.js r... |
| streetactionnet.js | 23 | De netkant van de straathandeling (#1681), zonder de scènes of three te laden (coopnet.js draait ook in de losse server). |
| streetbarks.js | 86 | What passers-by and police on foot say out loud, with enough variety that a long session doesn't hear the same line every minute (kwaliteitsronde 0.70, audio... |
| streetclutter.js | 1074 | Groningen street clutter for cityprops' per-cell meshes: bikes against facades and bridge railings, kliko's, underground waste containers, bollards, planters... |
| streetdetail.js | 611 | Straatdetail (28-11, #1353): de detaillaag voor wijken en dorpen, een tegel tegelijk en deterministisch. |
| streetdetailprops3d.js | 457 | Straatdetail (28-11, #1353): de bouwers van de kleine props die wijken en dorpen levend maken: kliko's, fietsen, tuinhekjes, schuttingen, tuinpaden, plantenb... |
| streeteventlive.js | 362 | Straatgebeurtenissen in de wereld (#1316): de regels staan in streetevents.js (puur), dit zet ze neer. |
| streetevents.js | 467 | Straatgebeurtenissen (#1316, epic Levende stad): kleine, korte scènes die af en toe ergens in de stad opduiken en weer verdwijnen als je wegrijdt. |
| streetevents3d.js | 55 | De props van een straatgebeurtenis in beeld (#1316): de geometrie komt uit het propregister (propmodels3d.js propGeometry, gedeeld en eenmaal gebouwd), het m... |
| streetfurniture.js | 695 | Street furniture from OSM and from rules (docs/PROVINCIE-PLAN.md 2.14), one tile at a time and deterministic: the same tile data gives the same items in ever... |
| streetfurniture3d.js | 703 | Street furniture in the game (docs/PROVINCIE-PLAN.md 2.14): the items of streetfurniture.js furnitureForTile, generated per 1 km tile round the player (cache... |
| streetlife.js | 479 | Open-wereldleven, batch 1: the people on foot and what you can do with them. |
| streetlife3d.js | 163 | Models for the street life (streetlifedata.js): what walkers carry (a sofa, a mattress, a plant, a bundle of De Reep), Bernhard's cart and the crate and cup ... |
| streetlifedata.js | 333 | Open-wereldleven, batch 1: the pure rules behind the ambient street life. |
| streetpopulation.js | 58 | Straatbevolking en de foutmelding van het beeld: de voetgangers op peil houden, het verkeer uitdunnen op een trage machine en één zichtbare foutmelding per s... |
| streetsigns.js | 224 | Street names at both ends of every named road way (OSM splits streets at junctions, so way ends are almost always corners). |
| streetviewfacade.js | 68 | Gevelkleur per pand uit straatbeeld (Mapillary-bijdragers, CC BY-SA 4.0; docs/GEVELKLEUR-STRAATBEELD.md, docs/ECHTE-DATA-STRAATBEELD.md). |
| studentenfiets.js | 49 | Studentenfietsen (#402): niet elke fiets is nieuw. |
| stuntavond.js | 311 | H3 "Iets met de Grote Markt": a summer stunt evening for Jelmer's stream, nobody gets hurt. |
| stunthud.js | 208 | H3's stunt evening on screen (stuntavond.js drives it): a short brief at the start (one sentence with the goal, one line on what counts; #392), then a score ... |
| stuntscore.js | 180 | Stuntpunten: de regels en de telling van een stuntavond, puur (geen THREE, geen DOM; scripts/stuntscore_test.mjs). |
| subtitlegate.js | 20 | Eén ondertitel tegelijk, en geen ondertitel over een menu of het laadscherm (23-11, vondst van de AI-review van 0.65.0). |
| subtitles.js | 525 | Dual subtitles for dialect lines: a Frisian (fy) or Gronings (gro) line is shown as written, with its Dutch translation underneath (`.nl-sub`). |
| subtitleui.js | 51 | Eén ondertitelcomponent (23-11, DS3): elke ondertitel in het spel (film, verhaalgesprek, rondvaart, postgame, autopraat, radio, intro, trailer) is een `.ds-s... |
| summerday.js | 151 | Summer variety per calendar day (21-11): the game stays always summer (constitution 3), but no two days are alike. |
| summerflies3d.js | 46 | Warme avond (summerday.js): een handvol vliegjes en stuifmeel dat in het gloeiende licht rond de camera zweeft. |
| sunrules.js | 80 | The one definition of night (#107): by the sun. |
| supplychain.js | 207 | De productieketen van Bezit (epic #1095, #1103; ontwerp docs/BEZIT-21-11.md 5.6): grondstof -> verwerker -> verkooppunt als schakels met een voorraadbuffer e... |
| surfaceblend.js | 88 | Soepele wegdekovergangen (issue #189). |
| swimcam.js | 122 | De volgcam van een zwemmer: pure regels, geen THREE en geen DOM (scripts/swimcam_test.mjs). |
| swimmers3d.js | 269 | Ambient swimmers on warm, dry days, in swimwear (trunks, swimsuits, bikinis): a few people near the canal bridges doing a lazy breaststroke, floating on thei... |
| swimrules.js | 133 | Zwembad Het Natte Papier: the rules of the swimming minigame (pure, no DOM, no THREE; node-tested in scripts/minigames2_test.mjs). |
| systemregistry.js | 112 | The system registry for the per-frame loops of main.js (#1652). |
| talkhold.js | 35 | A conversation that has the screen and the voice itself (Beppe's kitchen table, beppe_gesprek.js) holds the story's own talk (storytalk.js: a bridge scene, a... |
| taxibord.js | 22 | Het taxibord op het dak van een taxi van een bijbaan (sidejob_taxi.js en de nachttaxi van sidejob_rideworld.js), voor de gasten van Samen spelen (kwaliteitsr... |
| taxiklanten.js | 78 | #1676 (vervolg van #1622): de taxidienst zonder dode minuten. |
| taximijlpalen.js | 56 | Mijlpalen van de taxi (#1622): een blijvende beloning als je een vast aantal ritten hebt gereden, plus de binnendoor-bonus. |
| taxipassagier3d.js | 96 | De klant van de taxi-bijbaan zit zichtbaar achterin (#1535). |
| taxiplanner.js | 44 | De planner van de taxi (#1622, #1676): de centrale biedt drie klanten aan en jij kiest. |
| taxirank.js | 148 | Taxistandplaatsen in de wereld (G49, snelreizen): een paal met een geel TAXI-bord op elke echte standplaats (facilities.js, soort 'taxi'), een E-prompt en ee... |
| taxistatus.js | 104 | De HUD-stand van de taxi-bijbaan (#985): puur, geen DOM en geen THREE (scripts/taxihud_test.mjs). |
| tegelsplit.js | 118 | Rows into tiles (ADR 0096): a run of list rows becomes a grid of tiles with a picture and a name on the left and one row, the chosen one, on the right. |
| telefoondienstlive.js | 57 | De taxicentrale in je telefoon (#1626, regels in phonediensten.js taxiKomtPlan): bel, betaal de voorrijkosten en na de wachttijd staat er een taxi voor je ne... |
| terraceseats.js | 67 | Terrasstoelen als zitplek voor voorbijgangers (#1314): cityprops.js meldt de stoelen van de terrassen per cel aan, pedroutes.js laat een wandelaar die bij ho... |
| terrain3d.js | 494 | Replaces the old flat 2-triangle "fallback floor" PlaneGeometry(6000,6000) + single-color MeshLambertMaterial that used to live in scene3d.js's init3D(). |
| terrainaudit.js | 188 | Height audit of the road net over the AHN terrain (#78), pure: the script scripts/world/terrain_streek_audit.mjs hands it roads and a sampler. |
| terraincache.js | 225 | The baked terrain ground (a build artefact, scripts/world/bake_terrain.mjs). |
| terrainlift.js | 55 | What stands on the relief rides up with it (#269). |
| terrainmerge.js | 32 | The terrain tiles (terrain3d.js terrainArrays: square tiles of TERRAIN_TILE_M that share one vertex buffer) joined in coarse cells: each tile is its own mesh... |
| terrainraster.js | 109 | The terrain height raster per tile (docs/PROVINCIE-PLAN.md 2.7, 2.11): AHN DTM (CC0) resampled to a coarse grid, heights in cm relative to the tile's street ... |
| terrainrelief3d.js | 146 | The ground of the relief (#269): where the AHN relief stands above the flat ground (a dyke, a wierde, a hill, the old city's mound), a patch of terrain rises... |
| terugkeer.js | 111 | Terugkeerscène (#986 #987): komt de speler terug in een opgeslagen spel (Doorgaan), dan speelt er in de flat een korte, overslaanbare vignet van Tammo en Tes... |
| terugkeerrun.js | 105 | Terugkeerscène (#986 #987), het afspelen: na het laden van een opgeslagen spel (Doorgaan) wacht dit op een rustig moment en speelt dan één korte flat-vignet ... |
| terugkeerscenes.js | 184 | De vignetten van de terugkeerscène (#986 #987): korte flatmomenten van Tammo en Tessa, per fase van hun relatie (terugkeer.js). |
| tessarules.js | 79 | De boerenregels van Tessa (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.9): korte, af en toe getoonde regels bij het eerste perceel per streek, de eerste... |
| testmenu.js | 162 | Testmenu (?testmenu, loaded by main.js only then). |
| testmenulogic.js | 83 | Testmenu (?testmenu): the pure part. |
| textfield.js | 99 | Tekstvelden (#95, kamercode en IP-adres in de wachtkamer): alles wat je in een gewoon tekstveld verwacht werkt ook in het spel: alle toetsen (de spelbesturin... |
| texturewarm.js | 62 | Texturen vooraf naar de GPU (#1354). |
| theme.js | 137 | The GDE theme song: silent on the title screen (that one sounds like the city, audio.js setMenuAudio), starts with Doorgaan / Nieuw spel, plays once into the... |
| thermiek.js | 67 | Thermiekbellen (#1693): opstijgende warme lucht boven de velden op een zomermiddag, als vaste functie van tijd en plek. |
| thermiek3d.js | 40 | Thermiekbellen in beeld (#1635, #1693): boven elke bel van thermiek.js staat een cumuluswolkje, zoals zweefvliegers de thermiek vinden. |
| throwables.js | 438 | Things the player lets fly that are not bullets: the waterpistool's spray, a thrown (or, crouching, placed) carbidbus with its fuse and big bang, and firewor... |
| thuis3d.js | 526 | The real look of Tammo and Tessa's two homes, as models for the buildings home.js tags (b.model): - House of Groningen and Atlas, Pleiadenlaan / Dierenriemst... |
| thuiskeuze.js | 49 | De hoeve en het museum als thuis (#1372, #1373 B10): thuis groeit mee (homegrowth.js) en de speler MAG een van de nieuwe huizen als thuis kiezen, nooit verpl... |
| thuisscherm.js | 66 | Het thuiskeuzescherm (#1372): Pauzemenu, Spel, Thuis. |
| thuisstand.js | 38 | De thuisstand van de speler (#1372): welk thuis het is (flat, hoeve of museum) en of de speler het zelf vastpinde. |
| tickbudget.js | 11 | Kleine, pure tijdpoort voor werk dat niet elke frame hoeft (politie-scans, Ommeland-solids). |
| ticketmachines3d.js | 179 | De kaartautomaten van de stations en haltes als één laag (v077, #1460). |
| tidewater.js | 64 | Het getij in het spel (#1460): de zee (Wad, Eems, Dollard: de 'zee'-rijen van seatiles.js) gaat op en neer met de echte getijcurve van getij.js. |
| tilecache.js | 48 | Gericht verversen van een cache per kaarttegel (24-11). |
| tilefocus.js | 48 | Where the tile streamer looks (main.js frameBody -> map.follow). |
| tilegreenery.js | 167 | Bomen en heggen van een tegel die op de rijbaan zouden staan (#508). |
| tilepack.js | 43 | A decoded tile that came from the decoder worker as a structured clone, made compact again (#1534). |
| tileparts.js | 238 | A decoded tile in bounded parts from the decoder worker to the main thread (golf 3, F7 streaming). |
| tileplace.js | 242 | Placement queries over the streamed tiles (docs/PROVINCIE-PLAN.md): the one way the city and the countryside ask "is something standing here" and "where is t... |
| tileready.js | 317 | Wanneer is een tegel "klaar voor de speler"? (#1354) Puur: geen three.js, geen DOM, geen eigen timers (de aanroeper geeft `now` in ms), zodat scripts/tilerea... |
| tilestore.js | 653 | Streams .gdt tiles (docs/PROVINCIE-PLAN.md 2.4, 2.4b): one code path for the browser, Electron and Node; only the byte source differs. |
| tilestream.js | 183 | How tiles are asked for and worked in, without a burst on the main thread (#1052). |
| tilewatermask.js | 356 | The ground shader's view of the province's water. |
| tileworker.js | 24 | Tile decoding off the main thread (tilestore.js makeWorkerDecoder): inflate + decode. |
| tileworld.js | 1050 | TileWorld: the GameMap query API (buildingsNear, roadsNear, waterNear, nearestRoadPoint, groundHeightAt, isOnBridge, escapeBuilding, isOpenSpot, ...) over st... |
| timewarn.js | 23 | Waarschuwing als de missie- of klustijd bijna op is (#985): een melding en een piep bij 30 en 10 s. |
| timingassist.js | 65 | #957: de timing-balken (stagetiming.js, heist.js) waren te streng: de groene zone was smal en de naald snel, ook op de ontspannen stand. |
| todo.js | 919 | "Te doen": one catalogue of everything there is to do, for the pause menu (Overzicht, Te doen), the map's marker card and search. |
| todoakker.js | 57 | Te doen kent de akker (landbouw-audit 09-12, S7 #1479): een oogstklaar veld, een volle schuur en een contract dat bijna afloopt staan als rij in Te doen, met... |
| todobegin.js | 28 | #813: de selectie voor "Begin hier" in Te doen. |
| todofilter.js | 20 | Te doen en de kaartzoeker lekken geen onbekende streken (#985). |
| todokan.js | 9 | Te doen: een kan-stap (het verhaal gaat ook zonder door, #1460) herkenbaar als vrij, met "Als je wilt:" voor de titel (#1620). |
| todotijd.js | 11 | Het tijdstreepje van Te doen (designsysteem, #980): een lopend evenement laat zien hoeveel van zijn tijd nog over is, wat nog moet beginnen zegt vanaf wanneer. |
| todoui.js | 905 | The pause menu's Overzicht and Te doen sections (pausemenu.js owns the shell, keys and focus; this renders their content and handles their clicks). |
| top5000.js | 760 | De top 5000 herkenbare gebouwen (docs/TOP5000-GEBOUWEN.md): een tier tussen het gewone gebouwprofiel (alle panden) en de hero-landmarks (handwerk). |
| top5000near.js | 130 | Het nabije detail van de top 5000 (top5000.js, docs/TOP5000-GEBOUWEN.md): de dichtstbijzijnde lijstpanden binnen de nabije straal krijgen hun volle typologie... |
| top5000types.js | 211 | De typologiebibliotheek van de top 5000 herkenbare gebouwen (docs/TOP5000-GEBOUWEN.md): per type 2 tot 5 varianten als DATA, met eigen gevelritme (traveebree... |
| torsoshape.js | 53 | De vorm van de romp (pure ringen en doorsnede), gedeeld met outfitdetail.js: de kleding met detail volgt hetzelfde oppervlak (#1151). |
| touch.js | 573 | Touch controls for phones and tablets: a floating stick on the left half, camera swipes on the right half and buttons for the situation. |
| touchlogic.js | 530 | Touch controls, the pure part (touch.js has the DOM): detecting a touch device, the virtual stick, camera swipes and which on-screen buttons a situation gets. |
| touchui.js | 13 | #801: op een touchscreen geen toetsnamen in de UI. |
| towkinematics.js | 36 | Een aanhanger achter een voertuig (#1342): pure kinematica, zonder three of DOM, zodat scripts/towtrailer_test.mjs hem in gewone node kan nalopen. |
| towtrailer.js | 54 | De aanhanger met de pinautomaat achter het missievoertuig van 'Even pinnen' (#1342). |
| trafficfleet.js | 241 | What drives around where: the traffic fleet per wijk stereotype. |
| trafficlaw.js | 189 | Roads that are not for you (roadaccess.js): walking or cycling on the motorway and the ring, a car on a cycle path or a footway, a bike on a footway. |
| trafficlights.js | 946 | - |
| trafficreact.js | 158 | Het verkeer reageert op hoe een speler rijdt (#1315, epic Levende stad): wie vlak voor een auto invoegt krijgt een toeter, wie op de verkeerde weghelft op ee... |
| trafficrhythm.js | 85 | Verkeer waar het hoort (G44, #1499, besluit eigenaar 11-12): druk op de ring en de uitvalswegen, in de binnenstad vooral fietsers, 's nachts rustig. |
| trafficyield.js | 88 | Wat AI-verkeer van voetgangers en sirenes moet weten (zebra's, uitwijken voor hulpdiensten): leaf-module, zodat vehicle.js geen cyclus met pedroutes.js en em... |
| trailer.js | 2650 | Trailer mode: "GDE Groningen - Een zomer in Grunn" (shot list in docs/verhaal/E-trailer.md), one list of staged shots through Grunn, played three ways: bench... |
| trailerplan.js | 176 | The montage of the two script cuts (docs/verhaal/nieuw/TRAILER-SCRIPT.md, #159): 'teaser' (40 s, also made vertical) and 'hoofd' (90 s). |
| trailerprops.js | 141 | Props of the first opening montage that the trailer (trailer.js) still stages: the museum vitrine room, the cash machine on its sack truck and the pompeblêd ... |
| trailerstate.js | 50 | Small state of the trailer and the intro montage, so the rest of the game can ask "is it playing?" and start a benchmark without importing trailer.js (2500 l... |
| traindrive.js | 434 | Stealing a train: board a stopped train at the cab end (E), drive it along its own line with throttle and brake, get off again once it stands still. |
| trainlive.js | 85 | Live treinen (#1085), de bedrading (model: buslive.js): de stand van de live vertragingen bijhouden, de uitzetter uit Instellingen (liveTreinen) respecteren ... |
| trainpassengers.js | 70 | Echte reizigers in de trein (29-11): de zittende en staande mensen van treininterieur.js zijn de modulaire Quaternius-mensen (modularpeople.js, met kleding p... |
| trainride.js | 67 | De treinreis in de reisscène (#926): de kaart bracht je met de trein naar een station, maar de scène toonde alleen een balk en een skipknop. |
| trainrideboard.js | 77 | Het bord tijdens het meerijden als passagier (stationtravel.js, "Als passagier meegaan"): welke halte komt, hoe lang nog tot je bestemming en hoe je uitstapt. |
| trainschedule.js | 100 | Het echte treinrooster in het spel (#1085): de vertrektijden van de stations in en rond Groningen uit game/trainschedule.json (gebouwd door scripts/trainsche... |
| trainservice.js | 390 | De treinen van de wereld volgen het echte rooster (#1085): uit game/trainschedule.json (trainschedule.js) en de spoorlijnen van het spel (railway.getRoutes()... |
| trainsource.js | 62 | De bron van de vertrekborden, in woorden (#1085, model: busbron.js): zijn de vertragingen op het bord echt (Live), of toont het bord het rooster (Rooster)? P... |
| travelroute.js | 427 | Trips that are not on the road graph (docs/PROVINCIE-PLAN.md 2.23): boats over the water, the train (with the walk to and from the station), and the air (a l... |
| treeclear.js | 77 | Trees on or at the edge of a carriageway (#324, #334). |
| treelod.js | 43 | Overgangen tussen de niveaus van een boom (29-11): de hele boom (dichtbij) -> de fijne verre kroon -> de grove kroon -> de billboard. |
| treelodplan.js | 22 | De lijst-regels van de boomniveaus (29-11), uit scene3d.js gehaald zodat scripts/tree_lod_crossfade_test.mjs ze zonder browser keurt: welke verre kronen een ... |
| treeplacement.js | 225 | Trees at their real place (#1460, docs/BOMEN-REALISME.md): the placement rules the world builder's greenery hook (builderhooks.js) uses for the areas OSM map... |
| treeprops.js | 70 | Roadside trees as breakable props. |
| treesync.js | 17 | #651: syncTrees bouwde bij elke wijziging in de ring alle boommatrices opnieuw (layoutTree, setMatrixAt, setColorAt, computeBoundingSphere). |
| treewind.js | 44 | Wind in the trees (13-12, golf3-f4): the grass tufts already wave (grass.js), the trees above them stood like statues. |
| treewind3d.js | 56 | The THREE side of the wind in the trees (treewind.js): patches a tree material so its vertices sway in world space. |
| treincabine.js | 292 | De cabine van de machinist (#444, #442): een tractiehendel in plaats van gas, de waakzaamheidsknop (dodemansknop), en het cabinebord onderin beeld (snelheid,... |
| treincontrole.js | 85 | De conducteursronde in de trein (#492): een gast met de rol conducteur loopt door de wagen en controleert bij een zittende reiziger een kaartje. |
| treincoop.js | 128 | Samen met de trein (#444, #442): de rollen en regels, puur (geen THREE, geen DOM, geen netwerk), zodat de coöp-laag ze kan aanroepen en scripts/coop/treincoo... |
| treindienststart.js | 71 | Een treindienst starten op een station (#985, eigenaarsfeedback 20-11): bij de kaartautomaat kiest de speler een dienst (verzonnen vervoerder Noorderspoor, e... |
| treininterieur.js | 465 | Het binnenste van de trein in beeld (#442): vloer, wanden met kozijnen en raamstijlen, bagagerekken boven de ramen, deuren die op een halte opengaan, rijen s... |
| treinlayout.js | 191 | De indeling van het binnenste van een trein (#442): per wagen de vloer, de deuren, de rijen stoelen, de haltestangen, de lampen en de machinistencabine, en h... |
| treinrijders.js | 188 | De treindienst voor elke speler (#1584, besluit eigenaar 13-12: niets is alleen van de host). |
| truckcareer.js | 144 | Truck driver (#1570, epic Vrachtwagenchauffeur): the career of the vak Vrachtwagen at Hunze Vrachtvervoer, as a mini-sim of long-haul trucking. |
| truckpathing.js | 26 | The drive route of a truck run (#1574): from where the truck is to the destination over the roads of the province (roadgraph.js, the graph the GPS and the po... |
| ttlcache.js | 15 | A one-value cache that expires: compute() runs again when the key changes or `ttl` seconds passed. |
| tuningbind.js | 98 | De koppeling van de pimp-werkplaats aan het spel (epic Autotuning, #1155): welk bezit hoort bij een voertuig, wat zit er nu op, en het installeren (betalen v... |
| tuningdraft.js | 166 | Het model achter de pimp-werkplaats (epic Autotuning, #1155): een concept (draft) van de build, de kosten, wat hier te koop is en de lijsten per tabblad. |
| tuningmeet.js | 149 | Het autotreffen op een vaste plek (epic Autotuning ronde 4, #1155): zeldzaam, per spelkalenderdag, met eigenaars die je kunt aanspreken. |
| tuningoffer.js | 93 | Het aanbod van een pimp-werkplaats (epic Autotuning, #1155): niet elke garage heeft alles en elke dag is er een paar keer korting. |
| tuningplan.js | 166 | Onderdelen en tuning per voertuig (#196): banden, uitlaat, stoel, verlichting en geluid, met verzonnen merken, prijzen en kleine effecten. |
| tuningpurpose.js | 41 | Tuning met een doel (G38, besluit eigenaar 11-12): sommige races vragen een getunede auto, en een mooie auto levert meer fooi en respect op bij taxi- en vrac... |
| tuningsfx.js | 46 | Geluid van de pimp-werkplaats en de kapper (epic Autotuning ronde 4, #1155): één dunne laag tussen het scherm en de centrale geluidstabel (sfx/sfxmap.js, SFX... |
| tuningshowroom.js | 245 | - |
| tuningtiles.js | 97 | De voorbeeldplaatjes op de keuzetegels van de pimp-werkplaats (epic Autotuning, #1155, ronde 3): een afwerking als bol, een velg als het echte ontwerp, een s... |
| tuningtraffic.js | 46 | De koppeling van de gepimpte auto's in de wereld (tuningworld.js) aan het verkeer en de geparkeerde auto's (epic Autotuning, #1155): bepaalt het wijkprofiel,... |
| tuningworkshopui.js | 527 | - |
| tuningworld.js | 116 | Gepimpte auto's in de wereld (epic Autotuning, #1155): hoe vaak, waar en wanneer. |
| turbinebeacon.js | 46 | The red aviation light on the nacelle of every wind turbine: one global clock (all turbines of the province flash at the same instant, as the real ones do), ... |
| turnarrows.js | 44 | Routepijlen bij afslagen (G41, besluit eigenaar 11-12): waar de route vóór je afslaat, en welke kant op. |
| tweedruk.js | 21 | QoL (#985): een dure aankoop vraagt een tweede druk, overal op dezelfde manier. |
| u40_kennismaking_data.js | 153 | De kennismaking (H1 tot en met H3) krijgt speelbare inhoud erbij (29-11, de 40-uurbrief): gewone dagen met echte klusjes en verkenning. |
| ufo3d.js | 80 | De schotel en de straal (#333). |
| uiscale.js | 72 | HUD scale. |
| uiterlijk.js | 330 | Karaktermaker (19-12): het uiterlijk van Tammo en Tessa als gegevens. |
| uitjepaneel.js | 115 | #633: één presentatie voor de uitjes die geen eigen paneel hadden (snackketen, veilige huizen, evenementen; het reuzenrad gebruikt hetzelfde bord als de kerm... |
| uitjescene.js | 48 | #720: één standaard voor activiteitenscènes. |
| uitleg.js | 134 | Uitleg met iconen en animatie (#989): het dunne component .ds-uitleg (ds-components.css). |
| uitlegdata.js | 121 | De data van de uitleg met iconen en animatie (uitleg.js, #989). |
| uitlegkaarten.js | 16 | De regelkaart van Even pinnen (M02, #989): drie stappen als iconen in plaats van de zin "Schud de politie af: rij een garage in". |
| underpasswatch.js | 67 | Onderdoor-wachter (playtest 19-12, #1460: "na het onderdoor rijden onder een autobrug stond het scherm een paar seconden stil"). |
| unlockbase.js | 20 | Voertuigen die aan een prestatie hangen (politieauto na "Foetsie", politieboot na "Heel Grunn zoekt je"): prestaties gelden voor het hele profiel (gde-presta... |
| unlockgate.js | 160 | De gedeelde ontgrendelpoort (#1131, WP8 van de verhaal-epic; één poort voor het verhaal, Bezit en de voetbalcarrière). |
| unlockrule.js | 48 | De ene regel voor "wanneer is iets speelbaar" (#1537, epic #1542): alles hangt aan de verhaalvoortgang (unlockgate.js), behalve wat hier met een reden in de ... |
| updatecheck.js | 168 | Nieuwe versie melden (besluit eigenaar 01-12, ADR 0058, constitution 4): het spel haalt één klein JSON-bestand van GitHub op (update/latest.json op main: ver... |
| util.js | 248 | Uploads only the first `count` instances of an instanced attribute: a pool sized for thousands would otherwise send its whole array each time. |
| vaarload.js | 91 | Loads the waterway network's files (#184): game/vaarnet_fixes.json puts the missing water (the holes under bridges and in locks, a canal the map lacks) into ... |
| vaarnet.js | 544 | The waterway network of the province (#184): which water a boat kind may sail, what stops it (a fixed bridge it does not clear, a lock that makes it wait) an... |
| vaarnetworker.js | 36 | Off-thread loader for game/vaarnet.json: fetches and parses the 2.26 MiB JSON off the main thread and packs nodes/edges into Transferable TypedArrays so the ... |
| vaarvracht.js | 157 | Vracht voor het water (#1376, W4): de contracten van De Drie Zusters. |
| validity.js | 45 | Validity of queued story messages (refs #171). |
| vastlopen.js | 38 | QoL (#985): een voertuig dat klem zit (tussen muren, op een helling) met het gas ingedrukt. |
| vaultkit.js | 197 | On-foot jump, vault and climb rules, kept DOM- and three-free so node scripts/vault_test.mjs can check them. |
| vaultpose.js | 10 | Over een hek of hindernis: de sprongstand uit bewegingrules.js (#207) op de botten van de speler. |
| veerstatus.js | 48 | De HUD-stand van de pont op de Diepenring (sidejob_veer.js, kwaliteitsronde 0.70, #1460): puur, geen DOM en geen THREE (scripts/water_bijbanen_test.mjs). |
| vehicle_balloon.js | 162 | De ballon als voertuig (#1377, L3b): de wereldkant van balloonflight.js, zonder THREE. |
| vehicle_bike.js | 474 | De fiets in de stijl van de andere hoofdvoertuigen (24-11): achtkantige buizen, een echt frame met kettingkast, spatborden en bagagedrager, wielen met spaken... |
| vehicle_boat.js | 257 | De kleine boten in de stijl van de andere hoofdvoertuigen (24-11): een romp met echte lijnen (dichtere stations, een bolle kimming met planken in twee tinten... |
| vehicle_bus.js | 364 | Stadsbus en midibus in de stijl van de Quaternius-voertuigen (24-11): afgeronde neus met een gebogen voorruit, een koepeldak met rondlopende rand, echte wiel... |
| vehicle_catalog.js | 159 | De voertuigcatalogus (#1460, 19-12): per echte voertuigklasse een eigen verzonnen model met een eigen merk- en modelnaam, in de GTA-aanpak: de silhouetverhou... |
| vehicle_farm.js | 237 | De Korenwolf M3 (maaidorser) en de Laadkabouter L45 (wiellader) opnieuw gebouwd (24-11) in de stijl van de Quaternius-voertuigen: geëxtrudeerde profielen met... |
| vehicle_fleet.js | 131 | De vloot (#1460, 19-12): welke auto rijdt of staat waar, volgens de verdeling in fleetdata.js (docs/VLOOT-VERDELING.md): de klasse per wijkprofiel, de kleur ... |
| vehicle_foodtruck.js | 68 | De opbouw van de foodtruck (24-11, voertuigen-weg), op de cabine en romp van de bestelbus (vehicle_van.js): een serveerluik met kader en planken erachter, ee... |
| vehicle_heli.js | 102 | De helikopter in de stijl van de andere hoofdvoertuigen (24-11): een gebogen staartboom, een gebogen kielvin met onderste vin en beschermpoot, een stabilisat... |
| vehicle_identity.js | 59 | Voertuigidentiteit: één bron per verhaalvoertuig (eigenaar 29-11: "voertuigen tussen de cutscene en de echte wereld zijn soms verschillend qua kleur"). |
| vehicle_kit.js | 166 | Gedeelde bouwstenen voor de opgewaardeerde bestelbus, ambulance, foodtruck en vrachtwagen (24-11, voertuigen-weg): afgeronde profielen en plattegronden, een ... |
| vehicle_lettering.js | 44 | Belettering op voertuigen (#1723): een blokletter van 5 pixels hoog als platte dozen op de flank, in de geometrie van het voertuig zelf (geen textuur, geen e... |
| vehicle_oplegger.js | 104 | De trekker-oplegger (#1723): een trekkende cabine met koppelschotel op het bakwagenchassis en een gesloten oplegger van 11,9 m die aan de achterkant scharnie... |
| vehicle_scooter.js | 186 | De step en de snorscooter in de stijl van de andere hoofdvoertuigen (24-11): afgeronde panelen (extrusies met afschuining), een beenschild dat om de benen va... |
| vehicle_shapes.js | 104 | Gedeelde bouwstenen voor de grote voertuigen (24-11, Quaternius-stijl: afgeronde grote vlakken met vaste facetten, egale kleuren): een afgeschuinde doos, een... |
| vehicle_train.js | 242 | Het rijtuig van de passagierstreinen (stoptrein, intercity en de tussenmodule) in de stijl van de Quaternius-voertuigen (24-11): een afgeronde cabine met sch... |
| vehicle_traits.js | 54 | De herkenbare onderdelen per catalogusmodel (vehicle_catalog.js `trek`): dakreling, uitlaten, koplamprand, ledstrip achter, bumperlip, spiegelkappen en kente... |
| vehicle_truck_variants.js | 120 | De vrachtwagenvormen op het bakwagen-chassis (#1460, 19-12): een vuilniswagen (achterlader met perskast, kiepbare vulbak en achterlifter, Verzonnen verhuisbe... |
| vehicle_truck.js | 320 | De bakwagen (24-11, voertuigen-weg), opnieuw gebouwd in de vormtaal van het Quaternius-autopakket: een afgeronde kantelcabine met een raked voorraam, echte w... |
| vehicle_van.js | 270 | De bestelbus, de ambulance en (onder de opbouw) de foodtruck, opnieuw gebouwd in de vormtaal van het Quaternius-autopakket (24-11, voertuigen-weg): een afger... |
| vehicle_wagon.js | 34 | De stationwagen (24-11, voertuigen-weg): de Quaternius-romp van de SUV (CC0, qcars.js), op wagenhoogte geschaald (hybridKey 'wagon' in models3d_vehicles.js),... |
| vehicle.js | 2518 | - |
| vehicle/boatspots.js | 345 | Waar mag een boot staan of varen? (#boot-spawn 21-11) Eén centrale regel voor ALLE bootspawns: een boot hoort aan een kade, steiger of haven, of op echt beva... |
| vehicle/boatwater.js | 496 | De boten: spawnen op het water, varen (wandel, vaarnet, voorrang) en aanleggen (#497). |
| vehicle/buspop.js | 194 | Buspopulatie (#497), uit vehicle.js gehaald: de streeklijnen op de grotere doorgaande wegen, de live-bussen (#395) en de dienstbussen (#160/#322). |
| vehicle/busstopai.js | 58 | Lijm tussen de verkeers-AI (traffic.js) en het halteren van een lijnbus (busstop.js, wens eigenaar 23-11). |
| vehicle/ditchsweep.js | 57 | A ditch is a trap for a car, not a line it can skip (owner: "sommige sloten kan de auto soms overheen rijden"). |
| vehicle/enter.js | 124 | #497: de instap- en vindregels van vehicle.js, als eigen pure module. |
| vehicle/entermarker.js | 73 | Kwaliteitsronde 0.70 (S11b, #1478): de markering van het voertuig dat E (of Y op de controller) pakt. |
| vehicle/heavyload.js | 32 | Zware lading (vettruck 23-11): de tankwagen van Us Mem Vet rijdt als een volle tankwagen en niet als een bestelbus met een tank erop. |
| vehicle/indicatoranchors.js | 168 | Waar de knipperlichten (richtingaanwijzers) van een voertuig zitten. |
| vehicle/nitro.js | 51 | Nitro "Bruis" (#1155, pakket 2 van de racevergelijking): een balk die je vult met lef (rakelings langs verkeer, driften, in de zuiging van een rivaal) en lee... |
| vehicle/pursuit.js | 78 | De achtervolger van een missie (M10, M22: de limo van missions.js spawnPursuer) op korte afstand: niet meer over de weg naar het dichtstbijzijnde wegpunt (da... |
| vehicle/roadfit.js | 142 | Past een auto tussen de gebouwen en door het water? (#1047, docs/VERKEER-AUDIT-21-11.md) De verkeers-AI mocht elke weg op die breed genoeg was (canUseRoad). |
| vehicle/rollenbank.js | 60 | De rollenbank van Henk (golf5-h3-racen): drie gemeten cijfers uit de echte afstelling van de speler, zonder testbaan: 0-100 km/u, topsnelheid en de remweg va... |
| vehicle/shotreact.js | 34 | Het verkeer merkt een schot of een knal (golf5-h5, audit npc-verkeer 4). |
| vehicle/traffic.js | 1494 | De verkeers-AI: pure pursuit over de kruispuntgraaf (#497). |
| vehicle/trafficstuck.js | 32 | Wanneer mag een vastzittend AI-voertuig uit de wereld (#1047, docs/VERKEER-AUDIT-21-11.md)? Een auto die lang tegen een obstakel staat, steeds op een doodlop... |
| vehicle/trailer.js | 140 | De aanhangerhoek van de gelede bus (#497), uit vehicle.js gehaald: de afstandssampled trail, de oplegger-relatie en de pose van de achterunit. |
| vehicle/tuning.js | 145 | De prestatie-afstelling van de speler (#497), uit vehicle.js gehaald: de snelheden, acceleratie, remkracht, rolweerstand en de draaisnelheid per voertuigsoort. |
| vehicle/turnarcs.js | 100 | Voorafberekende bochtbogen voor AI-auto's op kruispunten (#1049, #1047). |
| vehicle/twowheeler.js | 49 | De twee-wielerfysica van vehicle.js (#497): de motor leunt en doet wheelies/stoppies, de gewone fiets doet dat via bewegingsrules.js. |
| vehicledamage.js | 147 | Zichtbare voertuigschade (#205): zones, losse onderdelen en de fase van een voertuig. |
| vehicledoorcuts.js | 57 | Deurnaden in de carrosserie (#225, uitbreiding 23-11): één gedeelde regel voor alle voertuigen met openende deuren. |
| vehicledoors.js | 466 | Voertuigdeuren (#225): deurdefinities per voertuigtype, deurstanden, timing van in- en uitstappen, schade en losraken. |
| vehicledoors3d.js | 379 | Voertuigdeuren tekenen (#225): scharnierende of schuivende panelen op de carrosserie. |
| vehiclehit.js | 104 | A vehicle hits a pedestrian: how hard the body is thrown, how long it lies there and what is shown. |
| vehiclehooks.js | 11 | Haken die vehicle.js aanroept maar die in modules wonen die zelf vehicle.js nodig hebben (railway.js, parkedcars.js): zo blijft vehicle.js een bladmodule voo... |
| vehicleimpact.js | 49 | Botsmeldingen en het contactlogboek van voertuigen: leaf-module, zodat breakables.js geen cyclus met vehicle.js vormt (#108). |
| vehicleindex.js | 119 | #653: één ruimtelijke index voor de acteurs (voertuigen), zodat de verkeers-AI, de voetgangers en de dieren niet elke frame de hele world.vehicles-lijst lang... |
| vehiclelod3d.js | 236 | LOD's voor voertuigmodellen (eis eigenaar 23-11), aangesloten op het centrale LOD-systeem (docs/LOD-SYSTEEM-23-11.md): de opgave is die van de soort 'vehicle... |
| vehiclelook.js | 442 | De uiterlijk-tuning van een voertuig (epic Autotuning, #1155): lak-afwerking, strepen, stickers, velgen, spoiler, kit, dakdrager, verlichting, underglow, rui... |
| vehiclelook3d.js | 812 | Het beeld van de uiterlijk-tuning (epic Autotuning, #1155): vehiclelook.js zegt wat er op zit, dit bouwt het op een gebouwd voertuigmodel (models3d_vehicles.... |
| vehiclelookstore.js | 118 | Opslag van de uiterlijk-tuning per voertuig en de opgeslagen builds (epic Autotuning, #1155). |
| vehiclenames.js | 122 | Made-up makes and models (no real brands), with a Grunn wink. |
| vehiclepreview.js | 527 | 'farm' (farmpics.js: dier, gewasveld, werktuig, gebouw) hoort hier: zonder stond hij er niet in en viel elk boerderijplaatje door naar de voertuigbouwer, als... |
| vehicleregister.js | 113 | Het voertuigregister: één plek waar elk voertuigmodel (de `model.name` van vehicle.js) staat met wat het als spelobject kan. |
| vehicleverb.js | 30 | Het werkwoord van de E-hint bij een voertuig (prompts.js), puur en zonder DOM zodat scripts/verfijn_wereld_test.mjs het kan nalopen. |
| vehiclewear.js | 49 | Slijtage en variatie per voertuig (#1421): vuil, roestplekken en een plakker, deterministisch uit het voertuig-id. |
| vehiclewreck.js | 73 | Voertuig uitschakelen en de telling van door de speler gesloopte voertuigen: leaf-module, zodat railway.js en breakables.js geen cyclus met vehicle.js vormen... |
| venuelife.js | 98 | Kroegen, snackbars, cafés en kerken die open zijn (G44, #1499, besluit eigenaar 11-12): 's avonds en 's nachts muziek uit de cafés en groepjes ervoor, na slu... |
| verhaaldagboek.js | 74 | Verhaal > Dagboek (S7, #1479; koppelnotitie in docs/STORYRECAP.md punt 2): per gespeelde stap (diaryEntries) een tegel met beeld, titel en hoofdstuk, de nieu... |
| verhaalui.js | 331 | The pause menu's Verhaal section: Personages (everyone you have spoken to, from characters.js, with a turning model in the viewer; the others are one quiet l... |
| verkenpunten.js | 285 | #807/#825: de verkenlaag van de provincie, op de bestaande infrastructuur. |
| veroverdpanel.js | 271 | Veroverd (#414, #435): de gebieden die je hebt veroverd. |
| version.js | 5 | Overwritten by desktop/build.mjs with the release version. |
| vervoer.js | 224 | Vervoer (#1375, bijbel 28-11 deel 2 hoofdstuk 3): de loopbaan van bus, taxi en trein bij Noorderspoor. |
| viewanchor.js | 83 | De kijkanker (#1141): wat de minimap, de grote kaart en de kompasboog als "jij" tekenen. |
| viewdist.js | 105 | Zichtafstand: the view distance (m) per setting and what follows from it. |
| vignetprops3d.js | 138 | De props van de levende vignetten (vignetten.js): een picknickkleed, een wegwerpbarbecue, een rolkoffer, een bierkrat-achtig fietskrat, een terrastafel met s... |
| vignetten.js | 455 | Levende vignetten (v077, epic Wereld leeft, #1181): kleine, vaste tafereeltjes op de echte plekken van de stad. |
| vignetten3d.js | 53 | De props van de levende vignetten in beeld (v077, vignettenlive.js): de geometrie komt uit het propregister (propmodels3d.js propGeometry, gedeeld en eenmaal... |
| vignettenlive.js | 340 | Levende vignetten in de wereld (v077, epic Wereld leeft): de regels staan in vignetten.js (puur), dit zet ze neer. |
| visboek.js | 104 | Het visboek van de speler (#412): welke soorten hij ving, hoe zwaar de zwaarste was, waar en op welk watertype. |
| visboeklive.js | 102 | Het visboek van deze speler in de eigen opslag (gde-visboek-v1, #412): geladen bij de eerste vraag, vertraagd geschreven, samengevoegd met wat een tweede tab... |
| visboekui.js | 161 | Visboek (#412): het onderdeel Visboek van het pauzemenu. |
| visdata.js | 139 | De vis van de provincie (#412): de watertypen, de soorten en welke soort in welk water zit. |
| visibletimer.js | 13 | Een interval dat niet tikt zolang het tabblad of venster verborgen is (#1074): de permanente pollers van de overlays en panelen doen dan niets, en de eerste ... |
| vliegbasis.js | 238 | Vliegschool (#397): de eerste lessen, puur (geen DOM, THREE of wereld). |
| vliegschool.js | 945 | Vliegschool De Windwijzer bij Groningen Airport Eelde (#397), naast Rotor Roelf: twintig korte lessen met het vliegtuig (Kist Kees) en de helikopter (de Wiek... |
| vliegschoolrules.js | 668 | Vliegschool (#397): de lessen, de banen en het oordeel, puur: geen DOM, geen THREE, geen wereld. |
| vluchtroute.js | 33 | De straat reageert op gevaar (#1627, bevindingen 3 en 20): een voetganger die schrikt vlucht langs de stoep, niet over het asfalt onder het verkeer door, en ... |
| voertuigbediening.js | 277 | De bediening van voertuigen die je ziet en voelt (#442): een stuur dat meedraait op fiets, step en brommer, de ploeg en de aftakas van de trekker (T en G; de... |
| voertuigbekleding.js | 35 | De bekleding en wat er rondslingert in een voertuig, deterministisch per voertuig (#1460). |
| voertuigglas.js | 87 | De ruiten van voertuigen (#1460, eigenaar 19-12: "de ramen van auto's zijn niet doorzichtig, dus je kunt niet naar binnen kijken"). |
| voertuigwissel.js | 31 | LT + Y (besluit 14, 13-12): snel van voertuig wisselen. |
| voetbal.js | 1174 | - |
| voetbalagenda.js | 40 | De agenda van de voetbalcarrière in speldagen (#1108, ADR 0042): puur, geen DOM (scripts/voetbal_agenda_test.mjs). |
| voetbalai.js | 243 | De computerspelers van de voetbalwedstrijd (#981): puur, zonder DOM en zonder THREE (scripts/voetbal_test.mjs). |
| voetbalbal.js | 104 | De bal van de voetbalwedstrijd (#981): puur, deterministisch en zonder toeval in de natuurkunde (scripts/voetbal_test.mjs). |
| voetbalbeats.js | 76 | De verhaalbeats van de voetbalcarrière (#1112, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 2): puur, geen DOM (scripts/voetbal_beats_test.mjs). |
| voetbalbezit.js | 47 | Dunne adapter tussen de voetbalcarrière en Bezit (#1179, epic #1106; ontwerp docs/VOETBAL-CARRIERE-21-11.md hoofdstukken 7 en 8): puur, geen DOM (scripts/voe... |
| voetbalbod.js | 51 | Het verhaalbod met een keuze per rang (#1374): als een club van een hogere klasse de speler wil hebben (voetbaltransfers.offerFor) is dat een scène met een g... |
| voetbalcarriere.js | 616 | Het profiel en de regels van de voetbalcarrière (#1110, epic #1106, ADR 0042, docs/VOETBAL-CARRIERE-21-11.md): puur, geen DOM, geen THREE, geen opslag (scrip... |
| voetbalcarrierelive.js | 365 | De live-laag van de voetbalcarrière (#1110, ADR 0042): houdt het profiel van deze speler bij in de eigen opslag (gde-voetbalcarriere-v1, los van elke savegam... |
| voetbalcarriereui.js | 514 | The football menu (#1110, epic #1106), version 2 (ADR 0096): one sheet "Voetbal" with the choices Verder, Vrij spelen, Elftal, Training, Stand and Club (Club... |
| voetbalclub_bezit.js | 96 | Clubbezit als tak van Bezit (#1113, epic #1106, ontwerp docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 8 en docs/BEZIT-21-11.md): puur, geen DOM (scripts/voetbal_c... |
| voetbalclubnet.js | 153 | De clubberichten van Samen spelen (#1374 V7 en V8, #1380) over het gebeurtenissenkanaal van coopnet.js (k 'club'): voorstellen, antwoorden en overdrachten tu... |
| voetbalclubs.js | 52 | De clubs van de voetbalcarrière (#1107, epic #1106, ADR 0043): puur, geen DOM en geen THREE (scripts/voetbal_spelers_test.mjs). |
| voetbalclubsamen.js | 158 | Samen spelen op clubniveau (#1374 V7 en V8, besluit #1380): vrienden met een eigen club kunnen elkaar iets voorstellen. |
| voetbalclubsessie.js | 121 | Het gesprek tussen twee spelers over hun clubs (#1374 V7 en V8, #1380): voorstellen, antwoorden en de overdracht, boven op de pure regels van voetbalclubsame... |
| voetbalcoach.js | 57 | De coachwedstrijd van de Trainer (#1111, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 6): puur, geen DOM en geen THREE (scripts/voetbal_coach_test.mjs). |
| voetbalcommentaar.js | 197 | De commentaarmotor van de voetbalwedstrijd (epic voetbal-uitzending, 21-11): puur, geen DOM en geen THREE (scripts/voetbal_uitzending_test.mjs). |
| voetbalcommentaardata.js | 177 | Het commentaar van de voetbalwedstrijd (epic voetbal-uitzending, 21-11): twee verzonnen commentatoren, als data. |
| voetbalcommentaaromroep.js | 80 | De omroep en de humorronde van het voetbalcommentaar (#1179, 13-12): de verzonnen omroep Terpzender Sport en extra droge regels voor Hilbrand (h, verslaggeve... |
| voetbalcommentarycareer.js | 48 | Seizoens- en carrièreregels voor het voetbalcommentaar (#1179, epic #1106): Hilbrand (h) en Roelie (r) praten mee over het seizoen van de carrière: de ronde,... |
| voetbalcompetitie.js | 85 | De competitie van de voetbalsim in de Euroborg (#981): puur, geen DOM en geen THREE (scripts/voetbal_test.mjs). |
| voetbaldata.js | 20 | De teksten van de voetbalwedstrijd in de Euroborg (#981): commentaar van een verzonnen verslaggever en een opmerking van Oma Trijntje op de tribune. |
| voetbalextrarules.js | 171 | De aanvullende spelregels van de voetbalwedstrijd (epic voetbal-uitzending, 21-11): kaarten, blessures, wissels, strafschoppen en optioneel buitenspel. |
| voetbalfiguren.js | 25 | Gebakken mensen voor het voetbaldecor (#1115, beeld 24-11): het publiek langs de lijn en de trainende ploegen waren kale cilinders. |
| voetbalkarakter.js | 43 | De aansluiting van de voetbalsim op het personage (#981, #1005): de speler voetbalt als TESSA (zij komt van het platteland en voetbalt al sinds het dorpsteam). |
| voetbalkijken.js | 101 | De uitzending van Terpzender Sport (#1179, golf 9): een speler kijkt de wedstrijd als tv-uitzending zonder zelf te spelen. |
| voetbalmatch.js | 763 | De voetbalwedstrijd in de Euroborg (#981, Voetbal Sim Light): puur, zonder DOM en zonder THREE (scripts/voetbal_test.mjs, scripts/voetbal_botsim.mjs). |
| voetbalontwikkeling.js | 101 | Ontwikkeling van de speler in de voetbalcarrière (#1109, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 5): puur, geen DOM (scripts/voetbal_ontwikkelin... |
| voetbalparken.js | 97 | Voetbalparken uit de kaart en de lokale clubs (#1117, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 3b): puur, geen DOM en geen THREE (scripts/voetbal... |
| voetbalparkendata.js | 3 | Gebouwd door scripts/world/build_voetbalparken.mjs uit de kaartdata (alleen geometrie en plaatsnamen; niet met de hand bewerken). |
| voetbalplayers.js | 181 | Spelers en ratings van de voetbalcarrière (#1107, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 4): puur, geen DOM en geen THREE (scripts/voetbal_spel... |
| voetbalpoort.js | 17 | De dunne poort van de voetbalcarrière (#1112, epic #1106): vraagt de gedeelde ontgrendelpoort (unlockgate.js, #1131) of de wereld 'voetbal' open is. |
| voetbalpresentatie.js | 192 | De tv-presentatie van de voetbalwedstrijd (epic voetbal-uitzending, 21-11): puur, geen DOM en geen THREE (scripts/voetbal_uitzending_test.mjs). |
| voetbalpubliek.js | 182 | Het publiek langs de lijn van een dorpspark (#1115): kleur per figuur, een sprong bij een doelpunt (alleen als beweging mag). |
| voetbalregie.js | 143 | De tv-regie van de voetbalwedstrijd (epic voetbal-uitzending, 21-11): puur, geen THREE en geen DOM (scripts/voetbal_uitzending_test.mjs). |
| voetbalreis.js | 36 | Een uitwedstrijd als reis (#1117): een uitwedstrijd ver van je eigen park (de reisdag van de agenda, voetbalcarriere.js nextMatch travelDays 2) zet je niet m... |
| voetbalrules.js | 202 | De regels en afmetingen van de voetbalwedstrijd in de Euroborg (#981, Voetbal Sim Light): puur, geen DOM en geen THREE (scripts/voetbal_test.mjs). |
| voetbalsamen.js | 90 | Samen spelen bij de voetbalcarrière (#1114, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 11 en docs/COOP-GAST.md): puur, geen DOM en geen netwerk (sc... |
| voetbalscout.js | 56 | Scouting (#1374 V5): een speler op de transfermarkt toont zijn rating, maar zijn talenten en zijn plafond (potentieel) blijven verborgen tot je hem laat scou... |
| voetbalseason.js | 211 | Seizoenen, divisies, beker en Waddenbeker van de voetbalcarrière (#1108, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 3): puur, geen DOM en geen THRE... |
| voetbalseizoensim.js | 29 | Het seizoen uitrekenen (#1374 V4): alle resterende wedstrijden van dit seizoen in een keer laten uitrekenen, tot en met de seizoenseindronde (promotie, degra... |
| voetbalsponsors.js | 91 | Sponsors van de voetbalcarrière als parodiebedrijven die ook als panden in de wereld staan (#1118, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 7): p... |
| voetbalsportdag.js | 54 | De sportdag (#1374 V9): een keer per seizoen doet de club mee aan een sportdag van de streek: vier onderdelen (sprint, schieten, passen, conditie of dekken),... |
| voetbalstatus.js | 103 | De HUD-stand van de voetbalwedstrijd (#981): puur, geen DOM en geen THREE (scripts/voetbal_test.mjs). |
| voetbaltraining.js | 194 | De trainingsminigames van de voetbalcarrière (#1109, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 5): vijf korte oefeningen op het trainingsveld, puu... |
| voetbaltraining3d.js | 81 | De 3D-props van de trainingsminigames (#1109): kegels, hoepels, een doeltje met hoekdoeltjes, de bal en een aanvaller van een kegel. |
| voetbaltrainingrun.js | 161 | De uitvoering van de trainingsminigames (#1109): een korte oefening op het trainingsveld van je club, met de props uit voetbaltraining3d.js en de regels uit ... |
| voetbaltransfers.js | 267 | Transfers, AI-clubs en de clubkas van de voetbalcarrière (#1111, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstukken 6 en 7): puur, geen DOM (scripts/voe... |
| voetbaltvlayer.js | 29 | De tv-overlay van de voetbalwedstrijd (epic voetbal-uitzending, 21-11): een klein DOM-laagje boven de wereld met de ondertitel van het commentaar, de veldrad... |
| voetbalvingers.js | 60 | Voetbal, pakket "Vingers" (golf 4, balsporten): kleine pure regels voor het spelgevoel van de eigen speler, zonder DOM en zonder THREE (scripts/voetbalvinger... |
| voetbalwapen.js | 54 | Het clubwapen van de voetbalcarrière (Club-UI, ontwerp docs/ontwerp/CLUB-UI-24-11.md): een schild in de clubkleuren (shirt, accent, patroon uit voetbalclubs.... |
| voetbalworld.js | 119 | Wereld, beeld en geluid van de voetbalcarrière als pure gegevens en regels (#1115, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstuk 10): geen DOM en geen... |
| voicebank.js | 237 | De ene loader voor de voice-manifesten (audio/voicelines/<map>/manifest.json). |
| voiceprewarm.js | 46 | Stemmen vooraf laden (audio-audit 13-12, nr. |
| voicetiming.js | 39 | Stemtijden vóór het compileren van een scène (#731). |
| volumebody.js | 83 | Het eigen model (models3d_people.js) als lichaam voor kledingvolume.js (#1151): dezelfde doorsneden-interface (ctx.bone, ctx.points, ctx.cap, ctx.face) als d... |
| volumedefs.js | 190 | Kleding met volume (#1151): welk stuk uit de catalogus welk 3D-model krijgt en met welke maten. |
| vrachtbedrijf.js | 188 | The own truck business (#1575): buy a truck, upgrade and tune it in the garage, hire drivers who run the orders of the freight exchange for you, and service ... |
| vrachtbeurs.js | 211 | Freight exchange (vrachtbeurs, #1571): the dispatch board of the truck career. |
| vrachtgedrag.js | 108 | Weight, braking and reversing behaviour of the tractor with a semitrailer (#1572). |
| vrachtkonvooi.js | 117 | Convoy and trailer hand-over for Samen spelen (#1576, truck career). |
| vrachtkonvooinet.js | 237 | The transport of the truck convoy and the trailer hand-over (#1576): the rules are in vrachtkonvooi.js (pure), this file sends the messages over the existing... |
| vrachtkosten.js | 57 | Vrachtkosten (#492): wat één rit van de vrachtbijbaan kost. |
| vrachtmarkt.js | 125 | Vrachtmarkt (#492): de vrachtbijbaan kiest geen random klant meer, maar een contract met een type, een tarief per kilometer en een laad- en lostijd. |
| vrachtmodel.js | 82 | The view models of the three screens of the truck career (#1570 to #1576): the freight exchange (Beurs), the fleet (Wagenpark) and the convoy (Konvooi). |
| vrachtnav.js | 134 | Navigation for the truck run (#1574): follow a route (a list of points in world metres) and tell the driver what comes next: how far is left, when the next t... |
| vrachtplaces.js | 92 | Places for the truck career (#1571): real towns, villages and districts in Groningen, Drenthe and Friesland (constitution 2: real places are allowed), with a... |
| vrachtrijden.js | 174 | Driving and rest times of the truck driver, in an arcade version of the tachograph (#1573). |
| vrachtrit.js | 88 | The glue of the truck career (#1570 to #1574): plan one run from the freight exchange (which order, where to), and the per-frame step of the road (tachograph... |
| vrachtruimte.js | 426 | De laadruimte van busjes, vrachtwagens, foodtrucks en de kofferbak van auto's (#847): de pure indeling in voertuigcoördinaten (x naar voren, y omhoog, z naar... |
| vrachtruimte3d.js | 411 | De laadruimte van busjes, vrachtwagens, foodtrucks en de kofferbak van auto's, zichtbaar door een open of losse (achter)deur of klep (#847). |
| vrachtschermen.js | 112 | Vracht in beeld (#1687, #1630): het ritkaartje als scherm bij de start van een rit en een rand die donkerder wordt als de chauffeur moe is. |
| vrachtstaat.js | 77 | The state of the truck career of this player (#1570 tot en met #1576): the fleet with its drivers, the tachograph and the tank, the order he picked at the fr... |
| vrachtui.js | 133 | The three screens of the truck career (#1570 to #1576): Beurs (the freight exchange), Wagenpark (the fleet) and Konvooi, in the Loopbanen panel under the vak... |
| vrijgezellen.js | 118 | Vrijgezellenfeestjes (#403): een gezellig groepje loopt door de uitgaansgebieden, één in bruidsachtige kleding en de rest gek verkleed in hetzelfde thema (ha... |
| wachtkring.js | 12 | De wachtkring die nu staat (#963): hooguit één, die van de huidige missiestap (wachtprops.js zet en wist hem). |
| wachtprops.js | 276 | #963: wachten in een cirkel is geen leeg wachten meer. |
| wadplaten.js | 70 | De droogvallende platen van het Wad (#1460): deterministische zandplaten op de zeevlakken, op een afstand van de kust die bij het wad past. |
| wadplaten3d.js | 72 | De platen van het Wad in beeld (#1460, wadplaten.js): per zeevlak een InstancedMesh van lage zandschijven. |
| waitstep.js | 76 | Wachtstappen met uitleg (bugmelding eigenaar 29-11: "als je moet wachten tot het donker is kun je niks anders, maar zit je wel half in een missie; je moet ei... |
| wallet.js | 110 | The one write port for world.money (#1653). |
| wallpath.js | 33 | Bullets, thrown things and the aim assist all ask where a line first meets a building; a leaf so they need not import combat.js for it (import cycle, #108). |
| wandeling.js | 182 | Wandeling Winsum (the Pieterpad at Winsum): an activity that does NOT take over the player. |
| wandelrules.js | 78 | Wandeling Winsum (minigames batch 3, Pieterpad/Winsum): the rules of a walk along stamp posts (pure, no DOM, no THREE; node-tested in scripts/minigames3_test... |
| wandelstatus.js | 69 | De HUD-stand van de wandeling in Winsum (#985): puur, geen DOM en geen THREE (scripts/wandelhud_test.mjs). |
| wantedlevels.js | 200 | Wanted per star level (#43), pure data and rules. |
| wantedstate.js | 23 | The wanted state as one word (#43): 'rustig' (no stars), 'achtervolging' (stars, a unit sees you or just did) or 'zoeken' (stars, the units have lost you and... |
| wantedwhy.js | 73 | Why the police come (#391): a star that arrives without a word looks like bad luck. |
| wantedwhyicon.js | 56 | Het waarom van een ster als icoon naast de kaart (#1675, vervolg op #989): zonder tekst te lezen zie je of je een voetganger raakte, of een getuige belde, of... |
| wasm/graphwasm.js | 80 | A* over wegennetten in WASM (kern b, ADR 0076) voor routing.js (astar) en roadgraph.js (roadPathNear). |
| wasm/loader.js | 126 | Laadt de Rust-rekenkernen (wasm/, ADR 0076): feature-detectie, een synchroon opvraagbare stand en een belofte om op te wachten. |
| wasm/ref/path.js | 72 | JS-referentie voor de padkern (wasm/src/path.rs, ADR 0076), gebruikt door scripts/wasm_sim_test.mjs. |
| wasm/simwasm.js | 184 | De WASM-kant van de sim-kern (kern d, ADR 0076, docs/SIM-KERN-API.md): dezelfde stap als sim/kernel.js stepSim, maar in Rust. |
| water3d.js | 488 | #865: gebouwen die in het water staan (werelddata: de waterpolygoon ligt over de gebouwvoet). |
| waterdupes.js | 63 | The same water mapped twice (#231): OSM often has a lake both as a multipolygon and as natural=water (Hoeksmeer: two rows of 141 and 136 ha over each other),... |
| wateredge.js | 57 | #936/#949: de rand van het water. |
| waterindex.js | 563 | Spatial index over every water-polygon edge: fast any-polygon point tests (row-bucketed ray cast with per-polygon parity), nearest shore edge and ray distanc... |
| waterlevels.js | 758 | Water bodies, levels, depths, boat classes and the one water query (docs/PROVINCIE-PLAN.md 2.11, "Water"). |
| waterplekken.js | 284 | Iconische waterplekken (#23, #7): sluizen en sluisdeuren, de torens en huisjes van beweegbare bruggen, jachthavens, binnenvaarthavens met schepen, vuurtorens... |
| waterplekken3d.js | 112 | - |
| waterski.js | 374 | Waterskibaan Grunopark: a boat tows you along a 480 m stretch of the lake (the long straight of the Kardinge lake) on a 14 m rope. |
| watertones.js | 93 | The one source for how the water looks (#87, #181): water3d.js (the polygons' mesh near the player, city canals and the tiles' water alike) and the terrain s... |
| waymarkers3d.js | 151 | In-world markers of the active route that depend on how you travel (docs/PROVINCIE-PLAN.md 2.23): a station sign at the stations of a train trip, air rings w... |
| weapondrops.js | 147 | Wapens oppakken (issue #52): wat een neergeslagen ruziemaker laat vallen (roadrage.js) ligt op straat, draait zachtjes boven een gele ring, en gaat met E mee. |
| weapons.js | 59 | Leaf: the weapon table and its predicates (pure data). |
| weather.js | 459 | - |
| weatherlook.js | 136 | How the weather looks (issue #194): pure numbers on top of weatherstate.js, no THREE, no Math.random, so it can be tested and replayed from a seed. |
| weatherreaction.js | 122 | Passers-by react when the weather turns (sprint 22-11, a living world): the first drops, a clap of thunder, the sun that breaks through, fog rolling in. |
| weatherstate.js | 140 | The province's weather as a pure state machine (issue #19): no THREE, no world, no Math.random, so it can be tested and replayed from a seed. |
| webcount.js | 90 | Anonymous page-load count for the web version on GitHub Pages only (ADR 0055, owner decision 29-11). |
| webfullscreen.js | 12 | #1610 (audit2-platforms 8): volledig scherm in de browser en op de telefoon (de desktop-app heeft zijn eigen weg). |
| wedstrijdnet.js | 140 | De oogstwedstrijd tegen elkaar (#1380): wie in vijf speelminuten het meeste aflevert. |
| weerdag.js | 44 | Weer en dagdeel aan elkaar (issue #19): pure regels die het weer van de provincie op dezelfde zon zetten als de nacht (sunrules.js, dezelfde definitie als da... |
| weerlook.js | 133 | Visuele uitwerking van dag, nacht en weer over de provincie (issue #19). |
| weersmooth.js | 36 | Zachte overgangen voor weer en licht (#985): pure helpers zonder THREE, zodat scripts/weersmooth_test.mjs ze kan toetsen. |
| wegdekklank.js | 25 | Wegdek voor het geluid (#1651): wat je ziet is wat je hoort. |
| wegvlak.js | 33 | Is a point on the roadway: a carriageway, or the open middle of a junction? mapdata.js onCarriageway only knows the lanes (the centre line and half the road ... |
| werf.js | 167 | Scheepswerf De Kielhaal (#398): af en toe wordt hier een zeeschip te water gelaten. |
| werf3d.js | 167 | Scheepswerf De Kielhaal in beeld (#398): de helling, het schip dat erop ligt en van de kade glijdt, de plons en de watertong die over de kade spoelt. |
| werflive.js | 172 | Scheepswerf De Kielhaal in de wereld (#398): de agenda (evenementen.js, soort 'tewaterlating') zegt wanneer er een schip klaarligt, dit bestand laat het te w... |
| werkcruise.js | 74 | Werkcruise (#1633): de trekker houdt zelf de werksnelheid vast tijdens veldwerk, zodat je kunt sturen en kijken in plaats van gas te doseren. |
| werkgang.js | 110 | Werk op het land (#415): één taak van de boerderij als regels. |
| werkgids.js | 39 | Gidslijn (#1633): een lichte lijn op de grond langs het midden van de rij die je nu moet rijden, zodat je recht blijft zonder naar de cellen te turen. |
| werkgids3d.js | 34 | Gidslijn in beeld (#1633, meetkunde in werkgids.js): één plat lint op de grond, hergebruikt, dus geen nieuwe objecten per beeld. |
| werkkleding.js | 52 | Werkkleding (golf4-g2-npc, audit3 kleding B4): bij het begin van een dienst trek je automatisch de kleren van het vak aan, bij het einde heb je je eigen kler... |
| werkstof.js | 47 | Stof, kluiten en meeuwen bij veldwerk (#1633): wat een trekker op het land achter zich laat, als pure regel zonder THREE of klok. |
| werktuigen.js | 207 | Werktuigen achter de machines van de boerderij (#415, stap 2): ploeg, cultivator, zaaimachine, mestverspreider, spuit, maaier en een aanhanger, koppelen en o... |
| werktuigen3d.js | 316 | De werktuigen van de boerderij in 3D (#415 stap 2), laag-poly: ploeg, cultivator, zaaimachine, mestverspreider, spuit, maaier en aanhanger. |
| whatsnew.js | 48 | "Wat is er nieuw" after an update: the title screen opens the changelog when this install last ran another version. |
| wheelinstances3d.js | 135 | Vehicle wheels as instances: every car and bike keeps its own wheel meshes (spin, steer, skid marks read them) but they are taken off the render layer, and o... |
| wijkintocht.js | 353 | Intocht na een verovering (#704 epic, #705-#708, #716, #736): de wachtrij, de rust-poort, de stops uit de catalogus, de scenecatalogus (één bewezen wijk) en ... |
| wijkklussen.js | 43 | Klussenbord per wijk (#1671): de klussen die je ziet staan eerst bij de wijk waar je staat, daarna per wijk gegroepeerd en op afstand. |
| wijkstem.js | 45 | Wijken met een eigen stem (#1671): elke wijk heeft een toon, en wie er woont zegt dat. |
| wildlife.js | 2461 | Ambient trailer-parody wildlife: seagulls over the Diepenring, ducks and geese on the canals, pigeon flocks on the squares, the odd street cat, dogs out for ... |
| windmini.js | 35 | De windaanwijzer op de minikaart (#399): zolang je zeilt staat er een windpijl met streepjes in de hoek van de minikaart. |
| winkelkit.js | 199 | De winkelkit (issue #156): per winkeltype een eigen inrichting en uiterlijk, als data. |
| woningaanbod.js | 73 | Alle woningen te koop of te huur (#1409, golf 9): elk gebouw met een woonfunctie krijgt een vast aanbod, gedeterministisch uit zijn id, zijn grootte en zijn ... |
| woningbord.js | 46 | Het woningbord (#1409, golf 9): de lijst van woningen te koop of te huur rond de speler, met een detailkaart en de knoppen Kopen of Huren. |
| woningkaart.js | 58 | De kaartlaag Woningen (#1409, golf 13): woningen te koop of te huur als markers op het kaartscherm, plus de woningen van de speler zelf. |
| woningkaartdraw.js | 30 | Het tekenen van de kaartlaag Woningen (#1409, golf 13): canvas-kant van woningkaart.js. |
| woningmarkt.js | 169 | De woningmarkt van één speler (#1409, golf 9): welke woningen deze speler huurt of heeft gekocht via het bord van woningaanbod.js. |
| woonpalet.js | 16 | Zomerse kleurpaletten voor een woning (#1424, afgestemd met golf1-p08 Startwoning, #1409). |
| woonthuis.js | 46 | De hoofdwoning als thuis (#1409, golf 10, stap 4): de woning die een speler via het woningbord huurt of koopt en als "Hier wonen" kiest, wordt een thuis in h... |
| woonwarenhuis.js | 11 | Het woonwarenhuis van Grunn: een verzonnen naam zonder klankgelijkenis met een echt merk (constitution 2, besluit V6 van de kwaliteitsronde 0.70, #1483). |
| workers/farmesh.js | 423 | The pure side of the far LOD layer (farlod.js): from packed descriptors to vertex, colour and index buffers, no scene and no materials. |
| workers/mainslices.js | 38 | The one frame slicer of the game (v0.77 B2): work that has to stay on the main thread is queued here as a function or a generator and runs in slices inside t... |
| workers/pool.js | 323 | Generic worker pool (v0.77 B2, ADR 0075): task ids, priority, lanes, cancelling, backpressure, per-frame dispatch allowance, error handling and a fallback to... |
| workers/slicer.js | 100 | Frame slicer (v0.77 B2, ADR 0075): work that stays on the main thread is spread over frames in slices of a time budget, instead of one spike. |
| workers/tileprep.js | 64 | Tile preparation off the main thread (v0.77 B2): the pure part of TileWorld.addTileSteps that needs only the rows of one tile. |
| workers/workerstats.js | 32 | PERF_DIAG counters for work that leaves the main thread (v0.77 B2): how long the workers worked, how long the main thread waited for them and what stayed on ... |
| world.js | 149 | Shared mutable game state. |
| worldbuilder.js | 776 | The wereldbouwer (docs/PROVINCIE-PLAN.md 2.5): one generator that turns a source feature into the row the game holds, for every tile of the world. |
| worldcolormode.js | 31 | De stand van "Wereldkleur" (Instellingen > Beeld, 21-11): uit, subtiel (standaard) of drukwerk (sterker). |
| worldecho.js | 172 | De wereld kent je (G44, #1499, besluit eigenaar 11-12): na een bekende missie herkennen voorbijgangers je (ze roepen je naam en zeggen wat je deed, in een te... |
| worldedge.js | 205 | The edge of the world (docs/PROVINCIE-PLAN.md 2.24) for what the proefstrook touches: the Wadden coast at Eemshaven and the Eems towards Germany. |
| worldends.js | 204 | "Einde van de wereld": at twelve of the roads that run off the edge of the province's data (provinceworld.js, the road net's edge) something waits where the ... |
| worldevents.js | 430 | - |
| worldframe.js | 49 | Hand-placed coordinates written in the legacy (pre-RD) frame, converted to the world frame (RD New, rdnew.js) when the module loads. |
| worldgrade.js | 193 | De kleurgrading van de wereld (21-11, ADR 0040, issue "Wereldkleur"): een SUBTIELE, herkenbare kleurtaal die aansluit bij het designsysteem (zeefdruk): warme... |
| worldgrade3d.js | 47 | De THREE-kant van de wereldgrading (worldgrade.js, 21-11): past de parameters van dit beeld toe op het licht van de dag (computeLighting: saturatie, contrast... |
| worldlife.js | 266 | World life (21-11, epic "Wereld levend"): daily events and animal life in Groningen, per calendar day. |
| worldlife3d.js | 168 | World life (worldlife.js, 21-11): draws the daily events and animals with a fixed number of instanced meshes, no per-person objects; the bubbles are DOM thro... |
| worldlifeachievement.js | 36 | Wereld levend: de prestatie voor wie de dagelijkse evenementen van de stad ook echt ziet (#1181). |
| worldlifelines.js | 44 | World life (21-11): the short speech-bubble lines of the daily events as pure data (no imports, so scripts/voicelines_collect.mjs can read them in Node). |
| worldmarker3d.js | 274 | The in-world objective marker: one look for every kind of target. |
| worldpalette.js | 154 | De ene wereldpalet-module (21-11, ADR 0040): trekt de kleuren van de 3D-wereld SUBTIEL naar de vijf inkten van het designsysteem (papier, inkt, bordgroen, zo... |
| worldplaces.js | 137 | Places of the tile world (docs/PROVINCIE-PLAN.md 2.6: "wijken worden plaats + wijk"): the towns, villages, hamlets and their districts of the layers next to ... |
| worldscale.js | 11 | De ene bron voor de maten van de wereld (golf10, pakket 3 stap 9; docs/ART-DIRECTION.md 4.4). |
| wrakduiken.js | 53 | #839: drie duikplekken bij bestaande waterplekken in de Wadden/Lauwersmeer, met een wrak en één vondst per plek. |
| wrakduikenlive.js | 78 | #839: een duik bij een wrak is een korte, rustige scène: je ziet het wrak, je vindt één voorwerp en dat komt in je album. |
| wrakopruim.js | 47 | Opruimen van wrakken (#436): pure regel, zonder three.js of een wereld, zodat een test hem kan dekken. |
| zeeschepen.js | 133 | Zeeschepen op de Waddenzee, de Eems en de Dollard (#398): af en toe vaart er een vrachtschip, een containerschip, een tanker of een sleper voorbij, met versc... |
| zeeschip3d.js | 180 | Zeeschepen (#398): de romp en de opbouw van de low-poly zeeschepen en de sleper. |
| zeeschipvaart.js | 159 | Zeeschepen als eigen loopbaan (#438): loodsen bij Lauwersoog en de Eemshaven. |
| zeilbeeld.js | 33 | Het zeil leeft (#1636): wat de zeilregels al uitrekenen (helling, omslaan) zie je aan de boot en hoor je aan het zeil. |
| zeilrules.js | 218 | Watersport (#197): de regels voor zeilen met wind, de nieuwe bootsoorten (roeiboot, zeilboot, speedboot), zwemmen in open water en een regatta op het vaarnet... |
| zeilvaren.js | 196 | Zeilvaren in de open wereld (#197): een boot met model.zeil (zeilboot) vaart op de wind uit zeilrules.js. |
| zeilwedstrijd.js | 91 | Wedstrijdregels voor het zeilen (#1636): vlagen als donkere banen op het water, een startlijn met een vrije aanloop en een straf voor te vroeg over de lijn, ... |
| zeilwimpel3d.js | 108 | Het zeil leeft in beeld (#1636): de zeilboot kreeg nooit een mast (het is de bijboot-romp met een buitenboordmotor). |
| zijdingen_gebied2.js | 85 | De omkering, het hart, het ding en het bericht van de twee bogen uit missionsdata_zij_gebied2.js (#1383 stad, #1384 Westerkwartier en Gorecht), in het formaa... |
| zijdingen.js | 151 | Zijverhalen met een omkering, een hart en een ding (#1621, backlog AAA 13-12, vergelijk-zijverhalen G1, G3, G4, G7). |
| zitcam.js | 25 | De camera van wie zit (#1400). |
| zoektekst.js | 17 | Zoeken in een scherm (#435): de zoekvelden van Besturing en Spullen werken hetzelfde. |
| zomeravondreeks.js | 60 | De Zomeravondreeks (#1155, pakket 2): een ladder van vijf races op dezelfde racemotor (racers.js createRace) met een opklimmende tune-eis (tuningpurpose.js) ... |
| zomerstoringen.js | 68 | Zomerse spoorstoringen (#1631, G13): altijd zomer, dus geen gladde rails of sneeuw maar hitte en een tak na een zomerse bui. |
| zweefstand.js | 31 | Zweven vanaf een hoge plek (#1667): een korte, veilige glijvlucht met de zweefdoek, alleen vanaf minstens ZWEEF.minHoogte boven de grond. |
| zwembad.js | 347 | Zwembad Het Natte Papier (invented name) at the Papiermolenlaan: a small outdoor pool with a 25 m lane. |
| zwemstatus.js | 67 | De HUD-stand van het zwembad (#985): puur, geen DOM en geen THREE (scripts/zwemhud_test.mjs). |
