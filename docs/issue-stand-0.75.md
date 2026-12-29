# Stand van de open issues voor 0.75.0

Gelezen op `godot/integratie-21` (`3604a648b`), 29-12, met de reacties op de 72 open issues. Vervolg op
[EINDREVIEW-075.md](EINDREVIEW-075.md) (stand `0726ef699`): sindsdien zijn de rondes 17 tot en met 19 en de pakketten
met herstel, wegen, plekken, voertuigen, films en kennissen erbij gekomen. Bewijs is code, test of een beeld in de
repo. Het spel is voor dit overzicht niet gedraaid; van de beelden is een steekproef bekeken, de rest is op naam en
commit toegewezen.

## Klassen

- **a** klaar, met bewijs.
- **b** code klaar, een vereist beeld (of gehoor) ontbreekt.
- **c** klein of middelgroot codewerk.
- **d** groot werk, of het hoort bij een lopende werkstroom (wereldbouwer #1919, haperingen, zomerbeeld en gras,
  interieurs #1975, beelden van Forum, museum, HUD en plekken).
- **e** wacht op de eigenaar.

| Klasse | Aantal |
|---|---|
| a | 28 |
| b | 33 |
| c | 0 open (twee kleine punten uit #1973 en #1740 gebouwd op `godot/issues-ronde`) |
| d | 11 |
| e | 0 als hele issue; losse vragen onderaan |

## Issues

Paden onder `beeld-` staan in `docs/`, code in `godot/src/`.

| # | Klasse | Bewijs | Wat rest |
|---|---|---|---|
| 917 | b | `Gde.World/CoplanarFaces.cs`, `CoplanarFaceTests` | Wereld herbakken, flikkerbeeld op 5, 100 en 300 m |
| 955 | a | `beeld-29-12/p1-films/`, `beeld-28-12/gevels/race-finish.jpg`, changelog (plein M07, afstandsmeter M10) | Doorlopend spoor, niets concreets open |
| 1117 | b | `Gde.Simulation/Province/VillageParks.cs`, `beeld-27-12/herkenning/voetbalveld.jpg` | Een club op een echt veld en een uitwedstrijd |
| 1151 | b | `data-src/wardrobe/wardrobe.json` (15 vakken met modellen), snelwissel `outfit_next` | Sieraden, pols, handen en scheenbeschermers in beeld |
| 1179 | b | `Gde.Simulation/Football/Commentator.cs`, `Gde.Game/Activities/Stage/FootballStage.cs` | Een wedstrijd: regie, herhaling, scorebord, rust, kaarten |
| 1221 | a | `beeld-29-12/p6-plekken/` (Bourtange keien, paard en wagen, Appingedam, Vismarkt) | Niets |
| 1301 | a | `godot/regressie/`, stap in `.github/workflows/godot-beelden.yml` | Coördinator: een groene run in Actions bevestigen; nachtrooster blijft uit (besluit) |
| 1320 | d | `godot/tools/Gde.Baker/Horizon.cs`, `beeld-28-12/impostors/` | Horizonbake tot het eind draaien en meten |
| 1353 | a | `beeld-29-12/p6-plekken/` (kliko's, gevelplanten, dakdetails, bouwhekken, duiker) | Niets |
| 1372 | b | `beeld-28-12/gevels/hoeve-binnen.jpg`, `museum-binnen.jpg` | Flat opgeknapt en nieuw huis in beeld |
| 1377 | a | `data-src/story/act3.json`, `Gde.Game/Craft/BalloonSystem.cs` | Niet gespeeld |
| 1400 | b | `Gde.Simulation/Interiors/InteriorSeats.cs` | Zitten buiten en binnen, ook van een medespeler |
| 1401 | a | `beeld-29-12/ronde-17/2-inbraakmeter.jpg`, `Gde.Simulation/Interiors/BurglaryRules.cs` | Niets |
| 1434 | d | ruis- en luidheidsmeting van 29-12, nieuwe stemclips | Eerste halfuur naspelen, geluid beluisteren |
| 1438 | b | `CountrysideSystem.Farmers.cs`, `beeld-29-12/boeren/` | Hooibalen en werk per perceel in beeld |
| 1504 | a | `beeld-29-12/p6-plekken/grote-markt-noordwand-na.png` | Niets |
| 1533 | b | `beeld-29-12/p7-voertuigen/instappen.png`, `integratie-16/voertuigdeuren.png` | Boot, heli, vliegtuig, trein en tram in beeld |
| 1556 | b | `Gde.Game/Interiors/InteriorFloors.cs`, `beeld-29-12/ronde-17/2-lift.jpg` | Gang, appartementkeuze, hotel; hoort bij de beeldronde interieurs |
| 1565 | a | per speler: `DriveTrainCommand`, `TrainSystem.BoardDriven`, eigen overslaan in `CutsceneDirector`; `GuestActionTests` | Een trein heeft een machinist tegelijk; dat is geen hostrecht |
| 1597 | b | `Gde.Game/Economy/PerkPages.cs`, `beeld-28-12/issue-1597/` | De nieuwe knop en regels in beeld |
| 1611 | b | `Gde.Simulation/Wardrobe/StoryOutfitSystem.cs`, `beeld-28-12/figuren2/` | Kapsels en sieraden zichtbaar verschillend |
| 1613 | d | `godot/scripts/measure.sh`, doorlichting | Haperingen weg en opnieuw meten op een rustige pc |
| 1615 | b | `Ui/Logic/Hints.cs`, `Ui/NewGameScreen.cs` (toegankelijkheid), `data-src/progress/unlock.json` | Welkomkaart en gasthints in beeld. Een betaalde bijbaan "vanaf de start" is vervangen door het verhaalslot van #1537 (klus opent bij M02) |
| 1617 | b | `Gde.Game/Settings/SettingsCatalog.cs` (mono, overscan, kleuren), `Ui/Logic/LabelScale.cs` | Kaartlabels, ultrabreed en overscan in beeld |
| 1618 | a | `beeld-29-12/p4-kennissen/1618-*.jpg` | Niets |
| 1621 | a | `beeld-29-12/p4-kennissen/1621-*.jpg`, `Story/SideFollowUps.cs` | Niets |
| 1627 | b | `Traffic/TrafficSystem.Shots.cs`, `Traffic/Blinkers.cs` | Paniek op een druk plein |
| 1628 | b | `Vehicles/VehicleSystem.Rules.cs` (alarm), `ToggleTrailer` | Parkeerbon, wrak in het water, aanhanger |
| 1629 | b | `Gde.Game/Activities/RestartHold.cs`, `Racing/Dyno.cs`, `GhostCar.cs` | Balkregel, flitsmedaille, spookauto, rollenbank |
| 1631 | b | commit "halte-oordeel, drukte per uur en kaartverkoop" | Lijndienst in beeld |
| 1635 | a | `beeld-29-12/p6-plekken/eelde-baan-*.jpg` | Beeld van na het weglaten van de percelen over de baan |
| 1641 | a | `beeld-29-12/p8-verhaal/` (klim en sprong) | Niets |
| 1659 | a | `beeld-29-12/p1-films/m30-intro-voor.jpg` en `-na.jpg`, `Cutscenes/Coverage.cs` | 82 CS-T04-uitzonderingen zijn een bekende rest |
| 1677 | a | `beeld-29-12/ronde-17/`, stemmen (`08e171533`) | Niets |
| 1681 | a | `beeld-29-12/p4-kennissen/1681-publiek-blijft-na-concert.jpg` | Niets |
| 1682 | a | `Story/StepTips.cs`, meegroeiende bedragen en wachtstand (`6b7c2bbd4`, `633b08a35`) | Niets |
| 1684 | b | `Police/VisionCones.cs`, `Gde.Game/Map/PoliceCones.cs` | Kegels, limietbord, zoekcirkel |
| 1685 | b | `Gde.Game/Phone/PhoneServices.cs` | Brengdiensten, fotodoel, filmers |
| 1686 | b | `Activities/RestartHold.cs`, `ActivitySystem.cs` (drift) | Herstart en driftscore |
| 1694 | b | `Atmosphere/MorningMist.cs`, `VehicleModels/PlateText.cs` | Nevel, etalageruit, kenteken, boomkroon |
| 1712 | d | `beeld-29-12/p5-wegen/` | Wereld herbakken (plateaus, hek aan de grens nog niet in beeld); te lage doorrijhoogtes en de brug aan de Marneweg zijn wereldbouw |
| 1714 | a | `beeld-29-12/p5-wegen/` (afritborden, matrixborden, Overpass) | Spitsstroken en toeritdosering staan niet in de gegevens (`docs/SNELWEGBEBORDING.md`) |
| 1715 | b | `Pedestrians/Vignettes.cs`, `Services/ConcertLight.cs` | Vignetten en concert in beeld en gehoor |
| 1716 | b | `tools/Gde.Baker/DetailAtmosphere.cs`, `Effects/CityMood.cs` | Nachtbeeld van snoeren, neon, schepen, kramen |
| 1721 | b | `Characters/RoleOutfits.cs`, agenten in `beeld-29-12/ronde-17/` | Supporter, brandweer, fiets- en motoragent |
| 1722 | d | `TileStreamer.cs`, `Ui/Logic/FrameBudget.cs` | Occlusie en HLOD meten; hoort bij de haperingen |
| 1726 | b | `tools/Gde.Baker/scenery_export.mjs`, `street_export.mjs` | Borden, meubilair, gevelkleuren in beeld |
| 1730 | b | `CityLife/RealHours.cs`, `Neighbourhoods.cs` | Gemeentemeubilair en bomen in beeld |
| 1731 | a | `Transit/RealTimetable.cs`, `Traffic/FleetMix.cs` | Niet gemeten in het spel |
| 1733 | b | `Gde.World/ArtPlacement.cs`, `ArtRouteTests` | Herbakken en kunstwerken in beeld |
| 1734 | a | `godot/scripts/server_pack.sh`, serverproef op drie systemen (`a5388e82e`), `docs/GODOT-SERVER.md` | Echte router niet geprobeerd. De QR-code uit een oude reactie hoort niet bij de wens |
| 1739 | b | `VehicleModels/TrafficInsides.cs`, `beeld-27-12/auto-binnen/` | Vracht, bus, boot en toestellen; nacht en gebarsten glas |
| 1740 | a | `beeld-29-12/p6-plekken/` (perronbord, loopbrug Delfzijl West, hal) | Stationsinterieurs vallen onder #1975 |
| 1741 | b | `beeld-29-12/integratie-16/blauwe-zone-en-vakken.jpg`, `Vehicles/ParkingBays.cs` | In- en uitparkeren in beeld |
| 1756 | b | `Characters/HandItems.cs`, `Umbrellas.cs` | Animaties met voorwerpen in beeld |
| 1847 | b | `Gde.Game/Business/BusinessPages.cs` | Land en bedrijf zonder tabblad Overzicht in beeld |
| 1855 | a | JavaScript-tests; niet van toepassing op de port | Niets |
| 1884 | d | `Gde.World/RuralPlanting.cs` | Herbakken; erfsingels, hoog gewas en vee (werkstroom gras) |
| 1885 | a | `beeld-29-12/ronde-17/3-vulstanden.jpg`, `3-stuk-en-maaidorser.jpg` | Niets |
| 1893 | a | `beeld-29-12/p7-voertuigen/mods-*.png`, `zij-*.png`, `beeld-29-12/voertuigen/` | Niet in het rijdende spel bekeken |
| 1919 | d | `godot/dekking/STAND.md`: 2 regels ontbreken | Bouwen zonder `game/js` en de beeldronde; daarna akkoord van de eigenaar |
| 1964 | a | `beeld-29-12/p5-wegen/afritportaal-36b-voor.jpg`, `afritportaal-36b.jpg`, audit van de portaalpoten | Komt mee met de herbouw van de wereld |
| 1965 | a | `3fa59c6f3`, `beeld-29-12/p5-wegen/rand-*.jpg` | Komt mee met de herbouw |
| 1966 | b | `beeld-29-12/ring/`, `tools/Gde.Baker/ScreenAudit.cs` | Tunnels, viaducten en hoogspanningsmasten naast de werkelijkheid leggen |
| 1967 | a | `beeld-29-12/p5-wegen/lichten-*.jpg`, test op fasen zonder conflict | Niets |
| 1968 | a | `beeld-29-12/p5-wegen/matrix-*.jpg`, `PlacementAuditTests` | Niets |
| 1969 | b | `beeld-29-12/boeren/` | Buitenwegen, maaier, spuit, rooier en twee spelers |
| 1973 | d | zie hieronder | Beeldronde en de werkstromen zomerbeeld, interieurs en wereldbouw |
| 1974 | a | `a126061c6`, `f9458d044`, `CameraShakeTests` | Met het oog alleen op 25 m/s bekeken |
| 1975 | d | lopende werkstroom interieurs | |
| 1976 | d | museumdek en pleinen (`b73019196`, `0177cfc87`) | Geen beeld in de repo; werkstroom beelden |
| 1977 | d | Forum, parkeergarage en stalling (`d64ca2ba9`) | Geen beeld van de laatste stand; werkstroom beelden |

## #1973 per punt

- Hersteld: 2 (safehouses), 4 (missiebeelden), 6 en 10 (banner en overlappende kaarten), 14 (provinciekaart),
  16 ("Dit pand"), 21 (drukte en gras), 53 tot en met 56 (minispellen), de uitlegkaart op het titelscherm, camera,
  water en wegranden.
- Gebouwd op deze branch: 25 (groot naambord bij de Fietsdepot-handhaver).
- Open, werkstromen: 4 en 28 (licht en hitte), 22, 23, 37 en 38 (herhaling in gevels en dorpen), 29 en 30
  (snelweg bij de provinciegrens, hek nog niet in beeld), 32, 34, 35 (grond en akkers), 49 tot en met 52
  (interieurs), 40 (kaartautomaat op de weg: plek komt uit het spoor, niet uit het wegennet).
- Niet nagekeken: 3 en 45 (witte grond bij arrestatie, in beweging bekijken), 6 (grote duif tegen de gevel in de
  opening), 9, 11 tot en met 13, 15, 17, 18, 24, 41, 47.

## Voor de eigenaar

- #1919: akkoord op de inventaris nadat de beeldronde is gedaan.
- #1734: een echte router is niet geprobeerd; sluiten met die opmerking of zelf proberen.
- #1615: akkoord dat het verhaalslot (#1537) het punt "betaalde bijbaan vanaf de start" vervangt.

## Los gezien

- `CHANGELOG.md` heeft onder `[Unreleased]` dubbele regels door het samenvoegen (camera, rustiger scherm, kaartjes,
  bekenden, minikaart, zomers land). Opschonen voor de release.
