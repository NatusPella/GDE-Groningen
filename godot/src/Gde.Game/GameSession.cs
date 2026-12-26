using Gde.Core;
using Gde.Environment;
using Gde.Game.Map;
using Gde.Game.Phone;
using Gde.Pedestrians;
using Gde.Economy;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Game;

/// <summary>The simulation with every finished system wired in.</summary>
public sealed class GameSession : IPoliceSurroundings, IStoryFacts, IPedestrianEnvironment
{
    public readonly Simulation Simulation = new();
    public readonly GameWorld World;
    public readonly EconomyModule Economy;
    public readonly TrafficSystem Traffic;
    public readonly PoliceSystem Police;
    public readonly VehicleSystem Vehicles;
    public readonly StorySystem Story;
    public readonly StoryContent StoryContent;
    public readonly SaveStore Saves;
    public readonly MapSystem Map = new();
    public readonly PhoneSystem Phone = new();
    public readonly ClockSystem Clock = new();
    public readonly WeatherSystem Weather;
    public readonly PedestrianSystem Pedestrians;
    private readonly WorldPos[] _cars = new WorldPos[512];
    private int _carCount;

    public GameSession(string worldDirectory, string dataDirectory, string saveDirectory)
    {
        World = GameWorld.Load(worldDirectory);
        var graph = NavGraph.Load(worldDirectory);
        Economy = EconomyModule.AddTo(Simulation, EconomyCatalog.Load(Path.Combine(dataDirectory, "economy")));
        Vehicles = new VehicleSystem(VehicleCatalog.Parse(File.ReadAllText(Path.Combine(dataDirectory, "vehicles", "vehicles.json"))), World, Economy.Wallet);
        Traffic = new TrafficSystem(new TrafficNetwork(graph, TrafficMap.Load(worldDirectory)));
        Police = new PoliceSystem(Economy.Wallet, this, graph);
        StoryContent = StoryContent.Load(Path.Combine(dataDirectory, "story"));
        Story = new StorySystem(StoryContent, Economy.Wallet, this);
        Weather = new WeatherSystem(Clock);
        Pedestrians = new PedestrianSystem(new WalkNetwork(graph), this);
        Simulation.Add(Clock);
        Simulation.Add(Weather);
        Simulation.Add(Pedestrians);
        Simulation.Add(Vehicles);
        Simulation.Add(Traffic);
        Simulation.Add(Police);
        Simulation.Add(Story);
        Simulation.Add(new ImportedGames());
        Simulation.Add(Map);
        Simulation.Add(Phone);
        Saves = new SaveStore(saveDirectory);
        World.Cars(() => _cars.AsSpan(0, _carCount));
    }

    public void Step()
    {
        Simulation.Step();
        _carCount = 0;
        foreach (var car in Traffic.Vehicles)
            if (_carCount < _cars.Length) _cars[_carCount++] = car.Position;
    }

    bool IPoliceSurroundings.SightClear(WorldPos from, WorldPos to) => World.Clear(from.X, from.Y, to.X, to.Y);
    bool IPoliceSurroundings.InVehicle(PlayerId player) => Vehicles.VehicleOf(player) is not null;
    public bool Has(PlayerId player, string fact) => false;

    double IPedestrianEnvironment.Hour => Clock.Hour;
    int IPedestrianEnvironment.Day => Clock.Day;
    double IPedestrianEnvironment.Wetness => Weather.In(Region.Stad).Wet;
    SkyKind IPedestrianEnvironment.Sky => Weather.In(Region.Stad).Kind switch
    {
        WeatherKind.Mist => SkyKind.Fog,
        WeatherKind.Motregen or WeatherKind.Regenbui => SkyKind.Rain,
        WeatherKind.Onweer => SkyKind.Thunder,
        WeatherKind.Helder => SkyKind.Clear,
        _ => SkyKind.Dry,
    };
}
