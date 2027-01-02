using System.Text.Json;
using Gde.Activities;
using Gde.Business;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Football;
using Gde.Countryside;
using Gde.Game.Craft;
using Gde.Game.SideJobs;
using Gde.Game.Activities;
using Gde.Game.Combat;
using Gde.Game.Interiors;
using Gde.Game.Services;
using Gde.Game.Transit;
using Gde.Interiors;
using Gde.Net;
using Gde.Places;
using Gde.Progress;
using Gde.Saving;
using Gde.Traffic;
using Gde.SideJobs;
using Gde.Transit;
using Gde.Vehicles;
using Gde.Wardrobe;
using Gde.World;

namespace Gde.Game;

/// <summary>The systems that sit on top of the driving, police and story core. Order matters only for events.</summary>
public sealed partial class GameSession
{
    public string WorldDirectory { get; }
    public string GameDirectory { get; }

    public VehicleCatalog VehicleCatalog { get; private set; } = null!;
    public ServicesModule Services { get; private set; } = null!;
    public CombatCatalog CombatCatalog { get; private set; } = null!;
    public CombatSystem Combat { get; private set; } = null!;
    public ArenaSystem Arena { get; private set; } = null!;
    public Gde.Moves.ColourSystem Colours { get; } = new();
    public CombatSurroundings CombatSurroundings { get; private set; } = null!;
    public ActivitySystem Activities { get; private set; } = null!;
    public FootballCareerSystem Football { get; private set; } = null!;
    public InteriorContent InteriorContent { get; private set; } = null!;
    public InteriorSurroundings InteriorSurroundings { get; private set; } = null!;
    public InteriorSystem Interiors { get; private set; } = null!;
    /// <summary>Who is inside which home, for drawing each other there.</summary>
    public HomePresenceSystem Homes { get; private set; } = null!;
    public SideJobSystem SideJobs { get; private set; } = null!;
    public CraftData CraftData { get; private set; } = null!;
    public CraftModule Craft { get; private set; } = null!;
    public BusinessModule Business { get; private set; } = null!;
    public WardrobeSystem Wardrobe { get; private set; } = null!;
    public ProgressSystem Progress { get; private set; } = null!;
    public ShopWindowSystem ShopWindows { get; private set; } = null!;
    public PartsCarSystem PartsCar { get; private set; } = null!;
    public ProgressCatalog ProgressCatalog { get; private set; } = null!;
    public PlaceCatalog PlaceCatalog { get; private set; } = null!;
    public PlacesSystem Places { get; private set; } = null!;
    public CountrysideData CountrysideData { get; private set; } = null!;
    public WorldCountrysideMap? CountrysideMap { get; private set; }
    public CountrysideSystem Countryside { get; private set; } = null!;
    public VoteSystem Votes { get; private set; } = null!;
    public VehicleDelivery Delivery { get; private set; } = null!;
    public CollectionRewardSystem CollectionRewards { get; private set; } = null!;
    public CheatSystem Cheating { get; private set; } = null!;
    public ImportedGames Imported { get; private set; } = null!;
    public PlaylistSystem Playlists { get; private set; } = null!;
    public BusinessCatalog BusinessCatalog { get; private set; } = null!;
    public RoadRageSystem Rage { get; private set; } = null!;

    /// <summary>Null when the built world has no public transport (a city-only build without the province).</summary>
    public TransitData? Transit { get; private set; }
    public TrainSystem? Trains { get; private set; }
    public PlatformRoundSystem? PlatformRounds { get; private set; }
    public MachinistSystem? Machinist { get; private set; }
    public BusSystem? Buses { get; private set; }
    /// <summary>The buses near players as vehicles of the world (ADR 0136).</summary>
    public RealBusSystem? RealBuses { get; private set; }
    public LineShiftSystem? LineShifts { get; private set; }
    public BridgeSystem? Bridges { get; private set; }
    public JourneySystem Journeys { get; } = new();
    public LockSystem? Locks { get; private set; }

    /// <summary>Waiting for somebody who fell away; a session that ends stops it.</summary>
    public WaitSystem Waiting { get; } = new();

    // the buildings of the city: the slowest thing to read, and it needs nothing but the roads
    private Task<(InteriorContent Content, BuildingIndex Index)> ReadBuildings(string dataDirectory, NavGraph graph, WorldIndex index) => Task.Run(() =>
    {
        var content = InteriorContent.Load(Path.Combine(dataDirectory, "interiors"));
        return (content, BuildingIndex.Load(WorldDirectory, content, graph, index, Path.Combine(WorldDirectory, "interiors")));
    });

    private void AddModules(string dataDirectory, NavGraph graph, WorldIndex index, Task<(InteriorContent Content, BuildingIndex Index)> buildings)
    {
        string Data(string name) => Path.Combine(dataDirectory, name);
        // slow and independent of the simulation: read on the side
        var transit = Task.Run(LoadTransit);

        Services = ServicesModule.AddTo(Simulation, dataDirectory, WorldDirectory, graph, Clock, Weather, Vehicles, Police, Story, World);
        Services.Emergency.Surface = RoadHeight;
        AddMadeProps();
        Services.Scenes.SideDone = Story.IsDone;

        CombatCatalog = CombatCatalog.Load(Data("combat"));
        CombatSurroundings = new CombatSurroundings(Pedestrians, Vehicles, Traffic, World, Simulation,
            player => Story.MissionOf(player) is not null, Gde.Game.Combat.CombatSurroundings.LoadHospitals(WorldDirectory));
        CombatSurroundings.Police = Police;
        Combat = new CombatSystem(CombatCatalog, new ShopArsenal(Economy.Shop), CombatSurroundings);
        Simulation.Add(Combat);
        Arena = new ArenaSystem(Economy.Wallet, player => !Combat.View(player).Passive && Vehicles.VehicleOf(player) is null);
        Simulation.Add(Arena);
        Simulation.Add(new CyclistSystem(Traffic, Vehicles));
        Rage = new RoadRageSystem(Traffic, Vehicles, Economy.Wallet) { Health = player => Combat.View(player).Health };
        Simulation.Add(Rage);

        var lastStep = StoryContent.Steps.LastOrDefault(s => !s.Optional)?.Id;
        Activities = new ActivitySystem(ActivityData.Load(Data("activities")), Economy.Wallet, new ActivityWorld(Clock, Weather, World.Terrain!, Vehicles,
            player => lastStep is not null && Story.IsDone(player, lastStep), [.. CraftData.Strips])
            { Bridges = () => Bridges, WaterNet = Path.Combine(GameDirectory, "vaarnet.json") });
        // nobody walks across the kart track
        var clear = new Gde.Places.ClearZones();
        var kart = Activities.Data.Courses.Routes["kartbaan"];
        clear.Add([.. kart.Points.Select(p => (p.X, p.Y))], kart.Radius);
        Pedestrians.Cleared = clear;
        Football = new FootballCareerSystem(FootballData.Load(Data("football")), Economy.Wallet);
        Activities.Fixtures = Football;
        Activities.Growth = player => Gde.Story.PaceSystem.Growth(step => Story.IsDone(player, step));
        Simulation.Add(Activities);
        Simulation.Add(Football);
        CollectionRewards = new CollectionRewardSystem(CollectionRewardSystem.Load(Data("activities")));
        Simulation.Add(CollectionRewards);

        var (interiorContent, buildingIndex) = buildings.GetAwaiter().GetResult();
        InteriorContent = interiorContent;
        InteriorSurroundings = new InteriorSurroundings(buildingIndex, () => Clock.Hour, () => Clock.Day, player => Police.Status(player).Stars);
        var nearby = new List<long>();
        ShopWindows = new ShopWindowSystem((x, y) =>
        {
            if (buildingIndex.Baked is not { } baked) return null;
            buildingIndex.Near(x, y, nearby, false);
            foreach (var id in nearby)
                if (baked.Front(id) is { } interior && ShopWindowSystem.Find(id, interior, x, y) is { } pane) return pane;
            return null;
        });
        Simulation.Add(ShopWindows);
        Interiors = new InteriorSystem(interiorContent, Economy.Wallet, InteriorSurroundings);
        Simulation.Add(Interiors);
        Simulation.Add(Homes = new HomePresenceSystem());

        SideJobs = SideJobHost.AddTo(Simulation, Economy, Vehicles, dataDirectory,
            new ProvinceSideJobWorld(index, () => Clock.Hour, () => Weather.In(Gde.Environment.Region.Stad).Wet > 0.2, Economy.Career.JobLevel)
            {
                Rig = p => Vehicles.VehicleOf(p) is { } v ? (v.Heading, v.Speed) : null,
                // a tuned car of your own: each visible upgrade is a fifth of the shine
                Flash = p => Vehicles.VehicleOf(p) is { StolenBy: null } own ? System.Numerics.BitOperations.PopCount((uint)own.Tuning) / 5.0 : 0,
            },
            player => Story.MissionOf(player) is not null);

        PlaceCatalog = PlaceCatalog.Load(Data("places"));
        TerracePlaces = PlaceCatalog.Terraces;
        Pedestrians.Terraces = new Gde.Pedestrians.TerraceSeats(TerracePlaces);
        foreach (var (area, level) in PlaceCatalog.HouseAreas()) Economy.Property.AddArea(area, level);
        RegisterParcels(index);
        Places = new PlacesSystem(PlaceCatalog);
        Simulation.Add(Places);
        AddLife(dataDirectory);

        BusinessCatalog = BusinessCatalog.Load(Data("business"));
        Business = BusinessModule.AddTo(Simulation, BusinessCatalog, Economy.Wallet, new EconomyLand(Economy.Property));
        // who was dropped by after a side story may apply at a shop (issue 1621)
        Business.Premises.Acquainted = player => SideFollowUps.VisitedBy(player);
        RegisterBusinesses(buildingIndex);
        RegisterHoldings(dataDirectory);
        Economy.Jobs.Reputation = Business.Reputation.JobFactor;
        Economy.Garage.NetPrice = Business.Reputation.DiscountedPrice;
        Clock.Watched = player => Police.Status(player) is { Stars: > 0, Phase: Gde.Police.PolicePhase.Chase };
        Economy.Career.EventFactor = trade => EventTasks.PayFactor(trade, Clock.Day);
        Police.FineFactor = player => Economy.Policy.Has(player, PolicySystem.Speeding) ? PolicySystem.FineShare : 1;
        Wardrobe = new WardrobeSystem(WardrobeCatalog.Load(Data("wardrobe")), Economy.Wallet, () => Clock.Day,
            neighbourhoodOf: shop => shop.IndexOf(':') is var at && at > 0 ? shop[(at + 1)..] : null,
            shopsClosedFor: player => Police.Status(player).Stars > 0);
        Simulation.Add(Wardrobe);

        Imported = _imported;
        ProgressCatalog = ProgressCatalog.Load(Data("progress"));
        Progress = new ProgressSystem(ProgressCatalog, Economy.Wallet, this, player => Imported.Get(player)?.Achievements);
        Simulation.Add(Progress);
        // the world knows you: recognised in the street after your own story and careers
        Simulation.Add(new Gde.CityLife.RecognitionSystem(
            Gde.CityLife.EchoData.Parse(File.ReadAllText(Data(Path.Combine("citylife", "echoes.json")))),
            Story.IsDone, Economy.Career.JobLevel, Pedestrians.CopyTo,
            player => Story.MissionOf(player) is not null || Police.Status(player).Stars > 0 || Activities.RunOf(player) is { Done: false }));
        PartsCar = new PartsCarSystem(Progress.Discovered, Vehicles);
        Simulation.Add(PartsCar);
        AddExploration();
        AddLookouts(dataDirectory);

        CountrysideData = CountrysideData.Load(Data("countryside"));
        CountrysideMap = WorldCountrysideMap.Load(WorldDirectory);
        Countryside = new CountrysideSystem(CountrysideData, CountrysideMap, this, this);
        Simulation.Add(Countryside);
        Countryside.Machines = new FarmMachineSystem(Countryside, Vehicles, this) { Owned = ParcelBought };
        Simulation.Add(Countryside.Machines);
        World.Terrain!.LowWalls.Add(new Gde.Places.ContainerYard(World.Terrain.TerrainHeight));
        World.Terrain!.LowWalls.Add(new HomeGarageWalls(World.Terrain.TerrainHeight, HomeGarageOpen));
        // hedges, fences and bales stop cars and walkers as they are drawn
        World.Terrain!.LowWalls.Add(new FieldWalls(Countryside.ParcelsNear, () => Clock.Day, World.Terrain.TerrainHeight)
        {
            Bought = ParcelBought,
            Stamp = () => Economy.Property.OwnedCount(Simulation.Players),
        });

        AddWildlife();

        Votes = new VoteSystem();
        Simulation.Add(Votes);
        Simulation.Add(Waiting);
        Simulation.Add(new Multiplayer.CrewSystem(Economy.Wallet));
        Simulation.Add(HomeRooms);
        CombatSurroundings.Apart = (a, b) => !SameSpace(a, b);
        Simulation.Add(new Gde.Anim.PostureSystem());
        Simulation.Add(Colours);

        Delivery = new VehicleDelivery(Vehicles, World.Terrain!.IsWater);
        Simulation.Add(Delivery);
        Economy.Garage.DeliverRefused = Delivery.Refusal;
        Cheating = new CheatSystem(Story.IsDone, Progress.IsUnlocked, Map, Vehicles, Delivery,
            new CheatWorld(Clock, Weather, Traffic, Vehicles, player => Story.MissionOf(player) is not null,
                (player, weapon) => Economy.Shop.SetAmmo(player, weapon, Economy.Shop.Ammo(player, weapon) + 1)));
        Progress.Blocked = Cheating.Blocks;
        Simulation.Add(Cheating);
        (Vehicles.GripFactor, Vehicles.PowerFactor) = (Cheating.Grip, Cheating.Power);
        Vehicles.StartHeld = Activities.StartHeld;
        Economy.Farm.WagonRoom = Business.Wagons.FarmRoom;
        // a goal inside a building is reached at its wall
        Clock.InScene = p => Story.MissionOf(p)?.Current.Kind == Gde.Story.StageKind.Scene;
        // no hiding in bed while the police are on your heels (safehuizen.js policeWatching)
        Clock.SleepRefused = p => Police.Status(p).Phase == Gde.Police.PolicePhase.Chase ? new TextKey("env.skip.refused_police") : null;
        Story.Outline = (pinX, pinY, x, y) => World.Terrain?.OutlineDistance(pinX, pinY, x, y) ?? double.PositiveInfinity;
        Playlists = new PlaylistSystem(Economy.Wallet, Progress.IsUnlocked);
        Simulation.Add(Playlists);

        Transit = transit.GetAwaiter().GetResult();
        AddTransit(dataDirectory, Transit);

        AddEconomyExtras();
        AddBooksAndChains();
        AddHomes(dataDirectory);
        AddMuggings();
        AddProfile();
        AddStoryGate(dataDirectory);
        AddActPerks();
        AddOwnedVehicles();
        AddPoliceHooks();
        AddCityLife(dataDirectory);
        AddFolk();
        Simulation.Add(new Glue(this));

        Imported.Takeover = TakeOver;
        AddJourneys(graph);
        Map.TravelBlock = player => Journeys.Of(player) is not null || Trains?.Rider(player) is not null || Buses?.Riding(player) is not null
            ? new TextKey("map.travel.riding")
            : Police.Status(player).Stars > 0 ? new TextKey("map.travel.wanted")
            : Vehicles.VehicleOf(player) is not null ? new TextKey("map.travel.vehicle") : null;
        Map.DropOff = at => World.Terrain is { } terrain && terrain.InBuilding(at.X, at.Y) && terrain.NearestRoad(at.X, at.Y, out var street, out _) ? street : at;
        Map.JumpBlock = player => Story.MissionOf(player) is not null ? new TextKey("map.travel.jump_mission")
            // a jump would win the round or the match: work and games are travelled
            : SideJobs.RunOf(player) is not null || Economy.Jobs.CurrentShift(player) is not null || Kade.Busy(player) || Sailing.Busy(player)
                || Freight.Run(player) is not null || Activities.IsBusy(player) ? new TextKey("map.travel.jump_busy") : null;
    }

    private TransitData LoadTransit() => TransitData.Load(WorldDirectory, GameDirectory);

    private void AddTransit(string dataDirectory, TransitData transit)
    {
        var plan = TrainPlan.Build(RailData.Load(WorldDirectory), transit.Timetable, File.ReadAllText(Path.Combine(dataDirectory, "transit", "network.json")));
        Trains = new TrainSystem(plan, Clock, Economy.Wallet);
        Trains.Roam([.. transit.Lines.Select(l => new FreeLine(l.Name, l.Route,
            [.. l.Stops.Where(s => !s.OffMap).Select(s => (s.Name, s.S))]))]);
        // the rails of the province lie on the terrain, those of the city on their lifts
        Simulation.Add(new TrainContactSystem(Trains, Vehicles, Pedestrians, (x, y) => World.Terrain!.TerrainHeight(x, y) + transit.RailHeight(x, y)));
        Buses = new BusSystem(transit.Buses, Clock, File.ReadAllText(Path.Combine(WorldDirectory, "index.json"))) { Surface = RoadHeight };
        Journeys.Surface = (x, y, heading, from, mode) => mode == RideMode.Train
            ? World.Terrain is { } land && land.Ready(x, y) ? land.TerrainHeight(x, y) + transit.RailHeight(x, y) + 0.2 : null
            : RoadHeight(x, y, heading, from);
        Bridges = new BridgeSystem(transit.Bridges);
        Locks = new LockSystem(LockSystem.LoadDefinitions(File.ReadAllText(Path.Combine(GameDirectory, "sluizen.json"))));
        Simulation.Add(Trains);
        Simulation.Add(PlatformRounds = new PlatformRoundSystem(Economy.Career, name => plan.Stations.FirstOrDefault(s => s.Name == name && s.InWorld) is { InWorld: true } s
            ? (s.Position.X, s.Position.Y) : null));
        Traffic.Crossings = Trains;
        Police.Crossings = Trains;
        WirePoliceCars();
        World.Trains = Trains;
        Machinist = new MachinistSystem(Trains, SideJobs.Data.Flavor.Conductor);
        Machinist.DriverFor = player => Trains.Rider(player) is { } rider && Crew?.ConductorOf(rider.Train) == player ? Trains.DriverOf(rider.Train) : null;
        Simulation.Add(Machinist);
        Simulation.Add(Buses);
        Cabin = new CabinSystem(Buses, Vehicles, () => TrainInterior.FillAt(Clock.Hour));
        Simulation.Add(Cabin);
        LineShifts = new LineShiftSystem(Buses, (at, heading) => Vehicles.Spawn("streekbus", at.X, at.Y, heading, lent: true).Id,
            id =>
            {
                if (Vehicles.Find(id) is not { } left) return true;
                if (left.Driver is not null) return false;
                Vehicles.Remove(id);
                return true;
            },
            (player, vehicle) => Vehicles.Find(vehicle)?.Driver == player,
            (player, wage, context) => Economy.Career.Earn(player, "bus", wage, new TextKey("transit.shift.wage"), context, xp: 8, count: 1));
        LineShifts.Pose = id => Vehicles.Find(id) is { } bus ? (bus.Position, bus.Heading) : null;
        Simulation.Add(LineShifts);
        RealBuses = new RealBusSystem(Buses, Vehicles, RoadHeight) { Around = AroundBus };
        Buses.Bodies = RealBuses;
        Simulation.Add(RealBuses);
        Simulation.Add(Bridges);
        Simulation.Add(Locks);
        Simulation.Add(new TourBoatSystem(transit.Boat, Clock, Bridges));
        if (transit.Real is { } real) Buses.Follow(real);
        AddHitchhiker();
    }
}
