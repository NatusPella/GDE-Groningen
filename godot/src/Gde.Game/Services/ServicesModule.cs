using Gde.Core;
using Gde.Environment;
using Gde.Police;
using Gde.Services;
using Gde.Story;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Game.Services;

/// <summary>Agenda, emergency services, incidents and street scenes, wired into the simulation.</summary>
public sealed class ServicesModule
{
    public required ServiceCatalog Catalog { get; init; }
    public required ServiceSurroundings Surroundings { get; init; }
    public required ServiceGeography Geography { get; init; }
    public required GameWorld World { get; init; }
    public required AgendaSystem Agenda { get; init; }
    public required EmergencySystem Emergency { get; init; }
    public required IncidentSystem Incidents { get; init; }
    public required StreetSceneSystem Scenes { get; init; }

    /// <summary>Call after the clock, weather, vehicles, police and story systems exist and before the first step.</summary>
    public static ServicesModule AddTo(Simulation simulation, string dataDirectory, string worldDirectory, ClockSystem clock,
        WeatherSystem weather, VehicleSystem vehicles, PoliceSystem police, StorySystem story, GameWorld world)
    {
        var catalog = ServiceCatalog.Load(Path.Combine(dataDirectory, "services"));
        var geography = ServiceGeography.Load(worldDirectory);
        var surroundings = new ServiceSurroundings(clock, weather, simulation, vehicles, police, story, world, geography);
        var module = new ServicesModule
        {
            Catalog = catalog,
            Surroundings = surroundings,
            Geography = geography,
            World = world,
            Agenda = new AgendaSystem(catalog, surroundings),
            Emergency = new EmergencySystem(surroundings, new NavServiceRoads(NavGraph.Load(worldDirectory))),
            Incidents = new IncidentSystem(catalog, surroundings, geography.Lakes),
            Scenes = new StreetSceneSystem(catalog, surroundings),
        };
        simulation.Add(module.Agenda);
        simulation.Add(module.Emergency);
        simulation.Add(module.Incidents);
        simulation.Add(module.Scenes);
        return module;
    }
}
