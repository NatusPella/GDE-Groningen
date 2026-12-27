# net_progress: verliesanalyse

## Modules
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

## Tellingen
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

### Constitution / privacy
- Aanwezig: toestemming vóór STUN/brokers (4a), openbare lijst alleen door host zelf zonder IP/wachtwoord (4b), apptelling en updatemelding met uitzetters (4c, 4e), één vrager voor live data (4f, één schakelaar i.p.v. twee), PvP standaard passief (6a), gore-uitzetter (6b), kickstemming en naamfilter (10).
- Niet aanwezig of afwijkend: regel "iedere speler eigen voortgang in eigen save" (#429) niet; cheats in Samen spelen zonder groepsakkoord; laden met groep kan niet; dedicated server ontbreekt; foutlog zonder het wissen van gebruikerspaden (lokaal bestand dat spelers meesturen).
- Niet nagegaan: of 4d/4g-4j in de port relevant zijn buiten dit deel (webpixel n.v.t.: geen webversie).

## Grootste verliezen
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

## Herstelpakketten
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
