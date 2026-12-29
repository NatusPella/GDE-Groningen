using Gde.Core;
using Gde.Economy;
using Gde.Trucking;
using Gde.World;

namespace Gde.Game;

/// <summary>The parts of the economy that need the world: driving on the fields, the truck career and the homes.</summary>
public sealed partial class GameSession
{
    // the field of game/js/boerderij.js, south west of the city
    private const double StartFieldX = -4500, StartFieldY = -1470;

    public FarmDriveSystem FarmDrive { get; private set; } = null!;
    public FreightSystem Freight { get; private set; } = null!;
    public FreightChainSystem FreightChains { get; private set; } = null!;

    private void AddEconomyExtras()
    {
        Economy.Home.StepDone = (player, step) => Story.IsDone(player, step);
        var parcels = PlaceCatalog.Parcels.ToDictionary(p => p.Id, p => new FieldSpot(p.X, p.Y, p.Ha));
        var start = Economy.Catalog.Farm.StartField;
        parcels[start.Id] = new FieldSpot(StartFieldX, StartFieldY, start.Ha);
        FarmDrive = new FarmDriveSystem(Economy.Farm, Vehicles, field => parcels.TryGetValue(field, out var at) ? at : HoldingSpot(field));
        Simulation.Add(FarmDrive);
        // only the places and truck stops that lie in the built world
        var index = WorldIndex.Open(WorldDirectory);
        var places = TruckPlaces.All.Select(p => (p.Id, Place: new FreightPlace(new TextKey("trucking.place." + p.Id), p.World.X, p.World.Y)))
            .Where(p => index.Tiles.ContainsKey(WorldIndex.TileOf(p.Place.X, p.Place.Y))).ToDictionary(p => p.Id, p => p.Place);
        var stops = TruckPlaces.Stops.Where(s => places.ContainsKey(s.Place)).Select(s => (places[s.Place], s.Bed)).ToArray();
        Freight = new FreightSystem(Economy.Career, Economy.Wallet, Vehicles, [.. places.Values], stops);
        // the quays of the barge job (data-src/sidejobs/jobs.json, binnenvaart)
        FreightChains = new FreightChainSystem(Economy.Wallet, Economy.Farm, Economy.Shop, Economy.Catalog, Vehicles, (53, -2247), (1603, -1212));
        Simulation.Add(FreightChains);
        Simulation.Add(Freight);
    }
}
