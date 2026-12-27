# Architectuurreview Godot-port (godot/, branch godot/main), 27-12

Alleen gelezen; niets gebouwd, gestart of getest. Bevindingen komen uit lezen en tellen (grep), niet uit een profiler.
Impact op frametijd is dus niet gemeten. Tellingen met regex zijn bij benadering. Paden relatief aan godot/.

## Metingen

| Onderdeel | .cs-bestanden | regels |
|---|---|---|
| src/Gde.Game | 324 | 39.533 |
| src/Gde.Simulation | 257 | 36.509 |
| src/Gde.Net | 21 | 3.186 |
| src/Gde.World | 8 | 1.658 |
| src/Gde.Core | 4 | 266 |
| Totaal incl. tests en tools | 709 | 99.221 |

- Grootste bestanden: tests/Gde.Tests/SoakRig.cs 681, Football/Match.cs 600, Story/StorySystem.cs 594, Game/TileStreamer.cs 581,
  Net/HostSession.cs 556, Transit/TrainSystem.cs 552. Niets boven 700: de God-klassen zitten in `partial`.
- `Main`: 17 bestanden, 2.477 regels, ca. 103 velden en 125 methoden.
- `GameSession`: 15 bestanden, 1.126 regels, ca. 88 publieke leden.
- 150 bestanden / 14.655 regels in Gde.Game gebruiken geen Godot.

## Wat goed is (niet aanraken)

- Simulation/World/Core/Net zijn Godot-vrij; alles gaat per PlayerId; in de Tick-methoden zelf staat geen LINQ.
- BudgetTests en `Check.Allocated` in 29 testbestanden.
- ADR 0027: geen `coop`, vrijwel geen Nederlandse identifiers.
- Eigen simulatiefysica en routing in plaats van PhysicsServer/NavigationServer is terecht (headless, deterministisch).

## De 10 verbeteringen

### 1. Spellogica uit de Godot-assembly (nieuw project Gde.Session)
- `tests/Gde.Tests/Gde.Tests.csproj` linkt ruim 60 bronbestanden uit Gde.Game en herschrijft de namespace met een
  tekstvervanging (`Gde.Game` -> `Gde.Linked`) in een MSBuild-target. Dat is legacy op dag 1.
- In Gde.Game staan echte systemen: Craft/{Atc,Balloon,Berth,FlightSchool,Glider,Pigeon}System, Transit/TourBoatSystem,
  Map/MapSystem, Menu/ProfileSystem, Phone/*, SideJobs/SideJobHost, Multiplayer/{Social,Lobby,HostRules},
  GameSession*.cs (incl. Cheats, Delivery).
- Gevolg: geen dedicated server (ADR 0069 noemt die) zonder Godot-project; de regel "geen Godot in Simulation" is omzeild.
- Actie: verplaatsen naar src/Gde.Session (Godot-vrij), tests verwijzen er gewoon naar, LinkGameSources weg.
  EnetLink blijft in Game achter ITransport. Meteen de dubbele ProjectReference naar Gde.Net in Gde.Game.csproj weg.
- Risico: laag-middel (mechanisch, veel namespaces; save- en wirenamen: JsonCodecs gebruikt `type.FullName` als
  berichtnaam, dus hernoemen verandert het protocol; versie ophogen is nu nog gratis).

### 2. Eén speelpad voor host en gast, en regels uit Main
- Dubbel: `Action()`/`GuestAction()` (Main.Input.cs, Main.Lan.cs), `ShowHud`/`ShowGuestHud` (Main.Hud.cs, Main.Lan.cs),
  `FillActors`/`DrawGuest` (Main.World.cs, Main.Lan.cs), `AfterTick`/`SimulateGuest`. 19+ `Guest`-vertakkingen.
  "Zelfde volgorde als Action() van de host" staat als commentaar: handmatig synchroon houden.
- Regels in de presentatie: Main.Events.cs:31 publiceert CrimeCommitted voor de lokale speler, HostRules.cs:41 voor de rest;
  herverschijnen/reizen (`Relocate`), loopcollisie (`Main.Walk`) zitten in Main. `Simulation.Step` neemt
  `MoveCommand`-posities ongecontroleerd over.
- `Me` wordt by value in schermen gestopt; daarom sloopt en herbouwt `RebindScreenToMe` alle schermen.
  `SaveStore.cs:186` en `HudModel` (Hud.cs:23) nemen PlayerId(1) aan.
- Actie: `IPlayerView` (status, prompts, voertuig, actoren) met host- en gastimplementatie; `ContextActions` in Session
  die (prompt-key, ICommand) levert; botsing-overtreding in één systeem; `LocalPlayer`-object in plaats van kopieën van `Me`.
- Risico: hoog (kern van de interactie; eerst contracttests host=gast per prompt).

### 3. Netwerksynchronisatie zonder volledige save per seconde
- `HostSession.Share` (ShareEvery = 1 s): `_sim.Save()` van alle systemen, per sectie `ToJsonString`, per peer `JsonNode.Parse`
  en weer serialiseren, ook als niets veranderde.
- Gast: `ClientSession.TryTakeState` doet `DeepClone` van de hele toestand, `LanGame.Show` roept `Simulation.Load` aan
  (Reset + Load van elk systeem, nieuwe Player-objecten) en `StreamWorld`. Vrijwel zeker een hapering van 1 Hz bij de gast.
- `StorySection` en `WorkSection` serialiseren JSON per speler op SnapshotHz = 20; WorkSection met LINQ en `string.Concat`.
- Kosten groeien met de speelduur (bezit, voortgang, telefoon): geen budget.
- Actie: dirty-versie per ISystem (contract in Core: coördinator), per speler gerichte secties, binaire codecs voor de
  20 Hz-secties, gast laadt alleen gewijzigde secties; budgettest op bytes en allocaties van Share en Load.
- Daarnaast (aparte ADR): `ReliableChannel` (Gde.Net/Reliable.cs) herbouwt wat ENet al biedt, want EnetLink is het enige
  echte transport en stuurt alles unreliable op 1 kanaal. Alleen vervangen als de resume-over-nieuwe-verbinding niet nodig is.
- Risico: hoog (handover, herverbinden en save delen dezelfde paden).

### 4. Eén tegellezer met budget; onbegrensde groei stoppen
- Negen plekken openen en ontleden zelf index.json/packs: World/NavStreaming.cs (WorldIndex), Terrain/TerrainWorld.Loading.cs,
  Countryside/CountrysideMap.cs, Transit/RailSource.cs, Game/Interiors/BuildingIndex.cs, Combat/CombatSurroundings.cs,
  Services/ServiceGeography.cs, Map/MapData.cs, Transit/TransitData.cs. Plus losse leescode in GameSession.Registry.cs:143.
- Daarbovenop eigen caches per systeem met elk een eigen (of geen) limiet.
- Onbegrensd: `BuildingIndex` (_buildings, _cells, _streets, _plans; nergens Remove) en daarmee `PremisesSystem._buildings`
  en `_shops` in GameSession: groeit met elke bereisde tegel.
- Synchroon wachten op het spelpad: BuildingIndex.Read (main thread, File + parse), CountrysideSystem.cs:235,
  TerrainWorld.Loading.cs:93/150/181, SideJobs/ProvinceSideJobWorld.cs:69.
- Actie: `TileSource` in Gde.World (index één keer, gedeelde blob-cache, byte-budget, gelijkwaardig voor N spelers),
  eviction voor gebouwen, budgettest "rijd door de provincie, geheugen blijft vlak".
- Risico: middel-hoog (gekochte panden moeten na eviction vindbaar blijven; volgorde van events/determinisme).

### 5. Allocaties per frame in de presentatie
- Main.Hud.cs `ShowHud`: `Prompts()` -> `Action()` + `SecondAction()` elk frame (tuple, closures, string.Format, concat),
  vóór de 0,2 s-rem; `Action()` scant ook alle voertuigen, bussen en treinen.
- Main.Moves.cs `DrawMoves`: `new List<string>()` + `string.Join` elk frame.
- Main.Hud.cs `AvoidClosures`: `key.ToString()` + nieuwe lambda elk frame.
- Gast: `ShowGuestHud` bouwt goal-string met LINQ elk frame.
- Overig: Map/MapScreen.cs (LINQ + Format in teken/updatepad), Transit/TransitScene.cs:205 (FirstOrDefault-closure),
  Phone/PhoneScreen.cs:248, Multiplayer/LobbyPanel.cs:39, Ui/Hud.Aids.cs:128.
- Actie: prompts op 10 Hz of op wijziging, strings alleen bij nieuwe waarde; uitgebreide FrameProbe met allocaties per onderdeel
  en een gate in de benchmark.
- Risico: laag.

### 6. Main opsplitsen
- Nu: partial klasse als zak met globale velden. Voorstel, elk een Node met eigen _Process en expliciete afhankelijkheden:
  `GameRoot` (boot, origin rebasing), `LocalPlayerController` (lopen/rijden/stance: Main.Player, Moves),
  `CameraRig` (PlaceCamera, EyeCamera, Unblocked), `WorldPresenter` (Main.World), `HudPresenter` (Main.Hud),
  `AudioPresenter` (Sound), `InteractionController` (Main.Input, Actions, Extras), `ScreenStack` (Main.Modules: Open,
  Rebind, counters, MouseMode op 16 plekken), `MultiplayerPresenter` (Main.Lan).
- `Handle(IEvent)` (Main.Events) en `_Input`-ketens vervangen door abonneren (`IPresenter.Handle`) resp. Godot's
  `_UnhandledInput` per node. 31 bestanden hebben al een eigen _Process.
- Testcode uit het spel: Main.Test.cs, Multiplayer/Test/LanTest.cs, --bench/--shots/--demo, RoutePath, FollowRoute
  naar een aparte harness-scene.
- Risico: middel (volgorde binnen een frame is nu impliciet; leg die vast met ProcessPriority).

### 7. GameSession als compositie
- 15 partials, ca. 88 publieke velden, `null!`-properties, volgordeafhankelijk bouwen (`AddModules`), `GetResult()` in de
  constructor, en de klasse implementeert zelf meerdere Surroundings-interfaces.
- Actie: per domein een module (`ServicesModule`/`CraftModule` bestaan al als patroon): Transport, Economy/Business,
  Street, Countryside, Activities; adapters als eigen klassen; kadaster-/pandenlogica (GameSession.Registry.cs, 224 regels)
  naar Simulation. Eén plek voor de systeemvolgorde.
- Risico: middel (volgorde van Simulation.Add bepaalt tick- en eventvolgorde: vastleggen in een test).

### 8. Gedeelde hulpfuncties
- Punt-in-polygoon 7x: GameSession.Registry.cs:198, Services/ServiceGeography.cs:101, Places/Areas.cs:56,
  Countryside/CountrysideMap.cs:56, Terrain/Grid.cs:106, Vehicles/TrailerYards.cs:89, Interiors/InteriorGeometry.cs:85
  (World/Polygons.cs bestaat).
- Afstand-op-twee-punten ca. 9x privé; hoek-wrap 40x in 28 bestanden (er zijn al `Wrap` in Vehicles/Physics.cs en DayClock.cs);
  ca. 10 verschillende `Hash`-functies; geld 2x (UiFormat.Money en ShopModel.Euro); 20 eigen `JsonSerializerOptions`.
- Actie: `Gde.Core.Geometry`/`Angles`, één `DataJson.Options`. Let op: hashes niet samenvoegen als de uitkomst wereld of
  saves bepaalt.
- Risico: laag (Core-wijziging door de coördinator).

### 9. Eén UI-thema, één instellingenopslag, Godot-voorzieningen
- Twee thema's: Ui/UiTheme.cs en Ui/Shops/ShopTheme.cs ("meant to give way"), eigen palet, fonts en Label/Button.
  Gebruik één Godot `Theme`-resource met type-variaties in plaats van overrides per control.
- Twee kwaliteits-enums: Settings/GameSettings.cs `GraphicsLevel` en Atmosphere/QualityLevel.cs `QualityName`
  (beide Laag/Middel/Hoog/Ultra).
- Instellingen verspreid: settings.json, input.json, combat.cfg (ConfigFile), release.json, map-layers.json, online-akkoord.
- Meshes/materialen: 38x `new StandardMaterial3D` en eigen Box-helpers in ca. 7 bestanden; gedeelde materiaalbibliotheek
  (ook beter voor draw calls).
- Eigen `Texts` mag blijven; hernoem de drie klassen `Texts` in Simulation naar `*TextKeys` (nu 4x dezelfde naam).
- Risico: laag-middel (uiterlijk; beelden nodig).

### 10. Dode en niet-aangesloten code, naamgeving
- Nergens aangeroepen (1 voorkomen): MenuModel.StepPart, AudioDirector.PlayStep en StopTheme, SpeechChannel.RadioMayTalk,
  HostSession.TryStatus, TrafficSystem.EdgeOf, FittingRoom.TryOn, WardrobeSystem.OpenFittingRoom, FarmSystem.FieldOf,
  Calendar.IsNazomer en SpecialsOn, SideJobSystem.SpotAt, GraphSideJobWorld, SightDef, AgendaSystem.SeenCount.
  Per stuk beslissen: aansluiten (paskamer, voetstappen lijken ontbrekende functies) of weg. Controleer tests en JSON vóór verwijderen.
- Naamgeving: enumleden Nederlands (WeatherKind, Difficulty, GraphicsLevel/QualityName, SummerKind); Difficulty wordt als
  getal bewaard, controleer per enum of de naam in data of saves staat vóór hernoemen. Onderdeel `Glue` -> ImportBridge.
- Risico: laag.

## Volgorde (parallel uitvoerbaar)

- Golf 0 (één agent, niemand anders in Gde.Game): #1. Kleine vooraf-PR door coördinator: Core-toevoegingen voor #3 en #8.
- Golf 1 (parallel, gescheiden bestanden):
  - A: #3 (Gde.Net, Multiplayer/*Section*, LanGame)
  - B: #4 (Gde.World, tegellezers, BuildingIndex, PremisesSystem, ServiceGeography)
  - C: #5 (Main.Hud, Main.Moves, Map, Transit-views, losse panelen)
  - D: #9 (Ui, Settings, Atmosphere-enum, materialen)
- Golf 2: E: #2 (na A en C; Main.Input/Lan/Events/Hud/World) en F: #7 (na B; alleen Gde.Session, publieke vorm gelijk
  houden of met E afstemmen).
- Golf 3: #6 (na E; alleen Main).
- Golf 4 (parallel, klein): #8 en #10, per map verdeeld; #8 in Simulation mag al in golf 1 buiten de bestanden van B.

Eerst vóór golf 1: budgettests voor Share/Load, geheugen bij reizen en allocaties per frame, zodat de winst aantoonbaar is.
