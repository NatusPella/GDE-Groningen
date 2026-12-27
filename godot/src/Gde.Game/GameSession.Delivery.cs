using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>
/// A bought or delivered vehicle appears beside its owner (garage.js bezorgen): the economy only keeps the books.
/// One per player and model in the world; an older one that nobody drives is taken away.
/// </summary>
public sealed class VehicleDelivery(VehicleSystem vehicles, Func<double, double, bool> water) : ISystem
{
    private const double Beside = 3.5, WaterReach = 40;
    private readonly Dictionary<(int Player, string Vehicle), long> _placed = [];

    public string Key => "game.delivery";

    public void Tick(SimContext context) { }

    public void Handle(ICommand command, SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case VehicleAcquired bought: Place(bought.Player, bought.Vehicle, context); break;
            case VehicleDeliveryPaid paid: Place(paid.Player, paid.Vehicle, context); break;
        }
    }

    /// <summary>Puts the vehicle beside the player, a boat on the nearest water; false when there is no room for it.</summary>
    public bool Place(PlayerId player, string vehicle, SimContext context)
    {
        VehicleSpec? spec = null;
        foreach (var s in vehicles.Catalog.All)
            if (s.Id == vehicle) spec = s;
        if (context.Find(player) is not { } owner || spec is null) return false;
        var at = owner.Position;
        var (x, y) = (at.X + Beside, at.Y);
        if (spec.Family == VehicleFamily.Boat && !WaterNear(at, out x, out y)) return false;
        if (_placed.TryGetValue((player.Value, vehicle), out var old) && vehicles.Find(new EntityId(old)) is { Driver: null }) vehicles.Remove(new EntityId(old));
        _placed[(player.Value, vehicle)] = vehicles.Spawn(vehicle, x, y).Id.Value;
        return true;
    }

    private bool WaterNear(WorldPos at, out double x, out double y)
    {
        for (var radius = Beside; radius <= WaterReach; radius += 4)
            for (var k = 0; k < 12; k++)
            {
                (x, y) = (at.X + Math.Cos(k * Math.PI / 6) * radius, at.Y + Math.Sin(k * Math.PI / 6) * radius);
                if (water(x, y)) return true;
            }
        (x, y) = (at.X, at.Y);
        return false;
    }

    public JsonNode Save() => new JsonArray([.. _placed.Select(p => (JsonNode)new JsonArray(p.Key.Player, p.Key.Vehicle, p.Value))]);

    public void Load(JsonNode data)
    {
        _placed.Clear();
        // through text: a value read from a file and one made here do not have the same type
        foreach (var row in JsonNode.Parse(data.ToJsonString())!.AsArray())
            _placed[(row![0]!.GetValue<int>(), row[1]!.GetValue<string>())] = row[2]!.GetValue<long>();
    }
}
