# Eindreview voor 0.75.0

Stand van `godot/main` op `0726ef699` (29-12). Alleen gelezen: het spel is niet gebouwd of gedraaid, er zijn geen
issues gewijzigd. Bewijs is code (bestand en regel) of een beeld in de repo. "In de code" is niet hetzelfde als
"werkt in het spel".

## Regels bij het oordeel

- **klaar**: in de Godot-code aanwezig en, als het zichtbaar is, met een beeld; of (hardware) te sluiten met de
  opmerking "niet op hardware bewezen"; of vervallen met besluit van de eigenaar.
- **deels**: een onderdeel van het issue ontbreekt of is aantoonbaar niet goed.
- **ontbreekt**: niets van het issue zit in de port.
- **alleen beeld ontbreekt**: de code is er, maar een zichtbare wijziging is niet met een beeld bewezen. Komt er
  uit de beeldronde iets fouts, dan is het weer deels.

#1319 en #1184 zijn niet van toepassing (gesloten). De 82 CS-T04-uitzonderingen van #1659 zijn een bekende rest.

## Uitslag

| Oordeel | Aantal |
|---|---|
| klaar | 14 |
| deels | 26 |
| ontbreekt | 0 |
| alleen beeld ontbreekt | 32 |
| open issues totaal | 72 |

Geen enkel open issue ontbreekt in zijn geheel. 0.75.0 haalt de eis "alle open issues opgelost" nog niet.

## Open issues

| # | Titel | Oordeel | Bewijs | Wat rest |
|---|---|---|---|---|
| 917 | Z-fighting op gebouwen | alleen beeld ontbreekt | godot/src/Gde.World/CoplanarFaces.cs:10, godot/tools/Gde.Baker/TileBaker.cs:53, godot/tests/Gde.Tests/CoplanarFaceTests.cs:6 | Wereld herbakken en flikkerbeeld op 5, 100 en 300 m. |
| 955 | Missies mogen meer aankleding/AAA-niveau krijgen | deels | godot/src/Gde.Simulation/Activities/RaceDressing.cs:13, godot/src/Gde.Simulation/Places/Dressing.cs:127, docs/beeld-28-12/gevels/race-finish.jpg | Racepubliek is in beeld. Cinedrive M09, afstandsmeter M10, plein M07 en kroegset M16 niet gevonden; naspeling Bourtange zonder beeld. |
| 1117 | Voetbalcarrière 11/12: voetbalvelden uit de kaart en lokale clubs (de ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Province/VillageParks.cs:18, godot/src/Gde.Game/Decor/ParkPeopleView.cs:14 | Beeld van een club op een echt veld en van een uitwedstrijd. |
| 1151 | Epic Kleding: losse kledingstukken, kast per personage, winkel ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Wardrobe/WardrobeMessages.cs:37, docs/beeld-28-12/figuren2, docs/beeld-27-12/ui3-f | Kledingstukken deels in beeld; sieraden, pols, handen en scheenbeschermers niet, snelwissel niet. |
| 1179 | Voetbal als uitzending: de hele wedstrijd voorop met tv-regie ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Football/Commentator.cs:15, godot/src/Gde.Simulation/Football/FootballArena.cs:247, godot/src/Gde.Game/Activities/Stage/FootballStage.cs:32 | Een wedstrijd in beeld: regie, herhaling, scorebord, opstelling, rust, kaarten. |
| 1221 | Bourtange als monument (historische sfeer) | deels | godot/src/Gde.World/Rampart.cs:4, godot/src/Gde.Game/Decor/DecorView.cs:324, docs/beeld-28-12/werkelijkheid/bourtange-na.jpg | Marktplein is nog grote vlakke vakken in plaats van keien. Appingedam, Vismarkt en kar met paard niet gedaan. |
| 1301 | Automatische beeldregressie op vaste camerapunten | deels | godot/scripts/image_regression.sh, godot/regressie/camerapunten.json, godot/regressie/beelden | Script en referentiebeelden staan er. Het draait niet vanzelf (`schedule` in .github/workflows/nacht.yml staat uit). |
| 1320 | Impostors voor verre objecten (grotere draw distance) | deels | godot/tools/Gde.Baker/Horizon.cs, docs/beeld-28-12/impostors/voor-nw.jpg | Alleen voorbeelden; horizonbake niet tot het eind gedraaid, niet gemeten. |
| 1353 | Kale straten in wijken en dorpen met procedurele gebouwen: meer ... | deels | godot/tools/Gde.Baker/Furniture.cs:79, godot/tools/Gde.Baker/Roofs.cs:24, docs/beeld-28-12/naambord/na.jpg | Duikers niet gevonden; gevelplant, kliko, bouwhek en dakdetails niet voor en na vastgelegd. |
| 1372 | Thuis groeit mee: flat, opgeknapt, nieuw huis, museum | alleen beeld ontbreekt | godot/src/Gde.Simulation/Economy/HomeSystem.cs:10, godot/src/Gde.Game/Street/HomePages.cs:55, docs/beeld-28-12/gevels/hoeve-binnen.jpg, docs/beeld-28-12/gevels/museum-binnen.jpg | Alle vier de standen op 720p en 1080p (flat opgeknapt en nieuw huis ontbreken in beeld). |
| 1377 | Lucht: verhaalstuk heli en ballon | klaar | godot/data-src/story/act3.json, godot/src/Gde.Game/Craft/BalloonSystem.cs:38 | Verhaallijn met Gerlof en stemclips staat in akte 3; niet gespeeld. |
| 1400 | Zitten op stoelen, banken en bankjes (buiten en binnen) | alleen beeld ontbreekt | godot/src/Gde.Simulation/Interiors/InteriorSeats.cs:41, godot/src/Gde.Game/Main.Living.cs:162 | Beeld van zitten buiten en binnen, ook van een medespeler. |
| 1401 | Inbreken in huizen (satire, zonder getoond geweld) | alleen beeld ontbreekt | godot/src/Gde.Simulation/Interiors/BurglaryRules.cs:20, godot/src/Gde.Simulation/Interiors/ShopWindows.cs:16 | Beeld van inbraak (lockpick, bewoner wakker). |
| 1434 | Eerste halfuur superpolished (epic): beeld, geluid, tekst, tempo en ... | deels | godot/text/audio.nl.json, docs/GODOT-AUDIO-RUIS.md | 49 clips zijn opnieuw ingesproken (volgens de doc; de zin "nog niet opgenomen" daaronder is oud), 74 meldingen over, niets beluisterd; eerste halfuur niet nagelopen in beeld. |
| 1438 | Landelijkheid op niet-gekochte percelen: kavels, gewassen, vee en ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Countryside/CountrysideSystem.Farmers.cs:4 | Beeld van hooibalen, trekkers en boeren aan het werk per perceel. |
| 1504 | Gebouwen realistischer: type en stijl uit BAG (gebruiksdoel ... | deels | godot/tools/Gde.WorldBuilder/Build/BuildingType.cs:3, godot/tools/Gde.WorldBuilder/Sources/Bag.cs:163, docs/beeld-28-12/werkelijkheid/grote-markt-boven-na.jpg, docs/GODOT-WERKELIJKHEID.md | Noordwand Grote Markt is nog grijs met puntdaken (staat onder "Nog open"); meer plekken naast foto's leggen. |
| 1533 | In- en uitstappen met volledige animaties per deur: lopen, deur open ... | deels | godot/src/Gde.Simulation/Vehicles/Boarding.cs:30, godot/src/Gde.Simulation/Vehicles/CrewBoarding.cs:10, docs/beeld-29-12/integratie-16/voertuigdeuren.png | Auto, bus, trekker en vrachtwagen in beeld. Scooter, motor, fiets, boot, heli, vliegtuig, trein, tram en uitstappende NPC niet. |
| 1556 | Flats en gebouwen met veel woningen: trappenhuizen, liften ... | alleen beeld ontbreekt | godot/src/Gde.Game/Interiors/InteriorFloors.cs:8, godot/src/Gde.Game/Interiors/InteriorController.cs:307, godot/src/Gde.Game/Menu/ProfileSystem.cs:18, docs/beeld-28-12/gevels/flat-na.jpg | Beeld van gang, lift, appartementkeuze en camera per verdieping; hotels en woningen boven winkels nalopen. |
| 1565 | Samen spelen: missie-stappen en voertuigrollen die alleen de host kan ... | deels | godot/src/Gde.Game/Transit/TransitData.cs:122, godot/src/Gde.Simulation/SideJobs/MachinistSystem.cs:32 | Andermans trein besturen is niet gebouwd (bekend ontwerp). |
| 1597 | Fun-audit: rest van reisstap-handelingen, Bezit-ontgrendelingen en ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Economy/ActPerks.cs:24, godot/src/Gde.Game/Economy/PerkPages.cs:7, docs/beeld-28-12/issue-1597/voordelen-akte3.png | Alleen Voordelen in beeld; de nieuwe knop en regels niet. |
| 1610 | Web en mobiel: je spel raakt niet kwijt (versiewissel, Safari ... | klaar | godot/src/Gde.Launcher/ApkUpdate.cs:6, godot/src/Gde.Simulation/Saving/JsExportAll.cs:15, godot/text/ui.nl.json | Sluiten met "niet op hardware bewezen". Webversie is uitgesteld (eigenaar 28-12, VRAGEN 1); de ondertekensleutel ligt bij de eigenaar. |
| 1611 | Kleding: wat je koopt zie je op je lijf, en de winkel herkent zwart ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Wardrobe/StoryOutfitSystem.cs:13, godot/src/Gde.Game/Story/HeistView.cs:95, docs/beeld-28-12/figuren2/uitdrukkingen.jpg | Per kapsel en per sieraad een zichtbaar verschil; vermomming bij een medespeler. |
| 1613 | Prestaties: een stille basismeting van fps, haperingen, laadtijd en ... | deels | godot/scripts/measure.sh, godot/src/Gde.Game/FrameProbe.cs:17, docs/GODOT-METING.md | Meting op een rustige pc, spawnlus, verhaalklok en samen spelen over internet; 60 fps stabiel niet aangetoond. |
| 1615 | Eerste uur: kleine onboardingpunten die de stapvolgorde niet raken | alleen beeld ontbreekt | godot/src/Gde.Game/Ui/Logic/Hints.cs:18, godot/src/Gde.Game/Ui/NewGameScreen.cs:96, godot/src/Gde.Simulation/Story/StoryWorld.Hazards.cs:440 | Eerste tien minuten in beeld; M01 zonder klok, M03-uitleg, telefoonkaart en betaalde bijbaan vanaf de start niet apart aangetoond. |
| 1617 | Leesbaarheid en toegankelijkheid: kaartlabels, ultrabreed en ... | alleen beeld ontbreekt | godot/src/Gde.Game/Settings/SettingsCatalog.cs:155, godot/src/Gde.Game/Ui/Logic/LabelScale.cs:7, godot/text/settings.nl.json | Kaartlabels, ultrabreed, overscan en foutmeldingen in beeld. |
| 1618 | Moi: voorbijgangers aanspreken met een knop, bewoners met naam en ... | deels | godot/src/Gde.Simulation/Pedestrians/Acquaintances.cs:11, godot/src/Gde.Simulation/Pedestrians/PedestrianSystem.Greeting.cs:6, godot/src/Gde.Simulation/Pedestrians/PedestrianSystem.Residents.cs:66 | Godot kent drie standen (3 en 7 dagen); de vijf standen, naam pas vanaf bekende en reactie op jouw staat uit game/js/kennissen.js ontbreken. Contextregels en groep groeten open. |
| 1621 | Zijverhalen: omkering en hart, een ding als beloning, genummerde ... | deels | godot/src/Gde.Simulation/Story/SideSightings.cs:11, godot/src/Gde.Simulation/Story/SideFollowUps.cs:12, godot/src/Gde.Simulation/Activities/Rules/SjoelRun.cs:10 | Bijfiguur als personeel (G8) niet gevonden; niets in beeld. |
| 1627 | De straat reageert op gevaar van elke speler: paniek over de stoep ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Traffic/TrafficSystem.Shots.cs:6, godot/src/Gde.Simulation/Traffic/Blinkers.cs:10 | Beeld van paniek op een druk plein en van richtingaanwijzers. |
| 1628 | Voertuigen: de straat reageert op hoe je rijdt en parkeert (slot en ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Vehicles/VehicleSystem.cs:320, godot/src/Gde.Simulation/Vehicles/TrafficRigs.cs:4, godot/src/Gde.Game/Settings/GameSettings.cs:109 | Parkeerbon, wrak in het water en aanhanger (ook bij een gast) in beeld. |
| 1629 | Racen en uitdagingen: nog een keer (herstart op een knop ... | alleen beeld ontbreekt | godot/src/Gde.Game/Activities/RestartHold.cs:4, godot/src/Gde.Simulation/Racing/Dyno.cs:7, godot/src/Gde.Game/Activities/GhostCar.cs:10 | Balkregel, flitsmedaille, spookauto en rollenbank op 720p. |
| 1631 | Bus: de nette chauffeur (lijndienst op de strook, voordeur bij de ... | deels | godot/src/Gde.Simulation/SideJobs/Machinist.cs:273, godot/src/Gde.Simulation/Transit/LineShiftSystem.cs:9 | Kaartverkoop van conducteur niet gekoppeld aan die van de machinist; drukte per uur niet gevonden; busbijbaan niet in beeld. |
| 1635 | Vliegen: Eelde is een vliegveld en werk in de lucht (baan met lampen ... | deels | godot/src/Gde.Simulation/Aviation/Airfield.cs:6, godot/tools/Gde.Baker/DetailAirfields.cs:7, godot/src/Gde.Simulation/Aviation/ExamFlight.cs:16 | De echte baan van Eelde zit niet in de wereld (korte thuisstrook van 520 m); geen beeld. |
| 1641 | Verkennen te voet: vinden voelt goed (lokgeluid, verzamelen verbetert ... | deels | godot/src/Gde.Game/Map/MapSystem.cs:52, godot/src/Gde.Game/City/CollectiblesView.cs:10 | Klimtoren zonder klok en #959 niet aangetoond; geen beeld. |
| 1644 | Levering: kleiner binnen en bewezen op hardware (geluid op dieet ... | klaar | godot/src/Gde.Launcher/ApkUpdate.cs:6, godot/scripts/audio_diet.mjs, godot/scripts/server_pack.sh | Sluiten met "niet op hardware bewezen" (Linux, Steam Deck, telefoon). |
| 1659 | Cutscenes: slimmere dekking (camerarecepten, blocking, reactieshots ... | deels | godot/src/Gde.Game/Cutscenes/Coverage.cs:9, docs/beeld-29-12/integratie-16/films.jpg | In films.jpg toont M30.intro-04 alleen gras en een paal terwijl Kapitein Klaas praat, en M30.intro-12 heeft hoofden voor elkaar. De 82 CS-T04-uitzonderingen zijn een bekende rest. |
| 1670 | Prestaties: kwaliteit Laag verlaagt ook de simulatie (verkeer ... | klaar | godot/src/Gde.Simulation/CityLife/SimulationLoad.cs:8, godot/src/Gde.Game/Main.Options.cs:125 | Niets (geen beeldwerk). Plafonds voor deeltjes niet apart nagelopen. |
| 1677 | Inbreken vervolg: gezien-meter, belklok, slaapbalk, de deur vertelt ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Interiors/BurglaryRules.cs:20, godot/src/Gde.Game/Interiors/InteriorController.cs:682 | Meter naast het lockpickbalkje op 1280 en touch. Bewonersregels zijn alleen tekst. |
| 1681 | Straatscènes: handelingen, vervolg via echo en zijverhaal-start ... | deels | godot/src/Gde.Simulation/Services/StreetDeeds.cs:16, godot/src/Gde.Game/Main.StreetDeeds.cs:10 | Evenementpubliek dat na afloop blijft staan niet gevonden; prompt bij de gast niet in beeld. |
| 1682 | Verhaalstappen: doelzinnen, wachtstappen, bedragen, tips (vervolg ... | deels | godot/src/Gde.Simulation/Story/StepTips.cs:8, godot/src/Gde.Game/Story/JournalPages.cs:173 | Verzamel- en mijlpaalbedragen meegroeien niet gevonden (balanswerk); missiefeedback overal niet nagelopen. |
| 1684 | Politie en zicht: kegels, voetpolitie, getuigen, boete ter plekke ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Police/VisionCones.cs:10, godot/src/Gde.Game/Map/PoliceCones.cs:9, godot/src/Gde.Game/Main.Hud.cs:40, godot/src/Gde.Game/Police/PoliceView.cs:11 | Kegels op de minimap, limietbord, rood licht en zoekcirkel overdag in beeld. |
| 1685 | Telefoondiensten en Kiekdoar: contacten, boot en heli brengen, foto ... | alleen beeld ontbreekt | godot/src/Gde.Game/Phone/PhoneServices.cs:25, godot/src/Gde.Game/Transit/PhoneDesk.cs:35 | Beeld van brengdiensten, fotodoel en filmende omstanders. |
| 1686 | Racen: herstart, flitsrecord, rollenbank, sterren, spookrijder ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Activities/ActivitySystem.cs:497, godot/src/Gde.Game/Activities/RestartHold.cs:4 | Beeld van herstart en driftscore. |
| 1694 | Wereld afwerking vervolg: platteland uit de lucht, platte daken ... | alleen beeld ontbreekt | godot/src/Gde.Game/Atmosphere/MorningMist.cs:7, godot/src/Gde.Game/VehicleModels/PlateText.cs:7 | Nevel, etalageruit, kenteken en boomkroon beoordelen. |
| 1712 | Wegen, markeringen, overwegen en bruggen volgens de echte wereld | deels | godot/src/Gde.World/RoadRules.cs:22, godot/src/Gde.Game/Transit/CrossingMeshes.cs:8, godot/src/Gde.Game/TileStreamer.cs:475 | Spitsstrook, laadvenster, verkeerseilanden en brugaansluitingen (Middelberterweg, Eemshavenweg) niet gevonden of gemeten. |
| 1714 | Verkeersborden volgens RVV 1990 | deels | godot/src/Gde.Simulation/Traffic/TrafficSignals.cs:9, godot/src/Gde.Game/Props.Street.cs:203, docs/beeld-27-12/borden | Voorwegwijzers, afritnummers, rijstrookpijlen, tunnelportalen en toeritdosering niet gevonden. |
| 1715 | Wereldsfeer en detail: levende vignetten, eten en drinken, concert en ... | alleen beeld ontbreekt | godot/src/Gde.Simulation/Pedestrians/Vignettes.cs:26, godot/src/Gde.Game/CityLife/VignetteView.cs:9, godot/src/Gde.Game/Services/ConcertLight.cs:6 | Vignetten en concert in beeld en gehoor. |
| 1716 | Wereldsfeer en detail: iconische plekken, nachtlicht, kramen en ... | alleen beeld ontbreekt | godot/tools/Gde.Baker/DetailAtmosphere.cs:496, godot/src/Gde.Game/Effects/CityMood.cs:191 | Nachtbeeld van snoeren, neon, schepen, paard op sokkel en kramen. |
| 1720 | Kaart: fog of war, zoomniveaus en onderscheid van activiteitstypen ... | klaar | godot/src/Gde.Game/Map/FogMask.cs:4, docs/beeld-28-12/kaarticonen/na-lagen.jpg, docs/beeld-28-12/kaarticonen/na-legenda.jpg | Niets; het zoomfilter voor horeca is van na deze beelden. |
| 1721 | Kleding: herkenbare outfits (supporter, politie, hulpdiensten ... | alleen beeld ontbreekt | godot/src/Gde.Game/Characters/RoleOutfits.cs:11, godot/src/Gde.Game/Main.World.cs:234 | Agent, supporter, brandweer en fiets- en motoragent in beeld. |
| 1722 | Slim renderen en streamen: culling, HLOD, voorspellend laden ... | deels | godot/src/Gde.Game/TileStreamer.cs:21, godot/src/Gde.Game/Ui/Logic/FrameBudget.cs:7 | Geen occlusieculling in godot/src; HLOD en adaptieve kwaliteit niet gemeten. |
| 1723 | Voertuigen: eigen modellen per echte klasse en echte vlootverdeling | klaar | godot/src/Gde.Simulation/Traffic/FleetMix.cs:7, godot/src/Gde.Simulation/Vehicles/TrafficLooks.cs:36, docs/beeld-29-12/voertuigen/auto-overzicht.jpg, docs/beeld-29-12/voertuigen/zwaar-overzicht.jpg | Niets; het aandeel per wijk niet gemeten in het spel. |
| 1726 | Echte data: straatbeeld (Mapillary): borden, meubilair en gevelkleuren | alleen beeld ontbreekt | godot/tools/Gde.Baker/scenery_export.mjs, godot/tools/Gde.Baker/street_export.mjs, godot/tools/Gde.Baker/BuildingRules.cs:58 | Borden, meubilair en gevelkleuren naast straatfoto's. |
| 1730 | Echte data: stadsmeubilair, CBS-buurtprofielen en openingstijden | alleen beeld ontbreekt | godot/src/Gde.Simulation/CityLife/RealHours.cs:8, godot/src/Gde.Simulation/CityLife/Neighbourhoods.cs:12 | Gemeentemeubilair en bomen in beeld; fonteinen en verkeerslichten van de gemeente niet gebruikt. |
| 1731 | Echte data: drukte en volledige dienstregeling | klaar | godot/src/Gde.Simulation/Transit/RealTimetable.cs:16, godot/src/Gde.Simulation/Traffic/FleetMix.cs:7 | Niets; niet gemeten in het spel. |
| 1733 | Top 100 kunstwerken in de provincie | alleen beeld ontbreekt | godot/src/Gde.World/ArtPlacement.cs:10, godot/tests/Gde.Tests/ArtRouteTests.cs:7 | Wereld herbakken en kunstwerken in beeld; gaten in de lijst door ontbrekende data. |
| 1734 | Dedicated server als releaseartefact met handleiding | deels | godot/scripts/server_pack.sh, docs/GODOT-SERVER.md | QR-code ontbreekt; Linux, macOS en echte router niet geprobeerd. |
| 1739 | Auto's: doorzichtige ramen en interieur voor alle voertuigen | alleen beeld ontbreekt | godot/src/Gde.Game/VehicleModels/TrafficInsides.cs:10, godot/src/Gde.Game/VehicleModels/VehicleModels.cs:51, docs/beeld-27-12/auto-binnen/personenautos-na.jpg | Vracht, bus, trekker, boot en toestellen van binnen; dag, nacht, gebarsten glas. |
| 1740 | Stations: alle treinstations en grote busstations als hero/hero-licht | deels | godot/tools/Gde.Baker/DetailStations.cs:15, docs/beeld-29-12/integratie-16/stations-en-parkeren.jpg | Borden op perronsets, interieurs en voetgangersbruggen open; shot-6 in het beeld toont een witte ondergrond en open wand, nakijken. |
| 1741 | Parkeren: alle plekken uit echte data, dynamische bezetting en ... | deels | godot/src/Gde.Game/Settings/GameSettings.cs:109, godot/src/Gde.Simulation/Vehicles/ParkingBays.cs:27, docs/beeld-29-12/integratie-16/blauwe-zone-en-vakken.jpg | In- en uitparkeeranimatie en alarmlichten niet gevonden; parkeerwacht kan door muren lopen (niet gecontroleerd). |
| 1754 | Karaktermaker: uiterlijk van Tammo en Tessa, kast en pashokje ... | klaar | godot/src/Gde.Game/Wardrobe/CreatorScreen.cs:16, docs/beeld-27-12/karaktermaker/outfits.jpg, docs/beeld-28-12/ronde8/wie-ben-je.jpg | Niets; in twee vensters niet bekeken. |
| 1756 | Animaties met voorwerpen: eten, drinken en vasthouden | alleen beeld ontbreekt | godot/src/Gde.Game/Characters/Umbrellas.cs:7, godot/src/Gde.Game/Characters/HandItems.cs:7 | Beeld van de animaties met voorwerpen (deken, paraplu, beker). |
| 1828 | Toetsen en controller per situatie instellen (te voet, voertuig ... | klaar | godot/src/Gde.Game/Input/Bindings.cs:9, godot/src/Gde.Game/Input/RebindScreen.cs:8 | Niets (geen beeldwerk); menucontext niet gespeeld. |
| 1829 | Meer dan acht spellen bewaren, met robuuste opslag | klaar | godot/src/Gde.Simulation/Saving/SaveStore.cs:34, godot/src/Gde.Simulation/Saving/SaveStore.All.cs:93 | Niets; volle schijf en twee instanties niet geprobeerd. |
| 1831 | Menu's: doelen uit Stitch-PR's 1826, 1827 en 1830 nalopen op de ... | klaar | godot/src/Gde.Game/Menu/GameMenus.cs, docs/beeld-27-12/ui3-basis/nu-grootste-tekst.jpg | Niets; dialooglevensloop niet apart nagelopen. |
| 1833 | Eerste start: beeldmeting zonder de speler te laten wachten | klaar | godot/src/Gde.Game/Ui/Hud.cs:87, godot/dekking/VRAGEN.md | Vervallen: de benchmark voor spelers vervalt (eigenaar 28-12, VRAGEN 8). Sluiten als n.v.t. |
| 1847 | Land en bedrijf: inhoud van Overzicht onderbrengen zonder tussenscherm | alleen beeld ontbreekt | godot/src/Gde.Game/Business/BusinessPages.cs:77, docs/beeld-28-12/integratie-15/boerderij-machines.jpg | Scherm Land en bedrijf zonder tabblad Overzicht in beeld. |
| 1855 | Vijf wereldtests rood op een verse wereld (garage-loket ... | klaar | godot/tests/Gde.Tests | JavaScript-tests; in de Godot-commits afgehandeld, hier niet gedraaid. |
| 1884 | Platteland is nog leeg: grote kale grasvlakken zonder hekken, bomen ... | alleen beeld ontbreekt | godot/src/Gde.World/RuralPlanting.cs:81, docs/beeld-28-12/gras/na-niehove.jpg | Erfsingels, boomgroepen, hoog gewas en vee in de wei na herbakken. |
| 1885 | Boerderijwerktuigen: bewegende delen als ze werken, zichtbaar ... | alleen beeld ontbreekt | godot/src/Gde.Game/Driving/TractorGearView.Tools.cs:10 | Werkende werktuigen, vulniveau en kapotte stand in beeld. |
| 1887 | Vrachtwagens en aanhangers in de wereld: verhuiswagens, trekkers met ... | klaar | godot/src/Gde.Simulation/Vehicles/TrafficRigs.cs:26, godot/src/Gde.Simulation/Vehicles/TrailerYards.cs:9, godot/src/Gde.Game/VehicleModels/VehicleModels.cs:202, docs/beeld-29-12/voertuigen/zwaar-overzicht.jpg | Niets aan modellen; in het verkeer en op bedrijventerreinen niet bekeken. |
| 1893 | Alle 3D-voertuigen en voertuigmods kritisch nalopen | deels | godot/src/Gde.Game/VehicleModels/TuningKit.cs:10, docs/beeld-29-12/voertuigen/auto-overzicht.jpg, docs/beeld-29-12/voertuigen/oude-koplampen.jpg | Mods op sedan, bus en motor en het stadsbusinterieur niet nagekeken; spoiler hatchback en zwevende dakmods controleren. |
| 1919 | Godot-port: functie-inventaris | deels | godot/dekking/STAND.md, godot/dekking/VRAGEN.md | Drie regels "ontbreekt": saveveld postgame, bouwen zonder game/js (scenery_export.mjs en street_export.mjs importeren het nog), beeldronde. Akkoord eigenaar op de inventaris. |

## Gesloten bugs

214 issues met het label `bug`, gesloten sinds 25-11, naast [GODOT-REGRESSIE.md](GODOT-REGRESSIE.md) (ronde e) en
`godot/regressie/gesloten-a.tsv` tot en met `-c.tsv`. Alle 214 staan in die lijsten. Waar ronde e een nummer heeft,
telt dat oordeel.

| Stand | Aantal |
|---|---|
| nagekeken of gedekt door code | 73 |
| kwam terug en is hersteld (#1692, #1612, #1551, #1506) | 4 |
| niet van toepassing (alleen JavaScript of Electron) | 32 |
| gedekt door dezelfde brondata, niet in beeld (#1745, #1495, #1430, #1045) | 4 |
| niet te controleren zonder spelen | 7 |
| gezichten en animatie: gemeld, niet bekeken | 8 |
| onduidelijk: niet apart nagekeken | 86 |

Er is geen teruggekomen bug gevonden die nog openstaat. Voor **101 van de 214** (86 + 8 + 7) is dat ook niet
aangetoond; dit is het grootste gat van deze controle.

- Niet te controleren: #1700 (woonboot), #1470 (eerste beeld), #1335, #1201 (film), #1047 (auto's langs gevels),
  #1046 (stilstand bij start), #1020 (taxi door gebouw).
- #1335 is een echt verschil: de port heeft geen privégarage om in te lopen; voertuigen haal je via het menu bij de
  voordeur. De eigenaar moet dat accepteren of het wordt werk.
- Gezichten en animatie: #1532, #1520, #1516, #1515, #1403, #1351, #1350, #1349.
- Onduidelijk, onder meer: #1699 (Elfbruggenrace), #1702 (leeg grijs interieur), #1525 (kledingwinkel), #1517
  (camera in appartement), #1537 (missies te vroeg), #1444 en #1548 en #1410 (laden en pop-in), #1083 (boten in een
  sloot). De volledige lijst staat in de tsv-bestanden.
- Open punt uit ronde e zonder issue: "Gedempt" heeft geen aanduiding op de HUD.

## Resterend werk

Pakketten binnen een golf raken niet dezelfde bestanden. Twee dingen gaan na elkaar: **herbakken van de wereld**
(een keer, na golf 1) en **de beeldronde** (een spelvenster tegelijk, zonder testvensters op de pc van de eigenaar).
Gedeelde bestanden (`CHANGELOG.md`, `godot/text/*.nl.json`, `Gde.Tests.csproj`) voegt de coördinator samen.

### Golf 1: bouwen, parallel

| Prio | Pakket | Issues | Bestanden |
|---|---|---|---|
| 1 | P1 Films en missiedecor | #1659 (M30.intro), #955 | `Cutscenes/Coverage.cs`, `godot/data-src/cutscenes`, `Places/Dressing.cs` |
| 1 | P2 Speelronde gesloten bugs | 101 gesloten bugs hierboven | geen; vondsten worden bugissues en gaan naar het pakket van dat bestand |
| 1 | P3 Meten en prestaties | #1613, #1722, #1320 | `godot/scripts/measure.sh`, `TileStreamer.cs`, `FrameBudget.cs`, `Gde.Baker/Horizon.cs`; meten exclusief |
| 2 | P4 Kennissen en straatleven | #1618, #1681, #1621 | `Pedestrians/Acquaintances.cs`, `PedestrianSystem.*`, `Services/StreetDeeds.cs`, `SideFollowUps.cs` |
| 2 | P5 Wegen, borden en bakken zonder `game/js` | #1712, #1714, #1919 | `Gde.World/RoadRules.cs`, `Gde.WorldBuilder`, `scenery_export.mjs`, `street_export.mjs`, `SignBoards.cs` |
| 2 | P6 Plekken in de wereld | #1221, #1504, #1353, #1635, #1740 | `Gde.Baker/Paving.cs`, `BuildingRules.cs`, `Furniture.cs`, `DetailAirfields.cs`, `DetailStations.cs` |
| 2 | P7 Voertuigen en vervoer | #1533 (na beeld), #1893, #1565, #1631, #1741 | `VehicleModels/TuningKit.cs`, `LookKit.cs`, `Vehicles/*Boarding.cs`, `SideJobs/Machinist*.cs`, `ParkingBays.cs` |
| 3 | P8 Verhaalbedragen | #1682 | `godot/data-src/story`, `Story/` |
| 3 | P9 Los gereedschap | #1301, #1734, #1919 (saveveld postgame) | `.github/workflows/nacht.yml`, `Gde.Game/Server`, `Saving/JsImporter.cs` |
| 3 | P10 Geluid beluisteren | #1434, #1677 (bewonersregels zonder stem) | `game/audio`, `godot/text/audio.nl.json` |
| 3 | P11 Verkennen | #1641 | `Activities/Rules` (klimtoren), `Map/MapSystem.cs`, `City/CollectiblesView.cs` |

### Golf 2: herbakken, daarna de beeldronde

Herbakken: #917, #1372, #1556, #1733, #1740, #1884, #1320. Daarna per set een map onder `docs/`:

| Set | Issues |
|---|---|
| B1 wereld en weg | #917, #1438, #1694, #1716, #1726, #1730, #1733, #1884 |
| B2 voertuigen en werk | #1533, #1628, #1629, #1686, #1739, #1885, #1627, #1721 |
| B3 interieur en figuren | #1151, #1372, #1400, #1401, #1556, #1611, #1677, #1756 |
| B4 schermen en eerste uur | #1597, #1615, #1617, #1847, #1117, #1179, #1684, #1685, #1715 |

### Voor de eigenaar

- #1335: geen loopgarage in de port; accepteren of bouwen.
- #1919: akkoord op de inventaris en op de beeldronde.
- #1610 en #1644: sluiten met "niet op hardware bewezen"; #1833: sluiten als vervallen.
