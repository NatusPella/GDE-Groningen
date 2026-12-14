# Feedback-hercontrole: tabel per hertest-issue (14-12-2026)

Gegenereerd uit `git log` (commits die #n noemen), `scripts/*_test.mjs` en `game/js/*` (testbestanden die #n noemen) en `CHANGELOG.md` voor alle 640 gesloten issues met label `hertest`. Zie [golf13-feedback-STAND.md](golf13-feedback-STAND.md) voor de uitleg en de beperkingen. "Wacht beeld" = de laatste comment zegt dat het nog niet in beeld of in het spel bekeken is.

| Aantal | Status |
|---:|---|
| 564 | aanwezig |
| 55 | zwak: alleen commit |
| 10 | geen nummer in commit |
| 10 | opgelost |
| 1 | zwak: alleen changelog |

| # | Titel | Commits | Test | Changelog | Wacht beeld | Status |
|---:|---|---:|---|---|---|---|
| #170 | Winkel-UI verbeteren: iconen per item, categorieën en een rustiger scherm (zoals Pang & Zo | 2 | garagepics_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #216 | Game feel: snelheids-FOV, hit-stop, sprongbuffer, rakelings-chip | 5 | benchstats_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #437 | Playtest 23-10 (4 spelers): boerderij en loopbanen | 24 | aaien_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #449 | Samen spelen: eigen voertuigen en panden meenemen in de wereld van een ander (bezorgen en  | 7 | coopbezit_test.mjs |  |  | aanwezig (code en test) |
| #451 | Samen spelen: tekstchat en voicechat (geen prioriteit; alleen als het makkelijk en gratis  | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #458 | Safehouses in bestaande gebouwen in plaats van een los huisje | 5 | safehuisplek_test.mjs |  | mogelijk | aanwezig (code en test) |
| #459 | Voertuigen: instappen via de deuren met animatie, op de juiste stoel, en bestuurders eruit | 10 | botdeur_test.mjs |  | mogelijk | aanwezig (code en test) |
| #461 | Sound: volume na het starten van een game | 2 | audio_volume_test.mjs |  | mogelijk | aanwezig (code en test) |
| #462 | Google AI Studio - Voices gebruiken? | 17 |  |  |  | zwak: alleen commit, geen test |
| #463 | Visuele audit playtestvideo 23-10: zeven beeldpunten (nachtverlichting, kale vlakken, prop | 30 | actoranim_test.mjs |  |  | aanwezig (code en test) |
| #464 | Samen spelen: echte serverbrowser (zoeken, filteren, sorteren, leeftijd, favorieten) | 4 | lobbyui_serverlijst_test.mjs |  | ja | aanwezig (code en test) |
| #465 | Speltekst: vier Engelse UI-termen (Kneel, Driver/Midrange/Putter, Grinds, Made with ♥) | 1 | text_audit_test.mjs |  | ja | aanwezig (code en test) |
| #466 | Naamgeving: nieuwe bestanden (23-25 okt) heten alsnog coop* | 3 |  |  |  | zwak: alleen commit, geen test |
| #467 | Audiobank: twee ongebruikte winterregels opruimen | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #468 | Werelddocumentatie loopt achter op de code (tegels, citymap, POI, provinciewater) | 2 |  |  |  | zwak: alleen commit, geen test |
| #469 | Kruispuntmodel leest de gestreamde provincietegels niet | 2 | junction_tiles_test.mjs |  | ja | aanwezig (code en test) |
| #470 | Twee safehouse-systemen naast elkaar (verhaal vs gebieden) | 2 |  |  |  | zwak: alleen commit, geen test |
| #471 | Gast: de boerderij groeit wél mee, de docs zeggen van niet | 1 |  |  |  | zwak: alleen commit, geen test |
| #472 | PERF-METING: de samenvatting spreekt de eigen vervolgen tegen | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #473 | Audiopieken op de hoofdthread (1945 ms en 88 ms) | 5 | audio_peaks_test.mjs |  | ja | aanwezig (code en test) |
| #474 | Docs: loopbaan, boerderij en vliegschool lopen achter op de code | 1 |  |  |  | zwak: alleen commit, geen test |
| #475 | personages.md is vóór de verhaalherschrijving blijven staan | 1 |  |  |  | zwak: alleen commit, geen test |
| #476 | Mevrouw Hoving krijgt geen naamkaart; storytext verwijst naar de oude naam | 1 | storydata_test.mjs |  | ja | aanwezig (code en test) |
| #477 | Verhaal: verouderde built-comment, dode Deel 4-data en een onjuiste kalender | 2 | calendar_test.mjs |  | ja | aanwezig (code en test) |
| #478 | Speltekst: "GO!" en "Perfect!" staan op het scherm | 1 | text_audit_test.mjs |  | ja | aanwezig (code en test) |
| #479 | Kleuren buiten de designtokens (tweede rood, blauw, losse hexen) | 2 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #480 | Menudocumentatie klopt niet meer na #430/#434 | 3 |  |  |  | zwak: alleen commit, geen test |
| #481 | 3D-modelbrief: echt merk als stijlbron en tegenstrijdige stijlregels | 2 |  |  |  | zwak: alleen commit, geen test |
| #482 | Twee testrunners: CI draait alleen de lichte set | 1 |  |  |  | zwak: alleen commit, geen test |
| #483 | Release: Android-versienaam blijft 0.35.0-android-test en de SHA-256-belofte klopt niet | 5 |  |  |  | zwak: alleen commit, geen test |
| #484 | Juridische teksten: "geen online", muziektellingen en "effecten zelf gesynthetiseerd" | 0 | muziek_telling_test.mjs |  |  | aanwezig (code en test) |
| #485 | Webversie heeft geen enkele test | 1 | web_shell_test.mjs |  | ja | aanwezig (code en test) |
| #486 | Samen spelen: eenspeler is nog geen sessie van één (visie en code lopen uiteen) | 1 |  | ja |  | aanwezig (code, changelog) |
| #487 | Tien audits draaien in geen enkele gate | 1 |  |  |  | zwak: alleen commit, geen test |
| #488 | stad.json kan echte winkelnamen bevatten; de render is niet gecontroleerd | 7 | stad_namen_test.mjs |  | ja | aanwezig (code en test) |
| #489 | Kiezelweek heet op vier plekken nog KEI-week (een echt evenement) | 2 |  |  |  | zwak: alleen commit, geen test |
| #490 | Tessa's stemprofiel in tts_cast.mjs zegt 'Groningse vrouw' | 1 |  |  |  | zwak: alleen commit, geen test |
| #491 | Werelddata: routeren over de stad/provincie-naad, één landspoor en drie bomen op de rijbaa | 4 | road_route_test.mjs |  |  | aanwezig (code en test) |
| #492 | GDE Light Sims: zeven lichte beroepsloopbanen en Samen spelen als ruggengraat (epic) | 87 | arcadeplane_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #493 | Geldcurve fase 1: mildere start, flitswaarschuwing en een hoger startbudget | 3 | flitspaal_test.mjs |  | ja | aanwezig (code en test) |
| #494 | Overspanning onder het Emmaviaduct: 1 weg onder de 4,2 m | 3 | clearance_audit_test.mjs |  | ja | aanwezig (code en test) |
| #495 | Drie controllertoetsen worden gelezen maar nooit verstuurd ('b', 'i', 't') | 14 | controller_menu_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #496 | Foutrapport 0.50.0: ontbrekende tegelpakketten, menu-404, treinrit-cap en oude meldingen | 6 | errorlog_test.mjs |  | ja | aanwezig (code en test) |
| #497 | Kernbestanden opsplitsen: missions, scene3d, vehicle en audio zijn te groot | 46 | audio_luisteraar_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #498 | World-stateobject: eigenaarschap is een afspraak, geen afgedwongen grens | 8 | world_eigenaar_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #499 | Specs lopen structureel achter op de code: een check die spec tegen code houdt | 4 |  |  | mogelijk | zwak: alleen commit, geen test |
| #500 | Samen spelen: world.player is een singleton door de hele code (geen speler-abstractie) | 35 | player_singleton_audit_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #501 | Twee sluimerende overspanningen: fietspad onder de Beneluxweg op 0,52 m en een laan naast  | 3 | clearance_audit_test.mjs |  | ja | aanwezig (code en test) |
| #502 | Playtest 25-10: provincie - vee en voetgangers op de rijbaan, en wat er verder opviel | 16 | barge_test.mjs |  |  | aanwezig (code en test) |
| #503 | Tekst op borden staat van achteren in spiegelbeeld (KARTBAAN IN ULRUM, SKATEPARK) | 3 | borden_test.mjs |  | mogelijk | aanwezig (code en test) |
| #504 | Kartstart: camera zit in het startbord en de prestatiekaart valt over de toetshulp | 1 |  |  |  | zwak: alleen commit, geen test |
| #505 | Ondertitel herhaalt de naam die de naamkaart al noemt | 1 |  |  |  | zwak: alleen commit, geen test |
| #506 | Landspoor wordt in de stad dubbel getekend: 150 van 1428 sporen liggen op de stadse track | 1 |  |  |  | zwak: alleen commit, geen test |
| #507 | Werelddata: ontbrekende tegels tussen Peize/Altena en de provincie (3,1 km omweg) | 1 |  |  |  | zwak: alleen commit, geen test |
| #508 | Tegelrand: de knip vervormt de rijbaan (5 bomen en 5 bochten op de kniprand) | 4 | tilegreenery_test.mjs |  | ja | aanwezig (code en test) |
| #509 | drive_audit: auto's botsen op een kluitje bij Kastanjelaan en worden van de rijbaan geduwd | 6 | crossing_path_test.mjs |  | ja | aanwezig (code en test) |
| #510 | Plataanlaan: fietspad onder een dek op 2,28 m (de strenge doorgangsregel ziet hem niet) | 2 | clearance_audit_test.mjs |  |  | aanwezig (code en test) |
| #511 | build_province los gedraaid hangt zonder foutmelding in cityCoverOf (koude stadscache) | 2 |  |  |  | zwak: alleen commit, geen test |
| #512 | Bootroute loopt 470 m over land sinds de wereld van 27-10 08:57 (vaar_route_water_test 9%) | 11 | overlaymerge_test.mjs |  |  | aanwezig (code en test) |
| #513 | road_route_test: één weg van de 2621 (12961 bij 3714,-1418) begint de route 133 m van de a | 2 |  |  |  | zwak: alleen commit, geen test |
| #514 | Betere eindschermen na missies | 1 |  |  |  | zwak: alleen commit, geen test |
| #515 | Playtest 27-10: vrij spelen van 1,5 uur (besturing, verkeer, waypoints en sfeer) | 21 | safety_cine_test.mjs |  |  | aanwezig (code en test) |
| #517 | Garage: een wrakke auto komt gratis heel terug (en een betaalde reparatie kan terugspringe | 2 |  |  |  | zwak: alleen commit, geen test |
| #518 | Spullen: je kunt niets opeten, en Enter op een kaart doet niets | 1 |  |  |  | zwak: alleen commit, geen test |
| #519 | Werkvoorraad na 0.54.0: wat klein en veilig is, wat groot maar afgebakend is, en wat op ee | 16 | bus_hobbel_test.mjs |  | ja | aanwezig (code en test) |
| #520 | Meelopen: de pauzebanner blijft staan en de spelklok springt terug | 7 | coopbestuur_proxy_pariteit_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #523 | Missieketen per groep: coopGroepSleutel wordt gelezen maar nooit gezet | 3 | bus_aanhanger_test.mjs |  | ja | aanwezig (code en test) |
| #524 | Stad ontpinnen: 109 hele-array-lezers terug naar tegelvragen of rasters | 5 | farlod_test.mjs |  | ja | aanwezig (code en test) |
| #525 | Samen spelen: plan voor de hele game in multiplayer (missies, menu's, toestemming en flows | 30 | bakeround_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #527 | Samen spelen: menu's terug naar een hub met drie stappen | 3 | samenhub_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #528 | Multiplayer first: altijd een online sessie, ontsnappen naar besloten, en je naam een keer | 5 | samenhub_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #529 | Eerste start: naam en meedoen in een keer vragen, en de keuze onthouden | 2 |  |  | ja | zwak: alleen commit, geen test |
| #530 | Eerste start: het scherm met naam en meedoen, plus de schakelaar in Instellingen | 6 | onlinestart_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #533 | Onzichtbare muren en de sluis waar je door de grond zakt (uit playtest 27-10) | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #534 | Pop-in van de wereld in de verte (LOD/streaming, uit playtest 27-10) | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #535 | Bussen hobbelen over de weg in plaats van te rollen (uit playtest 27-10) | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #536 | "Knielen" komt als opdracht langs zonder uitleg (uit playtest 27-10) | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #537 | Fietsen: leunen, wheelies en stoppies, dynamisch trappen en het skatepark (uit playtest 27 | 3 | fietsleun_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #538 | Waypoint bij het vliegveld staat op het veld in plaats van bij de ingang (uit playtest 27- | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #539 | Groene doorschijnende plaat bij garage Knalpot (marker/triggervolume als vlak getekend) | 1 |  |  |  | zwak: alleen commit, geen test |
| #540 | Camera raakt los van grote voertuigen (trekker, bus) of zit erin | 1 |  |  |  | zwak: alleen commit, geen test |
| #541 | Mobiel landschap (800x360): camera onder maaiveld en in de bebouwing | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #542 | Mobiel landschap: actieknoppen RENNEN/VUUR/HEF/REM over de minimap | 0 |  |  |  | geen nummer in commit, test of changelog: nog te lezen |
| #543 | Garage-draaischijf: wielen en schermen van Escapade en trekker als egale rode blokken | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #544 | Perron van station en Sauwerd 's nachts: egaal vlak zonder textuur | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #545 | Losse zwarte ring (fietswiel) zweeft op de klinkers op de Grote Markt | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #546 | Cutscenes M02/M18: arm in de gevel, leeg raam en los blauw buisje | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #547 | HUD in de auto: cabine van de Knakker mist voor- en zijruiten | 1 |  |  |  | zwak: alleen commit, geen test |
| #548 | Mobiel: plaatsnaamlabel en week-/berichtkaart over elkaar; 'Draai je toestel' dekt melding | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #549 | Kaart: pins en labels overlappen in de binnenstad en "0 van 5" valt over de iconen | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #550 | Hoogkerk: te weinig bebouwing (OSM/3BAG-bron ontbreekt) | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #551 | Boten: snelheid en een speedboot als ontwerpkeuze | 0 |  |  |  | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #552 | World: 28 velden zonder lezer opruimen (wel schrijvers) | 2 |  | ja |  | aanwezig (code, changelog) |
| #553 | Performance: lag spikes en vasthangers, en het laden/ontladen van de wereld | 22 | coopsolo_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #554 | Alleen spelen is een sessie van één (multiplayer in je eentje) | 11 | coopbestuur_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #555 | Heli of vliegtuig besturen crasht met 'figs.slice is not a function' | 2 | coopbestuur_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #556 | Start-sessie gaat standaard openbaar de lijst in; Enter in het naamveld geldt als toestemm | 2 | sessionboot_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #557 | Laadscherm kan op ~92% blijven hangen als de geometry-worker resultaten levert | 1 | geojobs_boot_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #558 | Iedere push-collaborator kan releases publiceren of assets vervangen zonder eigenaarsakkoo | 1 | publish_check_test.mjs |  | ja | aanwezig (code en test) |
| #559 | Alleen spelen: de metgezel volgt niet meer (volg-AI staat uit) | 2 | coopsolo_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #560 | Alleen spelen: controller gebruikt de coöpindeling (radio en toeter weg) | 3 | gamepad_live_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #561 | Zuinige modus wordt als trage GPU gelezen: resolutie zakt naar 50% | 1 | coopbestuur_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #562 | Nieuw spel (nieuwe plek) laadt na de reload de oude save | 3 | savegame_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #563 | Mislukte save bij Afsluiten/Herstarten wordt genegeerd: spel sluit en voortgang is weg | 2 | coopladen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #564 | Een spel verwijderen dat je nu speelt: de autosave maakt het binnen een minuut weer aan | 3 | coopladen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #565 | Gast die op een lege kaart Spel opslaan kiest, houdt een dode schrijfplek over | 3 | saveslotsui_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #566 | Checkpoint van een gast schrijft de schade van de heldenauto van de gastheer in de eigen s | 3 | coopsave_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #567 | Alleen spelen: 7/8/9 zet een eigen baken in de wereld | 2 | coopsolo_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #568 | De uitlegkaart Samen spelen verschijnt nooit meer | 2 | onboarding_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #569 | Alleen spelen schrijft elke minuut een volledige save (en synchroon bij Samen openen) | 2 | coopdeel_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #570 | Testrunner toont bij een falende test alleen de laatste 25 regels, waardoor de echte fout  | 1 | test_all_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #571 | Toegankelijkheid: aria-label op een kale span werkt niet; hub-stappen gebruiken tabrollen  | 2 | a11y_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #572 | Documentatie loopt achter: changelog 0.56.x, RELEASEN.md en de android-versie | 1 | release_docs_test.mjs |  | ja | aanwezig (code en test) |
| #573 | linux-release.yml mist de arm64-input: --arm64 faalt en Linux-ARM64 is onbereikbaar | 1 |  |  |  | zwak: alleen commit, geen test |
| #574 | Electron 45 vraagt electron-builder >= 26.18.1 (Windows-WER-helper); de open PR gaat naar  | 1 |  |  |  | zwak: alleen commit, geen test |
| #575 | Dependabot: drie open security-alerts en vier openstaande PR's afhandelen | 1 |  |  |  | zwak: alleen commit, geen test |
| #576 | CI test main niet en de release gaat niet langs de suite: een tag kan op een rode commit s | 1 | release_builds_test.mjs |  | ja | aanwezig (code en test) |
| #577 | Logo toont Grootste Diefstal Ever: Engels in spelerstekst (eigenaarsbeslissing) | 1 | logo_taal_test.mjs |  | ja | aanwezig (code en test) |
| #578 | Instellingen uit een nieuwere versie worden bij de eerste wijziging teruggezet | 2 | settings_toegankelijk_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #579 | Gast ziet onterecht 'Opslaan mislukt' als er niets te bewaren viel | 2 | savegame_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #580 | Alleen spelen: 'Meedoen' uitzetten meldt een besloten sessie met kamercode die niet bestaa | 1 |  | ja |  | aanwezig (code, changelog) |
| #581 | Oude meuk opruimen: oud startscherm en verweesde code | 6 | qa_start_test.mjs |  |  | aanwezig (code en test) |
| #582 | Hangende tegel-fetch of dode tile-worker bevriest de wereld zonder fout of time-out | 5 | geojobs_boot_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #583 | Openbare lijst publiceert de kamercode, en daarmee is het IP-adres van de host door iedere | 2 | coop/nodehost_lijst_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #584 | Sluiten van venster of tab bewaart niet | 1 | savegame_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #585 | De autosave-signatuur mist geld, dus sommige inkomsten worden nooit bewaard | 1 | savegame_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #586 | Rebind blijft actief als het pauzemenu met de rail-'Terug' sluit | 1 | spelmenu_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #587 | shell.openExternal krijgt elk URL uit de pagina, zonder scheme-allowlist | 1 | externurl_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #588 | Codebase-review kern/wereld: 2 midden- en 3 laagpunten | 1 | elevation_stream_test.mjs |  |  | aanwezig (code en test) |
| #590 | Codebase-review opslag/save: 3 midden- en 3 laagpunten | 1 | hengeltuig_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #591 | Codebase-review verhaal/missies: 2 midden- en 3 laagpunten | 2 | missions_591_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #592 | Codebase-review UI/invoer/audio: 1 midden- en 2 laagpunten | 1 | a11y_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #593 | Codebase-review desktop/tooling/CI: 8 midden- en 4 laagpunten | 1 | clipvideo_test.mjs |  | ja | aanwezig (code en test) |
| #594 | Kaart: "niet voor jou"-markering voor wegen weghalen | 1 | mapstyle_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #595 | Eigen sfeer per activiteit: één sfeersysteem voor alle activiteiten-UI's (uitbreiding #453 | 4 | activiteitensfeer_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #596 | Activiteiten-HUD: de gedeelde minigamebalk als sfeerdrager (en de drie borden die erbuiten | 2 | activiteitensfeer_test.mjs |  |  | aanwezig (code en test) |
| #597 | Golf (pitch & putt): bekakt clubhuis als eigen sfeer voor de golf-HUD | 2 | golfhud_test.mjs |  | mogelijk | aanwezig (code en test) |
| #598 | Discgolf-HUD: de mand, de wind en te veel knoppen in één balk | 2 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #599 | Padel-HUD: eigen blauw bord naast het systeem | 2 | activiteitensfeer_test.mjs |  |  | aanwezig (code en test) |
| #600 | Start, boot en laadscherm: één rustige, eerlijke eerste indruk | 1 | loadlogic_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #601 | Pauzemenu: vaste rail, rustig Overzicht en voorspelbare Q/E | 3 | alleenspelen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #603 | Telefoon: één plek voor berichten en kaarten die je terug kunt vinden | 3 | telefoon_berichten_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #604 | Instellingen en Cheats: één lijst met uitleg, zonder tab-doodlopers | 2 | instellingen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #605 | Besturing: van toetsenmuur naar naleesbaar kindscherm | 2 | besturing_overzicht_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #606 | Opgeslagen spellen: verwijderen, autosave en wat een gast bewaart | 2 | saveslotsui_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #607 | Te doen: dezelfde rij doet in Alles en Dichtbij iets anders | 1 | spelmenu_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #608 | Verhaal: Personages is een muur van vraagtekens en Veroverd een getal zonder woorden | 1 | personages_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #609 | Loopbanen + Visboek + Boerderij: de sfeerband werkt, de rust en de sfeer ontbreken elders | 1 | boerderijui_machines_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #610 | Spullen + Garage: draaihint voor één apparaat en een lijst vol lege vlakken | 2 | garage_draaien_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #611 | Prestaties + Foto's: tekst voor beeld, en dezelfde voortgang drie keer | 1 | fotomodus_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #612 | Over: de hele changelog in één luik, met een markering die alleen op het oude startscherm  | 1 | over_menu_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #613 | Hengelen-HUD: twee borden voor één hengel | 1 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #614 | Waterski-HUD: vijf getallen, geen baan | 2 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #615 | Zwembad-HUD: één balk met twee betekenissen | 2 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #616 | Regatta-HUD: de wind waait, de gast ziet niets | 1 | windmini_test.mjs |  |  | aanwezig (code en test) |
| #617 | Karten-HUD: de tussenstand als rij chips | 1 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #618 | Ringrace-HUD: een rood bord zonder icoon | 1 |  |  |  | zwak: alleen commit, geen test |
| #619 | Skatepark-HUD: de keten vecht met de balans | 2 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #620 | Klimtoren-HUD: de armenbalk in een tweede rood | 2 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #621 | Rondvaart-HUD: van generieke dienstbalk naar een kadebord met eigen sfeer | 2 | hud_kleuren_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #622 | Vliegschool: lesmenu als rapportkaart met eigen school-sfeer | 2 | hud_borden_622_626_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #623 | Vluchtdienst: torenbord met eigen sfeer in plaats van de generieke dienstbalk | 1 | hud_borden_622_626_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #624 | PvP-arena: teamkleuren en bord zonder eigen team of vorm | 1 | hud_borden_622_626_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #625 | Machinist: cabinebord met eigen treinsfeer, zonder losse blauwe hexen en flits | 2 | hud_kleuren_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #626 | Boerenwerk: werkbalkje zonder zakdoek-sfeer en met bracket-tekst als hint | 1 | hud_borden_622_626_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #627 | Kermis en reuzenrad: één Suikerspin-sfeer en één bord in plaats van twee kopieën | 1 | hud_kleuren_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #628 | Carbid: het schietbord heeft eigen kleuren buiten de tokens en een startkaart met brackett | 1 | hud_kleuren_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #629 | Heist: blueprint en panelen met een eigen Klusje-van-een-uur-sfeer, zonder handgeschreven  | 2 | heist_hud_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #630 | Duiven: HUD van de duivenmelker, met eigen sfeer, leesbare tags en een gast die meekan | 1 | hud_kleuren_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #631 | Bijbanen: één HUD-kaart met eigen sfeer per baantje, in plaats van de mission-kaart | 3 | coop/bijbaanrollen_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #632 | Cockpit-HUD's: bus, heli en vliegtuig elk een eigen sfeer binnen de tokens | 2 | cockpit_hud_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #633 | Overige uitjes: één gedeelde uitje-presentatie met per uitje een eigen sfeer | 1 | hud_kleuren_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #634 | Samen spelen: wachtkamer en sessies op de menu-set, met één toestemming en een leesbare li | 3 | coopui_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #635 | Startvangnet: skipCinematic niet geïmporteerd, dus undef_check (en CI) is rood | 2 | safety_cine_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #637 | TypeScript: besluit landen (ADR hernummeren + tooling) of intrekken; main is nog 100% JS | 1 |  |  |  | zwak: alleen commit, geen test |
| #638 | HUD-basis: zones, minimap, snelheidsmeter en de plekken waar het schuurt | 2 | hud_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #639 | Samen spelen: bootorde vastleggen — ADR 0022 en 0024 spreken elkaar tegen | 1 | sessionboot_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #640 | ADR 0017 (code in het Engels) herzien: regel is niet meetbaar en botst met 0018/0024 | 1 | naamtaal_test.mjs |  | ja | aanwezig (code en test) |
| #641 | ADR's herzien en aanvullen: 0004-uitvoering, 0006/dev-tooling en ontbrekende besluiten | 1 |  |  |  | zwak: alleen commit, geen test |
| #642 | Samen spelen: startknop, 'iedereen stoppen' en filmpje-overslaan zijn nog van de opener (A | 1 | coop/groep_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #643 | HUD-meldingen: één kaart per zone, maar de prestatiekaart en de telefoon doen hun eigen di | 1 | hud_kleuren_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #644 | Ondertitels en gesproken tekst: leesbaar naast de snelheidsmeter en onder de 12 px | 2 | hud_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #645 | Ontwerpsysteem: tokendrift en ongemeten woordbudgetten buiten de geteste bestanden | 1 | hud_kleuren_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #646 | Testketen: 12 coop-tests draaien nooit, 2 dubbele registraties, 82 bestanden zonder syntax | 3 | coop_licht_test.mjs |  |  | aanwezig (code en test) |
| #647 | Verhaaldata: [BEHOUDEN]-regels zonder opname falen niet in build_story_data --check | 2 | storydata_test.mjs |  | ja | aanwezig (code en test) |
| #648 | Specs en ADR's lopen achter op de code: versies, aantallen en verwijzingen | 2 | ketenacceptatie_test.mjs |  | ja | aanwezig (code en test) |
| #649 | Watermasker wordt synchroon en onbegrensd opnieuw gerasterd (5-25 ms hapering tijdens stre | 1 | tilewatermask_test.mjs |  | ja | aanwezig (code en test) |
| #650 | Eén gestreamde tegel is één onbegrensd FrameQueue-item: grote provincietegels blokkeren ee | 1 | tilechunk_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #651 | Performance wereld/streaming: 3 midden- en 3 laagpunten (spoorchunks, syncWater, prefetch, | 5 | loadstall_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #652 | Verkeers-AI bouwt per voertuig per frame een nieuwe padpolyline (25-55 duizend objecten pe | 2 | trafficpath_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #653 | Performance actoren/verkeer/AI: voertuig-buurtindex en frequenties (5 midden- en 2 laagpun | 7 | perfafrond3_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #654 | Performance missies/verhaal/minigames: elke frame duur werk (3 midden- en 4 laagpunten) | 6 | activityfilter_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #655 | Save-pad: gast herprobeert mislukte save elke frame; save en boot parsen 3-8x meer dan nod | 5 | guestsave_behavior_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #657 | Laadtijd: web wacht op de service worker en laadt 892 losse modules (12 MB) zonder bundel; | 7 | httpcache_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #658 | Performance rendering/GPU: schaduwmap en post-keten op vaste hoge stand, voetgangersmesh z | 5 | lrucache_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #659 | HUD blijft rekenen terwijl niets zichtbaar is: pauzemenu-gate ontbreekt en de promptzoeker | 2 | hudgate_test.mjs |  |  | aanwezig (code en test) |
| #660 | G-Music buffert bij elke start alle 34 nummers (~128 MB) terwijl er één speelt | 2 | gmusicpreload_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #661 | Performance UI/kaart: kaartoverlay hertekent elke frame terwijl de wereld stilstaat, plus  | 1 | hudmoney_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #662 | Verhaal: comprimeer de opening en maak het eerste speelbare moment < 3 minuten | 2 | cutscript_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #663 | Verhaal: M09 en M10 - halveer of onderbreek de lange langzame ritten | 1 | akte2_doelen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #664 | Verhaal: dicht het reisgat M12-M13 en maak de ruime timers een medaille-eis | 1 | akte1_doelen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #665 | Verhaal: één echte tegenslag en een kalenderteller naar het Ontzet | 1 | akte4_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #666 | Verhaal: geef M18 of M21 een keuze met een zichtbaar gevolg | 1 | akte4_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #667 | Bijbanen: splits in dienst en kantoorklus, met eigen HUD en Te-doen-groep | 2 | sidejobprofiel_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #668 | Bijbanen: laat het niveau ook variatie belonen, niet alleen rondes | 1 | loopbaan_balans_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #669 | Boerderij: maak de dagelijkse keuze centraal en de werkgang korter | 1 | boerderijdag_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #670 | Machinist: één actieve vaardigheid en conducteurskeuzes per dienst | 2 | machinistdienst_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #671 | Loopbaan: toon per vak de eerstvolgende stap en waar je die doet | 1 | loopbaan_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #672 | Medailles: één uitleg met bedrag en punten, plus de volgende trede in de uitslag | 2 | medailles_test.mjs |  | ja | aanwezig (code en test) |
| #673 | Activiteiten: een variant of vervolgdoel na de hoogste medaille | 1 | variant_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #674 | Loopbaan: geef de hoogste niveaus een zichtbaar, niet-geldelijk voordeel | 1 | loopbaan_teken_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #675 | Postgame en Fjord Frituur: herbalanceer de prijzen en maak de Fjord een investeringslus | 1 | endgame_economie_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #676 | Veroverd: eigen tab, eerstvolgende taken en een zichtbare catalogusregel | 2 | gebieden_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #677 | Te doen: neem alle 26 activiteiten op in de catalogus | 2 | activiteitencatalogus_test.mjs |  | ja | aanwezig (code en test) |
| #678 | Activiteiten: één startkaart met doel, medaille-eis, beloning en samen-status | 2 | activiteitencatalogus_test.mjs |  | ja | aanwezig (code en test) |
| #679 | Attracties: geef reuzenrad, snackketen, safehuizen en evenementen een doel en een aankondi | 1 | attractiedoelen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #680 | Hengelen: houd het uurloon in lijn met de bijbanen | 1 | vis_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #681 | Ommeland: één paspoort voor dorpen, eierballen, vondsten en evenementen | 1 | ommelandpaspoort_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #682 | Spelerstekst: verouderde aantallen (vliegschool 13 vs 20) en één woordenlijst, met een aan | 2 | spelerstekst_aantallen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #683 | Samen spelen: breid het coöp-aanbod in herhaalbare inhoud uit (banen en de 7 deels-activit | 3 | coop/bijbaanrollen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #684 | Samen spelen: positieve samen-kan-lijst en een eigen-plan-kaart voor gasten | 2 | coopstatus_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #685 | Samen spelen: maak de groepsbonus (1+1=3) zichtbaar in de beloning | 1 | groepsbonus_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #686 | Samen spelen: laat de groep stemmen bij verhaal-keuzes | 1 | coop/groep_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #687 | Samen spelen: laat een menu alleen de eigen speler pauzeren | 1 | coop/groep_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #688 | Activiteiten: één invoer- en stopconventie over alle spellen | 1 | stopconventie_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #689 | TTS-generatie via de LiteLLM-gateway in plaats van Google AI Studio en OpenRouter | 1 | tts_gateway_test.mjs |  | ja | aanwezig (code en test) |
| #690 | README: 'de desktopapp gebruikt geen internet' klopt niet met Samen spelen en live bussen | 1 |  |  |  | zwak: alleen commit, geen test |
| #691 | Juridische antwoorden (IARC, leeftijd, privacy) lopen achter op de altijd-online sessie | 1 |  |  |  | zwak: alleen commit, geen test |
| #692 | Besluit: documentatie deels Engels terwijl ADR 0017 Nederlands voorschrijft | 1 | docs_taal_test.mjs |  | ja | aanwezig (code en test) |
| #693 | Samen spelen-docs: spelershandleiding, Meedoen-default en rollen lopen achter | 1 |  |  | mogelijk | zwak: alleen commit, geen test |
| #694 | Verhaalcanon loopt achter: KALENDER, 00-OVERZICHT en M06-samenvatting | 1 |  |  |  | zwak: alleen commit, geen test |
| #695 | ONTWIKKELEN.md beschrijft een releaseproces dat niet meer bestaat | 1 |  |  |  | zwak: alleen commit, geen test |
| #696 | KANALEN.md is verouderd gegenereerd en niemand controleert het | 1 | kanalen_test.mjs |  | mogelijk | aanwezig (code en test) |
| #697 | Documentatie-ingang ontbreekt: docs-index, spec-verwijzingen en reviewmappen | 1 | docs_index_test.mjs |  | ja | aanwezig (code en test) |
| #698 | Besluit: UMCG en 'House of Groningen' in speltekst (constitutie 2) | 1 |  |  |  | zwak: alleen commit, geen test |
| #699 | Root- en procesdocumentatie: midden-/laagpunten uit de documentatie-review | 1 |  |  |  | zwak: alleen commit, geen test |
| #700 | Wereld- en systeemdocumentatie: midden-/laagpunten uit de documentatie-review | 1 |  |  | mogelijk | zwak: alleen commit, geen test |
| #701 | Samen spelen-detaildocumentatie: midden-/laagpunten uit de documentatie-review | 1 |  |  | mogelijk | zwak: alleen commit, geen test |
| #702 | Verhaal- en stemdocumentatie: midden-/laagpunten uit de documentatie-review | 1 |  |  |  | zwak: alleen commit, geen test |
| #703 | Specs, ADR's en FIRE-administratie: midden-/laagpunten uit de documentatie-review | 1 | fire_archief_test.mjs |  | ja | aanwezig (code en test) |
| #704 | Intocht: één lange cutscene per veroverde wijk (epic) | 2 | intocht_epic_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #705 | Intocht-fundament: betaal-haak, wachtrij, rust-poort en MOMENTS.veroverd | 1 | intocht_epic_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #706 | Intocht-camera: veroverTourShot met data-gedreven stops uit de catalogus | 2 | intocht_epic_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #707 | Intocht-content: 8-11 handgeschreven scènes per veroverbare wijk | 2 | cutpreview_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #708 | Intocht: eenmalig per save, herspeelbaar via Veroverd en in de preview | 2 | cutpreview_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #709 | Eerste bezoek aan een wijk: kaart, flyover en wijkFilm herzien | 1 | attention_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #710 | Veroverde gebieden heten 'Wijk 00' of 'Wijk 14' in titel, HUD en safehouse | 0 | gebieden_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #711 | Samen spelen: gast hoort een andere stem en ziet andere ondertiteltijden (own valt uit het | 0 | coopcut_test.mjs |  |  | aanwezig (code en test) |
| #712 | Samen spelen: filmpjes zonder script zijn host-only; gast ziet alleen balken of niets | 1 | coopcut_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #713 | Samen spelen: hostwissel of hostuitval midden in een scène breekt de scènereeks | 0 | coophostwissel_test.mjs |  |  | aanwezig (code en test) |
| #714 | Samen spelen: gast in menu, winkel of minigame mist de scène of springt erna | 0 | coopcut_test.mjs |  |  | aanwezig (code en test) |
| #715 | Samen spelen: scenepakket groter dan 32.000 tekens valt stil weg | 0 | coopcut_test.mjs |  |  | aanwezig (code en test) |
| #716 | Wijkterminologie: 66 buurtpunten versus 123 CBS-wijken — één keuze, één UI | 2 | intocht_epic_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #717 | Openingsmontage: hergebruiken als C00.1 of opruimen (besluit + docs) | 1 | cutscene_engine_docs_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #718 | Opening: anker de keuken en straat bij thuis en laat de stap niet na 40 s vallen | 1 | storyregie_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #719 | Finale: geen harde teleport naar de Grote Markt; fade en voertuig afhandelen | 1 | storyregie_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #720 | Activiteitenscènes: één gedeelde helper, één standaard en vier onthullingen | 2 | uitjescene_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #721 | Landmark-ontdekking: Kardinge, Suikerfabriek, Eemshaven en Vesting Bourtange missen een sc | 1 | landmark_ontdekking_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #722 | Vijf missies zonder eigen outro-regie: M06, M10, M21, M22, M24 | 1 | storyregie_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #723 | Cutscene-docs, preview en specs bijwerken na deze review | 1 | cutpreview_test.mjs |  | ja | aanwezig (code en test) |
| #724 | Tests: gast-kant van scriptscènes en de verover-intocht | 1 | cutgast_test.mjs |  | ja | aanwezig (code en test) |
| #725 | wijkHighlights kan bezienswaardigheden van een andere wijk tonen | 1 | wijk_highlights_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #726 | Nieuw spel wist de 'gezien'-lijst van wijken voor alle saves | 2 | savegame_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #727 | cutvervang is onbereikbaar en heeft geen gast-handler | 1 | coopcut_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #728 | Polsstok- en duifcamera gebruiken playCinematic als camerawrapper | 1 | cine_camera_take_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #729 | Cutscenes pauzeren de wereld en de speler niet (pause:true doet niets) | 1 | cine_pause_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #730 | Regiehoogten en acteurs staan op absolute z=0; op dijken, viaducten en wierden zakken scèn | 1 | cine_hoogte_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #731 | attachVoices rekt de scèneduur op ná compileScene: shots en cues lopen achter op de stem | 1 | voicetiming_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #732 | Landmark- en Ommelanden-scènes starten op topsnelheid, tijdens een race of in pigeonmode | 1 | cinematics_gates_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #733 | Stemmenbank laadt asynchroon zonder retry: een vroege of mislukte fetch maakt scènes stil | 1 | voicebank_retry_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #734 | Regie/techniek: bundel de 14 midden- en 2 laagpunten uit de cutscene-review | 3 | cinematics_regie_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #736 | Veroverlaag: geliefde buurten (Oosterparkwijk, Korrewegwijk, Selwerd, ...) zijn niet verov | 1 | wijkintocht_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #737 | M16-outro: kermis en dijk in één set — verkeerde plek, water en dagdeel | 1 | cutscenes_akte3_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #738 | M00-opening: trailerbeelden, naamkaarten en titelkaart ontbreken; klok start op 17:30 | 5 | cinematics_regie_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #739 | M21.4 is een dode scène: Tammo's dieptepunt komt niet in beeld | 1 | akte4_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #740 | M20.5 en M21.3 missen de klomp met briefje en de Escapade | 1 |  | ja |  | aanwezig (code, changelog) |
| #741 | Naamkaarten kloppen niet: Oma in M08.1, Durk & Douwe zonder kaart, Tessa/Tammo in C00.1 | 1 | cutscenes_akte1_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #742 | M11.5/M11.6: de nachtscène op de zandplaat heeft geen eigen regie | 1 | cutscenes_akte2_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #743 | M18.3: 54 s logboek-uitleg als talk tijdens de sluipstage | 1 | akte4_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #744 | Vijf te lange tekstscènes: M01 105 s, M16 96 s, M03/M08 85 s, M26 77 s | 1 | storydata_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #745 | `stage`-parameter wordt genegeerd in playStoryIntro/Outro | 1 | akte4_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #747 | Werelddata: vijf service-passages en vier ringwand-hits in de verse provinciebouw | 5 |  |  |  | zwak: alleen commit, geen test |
| #748 | Geïnstalleerde app crasht bij start: Cannot find module './guards.cjs' | 2 | blobschaduw_test.mjs |  | ja | aanwezig (code en test) |
| #749 | Opstart kan oneindig hangen: tegel-time-outs staan uit tijdens de boot en er is geen boot- | 5 | startroute_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #750 | Opstart wacht na het laadscherm op de Ommeland-plaatsing (208 tegels, 9,1 MB) vóór de eers | 5 | startroute_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #751 | Eerste-startvraag Samen spelen heeft geen time-out of escape: boot kan op 100% blijven sta | 2 |  | ja |  | aanwezig (code, changelog) |
| #752 | Voertuig-buurtindex wordt in de spellus nooit ververst: 200 rebuilds per frame en een stal | 2 | vehicleindex_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #753 | Weggeometrie-worker staat uit in de sparse wereld: alle 18.454 wegen worden op de hoofdthr | 2 |  | ja |  | aanwezig (code, changelog) |
| #754 | Elke gestroomde tegel herbouwt de routinggraaf (300 ms) en waterindex (70-90 ms) | 2 | tileworld_sparse_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #755 | Far LOD bouwt zijn basisindex nooit opnieuw: de verre stad verdwijnt na de eerste tegel | 2 | farlod_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #756 | Watermasker bakeert nooit op een machine met structureel dt boven 30 ms (zuinig-stand/30 f | 1 | tilewatermask_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #757 | Web: service worker precacht alle JS-modules en verdubbelt de eerste download | 3 | desktop_preload_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #758 | Story: de 5 Hz-verversing van currentStep is dode code (een tick wordt twee keer gebruikt) | 1 | perfafrond3_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #759 | Kaart in Samen spelen: pins maken de statische laag elke frame vuil (60 Hz in plaats van 1 | 1 | kaartlabels_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #760 | Bomen: de #651-throttle spaart alleen de matrices; de treesNear-query draait nog elke fram | 1 | perfrest2_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #761 | G-Music: preload wordt nooit gedisarmd, na een ronde staat alles weer op preload auto | 1 | gmusicpreload_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #762 | Geheugen: overlay-residenten en _roadsLive blijven de hele sessie hangen (ongeveer 100 MB  | 3 | streaming_gaps_test.mjs |  | ja | aanwezig (code en test) |
| #763 | TileStore: decoder-worker herstart eindeloos en een ontbrekend pack laat wachters voorgoed | 1 |  |  |  | zwak: alleen commit, geen test |
| #764 | Tegelwereld-tests: prefetchPoints is weggecommentarieerd en tileworld_sparse_test faalt op | 2 | country_vehicles_test.mjs |  | ja | aanwezig (code en test) |
| #765 | Passages #747-fallback opent dienstwegen die geen doorgang zijn: gat in de muur met een de | 2 | passage_thin_test.mjs |  |  | aanwezig (code en test) |
| #766 | Skûtsje-sprint: vaste startkade zonder runtime-guard; een verschoven wereldbouw laat je in | 1 |  | ja |  | aanwezig (code, changelog) |
| #767 | Verhaaltest-retry's maskeren einde-vanzelf: kartbaan/skatepark met dubbele finish, pitch&p | 1 |  |  |  | zwak: alleen commit, geen test |
| #768 | country_vehicles_test: retry op een warme map kan een koude-startregressie maskeren | 1 | country_vehicles_test.mjs |  | ja | aanwezig (code en test) |
| #769 | TileStore: een afgebroken load blijft cancelled; een nieuwe request erop settelt nooit | 1 | streaming_gaps_test.mjs |  | ja | aanwezig (code en test) |
| #770 | Laadscherm: de rAF-lus stopt zonder done te resolven als het element losgekoppeld is | 1 | loadlogic_test.mjs |  | ja | aanwezig (code en test) |
| #771 | Cutscene-vangnet kan een bewuste pause:true-scene in de eerste 2 s overslaan | 1 | safetywacht_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #772 | loadstall_test dekt alleen syncRoads, niet syncBuildings (broncheck #553) | 1 | loadstall_test.mjs |  |  | aanwezig (code en test) |
| #773 | CHANGELOG: TTS-regel staat onder [0.58.0] terwijl de commits na de tag zijn | 2 |  |  |  | zwak: alleen commit, geen test |
| #774 | Desktop httpcache: mtime-ETag kan bij gelijke grootte/millis stale data geven | 1 | httpcache_test.mjs |  | ja | aanwezig (code en test) |
| #775 | TTS-scripts: dode helpers en impliciete 24 kHz-sample-rate in kostenberekening | 1 |  |  |  | zwak: alleen commit, geen test |
| #776 | opnameronde_test: jobs.length/wacht.length op een JSON-object wordt undefined | 1 | opnameronde_test.mjs |  | ja | aanwezig (code en test) |
| #777 | Joingate: een derde kan zich voordoen als host en de gast naar een eigen kamer sturen | 4 | a11y_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #778 | Openbare host: join-verzoeken kunnen de host overbelasten (aanbiedingen leven 15 minuten) | 3 | streaming_gaps_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #779 | Kicken is alleen blijvend per token, niet per speler | 3 | coopnet_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #780 | Nieuw spel: dialoog belooft herstelkopie te bewaren, maar deleteSlot verwijdert hem | 1 | saveslotsui_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #781 | Instellingen: typewijziging van een bestaande sleutel in een toekomstige versie gaat verlo | 1 | settings_toegankelijk_test.mjs |  | ja | aanwezig (code en test) |
| #782 | Joingate/serverlijst: klokverschil > 2 min blokkeert aansluiten via lijst en join | 2 |  | ja |  | aanwezig (code, changelog) |
| #783 | Joingate: trage hostRoom kan één verzoek twee keer beantwoorden; gateHandles groeit | 3 | net_joingate_test.mjs |  | ja | aanwezig (code en test) |
| #784 | Autosave-retry kan in een andere tab een gewist slot herscheppen | 1 | savegame_test.mjs |  | ja | aanwezig (code en test) |
| #785 | Politie-achtervolging stopt elke frame bij LOS-budget: early return slaat pursuit/movement | 1 | perfafrond_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #786 | Bomen: gestreamde bomen verschijnen pas na >8 m beweging (treeSyncDue mist tile-stream) | 2 | perfrest2_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #787 | Voertuig-geoCache (LRU): geëvicteerde bodygeometrie wordt nooit gedisposed (GPU-lek) | 1 |  | ja |  | aanwezig (code, changelog) |
| #788 | Voetganger-template-LRU: refcount wordt alleen door voetgangers teruggegeven (lek bij ande | 1 |  | ja |  | aanwezig (code, changelog) |
| #789 | pubStaticSig niet geïnvalideerd bij wereldwissel: stale missie-HUD na boot-load | 1 | pubstatic_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #790 | Wijkkaarten (#726) vallen buiten stateSignature: nieuwe kaart triggert geen autosave | 1 | savegame_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #791 | resolveDeadlocks-index mist randstrook van de oude scan (tegenliggers 28,6-30 m) | 1 | perfscan_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #792 | Adaptieve schaduwmap kan heen-en-weer flippen zonder hysterese (hitch per opstap) | 1 | streaming_gaps_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #793 | framecap rekent met 60 Hz op 120/144 Hz-schermen (zuinige modus meet te weinig wacht) | 1 | framecap_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #794 | Ommeland-solids 4 Hz: nieuwe propjes zijn tot 250 ms niet botsbaar | 2 | perfafrond_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #795 | Joingate: hostsleutel in de aankondiging bindt het join-antwoord aan de host (#777-vervolg | 8 | coopcheck434_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #796 | Opruimpaden buiten disposeObject geven gedeelde person- en voertuiggeometrie niet terug (# | 4 | blobschaduw_test.mjs |  | ja | aanwezig (code en test) |
| #797 | Trailer: props van acteurs worden tot sessie-einde vastgehouden (clearShot dispost niet) | 1 | opruimpaden_test.mjs |  | ja | aanwezig (code en test) |
| #798 | Restgevallen bugronde #748-#796: #781 enum-waarde, #784 slotwissel, #779 kick-race en late | 1 |  |  |  | zwak: alleen commit, geen test |
| #799 | Testgaten en CI-robustheid na de bugronde: bootclaims, streamingpaden en Windows-CRLF | 1 | lineendings_test.mjs |  |  | aanwezig (code en test) |
| #800 | Gameplay: moeilijkheidskeuze en een heldere, minder extrinsieke progressielaag (punten 5 e | 9 | activiteitlaag_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #801 | UX/onboarding: prompts op eigen tempo, touch-hints en stuurgevoeligheid (punten 27, 33 en  | 3 | cardlog_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #802 | Toegankelijkheid: schermnarratie voor menu's, HUD en kaart (punt 42 uit de UX-top100) | 2 | narration_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #803 | Beeld en stijl: leesbaarheid en UI-consistentie rechtzetten (punten 48-49 uit de UX-top100 | 3 | hud_kleuren_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #805 | Mobiele port afmaken: pauzemenu staand en aanraakbediening (punt 60 uit de UX-top100) | 6 | touch_wiring_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #806 | Netwerk en platform: PvP-latency en zwakke hardware onderbouwen (punten 66, 68 en 69 uit d | 3 | netlatency_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #807 | Verkenning: na de stad levert de lege provincie te weinig bestemmingen op (punt 74 uit de  | 2 | verken_dichtheid_test.mjs |  |  | aanwezig (code en test) |
| #808 | Steam-winkelpagina: verhaaltekst verouderd en privacyclaim klopt niet met Samen spelen (pu | 2 | steam_test.mjs |  | ja | aanwezig (code en test) |
| #809 | Ontwerpbesluiten beeld: Samen-spelen-kleuren en een focusstijl (#803-rest) | 1 | controller_menu_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #810 | Routekwaliteit: twee vaste paren in de verse provinciebouw zijn 1,4-1,7x de kortste weg | 2 | route_quality_test.mjs |  | ja | aanwezig (code en test) |
| #811 | Samen spelen: 1+1=3 uitleggen vóór de start (wachtkamer en startkaart) | 2 | lobby_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #812 | Kiekdoar: nieuws bij ontsnappen aan de politie en een nieuw snelheidsrecord | 1 | kiekdoarregels_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #813 | Te doen: Begin hier met telling en de drie dichtstbijzijnde dingen | 1 | todo_begin_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #814 | Falen kost niets: zeg dat in de faalmelding | 1 |  | ja | mogelijk | aanwezig (code, changelog) |
| #815 | Kaart-hover: noem doel plus medaille-eis en beloning | 1 | mapstyle_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #816 | Attracties: volgende medaille-trede in de uitslag (#672-vervolg) | 1 | medailles_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #817 | Attracties met eigen eenheid: volgende medaille-trede in de uitslag | 1 | medailles_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #818 | Kiekdoar reageert op overvallen en gewonnen races | 1 | kiekdoarregels_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #819 | Samen spelen: ontspannen rondvaart als passagier en een eigen-plan-tip bij host-only bijba | 1 | coopgast_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #820 | Herkenningspunten-album: kerken, molens en borgen in de provincie een doel geven | 2 | herkenningspunten_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #821 | Overzicht: één blok 'Je voortgang' dat de drie lussen in gewone taal naast elkaar zet (#80 | 2 | todo_ui_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #822 | Musuem roof - weg varen met de boot. | 1 | heistboot_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #823 | In het ommeland als je langs een trekker rijd ga je van 100 Naar 0. | 1 | country_trailer_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #825 | Kaart: provinciestreken per speler visueel verbergen en via uitkijkpunten onthullen | 1 | verken_ontdekking_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #826 | Mobiel: aanraakknoppen <44 px, HUD-overlap en tekst onder 12 px (punten 38/48) | 4 |  | ja |  | aanwezig (code, changelog) |
| #827 | Input-latentie: p50 35 ms / p95 85 ms gemeten; budget en verbetering (punt 34) | 1 |  | ja |  | aanwezig (code, changelog) |
| #828 | Mobiel landschap: voertuignaam onder Instappen en wapentekst 10 px | 1 |  | ja |  | aanwezig (code, changelog) |
| #829 | Moeilijkheidscurve: M06/M20/M26/M30 uitschieters en oscillatie (punt 6) | 1 | missioncurve_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #830 | Dominante geldroute: korte missies betalen per stap veel meer (punten 10/13) | 1 | klusloon_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #832 | Eerbetoon: het laatste bankje van Grunn, Beppes huis en een in-herinnering-kaart in de aft | 11 | beppe_garden_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #834 | Kaart: ook bijbanen en overige iconen van onbekende streken verbergen | 4 | verken_ontdekking_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #835 | Streekuitdaging met eigen vervoer (Wadden of Hogeland) | 1 | streekuitdaging_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #836 | Snel waypoint en taxi-app als diëgetisch reizen | 2 | snelwaypoint_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #837 | Onderdelenjacht: één unieke auto laten bouwen | 3 | onderdelen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #838 | Heat: kleding wisselen en spuiterij met cooldown | 1 | heatcooldown_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #839 | Wrakduiken en schatten in de Wadden en Lauwersmeer | 1 | wrakduiken_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #840 | Weer: visuele polish (plassen, regenboog, wind) | 1 | prestaties_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #841 | Eerste-dag-checklist in het spel | 1 |  | ja |  | aanwezig (code, changelog) |
| #845 | Automatische navigatie: de afwisseling missie <-> side-activiteit terugbrengen | 3 | akte2_doelen_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #847 | Interieur-gaten: vliegtuig, boerderijmachines en gelede bus-achterwagen (en trekker/heli/b | 34 | bootinterieur3d_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #848 | GTA6-lijn: Hogelandrit, wrakduiken en onderdelen vindbaar maken | 1 | gta6_vindbaar_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #849 | Vlieg-HUD: instrumentenpaneel staat linksboven en deels buiten beeld | 0 | hud_layout_test.mjs |  |  | aanwezig (code en test) |
| #850 | Aanraak: vliegtuigpaneel ligt onder de knoppen en de labels zijn 8 px | 3 | hud_layout_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #851 | Vliegtuigmodel: de vleugel snijdt horizontaal door de cockpitkap | 0 | plane_fixes_test.mjs |  | ja | aanwezig (code en test) |
| #852 | Vliegtuig: blobschaduw staat op vlieghoogte in plaats van op de grond | 0 | plane_fixes_test.mjs |  |  | aanwezig (code en test) |
| #853 | Vliegtuigwielen zweven 5 en 28 cm boven de grond | 1 | plane_fixes_test.mjs |  | ja | aanwezig (code en test) |
| #854 | Vliegschool-bord overlapt de klok/datum tijdens het vliegen | 0 | hud_layout_test.mjs |  |  | aanwezig (code en test) |
| #855 | Radio-ondertitel loopt over het vliegtuigpaneel en de linkerkolom/minimap | 0 | hud_layout_test.mjs |  |  | aanwezig (code en test) |
| #856 | Kist Kees staat bij aanvang niet op Eelde (despawn/initialisatie) | 0 | plane_fixes_test.mjs |  | ja | aanwezig (code en test) |
| #857 | In het vliegtuig zegt de voertuignaam "VOERTUIG" met een auto-icoon | 0 | vliegtuigprops_test.mjs |  |  | aanwezig (code en test) |
| #858 | C00.3 (verhuisdag): camera klapt op Tessa's rug en op de auto in de eerste minuten | 0 | cutscript_test.mjs |  |  | aanwezig (code en test) |
| #859 | Keuken C00.2: Tessa zit met een stuurhouding (armen wijd, handen zweven) | 0 | cutscript_test.mjs |  |  | aanwezig (code en test) |
| #860 | C00.3: matras blijft zweven als de Escapade wegrijdt | 0 | cutscript_test.mjs |  |  | aanwezig (code en test) |
| #861 | Acteurs lopen in cutscenes dwars door geparkeerde voertuigen | 0 | cutscenes_akte4_test.mjs |  |  | aanwezig (code en test) |
| #862 | Cutscene-voertuigen rijden niet over de weg | 0 | cutscenes_akte1_test.mjs |  | ja | aanwezig (code en test) |
| #863 | Cutscene-fietsers: rechte banen (water/bebouwing) en blijven stilstaan in rijpose | 0 | cutscenes_akte2_test.mjs |  |  | aanwezig (code en test) |
| #864 | Gedragen props zweven voor de borst; kermiskarren zijn volledige auto's | 0 | cutscenes_akte3_test.mjs |  | ja | aanwezig (code en test) |
| #865 | Gebouwen staan in het water (Meerstad, Eemshaven, Blauwestad) | 0 | tilewatermask_test.mjs |  | ja | aanwezig (code en test) |
| #866 | Weer/decals: mist 0.7 maakt het hoogbeeld 100% wit; natte plekken lezen als olie; bloedtap | 0 | weatherlook_test.mjs |  |  | aanwezig (code en test) |
| #867 | Doel-HUD (zone G) wordt op 1024x768 128 px breed en kapt de opdracht af | 0 | hud_layout_issues_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #868 | Menu-, kaart- en telefoontekst onder de 12px-vloer | 0 | hud_layout_issues_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #869 | Besturing: de actie-uitleg wordt met '…' afgekapt | 0 | hud_layout_issues_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #870 | Straatpraat-bubbels en naamkaarten kunnen buiten de viewport staan | 0 | hud_layout_issues_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #871 | Samen spelen op klein scherm: hub en wachtkamer vallen achter de onderrand (geen scrollbal | 0 | multiplayer_layout_test.mjs |  | ja | aanwezig (code en test) |
| #872 | Samen: ping- en naamlabels kappen af bij lange namen | 0 | multiplayerlabels_test.mjs |  |  | aanwezig (code en test) |
| #873 | Samen: spelerslijst (Tab) kapt af op lage en smalle schermen | 0 | multiplayer_layout_test.mjs |  |  | aanwezig (code en test) |
| #874 | Samen: wachtkamer met veel spelers (15 kick-knoppen, één lange namenzin) | 0 | lobby_test.mjs |  | mogelijk | aanwezig (code en test) |
| #875 | Samen: wedstrijd-/PvP-kaart dekt op lage schermen de HUD | 0 | multiplayer_layout_test.mjs |  |  | aanwezig (code en test) |
| #876 | Vliegtuigpaneel overlapt de toetshint-regels | 0 | hud_layout_issues_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #877 | Aanraak-vlieg-HUD (800x360): doel, ondertitel en vliegschoolbord overlappen zone C; paneel | 0 | hud_layout_issues_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #878 | Werelddata: natte gebouwen weglaten/verplaatsen en auditdrempel provincie naar 0 (vervolg  | 0 | derive_wetbuildings_test.mjs |  | ja | aanwezig (code en test) |
| #880 | M15-spandoek: tekst afgekapt en doek zakt door de grond na de landing | 0 | vliegtuigprops_test.mjs |  |  | aanwezig (code en test) |
| #881 | Aanraak-vlieg-HUD staand (360x800): bord, paneel, kolom en ondertitel overlappen | 0 | hud_layout_issues_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #882 | Taxi: tijdens de rit is er geen taxi te zien, alleen een progressbar en skip-knop | 21 | ridepath_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #883 | Gras ligt op sommige plekken over de weg (o.a. bij Visvliet) | 3 | grass_road_depth_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #884 | De brug naar Friesland bij Visvliet is doorzichtig | 2 | bridge_all_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #885 | Grenslijnen op de mini-map trillen heen en weer | 0 | mapborders_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #886 | Uitkijkpunt-iconen zijn platgedrukte ovalen | 0 | mapicons_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #887 | Kaart-hover toont Warffum bij de Waddeneilanden | 0 | kaartlabels_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #888 | Veroverde gevaarlijke buurten blijven gevaarlijk | 0 | bus_handling_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #889 | HUD- en UI-teksten zijn selecteerbaar (blauwe highlight) | 0 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #890 | First person valt terug naar third person na uitstappen | 0 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #891 | Moeilijkheid is te moeilijk te vinden | 1 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #892 | Garage: teksthiërarchie rechtsonder en voertuigen overlappen de besturinghints | 1 |  | ja |  | aanwezig (code, changelog) |
| #893 | Instellingen: preset-switch en naamgeving Laag/Gemiddeld/Vlot/Hoog kloppen niet | 1 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #894 | Instellingen: Besturing is een onoverzichtelijke chaos | 1 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #895 | Cheats-menu: uitleg pas zichtbaar na klikken | 2 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #896 | Escape-menu: Spel > Overzicht is te vol; volume en losse info horen daar niet | 0 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #897 | Escape-menu: Spel > Spelen hoort bij Instellingen | 0 | instellingen_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #898 | Voortgangspercentage van de game zichtbaar maken | 0 | progress_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #899 | Kaartontdekking: onbezochte gebieden echt uitgrijzen | 0 | buildonly_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #900 | Kaart: één zoomniveau voor het unlocken van een gebied | 0 | gebieden_kaart_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #901 | Kaart: randen van Friesland, Drenthe en Duitsland tonen en pan beperken | 0 | kaartkader_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #902 | Uitkijkpunten: hovercontext en uitleg waarom je erheen gaat | 0 | verken_ontdekking_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #903 | Samen spelen-scherm: flinke visuele overhaul | 0 | coopspelers_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #904 | Verhaal > Opdrachten/Personages/Aanwijzingen: AAA-UI | 0 |  | ja |  | zwak: alleen changelog, geen test |
| #905 | Loopbanen: AAA-UI | 1 |  | ja |  | aanwezig (code, changelog) |
| #906 | Veroverd: AAA-UI | 3 | gebieden_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #907 | Activiteiten: AAA-UI | 3 | todo_ui_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #908 | Spullen: AAA-UI | 2 |  | ja |  | aanwezig (code, changelog) |
| #909 | Prestaties > Alles: overzichtelijk maar saai; visueel aantrekkelijker | 2 | menu_issues_062_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #910 | Foto's: lege staat met alleen uitleg onder Meer opties | 1 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #911 | Escape-menu: informatiearchitectuur en vindbaarheid grondig herzien | 3 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #912 | Missie-overzicht is onoverzichtelijk door aktes en 'deel 4' | 0 | bezitlive_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #913 | Missienummers mogen weg uit de UI | 0 | verhaalopdrachten_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #914 | Missie 'chaos op de Grote Markt' is niet haalbaar: te weinig punten en voertuig sloopt te  | 0 | bot_vlieg_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #915 | Bevestiging bij afsluiten met melding dat voortgang wordt opgeslagen | 3 | menu_issues_062_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #916 | Beppe-huis niet zichtbaar bij de marker op de kaart (Visvliet) | 4 | beppe_garden_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #918 | Gras over water op het generatieve platteland | 1 | grass_water_paved_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #919 | Bruggen zijn volledig transparant | 15 | bridge_all_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #920 | Escape-menu opent dubbel na navigeren tussen schermen | 1 | menu_issues_062_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #921 | Stadsdelen lijken opnieuw in/uit te laden of hard te poppen (LOD/streaming) | 1 | farlod_rebuild_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #923 | Horizontale plaat door het interieur van bepaalde auto's (o.a. Knakker) | 1 | vehicle_interior_plate_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #924 | TTS: ontbrekende stemregels voor Tammo/Tessa en Tessa klinkt soms Gronings | 8 | tts_tessa_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #925 | Ontdekkingsvideos per wijk weghalen | 0 | district_discovery_test.mjs |  |  | aanwezig (code en test) |
| #927 | Kaartautomaat op station Warffum staat midden op het spoor | 1 | station_machine_test.mjs |  |  | aanwezig (code en test) |
| #928 | Container-missie: waypoints staan in het weiland naast de containers | 1 | containerplan_test.mjs |  |  | aanwezig (code en test) |
| #930 | Route loopt door het gras/kerkhof van de kerk (Usquert) | 2 | cemetery_route_test.mjs |  |  | aanwezig (code en test) |
| #931 | Menumuziek begint bij elke Escape opnieuw; graag een flinke delay | 0 | scenariomusic_test.mjs |  |  | aanwezig (code en test) |
| #932 | Fast travel komt soms niet bij de bestemming uit (taxi) | 0 | meerijden_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #933 | Politie spawnt veel te vaak, ook buiten de stad | 2 | police_tough_test.mjs |  |  | aanwezig (code en test) |
| #934 | Auto's gaan veel te snel kapot en impacts zijn te heftig | 1 | impactbalance_test.mjs |  |  | aanwezig (code en test) |
| #935 | Drie missies zeggen allemaal "laatste klus voor vandaag" | 1 | calendar_test.mjs |  |  | aanwezig (code en test) |
| #936 | Auto kan door een graskade heen het water in rijden | 1 | waterkant_test.mjs |  |  | aanwezig (code en test) |
| #937 | Dikke lagspikes bij het laden van een nieuw stuk wereld, zeker bij hoge snelheid | 2 | streambudget_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #938 | Zwaailampen op de politieauto bewegen niet mee bij remmen/optrekken | 0 | police_lamps_test.mjs |  |  | aanwezig (code en test) |
| #939 | Hooibalen zijn no-clip; je kunt ze niet met de auto aan de kant beuken | 0 | hooibaal_test.mjs |  |  | aanwezig (code en test) |
| #940 | Missie "laag over het graan" is niet te starten: vliegtuig geweigerd door actieve missie | 1 | plane_board_test.mjs |  |  | aanwezig (code en test) |
| #941 | First-person camera op ooghoogte | 0 | firstperson_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #942 | Interieur van sommige autos beweegt niet mee (zeker na schade) | 1 | firstperson_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #945 | Procedurele akkerranden lopen over de weg; alleen echte akkerranden maken | 0 | fielderand_test.mjs |  |  | aanwezig (code en test) |
| #946 | Langere dagen en kortere nachten (zomerse daglichtcyclus) | 0 | menuplekken_test.mjs |  |  | aanwezig (code en test) |
| #947 | Reizen-paneel opent spontaan na een missie | 0 | storytravel_test.mjs |  |  | aanwezig (code en test) |
| #948 | Bootmissie: je vaart onder de grond op een plek zonder water | 0 | akte4_plekken_test.mjs |  |  | aanwezig (code en test) |
| #949 | Auto verdwijnt in het water via een graskade; graag physics/plons i.p.v. animatie | 1 | waterkant_test.mjs |  |  | aanwezig (code en test) |
| #951 | Treinmissie met mevrouw Hoving: geen trein en stil blijven staan volstaat | 0 | missieplek_test.mjs |  |  | aanwezig (code en test) |
| #953 | Vesting Bourtange: rommelig en op veel plekken val je in het water | 9 | bourtange_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #954 | Uitkijkpunt bij Bourtange werkt niet | 1 | uitkijkpunt_test.mjs |  |  | aanwezig (code en test) |
| #957 | Timing-minigames (heen-en-weer-balk + spatie) zijn te moeilijk | 0 | regelwidget_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #958 | Uit het water klimmen gaat door de kade heen | 8 | zwemklim_test.mjs |  | mogelijk | aanwezig (code en test) |
| #960 | Tessa en Tammo zeggen te vaak "wij tweeën tegen de rest" | 1 | duo_repeat_test.mjs |  |  | aanwezig (code en test) |
| #961 | Stationsperrons kloppen niet: spawn naast perron, automaat door perron, station Noord blok | 1 | perrons_test.mjs |  |  | aanwezig (code en test) |
| #962 | Te veel storytelling via (te moeilijke) quicktime-events; meer in de wereld/cutscenes | 11 | akte3_aaa_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #963 | In een cirkel wachten bij missies: animatie en passende props toevoegen | 30 | missionbeats_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #964 | Voertuigen rijden door cutscenes heen | 0 | cinehide_test.mjs |  |  | aanwezig (code en test) |
| #965 | Spel > Overzicht: grote kop schuift onder de tabs en wordt afgekapt | 1 | spelmenu_test.mjs |  |  | aanwezig (code en test) |
| #966 | Keybind-hints voor radio/muten weghalen uit de HUD | 0 | coopgeluid_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #967 | Wegmarkeringen blijven liggen als een brug openslaat | 0 | movable_paint_test.mjs |  |  | aanwezig (code en test) |
| #968 | Skûtsje-sprint is oneerlijk: brug gaat niet open, Jelle duwt/vaart magisch door | 1 | skutsje_fair_test.mjs |  |  | aanwezig (code en test) |
| #969 | Koeienmissie: de schuur waar je heen moet is niet zichtbaar | 2 | ommelandplace_test.mjs |  | mogelijk | aanwezig (code en test) |
| #970 | Politieauto rijdt door de garagemuur; mensen lopen door muren | 1 | garage_muur_test.mjs |  |  | aanwezig (code en test) |
| #971 | Grijze knop "Spelers" rechtsonder is vaag | 0 | hudmeldingen_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #972 | Loopbaan landbouw: veel meer begeleiding en eigen velden op de kaart | 0 | landbouw_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #973 | Makkelijk een game van iemand anders joinen / serverbrowser | 0 | samenbrowser_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #974 | Aardbeving: impact visueel en qua geluid veel heftiger maken | 0 | events_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #975 | Meldingen staan te kort in beeld (o.a. radiomelding) | 0 | hudmeldingen_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #976 | Bietencampagne: gebruik vrachtauto's met opleggers vol bieten i.p.v. bestelbusjes | 1 | bieten_truck_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #977 | Kavelgrenzen lopen dwars door dorpen op de kaart (o.a. Marum) | 1 | kavelgrenzen_test.mjs |  |  | aanwezig (code en test) |
| #979 | Escape > Spel > Camera & Richten en Hints & Uitleg horen bij Instellingen | 0 | instellingen_test.mjs |  |  | aanwezig (code en test) |
| #980 | Escape-menu's nog veel meer AAA-kwaliteit geven | 59 | buildonly_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #983 | Samen spelen: een gast uit de openbare lijst kan na een wegvalling niet opnieuw verbinden | 34 | compat_saves_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #986 | Nieuw spel: de openingscutscene speelt niet als eerste | 16 | controlhint_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #988 | Meer geluid in de wereld: luistertest door een mens van de nieuwe SFX-set (UI, hengelen, s | 49 | audio_mix_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #994 | Designsysteem v3: beeldregressie per scherm in drie resoluties | 4 | beeldregressie_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1002 | Designsysteem v3: laad- en bootscherm | 12 | laadscherm_css_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1007 | Textuur error ? alles rond dom de auto blijft zelfde textuur. | 2 | roadbudget_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1009 | Kaartlagen en basiskaart nog niet in de nieuwe kleuren | 4 | kaart_ds3_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1011 | Spelersmenu en Samen-spelen-flow: UX flink beter | 42 | controller_menu_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1018 | Fiets uit stalling pakken lukt soms niet, en een omver geduwde fiets rijdt nog gewoon | 12 | coopbestuur_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1019 | Taxi als reisoptie verschijnt soms wel en soms niet (playtest 0.64.0) | 4 |  | ja | mogelijk | aanwezig (code, changelog) |
| #1020 | De taxi rijdt dwars door een gebouw heen (playtest 0.64.0) | 15 | filmauto_voetganger_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1021 | Audio-glitches en ruisgeluid bij Nikky (0.64.0) | 7 | audio_mix_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1022 | Binnenmissies spelen echt binnen | 3 | binnenset_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1025 | Duivenspotmissie: doelen in de wereld | 6 |  |  |  | zwak: alleen commit, geen test |
| #1027 | Fatbikes ontwijken: de voorgestelde route loopt langs de fatbike-baan | 3 |  |  | mogelijk | zwak: alleen commit, geen test |
| #1029 | Derde persoon in de trekker: scherm vol cabine, geen zicht op bestuurder en weg | 1 |  | ja | mogelijk | aanwezig (code, changelog) |
| #1030 | Parkkit in de streek zet bomen en heggen op het wegdek | 2 | streekplekken_park_weg_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1032 | Flits en volledige wereldherbouw bij verloren beeldcontext (Nikky, 0.64.0) | 5 | gpuherstel_test.mjs |  |  | aanwezig (code en test) |
| #1036 | De gele routelijn in de wereld verdwijnt soms ineens (minimap toont de route wel) | 2 | gpudiag_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1049 | AI-auto's snijden hoeken bij kruispunten en schaven langs gevels (restpunt verkeersaudit) | 18 | roadclosures_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1052 | Regressie opwarmfase sinds 0.58: stad wordt niet meer vastgepind en streamt in de eerste m | 25 | lodstable_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1053 | Duivenmodus: HUD-kaarten, naamplaten en toetsuitleg liggen over elkaar | 4 | hudstack_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1057 | Usquert: enorme zwarte zuilen met brede schaduw bij de plek 2770, -20431 | 2 | landmark_kerk_schaal_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1063 | Beppe's huis eerder unlocken: een plek om af en toe naartoe te gaan | 8 | beppe_boog_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1069 | Laadscherm toont een Enter (Verder)-prompt terwijl je moet wachten; laadbalk was in segmen | 6 | laadscherm_css_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1070 | Muziek van 192 kbps naar 128 kbps en WAV-barks naar ogg: -80 MB pakket | 3 |  | ja |  | aanwezig (code, changelog) |
| #1077 | Gebiedsmelding noemt een stadswijk (Paddepoel-Noord) buiten de stad | 3 | districtat_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1079 | HUD: de locatiekaart naast de minimap staat onderin en gaat alleen omhoog voor wat eronder | 2 | hud_layout_issues_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1082 | Reviewfixes 0.65 | 8 |  | ja | mogelijk | aanwezig (code, changelog) |
| #1084 | Soms witte ruis in het spel (melding eigenaar 21-11) | 9 |  | ja |  | aanwezig (code, changelog) |
| #1086 | Spullen: een 3D-model bij elk ding, net als bij voertuigen | 13 | garage_draaien_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1088 | Kaart: eerste-keer-uitleg een zootje, en Reis erheen hoort in een popup | 2 |  | ja | mogelijk | aanwezig (code, changelog) |
| #1092 | Procedurele randen om landbouwpercelen weg; randen alleen uit kaartlijnen met één regelset | 11 | country_camera_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1093 | Microanimaties (DS3): regels, prestatie als moment en eerste toepassingen | 8 | ds3_balk_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1094 | Gate 0.65: met de verse wereld falen landfile_test (79 landsporen op het stadsspoor) en co | 1 | testloop_test.mjs |  | ja | aanwezig (code en test) |
| #1095 | Bezit: percelen, bedrijven en productieketen voor de hele provincie (epic) | 14 | bezit_exploits_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1098 | Bezit 3: kaartlaag "Te koop", perceelkaart en kopen | 7 | bezitkoop_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1099 | Bezit 4: menu Bezit (Land en bedrijf), start na akte 1 en Mijn bezit | 6 | bezit_test.mjs |  | ja | aanwezig (code en test) |
| #1118 | Voetbalcarrière 12/12: sponsors als panden in de wereld (parodiebedrijven, koppeling aan B | 6 | sponsorpanden_test.mjs |  | ja | aanwezig (code en test) |
| #1120 | Start en HUD: naam zonder akkoord, logo vrij, focus, geen 'Stap n van m', leesbare hints | 2 |  |  | mogelijk | zwak: alleen commit, geen test |
| #1121 | Verhaal: rode draad, introducties en natuurlijke dialogen (epic) | 32 | buildonly_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1122 | Verhaal WP-A: Aanwijzingen weg uit het pauzemenu en recapkaart Waar waren we? (gebouwd, wa | 2 | eindkaarten_opening_test.mjs |  | ja | aanwezig (code en test) |
| #1124 | Verhaal WP1: akte 1 laat het motief zien (opening, aanloop Rikus, Oma, Henk, een spelregel | 5 | storymigratie_w_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1126 | Verhaal WP3: akte 2 (Oma's recept in drie beurten, Mem als stem, Tessa en de boerderij) | 5 | storymigratie_k_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1127 | Verhaal WP4: akte 3 (Jelle in persoon, aanloop Dijkstra en Geert, panden en ondernemen) | 6 | storymigratie_k_test.mjs |  | ja | aanwezig (code en test) |
| #1128 | Verhaal WP5: akte 4 (Jelle zichtbaar, Mem's aanloop, het bewijs, de vrienden als gesprek) | 8 | verhaal_wp345_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1139 | Verhaal WP16: Jelle als eindbaas (handlangers per akte, panden-plakje, bureaucratische ont | 7 | jellebaas_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1143 | Vertrekbord: eerstvolgende treinen als tijdlijn | 1 |  |  |  | zwak: alleen commit, geen test |
| #1147 | Spullen: galerij van 3D-plaatjes en een compact detail in plaats van iconen en een groot m | 6 |  | ja | ja | aanwezig (code, changelog) |
| #1153 | Kleding: outfit-wissel midden in een sessie naar medespelers (avatar-update-bericht) | 2 | kleding_r5_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1154 | Kleding: snelwisseltoets voor outfits en pashokje in de auto | 4 | clothing_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1160 | Samen spelen: berovingen alleen bij wie het spel opende; maak ze lokaal per speler | 2 | coop/muggings_net_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1165 | Interieurs pakket 9: bereikbaarheidsaudit en dekkingsplan (fasen 1 t/m 4) | 7 | interieur_dekking_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1166 | Meer SFX: 221 nieuwe opnames en een centrale geluidstabel (SFX ronde 5) | 12 |  |  | ja | zwak: alleen commit, geen test |
| #1169 | Moeilijkheid per save: niveau en opties, kaart bij een nieuw spel, Instellingen > Moeilijk | 15 | coop/nodehost_lijst_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1171 | Opening: filmstaging bouwen volgens OPENING-FILMSCRIPT-21-11 (epic #1170) | 2 | cutscenewarm_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1177 | Kaart: te veel restaurants op zoom 6 in het centrum (declutter per zoom) | 0 |  |  | mogelijk | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #1178 | De 3D-routelijn loopt door een gebouw; de route moet de snelste zijn (eigenaar) | 17 | modularpeople_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1180 | Zomervariatie per kalenderdag: hitte, bewolkt, bui met onweer, mist, regenboog, kustbries, | 4 | summerday_test.mjs |  | ja | aanwezig (code en test) |
| #1186 | Verhaal > Personages: kopje ontbreekt, lege tabstrip, lap tekst (eigenaar-screenshot) | 0 |  |  | mogelijk | opgelost, bewijs in sluitcomment (geen nummer in commit of test) |
| #1187 | Missie mislukt: het eindscherm toont nog BELONING € 250 (hertest-beeld) | 2 | bigmoment_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1188 | Eindkaart: missie-HUD (Ga naar, Fluit een duif) blijft zichtbaar achter de eindkaart (hert | 1 | bigmoment_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1190 | Kaart: legenda, bronvermelding en schaalbalk overlappen linksonder (hertest-beeld) | 1 | kaartkader_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1193 | Usquert en dorpen: groot kaal bruin grondvlak met schaduwbanding en kale gevels (hertest-b | 6 | farlod_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1194 | Duivenmissie: halfdoorzichtige blauwe schijf op de straat voor de speler (hertest-beeld) | 1 | ui_fix_bugs_22_11_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1195 | Duiven: blokkerig model met rooster op de rug en afgeplatte pose in de straatstenen (herte | 6 | pigeonmodel_test.mjs |  |  | aanwezig (code en test) |
| #1196 | Privé-garagebord: letter g verdwijnt achter een paal en de ondertitel wordt doorsneden (he | 1 | ui_fix_bugs_22_11_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1197 | Zebrapaden en wegmarkering: gaten en vlekkerige witte textuur (hertest-beeld) | 1 | wegverf_test.mjs |  |  | aanwezig (code en test) |
| #1198 | Spraakbubbels: overlappen de nieuwskaart, worden afgesneden of zweven los van het hoofd (h | 10 | hud_layout_issues_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1202 | Dichte mist: de Martinitoren en de stad vervagen tot bijna niets (hertest-beeld) | 5 | ui_fix_bugs_22_11_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1203 | Plein en gras: kale effen groene vlakken en een boomkruin die het halve beeld vult (hertes | 6 | farlod_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1204 | kaart-bigmoment: label raakt de titel (UI-kritiek) | 3 | bigmoment_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1205 | kaart-bigmoment: titel in doffe olijf, laag contrast (UI-kritiek) | 2 | bigmoment_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1206 | kaart-bigmoment: chip en titel zeggen hetzelfde (UI-kritiek) | 1 | bigmoment_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1208 | kaart-bigmoment-opgepakt: Boete drie keer genoemd (UI-kritiek) | 2 | bigmoment_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1209 | kaart-heist-notitie: kopje herhaalt tekst, overlap en ander lettertype (UI-kritiek) | 1 | heist_hud_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1210 | kaart-foutmelding: ontwikkelaarsdetails voor de speler (UI-kritiek) | 1 | foutbronnen_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1211 | kaart-meldingen: gele vlag op crème nauwelijks zichtbaar (UI-kritiek) | 1 | hudcards_layout_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1212 | kaart-kaartuitleg: toets LMB en woord waypoint niet Nederlands (UI-kritiek) | 1 | uitleg_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1214 | reis-vraag: NaN km, euro 0 en dubbele info in de opties (UI-kritiek) | 2 | reisview_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1215 | kaart-reispopup: vraagtekens als icoon en Trein12 zonder spatie (UI-kritiek) | 1 | kaartreispopup_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1216 | reisdialogen: twee verschillende componenten voor dezelfde keuze (UI-kritiek) | 5 | hud_kleuren_test.mjs |  |  | aanwezig (code en test) |
| #1217 | Missie geslaagd/mislukt: dubbel label, generieke titel, geen missienaam of beloning (UI-kr | 2 | bigmoment_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1218 | Opgepakt-kaart: BOETE dubbel, bedrag klein, stempel over de rand (UI-kritiek) | 2 | bigmoment_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1219 | Gebiedskaart: leeg stippelvierkant in plaats van een plaatje van de plek (UI-kritiek) | 1 | bigmoment_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1220 | Verbinding weg: vraag zonder knoppen, kaart buiten DS3 (UI-kritiek) | 1 | coopui_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1226 | Oude-saves-kaart: vage uitleg en ongelijke toetsplaatjes (UI-kritiek) | 1 | legacysave_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1227 | Moeilijkheidskaart: ESC standaard is onduidelijk, niveaus alleen tekst (UI-kritiek) | 3 | difficultycard_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1229 | Opgeslagen spellen: een leeg slot bij 0 van 8 en een leeg paneel (UI-kritiek) | 1 | saveslotsui_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1230 | Benchmark-keuze: Engelse titel, groepen zonder kop, ongelijke pillen (UI-kritiek) | 2 | benchmarkmodel_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1231 | Kaartuitleg: vier stappen tekst, waypoint en LMB (UI-kritiek) | 2 |  | ja | mogelijk | aanwezig (code, changelog) |
| #1232 | winkel-voertuigen: namen en omschrijvingen afgekapt, op 720p niet te lezen (UI-kritiek) | 2 |  | ja |  | aanwezig (code, changelog) |
| #1233 | Te koop-kaart: bodem als blokletters en tabel zonder plaatje (UI-kritiek) | 4 | forsalecard_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1234 | Vergunningskaart: Vergunning€450 aan elkaar en ruw drukgetal (UI-kritiek) | 1 | pitchmap_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1235 | winkel-voertuigen: detailpaneel onderaan afgesneden (UI-kritiek) | 1 |  | ja |  | aanwezig (code, changelog) |
| #1239 | Garage: eigen auto heet "Voertuig", "Afgeschreven" dubbel en kleur wijkt af (UI-kritiek) | 2 | garage_naam_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1240 | Garage: zes lege categorietabs (Bussen 0, Fietsen 0, Scooters 0...) (UI-kritiek) | 2 | garage_naam_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1241 | Garage: detailkolom en lijst Te koop afgesneden, 17 bijna gelijke auto's (UI-kritiek) | 2 |  | ja | mogelijk | aanwezig (code, changelog) |
| #1242 | Garage: "Toon: alles" en "Op naam" zijn kale tekst, geen chip (UI-kritiek) | 2 |  | ja |  | aanwezig (code, changelog) |
| #1244 | Land en bedrijf > Boerderij: "Vandaag" twee keer en afgesneden stappenlint (UI-kritiek) | 0 | boerderijdag_test.mjs |  | ja | aanwezig (code en test) |
| #1245 | Land en bedrijf > Overzicht: vier native selects (Sorteren, Streek, Soort, Beheer) (UI-kri | 0 | bezitui_test.mjs |  | ja | aanwezig (code en test) |
| #1246 | Land en bedrijf > Overzicht: lappen uitleg voor lege secties, vette tekst als knoppen (UI- | 4 | bezitui_iconmaat_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1247 | Snackwagen: tegel "Naam" toont 50 (de reputatie) (UI-kritiek) | 0 | snackui_test.mjs |  | ja | aanwezig (code en test) |
| #1248 | Snackwagen en Bedrijven: Koop- en Neem over-knoppen lijken uitgeschakeld (contrast 1,95) ( | 0 | snackui_test.mjs |  | ja | aanwezig (code en test) |
| #1249 | Snackwagen: drie alinea's uitleg, prijs dubbel, geen plaatje per standplaats (UI-kritiek) | 2 | snackui_test.mjs |  |  | aanwezig (code en test) |
| #1250 | Land en bedrijf > Bedrijven: sectie Snackwagen herhaalt de tab Snackwagen (UI-kritiek) | 0 | bezitlive_keten_test.mjs |  |  | aanwezig (code en test) |
| #1251 | Land en bedrijf > Te koop: lege staat dubbelzinnig ("geladen, of niets te koop") (UI-kriti | 5 | bezit_verfijn_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1252 | Winkels: KAN IK KOPEN en prijs drie tot vier keer per scherm (UI-kritiek) | 2 | winkel_tekst_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1253 | Winkel: snackbar toont "+8 gezondheid" drie keer (UI-kritiek) | 2 | winkel_tekst_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1254 | Winkels: preview-kader leeg en klein, miniaturen overal hetzelfde icoon (UI-kritiek) | 2 | shoplist_test.mjs |  |  | aanwezig (code en test) |
| #1255 | winkel-wapens: letterlijk "{RMB}" in de omschrijving van het jachtgeweer (UI-kritiek) | 2 | winkel_tekst_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1256 | Standplaats- en Te-koopkaart: "Vergunning€450" zonder spatie, tekenbalk, jargon (UI-kritie | 1 | forsalecard_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1257 | Instellingen en Foto's: toetsen als ruwe {ACCOLADES} in de speltekst (UI-kritiek) | 3 | menu_accolades_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1259 | Spel > Overzicht: "Stap 0 van 12", nullen en dubbele cijfers (UI-kritiek) | 3 | menu_accolades_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1261 | Garage: eigen auto heet "Voertuig", dubbele "Afgeschreven" en afwijkende kleur (UI-kritiek | 2 | garage_naam_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1263 | Prestaties, Foto's en Voetbal: gekantelde banner overlapt kop, tabs en knop (UI-kritiek) | 1 | menu_accolades_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1264 | Loopbanen: dubbele kop, verkeerde iconen en drievoudig herhaalde tekst (UI-kritiek) | 5 | careertimeline_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1265 | Verhaal > Opdrachten: Padel-kaart op het verhaalscherm en driemaal dezelfde opdracht (UI-k | 1 | menu_accolades_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1267 | Activiteiten: "Zet als doel" op elke kaart én in het detail, wisselende werkwoorden en deb | 2 | ds_tokens_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1269 | Veroverd: "Alles wat meetelt is gedaan" bij nul voortgang en lege kaartvlak (UI-kritiek) | 3 | veroverd_leeg_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1270 | Visboek: negen keer hetzelfde visje, ongestijlde kop "Per water" en tekstmuur in het detai | 5 | menu_accolades_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1271 | Over: foutregel bovenaan, "(in het Engels)" en geen versie of credits in beeld (UI-kritiek | 1 | over_menu_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1273 | Snackwagen: tegel "Naam" toont het getal 50 (verkeerde bron) (UI-kritiek) | 1 | snackui_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1275 | Instellingen > Moeilijkheid: tekstmuur, dubbele keuze en scheve linkerrand (UI-kritiek) | 2 | difficultycard_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1276 | Instellingen: schakelaar en waarde passen niet bij de tekst (Bloed en ledematen, "In de lu | 2 | menu_accolades_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1277 | Instellingen > Geluid: zenderlijst als stippellijst, drie keer "Binnenkort" in kopformaat  | 2 | menu_accolades_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1280 | Pauzemenu: wisselende tabstijlen, kop "GDE" in een ander lettertype en ontwikkelversie-voe | 2 | ui_afwerking_test.mjs |  |  | aanwezig (code en test) |
| #1281 | Opslaan en stoppen: "Savegame" in het Engels, onduidelijke "Missie stoppen" en een tekstko | 1 |  | ja | mogelijk | aanwezig (code, changelog) |
| #1282 | Garage: vijf lege categorieën, dubbele "Alles" en tekst als knop (UI-kritiek) | 3 | menumodels_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1287 | Verspild werk per beeld in update-lussen (allocaties, dubbel zoekwerk) | 10 | compileplanner_test.mjs |  |  | aanwezig (code en test) |
| #1288 | Rijgevoel controller: analoog gas en rem op de triggers, stuurcurve op de stick | 3 | invoer_matrix_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1289 | Straat reageert op toeter en rijgedrag: verkeer gaat opzij of toetert terug, voetgangers s | 1 | hornreact_wereld_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1290 | Lopen en schieten: gewicht te voet, vaste hand per houding en raakbevestiging | 3 | combatfeel_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1292 | Laadsysteem: wat gebeurt achter het laadscherm en wat erna (kaart en reparaties) | 8 | loadgate_test.mjs | ja |  | aanwezig (code en test, changelog) |
| #1297 | Foutenjacht tijd en invoer: omgezette toets hangt met Ctrl, tikstand rennen valt weg op sn | 8 | invoer_matrix_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1331 | Halfdoorzichtige 'spook'-voetgangers in cutscenes | 6 | pedfade_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1343 | Thuis: laag plafond, balkon buiten de muur, voordeur niet te zien | 10 | flat_maten_test.mjs |  | ja | aanwezig (code en test) |
| #1349 | Nieuwe animaties van mensen en visuele fouten bij de nieuwe voertuigen (spelerservaring v0 | 22 | cabine_door_huid_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1350 | Ragdoll en IK werken nog niet goed met de nieuwe animaties (Quaternius-mensen) | 10 | coopfigures_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1370 | Dagstructuur, gewone dagen en flashbacks | 37 | dayroutine_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1371 | Stadsreactiesysteem: aangekondigde veranderingen per speler | 10 | citydressing_wereld_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1396 | Zichtbare datum afschaffen: HUD-dagregel, datumkaarten, recapkaarten en calendar_test | 1 | geendatum_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1399 | Nieuwe titel "Een zomer in Grunn" doorvoeren in menu, credits, pagina's en docs | 3 | ui_afwerking_test.mjs |  | mogelijk | aanwezig (code en test) |
| #1403 | Objecten in handen kloppen niet met de nieuwe personages en animaties (wapens, telefoon, e | 10 | cutscene_grip_test.mjs | ja | mogelijk | aanwezig (code en test, changelog) |
| #1426 | Berend-scène (Nul krassen): camera in de slagboom, grijs vlak links en een Berend zonder h | 9 | berend_scene_map_test.mjs | ja | ja | aanwezig (code en test, changelog) |
| #1459 | Windows-app traag bij opstarten na 0.68/0.69, per beeldscherm verschil (webversie goed) | 4 | dprwatch_test.mjs |  | mogelijk | aanwezig (code en test) |
