using Gde.Economy;

namespace Gde.Game;

/// <summary>The parts of the economy that need the world: driving on the fields, the truck career and the homes.</summary>
public sealed partial class GameSession
{
    // the field of game/js/boerderij.js, south west of the city
    private const double StartFieldX = -4500, StartFieldY = -1470;

    public FarmDriveSystem FarmDrive { get; private set; } = null!;
    public FreightSystem Freight { get; private set; } = null!;

    private void AddEconomyExtras()
    {
        Economy.Home.StepDone = (player, step) => Story.IsDone(player, step);
        var parcels = PlaceCatalog.Parcels.ToDictionary(p => p.Id, p => new FieldSpot(p.X, p.Y, p.Ha));
        var start = Economy.Catalog.Farm.StartField;
        parcels[start.Id] = new FieldSpot(StartFieldX, StartFieldY, start.Ha);
        FarmDrive = new FarmDriveSystem(Economy.Farm, Vehicles, field => parcels.TryGetValue(field, out var at) ? at : HoldingSpot(field));
        Simulation.Add(FarmDrive);
        var towns = PlaceCatalog.AreasOf(Gde.Places.AreaLevel.Town).ToArray().Select(a => new FreightPlace(a.Name, a.X, a.Y)).ToArray();
        Freight = new FreightSystem(Economy.Career, Economy.Wallet, Vehicles, towns);
        Simulation.Add(Freight);
    }
}
