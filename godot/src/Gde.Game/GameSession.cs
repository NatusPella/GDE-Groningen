using Gde.Moves;
using Gde.Core;
using Gde.Environment;
using Gde.Game.Craft;
using Gde.Game.Phone;
using Gde.Pedestrians;
using Gde.Economy;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Terrain;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Game;

/// <summary>The simulation with every finished system wired in.</summary>
public sealed partial class GameSession : IPoliceSurroundings, IPedestrianEnvironment
{
    public readonly Simulation Simulation = new();
    public readonly GameWorld World;
    public readonly EconomyModule Economy;
    public readonly TrafficSystem Traffic;
    public readonly PolderSystem Polder;
    public readonly PoliceSystem Police;
    public readonly VehicleSystem Vehicles;
    public readonly StorySystem Story;
    public readonly StoryContent StoryContent;
    public readonly StoryWorld StoryWorld;
    public readonly StoryGroups Groups;
    public readonly SaveStore Saves;
    public readonly MapSystem Map = new();
    public readonly PhoneSystem Phone = new();
    public Menu.RecentPlay Recent { get; private set; } = null!;
    public bool StoryCompleted(PlayerId player) => Story.IsDone(player, "E");

    public SideSightings SideSightings { get; private set; } = null!;
    public SideFollowUps SideFollowUps { get; private set; } = null!;
    public readonly ClockSystem Clock = new();
    public readonly WeatherSystem Weather;
    public readonly PedestrianSystem Pedestrians;
    private readonly WorldPos[] _cars = new WorldPos[512];
    private int _carCount;
    private sealed record Networks(RoadProbe Probe, TrafficNetwork Traffic, WalkNetwork Walk, RoadRouter Police, GameWorld.Walls Walls, ParkingBays Parking, PolderRoad[] Polder);

    /// <summary>The tiles around the players; the networks and walls follow them.</summary>
    private readonly WorldStreamer<Networks> _streamer;
    private readonly Point[] _spots = new Point[64];
    private readonly ImportedGames _imported = new();
    private readonly FleetMix? _fleetMix;
    public readonly GameIdentity Identity = new();
    /// <summary>Roads shut to everything but walkers, the same for every player.</summary>
    public RoadClosures Closures { get; }
    /// <summary>The roads of the city, read once: the map routes over the same graph. Never changed after loading.</summary>
    public NavGraph CoreRoads { get; }

    /// <summary>Where the café terraces are: in front of the eating places.</summary>
    public IReadOnlyList<(double X, double Y, double Angle)> TerracePlaces { get; private set; } = [];
    private bool _settled;

    /// <summary>Routes over the whole province. Loading starts at the first use and takes a few seconds in the background.</summary>
    public Task<ProvinceRouter> ProvinceRoutes => _provinceRoutes.Value;
    private readonly Lazy<Task<ProvinceRouter>> _provinceRoutes;

    /// <param name="progress">Told what is done while it is set up, with the share of the whole, for a loading screen.</param>
    public GameSession(string worldDirectory, string dataDirectory, string saveDirectory, string? gameDirectory = null, Action<string, float>? progress = null)
    {
        WorldDirectory = worldDirectory;
        GameDirectory = gameDirectory ?? Gde.World.SharedData.Folder(Path.GetFullPath(Path.Combine(dataDirectory, "..", "..")));
        World = new GameWorld { Terrain = TerrainWorld.Open(worldDirectory) };
        var fixes = Path.Combine(GameDirectory, "vaarnet_fixes.json");
        if (File.Exists(fixes)) World.Terrain.AddWaterFixes(WaterFixes.Read(fixes));
        // the same sea for every player: day and hour decide (TideView draws it)
        World.Terrain.SeaLift = (x, y) => Tide.Lift(Tide.Level(Tide.Nearest(x, y), Clock.Day, Clock.Hour));
        progress?.Invoke("terrain", 0.25f);
        var graph = CoreRoads = NavGraph.Load(worldDirectory);
        Closures = RoadClosures.Load(dataDirectory);
        Closures.Apply(graph);
        _fleetMix = FleetMix.Load(dataDirectory);
        var index = WorldIndex.Open(worldDirectory);
        // beside the first tiles and the modules below
        var buildings = ReadBuildings(dataDirectory, graph, index);
        _streamer = new WorldStreamer<Networks>(index, Build);
        _provinceRoutes = new Lazy<Task<ProvinceRouter>>(() => Task.Run(() => ProvinceRouter.Load(index, detail => Closures.Apply(detail))));
        // until somebody is in the world: the city centre
        var start = _streamer.LoadNow([new Point(0, 0)]);
        World.Use(start.Walls);
        progress?.Invoke("roads", 0.45f);
        Economy = EconomyModule.AddTo(Simulation, EconomyCatalog.Load(Path.Combine(dataDirectory, "economy")));
        VehicleCatalog = VehicleCatalog.Parse(File.ReadAllText(Path.Combine(dataDirectory, "vehicles", "vehicles.json")));
        CraftData = CraftData.Load(dataDirectory);
        // the runways over the ground, or no aircraft can land
        // and the field a mission lands on, which is not one of the lesson strips
        var airfield = new AirfieldWorld(World, [.. CraftData.Strips, new Strip("story", 30056.2, 1501.9, 0, 1000, 1000),
            // the real runway 05/23 of Eelde, where the airliner lands (#1988)
            new Strip("eelde-baan", EeldeRunway.Strip.X, EeldeRunway.Strip.Y, EeldeRunway.Strip.Heading, EeldeRunway.Strip.Length, EeldeRunway.Strip.Width)]);
        Vehicles = new VehicleSystem(VehicleCatalog, airfield, Economy.Wallet);
        Traffic = new TrafficSystem(start.Traffic);
        // the speed cameras stay where the city's roads put them, whatever is loaded
        Police = new PoliceSystem(Economy.Wallet, this, cameras: SpeedCameras.Place(graph));
        Police.Use(start.Police);
        Weather = new WeatherSystem(Clock);
        Vehicles.Wind = Weather.WindVelocity;
        Vehicles.Breeze = () => Gde.Activities.Wind.At(Clock.Day, Clock.Hour);
        Pedestrians = new PedestrianSystem(start.Walk, this, obstacles: new VehicleObstacles(() => Vehicles, () => Traffic)) { Gate = this, Wallet = Economy.Wallet };
        Simulation.Add(Clock);
        Simulation.Add(Weather);
        Simulation.Add(Pedestrians);
        Simulation.Add(Vehicles);
        Simulation.Add(Traffic);
        Polder = new PolderSystem(Vehicles, Clock);
        Simulation.Add(Polder);
        Pedestrians.Walls = World.Terrain!.Clear;
        Traffic.Walkers = CrossingWalkers;
        Simulation.Add(new RunOverSystem(Pedestrians, Vehicles));
        Simulation.Add(new WalkerHazardSystem(World.Terrain!, Vehicles));
        Simulation.Add(Police);
        var story = StoryModule.AddTo(Simulation, dataDirectory, Economy, Police, Vehicles);
        (Story, StoryWorld, StoryContent, Groups, SideSightings) = (story.Story, story.World, story.Content, story.Groups, story.Sightings);
        SideFollowUps = story.FollowUps;
        // full sun for the whole opening (#2015): the world's weather, so the same for everyone
        Weather.Scorcher = () => Story.OpeningNow;
        story.Facts.HeistGear = player => Wardrobe.OwnsSet(player, "incognito")
            || Leisure.RentedBoat(player) is { } boat && Vehicles.Find(boat) is not null;
        StoryWorld.Roads = start.Police;
        StoryWorld.SightClear = World.Clear;
        StoryWorld.Indoors = p => Interiors.PlanOf(p) is { } plan ? (plan.Kind, plan.Variant) : null;
        StoryWorld.ByItem = (p, type, radius) => Simulation.Find(p) is { } who && Interiors.ByItem(p, who.Position, type, radius);
        StoryWorld.RoadPath = (from, to) => ProvinceRoutes is { IsCompletedSuccessfully: true } routes
            ? routes.Result.Find(new Point(from.X, from.Y), new Point(to.X, to.Y), TravelMode.Car)?.Points.Select(p => new PointDef(p.X, p.Y)).ToArray()
            : null;
        World.Terrain.LowWalls.Add(new Gde.Places.BourtangeCart(() => Simulation.TickCount, () => Clock.Hour));
        foreach (var b in StoryWorld.Blocks)
            World.Terrain.AddSolid(b.X - b.Length / 2, b.Y - BlockDef.HalfWidth, b.X + b.Length / 2, b.Y + BlockDef.HalfWidth);
        Simulation.Add(_imported);
        Simulation.Add(Identity);
        Simulation.Add(Map);
        Simulation.Add(Phone);
        AddModules(dataDirectory, graph, index, buildings);
        progress?.Invoke("systems", 0.85f);
        AddStreet(start.Parking);
        AddProvince(dataDirectory);
        AddTrafficLaw(start.Probe);
        Craft = CraftModule.AddTo(Simulation, CraftData, Vehicles, airfield, Economy.Wallet);
        AddTransportServices();
        AddWork();
        AddTown(dataDirectory);
        AddStoryExtras();
        AddPlayerGate();
        Simulation.Add(Recent = new Menu.RecentPlay());
        World.GripModel = (x, y, surface) => Weather.RoadGrip(x, y, surface == Gde.Vehicles.Surface.Grass ? Gde.Environment.Surface.Grass : Gde.Environment.Surface.Asphalt);
        Saves = new SaveStore(saveDirectory);
        World.Cars(() => _cars.AsSpan(0, _carCount));
        Traffic.ProfileAt = ProfileAt;
        Traffic.Surface = RoadHeight;
        AddStreetData(dataDirectory);
    }

    // which fleet drives here; also asked off the game thread, while the parking places are built
    private int ProfileAt(double x, double y)
    {
        foreach (var level in (ReadOnlySpan<Gde.Places.AreaLevel>)[Gde.Places.AreaLevel.Neighbourhood, Gde.Places.AreaLevel.District])
            if (PlaceCatalog?.AreaAt(level, x, y) is { } area && TrafficLooks.ProfileOfArea(area.Id) is { } profile) return profile;
        // outside the districts: the named neighbourhood points of the fleet
        return _fleetMix?.ProfileIndex(x, y) ?? 0;
    }

    private Networks Build(LoadedArea area)
    {
        var graph = area.Graph();
        Closures.Apply(graph);
        var map = new TrafficMap();
        foreach (var tile in area.Tiles) map.Add(tile);
        return new Networks(new RoadProbe(graph), new TrafficNetwork(graph, map, area.LeadsOut, new RoadFit(area.Tiles.SelectMany(t => t.Buildings), area.Tiles.SelectMany(t => t.Water ?? []))), new WalkNetwork(graph), new RoadRouter(graph), new GameWorld.Walls(area.Tiles, Closures), new ParkingBays(graph, area.Tiles, ProfileAt, ParkingData, (x, y) => World.Terrain?.OnForecourt(x, y) == true),
            [.. area.Tiles.Where(t => !WorldIndex.InCore(t.Tile.I, t.Tile.J)).SelectMany(t => PolderRoad.From(t.Roads, t.Tile.I, t.Tile.J))]);
    }

    private void Use(Networks networks)
    {
        Traffic.Use(networks.Traffic);
        Pedestrians.Use(networks.Walk);
        Police.Use(networks.Police);
        StoryWorld.Roads = networks.Police;
        _roadProbe = networks.Probe;
        World.Use(networks.Walls);
        Street.Use(networks.Parking);
        Polder.Use(networks.Polder);
    }

    private int Spots()
    {
        var count = 0;
        var players = Simulation.Players;
        for (var i = 0; i < players.Count && count < _spots.Length; i++)
            if (players[i].Connected) _spots[count++] = new Point(players[i].Position.X, players[i].Position.Y);
        return count;
    }

    private void Stream()
    {
        var count = Spots();
        if (count == 0) return;
        var spots = _spots.AsSpan(0, count);
        // the first time there is somebody, their surroundings are there at once
        var built = _settled ? _streamer.Update(spots, Simulation.TickCount) : _streamer.LoadNow(spots);
        _settled = true;
        if (built is not null) Use(built);
    }

    /// <summary>Between the simulation and what follows it, for timing.</summary>
    public Action? Stepped { get; set; }

    public void Step()
    {
        Simulation.Step();
        Stepped?.Invoke();
        AfterStep();
    }

    /// <summary>The world around the players: tiles, walls and terrain. A guest of a session needs this without stepping.</summary>
    public void StreamWorld()
    {
        Stream();
        StreamTerrain();
        ApplyTownHouses();
    }

    /// <summary>What follows a simulation step; a host of a session calls this after its own step.</summary>
    public void AfterStep()
    {
        StreamWorld();
        SailBoats();
        _carCount = SolidTraffic(Traffic.Vehicles, _cars);
        // the cars of a roadblock stand in the way of a driven vehicle too
        for (var i = 0; i < Police.UnitSlots && _carCount < _cars.Length; i++)
            if (Police.TryGetUnit(i, out var unit) && unit.Kind == PoliceUnitKind.Roadblock) _cars[_carCount++] = unit.Position;
    }

    // what follows a road stands on that road, also where another one runs over or under it
    private double? RoadHeight(double x, double y, double heading, double? from) => World.Terrain?.RoadHeight(x, y, heading, from);

    /// <summary>
    /// The traffic a driven vehicle bumps into. Cyclists are left out: a car that runs into one knocks the rider off
    /// (CyclistSystem), which counts as hitting somebody and not also as a collision.
    /// </summary>
    public static int SolidTraffic(ReadOnlySpan<Gde.Traffic.VehicleView> traffic, Span<WorldPos> into)
    {
        var count = 0;
        foreach (var car in traffic)
            if (car.Kind != Gde.Traffic.VehicleKind.Bike && count < into.Length) into[count++] = car.Position;
        return count;
    }

    double IPedestrianEnvironment.Hour => Clock.Hour;
    int IPedestrianEnvironment.Day => Clock.Day;
    private WeatherSample _streetSky;
    private long _streetSkyTick = -1;

    // every walker asks several times a tick, so the sample is made once per tick
    private WeatherSample StreetSky
    {
        get
        {
            if (_streetSkyTick != Simulation.TickCount) (_streetSky, _streetSkyTick) = (Weather.In(Region.Stad), Simulation.TickCount);
            return _streetSky;
        }
    }

    double IPedestrianEnvironment.Wetness => StreetSky.Wet;
    double IPedestrianEnvironment.Rain => StreetSky.Rain;
    double IPedestrianEnvironment.Overcast => StreetSky.Overcast;
    double IPedestrianEnvironment.Heat => StreetSky.Summer.Heat;
    double IPedestrianEnvironment.CrowdFactor => WeatherCrowd.Factor(StreetSky, Clock.Hour);
    bool IPedestrianEnvironment.Cover(double x, double y, double reach, out double cx, out double cy)
    {
        // never a tree behind a wall: walking there is in a straight line
        if (Breakables.Field.Cover(x, y, reach, out cx, out cy) && World.Terrain?.InBuilding((x + cx) / 2, (y + cy) / 2) != true) return true;
        (cx, cy) = (x, y);
        return false;
    }
    SkyKind IPedestrianEnvironment.Sky => Weather.In(Region.Stad).Kind switch
    {
        WeatherKind.Mist => SkyKind.Fog,
        WeatherKind.Motregen or WeatherKind.Regenbui => SkyKind.Rain,
        WeatherKind.Onweer => SkyKind.Thunder,
        WeatherKind.Helder => SkyKind.Clear,
        _ => SkyKind.Dry,
    };
}
